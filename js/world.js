// The canal town: one miniature scene. Built from Lemo-Opuscar's pixel kit (24 texture pixels per metre, hard edges),
// with every box that should cast a lamp shadow also registered in the shadow grid, so the drawn shadows and the
// walkable underside come from the same shapes.
import * as THREE from 'three';
import { PX, PPM, ramp, hex, h2, fbm, texOf, cobbles, rock, woodPlanks, plaster, shingles, glow, blob, mulberry, radialTex } from './px.js';
import { mats, mat, mesh, box, house, crate, barrel, fire, windowQuad, worldUV } from './kit.js';
import { sky, stars, particles, flick, shaft } from './fx.js';
import { ShadeGrid } from './shade.js';

export const WATER_Y = -0.6, CANAL = [-2, 2];
export const BOUNDS = { x0: -13.6, x1: 13.6, z0: -7.2, z1: 9.4 };
export const CUT = [8.4, 11.0, -8.2];   // the side cut: x from, x to, north end
export const isWater = (x, z) => (z > CANAL[0] && z < CANAL[1]) || (x > CUT[0] && x < CUT[1] && z > CUT[2] && z <= CANAL[0]);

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
  const grid = new ShadeGrid({ x0: -16, x1: 16, z0: -14, z1: 12, ppm: 12,
    surfaceAt: (x, z) => isWater(x, z) ? WATER_Y : 0,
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
  { const g = new THREE.Group(), bx = (x0, x1, z0, z1) => { g.add(mesh(new THREE.BoxGeometry(x1 - x0, 1.6, z1 - z0).translate((x0 + x1) / 2, -.8, (z0 + z1) / 2), cob2, { cast: false })); occ([x0, -1.6, z0, x1, 0, z1], { walk: true }); };
    bx(-40, CUT[0], -20, -2); bx(CUT[1], 40, -20, -2); bx(CUT[0], CUT[1], -20, CUT[2]);
    const kb = (w, d, x, z) => g.add(mesh(new THREE.BoxGeometry(w, .16, d).translate(x, .04, z), kerb));
    kb(CUT[0] + 40, .5, (CUT[0] - 40) / 2, -2.25); kb(40 - CUT[1], .5, (CUT[1] + 40) / 2, -2.25);
    kb(.5, -2 - CUT[2], CUT[0] - .25, (CUT[2] - 2) / 2); kb(.5, -2 - CUT[2], CUT[1] + .25, (CUT[2] - 2) / 2);
    add(g, false, true); }
  // canal walls (stone faces down to the water)
  { const wm = mesh(new THREE.BoxGeometry(80, .9, .3).translate(0, -.7, 2.15), stone, { cast: false }); add(wm, false, true);
    for (const [x0, x1] of [[-40, CUT[0]], [CUT[1], 40]]) add(mesh(new THREE.BoxGeometry(x1 - x0, .9, .3).translate((x0 + x1) / 2, -.7, -2.15), stone, { cast: false }), false, true);
    for (const x of [CUT[0] - .15, CUT[1] + .15]) add(mesh(new THREE.BoxGeometry(.3, .9, -2 - CUT[2]).translate(x, -.7, (CUT[2] - 2) / 2), stone, { cast: false }), false, true);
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
  const glassM = () => new THREE.MeshStandardMaterial({ color: '#3a2a20', emissive: new THREE.Color('#ffb060'), emissiveIntensity: 0, roughness: .2, transparent: true, opacity: .9 });
  function lantern(scale = 1) {
    const g = new THREE.Group(), s = scale;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(.2 * s, .18 * s, 4).rotateY(Math.PI / 4), blackIron); cap.position.y = .26 * s; g.add(cap);
    const ring = new THREE.Mesh(new THREE.BoxGeometry(.26 * s, .04 * s, .26 * s), blackIron); ring.position.y = .16 * s; g.add(ring);
    const base = new THREE.Mesh(new THREE.BoxGeometry(.24 * s, .05 * s, .24 * s), blackIron); base.position.y = -.14 * s; g.add(base);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(.2 * s, .28 * s, .2 * s), glassM()); g.add(gl);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.025 * s, .3 * s, .025 * s), blackIron); p.position.set(x * .105 * s, 0, z * .105 * s); g.add(p); }
    const f = fire(.32 * s, { seed: Math.random() * 10, i: 3.5 }); f.position.y = -.12 * s; f.userData.flameish = true; g.add(f);
    const halo = glow('#ffab55', 2.6 * s, 1); g.add(halo);
    g.traverse(m => { if (m.isMesh) { m.castShadow = false; } });
    g.userData = { glass: gl, flame: f, halo };
    return g;
  }
  function makeLamp(id, o) {
    const L = { id, on: false, R: o.R, I: o.I, kind: o.kind, carried: false };
    L.group = new THREE.Group(); L.group.position.copy(o.base); scene.add(L.group);
    if (o.kind === 'post' || o.kind === 'great') {
      const H = o.h;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.06, .09, H, 8).translate(0, H / 2, 0), blackIron); post.castShadow = true; L.group.add(post);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(.16, .2, .25, 8).translate(0, .12, 0), blackIron); foot.castShadow = true; L.group.add(foot);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(o.arm, .05, .05).translate(o.arm / 2, 0, 0), blackIron); arm.position.y = H - .05; L.group.add(arm);
      if (o.kind === 'great') { for (const k of [-1, 1]) { const a2 = new THREE.Mesh(new THREE.BoxGeometry(.6, .05, .05).translate(.3, 0, 0), blackIron); a2.position.y = H - .05; a2.rotation.y = k * 2.2; L.group.add(a2); }
        const fin = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), brass); fin.position.y = H + .12; L.group.add(fin); }
      L.lan = lantern(o.scale ?? 1); L.lan.position.set(o.arm, H - .05 - .32 * (o.scale ?? 1), 0); L.group.add(L.lan);
    } else if (o.kind === 'pulley') {   // a lamp on a rope: it can hang high (short shadows) or low (long shadows)
      const H = o.h;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.08, .11, H, 8).translate(0, H / 2, 0), blackIron); post.castShadow = true; L.group.add(post);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(.18, .22, .3, 8).translate(0, .15, 0), blackIron); foot.castShadow = true; L.group.add(foot);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(o.arm + .1, .06, .06).translate(o.arm / 2, 0, 0), blackIron); arm.position.y = H - .08; L.group.add(arm);
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(.09, .025, 4, 12), brass); wheel.position.set(o.arm, H - .16, 0); L.group.add(wheel);
      const crank = new THREE.Mesh(new THREE.TorusGeometry(.12, .02, 4, 10), brass); crank.position.set(.1, 1.0, .06); L.group.add(crank);
      L.lan = lantern(1); L.group.add(L.lan);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 1, 4).translate(0, -.5, 0), new THREE.MeshStandardMaterial({ color: '#8a7650', roughness: 1 })); rope.position.set(o.arm, H - .16, 0); L.group.add(rope);
      L.high = H - .55; L.low = 1.3; L.h = L.high; L.lowered = false;
      L.setH = h => { L.h = h; L.lan.position.set(o.arm, h, 0); rope.scale.y = Math.max(.01, H - .16 - h - .28); };
      L.setH(L.high);
    } else {   // portable: a hand lamp that hangs on hooks
      L.lan = lantern(.9); L.lan.position.set(0, 1.12, 0); L.group.add(L.lan);
      const bail = new THREE.Mesh(new THREE.TorusGeometry(.09, .012, 4, 10, Math.PI), blackIron); bail.position.y = 1.4; L.group.add(bail);
    }
    L.flamePos = () => L.lan.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -.02, 0));
    L.light = new THREE.PointLight('#ffa04a', 0, o.R, 1.35);
    L.light.castShadow = true; const sm = Q.mobile ? 256 : 512; L.light.shadow.mapSize.set(sm, sm); L.light.shadow.bias = -.004; L.light.shadow.normalBias = .02; L.light.shadow.camera.near = .12; L.light.shadow.radius = 2;
    scene.add(L.light);
    // a faint cone of light falling through the fog under the lamp
    L.beam = shaft(1, .1, 1, '#ffb466', { k: .12, fall: 1.4 }); L.beam.renderOrder = 6; scene.add(L.beam); W.under.hide.push(L.beam);
    scene.updateMatrixWorld(true);
    L.gl = grid.addLamp(L.flamePos(), o.R);
    L.sync = () => { L.group.updateMatrixWorld(true); const p = L.flamePos(); L.light.position.copy(p); grid.setLamp(L.gl, L.on && !L.carried, p); };
    L.sync();
    W.lamps[id] = L; return L;
  }
  makeLamp('A', { kind: 'post', base: new THREE.Vector3(-7.85, 0, 5.5), h: 1.75, arm: .32, R: 10, I: 22 });
  makeLamp('B', { kind: 'portable', base: new THREE.Vector3(8.6, 0, 6.5), R: 12.5, I: 26 });
  makeLamp('G', { kind: 'great', base: new THREE.Vector3(12.5, 0, -4.9), h: 3.6, arm: -.55, scale: 1.6, R: 14, I: 60 });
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

  // —— Houses on the north bank (windows face the canal) ——
  const H1 = [
    { x: -11.2, z: -10.2, w: 4.6, d: 4.2, h: 4.4, wall: 'wall', roof: 'roof', door: 1.2, windows: [[-1.2, 1.9]], upper: [[-1.0, 3.4], [1.1, 3.4]] },
    { x: -6.1, z: -10.6, w: 5.2, d: 4.6, h: 5.4, wall: 'wall3', roof: 'roof3', door: -1.4, windows: [[1.1, 1.9]], upper: [[-1.2, 3.9], [1.2, 3.9]] },
    { x: -0.6, z: -10.0, w: 4.6, d: 4.0, h: 4.0, wall: 'wall2', roof: 'roof2', door: .9, windows: [[-1.1, 1.9]], upper: [[0, 3.1]] },
    { x: 4.6, z: -10.8, w: 5.6, d: 4.8, h: 6.0, wall: 'wall', roof: 'roof3', door: -1.6, windows: [[1.2, 2.0]], upper: [[-1.3, 4.0], [1.3, 4.0]] },
    { x: 10.4, z: -10.2, w: 5.0, d: 4.2, h: 4.6, wall: 'wall3', roof: 'roof', door: 1.3, windows: [[-1.2, 1.9]], upper: [[-1, 3.5], [1.1, 3.5]] },
    { x: 15.2, z: -9.4, w: 4.2, d: 4.4, h: 3.8, wall: 'wall2', roof: 'roof2', windows: [[0, 2.0]] },
    { x: -16, z: -9.6, w: 4.4, d: 4.0, h: 4.2, wall: 'wall', roof: 'roof2', windows: [[0, 2.0]] },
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
        a = smoothstep(.45, .9, a) * k * (1. - smoothstep(9., 16., abs(vW.x))); gl_FragColor = vec4(col * a, a); }` });
  for (const [y, s] of [[.25, 1], [.9, 1.3]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(36, 24).rotateX(-Math.PI / 2), mistM); m.position.set(0, y, -1); m.renderOrder = 5; scene.add(m); W.under.hide.push(m); }
  W.mistU = mistU;
  const motes = particles(Q.mobile ? 60 : 140, (i, t, o) => {
    const r = mulberry(i * 7 + 1), L = [W.lamps.A, W.lamps.B, W.lamps.C, W.lamps.G][i % 4], p = L.light.position, on = L.on ? 1 : 0;
    const a = r() * 6.28 + t * (.1 + r() * .2), rad = .3 + r() * 2.2, y = ((r() * 3 + t * (.1 + r() * .15)) % 3);
    o.x = p.x + Math.cos(a) * rad; o.z = p.z + Math.sin(a) * rad; o.y = Math.max(.05, p.y - 1 + y); o.a = on * (.35 + .65 * Math.sin(t * 2 + i) ** 2) * (1 - y / 3) * (1 - rad / 2.6);
    o.s = .025 + r() * .02; o.r = 1; o.g = .7; o.b = .35; }, { scale: 1 });
  scene.add(motes); W.anim.push(t => motes.userData.update(t)); W.under.hide.push(motes);

  W.update = (t, cam) => {
    SK.u.k.value = 1; ST.material.uniforms.t.value = t; wu.t.value = t; wu.camPos.value.copy(cam.position); mistU.t.value = t;
    const ls = [W.lamps.A, W.lamps.B, W.lamps.C, W.lamps.G];
    ls.forEach((L, i) => {
      const k = L.on ? flick(t, i * 3.1) : 0; L.fl = k;
      L.light.intensity = L.I * k * (L.carried ? .7 : 1) * (L.boost ?? 1);
      const fp = L.light.position, bh = Math.max(.3, fp.y - .1); L.beam.visible = L.on && !L.carried; L.beam.position.set(fp.x, fp.y - .1, fp.z); L.beam.scale.set(.25 + bh * .5, bh, .25 + bh * .5); L.beam.material.uniforms.k.value = .2 * k; L.beam.material.uniforms.t.value = t;
      const d = L.lan.userData; d.glass.material.emissiveIntensity = 2.2 * k; d.flame.visible = L.on; d.flame.userData.update(t, null, k); d.halo.material.opacity = .55 * k; d.halo.visible = L.on;
      const p = L.light.position; wu.lp.value[i].set(p.x, p.y, p.z, L.on ? k : 0);
    });
    W.winLights.forEach((l, i) => { if (i < 4) wu.lp.value[4 + i].set(l.position.x, l.position.y, l.position.z, l.intensity / 9); });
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
