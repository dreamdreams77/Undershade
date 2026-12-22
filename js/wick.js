// Wick: an Ember art sprite (48x56 frames, drawn by tools/wick.py with EmberCrown's toolkit) on a lit, shadow-casting billboard.
// Frames animate at 8 per second while the camera, lights and particles run at full rate.
import * as THREE from 'three';
import { spriteUnderMat } from './under.js';

const FW = 48, FH = 56, COLS = 8, ROWS = 3, FOOT = 51, SPX = 1 / 27;

export function makeWick(tex, em) {
  for (const t of [tex, em]) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; }
  const w = FW * SPX, h = FH * SPX;
  const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2 - (FH - FOOT) * SPX, 0);
  const clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const m = new THREE.MeshLambertMaterial({ map: tex, emissiveMap: em, emissive: new THREE.Color('#ffd9a0'), emissiveIntensity: 2.4, alphaTest: .5, side: THREE.DoubleSide, clippingPlanes: [clip] });
  m.onBeforeCompile = s => {   // a little self-light so the sprite never drops to black when backlit
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .07;');
  };
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: .5, side: THREE.DoubleSide, clippingPlanes: [clip] });
  const dist = new THREE.MeshDistanceMaterial({ map: tex, alphaTest: .5, side: THREE.DoubleSide, clippingPlanes: [clip] });
  const sprite = new THREE.Mesh(geo, m); sprite.castShadow = true; sprite.customDepthMaterial = depth; sprite.customDistanceMaterial = dist;
  sprite.rotation.x = -.38; sprite.scale.y = 1.08;   // leaned back toward the high camera so the figure is not squashed
  // seen through walls: a faint rose silhouette drawn only where something stands in front of Wick
  const ghost = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, color: '#ff5a86', alphaTest: .5, transparent: true, opacity: .5, depthWrite: false, depthFunc: THREE.GreaterDepth, side: THREE.DoubleSide, fog: false, clippingPlanes: [clip] }));
  ghost.renderOrder = 30; ghost.castShadow = false; sprite.add(ghost);
  const root = new THREE.Group(); root.add(sprite);
  const under = spriteUnderMat(tex, em, new THREE.Vector2(1 / (FW * COLS), 1 / (FH * ROWS))); under.clippingPlanes = [clip];
  // the lantern Wick carries: a small warm light that never counts for shadows
  const lamp = new THREE.PointLight('#ffb466', 2.2, 3.4, 1.7); lamp.position.set(.3, .75, .35); root.add(lamp);
  const uv = geo.attributes.uv;
  const W = { root, sprite, lamp, clip, mat: m, dir: 'down', flip: false, frame: 0, t: 0, blink: 3, sink: 0 };
  W.setFrame = (col, row, flip) => {
    const e = .0004, u0 = col / COLS + e, u1 = (col + 1) / COLS - e, v1 = 1 - row / ROWS - e, v0 = 1 - (row + 1) / ROWS + e;
    const a = flip ? u1 : u0, b = flip ? u0 : u1;
    uv.setXY(0, a, v1); uv.setXY(1, b, v1); uv.setXY(2, a, v0); uv.setXY(3, b, v0); uv.needsUpdate = true;
  };
  // move: world-space velocity (x, z); dt seconds
  W.animate = (vx, vz, dt) => {
    const sp = Math.hypot(vx, vz);
    if (sp > .05) { if (Math.abs(vx) > Math.abs(vz) * 1.1) { W.dir = 'side'; W.flip = vx > 0; } else W.dir = vz > 0 ? 'down' : 'up'; }
    const row = W.dir === 'down' ? 0 : W.dir === 'up' ? 1 : 2;
    W.t += dt; W.blink -= dt;
    let col;
    if (sp > .05) { col = 2 + (Math.floor(W.t * 8 * Math.min(1.3, sp / 2.6 + .4)) % 6); }
    else { col = W.blink < .12 ? 1 : 0; if (W.blink < 0) W.blink = 2.5 + Math.random() * 3; }
    const stepped = col !== W.frame && (col === 3 || col === 6);
    if (col !== W.frame || row !== W._row || W.flip !== W._flip) { W.setFrame(col, row, W.flip); W.frame = col; W._row = row; W._flip = W.flip; }
    return stepped;
  };
  W.setUnder = on => { sprite.material = on ? under : m; lamp.visible = !on; ghost.visible = !on; };
  // sink amount 0..1: the sprite slides down through the ground plane (clipped at the surface)
  W.setSink = (k, surf = root.position.y) => { W.sink = k; sprite.position.y = -k * 2.1; clip.constant = -surf; };
  W.setFrame(0, 0, false);
  return W;
}
