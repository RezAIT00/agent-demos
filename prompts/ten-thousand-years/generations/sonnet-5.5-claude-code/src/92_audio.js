// ------------------------------------------------------------------ soundtrack: fully synthesized, rendered offline
const ASR = 48000;
const A_LEN = ASR * DUR;
const C1 = 32.703, C2 = 65.406, C3 = 130.813, G3 = 196.0, C4 = 261.626, G4 = 391.995, C5 = 523.251, G5 = 783.991, C6 = 1046.502;

function aBuffer(ctx, seconds, channels = 2) {
  return ctx.createBuffer(channels, Math.ceil(seconds * ASR), ASR);
}
function noiseBuf(ctx, seconds, seed, color = 'white') {
  const b = aBuffer(ctx, seconds, 2);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch), r = mulberry32(seed * 31 + ch * 977 + 5);
    let last = 0, p0 = 0, p1 = 0, p2 = 0;
    for (let i = 0; i < d.length; i++) {
      const w = r() * 2 - 1;
      if (color === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.4; }
      else if (color === 'pink') {
        p0 = 0.99765 * p0 + w * 0.0990460; p1 = 0.96300 * p1 + w * 0.2965164; p2 = 0.57000 * p2 + w * 1.0526913;
        d[i] = (p0 + p1 + p2 + w * 0.1848) * 0.18;
      } else d[i] = w * 0.6;
    }
    // seamless loop
    const x = Math.min(4800, d.length >> 2);
    for (let i = 0; i < x; i++) { const k = i / x; d[i] = d[i] * k + d[d.length - x + i] * (1 - k); }
  }
  return b;
}
// piecewise-linear automation, points = [[time, value], ...]
function auto(param, points) {
  const first = points[0];
  param.setValueAtTime(first[1], Math.max(0, first[0]));
  for (let i = 1; i < points.length; i++) {
    const [t, v] = points[i];
    if (t <= 0) { param.setValueAtTime(v, 0); continue; }
    param.linearRampToValueAtTime(v, Math.min(t, DUR));
  }
}
// random wobble curve
function curveWobble(param, t0, t1, rate, lo, hi, seed, pow = 1) {
  if (t1 <= t0) return;
  const r = mulberry32(seed);
  const n = Math.max(2, Math.ceil((t1 - t0) * rate));
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) c[i] = lo + (hi - lo) * Math.pow(r(), pow);
  param.setValueCurveAtTime(c, t0, t1 - t0);
}

function panner(ctx, pan, dest) {
  const p = ctx.createStereoPanner();
  p.pan.value = pan;
  p.connect(dest);
  return p;
}
// looping noise through a filter with a gain envelope
function bed(ctx, buf, dest, o) {
  const src = ctx.createBufferSource();
  src.buffer = buf; src.loop = true;
  const g = ctx.createGain();
  let node = src;
  for (const f of o.filters || []) {
    const bq = ctx.createBiquadFilter();
    bq.type = f[0]; bq.frequency.value = f[1]; bq.Q.value = f[2] ?? 0.7;
    node.connect(bq); node = bq;
    if (f[3]) curveWobble(bq.frequency, o.points[0][0] < 0 ? 0 : o.points[0][0], Math.min(DUR, o.points[o.points.length - 1][0]), f[3].rate, f[3].lo, f[3].hi, f[3].seed);
  }
  node.connect(g);
  auto(g.gain, o.points);
  let out = g;
  if (o.wobble) {
    const m = ctx.createGain();
    curveWobble(m.gain, Math.max(0, o.points[0][0]), Math.min(DUR, o.points[o.points.length - 1][0]), o.wobble.rate, o.wobble.lo, o.wobble.hi, o.wobble.seed);
    g.connect(m); out = m;
  }
  out.connect(panner(ctx, o.pan || 0, dest));
  src.start(Math.max(0, o.points[0][0]), o.offset || 0);
  src.stop(Math.min(DUR, o.points[o.points.length - 1][0] + 0.05));
  return g;
}
function shot(ctx, buf, dest, t, gain = 1, pan = 0, rate = 1) {
  if (t >= DUR) return;
  const src = ctx.createBufferSource();
  src.buffer = buf; src.playbackRate.value = rate;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(g);
  g.connect(panner(ctx, pan, dest));
  src.start(Math.max(0, t));
}
// oscillator voice with automation
function tone(ctx, dest, o) {
  const osc = ctx.createOscillator();
  osc.type = o.type || 'sine';
  const t0 = o.gain[0][0], t1 = o.gain[o.gain.length - 1][0];
  osc.frequency.setValueAtTime(o.freq[0][1], Math.max(0, o.freq[0][0]));
  for (let i = 1; i < o.freq.length; i++) {
    if (o.exp) osc.frequency.exponentialRampToValueAtTime(o.freq[i][1], o.freq[i][0]);
    else osc.frequency.linearRampToValueAtTime(o.freq[i][1], o.freq[i][0]);
  }
  if (o.detune) osc.detune.value = o.detune;
  const g = ctx.createGain();
  auto(g.gain, o.gain);
  let node = osc;
  if (o.lowpass) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = o.lowpass; f.Q.value = o.q ?? 0.7;
    node.connect(f); node = f;
  }
  node.connect(g);
  if (o.vibrato) {
    const l = ctx.createOscillator(), lg = ctx.createGain();
    l.frequency.value = o.vibrato[0]; lg.gain.value = o.vibrato[1];
    l.connect(lg); lg.connect(osc.frequency);
    l.start(Math.max(0, t0)); l.stop(Math.min(DUR, t1 + 0.05));
  }
  g.connect(panner(ctx, o.pan || 0, dest));
  osc.start(Math.max(0, t0));
  osc.stop(Math.min(DUR, t1 + 0.05));
}

// ---------- the one piano note: C3 on felt
function pianoNote(ctx, vel, seed) {
  const dur = 11.5;
  const b = aBuffer(ctx, dur, 2);
  const L = b.getChannelData(0), R = b.getChannelData(1);
  const N = L.length;
  const r = mulberry32(seed);
  const Bc = 0.00035;
  const strings = [-0.00055, 0.00012, 0.00068];
  const addPartial = (freq, amp, tFast, tSlow, mixSlow, attack, pan, phase, delay = 0) => {
    if (freq > 9000) return;
    const w = TAU * freq / ASR, cw = Math.cos(w), sw = Math.sin(w);
    let s = Math.sin(phase), c = Math.cos(phase);
    const kf = Math.exp(-1 / (tFast * ASR)), ks = Math.exp(-1 / (tSlow * ASR));
    let ef = 1 - mixSlow, es = mixSlow;
    const d0 = Math.floor(delay * ASR);
    const al = Math.max(1, Math.floor(attack * ASR));
    const gl = amp * Math.cos((pan + 1) * Math.PI / 4), gr = amp * Math.sin((pan + 1) * Math.PI / 4);
    for (let i = d0; i < N; i++) {
      const k = i - d0;
      const a = k < al ? 0.5 - 0.5 * Math.cos(Math.PI * k / al) : 1;
      const v = s * (ef + es) * a;
      L[i] += v * gl; R[i] += v * gr;
      const ns = s * cw + c * sw; c = c * cw - s * sw; s = ns;
      ef *= kf; es *= ks;
      if (ef + es < 2e-5) break;
    }
  };
  const bright = 520 + vel * 900;
  for (let n = 1; n <= 36; n++) {
    const f = n * C3 * Math.sqrt(1 + Bc * n * n) / Math.sqrt(1 + Bc);
    const hammer = Math.abs(Math.sin(Math.PI * n / 7.6)) * 0.85 + 0.15;
    const amp = hammer * Math.pow(n, -0.85) * Math.exp(-f / bright / 1.6) * (n === 1 ? 0.9 : 1);
    if (amp < 0.0015) continue;
    for (let k = 0; k < 3; k++) {
      addPartial(f * (1 + strings[k] * (0.6 + 0.4 * r())), amp * 0.30, 1.35 / (1 + 0.22 * n), 7.5 / (1 + 0.16 * n), 0.34, 0.006 + 0.004 * (1 - vel), (k - 1) * 0.30 + (r() - 0.5) * 0.2, r() * 0.4);
    }
  }
  // sympathetic strings ringing under the open pedal
  const sym = [[C2, 0.050], [C2 * 3, 0.030], [C4, 0.038], [C4 * 1.5, 0.020], [C5, 0.022], [C3 * 5, 0.012], [C5 * 1.5, 0.008], [C6, 0.007]];
  sym.forEach(([f, a], i) => {
    addPartial(f * (1 + 0.0009), a * 0.8, 5.5, 8.0, 0.5, 0.22 + i * 0.03, -0.6 + 0.17 * i, r() * 6, 0.012);
    addPartial(f * (1 - 0.0011), a * 0.8, 5.0, 8.0, 0.5, 0.3 + i * 0.02, 0.6 - 0.17 * i, r() * 6, 0.016);
  });
  // felt hammer: soft knock and breath of noise
  let lp = 0, lp2 = 0;
  const cut = 1 - Math.exp(-TAU * (700 + 900 * vel) / ASR);
  for (let i = 0; i < ASR * 0.12; i++) {
    const t = i / ASR;
    lp += cut * ((r() * 2 - 1) - lp); lp2 += cut * (lp - lp2);
    const e = Math.exp(-t / 0.014) * Math.min(1, t / 0.0012);
    const knock = Math.sin(TAU * (92 - 120 * t) * t) * Math.exp(-t / 0.03) * 0.16;
    const v = lp2 * e * 0.75 + knock * Math.min(1, t / 0.002);
    L[i] += v * 0.7; R[i] += v * 0.7;
  }
  // release the very end of the buffer
  for (let i = N - ASR; i < N; i++) { const k = (N - i) / ASR; L[i] *= k; R[i] *= k; }
  let pk = 0;
  for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
  for (let i = 0; i < N; i++) { L[i] /= pk; R[i] /= pk; }
  return b;
}

// ---------- small precomputed sounds
function monoShot(ctx, seconds, fn) {
  const b = aBuffer(ctx, seconds, 1);
  const d = b.getChannelData(0);
  fn(d, d.length);
  let pk = 1e-6;
  for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
  for (let i = 0; i < d.length; i++) d[i] /= pk;
  return b;
}
function chirpBuf(ctx, kind, seed) {
  const r = mulberry32(seed);
  const dur = kind === 0 ? 0.55 : kind === 1 ? 0.9 : kind === 2 ? 0.35 : 0.7;
  return monoShot(ctx, dur, (d, n) => {
    const syll = [];
    if (kind === 0) for (let i = 0; i < 4; i++) syll.push([i * 0.12, 0.075, 3400 + r() * 500, 4600 + r() * 700, 55, 600]);
    else if (kind === 1) { syll.push([0.0, 0.28, 2300, 3150, 7, 80]); syll.push([0.36, 0.40, 3000, 1900, 24, 260]); }
    else if (kind === 2) for (let i = 0; i < 6; i++) syll.push([i * 0.05, 0.032, 5200 + r() * 900, 3900, 0, 0]);
    else { for (let i = 0; i < 3; i++) syll.push([i * 0.2, 0.15, 1700 + i * 190, 2100 + i * 120, 31, 420]); }
    for (const [t0, len, f0, f1, mf, depth] of syll) {
      let ph = 0, ph2 = 0;
      const i0 = Math.floor(t0 * ASR), m = Math.floor(len * ASR);
      for (let i = 0; i < m && i0 + i < n; i++) {
        const u = i / m;
        ph2 += TAU * mf / ASR;
        const f = lerp(f0, f1, u) + Math.sin(ph2) * depth;
        ph += TAU * f / ASR;
        const e = Math.pow(Math.sin(Math.PI * u), 1.4);
        d[i0 + i] += (Math.sin(ph) + 0.18 * Math.sin(2 * ph)) * e;
      }
    }
  });
}
function bellBuf(ctx, prime, seed) {
  const r = mulberry32(seed);
  const partials = [[0.5, 0.5, 5.5], [1.0, 0.8, 3.6], [1.189, 0.55, 3.0], [1.498, 0.3, 2.3], [2.0, 1.0, 2.0], [2.52, 0.35, 1.3], [2.67, 0.28, 1.1], [3.01, 0.34, 0.95], [4.17, 0.2, 0.6], [5.43, 0.12, 0.4]];
  return monoShot(ctx, 6.5, (d, n) => {
    for (const [ratio, amp, tau] of partials) {
      for (const dt of [0.9993, 1.0009]) {
        const w = TAU * prime * ratio * dt / ASR;
        let ph = r() * 6;
        const k = Math.exp(-1 / (tau * ASR));
        let e = amp * 0.5;
        for (let i = 0; i < n; i++) { ph += w; d[i] += Math.sin(ph) * e * Math.min(1, i / 90); e *= k; }
      }
    }
    for (let i = 0; i < 1400; i++) d[i] += (r() * 2 - 1) * 0.5 * Math.exp(-i / 240);
  });
}
function thudBuf(ctx, f, seed, woody = 1) {
  const r = mulberry32(seed);
  return monoShot(ctx, 0.35, (d, n) => {
    let lp = 0, bp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / ASR;
      const w = r() * 2 - 1;
      lp += 0.16 * (w - lp); bp += 0.02 * (lp - bp);
      d[i] = Math.sin(TAU * f * t * (1 - 0.35 * t / 0.2)) * Math.exp(-t / 0.055) * 0.9
        + Math.sin(TAU * f * 2.71 * t) * Math.exp(-t / 0.028) * 0.4 * woody
        + (lp - bp) * Math.exp(-t / 0.012) * 1.6 * woody;
      d[i] *= Math.min(1, i / 40);
    }
  });
}
function clinkBuf(ctx, f, seed) {
  const r = mulberry32(seed);
  return monoShot(ctx, 0.7, (d, n) => {
    for (const [ratio, amp, tau] of [[1, 1, 0.16], [1.5, 0.7, 0.12], [2.76, 0.45, 0.07], [4.07, 0.25, 0.04]]) {
      let ph = r();
      for (let i = 0; i < n; i++) { ph += TAU * f * ratio / ASR; d[i] += Math.sin(ph) * amp * Math.exp(-i / ASR / tau) * Math.min(1, i / 30); }
    }
  });
}
function crackleBuf(ctx, seconds, density, seed) {
  const r = mulberry32(seed);
  const b = aBuffer(ctx, seconds, 2);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    const count = Math.floor(seconds * density);
    for (let k = 0; k < count; k++) {
      const u = Math.pow(r(), 1.4);
      const i0 = Math.floor(u * (d.length - 2000));
      const amp = (0.15 + 0.85 * r() * r()) * (1 - u * 0.7);
      const f = 300 + r() * 2600;
      const len = 100 + Math.floor(r() * 900);
      for (let i = 0; i < len; i++) d[i0 + i] += (Math.sin(TAU * f * i / ASR) * 0.5 + (r() * 2 - 1) * 0.5) * amp * Math.exp(-i / (len * 0.22));
    }
    for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i]);
  }
  return b;
}
function machineLoopBuf(ctx, seed) {
  const r = mulberry32(seed);
  const beat = 0.3;
  const b = aBuffer(ctx, beat * 8, 2);
  const L = b.getChannelData(0), R = b.getChannelData(1);
  const put = (t0, len, fn, pan) => {
    const i0 = Math.floor(t0 * ASR), m = Math.floor(len * ASR);
    for (let i = 0; i < m; i++) {
      const k = (i0 + i) % L.length;
      const v = fn(i / ASR);
      L[k] += v * (0.5 - pan * 0.5); R[k] += v * (0.5 + pan * 0.5);
    }
  };
  for (let s = 0; s < 8; s++) {
    let lp = 0;
    put(s * beat, 0.16, (t) => { lp += 0.12 * ((r() * 2 - 1) - lp); return (lp * 2.2 + Math.sin(TAU * 74 * t) * 0.8) * Math.exp(-t / 0.045) * Math.min(1, t / 0.002); }, s % 2 ? 0.4 : -0.4);
    if (s % 2 === 1) put(s * beat + 0.02, 0.22, (t) => (Math.sin(TAU * 1047 * t) + 0.7 * Math.sin(TAU * 2637 * t) + 0.5 * Math.sin(TAU * 3790 * t)) * Math.exp(-t / 0.04) * 0.16, 0.2);
    for (let q = 0; q < 2; q++) {
      let hp = 0, prev = 0;
      put(s * beat + q * beat / 2 + 0.07, 0.06, (t) => { const w = r() * 2 - 1; hp = 0.7 * (hp + w - prev); prev = w; return hp * Math.exp(-t / 0.012) * 0.16; }, -0.3 + q * 0.6);
    }
  }
  return b;
}
function reverbIR(ctx, seconds, seed) {
  const b = aBuffer(ctx, seconds, 2);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch), r = mulberry32(seed + ch * 101);
    let lp = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / ASR;
      const c = 0.55 * Math.exp(-t * 0.9) + 0.08;
      lp += c * ((r() * 2 - 1) - lp);
      d[i] = lp * Math.exp(-t * 2.6) * Math.min(1, t / 0.012);
    }
  }
  return b;
}

async function synthSoundtrack() {
  const ctx = new OfflineAudioContext(2, A_LEN, ASR);
  const master = ctx.createGain();
  master.connect(ctx.destination);
  auto(master.gain, [[0, 1], [59.15, 1], [59.98, 0]]);
  const verb = ctx.createConvolver();
  verb.buffer = reverbIR(ctx, 3.2, 12);
  const verbOut = ctx.createGain(); verbOut.gain.value = 0.9;
  verb.connect(verbOut); verbOut.connect(master);
  // the rise and fall of civilisation: applied to every layer except the piano
  const ARC = [[0, 1], [15.5, 1], [24, 0.95], [32, 0.95], [39, 1.0], [40.4, 1.32], [42, 1.5], [43.4, 1.7], [45, 1.65], [46.5, 1.25], [48, 0.95], [50.5, 0.95], [52.3, 0.72], [53.2, 0.14], [54.7, 0.11], [56.2, 1.0], [60, 1.0]];
  const bus = (gain, send, hp = 0, arc = true) => {
    const g = ctx.createGain(); g.gain.value = gain;
    let out = g;
    if (hp) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; g.connect(f); out = f; }
    if (arc) {
      const a = ctx.createGain();
      auto(a.gain, ARC);
      out.connect(a); out = a;
    }
    out.connect(master);
    if (send > 0) { const s = ctx.createGain(); s.gain.value = send; out.connect(s); s.connect(verb); }
    return g;
  };
  const bPiano = bus(1, 0.30, 0, false), bAmb = bus(1, 0.10, 25), bFar = bus(1, 0.55, 60), bLow = bus(1, 0.04, 22), bTone = bus(1, 0.28, 30);
  const rng = makeRng(90210);

  const white = noiseBuf(ctx, 9.7, 1), pink = noiseBuf(ctx, 11.3, 2, 'pink'), brown = noiseBuf(ctx, 13.1, 3, 'brown');

  // ===== the spine: one note, eight strikes =====
  const hard = pianoNote(ctx, 0.95, 41), soft = pianoNote(ctx, 0.50, 43);
  const strikes = [[0, hard, 0.46], [8, soft, 0.30], [16, soft, 0.30], [24, soft, 0.34], [32, soft, 0.36], [40, soft, 0.38], [48, soft, 0.34], [55, hard, 0.30]];
  for (const [t, buf, g] of strikes) shot(ctx, buf, bPiano, t, g);

  // ===== forest: river and birds (0-8, and again from 56) =====
  const river = (points) => {
    bed(ctx, pink, bAmb, { filters: [['highpass', 220], ['lowpass', 1500, 0.5]], points: points.map(([t, v]) => [t, v * 0.24]), pan: -0.45, wobble: { rate: 6, lo: 0.75, hi: 1.15, seed: 5 } });
    bed(ctx, white, bAmb, { filters: [['bandpass', 2300, 0.8, { rate: 8, lo: 1700, hi: 3100, seed: 8 }]], points: points.map(([t, v]) => [t, v * 0.052]), pan: 0.35, offset: 3.1, wobble: { rate: 11, lo: 0.4, hi: 1.3, seed: 9 } });
    bed(ctx, brown, bAmb, { filters: [['lowpass', 420]], points: points.map(([t, v]) => [t, v * 0.10]), pan: 0.0, offset: 5.0 });
  };
  river([[0, 0], [0.9, 1], [7.4, 1], [9.0, 0.28], [15.5, 0.22], [17.0, 0.0]]);
  river([[55.3, 0], [56.2, 0.55], [57.2, 1], [60, 1]]);
  const chirps = [0, 1, 2, 3].map((k) => chirpBuf(ctx, k, 70 + k));
  const birdsong = (t0, t1, every, level) => {
    for (let t = t0; t < t1; t += every * (0.5 + rng())) {
      const k = rng.int(0, 3);
      const g = level * (0.025 + 0.075 * rng() * rng());
      shot(ctx, chirps[k], rng() < 0.5 ? bFar : bAmb, t, g, rng.range(-0.9, 0.9), rng.range(0.9, 1.12));
      if (rng() < 0.3) shot(ctx, chirps[k], bFar, t + 0.55 + rng() * 0.3, g * 0.6, rng.range(-0.9, 0.9), rng.range(0.92, 1.05));
    }
  };
  birdsong(0.35, 8.1, 0.42, 1.0);
  birdsong(8.2, 15.5, 1.7, 0.55);
  birdsong(56.0, 59.4, 0.36, 1.0);
  // the flock beating across at about three seconds
  const flock = (t0) => {
    const flutter = monoShot(ctx, 3.4, (d, n) => {
      const r = mulberry32(55);
      let lp = 0, lp2 = 0;
      for (let i = 0; i < n; i++) {
        const t = i / ASR;
        lp += 0.22 * ((r() * 2 - 1) - lp); lp2 += 0.03 * (lp - lp2);
        const flap = Math.pow(0.5 + 0.5 * Math.sin(TAU * (9 * t + 1.3 * Math.sin(t * 3.1))), 3) * 0.6 + Math.pow(0.5 + 0.5 * Math.sin(TAU * 12.7 * t + 2), 4) * 0.5;
        d[i] = (lp - lp2) * flap * Math.sin(Math.PI * t / 3.4);
      }
    });
    const src = ctx.createBufferSource(); src.buffer = flutter;
    const g = ctx.createGain(); g.gain.value = 0.10;
    const p = ctx.createStereoPanner(); auto(p.pan, [[t0, -0.9], [t0 + 3.4, 0.9]]);
    src.connect(g); g.connect(p); p.connect(bAmb); src.start(t0);
  };
  flock(1.4);
  flock(56.4);

  // ===== trees coming down =====
  const crash = monoShot(ctx, 1.1, (d, n) => {
    const r = mulberry32(61);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / ASR;
      lp += 0.09 * ((r() * 2 - 1) - lp);
      const creak = Math.sin(TAU * (190 - 90 * t) * t + 3 * Math.sin(TAU * 31 * t)) * Math.exp(-((t - 0.12) ** 2) / 0.008) * 0.35;
      d[i] = creak + lp * 2.4 * Math.exp(-((t - 0.45) ** 2) / 0.02) + Math.sin(TAU * 58 * t) * Math.exp(-Math.max(0, t - 0.45) / 0.12) * (t > 0.43 ? 0.8 : 0);
    }
  });
  const fells = FELL_EVENTS.slice().sort((a, b) => a - b);
  let lastFell = 0;
  for (const t of fells) {
    if (t - lastFell < 0.28 || t > 12.5) continue;
    lastFell = t;
    shot(ctx, crash, bFar, t - 0.4, 0.11 + rng() * 0.07, rng.range(-0.8, 0.8), rng.range(0.8, 1.2));
  }

  // ===== village: axes, voices, cowbells =====
  const axes = [thudBuf(ctx, 190, 3), thudBuf(ctx, 232, 4), thudBuf(ctx, 160, 5)];
  const choppers = [[8.15, 0.62, -0.55, 0], [8.4, 0.74, 0.45, 1], [9.1, 0.69, 0.1, 2]];
  for (const [start, period, pan, k] of choppers) {
    for (let t = start; t < 15.9; t += period * (0.94 + rng() * 0.12)) {
      const g = 0.27 * Math.min(1, (t - 7.9) / 0.8) * (t > 14 ? 0.6 : 1) * (0.75 + rng() * 0.4);
      shot(ctx, axes[k], bAmb, t, g, pan, 0.97 + rng() * 0.06);
      shot(ctx, axes[k], bFar, t + 0.11, g * 0.3, -pan, 0.9);
    }
  }
  const murmur = (points, voices, seed, base) => {
    const r = mulberry32(seed);
    for (let v = 0; v < voices; v++) {
      const f1 = 330 + r() * 420, f2 = 1000 + r() * 900;
      const pan = r() * 1.6 - 0.8;
      for (const [f, q, lv] of [[f1, 7, 1.0], [f2, 11, 0.42]]) {
        bed(ctx, pink, bAmb, {
          filters: [['bandpass', f, q, { rate: 7, lo: f * 0.74, hi: f * 1.34, seed: seed * 7 + v * 3 + (q | 0) }]],
          points: points.map(([t, g]) => [t, g * base * lv]),
          pan, offset: r() * 8,
          wobble: { rate: 5.5 + r() * 2, lo: 0.0, hi: 1.9, seed: seed * 13 + v },
        });
      }
    }
  };
  murmur([[7.5, 0], [9.0, 1], [15.4, 1], [16.8, 0]], 5, 17, 0.27);
  const cow = [clinkBuf(ctx, C5, 6), clinkBuf(ctx, G4, 7)];
  for (const t of [9.3, 9.75, 10.05, 11.6, 11.85, 12.9, 13.7, 13.95, 14.3, 15.1]) shot(ctx, cow[rng.int(0, 1)], bFar, t, 0.07 + rng() * 0.05, 0.55, rng.range(0.97, 1.04));
  // hearth crackle
  shot(ctx, crackleBuf(ctx, 7.5, 18, 8), bAmb, 8.4, 0.035);

  // ===== medieval: bells and market =====
  const bellHi = bellBuf(ctx, C4, 21), bellLo = bellBuf(ctx, C3, 22);
  const peal = [[16.9, bellHi, 0.07], [17.9, bellHi, 0.09], [18.8, bellLo, 0.12], [19.7, bellHi, 0.12], [20.5, bellLo, 0.15], [21.25, bellHi, 0.16], [22.0, bellLo, 0.30], [22.02, bellHi, 0.24], [22.5, bellHi, 0.17], [23.0, bellLo, 0.17], [23.55, bellHi, 0.10]];
  for (const [t, b, g] of peal) shot(ctx, b, bTone, t, g, b === bellHi ? 0.2 : -0.15);
  murmur([[15.4, 0], [17.0, 1], [23.4, 1], [24.8, 0]], 8, 29, 0.28);
  const knock = [thudBuf(ctx, 410, 31, 1.3), thudBuf(ctx, 620, 32, 0.8)];
  for (let t = 16.3; t < 24.2; t += 0.16 + rng() * 0.35) shot(ctx, knock[rng.int(0, 1)], bFar, t, 0.04 + rng() * 0.06, rng.range(-0.8, 0.8), rng.range(0.85, 1.25));
  // hooves on the bridge
  for (let t = 17.2; t < 23.6; t += 0.62) for (const [d, g] of [[0, 1], [0.13, 0.7], [0.31, 0.85], [0.44, 0.6]]) shot(ctx, knock[1], bAmb, t + d, 0.03 * g, -0.35, 0.8);
  // masons' chisels while the spire rises
  const chisel = clinkBuf(ctx, C6, 33);
  for (let t = 16.5; t < 21.8; t += 0.33 + rng() * 0.3) shot(ctx, chisel, bFar, t, 0.018 + rng() * 0.018, rng.range(-0.1, 0.4), rng.range(0.95, 1.06));

  // ===== industrial =====
  const mach = machineLoopBuf(ctx, 44);
  bed(ctx, mach, bAmb, { points: [[23.4, 0], [25.0, 0.30], [31.2, 0.30], [32.8, 0]], pan: 0 });
  bed(ctx, brown, bLow, { filters: [['lowpass', 180]], points: [[23.2, 0], [25.2, 0.30], [31.2, 0.30], [33.0, 0]] });
  for (const [f, g, p] of [[C1 * 2, 0.045, -0.2], [C1 * 2 * 1.006, 0.045, 0.2], [C3, 0.016, 0]]) {
    tone(ctx, bLow, { type: 'sawtooth', freq: [[23.3, f]], gain: [[23.3, 0], [25.4, g], [31.3, g], [32.8, 0]], lowpass: 260, pan: p });
  }
  // demolition of the old walls
  shot(ctx, crackleBuf(ctx, 2.6, 160, 45), bFar, 23.7, 0.16);
  bed(ctx, brown, bLow, { filters: [['lowpass', 260]], points: [[23.5, 0], [24.1, 0.35], [26.0, 0]], offset: 2 });
  const whistle = (t, pan, g) => {
    for (const [f, a] of [[C5, 1], [G5, 0.8], [C6, 0.3]]) {
      tone(ctx, bTone, { type: 'triangle', freq: [[t, f * 0.94], [t + 0.12, f], [t + 0.75, f], [t + 0.98, f * 0.97]], gain: [[t, 0], [t + 0.07, g * a], [t + 0.7, g * a * 0.9], [t + 1.0, 0]], vibrato: [6.2, f * 0.004], pan });
    }
    bed(ctx, white, bTone, { filters: [['bandpass', 2100, 2.2]], points: [[t, 0], [t + 0.05, g * 1.2], [t + 0.7, g * 0.8], [t + 1.0, 0]], pan });
  };
  BEATS.whistles.forEach((t, i) => whistle(t, i % 2 ? 0.55 : -0.55, 0.058));
  const chuff = monoShot(ctx, 0.16, (d, n) => {
    const r = mulberry32(71);
    let lp = 0, lp2 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / ASR;
      lp += 0.17 * ((r() * 2 - 1) - lp); lp2 += 0.012 * (lp - lp2);
      d[i] = (lp - lp2) * Math.min(1, t / 0.008) * Math.exp(-t / 0.04);
    }
  });
  BEATS.trains.forEach((t0, i) => {
    const dir = i % 2 ? -1 : 1;
    let t = t0, k = 0;
    while (t < t0 + BEATS.trainDur) {
      const u = (t - t0) / BEATS.trainDur;
      shot(ctx, chuff, bAmb, t, (k % 4 === 0 ? 0.24 : 0.17) * Math.sin(Math.PI * clamp(u * 0.86 + 0.07)), dir * (u * 1.7 - 0.85), 0.92 + (k % 2) * 0.1);
      t += 0.105 - 0.025 * u; k++;
    }
    // wheels over the iron bridge
    for (let w = 0; w < 14; w++) shot(ctx, knock[0], bAmb, t0 + 0.35 + w * 0.085, 0.05, dir * (w / 14 - 0.5), 0.55);
    bed(ctx, brown, bLow, { filters: [['lowpass', 340]], points: [[t0 - 0.1, 0], [t0 + 0.7, 0.28], [t0 + 1.4, 0.28], [t0 + 2.2, 0]], offset: i * 3 });
  });
  for (let t = 24.6; t < 31.6; t += 0.9 + rng() * 0.7) shot(ctx, cow[0], bFar, t, 0.03, rng.range(-0.7, 0.7), 0.45);

  // ===== modern =====
  bed(ctx, brown, bAmb, { filters: [['highpass', 60], ['lowpass', 520]], points: [[31.3, 0], [32.9, 0.50], [39.4, 0.52], [40.8, 0.30], [47.4, 0.26], [48.4, 0]], pan: -0.25 });
  bed(ctx, pink, bAmb, { filters: [['bandpass', 1250, 0.6]], points: [[31.3, 0], [32.9, 0.10], [39.4, 0.11], [40.8, 0.03], [41.5, 0]], pan: 0.25, offset: 4, wobble: { rate: 3, lo: 0.7, hi: 1.2, seed: 81 } });
  bed(ctx, brown, bLow, { filters: [['lowpass', 70]], points: [[31.2, 0], [32.8, 0.55], [39.5, 0.55], [41, 0.45], [47.5, 0.40], [48.6, 0]], offset: 6 });
  const swoosh = (t, len, f, g, dir, dest) => {
    const src = ctx.createBufferSource(); src.buffer = pink; src.loop = true;
    const bq = ctx.createBiquadFilter(); bq.type = 'bandpass'; bq.Q.value = 1.6;
    auto(bq.frequency, [[t, f * 1.25], [t + len * 0.45, f * 1.2], [t + len * 0.6, f * 0.75], [t + len, f * 0.68]]);
    const gg = ctx.createGain(); auto(gg.gain, [[t, 0], [t + len * 0.35, g * 0.45], [t + len * 0.5, g], [t + len * 0.68, g * 0.35], [t + len, 0]]);
    const p = ctx.createStereoPanner(); auto(p.pan, [[t, -0.95 * dir], [t + len, 0.95 * dir]]);
    src.connect(bq); bq.connect(gg); gg.connect(p); p.connect(dest);
    src.start(t, rng() * 8); src.stop(Math.min(DUR, t + len + 0.02));
  };
  for (let t = 32.5; t < 40.2; t += 0.22 + rng() * 0.42) swoosh(t, 0.55 + rng() * 0.6, 500 + rng() * 1100, 0.13 + rng() * 0.15, rng() < 0.5 ? -1 : 1, bAmb);
  const horn = (t, pan, len) => {
    for (const f of [C4, G4]) tone(ctx, bFar, { type: 'sawtooth', freq: [[t, f]], gain: [[t, 0], [t + 0.02, 0.030], [t + len, 0.028], [t + len + 0.08, 0]], lowpass: 1500, pan });
  };
  horn(33.1, -0.6, 0.28); horn(34.75, 0.5, 0.16); horn(34.98, 0.5, 0.3); horn(36.3, -0.2, 0.22); horn(38.0, 0.7, 0.4); horn(39.2, -0.5, 0.2);
  // electric trains and rising towers
  for (const [t, dir] of [[33.9, 1], [36.6, -1], [38.9, 1]]) {
    swoosh(t, 1.5, 700, 0.32, dir, bAmb);
    tone(ctx, bTone, { type: 'sine', freq: [[t, G4], [t + 0.75, C5], [t + 1.5, G4]], gain: [[t, 0], [t + 0.7, 0.018], [t + 1.5, 0]] });
  }
  for (let t = 32.15; t < 36.4; t += 0.36 + rng() * 0.3) shot(ctx, knock[0], bFar, t, 0.07 + rng() * 0.05, rng.range(-0.7, 0.7), 0.42 + rng() * 0.2);
  // neon snapping on
  for (let k = 0; k < 14; k++) tone(ctx, bTone, { type: 'square', freq: [[33.1 + k * 0.2, C3]], gain: [[33.1 + k * 0.2, 0], [33.11 + k * 0.2, 0.009], [33.17 + k * 0.2, 0]], lowpass: 3200, pan: rng.range(-0.7, 0.7) });

  // ===== future =====
  for (const [f, g, p, vb] of [[C2, 0.085, 0, 0.18], [C3 * 1.002, 0.042, -0.5, 0.4], [C3 * 0.998, 0.042, 0.5, 0.6], [G3, 0.026, -0.3, 0.7], [C4, 0.018, 0.3, 1.1], [G4 * 1.003, 0.009, 0.6, 1.6], [C5, 0.007, -0.6, 2.1]]) {
    tone(ctx, bTone, { type: 'sine', freq: [[39.3, f]], gain: [[39.3, 0], [41.0, g * 1.15], [44.0, g * 1.1], [47.4, g * 0.85], [48.5, 0]], vibrato: [vb, f * 0.003], pan: p });
  }
  bed(ctx, white, bTone, { filters: [['highpass', 5200]], points: [[39.6, 0], [41.4, 0.022], [47.3, 0.018], [48.4, 0]], wobble: { rate: 2.5, lo: 0.6, hi: 1.2, seed: 91 } });
  for (let t = 40.6; t < 48.0; t += 0.24 + rng() * 0.36) swoosh(t, 0.7 + rng() * 0.8, 1500 + rng() * 2600, 0.09 + rng() * 0.12, rng() < 0.5 ? -1 : 1, bTone);
  // the tether drives skyward
  const [e0, e1] = BEATS.elevatorShoot;
  bed(ctx, pink, bTone, { filters: [['bandpass', 600, 1.2, { rate: 2, lo: 300, hi: 2400, seed: 93 }]], points: [[e0 - 0.2, 0], [e1 - 0.15, 0.42], [e1 + 0.25, 0.1], [e1 + 0.8, 0]] });
  tone(ctx, bTone, { type: 'sine', exp: true, freq: [[e0, C2], [e1, C5]], gain: [[e0, 0], [e0 + 0.3, 0.09], [e1, 0.12], [e1 + 0.7, 0]] });
  tone(ctx, bLow, { type: 'sine', freq: [[e1 - 0.05, C1 * 1.5], [e1 + 0.9, C1]], gain: [[e1 - 0.06, 0], [e1 + 0.02, 0.42], [e1 + 1.4, 0]] });
  BEATS.climbers.forEach(([t0, t1], i) => {
    const end = Math.min(t1, BEATS.tetherDark);
    for (const [mult, g] of [[1, 0.052], [1.5, 0.022], [2.003, 0.014]]) {
      tone(ctx, bTone, { type: 'sine', exp: true, freq: [[t0, C4 * mult], [end, C4 * mult * Math.pow(4, (end - t0) / (t1 - t0))]], gain: [[t0, 0], [t0 + 0.4, g], [end - 0.35, g], [end, 0]], vibrato: [7 + i, 3 * mult], pan: i ? 0.12 : -0.12 });
    }
  });

  // ===== the lights go out =====
  const powerDown = (t, f, len, g, pan) => {
    tone(ctx, bTone, { type: 'sawtooth', exp: true, freq: [[t, f], [t + len, 28]], gain: [[t, 0], [t + 0.03, g], [t + len * 0.7, g * 0.6], [t + len, 0]], lowpass: 900, pan });
    tone(ctx, bTone, { type: 'sine', exp: true, freq: [[t, f * 0.5], [t + len, 24]], gain: [[t, 0], [t + 0.03, g * 1.6], [t + len, 0]], pan: -pan });
  };
  powerDown(48.05, C5, 1.5, 0.085, -0.4);
  powerDown(48.65, C4, 1.7, 0.095, 0.3);
  powerDown(49.15, G3, 1.2, 0.07, 0.0);
  powerDown(49.9, C3, 1.1, 0.06, -0.2);
  for (let t = 48.0; t < 50.4; t += 0.07 + rng() * 0.16) shot(ctx, knock[1], bFar, t, 0.02 + rng() * 0.03, rng.range(-0.8, 0.8), 2.2 + rng());
  // tether parts
  const snapT = BEATS.tetherSnap;
  shot(ctx, crackleBuf(ctx, 0.5, 220, 96), bTone, snapT, 0.34);
  tone(ctx, bTone, { type: 'triangle', exp: true, freq: [[snapT, 880], [snapT + 1.5, 70]], gain: [[snapT, 0], [snapT + 0.012, 0.20], [snapT + 0.35, 0.09], [snapT + 1.5, 0]], vibrato: [17, 28] });
  // towers fall
  const rubble = crackleBuf(ctx, 1.9, 190, 97);
  BEATS.collapses.forEach((t, i) => {
    const pan = [-0.4, 0.45, 0.05][i];
    bed(ctx, brown, bLow, { filters: [['lowpass', 150]], points: [[t, 0], [t + 0.3, 0.32], [t + 0.9, 0.42], [t + 1.5, 0.20], [Math.min(t + 2.2, 53.9), 0]], pan: pan * 0.5, offset: i * 4 });
    bed(ctx, brown, bAmb, { filters: [['lowpass', 900]], points: [[t + 0.15, 0], [t + 0.9, 0.17], [Math.min(t + 2.0, 53.8), 0]], pan, offset: i * 2 + 1 });
    shot(ctx, rubble, bAmb, t + 0.2, 0.10 - i * 0.012, pan, 0.8 + i * 0.1);
    tone(ctx, bLow, { type: 'sine', freq: [[t + 0.72, 58], [t + 1.5, 29]], gain: [[t + 0.72, 0], [t + 0.76, 0.19], [t + 1.5, 0]] });
  });
  // bridge breaks into the river
  const bb = BEATS.bridgeBreak;
  tone(ctx, bTone, { type: 'sawtooth', freq: [[bb - 0.35, 96], [bb - 0.1, 128], [bb + 0.05, 74]], gain: [[bb - 0.35, 0], [bb - 0.15, 0.05], [bb + 0.05, 0]], lowpass: 700, q: 6, pan: -0.15 });
  shot(ctx, crackleBuf(ctx, 0.6, 140, 98), bAmb, bb, 0.30, -0.15);
  bed(ctx, white, bAmb, { filters: [['highpass', 700], ['lowpass', 5200]], points: [[bb + 0.45, 0], [bb + 0.55, 0.26], [bb + 1.5, 0]], pan: -0.2 });
  // floodwater, vines, then only the wind
  bed(ctx, pink, bAmb, { filters: [['lowpass', 900]], points: [[49.7, 0], [51.3, 0.20], [52.4, 0.15], [53.6, 0.02], [54.2, 0]], offset: 7, wobble: { rate: 5, lo: 0.7, hi: 1.2, seed: 99 } });
  for (let t = 50.0; t < 53.0; t += 0.3 + rng() * 0.5) {
    const f = 90 + rng() * 130;
    tone(ctx, bFar, { type: 'sawtooth', freq: [[t, f], [t + 0.2, f * (1.1 + rng() * 0.3)]], gain: [[t, 0], [t + 0.06, 0.012], [t + 0.22, 0]], lowpass: 900, q: 5, pan: rng.range(-0.7, 0.7) });
  }
  bed(ctx, pink, bAmb, { filters: [['bandpass', 420, 1.4, { rate: 0.9, lo: 260, hi: 700, seed: 101 }]], points: [[50.6, 0], [52.6, 0.085], [54.0, 0.040], [55.2, 0.030], [56.6, 0.02], [60, 0.015]], pan: -0.2, wobble: { rate: 1.4, lo: 0.35, hi: 1.3, seed: 102 } });
  bed(ctx, pink, bAmb, { filters: [['bandpass', 760, 3.0, { rate: 0.7, lo: 560, hi: 980, seed: 103 }]], points: [[51.0, 0], [53.0, 0.030], [55.0, 0.012], [57, 0]], pan: 0.4, offset: 5, wobble: { rate: 1.1, lo: 0.1, hi: 1.4, seed: 104 } });
  // a couple of soft hoof steps as the deer comes back
  const step = thudBuf(ctx, 130, 105, 0.7);
  for (let i = 0; i < 7; i++) shot(ctx, step, bAmb, 55.85 + i * 0.27, 0.025 - i * 0.0018, -0.5, 1.1);

  const out = await ctx.startRendering();
  return masterToWav(out);
}

// gain staging, a gentle look-ahead limiter, and 16-bit WAV
function masterToWav(buf) {
  const L = buf.getChannelData(0).slice(), R = buf.getChannelData(1).slice();
  const n = L.length;
  let pk = 1e-9;
  for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
  // allow the few loudest transients to be limited by about 3 dB
  const ceiling = Math.pow(10, -1.6 / 20);
  const pre = Math.min(ceiling / pk * 1.8, 6.0);
  const look = Math.floor(0.006 * ASR);
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(Math.abs(L[i]), Math.abs(R[i])) * pre;
    need[i] = a > ceiling ? ceiling / a : 1;
  }
  // sliding minimum over the look-ahead window, then smooth release
  const gainArr = new Float32Array(n);
  const dq = new Int32Array(n);
  let head = 0, tail = 0, nextIn = 0, g = 1;
  const rel = 1 - Math.exp(-1 / (0.18 * ASR)), att = 1 - Math.exp(-1 / (0.0012 * ASR));
  for (let i = 0; i < n; i++) {
    while (nextIn < Math.min(n, i + look + 1)) {
      while (tail > head && need[dq[tail - 1]] >= need[nextIn]) tail--;
      dq[tail++] = nextIn++;
    }
    while (dq[head] < i) head++;
    const target = need[dq[head]];
    g += (target - g) * (target < g ? att : rel);
    gainArr[i] = g;
  }
  const wav = new ArrayBuffer(44 + n * 4);
  const v = new DataView(wav);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, ASR, true); v.setUint32(28, ASR * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, n * 4, true);
  const d = new Int16Array(wav, 44);
  const dr = mulberry32(2024);
  for (let i = 0; i < n; i++) {
    for (let ch = 0; ch < 2; ch++) {
      const x = clamp((ch ? R[i] : L[i]) * pre * gainArr[i], -ceiling, ceiling);
      d[i * 2 + ch] = Math.max(-32768, Math.min(32767, Math.round(x * 32767 + (dr() - dr()))));
    }
  }
  return wav;
}

let audioPromise = null;
function renderAudio() {
  if (!audioPromise) audioPromise = synthSoundtrack();
  return audioPromise;
}
