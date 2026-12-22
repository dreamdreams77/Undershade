// Undershade: one canal town at night, four lamps, two Snuffers and the underside.
import * as THREE from 'three';
import { makePost } from './post.js';
import { buildWorld, BOUNDS, WATER_Y, CUT, LOW, PADS } from './world.js';
import { makeSnuffer, inCone, SEE_LIT } from './npc.js';
import { Underside, INK, PAPER } from './under.js';
import { makeWick } from './wick.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { makeFeel, glassSprite, oilSprite } from './feel.js';

const QS = new URLSearchParams(location.search);
const MOBILE = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || QS.has('mobile');
const CFG = { mobile: MOBILE };
const $ = id => document.getElementById(id);
const ui = { stickBase: $('stick'), stickKnob: $('knob'), btnAct: $('act'), btnSink: $('sink'), btnGlass: $('glassbtn'), lens: $('lens'), story: $('story'), shop: $('shop'), hint: $('hint'), goal: $('goal'), oil: $('oilfill'), oilBox: $('oil'), title: $('title'), end: $('end'), toast: $('toast'), load: $('load'), sneak: $('sneak'), glass: $('glass'), banner: $('banner'), cap: $('cap'), pause: $('pausecard'), stats: $('stats'), cont: $('continue') };
document.body.classList.toggle('touch', MOBILE);

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', canvas: $('c') });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = MOBILE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
renderer.localClippingEnabled = true;
const camera = new THREE.PerspectiveCamera(30, 1, .5, 240);

const W = buildWorld(CFG), G = W.grid, LA = W.lamps.A, LB = W.lamps.B, LC = W.lamps.C, LG = W.lamps.G, LAMPS = Object.values(W.lamps);
const { M1, R1, M2, R2, BL, F1, F2, LW } = W.lamps;
const loader = new THREE.TextureLoader();
const [tex, em, stex, sem, ftex] = await Promise.all(['wick.png', 'wick_em.png', 'snuffer.png', 'snuffer_em.png', 'folk.png'].map(u => loader.loadAsync(u)));
const wick = makeWick(tex, em); W.scene.add(wick.root);
const N = makeSnuffer(stex, sem, W.scene, { route: [[-4.7, -5.15], [4.05, -5.0]], snuffs: [W.lamps.C], waits: [2.6, .8], walk: (x, z) => G.isLand(x, z) && x < CUT[0] - .35 && z < -2.35 && z > -7.1 });
const N2 = makeSnuffer(stex, sem, W.scene, { route: [[.2, 8.35], [11.8, 8.35]], snuffs: [W.lamps.B], waits: [2.2, 2.2], walk: (x, z) => G.isLand(x, z) && x > -.8 && z > 2.5 && z < 9.3 });
// a third Snuffer walks Bellmarket and puts out the rose lamp, so the wall crossing has to be timed
const N3 = makeSnuffer(stex, sem, W.scene, { route: [[15.0, -4.7], [18.3, -3.85]], snuffs: [W.lamps.R1], waits: [3.2, 1.0], walk: (x, z) => G.isLand(x, z) && x > 14.6 && x < 21.0 && z < -2.35 && z > -7.1 });
// the Head Warden only appears for the finale, on the tower stair
const N4 = makeSnuffer(stex, sem, W.scene, { route: [[27.9, -4.6], [27.95, -4.6]], snuffs: [], walk: () => false }); N4.root.visible = false; N4.cone.visible = false; N4.sprite.scale.multiplyScalar(1.12);
const NS = [N, N2, N3]; const MOVERS = [wick.root.position, N.root.position, N2.root.position, N3.root.position]; NS.forEach(n => W.under.hide.push(n.cone));
// the two townsfolk still awake: Hobb the old lamplighter in Lamp Square, Mags the glazier behind her stall
const FOLK = ['hobb', 'mags'].map((who, row) => { const t = ftex.clone(); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(.5, .5); t.offset.set(0, row ? 0 : .5); t.needsUpdate = true;
  const SPX = 1 / 27, w = 48 * SPX, h = 56 * SPX, g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2 - 5 * SPX, 0);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide, emissive: new THREE.Color('#2a1a14'), emissiveIntensity: .6 })); m.rotation.x = -.38; m.scale.y = 1.08;
  const at = who === 'hobb' ? W.hobbAt : W.magsAt; m.position.copy(at); W.scene.add(m);
  return { who, m, t, pos: who === 'hobb' ? at : W.magsAt, blink: 2 + row * 1.3 }; });
const F = makeFeel(W, CFG); F.blob(wick.root, .42); NS.forEach(n => F.blob(n.root, .45));
// pickups: shade-glass exists only in the underside; oil flasks refill the lantern
const GLASS = [[.6, 3.3], [-13.1, 9.15], [3.2, .2], [4.3, -4.0], [9.7, -5.0], [12.9, -5.6], [22.3, -5.2], [24.5, -4.75], [18.2, 1.25], [19.6, 6.4]].map(([x, z], i) => { const s = glassSprite(); s.position.set(x, .45, z); W.scene.add(s); return { s, x, z, i, got: false }; });
const OIL = [[-12.7, 4.6], [10.9, 6.3], [-4.4, -6.5], [16.0, 8.6]].map(([x, z]) => { const s = oilSprite(); s.position.set(x, .3, z); W.scene.add(s); return { s, x, z, got: false }; });
if (QS.has("dbg")) window.__dbg = 1;
// a ring of paper light at Wick's feet when the shadow under them will hold
const ring = new THREE.Mesh(new THREE.RingGeometry(.34, .44, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#efcf96', transparent: true, opacity: 0, depthWrite: false, fog: false }));
ring.position.y = .03; ring.renderOrder = 6; wick.root.add(ring);
const U = new Underside(W, new Set([wick.root, wick.sprite, ...wick.sprite.children, ...[...NS, N4].flatMap(n => [n.root, n.sprite, n.bang]), ...GLASS.map(g => g.s), F.ring]));
const input = new Input($('c'), ui), sfx = new Sfx();
const posts = [...LAMPS.filter(L => L.kind !== 'portable').map(L => [L.group.position.x, L.group.position.z]), [-11.6, 3.4], ...W.hooks.map(h => [h.group.position.x, h.group.position.z])].map(([x, z]) => ({ x, z, r: .18 }));
posts.push({ x: W.hobbAt.x, z: W.hobbAt.z, r: .3 }, { x: W.magsAt.x, z: W.magsAt.z, r: .3 });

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
const S = { gentle: (() => { try { return localStorage.getItem('undershade.gentle') === '1'; } catch (e) { return false; } })(), slowN: 0, noBloom: false, rose: false, col: 'amber', ups: {}, spent: 0, notes: {}, talked: {}, gate: 0, dashCd: 0, lastMv: { x: 0, y: 1 }, stage: 0, east: false, seen: 0, caught: 0, shake: 0, glass: 0, stuckT: 0, zone: '', zones: {}, time: 0, inv: 0, check: null, metC: false, pulley: null, mode: 'title', oil: 1, carry: null, k: 0, t: 0, sinkFrom: new THREE.Vector3(), seenUnder: false, crossed: false, wt: 0, toastT: 0, hintTxt: '', intro: 0 };
wick.root.position.copy(START); S.check = START.clone(); S.lowQ = scale < baseScale; if (S.lowQ) $('quality').textContent = 'Picture: faster';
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
    if (L.barge || Math.abs(L.group.position.y - p.y) > 1.1) continue;
    const d = flat(p, L.group.position) - .15;
    if (!L.on) c(d, { kind: 'light', L }); else if (L === LB) c(d, { kind: 'take', L }); else if (L === LC && !S.pulley) c(d, { kind: L.lowered ? 'raise' : 'lower', L });
  }
  c(flat(p, W.gate) - .55, { kind: 'gate' });
  if (p.x < 21.2) c(flat(p, W.marketGate) - .5, { kind: 'gate2' });
  for (const n of W.notes) c(flat(p, n.pos) - .25, { kind: 'read', n });
  for (const f of FOLK) c(flat(p, f.pos) - .35, { kind: 'talk', f });
  return best;
}
const LABEL = { clap: 'Take', sluice: 'Turn', ring: 'Ring', light: 'Light', take: 'Take', hang: 'Hang', gate: 'Gate', gate2: 'Gate', lower: 'Lower', raise: 'Raise', read: 'Read', talk: 'Talk' };
function pulley(L, low) { S.pulley = { L, from: L.h, to: low ? L.low : L.high, t: 0, low }; sfx.play('crank'); }

// short vibrations on Android (no effect where the browser has none); can be turned off in the pause menu
let buzzOn = true; try { buzzOn = localStorage.getItem('undershade.buzz') !== '0'; } catch (e) { }
const buzz = p => { if (buzzOn && navigator.vibrate && S.mode !== 'title') try { navigator.vibrate(p); } catch (e) { } };
function toast(msg, dur = 3) { ui.toast.textContent = msg; ui.toast.classList.add('on'); S.toastT = dur; }
function doAct() {
  const a = actTarget(); if (!a) { if (S.carry) toast('Hang the lamp on one of the iron hooks.'); return; }
  if (a.kind === 'light' && (a.L === F1 || a.L === F2)) { S.kindle = { L: a.L, t: 0 }; sfx.play('crank'); return; }
  if (a.kind === 'light') {
    a.L.on = true; a.L.boost = 2.6; a.L.sync(); sfx.play('light'); F.burst(a.L.light.position); S.shake = .12; progress();
    if (a.L === BL) bellLamp(); else if (a.L === LG) openGate(); else if (a.L === LA) toast('The lamp throws real shadows now.'); else if (a.L.col === 'rose' && !S.metRose) { S.metRose = true; toast(S.rose ? 'A rose flame. Its shadows only hold you through rose glass.' : 'A rose flame. Its shadows look different, somehow.', 4); }
    else if (a.L === R2 || a.L === M2) { if (R2.on && M2.on) toast('Two lamps, two colours of shadow, crossing over the moat.', 4); } else if (a.L === LC && !S.metC) { S.metC = true; toast('A lamp on a rope. Lower it and its shadows grow long.', 4); }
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
  else if (a.kind === 'sluice') { const hi = LOW.target !== LOW.hi; W.setLevel(hi); sfx.play('crank'); toast(hi ? 'You wind the sluice shut. The Low Ward begins to fill.' : 'You wind the sluice open. The water drains, and the shadows stretch as it falls.', 4); }
  else if (a.kind === 'clap') { S.clapper = true; W.clapper.g.visible = false; sfx.play('upgrade'); buzz([20, 40, 20]); toast("Ostrel's clapper. Heavy and warm. Now the bell can speak.", 4); ui.goal.textContent = BL.on ? 'Climb the tower stair and ring the bell' : 'Light the Bell Lamp, then climb the stair'; progress(); }
  else if (a.kind === 'ring') { if (!S.clapper) { sfx.play('nope'); toast('The bell has no clapper. It would only thud.', 3); } else win(); }
}

// —— Story: notes left around the town, and two people still awake ——
const NOTE = {
  decree: ['A notice nailed to the lamp post', '<p class="note">By order of the Wardens: every lamp in the town stays dark until the Bell speaks again. Any light found burning will be put out.</p><p>Someone has scratched underneath: <i>and who is going to tell the Bell?</i></p>'],
  child: ['A note tucked into a crate', '<p class="note">Gran says the Snuffers used to be lamplighters. She says they still walk their old rounds, putting out the lamps they used to keep lit, because the Wardens told them to. I left my candle in the window anyway.</p><p>Pip</p>'],
  log: ['A torn page from the Wardens\' log', '<p class="note">The frost cracked the Bell and it will not ring. Ostrel the bell keeper took the last of the shade-glass up the tower to mend it. He has not come down. Lamps out by order until he does.</p>'],
  barge: ['A painted board by the water', '<p class="note">Barge rules. The lamp barge works the market reach all night. By order of the bell keeper, its lamp is never to be put out, whatever the Wardens say.</p><p>Someone has added, in chalk: <i>the shutters make a bridge, if you are small enough.</i></p>'],
  garden: ['A note pinned to the hedge', '<p class="note">Ostrel kept this garden so the lamplighters had somewhere to sit at the end of their rounds. Nobody comes now. I still water it.</p><p>Hobb</p>'],
  ostrel: ['A letter weighted with a stone', '<p class="note">If you are reading this, you came the shadow way. The Bell is lit from below: light the lamp at its foot. Its voice is in the clapper, and I took that down to the Low Ward to mend.</p><p>Ostrel</p>'],
  ward: ['A sign on the shelf', '<p class="note">The Low Ward. Mind the water. The sluice wheel drains the ward or lets it fill; the old channel down the middle never drains.</p>'],
  flood: ['A note tied to the clapper', '<p class="note">I mended the clapper, and then the sluice jammed and the water came up around me. If you find this, carry it up the outside stair and ring. The Head Warden will follow you. He thinks the dark is kinder. It is not.</p><p>Ostrel</p>'],
};
function story(who, html, note) { ui.story.querySelector('#storywho').textContent = who; $('storytxt').innerHTML = html; openCard(ui.story); $('storyok').textContent = note ? 'Put it back' : 'Go on'; }
let cardOpen = null, cardNext = null;
function openCard(el) { if (cardOpen) cardOpen.classList.remove('on'); cardOpen = el; el.classList.add('on'); S.paused = true; S.pausedDrawn = false; clock.getDelta(); setTimeout(() => (el.querySelector('.up:not([disabled])') || el.querySelector('.btn')).focus(), 50); }
function closeCard() { if (!cardOpen) return; cardOpen.classList.remove('on'); cardOpen = null; S.paused = false; clock.getDelta(); input.clear(); const f = cardNext; cardNext = null; if (f) f(); }
function talk(f) {
  sfx.play('talk'); S.talked[f.who] = (S.talked[f.who] || 0) + 1;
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
const UPS = [['burn', 'A longer burn', 'Your lantern drains half as fast in the underside.'], ['dash', 'Shadow dash', 'In the underside, Act lunges you across a short gap, if there is shadow on the far side.'], ['hood', 'A hooded flame', 'Snuffers see less of you in the dark, and a catch costs less oil.'], ['keen', 'Keen eye', 'Shade-glass glints faintly in the town too, and your map shows where it hides.']];
function shop() {
  const have = S.glass - S.spent, box = $('ups'); box.innerHTML = '';
  $('shoptxt').textContent = have >= 2 ? `You have ${have} pieces of shade-glass. Two pieces for each, and I'll grind it into your lantern.` : have ? 'One piece of shade-glass. Find me one more and I can make you something.' : 'Shade-glass only shows itself down in the shadows. Bring me two pieces and I\'ll grind them into your lantern.';
  for (const [k, name, txt] of UPS) { const b = document.createElement('button'); b.className = 'up' + (S.ups[k] ? ' own' : ''); b.disabled = !!S.ups[k] || have < 2;
    b.innerHTML = `<div>${name}<small>${txt}</small></div><span>${S.ups[k] ? 'Yours' : '2 glass'}</span>`;
    b.addEventListener('click', () => { if (S.ups[k] || S.glass - S.spent < 2) return; S.ups[k] = 1; S.spent += 2; sfx.play('upgrade'); save(); shop(); }); box.appendChild(b); }
  if (cardOpen !== ui.shop) openCard(ui.shop);
}
function openGate() { S.gate = 1; S.gateT = 0; BOUNDS.x1 = 29.4; S.stage = Math.max(S.stage, 4); S.check.set(12.9, 0, -3.6); sfx.play('gate'); progress();
  ui.goal.textContent = 'Find a way to the bell tower'; toast('The great lamp is lit. Somewhere east, a chain gives and a gate swings open.', 5); }
function setGlass(c, quiet) {
  S.col = c; G.setGlass(c); G.update();
  const rose = c === 'rose'; PAPER.set(rose ? '#f6b4ca' : '#efcf96'); post.fin.uniforms.paper.value.copy(PAPER); ring.material.color.copy(PAPER);
  wick.lamp.color.set(rose ? '#ff7ab0' : '#ffb466'); wick.mat.emissive.set(rose ? '#ffb0d0' : '#ffd9a0');
  document.body.classList.toggle('rose', rose); ui.lens.textContent = rose ? 'Rose glass' : 'Amber glass'; ui.lens.classList.toggle('rose', rose); ui.btnGlass.classList.toggle('rose', rose); ui.btnGlass.querySelector('small').textContent = rose ? 'rose' : 'amber';
  if (!quiet) sfx.play('swap');
}
function swapGlass() { buzz(10);
  if (!S.rose) return; const c = S.col === 'rose' ? 'amber' : 'rose', p = wick.root.position;
  if (S.mode === 'under' && !G.isOther(p.x, p.z)) { sfx.play('nope'); toast(`${c === 'rose' ? 'Rose' : 'Amber'} glass wouldn't hold you here. Find where the shadows cross.`, 3); return; }
  setGlass(c); if (S.mode === 'under') F.splash(p, true);
}
function dash() {
  if (S.dashCd > 0) return; const p = wick.root.position, m = S.lastMv;
  for (let d = 1.9; d >= .7; d -= .1) { const x = p.x + m.x * d, z = p.z + m.y * d; if (free(x, z, true)) { S.dash = { fx: p.x, fz: p.z, tx: x, tz: z, t: 0 }; S.dashCd = 1.1; S.oil -= .06; sfx.play('dash'); F.splash(p, true); return; } }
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
const darkRange = () => (S.ups.hood ? .55 + 1.0 * S.oil : .8 + 1.6 * S.oil) * (S.gentle ? .8 : 1);
function respawn(msg) { S.final = null; S.kindle = null; N4.root.visible = false; dropLamp(); wick.root.position.copy(S.check); S.oil = .6; S.inv = 2; NS.forEach(n => n.reset()); S.snap = 2; toast(msg, 4); }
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
  if (!L.on) return; L.on = false; L.sync(); sfx.play('snuff'); F.twinkle(L.light.position);
  if (L.lowered) pulley(L, false);
  if (flat(wick.root.position, L.group.position) < 10) toast(L === R1 ? 'The market Snuffer pinched out the rose lamp.' : L === LC ? 'The Snuffer put the lamp out and hauled it back up.' : 'A Snuffer put the hand lamp out.', 3.5);
}
function startSink() { buzz(18); S.mode = 'sinking'; S.k = 0; S.sinkFrom.copy(wick.root.position); sfx.play('sink'); F.splash(wick.root.position, false); S.stuckT = 0; }
function startRise(forced) { buzz(forced ? [40, 30, 40] : 12); S.mode = 'rising'; S.k = 0; S.forced = forced || null; sfx.play(forced ? 'gutter' : 'rise'); F.splash(wick.root.position, true); }
function setUnder(on) {
  if (on) U.enter(); else U.exit();
  wick.setUnder(on); NS.forEach(n => n.setUnder(on)); N4.setUnder(on); N4.cone.visible = false; sfx.setUnder(on); renderer.shadowMap.autoUpdate = !on;
  renderer.toneMapping = on ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  post.bloom.enabled = !on && !S.noBloom; post.fin.uniforms.under.value = on ? 1 : 0;
  document.body.classList.toggle('under', on);
}

function win() {
  S.mode = 'won'; S.wt = 0; sfx.play('win'); BL.boost = 3; S.bellN = 0;
  ui.goal.textContent = 'The Bell speaks';
}

function reset() {
  for (const L of LAMPS) { L.on = L === M1 || !!L.barge; L.carried = false; L.boost = 1; }
  S.rose = false; S.ups = {}; S.spent = 0; S.notes = {}; S.talked = {}; S.gate = 0; S.gateT = 0; BOUNDS.x1 = 13.6; W.openGate(0); setGlass('amber', true); document.body.classList.remove('hasrose'); $('gkey').hidden = true;
  S.clapper = false; W.clapper.g.visible = true; S.final = null; S.kindle = null; N4.root.visible = false; LOW.level = LOW.target = LOW.hi; W.levelTick(0); G.resurf(LOW.x0, LOW.z0, LOW.x1, LOW.z1); W.lowWater.position.y = LOW.level;
  W.bell.piv.rotation.z = 0; W.bell.mat.emissiveIntensity = 0; S.metRose = S.metPlaza = false;
  W.hooks.forEach(h => h.lamp = null); W.hooks[0].lamp = LB; LB.hook = W.hooks[0]; LB.group.position.copy(W.hooks[0].pos);
  for (const L of LAMPS) L.sync();
  W.windows.forEach(q => q.material.emissiveIntensity = q.userData.lit ? 1.6 : .12); W.winLights.forEach(l => l.intensity = 2.2);
  if (U.on) setUnder(false);
  S.free = false; NS.forEach((n, i) => { n.snuffs = [[LC], [LB], [R1]][i]; }); Object.assign(S, { mode: 'play', oil: 1, carry: null, seenUnder: false, crossed: false, east: false, wt: 0, inv: 0, pulley: null, stage: 0, glass: 0, seen: 0, caught: 0, time: 0, stuckT: 0, zone: '', zones: {} }); S.check.copy(START); NS.forEach(n => n.reset());
  GLASS.forEach(g => g.got = false); OIL.forEach(o => o.got = false); F.endT = 0;
  LC.lowered = false; LC.setH(LC.high); LC.sync();
  wick.root.position.copy(START); wick.setSink(0); ui.end.classList.remove('on'); document.body.classList.remove('end-on'); ui.goal.textContent = 'Light the great lamp across the canal';
}

// —— Hints: one line, written for whatever is in front of Wick ——
const KEY = () => input.touchUsed || MOBILE ? { act: 'ACT', sink: 'SINK', rise: 'RISE', glass: 'GLASS' } : { act: 'E', sink: 'Q', rise: 'Q', glass: 'G' };
function hint() {
  const K = KEY(), p = wick.root.position, a = actTarget();
  if (S.mode === 'title' || S.mode === 'won') return '';
  if (U.on) {
    if (S.oil < .3) return 'Your lantern is fading down here. Rise soon.';
    if (!S.seenUnder) return `Shadow is solid ground down here. Walk to where there's land above, then press ${K.rise}.`;
    if (S.rose && G.isOther(p.x, p.z)) return `The other glass's shadow crosses yours here. Press ${K.glass} to change glass and follow it.`;
    if (S.rose && p.x > 24 && p.x < 25.7) return 'Look for the faint lattice: the other glass\'s shadow. Change glass where they cross.';
    if (!canRise()) return 'There is water or stone above you here. Keep walking.';
    return `Press ${K.rise} to come back up here.`;
  }
  if (S.carry) return a ? `Press ${K.act} to hang the lamp here.` : "Hang it on a hook where the old pier's shadow would reach across the canal.";
  if (NS.some(n => n.state === 'chase' || n.state === 'alert')) return 'He has seen you. Get into a shadow, or sink.';
  if (a && a.kind === 'light' && a.L === LG) return `Press ${K.act} to light the great lamp.`;
  if (a && a.kind === 'light' && a.L === BL) return `Press ${K.act} to light the Bell Lamp.`;
  if (a && a.kind === 'talk') return `Press ${K.act} to talk.`;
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
function save() { store.set({ clapper: S.clapper, rose: S.rose, ups: S.ups, spent: S.spent, notes: S.notes, stage: S.stage, glass: GLASS.filter(g => g.got).map(g => g.i), oil: OIL.map((o, i) => o.got ? i : -1).filter(i => i >= 0), seen: S.seen, caught: S.caught, time: Math.round(S.time) }); }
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
function nudgeTarget() {
  const p = wick.root.position, H2 = W.hooks[1];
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
const ZONES = [["Ostrel's Garden", p => p.z > 2 && p.x > 14.3], ['Lampwick Quay', p => p.z > 2 && p.x < -1.3], ['The Old Bridge', p => p.z > 2], ['North Quay', p => p.z < -2 && p.x < CUT[0]], ['Bellmarket', p => p.x > 14.3 && p.x < 21.4], ['Bell Plaza', p => p.x >= 21.4 && p.x < 25.6], ['The Low Ward', p => p.x >= 31.6], ['The Bell Court', p => p.x >= 25.6], ['The Lamp Square', p => p.x > CUT[1]]];
function banner(name) { ui.banner.textContent = name; ui.banner.classList.remove('on'); void ui.banner.offsetWidth; ui.banner.classList.add('on'); }
const CAPS = [[.3, 'Every night the Snuffers walk the canal and put its lamps out.'], [3.4, 'Wick carries the last lit lantern.'], [6.2, 'Carry it to the bell tower, and the town will wake.']];

// —— Loop ——
const clock = new THREE.Clock(); let frame = 0, slow = 0, acc = 0, fpsT = 0, fpsN = 0;
const v3 = new THREE.Vector3(), up = new THREE.Vector3();
function loop() {
  const rdt = Math.min(clock.getDelta(), 1 / 20);
  if (S.paused) { if (!S.pausedDrawn) { post.composer.render(0); S.pausedDrawn = true; } input.clear(); requestAnimationFrame(loop); return; }
  const dt = rdt; S.t += dt; frame++; if (S.mode !== 'title' && S.mode !== 'won' && S.mode !== 'intro') S.time += dt;
  const t = S.t, p = wick.root.position;
  // input
  const act = input.take('act'), sink = input.take('sink'), glassKey = input.take('glass');
  if (S.mode === 'intro') { S.introT += dt; if (act || sink || S.skip) S.introT = Math.max(S.introT, 8.6);
    const c = CAPS.filter(([at]) => S.introT > at).pop(); const txt = c && S.introT < 8.4 ? c[1] : ''; if (ui.cap.textContent !== txt) { ui.cap.textContent = txt; ui.cap.classList.toggle('on', !!txt); }
    if (S.introT > 8.6) { S.mode = 'play'; S.skip = false; document.body.classList.remove('cine'); ui.cap.classList.remove('on'); input.clear(); } }
  let mv = { x: 0, y: 0 };
  if (S.mode === 'play' || S.mode === 'under') {
    mv = input.move();
    if (S.auto) { const dx = S.auto.x - p.x, dz = S.auto.z - p.z, d = Math.hypot(dx, dz); if (d < .12) S.auto = null; else mv = { x: dx / d, y: dz / d }; }
    const u = S.mode === 'under', sp = u ? 3.4 : 3.1;
    tryMove(p, mv.x * sp * dt, mv.y * sp * dt, u);
    if (act && !u) doAct();
    if (sink) { if (!u) { if (canSink()) startSink(); else { sfx.play('nope'); toast(S.carry ? 'Your hands are full. Hang the lamp first.' : 'Stand in a lamplight shadow to sink. Moonlight shadows don’t hold.'); } }
                else { if (canRise()) startRise(false); else { sfx.play('nope'); toast('No land above this spot.'); } } }
    if (u && act) { if (S.ups.dash) dash(); else toast('Nothing to touch down here. Lamps stay as they are.'); }
    if (glassKey) swapGlass();
    if (Math.hypot(mv.x, mv.y) > .3) { const d = Math.hypot(mv.x, mv.y); S.lastMv = { x: mv.x / d, y: mv.y / d }; }
  }
  const step = wick.animate(mv.x * 3, mv.y * 3, dt); if (step) { sfx.play('step'); if (!U.on) F.puff(p.x, p.z + .1); }

  // transitions
  if (S.mode === 'sinking' || S.mode === 'rising') {
    S.k += dt / .5; const k = Math.min(1, S.k); wick.setSink(k * k);
    post.fin.uniforms.wipe.value = THREE.MathUtils.smoothstep(k, .1, 1);
    if (S.k >= 1) {
      if (S.mode === 'sinking') { setUnder(true); S.mode = 'emerge-under'; F.splash(p, true); }
      else { setUnder(false); if (S.forced === 'oil') { p.copy(S.sinkFrom); S.oil = .35; toast('Your lantern guttered and the underside let you go.', 4); } else if (S.forced === 'gone') { if (!canRise()) p.copy(S.sinkFrom); toast('The lamp went out, and its shadow with it.', 4); } else if (p.z < -2 && !S.crossed) { S.crossed = true; toast('You crossed the canal.'); }
      if (!S.forced) { if (p.z > 2 && p.x > -1 && !S.east) { S.east = true; S.check.set(.4, 0, 5.5); S.stage = Math.max(S.stage, 1); }
        if (p.z < -2 && p.x < CUT[0]) { S.check.set(3.2, 0, -3.0); S.stage = Math.max(S.stage, 2); } if (p.x > CUT[1] && p.x < 13.8) { S.check.set(12, 0, -3.2); S.stage = Math.max(S.stage, 3); }
        if (p.x > 21.6 && p.x < 24.2) { S.check.copy(p); S.stage = Math.max(S.stage, 5); if (!S.metPlaza) { S.metPlaza = true; toast('Through the wall. Rose glass, rose shadow.', 3); } }
        if (p.x > 25.6 && p.x < 31.6) { S.check.copy(p); S.stage = Math.max(S.stage, 6); BOUNDS.x1 = LOW.x1; if (!BL.on) ui.goal.textContent = 'Light the Bell Lamp'; }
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
  if (S.kindle) { const K = S.kindle, L = K.L; if (S.mode !== 'play' || flat(p, L.group.position) > 1.5 || L.on) S.kindle = null;
    else { K.t += dt; if (Math.floor(K.t * 4) !== Math.floor((K.t - dt) * 4)) { sfx.play('step'); F.twinkle(L.light.position); } if (K.t > 1.1) { S.kindle = null; L.on = true; L.boost = 2.6; L.sync(); sfx.play('light'); F.burst(L.light.position); buzz(15); } } }
  finaleTick(dt);
  if (S.dashCd > 0) S.dashCd -= dt;
  if (S.dash) { const D = S.dash; D.t = Math.min(1, D.t + dt / .16); const k = THREE.MathUtils.smootherstep(D.t, 0, 1); p.x = D.fx + (D.tx - D.fx) * k; p.z = D.fz + (D.tz - D.fz) * k; if (D.t >= 1) S.dash = null; }
  if (S.mode === 'under') { S.underT += dt; if (S.underT > 4) S.seenUnder = true; S.oil -= dt / (S.ups.burn ? 32 : 16); if (S.oil <= 0) { S.oil = 0; startRise('oil'); } else if (!G.isShadow(p.x, p.z) && !S.dash) startRise('gone'); }
  else if (S.mode === 'play') S.oil = Math.min(1, S.oil + dt * .25);
  // the lantern is light, life and visibility at once: it dims as it drains
  wick.lamp.intensity = 2.2 * (.3 + .7 * S.oil) * (1 + .08 * Math.sin(t * 17) + .05 * Math.sin(t * 29)); wick.lamp.distance = 2 + 2 * S.oil;
  wick.sprite.material.emissiveIntensity = .8 + 1.8 * S.oil;
  if (!S.metS && S.mode === 'play' && p.z > 2 && p.x > -1) { S.metS = true; toast('Another Snuffer walks this bank. He puts out any lamp he passes, so hang yours while his back is turned.', 6); }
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
  if (S.mode !== 'title' && S.mode !== 'intro') for (const n of NS) if (n !== N3 || S.gate) n.update({ dt, wick: p, seen: () => wickSeen(n), snuff: snuffLamp, catchWick: () => catchWick(n), spotted: () => { sfx.play('spotted'); buzz([30, 30, 30]); S.seen++; }, darkRange: darkRange(), susRate: S.gentle ? .45 : 1 });
  NS.forEach(n => { if (n.sus > .25 && !(n._sus > .25) && S.mode === 'play') sfx.play('sus'); n._sus = n.sus; });
  if (S.inv > 0) S.inv -= dt;
  wick.sprite.visible = !(S.inv > 0 && S.mode === 'play') || Math.floor(t * 14) % 2 === 0;
  for (const L of LAMPS) if (L.boost > 1) L.boost = Math.max(1, L.boost - dt * 1.8);
  G.update();
  // pickups
  GLASS.forEach(g => { if (g.got) { g.s.visible = false; return; }
    g.s.visible = U.on || Math.sin(t * 1.3 + g.i * 2.1) > (S.ups.keen ? .2 : .992); g.s.material.opacity = U.on ? 1 : S.ups.keen ? .45 : 1; g.s.position.y = .45 + .08 * Math.sin(t * 2 + g.i); g.s.material.rotation = Math.sin(t * 1.5 + g.i) * .15;
    if (S.mode === 'under' && Math.hypot(p.x - g.x, p.z - g.z) < .6) { g.got = true; S.glass++; sfx.play('glass'); buzz([8, 40, 8]); if (S.free) { const left = GLASS.filter(q => !q.got).length; ui.goal.textContent = left ? `The town is lit. ${left} shade-glass still hidden.` : 'Every piece of shade-glass found.'; } toast(`Shade-glass ${S.glass} of ${GLASS.length}. It only exists down here.`, 2.5); save(); } });
  OIL.forEach(o => { if (o.got) { o.s.visible = false; return; } o.s.visible = !U.on; o.s.position.y = .3 + .05 * Math.sin(t * 2.4 + o.x);
    if (S.mode === 'play' && Math.hypot(p.x - o.x, p.z - o.z) < .6) { o.got = true; S.oil = Math.min(1, S.oil + .45); sfx.play('oil'); F.twinkle(o.s.position); toast('Lamp oil. Your lantern burns brighter.', 2.5); save(); } });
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
  if (S.mode === 'won') {
    S.wt += dt;
    W.windows.forEach((q, i) => { const k = THREE.MathUtils.clamp((S.wt - 1.2 - i * .15) / .6, 0, 1); q.material.emissiveIntensity = Math.max(q.material.emissiveIntensity, k * 1.8); });
    // the bell swings and rings; every lamp in town comes back on, from the tower outwards
    W.bell.piv.rotation.z = Math.sin(S.wt * 2.6) * .45 * Math.min(1, S.wt) * Math.max(0, 1 - S.wt / 9); W.bell.mat.emissiveIntensity = Math.min(1.2, S.wt * .6); W.bell.face.material.emissiveIntensity = .35 + Math.min(1, S.wt / 2);
    if (S.wt > .6 + S.bellN * 2.4 && S.bellN < 4) { S.bellN++; sfx.play('bell'); S.shake = .15; }
    LAMPS.forEach(L => { if (!L.on && L !== LB && S.wt > 1.5 + flat(L.group.position, BL.group.position) * .12) { L.on = true; L.boost = 2.2; L.sync(); F.burst(L.light.position); } });
    NS.forEach(n => { n.root.rotation.y = 0; });
    W.winLights.forEach(l => l.intensity = 2.2 + Math.min(1, S.wt / 3) * 3);
    if (S.wt > 8 && !ui.end.classList.contains('on')) { ui.end.classList.add('on'); document.body.classList.add('end-on');
      const m = Math.floor(S.time / 60), sec = String(Math.floor(S.time % 60)).padStart(2, '0');
      ui.stats.innerHTML = `<span><b>${m}:${sec}</b> on the canal</span><span><b>${S.glass} of ${GLASS.length}</b> shade-glass</span><span><b>${S.seen}</b> ${S.seen === 1 ? 'time' : 'times'} seen</span><span><b>${Object.keys(S.notes).length} of ${W.notes.length}</b> notes</span>`;
      const M = [['Glass hunter', 'every piece of shade-glass', S.glass === GLASS.length], ['Unseen', 'never spotted', S.seen === 0], ['Reader', 'every note read', Object.keys(S.notes).length === W.notes.length], ['Quick wick', 'under 15 minutes', S.time < 900]];
      $('medals').innerHTML = M.map(([n, d, ok]) => `<span class="medal${ok ? ' got' : ''}"><b>${ok ? '★' : '☆'} ${n}</b>${d}</span>`).join('');
      try { const best = JSON.parse(localStorage.getItem('undershade.best') || '{}'); const got = M.filter(m => m[2]).length;
        localStorage.setItem('undershade.best', JSON.stringify({ time: Math.min(best.time ?? 1e9, Math.round(S.time)), medals: Math.max(best.medals ?? 0, got) })); } catch (e) { }
      store.set(null); }
  }

  // camera: high and close, like looking down at a model on a table
  const a = camera.aspect, tn = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const wNeed = a < 1 ? 10 : 15.5, hNeed = 10.5;
  camDist = Math.max(wNeed / (2 * tn * a), hNeed / (2 * tn));
  if (S.mode === 'title') { camExtra = 1.55; }
  else if (S.mode === 'intro') { }
  else if (S.mode === 'won') camExtra = THREE.MathUtils.lerp(camExtra, 1.15, dt * .6);
  else camExtra = THREE.MathUtils.lerp(camExtra, 1, 1 - Math.exp(-dt * 1.3));
  if (S.mode === 'intro') camExtra = 1.32 - .32 * THREE.MathUtils.smootherstep(S.introT, 3.4, 8.2);
  const ik = S.mode === 'intro' ? THREE.MathUtils.smootherstep(S.introT, 3.4, 8.2) : 1;
  const goal = S.mode === 'intro' ? v3.set(THREE.MathUtils.lerp(9.5, THREE.MathUtils.clamp(p.x, -8.5, 9.8), ik), .9, THREE.MathUtils.lerp(-5.2, p.z - .6, ik)) : S.mode === 'title' ? v3.set(Math.sin(t * .08) * 4, .8, -3.5) : S.mode === 'won' ? v3.set(26.8, 5.2, -5.8) : v3.set(THREE.MathUtils.clamp(p.x, -8.5, S.gate ? (S.stage >= 6 ? 38.6 : 25.4) : 9.8), .9 + p.y * .7, THREE.MathUtils.clamp(p.z - .6, -4, 6));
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
    if (S.mode === 'won') { D.focus = camera.position.distanceTo(camT); D.tiltC = .55; D.tiltW = .2; }
  }
  post.bloom.strength = .55; post.bloom.radius = .65; post.bloom.threshold = .82;
  const g = post.grade.uniforms; g.amt.value = U.on ? .0 : .58; g.warm.value = .08; g.contrast.value = U.on ? 0 : .2; g.sat.value = U.on ? 1 : 1.06;
  v3.copy(p).add(up.set(0, .7, 0)).project(camera); post.fin.uniforms.wc.value.set(v3.x * .5 + .5, v3.y * .5 + .5);

  // lit lamps redraw their shadow maps every frame (every other frame on phones); unlit ones never
  // lamp shadow maps are redrawn only when something near the lamp can move (Wick, the Snuffer, a carried or moving lamp);
  // phones alternate lamps between frames
  W.focus = p; W.movers = MOVERS; W.frame = frame;
  { const B = W.barge, bx = B.hold ?? 17.25 + 1.75 * Math.sin(t * Math.PI * 2 / 26); B.set(bx, t); B.L.group.updateMatrixWorld(true); B.L.light.position.copy(B.L.flamePos());
    B.gridT -= dt; if (B.gridT <= 0) { B.gridT = MOBILE ? .25 : .18; G.setLamp(B.L.gl, B.L.on, B.L.flamePos()); } }
  if (S.gate && S.gateT < 9) { S.gateT += dt; W.openGate(THREE.MathUtils.smootherstep(S.gateT, 0, 2.2)); }
  FOLK.forEach(f => { f.blink -= dt; const b = f.blink < .13; if (f.blink < 0) f.blink = 2.4 + Math.random() * 3; const o = b ? .5 : 0; if (f.t.offset.x !== o) f.t.offset.x = o; });

  W.update(t, camera); U.update(t); sfx.tick();
  if ((frame & 3) === 0) sfx.lamps(LAMPS.filter(L => L.on && !L.carried).map(L => ({ x: L.light.position.x, z: L.light.position.z, k: L.fl || 1 })), p);
  NS.forEach(n => { const q = n.root.position, lp = n._lp || (n._lp = q.clone()); n._acc = (n._acc || 0) + flat(q, lp); lp.copy(q); if (n._acc > .62) { n._acc = 0; if (S.mode !== 'title' && S.mode !== 'intro') sfx.foot(flat(q, p), q.x - p.x, true); } });
  post.composer.render(dt);

  // HUD
  const nn = NS.reduce((b, n) => flat(p, n.root.position) < flat(p, b.root.position) ? n : b), near = !U.on && S.mode === 'play' && flat(p, nn.root.position) < 10;
  const sn = !near ? '' : NS.some(n => n.state === 'chase' || n.state === 'alert') ? 'Seen' : G.litAt(p.x, p.z) > .1 ? 'In lamplight' : 'In shadow';
  if (sn !== S.sneak) { S.sneak = sn; ui.sneak.textContent = sn; ui.sneak.className = sn === 'Seen' ? 'seen' : sn === 'In lamplight' ? 'lit' : ''; }
  const gt = S.glass ? `Shade-glass ${S.glass}/${GLASS.length}` : ''; if (ui.glass.textContent !== gt) ui.glass.textContent = gt;
  ui.oil.style.width = (S.oil * 100).toFixed(1) + '%'; ui.oilBox.classList.toggle('low', S.oil < .3);
  const h = hint(); if (h !== S.hintTxt) { S.hintTxt = h; ui.hint.textContent = h; ui.hint.classList.toggle('on', !!h); }
  if (S.toastT > 0) { S.toastT -= dt; if (S.toastT <= 0) ui.toast.classList.remove('on'); }
  const at = S.mode === 'play' ? actTarget() : null;
  ui.btnAct.classList.toggle('ready', !!at); ui.btnAct.querySelector('b').textContent = at ? LABEL[at.kind] : 'Act';
  const sinkReady = S.mode === 'play' ? canSink() : S.mode === 'under' ? canRise() : false;
  ui.btnSink.classList.toggle('ready', sinkReady); ui.btnSink.querySelector('b').textContent = U.on ? 'Rise' : 'Sink';

  // slow device: step the resolution down (once a second, never below 60%)
  fpsT += dt; fpsN++; if (fpsT > 1) { const fps = fpsN / fpsT; fpsT = 0; fpsN = 0; if (S.mode !== 'title' && fps < 40 && scale > .6 * (MOBILE ? 1 : 1.2)) { scale *= .85; resize(); }
    else if (S.mode !== 'title' && fps < 28 && !S.noBloom && ++S.slowN > 3) { S.noBloom = true; post.bloom.enabled = false; }   // last resort on slow phones: drop the bloom pass
  }
  requestAnimationFrame(loop);
}

// —— Title ——
function begin(cont) {
  if (S.mode !== 'title') return; sfx.start(); ui.title.classList.remove('on'); document.body.classList.remove('title-on');
  const sv = store.get(); reset();
  if (cont && sv) { applyStage(sv.stage); (sv.glass || []).forEach(i => { GLASS[i].got = true; }); S.glass = (sv.glass || []).length; (sv.oil || []).forEach(i => OIL[i].got = true); S.seen = sv.seen || 0; S.caught = sv.caught || 0; S.time = sv.time || 0; S.rose = !!sv.rose; S.clapper = !!sv.clapper; W.clapper.g.visible = !S.clapper; S.ups = sv.ups || {}; S.spent = sv.spent || 0; S.notes = sv.notes || {}; if (S.rose) { document.body.classList.add('hasrose'); $('gkey').hidden = false; } S.zones = { 'Lampwick Quay': 1 }; banner(ZONES.find(([, f]) => f(wick.root.position))[0]); }
  else { store.set(null); S.mode = 'intro'; S.introT = 0; document.body.classList.add('cine'); S.zones = { 'Lampwick Quay': 1 }; setTimeout(() => S.mode === 'play' || banner('Lampwick Quay'), 8800); }
  input.clear();
}
$('storyok').addEventListener('click', () => closeCard()); $('shopok').addEventListener('click', () => closeCard());
addEventListener('keydown', e => { if (!cardOpen) return; const k = e.key.toLowerCase(); if (k === 'escape' || ((k === 'e' || k === 'enter' || k === ' ') && cardOpen === ui.story)) { e.preventDefault(); e.stopImmediatePropagation(); closeCard(); } }, true);
addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (S.mode === 'title' && ['enter', ' ', 'e'].includes(k)) begin(!!store.get()); if ((k === 'escape' || k === 'p') && !['title', 'won'].includes(S.mode) && !cardOpen) setPause(!S.paused); });
$('begin').addEventListener('click', e => { e.currentTarget.blur(); begin(false); });
ui.cont.addEventListener('click', e => { e.currentTarget.blur(); begin(true); });
{ const sv = store.get(); if (sv && sv.stage > 0) { ui.cont.hidden = false; $('begin').textContent = 'New game'; } }
try { const b = JSON.parse(localStorage.getItem('undershade.best') || 'null'); if (b) $('best').textContent = `Best: ${Math.floor(b.time / 60)}:${String(b.time % 60).padStart(2, '0')} to the bell · ${b.medals} of 4 medals`; } catch (e) { }
$('c').addEventListener('pointerdown', () => { if (S.mode === 'intro') S.skip = true; });
function setPause(on) { S.paused = on; S.pausedDrawn = false; ui.pause.classList.toggle('on', on); document.body.classList.toggle('paused', on); if (on) $('resume').focus(); clock.getDelta(); }
$('pausebtn').addEventListener('click', e => { e.currentTarget.blur(); if (!['title', 'won'].includes(S.mode)) setPause(true); });
$('resume').addEventListener('click', () => setPause(false));
$('retry').addEventListener('click', () => { setPause(false); S.final = null; S.kindle = null; N4.root.visible = false; if (U.on) setUnder(false); S.mode = 'play'; wick.setSink(0); post.fin.uniforms.wipe.value = 0; dropLamp(); wick.root.position.copy(S.check); S.snap = 3; NS.forEach(n => n.reset()); });
$('restart').addEventListener('click', () => { setPause(false); store.set(null); reset(); S.zones = { 'Lampwick Quay': 1 }; banner('Lampwick Quay'); });
$('quality').addEventListener('click', e => { S.lowQ = !S.lowQ; e.currentTarget.textContent = 'Picture: ' + (S.lowQ ? 'faster' : 'sharper'); scale = S.lowQ ? scale * .7 : baseScale; resize(); try { localStorage.setItem('undershade.lowq', S.lowQ ? '1' : ''); } catch (e) { } });
$('gentle').addEventListener('click', e => { S.gentle = !S.gentle; e.currentTarget.textContent = 'Gentle mode: ' + (S.gentle ? 'on' : 'off'); try { localStorage.setItem('undershade.gentle', S.gentle ? '1' : '0'); } catch (er) { } });
$('gentle').textContent = 'Gentle mode: ' + (S.gentle ? 'on' : 'off');
$('buzz').addEventListener('click', e => { buzzOn = !buzzOn; e.currentTarget.textContent = 'Vibration: ' + (buzzOn ? 'on' : 'off'); try { localStorage.setItem('undershade.buzz', buzzOn ? '1' : '0'); } catch (er) { } if (buzzOn) buzz(20); });
$('buzz').textContent = 'Vibration: ' + (buzzOn ? 'on' : 'off'); if (!navigator.vibrate) $('buzz').hidden = true;
$('install').addEventListener('click', async e => { const ev = window.__install; if (!ev) return; ev.prompt(); try { await ev.userChoice; } catch (er) { } window.__install = null; e.currentTarget.hidden = true; });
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
  const [wx, wy] = P(wick.root.position.x, wick.root.position.z); g.fillStyle = '#d8345f'; g.strokeStyle = '#fff2d8'; g.lineWidth = 3; g.beginPath(); g.moveTo(wx, wy - 12); g.lineTo(wx + 9, wy + 8); g.lineTo(wx - 9, wy + 8); g.closePath(); g.fill(); g.stroke();
  g.font = '600 22px "Pixelify Sans", monospace'; g.textAlign = 'center'; g.fillStyle = '#f3dfb4'; g.shadowColor = '#000'; g.shadowBlur = 6;
  for (const [t, x, z] of [['Lampwick Quay', -7.5, 8.6], ['The Old Bridge', 5, 8.6], ['North Quay', -4, -6.4], ['Lamp Square', 11.5, -6.6], ['Bellmarket', 17.6, -6.4], ['Plaza', 22.9, -6.4], ['Court', 27.6, -2.6], ['Garden', 18.2, 8.9], ['Low Ward', 36.5, -6.6]]) {
    if (!S.gate && x > 13.9) continue; const [px, py] = P(x, z); g.fillText(t, px, py); }
  g.shadowBlur = 0;
  const area = gl => gl.x < -1.3 && gl.z > 2 ? 0 : gl.x < 13.9 ? 1 : gl.z > 0 ? 3 : 2, names = ['Lampwick Quay', 'the canal and Lamp Square', 'Bellmarket', "Ostrel's Garden"], cnt = [0, 0, 0, 0], got = [0, 0, 0, 0];
  GLASS.forEach(gl => { const a = area(gl); cnt[a]++; if (gl.got) got[a]++; });
  $('mapinfo').innerHTML = names.map((n, i) => i >= 2 && !S.gate ? '' : `<span><b>${got[i]} of ${cnt[i]}</b> shade-glass in ${n}</span>`).join('') + `<span><b>${Object.keys(S.notes).length} of ${W.notes.length}</b> notes read</span>`;
}
$('sound').addEventListener('click', e => { const m = sfx.toggle(); e.currentTarget.textContent = 'Sound: ' + (m ? 'off' : 'on'); $('mute').classList.toggle('off', m); });
// after the ending: the town stays lit, the Snuffers are lamplighters again, and Wick can walk anywhere to find what was missed
$('roam').addEventListener('click', e => { e.currentTarget.blur(); if (S.mode !== 'won') return; S.free = true; S.mode = 'play'; ui.end.classList.remove('on'); document.body.classList.remove('end-on');
  NS.forEach(n => { n.snuffs = []; n.state = 'patrol'; n.sus = 0; }); const left = GLASS.filter(g => !g.got).length;
  ui.goal.textContent = left ? `The town is lit. ${left} shade-glass still hidden.` : 'The town is lit.'; S.snap = 0; input.clear(); });
$('again').addEventListener('click', e => { e.currentTarget.blur(); if (S.mode !== 'won') return; reset(); input.clear(); });
$('mute').addEventListener('click', e => { const m = sfx.toggle(); e.currentTarget.classList.toggle('off', m); $('sound').textContent = 'Sound: ' + (m ? 'off' : 'on'); e.currentTarget.blur(); });
ui.load.remove(); ui.title.classList.add('on');
requestAnimationFrame(loop);

// test hooks (used to check the build)
window.__U = { S, W, N3, FOLK, drawMap, talk, shop, swapGlass, setGlass, closeCard, openGate, dash, BOUNDS,  wick, N, N2, LC, GLASS, OIL, F, applyStage, store, G, U, input, setUnder, doAct, startSink, startRise, reset, camera, renderer, post, go(x, z) { S.auto = { x, z }; }, press(n) { input.pressed.add(n); }, place(x, z) { wick.root.position.set(x, 0, z); S.snap = 3; }, hint, canSink, canRise };
if (QS.has('play')) { ui.title.classList.remove('on'); document.body.classList.remove('title-on'); S.mode = 'play'; }
