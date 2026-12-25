// The Snuffer: the night warden who walks the north quay putting lamps out. He sees far into lamplight, but in shadow
// only as far as your own lantern glows, so a dimmer lantern is harder to spot and closer to going out.
import * as THREE from 'three';
import { spriteUnderMat } from './under.js';

const FW = 48, FH = 56, COLS = 10, ROWS = 3, FOOT = 51, SPX = 1 / 25;
export const SEE_LIT = 5.6, CONE = .7;   // range into lamplight, half-angle of the view cone

function pixelTex(rows, pal) {
  const h = rows.length, w = rows[0].length, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } }));
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function makeSnuffer(tex, em, scene, opt) {
  for (const t of [tex, em]) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; }
  const w = FW * SPX, h = FH * SPX, geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2 - (FH - FOOT) * SPX, 0);
  const m = new THREE.MeshLambertMaterial({ map: tex, emissiveMap: em, emissive: new THREE.Color('#d8f6ff'), emissiveIntensity: 3, alphaTest: .5, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .16;'); };
  const sprite = new THREE.Mesh(geo, m); sprite.castShadow = true; sprite.rotation.x = -.38; sprite.scale.y = 1.08;
  sprite.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: .5, side: THREE.DoubleSide });
  sprite.customDistanceMaterial = new THREE.MeshDistanceMaterial({ map: tex, alphaTest: .5, side: THREE.DoubleSide });
  const umat = spriteUnderMat(tex, em, new THREE.Vector2(1 / (FW * COLS), 1 / (FH * ROWS)));
  const root = new THREE.Group(); root.add(sprite); scene.add(root);
  // the Lantern Warden carries his pale lamp high on a pole (the lamp itself is a world lamp that main.js keeps at the pole's top)
  let pole = null; if (opt.lantern) { pole = new THREE.Mesh(new THREE.BoxGeometry(.06, 1.95, .06).translate(0, .975, 0), new THREE.MeshLambertMaterial({ color: '#2a2228' })); pole.position.set(.22, .8, -.36); pole.castShadow = true; root.add(pole); }
  // the "!" when he spots you
  const bang = new THREE.Sprite(new THREE.SpriteMaterial({ map: pixelTex(['.rr.', '.rr.', '.rr.', '.rr.', '.rr.', '....', '.rr.', '.rr.'], { r: '#ff5a4a' }), depthTest: false, fog: false, transparent: true }));
  bang.scale.set(.32, .64, 1); bang.position.y = 2.6; bang.visible = false; bang.renderOrder = 40; root.add(bang);
  // suspicion: a question mark that fills from the bottom before he really sees you
  const qm = new THREE.Sprite(new THREE.SpriteMaterial({ map: pixelTex(['.yyy.', 'y...y', '....y', '...y.', '..y..', '..y..', '.....', '..y..'], { y: '#ffd86a' }), depthTest: false, fog: false, transparent: true }));
  qm.scale.set(.4, .64, 1); qm.position.y = 2.6; qm.visible = false; qm.renderOrder = 40; root.add(qm);
  // the view cone, drawn on the ground in a faint world-anchored dither
  const cu = { col: { value: new THREE.Color('#9fc4ff') }, a: { value: .22 }, rIn: { value: 2 }, t: { value: 0 } };
  const cone = new THREE.Mesh(new THREE.CircleGeometry(SEE_LIT, 24, -CONE, CONE * 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: cu, transparent: true, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vW; varying vec2 vL; void main(){ vL = position.xz; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW; varying vec2 vL; uniform vec3 col; uniform float a, rIn, t;
      float bayer(vec2 p){ int x = int(mod(p.x, 4.)), y = int(mod(p.y, 4.)); float B[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (B[y*4+x] + .5) / 16.; }
      void main(){ float r = length(vL); float k = (r < rIn ? 1. : .45) * (1. - smoothstep(${(SEE_LIT * .7).toFixed(2)}, ${SEE_LIT.toFixed(2)}, r));
        vec2 c = floor(vW.xz * 12.); float on = step(bayer(c), k * .34 + .05 * sin(r * 3. - t * 4.));
        if (on < .5) discard; gl_FragColor = vec4(col, a); }` }));
  cone.position.y = .04; cone.renderOrder = 4; scene.add(cone);
  const N = { root, sprite, cone, bang, qm, sus: 0, state: 'patrol', leg: 1, wait: 0, t: 0, fx: 1, fz: 0, flip: false, frame: -1, timer: 0, lastSeen: new THREE.Vector3(), speed: 1.2,
    // smarter Snuffers: the lamps (and warden's candles) he keeps dark, what he last saw of each, and where he is going to look
    watch: [], known: new Map(), notice: 0, noticeL: null, goal: new THREE.Vector3(), goalL: null, spots: [], spotT: 0, stuckT: 0, after: null };
  N.route = opt.route.map(([x, z]) => new THREE.Vector3(x, opt.y ?? 0, z)); N.snuffs = opt.snuffs; N.waits = opt.waits || [2.6, .8];
  root.position.copy(N.route[0]);
  const uv = geo.attributes.uv; N.walk = opt.walk; N.pole = pole;
  N.setFrame = (col, row, flip) => {
    const e = .0004, u0 = col / COLS + e, u1 = (col + 1) / COLS - e, v1 = 1 - row / ROWS - e, v0 = 1 - (row + 1) / ROWS + e, a = flip ? u1 : u0, b = flip ? u0 : u1;
    uv.setXY(0, a, v1); uv.setXY(1, b, v1); uv.setXY(2, a, v0); uv.setXY(3, b, v0); uv.needsUpdate = true;
  };
  N.setUnder = on => { sprite.material = on ? umat : m; cone.visible = !on; if (pole) pole.visible = !on; };
  N.reset = () => { root.position.copy(N.route[0]); N.leg = 1; N.did = false; N.state = 'patrol'; N.wait = 1; bang.visible = false; N.sus = 0; N.notice = 0; N.noticeL = null; N.goalL = null; N.spots = []; N.known.clear(); };
  // go and look at a point (a relit lamp, or a splash he heard); lamp is the lamp to put out when he gets there, if any
  N.check = (x, z, lamp) => { N.state = 'investigate'; N.goal.set(x, N.route[0].y, z); N.goalL = lamp || null; N.timer = 0; N.stuckT = 0; N.notice = 0; N.noticeL = null; N.wait = 0; N.lastP = root.position.clone(); };
  // a sound he heard: only a Snuffer going about his round turns to look
  N.hear = (x, z) => { if ((N.state === 'patrol' || N.state === 'return' || N.state === 'search') && Math.hypot(x - root.position.x, z - root.position.z) < 7) { N.check(x, z, null); return true; } return false; };
  // ctx: { dt, wick(Vector3), seen(): boolean, walk(x,z): boolean, lampC, snuff(L), catchWick(), under }
  N.update = ctx => {
    const dt = ctx.dt, p = root.position; N.t += dt; cu.t.value = N.t;
    let mx = 0, mz = 0, sp = 0, snuffing = false;
    const toward = (q, s) => { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d < .05) return d; mx = dx / d; mz = dz / d; sp = s; return d; };
    const seen = ctx.seen();
    // in patrol and on the way back he only grows suspicious; a full meter (faster when you're close or lit) is a sighting
    const calm = N.state === 'patrol' || N.state === 'return' || N.state === 'search' || N.state === 'investigate';
    if (calm) { if (seen) { const d = Math.hypot(ctx.wick.x - p.x, ctx.wick.z - p.z); N.sus += dt * (ctx.susRate || 1) * (1.4 + 2.6 / (d + .6)) * (N.state === 'search' ? 2 : N.state === 'investigate' ? 1.5 : 1); } else N.sus = Math.max(0, N.sus - dt * .45); }
    // noticing a lamp: on his round he looks at the lamps he keeps dark. One that burns when he last saw it dark (or never saw it)
    // makes him stop and stare for a moment, then come to put it out and search the shadows nearby
    if ((N.state === 'patrol' || N.state === 'return' || N.state === 'search') && ctx.lampSeen) {
      let saw = null;
      for (const L of N.watch) { if (L.carried) continue; const vis = ctx.lampSeen(N, L); if (!vis) continue; if (!L.on) { N.known.set(L, false); continue; } if (N.known.get(L) !== true) { saw = L; break; } }
      if (saw) { if (N.noticeL !== saw) { N.noticeL = saw; N.notice = 0; } N.notice += dt / (ctx.noticeT || 1);
        const lp = saw.group ? saw.group.position : saw.at, dx = lp.x - p.x, dz = lp.z - p.z, dd = Math.hypot(dx, dz) || 1; N.fx += (dx / dd - N.fx) * Math.min(1, dt * 3); N.fz += (dz / dd - N.fz) * Math.min(1, dt * 3);
        if (N.notice >= 1) { N.known.set(saw, true); N.check(lp.x, lp.z, saw); ctx.noticed && ctx.noticed(N, saw); } }
      else N.notice = Math.max(0, N.notice - dt);
    }
    const sees = calm ? N.sus >= 1 : seen;
    if (calm && seen && N.sus > .15 && N.state !== 'search') { const dx = ctx.wick.x - p.x, dz = ctx.wick.z - p.z, d = Math.hypot(dx, dz) || 1; N.fx += (dx / d - N.fx) * Math.min(1, dt * 2); N.fz += (dz / d - N.fz) * Math.min(1, dt * 2); }
    if (N.state === 'patrol') {
      if (N.wait > 0) { N.wait -= dt; if (N.leg === 0) { N.fx = Math.cos(N.t * 1.3) > 0 ? 1 : -.2; N.fz = -.4 + .6 * Math.sin(N.t * .9); } }
      else {
        const q = N.route[N.leg], d = toward(q, N.speed);
        if (d < .1) { N.leg = 1 - N.leg; N.wait = N.waits[N.leg]; }
        const L = N.watch.find(L => L.on && !L.carried && Math.hypot(L.group.position.x - p.x, L.group.position.z - p.z) < 1.35);
        if (L) { N.state = 'snuff'; N.timer = 0; N.target = L; N.after = null; const dx = L.group.position.x - p.x, dz = L.group.position.z - p.z, dd = Math.hypot(dx, dz) || 1; N.fx = dx / dd; N.fz = dz / dd; sp = 0; }
      }
      if (sees) { N.state = 'alert'; N.timer = .55; N.sus = 0; ctx.spotted(); }
    } else if (N.state === 'snuff') {
      N.timer += dt; snuffing = true;
      if (N.timer > .7 && !N.did) { N.did = true; ctx.snuff(N.target, N); N.known.set(N.target, false); }
      if (N.timer > 1.5) { N.did = false; if (N.after === 'search') { N.after = null; const lp = N.target.group ? N.target.group.position : N.target.at; N.spots = ctx.spots ? ctx.spots(N, lp.x, lp.z) : []; N.state = 'search'; N.timer = 0; N.spotT = 0; } else { N.state = 'patrol'; N.wait = .3; } }
    } else if (N.state === 'alert') {
      N.timer -= dt; const dx = ctx.wick.x - p.x, dz = ctx.wick.z - p.z, d = Math.hypot(dx, dz) || 1; N.fx = dx / d; N.fz = dz / d;
      if (N.timer <= 0) { N.state = 'chase'; N.timer = 0; N.lastSeen.copy(ctx.wick); }
    } else if (N.state === 'chase') {
      if (sees) { N.lastSeen.copy(ctx.wick); N.timer = 0; } else N.timer += dt;
      const d = toward(N.lastSeen, 2.5);
      if (sees && Math.hypot(ctx.wick.x - p.x, ctx.wick.z - p.z) < .75) { ctx.catchWick(); N.state = 'return'; N.wait = 1; }
      else if (N.timer > 1.6 || (d < .2 && !sees)) { N.state = 'search'; N.timer = 0; N.sus = .55; N.spots = ctx.spots ? ctx.spots(N, N.lastSeen.x, N.lastSeen.z) : []; N.spotT = 0; }
    } else if (N.state === 'investigate') {
      // walking over to look: quicker than his round. At the lamp he puts it out, then searches the shadows round about
      N.timer += dt; const L = N.goalL, lp = L ? (L.group ? L.group.position : L.at) : N.goal;
      const d = toward(lp, ctx.hurry || 1.7), reach = L ? Math.hypot(lp.x - p.x, lp.z - p.z) < 1.35 : d < .3;
      N.stuckT += dt; if (N.stuckT > .8) { const moved = N.lastP ? Math.hypot(p.x - N.lastP.x, p.z - N.lastP.z) : 1; N.stuckT = 0; N.lastP = p.clone(); if (moved < .05) N.timer = 99; }
      if (reach && L && L.on && !L.carried) { N.state = 'snuff'; N.timer = 0; N.target = L; N.after = 'search'; N.did = false; const dx = lp.x - p.x, dz = lp.z - p.z, dd = Math.hypot(dx, dz) || 1; N.fx = dx / dd; N.fz = dz / dd; sp = 0; }
      else if (reach || N.timer > 14) { N.state = 'search'; N.timer = 0; N.spotT = 0; N.spots = ctx.spots ? ctx.spots(N, lp.x, lp.z) : []; sp = 0; }   // got there (or can't get closer): look around
      if (sees) { N.state = 'alert'; N.timer = .4; N.sus = 0; ctx.spotted(); }
    } else if (N.state === 'search') {
      N.timer += dt;
      if (N.spots.length) {   // walk to each shadow nearby and look about
        const q = N.spots[0], d = toward(q, 1.3); N.spotT += dt;
        if (d < .2 || N.spotT > 4) { sp = 0; N.fx = Math.cos(N.t * 2.2); N.fz = Math.sin(N.t * 2.2) * .6; if (d < .2 && N.lookT === undefined) N.lookT = 1.1; if (N.lookT !== undefined) N.lookT -= dt; if (N.spotT > 4 || N.lookT <= 0) { N.spots.shift(); N.spotT = 0; N.lookT = undefined; } }
      } else { N.fx = Math.cos(N.t * 2.2); N.fz = Math.sin(N.t * 2.2) * .6; }
      if (sees) { N.state = 'alert'; N.timer = .3; N.sus = 0; N.spots = []; ctx.spotted(); }
      else if (!N.spots.length && N.timer > 2 || N.timer > 12) { N.state = 'return'; N.spots = []; }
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
    // animation: 6 frames a second
    const row = Math.abs(N.fx) > Math.abs(N.fz) * 1.1 ? 2 : N.fz > 0 ? 0 : 1; if (row === 2) N.flip = N.fx > 0;
    let col = sp > 0 ? 2 + (Math.floor(N.t * (sp > 2 ? 9 : 6)) % 6) : 0; if (snuffing) col = N.timer > .45 ? 9 : 8;
    if (col !== N.frame || row !== N._row || N.flip !== N._flip) { N.setFrame(col, row, N.flip); N.frame = col; N._row = row; N._flip = N.flip; }
    const curious = N.state === 'investigate' || (N.state === 'search' && N.spots.length) ? 1 : N.notice;   // the "?" also shows while he is coming to look
    qm.visible = (N.sus > .05 || curious > .05) && (N.state === 'patrol' || N.state === 'return' || N.state === 'search' || N.state === 'investigate'); if (qm.visible) { const k = Math.min(1, Math.max(N.sus, curious)); qm.scale.set(.4 * (.6 + .4 * k), .64 * (.6 + .4 * k), 1); qm.material.opacity = .35 + .65 * k; }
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
