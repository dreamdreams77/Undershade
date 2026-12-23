// Finishing chain, adapted from Lemo-Opuscar's core/three/post.js and the hd-2d tilt-shift copy (MIT, Copyright (c) 2026 Lemomo (LemoLab)).
// scene → MSAA + depth → physical depth of field with a tilt-shift band → bloom → grade/vignette → tone map → final (ink wipe, two-ink quantise)
// Changes for Undershade: tap count is a define (phones use fewer), passes can be resized, and a last pass in display space
// draws the dithered ink wipe and snaps the underside to exactly two inks.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const cocShader = {
  uniforms: { tColor: { value: null }, tDepth: { value: null }, focus: { value: .3 }, aper: { value: 4 }, maxCoc: { value: 18 }, near: { value: .01 }, far: { value: 50 }, tiltAmt: { value: 0 }, tiltC: { value: .5 }, tiltW: { value: .1 }, tiltF: { value: .3 } },
  vertexShader: VS,
  fragmentShader: `
    #include <packing>
    varying vec2 vUv; uniform sampler2D tColor, tDepth; uniform float focus, aper, maxCoc, near, far, tiltAmt, tiltC, tiltW, tiltF;
    void main(){
      float d = texture2D(tDepth, vUv).x;
      float z = -perspectiveDepthToViewZ(d, near, far);
      float c = clamp(aper * (1.0/focus - 1.0/z), -maxCoc, maxCoc);
      // tilt-shift: outside the sharp band, blur grows with distance from it; above = background, below = foreground
      float dy = vUv.y - tiltC, tc = min(maxCoc, tiltAmt * smoothstep(tiltW, tiltW + tiltF, abs(dy)));
      if (tc > abs(c)) c = dy > 0. ? tc : -tc;
      gl_FragColor = vec4(texture2D(tColor, vUv).rgb, c);
    }`
};
const gatherShader = taps => ({
  uniforms: { tIn: { value: null }, res: { value: new THREE.Vector2(1920, 1080) }, maxCoc: { value: 18 } },
  vertexShader: VS,
  fragmentShader: `
    varying vec2 vUv; uniform sampler2D tIn; uniform vec2 res; uniform float maxCoc;
    void main(){
      vec4 c0 = texture2D(tIn, vUv); float a0 = abs(c0.a);
      if (maxCoc < .5 || a0 < .35) { gl_FragColor = vec4(c0.rgb, 1.); return; }
      vec3 acc = c0.rgb / (a0*a0 + 1.); float wsum = 1. / (a0*a0 + 1.);
      const int N = ${taps};
      float R = min(maxCoc, a0 * 1.6 + 2.);
      for (int i = 0; i < N; i++) {
        float r = R * sqrt((float(i) + .5) / float(N));
        float th = float(i) * 2.39996;
        vec2 off = vec2(cos(th), sin(th)) * r / res;
        vec4 s = texture2D(tIn, vUv + off);
        float sa = abs(s.a);
        if (s.a > c0.a) sa = min(sa, max(a0, 0.));
        float w = smoothstep(r - 1.5, r + .5, sa) / (sa*sa + 1.);
        acc += s.rgb * w; wsum += w;
      }
      gl_FragColor = vec4(acc / wsum, 1.);
    }`
});

class DofScenePass extends Pass {
  constructor(scene, camera, w, h, o = {}) {
    super(); this.scene = scene; this.camera = camera; this.needsSwap = true;
    this.rt = new THREE.WebGLRenderTarget(w, h, { samples: o.msaa ?? 4, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(w, h, THREE.FloatType) });
    this.rtC = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType });
    this.coc = new FullScreenQuad(new THREE.ShaderMaterial(cocShader));
    this.gat = new FullScreenQuad(new THREE.ShaderMaterial(gatherShader(o.taps ?? 64)));
    this.gat.material.uniforms.res.value.set(w, h);
    this.focus = 20; this.aper = 0; this.maxCoc = 16; this.scale = 1; this.tiltAmt = 0;
  }
  setSize(w, h) { this.rt.setSize(w, h); this.rtC.setSize(w, h); this.gat.material.uniforms.res.value.set(w, h); }
  render(renderer, writeBuffer) {
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, this.camera);
    const u = this.coc.material.uniforms, s = this.scale;
    u.tColor.value = this.rt.texture; u.tDepth.value = this.rt.depthTexture; u.focus.value = this.focus; u.aper.value = this.aper * s; u.maxCoc.value = this.maxCoc * s;
    u.near.value = this.camera.near; u.far.value = this.camera.far;
    u.tiltAmt.value = this.tiltAmt * s; u.tiltC.value = this.tiltC ?? .5; u.tiltW.value = this.tiltW ?? .1; u.tiltF.value = this.tiltF ?? .3;
    renderer.setRenderTarget(this.rtC); this.coc.render(renderer);
    const g = this.gat.material.uniforms; g.tIn.value = this.rtC.texture; g.maxCoc.value = this.maxCoc * s;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.gat.render(renderer);
  }
}

const gradeShader = {
  uniforms: { tDiffuse: { value: null }, amt: { value: .35 }, fade: { value: 1 }, warm: { value: 0 }, contrast: { value: 0 }, sat: { value: 1 }, lift: { value: new THREE.Color('#1c1016') } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float amt, fade, warm, contrast, sat; uniform vec3 lift;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv - .5; d.x *= 1.25; float v = 1. - amt * smoothstep(.25, .85, length(d));
      c.rgb *= v * fade; c.rgb *= mix(vec3(1.), vec3(1.06, 1., .9), warm);
      float l = dot(c.rgb, vec3(.2126, .7152, .0722)); c.rgb = mix(vec3(l), c.rgb, sat);
      c.rgb = c.rgb * (1. + contrast) / (1. + contrast * c.rgb / (c.rgb + .6));
      // warm dark brown floor instead of black: blacks lift toward the lift colour
      c.rgb = mix(c.rgb, c.rgb * vec3(.84, .94, 1.2), (1. - smoothstep(0., .35, l)) * .4);   // cool shadows
      c.rgb += lift * .06 * (1. - smoothstep(0., .2, l));
      gl_FragColor = c; }`
};

// Display-space pass: dithered ink wipe from a point, and two-ink snap for the underside
const finalShader = {
  uniforms: { tDiffuse: { value: null }, wipe: { value: 0 }, wc: { value: new THREE.Vector2(.5, .5) }, aspect: { value: 1 }, inkL: { value: new THREE.Color('#2e1a2e') }, paperL: { value: new THREE.Color('#efe0bf') }, under: { value: 0 }, px: { value: 3 }, res: { value: new THREE.Vector2(1, 1) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float wipe, aspect, under, px; uniform vec2 wc, res; uniform vec3 inkL, paperL;
    float bayer(vec2 p){ int x = int(mod(p.x, 4.)), y = int(mod(p.y, 4.)); float B[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (B[y*4+x] + .5) / 16.; }
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec3 ink = pow(inkL, vec3(.4545)), paper = pow(paperL, vec3(.4545));   /* version two: the inks in display colour, so the plum reads as plum */
      if (under > .5) { float l = dot(c.rgb, vec3(.2126, .7152, .0722)); float il = dot(ink, vec3(.2126,.7152,.0722)), pl = dot(paper, vec3(.2126,.7152,.0722)); float m = (il + pl) * .5; c.rgb = mix(ink, paper, smoothstep(m - .08, m + .08, l)); }   /* version two: two inks, edges kept soft */
      if (wipe > 0.) {
        vec2 d = vUv - wc; d.x *= aspect; float r = length(d);
        vec2 g = vUv * res / 24.;   /* version two: the ink spreads like a blot, not a dither */
        float nb = fract(sin(dot(floor(g), vec2(12.9898, 78.233))) * 43758.5453), nb2 = fract(sin(dot(floor(g * 3.7), vec2(39.3, 11.7))) * 43758.5453);
        float t = wipe * 1.9 - r * 1.25 - .5 + (nb * .6 + nb2 * .4 - .5) * .25;
        c.rgb = mix(c.rgb, ink, smoothstep(-.03, .03, t));
      }
      gl_FragColor = c; }`
};

export function makePost(renderer, scene, camera, w, h, o = {}) {
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }));
  composer.setPixelRatio(1);
  const dof = new DofScenePass(scene, camera, w, h, o);
  const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), .5, .7, .85);
  const grade = new ShaderPass(gradeShader);
  const out = new OutputPass();
  const fin = new ShaderPass(finalShader);
  composer.addPass(dof); composer.addPass(bloom); composer.addPass(grade); composer.addPass(out); composer.addPass(fin);
  const setSize = (W, H) => { composer.setSize(W, H); fin.uniforms.res.value.set(W, H); fin.uniforms.aspect.value = W / H; };
  setSize(w, h);
  return { composer, dof, bloom, grade, out, fin, setSize };
}
