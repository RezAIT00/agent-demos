/* ============================ AUDIO (all synthesized) ============================ */
const SND = {
  ctx: null, ready: false, voices: 0,
  listener: new Vector3(), lfwd: new Vector3(0, 0, -1),
  loops: {}, last: {},

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = new AC({ latencyHint: 'interactive' });
    this.ctx = c;
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -16; this.comp.knee.value = 18; this.comp.ratio.value = 5;
    this.comp.attack.value = 0.004; this.comp.release.value = 0.18;
    this.comp.connect(c.destination);
    this.master = c.createGain(); this.master.connect(this.comp);
    this.timeFilter = c.createBiquadFilter(); this.timeFilter.type = 'lowpass';
    this.timeFilter.frequency.value = 20000; this.timeFilter.connect(this.master);
    this.sfx = c.createGain(); this.sfx.connect(this.timeFilter);
    this.music = c.createGain(); this.musicFilter = c.createBiquadFilter();
    this.musicFilter.type = 'lowpass'; this.musicFilter.frequency.value = 20000;
    this.music.connect(this.musicFilter); this.musicFilter.connect(this.master);
    this.voice = c.createGain(); this.voice.connect(this.master);

    // shared noise
    const len = c.sampleRate * 2;
    this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // metallic hall reverb, generated
    const rl = Math.floor(c.sampleRate * 2.2);
    const ir = c.createBuffer(2, rl, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const a = ir.getChannelData(ch);
      for (let i = 0; i < rl; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 3.2) * (i < 400 ? i / 400 : 1);
    }
    this.reverb = c.createConvolver(); this.reverb.buffer = ir;
    this.reverbGain = c.createGain(); this.reverbGain.gain.value = 0.35;
    this.reverb.connect(this.reverbGain); this.reverbGain.connect(this.timeFilter);
    this.send = c.createGain(); this.send.gain.value = 1; this.send.connect(this.reverb);

    this.applyVolumes();
    this.ready = true;
    this.initLoops();
    MUSIC.init();
  },

  applyVolumes() {
    if (!this.ctx) return;
    this.master.gain.value = SETTINGS.master;
    this.sfx.gain.value = SETTINGS.sfx;
    this.music.gain.value = SETTINGS.music * 0.55;
    this.voice.gain.value = SETTINGS.sfx * 0.55;
  },

  setListener(p, f) {
    this.listener.copy(p); this.lfwd.copy(f);
    const c = this.ctx; if (!c) return;
    const l = c.listener;
    if (l.positionX) {
      const t = c.currentTime;
      l.positionX.setTargetAtTime(p.x, t, 0.02); l.positionY.setTargetAtTime(p.y, t, 0.02); l.positionZ.setTargetAtTime(p.z, t, 0.02);
      l.forwardX.setTargetAtTime(f.x, t, 0.02); l.forwardY.setTargetAtTime(f.y, t, 0.02); l.forwardZ.setTargetAtTime(f.z, t, 0.02);
      l.upY.value = 1;
    } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
  },

  /* destination for a positional sound (null pos => head-locked) */
  at(pos, wet = 0.25) {
    const c = this.ctx;
    const g = c.createGain();
    if (pos) {
      const p = c.createPanner();
      p.panningModel = 'equalpower'; p.distanceModel = 'inverse';
      p.refDistance = 7; p.rolloffFactor = 1.0; p.maxDistance = 200;
      if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; }
      else p.setPosition(pos.x, pos.y, pos.z);
      g.connect(p); p.connect(this.sfx);
      if (wet > 0) { const w = c.createGain(); w.gain.value = wet; p.connect(w); w.connect(this.send); }
    } else {
      g.connect(this.sfx);
      if (wet > 0) { const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.send); }
    }
    return g;
  },

  tone(dest, o) {
    const c = this.ctx;
    const t = c.currentTime + (o.t || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f2), t + (o.fd || o.d));
    if (o.detune) osc.detune.value = o.detune;
    const a = o.a || 0.002;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.g, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + o.d);
    osc.connect(g); g.connect(o.dest || dest);
    osc.start(t); osc.stop(t + a + o.d + 0.05);
  },

  noise(dest, o) {
    const c = this.ctx;
    const t = c.currentTime + (o.t || 0);
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.frequency.setValueAtTime(o.f, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(Math.max(10, o.f2), t + o.d);
    f.Q.value = o.q === undefined ? 0.8 : o.q;
    const g = c.createGain();
    const a = o.a || 0.001;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.g, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + o.d);
    s.connect(f); f.connect(g); g.connect(o.dest || dest);
    s.start(t, Math.random() * 1.5); s.stop(t + a + o.d + 0.05);
  },

  /* inharmonic partials read as struck metal */
  metal(dest, base, gain, dur, t = 0) {
    const r = [1, 2.76, 4.07, 5.4];
    for (let i = 0; i < r.length; i++) {
      this.tone(dest, { type: i ? 'sine' : 'triangle', f: base * r[i] * rand(0.98, 1.02), g: gain / (1 + i * 0.9), d: dur / (1 + i * 0.35), t });
    }
  },

  play(name, pos, v = 1) {
    if (!this.ready) return;
    const now = this.ctx.currentTime;
    const gap = SOUND_GAP[name];
    if (gap !== undefined && this.last[name] !== undefined && now - this.last[name] < gap) return;
    this.last[name] = now;
    const fn = SOUNDS[name];
    if (!fn) return;
    if (pos) {
      const dx = pos.x - this.listener.x, dy = pos.y - this.listener.y, dz = pos.z - this.listener.z;
      if (dx * dx + dy * dy + dz * dz > 110 * 110) return;
    }
    fn(this, this.at(pos, SOUND_WET[name] === undefined ? 0.2 : SOUND_WET[name]), v);
  },

  /* ---------- continuous loops ---------- */
  makeNoiseLoop(type, freq, q) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(this.sfx); s.start(0, Math.random());
    return { g, f };
  },
  makeOscLoop(type, freq, lp) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = type; o.frequency.value = freq;
    const o2 = c.createOscillator(); o2.type = type; o2.frequency.value = freq * 1.508;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = 4;
    const g = c.createGain(); g.gain.value = 0;
    o.connect(f); o2.connect(f); f.connect(g); g.connect(this.sfx); o.start(); o2.start();
    return { g, f, o, o2 };
  },
  initLoops() {
    this.loops.wind = this.makeNoiseLoop('bandpass', 500, 0.6);
    this.loops.windHi = this.makeNoiseLoop('highpass', 2600, 0.5);
    this.loops.slide = this.makeNoiseLoop('bandpass', 900, 1.2);
    this.loops.rail = this.makeNoiseLoop('bandpass', 3200, 6);
    this.loops.sizzle = this.makeNoiseLoop('highpass', 4200, 0.7);
    this.loops.lava = this.makeNoiseLoop('lowpass', 140, 0.5);
    this.loops.hum = this.makeOscLoop('sawtooth', 70, 500);
    this.loops.charge = this.makeOscLoop('square', 90, 900);
    this.loops.sing = this.makeOscLoop('sawtooth', 40, 220);
  },
  loop(name, gain, freq) {
    if (!this.ready) return;
    const l = this.loops[name]; if (!l) return;
    const t = this.ctx.currentTime;
    l.g.gain.setTargetAtTime(gain, t, 0.04);
    if (freq !== undefined) {
      if (l.o) { l.o.frequency.setTargetAtTime(freq, t, 0.04); l.o2.frequency.setTargetAtTime(freq * 1.508, t, 0.04); l.f.frequency.setTargetAtTime(freq * 7, t, 0.04); }
      else l.f.frequency.setTargetAtTime(freq, t, 0.05);
    }
  },
  silenceLoops() { if (!this.ready) return; for (const k in this.loops) this.loop(k, 0); },
  setSlowmo(on) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.timeFilter.frequency.setTargetAtTime(on ? 1100 : 20000, t, 0.12);
  },

  /* ---------- MOTHER's soft synthetic voice ---------- */
  speak(text) {
    if (!this.ready) return;
    const c = this.ctx;
    const vowels = [[700, 1200], [450, 1900], [320, 2300], [500, 900], [350, 800]];
    const words = text.split(/\s+/);
    let t = c.currentTime + 0.05;
    const out = c.createGain(); out.gain.value = 0.9; out.connect(this.voice);
    const wet = c.createGain(); wet.gain.value = 0.5; out.connect(wet); wet.connect(this.send);
    const osc = c.createOscillator(); osc.type = 'sawtooth';
    const osc2 = c.createOscillator(); osc2.type = 'triangle';
    const f1 = c.createBiquadFilter(); f1.type = 'bandpass'; f1.Q.value = 7;
    const f2 = c.createBiquadFilter(); f2.type = 'bandpass'; f2.Q.value = 9;
    const env = c.createGain(); env.gain.value = 0.0001;
    osc.connect(f1); osc.connect(f2); osc2.connect(env);
    f1.connect(env); f2.connect(env); env.connect(out);
    const lfo = c.createOscillator(); lfo.frequency.value = 5.2;
    const lg = c.createGain(); lg.gain.value = 2.2; lfo.connect(lg); lg.connect(osc.frequency);
    let n = 0;
    for (let w = 0; w < words.length && n < 40; w++) {
      const word = words[w];
      const syl = Math.max(1, Math.round(word.length / 3.2));
      for (let s = 0; s < syl; s++, n++) {
        const v = vowels[(word.charCodeAt(Math.min(word.length - 1, s * 3)) + s) % vowels.length];
        const pitch = 214 + ((word.charCodeAt(0) * 7 + s * 13) % 34) - (w === words.length - 1 ? 22 : 0);
        osc.frequency.setTargetAtTime(pitch, t, 0.03);
        osc2.frequency.setTargetAtTime(pitch * 2, t, 0.03);
        f1.frequency.setTargetAtTime(v[0], t, 0.025);
        f2.frequency.setTargetAtTime(v[1], t, 0.025);
        env.gain.setTargetAtTime(0.32, t, 0.018);
        env.gain.setTargetAtTime(0.05, t + 0.085, 0.025);
        t += 0.13;
      }
      env.gain.setTargetAtTime(0.0001, t - 0.02, 0.03);
      t += /[,.!?]$/.test(word) ? 0.22 : 0.05;
    }
    osc.start(); osc2.start(); lfo.start();
    osc.stop(t + 0.3); osc2.stop(t + 0.3); lfo.stop(t + 0.3);
  },
};

const SOUND_GAP = {
  clank: 0.06, hit: 0.03, step: 0.07, assemble: 0.09, bolt: 0.05, skitter: 0.12, scorch: 0.05,
  sever: 0.04, explosion: 0.05, debris: 0.07, splash: 0.12, deflect: 0.05,
};
const SOUND_WET = { halo: 0.1, jump: 0.05, land: 0.15, uiClick: 0, uiHover: 0, hit: 0.05, step: 0.1, lanceFire: 0.5, detonate: 0.6, singBoom: 0.7, bossSlam: 0.7, rattle: 0.7 };

const SOUNDS = {
  halo(S, d, v) {
    S.noise(d, { f: 5200, g: 0.16 * v, d: 0.018, type: 'highpass' });
    S.tone(d, { type: 'sine', f: 190, f2: 55, g: 0.34 * v, d: 0.09 });
    S.tone(d, { type: 'sawtooth', f: rand(1250, 1400), f2: 320, g: 0.07 * v, d: 0.08 });
    S.metal(d, rand(880, 1000), 0.03 * v, 0.16, 0.008);
  },
  haloOverheat(S, d) { S.noise(d, { f: 3000, f2: 400, g: 0.3, d: 0.7 }); S.tone(d, { type: 'square', f: 220, f2: 80, g: 0.1, d: 0.5 }); },
  vent(S, d) { S.noise(d, { f: 1800, f2: 5200, g: 0.2, d: 0.9, a: 0.05 }); S.metal(d, 300, 0.12, 0.2); },
  ventFail(S, d) { S.tone(d, { type: 'square', f: 150, f2: 90, g: 0.15, d: 0.22 }); S.metal(d, 180, 0.1, 0.12); },
  nova(S, d) { S.tone(d, { f: 130, f2: 28, g: 0.9, d: 0.6 }); S.noise(d, { f: 800, f2: 6000, g: 0.5, d: 0.35, type: 'lowpass' }); S.metal(d, 520, 0.2, 0.8); S.tone(d, { type: 'triangle', f: 600, f2: 2400, g: 0.2, d: 0.3 }); },
  lanceFire(S, d, v) {
    S.noise(d, { f: 6000, g: 0.5 * v, d: 0.04, type: 'highpass' });
    S.tone(d, { f: 160, f2: 30, g: 1.0 * v, d: 0.45 });
    S.tone(d, { type: 'sawtooth', f: 2600, f2: 90, g: 0.28 * v, d: 0.5 });
    S.noise(d, { f: 2400, f2: 200, g: 0.4 * v, d: 0.7 });
    S.metal(d, 240, 0.16 * v, 1.1, 0.03);
  },
  eventFire(S, d) { S.tone(d, { f: 420, f2: 36, g: 0.6, d: 0.55 }); S.noise(d, { f: 300, f2: 90, g: 0.4, d: 0.5, type: 'lowpass' }); S.metal(d, 130, 0.14, 0.5); },
  singOpen(S, d) { S.tone(d, { f: 30, f2: 260, g: 0.5, d: 1.2, a: 0.3 }); S.noise(d, { f: 4000, f2: 120, g: 0.3, d: 1.4, a: 0.2 }); },
  singBoom(S, d) { S.tone(d, { f: 90, f2: 22, g: 1.2, d: 1.4 }); S.noise(d, { f: 3500, f2: 80, g: 0.8, d: 1.1, type: 'lowpass' }); S.metal(d, 190, 0.25, 1.5); S.metal(d, 310, 0.18, 1.2, 0.05); },
  empty(S, d) { S.tone(d, { type: 'square', f: 900, g: 0.06, d: 0.03 }); },
  ready(S, d) { S.tone(d, { type: 'triangle', f: 880, g: 0.1, d: 0.08 }); S.tone(d, { type: 'triangle', f: 1320, g: 0.1, d: 0.12, t: 0.07 }); },
  swap(S, d) { S.metal(d, 640, 0.07, 0.07); S.noise(d, { f: 2000, g: 0.08, d: 0.05, t: 0.05 }); },

  jump(S, d) { S.tone(d, { type: 'triangle', f: 150, f2: 280, g: 0.18, d: 0.09 }); S.noise(d, { f: 700, f2: 1400, g: 0.1, d: 0.1 }); },
  djump(S, d) { S.tone(d, { type: 'triangle', f: 300, f2: 620, g: 0.2, d: 0.12 }); S.noise(d, { f: 1500, f2: 3800, g: 0.14, d: 0.16 }); S.tone(d, { f: 900, f2: 1500, g: 0.06, d: 0.18 }); },
  dash(S, d) { S.noise(d, { f: 600, f2: 5200, g: 0.42, d: 0.2, a: 0.008 }); S.tone(d, { type: 'sawtooth', f: 110, f2: 60, g: 0.16, d: 0.18 }); },
  slide(S, d) { S.noise(d, { f: 2400, f2: 500, g: 0.28, d: 0.3 }); S.tone(d, { f: 100, f2: 50, g: 0.3, d: 0.15 }); S.metal(d, 1900, 0.025, 0.25); },
  slidehop(S, d) { S.tone(d, { type: 'triangle', f: 110, f2: 420, g: 0.28, d: 0.18 }); S.noise(d, { f: 900, f2: 4200, g: 0.22, d: 0.35, a: 0.02 }); },
  land(S, d, v) { S.tone(d, { f: 95, f2: 40, g: Math.min(0.9, 0.18 * v), d: 0.1 + v * 0.03 }); S.noise(d, { f: 420, g: Math.min(0.5, 0.12 * v), d: 0.1, type: 'lowpass' }); if (v > 2) S.metal(d, 210, 0.05 * v, 0.2); },
  step(S, d, v) { S.tone(d, { f: 130, f2: 70, g: 0.09 * v, d: 0.05 }); S.noise(d, { f: 2600, g: 0.04 * v, d: 0.03 }); },
  wallrun(S, d) { S.noise(d, { f: 1200, f2: 3200, g: 0.2, d: 0.25, a: 0.02 }); S.metal(d, 700, 0.05, 0.1); },
  wallkick(S, d) { S.tone(d, { f: 140, f2: 48, g: 0.55, d: 0.13 }); S.noise(d, { f: 2000, g: 0.25, d: 0.06 }); S.metal(d, 430, 0.07, 0.18); S.noise(d, { f: 900, f2: 2600, g: 0.14, d: 0.2, t: 0.03 }); },
  mantle(S, d) { S.noise(d, { f: 1800, g: 0.25, d: 0.04 }); S.noise(d, { f: 1600, g: 0.22, d: 0.04, t: 0.045 }); S.tone(d, { f: 120, f2: 70, g: 0.25, d: 0.1 }); S.metal(d, 520, 0.05, 0.15); },
  vault(S, d) { S.noise(d, { f: 500, f2: 2200, g: 0.28, d: 0.18, a: 0.03 }); S.noise(d, { f: 1700, g: 0.18, d: 0.035 }); },
  railOn(S, d) { S.metal(d, 1250, 0.16, 0.4); S.noise(d, { f: 5000, g: 0.2, d: 0.12 }); },
  railLeap(S, d) { S.metal(d, 1900, 0.14, 0.5); S.tone(d, { type: 'triangle', f: 500, f2: 1100, g: 0.14, d: 0.15 }); },
  pad(S, d) { S.tone(d, { type: 'square', f: 90, f2: 720, g: 0.14, d: 0.28 }); S.tone(d, { f: 180, f2: 1440, g: 0.16, d: 0.3 }); S.noise(d, { f: 600, f2: 3000, g: 0.2, d: 0.35 }); },
  slamStart(S, d) { S.tone(d, { type: 'sawtooth', f: 1300, f2: 130, g: 0.1, d: 0.55 }); S.noise(d, { f: 3800, f2: 500, g: 0.2, d: 0.5, a: 0.1 }); },
  slamImpact(S, d, v) { S.tone(d, { f: 85, f2: 24, g: 1.1, d: 0.5 + v * 0.3 }); S.noise(d, { f: 1300, f2: 90, g: 0.8, d: 0.5 + v * 0.2, type: 'lowpass' }); S.metal(d, 150, 0.18 + v * 0.1, 0.7); },
  bounce(S, d) { S.tone(d, { f: 70, f2: 520, g: 0.5, d: 0.35 }); S.tone(d, { type: 'triangle', f: 140, f2: 1040, g: 0.2, d: 0.4 }); S.noise(d, { f: 800, f2: 5000, g: 0.25, d: 0.4 }); },
  grappleFire(S, d) { S.noise(d, { f: 1800, f2: 7000, g: 0.26, d: 0.12 }); S.tone(d, { type: 'sawtooth', f: 300, f2: 1500, g: 0.1, d: 0.1 }); S.metal(d, 900, 0.06, 0.08); },
  grappleHit(S, d) { S.tone(d, { f: 170, f2: 50, g: 0.6, d: 0.12 }); S.metal(d, 760, 0.17, 0.3); S.noise(d, { f: 3000, g: 0.2, d: 0.03 }); },
  grappleMiss(S, d) { S.noise(d, { f: 5000, f2: 900, g: 0.12, d: 0.2 }); },
  release(S, d) { S.noise(d, { f: 800, f2: 2800, g: 0.16, d: 0.2, a: 0.03 }); S.metal(d, 1100, 0.04, 0.08); },
  releaseBonus(S, d) { const n = [784, 988, 1319, 1568]; for (let i = 0; i < n.length; i++) S.tone(d, { type: 'sine', f: n[i], g: 0.17, d: 0.5, t: i * 0.045 }); S.noise(d, { f: 2000, f2: 8000, g: 0.14, d: 0.4, a: 0.05 }); },
  zip(S, d) { S.tone(d, { type: 'sawtooth', f: 180, f2: 900, g: 0.11, d: 0.35, a: 0.03 }); S.noise(d, { f: 700, f2: 3600, g: 0.2, d: 0.35, a: 0.05 }); },
  fling(S, d) { S.noise(d, { f: 500, f2: 6000, g: 0.35, d: 0.4, a: 0.03 }); S.tone(d, { type: 'triangle', f: 200, f2: 800, g: 0.2, d: 0.3 }); },
  yank(S, d) { S.tone(d, { type: 'square', f: 600, f2: 100, g: 0.1, d: 0.2 }); S.metal(d, 380, 0.14, 0.3); },
  kick(S, d) { S.tone(d, { f: 160, f2: 40, g: 0.75, d: 0.14 }); S.noise(d, { f: 900, g: 0.4, d: 0.07, type: 'lowpass' }); S.metal(d, 330, 0.1, 0.2); },
  whiff(S, d) { S.noise(d, { f: 600, f2: 2200, g: 0.18, d: 0.14, a: 0.03 }); },
  dropkick(S, d) { S.tone(d, { f: 130, f2: 26, g: 1.2, d: 0.55 }); S.noise(d, { f: 2800, f2: 150, g: 0.7, d: 0.45, type: 'lowpass' }); S.metal(d, 220, 0.3, 1.0); S.metal(d, 370, 0.2, 0.8, 0.04); },
  rip(S, d) { S.noise(d, { f: 700, f2: 3000, g: 0.4, d: 0.22, q: 3 }); S.tone(d, { type: 'sawtooth', f: 90, f2: 320, g: 0.18, d: 0.2 }); S.metal(d, 410, 0.18, 0.4, 0.12); },
  surf(S, d) { S.metal(d, 260, 0.2, 0.5); S.noise(d, { f: 4500, g: 0.25, d: 0.5 }); },
  ride(S, d) { S.noise(d, { f: 200, f2: 900, g: 0.5, d: 0.7, type: 'lowpass' }); S.tone(d, { type: 'sawtooth', f: 70, f2: 160, g: 0.2, d: 0.6 }); },
  railjump(S, d) { S.noise(d, { f: 7000, g: 0.4, d: 0.05, type: 'highpass' }); S.tone(d, { f: 300, f2: 1200, g: 0.25, d: 0.25 }); S.tone(d, { f: 70, f2: 30, g: 0.8, d: 0.4 }); },
  slingshot(S, d) { S.tone(d, { type: 'sawtooth', f: 60, f2: 1800, g: 0.18, d: 0.5 }); S.tone(d, { f: 120, f2: 2400, g: 0.22, d: 0.6 }); S.noise(d, { f: 200, f2: 7000, g: 0.35, d: 0.6, a: 0.05 }); },
  hijack(S, d) { S.tone(d, { type: 'square', f: 1400, f2: 300, g: 0.1, d: 0.4 }); S.noise(d, { f: 3000, f2: 800, g: 0.25, d: 0.3 }); S.metal(d, 600, 0.12, 0.3); },
  execute(S, d) { S.noise(d, { f: 2600, f2: 500, g: 0.5, d: 0.16 }); S.metal(d, 280, 0.25, 0.6, 0.05); S.tone(d, { f: 220, f2: 40, g: 0.6, d: 0.2, t: 0.05 }); S.tone(d, { f: 1600, f2: 3000, g: 0.1, d: 0.35, t: 0.1 }); },
  perfect(S, d) { const n = [1046, 1568, 2093, 3136]; for (let i = 0; i < n.length; i++) S.tone(d, { f: n[i], f2: n[i] * 1.01, g: 0.12, d: 0.8, t: i * 0.02 }); S.noise(d, { f: 9000, f2: 1500, g: 0.2, d: 0.6, a: 0.1 }); },
  tierUp(S, d, v) { const b = 330 * (1 + v * 0.25); S.tone(d, { type: 'triangle', f: b, f2: b * 2, g: 0.14, d: 0.35 }); S.tone(d, { type: 'sine', f: b * 1.5, f2: b * 3, g: 0.1, d: 0.35, t: 0.08 }); },

  hit(S, d) { S.tone(d, { type: 'square', f: 1750, f2: 1200, g: 0.055, d: 0.03 }); S.noise(d, { f: 3200, g: 0.08, d: 0.025 }); },
  hitMetal(S, d) { S.metal(d, rand(500, 900), 0.1, 0.14); S.noise(d, { f: 2600, g: 0.1, d: 0.025 }); },
  sever(S, d) { S.noise(d, { f: 1700, g: 0.34, d: 0.09 }); S.metal(d, rand(260, 420), 0.2, 0.38); S.tone(d, { f: 130, f2: 50, g: 0.42, d: 0.12 }); },
  severMark(S, d) { S.tone(d, { type: 'square', f: 880, g: 0.08, d: 0.05 }); S.tone(d, { type: 'square', f: 1320, g: 0.08, d: 0.07, t: 0.04 }); },
  coreMark(S, d) { S.tone(d, { type: 'triangle', f: 1760, g: 0.14, d: 0.1 }); S.tone(d, { type: 'triangle', f: 2637, g: 0.14, d: 0.22, t: 0.06 }); },
  overload(S, d) { for (let i = 0; i < 6; i++) S.tone(d, { type: 'square', f: 900 + i * 140, g: 0.09, d: 0.06, t: i * (0.2 - i * 0.017) }); },
  detonate(S, d) { S.tone(d, { f: 110, f2: 28, g: 1.0, d: 0.7 }); S.noise(d, { f: 4000, f2: 120, g: 0.75, d: 0.6, type: 'lowpass' }); S.metal(d, 260, 0.2, 0.9); },
  explosion(S, d, v) { S.tone(d, { f: 90, f2: 30, g: 0.8 * v, d: 0.45 }); S.noise(d, { f: 2600, f2: 100, g: 0.6 * v, d: 0.5, type: 'lowpass' }); },
  clank(S, d, v) { S.metal(d, rand(320, 900), 0.07 * v, 0.14); },
  debris(S, d, v) { S.metal(d, rand(180, 520), 0.09 * v, 0.2); S.noise(d, { f: 1200, g: 0.06 * v, d: 0.04 }); },
  splash(S, d) { S.noise(d, { f: 700, f2: 4000, g: 0.3, d: 0.7, a: 0.02 }); S.tone(d, { f: 90, f2: 40, g: 0.3, d: 0.25 }); },
  bolt(S, d) { S.tone(d, { type: 'sawtooth', f: 900, f2: 180, g: 0.22, d: 0.14 }); S.noise(d, { f: 2000, g: 0.14, d: 0.05 }); },
  rocket(S, d) { S.noise(d, { f: 300, f2: 1200, g: 0.55, d: 0.7 }); S.tone(d, { type: 'sawtooth', f: 90, f2: 220, g: 0.16, d: 0.5 }); },
  rocketBeep(S, d) { S.tone(d, { type: 'square', f: 1500, g: 0.12, d: 0.07 }); },
  aim(S, d) { S.tone(d, { type: 'sawtooth', f: 320, f2: 1250, g: 0.13, d: 0.6, a: 0.1 }); },
  screech(S, d) { S.tone(d, { type: 'square', f: 2100, f2: 3400, g: 0.08, d: 0.14 }); S.tone(d, { type: 'square', f: 2600, f2: 1800, g: 0.08, d: 0.16, t: 0.13 }); },
  skitter(S, d) { for (let i = 0; i < 3; i++) S.noise(d, { f: rand(2600, 4800), g: 0.07, d: 0.018, t: i * 0.045, q: 6 }); },
  waspDive(S, d) { S.tone(d, { type: 'sawtooth', f: 240, f2: 1100, g: 0.17, d: 0.8, a: 0.15 }); S.tone(d, { type: 'sawtooth', f: 246, f2: 1130, g: 0.15, d: 0.8, a: 0.15 }); },
  bulwarkRoar(S, d) { S.tone(d, { type: 'sawtooth', f: 55, f2: 105, g: 0.5, d: 1.0, a: 0.12 }); S.tone(d, { type: 'square', f: 82, f2: 150, g: 0.2, d: 1.0, a: 0.12 }); S.noise(d, { f: 260, f2: 900, g: 0.35, d: 1.0, a: 0.2 }); },
  heavyStep(S, d) { S.tone(d, { f: 70, f2: 32, g: 0.55, d: 0.16 }); S.noise(d, { f: 300, g: 0.25, d: 0.1, type: 'lowpass' }); },
  melee(S, d) { S.tone(d, { type: 'sawtooth', f: 200, f2: 700, g: 0.14, d: 0.3, a: 0.05 }); },
  assemble(S, d) { S.metal(d, rand(600, 1400), 0.07, 0.12); S.noise(d, { f: 5000, g: 0.09, d: 0.07 }); },
  menderBeam(S, d) { S.tone(d, { type: 'sine', f: 620, f2: 940, g: 0.1, d: 0.5, a: 0.1 }); S.tone(d, { type: 'sine', f: 930, f2: 1400, g: 0.07, d: 0.5, a: 0.1 }); },
  deflect(S, d) { S.metal(d, 1500, 0.14, 0.25); S.noise(d, { f: 6000, g: 0.12, d: 0.04 }); },
  catchIt(S, d) { S.tone(d, { f: 500, f2: 130, g: 0.3, d: 0.18 }); S.metal(d, 700, 0.12, 0.2); },
  throwIt(S, d) { S.noise(d, { f: 700, f2: 3600, g: 0.3, d: 0.22 }); S.tone(d, { type: 'triangle', f: 130, f2: 420, g: 0.2, d: 0.18 }); },
  orbit(S, d, v) { S.tone(d, { type: 'sine', f: 280 + v * 55, f2: 340 + v * 55, g: 0.1, d: 0.12 }); S.metal(d, 900 + v * 60, 0.03, 0.06); },
  shotgun(S, d) { S.tone(d, { f: 150, f2: 34, g: 0.95, d: 0.3 }); S.noise(d, { f: 3000, f2: 300, g: 0.6, d: 0.28, type: 'lowpass' }); S.metal(d, 480, 0.18, 0.5, 0.02); S.metal(d, 790, 0.12, 0.35, 0.04); },
  hurt(S, d) { S.tone(d, { type: 'sawtooth', f: 160, f2: 60, g: 0.34, d: 0.2 }); S.noise(d, { f: 1200, g: 0.25, d: 0.1 }); },
  shieldBlock(S, d) { S.metal(d, 300, 0.28, 0.35); S.noise(d, { f: 3200, g: 0.2, d: 0.04 }); },
  death(S, d) { S.tone(d, { type: 'sawtooth', f: 320, f2: 30, g: 0.35, d: 1.4 }); S.noise(d, { f: 2000, f2: 80, g: 0.3, d: 1.2, type: 'lowpass' }); },
  ocStart(S, d) { S.tone(d, { f: 1200, f2: 90, g: 0.4, d: 0.8 }); S.noise(d, { f: 8000, f2: 200, g: 0.3, d: 0.8 }); },
  ocEnd(S, d) { S.tone(d, { f: 80, f2: 900, g: 0.4, d: 0.35 }); S.tone(d, { f: 120, f2: 30, g: 0.9, d: 0.5, t: 0.3 }); S.noise(d, { f: 3000, f2: 200, g: 0.5, d: 0.5, t: 0.3 }); },
  uiClick(S, d) { S.tone(d, { type: 'square', f: 1200, g: 0.08, d: 0.04 }); },
  uiHover(S, d) { S.tone(d, { type: 'sine', f: 1900, g: 0.035, d: 0.03 }); },
  ring(S, d, v) { S.tone(d, { f: 660 * Math.pow(1.0595, v), g: 0.2, d: 0.4 }); S.tone(d, { f: 990 * Math.pow(1.0595, v), g: 0.12, d: 0.4, t: 0.04 }); },
  rattle(S, d) { for (let i = 0; i < 7; i++) S.metal(d, 980 + rand(-30, 30), 0.12 * (1 - i * 0.09), 0.09, i * (0.14 - i * 0.012)); },
  rumble(S, d) { S.noise(d, { f: 60, f2: 240, g: 0.9, d: 4.5, a: 2.0, type: 'lowpass' }); S.tone(d, { f: 28, f2: 55, g: 0.7, d: 4.5, a: 2.0 }); },
  roofTear(S, d) { S.noise(d, { f: 1800, f2: 90, g: 0.9, d: 3.0, a: 0.05, type: 'lowpass' }); S.metal(d, 90, 0.4, 3); S.metal(d, 137, 0.3, 2.4, 0.35); S.tone(d, { type: 'sawtooth', f: 52, f2: 34, g: 0.35, d: 2.8 }); },
  bossStep(S, d) { S.tone(d, { f: 52, f2: 24, g: 1.0, d: 0.5 }); S.noise(d, { f: 220, g: 0.5, d: 0.35, type: 'lowpass' }); S.metal(d, 90, 0.15, 0.8); },
  bossSlam(S, d) { S.tone(d, { f: 64, f2: 18, g: 1.3, d: 1.1 }); S.noise(d, { f: 900, f2: 60, g: 1.0, d: 0.9, type: 'lowpass' }); S.metal(d, 110, 0.3, 1.6); },
  bossCharge(S, d) { S.tone(d, { type: 'sawtooth', f: 40, f2: 170, g: 0.4, d: 1.2, a: 0.3 }); S.tone(d, { type: 'square', f: 61, f2: 255, g: 0.16, d: 1.2, a: 0.3 }); },
  bossHurt(S, d) { S.metal(d, 140, 0.4, 1.4); S.tone(d, { type: 'sawtooth', f: 190, f2: 45, g: 0.4, d: 1.0 }); },
  serpent(S, d) { S.tone(d, { type: 'sawtooth', f: 65, f2: 220, g: 0.35, d: 1.4, a: 0.4 }); S.noise(d, { f: 400, f2: 2200, g: 0.45, d: 1.5, a: 0.4 }); },
  heartbeat(S, d) { S.tone(d, { f: 55, f2: 35, g: 0.9, d: 0.2 }); S.tone(d, { f: 48, f2: 30, g: 0.7, d: 0.22, t: 0.22 }); },
};

/* ============================ MUSIC ============================ */
const MUSIC = {
  started: false, mode: 'none', step: 0, next: 0, level: 0,
  layers: [], targets: [0, 0, 0, 0, 0],
  init() {
    const c = SND.ctx;
    for (let i = 0; i < 5; i++) { const g = c.createGain(); g.gain.value = 0; g.connect(SND.music); this.layers[i] = g; }
    this.next = c.currentTime + 0.1; this.started = true;
  },
  setMode(m) {
    if (this.mode === m) return;
    this.mode = m; this.step = 0;
    if (this.started) this.next = SND.ctx.currentTime + 0.08;
  },
  /* intensity: 0 ambient .. 4 white hot */
  setLayers(base, pulse, drums, arp, lead) {
    this.targets[0] = base; this.targets[1] = pulse; this.targets[2] = drums; this.targets[3] = arp; this.targets[4] = lead;
  },
  duck(on) {
    if (!this.started) return;
    const t = SND.ctx.currentTime;
    SND.musicFilter.frequency.setTargetAtTime(on ? 260 : 20000, t, 0.1);
    SND.music.gain.setTargetAtTime(SETTINGS.music * (on ? 0.1 : 0.55), t, 0.1);
  },
  note(dest, t, type, f, g, d, a, cutoff) {
    const c = SND.ctx;
    const o = c.createOscillator(); o.type = type; o.frequency.value = f;
    const gn = c.createGain();
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.linearRampToValueAtTime(g, t + a);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    if (cutoff) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cutoff; o.connect(fl); fl.connect(gn); }
    else o.connect(gn);
    gn.connect(dest); o.start(t); o.stop(t + a + d + 0.05);
  },
  drum(dest, t, kind) {
    const c = SND.ctx;
    if (kind === 'kick' || kind === 'tom') {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(kind === 'kick' ? 150 : 120, t);
      o.frequency.exponentialRampToValueAtTime(kind === 'kick' ? 40 : 62, t + 0.13);
      g.gain.setValueAtTime(kind === 'kick' ? 0.9 : 0.6, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (kind === 'kick' ? 0.22 : 0.32));
      o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.4);
    } else {
      const s = c.createBufferSource(); s.buffer = SND.noiseBuf;
      const f = c.createBiquadFilter(), g = c.createGain();
      f.type = kind === 'hat' ? 'highpass' : 'bandpass';
      f.frequency.value = kind === 'hat' ? 8200 : kind === 'anvil' ? 3300 : 1800;
      f.Q.value = kind === 'anvil' ? 8 : 0.8;
      g.gain.setValueAtTime(kind === 'hat' ? 0.12 : kind === 'anvil' ? 0.5 : 0.35, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (kind === 'hat' ? 0.035 : 0.16));
      s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + 0.2);
    }
  },
  update() {
    if (!this.started) return;
    const c = SND.ctx;
    const t = c.currentTime;
    for (let i = 0; i < 5; i++) this.layers[i].gain.setTargetAtTime(this.targets[i], t, 0.35);
    if (this.mode === 'none') { this.next = t + 0.05; return; }
    const boss = this.mode === 'boss';
    const sixteenth = 60 / (boss ? 128 : 108) / 4;
    if (this.next < t - 0.2) this.next = t + 0.02;
    while (this.next < t + 0.14) {
      this.schedule(this.step, this.next, sixteenth, boss);
      this.next += sixteenth; this.step++;
    }
  },
  schedule(s, t, d, boss) {
    const beat = s % 16, bar = (s / 16) | 0;
    const mf = (n) => 440 * Math.pow(2, (n - 69) / 12);
    const L = this.layers;
    if (!boss) {
      const roots = [38, 38, 34, 36];                 // D  D  Bb  C
      const root = roots[(bar >> 1) % 4];
      if (beat === 0 && bar % 2 === 0) {              // drone pad
        for (const iv of [0, 7, 12, 15]) this.note(L[0], t, 'sawtooth', mf(root + iv) * rand(0.997, 1.003), 0.055, d * 28, d * 6, 600);
        this.note(L[0], t, 'sine', mf(root - 12), 0.18, d * 30, d * 2);
      }
      if (beat % 2 === 0) this.note(L[1], t, 'sawtooth', mf(root - (beat % 8 === 6 ? -12 : 0)), 0.17, d * 1.5, 0.005, 420);
      if (beat === 0 || beat === 8 || (beat === 11 && bar % 2)) this.drum(L[1], t, 'kick');
      if (beat === 4 || beat === 12) this.drum(L[2], t, 'snare');
      this.drum(L[2], t, 'hat');
      if (beat === 14 && bar % 4 === 3) this.drum(L[2], t, 'anvil');
      const arp = [0, 7, 12, 15, 19, 15, 12, 7];
      this.note(L[3], t, 'square', mf(root + 24 + arp[(s + (bar % 2) * 3) % 8]), 0.045, d * 0.9, 0.004, 2600);
      const lead = [74, 0, 0, 77, 0, 0, 76, 0, 72, 0, 0, 69, 0, 0, 0, 0];
      const ln = lead[beat];
      if (ln) { this.note(L[4], t, 'sawtooth', mf(ln - (bar % 4 === 2 ? 4 : 0)), 0.08, d * 3.5, 0.02, 3200); this.note(L[4], t, 'sawtooth', mf(ln - 12) * 1.006, 0.06, d * 3.5, 0.02, 2400); }
    } else {
      const roots = [40, 40, 41, 38];                 // E phrygian
      const root = roots[(bar >> 1) % 4];
      if (beat === 0) {                               // choir
        for (const iv of [12, 19, 24, 27]) { this.note(L[0], t, 'sawtooth', mf(root + iv) * 1.004, 0.035, d * 14, d * 3, 950); this.note(L[0], t, 'sawtooth', mf(root + iv) * 0.996, 0.035, d * 14, d * 3, 950); }
        this.note(L[0], t, 'sine', mf(root - 12), 0.25, d * 15, 0.02);
      }
      const ost = [0, 0, 12, 0, 1, 0, 12, 0, 0, 0, 12, 0, 3, 1, 0, -2];
      this.note(L[1], t, 'sawtooth', mf(root + ost[beat]), 0.15, d * 0.9, 0.004, 700);
      if (beat % 4 === 0 || beat === 10) this.drum(L[1], t, 'kick');
      if (beat === 4 || beat === 12) this.drum(L[2], t, 'anvil');
      if ([6, 7, 14, 15].includes(beat) || (bar % 4 === 3 && beat > 8)) this.drum(L[2], t, 'tom');
      if (beat % 2) this.drum(L[2], t, 'hat');
      if (beat % 8 === 0 || beat % 8 === 3 || beat % 8 === 6) for (const iv of [24, 31]) this.note(L[3], t, 'sawtooth', mf(root + iv), 0.06, d * 2, 0.015, 1800);
      const mel = [76, 0, 77, 0, 0, 0, 76, 0, 74, 0, 72, 0, 0, 0, 71, 0];
      if (mel[beat] && bar % 4 >= 2) this.note(L[4], t, 'square', mf(mel[beat]), 0.05, d * 2.5, 0.02, 2800);
    }
  },
};
