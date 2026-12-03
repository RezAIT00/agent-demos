// ===================== audio: fully synthesized WebAudio soundscape =====================
class Audio {
  constructor() {
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = ctx.createGain(); this.master.gain.value = SETTINGS.volume;
    this.comp = ctx.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 4;
    this.muffle = ctx.createBiquadFilter(); this.muffle.type = 'lowpass'; this.muffle.frequency.value = 20000;
    this.dry = ctx.createGain(); this.wet = ctx.createGain(); this.wet.gain.value = 0.18;
    this.verb = ctx.createConvolver(); this.verbCave = ctx.createConvolver(); this.wetCave = ctx.createGain(); this.wetCave.gain.value = 0;
    this.verb.buffer = this.impulse(1.2, 3.5, 0.3); this.verbCave.buffer = this.impulse(3.8, 1.6, 0.9);
    this.bus = ctx.createGain(); // all sounds go here
    this.bus.connect(this.dry); this.bus.connect(this.verb); this.bus.connect(this.verbCave);
    this.verb.connect(this.wet); this.verbCave.connect(this.wetCave);
    this.dry.connect(this.muffle); this.wet.connect(this.muffle); this.wetCave.connect(this.muffle);
    this.muffle.connect(this.comp); this.comp.connect(this.master); this.master.connect(ctx.destination);
    const sr = ctx.sampleRate, N = sr * 4;
    this.white = ctx.createBuffer(1, N, sr); this.pink = ctx.createBuffer(1, N, sr); this.brown = ctx.createBuffer(1, N, sr);
    { const w = this.white.getChannelData(0), p = this.pink.getChannelData(0), b = this.brown.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (let i = 0; i < N; i++) { const r = Math.random() * 2 - 1; w[i] = r; b0 = 0.99886 * b0 + r * 0.0555179; b1 = 0.99332 * b1 + r * 0.0750759; b2 = 0.969 * b2 + r * 0.153852; b3 = 0.8665 * b3 + r * 0.3104856; b4 = 0.55 * b4 + r * 0.5329522; b5 = -0.7616 * b5 - r * 0.016898; p[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + r * 0.5362) * 0.11; b6 = r * 0.115926; last = (last + 0.02 * r) / 1.02; b[i] = last * 3.5; } }
    // ambient beds
    this.beds = {};
    this.beds.wind = this.loop(this.pink, 'bandpass', 400, 0.6);
    this.beds.windHi = this.loop(this.white, 'bandpass', 2400, 2.0);
    this.beds.water = this.loop(this.brown, 'lowpass', 900, 0.8);
    this.beds.surf = this.loop(this.pink, 'lowpass', 1400, 0.5);
    this.beds.rain = this.loop(this.pink, 'highpass', 900, 0.4);
    this.beds.rainLo = this.loop(this.brown, 'lowpass', 500, 0.5);
    this.beds.fire = this.loop(this.brown, 'bandpass', 300, 0.6);
    this.beds.cave = this.loop(this.brown, 'lowpass', 160, 0.7);
    this.t = 0; this.nextBird = 2; this.nextCricket = 0; this.nextDrip = 3; this.nextCrackle = 0; this.surfPhase = 0; this.listener = V3();
  }
  resume() { if (this.ctx.state !== 'running') this.ctx.resume(); }
  impulse(dur, decay, dark) { const sr = this.ctx.sampleRate, n = Math.floor(sr * dur); const b = this.ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; const r = Math.random() * 2 - 1; lp = lp + (r - lp) * (1 - dark * 0.85); d[i] = lp * Math.pow(1 - t, decay) * (i < sr * 0.004 ? i / (sr * 0.004) : 1); } } return b; }
  loop(buf, type, f, q) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = Math.random(); const fl = this.ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = this.ctx.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.bus); s.start(0, Math.random() * 3); return { s, f: fl, g }; }
  panner(pos) { if (!pos) return null; const p = this.ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 2; p.maxDistance = 60; p.rolloffFactor = 1.2; p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; p.connect(this.bus); return p; }
  // short noise burst through a filter
  burst(buf, type, f, q, dur, gain, pos, opts = {}) {
    const ctx = this.ctx, t = ctx.currentTime + (opts.delay || 0); const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = opts.rate || 1;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (opts.fEnd) fl.frequency.exponentialRampToValueAtTime(opts.fEnd, t + dur); fl.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + (opts.att || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(this.panner(pos) || this.bus); s.start(t, Math.random() * 3); s.stop(t + dur + 0.05);
  }
  tone(freq, dur, gain, pos, opts = {}) {
    const ctx = this.ctx, t = ctx.currentTime + (opts.delay || 0); const o = ctx.createOscillator(); o.type = opts.type || 'sine'; o.frequency.setValueAtTime(freq, t); if (opts.fEnd) o.frequency.exponentialRampToValueAtTime(opts.fEnd, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + (opts.att || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.panner(pos) || this.bus); o.start(t); o.stop(t + dur + 0.05);
  }
  grains(n, spread, fn) { for (let i = 0; i < n; i++) fn(Math.random() * spread); }
  // ---- material sounds
  matSound(mat, kind, gain = 1, pos) {
    const W = this.white, P = this.pink, Br = this.brown; const g = gain;
    const step = kind === 'step';
    switch (mat) {
      case 'grass': this.burst(P, 'bandpass', 2200 + Math.random() * 800, 0.8, step ? 0.16 : 0.22, 0.25 * g, pos, { fEnd: 900 }); this.grains(step ? 4 : 8, 0.08, d => this.burst(W, 'highpass', 4000, 1, 0.03, 0.05 * g, pos, { delay: d })); break;
      case 'gravel': this.grains(step ? 9 : 16, step ? 0.1 : 0.16, d => this.burst(W, 'bandpass', 1500 + Math.random() * 2500, 3, 0.025 + Math.random() * 0.02, 0.16 * g, pos, { delay: d })); this.burst(Br, 'lowpass', 400, 1, 0.12, 0.25 * g, pos); break;
      case 'sand': this.burst(P, 'bandpass', 1800 + Math.random() * 500, 0.6, step ? 0.2 : 0.25, 0.22 * g, pos, { fEnd: 700, att: 0.02 }); this.grains(5, 0.1, d => this.burst(W, 'highpass', 5000, 1, 0.02, 0.03 * g, pos, { delay: d })); break;
      case 'snow': this.grains(step ? 6 : 10, 0.12, d => this.burst(W, 'bandpass', 2800 + Math.random() * 1800, 6, 0.04, 0.09 * g, pos, { delay: d })); this.burst(P, 'lowpass', 1200, 1, 0.15, 0.18 * g, pos); break;
      case 'wood': this.burst(Br, 'bandpass', 260 + Math.random() * 80, 6, step ? 0.12 : 0.2, 0.7 * g, pos); this.tone(180 + Math.random() * 40, 0.12, 0.15 * g, pos, { fEnd: 120 }); this.burst(W, 'bandpass', 1800, 3, 0.03, 0.08 * g, pos); break;
      case 'water': this.burst(P, 'bandpass', 900, 1.2, 0.35, 0.3 * g, pos, { fEnd: 2600, att: 0.03 }); this.grains(6, 0.25, d => this.tone(900 + Math.random() * 1500, 0.05, 0.03 * g, pos, { delay: d, fEnd: 2000 })); break;
      case 'glass': this.grains(10, 0.15, d => this.tone(2500 + Math.random() * 3500, 0.08, 0.06 * g, pos, { delay: d, type: 'triangle' })); this.burst(W, 'highpass', 3000, 1, 0.12, 0.12 * g, pos); break;
      case 'metal': this.tone(620 + Math.random() * 100, 0.4, 0.12 * g, pos, { type: 'triangle' }); this.tone(1540, 0.3, 0.06 * g, pos); this.burst(W, 'bandpass', 3500, 4, 0.05, 0.1 * g, pos); break;
      default: /* stone */ this.burst(W, 'bandpass', 1100 + Math.random() * 900, 2.5, step ? 0.06 : 0.09, 0.35 * g, pos); this.burst(Br, 'lowpass', 220, 1, 0.1, (step ? 0.25 : 0.5) * g, pos); if (!step) this.grains(4, 0.1, d => this.burst(W, 'bandpass', 2500 + Math.random() * 2000, 4, 0.02, 0.06 * g, pos, { delay: d }));
    }
  }
  step(mat, speed) { this.matSound(mat, 'step', 0.45 + Math.min(0.5, speed * 0.06)); }
  land(mat, v) { this.matSound(mat, 'step', Math.min(1.6, v * 0.08)); this.burst(this.brown, 'lowpass', 160, 1, 0.2, Math.min(0.8, v * 0.04)); }
  hit(mat) { this.matSound(mat, 'hit', 0.55); }
  breakBlock(mat, pos) { this.matSound(mat, 'break', 1.1, pos); this.grains(5, 0.35, d => this.burst(this.white, 'bandpass', 1200 + Math.random() * 1500, 3, 0.03, 0.08, pos, { delay: 0.1 + d })); }
  place(mat, pos) { this.burst(this.brown, 'lowpass', 190, 1, 0.14, 0.75, pos); this.tone(95, 0.12, 0.25, pos, { fEnd: 60 }); this.matSound(mat, 'step', 0.4, pos); }
  pickup() { this.tone(880, 0.08, 0.06, null, { fEnd: 1320 }); this.tone(1320, 0.1, 0.04, null, { delay: 0.04 }); }
  eat() { this.grains(4, 0.4, d => this.burst(this.white, 'bandpass', 1400 + Math.random() * 800, 2, 0.06, 0.12, null, { delay: d })); }
  hurt() { this.burst(this.brown, 'lowpass', 300, 1, 0.25, 0.6); this.tone(160, 0.2, 0.15, null, { fEnd: 90, type: 'sawtooth' }); }
  door(open) { this.burst(this.brown, 'bandpass', open ? 340 : 280, 4, 0.25, 0.6); this.grains(3, 0.2, d => this.tone(500 + Math.random() * 300, 0.12, 0.03, null, { delay: d, type: 'triangle', fEnd: 380 })); }
  breakTool() { this.grains(6, 0.12, d => this.tone(1800 + Math.random() * 2000, 0.1, 0.06, null, { delay: d, type: 'triangle' })); }
  click() { this.tone(1200, 0.03, 0.04, null, { type: 'triangle' }); }
  creature(type, ev, pos) {
    if (type === 'hollow') { if (ev === 'tell') { this.burst(this.brown, 'lowpass', 220, 4, 0.7, 0.9, pos, { fEnd: 110, att: 0.1 }); this.tone(70, 0.7, 0.25, pos, { type: 'sawtooth', fEnd: 52 }); } else { this.burst(this.pink, 'bandpass', 500, 3, 0.4, 0.6, pos, { fEnd: 180 }); } }
    else if (type === 'skitter') { this.burst(this.white, 'bandpass', ev === 'tell' ? 4500 : 3000, 2, ev === 'tell' ? 0.6 : 0.25, 0.35, pos, { fEnd: 2200, att: 0.05 }); this.grains(8, 0.3, d => this.burst(this.white, 'bandpass', 2000, 8, 0.015, 0.08, pos, { delay: d })); }
    else if (type === 'deer') { this.tone(520, 0.35, 0.1, pos, { fEnd: 380, type: 'triangle' }); }
    else { this.tone(1800, 0.1, 0.05, pos, { fEnd: 2600 }); }
  }
  thunder(delay, power) { const t = delay; this.burst(this.brown, 'lowpass', 900, 0.7, 0.4, 1.2 * power, null, { delay: t, fEnd: 120 }); this.burst(this.brown, 'lowpass', 160, 0.7, 4.5, 1.4 * power, null, { delay: t + 0.1, att: 0.3 }); for (let i = 0; i < 6; i++) this.burst(this.brown, 'lowpass', 250, 1, 1.2, 0.6 * power * Math.random(), null, { delay: t + 0.5 + Math.random() * 2.5, att: 0.15 }); }
  bird(pos) { const base = 2400 + Math.random() * 2400; const n = 2 + (Math.random() * 5 | 0); const sp = 0.07 + Math.random() * 0.06;
    for (let i = 0; i < n; i++) { const f = base * (1 + (Math.random() - 0.5) * 0.3); this.tone(f, sp * 0.9, 0.035, pos, { delay: i * sp, fEnd: f * (Math.random() < 0.5 ? 1.5 : 0.7) }); } }
  cricket(pos) { const f = 4200 + Math.random() * 600; for (let i = 0; i < 3; i++) this.tone(f, 0.03, 0.02, pos, { delay: i * 0.045, type: 'sine' }); }
  drip(pos) { const f = 1200 + Math.random() * 1600; this.tone(f, 0.18, 0.08, pos, { fEnd: f * 1.7 }); }
  crackle(pos, g) { this.burst(this.white, 'bandpass', 1500 + Math.random() * 3000, 2, 0.015 + Math.random() * 0.02, 0.15 * g, pos); }
  // ---- per-frame ambience update
  update(dt, env) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.t += dt; const ct = this.ctx.currentTime; const L = this.ctx.listener; const cam = RENDER_.camera;
    const f = V3(0, 0, -1).applyQuaternion(cam.quaternion), u = V3(0, 1, 0).applyQuaternion(cam.quaternion);
    if (L.positionX) { L.positionX.value = cam.position.x; L.positionY.value = cam.position.y; L.positionZ.value = cam.position.z; L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = u.x; L.upY.value = u.y; L.upZ.value = u.z; }
    const set = (p, v, tc = 0.3) => p.setTargetAtTime(v, ct, tc);
    const p = cam.position; const alt = clamp((p.y - SEA) / 120, 0, 1);
    const sky = env.skyLight, cave = env.cave, night = U.uNight.value;
    set(this.master.gain, SETTINGS.volume * (G.ui && G.ui.mode === 'pause' ? 0.4 : 1));
    // wind rises with altitude & storms, gusting
    const gust = 0.6 + 0.4 * Math.sin(this.t * 0.37) * Math.sin(this.t * 0.11 + 1);
    set(this.beds.wind.g.gain, (0.04 + alt * 0.22 + ENV.storm * 0.25) * gust * (1 - cave * 0.9) * sky);
    set(this.beds.wind.f.frequency, 300 + gust * 300 + alt * 200);
    set(this.beds.windHi.g.gain, (alt * 0.05 + ENV.storm * 0.06) * gust * (1 - cave));
    set(this.beds.water.g.gain, Math.min(0.35, env.water * 0.012) * (1 - env.ocean * 0.5));
    this.surfPhase += dt * 0.12; const swell = Math.pow(0.5 + 0.5 * Math.sin(this.surfPhase * 6.28), 3);
    set(this.beds.surf.g.gain, env.ocean * (0.05 + swell * 0.25) * (1 - cave), 0.5);
    set(this.beds.rain.g.gain, ENV.rain * 0.22 * (1 - cave * 0.8) * (env.covered ? 0.4 : 1));
    set(this.beds.rainLo.g.gain, ENV.rain * 0.18 * (1 - cave * 0.8));
    set(this.beds.fire.g.gain, Math.min(0.25, env.fire * 0.08));
    set(this.beds.cave.g.gain, cave * 0.12);
    // reverb: open air vs cave
    set(this.wet.gain, 0.12 * (1 - cave)); set(this.wetCave.gain, cave * 0.65);
    set(this.muffle.frequency, env.underwater ? 520 : 20000, 0.08);
    // events
    this.nextBird -= dt; if (this.nextBird < 0) { this.nextBird = 0.6 + Math.random() * 3.5 / Math.max(0.2, env.trees); if (night < 0.4 && cave < 0.3 && ENV.rain < 0.3 && env.trees > 0.05) this.bird(V3(p.x + (Math.random() - 0.5) * 40, p.y + 4 + Math.random() * 8, p.z + (Math.random() - 0.5) * 40)); }
    this.nextCricket -= dt; if (this.nextCricket < 0) { this.nextCricket = 0.12 + Math.random() * 0.5; if (night > 0.6 && cave < 0.3 && ENV.rain < 0.3) for (let i = 0; i < 2; i++) this.cricket(V3(p.x + (Math.random() - 0.5) * 30, p.y - 1, p.z + (Math.random() - 0.5) * 30)); }
    this.nextDrip -= dt; if (this.nextDrip < 0) { this.nextDrip = 0.8 + Math.random() * 3; if (cave > 0.5) this.drip(V3(p.x + (Math.random() - 0.5) * 16, p.y + 3, p.z + (Math.random() - 0.5) * 16)); }
    this.nextCrackle -= dt; if (this.nextCrackle < 0) { this.nextCrackle = 0.03 + Math.random() * 0.15; if (env.fire > 0.2 && env.firePos) this.crackle(env.firePos, Math.min(1, env.fire)); }
  }
}
