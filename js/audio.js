/* All sound is synthesised: engine, effects and a small generative toy-band per track */
const Sound = {
  on: true, music: true, ctx: null,
  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = this.ctx = new A(); this.out = c.createDynamicsCompressor(); this.master = c.createGain(); this.master.gain.value = this.on ? .8 : 0; this.out.connect(this.master).connect(c.destination);
    this.mus = c.createGain(); this.mus.gain.value = this.music ? .32 : 0; this.mus.connect(this.out);
    this.fx = c.createGain(); this.fx.gain.value = .5; this.fx.connect(this.out);
    const n = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.eng = [0, 1].map(() => { const o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(this.fx); o.start(); o2.start(); return { o, o2, f, g }; });
    const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = n; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 3; this.skid = c.createGain(); this.skid.gain.value = 0; s.connect(f).connect(this.skid).connect(this.fx); s.start();
    setInterval(() => this.tick(), 40);
  },
  setOn(v) { this.on = v; if (this.ctx) this.master.gain.value = v ? .8 : 0; },
  setMusic(v) { this.music = v; if (this.ctx) this.mus.gain.value = v ? .32 : 0; },
  engine(i, v, boost, on) { if (!this.ctx) return; const e = this.eng[i], t = this.ctx.currentTime, f = 48 + v * 3.1 + boost * 30; e.o.frequency.setTargetAtTime(f, t, .06); e.o2.frequency.setTargetAtTime(f * .502, t, .06); e.f.frequency.setTargetAtTime(260 + v * 16, t, .1); e.g.gain.setTargetAtTime(on ? .075 : 0, t, .08); },
  skidding(v) { if (this.ctx) this.skid.gain.setTargetAtTime(v * .13, this.ctx.currentTime, .05); },
  tone(f0, f1, len, type = 'square', vol = .2, at = 0, dest = this.fx) { if (!this.ctx) return; const c = this.ctx, t = Math.max(c.currentTime, at || 0), o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(dest); o.start(t); o.stop(t + len + .02); },
  hiss(len, freq, vol, at = 0, dest = this.fx, type = 'bandpass') { if (!this.ctx) return; const c = this.ctx, t = Math.max(c.currentTime, at || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g).connect(dest); s.start(t, Math.random() * .5, len + .02); },
  play(n) {
    if (!this.ctx) return; const t = this.ctx.currentTime, T = (...a) => this.tone(...a);
    ({
      count: () => T(392, 392, .22, 'triangle', .5), go: () => { T(784, 784, .5, 'triangle', .5); T(988, 988, .5, 'triangle', .3); },
      boost: () => { T(180, 900, .45, 'sawtooth', .14); this.hiss(.5, 1800, .3); }, tier: () => T(900, 1500, .1, 'triangle', .22), hop: () => T(240, 420, .1, 'triangle', .2),
      box: () => { for (let i = 0; i < 7; i++) T(520 + (i * 210) % 700, 520 + (i * 210) % 700, .06, 'triangle', .16, t + i * .06); }, got: () => { T(880, 880, .1, 'triangle', .25); T(1320, 1320, .22, 'triangle', .25, t + .09); },
      cog: () => T(1568, 2093, .13, 'triangle', .2), hit: () => { T(420, 70, .5, 'square', .18); this.hiss(.3, 700, .4); }, fire: () => { T(700, 220, .2, 'triangle', .3); }, drop: () => { T(300, 110, .22, 'sine', .4); },
      bubble: () => T(300, 1300, .3, 'sine', .3), pop: () => T(1500, 300, .12, 'sine', .4), bump: () => { T(130, 60, .14, 'triangle', .5); }, land: () => this.hiss(.15, 300, .5),
      snooze: () => { for (const i of [0, 1]) { T(784, 784, .22, 'triangle', .3, t + i * .5); T(622, 622, .25, 'triangle', .3, t + .22 + i * .5); } }, lap: () => [523, 659, 784].forEach((f, i) => T(f, f, .2, 'triangle', .3, t + i * .09)),
      win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => T(f, f, .3, 'triangle', .35, t + i * .13)), lose: () => [523, 466, 392].forEach((f, i) => T(f, f, .35, 'triangle', .3, t + i * .2)), click: () => T(660, 880, .06, 'triangle', .16)
    })[n]?.();
  },
  song(def, fast) { this.s = def; this.fast = !!fast; this.step = 0; this.next = this.ctx ? this.ctx.currentTime + .1 : 0; if (!def) return; this.mel = this.compose(def); },
  compose(d) {   // seeded: each track always gets the same tune
    const r = rng(d.seed), motif = () => { const o = []; let n = 4 + (r() * 4 | 0); for (let i = 0; i < 16; i++) { const hit = i % 4 === 0 ? r() < .85 : i % 2 === 0 ? r() < .55 : r() < .16; if (hit) { n = clamp(n + ((r() * 5 | 0) - 2), 1, 11); o.push(n); } else o.push(null); } return o; };
    const a = motif(), b = motif(), c = motif(), e = motif(); return [a, b, a, c, a, b, e, c, e, e, b, c, a, b, a, c];
  },
  tick() {
    if (!this.ctx || !this.s) return; const c = this.ctx, d = this.s, q = 60 / (d.bpm * (this.fast ? 1.14 : 1)) / 4;
    if (this.next < c.currentTime - .3) this.next = c.currentTime + .05;
    const scale = d.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11], hz = m => 440 * 2 ** ((m - 69) / 12), deg = (n, o = 0) => hz(d.root + 12 * (Math.floor(n / 7) + o) + scale[((n % 7) + 7) % 7]);
    while (this.next < c.currentTime + .16) {
      const s = this.step, i = s % 16, bar = (s >> 4) % 16, ch = d.prog[bar % 4], t = this.next, m = this.mus;
      if ([0, 6, 8, 14].includes(i)) this.tone(deg(ch + (i === 8 ? 4 : 0), -1), deg(ch + (i === 8 ? 4 : 0), -1), q * 2.2, 'triangle', .6, t, m);
      if (i % 4 === 2) for (const k of [0, 2, 4]) this.tone(deg(ch + k), deg(ch + k), q * 1.1, 'square', .05, t, m);
      const n = this.mel[bar][i]; if (n !== null) { const k = i % 4 === 0 ? ch + [0, 2, 4, 7][n % 4] : ch + n - 3; this.tone(deg(k, 1), deg(k, 1), q * 2.6, 'triangle', .3, t, m); this.tone(deg(k, 2), deg(k, 2), q * 1.6, 'sine', .12, t, m); }
      if (i % 8 === 0) this.tone(150, 45, .16, 'sine', .8, t, m); if (i % 8 === 4) this.hiss(.13, 1900, .4, t, m); if (i % 2 === 0) this.hiss(.035, 8000, i % 4 ? .22 : .1, t, m, 'highpass'); if (bar % 4 === 3 && i > 12) this.hiss(.08, 1500, .3, t, m);
      this.step++; this.next += q;
    }
  }
};
