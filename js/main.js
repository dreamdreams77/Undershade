// Undershade: one canal town at night, four lamps, two Snuffers and the underside.
import * as THREE from 'three';
import { makePost } from './post.js';
import { buildWorld, BOUNDS, WATER_Y, CUT, LOW, PADS } from './world.js';
import { makeSnuffer, inCone, SEE_LIT } from './npc.js';
import { Underside, INK, PAPER } from './under.js';
import { makeWick } from './wick.js';
import { makeSwarm } from './moths.js';
import { HB } from './harbour-data.js';
import { MB, WROUTE, CAUSE, WLAMP } from './marsh-data.js';
import { rain as rainFx } from './fx.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { makeSettings } from './settings.js';
import { makeFeel, glassSprite, oilSprite } from './feel.js';

const QS = new URLSearchParams(location.search);
const MOBILE = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || QS.has('mobile');
const CFG = { mobile: MOBILE };
const $ = id => document.getElementById(id);
const ui = { can: $('can'), btnDim: $('dimbtn'), stickBase: $('stick'), stickKnob: $('knob'), btnAct: $('act'), btnSink: $('sink'), btnGlass: $('glassbtn'), lens: $('lens'), story: $('story'), shop: $('shop'), hint: $('hint'), goal: $('goal'), oil: $('oilfill'), oilBox: $('oil'), title: $('title'), end: $('end'), toast: $('toast'), load: $('load'), sneak: $('sneak'), glass: $('glass'), banner: $('banner'), cap: $('cap'), pause: $('pausecard'), stats: $('stats'), cont: $('continue') };
document.body.classList.toggle('touch', MOBILE);

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', canvas: $('c') });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = MOBILE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
renderer.localClippingEnabled = true;
const camera = new THREE.PerspectiveCamera(30, 1, .5, 240);

const W = buildWorld(CFG), G = W.grid, LA = W.lamps.A, LB = W.lamps.B, LC = W.lamps.C, LG = W.lamps.G, LAMPS = Object.values(W.lamps);
const { M1, R1, M2, R2, BL, F1, F2, LW, HW, PA, PR, PS } = W.lamps; const HLS = [HW, PA, PR, PS];   // chapter two's harbour lamps
const { K1, K2, K3, KC, KS, FL, WL, NB } = W.lamps; const MLS = [K1, K2, K3, KC, KS, FL, WL, NB];   // chapter three's marsh lamps (WL: the Lantern Warden's)
const inTown = L => !HLS.includes(L) && !MLS.includes(L);
// the lamps that belong to the chapter being played: the journal counts them and the score grows with them
const chapLamps = () => LAMPS.filter(L => !L.barge && (S.ch3 ? MLS.includes(L) && L !== WL && L !== KC && L !== KS && L !== NB : S.ch2 ? HLS.includes(L) && L !== PS : inTown(L)));
const loader = new THREE.TextureLoader();
const [tex, em, stex, sem, ftex] = await Promise.all(['wick.png', 'wick_em.png', 'snuffer.png', 'snuffer_em.png', 'folk.png'].map(u => loader.loadAsync(u)));
const wick = makeWick(tex, em); W.scene.add(wick.root);
const N = makeSnuffer(stex, sem, W.scene, { route: [[-4.7, -5.15], [4.05, -5.0]], snuffs: [W.lamps.C], waits: [2.6, .8], walk: (x, z) => G.isLand(x, z) && x < CUT[0] - .35 && z < -2.35 && z > -7.1 });
const N2 = makeSnuffer(stex, sem, W.scene, { route: [[.2, 8.35], [11.8, 8.35]], snuffs: [W.lamps.B], waits: [2.2, 2.2], walk: (x, z) => G.isLand(x, z) && x > -.8 && z > 2.5 && z < 9.3 });
// a third Snuffer walks Bellmarket and puts out the rose lamp, so the wall crossing has to be timed
const N3 = makeSnuffer(stex, sem, W.scene, { route: [[15.0, -4.7], [18.3, -3.85]], snuffs: [W.lamps.R1], waits: [3.2, 1.0], walk: (x, z) => G.isLand(x, z) && x > 14.6 && x < 21.0 && z < -2.35 && z > -7.1 });
// the Head Warden only appears for the finale, on the tower stair
const N4 = makeSnuffer(stex, sem, W.scene, { route: [[27.9, -4.6], [27.95, -4.6]], snuffs: [], walk: () => false }); N4.root.visible = false; N4.cone.visible = false; N4.sprite.scale.multiplyScalar(1.12);
// chapter two: a Snuffer walks the harbour wharf and puts out the boathouse lamp
const N5 = makeSnuffer(stex, sem, W.scene, { route: [[58.6, 5.3], [49.6, 5.3]], snuffs: [], waits: [2.4, 2.0], walk: (x, z) => G.isLand(x, z) && x > 46 && x < 63.5 && z > 2.5 && z < 7.3 }); N5.root.visible = false; N5.cone.visible = false;
// chapter three: the Lantern Warden wades the drowned causeway with a pale lamp. He puts nothing out: where his light falls,
// shadows of every colour break (a 'pale' lamp on the shadow grid)
const N6 = makeSnuffer(stex, sem, W.scene, { lantern: true, y: -.45, route: WROUTE, snuffs: [], waits: [3.2, 1.2], walk: (x, z) => x > CAUSE.x0 + .4 && x < WROUTE[1][0] + .2 && Math.abs(z - CAUSE.z) < .45 }); N6.root.visible = false; N6.cone.visible = false; N6.speed = 1.0;
const NS = [N, N2, N3, N5, N6]; const MOVERS = [wick.root.position, N.root.position, N2.root.position, N3.root.position, N5.root.position, N6.root.position]; NS.forEach(n => W.under.hide.push(n.cone));
// the townsfolk still awake: Hobb the old lamplighter in Lamp Square, Mags the glazier behind her stall,
// Bram the barge hand on the market quay, Harmon, Hobb's apprentice, at the end of Lampwick Quay, Nell out on the harbour wharf, and Corin the lighthouse keeper on his islet in the marsh
W.bramAt = new THREE.Vector3(16.3, 0, -2.7); W.pipAt = new THREE.Vector3(-12.6, 0, 8.9);
W.nellAt = new THREE.Vector3(53.6, 0, 3.5); W.corinAt = new THREE.Vector3(82.5, 0, 2.5);
const FOLK = ['hobb', 'mags', 'bram', 'pip', 'nell', 'corin'].map((who, row) => { const t = ftex.clone(); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(.5, 1 / 6); t.offset.set(0, (5 - row) / 6); t.needsUpdate = true;
  const SPX = 1 / 27, w = 48 * SPX, h = 56 * SPX, g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2 - 5 * SPX, 0);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide, emissive: new THREE.Color('#2a1a14'), emissiveIntensity: .6 })); m.rotation.x = -.38; m.scale.y = 1.08;
  const at = { hobb: W.hobbAt, mags: W.magsAt, bram: W.bramAt, pip: W.pipAt, nell: W.nellAt, corin: W.corinAt }[who].clone(); m.position.copy(at); W.scene.add(m);
  return { who, m, t, pos: at, blink: 2 + row * 1.3 }; });
// side errands (Harmon keeps the id 'pip', so saves from before his rename still work): Harmon's tinderbox (for Hobb) on the far end of the south quay; Bram's brass whistle in Ostrel's garden
const ERR = [['pip', 2.2, 8.9, 'box'], ['bram', 16.2, 4.6, 'whistle']].map(([who, x, z, kind]) => { const g = new THREE.Group(), brass = new THREE.MeshStandardMaterial({ color: '#a8823c', roughness: .3, metalness: .8, emissive: '#5a3a10', emissiveIntensity: .4 });
  if (kind === 'box') { const b = new THREE.Mesh(new THREE.BoxGeometry(.2, .09, .13).translate(0, .045, 0), brass); const l = new THREE.Mesh(new THREE.BoxGeometry(.21, .02, .14).translate(0, .1, 0), new THREE.MeshStandardMaterial({ color: '#5a3a22', roughness: .7 })); g.add(b, l); }
  else { const w = new THREE.Mesh(new THREE.CylinderGeometry(.03, .045, .2, 10).rotateZ(Math.PI / 2).translate(0, .05, 0), brass); const r = new THREE.Mesh(new THREE.TorusGeometry(.04, .008, 4, 10).translate(-.12, .05, 0), brass); g.add(w, r); }
  g.traverse(m => { if (m.isMesh) m.castShadow = true; }); g.position.set(x, 0, z); W.scene.add(g); W.under.hide.push(g);
  return { who, kind, g, at: new THREE.Vector3(x, 0, z), got: false, done: false }; });
const F = makeFeel(W, CFG); F.blob(wick.root, .42); NS.forEach(n => F.blob(n.root, .45));
// pickups: shade-glass exists only in the underside; oil flasks refill the lantern
const GLASS = [[.6, 3.3], [-13.1, 9.15], [3.2, .2], [4.3, -4.0], [9.7, -5.0], [12.9, -5.6], [22.3, -5.2], [24.5, -4.75], [18.2, 1.25], [19.6, 6.4]].map(([x, z], i) => { const s = glassSprite(); s.position.set(x, .45, z); W.scene.add(s); return { s, x, z, i, got: false }; });
const OIL = [[-12.7, 4.6], [10.9, 6.3], [-4.4, -6.5], [16.0, 8.6]].map(([x, z]) => { const s = oilSprite(); s.position.set(x, .3, z); W.scene.add(s); return { s, x, z, got: false }; });
// —— Lamp oil (version two, depth): Wick's oil can holds a few measures. Lighting a lamp or a warden's candle takes one; a
// cask or a townsperson with oil fills it; pinching out a lamp you lit takes its oil back. A lamp a Snuffer or the rain puts
// out loses its oil. Peat, the damp stair lamps, the Fen Light and the lighthouse burn their own. ——
const OILFREE = new Set(['K1', 'K3', 'F1', 'F2', 'FL']);
const costsOil = L => !!L && !OILFREE.has(L.id);
const DOUSE = new Set(['A', 'M1', 'R1', 'M2', 'R2', 'GL', 'LW', 'HW', 'PA', 'PR', 'K2']);   // lamps Wick can pinch out (and light again)
const capOf = () => 3 + (S.ups.deep ? 1 : 0) + (S.gentle ? 2 : 0);
const woodM = new THREE.MeshStandardMaterial({ color: '#6a4528', roughness: .75 }), ironM = new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: .5, metalness: .6 }), brassM = new THREE.MeshStandardMaterial({ color: '#a8823c', roughness: .3, metalness: .8, emissive: '#5a3a10', emissiveIntensity: .3 });
// casks stand off the shadow grid (they cast no shadow, so what you see is still what you can walk on)
const CASKS = [[7.2, 2.9], [-1.0, -2.95], [23.4, -6.6], [31.0, -3.2], [46.6, 6.6], [73.6, 6.9]].map(([x, z]) => { const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(.24, .21, .56, 14).translate(0, .28, 0), woodM));
  for (const y of [.1, .46]) g.add(new THREE.Mesh(new THREE.TorusGeometry(.235, .018, 5, 18).rotateX(Math.PI / 2).translate(0, y, 0), ironM));
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .12, 8).rotateZ(Math.PI / 2).translate(.27, .16, 0), brassM));
  g.position.set(x, 0, z); g.rotation.y = Math.atan2(-z, -x) * 0; W.scene.add(g); return { g, at: new THREE.Vector3(x, 0, z) }; });
// —— The warden's round (the harder way): three candles set out along one warden's beat in each chapter. Light all three so
// they burn at once. Wardens come to put out a candle they see; in the marsh the Lantern Warden's pale light chokes them. ——
function candleSprite() { const c = document.createElement('canvas'); c.width = 32; c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 40, 1, 16, 40, 16); gr.addColorStop(0, '#fff8d8'); gr.addColorStop(.35, '#ffc060'); gr.addColorStop(1, '#ff700000'); g.fillStyle = gr; g.beginPath(); g.ellipse(16, 38, 9, 22, 0, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); }
const CANDLES = [[1, N, -2.6, -6.45], [1, N, .6, -6.45], [1, N, 3.4, -6.5], [2, N5, 50.9, 6.8], [2, N5, 54.6, 6.85], [2, N5, 58.4, 6.9], [3, N6, 79.0, -.6], [3, N6, 81.9, -.8], [3, N6, 83.4, -.7]].map(([ch, n, x, z], i) => {
  const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.CylinderGeometry(.018, .025, .62, 6).translate(0, .31, 0), ironM)); g.add(new THREE.Mesh(new THREE.CylinderGeometry(.09, .05, .04, 10).translate(0, .63, 0), ironM));
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .14, 8).translate(0, .72, 0), new THREE.MeshStandardMaterial({ color: '#e8dcc0', roughness: .6, emissive: '#3a2a10', emissiveIntensity: .2 })));
  const fl = candleSprite(); fl.scale.set(.16, .3, 1); fl.position.y = .86; fl.visible = false; g.add(fl); W.under.hide.push(fl);
  g.position.set(x, 0, z); W.scene.add(g); return { id: 'c' + i, ch, n, g, group: g, fl, on: false, candle: true, at: g.position }; });
const chNow = () => S.ch3 ? 3 : S.ch2 ? 2 : 1;
if (QS.has("dbg")) window.__dbg = 1;
// a ring of paper light at Wick's feet when the shadow under them will hold
const ring = new THREE.Mesh(new THREE.RingGeometry(.34, .44, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#efcf96', transparent: true, opacity: 0, depthWrite: false, fog: false }));
ring.position.y = .03; ring.renderOrder = 6; wick.root.add(ring);
const U = new Underside(W, new Set([wick.root, wick.sprite, ...wick.sprite.children, ...[...NS, N4].flatMap(n => [n.root, n.sprite, n.bang]), ...GLASS.map(g => g.s), F.ring]));
const input = new Input($('c'), ui), sfx = new Sfx();
// —— version two: moth swarms, passing rain, the hooded lantern ——
const SWARMS = [[23.0, -3.3], [18.4, 5.6], [32.0, -6.0], [57.6, 5.0], [97.2, 6.2]].map(([x, z], i) => { const s = makeSwarm(W.scene, new THREE.Vector3(x, 0, z), MOBILE ? 22 : 30, i + 1); W.under.hide.push(s.pts); return s; });
const RAIN = rainFx(MOBILE ? 260 : 520, [0, 0, 0, 1, 9, 1], { opacity: .28, len: .8 }); RAIN.visible = false; W.scene.add(RAIN); W.under.hide.push(RAIN);
const EXPOSED = ['A', 'B', 'C', 'M1', 'R1', 'M2', 'R2', 'GL', 'LW', 'HW'].map(id => W.lamps[id]).filter(Boolean);
const RB = [0, 0, 0, 0, 0, 0];
// chapter three's ending: a soft cool moonlight fill and a little more exposure, so the boat, Corin, the Fen Light and the
// warden read on a phone screen while it still feels like night
const FILL = new THREE.HemisphereLight('#a8c4e8', '#24302a', 0); W.scene.add(FILL); W.under.hide.push(FILL);
const MOON = new THREE.DirectionalLight('#c8d8ff', 0); MOON.position.set(70, 30, 20); MOON.target.position.set(84, 0, -2); W.scene.add(MOON, MOON.target); W.under.hide.push(MOON);
function setMist(c) { W.scene.fog.color.set(c); W.water.material.uniforms.fogColor.value.set(c); }   // the scene's mist and the water's own
function setDim(on) { S.dim = on; document.body.classList.toggle('dimmed', on); sfx.play(on ? 'hood' : 'unhood'); buzz(10); }
function rainTick(dt) {
  const R = S.rain || (S.rain = { k: 0, left: 0, next: 70, n: 0 }), may = S.gate && (S.mode === 'play' || S.mode === 'under') && !S.final && !S.free;
  if (may) { if (R.left > 0) R.left -= dt; else if ((R.next -= dt) <= 0) { R.left = 20; R.next = 110 + Math.random() * 70; R.n = 0; R.cd = 5; toast('Rain is coming. It puts out lamps left in the open.', 3); } }
  const want = may && R.left > 0 ? 1 : 0; R.k += (want - R.k) * Math.min(1, dt / 2.5);
  RAIN.visible = R.k > .02; RAIN.material.opacity = .3 * R.k;
  const c = camT; RB[0] = c.x - 13; RB[1] = -.6; RB[2] = c.z - 9; RB[3] = c.x + 13; RB[4] = 9; RB[5] = c.z + 7; RAIN.userData.box = RB;
  if (RAIN.visible) RAIN.userData.update(S.t, [-5, 0]);
  if (W.scene.fog) W.scene.fog.density = (S.ch3 ? .034 : .028) + .012 * R.k; sfx.setRain?.(R.k);
  // during a shower, now and then an exposed lamp near Wick gutters out (never in gentle mode, at most three a shower)
  if (want && !S.gentle && R.n < 3 && (R.cd -= dt) <= 0) { R.cd = 4 + Math.random() * 3; const p = wick.root.position;
    const L = EXPOSED.filter(L => L.on && !L.carried && flat(p, L.group.position) < 14).sort(() => Math.random() - .5)[0];
    if (L) { R.n++; L.on = false; L.mine = false; L.sync(); sfx.play('gutter'); if (!S.rainSaid) { S.rainSaid = true; toast('The rain put a lamp out. Your lantern can light it again.', 4); } } }
}
function mothTick(dt, t) {
  const p = wick.root.position, bright = !S.dim && S.mode === 'play' && S.oil > 0; let any = false;
  for (const s of SWARMS) { s.on = !!S.gate; if (!s.on) continue; if (s.update(dt, t, p, bright, S.ups.keen ? 1.45 : 1)) any = true; }
  if (any) { S.oil = Math.max(0, S.oil - dt * .4); S.mothT = (S.mothT || 0) - dt; if (S.mothT <= 0) { S.mothT = .5; sfx.play('flutter'); }
    if (!S.mothSaid) { S.mothSaid = true; const K = KEY(); toast(`Moths are smothering your lantern! Press ${K.dim} to hood it and they'll lose interest.`, 5); } }
  if (S.gate) document.body.classList.add('hasdim');
}
const posts = [...LAMPS.filter(L => L.kind !== 'portable').map(L => [L.group.position.x, L.group.position.z]), [-11.6, 3.4], ...W.hooks.map(h => [h.group.position.x, h.group.position.z])].map(([x, z]) => ({ x, z, r: .18 }));
const pipPost = { x: W.pipAt.x, z: W.pipAt.z, r: .26 };
posts.push({ x: W.hobbAt.x, z: W.hobbAt.z, r: .3 }, { x: W.magsAt.x, z: W.magsAt.z, r: .3 }, { x: W.bramAt.x, z: W.bramAt.z, r: .3 }, pipPost, { x: W.corinAt.x, z: W.corinAt.z, r: .3 });
CASKS.forEach(k => posts.push({ x: k.at.x, z: k.at.z, r: .28 })); CANDLES.forEach(c => posts.push({ x: c.at.x, z: c.at.z, r: .1 }));

// —— Rendering size: phones render fewer pixels and fewer blur taps; slow devices step down further ——
let scale = +(QS.get('scale') || (MOBILE ? Math.min(devicePixelRatio, 1.6) : Math.min(devicePixelRatio, 2))); const baseScale = scale;
try { if (localStorage.getItem('undershade.lowq')) { scale *= .7; } } catch (e) { }
let post = null;
function resize() {
  const w = innerWidth, h = innerHeight, Wp = Math.max(2, Math.round(w * scale)), Hp = Math.max(2, Math.round(h * scale));
  renderer.setSize(Wp, Hp, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (!post) post = makePost(renderer, W.scene, camera, Wp, Hp, { taps: MOBILE ? 28 : 64, msaa: MOBILE ? 2 : 4 }); else post.setSize(Wp, Hp);
  post.dof.scale = Hp / 1080;
}
resize(); addEventListener('resize', resize);

// —— State ——
const START = new THREE.Vector3(-10.6, 0, 6.6);
const S = { gentle: (() => { try { return localStorage.getItem('undershade.gentle') === '1'; } catch (e) { return false; } })(), slowN: 0, noBloom: false, rose: false, col: 'amber', ups: {}, spent: 0, notes: {}, talked: {}, gate: 0, dashCd: 0, lastMv: { x: 0, y: 1 }, stage: 0, east: false, seen: 0, caught: 0, shake: 0, glass: 0, stuckT: 0, zone: '', zones: {}, time: 0, inv: 0, check: null, metC: false, pulley: null, mode: 'title', oil: 1, carry: null, k: 0, t: 0, sinkFrom: new THREE.Vector3(), seenUnder: false, crossed: false, wt: 0, toastT: 0, hintTxt: '', intro: 0, can: 3, hard: {} };
wick.root.position.copy(START); S.check = START.clone(); S.lowQ = scale < baseScale;
const camT = new THREE.Vector3(-6, .8, 3), camP = new THREE.Vector3();
let camDist = 20, camExtra = 1.6;

function walkable(x, z, under) {
  if (x < BOUNDS.x0 || x > BOUNDS.x1 || z < BOUNDS.z0 || z > BOUNDS.z1) return false;
  if (under) return G.isShadow(x, z);
  return G.isLand(x, z);
}
const inPost = (x, z) => posts.some(c => (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r);
const R0 = .2;
const free = (x, z, u) => walkable(x, z, u) && walkable(x + R0, z, u) && walkable(x - R0, z, u) && walkable(x, z + R0, u) && walkable(x, z - R0, u);
function tryMove(p, dx, dz, u) {
  const stuck = !free(p.x, p.z, u);
  const sy = G.surfAt(p.x, p.z), step = (x, z) => u || Math.abs(G.surfAt(x, z) - sy) <= .65 || (S.final && S.final.blocked && false);
  const ok = (x, z) => (free(x, z, u) || (stuck && walkable(x, z, u))) && step(x, z) && stairOpen(x, z, u);
  if (ok(p.x + dx, p.z)) p.x += dx; else if (Math.abs(dx) > 1e-4) { for (const s of [1, -1]) if (ok(p.x + dx * .7, p.z + s * Math.abs(dx) * .7)) { p.x += dx * .7; p.z += s * Math.abs(dx) * .7; break; } }
  if (ok(p.x, p.z + dz)) p.z += dz; else if (Math.abs(dz) > 1e-4) { for (const s of [1, -1]) if (ok(p.x + s * Math.abs(dz) * .7, p.z + dz * .7)) { p.z += dz * .7; p.x += s * Math.abs(dz) * .7; break; } }
  if (!u) for (const c of posts) {   // posts are round: slide around them
    const ex = p.x - c.x, ez = p.z - c.z, d = Math.hypot(ex, ez), m = c.r + R0;
    if (d < m) { const k = (m - d) / (d || 1); const nx = p.x + ex * k, nz = p.z + ez * k; if (walkable(nx, nz, u)) { p.x = nx; p.z = nz; } }
  }
}
const canSink = () => !S.carry && G.isShadow(wick.root.position.x, wick.root.position.z);
const canRise = () => walkable(wick.root.position.x, wick.root.position.z, false) && !inPost(wick.root.position.x, wick.root.position.z);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function actTarget() {
  const p = wick.root.position; let best = null, bd = 1.45;
  const c = (d, o) => { if (d < bd) { bd = d; best = o; } };
  if (S.carry) { for (const h of W.hooks) if (!h.lamp) c(flat(p, h.pos), { kind: 'hang', h }); return best; }
  if (!S.clapper && flat(p, W.clapper.at) < 1.0 && p.y > -.35) c(flat(p, W.clapper.at) - .4, { kind: 'clap' });
  c(flat(p, W.sluice.at) - .3, { kind: 'sluice' });
  if (p.y > 2.2 && flat(p, W.rope.at) < 1.3) c(.1, { kind: 'ring' });
  for (const L of LAMPS) {
    if (L.barge || L.warden || L.boatLamp || Math.abs(L.group.position.y - p.y) > 1.1) continue;
    const d = flat(p, L.group.position) - .15;
    if (!L.on) c(d, { kind: 'light', L }); else if (L === LB) c(d, { kind: 'take', L }); else if (L === LC && !S.pulley) c(d, { kind: L.lowered ? 'raise' : 'lower', L });
    else if (DOUSE.has(L.id) && !(S.t - (L.litT ?? -9) < 1.4) && !S.kindle) c(d + .6, { kind: 'douse', L });   // a lit lamp can be pinched out, but only if nothing else is nearer
  }
  for (const k of CASKS) c(flat(p, k.at) - .3, { kind: 'fill', k });
  if (!S.free) for (const cd of CANDLES) if (cd.ch === chNow() && !cd.on) c(flat(p, cd.at) - .1, { kind: 'candle', c: cd });
  c(flat(p, W.gate) - .55, { kind: 'gate' });
  if (p.x < 21.2) c(flat(p, W.marketGate) - .5, { kind: 'gate2' });
  for (const n of W.notes) c(flat(p, n.pos) - .25, { kind: 'read', n });
  for (const f of FOLK) c(flat(p, f.pos) - .35, { kind: 'talk', f });
  for (const e of ERR) if (!e.got && S.talked[e.who]) c(flat(p, e.at) - .3, { kind: 'pick', e });
  if (S.ch2 === 1 && p.z < -10) c(flat(p, W.beacon.at) - .4, { kind: 'beacon' });
  return best;
}
const LABEL = { douse: 'Douse', fill: 'Fill', candle: 'Light', beacon: 'Light', clap: 'Take', sluice: 'Turn', ring: 'Ring', light: 'Light', take: 'Take', hang: 'Hang', gate: 'Gate', gate2: 'Gate', lower: 'Lower', raise: 'Raise', read: 'Read', talk: 'Talk' };
function pulley(L, low) { S.pulley = { L, from: L.h, to: low ? L.low : L.high, t: 0, low }; sfx.play('crank'); }

// short vibrations on Android (no effect where the browser has none); can be turned off in the pause menu
let buzzOn = true; try { buzzOn = localStorage.getItem('undershade.buzz') !== '0'; } catch (e) { }
const buzz = p => { if (buzzOn && navigator.vibrate && S.mode !== 'title') try { navigator.vibrate(p); } catch (e) { } };
function toast(msg, dur = 3) { ui.toast.textContent = msg; ui.toast.classList.add('on'); S.toastT = dur; }
function lightLamp(L) {
  if (costsOil(L)) S.can = Math.max(0, S.can - 1);
  L.on = true; L.mine = costsOil(L); L.litT = S.t; L.boost = 2.6; L.sync(); sfx.play('light'); F.burst(L.light.position); S.shake = .12; if (L.peat) { L.burn = L.peat * (S.gentle ? 2 : 1); L.fade = 1; } progress();
  if (L === FL) fenLight(); else if (L === K1) toast(S.peatSaid ? 'The peat catches again.' : 'Peat burns hot and quick. The creels throw an amber shadow to the islet, but not for long.', 4); else if (L === K3) toast('The windpump throws its amber shadow out over the water. The peat won\'t last.', 4); else if (L === K2) toast('A rose lamp. The drying rack\'s rose shadow runs east across the channel.', 4);
  else if (L === BL) bellLamp(); else if (L === LG) openGate(); else if (L === LA) toast(S.metA ? 'The lamp throws real shadows again.' : 'The lamp throws real shadows now. It took a measure of oil from your can.', 4); else if (L.col === 'rose' && !S.metRose) { S.metRose = true; toast(S.rose ? 'A rose flame. Its shadows only hold you through rose glass.' : 'A rose flame. Its shadows look different, somehow.', 4); }
  else if (L === R2 || L === M2) { if (R2.on && M2.on) toast('Two lamps, two colours of shadow, crossing over the moat.', 4); } else if (L === LC && !S.metC) { S.metC = true; toast('A lamp on a rope. Lower it and its shadows grow long.', 4); }
  else if (L === PA) toast('The crates throw an amber shadow out along the pier, over the water.', 4); else if (L === PR) toast('A rose lamp. The mooring post throws its rose shadow out toward the rock.', 4);
  if (L === LA) S.metA = true;
  react('lamp', L);
}
function lightCandle(c) {
  S.can = Math.max(0, S.can - 1); c.on = true; c.litT = S.t; c.fl.visible = true; sfx.play('candle'); F.twinkle(v3c.copy(c.at).setY(.85)); progress();
  const mine = CANDLES.filter(q => q.ch === c.ch), lit = mine.filter(q => q.on).length;
  if (lit === 3 && !S.hard[c.ch]) { S.hard[c.ch] = 1; sfx.play('upgrade'); buzz([20, 40, 20]); const gift = c.ch === 1 ? 'Hobb will hear of this: +1 shade-glass for Mags.' : 'Somewhere a lamplighter laughs. Your can and lantern are full.';
    if (c.ch === 1) S.bonus = (S.bonus || 0) + 1; else { S.can = capOf(); S.oil = 1; } toast(`All three warden's candles burn at once. You took the hard way. ${gift}`, 6); save(); }
  else if (!S.hard[c.ch]) toast(S.candleSaid ? `Warden's candle ${lit} of 3.` : `A warden's candle, ${lit} of 3 on this round. Get all three burning at once, before the warden puts them out. It's the hard way.`, S.candleSaid ? 2.5 : 6);
  S.candleSaid = true; react('candle', c);
}
const v3c = new THREE.Vector3();
function doAct() {
  const a = actTarget(); if (!a) { if (S.carry) toast('Hang the lamp on one of the iron hooks.'); return; }
  if (S.kindle && (a.L === S.kindle.L || a.c === S.kindle.L)) return;   // already kindling this one: a second tap doesn't start it over
  if (a.kind === 'light' && (a.L === F1 || a.L === F2)) { S.kindle = { L: a.L, t: 0, dur: 1.1 }; sfx.play('crank'); return; }
  if ((a.kind === 'light' || a.kind === 'candle') && S.dim) { sfx.play('nope'); toast(`Your lantern is hooded. Press ${KEY().dim} to unhood it and light the ${a.kind === 'candle' ? 'candle' : 'lamp'}.`, 3); return; }
  if (a.kind === 'beacon') { if (S.dim) { sfx.play('nope'); toast(`Your lantern is hooded. Press ${KEY().dim} to unhood it.`, 3); return; } lightBeacon(); return; }
  if (a.kind === 'light' || a.kind === 'candle') {
    const L = a.kind === 'candle' ? a.c : a.L;
    if ((a.kind === 'candle' || costsOil(L)) && S.can < 1) { sfx.play('nope'); toast(S.canSaid ? 'Your oil can is empty.' : 'Your oil can is empty. Fill it at a cask or from someone with oil, or pinch out a lamp you lit to take its oil back.', 4); S.canSaid = true; return; }
    if (S.ups.hood) { S.kindle = { L, t: 0, dur: .6, candle: a.kind === 'candle' }; sfx.play('crank'); return; }   // the hooded flame's cost: lighting takes a moment, standing still
    if (a.kind === 'candle') lightCandle(L); else lightLamp(L);
  } else if (a.kind === 'douse') { const L = a.L; L.on = false; L.mine = false; L.sync(); sfx.play('snuff'); F.twinkle(L.light.position); progress();
    if (S.can < capOf()) { S.can++; toast(S.douseSaid ? 'You pinch it out and pour its oil back into your can.' : 'You pinch the lamp out and pour its oil back into your can. Its light is gone, and so is what it lit: the shadows it broke are whole again.', S.douseSaid ? 2.5 : 5); }
    else toast('You pinch the lamp out. Your can is full, so its oil spills.', 3);
    S.douseSaid = true;
  } else if (a.kind === 'fill') { const cap = capOf(); if (S.can >= cap) { sfx.play('nope'); toast('Your oil can is already full.', 2.5); } else { S.can = cap; sfx.play('fill'); buzz(12); toast(S.fillSaid ? 'You fill your oil can.' : `You fill your oil can from the cask: ${cap} measures. Each lamp you light takes one.`, S.fillSaid ? 2.5 : 4); S.fillSaid = true; save(); }
  } else if (a.kind === 'lower' || a.kind === 'raise') { pulley(a.L, a.kind === 'lower'); progress();
  } else if (a.kind === 'take') {
    const L = a.L; if (L.hook) { L.hook.lamp = null; L.hook = null; } L.carried = true; S.carry = L; S.carryGrid = 0; sfx.play('take');
  } else if (a.kind === 'hang') {
    const L = S.carry; L.group.position.copy(a.h.pos); L.carried = false; a.h.lamp = L; L.hook = a.h; S.carry = null; L.sync(); sfx.play('hang'); progress();
    if (a.h === W.hooks[1]) toast("Look how far the pier's shadow reaches.");
  } else if (a.kind === 'gate') { sfx.play('nope'); toast("The gate is locked. Its shadow isn't."); }
  else if (a.kind === 'gate2') { sfx.play('nope'); toast("Barred from the far side. Its shadow isn't, if the glass is right."); }
  else if (a.kind === 'read') { a.n.read = true; S.notes[a.n.id] = 1; sfx.play('page'); story(NOTE[a.n.id][0], NOTE[a.n.id][1], true); save(); }
  else if (a.kind === 'talk') talk(a.f);
  else if (a.kind === 'pick') { a.e.got = true; a.e.g.visible = false; sfx.play('take'); buzz(15); toast(a.e.kind === 'box' ? "Harmon's tinderbox. Hobb is waiting for it in Lamp Square." : "Bram's brass whistle. Take it back to him on the market quay.", 4); save(); }
  else if (a.kind === 'sluice') { const hi = LOW.target !== LOW.hi; W.setLevel(hi); sfx.play('crank'); toast(hi ? 'You wind the sluice shut. The Low Ward begins to fill.' : 'You wind the sluice open. The water drains, and the shadows stretch as it falls.', 4); }
  else if (a.kind === 'clap') { S.clapper = true; W.clapper.g.visible = false; sfx.play('upgrade'); buzz([20, 40, 20]); toast("Ostrel's clapper. Heavy and warm. Now the bell can speak.", 4); ui.goal.textContent = BL.on ? 'Climb the tower stair and ring the bell' : 'Light the Bell Lamp, then climb the stair'; progress(); }
  else if (a.kind === 'ring') { if (!S.clapper) { sfx.play('nope'); toast('The bell has no clapper. It would only thud.', 3); } else win(); }
}

// —— Story: notes left around the town, and two people still awake ——
const NOTE = {
  decree: ['A notice nailed to the lamp post', '<p class="note">By order of the Wardens: every lamp in the town stays dark until the Bell speaks again. Any light found burning will be put out.</p><p>Someone has scratched underneath: <i>and who is going to tell the Bell?</i></p>'],
  child: ['A note tucked into a crate', '<p class="note">Gran says the Snuffers used to be lamplighters. She says they still walk their old rounds, putting out the lamps they used to keep lit, because the Wardens told them to. I left my candle in the window anyway.</p><p>Harmon</p>'],
  log: ['A torn page from the Wardens\' log', '<p class="note">The frost cracked the Bell and it will not ring. Ostrel the bell keeper took the last of the shade-glass up the tower to mend it. He has not come down. Lamps out by order until he does.</p>'],
  barge: ['A painted board by the water', '<p class="note">Barge rules. The lamp barge works the market reach all night. By order of the bell keeper, its lamp is never to be put out, whatever the Wardens say.</p><p>Someone has added, in chalk: <i>the shutters make a bridge, if you are small enough.</i></p>'],
  garden: ['A note pinned to the hedge', '<p class="note">Ostrel kept this garden so the lamplighters had somewhere to sit at the end of their rounds. Nobody comes now. I still water it.</p><p>Hobb</p>'],
  ostrel: ['A letter weighted with a stone', '<p class="note">If you are reading this, you came the shadow way. The Bell is lit from below: light the lamp at its foot. Its voice is in the clapper, and I took that down to the Low Ward to mend.</p><p>Ostrel</p>'],
  keeper: ['The keeper\'s log, on the landing', '<p class="note">Night of the frost. Oil for one more night. The lens room door has swollen shut again; I am going ashore for a crowbar and more oil. Nell, if you read this, keep the customs lamp burning. Its blue shadow is the way back to the rock if the boat is gone.</p>'],
  harbour: ['A chalked board by the boathouse', '<p class="note">Harbour notice. No lights, by order of the Wardens. Ships to stand off until the Bell speaks.</p><p class="note">Underneath, in another hand: <i>The Bell has spoken. Light the tower.</i></p>'],
  ward: ['A sign on the shelf', '<p class="note">The Low Ward. Mind the water. The sluice wheel drains the ward or lets it fill; the old channel down the middle never drains.</p>'],
  tally: ["Corin's tally board, by the hut", '<p class="note">Nights out here: thirty-one. Oil: one flask, half gone.</p><p class="note">The pale warden wades the drowned causeway, the west end to the last stake and back. His lamp breaks every shadow it touches, whatever the colour. He rests longest at the west end, by the old creels.</p><p class="note">Fen Light still dark. No boat will find the channel without it.</p>'],
  fen: ['An order nailed to the windpump', '<p class="note">By order of the Wardens: the Fen Light stays dark and the marsh is closed. The Lantern Warden walks the causeway until the Bell speaks.</p><p>Underneath, in chalk: <i>It has spoken. Somebody tell him.</i></p>'],
  flood: ['A note tied to the clapper', '<p class="note">I mended the clapper, and then the sluice jammed and the water came up around me. If you find this, carry it up the outside stair and ring. The Head Warden will follow you. He thinks the dark is kinder. It is not.</p><p>Ostrel</p>'],
};
function story(who, html, note) { if (S.moodNote && !note) { html += S.moodNote; S.moodNote = ''; } if (S.fillNote && !note) { html += `<p class="note">${S.fillNote} fills your oil can.</p>`; S.fillNote = null; } ui.story.querySelector('#storywho').textContent = who; $('storytxt').innerHTML = html; openCard(ui.story); $('storyok').textContent = note ? 'Put it back' : 'Go on'; }
let cardOpen = null, cardNext = null;
function openCard(el) { if (cardOpen) cardOpen.classList.remove('on'); cardOpen = el; el.classList.add('on'); S.paused = true; S.pausedDrawn = false; clock.getDelta(); setTimeout(() => (el.querySelector('.up:not([disabled])') || el.querySelector('.btn')).focus(), 50); }
function closeCard() { if (!cardOpen) return; cardOpen.classList.remove('on'); cardOpen = null; S.paused = false; clock.getDelta(); input.clear(); const f = cardNext; cardNext = null; if (f) f(); }
// —— A town that reacts (version two, depth): what the townsfolk say changes with the lamps you've lit and the errands you've
// done; they call out when you light a lamp near them; windows near lit lamps wake; Harmon moves to Lamp Square ——
const townLamps = () => LAMPS.filter(L => inTown(L) && !L.barge && L !== F1 && L !== F2);
function mood(who) {
  const T = townLamps(), lit = T.filter(L => L.on).length, E = w => ERR.find(e => e.who === w), P = t => `<p>${t}</p>`;
  if (who === 'hobb') return P(lit <= 2 ? 'Still dark out there. Every lamp you light, somebody behind those shutters sits up in bed.' : lit < T.length / 2 ? `${lit} lamps burning. I can see windows waking on the far quay.` : 'Half the town is lit! I haven\'t seen the square like this since the frost.')
    + (E('bram').done ? P("And Bram's been whistling on the quay all night. Your doing, I hear.") : '') + (S.hard[1] ? P("Harmon says somebody lit the wardens' own candles on the north quay, right under the old Snuffer's nose. Cheeky.") : '');
  if (who === 'bram') return (W.lamps.GL.on ? P("You lit Ostrel's garden lamp! I can see the pear trees from here.") : '') + (!M1.on ? P("Somebody pinched out the lamp by the gate. Less light on the quay, more room for the barge's shadow.") : '') + (E('pip').done ? P("Hobb's boy came running past with an oil jug. Haven't seen him smile since the frost.") : '');
  if (who === 'pip') return E('pip').done ? P('Master Hobb lets me carry oil again. If your can runs dry, come and find me.') + (LA.on ? P('You lit our lamp on Lampwick Quay. Gran opened her shutters to look.') : '') : '';
  if (who === 'nell') return PA.on && PR.on ? P("The pier lamp and the net-rack lamp, both burning! The fishermen's wives are out on the wharf to look.") : PA.on || PR.on || HW.on ? P('One more lamp on the wharf. The fishermen are opening their doors.') : '';
  if (who === 'corin') return K2.on ? P("That rose lamp's been dark thirty nights. It's a good colour, isn't it.") : '';
  return '';
}
const BARKS = { hobb: ["That's the way, little one!", 'Another! Hear the shutters going up?', 'Forty years I lit that. Looks better when you do it.'], mags: ['Lovely colour on that.', "Ha! The Wardens'll hate that.", "Mind, a Snuffer will be along to look."],
  bram: ["Now that's a sight from the quay!", "Light 'em all, I say."], pip: ['You lit it! Can I carry the oil next time?', "Gran's opening her shutters!"], nell: ['Dad will see that from the marsh!', 'The fishermen are coming out to look.'], corin: ["There's a sight.", 'Thirty-one nights I watched that dark.'] };
const FOLKNAME = { hobb: 'Hobb', mags: 'Mags', bram: 'Bram', pip: 'Harmon', nell: 'Nell', corin: 'Corin' };
function react(kind, L) {
  const at = L.group ? L.group.position : L.at, now = S.t; S.barkT = S.barkT || {};
  const f = FOLK.filter(f => f.m.visible !== false && flat(f.pos, at) < 11 && flat(f.pos, wick.root.position) < 14 && now - (S.barkT[f.who] ?? -99) > 25).sort((a, b) => flat(a.pos, at) - flat(b.pos, at))[0];
  if (!f || now - (S.barkT.any ?? -99) < 6) return; S.barkT[f.who] = S.barkT.any = now;
  const pool = kind === 'candle' ? ["A warden's candle? Cheeky.", "That'll bring a warden running!"] : BARKS[f.who]; bark(f, pool[(S.barkN = (S.barkN || 0) + 1) % pool.length]);
}
const barkEl = $('bark'); let barkF = null, barkT = 0;
function bark(f, line) { barkF = f; barkT = 3.4; barkEl.innerHTML = `<b>${FOLKNAME[f.who]}</b>${line}`; barkEl.classList.add('on'); }
const HARMON_SQ = new THREE.Vector3(13.2, 0, -2.75);
function harmonToSquare() { const f = FOLK.find(f => f.who === 'pip'); f.pos.copy(HARMON_SQ); f.m.position.copy(HARMON_SQ); pipPost.x = HARMON_SQ.x; pipPost.z = HARMON_SQ.z; }
function harmonHome() { const f = FOLK.find(f => f.who === 'pip'); f.pos.copy(W.pipAt); f.m.position.copy(W.pipAt); pipPost.x = W.pipAt.x; pipPost.z = W.pipAt.z; }
const OILFOLK = { hobb: 'Hobb', pip: 'Harmon', mags: 'Mags', nell: 'Nell', corin: 'Corin' };
function talk(f) {
  sfx.play('talk'); S.talked[f.who] = (S.talked[f.who] || 0) + 1;
  S.moodNote = S.talked[f.who] > 1 ? mood(f.who) : '';
  if (OILFOLK[f.who] && (f.who !== 'pip' || ERR[0].done) && S.can < capOf()) { S.can = capOf(); S.fillNote = OILFOLK[f.who]; sfx.play('fill'); save(); }
  const E = who => ERR.find(e => e.who === who);
  if (f.who === 'corin') {
    if (S.ch3 === 2) story('Corin', '<p>There she is, at the oars. Thirty-one nights, and she still rows like her mother. Thank you, Wick.</p>');
    else if (S.talked.corin > 1) story('Corin', `<p>Watch the Lantern Warden, not the water. When he wades to the west end, by the creels, his light can't reach the rack's shadow. That's when you go.</p><p>Past the channel, the windpump's peat lamp and the old sea-blue channel lamp will take you to the mound.</p>`);
    else { story('Corin, the lighthouse keeper', '<p>It was you who lit the lighthouse? I saw the beam come round and I nearly wept. I\'m Corin, Nell\'s father. I keep that light.</p><p>The night of the frost I came ashore for oil, and the Wardens shut the harbour behind me. I\'ve been out here since, trying to get home through the reeds. That little blue lamp was all I had to answer with.</p><p>There\'s a warden out here who doesn\'t snuff lamps. He carries one, a pale one, and where its light falls, shadows come apart. He wades that drowned causeway all night.</p><p>Past him, on the mound, is the Fen Light. Boats used it to find the channel through the marsh. Light it, and Nell can row in and fetch me.</p>');
      cardNext = () => { S.oil = 1; sfx.play('oil'); ui.goal.textContent = 'Light the Fen Light on the mound'; save(); toast('Corin filled your lantern from his flask.', 3); }; }
    return; }
  if (f.who === 'nell' && S.ch3 === 2) { story('Nell', "<p>He's thinner than I remember, and he smells of eels. I don't care. Thank you, Wick.</p>"); return; }
  if (f.who === 'nell') {
    if (!S.sea) { story('Nell, the keeper\'s daughter', '<p>You lit the Bell! I heard it all the way out here. But look: the lighthouse is still dark, and there\'s a ship out there waiting to come in.</p><p>Dad went ashore for oil the night of the frost and the Wardens never let him back. The boat\'s gone, but you don\'t need a boat, do you? I saw you walk through shadows.</p><p>Take this. It\'s a sliver of the old lens. Sea-blue glass. The customs lamp across the water still burns sea-blue.</p>');
      cardNext = () => { S.sea = true; document.body.classList.add('hassea'); sfx.play('glass'); save();
        story('Sea-blue glass', `<p>Your lantern can wear three glasses now: amber, rose and sea-blue. Press ${KEY().glass} to go through them.</p><p>Out past the pier, three shadows reach for the rock. In the underside, change glass wherever two of them cross.</p>`); }; }
    else if (S.ch2 === 2) story('Nell', '<p>Look at it turn! Dad will see that from the far shore. Thank you, Wick.</p>');
    else story('Nell', '<p>The crates throw amber, the first mooring post throws rose, and the customs lamp makes the second post\'s shadow sea-blue. Change glass where they cross.</p>');
    return; }
  if (f.who === 'pip') { const e = E('pip');
    if (e.done) story('Harmon, lantern apprentice', '<p>Master Hobb says you found my tinderbox! He says I can carry oil to the market again, if the Snuffers ever stop.</p>');
    else if (e.got) story('Harmon, lantern apprentice', '<p>You found it! Don\'t give it to me, give it to Master Hobb in Lamp Square. He\'s the one who\'ll box my ears for losing it.</p>');
    else story('Harmon, lantern apprentice', '<p>I\'m Harmon. Hobb\'s apprentice, when there were lamps to carry oil for.</p><p>I dropped my tinderbox when a Snuffer came along the quay, past the locked wall, near the old bridge. If you\'re going that way, would you take it to Master Hobb? He\'s in Lamp Square, across the canal.</p>');
    return; }
  if (f.who === 'bram') { const e = E('bram');
    if (e.done) story('Bram, barge hand', '<p>That barge has never stopped. Lamp\'s been lit thirty years. The Snuffers leave it alone; they say the canal owns it.</p>');
    else if (e.got) { e.done = true; S.bonus = (S.bonus || 0) + 1; S.oil = 1; sfx.play('upgrade'); buzz([20, 40, 20]); save();
      story('Bram, barge hand', '<p>My whistle! Found in the garden, was it? I dropped it reaching for a pear.</p><p>Here, this came up in my net last week. Shade-glass, the glazier calls it. And let me top up that lantern of yours.</p><p class="note">+1 shade-glass for Mags, and a full lantern.</p>'); }
    else story('Bram, barge hand', '<p>Evening. I work the lamp barge, or I did, before the Wardens stopped the market.</p><p>When the barge passes, her shutters throw shadows clean across the canal. I lost my brass whistle in Ostrel\'s garden over the water. If the shadows ever carry you there, I\'d thank you for it.</p>');
    return; }
  if (f.who === 'hobb' && E('pip').got && !E('pip').done) { const e = E('pip'); e.done = true; S.bonus = (S.bonus || 0) + 1; S.oil = 1; sfx.play('upgrade'); buzz([20, 40, 20]); save();
    story('Hobb', '<p>Harmon\'s tinderbox! The boy would lose his own boots. Thank you, little one.</p><p>Here, a sliver of shade-glass I\'ve kept since the Bell cracked. Mags will know what to do with it. And let me fill your lantern.</p><p>I\'ll send for the boy. He can carry oil again, now he has his tinderbox.</p><p class="note">+1 shade-glass for Mags, and a full lantern. Harmon will wait in Lamp Square with oil for your can.</p>');
    cardNext = () => { harmonToSquare(); const h = FOLK.find(f => f.who === 'pip'); bark(h, "I'm here, Master Hobb! Oil for anyone who needs it."); }; return; }
  if (f.who === 'hobb') {
    if (!S.gate) story('Hobb, who used to light this square', '<p>Forty years I lit these lamps. Then the frost cracked the Bell, the Wardens said "dark until it speaks", and the lamplighters went back out to put the lamps out instead.</p><p>You\'ve met them on the quays. Light the great lamp, little one. The east gate is chained to it.</p>');
    else if (!S.rose) story('Hobb', '<p>Hear that? The east gate, open again. That\'s Bellmarket past it. Mags keeps the glass stall, and she never sleeps. Show her that lantern.</p>');
    else story('Hobb', '<p>The Bell tower is across the moat, and there\'s no bridge any more. But you don\'t need bridges, do you.</p>');
    return;
  }
  if (!S.rose) {
    story('Mags, glazier', '<p>A lit lantern! I haven\'t seen one in a month. Here, take this: rose glass, my own work.</p><p>Rose lamps throw rose shadows, and those only hold you while your lantern wears rose glass. Amber shadows want amber glass. You can change it any time.</p><p>And if you find shade-glass down in the shadows, bring it to me. I can grind it into your lantern.</p>');
    cardNext = () => { S.rose = true; document.body.classList.add('hasrose'); $('gkey').hidden = false; sfx.play('glass'); progress();
      const key = MOBILE || input.touchUsed ? 'the <b>Glass</b> button' : '<b>G</b>';
      story('Rose glass', `<svg viewBox="0 0 240 92" width="100%" style="max-height:120px;display:block;margin:0 0 8px" aria-hidden="true"><rect width="240" height="92" fill="#2b1622"/>
        <polygon points="14,46 118,26 118,66" fill="#efcf96"/><polygon points="226,46 92,22 92,70" fill="#f6b4ca"/><polygon points="92,30 118,26 118,66 92,62" fill="#efcf96" opacity=".55"/>
        <circle cx="105" cy="46" r="7" fill="#d8345f" stroke="#fff2d8" stroke-width="2"/><text x="40" y="86" fill="#efcf96" font-size="11" font-family="monospace">amber shadow</text><text x="160" y="86" fill="#f6b4ca" font-size="11" font-family="monospace">rose shadow</text></svg>
        <p>Your lantern holds one glass at a time, and only shadows of that colour hold you in the underside.</p><p>Where an amber shadow and a rose one overlap, press ${key} to change glass and step from one into the other. Down below, the other colour's shadow shows as a faint dotted pattern.</p>`); };
    return;
  }
  shop();
}
// Mags' grinding (version two, depth): four branches, each a first grind (2 glass) and a deeper one (3 glass) that needs it.
// Every grind changes the flame both ways. There is not enough glass in town for all eight, and Mags will take one back
// (and give the glass back) if nothing ground on top of it.
const UPS = [
  ['Flame', 'burn', 'A longer burn', 'Your lantern drains half as fast in the underside.', 'It glows brighter: Snuffers see you a little further off in the dark.', 2, null],
  ['Flame', 'deep', 'A deep well', 'Your oil can holds one more measure.', 'A heavier lantern: you walk a little slower in the town.', 3, 'burn'],
  ['Shadow', 'dash', 'Shadow dash', 'In the underside, Act lunges you across a short gap, if there is shadow on the far side.', 'Each dash burns a good gulp of lantern oil.', 2, null],
  ['Shadow', 'stride', 'Long stride', 'You move faster in the underside.', 'You rise with a splash: a Snuffer close by hears it and comes to look.', 3, 'dash'],
  ['Hood', 'hood', 'A hooded flame', 'Snuffers see less of you in the dark, and a catch costs less oil.', 'Lamps and candles take a moment to light, and you must stand still.', 2, null],
  ['Hood', 'quiet', 'Soft soles', 'Snuffers grow suspicious of you more slowly.', 'You walk a little slower in the underside.', 3, 'hood'],
  ['Eye', 'keen', 'Keen eye', 'Shade-glass glints faintly in the town too, and your map shows where it hides.', 'Your lantern catches moths\' eyes from further away.', 2, null],
  ['Eye', 'sense', "Warden's ear", 'When a Snuffer goes to check a lamp, you hear where, and your map shows the Snuffers.', 'Listening through the shadows: your lantern drains faster in the underside.', 3, 'keen'],
];
const UPNAME = Object.fromEntries(UPS.map(u => [u[1], u[2]]));
function shop() {
  const have = S.glass + (S.bonus || 0) - S.spent, box = $('ups'); box.innerHTML = '';
  const fill = S.fillNote ? 'I\'ve topped up your oil can. ' : ''; S.fillNote = null;
  $('shoptxt').textContent = fill + (have >= 2 ? `You have ${have} pieces of shade-glass. Every grind changes the flame, and nothing comes free. Pick what you can live with.` : have ? 'One piece of shade-glass. Find me one more and I can make you something. Or I can take a grind back.' : 'Shade-glass only shows itself down in the shadows. Bring me two pieces and I\'ll grind them into your lantern. I can take a grind back, too.');
  let branch = '';
  for (const [br, k, name, txt, cost, price, need] of UPS) {
    if (br !== branch) { branch = br; const hd = document.createElement('div'); hd.className = 'upbr'; hd.textContent = br; box.appendChild(hd); }
    const own = !!S.ups[k], child = UPS.find(u => u[6] === k && S.ups[u[1]]), locked = need && !S.ups[need];
    const b = document.createElement('button'); b.className = 'up' + (own ? ' own' : '') + (need ? ' deep' : '');
    b.disabled = own ? !!child : locked || have < price;
    b.innerHTML = `<div>${name}<small>${txt}</small><small class="cost">Costs you: ${cost}</small></div><span>${own ? (child ? 'Yours' : 'Yours<br><small>tap to return</small>') : locked ? `Needs ${UPNAME[need]}` : price + ' glass'}</span>`;
    b.addEventListener('click', () => {
      if (S.ups[k]) { if (UPS.find(u => u[6] === k && S.ups[u[1]])) return; delete S.ups[k]; S.spent -= price; S.can = Math.min(S.can, capOf()); sfx.play('glass'); save(); shop(); return; }
      if ((need && !S.ups[need]) || S.glass + (S.bonus || 0) - S.spent < price) return; S.ups[k] = 1; S.spent += price; sfx.play('upgrade'); save(); shop(); });
    box.appendChild(b); }
  if (cardOpen !== ui.shop) openCard(ui.shop);
}
function openGate() { S.gate = 1; S.gateT = 0; BOUNDS.x1 = 29.4; S.stage = Math.max(S.stage, 4); S.check.set(12.9, 0, -3.6); sfx.play('gate'); progress();
  ui.goal.textContent = 'Find a way to the bell tower'; toast('The great lamp is lit. Somewhere east, a chain gives and a gate swings open.', 5); }
const GL3 = { amber: ['#efcf96', '#ffb466', '#ffd9a0', 'Amber', 'amber'], rose: ['#f6b4ca', '#ff7ab0', '#ffb0d0', 'Rose', 'rose'], sea: ['#cfe4e8', '#7ad4ff', '#c0eeff', 'Sea-blue', 'sea'] };
function setGlass(c, quiet) {
  S.col = c; G.setGlass(c); G.update(); const q = GL3[c];
  PAPER.set(q[0]); post.fin.uniforms.paper.value.copy(PAPER); ring.material.color.copy(PAPER);
  wick.lamp.color.set(q[1]); wick.mat.emissive.set(q[2]);
  for (const k of ['rose', 'sea']) { document.body.classList.toggle(k, c === k); ui.lens.classList.toggle(k, c === k); ui.btnGlass.classList.toggle(k, c === k); }
  ui.lens.textContent = q[3]; ui.btnGlass.querySelector('small').textContent = q[4];
  if (!quiet) sfx.play('swap');
}
function swapGlass() { buzz(10);
  const own = ['amber', S.rose && 'rose', S.sea && 'sea'].filter(Boolean); if (own.length < 2) return;
  const p = wick.root.position; let c = own[(own.indexOf(S.col) + 1) % own.length];
  if (S.mode === 'under') { const ok = own.filter(k => k !== S.col && G.holdsFor(p.x, p.z, k));   // down here, only a glass whose shadow is under Wick's feet
    if (!ok.length) { sfx.play('nope'); toast(own.length > 2 ? "No other glass would hold you here. Find where the shadows cross." : `${c === 'rose' ? 'Rose' : 'Amber'} glass wouldn't hold you here. Find where the shadows cross.`, 3); return; }
    if (!ok.includes(c)) c = ok[0]; }
  setGlass(c); if (S.mode === 'under') F.splash(p, true);
}
function dash() {
  if (S.dashCd > 0) return; const p = wick.root.position, m = S.lastMv;
  for (let d = 1.9; d >= .7; d -= .1) { const x = p.x + m.x * d, z = p.z + m.y * d; if (free(x, z, true)) { S.dash = { fx: p.x, fz: p.z, tx: x, tz: z, t: 0 }; S.dashCd = 1.1; S.oil -= .14; sfx.play('dash'); F.splash(p, true); return; } }
  sfx.play('nope');
}

// —— The finale: the tower stair. Landings past the first lamp stay dark (no footing) until its damp wick is kindled. ——
const padAt = (x, z) => PADS.findIndex(b => x >= b[0] && x < b[2] && z >= b[1] && z < b[3]);
function stairOpen(x, z, u) { if (u) return true; const i = padAt(x, z), j = padAt(wick.root.position.x, wick.root.position.z); if (i < 0 || i === j) return true; return !((i >= 2 && !F1.on) || (i >= 4 && !F2.on)); }
const WPATH = [[27.9, 0, -4.6], [29.5, 0, -2.25], ...PADS.map(b => [(b[0] + b[2]) / 2 - .05, b[4], (b[1] + b[3]) / 2])].map(a => new THREE.Vector3(...a));
const WLEN = WPATH.slice(1).map((q, i) => q.distanceTo(WPATH[i]));
function pathAt(s) { let i = 0; while (i < WLEN.length - 1 && s > WLEN[i]) { s -= WLEN[i]; i++; } const k = Math.min(1, s / WLEN[i]); return [WPATH[i].clone().lerp(WPATH[i + 1], k), WPATH[i + 1].clone().sub(WPATH[i])]; }
function pathParam(p) { let best = 0, bd = 1e9, acc = 0; for (let i = 0; i < WLEN.length; i++) { const a = WPATH[i], b = WPATH[i + 1], ab = b.clone().sub(a), k = THREE.MathUtils.clamp(p.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1), d = a.clone().addScaledVector(ab, k).distanceTo(p); if (d < bd) { bd = d; best = acc + k * WLEN[i]; } acc += WLEN[i]; } return best; }
function bellLamp() {
  if (S.clapper) { ui.goal.textContent = 'Climb the tower stair and ring the bell'; toast('The Bell Lamp burns. Now the bell needs its clapper rung from the stair.', 4); }
  else { ui.goal.textContent = "Find the bell's clapper in the Low Ward"; toast('The Bell Lamp burns, but the bell above has no clapper. Ostrel wrote of the Low Ward, down the steps to the east.', 5); }
}
function finaleTick(dt) {
  const p = wick.root.position;
  if (!S.final) { if (S.mode === 'play' && S.clapper && BL.on && padAt(p.x, p.z) === 0) { S.final = { t: 0, s: 0 }; N4.root.visible = true; N4.root.position.copy(WPATH[0]); sfx.play('spotted'); buzz([30, 30, 30]); toast('The Head Warden comes out of the tower behind you. He puts out every lamp he passes. Climb!', 4); } return; }
  const F = S.final; F.t += dt; if (S.mode === 'won') return;
  const target = pathParam(p), sp = (S.gentle ? .85 : 1.25) * (F.t < 1.8 ? 0 : 1), moving = !U.on && F.s < target - .05;
  if (moving) F.s = Math.min(target, F.s + sp * dt);
  const [q, dir] = pathAt(F.s); N4.root.position.copy(q); N4.t += dt;
  const fx = dir.x, fz = dir.z, row = Math.abs(fx) > Math.abs(fz) * 1.1 ? 2 : fz > 0 ? 0 : 1, col = moving && sp > 0 ? 2 + (Math.floor(N4.t * 7) % 6) : 0; N4.setFrame(col, row, fx > 0);
  N4.qm.visible = U.on; N4.bang.visible = !U.on && F.t > 1.8;
  for (const L of [F1, F2]) if (L.on && N4.root.position.distanceTo(L.group.position) < 1.15) snuffLamp(L);
  if (!U.on && S.inv <= 0 && N4.root.position.distanceTo(p) < .65) {
    sfx.play('hit'); buzz([70, 40, 90]); S.caught++; S.oil = Math.max(.25, S.oil - (S.gentle ? .2 : .4)); S.final = null; N4.root.visible = false; [F1, F2].forEach(L => { L.on = false; L.sync(); });
    p.set(30.6, 0, -2.9); S.snap = 2; S.inv = 1.5; toast('The Head Warden caught you on the stair and sent you back down. Kindle the stair lamps again and keep ahead of him.', 5);
  }
}

function wickSeen(n) {
  if (S.free || U.on || S.mode !== 'play' || S.inv > 0) return false;
  const q = wick.root.position, range = G.litAt(q.x, q.z) > .1 || (S.carry && S.carry.on) ? SEE_LIT : darkRange();
  if (!inCone(n, q, range)) return false;
  const a = n.root.position, d = flat(a, q), m = Math.ceil(d / .2);
  for (let i = 1; i < m; i++) { if (i * .2 < .55 || (m - i) * .2 < .3) continue; const k = G.idx(a.x + (q.x - a.x) * i / m, a.z + (q.z - a.z) * i / m); if (k >= 0 && G.solid[k]) return false; }
  return true;
}
// smarter Snuffers: can this warden see that lamp (or candle) from where he stands? A lamp is bright, so he sees it from
// further than he sees Wick in the dark, and a little wider than his cone, but not through walls
function lampSeen(n, L) {
  if (S.mode === 'won' || S.mode === 'won2' || S.mode === 'won3') return false;
  const a = n.root.position, q = L.group.position, dx = q.x - a.x, dz = q.z - a.z, d = Math.hypot(dx, dz);
  if (d > (S.gentle ? 7 : 9)) return false;
  if (d > 1.2) { const fl = Math.hypot(n.fx, n.fz) || 1; if ((dx * n.fx + dz * n.fz) / (d * fl) < Math.cos(1.15)) return false; }
  const m = Math.ceil(d / .2); for (let i = 1; i < m; i++) { if (i * .2 < .55 || (m - i) * .2 < .45) continue; const k = G.idx(a.x + dx * i / m, a.z + dz * i / m); if (k >= 0 && G.solid[k]) return false; }
  return true;
}
// where a warden looks after putting a lamp out or losing Wick: the shadows nearby he can walk to (any open ground if none)
function searchSpots(n, x, z) {
  const want = S.gentle ? 1 : 3, out = [], fall = [];
  for (let i = 0; i < 28 && out.length < want; i++) { const a = i * 2.39996, r = 1 + (i % 7) * .45, qx = x + Math.cos(a) * r, qz = z + Math.sin(a) * r;
    if (!n.walk(qx, qz) || out.concat(fall).some(o => Math.hypot(o.x - qx, o.z - qz) < 1.2)) continue;
    (G.isShadow(qx, qz) ? out : fall).push(new THREE.Vector3(qx, n.route[0].y, qz)); }
  return out.concat(fall).slice(0, want);
}
function noticed(n, L) {
  sfx.play('notice'); const near = flat(wick.root.position, n.root.position) < 16;
  if (!near && !S.ups.sense) return;
  const z = ZONES.find(([, f]) => f(L.group.position)), where = S.ups.sense && z ? ` in ${z[0].replace(/^The /, 'the ')}` : '';
  if (!S.noticeSaid || S.ups.sense) toast(L.candle ? `A warden saw a candle burning${where} and is coming to pinch it out.` : `A Snuffer saw a lit lamp${where} and is coming to put it out.${S.noticeSaid ? '' : ' Then he will search the shadows nearby.'}`, S.noticeSaid ? 3 : 5);
  S.noticeSaid = true;
}
const darkRange = () => (S.ups.hood ? .55 + 1.0 * S.oil : .8 + 1.6 * S.oil) * (S.gentle ? .8 : 1) * (S.dim ? .6 : 1) * (S.ups.burn ? 1.15 : 1);   // a hooded lantern is harder to see; the longer burn glows brighter
function respawn(msg) { S.final = null; S.kindle = null; N4.root.visible = false; dropLamp(); wick.root.position.copy(S.check); S.oil = .6; S.can = Math.max(S.can, Math.min(capOf(), 2)); S.inv = 2; NS.forEach(n => n.reset()); S.snap = 2; toast(msg, 4); }
function dropLamp() { const L = S.carry; if (!L) return; S.carry = null; L.carried = false; L.on = false; const h = W.hooks.find(h => !h.lamp); h.lamp = L; L.hook = h; L.group.position.copy(h.pos); L.sync(); }
function catchWick(n) {
  buzz([70, 40, 90]); sfx.play('hit'); S.oil -= S.gentle ? .15 : S.ups.hood ? .28 : .4; S.inv = 1.6; S.shake = .5; S.caught++;
  if (S.carry) { dropLamp(); toast('The Snuffer knocked the lamp from your hands and pinched it out.', 4); }
  if (S.oil <= 0) { respawn('The Snuffer pinched your wick out. You relit it at the landing.'); return; }
  const p = wick.root.position, a = n.root.position, d = flat(p, a) || 1;
  const ux = (p.x - a.x) / d, uz = (p.z - a.z) / d; for (let i = 0; i < 12; i++) tryMove(p, ux * .1, uz * .1, false);
  if (!S.toastT || S.toastT < 3) toast('The Snuffer caught you and pinched your flame. Keep to the shadows.', 3.5);
}
function snuffLamp(L) {
  if (!L.on) return;
  if (L.candle) { L.on = false; L.fl.visible = false; sfx.play('snuff'); F.twinkle(v3c.copy(L.at).setY(.85)); if (flat(wick.root.position, L.at) < 12) toast("A warden pinched out one of the candles.", 3); return; }
  const lost = L.mine; L.on = false; L.mine = false; L.sync(); sfx.play('snuff'); F.twinkle(L.light.position);
  if (L.lowered) pulley(L, false);
  if (flat(wick.root.position, L.group.position) < 10) toast((L === R1 ? 'The market Snuffer pinched out the rose lamp.' : L === LC ? 'The Snuffer put the lamp out and hauled it back up.' : L === LB ? 'A Snuffer put the hand lamp out.' : 'A Snuffer put a lamp out.') + (lost && !S.lostSaid ? ' Its oil is gone.' : ''), 3.5);
  if (lost) S.lostSaid = true;
}
function startSink() { buzz(18); S.mode = 'sinking'; S.k = 0; S.sinkFrom.copy(wick.root.position); sfx.play('sink'); F.splash(wick.root.position, false); S.stuckT = 0; }
function startRise(forced) { buzz(forced ? [40, 30, 40] : 12); S.mode = 'rising'; S.k = 0; S.forced = forced || null; sfx.play(forced ? 'gutter' : 'rise'); F.splash(wick.root.position, true);
  if (S.ups.stride && !S.free) { const p = wick.root.position; if (activeNS().some(n => n.hear(p.x, p.z)) && !S.strideSaid) { S.strideSaid = true; toast('Your long stride comes up with a splash. A Snuffer heard it and is coming to look.', 4); } } }
// the Snuffers on duty in the chapter being played
const activeNS = () => NS.filter(n => (n !== N3 || S.gate) && (n !== N5 || S.ch2 === 1) && (n !== N6 || (S.ch3 === 1 && !N6.halt)));
function setUnder(on) {
  if (on) U.enter(); else U.exit();
  wick.setUnder(on); NS.forEach(n => n.setUnder(on)); N4.setUnder(on); N4.cone.visible = false; sfx.setUnder(on); renderer.shadowMap.autoUpdate = !on;
  renderer.toneMapping = on ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  post.bloom.enabled = !on && !S.noBloom; post.fin.uniforms.under.value = on ? 1 : 0;
  document.body.classList.toggle('under', on);
}

function win() {
  S.mode = 'won'; S.wt = 0; sfx.play('win'); BL.boost = 3; S.bellN = 0; document.body.classList.add('cine');
  ui.goal.textContent = 'The Bell speaks';
}

// —— Chapter two: the harbour (version two) ——
const CH2START = new THREE.Vector3(47.2, 0, 4.2);
const TOWNNOTES = () => { const ns = W.notes.filter(n => n.pos.x < 45); return { n: ns.length, got: ns.filter(n => S.notes[n.id]).length }; };
const LHCAPS = [[.6, 'The lens catches.'], [3.4, 'Out on the water, a ship turns toward the light.'], [7.4, 'The harbour has its light again.']];
const END1 = { h: $('end').querySelector('h1').innerHTML, p: $('endtxt').textContent };
// medals for each chapter: no alarm, a quick run, and the warden's round (the hard way). Gentle mode gets more time.
const PAR = { 2: 300, 3: 420 };
function medals(n, M) { $('medals').innerHTML = M.map(([nm, d, ok]) => `<span class="medal${ok ? ' got' : ''}"><b>${ok ? '★' : '☆'} ${nm}</b>${d}</span>`).join('');
  try { const best = JSON.parse(localStorage.getItem('undershade.best') || '{}'), got = M.filter(m => m[2]).length, t = Math.round(n === 1 ? S.time : S.time - (n === 2 ? S.ch2T : S.ch3T) || 0);
    if (n === 1) { best.time = Math.min(best.time ?? 1e9, t); best.medals = Math.max(best.medals ?? 0, got); best.of = M.length; }
    else best['ch' + n] = { time: Math.min(best['ch' + n]?.time ?? 1e9, t), medals: Math.max(best['ch' + n]?.medals ?? 0, got), of: M.length };
    localStorage.setItem('undershade.best', JSON.stringify(best)); } catch (e) { } }
function chapMedals(n) { const t = S.time - (n === 2 ? S.ch2T : S.ch3T || 0), par = PAR[n] * (S.gentle ? 1.5 : 1), seen = S.seen - (n === 2 ? S.ch2Seen : S.ch3Seen || 0);
  medals(n, [['Unseen', 'no alarm raised', seen === 0], ['Quick wick', `under ${Math.round(par / 60)} minutes`, t < par], ["Warden's round", 'all three candles at once', !!S.hard[n]]]); }
function endCard(n) {
  $('ch2btn').hidden = n !== 1; $('ch3btn').hidden = n !== 2;
  if (n === 1) { $('end').querySelector('h1').innerHTML = END1.h; $('endtxt').textContent = END1.p; return; }
  if (n === 3) { $('end').querySelector('h1').innerHTML = 'The way<br><span>home</span>';
    $('endtxt').textContent = 'The Fen Light shows the channel through the reeds, and the keeper goes home with his daughter. Out on the causeway, a warden sets down a pale lamp and does not pick it up again.';
    const t = S.time - (S.ch3T || 0), m = Math.floor(t / 60), sec = String(Math.floor(t % 60)).padStart(2, '0'), mn = W.notes.filter(q => q.pos.x >= 69);
    const sn = S.seen - (S.ch3Seen || 0); ui.stats.innerHTML = `<span><b>${m}:${sec}</b> in the marsh</span><span><b>${sn}</b> ${sn === 1 ? 'time' : 'times'} seen</span><span><b>${mn.filter(q => S.notes[q.id]).length} of ${mn.length}</b> marsh notes</span>`;
    chapMedals(3); return; }
  $('end').querySelector('h1').innerHTML = 'The light<br><span>holds</span>';
  $('endtxt').textContent = 'The lighthouse turns over the harbour, and the ship comes in out of the dark. On the far shore, a small light answers.';
  const m = Math.floor((S.time - (S.ch2T || 0)) / 60), sec = String(Math.floor((S.time - (S.ch2T || 0)) % 60)).padStart(2, '0'), hn = W.notes.filter(q => q.pos.x >= 45);
  const sn = S.seen - (S.ch2Seen || 0); ui.stats.innerHTML = `<span><b>${m}:${sec}</b> in the harbour</span><span><b>${sn}</b> ${sn === 1 ? 'time' : 'times'} seen</span><span><b>${hn.filter(q => S.notes[q.id]).length} of ${hn.length}</b> harbour notes</span>`;
  chapMedals(2);
}
function startCh2(cont) {
  S.ch2 = 1; S.ch2T = S.time; S.free = false; S.mode = 'play'; S.gate = 1; S.rose = true; S.stage = Math.max(S.stage, 6); S.carry = null; S.final = null;
  document.body.classList.add('hasrose'); $('gkey').hidden = false; $('ch2menu').hidden = true; $('ch3menu').hidden = true; if (S.sea) document.body.classList.add('hassea');
  for (const L of LAMPS) { if (inTown(L)) L.on = true; L.carried = false; } PS.on = true; LAMPS.forEach(L => L.sync());
  W.windows.forEach(q => q.material.emissiveIntensity = 1.8); W.lhWins.forEach(q => q.material.emissiveIntensity = 0);
  Object.assign(BOUNDS, HB); NS.forEach(n => { n.snuffs = []; }); N5.snuffs = [HW]; N5.root.visible = N5.cone.visible = true; N5.reset();
  if (U.on) setUnder(false); wick.setSink(0); wick.root.position.copy(CH2START); S.check.copy(CH2START); S.snap = 3; S.oil = 1; setGlass('amber', true);
  S.can = capOf(); S.ch2Seen = S.seen; CANDLES.forEach(c => { c.on = false; c.fl.visible = false; }); LAMPS.forEach(L => { L.mine = false; });
  ui.end.classList.remove('on'); document.body.classList.remove('end-on', 'cine'); ui.cap.classList.remove('on'); ui.goal.textContent = 'Light the lighthouse';
  if (!cont) story('Chapter two: the harbour', '<p>Past the bell tower, the canal opens into the harbour. The lighthouse on its rock has been dark since the frost, and somewhere out on the water a ship is waiting for it.</p><p>The barge drops Wick on the wharf.</p>');
  save(); input.clear();
}
function lightBeacon() {
  S.ch2 = 2; S.mode = 'won2'; S.w2 = 0; W.beacon.on = true; W.beacon.pivot.visible = W.beacon.core.visible = true; sfx.play('win'); S.shake = .2; buzz([30, 60, 30]);
  W.lhWins.forEach(q => q.material.emissiveIntensity = 2); document.body.classList.add('cine'); ui.goal.textContent = 'The light holds';
}
function roam2() { S.free = true; S.mode = 'play'; $('ch3menu').hidden = false; ui.end.classList.remove('on'); document.body.classList.remove('end-on'); N5.snuffs = []; ui.goal.textContent = 'The harbour is lit.'; S.snap = 0; input.clear(); }

// —— Chapter three: the salt marsh past the harbour (version two) ——
// The small light that answered the lighthouse is Corin, the keeper, stranded on an islet. Three shadow crossings: a peat
// lamp that burns out, the Lantern Warden's pale light that breaks shadows, and an amber-to-sea-blue swap to the Fen Light.
const CH3AT = [new THREE.Vector3(72.0, 0, 5.4), new THREE.Vector3(80.0, 0, 2.6), new THREE.Vector3(91.0, 0, 3.6)];
const MCAPS = [[.6, 'The Fen Light burns over the reeds.'], [3.6, 'Out on the drowned causeway, the Lantern Warden lowers his pale lamp.'], [7.2, 'From the harbour, a small boat comes in along the channel.'], [10.8, 'Nell rows her father home.']];
const BOATPATH = [[64.5, -.4], [76.5, -.6], [80.4, -2.2], [82.4, -2.35]].map(([x, z]) => new THREE.Vector3(x, WATER_Y, z));
function startCh3(cont) {
  S.ch2 = 0; S.ch3 = 1; S.ch3T = S.time; S.free = false; S.mode = 'play'; S.gate = 1; S.rose = true; S.sea = true; S.stage = Math.max(S.stage, 6); S.carry = null; S.final = null; S.ch3st = S.ch3st || 0;
  document.body.classList.add('hasrose', 'hassea'); $('gkey').hidden = false; $('ch2menu').hidden = true; $('ch3menu').hidden = true; setMist('#1d2e30');   // the marsh's own mist: greener and closer
  for (const L of LAMPS) { L.carried = false; L.burn = 0; L.fade = 1; if (inTown(L) || HLS.includes(L)) L.on = true; else if (MLS.includes(L)) L.on = L === KC || L === KS || L === WL || (L === K2 && S.ch3st >= 2); } LAMPS.forEach(L => L.sync());
  W.windows.forEach(q => q.material.emissiveIntensity = 1.8); W.lhWins.forEach(q => q.material.emissiveIntensity = 2);
  const B = W.beacon; B.on = true; B.k = 1; B.pivot.visible = B.core.visible = true; W.ship.position.set(58, -.6, -19.5);   // the lighthouse still turns behind you
  Object.assign(BOUNDS, MB); NS.forEach(n => { n.snuffs = []; }); N5.root.visible = N5.cone.visible = false;
  N6.root.visible = N6.cone.visible = true; N6.halt = false; N6.speed = S.gentle ? .8 : 1.0; N6.waits = [S.gentle ? 6 : 3.2, 1.2]; N6.reset();
  FOLK.forEach(f => { if (f.who === 'nell') { f.m.position.copy(W.nellAt); f.pos.copy(W.nellAt); } if (f.who === 'corin') { f.m.position.copy(W.corinAt); f.pos.copy(W.corinAt); } }); W.boat.visible = false;
  if (U.on) setUnder(false); wick.setSink(0); const at = CH3AT[Math.min(2, S.ch3st)]; wick.root.position.copy(at); S.check.copy(at); S.snap = 3; S.oil = 1; setGlass('amber', true);
  S.can = capOf(); S.ch3Seen = S.seen; CANDLES.forEach(c => { c.on = false; c.fl.visible = false; }); LAMPS.forEach(L => { L.mine = false; });
  ui.end.classList.remove('on'); document.body.classList.remove('end-on', 'cine'); ui.cap.classList.remove('on'); ui.goal.textContent = S.talked.corin ? 'Light the Fen Light on the mound' : 'Find the small light in the marsh';
  if (!cont) story('Chapter three: the marsh', '<p>When the lighthouse turned, a small blue light answered from the far shore, out past the harbour where the wharf crumbles into the salt marsh.</p><p>Out there the reeds grow taller than a man, and the water never quite decides where it is. Wick goes to see who answered.</p>');
  save(); input.clear();
}
function fenLight() {
  S.ch3 = 2; S.mode = 'won3'; S.w3 = 0; FL.on = true; FL.boost = 3; FL.sync(); sfx.play('win'); S.shake = .2; buzz([30, 60, 30]); N6.halt = true; N6.bang.visible = N6.qm.visible = N6.cone.visible = false;
  for (const L of [K1, K3, K2]) { L.on = true; L.burn = 0; L.fade = 1; L.sync(); }
  { const c = FOLK.find(f => f.who === 'corin'); c.m.position.set(82.4, 0, -1.05); c.pos.copy(c.m.position); }   // the keeper waits at the water's edge
  document.body.classList.add('cine'); ui.goal.textContent = 'The way home';
}
function endCam3(v, p) {   // the Fen Light, then the warden on the causeway, then the boat coming in to the islet
  const k1 = THREE.MathUtils.smootherstep(S.w3, 2.6, 4.6), k2 = THREE.MathUtils.smootherstep(S.w3, 6.4, 8.8), w = N6.root.position;
  const ax = THREE.MathUtils.lerp(FL.group.position.x - .4, w.x, k1), az = THREE.MathUtils.lerp(FL.group.position.z + 1.4, w.z + .6, k1);
  return v.set(THREE.MathUtils.lerp(ax, 82.6, k2), .9, THREE.MathUtils.lerp(az, -1.2, k2));
}
function roam3() { S.free = true; S.mode = 'play'; ui.end.classList.remove('on'); document.body.classList.remove('end-on'); ui.goal.textContent = 'The marsh is lit, and the keeper is going home.'; S.snap = 0; input.clear(); }
// peat lamps burn for a while, then go out; your lantern can light them again
function peatTick(dt) {
  if (S.ch3 !== 1 || S.free) return;
  for (const L of [K1, K3]) { if (!L.on || !(L.burn > 0)) continue; L.burn -= dt; L.fade = L.burn < 6 ? (.3 + .7 * L.burn / 6) * (.85 + .15 * Math.sin(S.t * 11 + L.group.position.x)) : 1;
    if (L.burn <= 0) { L.on = false; L.burn = 0; L.fade = 1; L.burnedAt = S.t; L.sync(); sfx.play('gutter'); F.twinkle(L.light.position);
      if (!U.on && flat(wick.root.position, L.group.position) < 12) { toast(S.peatSaid ? 'The peat burned out.' : 'The peat burned out. Your lantern can light it again.', 3); S.peatSaid = true; } } }
}
// the Lantern Warden's pale lamp rides on his pole; its light on the shadow grid follows a few times a second
const v3w = new THREE.Vector3();
function wardenTick(dt) {
  if (!N6.root.visible) return;
  // the lamp rides at the top of his pole, on the side away from the way he faces (as on II's figurine: 2.84 m up, .36 m aside)
  const sx = N6.fx >= 0 ? 1 : -1, r = N6.root.position; N6.pole.position.set(0, .8, -.36 * sx); WL.group.position.set(r.x, r.y + 2.84 - 1.1, r.z - .36 * sx); WL.group.updateMatrixWorld(true); WL.light.position.copy(WL.flamePos());
  WL.gridT = (WL.gridT || 0) - dt; if (WL.gridT <= 0) { WL.gridT = MOBILE ? .2 : .12; G.setLamp(WL.gl, WL.on, WL.flamePos()); }
  if (WL.on && S.ch3 === 1 && !S.free) for (const c of CANDLES) if (c.ch === 3 && c.on && Math.hypot(WL.light.position.x - c.at.x, WL.light.position.z - c.at.z) < 4.2) snuffLamp(c);   // his pale light chokes small flames
  if (N6.halt) { const fx = FL.group.position.x - N6.root.position.x, fz = FL.group.position.z - N6.root.position.z; N6.setFrame(S.w3 > 3.4 ? 8 : 0, Math.abs(fx) > Math.abs(fz) * 1.1 ? 2 : fz > 0 ? 0 : 1, fx > 0); }   // he turns to the Fen Light and lowers his pole
}
const wardenNear = (x, z, r = WLAMP.R - .6) => WL.on && Math.hypot(WL.light.position.x - x, WL.light.position.z - z) < r;
function reset() { S.dim = false; document.body.classList.remove("dimmed");
  for (const L of LAMPS) { L.on = L === M1 || !!L.barge; L.carried = false; L.boost = 1; }
  S.rose = false; S.ups = {}; S.spent = 0; S.notes = {}; S.talked = {}; S.bonus = 0; ERR.forEach(e => { e.got = e.done = false; e.g.visible = true; }); S.gate = 0; S.gateT = 0; BOUNDS.x1 = 13.6; W.openGate(0); setGlass('amber', true); document.body.classList.remove('hasrose'); $('gkey').hidden = true;
  S.clapper = false; W.clapper.g.visible = true; S.final = null; S.kindle = null; N4.root.visible = false; LOW.level = LOW.target = LOW.hi; W.levelTick(0); G.resurf(LOW.x0, LOW.z0, LOW.x1, LOW.z1); W.lowWater.position.y = LOW.level;
  W.bell.piv.rotation.z = 0; W.bell.mat.emissiveIntensity = 0; S.metRose = S.metPlaza = false;
  W.hooks.forEach(h => h.lamp = null); W.hooks[0].lamp = LB; LB.hook = W.hooks[0]; LB.group.position.copy(W.hooks[0].pos);
  for (const L of LAMPS) L.sync();
  W.windows.forEach(q => q.material.emissiveIntensity = q.userData.lit ? 1.6 : .12); W.winLights.forEach(l => l.intensity = 2.2);
  if (U.on) setUnder(false);
  S.ch2 = 0; S.sea = false; document.body.classList.remove('hassea', 'sea'); Object.assign(BOUNDS, { x0: -13.6, x1: 13.6, z0: -7.2, z1: 9.4 }); W.beacon.on = false; W.beacon.k = 0; W.beacon.pivot.visible = W.beacon.core.visible = false; W.beacon.lamp.material.emissiveIntensity = 0; W.beacon.light.intensity = 0; W.ship.position.set(68, -.6, -24);
  N5.root.visible = N5.cone.visible = false; endCard(1);
  setMist('#141a2c'); S.ch3 = 0; S.ch3st = 0; S.peatSaid = false; S.metN6 = false; S.c3a = false; N6.root.visible = N6.cone.visible = false; N6.halt = false; W.boat.visible = false; $('ch3menu').hidden = true;
  for (const L of MLS) { L.on = false; L.burn = 0; L.fade = 1; L.sync(); }
  FOLK.forEach(f => { if (f.who === 'nell') { f.m.position.copy(W.nellAt); f.pos.copy(W.nellAt); } if (f.who === 'corin') { f.m.position.copy(W.corinAt); f.pos.copy(W.corinAt); } });
  S.free = false; NS.forEach((n, i) => { n.snuffs = [[LC], [LB], [R1], [], []][i]; }); Object.assign(S, { mode: 'play', oil: 1, carry: null, seenUnder: false, crossed: false, east: false, wt: 0, inv: 0, pulley: null, stage: 0, glass: 0, seen: 0, caught: 0, time: 0, stuckT: 0, zone: '', zones: {} }); S.check.copy(START); NS.forEach(n => n.reset());
  GLASS.forEach(g => g.got = false); OIL.forEach(o => o.got = false); F.endT = 0;
  S.hard = {}; S.can = capOf(); S.kindle = null; CANDLES.forEach(c => { c.on = false; c.fl.visible = false; }); LAMPS.forEach(L => { L.mine = false; L.litT = undefined; }); W.windows.forEach(q => { q.userData.woke = 0; }); harmonHome(); S.ch2Seen = S.ch3Seen = 0;
  LC.lowered = false; LC.setH(LC.high); LC.sync();
  wick.root.position.copy(START); wick.setSink(0); post.fin.uniforms.wipe.value = 0; S.auto = null; S.dash = null; ui.end.classList.remove('on'); document.body.classList.remove('end-on'); ui.goal.textContent = 'Light the great lamp across the canal';
}

// —— Hints: one line, written for whatever is in front of Wick ——
const KEY = () => input.touchUsed || MOBILE ? { act: 'ACT', sink: 'SINK', rise: 'RISE', glass: 'GLASS', dim: 'DIM' } : { act: 'E', sink: 'Q', rise: 'Q', glass: 'G', dim: 'C' };
function hint() {
  const K = KEY(), p = wick.root.position, a = actTarget();
  if (S.mode === 'title' || S.mode === 'won' || S.mode === 'won2' || S.mode === 'won3') return '';
  if (!U.on && S.mode === 'play') {
    if (S.kindle && !(S.kindle.L === F1 || S.kindle.L === F2)) return 'Hold still while the flame takes.';
    if (a && a.kind === 'fill') return S.can < capOf() ? `Press ${K.act} to fill your oil can.` : 'An oil cask. Your can is full.';
    if (a && a.kind === 'candle') return S.can < 1 ? "A warden's candle. Your oil can is empty." : `Press ${K.act} to light the warden's candle. All three on this round at once is the hard way.`;
    if (a && a.kind === 'light' && costsOil(a.L) && S.can < 1) return 'Your oil can is empty. Fill it at a cask or from someone with oil, or pinch out a lamp you lit.';
    if (a && a.kind === 'douse' && S.can < 1) return `Press ${K.act} to pinch this lamp out and take its oil back.`;
  }
  if ((S.ch3 === 2 || S.ch2 === 2) && !U.on) return a && (a.kind === 'talk' || a.kind === 'read') ? `Press ${K.act} to ${a.kind}.` : '';   // walking the lit harbour or marsh after its ending
  if (S.ch3 === 1 && !U.on) {
    if (a && (a.kind === 'talk' || a.kind === 'read')) return `Press ${K.act} to ${a.kind}.`;
    if (a && a.kind === 'light') return a.L === FL ? `Press ${K.act} to light the Fen Light.` : `Press ${K.act} to light it.${a.L.peat ? ' Peat burns quickly.' : ''}`;
    if (N6.state === 'chase' || N6.state === 'alert') return 'The Lantern Warden has seen you. His light follows you. Get out of it.';
    if (p.x < 75.6) { if (!K1.on) return 'Light the peat lamp on the landing.';
      if (canSink()) return `You're in the creels' shadow. Press ${K.sink} and cross before the peat burns out.`;
      return S.col !== 'amber' ? `The creels' shadow is amber. Press ${K.glass} for amber glass.` : "The creels throw an amber shadow to the islet. Stand in it by the water."; }
    if (p.x < 86) { if (!S.talked.corin) return 'Someone on the islet is holding up a small blue lamp.';
      if (!K2.on) return 'Light the rose lamp on the islet.';
      if (S.col !== 'rose') return `The drying rack's shadow is rose. Press ${K.glass} for rose glass.`;
      if (canSink()) return wardenNear(86.6, .7) ? "Wait. The Lantern Warden's light would break this shadow. Go when he wades to the west end." : `Press ${K.sink} now, while the Lantern Warden is at the west end.`;
      return "Stand in the drying rack's rose shadow at the islet's edge, and watch the Lantern Warden's light."; }
    if (p.z < -6.4) return 'The Fen Light. Light it.';
    if (!K3.on) return 'Light the peat lamp by the windpump.';
    if (S.col !== 'amber') return `The windpump's shadow is amber. Press ${K.glass} for amber glass.`;
    if (canSink()) return `Press ${K.sink}, follow the amber shadow out, and change to sea-blue where the channel lamp's shadow crosses it.`;
    return "Stand in the windpump's amber shadow at the water's edge.";
  }
  if (S.ch2 === 1 && !U.on) {
    if (!S.sea) return 'Someone on the wharf is watching the dark lighthouse.';
    if (p.z < -10) return a && a.kind === 'beacon' ? `Press ${K.act} to climb up and light the lighthouse.` : 'The lighthouse door is on the landing.';
    if (!PA.on) return 'Light the lamp at the foot of the pier.';
    if (!PR.on) return 'Light the rose lamp by the net racks.';
    if (p.x > 50.3 && p.x < 52.3 && p.z < -2.4) return S.col !== 'amber' ? `The crates' shadow is amber. Press ${K.glass} for amber glass, then ${K.sink} to sink.` : `Press ${K.sink} to sink into the crates' amber shadow.`;
    // the crates fill the pier, so the way out starts this side of them, in the sea-blue shadow the customs lamp gives them
    if (p.x > 50.3 && p.x < 52.3 && p.z < 1.2) { if (S.col !== 'sea') return `The crates block the pier, but the customs lamp throws their shadow this side of them, sea-blue. Press ${K.glass} for sea-blue glass.`;
      return canSink() ? `Press ${K.sink} and go under the crates. Their amber shadow starts on the far side.` : "Stand in the crates' sea-blue shadow, just this side of them."; }
    return 'Walk out along the pier to the crates. Three shadows reach for the rock from there.';
  }
  if (U.on) {
    if (S.oil < .3) return 'Your lantern is fading down here. Rise soon.';
    if (!S.seenUnder) return `Shadow is solid ground down here. Walk to where there's land above, then press ${K.rise}.`;
    if (S.ch3 === 1) {
      if ([K1, K3].some(L => L.on && L.burn > 0 && L.burn < 6)) return 'The peat is burning down. Hurry.';
      if (p.x > 76 && p.x < 88.6 && wardenNear(p.x, p.z, WLAMP.R + 1.5)) return "The Lantern Warden's light is coming. Hurry across.";
      if (p.x > 88 && p.z < -1.8) { const at = ['sea', 'amber', 'rose'].find(k => k !== S.col && G.holdsFor(p.x, p.z, k)); if (at) return `A ${at === 'sea' ? 'sea-blue' : at} shadow crosses yours here. Press ${K.glass} to change glass and follow it.`;
        return S.col === 'amber' ? "Follow the amber shadow out. The channel lamp's sea-blue shadow crosses it." : S.col === 'sea' ? 'The sea-blue shadow runs on to the mound.' : 'Change glass where the shadows cross.'; }
    }
    if (S.ch2 === 1 && p.x > 46 && p.z < -.4 && p.z > -10.4) { const at = ['rose', 'sea', 'amber'].find(k => k !== S.col && G.holdsFor(p.x, p.z, k)); if (at) return `A ${at === 'sea' ? 'sea-blue' : at} shadow crosses yours here. Press ${K.glass} to change glass and follow it.`;
      return S.col === 'amber' ? 'Follow the amber shadow out. Look for where the rose shadow crosses it.' : S.col === 'sea' && p.z > -2.6 ? "Walk under the crates. Their amber shadow starts there: change glass where it crosses yours." : S.col === 'rose' ? 'Follow the rose shadow toward the rock. The sea-blue one crosses it near the second post.' : 'The sea-blue shadow runs on to the rock.'; }
    if (S.rose && G.isOther(p.x, p.z)) return `Another glass's shadow crosses yours here. Press ${K.glass} to change glass and follow it.`;
    if (S.rose && p.x > 24 && p.x < 25.7) return 'Look for the faint lattice: the other glass\'s shadow. Change glass where they cross.';
    if (!canRise()) return 'There is water or stone above you here. Keep walking.';
    return `Press ${K.rise} to come back up here.`;
  }
  if (S.carry) return a ? `Press ${K.act} to hang the lamp here.` : "Hang it on a hook where the old pier's shadow would reach across the canal.";
  if (NS.some(n => n.state === 'chase' || n.state === 'alert')) return 'He has seen you. Get into a shadow, or sink.';
  if (a && a.kind === 'light' && a.L === LG) return `Press ${K.act} to light the great lamp.`;
  if (a && a.kind === 'light' && a.L === BL) return `Press ${K.act} to light the Bell Lamp.`;
  if (a && a.kind === 'talk') return `Press ${K.act} to talk.`;
  if (a && a.kind === 'pick') return `Press ${K.act} to pick it up.`;
  if (a && a.kind === 'read') return `Press ${K.act} to read.`;
  if (p.x > 14.3 && p.z > 2) { const GL = W.lamps.GL; if (!GL.on) return a && a.kind === 'light' ? `Press ${K.act} to light the garden lamp.` : 'A garden lamp, cold. Light it.';
    if (canSink()) return `You're standing in lamplight shadow. Press ${K.sink} to sink into it.`;
    return !GLASS[9].got ? 'The hedge nook is closed on every side, but not underneath.' : 'The barge comes back along the canal. Its shadow will carry you home.'; }
  if (p.x > 13.8 && p.z > -3.2 && S.rose && !S.zones["Ostrel's Garden"] && p.x < 21) return "The barge's shutters throw a shadow across the canal as it passes. Wait for it on the quay.";
  if (p.x > 13.8) {
    if (!S.rose) return 'Someone is still awake at the glass stall.';
    if (p.x < 21.4) {
      if (!R1.on) return a && a.kind === 'light' ? `Press ${K.act}: your lantern can light this lamp.` : 'Light the rose lamp in the market.';
      if (canSink()) return `You're standing in ${S.col} shadow. Press ${K.sink} to sink into it.`;
      if (S.col !== 'rose') return `Rose lamps throw rose shadows. Press ${K.glass} to wear rose glass, and they'll hold you.`;
      return "The fruit cart's rose shadow runs to the market wall.";
    }
    if (p.x < 24.2) {
      if (!M2.on || !R2.on) return a && a.kind === 'light' ? `Press ${K.act} to light it.` : 'Light both lamps in the plaza.';
      if (canSink()) return `You're standing in ${S.col} shadow. Press ${K.sink} to sink into it.`;
      return S.col === 'amber' ? "The obelisk's amber shadow runs out over the moat. The mooring post throws a rose one." : "The obelisk throws an amber shadow over the moat. Try amber glass.";
    }
    if (p.x >= 31.6) {
      if (a && a.kind === 'sluice') return `Press ${K.act} to turn the sluice wheel.`;
      if (a && a.kind === 'clap') return `Press ${K.act} to take the clapper.`;
      if (S.clapper) return p.x > 36.8 && p.y > -.5 && !U.on ? `The plinth is too high to jump from. Press ${K.sink} and go back the shadow way.` : 'Carry the clapper back up to the bell court.';
      if (LOW.level > -.8) return 'The Low Ward is flooded. The sluice wheel on the shelf drains it.';
      if (!LW.on) return a && a.kind === 'light' ? `Press ${K.act} to light it.` : 'Light the lamp on the shelf.';
      if (S.col === 'rose') return `The Low Ward's lamp is amber. Press ${K.glass} to wear amber glass.`;
      if (canSink()) return `You're standing in lamplight shadow. Press ${K.sink} to sink into it.`;
      if (p.x < 35.6) return "The broken column's shadow reaches across the old channel.";
      return "The plinth is too high to climb, but the column's shadow reaches its top.";
    }
    if (S.kindle) return 'Kindling the damp wick. Hold still.';
    if (a && a.kind === 'ring') return S.clapper && BL.on ? `Press ${K.act} to ring the bell.` : 'The bell rope. The bell is silent without its clapper.';
    if (a && a.kind === 'light' && (a.L === F1 || a.L === F2)) return `Press ${K.act} and hold still to kindle the damp stair lamp.`;
    if (S.final) return F1.on && F2.on ? 'Up! Ring the bell from the top landing.' : 'The stair is dark beyond the next lamp. Kindle it before the Warden reaches you.';
    if (!BL.on) return 'Light the Bell Lamp at the foot of the tower.';
    if (!S.clapper) return "The bell has no clapper. Ostrel left it in the Low Ward, down the steps to the east.";
    return 'Climb the tower stair. Kindle the damp lamps on the way up.';
  }
  if (a && a.kind === 'lower') return `Press ${K.act} to lower the lamp on its rope.`;
  if (a && a.kind === 'raise') return canSink() ? `You're standing in lamplight shadow. Press ${K.sink} to sink into it.` : `Lowered: long shadows. Press ${K.act} to raise it again.`;
  if (a && a.kind === 'light') return `Press ${K.act}: your lantern can light this lamp.`;
  if (canSink()) return `You're standing in lamplight shadow. Press ${K.sink} to sink into it.`;
  if (!LA.on) return 'Walk to the lamp post and light it.';
  if (p.x > CUT[1]) return S.gate ? 'The east gate is open.' : 'Light the great lamp.';
  if (p.z < -2) {
    if (!LC.on) return 'A Snuffer walks this quay putting lamps out. Relight the pulley lamp while his back is turned.';
    if (!LC.lowered) return 'The pulley lamp hangs high, so its shadows are short. Lower it.';
    return "Low light, long shadows: the statue's shadow now reaches across the cut.";
  }
  if (p.x < -1.6) return S.seenUnder ? 'The shadow by the crates runs under the wall.' : "Lamplight shadows are a place. Stand in the crates' shadow by the wall.";
  if (!LB.on) return 'A hand lamp on a hook. Light it.';
  if (a && a.kind === 'take') return LB.hook === W.hooks[1] ? `The pier's shadow crosses the canal. Step into it on the canal side of the pier.` : `Press ${K.act} to take the lamp. Move it so the pier's shadow reaches the far bank.`;
  if (LB.hook === W.hooks[1]) return "The pier's shadow crosses the canal. Step into it on the canal side of the pier.";
  return "Move the hand lamp so the old pier's shadow reaches across the water.";
}

// —— Progress, saving and the nudge marker ——
const SAVE = 'undershade.save.v1';
const store = { get() { try { return JSON.parse(localStorage.getItem(SAVE) || 'null'); } catch (e) { return null; } }, set(v) { try { v ? localStorage.setItem(SAVE, JSON.stringify(v)) : localStorage.removeItem(SAVE); } catch (e) { } } };
function save(extra) { if (S.ch3 === 2) return;   // the marsh is done: nothing left to continue
  const after = S.ch2 === 2 ? { next: 3 } : S.free && !S.ch2 && !S.ch3 ? { next: 2 } : null;   // walking on after an ending: Continue still opens the next chapter
  store.set({ bonus: S.bonus || 0, errands: ERR.map(e => (e.got ? 1 : 0) + (e.done ? 2 : 0)), talked: S.talked, clapper: S.clapper, rose: S.rose, ups: S.ups, spent: S.spent, notes: S.notes, stage: S.stage, glass: GLASS.filter(g => g.got).map(g => g.i), oil: OIL.map((o, i) => o.got ? i : -1).filter(i => i >= 0), seen: S.seen, caught: S.caught, time: Math.round(S.time), ch2: S.ch2 === 1 ? 1 : 0, sea: !!S.sea, ch3: S.ch3 === 1 ? 1 : 0, ch3st: S.ch3st || 0, can: S.can, hard: S.hard, cand: CANDLES.filter(c => c.on).map(c => c.id), ...after, ...extra }); }
function progress() { S.stuckT = 0; save(); }
function applyStage(st) {
  if (st >= 1) { LA.on = true; S.east = true; wick.root.position.set(.4, 0, 5.5); }
  if (st >= 2) { W.hooks[0].lamp = null; W.hooks[1].lamp = LB; LB.hook = W.hooks[1]; LB.group.position.copy(W.hooks[1].pos); LB.on = true; S.crossed = true; wick.root.position.set(3.2, 0, -3.0); }
  if (st >= 3) { LC.on = true; LC.lowered = true; LC.setH(LC.low); wick.root.position.set(12, 0, -3.2); }
  if (st >= 4) { LG.on = true; S.gate = 1; S.gateT = 9; BOUNDS.x1 = 29.4; wick.root.position.set(12.9, 0, -3.6); ui.goal.textContent = 'Find a way to the bell tower'; }
  if (st >= 5) { R1.on = true; wick.root.position.set(22.8, 0, -3.0); }
  if (st >= 6) { M2.on = true; R2.on = true; BOUNDS.x1 = LOW.x1; wick.root.position.set(26.0, 0, -4.4); ui.goal.textContent = 'Light the Bell Lamp'; }
  LAMPS.forEach(L => L.sync()); S.stage = st; S.check.copy(wick.root.position); S.snap = 3;
}
const marker = (() => { const c = document.createElement('canvas'); c.width = 9; c.height = 9; const g = c.getContext('2d'); g.fillStyle = '#efcf96';
  [[0, 9], [1, 7], [2, 5], [3, 3], [4, 1]].forEach(([y, w]) => g.fillRect((9 - w) / 2, y + 2, w, 1)); g.fillStyle = '#2b1622'; g.fillRect(4, 3, 1, 2);
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, fog: false })); s.scale.set(.45, .45, 1); s.renderOrder = 50; s.visible = false; W.scene.add(s); return s; })();
function nudgeTarget() { const t = nudgeTarget0(); if (!t || S.can >= 1) return t;
  const lamp = LAMPS.find(L => !L.on && costsOil(L) && (L.light.position === t || L.group.position === t)); if (!lamp) return t;
  const p = wick.root.position, B = BOUNDS, inb = q => q.x >= B.x0 && q.x <= B.x1 && q.z >= B.z0 && q.z <= B.z1;
  const fills = [...CASKS.map(k => k.at), ...FOLK.filter(f => OILFOLK[f.who] && (f.who !== 'pip' || ERR[0].done)).map(f => f.pos)].filter(inb).sort((a, b) => flat(a, p) - flat(b, p)); return fills[0] || t; }
function nudgeTarget0() {
  const p = wick.root.position, H2 = W.hooks[1];
  if (S.ch3 === 2 || S.ch2 === 2) return null;
  if (S.ch3 === 1) { if (p.x < 75.6) return K1.on ? v3b.set(74.7, 0, 4.6) : K1.light.position; if (p.x < 86) { if (!S.talked.corin) return W.corinAt; if (!K2.on) return K2.light.position; return v3b.set(84.8, 0, .7); }
    if (p.z < -6.4) return FL.light.position; if (!K3.on) return K3.light.position; return v3b.set(92.9, 0, -1.8); }
  if (S.ch2 === 1) { if (!S.sea) return W.nellAt; if (p.z < -10) return W.beacon.at; if (!PA.on) return PA.light.position; if (!PR.on) return PR.light.position; return p.z < -2.2 ? v3b.set(51.3, 0, -4.6) : v3b.set(51.6, 0, -.75); }
  if (!LA.on) return LA.light.position;
  if (p.z > 2 && p.x < -1.3) return v3b.set(-2.2, 0, 5.5);
  if (p.z > 2) { if (!LB.on) return LB.light.position; if (S.carry) return H2.pos; if (LB.hook !== H2) return LB.light.position; return v3b.set(2.9, 0, 2.6); }
  if (p.x < CUT[0]) { if (!LC.on || !LC.lowered) return LC.group.position; return v3b.set(7.9, 0, -4.6); }
  if (!LG.on) return LG.group.position;
  if (!S.rose) return p.x < 14 ? v3b.set(14.3, 0, -4.6) : v3b.set(16.4, 1, -5.9);
  if (p.x < 21.4) { if (!R1.on) return R1.light.position; return v3b.set(20.9, 0, -4.0); }
  if (p.x < 25.6) { if (!M2.on) return M2.light.position; if (!R2.on) return R2.light.position; return v3b.set(23.9, 0, -5.3); }
  return BL.light.position;
}
const v3b = new THREE.Vector3();
const ZONES = [['The Fen Light', p => p.x > 88 && p.z < -6.2], ['The East Bank', p => p.x > 88.4], ["The Keeper's Islet", p => p.x > 77.6], ['The Salt Marsh', p => p.x > 69.8], ['Lighthouse Rock', p => p.x > 45.5 && p.z < -10], ['The Harbour', p => p.x > 45.5], ["Ostrel's Garden", p => p.z > 2 && p.x > 14.3], ['Lampwick Quay', p => p.z > 2 && p.x < -1.3], ['The Old Bridge', p => p.z > 2], ['North Quay', p => p.z < -2 && p.x < CUT[0]], ['Bellmarket', p => p.x > 14.3 && p.x < 21.4], ['Bell Plaza', p => p.x >= 21.4 && p.x < 25.6], ['The Low Ward', p => p.x >= 31.6], ['The Bell Court', p => p.x >= 25.6], ['The Lamp Square', p => p.x > CUT[1]]];
function banner(name) { ui.banner.textContent = name; ui.banner.classList.remove('on'); void ui.banner.offsetWidth; ui.banner.classList.add('on'); }
const CAPS = [[.3, 'Undershade was a town of lamps.'], [3.2, 'Then the Bell cracked, and the Wardens said: dark, until it speaks.'], [6.6, 'Every night since, the Snuffers put the lamps out.'], [9.6, 'Wick carries the last lit lantern. Carry it to the bell tower, and the town will wake.']];
const INTRO_END = 13.2;
// version two: the opening scene. The whole town starts lit, then goes dark lamp by lamp from the bell tower westward,
// until only Wick's lantern is left. Lamps are only lit for show here: the shadow grid is not touched until it ends.
const IN = { order: null, wins: null };
function introStart() {
  IN.on = LAMPS.map(L => L.on); LAMPS.forEach(L => { if (inTown(L)) L.on = true; });
  IN.order = [...LAMPS].filter((L, i) => !IN.on[i] && inTown(L)).sort((a, b) => b.group.position.x - a.group.position.x);
  IN.wins = [...W.windows].sort((a, b) => b.getWorldPosition(new THREE.Vector3()).x - a.getWorldPosition(new THREE.Vector3()).x); W.windows.forEach(q => q.material.emissiveIntensity = 1.6);
}
function introTick(T) {
  const n = IN.order.length; IN.order.forEach((L, i) => { if (L.on && T > 3.8 + i * 5.4 / n) { L.on = false; if (i % 2 === 0) sfx.play('snuff'); } });
  const m = IN.wins.length; IN.wins.forEach((q, i) => { if (!q.userData.lit && T > 3.6 + i * 5.6 / m) q.material.emissiveIntensity = Math.max(.12, q.material.emissiveIntensity - .08); });
}
function introEnd() { if (!IN.on) return; LAMPS.forEach((L, i) => { L.on = IN.on[i]; L.boost = 1; L.sync(); }); W.windows.forEach(q => q.material.emissiveIntensity = q.userData.lit ? 1.6 : .12); IN.on = null; }
// and the ending: the bell rings out over the town as it relights, seen from the tower and then across the canal
const ENDCAPS = [[1.4, 'The Bell speaks.'], [4.6, 'Window by window, Undershade wakes.'], [8.2, 'The Snuffers stop, look up, and go back to lighting lamps.'], [11.8, "And Wick's lantern is not the last any more."]];

// —— Loop ——
const clock = new THREE.Clock(); let frame = 0, slow = 0, acc = 0, fpsT = 0, fpsN = 0;
const v3 = new THREE.Vector3(), up = new THREE.Vector3();
// one frame; tests can run several simulation steps per drawn frame (window.__turbo), with only the last one drawn
function loop() { const n = window.__turbo || 1; if (n > 1) clock.getDelta(); for (let i = 0; i < n; i++) { S.skipDraw = i < n - 1; step(n > 1 ? 1 / 20 : undefined); } requestAnimationFrame(loop); }
function step(fixed) {
  const rdt = fixed ?? Math.min(clock.getDelta(), 1 / 20);
  if (S.paused) { if (!S.pausedDrawn) { post.composer.render(0); S.pausedDrawn = true; } input.clear(); return; }
  const dt = rdt; S.t += dt; frame++; if (S.mode !== 'title' && S.mode !== 'won' && S.mode !== 'won2' && S.mode !== 'won3' && S.mode !== 'intro') S.time += dt;
  const t = S.t, p = wick.root.position;
  // input
  const act = input.take('act'), sink = input.take('sink'), glassKey = input.take('glass'), dimKey = input.take('dim'), jKey = input.take('journal');
  if (jKey && (S.mode === 'play' || S.mode === 'under')) { journal(); return; }
  if (S.mode === 'intro') { S.introT += dt; if (act || sink || S.skip) S.introT = Math.max(S.introT, INTRO_END); introTick(S.introT);
    const c = CAPS.filter(([at]) => S.introT > at).pop(); const txt = c && S.introT < INTRO_END - .3 ? c[1] : ''; if (ui.cap.textContent !== txt) { ui.cap.textContent = txt; ui.cap.classList.toggle('on', !!txt); }
    if (S.introT >= INTRO_END) { introEnd(); S.mode = 'play'; S.skip = false; document.body.classList.remove('cine'); ui.cap.classList.remove('on'); input.clear(); } }
  let mv = { x: 0, y: 0 };
  if (S.mode === 'play' || S.mode === 'under') {
    mv = input.move();
    if (S.auto) { const dx = S.auto.x - p.x, dz = S.auto.z - p.z, d = Math.hypot(dx, dz); if (d < .12) S.auto = null; else mv = { x: dx / d, y: dz / d }; }
    const u = S.mode === 'under', sp = u ? (S.ups.stride ? 3.9 : 3.4) * (S.ups.quiet ? .9 : 1) : 3.1 * (S.ups.deep ? .92 : 1);   // upgrades trade speed both ways
    tryMove(p, mv.x * sp * dt, mv.y * sp * dt, u);
    if (act && !u) doAct();
    if (sink) { if (!u) { if (canSink()) startSink(); else { sfx.play('nope'); toast(S.carry ? 'Your hands are full. Hang the lamp first.' : 'Stand in a lamplight shadow to sink. Moonlight shadows don’t hold.'); } }
                else { if (canRise()) startRise(false); else { sfx.play('nope'); toast('No land above this spot.'); } } }
    if (u && act) { if (S.ups.dash) dash(); else toast('Nothing to touch down here. Lamps stay as they are.'); }
    if (glassKey) swapGlass();
    if (dimKey) setDim(!S.dim);
    if (Math.hypot(mv.x, mv.y) > .3) { const d = Math.hypot(mv.x, mv.y); S.lastMv = { x: mv.x / d, y: mv.y / d }; }
  }
  const step = wick.animate(mv.x * 3, mv.y * 3, dt); if (step) { sfx.play('step'); if (!U.on) F.puff(p.x, p.z + .1); }

  // transitions
  if (S.mode === 'sinking' || S.mode === 'rising') {
    S.k += dt / .5; const k = Math.min(1, S.k); wick.setSink(k * k);
    post.fin.uniforms.wipe.value = THREE.MathUtils.smoothstep(k, .1, 1);
    if (S.k >= 1) {
      if (S.mode === 'sinking') { setUnder(true); S.mode = 'emerge-under'; F.splash(p, true); }
      else { setUnder(false); if (S.forced === 'oil') { p.copy(S.sinkFrom); S.oil = .35; toast('Your lantern guttered and the underside let you go.', 4); } else if (S.forced === 'gone') { if (!canRise()) p.copy(S.sinkFrom); toast(S.goneWhy === 'warden' ? "The Lantern Warden's light broke the shadow, and you came up where you went down." : S.goneWhy === 'peat' ? 'The peat burned out, and its shadow went with it.' : 'The lamp went out, and its shadow with it.', 4); } else if (p.z < -2 && !S.crossed && !S.ch3) { S.crossed = true; toast('You crossed the canal.'); }
      if (!S.forced) { if (p.z > 2 && p.x > -1 && !S.east) { S.east = true; S.check.set(.4, 0, 5.5); S.stage = Math.max(S.stage, 1); }
        if (p.z < -2 && p.x < CUT[0]) { S.check.set(3.2, 0, -3.0); S.stage = Math.max(S.stage, 2); } if (p.x > CUT[1] && p.x < 13.8) { S.check.set(12, 0, -3.2); S.stage = Math.max(S.stage, 3); }
        if (p.x > 21.6 && p.x < 24.2) { S.check.copy(p); S.stage = Math.max(S.stage, 5); if (!S.metPlaza) { S.metPlaza = true; toast('Through the wall. Rose glass, rose shadow.', 3); } }
        if (p.x > 25.6 && p.x < 31.6) { S.check.copy(p); S.stage = Math.max(S.stage, 6); BOUNDS.x1 = LOW.x1; if (!BL.on) ui.goal.textContent = 'Light the Bell Lamp'; }
        if (S.ch3 === 1) { if (p.x > 77.6 && p.x < 86) { S.check.copy(p); S.ch3st = Math.max(S.ch3st || 0, 1); if (!S.c3a) { S.c3a = true; toast('The islet. Someone here is holding up a small blue lamp.', 4); } } else if (p.x > 88) { S.check.copy(p); if (p.z > -2.4) S.ch3st = Math.max(S.ch3st || 0, 2); } }
        progress(); }
      F.splash(p, false); S.mode = 'emerge-top'; }
      S.k = 0;
    }
  } else if (S.mode === 'emerge-under' || S.mode === 'emerge-top') {
    S.k += dt / .45; const k = Math.min(1, S.k); wick.setSink(1 - THREE.MathUtils.smootherstep(k, 0, 1)); const bo = Math.sin(Math.min(1, k * 1.4) * Math.PI) * (1 - k); wick.sprite.scale.set(1 - bo * .12, 1.08 * (1 + bo * .18), 1);
    post.fin.uniforms.wipe.value = 1 - THREE.MathUtils.smoothstep(k, 0, .9);
    if (S.k >= 1) { S.mode = S.mode === 'emerge-under' ? 'under' : 'play'; if (S.mode === 'under') S.underT = 0; wick.setSink(0); post.fin.uniforms.wipe.value = 0; }
  }
  // ground height: Wick stands on stairs, shelves and the Low Ward floor
  { const ty = G.surfAt(p.x, p.z); p.y += (ty - p.y) * Math.min(1, dt * 14); if (Math.abs(ty - p.y) < .002) p.y = ty; }
  if (W.levelTick(dt) && LOW.target > LOW.level && S.mode === 'play' && !G.isLand(p.x, p.z) && p.x > LOW.x0) { p.set(32.2, 0, -6.2); S.snap = 2; toast('The water rose around you, and you scrambled back up to the shelf.', 4); }
  if (S.kindle) { const K = S.kindle, L = K.L; if (S.mode !== 'play' || flat(p, L.group.position) > 1.5 || L.on || (!(K.L === F1 || K.L === F2) && Math.hypot(mv.x, mv.y) > .3)) S.kindle = null;
    else { K.t += dt; const lp = L.light ? L.light.position : v3c.copy(L.at).setY(.85); if (Math.floor(K.t * 4) !== Math.floor((K.t - dt) * 4)) { sfx.play('step'); F.twinkle(lp); }
      if (K.t > (K.dur || 1.1)) { S.kindle = null; buzz(15); if (K.candle) lightCandle(L); else if (L === F1 || L === F2) { L.on = true; L.boost = 2.6; L.sync(); sfx.play('light'); F.burst(L.light.position); } else lightLamp(L); } } }
  finaleTick(dt);
  if (S.dashCd > 0) S.dashCd -= dt;
  if (S.dash) { const D = S.dash; D.t = Math.min(1, D.t + dt / .16); const k = THREE.MathUtils.smootherstep(D.t, 0, 1); p.x = D.fx + (D.tx - D.fx) * k; p.z = D.fz + (D.tz - D.fz) * k; if (D.t >= 1) S.dash = null; }
  if (S.mode === 'under') { S.underT += dt; if (S.underT > 4) S.seenUnder = true; S.oil -= dt / (S.ups.burn ? 32 : 16) * (S.ups.sense ? 1.2 : 1); if (S.oil <= 0) { S.oil = 0; startRise('oil'); } else if (!G.isShadow(p.x, p.z) && !S.dash) { S.goneWhy = S.ch3 === 1 && wardenNear(p.x, p.z, WLAMP.R + .5) && G.litAt(p.x, p.z) > 0 ? 'warden' : S.ch3 === 1 && [K1, K3].some(L => L.burnedAt && S.t - L.burnedAt < 1.5) ? 'peat' : null; startRise('gone'); } }
  else if (S.mode === 'play') S.oil = Math.min(1, S.oil + dt * .25);
  // the lantern is light, life and visibility at once: it dims as it drains
  const dimK = S.dim ? .28 : 1; mothTick(dt, t); rainTick(dt); peatTick(dt);
  wick.lamp.intensity = dimK * 2.2 * (.3 + .7 * S.oil) * (1 + .08 * Math.sin(t * 17) + .05 * Math.sin(t * 29)); wick.lamp.distance = 2 + 2 * S.oil;
  wick.sprite.material.emissiveIntensity = dimK * (.8 + 1.8 * S.oil);
  if (!S.metN6 && S.ch3 === 1 && S.mode === 'play' && p.x > 77.6) { S.metN6 = true; toast('Out on the drowned causeway, a warden wades with a pale lamp. Where its light falls, shadows break.', 6); }
  if (!S.metN5 && S.ch2 === 1 && S.mode === 'play' && p.x > 45 && p.x > 50) { S.metN5 = true; toast('A Snuffer walks the wharf and puts out the boathouse lamp. Keep out of his light.', 5); }
  if (!S.metS && S.mode === 'play' && p.z > 2 && p.x > -1 && p.x < 45) { S.metS = true; toast('Another Snuffer walks this bank. He puts out any lamp he passes, so hang yours while his back is turned.', 6); }
  if (!S.metN3 && S.mode === 'play' && p.x > 14.6 && p.x < 21.2 && p.z < -2) { S.metN3 = true; toast('A Snuffer walks the market too, and he puts out the rose lamp. Light it while his back is turned.', 6); }
  if (!S.metN && S.mode === 'play' && p.z < -2.2 && p.x < CUT[0]) { S.metN = true; toast('Your lantern is your life and your light, and it gives you away. In shadow the Snuffer only sees as far as it glows.', 6); }

  // carried lamp follows Wick; its shadows update on the grid a few times a second
  if (S.carry) {
    const L = S.carry; L.group.position.set(p.x + (wick.flip ? .35 : -.35) * (wick.dir === 'side' ? 1 : 0) + (wick.dir === 'side' ? 0 : .38), -.3, p.z + .12);
    L.group.updateMatrixWorld(true); L.light.position.copy(L.flamePos());
    S.carryGrid -= dt; if (S.carryGrid <= 0) { S.carryGrid = MOBILE ? .4 : .25; G.setLamp(L.gl, L.on, L.flamePos()); }
  }
  if (S.pulley) { const P = S.pulley; P.t += dt / 1.3; const k = THREE.MathUtils.smootherstep(Math.min(1, P.t), 0, 1);
    P.L.setH(P.from + (P.to - P.from) * k); P.L.group.updateMatrixWorld(true); P.L.light.position.copy(P.L.flamePos());
    if (P.t >= 1) { P.L.lowered = P.low; P.L.sync(); S.pulley = null; } }
  // the Snuffer
  if (S.mode !== 'title' && S.mode !== 'intro') for (const n of activeNS()) { n.watch = S.free ? [] : [...n.snuffs, ...CANDLES.filter(c => c.n === n && c.ch === chNow())];
    n.update({ dt, wick: p, seen: () => wickSeen(n), snuff: snuffLamp, catchWick: () => catchWick(n), spotted: () => { sfx.play('spotted'); buzz([30, 30, 30]); S.seen++; }, darkRange: darkRange(), susRate: (S.gentle ? .45 : 1) * (S.ups.quiet ? .65 : 1),
      lampSeen, spots: searchSpots, noticed, noticeT: S.gentle ? 2.2 : 1.0, hurry: S.gentle ? 1.4 : 1.7 }); }
  NS.forEach(n => { if (n.sus > .25 && !(n._sus > .25) && S.mode === 'play') sfx.play('sus'); n._sus = n.sus; }); wardenTick(dt);
  if (S.inv > 0) S.inv -= dt;
  wick.sprite.visible = !(S.inv > 0 && S.mode === 'play') || Math.floor(t * 14) % 2 === 0;
  for (const L of LAMPS) if (L.boost > 1) L.boost = Math.max(1, L.boost - dt * 1.8);
  G.update();
  // pickups
  GLASS.forEach(g => { if (g.got) { g.s.visible = false; return; }
    g.s.visible = U.on || Math.sin(t * 1.3 + g.i * 2.1) > (S.ups.keen ? .2 : .992); g.s.material.opacity = U.on ? 1 : S.ups.keen ? .45 : 1; g.s.position.y = .45 + .08 * Math.sin(t * 2 + g.i); g.s.material.rotation = Math.sin(t * 1.5 + g.i) * .15;
    if (S.mode === 'under' && Math.hypot(p.x - g.x, p.z - g.z) < .6) { g.got = true; S.glass++; sfx.play('glass'); buzz([8, 40, 8]); if (S.free) { const left = GLASS.filter(q => !q.got).length; ui.goal.textContent = left ? `The town is lit. ${left} shade-glass still hidden.` : 'Every piece of shade-glass found.'; } toast(`Shade-glass ${S.glass} of ${GLASS.length}. It only exists down here.`, 2.5); save(); } });
  OIL.forEach(o => { if (o.got) { o.s.visible = false; return; } o.s.visible = !U.on; o.s.position.y = .3 + .05 * Math.sin(t * 2.4 + o.x);
    if (S.mode === 'play' && Math.hypot(p.x - o.x, p.z - o.z) < .6) { o.got = true; S.oil = Math.min(1, S.oil + .45); S.can = Math.min(capOf(), S.can + 1); sfx.play('oil'); F.twinkle(o.s.position); toast('Lamp oil. Your lantern burns brighter, and your can has one more measure.', 3); save(); } });
  // area names, the first time you enter each place
  if (S.mode === 'play') { const z = ZONES.find(([, f]) => f(p)); if (z && z[0] !== S.zone) { S.zone = z[0]; if (!S.zones[z[0]]) { S.zones[z[0]] = 1; banner(z[0]); } } }
  // a gentle marker over the next thing, only if you've been stuck a while
  if (S.mode === 'play') S.stuckT += dt;
  const nt = S.stuckT > 24 && S.mode === 'play' ? nudgeTarget() : null; marker.visible = !!nt;
  if (nt) marker.position.set(nt.x, Math.max(1.6, nt.y + .9) + .12 * Math.sin(t * 4), nt.z);
  if (W.cat) W.catAlert = flat(p, W.cat.position) < 3;
  F.update(t, dt); if (S.mode === 'won') F.endT += dt;
  ring.visible = S.mode === 'play' && canSink(); ring.material.opacity = .45 + .3 * Math.sin(t * 5); ring.scale.setScalar(1 + .06 * Math.sin(t * 5));
  // hook markers glow while you carry a lamp
  W.hooks.forEach(h => { h.ring.material.opacity = S.carry && !h.lamp ? .35 + .25 * Math.sin(t * 4) : 0; });

  // win sequence: the town's windows come on one by one, the camera pulls back
  if (S.mode === 'won2') {   // chapter two's ending: the lighthouse turns, the ship comes in
    S.w2 += dt;
    { const c = LHCAPS.filter(([at]) => S.w2 > at).pop(); const txt = c && S.w2 < 11.6 ? c[1] : ''; if (ui.cap.textContent !== txt) { ui.cap.textContent = txt; ui.cap.classList.toggle('on', !!txt); } }
    if ((act || sink) && S.w2 > 1) S.w2 = Math.max(S.w2, 12);   // not the press that lit it
    if (S.w2 > 12 && !ui.end.classList.contains('on')) { endCard(2); ui.end.classList.add('on'); document.body.classList.add('end-on'); document.body.classList.remove('cine'); ui.cap.classList.remove('on'); save({ next: 3 }); }   // Continue opens chapter three
  }
  if (S.mode === 'won3') {   // chapter three's ending: the Fen Light, the warden lowers his lamp, Nell rows in for her father
    S.w3 += dt;
    FL.boost = Math.max(FL.boost, 1.6); KC.boost = 1.8; NB.boost = 2.2;
    { const c = MCAPS.filter(([at]) => S.w3 > at).pop(); const txt = c && S.w3 < 13.6 ? c[1] : ''; if (ui.cap.textContent !== txt) { ui.cap.textContent = txt; ui.cap.classList.toggle('on', !!txt); } }
    if (S.w3 > 3.4 && WL.on) { WL.fade = Math.max(0, 1 - (S.w3 - 3.4) / 2.2); if (WL.fade <= 0) { WL.on = false; WL.sync(); N6.cone.visible = false; } }
    const nell = FOLK.find(f => f.who === 'nell'), bk = THREE.MathUtils.smootherstep(S.w3, 6.6, 12.6), seg = Math.min(BOATPATH.length - 2, Math.floor(bk * (BOATPATH.length - 1))), sk = bk * (BOATPATH.length - 1) - seg;
    W.boat.visible = S.w3 > 6.4; W.boat.position.lerpVectors(BOATPATH[seg], BOATPATH[seg + 1], sk); W.boat.position.y = WATER_Y - .08 + Math.sin(t * 1.3) * .03;
    { const d = BOATPATH[seg + 1].clone().sub(BOATPATH[seg]); W.boat.rotation.y = -Math.atan2(d.z, d.x); }
    if (W.boat.visible) { nell.m.position.set(W.boat.position.x - .1, W.boat.position.y + .2, W.boat.position.z); nell.pos.copy(nell.m.position).setY(0); W.boat.updateMatrixWorld(true); NB.group.position.copy(W.boat.localToWorld(v3w.set(1.05, -.55, 0))); if (!NB.on) { NB.on = true; NB.boost = 2; } if ((frame & 3) === 0) NB.sync(); else { NB.group.updateMatrixWorld(true); NB.light.position.copy(NB.flamePos()); } }
    if ((act || sink) && S.w3 > 1) S.w3 = Math.max(S.w3, 14);
    if (S.w3 >= 14 && bk < 1) { W.boat.position.copy(BOATPATH[3]); W.boat.rotation.y = 0; nell.m.position.set(BOATPATH[3].x - .1, WATER_Y + .12, BOATPATH[3].z); nell.pos.copy(nell.m.position).setY(0); W.boat.visible = true; WL.on = false; WL.sync(); }
    if (S.w3 > 14 && !ui.end.classList.contains('on')) { endCard(3); ui.end.classList.add('on'); document.body.classList.add('end-on'); document.body.classList.remove('cine'); ui.cap.classList.remove('on'); store.set(null); }
  }
  if (S.mode === 'won') {
    S.wt += dt;
    W.windows.forEach((q, i) => { const k = THREE.MathUtils.clamp((S.wt - 1.2 - i * .15) / .6, 0, 1); q.material.emissiveIntensity = Math.max(q.material.emissiveIntensity, k * 1.8); });
    // the bell swings and rings; every lamp in town comes back on, from the tower outwards
    W.bell.piv.rotation.z = Math.sin(S.wt * 2.6) * .45 * Math.min(1, S.wt) * Math.max(0, 1 - S.wt / 15); W.bell.mat.emissiveIntensity = Math.min(1.2, S.wt * .6); W.bell.face.material.emissiveIntensity = .35 + Math.min(1, S.wt / 2);
    if (S.wt > .6 + S.bellN * 2.4 && S.bellN < 6) { S.bellN++; sfx.play('bell'); S.shake = .12; }
    { const c = ENDCAPS.filter(([at]) => S.wt > at).pop(); const txt = c && S.wt < 14.6 ? c[1] : ''; if (ui.cap.textContent !== txt) { ui.cap.textContent = txt; ui.cap.classList.toggle('on', !!txt); } }
    if ((act || sink) && S.wt > 1) S.wt = Math.max(S.wt, 15);   // not the press that rang it
    LAMPS.forEach(L => { if (!L.on && L !== LB && inTown(L) && S.wt > 1.5 + flat(L.group.position, BL.group.position) * .12) { L.on = true; L.boost = 2.2; L.sync(); F.burst(L.light.position); } });
    NS.forEach(n => { n.root.rotation.y = 0; });
    W.winLights.forEach(l => l.intensity = 2.2 + Math.min(1, S.wt / 3) * 3);
    if (S.wt > 15 && !ui.end.classList.contains('on')) { ui.end.classList.add('on'); document.body.classList.add('end-on'); document.body.classList.remove('cine'); ui.cap.classList.remove('on');
      const m = Math.floor(S.time / 60), sec = String(Math.floor(S.time % 60)).padStart(2, '0');
      ui.stats.innerHTML = `<span><b>${m}:${sec}</b> on the canal</span><span><b>${S.glass} of ${GLASS.length}</b> shade-glass</span><span><b>${S.seen}</b> ${S.seen === 1 ? 'time' : 'times'} seen</span><span><b>${TOWNNOTES().got} of ${TOWNNOTES().n}</b> notes</span>`;
      medals(1, [['Glass hunter', 'every piece of shade-glass', S.glass === GLASS.length], ['Unseen', 'never spotted', S.seen === 0], ['Reader', 'every note read', TOWNNOTES().got === TOWNNOTES().n], ['Quick wick', `under ${S.gentle ? 22 : 15} minutes`, S.time < (S.gentle ? 1350 : 900)], ["Warden's round", 'all three candles at once', !!S.hard[1]]]);
      save({ next: 2 }); }   // Continue opens chapter two
  }

  { const e = S.mode === 'won3' ? Math.min(1, S.w3 / 2) : 0; S.endLift = THREE.MathUtils.lerp(S.endLift || 0, e, Math.min(1, dt * 2));
    FILL.intensity = .9 * S.endLift; MOON.intensity = 1.1 * S.endLift; renderer.toneMappingExposure = 1.2 + .5 * S.endLift;
    if (S.endLift > .01 && W.scene.fog) W.scene.fog.density = .034 - .012 * S.endLift; }
  // camera: high and close, like looking down at a model on a table
  const a = camera.aspect, tn = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const wNeed = a < 1 ? 10 : 15.5, hNeed = 10.5;
  camDist = Math.max(wNeed / (2 * tn * a), hNeed / (2 * tn));
  if (S.mode === 'title') { camExtra = 1.55; }
  else if (S.mode === 'intro') { }
  else if (S.mode === 'won') camExtra = THREE.MathUtils.lerp(camExtra, S.wt > 4 ? 1.75 : 1.15, dt * .35);
  else if (S.mode === 'won2') camExtra = THREE.MathUtils.lerp(camExtra, S.w2 > 3 ? 1.7 : 1.1, dt * .35);
  else if (S.mode === 'won3') camExtra = THREE.MathUtils.lerp(camExtra, S.w3 > 7 ? .95 : .9, dt * .6);
  else camExtra = THREE.MathUtils.lerp(camExtra, 1, 1 - Math.exp(-dt * 1.3));
  if (S.mode === 'intro') camExtra = 1.7 - .7 * THREE.MathUtils.smootherstep(S.introT, 8.6, 12.6);
  const ik = S.mode === 'intro' ? THREE.MathUtils.smootherstep(S.introT, 8.6, 12.6) : 1, ipan = THREE.MathUtils.smootherstep(S.introT, .5, 9);
  const goal = S.mode === 'intro' ? v3.set(THREE.MathUtils.lerp(THREE.MathUtils.lerp(24, 4, ipan), THREE.MathUtils.clamp(p.x, -8.5, 9.8), ik), .9, THREE.MathUtils.lerp(-5.2, p.z - .6, ik)) : S.mode === 'title' ? v3.set(Math.sin(t * .08) * 4, .8, -3.5) : S.mode === 'won2' ? v3.set(THREE.MathUtils.lerp(Math.min(p.x, 57), 54.5, THREE.MathUtils.smootherstep(S.w2, 1, 9)), THREE.MathUtils.lerp(.9, 3.4, THREE.MathUtils.smootherstep(S.w2, 1, 9)), THREE.MathUtils.lerp(p.z - .6, -9.6, THREE.MathUtils.smootherstep(S.w2, 1, 9))) : S.mode === 'won3' ? endCam3(v3, p) : S.ch3 ? v3.set(THREE.MathUtils.clamp(p.x, 74.2, 94.4), .9 + p.y * .7, THREE.MathUtils.clamp(p.z - .6, -10.2, 5.2)) : S.ch2 ? v3.set(THREE.MathUtils.clamp(p.x, 49.6, 58.4), .9 + p.y * .7, THREE.MathUtils.clamp(p.z - .6, -12.6, 5.2)) : S.mode === 'won' ? v3.set(THREE.MathUtils.lerp(26.8, 12, THREE.MathUtils.smootherstep(S.wt, 4, 14)), THREE.MathUtils.lerp(5.2, 1.2, THREE.MathUtils.smootherstep(S.wt, 4, 14)), -4.6) : v3.set(THREE.MathUtils.clamp(p.x, -8.5, S.gate ? (S.stage >= 6 ? 38.6 : 25.4) : 9.8), .9 + p.y * .7, THREE.MathUtils.clamp(p.z - .6, -4, 6));
  camT.lerp(goal, S.snap ? 1 : 1 - Math.exp(-dt * (S.mode === 'title' ? .6 : 3))); if (S.snap) { S.snap--; camExtra = S.mode === 'won' ? camExtra : 1; }
  const pitch = .86, d = camDist * camExtra;
  camera.position.set(camT.x, camT.y + Math.sin(pitch) * d, camT.z + Math.cos(pitch) * d); camera.lookAt(camT);
  if (S.shake > 0) { S.shake = Math.max(0, S.shake - dt); const k = S.shake * .35; camera.position.x += (Math.random() - .5) * k; camera.position.y += (Math.random() - .5) * k; }
  camera.far = d * 3 + 60; camera.updateProjectionMatrix();

  // finishing: tilt-shift band on Wick, depth blur, bloom, grade
  const D = post.dof;
  if (U.on) { D.tiltAmt = 0; D.maxCoc = 0; D.aper = 0; }
  else {
    v3.copy(p).add(up.set(0, .9, 0)).project(camera);
    D.tiltC = THREE.MathUtils.clamp(v3.y * .5 + .5, .2, .8); D.tiltAmt = MOBILE ? 13 : 16; D.tiltW = a < 1 ? .07 : .1; D.tiltF = .32; D.maxCoc = MOBILE ? 14 : 20;
    D.focus = camera.position.distanceTo(p); D.aper = 2.2;
    if (S.mode === 'won' || S.mode === 'won3') { D.focus = camera.position.distanceTo(camT); D.tiltC = .55; D.tiltW = S.mode === 'won3' ? .32 : .2; }
    if (window.__cam) D.focus = camera.position.distanceTo(v3.set(window.__cam[3], window.__cam[4], window.__cam[5]));
  }
  post.bloom.strength = .55; post.bloom.radius = .65; post.bloom.threshold = .82;
  const g = post.grade.uniforms; g.amt.value = U.on ? .0 : .58; g.warm.value = .08; g.contrast.value = U.on ? 0 : .2; g.sat.value = U.on ? 1 : 1.06;
  v3.copy(p).add(up.set(0, .7, 0)).project(camera); post.fin.uniforms.wc.value.set(v3.x * .5 + .5, v3.y * .5 + .5);

  // lit lamps redraw their shadow maps every frame (every other frame on phones); unlit ones never
  // lamp shadow maps are redrawn only when something near the lamp can move (Wick, the Snuffer, a carried or moving lamp);
  // phones alternate lamps between frames
  W.focus = S.mode === 'intro' || S.mode === 'won' || S.mode === 'won2' || S.mode === 'won3' ? camT : p; W.movers = MOVERS;   // the scenes light the lamps the camera is looking at W.frame = frame;
  { const B = W.barge, bx = B.hold ?? 17.25 + 1.75 * Math.sin(t * Math.PI * 2 / 26); B.set(bx, t); B.L.group.updateMatrixWorld(true); B.L.light.position.copy(B.L.flamePos());
    B.gridT -= dt; if (B.gridT <= 0) { B.gridT = MOBILE ? .25 : .18; G.setLamp(B.L.gl, B.L.on, B.L.flamePos()); } }
  if (S.gate && S.gateT < 9) { S.gateT += dt; W.openGate(THREE.MathUtils.smootherstep(S.gateT, 0, 2.2)); }
  // windows near a lit lamp wake (and stay awake): the town stirs as you light it
  if ((frame & 15) === 0 && (S.mode === 'play' || S.mode === 'under')) { const lit = townLamps().filter(L => L.on);
    for (const q of W.windows) { if (q.userData.lit) continue; if (!q.userData.woke) { const wp = q.userData.wp || (q.userData.wp = q.getWorldPosition(new THREE.Vector3())); if (lit.some(L => flat(L.group.position, wp) < 6.5)) { q.userData.woke = 1; q.userData.wk = 0; } } } }
  for (const q of W.windows) if (q.userData.woke === 1 && S.mode !== 'intro') { q.userData.wk = Math.min(1, q.userData.wk + dt / 2.5); q.material.emissiveIntensity = Math.max(q.material.emissiveIntensity, .12 + 1.3 * q.userData.wk); if (q.userData.wk >= 1) q.userData.woke = 2; }
  CANDLES.forEach(c => { if (c.on) { c.fl.scale.set(.16 * (1 + .08 * Math.sin(t * 13 + c.at.x)), .3 * (1 + .1 * Math.sin(t * 17 + c.at.z)), 1); } });
  ERR.forEach(e => { e.g.visible = !e.got && !!S.talked[e.who] && !U.on; if (e.g.visible) { e.g.rotation.y = t * 1.2; e.g.position.y = .05 + Math.sin(t * 2.4) * .04; } });
  FOLK.forEach(f => { f.blink -= dt; const b = f.blink < .13; if (f.blink < 0) f.blink = 2.4 + Math.random() * 3; const o = b ? .5 : 0; if (f.t.offset.x !== o) f.t.offset.x = o; });

  W.update(t, camera); U.update(t); sfx.tick();
  if ((frame & 31) === 0) { const ls = chapLamps(), lit = ls.filter(L => L.on).length; sfx.setLevel(S.mode === 'won' || S.mode === 'won3' ? 1 : S.mode === 'title' ? .3 : Math.min(1, lit / Math.max(1, ls.length - 2) * 1.05)); }   // the score grows with the lamps
  if ((frame & 3) === 0) sfx.lamps(LAMPS.filter(L => L.on && !L.carried).map(L => ({ x: L.light.position.x, z: L.light.position.z, k: L.fl || 1 })), p);
  NS.forEach(n => { const q = n.root.position, lp = n._lp || (n._lp = q.clone()); n._acc = (n._acc || 0) + flat(q, lp); lp.copy(q); if (n._acc > .62) { n._acc = 0; if (S.mode !== 'title' && S.mode !== 'intro') sfx.foot(flat(q, p), q.x - p.x, true); } });
  if (!S.skipDraw) post.composer.render(dt);

  // HUD
  const nn = NS.reduce((b, n) => flat(p, n.root.position) < flat(p, b.root.position) ? n : b), near = !U.on && S.mode === 'play' && flat(p, nn.root.position) < 10;
  const sn = !near ? '' : NS.some(n => n.state === 'chase' || n.state === 'alert') ? 'Seen' : nn.state === 'investigate' ? 'Coming to look' : G.litAt(p.x, p.z) > .1 ? 'In lamplight' : 'In shadow';
  if (sn !== S.sneak) { S.sneak = sn; ui.sneak.textContent = sn; ui.sneak.className = sn === 'Seen' ? 'seen' : sn === 'In lamplight' ? 'lit' : ''; }
  const gt = S.glass ? `Shade-glass ${S.glass}/${GLASS.length}` : ''; if (ui.glass.textContent !== gt) ui.glass.textContent = gt;
  ui.oil.style.width = (S.oil * 100).toFixed(1) + '%'; ui.oilBox.classList.toggle('low', S.oil < .3);
  { const cap = capOf(), ct = '●'.repeat(Math.min(S.can, cap)) + '○'.repeat(Math.max(0, cap - S.can)); if (ui.can.textContent !== ct) { ui.can.textContent = ct; ui.can.classList.toggle('empty', S.can < 1); } }
  if (barkT > 0) { barkT -= dt; v3.copy(barkF.m.position).add(up.set(0, 2.05, 0)).project(camera); const vis = barkT > 0 && v3.z < 1 && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1 && !U.on && S.mode === 'play';
    barkEl.style.transform = `translate(${((v3.x * .5 + .5) * innerWidth).toFixed(0)}px,${((-v3.y * .5 + .5) * innerHeight).toFixed(0)}px) translate(-50%,-100%)`; barkEl.classList.toggle('on', vis); if (barkT <= 0) barkEl.classList.remove('on'); }
  const h = hint(); if (h !== S.hintTxt) { S.hintTxt = h; ui.hint.textContent = h; ui.hint.classList.toggle('on', !!h); }
  if (S.toastT > 0) { S.toastT -= dt; if (S.toastT <= 0) ui.toast.classList.remove('on'); }
  const at = S.mode === 'play' ? actTarget() : null;
  ui.btnAct.classList.toggle('ready', !!at); ui.btnAct.querySelector('b').textContent = at ? LABEL[at.kind] : 'Act';
  const sinkReady = S.mode === 'play' ? canSink() : S.mode === 'under' ? canRise() : false;
  ui.btnSink.classList.toggle('ready', sinkReady); ui.btnSink.querySelector('b').textContent = U.on ? 'Rise' : 'Sink';

  // slow device: step the resolution down (once a second, never below 60%)
  if (!S.skipDraw && !window.__turbo) fpsT += dt, fpsN++; if (fpsT > 1) { const fps = fpsN / fpsT; fpsT = 0; fpsN = 0; if (S.mode !== 'title' && fps < 40 && scale > .6 * (MOBILE ? 1 : 1.2)) { scale *= .85; resize(); }
    else if (S.mode !== 'title' && fps < 28 && !S.noBloom && ++S.slowN > 3) { S.noBloom = true; post.bloom.enabled = false; }   // last resort on slow phones: drop the bloom pass
  }
}

// —— Title ——
function begin(cont) {
  if (S.mode !== 'title') return; sfx.start(); ui.title.classList.remove('on'); document.body.classList.remove('title-on');
  const sv = store.get(); reset();
  if (cont && sv) { S.bonus = sv.bonus || 0; S.talked = sv.talked || {}; (sv.errands || []).forEach((v, i) => { ERR[i].got = !!(v & 1); ERR[i].done = !!(v & 2); ERR[i].g.visible = !ERR[i].got; }); applyStage(sv.stage); (sv.glass || []).forEach(i => { GLASS[i].got = true; }); S.glass = (sv.glass || []).length; (sv.oil || []).forEach(i => OIL[i].got = true); S.seen = sv.seen || 0; S.caught = sv.caught || 0; S.time = sv.time || 0; S.rose = !!sv.rose; S.clapper = !!sv.clapper; W.clapper.g.visible = !S.clapper; S.ups = sv.ups || {}; S.spent = sv.spent || 0; S.notes = sv.notes || {}; if (S.rose) { document.body.classList.add('hasrose'); $('gkey').hidden = false; } S.zones = { 'Lampwick Quay': 1 }; banner(ZONES.find(([, f]) => f(wick.root.position))[0]); }
  if (cont && sv) { S.sea = !!sv.sea || sv.next === 3; S.ch3st = sv.ch3st || 0; S.hard = sv.hard || {}; if (ERR[0].done) harmonToSquare(); }   // saves from before the oil can start it full
  if (cont && sv && sv.ch3) startCh3(true);
  else if (cont && sv && sv.next === 3) startCh3(false);
  else if (cont && sv && sv.ch2) { S.sea = !!sv.sea; startCh2(true); }
  else if (cont && sv && sv.next === 2) startCh2(false);
  if (cont && sv && !sv.next) { S.can = Math.min(capOf(), sv.can ?? capOf()); if (sv.cand) CANDLES.forEach(c => { if (sv.cand.includes(c.id) && c.ch === chNow()) { c.on = true; c.fl.visible = true; } }); }
  if (!(cont && sv)) { store.set(null); S.mode = 'intro'; S.introT = 0; introStart(); document.body.classList.add('cine'); S.zones = { 'Lampwick Quay': 1 }; setTimeout(() => S.mode === 'play' || banner('Lampwick Quay'), INTRO_END * 1000 + 200); }
  input.clear();
}
$('storyok').addEventListener('click', () => closeCard()); $('shopok').addEventListener('click', () => closeCard());
addEventListener('keydown', e => { if (!cardOpen) return; const k = e.key.toLowerCase(); if (k === 'escape' || ((k === 'e' || k === 'enter' || k === ' ') && cardOpen === ui.story)) { e.preventDefault(); e.stopImmediatePropagation(); closeCard(); } }, true);
addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (S.mode === 'title' && ['enter', ' ', 'e'].includes(k)) begin(!!store.get()); if ((k === 'escape' || k === 'p') && S.mode === 'intro') S.skip = true; else if ((k === 'escape' || k === 'p') && !['title', 'won', 'won2', 'won3'].includes(S.mode) && !cardOpen) setPause(!S.paused); });
$('begin').addEventListener('click', e => { e.currentTarget.blur(); begin(false); });
ui.cont.addEventListener('click', e => { e.currentTarget.blur(); begin(true); });
{ const sv = store.get(); if (sv && sv.stage > 0) { ui.cont.hidden = false; $('begin').textContent = 'New game'; } }
try { const b = JSON.parse(localStorage.getItem('undershade.best') || 'null'), mm = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  if (b) $('best').textContent = [b.time != null && `Best: ${mm(b.time)} to the bell, ${b.medals} of ${b.of || 4} medals`, b.ch2 && `harbour ${mm(b.ch2.time)}, ${b.ch2.medals} of 3`, b.ch3 && `marsh ${mm(b.ch3.time)}, ${b.ch3.medals} of 3`].filter(Boolean).join(' · '); } catch (e) { }
$('c').addEventListener('pointerdown', () => { if (S.mode === 'intro') S.skip = true; });
function setPause(on) { S.paused = on; S.pausedDrawn = false; ui.pause.classList.toggle('on', on); document.body.classList.toggle('paused', on); if (on) $('resume').focus(); clock.getDelta(); }
$('pausebtn').addEventListener('click', e => { e.currentTarget.blur(); if (S.mode === 'intro') { S.skip = true; return; } if (!['title', 'won', 'won2', 'won3'].includes(S.mode)) setPause(true); });
$('resume').addEventListener('click', () => setPause(false));
$('retry').addEventListener('click', () => { setPause(false); S.final = null; S.kindle = null; N4.root.visible = false; if (U.on) setUnder(false); S.mode = 'play'; wick.setSink(0); post.fin.uniforms.wipe.value = 0; dropLamp(); wick.root.position.copy(S.check); S.snap = 3; NS.forEach(n => n.reset()); });
$('restart').addEventListener('click', () => { setPause(false); store.set(null); reset(); S.zones = { 'Lampwick Quay': 1 }; banner('Lampwick Quay'); });
// —— Settings: one menu, from the title and the pause menu (js/settings.js); each keeps its old storage key ——
const SET = makeSettings({ sfx, onMute: m => $('mute').classList.toggle('off', m), toggles: [
  { id: 'gentle', get: () => S.gentle, set: on => { S.gentle = on; try { localStorage.setItem('undershade.gentle', on ? '1' : '0'); } catch (er) { } } },
  { id: 'buzz', get: () => buzzOn, set: on => { buzzOn = on; try { localStorage.setItem('undershade.buzz', on ? '1' : '0'); } catch (er) { } if (on) buzz(20); } },
  { id: 'quality', get: () => !S.lowQ, text: on => on ? 'Sharper' : 'Faster', set: on => { S.lowQ = !on; scale = S.lowQ ? scale * .7 : baseScale; resize(); try { localStorage.setItem('undershade.lowq', S.lowQ ? '1' : ''); } catch (er) { } } }] });
if (!navigator.vibrate) $('buzzrow').hidden = true;
$('setmenu').addEventListener('click', () => SET.open(ui.pause));
$('settitle').addEventListener('click', e => { e.currentTarget.blur(); if (S.mode === 'title') SET.open(ui.title); });
$('install').addEventListener('click', async e => { const ev = window.__install; if (!ev) return; ev.prompt(); try { await ev.userChoice; } catch (er) { } window.__install = null; e.currentTarget.hidden = true; });
// —— Wick's journal (version two): notes, townsfolk, errands, shade-glass and lamps, in one book ——
const FOLKINFO = { corin: ['Corin', "The lighthouse keeper, Nell's father, stranded in the marsh."], hobb: ['Hobb', 'The old lamplighter of Lamp Square.'], mags: ['Mags', 'The glazier. Grinds shade-glass into lantern upgrades.'], bram: ['Bram', 'The barge hand on the market quay.'], pip: ['Harmon', "Hobb's lantern apprentice, on Lampwick Quay."], nell: ['Nell', "The lighthouse keeper's daughter, on the harbour wharf."], ...(window.__folkMore || {}) };
let jTab = 'notes';
function journal(tab) { if (tab) jTab = tab; const T = [['notes', 'Notes'], ['folk', 'Townsfolk'], ['errands', 'Errands'], ['glass', 'Glass and lamps']];
  $('jtabs').innerHTML = T.map(([k, n]) => `<button data-t="${k}" class="${k === jTab ? 'on' : ''}">${n}</button>`).join('');
  const row = (on, title, sub, btn) => `<div class="je${on ? '' : ' no'}"><span>${title}<small>${sub}</small></span>${btn || ''}</div>`;
  let h = '';
  if (jTab === 'notes') h = W.notes.filter(n => n.pos.x < (S.ch3 ? 999 : S.ch2 || S.sea ? 66 : 45)).map(n => S.notes[n.id] ? row(true, NOTE[n.id][0], 'Found', `<button data-n="${n.id}">Read</button>`) : row(false, 'A note not found yet', '')).join('');
  if (jTab === 'folk') h = FOLK.filter(f => (f.who !== 'nell' || S.ch2 || S.ch3 || S.sea) && (f.who !== 'corin' || S.ch3)).map(f => { const I = FOLKINFO[f.who] || [f.who, '']; return S.talked[f.who] ? row(true, I[0], I[1]) : row(false, 'Someone you haven\'t met', ''); }).join('');
  if (jTab === 'errands') h = ERR.map(e => { const nm = { pip: ["Harmon's tinderbox", 'Find it past the locked wall, and take it to Hobb.'], bram: ["Bram's whistle", "Find it in Ostrel's garden, and take it back to Bram."] }[e.who] || [e.who, ''];
    return S.talked[e.who] ? row(e.done, nm[0], e.done ? 'Done' : e.got ? 'Found. Take it back.' : nm[1]) : row(false, 'An errand you haven\'t been asked yet', ''); }).join('');
  if (jTab === 'glass') { const mine = chapLamps(), lit = mine.filter(L => L.on).length, all = mine.length;
    h = row(true, `Shade-glass: ${S.glass} of ${GLASS.length} found`, `${S.bonus || 0} more from errands · ${S.glass + (S.bonus || 0) - S.spent} unspent`) + row(true, `Lamps lit${S.ch3 ? ' in the marsh' : S.ch2 ? ' in the harbour' : ''}: ${lit} of ${all}`, S.ch3 ? (S.ch3 === 2 ? 'The Fen Light is lit.' : 'Peat lamps burn out. Your lantern can light them again.') : S.ch2 === 2 ? 'And the lighthouse.' : '') +
      row(true, 'Lantern glass', ['Amber', S.rose ? 'Rose' : null, S.sea ? 'Sea-blue' : null].filter(Boolean).join(', ')) + row(true, `Oil can: ${S.can} of ${capOf()}`, 'Each lamp or candle takes one. Casks and townsfolk with oil fill it; pinching out a lamp you lit takes its oil back.') + row(true, 'Grinds', Object.keys(S.ups).map(k => UPNAME[k] || k).join(', ') || 'None yet');
    const cs = CANDLES.filter(c => c.ch === chNow()); h += row(!!S.hard[chNow()], "The warden's round", S.hard[chNow()] ? 'All three candles burned at once. The hard way, done.' : `${cs.filter(c => c.on).length} of 3 candles burning now. Get all three lit at once.`); }
  $('jbody').innerHTML = h; if (!cardOpen) openCard($('journal')); sfx.play('page');
}
$('jtabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) journal(b.dataset.t); });
$('jbody').addEventListener('click', e => { const b = e.target.closest('button[data-n]'); if (b) { const id = b.dataset.n; closeCard(); story(NOTE[id][0], NOTE[id][1], true); } });
$('jok').addEventListener('click', () => closeCard());
$('jbtn').addEventListener('click', e => { e.currentTarget.blur(); if (S.mode === 'play' || S.mode === 'under') journal(); });
$('jmenu').addEventListener('click', () => { setPause(false); journal(); });
$('ch2btn').addEventListener('click', e => { e.currentTarget.blur(); if (S.mode === 'won') startCh2(false); });
$('ch2menu').addEventListener('click', () => { setPause(false); if (S.free && !S.ch2) startCh2(false); });
$('ch3btn').addEventListener('click', e => { e.currentTarget.blur(); if (S.mode === 'won2') startCh3(false); });
$('ch3menu').addEventListener('click', () => { setPause(false); if (S.free && S.ch2 === 2) startCh3(false); });
$('mapbtn').addEventListener('click', () => { setPause(false); drawMap(); openCard($('mapcard')); });
$('mapok').addEventListener('click', () => closeCard());
// —— The town map: drawn from the same grid the game walks on ——
function drawMap() {
  const cv = $('map'), X0 = -13.6, X1 = 41.6, Z0 = -7.4, Z1 = 9.4, PPM = 20, w = Math.round((X1 - X0) * PPM), h = Math.round((Z1 - Z0) * PPM);
  cv.width = w; cv.height = h; const g = cv.getContext('2d'), im = g.createImageData(w, h), D = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const wx = X0 + (x + .5) / PPM, wz = Z0 + (y + .5) / PPM, k = G.idx(wx, wz), o = (y * w + x) * 4;
    let c = k < 0 ? [20, 14, 24] : G.water[k] ? [22, 32, 58] : G.solid[k] ? [58, 40, 44] : [118, 104, 96];
    if (k >= 0 && !G.water[k] && !G.solid[k] && ((x >> 2) + (y >> 2)) % 2) c = c.map(v => v - 8);
    if (!S.gate && wx > 13.9) c = c.map(v => v * .25 + 8);
    D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = 255; }
  g.putImageData(im, 0, 0); const P = (x, z) => [(x - X0) * PPM, (z - Z0) * PPM];
  for (const L of LAMPS) { const [x, y] = P(L.group.position.x, L.group.position.z); if (!S.gate && x > (13.9 - X0) * PPM) continue; const c = L.col === 'rose' ? '#ff6aa8' : '#ffb060';
    if (L.on) { const gr = g.createRadialGradient(x, y, 0, x, y, 34); gr.addColorStop(0, c + 'aa'); gr.addColorStop(1, c + '00'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill(); }
    g.fillStyle = L.on ? c : '#2b1622'; g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.stroke(); }
  if (S.ups.keen) GLASS.forEach(gl => { if (gl.got || (!S.gate && gl.x > 13.9)) return; const [x, y] = P(gl.x, gl.z); g.fillStyle = '#bfe8ff'; g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x + 6, y); g.lineTo(x, y + 8); g.lineTo(x - 6, y); g.closePath(); g.fill(); });
  for (const n of W.notes) if (S.notes[n.id]) { const [x, y] = P(n.pos.x, n.pos.z); g.fillStyle = '#efcf96'; g.fillRect(x - 5, y - 6, 10, 12); }
  for (const k of CASKS) { if (k.at.x > X1 || (!S.gate && k.at.x > 13.9)) continue; const [x, y] = P(k.at.x, k.at.z); g.fillStyle = '#8a5a30'; g.strokeStyle = '#f0c070'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 7, 9, 0, 0, 7); g.fill(); g.stroke(); }
  for (const c of CANDLES) { if (c.ch !== 1 || S.hard[1]) continue; const [x, y] = P(c.at.x, c.at.z); g.fillStyle = c.on ? '#ffd86a' : '#5a4a3a'; g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 4, y); g.lineTo(x - 4, y); g.closePath(); g.fill(); }
  if (S.ups.sense) for (const n of [N, N2, N3]) { if (n === N3 && !S.gate) continue; const [x, y] = P(n.root.position.x, n.root.position.z); g.fillStyle = '#ff5a4a'; g.strokeStyle = '#1a0e14'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.stroke(); }
  const [wx, wy] = P(wick.root.position.x, wick.root.position.z); g.fillStyle = '#d8345f'; g.strokeStyle = '#fff2d8'; g.lineWidth = 3; g.beginPath(); g.moveTo(wx, wy - 12); g.lineTo(wx + 9, wy + 8); g.lineTo(wx - 9, wy + 8); g.closePath(); g.fill(); g.stroke();
  g.font = '600 22px "Pixelify Sans", monospace'; g.textAlign = 'center'; g.fillStyle = '#f3dfb4'; g.shadowColor = '#000'; g.shadowBlur = 6;
  for (const [t, x, z] of [['Lampwick Quay', -7.5, 8.6], ['The Old Bridge', 5, 8.6], ['North Quay', -4, -6.4], ['Lamp Square', 11.5, -6.6], ['Bellmarket', 17.6, -6.4], ['Plaza', 22.9, -6.4], ['Court', 27.6, -2.6], ['Garden', 18.2, 8.9], ['Low Ward', 36.5, -6.6]]) {
    if (!S.gate && x > 13.9) continue; const [px, py] = P(x, z); g.fillText(t, px, py); }
  g.shadowBlur = 0;
  const area = gl => gl.x < -1.3 && gl.z > 2 ? 0 : gl.x < 13.9 ? 1 : gl.z > 0 ? 3 : 2, names = ['Lampwick Quay', 'the canal and Lamp Square', 'Bellmarket', "Ostrel's Garden"], cnt = [0, 0, 0, 0], got = [0, 0, 0, 0];
  GLASS.forEach(gl => { const a = area(gl); cnt[a]++; if (gl.got) got[a]++; });
  $('mapinfo').innerHTML = names.map((n, i) => i >= 2 && !S.gate ? '' : `<span><b>${got[i]} of ${cnt[i]}</b> shade-glass in ${n}</span>`).join('') + `<span><b>${Object.keys(S.notes).length} of ${W.notes.length}</b> notes read</span>`;
}
// after the ending: the town stays lit, the Snuffers are lamplighters again, and Wick can walk anywhere to find what was missed
$('roam').addEventListener('click', e => { e.currentTarget.blur(); if (S.mode === 'won3') { roam3(); return; } if (S.mode === 'won2') { roam2(); return; } if (S.mode !== 'won') return; S.free = true; S.mode = 'play'; $('ch2menu').hidden = false; ui.end.classList.remove('on'); document.body.classList.remove('end-on');
  NS.forEach(n => { n.snuffs = []; n.state = 'patrol'; n.sus = 0; }); const left = GLASS.filter(g => !g.got).length;
  ui.goal.textContent = left ? `The town is lit. ${left} shade-glass still hidden.` : 'The town is lit.'; S.snap = 0; input.clear(); });
$('again').addEventListener('click', e => { e.currentTarget.blur(); if (S.mode !== 'won' && S.mode !== 'won2' && S.mode !== 'won3') return; reset(); input.clear(); });
$('mute').addEventListener('click', e => { sfx.start(); SET.toggleMute(); e.currentTarget.blur(); });
ui.load.remove(); ui.title.classList.add('on');
requestAnimationFrame(loop);

// test hooks (used to check the build)
window.__U = { CANDLES, CASKS, capOf, lampSeen, searchSpots, mood, react, UPS, harmonToSquare, M1, R1, R2, M2, BL, LW, PA, PR, HW, LG, LA, LB, K2, startCh3_: null, NS, N6, N4, startCh3, fenLight, N6, MLS, WL, K1, K2, K3, FL, peatTick, wardenNear, chapLamps, begin, startCh2, lightBeacon, N5, HLS, journal, SWARMS, RAIN, setDim, mothTick, rainTick, win, ERR, S, W, N3, FOLK, drawMap, talk, shop, swapGlass, setGlass, closeCard, openGate, dash, BOUNDS,  wick, N, N2, LC, GLASS, OIL, F, applyStage, store, G, U, input, setUnder, doAct, startSink, startRise, reset, camera, renderer, post, go(x, z) { S.auto = { x, z }; }, press(n) { input.pressed.add(n); }, place(x, z) { wick.root.position.set(x, 0, z); S.snap = 3; }, hint, canSink, canRise };
window.__U.sfx = sfx; window.__U.SET = SET;
if (QS.has('play')) { ui.title.classList.remove('on'); document.body.classList.remove('title-on'); S.mode = 'play'; }
