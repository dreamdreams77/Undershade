// Chapter two: the harbour past the bell tower. A wharf, a stone pier, two mooring posts out in the water and the
// lighthouse on its rock. The shapes that cast lamp shadows come from harbour-data.js, so the drawn harbour and the
// shadow puzzle are the same boxes.
import * as THREE from 'three';
import { HB, PIER, ROCK, LH, HOCC, HLAMPS } from './harbour-data.js';
import { mesh, box, crate, barrel, house, mat } from './kit.js';
import { rock, cobbles, woodPlanks } from './px.js';
import { shaft } from './fx.js';
import { glow, mulberry } from './px.js';

export function buildHarbour(c) {
  const { scene, W, add, occ, makeLamp, MM, WATER_Y, note, kerb, cob, stone, brass, blackIron } = c;
  const R = mulberry(61), H = new THREE.Group(); H.name = 'harbour';
  const put = (o, cast = true) => { o.traverse(m => { if (m.isMesh) { m.castShadow = m.castShadow && cast; m.receiveShadow = true; } }); H.add(o); return o; };
  const wood = mat(woodPlanks(48, 48, { pw: 4, len: 48, seed: 29, cols: ['#15100c', '#241a12', '#38281b', '#4c3724', '#5f462e'] }));
  const rockM = mat(rock(96, 96, { seed: 31, cols: ['#15161c', '#23252e', '#33363f', '#454852', '#5a5c64'] }));
  const wharf = mat(cobbles(96, 96, { seed: 33, cell: 7, cols: ['#1a1b22', '#2c2d35', '#41424b', '#57575f', '#6e6c72'] }));

  // —— the wharf: the south quay runs on east, with the canal wall below it ——
  put(mesh(new THREE.BoxGeometry(30, 1.6, 14).translate(55, -.8, 9), wharf, { cast: false }), false);
  for (const [x0, x1] of [[40, PIER[0]], [PIER[2], 70]]) put(mesh(new THREE.BoxGeometry(x1 - x0, .16, .5).translate((x0 + x1) / 2, .04, 2.25), kerb), false);
  put(mesh(new THREE.BoxGeometry(30, .9, .3).translate(55, -.7, 2.15), stone, { cast: false }), false);
  // the north quay ends in a sea wall where the canal opens into the harbour
  put(mesh(new THREE.BoxGeometry(8, .9, .3).translate(44, -.7, -2.15), stone, { cast: false }), false);
  put(mesh(new THREE.BoxGeometry(.4, 1.8, 26).translate(48.2, -.9, -15), stone, { cast: false }), false);
  put(mesh(new THREE.BoxGeometry(.5, .16, 26).translate(47.95, .04, -15), kerb), false);
  occ([47.95, -1.6, -30, 48.0, 0, -2.2], { walk: true, cast: false });
  // the harbour water: the canal's own water shader, out to the open sea
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(62, 72).rotateX(-Math.PI / 2).translate(79, WATER_Y, -33.9), W.water.material); sea.receiveShadow = false; scene.add(sea);

  // —— the stone pier, its bollards, and the crates stacked at its end ——
  { const [x0, z0, x1, z1] = PIER; put(mesh(new THREE.BoxGeometry(x1 - x0, 1.6, z1 - z0).translate((x0 + x1) / 2, -.8, (z0 + z1) / 2), stone, { cast: false }), false);
    occ([x0, -1.6, z0, x1, 0, z1], { walk: true, cast: false });
    for (const x of [x0 + .12, x1 - .12]) put(mesh(new THREE.BoxGeometry(.24, .14, z1 - z0).translate(x, .07, (z0 + z1) / 2), kerb), false);
    for (const z of [-1.2, .6]) for (const x of [x0 + .22, x1 - .22]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, .36, 10).translate(x, .18, z), blackIron); put(b); } }
  { const [x0, , z0, x1, y1, z1] = HOCC.crates, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    [[-.38, 0, -.2, .74], [.38, 0, .15, .74], [0, .74, 0, .7], [-.4, 0, .3, .5]].forEach(([dx, y, dz, s], i) => { const k = crate(s); k.position.set(cx + dx, y, cz + dz); k.rotation.y = (R() - .5) * .3; put(k); });
    const b = barrel(.3, .8); b.position.set(cx + .45, .74, cz - .1); put(b);
    occ(HOCC.crates); }
  // the mooring posts: a cluster of tarred piles bound with rope
  for (const k of ['post1', 'post2']) { const [x0, , z0, x1, y1, z1] = HOCC[k], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, g = new THREE.Group();
    [[-.18, -.14, 0], [.2, -.1, .2], [0, .2, .1]].forEach(([dx, dz, dh]) => g.add(mesh(new THREE.CylinderGeometry(.16, .18, y1 + 1 - dh, 9).translate(cx + dx, (y1 - dh - 1) / 2, cz + dz), wood)));
    for (const y of [.5, 1.3]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.34, .035, 5, 16).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8a7650', roughness: 1 })); r.position.set(cx, y, cz); g.add(r); }
    put(g); occ(HOCC[k]); }

  // —— the lighthouse rock, the lighthouse, and its landing ——
  { const [x0, z0, x1, z1] = ROCK; put(mesh(new THREE.BoxGeometry(x1 - x0, 1.6, z1 - z0).translate((x0 + x1) / 2, -.8, (z0 + z1) / 2), rockM, { cast: false }), false);
    occ([x0, -1.6, z0, x1, 0, z1], { walk: true, cast: false });
    for (let i = 0; i < 18; i++) { const t = i / 18, side = i % 4, s = .35 + R() * .5;   // boulders tumbled round the edge, out in the water
      const x = side < 2 ? x0 + (x1 - x0) * R() : side === 2 ? x0 - .3 : x1 + .3, z = side === 0 ? z1 + .35 : side === 1 ? z0 - .35 : z0 + (z1 - z0) * R();
      const b = mesh(new THREE.DodecahedronGeometry(s, 0).scale(1.3, .7, 1).translate(x, WATER_Y + s * .3, z), rockM); b.rotation.y = R() * 6; put(b); } }
  const tower = new THREE.Group(); tower.position.set(LH.x, 0, LH.z);
  { const white = new THREE.MeshStandardMaterial({ color: '#d8d2c4', roughness: .8 }), red = new THREE.MeshStandardMaterial({ color: '#8a2a26', roughness: .8 });
    for (let i = 0; i < 4; i++) { const y0 = i * LH.h / 4, y1 = (i + 1) * LH.h / 4, r0 = LH.r - .35 * y0 / LH.h, r1 = LH.r - .35 * y1 / LH.h;
      tower.add(mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, 18).translate(0, (y0 + y1) / 2, 0), i % 2 ? red : white)); }
    tower.add(mesh(new THREE.CylinderGeometry(LH.r + .25, LH.r + .3, .4, 18).translate(0, .2, 0), stone));
    tower.add(mesh(new THREE.CylinderGeometry(1.55, 1.55, .14, 18).translate(0, LH.h + .07, 0), blackIron));   // the gallery and its rail
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const p = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .55, 4), blackIron); p.position.set(Math.cos(a) * 1.48, LH.h + .4, Math.sin(a) * 1.48); tower.add(p); }
    tower.add(new THREE.Mesh(new THREE.TorusGeometry(1.48, .025, 4, 32).rotateX(Math.PI / 2).translate(0, LH.h + .68, 0), blackIron));
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.85, .85, 1.3, 12, 1, true).translate(0, LH.h + .8, 0), new THREE.MeshStandardMaterial({ color: '#1a2630', emissive: new THREE.Color('#ffd890'), emissiveIntensity: 0, roughness: .2, metalness: .3, transparent: true, opacity: .75, side: THREE.DoubleSide }));
    tower.add(lamp); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const p = new THREE.Mesh(new THREE.BoxGeometry(.05, 1.3, .05), blackIron); p.position.set(Math.cos(a) * .86, LH.h + .8, Math.sin(a) * .86); tower.add(p); }
    tower.add(mesh(new THREE.ConeGeometry(1.05, .8, 12).translate(0, LH.h + 1.85, 0), red));
    const fin = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), brass); fin.position.y = LH.h + 2.35; tower.add(fin);
    const door = box(.9, 1.7, .12, MM.plankDark); door.position.set(0, 0, LH.r - .05); tower.add(door);
    const step = box(1.3, .12, .5, stone, { cast: false }); step.position.set(0, 0, LH.r + .2); tower.add(step);
    for (const y of [3.2, 5.4]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(.35, .55), new THREE.MeshStandardMaterial({ color: '#1a1410', emissive: new THREE.Color('#ffb060'), emissiveIntensity: 0 })); w.position.set(0, y, LH.r - .32 * y / LH.h + .02); tower.add(w); (W.lhWins || (W.lhWins = [])).push(w); }
    // the beacon: a lens light inside, and two long beams that sweep round once it is lit
    const core = glow('#fff0c0', 3.2, 1); core.position.y = LH.h + .8; core.visible = false; tower.add(core);
    const pivot = new THREE.Group(); pivot.position.y = LH.h + .8; tower.add(pivot);
    for (const s of [1, -1]) { const b = shaft(26, .5, 3.2, '#ffe2a0', { k: .22, fall: .6 }); b.rotation.z = s * Math.PI / 2; b.rotation.y = 0; b.position.x = 0; pivot.add(b); }
    pivot.visible = false;
    const light = new THREE.PointLight('#ffe0a0', 0, 30, 1.2); light.position.y = LH.h + .8; tower.add(light);
    W.beacon = { lamp, core, pivot, light, on: false, k: 0, at: new THREE.Vector3(LH.x, 0, LH.z + LH.r + .45) };
    W.anim.push(t => { const B = W.beacon; if (!B.on) return; B.k = Math.min(1, B.k + .01); pivot.rotation.y = t * .45; lamp.material.emissiveIntensity = 2.4 * B.k; light.intensity = 14 * B.k; core.material.opacity = B.k; });
  }
  put(tower); occ(HOCC.tower);

  // —— the wharf's furniture: a harbour master's hut, net racks, barrels and a beached rowing boat ——
  { const hut = house({ x: 61.6, z: 6.0, w: 3.6, d: 2.8, h: 2.6, wall: 'wall2', roof: 'roof2', door: -.9, windows: [[.8, 1.4]], chimney: true }); put(hut);
    hut.userData.windows.forEach(q => { q.material = q.material.clone(); q.material.emissiveIntensity = 1.4; });
    occ([61.6 - 1.8, 0, 6.0 - 1.4, 61.6 + 1.8, 2.6, 6.0 + 1.4]); }
  for (const x of [54.6, 56.8]) { const g = new THREE.Group();   // net racks: two poles and a sagging net
    for (const dx of [-.9, .9]) g.add(mesh(new THREE.CylinderGeometry(.05, .06, 1.9, 6).translate(dx, .95, 0), wood));
    g.add(mesh(new THREE.BoxGeometry(2, .05, .05).translate(0, 1.85, 0), wood));
    const net = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.3, 6, 4), new THREE.MeshStandardMaterial({ color: '#4a5048', roughness: 1, transparent: true, opacity: .8, side: THREE.DoubleSide }));
    { const p = net.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / 1.8 + .5) * Math.PI) * .12); }
    net.position.set(0, 1.15, 0); g.add(net); g.position.set(x, 0, 6.4); put(g); }
  [[49.0, 6.2], [49.6, 6.6], [59.2, 3.4]].forEach(([x, z]) => { const b = barrel(.32, .86); b.position.set(x, 0, z); put(b); });
  { const boat = new THREE.Group(), hull = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1.5, .45, .55), new THREE.MeshStandardMaterial({ color: '#3a4a52', roughness: .9, side: THREE.DoubleSide }));
    hull.rotation.x = Math.PI; hull.position.y = .45; boat.add(hull); boat.add(mesh(new THREE.BoxGeometry(.12, .06, .9).translate(.2, .38, 0), wood));
    boat.position.set(45.8, 0, 6.4); boat.rotation.set(.12, .4, .1); put(boat); }

  // —— the ship out at sea, waiting for the light ——
  const ship = new THREE.Group();
  { const hm = new THREE.MeshStandardMaterial({ color: '#1a1a1e', roughness: .9 }), sail = new THREE.MeshStandardMaterial({ color: '#8a8478', roughness: 1, side: THREE.DoubleSide });
    ship.add(new THREE.Mesh(new THREE.BoxGeometry(3.6, .7, 1.1).translate(0, .1, 0), hm));
    ship.add(new THREE.Mesh(new THREE.ConeGeometry(.55, 1.2, 4).rotateZ(-Math.PI / 2).scale(1, 1, 1.4).translate(2.3, .1, 0), hm));
    ship.add(new THREE.Mesh(new THREE.CylinderGeometry(.05, .06, 4.2).translate(.2, 2.4, 0), hm));
    const s1 = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.4).translate(.2, 2.6, 0), sail); s1.rotation.y = Math.PI / 2 - .3; ship.add(s1);
    const lt = glow('#ffb060', .9, 1); lt.position.set(-1.6, .8, 0); ship.add(lt);
    ship.position.set(68, WATER_Y, -24); ship.rotation.y = .4; ship.traverse(m => { if (m.isMesh) m.castShadow = false; }); scene.add(ship); }
  W.ship = ship;
  W.anim.push(t => { const B = W.beacon; ship.position.y = WATER_Y + Math.sin(t * .8) * .06; ship.rotation.z = Math.sin(t * .6) * .04;
    if (B && B.on) { ship.position.x = Math.max(58, ship.position.x - .012); ship.position.z = Math.min(-19, ship.position.z + .004); } });

  scene.add(H);
  // —— lamps ——
  const base = { HW: { I: 20, LR: 7 }, PA: { I: 20, LR: 8 }, PR: { I: 20, LR: 8 }, PS: { I: 20, LR: 8 } };
  for (const [id, x, z, h, arm, Rr, col] of HLAMPS) makeLamp(id, { kind: 'post', base: new THREE.Vector3(x, 0, z), h, arm, R: Rr, LR: base[id].LR, I: base[id].I, col });
  note('keeper', 53.2, -11.0, .15); W.notes[W.notes.length - 1].mesh.rotation.x = -Math.PI / 2 + .25;
  note('harbour', 48.6, 5.0, .95);
  return { HB };
}
