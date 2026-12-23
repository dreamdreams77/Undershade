// Adapted from Lemo-Opuscar (styles/hd-2d/demo), MIT License, Copyright (c) 2026 Lemomo (LemoLab). See LICENSES.txt.
// Scene-building pieces: world-space UVs, pixel materials, houses, crates, barrels, flames, windows, lamp posts, distant hill silhouettes
import * as THREE from 'three';
import { PX, PPM, ramp, hex, h2, fbm, texOf, billboard, glow, mulberry } from './px.js';
import { woodPlanks, plaster, shingles, rock } from './hd.js';
import { flick } from './fx.js';

// Planar-projected UVs by normal (metres / tile): keeps pixel density the same on any geometry
export function worldUV(geo, tile, o = {}) {
  geo = geo.index ? geo.toNonIndexed() : geo; geo.computeVertexNormals();
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v; if (ay >= ax && ay >= az) { u = o.swap ? z : x; v = o.swap ? x : z; } else if (ax >= az) { u = z * Math.sign(n.getX(i) || 1); v = y; } else { u = x * Math.sign(n.getZ(i) || 1); v = y; }
    uv[i * 2] = (u + (o.ou ?? 0)) / tile; uv[i * 2 + 1] = (v + (o.ov ?? 0)) / tile;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
}
export function mat(canvas, o = {}) {
  const t = canvas._hd ? (canvas._t ??= texOf(canvas, { repeat: [1, 1], mip: o.mip })) : texOf(canvas, { repeat: [1, 1], mip: o.mip });
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: o.rough ?? .92, metalness: 0, color: o.color ?? '#ffffff' });
  if (canvas._hd) {   // version two: relief and sheen from the generator's own height and roughness (textures shared between materials)
    m.normalMap = canvas._tn ??= texOf(canvas._normal, { repeat: [1, 1], linear: true }); m.normalScale.set(1, 1);
    m.roughnessMap = canvas._tr ??= texOf(canvas._rough, { repeat: [1, 1], linear: true }); m.roughness = o.rough ? o.rough / .85 : 1;
    m.userData.tile = canvas._tile; if (o.em) { m.emissiveMap = texOf(o.em, { repeat: [1, 1] }); m.emissive = new THREE.Color(o.emCol ?? '#ffffff'); m.emissiveIntensity = o.emI ?? 1; }
    return m;
  }
  if (o.em) { m.emissiveMap = texOf(o.em, { repeat: [1, 1] }); m.emissive = new THREE.Color(o.emCol ?? '#ffffff'); m.emissiveIntensity = o.emI ?? 1; }
  m.userData.tile = canvas.width / PPM; return m;
}
// Mesh with world UVs
export function mesh(geo, m, o = {}) {
  const g = worldUV(geo, m.userData.tile ?? 4, o);
  const me = new THREE.Mesh(g, m); me.castShadow = o.cast ?? true; me.receiveShadow = o.recv ?? true; return me;
}
export const box = (w, h, d, m, o) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); return mesh(g, m, o); };

// —— Common materials (cached) ——
const M = {};
export function mats() {
  if (M.ok) return M;
  M.plank = mat(woodPlanks(96, 96, { pw: 6, len: 48, seed: 2 }));
  M.plankDark = mat(woodPlanks(96, 96, { pw: 5, len: 32, seed: 4, cols: ['#1a100c', '#2e1d14', '#452a1b', '#5c3a24', '#74492b'] }));
  M.beam = mat(woodPlanks(48, 48, { pw: 48, len: 96, seed: 6, nails: false, cols: ['#1a0f0b', '#2a1a12', '#3e2618', '#533420'] }));
  M.wall = mat(plaster(96, 96, { seed: 3, beams: [{ t: 'h', y: 0 }, { t: 'v', x: 0 }, { t: 'v', x: 48 }, { t: 'd', x: 3, y: 3, k: 1, h: 45 }, { t: 'd', x: 93, y: 3, k: -1, h: 45 }] }));
  M.wall2 = mat(plaster(96, 96, { seed: 8, wall: ['#5d6068', '#767a82', '#90949a', '#a9acb0'], beams: [{ t: 'h', y: 0 }, { t: 'h', y: 48 }, { t: 'v', x: 0 }, { t: 'v', x: 32 }, { t: 'v', x: 64 }] }));
  M.wall3 = mat(plaster(96, 96, { seed: 12, wall: ['#6c5646', '#8a6f58', '#a4886c', '#bda283'], beams: [{ t: 'h', y: 0 }, { t: 'v', x: 0 }, { t: 'v', x: 48 }] }));
  M.roof = mat(shingles(96, 96, { seed: 1, cols: ['#141519', '#23252d', '#33353f', '#454855', '#585b68'] }));   // version two: blue-grey slate
  M.roof2 = mat(shingles(96, 96, { seed: 5, cols: ['#12161c', '#1f2a33', '#2d3b47', '#3e4f5c', '#546676'] }));
  M.roof3 = mat(shingles(96, 96, { seed: 9, cols: ['#18140f', '#2a241d', '#3e362c', '#544a3c', '#6a5e4c'] }));
  M.stone = mat(rock(96, 96, { seed: 19, cols: ['#2a2620', '#3e3830', '#544c42', '#6a6052', '#827664'] }));
  M.clay = new THREE.MeshStandardMaterial({ color: '#8a4a30', roughness: .8 });
  M.ok = true; return M;
}

// —— Windows (version two): leaded diamond panes in a timber frame, warm light behind ——
let _win = null;
export function windowMat() {
  if (_win) return _win;
  const W = 96, H = 128, c = document.createElement('canvas'), e = document.createElement('canvas'); c.width = e.width = W; c.height = e.height = H;
  const g = c.getContext('2d'), ge = e.getContext('2d');
  for (const [G, em] of [[g, false], [ge, true]]) {
    const gr = G.createRadialGradient(W * .5, H * .62, 4, W * .5, H * .55, H * .75); gr.addColorStop(0, em ? '#fff0c0' : '#ffd890'); gr.addColorStop(.5, em ? '#ffb050' : '#e89a48'); gr.addColorStop(1, em ? '#a8501c' : '#8a4a20');
    G.fillStyle = gr; G.fillRect(0, 0, W, H);
    // a curtain shadow and a lit sill
    G.fillStyle = em ? 'rgba(60,20,8,.45)' : 'rgba(60,24,10,.5)'; G.fillRect(W * .62, 8, W * .3, H * .5);
    G.strokeStyle = em ? '#2a1206' : '#2a1a12'; G.lineWidth = 2.2;
    for (let k = -H; k < W + H; k += 16) { G.beginPath(); G.moveTo(k, 0); G.lineTo(k + H * .55, H); G.stroke(); G.beginPath(); G.moveTo(k + H * .55, 0); G.lineTo(k, H); G.stroke(); }
    G.fillStyle = em ? '#000' : '#3a2416'; G.fillRect(0, 0, W, 8); G.fillRect(0, H - 9, W, 9); G.fillRect(0, 0, 8, H); G.fillRect(W - 8, 0, 8, H); G.fillRect(W / 2 - 4, 0, 8, H); G.fillRect(0, H * .45, W, 6);
    if (!em) { G.fillStyle = 'rgba(255,240,210,.18)'; G.fillRect(10, 10, 6, H * .4); }
  }
  const t = texOf(c, { mip: true }), te = texOf(e, { mip: true });
  _win = new THREE.MeshStandardMaterial({ map: t, emissiveMap: te, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 2.0, roughness: .25 }); return _win;
}
export function windowQuad(w = .8, h = 1.05) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), windowMat()); return m; }

// —— House: walls + gabled roof + windows + door + chimney ——
export function house(o) {
  const MM = mats(), g = new THREE.Group(), { w, d, h } = o, rh = o.rh ?? w * .45, wm = MM[o.wall ?? 'wall'], rm = MM[o.roof ?? 'roof'];
  const body = box(w, h, d, wm); g.add(body);
  // Gable triangles (the two ends along x)
  const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rh)]);
  for (const s of [-1, 1]) { const tg = new THREE.ShapeGeometry(tri); tg.rotateY(Math.PI / 2 * s); tg.translate(s * w / 2, h, 0); const m = mesh(tg, wm); g.add(m); }
  // Two roof slopes (slight eave overhang)
  const ov = .35, sl = Math.hypot(d / 2 + ov, rh + ov * rh / (d / 2));
  for (const s of [-1, 1]) {
    const pg = new THREE.BoxGeometry(w + ov * 2, .14, sl); pg.translate(0, 0, s * sl / 2);
    const m = mesh(pg, rm); m.rotation.x = s * Math.atan2(rh, d / 2); m.position.set(0, h + rh + .06, 0); g.add(m);
  }
  // Ridge
  const ridge = box(w + ov * 2 + .1, .16, .22, MM.beam); ridge.position.set(0, h + rh, 0); g.add(ridge);
  // Chimney (version two: dressed stone with two clay pots), and a stone plinth along the ground floor
  if (o.chimney !== false) { const c = box(.6, rh + 1.2, .6, MM.stone); c.position.set(w * .25, h, -d * .15); g.add(c);
    const cp = box(.72, .1, .72, MM.stone); cp.position.set(w * .25, h + rh + 1.2, -d * .15); g.add(cp);
    for (const k of [-1, 1]) { const pot = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, .26, 10).translate(0, .13, 0), MM.clay); pot.position.set(w * .25 + k * .14, h + rh + 1.3, -d * .15); pot.castShadow = true; g.add(pot); } }
  { const pl = box(w + .08, Math.min(.9, h * .3), d + .08, MM.stone, { cast: false }); g.add(pl); }
  // Windows: front (+z) and side
  const wins = [];
  (o.windows ?? [[-w * .25, h * .55], [w * .25, h * .55]]).forEach(([x, y]) => { const q = windowQuad(); q.position.set(x, y, d / 2 + .02); g.add(q); wins.push(q);
    const sill = box(.95, .08, .18, MM.beam, { cast: false }); sill.position.set(x, y - .6, d / 2 + .06); g.add(sill); });
  if (o.upper) o.upper.forEach(([x, y]) => { const q = windowQuad(.7, .9); q.position.set(x, y, d / 2 + .02); g.add(q); wins.push(q); });
  if (o.side) o.side.forEach(([z, y, s]) => { const q = windowQuad(.7, .95); q.rotation.y = Math.PI / 2 * s; q.position.set(s * (w / 2 + .02), y, z); g.add(q); wins.push(q); });
  // Door
  if (o.door) { const dm = box(1.0, 1.9, .12, MM.plankDark); dm.position.set(o.door, 0, d / 2 + .02); g.add(dm); }
  g.position.set(o.x, o.y ?? 0, o.z); g.rotation.y = o.ry ?? 0;
  g.userData.windows = wins; return g;
}

export function crate(s = .8) {   // version two: planked crate with braces and corner boards
  const W = 128, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d');
  g.fillStyle = '#6e4a2a'; g.fillRect(0, 0, W, W);
  for (let i = 0; i < 4; i++) { const y = i * W / 4; g.fillStyle = ['#734c2c', '#664226', '#7a5230', '#6a4628'][i]; g.fillRect(0, y + 1, W, W / 4 - 2);
    for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(30,16,8,${.08 + Math.random() * .12})`; g.beginPath(); const yy = y + 3 + Math.random() * (W / 4 - 6); g.moveTo(0, yy); g.bezierCurveTo(W * .3, yy + Math.random() * 3 - 1.5, W * .6, yy + Math.random() * 3 - 1.5, W, yy); g.stroke(); } }
  g.fillStyle = '#2a170c'; for (let i = 1; i < 4; i++) g.fillRect(0, i * W / 4 - 1, W, 2);
  g.fillStyle = '#8a6038'; g.fillRect(0, 0, W, 12); g.fillRect(0, W - 12, W, 12); g.fillRect(0, 0, 12, W); g.fillRect(W - 12, 0, 12, W);
  g.save(); g.translate(W / 2, W / 2); g.rotate(Math.PI / 4); g.fillRect(-W * .7, -6, W * 1.4, 12); g.restore();
  g.strokeStyle = '#3a2212'; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, W - 2); g.strokeRect(12, 12, W - 24, W - 24);
  g.fillStyle = '#3a3a40'; for (const [x, y] of [[6, 6], [W - 6, 6], [6, W - 6], [W - 6, W - 6]]) { g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); }
  const m = new THREE.MeshStandardMaterial({ map: texOf(c, { mip: true }), roughness: .9 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(s, s, s).translate(0, s / 2, 0), m); b.castShadow = b.receiveShadow = true; return b;
}
export function barrel(r = .35, h = .9) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 16; i++) { g.fillStyle = `hsl(${24 + Math.random() * 6},${38 + Math.random() * 10}%,${22 + Math.random() * 8}%)`; g.fillRect(i * 8, 0, 8, 128); g.fillStyle = 'rgba(20,10,4,.6)'; g.fillRect(i * 8, 0, 1, 128); }
  for (const y of [14, 22, 104, 112]) { g.fillStyle = '#2e2c30'; g.fillRect(0, y, 128, 6); g.fillStyle = 'rgba(200,190,170,.25)'; g.fillRect(0, y, 128, 1); }
  const geo = new THREE.CylinderGeometry(r * .92, r * .92, h, 16, 6); const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / h, k = 1 + .09 * (1 - 4 * y * y); pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k); }
  geo.translate(0, h / 2, 0); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: texOf(c, { mip: true }), roughness: .82 })); m.castShadow = m.receiveShadow = true; return m;
}

// —— Flame (version two): six soft painted frames, billboard, emissive ——
let _fire = null;
function fireAtlas() {
  if (_fire) return _fire;
  const FWp = 48, FHp = 66, n = 6, c = document.createElement('canvas'); c.width = FWp * n; c.height = FHp; const g = c.getContext('2d');
  for (let f = 0; f < n; f++) {
    const cx = f * FWp + FWp / 2, sway = Math.sin(f * 1.05) * 3;
    for (const [w, hh, col] of [[.46, .95, 'rgba(255,110,30,.55)'], [.34, .78, 'rgba(255,170,60,.9)'], [.2, .55, 'rgba(255,236,170,1)']]) {
      g.beginPath(); const bw = FWp * w, top = FHp * (1 - hh), by = FHp * .96;
      g.moveTo(cx - bw / 2, by - bw * .35); g.bezierCurveTo(cx - bw / 2, by + bw * .25, cx + bw / 2, by + bw * .25, cx + bw / 2, by - bw * .35);
      g.bezierCurveTo(cx + bw * .45, by - (by - top) * .45, cx + sway * .6 + 2, top + (by - top) * .25, cx + sway, top);
      g.bezierCurveTo(cx + sway * .6 - 2, top + (by - top) * .25, cx - bw * .45, by - (by - top) * .45, cx - bw / 2, by - bw * .35);
      g.fillStyle = col; g.fill();
    }
  }
  const t = texOf(c); t.repeat.set(1 / n, 1); _fire = { t, n }; return _fire;
}
export function fire(size = .8, o = {}) {
  const A = fireAtlas(), t = A.t.clone(); t.needsUpdate = true; t.repeat.set(1 / A.n, 1);
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .04, depthWrite: false, color: new THREE.Color(1, 1, 1).multiplyScalar(o.i ?? 3.2), fog: false });
  const geo = new THREE.PlaneGeometry(size * .73, size); geo.translate(0, size / 2, 0);
  const me = new THREE.Mesh(geo, m); me.renderOrder = 3;
  me.userData.update = (tt, cam, k = 1) => { t.offset.x = (Math.floor(tt * 10 + (o.seed ?? 0)) % A.n) / A.n; if (cam) me.rotation.y = Math.atan2(cam.position.x - me.parent.position.x - me.position.x, cam.position.z - me.parent.position.z - me.position.z); me.scale.setScalar(Math.max(.001, k)); };
  return me;
}

// —— Distant hill silhouette (pixel ridgeline billboard) ——
export function ridge(wM, hM, col, seed, o = {}) {
  const W = Math.round(wM * (o.ppm ?? 3)), H = Math.round(hM * (o.ppm ?? 3)), P = new PX(W, H), c = hex(col);
  for (let x = 0; x < W; x++) { const top = H * (1 - (.35 + .6 * fbm(x * (o.f ?? .012), 0, seed, 4))); for (let y = Math.floor(top); y < H; y++) P.set(x, y, y - top < 2 ? [c[0] + 14, c[1] + 16, c[2] + 20] : c); }
  const m = new THREE.MeshBasicMaterial({ map: texOf(P.done()), transparent: true, alphaTest: .5, fog: true });
  const me = new THREE.Mesh(new THREE.PlaneGeometry(wM, hM).translate(0, hM / 2, 0), m); return me;
}
