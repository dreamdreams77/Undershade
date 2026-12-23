// Wick, version two: a small painted figurine (js/figure.js) in a rose cape with the last lit lantern.
// Keeps the old sprite interface (root, sprite, lamp, mat, animate, setUnder, setSink) so the game code is unchanged.
import * as THREE from 'three';
import { wickFigure, underSwap } from './figure.js';

export function makeWick() {
  const clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const F = wickFigure(clip); underSwap(F);
  const root = F.root, sprite = F.squash;
  // the lantern glass doubles as the "sprite material": the game dims it as the oil runs low and tints it for rose glass
  const mat = F.R.lan.glass.material; mat.emissive.set('#ffd9a0'); sprite.material = mat;
  // seen through walls: a faint rose silhouette drawn only where something stands in front of Wick
  // (pulled 0.9 m toward the camera before the depth test, so the figurine's own folds never trigger it)
  const ghostM = new THREE.ShaderMaterial({ uniforms: { col: { value: new THREE.Color('#ff5a86') } }, transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth, clipping: true, clippingPlanes: [clip],
    vertexShader: `#include <clipping_planes_pars_vertex>
      void main(){ vec4 mvPosition = modelViewMatrix * vec4(position, 1.); mvPosition.z += .9; gl_Position = projectionMatrix * mvPosition;
      #include <clipping_planes_vertex>
      }`,
    fragmentShader: `#include <clipping_planes_pars_fragment>
      uniform vec3 col; void main(){
      #include <clipping_planes_fragment>
      gl_FragColor = vec4(col, .45); }` });
  const ghosts = [];
  for (const me of [...F.meshes]) { const g = new THREE.Mesh(me.geometry, ghostM); g.renderOrder = 30; g.castShadow = false; me.add(g); ghosts.push(g); }
  // the lantern Wick carries: a small warm light that never counts for shadows
  const lamp = new THREE.PointLight('#ffb466', 2.2, 3.4, 1.7); lamp.position.set(0, 0, .12); F.R.lan.g.add(lamp);
  const W = { root, sprite, lamp, clip, mat, fig: F, dir: 'down', sink: 0 };
  W.animate = (vx, vz, dt) => F.animate(vx, vz, dt);
  W.setUnder = on => { F.setUnder(on); lamp.visible = !on; for (const g of ghosts) g.visible = !on; };
  // sink amount 0..1: the figure slides down through the ground plane (clipped at the surface)
  W.setSink = (k, surf = 0) => { W.sink = k; F.body.position.y = -k * 2.3; clip.constant = -surf; };
  W.setFrame = () => { };
  return W;
}
