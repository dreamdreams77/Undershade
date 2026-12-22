// Sound, all made in WebAudio (no files): canal water, a slow music box, a low drone in the underside, and small effects.
export class Sfx {
  constructor() { this.ctx = null; this.muted = false; }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = this.ctx = new A(); this.master = c.createGain(); this.master.gain.value = .8; this.master.connect(c.destination);
    // a soft room so the music box rings
    this.verb = c.createConvolver(); const L = c.sampleRate * 2.4, b = c.createBuffer(2, L, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 2.6); }
    this.verb.buffer = b; const vg = c.createGain(); vg.gain.value = .35; this.verb.connect(vg); vg.connect(this.master);
    // water: brown noise through a moving low-pass
    const nb = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = nb.getChannelData(0); let last = 0;
    for (let i = 0; i < d.length; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
    const src = c.createBufferSource(); src.buffer = nb; src.loop = true; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    const lfo = c.createOscillator(); lfo.frequency.value = .17; const lg = c.createGain(); lg.gain.value = 220; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    this.water = c.createGain(); this.water.gain.value = .5; src.connect(lp); lp.connect(this.water); this.water.connect(this.master); src.start();
    // underside drone
    this.drone = c.createGain(); this.drone.gain.value = 0; this.drone.connect(this.master);
    for (const [f, g] of [[55, .16], [82.4, .1], [110.3, .05]]) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; const og = c.createGain(); og.gain.value = g; o.connect(og); og.connect(this.drone); o.start(); }
    this.next = c.currentTime + 1.5; this.under = false;
  }
  tone(f, t, dur, v = .12, type = 'sine', wet = true) {
    const c = this.ctx; const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
    o.connect(g); g.connect(this.master); if (wet) g.connect(this.verb); o.start(t); o.stop(t + dur + .05); return o;
  }
  noise(t, dur, f, q, v) {
    const c = this.ctx, b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(); s.buffer = b; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur); s.connect(bp); bp.connect(g); g.connect(this.master); g.connect(this.verb); s.start(t);
    return bp;
  }
  tick() {   // music box: a pentatonic phrase now and then; lower and sparser below
    if (!this.ctx || this.muted) return; const c = this.ctx;
    if (c.currentTime < this.next) return;
    const S = this.under ? [110, 130.8, 164.8, 196, 220] : [523.3, 587.3, 659.3, 784, 880, 1046.5];
    const n = this.under ? 1 + (Math.random() * 2 | 0) : 2 + (Math.random() * 3 | 0);
    let t = c.currentTime + .05; for (let i = 0; i < n; i++) { const f = S[Math.random() * S.length | 0]; this.tone(f, t, this.under ? 3 : 2.2, this.under ? .05 : .035, 'triangle'); if (!this.under) this.tone(f * 2, t, 1.2, .012); t += .28 + Math.random() * .35; }
    this.next = t + (this.under ? 4 : 2.5) + Math.random() * 3;
  }
  setUnder(on) { if (!this.ctx) return; this.under = on; const t = this.ctx.currentTime; this.drone.gain.setTargetAtTime(on ? .9 : 0, t, .4); this.water.gain.setTargetAtTime(on ? .08 : .5, t, .4); }
  play(name) {
    if (!this.ctx || this.muted) return; const c = this.ctx, t = c.currentTime;
    if (name === 'light') { const bp = this.noise(t, .5, 900, .7, .5); bp.frequency.exponentialRampToValueAtTime(3000, t + .3); this.tone(392, t + .05, 1.6, .06, 'triangle'); this.tone(587.3, t + .12, 1.8, .05, 'triangle'); }
    if (name === 'sink') { const o = this.tone(330, t, .8, .12, 'sine'); o.frequency.exponentialRampToValueAtTime(70, t + .7); this.noise(t, .6, 300, 1.2, .25); }
    if (name === 'rise') { const o = this.tone(70, t, .8, .12, 'sine'); o.frequency.exponentialRampToValueAtTime(400, t + .6); this.noise(t + .1, .5, 1200, 1.5, .15); }
    if (name === 'hang') { this.tone(1760, t, .25, .05, 'square', false); this.tone(2640, t + .03, .3, .03); }
    if (name === 'take') { this.tone(1320, t, .18, .04, 'square', false); }
    if (name === 'step') { this.noise(t, .05, 2400, 2, .05); }
    if (name === 'nope') { this.tone(196, t, .25, .07, 'triangle'); this.tone(185, t + .12, .3, .06, 'triangle'); }
    if (name === 'gutter') { const o = this.tone(220, t, 1.2, .1, 'sawtooth'); o.frequency.exponentialRampToValueAtTime(55, t + 1); }
    if (name === 'crank') { for (let i = 0; i < 6; i++) this.noise(t + i * .18, .07, 1800 + (i % 2) * 500, 6, .12); }
    if (name === 'snuff') { const bp = this.noise(t, .45, 600, .8, .35); bp.frequency.exponentialRampToValueAtTime(150, t + .4); this.tone(110, t, .4, .05, 'sine'); }
    if (name === 'hit') { const o = this.tone(180, t, .5, .14, 'square', false); o.frequency.exponentialRampToValueAtTime(60, t + .4); this.noise(t, .3, 400, 1, .3); }
    if (name === 'spotted') { this.tone(880, t, .18, .08, 'square', false); this.tone(1174.7, t + .1, .3, .07, 'square', false); }
    if (name === 'glass') { [1568, 2093, 2637, 3136].forEach((f, i) => this.tone(f, t + i * .06, .9, .035, 'triangle')); }
    if (name === 'oil') { for (let i = 0; i < 3; i++) { const o = this.tone(220 + i * 40, t + i * .09, .12, .06, 'sine', false); o.frequency.exponentialRampToValueAtTime(420 + i * 60, t + i * .09 + .1); } }
    if (name === 'win') { [523.3, 659.3, 784, 1046.5, 1318.5, 1568].forEach((f, i) => this.tone(f, t + i * .16, 3.5, .05, 'triangle')); this.tone(130.8, t, 5, .08, 'sine'); }
  }
  toggle() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : .8; return this.muted; }
}
