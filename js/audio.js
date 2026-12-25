// Sound, all made in WebAudio (no files): canal water, a slow music box, a low drone in the underside, and small effects.
export class Sfx {
  constructor() { this.ctx = null; this.muted = false; this.vol = { music: 1, sound: 1 }; this._m = false; }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = this.ctx = new A(); this.master = c.createGain(); this.master.gain.value = .8;
    // everything passes one low-pass: wide open in the town, closed down to a muffled thump in the underside
    this.muff = c.createBiquadFilter(); this.muff.type = 'lowpass'; this.muff.frequency.value = 18000; this.muff.Q.value = .7; this.master.connect(this.muff);
    // two volume buses (settings): sound effects and ambience go through master, the score through mus; both feed the room by their own sends
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 1; this.muff.connect(this.out); this.out.connect(c.destination);
    this.mus = c.createGain(); this.mus.connect(this.muff); this.fxWet = c.createGain(); this.musWet = c.createGain(); this.applyVol();
    // hiss for the nearest lit lamps: looped noise, a band-pass, and a stereo pan per voice
    const hb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), hd = hb.getChannelData(0); for (let i = 0; i < hd.length; i++) hd[i] = (Math.random() * 2 - 1) * (.6 + .4 * Math.random());
    this.hiss = [0, 1, 2].map(i => { const s = c.createBufferSource(); s.buffer = hb; s.loop = true; s.loopStart = i * .37; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600 + i * 700; bp.Q.value = .9;
      const g = c.createGain(); g.gain.value = 0; const pan = c.createStereoPanner ? c.createStereoPanner() : null; s.connect(bp); bp.connect(g); if (pan) { g.connect(pan); pan.connect(this.master); } else g.connect(this.master); s.start(0, i * .37); return { g, pan, bp }; });
    // a soft room so the music box rings
    this.verb = c.createConvolver(); const L = c.sampleRate * 2.4, b = c.createBuffer(2, L, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 2.6); }
    this.verb.buffer = b; const vg = c.createGain(); vg.gain.value = .28; this.verb.connect(vg); vg.connect(this.muff); this.fxWet.connect(this.verb); this.musWet.connect(this.verb);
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
  tone(f, t, dur, v = .12, type = 'sine', wet = true, att = .008) {
    const c = this.ctx; const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
    o.connect(g); g.connect(this._m ? this.mus : this.master); if (wet) g.connect(this._m ? this.musWet : this.fxWet); o.start(t); o.stop(t + dur + .05); return o;
  }
  noise(t, dur, f, q, v) {
    const c = this.ctx, b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(); s.buffer = b; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur); s.connect(bp); bp.connect(g); g.connect(this._m ? this.mus : this.master); g.connect(this._m ? this.musWet : this.fxWet); s.start(t);
    return bp;
  }
  // lamps: [{x, z, k}] lit lamps with flicker k; L: listener {x, z}
  lamps(list, L) { if (!this.ctx) return; const t = this.ctx.currentTime;
    const near = list.map(o => ({ o, d: Math.hypot(o.x - L.x, o.z - L.z) })).filter(a => a.d < 7).sort((a, b) => a.d - b.d);
    this.hiss.forEach((v, i) => { const a = near[i]; const g = a ? .022 * (1 - a.d / 7) ** 2 * (.7 + .3 * a.o.k) : 0; v.g.gain.setTargetAtTime(g, t, .08); if (v.pan && a) v.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, (a.o.x - L.x) / 5)), t, .1); }); }
  // a footstep somewhere in the town: d metres away, dx to the side; heavy boots for Snuffers
  foot(d, dx, heavy) { if (!this.ctx || this.muted || d > 12) return; const c = this.ctx, t = c.currentTime, v = (1 - d / 12) ** 2 * (heavy ? .5 : .2);
    const pan = c.createStereoPanner ? c.createStereoPanner() : null; if (pan) { pan.pan.value = Math.max(-1, Math.min(1, dx / 6)); pan.connect(this.master); }
    const out = pan || this.master;
    const b = c.createBuffer(1, c.sampleRate * .12 | 0, c.sampleRate), bd = b.getChannelData(0); for (let i = 0; i < bd.length; i++) bd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bd.length, 3);
    const s = c.createBufferSource(); s.buffer = b; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = heavy ? 380 + Math.random() * 80 : 1600; const g = c.createGain(); g.gain.value = v;
    s.connect(lp); lp.connect(g); g.connect(out); s.start(t);
    if (heavy) { const o = c.createOscillator(), og = c.createGain(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(45, t + .1); og.gain.setValueAtTime(v * .6, t); og.gain.exponentialRampToValueAtTime(.0005, t + .14); o.connect(og); og.connect(out); o.start(t); o.stop(t + .16); } }
  // a bronze bell: inharmonic partials, each a sine with its own long decay
  bell(t, f = 98, v = .16) { for (const [r, a, d] of [[.5, .5, 7], [1, 1, 6], [1.19, .5, 4], [1.5, .35, 3.5], [2, .45, 3], [2.51, .25, 2.2], [2.66, .2, 2], [3.01, .15, 1.6], [4.07, .08, 1.1]]) this.tone(f * r, t, d, v * a, 'sine'); this.noise(t, .08, 3000, 1, v * .6); }
  // version two: a fuller score that grows with the town. A slow eight-bar progression; layers come in as more lamps
  // are lit (level 0..1): pad always, then bass, the music box melody, strings, a celesta counter-line and soft brushes,
  // and a warm horn swell at the end. Notes are scheduled a bar ahead, so the frame rate never touches the timing.
  setLevel(k) { this.level = Math.max(0, Math.min(1, k)); }
  voice(f, t, dur, v, type = 'sawtooth', cut = 1200, att = .6, rel = 1.2) {   // a sustained note through its own low-pass
    const c = this.ctx, o = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain(); o.type = type; o.frequency.value = f; o.detune.value = (Math.random() - .5) * 10;
    lp.type = 'lowpass'; lp.frequency.value = cut; lp.Q.value = .4;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.setValueAtTime(v, t + Math.max(att, dur - rel)); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(lp); lp.connect(g); g.connect(this._m ? this.mus : this.master); g.connect(this._m ? this.musWet : this.fxWet); o.start(t); o.stop(t + dur + .05);
  }
  tick() {
    if (!this.ctx || this.muted) return; const c = this.ctx, now = c.currentTime;
    if (this.bar === undefined) { this.bar = 0; this.nextBar = now + .4; this.level = this.level ?? 0; }
    this._m = true; try { while (this.nextBar < now + .25) { this.playBar(this.nextBar, this.bar++); this.nextBar += this.barLen(); } } finally { this._m = false; }
  }
  barLen() { return 4 * 60 / (this.under ? 56 : 66); }
  playBar(t0, n) {
    const PROG = [[73.42, 0], [58.27, 1], [87.31, 1], [65.41, 1], [73.42, 0], [98.0, 0], [58.27, 1], [55.0, 1]];   // root Hz, major?
    const [root, maj] = PROG[n % 8], tri = maj ? [0, 4, 7] : [0, 3, 7], st = i => Math.pow(2, i / 12), beat = this.barLen() / 4, k = this.level ?? 0, u = this.under;
    const rnd = (a => () => { a = (a * 16807) % 2147483647; return a / 2147483647; })(n * 7919 + 13);
    // pad: always, softer below
    for (const i of tri) this.voice(root * 2 * st(i), t0, beat * 4.4, u ? .012 : .016, 'triangle', 900, 1.4, 1.6);
    if (k >= .12 || u) {   // bass, plucked on one and three
      for (const b of u ? [0] : [0, 2]) { const o = this.tone(root * (b ? 1.5 : 1), t0 + b * beat, beat * 1.8, u ? .07 : .09, 'sine', false, .01); if (b) o.frequency.value = root * st(7); } }
    if (u) return;
    if (k >= .25) {   // music box: chord tones and a passing note, two octaves up; busier as the town brightens
      const scale = [0, 2, 3, 5, 7, 9, 10], notes = 3 + Math.floor(k * 5);
      let last = tri[rnd() * 3 | 0];
      for (let i = 0; i < 8; i++) { if (rnd() > notes / 8) continue; const step = rnd() < .65 ? tri[rnd() * 3 | 0] + (rnd() < .3 ? 12 : 0) : scale[rnd() * 7 | 0] + (rnd() < .4 ? 12 : 0); last = step;
        this.tone(root * 8 * st(step), t0 + i * beat / 2, 1.8, .032, 'triangle'); this.tone(root * 16 * st(step), t0 + i * beat / 2, .8, .009); } }
    if (k >= .45) {   // strings: the third and the fifth, held across the bar
      for (const i of [tri[1], tri[2], 12]) this.voice(root * 4 * st(i), t0, beat * 4.2, .011 + k * .006, 'sawtooth', 1400 + k * 900, 1.1, 1.3); }
    if (k >= .7) {   // celesta answering on the off-beats, and soft brushes
      for (const b of [1.5, 3.5]) if (rnd() < .8) this.tone(root * 16 * st(tri[rnd() * 3 | 0]), t0 + b * beat, 1.2, .018, 'sine');
      for (let b = 0; b < 4; b++) this.noise(t0 + b * beat + (b % 2 ? .02 : 0), .12, 7000, .8, b % 2 ? .02 : .012); }
    if (k >= .9) this.voice(root * 2, t0, beat * 4, .03, 'square', 520, 1.6, 1.4);   // horn swell
  }
  setUnder(on) { if (!this.ctx) return; this.under = on; const t = this.ctx.currentTime; this.muff.frequency.setTargetAtTime(on ? 620 : 18000, t, on ? .12 : .35); this.drone.gain.setTargetAtTime(on ? .9 : 0, t, .4); this.water.gain.setTargetAtTime(on ? .08 : .5, t, .4); }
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
    if (name === 'notice') { this.tone(196, t, .5, .05, 'triangle'); this.tone(233.1, t + .14, .6, .045, 'triangle'); }
    if (name === 'fill') { this.noise(t, .5, 700, 1.2, .14); for (let i = 0; i < 4; i++) { const o = this.tone(180 + i * 30, t + i * .11, .14, .05, 'sine', false); o.frequency.exponentialRampToValueAtTime(320 + i * 50, t + i * .11 + .12); } }
    if (name === 'candle') { this.tone(1046.5, t, .9, .03, 'triangle'); this.tone(1568, t + .08, 1.1, .025, 'triangle'); this.noise(t, .2, 3000, 1, .05); }
    if (name === 'sus') { const o = this.tone(330, t, .5, .04, 'triangle'); o.frequency.linearRampToValueAtTime(392, t + .3); }
    if (name === 'page') { const bp = this.noise(t, .25, 4000, .6, .12); bp.frequency.exponentialRampToValueAtTime(1500, t + .2); }
    if (name === 'talk') { [659.3, 784].forEach((f, i) => this.tone(f, t + i * .08, .4, .03, 'triangle')); }
    if (name === 'swap') { this.tone(2093, t, .5, .04, 'triangle'); this.tone(2637, t + .05, .6, .03, 'triangle'); this.noise(t, .06, 6000, 2, .05); }
    if (name === 'dash') { const bp = this.noise(t, .3, 400, .8, .35); bp.frequency.exponentialRampToValueAtTime(2400, t + .25); }
    if (name === 'upgrade') { [523.3, 784, 1046.5, 1568].forEach((f, i) => this.tone(f, t + i * .09, 1.4, .04, 'triangle')); }
    if (name === 'gate') { for (let i = 0; i < 10; i++) this.noise(t + i * .09, .06, 1400 + (i % 3) * 400, 7, .1); this.bell(t + 1.1, 196, .05); const o = this.tone(70, t + .9, 1.4, .1, 'sawtooth'); o.frequency.exponentialRampToValueAtTime(40, t + 2); }
    if (name === 'bell') { this.bell(t, 98, .18); }
    if (name === 'flutter') { for (let i = 0; i < 5; i++) this.noise(t + i * .045, .04, 2200 + Math.random() * 1600, 3, .05); }
    if (name === 'hood') { const bp = this.noise(t, .25, 900, 1, .12); bp.frequency.exponentialRampToValueAtTime(300, t + .2); this.tone(220, t, .3, .03, 'triangle'); }
    if (name === 'unhood') { const bp = this.noise(t, .25, 400, 1, .12); bp.frequency.exponentialRampToValueAtTime(1400, t + .2); this.tone(330, t, .3, .03, 'triangle'); }
    if (name === 'win') { [523.3, 659.3, 784, 1046.5, 1318.5, 1568].forEach((f, i) => this.tone(f, t + i * .16, 3.5, .05, 'triangle')); this.tone(130.8, t, 5, .08, 'sine'); }
  }
  // passing showers: a hiss of rain that swells and fades (k 0..1)
  setRain(k) { if (!this.ctx) return; const c = this.ctx;
    if (!this.rainG) { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const s = c.createBufferSource(); s.buffer = b; s.loop = true; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6000;
      this.rainG = c.createGain(); this.rainG.gain.value = 0; s.connect(hp); hp.connect(lp); lp.connect(this.rainG); this.rainG.connect(this.master); s.start(); }
    this.rainG.gain.setTargetAtTime(k * .16, c.currentTime, .3); }
  toggle() { return this.setMuted(!this.muted); }
  setMuted(m) { this.muted = !!m; if (this.out) this.out.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, .02); return this.muted; }
  // kind 'music' or 'sound', v 0..1; kept before the sound starts and applied when it does
  setVolume(kind, v) { this.vol[kind] = Math.max(0, Math.min(1, +v || 0)); this.applyVol(); }
  applyVol() { if (!this.ctx) return; const t = this.ctx.currentTime, set = (n, v) => n.gain.setTargetAtTime(v, t, .03), m = this.vol.music ** 1.6, s = this.vol.sound ** 1.6;   // a curve, so the slider feels even to the ear
    set(this.master, .8 * s); set(this.fxWet, s); set(this.mus, .8 * m); set(this.musWet, m); }
}
