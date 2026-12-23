// Small effects that make actions read: contact shadows, footstep dust, sparks when a lamp catches, moths at lit lamps,
// an ink ring where Wick sinks or rises, pickups (shade-glass seen only in the underside, oil flasks), sky lanterns at the end.
import * as THREE from 'three';
import { particles } from './fx.js';
import { blob, mulberry, PX, texOf, hex } from './px.js';
import { INK, PAPER } from './under.js';

// a pool of short-lived particles driven by spawn times
function pool(n, scene, draw, o = {}) {
  const P = [...Array(n)].map(() => ({ t0: -99, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, s: 1, r: 1, g: 1, b: 1 }));
  let i = 0, now = 0;
  const pts = particles(n, (k, t, o2) => { const q = P[k], a = (now - q.t0) / q.life; if (a < 0 || a > 1) { o2.a = 0; o2.x = 0; o2.y = -50; o2.z = 0; return; } draw(q, a, o2); }, o);
  pts.frustumCulled = false; scene.add(pts);
  return { pts, spawn(q) { const s = P[i]; i = (i + 1) % n; Object.assign(s, { vx: 0, vy: 0, vz: 0, s: 1, r: 1, g: 1, b: 1 }, q, { t0: now }); }, update(t) { now = t; pts.userData.update(t); } };
}

export function makeFeel(W, Q) {
  const S = W.scene, F = { blobs: [] };
  F.blob = (parent, r) => { const b = blob(r, .5, '#08060c'); b.position.y = .02; parent.add(b); W.under.hide.push(b); F.blobs.push(b); return b; };
  F.dust = pool(Q.mobile ? 24 : 40, S, (q, a, o) => { o.x = q.x + q.vx * a; o.y = .08 + a * .35; o.z = q.z + q.vz * a; o.s = .07 + a * .12; o.a = (1 - a) * .3; o.r = .55; o.g = .5; o.b = .5; }, { soft: 1, blend: THREE.NormalBlending });
  F.sparks = pool(Q.mobile ? 40 : 80, S, (q, a, o) => { const t = a * q.life; o.x = q.x + q.vx * t; o.y = q.y + q.vy * t - 4.5 * t * t; o.z = q.z + q.vz * t; o.s = .04; o.a = (1 - a) * 1.6; o.r = 1; o.g = .62 + .3 * (1 - a); o.b = .25; });
  F.glints = pool(30, S, (q, a, o) => { o.x = q.x + q.vx * a; o.y = q.y + q.vy * a; o.z = q.z + q.vz * a; o.s = .05; o.a = (1 - a) * 1.4; o.r = .95; o.g = .9; o.b = .7; });
  for (const p of [F.dust, F.sparks, F.glints]) W.under.hide.push(p.pts);
  F.puff = (x, z) => { const r = Math.random; F.dust.spawn({ x: x + (r() - .5) * .2, z: z + (r() - .5) * .15, vx: (r() - .5) * .3, vz: (r() - .5) * .2, life: .7 }); };
  F.burst = (p, n = 26) => { const r = Math.random; for (let i = 0; i < n; i++) { const a = r() * 6.28, s = .6 + r() * 1.8; F.sparks.spawn({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * s, vy: 1 + r() * 2.2, vz: Math.sin(a) * s, life: .6 + r() * .6 }); } };
  F.twinkle = (p) => { const r = Math.random; for (let i = 0; i < 10; i++) F.glints.spawn({ x: p.x, y: p.y, z: p.z, vx: (r() - .5) * 1.2, vy: .4 + r() * 1.2, vz: (r() - .5) * 1.2, life: .8 }); };
  // moths around lit lamps
  const L4 = Object.values(W.lamps);
  F.moths = particles(L4.length * 4, (i, t, o) => { const L = L4[i >> 2], k = i & 3, p = L.light.position, on = L.on && !L.carried;
    const a = t * (2.2 + k * .7) + k * 1.7, r = .28 + .18 * Math.sin(t * 3.1 + k), y = .1 * Math.sin(t * 5.3 + k * 2);
    o.x = p.x + Math.cos(a) * r; o.y = p.y + .05 + y; o.z = p.z + Math.sin(a * 1.3) * r * .8; o.a = on ? .7 : 0; o.s = .03; o.r = .9; o.g = .82; o.b = .7; }, { blend: THREE.NormalBlending });
  S.add(F.moths); W.under.hide.push(F.moths);
  // ink ring where Wick sinks or rises: ink on the street, paper in the underside
  const ringM = new THREE.MeshBasicMaterial({ color: INK, transparent: true, depthWrite: false, fog: false });
  F.ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2), ringM); F.ring.visible = false; F.ring.renderOrder = 7; S.add(F.ring);
  F.ringT = 9; F.splash = (p, under) => { F.ring.position.set(p.x, (p.y || 0) + .04, p.z); ringM.color.copy(under ? PAPER : INK); F.ringT = 0; };
  // sky lanterns rising at the end
  const R = mulberry(31);
  const sky = [...Array(Q.mobile ? 26 : 50)].map(() => ({ x: -12 + R() * 26, z: -9 + R() * 8, d: R() * 3, s: .6 + R() * .5, w: R() * 6 }));
  F.lanterns = particles(sky.length, (i, t, o) => { const q = sky[i], k = Math.max(0, F.endT - q.d); o.x = q.x + Math.sin(k * .7 + q.w) * .4; o.y = 2 + k * q.s; o.z = q.z; o.s = .09; o.a = F.endT > q.d ? Math.min(1, k) * Math.max(0, 1 - k / 18) * 1.4 : 0; o.r = 1; o.g = .6; o.b = .25; });
  F.lanterns.frustumCulled = false; S.add(F.lanterns); F.endT = 0;
  F.update = (t, dt) => {
    F.dust.update(t); F.sparks.update(t); F.glints.update(t); F.moths.userData.update(t); F.lanterns.userData.update(t);
    F.ringT += dt; const k = F.ringT / .7; F.ring.visible = k < 1; if (k < 1) { F.ring.scale.setScalar(.2 + k * 1.6); ringM.opacity = (1 - k) * .9; }
  };
  return F;
}

// shade-glass: slivers of light that only exist in the underside
export function glassSprite() {   // version two: a faceted sliver drawn in the two inks
  const W = 72, H = 104, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), ink = '#' + INK.getHexString(), pap = '#' + PAPER.getHexString();
  const pts = [[36, 4], [62, 40], [44, 100], [14, 70], [8, 30]];
  g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = pap; g.fill(); g.lineWidth = 5; g.strokeStyle = ink; g.stroke();
  g.lineWidth = 2.5; g.beginPath(); g.moveTo(36, 4); g.lineTo(34, 58); g.lineTo(62, 40); g.moveTo(34, 58); g.lineTo(44, 100); g.moveTo(34, 58); g.lineTo(8, 30); g.stroke();
  g.lineWidth = 1.4; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(14 + k * 4, 40 + k * 6); g.lineTo(26 + k * 4, 36 + k * 6); g.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, alphaTest: .5, fog: false })); s.scale.set(.42, .6, 1); return s;
}
export function oilSprite() {   // version two: a little brass oil flask with a cork
  const W = 64, H = 96, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const gr = g.createLinearGradient(8, 0, 56, 0); gr.addColorStop(0, '#5a3a14'); gr.addColorStop(.35, '#e0a448'); gr.addColorStop(.55, '#ffe2a0'); gr.addColorStop(1, '#6a4416');
  g.fillStyle = gr; g.beginPath(); g.moveTo(24, 30); g.lineTo(40, 30); g.bezierCurveTo(60, 44, 60, 86, 52, 92); g.lineTo(12, 92); g.bezierCurveTo(4, 86, 4, 44, 24, 30); g.fill();
  g.fillStyle = '#8a6a30'; g.fillRect(24, 18, 16, 14); g.fillStyle = '#7a5434'; g.fillRect(25, 6, 14, 14); g.strokeStyle = '#2a1a10'; g.lineWidth = 3; g.strokeRect(24, 18, 16, 14);
  g.beginPath(); g.moveTo(24, 30); g.lineTo(40, 30); g.bezierCurveTo(60, 44, 60, 86, 52, 92); g.lineTo(12, 92); g.bezierCurveTo(4, 86, 4, 44, 24, 30); g.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, alphaTest: .5, color: new THREE.Color(1.5, 1.35, 1.2) })); s.scale.set(.34, .5, 1); return s;
}
