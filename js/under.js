// The underside: the same town printed in two inks. Lamp shadows are paper ground you can walk on; everything lamplight
// touches falls away into ink. Patterns are computed from world position, so the dither sticks to surfaces and never crawls.
import * as THREE from 'three';

export const INK = new THREE.Color('#2e1a2e'), PAPER = new THREE.Color('#efe0bf');   // version two: deep plum ink on warm parchment
const BAYER = `float bayer(vec2 p){ int x = int(mod(p.x, 4.)), y = int(mod(p.y, 4.)); float B[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (B[y*4+x] + .5) / 16.; }`;

function staticMat(grid, map) {
  const u = Object.assign(grid.uniforms, { uInk: { value: INK }, uPaper: { value: PAPER }, uT: { value: 0 }, uMap: { value: map || null } });
  return new THREE.ShaderMaterial({
    uniforms: u, side: THREE.DoubleSide, defines: Object.assign(map ? { AMAP: 1 } : {}, window.__dbg ? { DBG: 1 } : {}),
    vertexShader: `varying vec3 vW, vN; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW, vN; varying vec2 vUv; uniform sampler2D uGrid, uMap; uniform vec2 uGMin, uGSize; uniform vec3 uInk, uPaper; uniform float uT;
      ${BAYER}
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      // an engraved line every unit of x, w = its width as a share of the spacing, anti-aliased
      float hline(float x, float w){ float d = abs(fract(x) - .5); float fw = fwidth(x) * .75 + 1e-4; return 1. - smoothstep(w * .5 - fw, w * .5 + fw, d); }
      void main(){
        #ifdef AMAP
        if (texture2D(uMap, vUv).a < .5) discard;
        #endif
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        float on = 0.;
        // version two: an etching. Anti-aliased engraved lines instead of pixel dither; the walkable shadows get an inked edge.
        if (abs(n.y) > .55) {
          vec2 c = floor(vW.xz * 12.);
          vec4 g = texture2D(uGrid, (c / 12. + .5 / 12. - uGMin) / uGSize);
          float surf = g.b > .5 ? -.6 : 0.;
          vec2 q = vW.xz * 12. - .5, qi = floor(q), qf = fract(q);
          float r00 = texture2D(uGrid, ((qi + .5) / 12. - uGMin) / uGSize).r, r10 = texture2D(uGrid, ((qi + vec2(1.5, .5)) / 12. - uGMin) / uGSize).r,
                r01 = texture2D(uGrid, ((qi + vec2(.5, 1.5)) / 12. - uGMin) / uGSize).r, r11 = texture2D(uGrid, ((qi + 1.5) / 12. - uGMin) / uGSize).r;
          float sf = mix(mix(step(.5, r00), step(.5, r10), qf.x), mix(step(.5, r01), step(.5, r11), qf.x), qf.y);   // smooth shadow field, .5 at the edge
          if (vW.y > surf + .12) {                     // tops of things: ink with a fine diagonal paper hatch
            on = hline(vW.x * 9. + vW.z * 9., .22) * .9;
          } else if (g.r > .5) {                       // lamp shadow: parchment ground with a faint grain, inked at its edge
            float grain = noise(vW.xz * 40.); on = 1. - smoothstep(.78, .95, grain) * .55;
            on *= .82 + .18 * hline(vW.x * 4. - vW.z * 2., .9);
            on *= smoothstep(.5, .62, sf);
          } else if (g.r > .15) {                      // the other glass's shadow: a paper lattice, there if you change glass
            on = max(hline(vW.x * 7. + vW.z * 7., .14), hline(vW.x * 7. - vW.z * 7., .14)) * .85;
          } else if (g.b > .5) {                       // water in the light: ink, slow paper ripples
            float w = sin(vW.x * 1.6 + uT * 1.1 + sin(vW.z * 2.7 + uT * .7) * 1.4);
            on = hline(vW.z * 7. + sin(vW.x * 2. + uT) * .3, .18) * smoothstep(.3, .8, w);
          } else {                                     // lit ground falls away: ink, with a faint cross-hatch where light is strong
            float gl = clamp((g.g - .7) * 2.5, 0., 1.);
            on = hline(vW.x * 10. + vW.z * 10., .12) * gl * .7;
          }
        } else {                                       // walls and faces: ink, engraved with paper lines that thin with height
          vec2 p = abs(n.x) > abs(n.z) ? vW.zy : vW.xy;
          float fade = clamp(1. - vW.y / 7., .15, 1.);
          on = hline(p.y * 11. + noise(p * 3.) * .25, .3 * fade) * .9;
          on = max(on, hline(p.x * 2.2 + floor(p.y * 3.) * .5, .05) * fade * .6);   // block joints
        }
        gl_FragColor = vec4(mix(uInk, uPaper, on), 1.);
        #ifdef DBG
        vec2 c2 = floor(vW.xz * 12.); vec4 g2 = texture2D(uGrid, (c2 / 12. + .5 / 12. - uGMin) / uGSize);
        gl_FragColor = vec4(g2.r, g2.g, g2.b, 1.) * .8 + vec4(abs(n.y) > .55 ? 0. : .5) + vec4(vW.y > .12 ? .3 : 0., 0., 0., 0.);
        #endif
      }`,
  });
}

export function spriteUnderMat(map, em, texel) {
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uEm: { value: em }, uInk: { value: INK }, uPaper: { value: PAPER }, uTx: { value: texel } },
    side: THREE.DoubleSide, clipping: true,
    vertexShader: `#include <clipping_planes_pars_vertex>
      varying vec2 vUv; void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mvPosition;
      #include <clipping_planes_vertex>
      }`,
    fragmentShader: `#include <clipping_planes_pars_fragment>
      varying vec2 vUv; uniform sampler2D uMap, uEm; uniform vec3 uInk, uPaper; uniform vec2 uTx;
      void main(){
        #include <clipping_planes_fragment>
        float a = texture2D(uMap, vUv).a;
        if (a < .5) {   // a paper outline so Wick reads against the ink void
          float m = max(max(texture2D(uMap, vUv + vec2(uTx.x, 0.)).a, texture2D(uMap, vUv - vec2(uTx.x, 0.)).a), max(texture2D(uMap, vUv + vec2(0., uTx.y)).a, texture2D(uMap, vUv - vec2(0., uTx.y)).a));
          if (m < .5) discard; gl_FragColor = vec4(uPaper, 1.); return; }
        float e = texture2D(uEm, vUv).a; vec3 c = texture2D(uMap, vUv).rgb;
        float l = dot(c, vec3(.2126, .7152, .0722));
        gl_FragColor = vec4(e > .5 || l > .5 ? uPaper : uInk, 1.);
      }`,
  });
}

// black suns: lit lamps seen from below
function sunTex() {
  const S = 64, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const ink = '#' + INK.getHexString(), paper = '#' + PAPER.getHexString();
  const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x + .5 - S / 2, y + .5 - S / 2), a = Math.atan2(y - S / 2, x - S / 2);
    let col = null;
    if (d < 9) col = ink; else if (d < 11) col = paper; else if (d < 13) col = ink;
    else if (d < 30) { const ray = Math.abs(Math.sin(a * 6)) > .86; const th = (B[(y & 3) * 4 + (x & 3)] + .5) / 16; if (ray && th < (1 - (d - 13) / 17) * .9) col = paper; }
    if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
  }
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Underside {
  constructor(W, keep) {
    this.W = W; this.on = false; this.keep = keep; this.cache = new Map();
    this.base = staticMat(W.grid);
    const st = sunTex(); this.suns = {};
    for (const id of ['A', 'B', 'C', 'G']) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, transparent: true, alphaTest: .5, depthTest: false, fog: false })); s.scale.set(1.6, 1.6, 1); s.visible = false; s.renderOrder = 20; W.scene.add(s); this.suns[id] = s; keep.add(s); }
  }
  matFor(m) {
    if (m.map && m.alphaTest > 0) { if (!this.cache.has(m.map)) this.cache.set(m.map, staticMat(this.W.grid, m.map)); return this.cache.get(m.map); }
    return this.base;
  }
  enter() {
    if (this.on) return; this.on = true; const S = this.W.scene, hide = new Set(this.W.under.hide);
    this.saved = []; this.hidden = [];
    S.traverse(o => {
      if (this.keep.has(o) || o === S) return;
      if (hide.has(o) || o.isSprite || o.isPoints || o.isLine || o.isLight) { if (o.visible && !o.isLight) { this.hidden.push(o); o.visible = false; } return; }
      if (o.isMesh) {
        if (o.material.isMeshBasicMaterial && o.material.blending === THREE.AdditiveBlending) { if (o.visible) { this.hidden.push(o); o.visible = false; } return; }
        if (o.material.isMeshBasicMaterial && o.material.transparent && !o.material.map) { if (o.visible) { this.hidden.push(o); o.visible = false; } return; }  // markers
        if (o.userData.flameish) { if (o.visible) { this.hidden.push(o); o.visible = false; } return; }
        this.saved.push([o, o.material]);
        o.material = Array.isArray(o.material) ? o.material.map(m => this.matFor(m)) : this.matFor(o.material);
      }
    });
    S.background = INK.clone(); this.prevFog = S.fog; S.fog = null;
    for (const id in this.suns) { const L = this.W.lamps[id], s = this.suns[id]; s.visible = L.on; s.position.copy(L.light.position); }
  }
  exit() {
    if (!this.on) return; this.on = false;
    for (const [o, m] of this.saved) o.material = m; for (const o of this.hidden) o.visible = true;
    const S = this.W.scene; S.background = null; S.fog = this.prevFog;
    for (const id in this.suns) this.suns[id].visible = false;
  }
  update(t) { this.base.uniforms.uT.value = t; for (const m of this.cache.values()) m.uniforms.uT.value = t; }
}
