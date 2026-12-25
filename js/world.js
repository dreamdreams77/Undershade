// The canal town: one miniature scene. Built from Lemo-Opuscar's pixel kit (24 texture pixels per metre, hard edges),
// with every box that should cast a lamp shadow also registered in the shadow grid, so the drawn shadows and the
// walkable underside come from the same shapes.
import * as THREE from 'three';
import { PX, PPM, ramp, hex, h2, fbm, texOf, cobbles, rock, woodPlanks, plaster, shingles, glow, blob, mulberry, radialTex } from './px.js';
import { mats, mat, mesh, box, house, crate, barrel, fire, windowQuad, worldUV } from './kit.js';
import { sky, stars, particles, flick, shaft } from './fx.js';
import { ShadeGrid } from './shade.js';
import { harbourLand, harbourSea } from './harbour-data.js';
import { buildHarbour } from './harbour.js';
import { marshLand, marshWater } from './marsh-data.js';
import { buildMarsh } from './marsh.js';

export const WATER_Y = -0.6, CANAL = [-2, 2];
export const BOUNDS = { x0: -13.6, x1: 13.6, z0: -7.2, z1: 9.4 };
export const CUT = [8.4, 11.0, -8.2];   // the side cut: x from, x to, north end
export const MOAT = [24.2, 25.6, -7.8];   // Bellmarket's moat before the bell tower court
// The Low Ward: a sunken quarter east of the bell court whose water level is set by a sluice wheel. Floor features are
// [x0, z0, x1, z1, height]; anything below the water level is water, and every lamp's shadows are recomputed as it moves.
export const LOW = { x0: 31.6, x1: 41.4, z0: -7.6, z1: -2.4, level: -.55, hi: -.55, lo: -1.3, target: -.55 };
const LOWF = [[31.6, -7.6, 32.6, -4.0, 0], [31.6, -4.0, 31.85, -2.4, -.2], [31.85, -4.0, 32.1, -2.4, -.4], [32.1, -4.0, 32.35, -2.4, -.6], [32.35, -4.0, 32.6, -2.4, -.8],
  [35.6, -7.6, 36.6, -2.4, -1.8], [37.1, -6.8, 38.1, -5.8, -.2]];
// the bell tower's outside stair, landing by landing (the finale climbs it)
export const PADS = [[29.0, -3.5, 30.0, -2.6, .5], [29.0, -4.4, 30.0, -3.5, 1.0], [29.0, -5.3, 30.0, -4.4, 1.5], [29.0, -6.2, 30.0, -5.3, 2.0], [29.0, -7.1, 30.0, -6.2, 2.5]];
const inBox = (x, z, b) => x >= b[0] && x < b[2] && z >= b[1] && z < b[3];
export const inLow = (x, z) => x >= LOW.x0 && x < LOW.x1 && z >= LOW.z0 && z < LOW.z1;
export function floorAt(x, z) {
  for (const b of PADS) if (inBox(x, z, b)) return b[4];
  if (inLow(x, z)) { for (const b of LOWF) if (inBox(x, z, b)) return b[4]; return -1.0; }
  return 0;
}
export const isWater = (x, z) => !harbourLand(x, z) && !marshLand(x, z) && (marshWater(x, z) || (z > CANAL[0] && z < CANAL[1]) || harbourSea(x, z) || (x > CUT[0] && x < CUT[1] && z > CUT[2] && z <= CANAL[0]) || (x > MOAT[0] && x < MOAT[1] && z > MOAT[2] && z <= CANAL[0]) || (inLow(x, z) && floorAt(x, z) < LOW.level));
export const surfaceAt = (x, z) => inLow(x, z) ? Math.max(floorAt(x, z), LOW.level) : isWater(x, z) ? WATER_Y : floorAt(x, z);

// puddles: a 16 m roughness map over the 4 m cobble tile, so the wet patches never visibly repeat
function wet(m, seed) {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), d = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const p = fbm(x * .018, y * .018, seed, 4), j = fbm(x * .2, y * .2, seed + 3, 2);
    let r = .9 - j * .15; if (p > .6) r = .5 + (1 - Math.min(1, (p - .6) * 9)) * .3; if (h2(x, y, seed) > .985) r = .3;
    const k = (y * N + x) * 4, v = Math.round(r * 255); d.data[k] = v; d.data[k + 1] = v; d.data[k + 2] = v; d.data[k + 3] = 255;
  }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(.25, .25); t.magFilter = THREE.NearestFilter;
  m.roughnessMap = t; m.roughness = 1; m.metalness = 0; m.envMapIntensity = 1;
}
const plankM = () => mat(woodPlanks(48, 48, { pw: 4, len: 48, seed: 17, cols: ['#1a100c', '#2c1c12', '#43291a', '#5c3a24', '#734a2e'] }));
export function buildWorld(Q) {
  const scene = new THREE.Scene(), MM = mats();
  const FOG = new THREE.Color('#141a2c');
  scene.fog = new THREE.FogExp2(FOG, .028);
  const grid = new ShadeGrid({ x0: -16, x1: 100, z0: -18, z1: 12, ppm: 12,   // out to the harbour, the lighthouse rock and the marsh
    surfaceAt,
    waterAt: isWater });
  const W = { scene, grid, lamps: {}, hooks: [], anim: [], under: { hide: [], show: [] }, windows: [], winLights: [] };
  const add = (o, cast = true, recv = true) => { o.traverse(m => { if (m.isMesh) { m.castShadow = m.castShadow && cast; m.receiveShadow = recv; } }); scene.add(o); return o; };
  const occ = (b, o) => grid.addBox(b, o);

  // —— Sky, moon, stars ——
  const SK = sky({ moonDir: new THREE.Vector3(-.35, .42, -1), top: '#04060f', mid: '#0d1630', hor: '#26304a', moonCol: '#cfdcff', moonI: .9 });
  scene.add(SK.mesh); const ST = stars(700, 7, { px: Q.mobile ? 2 : 3 }); scene.add(ST);
  W.sky = SK; W.stars = ST; W.under.hide.push(SK.mesh, ST);

  // —— Light: one cold moon, a dim blue sky fill, and a faint warm fill from the front so sprites never go black ——
  const moon = new THREE.DirectionalLight('#8aa2dc', 1.5); moon.position.set(-14, 26, -18); moon.target.position.set(0, 0, 0);
  moon.castShadow = true; const ms = Q.mobile ? 1024 : 2048; moon.shadow.mapSize.set(ms, ms);
  Object.assign(moon.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 80 }); moon.shadow.bias = -.0008; moon.shadow.normalBias = .03;
  scene.add(moon, moon.target); W.moon = moon;
  const hemi = new THREE.HemisphereLight('#4a5c94', '#2a1a1c', 1.1); scene.add(hemi); W.hemi = hemi;

  // —— Quays and canal ——
  const cob = mat(cobbles(96, 96, { seed: 4, cols: ['#1b1820', '#302b34', '#47404a', '#5f5660', '#7a6f74'] }));
  const cob2 = mat(cobbles(96, 96, { seed: 9, cell: 6, cols: ['#1a1a22', '#2e2c36', '#45414c', '#5c5763', '#76707a'] }));
  wet(cob, 11); wet(cob2, 23);
  const stone = mat(rock(96, 96, { seed: 2, cols: ['#121118', '#22202a', '#33303a', '#46424c', '#5b5660', '#726b70'] }));
  const kerb = mat(rock(48, 48, { seed: 7, cols: ['#2a2630', '#3f3a44', '#57505a', '#6e666e', '#8a8086'] }));
  const quay = (z0, z1, m) => {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(80, 1.6, z1 - z0).translate(0, -.8, (z0 + z1) / 2), m, { cast: false }));
    const edge = z0 > 0 ? z0 : z1;
    g.add(mesh(new THREE.BoxGeometry(80, .16, .5).translate(0, .04, edge + (z0 > 0 ? .25 : -.25)), kerb));
    return add(g, false, true);
  };
  quay(2, 16, cob);
  // north quay: split by the side cut that runs up to the houses
  { const g = new THREE.Group(), bx = (x0, x1, z0, z1, cast = true) => { g.add(mesh(new THREE.BoxGeometry(x1 - x0, 1.6, z1 - z0).translate((x0 + x1) / 2, -.8, (z0 + z1) / 2), cob2, { cast: false })); occ([x0, -1.6, z0, x1, 0, z1], { walk: true, cast }); };
    bx(-40, CUT[0], -20, -2); bx(CUT[1], 14, -20, -2); bx(14, MOAT[0], -20, -2, false); bx(MOAT[1], LOW.x0, -20, -2, false); bx(LOW.x1, 48, -20, -2, false); bx(LOW.x0, LOW.x1, -20, LOW.z0, false); bx(CUT[0], CUT[1], -20, CUT[2]); bx(MOAT[0], MOAT[1], -20, MOAT[2], false);
    const kb = (w, d, x, z) => g.add(mesh(new THREE.BoxGeometry(w, .16, d).translate(x, .04, z), kerb));
    kb(CUT[0] + 40, .5, (CUT[0] - 40) / 2, -2.25); kb(MOAT[0] - CUT[1], .5, (CUT[1] + MOAT[0]) / 2, -2.25); kb(40 - MOAT[1], .5, (MOAT[1] + 40) / 2, -2.25);
    kb(.5, -2 - MOAT[2], MOAT[0] - .25, (MOAT[2] - 2) / 2); kb(.5, -2 - MOAT[2], MOAT[1] + .25, (MOAT[2] - 2) / 2);
    kb(.5, -2 - CUT[2], CUT[0] - .25, (CUT[2] - 2) / 2); kb(.5, -2 - CUT[2], CUT[1] + .25, (CUT[2] - 2) / 2);
    add(g, false, true); }
  // canal walls (stone faces down to the water)
  { const wm = mesh(new THREE.BoxGeometry(80, .9, .3).translate(0, -.7, 2.15), stone, { cast: false }); add(wm, false, true);
    for (const [x0, x1] of [[-40, CUT[0]], [CUT[1], MOAT[0]], [MOAT[1], 40]]) add(mesh(new THREE.BoxGeometry(x1 - x0, .9, .3).translate((x0 + x1) / 2, -.7, -2.15), stone, { cast: false }), false, true);
    for (const x of [CUT[0] - .15, CUT[1] + .15]) add(mesh(new THREE.BoxGeometry(.3, .9, -2 - CUT[2]).translate(x, -.7, (CUT[2] - 2) / 2), stone, { cast: false }), false, true);
    for (const x of [MOAT[0] - .15, MOAT[1] + .15]) add(mesh(new THREE.BoxGeometry(.3, .9, -2 - MOAT[2]).translate(x, -.7, (MOAT[2] - 2) / 2), stone, { cast: false }), false, true);
    add(mesh(new THREE.BoxGeometry(MOAT[1] - MOAT[0], .9, .3).translate((MOAT[0] + MOAT[1]) / 2, -.7, MOAT[2] - .15), stone, { cast: false }), false, true);
    add(mesh(new THREE.BoxGeometry(CUT[1] - CUT[0], .9, .3).translate((CUT[0] + CUT[1]) / 2, -.7, CUT[2] - .15), stone, { cast: false }), false, true); }
  // water: pixel ripples, lamplight read from the shadow grid, so shadows on the water are exactly the walkable ones
  const wu = Object.assign(grid.uniforms, {
    t: { value: 0 }, deep: { value: new THREE.Color('#060a16') }, shallow: { value: new THREE.Color('#0f1a30') }, crest: { value: new THREE.Color('#3b5578') },
    lampCol: { value: new THREE.Color('#ff9a40') }, fogColor: { value: FOG }, fogDensity: { value: .028 }, camPos: { value: new THREE.Vector3() }, moonDir: { value: new THREE.Vector3(-.35, .42, -1).normalize() },
    lp: { value: [0, 1, 2, 3, 4, 5, 6, 7].map(() => new THREE.Vector4()) }, gain: { value: 1 },
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(80, 4.2).rotateX(-Math.PI / 2).translate(0, WATER_Y, 0), new THREE.ShaderMaterial({
    uniforms: wu,
    vertexShader: `varying vec3 vW; varying float vFog; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vec4 mv = viewMatrix * w; vFog = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vW; varying float vFog; uniform sampler2D uGrid; uniform vec2 uGMin, uGSize; uniform float t, fogDensity, gain; uniform vec3 deep, shallow, crest, lampCol, fogColor, camPos, moonDir; uniform vec4 lp[8];
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float bayer(vec2 p){ int x = int(mod(p.x, 4.)), y = int(mod(p.y, 4.)); float B[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (B[y*4+x] + .5) / 16.; }
      void main(){
        vec2 G = floor(vW.xz * 12.), P = G / 12.;
        float w = n(P * vec2(.6, 2.2) + vec2(t * .22, t * .05)) * .6 + n(P * vec2(1.3, 3.4) - vec2(t * .15, -t * .08) + 13.) * .4;
        float edge = vW.z < -2. ? .6 : smoothstep(1.2, 2., abs(vW.z));
        vec3 col = mix(shallow, deep, .35 + .4 * edge);
        float band = step(.62 + .06 * (bayer(G) - .5), w); col = mix(col, crest, band * .28);
        vec4 g = texture2D(uGrid, (P + .5/12. - uGMin) / uGSize);
        float lit = g.g;  // lamplight reaching the water, 0 inside lamp shadows
        col += lampCol * pow(lit, 2.2) * (.5 + .5 * step(.45, w + (bayer(G) - .5) * .35)) * .45 * gain;
        // reflected streaks of each lamp toward the camera, broken by ripples (only from lamps that are lit)
        for (int i = 0; i < 8; i++) { if (lp[i].w <= 0.) continue;
          vec2 L = lp[i].xz, C = camPos.xz; vec2 dir = normalize(C - L); vec2 d = vW.xz - L; float along = dot(d, dir); float perp = abs(d.x * dir.y - d.y * dir.x);
          float s = exp(-perp * perp / .22) * smoothstep(-1.5, .5, along) * exp(-max(along, 0.) / 6.);
          float br = step(.5 - .15 * sin(t * 2. + G.y * .7), fract(w * 5. + G.y * .13 + t * .6));
          col += lampCol * s * br * lp[i].w * .9 * gain; }
        float sp = step(.988, h(G + floor(t * 5.))) * step(.55, w) * (1. - lit);
        col += crest * sp * 1.4;
        float fog = 1. - exp(-fogDensity * fogDensity * vFog * vFog);
        gl_FragColor = vec4(mix(col, fogColor, fog), 1.);
      }`,
  }));
  water.receiveShadow = false; scene.add(water); W.water = water; W.waterU = wu;
  const moatW = new THREE.Mesh(new THREE.PlaneGeometry(MOAT[1] - MOAT[0], -2 - MOAT[2] + .2).rotateX(-Math.PI / 2).translate((MOAT[0] + MOAT[1]) / 2, WATER_Y, (MOAT[2] - 2.2) / 2), water.material); scene.add(moatW);
  const cutW = new THREE.Mesh(new THREE.PlaneGeometry(CUT[1] - CUT[0], -2 - CUT[2] + .2).rotateX(-Math.PI / 2).translate((CUT[0] + CUT[1]) / 2, WATER_Y, (CUT[2] - 2.2) / 2), water.material); scene.add(cutW);

  // —— The wall and its locked gate (south bank) ——
  const wallM = mat(rock(96, 96, { seed: 11, cols: ['#1d161a', '#2f252a', '#43363a', '#58484b', '#6f5c5c'] }));
  const wallG = new THREE.Group();
  wallG.add(mesh(new THREE.BoxGeometry(.6, 2, 7.6).translate(-1.3, 1, 5.8), wallM));
  wallG.add(mesh(new THREE.BoxGeometry(.8, .18, 7.8).translate(-1.3, 2.05, 5.8), kerb));
  // gate: planks + iron studs, padlock (looks like a way through, isn't)
  const door = mesh(new THREE.BoxGeometry(.66, 1.75, 1.4).translate(-1.3, .875, 6.3), mat(woodPlanks(48, 48, { pw: 5, len: 48, seed: 21, cols: ['#1c110c', '#311e14', '#4a2e1c', '#643f26', '#7c5233'] }), { rough: .85 }), { swap: true });
  wallG.add(door);
  const iron = new THREE.MeshStandardMaterial({ color: '#2a2a33', roughness: .5, metalness: .6 });
  for (const y of [.35, 1.4]) { const s = new THREE.Mesh(new THREE.BoxGeometry(.7, .08, 1.44), iron); s.position.set(-1.3, y, 6.3); s.castShadow = true; wallG.add(s); }
  const lock = new THREE.Mesh(new THREE.BoxGeometry(.12, .16, .14), new THREE.MeshStandardMaterial({ color: '#8a6a2a', roughness: .35, metalness: .8 })); lock.position.set(-.94, .95, 6.3); wallG.add(lock);
  add(wallG);
  occ([-1.6, 0, 2, -1.0, 2.0, 9.6]);
  W.gate = new THREE.Vector3(-1.3, 0, 6.3);

  // —— Crates by the wall: their shadow from lamp A reaches the wall ——
  const crates = [[-3.25, 5.0], [-3.25, 5.92]];
  for (const [x, z] of crates) { for (const y of [0, .86]) { const c = crate(.84); c.position.set(x, y, z); add(c); } }
  occ([-3.67, 0, 4.58, -2.83, 1.7, 6.34]);
  { const c = crate(.6); c.position.set(-3.9, 0, 6.8); c.rotation.y = .5; add(c); occ([-4.25, 0, 6.45, -3.55, .6, 7.15]); }

  // —— The old bridge: a broken stone pier on each bank ——
  const pierM = mat(rock(96, 96, { seed: 31, cols: ['#191820', '#2a2832', '#3c3944', '#504c57', '#67626b', '#827b80'] }));
  const pier = new THREE.Group();
  pier.add(mesh(new THREE.BoxGeometry(1.4, 1.6, 1.2).translate(3, .8, 3.8), pierM));
  pier.add(mesh(new THREE.BoxGeometry(1.7, .22, 1.5).translate(3, 1.6, 3.8), kerb));
  // the stump of the arch leaning out over the water
  const arch = mesh(new THREE.BoxGeometry(1.4, .5, 1.6).translate(0, 0, -.8), pierM); arch.position.set(3, 1.62, 3.3); arch.rotation.x = .3; pier.add(arch);
  pier.add(mesh(new THREE.BoxGeometry(1.0, 1.3, .8).translate(3, .65, -3.95), pierM));
  pier.add(mesh(new THREE.BoxGeometry(1.2, .2, 1.0).translate(3, 1.32, -3.95), kerb));
  add(pier);
  occ([2.3, 0, 3.2, 3.7, 1.6, 4.4]); occ([2.5, 0, -4.35, 3.5, 1.4, -3.55]);
  // a fallen stone from the arch, in the water
  { const s = mesh(new THREE.BoxGeometry(.9, .5, .7).translate(0, .25, 0), pierM); s.position.set(3.6, WATER_Y - .15, .7); s.rotation.set(.2, .6, .1); add(s); }

  // —— Lamps ——
  const brass = new THREE.MeshStandardMaterial({ color: '#7a5a2a', roughness: .45, metalness: .75 });
  const blackIron = new THREE.MeshStandardMaterial({ color: '#16151b', roughness: .55, metalness: .5 });
  const glassM = (c = '#ffb060') => new THREE.MeshStandardMaterial({ color: '#3a2a20', emissive: new THREE.Color(c), emissiveIntensity: 0, roughness: .2, transparent: true, opacity: .9 });
  const LCOL = { amber: { light: '#ffa04a', glass: '#ffb060', halo: '#ffab55', beam: '#ffb466', flame: [1, 1, 1] }, sea: { light: '#3ab8ff', glass: '#58c8f0', halo: '#6ad4ff', beam: '#7adcff', flame: [.55, 1.0, 1.35] }, rose: { light: '#ff5296', glass: '#ff6aa8', halo: '#ff78b0', beam: '#ff8ab8', flame: [1.1, .55, .9] },
    pale: { light: '#cfe4ff', glass: '#e4f2ff', halo: '#cfe6ff', beam: '#dcecff', flame: [.8, 1.0, 1.3] } };   // pale: the marsh Lantern Warden's lamp
  W.LCOL = LCOL;
  function lantern(scale = 1, col = 'amber') { const C = LCOL[col];
    const g = new THREE.Group(), s = scale;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(.2 * s, .18 * s, 4).rotateY(Math.PI / 4), blackIron); cap.position.y = .26 * s; g.add(cap);
    const ring = new THREE.Mesh(new THREE.BoxGeometry(.26 * s, .04 * s, .26 * s), blackIron); ring.position.y = .16 * s; g.add(ring);
    const base = new THREE.Mesh(new THREE.BoxGeometry(.24 * s, .05 * s, .24 * s), blackIron); base.position.y = -.14 * s; g.add(base);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(.2 * s, .28 * s, .2 * s), glassM(C.glass)); g.add(gl);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.025 * s, .3 * s, .025 * s), blackIron); p.position.set(x * .105 * s, 0, z * .105 * s); g.add(p); }
    const f = fire(.32 * s, { seed: Math.random() * 10, i: 3.5 }); f.position.y = -.12 * s; f.userData.flameish = true; f.material.color.multiply(new THREE.Color(...C.flame)); g.add(f);
    const halo = glow(C.halo, 2.6 * s, 1); g.add(halo);
    g.traverse(m => { if (m.isMesh) { m.castShadow = false; } });
    g.userData = { glass: gl, flame: f, halo };
    return g;
  }
  function makeLamp(id, o) {
    const L = { id, on: false, R: o.R, LR: o.LR ?? o.R, I: o.I, kind: o.kind, carried: false, col: o.col || 'amber' };
    L.group = new THREE.Group(); L.group.position.copy(o.base); scene.add(L.group);
    if (o.kind === 'post' || o.kind === 'great') {
      const H = o.h;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.06, .09, H, 8).translate(0, H / 2, 0), blackIron); post.castShadow = true; L.group.add(post);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(.16, .2, .25, 8).translate(0, .12, 0), blackIron); foot.castShadow = true; L.group.add(foot);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(o.arm, .05, .05).translate(o.arm / 2, 0, 0), blackIron); arm.position.y = H - .05; L.group.add(arm);
      if (o.kind === 'great') { for (const k of [-1, 1]) { const a2 = new THREE.Mesh(new THREE.BoxGeometry(.6, .05, .05).translate(.3, 0, 0), blackIron); a2.position.y = H - .05; a2.rotation.y = k * 2.2; L.group.add(a2); }
        const fin = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), brass); fin.position.y = H + .12; L.group.add(fin); }
      L.lan = lantern(o.scale ?? 1, L.col); L.lan.position.set(o.arm, H - .05 - .32 * (o.scale ?? 1), 0); L.group.add(L.lan);
    } else if (o.kind === 'pulley') {   // a lamp on a rope: it can hang high (short shadows) or low (long shadows)
      const H = o.h;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.08, .11, H, 8).translate(0, H / 2, 0), blackIron); post.castShadow = true; L.group.add(post);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(.18, .22, .3, 8).translate(0, .15, 0), blackIron); foot.castShadow = true; L.group.add(foot);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(o.arm + .1, .06, .06).translate(o.arm / 2, 0, 0), blackIron); arm.position.y = H - .08; L.group.add(arm);
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(.09, .025, 4, 12), brass); wheel.position.set(o.arm, H - .16, 0); L.group.add(wheel);
      const crank = new THREE.Mesh(new THREE.TorusGeometry(.12, .02, 4, 10), brass); crank.position.set(.1, 1.0, .06); L.group.add(crank);
      L.lan = lantern(1, L.col); L.group.add(L.lan);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 1, 4).translate(0, -.5, 0), new THREE.MeshStandardMaterial({ color: '#8a7650', roughness: 1 })); rope.position.set(o.arm, H - .16, 0); L.group.add(rope);
      L.high = H - .55; L.low = 1.3; L.h = L.high; L.lowered = false;
      L.setH = h => { L.h = h; L.lan.position.set(o.arm, h, 0); rope.scale.y = Math.max(.01, H - .16 - h - .28); };
      L.setH(L.high);
    } else {   // portable: a hand lamp that hangs on hooks
      L.lan = lantern(.9, L.col); L.lan.position.set(0, 1.12, 0); L.group.add(L.lan);
      const bail = new THREE.Mesh(new THREE.TorusGeometry(.09, .012, 4, 10, Math.PI), blackIron); bail.position.y = 1.4; L.group.add(bail);
    }
    L.flamePos = () => L.lan.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -.02, 0));
    // the lamp's light is a description; real lights come from a small pool given to the nearest lit lamps
    L.light = { position: new THREE.Vector3(), intensity: 0, color: new THREE.Color(LCOL[L.col].light) };
    // a faint cone of light falling through the fog under the lamp
    L.beam = shaft(1, .1, 1, LCOL[L.col].beam, { k: .12, fall: 1.4 }); L.beam.renderOrder = 6; scene.add(L.beam); W.under.hide.push(L.beam);
    scene.updateMatrixWorld(true);
    L.gl = grid.addLamp(L.flamePos(), o.R, L.col);
    L.sync = () => { L.group.updateMatrixWorld(true); const p = L.flamePos(); L.light.position.copy(p); grid.setLamp(L.gl, L.on && !L.carried, p); };
    L.sync();
    W.lamps[id] = L; return L;
  }
  const SHN = Q.mobile ? 3 : 4, PLN = Q.mobile ? 2 : 4, sm = Q.mobile ? 256 : 512;
  W.pool = [...Array(SHN + PLN)].map((_, i) => { const l = new THREE.PointLight('#ffa04a', 0, 10, 1.35);
    if (i < SHN) { l.castShadow = true; l.shadow.mapSize.set(sm, sm); l.shadow.bias = -.004; l.shadow.normalBias = .02; l.shadow.camera.near = .12; l.shadow.radius = 2; l.shadow.autoUpdate = false; }
    l.position.set(0, -50, 0); scene.add(l); return l; });
  W.SHN = SHN;
  makeLamp('A', { kind: 'post', base: new THREE.Vector3(-7.85, 0, 5.5), h: 1.75, arm: .32, R: 10, I: 22 });
  makeLamp('B', { kind: 'portable', base: new THREE.Vector3(8.6, 0, 6.5), R: 12.5, I: 26 });
  makeLamp('G', { kind: 'great', base: new THREE.Vector3(12.5, 0, -4.9), h: 3.6, arm: -.55, scale: 1.6, R: 5.5, LR: 14, I: 60 });
  makeLamp('C', { kind: 'pulley', base: new THREE.Vector3(4.75, 0, -4.6), h: 3.8, arm: .45, R: 11, I: 24 });

  // the old lamp-keeper's statue: a stone owl on a plinth, by the cut
  { const st = new THREE.Group(), pm = mat(rock(48, 48, { seed: 41, cols: ['#1e1c24', '#302d36', '#45414a', '#5c5760', '#78727a'] }));
    st.add(mesh(new THREE.BoxGeometry(.8, .62, .8).translate(0, .31, 0), pm)); st.add(mesh(new THREE.BoxGeometry(.9, .08, .9).translate(0, .66, 0), kerb));
    const owl = new THREE.Mesh(new THREE.SphereGeometry(.21, 10, 8).scale(1, 1.25, .9), pm); owl.position.y = .9; owl.castShadow = true; st.add(owl);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(.15, 10, 8), pm); hd.position.y = 1.18; hd.castShadow = true; st.add(hd);
    for (const k of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(.05, .12, 4), pm); e.position.set(k * .09, 1.3, 0); e.castShadow = true; st.add(e); }
    st.position.set(7.0, 0, -4.6); add(st); occ([6.6, 0, -5.0, 7.4, 1.05, -4.2]); W.statue = st.position.clone(); }
  // the footbridge over the cut, raised and chained up on the far side
  { const fb = new THREE.Group(); const leaf = mesh(new THREE.BoxGeometry(.18, 2.7, 1.2).translate(0, 1.35, 0), plankM()); fb.add(leaf);
    const ch = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, 1.6), blackIron); ch.position.set(.2, 2.4, 0); ch.rotation.x = .5; fb.add(ch);
    fb.position.set(CUT[1] + .2, 0, -6.6); fb.rotation.z = .08; add(fb); occ([CUT[1], 0, -7.25, CUT[1] + .45, 2.7, -5.95]); }

  // hooks for the hand lamp: iron crooks
  function hook(x, z) {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.04, .06, 1.62, 6).translate(0, .81, 0), blackIron); p.castShadow = true; g.add(p);
    const a = new THREE.Mesh(new THREE.BoxGeometry(.04, .04, .32).translate(0, 0, .16), blackIron); a.position.y = 1.6; g.add(a);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.42, .5, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd58a', transparent: true, opacity: 0, depthWrite: false, fog: false }));
    ring.position.set(0, .03, .32); g.add(ring);
    scene.add(g);
    const H = { pos: new THREE.Vector3(x, 0, z + .32), group: g, ring, lamp: null }; W.hooks.push(H); return H;
  }
  hook(8.6, 6.18); hook(3.0, 7.5); hook(11.6, 3.0);
  W.hooks[0].lamp = W.lamps.B; W.lamps.B.hook = W.hooks[0];
  W.lamps.B.group.position.copy(W.hooks[0].pos); W.lamps.B.sync();

  // —————————— Bellmarket: the district behind Lamp Square's east gate ——————————
  // The gate opens when the great lamp is lit. Past it: Mags the glazier's stall, a market wall, a plaza with an obelisk,
  // a moat, and the bell tower court. Rose lamps throw rose shadows, and those only hold Wick when his lantern wears rose glass.
  W.notes = []; W.folk = [];
  const note = (id, x, z, y = .9, ry = 0) => { const P = new PX(10, 12); P.fill((u, v) => (u === 0 || v === 0 || u === 9 || v === 11) ? hex('#8a6a3c') : (v % 2 === 0 && u > 1 && u < 8 && h2(u, v, 3) > .25) ? hex('#6a4a2a') : hex(h2(u, v, 9) > .9 ? '#d8bc88' : '#ead4a0'));
    P.set(5, 0, '#c03030'); const m = new THREE.Mesh(new THREE.PlaneGeometry(.34, .41), new THREE.MeshStandardMaterial({ map: texOf(P.done()), roughness: .9, side: THREE.DoubleSide, emissive: '#3a2a10', emissiveIntensity: .25 }));
    m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; scene.add(m); const N = { id, pos: new THREE.Vector3(x, 0, z), mesh: m, read: false }; W.notes.push(N); return N; };
  // east gate of Lamp Square: two stone pillars and an iron gate that swings open
  { const pm = mat(rock(48, 48, { seed: 51, cols: ['#1c1a22', '#2e2b34', '#423e48', '#58535e', '#706a74'] }));
    for (const [z0, z1] of [[-7.3, -6.0], [-3.2, -2.3]]) { const b = mesh(new THREE.BoxGeometry(.6, 2.6, z1 - z0).translate(14.1, 1.3, (z0 + z1) / 2), pm); add(b); add(mesh(new THREE.BoxGeometry(.8, .2, z1 - z0 + .2).translate(14.1, 2.7, (z0 + z1) / 2), kerb)); occ([13.8, 0, z0, 14.4, 2.6, z1]); }
    const arch = mesh(new THREE.BoxGeometry(.5, .35, 3.0).translate(14.1, 2.65, -4.6), pm); add(arch);
    const bars = new THREE.MeshStandardMaterial({ color: '#1a1a22', roughness: .5, metalness: .6 });
    W.gateLeaves = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(14.1, 0, s < 0 ? -6.0 : -3.2);
      const len = 1.4; for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.05, 2.1, .05), bars); b.position.set(0, 1.05, -s * (.12 + i * .23)); b.castShadow = true; g.add(b); }
      for (const y of [.25, 1.1, 2.0]) { const r = new THREE.Mesh(new THREE.BoxGeometry(.06, .06, len), bars); r.position.set(0, y, -s * len / 2); r.castShadow = true; g.add(r); }
      scene.add(g); return { g, s }; });
    W.openGate = k => W.gateLeaves.forEach(({ g, s }) => { g.rotation.y = s * k * 1.75; });
    // the south bank stops at a garden wall
    add(mesh(new THREE.BoxGeometry(.5, 2.2, 7.6).translate(14.1, 1.1, 5.8), wallM)); add(mesh(new THREE.BoxGeometry(.7, .16, 7.8).translate(14.1, 2.25, 5.8), kerb)); occ([13.85, 0, 2.0, 14.35, 2.2, 9.6]);
    // the last row of houses closes the court
    add(mesh(new THREE.BoxGeometry(1.0, 2.6, 9.6).translate(41.9, 1.3, -4.6), wallM)); occ([41.4, -1, -9.4, 42.4, 2.6, -2.0]); }
  // Mags the glazier's stall: a counter, a striped awning, and panes of coloured glass catching the light
  const awn = (a, b) => { const P = new PX(32, 16); P.fill((x, y) => { const c = ((x >> 2) % 2) ? a : b, v = .55 + (h2(x, y, 6) - .5) * .25 - (y > 12 ? .2 : 0); return ramp([hex(c).map(q => q * .45 | 0), hex(c).map(q => q * .75 | 0), hex(c)])(v, x, y); });
    for (let x = 0; x < 32; x++) if (x % 4 === 1) { P.set(x, 15, [0, 0, 0], 0); } return texOf(P.done()); };
  const stall = (x, z, w, d, A, B, panes) => { const g = new THREE.Group(); g.position.set(x, 0, z);
    g.add(mesh(new THREE.BoxGeometry(w, 1.0, d).translate(0, .5, 0), plankM()));
    g.add(mesh(new THREE.BoxGeometry(w + .1, .07, d + .1).translate(0, 1.03, 0), kerb));
    for (const k of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(.08, 2.3, .08).translate(k * (w / 2 - .04), 1.15, -d / 2 + .04), plankM()));
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(w + .3, 1.3), new THREE.MeshStandardMaterial({ map: awn(A, B), alphaTest: .5, side: THREE.DoubleSide, roughness: .9 }));
    aw.position.set(0, 2.15, .05); aw.rotation.x = -1.05; aw.castShadow = true; g.add(aw);
    (panes || []).forEach((c, i) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(.26, .34), new THREE.MeshStandardMaterial({ color: '#201820', emissive: c, emissiveIntensity: .9, transparent: true, opacity: .85, side: THREE.DoubleSide }));
      q.position.set(-w / 2 + .3 + i * (w - .6) / Math.max(1, panes.length - 1), 1.62, .15); g.add(q); W.anim.push(t => { q.rotation.y = Math.sin(t * .8 + i * 1.7) * .35; q.material.emissiveIntensity = .7 + .3 * Math.sin(t * 1.1 + i); }); });
    add(g); occ([x - w / 2, 0, z - d / 2, x + w / 2, 1.05, z + d / 2]); return g; };
  stall(16.4, -6.6, 2.2, .8, '#c84a7a', '#e8d6b0', ['#ff5a9a', '#ffb050', '#6ad0ff', '#ff5a9a', '#b8ff7a']);
  W.magsAt = new THREE.Vector3(17.85, 0, -5.95);
  // the fruit cart: its rose shadow leads to the market wall
  { const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(.8, .7, 1.0).translate(0, .55, 0), plankM())); g.add(mesh(new THREE.BoxGeometry(.9, .5, 1.1).translate(0, .95, 0).scale(1, 1, 1), plankM()));
    for (const k of [-1, 1]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, .06, 12).rotateX(Math.PI / 2), blackIron); wh.position.set(0, .32, k * .52); wh.castShadow = true; g.add(wh); }
    const fr = new PX(16, 8); fr.fill((u, v) => v < 2 && h2(u, v, 8) > .5 ? null : hex(['#c8402a', '#e8a030', '#8ab83a', '#d86a2a'][(u * 7 + v * 3) % 4]).map(q => q * (.6 + .4 * h2(u, v, 2)) | 0));
    const f = new THREE.Mesh(new THREE.PlaneGeometry(.85, .35), new THREE.MeshLambertMaterial({ map: texOf(fr.done()), alphaTest: .5 })); f.position.set(0, 1.28, 0); f.rotation.x = -1.2; g.add(f);
    g.position.set(20.1, 0, -4.0); add(g); occ([19.65, 0, -4.55, 20.55, 1.2, -3.45]); }
  { const st = (x, z, s) => { const c = crate(s); c.position.set(x, 0, z); add(c); occ([x - s / 2, 0, z - s / 2, x + s / 2, s, z + s / 2]); }; st(18.0, -6.9, .6); st(15.1, -7.0, .5); }
  // the market wall: too tall to see over, with a gate that hasn't opened in years
  { const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(.4, 2.2, 5.3).translate(21.4, 1.1, -4.65), wallM)); g.add(mesh(new THREE.BoxGeometry(.6, .16, 5.45).translate(21.4, 2.25, -4.65), kerb));
    const dr = mesh(new THREE.BoxGeometry(.46, 1.8, 1.2).translate(21.4, .9, -4.6), mat(woodPlanks(48, 48, { pw: 5, len: 48, seed: 29, cols: ['#1c110c', '#311e14', '#4a2e1c', '#643f26', '#7c5233'] })), { swap: true }); g.add(dr);
    add(g); occ([21.2, 0, -7.3, 21.6, 2.2, -2.0]); W.marketGate = new THREE.Vector3(21.4, 0, -4.6); }
  // Bell Plaza: an obelisk, a mooring post standing in the moat, and two lamps
  const pm2 = mat(rock(48, 48, { seed: 61, cols: ['#1e1c24', '#302d36', '#45414a', '#5c5760', '#78727a'] }));
  W.OB = [22.9, 0, -5.6, 23.5, 1.1, -5.0];
  { const g = new THREE.Group(), [a, , c, b, h, d] = W.OB, cx = (a + b) / 2, cz = (c + d) / 2;
    g.add(mesh(new THREE.BoxGeometry(b - a, .25, d - c).translate(cx, .12, cz), kerb)); g.add(mesh(new THREE.BoxGeometry((b - a) * .7, h - .25, (d - c) * .7).translate(cx, .25 + (h - .25) / 2, cz), pm2));
    const tip = new THREE.Mesh(new THREE.ConeGeometry((b - a) * .5, .5, 4).rotateY(Math.PI / 4), pm2); tip.position.set(cx, h + .22, cz); tip.castShadow = true; g.add(tip); add(g); occ(W.OB); }
  W.MP = [24.47, 0, -5.2];
  { const [x, , z] = W.MP, g = new THREE.Group(); for (const [a, b, r] of [[-.1, -.08, .13], [.11, -.06, .12], [0, .12, .13]]) g.add(mesh(new THREE.CylinderGeometry(r, r + .03, 1.7 - Math.abs(a) * 2, 7).translate(x + a, WATER_Y + .85 - Math.abs(a), z + b), plankM()));
    const rope = new THREE.Mesh(new THREE.TorusGeometry(.2, .03, 4, 10).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8a7650', roughness: 1 })); rope.position.set(x, .7, z); g.add(rope);
    add(g); occ([x - .25, WATER_Y, z - .22, x + .25, 1.1, z + .25]); }
  // the bell tower: open belfry, a bronze bell, and the Bell Lamp at its foot
  { const tw = new THREE.Group(), x = 27.9, z = -6.4, wv = 1.9;
    tw.add(box(wv, 7.2, wv, MM.wall2)); tw.position.set(x, 0, z);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const c = box(.28, 2.0, .28, MM.wall2); c.position.set(a * (wv / 2 - .14), 7.2, b * (wv / 2 - .14)); tw.add(c); }
    const cap = box(wv + .3, .3, wv + .3, MM.beam); cap.position.y = 9.2; tw.add(cap);
    const r = new THREE.Mesh(new THREE.ConeGeometry(wv * .9, 2.4, 4).rotateY(Math.PI / 4), MM.roof3); r.position.y = 10.7; r.castShadow = true; tw.add(r);
    const bronze = new THREE.MeshStandardMaterial({ color: '#8a6a30', roughness: .35, metalness: .85, emissive: '#ffb050', emissiveIntensity: 0 });
    const pts = [[0, 0], [.55, 0], [.52, .1], [.42, .35], [.34, .8], [.3, 1.0], [.12, 1.1], [0, 1.12]].map(([a, b]) => new THREE.Vector2(a, b));
    const bell = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), bronze); const piv = new THREE.Group(); piv.position.y = 8.85; bell.position.y = -1.1; piv.add(bell); tw.add(piv);
    const face = new THREE.Mesh(new THREE.CircleGeometry(.5, 20), new THREE.MeshStandardMaterial({ color: '#e8d6a0', emissive: '#ffcf7a', emissiveIntensity: .35 })); face.position.set(0, 5.6, wv / 2 + .01); tw.add(face);
    add(tw); occ([x - wv / 2, 0, z - wv / 2, x + wv / 2, 9, z + wv / 2]); W.bell = { piv, mat: bronze, face }; }
  makeLamp('M1', { kind: 'post', base: new THREE.Vector3(15.2, 0, -2.9), h: 1.75, arm: .32, R: 3.0, LR: 8, I: 20 });
  makeLamp('R1', { kind: 'post', base: new THREE.Vector3(18.7, 0, -3.1), h: 1.65, arm: .3, R: 4.6, LR: 7, I: 20, col: 'rose' });
  makeLamp('M2', { kind: 'post', base: new THREE.Vector3(21.95, 0, -5.3), h: 2.6, arm: .3, R: 4.0, LR: 7, I: 20 });
  makeLamp('R2', { kind: 'post', base: new THREE.Vector3(21.9, 0, -3.0), h: 2.57, arm: .3, R: 5.8, LR: 7, I: 20, col: 'rose' });
  makeLamp('BL', { kind: 'great', base: new THREE.Vector3(26.5, 0, -3.5), h: 3.0, arm: .5, scale: 1.4, R: 6, LR: 12, I: 50 });
  W.lamps.M1.on = true; W.lamps.M1.sync();
  // notes left about the town, and the two people still awake
  note('decree', 13.35, -7.1, 1.25); note('child', 17.9, -6.6, 1.05); note('log', 22.0, -7.1, 1.2); note('ostrel', 26.2, -4.9, .25, 0);
  W.notes[3].mesh.rotation.x = -Math.PI / 2 + .2;
  W.hobbAt = new THREE.Vector3(11.4, 0, -6.7);

  // —————————— The lamp barge and Ostrel's garden ——————————
  // A barge with a lamp that is never put out drifts up and down the market reach. Two painted shutters on it throw
  // shadows north and south, so for a moment each pass there is a moving shadow bridge across the canal.
  { const g = new THREE.Group(), pl = plankM(), hull = mesh(new THREE.BoxGeometry(2.3, .5, 1.1).translate(0, 0, 0), pl); g.add(hull);
    for (const k of [-1, 1]) { const rail = mesh(new THREE.BoxGeometry(2.4, .08, .08).translate(0, .28, k * .55), kerb); g.add(rail); }
    const shutterT = (() => { const P = new PX(24, 20); P.fill((x, y) => (x === 0 || y === 0 || x === 23 || y === 19) ? hex('#2a1610') : ramp(['#3a2a4a', '#5a3a6a', '#7a5a8a'])(.5 + (h2(x >> 1, y, 7) - .5) * .3 + (y > 9 ? .15 : 0), x, y));
      for (let i = 0; i < 24; i++) { const y = 9 + Math.round(Math.sin(i / 3.8) * 2); P.set(i, y, '#e8c070'); } for (let y = 4; y < 8; y++) P.set(12, y, '#ffd890'); return mat(P.done(), { rough: .8 }); })();
    const shutters = [-1, 1].map(k => { const m = mesh(new THREE.BoxGeometry(1.4, 1.05, .06).translate(0, .78, k * .45), shutterT); g.add(m); return m; });
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.035, .04, 1.0, 6).translate(0, .75, 0), blackIron); mast.castShadow = true; g.add(mast);
    g.position.set(17.5, WATER_Y + .3, 0); scene.add(g);
    makeLamp('BG', { kind: 'portable', base: new THREE.Vector3(17.5, WATER_Y + .3, 0), R: 3.0, LR: 6, I: 16 });
    const L = W.lamps.BG; L.lan.position.y = 1.0; L.lan.scale.setScalar(.8); L.group.children.forEach(c => { if (c !== L.lan) c.visible = false; }); L.barge = true;
    const boxes = [occ([0, 0, 0, 0, 0, 0], { walk: true, only: L.gl }), occ([0, 0, 0, 0, 0, 0], { walk: true, only: L.gl }), occ([0, 0, 0, 0, 0, 0], { walk: true, only: L.gl })];
    W.barge = { g, L, x: 17.5, gridT: 0, set(x, t) { this.x = x; const y0 = WATER_Y + .3;
        g.position.set(x, y0 + Math.sin(t * 1.7) * .03, 0); g.rotation.z = Math.sin(t * 1.3) * .025; L.group.position.set(x, y0, 0);
        const B = (e, a) => { for (let i = 0; i < 6; i++) e.b[i] = a[i]; };
        B(boxes[0], [x - 1.15, WATER_Y - .1, -.55, x + 1.15, y0 + .25, .55]);
        B(boxes[1], [x - .7, y0, -.48, x + .7, y0 + 1.3, -.42]); B(boxes[2], [x - .7, y0, .42, x + .7, y0 + 1.3, .48]); } };
    W.barge.set(17.5, 0); L.on = true; L.sync(); }
  // Ostrel's garden on the far bank, walled off from the Old Bridge: a lamp, a hedge nook, a bench, a note
  { const hedge = (() => { const P = new PX(24, 24); P.fill((x, y) => { const v = fbm(x * .3, y * .3, 5); return h2(x, y, 3) > .93 ? hex(['#e05a7a', '#f2e8c8'][(x + y) % 2]) : ramp(['#0c1a10', '#183020', '#24442a', '#3a6036', '#56804a'])(v, x, y); }); return mat(P.done(), { rough: .95 }); })();
    const hb = (x0, z0, x1, z1, h = 1.0) => { add(mesh(new THREE.BoxGeometry(x1 - x0, h, z1 - z0).translate((x0 + x1) / 2, h / 2, (z0 + z1) / 2), hedge)); occ([x0, 0, z0, x1, h, z1]); };
    hb(22.2, 2.0, 22.6, 9.6, 1.4);                              // the garden's far edge
    hb(18.8, 5.6, 20.4, 5.9); hb(18.8, 6.9, 20.4, 7.2); hb(18.8, 5.9, 19.1, 6.9); hb(20.1, 5.9, 20.4, 6.9);   // a closed nook
    hb(14.8, 7.6, 16.4, 7.9, .8); hb(20.9, 3.4, 21.2, 4.8, .8);
    const b = new THREE.Group(); b.add(mesh(new THREE.BoxGeometry(1.4, .08, .42).translate(0, .45, 0), plankM())); for (const k of [-.6, .6]) b.add(mesh(new THREE.BoxGeometry(.08, .45, .38).translate(k, .22, 0), plankM()));
    b.position.set(16.4, 0, 6.2); b.rotation.y = .3; add(b); occ([15.7, 0, 5.95, 17.1, .5, 6.45]);
    makeLamp('GL', { kind: 'post', base: new THREE.Vector3(17.2, 0, 5.2), h: 1.7, arm: .32, R: 3.6, LR: 6, I: 18 });
    note('barge', 15.3, 2.9, .95); note('garden', 18.2, 8.6, .95);
    // flower beds and fireflies: soft colour on the garden floor
    const fl = new PX(32, 12); fl.fill((x, y) => { const v = fbm(x * .35, y * .5, 13); if (y < 4 && v < .55) return null; return h2(x, y, 9) > .8 ? hex(['#e05a7a', '#f2c45a', '#c86ad8', '#f2e8c8'][(x * 5 + y) % 4]) : ramp(['#0c1a10', '#1c3420', '#2e4e2c', '#4a6e3c'])(v, x, y); });
    const flt = texOf(fl.done());
    for (const [x, z, r] of [[15.6, 4.6, .2], [21.0, 8.4, -.3], [18.4, 3.4, 0], [15.4, 8.9, .1]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .55).translate(0, .26, 0), new THREE.MeshLambertMaterial({ map: flt, alphaTest: .5, side: THREE.DoubleSide })); m.position.set(x, 0, z); m.rotation.y = r; m.castShadow = true; scene.add(m); }
    const ff = particles(Q.mobile ? 14 : 28, (i, t, o) => { const r = mulberry(i * 31 + 7); o.x = 15 + r() * 7 + Math.sin(t * (.3 + r() * .3) + i) * .6; o.z = 3 + r() * 6 + Math.cos(t * (.25 + r() * .3) + i * 2) * .6; o.y = .4 + r() * 1.2 + Math.sin(t * 1.1 + i) * .2;
      o.a = Math.max(0, Math.sin(t * (1.2 + r()) + i * 3)) ** 3; o.s = .05; o.r = .8; o.g = 1; o.b = .45; }, { scale: 1 });
    scene.add(ff); W.anim.push(t => ff.userData.update(t)); W.under.hide.push(ff);
    W.gardenAt = new THREE.Vector3(17, 0, 3); }

  // —————————— The bell tower's outside stair (the finale climbs it) ——————————
  { const sm = mat(rock(48, 48, { seed: 71, cols: ['#1c1a22', '#2e2b34', '#423e48', '#58535e', '#706a74'] }));
    PADS.forEach(([x0, z0, x1, z1, h], i) => { add(mesh(new THREE.BoxGeometry(x1 - x0, h, z1 - z0).translate((x0 + x1) / 2, h / 2, (z0 + z1) / 2), sm)); add(mesh(new THREE.BoxGeometry(x1 - x0 + .06, .08, z1 - z0 + .06).translate((x0 + x1) / 2, h + .02, (z0 + z1) / 2), kerb));
      occ([x0, 0, z0, x1, h, z1], { walk: true });
      // a low parapet on the open (east) side of each landing: it throws a ledge of shadow along the stair
      add(mesh(new THREE.BoxGeometry(.12, .32, z1 - z0).translate(x1 - .06, h + .16, (z0 + z1) / 2), kerb)); });
    // the bell rope hangs from the belfry down to the top landing
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 5.2, 5).translate(0, -2.6, 0), new THREE.MeshStandardMaterial({ color: '#b09060', roughness: 1 })); rope.position.set(29.3, 8.4, -6.65); rope.rotation.z = .08; rope.castShadow = true; scene.add(rope);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(.09, 6, 5), rope.material); knot.position.set(29.1, 3.25, -6.65); scene.add(knot); W.rope = { rope, knot, at: new THREE.Vector3(29.25, 2.5, -6.65) };
    makeLamp('F1', { kind: 'post', base: new THREE.Vector3(29.15, 1.0, -3.9), h: 1.25, arm: .26, R: 3.0, LR: 5, I: 14 });
    makeLamp('F2', { kind: 'post', base: new THREE.Vector3(29.15, 2.0, -5.75), h: 1.25, arm: .26, R: 3.0, LR: 5, I: 14 });
    W.F1 = W.lamps.F1; W.F2 = W.lamps.F2; }

  // —————————— The Low Ward: a flooded quarter below the bell court ——————————
  { const lm = mat(cobbles(96, 96, { seed: 19, cell: 6, cols: ['#121a1c', '#1e2a2c', '#2c3c3c', '#3c5050', '#4e6462'] })), sm = mat(rock(48, 48, { seed: 81, cols: ['#161a20', '#232a30', '#323b42', '#435058', '#566670'] }));
    const fb = (x0, z0, x1, z1, top, m = lm) => { add(mesh(new THREE.BoxGeometry(x1 - x0, top + 2.6, z1 - z0).translate((x0 + x1) / 2, (top - 2.6) / 2, (z0 + z1) / 2), m, { cast: false }), false, true); occ([x0, -2.6, z0, x1, top, z1], { walk: true }); };
    fb(32.6, LOW.z0, 35.6, LOW.z1, -1); fb(36.6, LOW.z0, 37.1, LOW.z1, -1); fb(38.1, LOW.z0, LOW.x1, LOW.z1, -1); fb(37.1, LOW.z0, 38.1, -6.8, -1); fb(37.1, -5.8, 38.1, LOW.z1, -1);
    fb(35.6, LOW.z0, 36.6, LOW.z1, -1.8, sm);                       // the old channel, always under water
    fb(LOW.x0, LOW.z0, 32.6, -4.0, 0, cob2);                          // a shelf at court level, with the sluice wheel
    [[31.6, -.2], [31.85, -.4], [32.1, -.6], [32.35, -.8]].forEach(([x, h]) => fb(x, -4.0, x + .25, LOW.z1, h, sm));
    fb(37.1, -6.8, 38.1, -5.8, -.2, sm);                              // the plinth where Ostrel left the clapper
    // the dyke that keeps the canal out, and the ward's back wall
    add(mesh(new THREE.BoxGeometry(LOW.x1 - LOW.x0, 1.5, .4).translate((LOW.x0 + LOW.x1) / 2, -.25, -2.2), wallM)); occ([LOW.x0, -1, -2.4, LOW.x1, .5, -2.0]);
    add(mesh(new THREE.BoxGeometry(LOW.x1 - LOW.x0, 1.2, .3).translate((LOW.x0 + LOW.x1) / 2, -.4, LOW.z0 - .15), wallM)); occ([LOW.x0, -1, LOW.z0 - .3, LOW.x1, .2, LOW.z0]);
    // a broken column and a stone pier stand in the ward; their shadows are the ways across
    { const c = mesh(new THREE.CylinderGeometry(.26, .3, 2.2, 8).translate(34.85, .1, -5.85), sm); add(c); const cap = mesh(new THREE.BoxGeometry(.7, .14, .7).translate(34.85, 1.25, -5.85), sm); add(cap); occ([34.55, -1, -6.15, 35.15, 1.2, -5.55]); }
    { const c = mesh(new THREE.BoxGeometry(.6, 1.5, .6).translate(39.6, -.25, -4.2), sm); add(c); occ([39.3, -1, -4.5, 39.9, .5, -3.9]); }
    // the water: same shader as the canal, at the ward's own level
    const ww = new THREE.Mesh(new THREE.PlaneGeometry(LOW.x1 - LOW.x0, LOW.z1 - LOW.z0).rotateX(-Math.PI / 2).translate((LOW.x0 + LOW.x1) / 2, 0, (LOW.z0 + LOW.z1) / 2), W.water.material); ww.position.y = LOW.level; scene.add(ww);
    // the sluice wheel
    const wheel = new THREE.Group(); const rim = new THREE.Mesh(new THREE.TorusGeometry(.42, .05, 6, 18), brass); wheel.add(rim);
    for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(.84, .04, .04), blackIron); sp.rotation.z = i * Math.PI / 4; wheel.add(sp); }
    wheel.position.set(32.0, .9, -7.25); scene.add(wheel); const stand = mesh(new THREE.BoxGeometry(.2, .9, .2).translate(32.0, .45, -7.35), plankM()); add(stand); occ([31.85, 0, -7.5, 32.15, .9, -7.2]);
    W.sluice = { wheel, at: new THREE.Vector3(32.0, 0, -6.95) };
    // a lamp on the shelf, and a lamp on a raft in the channel that rises and falls with the water
    makeLamp('LW', { kind: 'post', base: new THREE.Vector3(32.2, 0, -5.4), h: 1.8, arm: .32, R: 6.0, LR: 8, I: 22 });
    // the clapper on its plinth
    const clap = new THREE.Group(); const cb = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6), brass); cb.position.y = .16; clap.add(cb); const cs = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .5, 6).rotateZ(1.3), brass); cs.position.set(.2, .1, 0); clap.add(cs);
    clap.position.set(37.6, -.2, -6.3); clap.traverse(m => { if (m.isMesh) m.castShadow = true; }); scene.add(clap); W.clapper = { g: clap, at: new THREE.Vector3(37.6, 0, -6.3) };
    note('ward', 32.45, -7.3, .95); note('flood', 37.95, -5.95, .15); W.notes[W.notes.length - 1].mesh.rotation.x = -Math.PI / 2 + .25;
    W.lowWater = ww;
    W.setLevel = hi => { LOW.target = hi ? LOW.hi : LOW.lo; };
    W.levelTick = dt => {
      const d = LOW.target - LOW.level; if (Math.abs(d) < 1e-4) return false;
      LOW.level += Math.sign(d) * Math.min(Math.abs(d), dt * .22); ww.position.y = LOW.level;
      wheel.rotation.z += dt * 2 * Math.sign(d);
      W._lvT = (W._lvT || 0) - dt; if (W._lvT <= 0 || Math.abs(LOW.target - LOW.level) < 1e-4) { W._lvT = Q.mobile ? .3 : .2; grid.resurf(LOW.x0, LOW.z0, LOW.x1, LOW.z1); }
      return true; };
    }

  W.harbour = buildHarbour({ scene, W, add, occ, makeLamp, MM, WATER_Y, note, kerb, cob, stone, brass, blackIron });
  W.marsh = buildMarsh({ scene, W, occ, makeLamp, MM, WATER_Y, note, blackIron, mobile: Q.mobile });
  // —— Houses on the north bank (windows face the canal) ——
  const H1 = [
    { x: -11.2, z: -10.2, w: 4.6, d: 4.2, h: 4.4, wall: 'wall', roof: 'roof', door: 1.2, windows: [[-1.2, 1.9]], upper: [[-1.0, 3.4], [1.1, 3.4]] },
    { x: -6.1, z: -10.6, w: 5.2, d: 4.6, h: 5.4, wall: 'wall3', roof: 'roof3', door: -1.4, windows: [[1.1, 1.9]], upper: [[-1.2, 3.9], [1.2, 3.9]] },
    { x: -0.6, z: -10.0, w: 4.6, d: 4.0, h: 4.0, wall: 'wall2', roof: 'roof2', door: .9, windows: [[-1.1, 1.9]], upper: [[0, 3.1]] },
    { x: 4.6, z: -10.8, w: 5.6, d: 4.8, h: 6.0, wall: 'wall', roof: 'roof3', door: -1.6, windows: [[1.2, 2.0]], upper: [[-1.3, 4.0], [1.3, 4.0]] },
    { x: 10.4, z: -10.2, w: 5.0, d: 4.2, h: 4.6, wall: 'wall3', roof: 'roof', door: 1.3, windows: [[-1.2, 1.9]], upper: [[-1, 3.5], [1.1, 3.5]] },
    { x: 15.2, z: -9.4, w: 4.2, d: 4.4, h: 3.8, wall: 'wall2', roof: 'roof2', windows: [[0, 2.0]] },
    { x: -16, z: -9.6, w: 4.4, d: 4.0, h: 4.2, wall: 'wall', roof: 'roof2', windows: [[0, 2.0]] },
    // Bellmarket
    { x: 19.8, z: -9.7, w: 4.6, d: 4.6, h: 4.8, wall: 'wall2', roof: 'roof3', door: -1.2, windows: [[1.1, 1.9]], upper: [[-1, 3.6], [1.1, 3.6]] },
    { x: 24.6, z: -10.0, w: 4.8, d: 4.8, h: 5.6, wall: 'wall', roof: 'roof2', windows: [[-1.1, 1.9]], upper: [[-1.1, 4.0], [1.1, 4.0]] },
    { x: 33.6, z: -10.2, w: 4.4, d: 4.6, h: 5.2, wall: 'wall3', roof: 'roof', windows: [[0, 1.9]], upper: [[-1, 3.7], [1.1, 3.7]] },
    { x: 38.6, z: -10.0, w: 4.8, d: 4.4, h: 4.4, wall: 'wall2', roof: 'roof3', windows: [[1.1, 1.9]], upper: [[-1, 3.3]] },
    { x: 44.4, z: -5.2, w: 4.0, d: 7.0, h: 4.0, wall: 'wall', roof: 'roof2', windows: [] },
  ];
  for (const o of H1) { const hh = house(o); add(hh); hh.userData.windows.forEach(q => { q.material = q.material.clone(); q.material.emissiveIntensity = .0; W.windows.push(q); }); occ([o.x - o.w / 2, 0, o.z - o.d / 2, o.x + o.w / 2, o.h, o.z + o.d / 2]); }
  // a few windows already lit (somebody is home)
  W.windows.forEach((q, i) => { q.userData.lit = [1, 4, 7, 10].includes(i); q.material.emissiveIntensity = q.userData.lit ? 1.6 : .12; });
  [[-6.6, 2.3, -7.9], [5.8, 2.3, -8.0], [-11.8, 2.3, -7.6], [11.6, 2.3, -7.8]].slice(0, Q.mobile ? 2 : 4).forEach(([x, y, z]) => { const l = new THREE.PointLight('#ff9a50', 2.2, 4.5, 1.6); l.position.set(x, y, z); scene.add(l); W.winLights.push(l); });
  // back-row roofs and a clock tower, then a flat far skyline
  [{ x: -9, z: -16, w: 6, d: 5, h: 7, wall: 'wall2', roof: 'roof2' }, { x: 1.5, z: -16.5, w: 6, d: 5, h: 8, wall: 'wall3', roof: 'roof' }, { x: 11, z: -16, w: 6, d: 5, h: 7, wall: 'wall', roof: 'roof3' }]
    .forEach(o => { o.chimney = true; o.windows = [[0, o.h * .6]]; add(house(o)); });
  { const tw = new THREE.Group(); tw.add(box(2.4, 11, 2.4, MM.wall2)); const r = new THREE.Mesh(new THREE.ConeGeometry(2.1, 3.2, 4).rotateY(Math.PI / 4), MM.roof2); r.position.y = 12.6; r.castShadow = true; tw.add(r);
    const face = new THREE.Mesh(new THREE.CircleGeometry(.7, 20), new THREE.MeshStandardMaterial({ color: '#e8d6a0', emissive: '#ffcf7a', emissiveIntensity: .6 })); face.position.set(0, 9.2, 1.22); tw.add(face);
    tw.position.set(-3.5, 0, -15.5); add(tw); }
  scene.add(skyline(-34, '#0c1020', '#151b30', 3, 1));
  scene.add(skyline(-48, '#141a30', '#1c2440', 9, 1.25));
  for (const [z, a, y] of [[-21, .5, 0], [-30, .6, 2], [-42, .7, 4]]) { const f = fogCard(a); f.position.set(0, y, z); scene.add(f); W.under.hide.push(f); }

  // —— South-bank houses in the foreground (they sit in the blur and frame the scene) ——
  for (const o of [{ x: -10.5, z: 13.2, w: 5, d: 4, h: 3.4, wall: 'wall3', roof: 'roof', ry: Math.PI }, { x: -3.5, z: 13.6, w: 5.4, d: 4, h: 3.0, wall: 'wall', roof: 'roof2', ry: Math.PI }, { x: 5.2, z: 13.3, w: 5, d: 4, h: 3.6, wall: 'wall2', roof: 'roof3', ry: Math.PI }, { x: 12, z: 13.4, w: 5, d: 4, h: 3.2, wall: 'wall', roof: 'roof', ry: Math.PI }])
    { o.windows = [[0, 1.8]]; o.chimney = false; add(house(o)); }

  // —— Props ——
  const R = mulberry(5);
  const bar = (x, z, s = 1) => { const b = barrel(.32 * s, .86 * s); b.position.set(x, 0, z); add(b); occ([x - .28 * s, 0, z - .28 * s, x + .28 * s, .86 * s, z + .28 * s]); };
  const crt = (x, z, s = .7, ry = 0) => { const c = crate(s); c.position.set(x, 0, z); c.rotation.y = ry; add(c); occ([x - s * .5, 0, z - s * .5, x + s * .5, s, z + s * .5]); };
  bar(-12.4, 8.2); bar(-11.8, 8.7, .9); crt(-12.6, 4.2, .7); bar(-5.5, 8.6); crt(12.7, 8.75, .7, .3); bar(12.2, 7.4); bar(6.6, 9.05, .8);
  bar(-9.5, -6.6); bar(-8.9, -6.2, .85); crt(-1.5, -6.6, .75); crt(-.8, -6.9, .6, .4); bar(13.0, -6.7); crt(1.6, -6.3, .6);
  // mooring bollards along both quays
  const bolM = new THREE.MeshStandardMaterial({ color: '#1c1a20', roughness: .6, metalness: .4 });
  for (const [x, z] of [[-10, 2.5], [-5.5, 2.5], [7, 2.5], [11, 2.5], [-11, -2.5], [-6.5, -2.5], [12.6, -2.5]]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(.13, .17, .5, 8).translate(0, .25, 0), bolM); b.position.set(x, 0, z); b.castShadow = true; scene.add(b);
    occ([x - .14, 0, z - .14, x + .14, .5, z + .14]); }
  // benches
  const plank = mat(woodPlanks(48, 48, { pw: 4, len: 48, seed: 3 }));
  for (const [x, z] of [[-6.2, -4.8], [10.5, 5.0]]) { const b = new THREE.Group(); b.add(mesh(new THREE.BoxGeometry(1.6, .08, .45).translate(0, .45, 0), plank)); for (const k of [-.65, .65]) b.add(mesh(new THREE.BoxGeometry(.08, .45, .4).translate(k, .22, 0), plank)); b.position.set(x, 0, z); add(b); occ([x - .8, 0, z - .23, x + .8, .5, z + .23]); }
  // a boat moored in the canal
  { const sh = new THREE.Shape(); sh.moveTo(-2.1, 0); sh.quadraticCurveTo(-1.6, .75, 0, .78); sh.quadraticCurveTo(1.6, .75, 2.1, 0); sh.quadraticCurveTo(1.6, -.75, 0, -.78); sh.quadraticCurveTo(-1.6, -.75, -2.1, 0);
    const hull = new THREE.ExtrudeGeometry(sh, { depth: .55, bevelEnabled: false, curveSegments: 6 }); hull.rotateX(-Math.PI / 2);
    const boatM = mat(woodPlanks(48, 48, { pw: 4, len: 48, seed: 13, cols: ['#1a0f0c', '#2d1a12', '#46281a', '#5d3824', '#734a30'] }));
    const boat = new THREE.Group(); boat.add(mesh(hull, boatM)); boat.add(mesh(new THREE.BoxGeometry(2.8, .06, 1.1).translate(0, .42, 0), plank));
    boat.position.set(-7.6, WATER_Y - .12, -.6); add(boat); W.boat = boat;
    occ([-9.7, WATER_Y, -1.38, -5.5, WATER_Y + .45, .18]); }
  // laundry line between two north houses
  { const pts = [new THREE.Vector3(-8.7, 3.4, -8.2), new THREE.Vector3(-3.2, 3.2, -7.8)]; const lg = new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(pts[0], new THREE.Vector3(-6, 2.7, -8), pts[1]).getPoints(16));
    scene.add(new THREE.Line(lg, new THREE.LineBasicMaterial({ color: '#2a2228' })));
    const cloths = ['#7c3a3a', '#d8cfb8', '#3a5a7a', '#b8902e'];
    for (let i = 0; i < 4; i++) { const P = new PX(10, 14); const c = ramp([hex(cloths[i]).map(v => v * .45), hex(cloths[i]).map(v => v * .75), hex(cloths[i])].map(a => a.map(Math.round)));
      P.fill((x, y) => c(.4 + (1 - y / 14) * .5 - (x % 3 === 0 ? .2 : 0), x, y)); const m = new THREE.Mesh(new THREE.PlaneGeometry(.42, .6).translate(0, -.3, 0), new THREE.MeshLambertMaterial({ map: texOf(P.done()), side: THREE.DoubleSide }));
      const u = .2 + i * .2, p = new THREE.QuadraticBezierCurve3(pts[0], new THREE.Vector3(-6, 2.7, -8), pts[1]).getPoint(u); m.position.copy(p); m.castShadow = true; scene.add(m); W.anim.push(t => { m.rotation.x = Math.sin(t * 1.3 + i) * .12; }); }
  }
  // flower boxes / planters on the south bank
  { const pot = new THREE.MeshStandardMaterial({ color: '#5a3020', roughness: .9 }); const leaf = new PX(16, 10);
    leaf.fill((x, y) => { const v = fbm(x * .4, y * .4, 3); if (y < 4 && v < .5) return null; return h2(x, y, 2) > .86 ? hex(['#d84a6a', '#f0c050', '#e8e0d0'][(x + y) % 3]) : ramp(['#0e1c12', '#1c3420', '#2e4e2c', '#4a6e3c'])(v, x, y); });
    const lt = texOf(leaf.done());
    for (const [x, z] of [[-12.6, 6.0], [-6.2, 8.9], [1.2, 8.9], [8.0, 8.9]]) { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.BoxGeometry(1.0, .4, .4).translate(0, .2, 0), pot); p.castShadow = p.receiveShadow = true; g.add(p);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(1.0, .55).translate(0, .62, 0), new THREE.MeshLambertMaterial({ map: lt, alphaTest: .5, side: THREE.DoubleSide })); f.castShadow = true; g.add(f); g.position.set(x, 0, z); scene.add(g); occ([x - .5, 0, z - .2, x + .5, .4, z + .2]); } }
  // a signpost by the start
  { const s = new THREE.Group(); const p = new THREE.Mesh(new THREE.BoxGeometry(.1, 1.5, .1).translate(0, .75, 0), new THREE.MeshStandardMaterial({ color: '#3a2618' })); p.castShadow = true; s.add(p);
    const P = new PX(28, 10); P.fill((x, y) => (x === 0 || y === 0 || x === 27 || y === 9) ? hex('#2a1810') : ramp(['#4a2e1c', '#6a4428', '#8a5a36'])(.5 + (h2(x >> 2, y, 4) - .5) * .4, x, y));
    for (let i = 3; i < 25; i += 3) for (let y = 3; y < 7; y++) if ((i + y) % 2 === 0) P.set(i, y, '#d8c49a');
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.0, .36, .06), [0, 0, 0, 0, 1, 1].map(() => new THREE.MeshStandardMaterial({ map: texOf(P.done()), roughness: .9 }))); b.position.y = 1.3; b.castShadow = true; s.add(b);
    s.position.set(-11.6, 0, 3.4); scene.add(s); }

  // —— Life and small things ——
  // shop signs hanging from the north houses (pixel boards with a painted mark)
  const signMark = (kind, bg) => { const P = new PX(16, 12); const B = ramp([hex(bg).map(v => v * .5 | 0), hex(bg).map(v => v * .8 | 0), hex(bg)]);
    P.fill((x, y) => (x === 0 || y === 0 || x === 15 || y === 11) ? hex('#1a100c') : B(.55 + (h2(x >> 2, y, 2) - .5) * .3, x, y));
    const ink = '#f0d8a0', put = pts => pts.forEach(([x, y]) => P.set(x, y, ink));
    if (kind === 'key') put([[4, 5], [5, 4], [5, 6], [6, 5], [7, 5], [8, 5], [9, 5], [10, 5], [11, 5], [11, 6], [9, 6]]);
    if (kind === 'fish') put([[4, 6], [5, 5], [5, 7], [6, 4], [6, 8], [7, 4], [7, 8], [8, 5], [8, 7], [9, 6], [10, 5], [10, 7], [11, 4], [11, 8], [6, 6]]);
    if (kind === 'cup') put([[5, 4], [5, 5], [5, 6], [5, 7], [6, 8], [7, 8], [8, 8], [9, 7], [9, 6], [9, 5], [9, 4], [10, 5], [11, 6], [10, 7], [7, 2], [7, 3]]);
    if (kind === 'lamp') put([[7, 2], [6, 3], [7, 3], [8, 3], [6, 4], [8, 4], [6, 5], [7, 5], [8, 5], [6, 6], [8, 6], [6, 7], [7, 7], [8, 7], [7, 8]]);
    return texOf(P.done()); };
  for (const [x, z, k, bg] of [[-12.6, -8.0, 'cup', '#5a2a2a'], [-3.6, -8.2, 'fish', '#2a4a5a'], [1.2, -7.9, 'key', '#4a3a1a'], [6.9, -8.3, 'lamp', '#3a2a4a']]) {
    const g = new THREE.Group(); const br = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, .7).translate(0, 0, .35), blackIron); g.add(br);
    const bd = new THREE.Mesh(new THREE.BoxGeometry(.66, .5, .06), new THREE.MeshStandardMaterial({ map: signMark(k, bg), roughness: .8 })); bd.position.set(0, -.32, .62); bd.castShadow = true; g.add(bd);
    g.position.set(x, 2.95, z); g.rotation.y = Math.PI / 2 * 0; scene.add(g); W.anim.push(t => { bd.rotation.x = Math.sin(t * .9 + x) * .05; }); }
  // window boxes with flowers under some north windows
  { const pot = new THREE.MeshStandardMaterial({ color: '#4a2a1c', roughness: .9 }); const leaf = new PX(24, 8);
    leaf.fill((x, y) => { const v = fbm(x * .5, y * .5, 9); if (y < 3 && v < .55) return null; return h2(x, y, 5) > .82 ? hex(['#e05a7a', '#f2c45a', '#ffffff', '#c86ad8'][(x * 3 + y) % 4]) : ramp(['#0e1c12', '#1c3420', '#2e4e2c', '#4a6e3c'])(v, x, y); });
    const lt = texOf(leaf.done());
    W.windows.forEach((q, i) => { if (i % 3 !== 0) return; const wp = q.getWorldPosition(new THREE.Vector3()); if (wp.y > 3) return;
      const b = new THREE.Mesh(new THREE.BoxGeometry(.9, .16, .22), pot); b.position.set(wp.x, wp.y - .62, wp.z + .14); b.castShadow = true; scene.add(b);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(.95, .32), new THREE.MeshLambertMaterial({ map: lt, alphaTest: .5, side: THREE.DoubleSide })); f.position.set(wp.x, wp.y - .44, wp.z + .2); scene.add(f); }); }
  // chimney smoke: soft pixel puffs drifting east
  const chims = H1.filter(o => o.chimney !== false).map(o => new THREE.Vector3(o.x + o.w * .25, o.h + o.w * .45 + 1.25, o.z - o.d * .15));
  const smoke = particles(Q.mobile ? 36 : 72, (i, t, o) => {
    const c = chims[i % chims.length], r = mulberry(i * 13 + 5), life = 6 + r() * 3, k = ((t / life + r()) % 1);
    o.x = c.x + k * 2.6 + Math.sin(t * .7 + i) * .15 * k; o.y = c.y + k * 3.2; o.z = c.z + k * .5; o.s = .12 + k * .35; o.a = Math.sin(k * Math.PI) * .22;
    o.r = .32; o.g = .34; o.b = .42; }, { soft: 1, blend: THREE.NormalBlending });
  scene.add(smoke); W.anim.push(t => smoke.userData.update(t)); W.under.hide.push(smoke);
  // leaves drifting on the canal
  { const P = new PX(6, 4); P.fill((x, y) => ((x === 0 || x === 5) && (y === 0 || y === 3)) ? null : hex(['#6a4a1a', '#8a5a22', '#a8742c'][(x + y) % 3])); const lt = texOf(P.done());
    const R2 = mulberry(77);
    for (let i = 0; i < (Q.mobile ? 6 : 12); i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(.26, .17).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: lt, alphaTest: .5 }));
      const x0 = -14 + R2() * 28, z0 = -1.6 + R2() * 3.2, sp = .12 + R2() * .18, ph = R2() * 9; scene.add(l); W.under.hide.push(l);
      W.anim.push(t => { let x = x0 + t * sp; x = ((x + 16) % 32) - 16; l.position.set(x, WATER_Y + .02, z0 + Math.sin(t * .4 + ph) * .25); l.rotation.y = t * .2 + ph; }); } }
  // stone steps down to the water by the boat
  { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const st = mesh(new THREE.BoxGeometry(1.4, .16, .3).translate(0, 0, 0), kerb); st.position.set(-11.6, -.1 - i * .16, 1.85 - i * .27); g.add(st); } add(g, true, true); }
  // ivy on the wall
  { const P = new PX(24, 48); P.fill((x, y) => { const v = fbm(x * .25, y * .12, 4) + (1 - y / 48) * -.25 + .1; if (v < .52) return null; return ramp(['#0c1a10', '#183020', '#24442a', '#3a6036'])(v * 1.2 - .3, x, y); });
    const it = texOf(P.done()); for (const z of [3.2, 8.6]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 2), new THREE.MeshLambertMaterial({ map: it, alphaTest: .5, side: THREE.DoubleSide })); m.rotation.y = -Math.PI / 2; m.position.set(-1.62, 1, z); scene.add(m); } }
  // a cat on a barrel by the start, who watches you go by
  { const fr = [0, 1].map(f => { const P = new PX(14, 12), C = ramp(['#1a1418', '#3a2e30', '#6a5652', '#9a8478']);
      P.fill((x, y) => { const body = ((x - 6) / 5.5) ** 2 + ((y - 8) / 3.6) ** 2 < 1, head = ((x - 10.5) / 2.6) ** 2 + ((y - 4.5) / 2.4) ** 2 < 1, ear = (x === 9 || x === 12) && y === 2;
        const tail = f ? (x === 1 && y >= 4 && y <= 9) || (x === 2 && y === 3) : (y === 10 && x <= 2) || (x === 0 && y === 9);
        if (!(body || head || ear || tail)) return null; if (head && (x === 10 || x === 12) && y === 4) return hex('#e8d070'); return C(.3 + (1 - y / 12) * .5, x, y); }); P.outline(.3); return texOf(P.done()); });
    const cat = new THREE.Mesh(new THREE.PlaneGeometry(.62, .53).translate(0, .26, 0), new THREE.MeshLambertMaterial({ map: fr[0], alphaTest: .5, side: THREE.DoubleSide }));
    cat.position.set(-12.4, .86, 8.25); cat.castShadow = true; cat.rotation.x = -.35; scene.add(cat); W.cat = cat;
    W.anim.push(t => { cat.material.map = fr[Math.floor(t * (W.catAlert ? 3 : .8)) % 2]; }); }

  // —— Atmosphere: mist sheets over the canal, motes around lamps ——
  const mistU = { t: { value: 0 }, col: { value: new THREE.Color('#6a7aa0') }, k: { value: .09 } };
  const mistM = new THREE.ShaderMaterial({ uniforms: mistU, transparent: true, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW; uniform float t, k; uniform vec3 col;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){ vec2 p = floor(vW.xz * 6.) / 6.; float a = n(p * .35 + vec2(t * .05, t * .02)) * .6 + n(p * .9 - vec2(t * .08, 0.)) * .4;
        a = smoothstep(.45, .9, a) * k * (1. - smoothstep(14., 24., abs(vW.x - 8.))); gl_FragColor = vec4(col * a, a); }` });
  for (const [y, s] of [[.25, 1], [.9, 1.3]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(64, 24).rotateX(-Math.PI / 2), mistM); m.position.set(8, y, -1); m.renderOrder = 5; scene.add(m); W.under.hide.push(m); }
  W.mistU = mistU;
  const motes = particles(Q.mobile ? 60 : 140, (i, t, o) => {
    const r = mulberry(i * 7 + 1), LL = Object.values(W.lamps), L = LL[i % LL.length], p = L.light.position, on = L.on ? 1 : 0;
    const a = r() * 6.28 + t * (.1 + r() * .2), rad = .3 + r() * 2.2, y = ((r() * 3 + t * (.1 + r() * .15)) % 3);
    o.x = p.x + Math.cos(a) * rad; o.z = p.z + Math.sin(a) * rad; o.y = Math.max(.05, p.y - 1 + y); o.a = on * (.35 + .65 * Math.sin(t * 2 + i) ** 2) * (1 - y / 3) * (1 - rad / 2.6);
    o.s = .025 + r() * .02; o.r = 1; o.g = .7; o.b = .35; }, { scale: 1 });
  scene.add(motes); W.anim.push(t => motes.userData.update(t)); W.under.hide.push(motes);

  W.update = (t, cam) => {
    SK.u.k.value = 1; ST.material.uniforms.t.value = t; wu.t.value = t; wu.camPos.value.copy(cam.position); mistU.t.value = t;
    const ls = Object.values(W.lamps);
    ls.forEach((L, i) => {
      const k = L.on ? flick(t, i * 3.1) : 0; L.fl = k;
      L.light.intensity = L.I * k * (L.carried ? .7 : 1) * (L.boost ?? 1) * (L.fade ?? 1);   // fade: a peat lamp burning down
      const fp = L.light.position, bh = Math.max(.3, fp.y - .1); L.beam.visible = L.on && !L.carried; L.beam.position.set(fp.x, fp.y - .1, fp.z); L.beam.scale.set(.25 + bh * .5, bh, .25 + bh * .5); L.beam.material.uniforms.k.value = .2 * k; L.beam.material.uniforms.t.value = t;
      const d = L.lan.userData; d.glass.material.emissiveIntensity = 2.2 * k; d.flame.visible = L.on; d.flame.userData.update(t, null, k); d.halo.material.opacity = .55 * k * (L.fade ?? 1); d.halo.visible = L.on;
    });
    // hand the real lights to the lit lamps nearest the focus; shadow maps redraw only when their lamp changes or something moves near it
    // only movers that actually moved this frame force a shadow redraw: an idle Wick or a waiting Snuffer costs nothing
    const mv = (W.movers || []).filter((m, i) => { const q = (W._mp || (W._mp = []))[i] || (W._mp[i] = m.clone().add(new THREE.Vector3(1, 0, 0))); const moved = q.distanceToSquared(m) > 1e-6; q.copy(m); return moved; });
    const f = W.focus || cam.position, lit = ls.filter(L => L.on && L.light.intensity > .01).sort((a, b) => a.light.position.distanceToSquared(f) - b.light.position.distanceToSquared(f));
    W.pool.forEach((PL, i) => { const L = lit[i];
      if (!L) { PL.intensity = 0; if (PL.userData.L) { PL.userData.L = null; if (PL.castShadow) PL.shadow.needsUpdate = true; } return; }
      const changed = PL.userData.L !== L || PL.position.distanceToSquared(L.light.position) > 1e-6;
      PL.userData.L = L; PL.position.copy(L.light.position); PL.color.copy(L.light.color); PL.intensity = L.light.intensity; PL.distance = L.LR;
      if (PL.castShadow) { const near = mv.some(m => Math.hypot(m.x - PL.position.x, m.z - PL.position.z) < L.R + 1);
        PL.shadow.needsUpdate = changed || (near && (!Q.mobile || (W.frame + i) % 2 === 0)); } });
    for (let i = 0; i < 6; i++) { const L = lit[i]; const p = L ? L.light.position : null; wu.lp.value[i].set(p ? p.x : 0, p ? p.y : 0, p ? p.z : 0, L ? L.fl : 0); }
    W.winLights.forEach((l, i) => { if (i < 2) wu.lp.value[6 + i].set(l.position.x, l.position.y, l.position.z, l.intensity / 9); });
    for (const f of W.anim) f(t);
  };
  return W;
}

// a far skyline of roofs and chimneys, flat pixel billboard
function fogCard(a) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, 'rgba(30,38,64,0)'); gr.addColorStop(.55, `rgba(34,42,70,${a * .6})`); gr.addColorStop(1, `rgba(40,46,72,${a})`); g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(160, 16).translate(0, 8, 0), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); m.renderOrder = -2; return m;
}
function skyline(z = -34, col = '#0c1020', top = '#151b30', seed = 3, sc = 1) {
  const W = 300, H = 60, P = new PX(W, H), R = mulberry(seed), C = hex(col), Cl = hex(top);
  let x = 0; while (x < W) { const w = 10 + R() * 16 | 0, h = 14 + R() * 26 | 0, gab = R() > .4; for (let i = 0; i < w; i++) { const top = H - h - (gab ? Math.round(Math.min(i, w - i) * .7) : 0); for (let y = Math.max(0, top); y < H; y++) P.set(x + i, y, y === top ? Cl : C); }
    if (R() > .5) { const cx = x + 2 + R() * (w - 4) | 0; for (let y = H - h - 8; y < H - h; y++) { P.set(cx, y, C); P.set(cx + 1, y, C); } }
    if (R() > .55) { const wx = x + 3 + R() * (w - 6) | 0, wy = H - h + 6 + R() * (h - 12) | 0; P.set(wx, wy, '#c07a38'); P.set(wx + 1, wy, '#c07a38'); }
    x += w; }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(120, 24).translate(0, 12, 0), new THREE.MeshBasicMaterial({ map: texOf(P.done()), transparent: true, alphaTest: .5, fog: false }));
  m.position.set(0, -2, z); m.scale.setScalar(sc); return m;
}
