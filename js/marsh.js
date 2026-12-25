// Chapter three: the salt marsh past the harbour. Peat banks and reed beds, the keeper's islet with his reed hut and drying
// rack, the drowned causeway the Lantern Warden wades, an old windpump, a channel marker and the Fen Light on its mound.
// The shapes that cast lamp shadows come from marsh-data.js, so the drawn marsh and the shadow puzzles are the same boxes.
import * as THREE from 'three';
import { LAND, MOCC, MLAMPS, CAUSE, FEN } from './marsh-data.js';
import { mesh, box, crate, barrel, mat } from './kit.js';
import { rock, woodPlanks, ground } from './px.js';
import { particles } from './fx.js';
import { mulberry } from './px.js';

export function buildMarsh(c) {
  const { scene, W, occ, makeLamp, MM, WATER_Y, note, blackIron, mobile } = c;
  const R = mulberry(83), H = new THREE.Group(); H.name = 'marsh';
  const put = (o, cast = true) => { o.traverse(m => { if (m.isMesh) { m.castShadow = m.castShadow && cast; m.receiveShadow = true; } }); H.add(o); return o; };
  const peat = mat(ground(96, 96, { seed: 71, grass: ['#0d1610', '#152218', '#1f301e', '#2b4027', '#3a5232'], dirt: ['#140f0c', '#21180f', '#2f2316', '#42321f'], mask: (u, v) => .5 + .35 * Math.sin(u * 9 + v * 4) }));
  const mud = mat(ground(48, 48, { seed: 73, grass: ['#121812', '#1a2219', '#243022', '#2e3c2a', '#3a4a33'], dirt: ['#120e0b', '#1c1610', '#281f16', '#36291c'], mask: () => .2 }));
  const wood = mat(woodPlanks(48, 48, { pw: 4, len: 48, seed: 81, cols: ['#13100c', '#211a12', '#33281b', '#463724', '#5a462e'] }));
  const grey = mat(woodPlanks(48, 48, { pw: 5, len: 40, seed: 83, cols: ['#1a1a1a', '#2a2926', '#3c3a35', '#504c44', '#67625a'] }));
  const rockM = mat(rock(96, 96, { seed: 85, cols: ['#16171a', '#24262a', '#34363a', '#47494c', '#5c5e60'] }));
  const reedM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .95 });
  const thatch = new THREE.MeshStandardMaterial({ color: '#6e5c36', roughness: 1 });
  const wicker = new THREE.MeshStandardMaterial({ color: '#6a4c2a', roughness: .95, side: THREE.DoubleSide });

  // —— the ground: peat banks standing out of the water, with ragged mud edges ——
  const bank = (b, top = 0) => { const [x0, z0, x1, z1] = b; put(mesh(new THREE.BoxGeometry(x1 - x0, 1.6, z1 - z0).translate((x0 + x1) / 2, top - .8, (z0 + z1) / 2), peat, { cast: false }), false);
    occ([x0, -1.6, z0, x1, top, z1], { walk: true, cast: false });
    // a soft muddy lip around the edge, just above the water
    for (let i = 0, n = Math.round((x1 - x0 + z1 - z0) * 1.4); i < n; i++) { const t = R(), side = i % 4, s = .3 + R() * .45;
      const x = side < 2 ? x0 + (x1 - x0) * t : side === 2 ? x0 : x1, z = side === 0 ? z0 : side === 1 ? z1 : z0 + (z1 - z0) * t;
      if (x < 70.3) continue;
      const b2 = mesh(new THREE.SphereGeometry(s, 8, 5).scale(1.6, .32, 1.2).translate(x, WATER_Y + .12, z), mud, { cast: false }); b2.rotation.y = R() * 6; put(b2, false); } };
  bank([70, LAND.landing[1], LAND.landing[2], LAND.landing[3]]);
  bank(LAND.islet); bank([LAND.east[0], LAND.east[1], 99.6, LAND.east[3]]); bank(LAND.mound);
  // the marsh water: the canal's own water shader, south of the harbour's sea
  const mw = new THREE.Mesh(new THREE.PlaneGeometry(36, 16).rotateX(-Math.PI / 2).translate(86, WATER_Y, 10.1), W.water.material); mw.receiveShadow = false; scene.add(mw);

  // —— the landing: the wharf's last planks running out onto the peat ——
  { const bw = new THREE.Group(); bw.add(mesh(new THREE.BoxGeometry(4.6, .1, 1.4).translate(72.3, .05, 6.4), wood));
    for (const x of [70.4, 72.2, 74.0]) for (const z of [5.75, 7.05]) bw.add(mesh(new THREE.CylinderGeometry(.07, .08, .5, 7).translate(x, .1, z), wood));
    put(bw, false); }
  // the eel creels stacked on the landing (crossing one: their amber shadow reaches the islet)
  { const [x0, , z0, x1] = MOCC.creels, cx = (x0 + x1) / 2, cz = (z0 + MOCC.creels[5]) / 2, g = new THREE.Group();
    const creel = (l, r) => { const q = new THREE.Group(); q.add(new THREE.Mesh(new THREE.CylinderGeometry(r * .55, r, l, 12, 1, true).rotateZ(Math.PI / 2), wicker));
      for (let i = 0; i < 5; i++) q.add(new THREE.Mesh(new THREE.TorusGeometry(r * (1 - i * .1), .018, 4, 14).rotateY(Math.PI / 2).translate(-l / 2 + i * l / 4, 0, 0), wicker)); return q; };
    [[0, .26, -.45, .7, .28], [0, .26, .2, .7, .28], [0, .72, -.12, .66, .26], [.05, .26, .58, .6, .25]].forEach(([dx, y, dz, l, r]) => { const q = creel(l, r); q.position.set(cx + dx, y, cz + dz); q.rotation.y = Math.PI / 2 + (R() - .5) * .2; g.add(q); });
    put(g); occ(MOCC.creels); void x1; }
  // peat stacks beside the peat lamps, so the brazier's fuel is plain to see
  const peatStack = (x, z) => { const g = new THREE.Group(); for (let i = 0; i < 6; i++) { const b = mesh(new THREE.BoxGeometry(.26, .12, .14).translate(0, .06, 0), mud); b.position.set(x + (i % 3) * .27 - .27, Math.floor(i / 3) * .12, z + (i % 2) * .05); b.rotation.y = (R() - .5) * .3; g.add(b); } put(g); };
  peatStack(70.7, 3.6); peatStack(93.9, 2.8);

  // —— the keeper's islet: a reed hut, a drying rack, a sunken punt ——
  { const [x0, , z0, x1, y1, z1] = MOCC.hut, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(w, 1.25, d).translate(cx, .625, cz), grey));
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) * .62, y1 - .95, 4, 1).rotateY(Math.PI / 4).scale(1, 1, d / w).translate(cx, 1.25 + (y1 - .95) / 2 - .02, cz), thatch); roof.castShadow = true; g.add(roof);
    const door = box(.7, 1.05, .08, MM.plankDark); door.position.set(cx - .3, 0, z0 - .03); g.add(door);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(.36, .3), new THREE.MeshStandardMaterial({ color: '#1a1410', emissive: new THREE.Color('#6ad4ff'), emissiveIntensity: .9 })); win.position.set(cx + .45, .8, z0 - .02); win.rotation.y = Math.PI; g.add(win);
    put(g); occ(MOCC.hut); }
  { const [x0, , z0, x1, y1, z1] = MOCC.rack, g = new THREE.Group();   // the drying rack: poles, rails and hanging reed bundles
    for (const z of [z0 + .08, z1 - .08]) for (const x of [x0 + .08, x1 - .08]) g.add(mesh(new THREE.CylinderGeometry(.04, .05, y1 + .15, 6).translate(x, (y1 + .15) / 2, z), wood));
    for (const x of [x0 + .08, x1 - .08]) g.add(mesh(new THREE.BoxGeometry(.05, .05, z1 - z0).translate(x, y1 + .05, (z0 + z1) / 2), wood));
    for (let i = 0; i < 9; i++) for (const x of [x0 + .2, x1 - .25, (x0 + x1) / 2]) { const z = z0 + .12 + i * (z1 - z0 - .24) / 8, l = y1 - .1 - R() * .25;
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(.09, .05, l, 6).translate(x + (R() - .5) * .08, y1 - l / 2, z), thatch)); }
    put(g); occ(MOCC.rack); }
  { const punt = new THREE.Mesh(new THREE.BoxGeometry(2.6, .3, .9), new THREE.MeshStandardMaterial({ color: '#2a2620', roughness: .95 })); punt.position.set(77.0, WATER_Y - .02, 8.2); punt.rotation.set(.08, .3, -.05); put(punt, false); }
  for (const [x, z] of [[79.0, 6.4], [84.6, 6.2]]) { const b = barrel(.28, .7); b.position.set(x, 0, z); put(b); }

  // —— the drowned causeway: old peat-cutters' planks just under the water, staked on both sides ——
  { const g = new THREE.Group(), n = Math.round((CAUSE.x1 - CAUSE.x0) / .5);
    for (let i = 0; i < n; i++) { const x = CAUSE.x0 + (i + .5) * (CAUSE.x1 - CAUSE.x0) / n, p = mesh(new THREE.BoxGeometry(.42, .06, CAUSE.w + (R() - .5) * .2).translate(x, WATER_Y - .05 + (R() - .5) * .04, CAUSE.z + (R() - .5) * .1), wood, { cast: false }); p.rotation.y = (R() - .5) * .08; g.add(p); }
    for (let x = CAUSE.x0; x < CAUSE.x1; x += 1.3) for (const s of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(.05, .06, .7 + R() * .3, 6).translate(x + R() * .3, WATER_Y + .2, CAUSE.z + s * (CAUSE.w / 2 + .12)), wood, { cast: false }));
    put(g, false); }

  // —— the east bank: the old windpump, the channel lamp, and the marker out in the water ——
  { const [x0, , z0, x1, y1, z1] = MOCC.pump, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, g = new THREE.Group();
    const tw = new THREE.Mesh(new THREE.CylinderGeometry(.42, .82, y1 - .3, 4, 1).rotateY(Math.PI / 4).scale(1, 1, (z1 - z0) / (x1 - x0)).translate(cx, (y1 - .3) / 2, cz), grey); tw.castShadow = true; g.add(tw);
    g.add(mesh(new THREE.BoxGeometry(.7, .4, .55).translate(cx, y1 - .1, cz), wood));
    const hub = new THREE.Group(); hub.position.set(cx, y1 - .05, cz + .42);
    const bladeM = new THREE.MeshStandardMaterial({ color: '#8a8478', roughness: .9, side: THREE.DoubleSide });
    for (let i = 0; i < 8; i++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.1, .02).translate(0, .62, 0), bladeM); bl.rotation.z = i / 8 * Math.PI * 2; hub.add(bl); }
    hub.add(new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, .1, 8).rotateX(Math.PI / 2), blackIron)); hub.userData.keep = true; W.anim.push(t => { hub.rotation.z = t * .35; });
    put(g); g.remove(hub); hub.traverse(m => { if (m.isMesh) m.castShadow = true; }); scene.add(hub); hub.position.set(cx, y1 - .05, cz + .42); occ(MOCC.pump); }
  { const [x0, , z0, x1, y1, z1] = MOCC.marker, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(.14, .17, y1 + 1, 8).translate(cx, (y1 - 1) / 2, cz), wood));
    g.add(mesh(new THREE.BoxGeometry(.06, .5, .5).translate(cx, y1 - .2, cz), wood)); g.add(mesh(new THREE.BoxGeometry(.06, .08, .9).translate(cx, y1 - .2, cz), wood));
    g.add(new THREE.Mesh(new THREE.ConeGeometry(.22, .3, 4).translate(cx, y1 + .15, cz), new THREE.MeshStandardMaterial({ color: '#7a2a26', roughness: .8 })));
    put(g); occ(MOCC.marker, { walk: true }); void x1; void z1; }
  peatStack(90.4, 5.6); for (const [x, z] of [[96.4, 5.2], [97.0, 5.8]]) { const k = crate(.6); k.position.set(x, 0, z); k.rotation.y = R(); put(k); }

  // —— the Fen Light's mound: a ring of standing stones, a turf step, and the great lamp ——
  { const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(1.6, 2.2, .35, 14).translate(FEN.x, .17, FEN.z), peat));
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + .2, h = .6 + R() * .6, s = mesh(new THREE.BoxGeometry(.32, h, .22).translate(0, h / 2, 0), rockM); s.position.set(FEN.x + Math.cos(a) * 2.5, 0, FEN.z + Math.sin(a) * 2.2 - .2); s.rotation.set((R() - .5) * .15, -a, (R() - .5) * .15); g.add(s); }
    put(g); }

  // —— reed beds along the banks (they don't count for lamp shadows, so they cast none of their own) ——
  { const N = mobile ? 900 : 1700, geo = new THREE.ConeGeometry(.022, 1, 3, 1).translate(0, .5, 0), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const reeds = new THREE.InstancedMesh(geo, reedM, N), col = new THREE.Color(); let n = 0;
    const clear = (x, z) => [[73.2, 4.6, 6, 3.6], [86.4, .7, 3.4, 3.6], [93, -3.2, 2.4, 3.6], [95, -4.8, 2.6, 2.6], [81, -4.2, 7, 1.2], [77, -1.3, 7.5, 1.1], [82.4, -2.35, 1.9, .8]].some(([cx, cz, rx, rz]) => Math.abs(x - cx) < rx && Math.abs(z - cz) < rz);   // keep the crossings, and Nell's way in, clear
    const clump = (x, z, k) => { for (let i = 0; i < k && n < N; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * .6, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (clear(px, pz)) continue;
      const h = .9 + R() * 1.1; e.set((R() - .5) * .25, R() * 6, (R() - .5) * .25); q.setFromEuler(e); s.set(1, h, 1); p.set(px, WATER_Y, pz); M4.compose(p, q, s); reeds.setMatrixAt(n, M4);
      col.setHSL(.12 + R() * .06, .35 + R() * .2, .18 + R() * .14); reeds.setColorAt(n, col); n++; } };
    const BX = Object.values(LAND);
    for (let i = 0; i < 80; i++) { const b = BX[i % 4], side = i % 3, x = side ? b[0] + R() * (Math.min(b[2], 99) - b[0]) : (R() > .5 ? b[0] - .5 : b[2] + .5), z = side === 1 ? b[1] - .4 : side === 2 ? b[3] + .4 : b[1] + R() * (b[3] - b[1]); if (x > 70.5) clump(x, z, 22); }
    for (let i = 0; i < 26; i++) clump(70.5 + R() * 29, 8.9 + R() * 4, 30);   // the near reed bed, along the bottom of the view
    reeds.count = n; reeds.castShadow = false; reeds.receiveShadow = true; if (reeds.instanceColor) reeds.instanceColor.needsUpdate = true; scene.add(reeds); W.reeds = reeds; }

  // —— marsh lights: a few faint drifting glows over the water, hidden in the underside ——
  { const ml = particles(mobile ? 14 : 24, (i, t, o) => { const ph = i * 2.37; o.x = 71 + (i * 7.3 % 27) + Math.sin(t * .13 + ph) * 1.6; o.z = -11 + (i * 5.1 % 20) + Math.cos(t * .11 + ph * 1.3) * 1.2; o.y = WATER_Y + .4 + Math.sin(t * .7 + ph) * .15;
      o.a = .25 + .25 * Math.max(0, Math.sin(t * .5 + ph)); o.s = .09; o.r = .55; o.g = .95; o.b = .8; }, { scale: 1, soft: 1 });
    scene.add(ml); W.anim.push(t => ml.userData.update(t)); W.under.hide.push(ml); }

  // —— Nell's rowing boat, for the ending: it comes in from the harbour along the channel ——
  { const g = new THREE.Group(), hull = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1.4, .42, .55), new THREE.MeshStandardMaterial({ color: '#4a2e2a', roughness: .9, side: THREE.DoubleSide }));
    hull.rotation.x = Math.PI; hull.position.y = .42; g.add(hull); g.add(mesh(new THREE.BoxGeometry(.12, .06, .9).translate(.15, .36, 0), wood));
    for (const s of [-1, 1]) { const oar = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.7, 5).rotateX(Math.PI / 2).rotateY(s * .5), wood.clone()); oar.position.set(.1, .42, s * .7); g.add(oar); }
    g.visible = false; g.traverse(m => { if (m.isMesh) m.castShadow = true; }); scene.add(g); W.boat = g; }

  mergeStatic(H);
  scene.add(H);
  // —— lamps ——
  for (const [id, x, z, h, arm, Rr, col, burn] of MLAMPS) { const L = makeLamp(id, { kind: 'post', base: new THREE.Vector3(x, 0, z), h, arm, R: Rr, LR: id === 'KC' ? 5 : 8, I: id === 'KC' ? 12 : 20, col }); L.peat = burn; L.marsh = true; }
  { const L = makeLamp('FL', { kind: 'great', base: new THREE.Vector3(FEN.x, .35, FEN.z), h: 3.4, arm: .55, scale: 1.5, R: 3, LR: 16, I: 70 }); L.marsh = true; L.fen = true; }
  // the Lantern Warden's pale lamp: carried on his pole, moved by main.js
  { const L = makeLamp('WL', { kind: 'portable', base: new THREE.Vector3(76, -.5, CAUSE.z), R: 7.4, LR: 7, I: 16, col: 'pale' }); L.marsh = true; L.warden = true; }
  // Nell's boat lantern, lit for the ending
  { const L = makeLamp('NB', { kind: 'portable', base: new THREE.Vector3(60, -.4, -1), R: .4, LR: 7, I: 22 }); L.marsh = true; L.boatLamp = true; }
  note('tally', 79.6, 3.4, .95); note('fen', 92.9, -1.32, 1.3, Math.PI);
  return {};
}

// many small static pieces (mud lips, planks, stakes, reed bundles) merged into one mesh per material, so the marsh costs
// a handful of draw calls on a phone instead of a few hundred
function mergeStatic(H) {
  H.updateMatrixWorld(true); const groups = new Map(), drop = [];
  H.traverse(m => { if (!m.isMesh || m.isInstancedMesh || m.userData.keep) return; const k = m.material.uuid + (m.castShadow ? 'c' : '') + (m.receiveShadow ? 'r' : '');
    (groups.get(k) || groups.set(k, { mat: m.material, cast: m.castShadow, recv: m.receiveShadow, list: [] }).get(k)).list.push(m); drop.push(m); });
  for (const m of drop) m.parent.remove(m);
  for (const { mat, cast, recv, list } of groups.values()) {
    let n = 0; const geos = list.map(m => { let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(m.matrixWorld); n += g.attributes.position.count; return g; });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2); let o = 0;
    for (const g of geos) { const c = g.attributes.position.count; P.set(g.attributes.position.array, o * 3); if (g.attributes.normal) N.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) UV.set(g.attributes.uv.array, o * 2); o += c; g.dispose(); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); geo.computeBoundingSphere();
    const me = new THREE.Mesh(geo, mat); me.castShadow = cast; me.receiveShadow = recv; H.add(me);
  }
}
