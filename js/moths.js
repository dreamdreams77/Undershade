// Version two: moth swarms. Each swarm circles its home lamp, and drifts after Wick when his lantern burns bright nearby.
// A swarm on the lantern smothers it (oil drains). Hooding the lantern (Dim) makes them lose interest and drift home.
import * as THREE from 'three';
import { particles } from './fx.js';
import { mulberry } from './px.js';

export function makeSwarm(scene, home, n = 28, seed = 1) {
  const S = { home: home.clone(), c: home.clone().add(new THREE.Vector3(0, 1.5, 0)), chase: 0, touch: 0, on: true };
  const R = mulberry(seed * 977 + 3), ph = [...Array(n)].map(() => [R() * 6.28, .5 + R() * 1.4, .2 + R() * .45, R() * .6 - .3, R()]);
  S.pts = particles(n, (i, t, o) => {
    const [a, w, r, dy, k] = ph[i], rr = r * (1 - S.chase * .35) + .05 * Math.sin(t * 7 + i);
    o.x = S.c.x + Math.cos(a + t * w * 2.2) * rr; o.z = S.c.z + Math.sin(a + t * w * 2.2) * rr; o.y = S.c.y + dy + Math.sin(t * w * 3 + a) * .18;
    const flap = .55 + .45 * Math.abs(Math.sin(t * 22 + i * 1.7));   // wings catching the light
    o.a = S.on ? flap : 0; o.s = .045 + k * .03; o.r = .86; o.g = .8; o.b = .68;
  }, { blend: THREE.NormalBlending, scale: 1 });
  S.pts.renderOrder = 7; scene.add(S.pts);
  // returns true while the swarm is on the lantern
  // reach: how far off a bright lantern draws them (the keen eye upgrade makes the lantern catch their eye from further)
  S.update = (dt, t, wick, bright, reach = 1) => {
    S.pts.userData.update(t);
    const dx = wick.x - S.c.x, dz = wick.z - S.c.z, d = Math.hypot(dx, dz), want = bright && d < 5.2 * reach && Math.hypot(wick.x - S.home.x, wick.z - S.home.z) < 9 * Math.sqrt(reach);
    S.chase += ((want ? 1 : 0) - S.chase) * Math.min(1, dt * 3);
    const tx = want ? wick.x : S.home.x, ty = want ? wick.y + 1.05 : S.home.y + 1.5, tz = want ? wick.z : S.home.z, sp = want ? 1.55 : 1.0;
    const ex = tx - S.c.x, ey = ty - S.c.y, ez = tz - S.c.z, e = Math.hypot(ex, ey, ez);
    if (e > .02) { const k = Math.min(e, sp * dt) / e; S.c.x += ex * k; S.c.y += ey * k; S.c.z += ez * k; }
    const on = want && d < .7; S.touch = on ? S.touch + dt : 0; return on;
  };
  return S;
}
