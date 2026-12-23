// The Snuffer: the night warden who walks the north quay putting lamps out. He sees far into lamplight, but in shadow
// only as far as your own lantern glows, so a dimmer lantern is harder to spot and closer to going out.
import * as THREE from 'three';
import { snufferFigure, underSwap } from './figure.js';

const FW = 48, FH = 56, COLS = 10, ROWS = 3, FOOT = 51, SPX = 1 / 25;
export const SEE_LIT = 5.6, CONE = .7;   // range into lamplight, half-angle of the view cone

function pixelTex(rows, pal) {
  const h = rows.length, w = rows[0].length, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } }));
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t;
}

// version two: the warden's "!" and "?" drawn as soft engraved glyphs
function glyph(ch, col) { const c = document.createElement('canvas'); c.width = 64; c.height = 104; const g = c.getContext('2d');
  g.font = '700 92px "IM Fell English SC", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 9; g.strokeStyle = '#1a0e14'; g.strokeText(ch, 32, 56); g.fillStyle = col; g.fillText(ch, 32, 56);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

export function makeSnuffer(tex, em, scene, opt) {
  // version two: a tall figurine in a ragged cloak and a pale mask, carrying the snuffer pole
  const F = snufferFigure(); underSwap(F); const sprite = F.squash;
  const root = F.root; scene.add(root);
  // the "!" when he spots you
  const bang = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyph('!', '#ff5a4a'), depthTest: false, fog: false, transparent: true }));
  bang.scale.set(.32, .64, 1); bang.position.y = 3.05; bang.visible = false; bang.renderOrder = 40; root.add(bang);
  // suspicion: a question mark that fills from the bottom before he really sees you
  const qm = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyph('?', '#ffd86a'), depthTest: false, fog: false, transparent: true }));
  qm.scale.set(.4, .64, 1); qm.position.y = 3.05; qm.visible = false; qm.renderOrder = 40; root.add(qm);
  // the view cone, drawn on the ground in a faint world-anchored dither
  const cu = { col: { value: new THREE.Color('#9fc4ff') }, a: { value: .22 }, rIn: { value: 2 }, t: { value: 0 } };
  const cone = new THREE.Mesh(new THREE.CircleGeometry(SEE_LIT, 24, -CONE, CONE * 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: cu, transparent: true, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vW; varying vec2 vL; void main(){ vL = position.xz; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW; varying vec2 vL; uniform vec3 col; uniform float a, rIn, t;
      float bayer(vec2 p){ int x = int(mod(p.x, 4.)), y = int(mod(p.y, 4.)); float B[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (B[y*4+x] + .5) / 16.; }
      void main(){ float r = length(vL); float k = (r < rIn ? 1. : .45) * (1. - smoothstep(${(SEE_LIT * .7).toFixed(2)}, ${SEE_LIT.toFixed(2)}, r));
        float ang = abs(atan(vL.y, vL.x)) / ${CONE.toFixed(3)}; float edge = 1. - smoothstep(.75, 1., ang);   /* version two: a soft wash of cold light, not a dither */
        float pulse = .85 + .15 * sin(r * 3. - t * 3.); gl_FragColor = vec4(col, a * k * edge * pulse * .9); }` }));
  cone.position.y = .04; cone.renderOrder = 4; scene.add(cone);
  const N = { root, sprite, cone, bang, qm, sus: 0, state: 'patrol', leg: 1, wait: 0, t: 0, fx: 1, fz: 0, flip: false, frame: -1, timer: 0, lastSeen: new THREE.Vector3(), speed: 1.2 };
  N.route = opt.route.map(([x, z]) => new THREE.Vector3(x, 0, z)); N.snuffs = opt.snuffs; N.waits = opt.waits || [2.6, .8];
  root.position.copy(N.route[0]);
  N.setFrame = () => { }; N.fig = F;
  N.setUnder = on => { F.setUnder(on); cone.visible = !on; };
  N.reset = () => { root.position.copy(N.route[0]); N.leg = 1; N.did = false; N.state = 'patrol'; N.wait = 1; bang.visible = false; N.sus = 0; };
  // ctx: { dt, wick(Vector3), seen(): boolean, walk(x,z): boolean, lampC, snuff(L), catchWick(), under }
  N.update = ctx => {
    const dt = ctx.dt, p = root.position; N.t += dt; cu.t.value = N.t;
    let mx = 0, mz = 0, sp = 0, snuffing = false;
    const toward = (q, s) => { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d < .05) return d; mx = dx / d; mz = dz / d; sp = s; return d; };
    const seen = ctx.seen();
    // in patrol and on the way back he only grows suspicious; a full meter (faster when you're close or lit) is a sighting
    const calm = N.state === 'patrol' || N.state === 'return' || N.state === 'search';
    if (calm) { if (seen) { const d = Math.hypot(ctx.wick.x - p.x, ctx.wick.z - p.z); N.sus += dt * (ctx.susRate || 1) * (1.4 + 2.6 / (d + .6)) * (N.state === 'search' ? 2 : 1); } else N.sus = Math.max(0, N.sus - dt * .45); }
    const sees = calm ? N.sus >= 1 : seen;
    if (calm && seen && N.sus > .15 && N.state !== 'search') { const dx = ctx.wick.x - p.x, dz = ctx.wick.z - p.z, d = Math.hypot(dx, dz) || 1; N.fx += (dx / d - N.fx) * Math.min(1, dt * 2); N.fz += (dz / d - N.fz) * Math.min(1, dt * 2); }
    if (N.state === 'patrol') {
      if (N.wait > 0) { N.wait -= dt; if (N.leg === 0) { N.fx = Math.cos(N.t * 1.3) > 0 ? 1 : -.2; N.fz = -.4 + .6 * Math.sin(N.t * .9); } }
      else {
        const q = N.route[N.leg], d = toward(q, N.speed);
        if (d < .1) { N.leg = 1 - N.leg; N.wait = N.waits[N.leg]; }
        const L = N.snuffs.find(L => L.on && !L.carried && Math.hypot(L.group.position.x - p.x, L.group.position.z - p.z) < 1.35);
        if (L) { N.state = 'snuff'; N.timer = 0; N.target = L; const dx = L.group.position.x - p.x, dz = L.group.position.z - p.z, dd = Math.hypot(dx, dz) || 1; N.fx = dx / dd; N.fz = dz / dd; sp = 0; }
      }
      if (sees) { N.state = 'alert'; N.timer = .55; N.sus = 0; ctx.spotted(); }
    } else if (N.state === 'snuff') {
      N.timer += dt; snuffing = true;
      if (N.timer > .7 && !N.did) { N.did = true; ctx.snuff(N.target, N); }
      if (N.timer > 1.5) { N.did = false; N.state = 'patrol'; N.wait = .3; }
    } else if (N.state === 'alert') {
      N.timer -= dt; const dx = ctx.wick.x - p.x, dz = ctx.wick.z - p.z, d = Math.hypot(dx, dz) || 1; N.fx = dx / d; N.fz = dz / d;
      if (N.timer <= 0) { N.state = 'chase'; N.timer = 0; N.lastSeen.copy(ctx.wick); }
    } else if (N.state === 'chase') {
      if (sees) { N.lastSeen.copy(ctx.wick); N.timer = 0; } else N.timer += dt;
      const d = toward(N.lastSeen, 2.5);
      if (sees && Math.hypot(ctx.wick.x - p.x, ctx.wick.z - p.z) < .75) { ctx.catchWick(); N.state = 'return'; N.wait = 1; }
      else if (N.timer > 1.6 || (d < .2 && !sees)) { N.state = 'search'; N.timer = 0; N.sus = .55; }
    } else if (N.state === 'search') {
      N.timer += dt; N.fx = Math.cos(N.t * 2.2); N.fz = Math.sin(N.t * 2.2) * .6;
      if (sees) { N.state = 'alert'; N.timer = .3; N.sus = 0; ctx.spotted(); }
      else if (N.timer > 2) N.state = 'return';
    } else if (N.state === 'return') {
      if (N.wait > 0) N.wait -= dt;
      else { const q = N.route[N.leg]; const d = toward(q, N.speed * 1.2); if (d < .15) { N.state = 'patrol'; N.wait = .4; } }
      if (sees && N.wait <= 0) { N.state = 'alert'; N.timer = .4; N.sus = 0; ctx.spotted(); }
    }
    if (sp > 0) {
      const nx = p.x + mx * sp * dt, nz = p.z + mz * sp * dt;
      if (opt.walk(nx, p.z)) p.x = nx; if (opt.walk(p.x, nz)) p.z = nz;
      N.fx = mx; N.fz = mz;
    }
    // version two: the figurine's own walk, and the pole raised to the lamp while snuffing
    N.step = F.animate(N.fx, N.fz, sp, dt, { snuff: snuffing ? Math.min(1, N.timer / .45) * (N.timer > 1.15 ? Math.max(0, 1 - (N.timer - 1.15) / .35) : 1) : 0, alert: N.state === 'alert' || N.state === 'chase' });
    qm.visible = N.sus > .05 && (N.state === 'patrol' || N.state === 'return' || N.state === 'search'); if (qm.visible) { const k = Math.min(1, N.sus); qm.scale.set(.4 * (.6 + .4 * k), .64 * (.6 + .4 * k), 1); qm.material.opacity = .35 + .65 * k; }
    bang.visible = N.state === 'alert' || N.state === 'chase'; bang.material.opacity = .6 + .4 * Math.sin(N.t * 20);
    cone.position.set(p.x, .04, p.z); cone.rotation.y = Math.atan2(-N.fz, N.fx);
    const hot = N.state === 'alert' || N.state === 'chase';
    cu.col.value.set(hot ? '#ff6a5a' : '#9fc4ff'); cu.a.value = hot ? .28 : .1; cu.rIn.value = ctx.darkRange;
  };
  N.setFrame(0, 0, false);
  return N;
}

// can the warden see Wick? (pure geometry; main decides light and line of sight)
export function inCone(N, q, range) {
  const p = N.root.position, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
  if (d > range) return false; if (d < .6) return true;
  const fl = Math.hypot(N.fx, N.fz) || 1; return (dx * N.fx + dz * N.fz) / (d * fl) > Math.cos(CONE);
}
