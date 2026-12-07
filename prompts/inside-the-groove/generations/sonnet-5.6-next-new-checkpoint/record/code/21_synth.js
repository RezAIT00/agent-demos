// ============================================================================
// Instruments, plate reverb and the "lovingly made vintage record" mix bus.
// Everything is deterministic: seeded noise only, no samples.
// ============================================================================
const DSP = (() => {
  const biquad = (type, f, q, gainDb, sr) => {
    const w = (2 * Math.PI * Math.min(f, sr * 0.49)) / sr, cs = Math.cos(w), sn = Math.sin(w);
    const al = sn / (2 * q), A = Math.pow(10, (gainDb || 0) / 40);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
    else if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
    else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
    else if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * cs; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cs; a2 = 1 - al / A; }
    else if (type === 'ls' || type === 'hs') {
      const s = type === 'ls' ? 1 : -1, sq = 2 * Math.sqrt(A) * al;
      b0 = A * (A + 1 - s * (A - 1) * cs + sq);
      b1 = s * 2 * A * (A - 1 - s * (A + 1) * cs);
      b2 = A * (A + 1 - s * (A - 1) * cs - sq);
      a0 = A + 1 + s * (A - 1) * cs + sq;
      a1 = s * -2 * (A - 1 + s * (A + 1) * cs);
      a2 = A + 1 + s * (A - 1) * cs - sq;
    }
    return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
  };
  const run = (x, c, from = 0, to = x.length) => {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = from; i < to; i++) {
      const v = x[i];
      const y = c.b0 * v + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
      x2 = x1; x1 = v; y2 = y1; y1 = y;
      x[i] = y;
    }
    return x;
  };
  const filt = (x, type, f, q, g, sr) => run(x, biquad(type, f, q, g, sr));
  const noise = (n, seed) => {
    const r = U.rng(seed), x = new Float32Array(n);
    for (let i = 0; i < n; i++) x[i] = r() * 2 - 1;
    return x;
  };

  // 8-line feedback delay network
  const reverb = (inL, inR, sr, opt = {}) => {
    const n = inL.length;
    const rt = opt.rt || 1.8, damp = opt.damp || 4200, pre = Math.round((opt.pre || 0.018) * sr);
    const scale = (opt.size || 1) * (sr / 48000);
    const lens = [1423, 1637, 1871, 2053, 2251, 2467, 2713, 2999].map((l) => Math.round(l * scale));
    const lines = lens.map((l) => new Float32Array(l));
    const idx = new Int32Array(8), lp = new Float64Array(8);
    const fb = lens.map((l) => Math.pow(10, (-3 * l) / (sr * rt)));
    const a = Math.exp((-2 * Math.PI * damp) / sr);
    const oL = new Float32Array(n), oR = new Float32Array(n);
    const v = new Float64Array(8);
    for (let i = 0; i < n; i++) {
      const xl = i >= pre ? inL[i - pre] : 0, xr = i >= pre ? inR[i - pre] : 0;
      let sum = 0;
      for (let k = 0; k < 8; k++) {
        const y = lines[k][idx[k]];
        lp[k] = y + (lp[k] - y) * a;
        v[k] = lp[k] * fb[k];
        sum += v[k];
      }
      oL[i] = (v[0] - v[2] + v[4] - v[6]) * 0.5 + (v[1] + v[5]) * 0.18;
      oR[i] = (v[1] - v[3] + v[5] - v[7]) * 0.5 + (v[2] + v[6]) * 0.18;
      const h = sum * 0.25;                       // Householder reflection
      for (let k = 0; k < 8; k++) {
        lines[k][idx[k]] = v[k] - h + (k & 1 ? xr : xl) * 0.35;
        if (++idx[k] >= lens[k]) idx[k] = 0;
      }
    }
    return [oL, oR];
  };
  return { biquad, run, filt, noise, reverb };
})();

const Synth = (() => {
  const SR = K.FS;
  const TAU2 = 2 * Math.PI;
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  const partial = (buf, f, a, d1, d2, w) => {
    const wq = (TAU2 * f) / SR, cw = Math.cos(wq), sw = Math.sin(wq);
    let c = 1, s = 0, e1 = a * w, e2 = a * (1 - w);
    const n = buf.length;
    for (let i = 0; i < n; i++) {
      buf[i] += (e1 + e2) * s;
      const nc = c * cw - s * sw;
      s = s * cw + c * sw; c = nc;
      e1 *= d1; e2 *= d2;
      if (e1 + e2 < 1.5e-5) break;
    }
  };
  const dec = (tau) => Math.exp(-1 / (tau * SR));
  const envelope = (buf, atk, rel, relTau) => {
    const na = Math.max(1, Math.round(atk * SR)), nr = Math.round(rel * SR);
    for (let i = 0; i < na && i < buf.length; i++) buf[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / na);
    if (relTau > 0) {
      const d = dec(relTau);
      let e = 1;
      for (let i = nr; i < buf.length; i++) { buf[i] *= e; e *= d; }
    }
    const nf = Math.min(480, buf.length);
    for (let i = 0; i < nf; i++) buf[buf.length - 1 - i] *= i / nf;
  };
  const addNoise = (buf, seed, amp, tau, hp, lp) => {
    const n = Math.min(buf.length, Math.round(tau * 8 * SR));
    const x = DSP.noise(n, seed);
    if (hp) DSP.filt(x, 'hp', hp, 0.7, 0, SR);
    if (lp) { DSP.filt(x, 'lp', lp, 0.7, 0, SR); }
    const d = dec(tau);
    let e = amp;
    const na = Math.round(0.002 * SR);
    for (let i = 0; i < n; i++) { buf[i] += x[i] * e * (i < na ? i / na : 1); e *= d; }
  };

  const INST = {
    piano(ev, seed) {
      const f0 = mtof(ev.midi), vel = ev.vel;
      const long = U.clamp(2.9 * Math.pow(2, -(ev.midi - 48) / 27), 0.55, 4.2);
      const relTau = 0.16;
      const buf = new Float32Array(Math.round(Math.min(ev.dur + relTau * 7, long * 6.5) * SR));
      const B = 0.00032 * Math.pow(2, (ev.midi - 60) / 20);
      const fc = 1150 + 3000 * vel * vel;
      for (let k = 1; k <= 22; k++) {
        const f = k * f0 * Math.sqrt(1 + B * k * k) / Math.sqrt(1 + B);
        if (f > 6200) break;
        let a = Math.abs(Math.sin(Math.PI * k * 0.121)) / Math.pow(k, 0.82) / (1 + (f / fc) * (f / fc));
        if (k === 1) a = 0.42 + a * 0.5;
        let tl = long / (1 + 0.42 * (k - 1));
        if (f > 1800) tl *= 0.32;       // upper partials die fast: nothing rings up high
        partial(buf, f, a, dec(tl * 0.24), dec(tl), 0.6);
      }
      addNoise(buf, seed, 0.16 * vel * vel, 0.006, 120, 1300);          // felt hammer
      envelope(buf, ev.atk || 0.0035, ev.dur, relTau);
      return { buf, gain: 0.19 * Math.pow(vel, 1.3), pan: U.clamp((ev.midi - 62) / 60, -0.32, 0.32), send: 0.2 };
    },
    vibes(ev, seed) {
      const f = mtof(ev.midi);
      const t1 = 1.7 * Math.pow(2, -(ev.midi - 69) / 36);
      const relTau = 0.3;
      const buf = new Float32Array(Math.round(Math.min(ev.dur + relTau * 7, t1 * 7) * SR));
      partial(buf, f, 1, dec(t1), dec(t1), 1);
      if (f * 3.99 < 9000) partial(buf, f * 3.99, 0.17 * Math.min(1, 2600 / (f * 3.99)), dec(0.19), dec(0.19), 1);
      if (f * 10.0 < 7000) partial(buf, f * 10.0, 0.018, dec(0.045), dec(0.045), 1);
      addNoise(buf, seed, 0.03 * ev.vel, 0.003, 500, 3000);
      const ph = TAU2 * ((ev.t * 4.3) % 1);                               // motor fan
      for (let i = 0; i < buf.length; i++) buf[i] *= 0.88 + 0.12 * Math.cos(ph + (TAU2 * 4.3 * i) / SR);
      envelope(buf, ev.atk || 0.004, ev.dur, relTau);
      return { buf, gain: 0.115 * ev.vel, pan: ev.pan, send: 0.34 };
    },
    bell(ev) {
      const f = mtof(ev.midi);
      const buf = new Float32Array(Math.round(3.0 * SR));
      partial(buf, f, 1, dec(0.55), dec(0.55), 1);
      partial(buf, f * 2.0, 0.22, dec(0.2), dec(0.2), 1);
      if (f * 3.01 < 6000) partial(buf, f * 3.01, 0.07, dec(0.09), dec(0.09), 1);
      envelope(buf, ev.atk || 0.006, 3.0, 0);
      return { buf, gain: 0.11 * ev.vel, pan: ev.pan, send: 0.45 };
    },
    bass(ev, seed) {
      const f0 = mtof(ev.midi);
      const relTau = 0.07;
      const buf = new Float32Array(Math.round((ev.dur + relTau * 8) * SR));
      for (let k = 1; k <= 16; k++) {
        const f = k * f0 * (1 + 0.00009 * k * k);
        if (f > 2200) break;
        let a = Math.abs(Math.sin(Math.PI * k * 0.23)) / Math.pow(k, 1.25);
        if (k === 1) a *= 0.8;
        if (k === 2 || k === 3) a *= 1.35;
        const tl = 1.25 / (1 + 0.5 * (k - 1));
        partial(buf, f, a, dec(tl * 0.3), dec(tl), 0.45);
      }
      addNoise(buf, seed, 0.2 * ev.vel, 0.007, 90, 700);
      envelope(buf, 0.006, ev.dur, relTau);
      return { buf, gain: 0.185 * ev.vel, pan: -0.04, send: 0.04 };
    },
    strings(ev, seed) {
      const f0 = mtof(ev.midi);
      const relTau = 0.32, atk = Math.min(0.4, ev.dur * 0.45);
      const n = Math.round((ev.dur + relTau * 6) * SR);
      const buf = new Float32Array(n);
      const r = U.rng(seed);
      const BL = 96;
      for (let v = 0; v < 2; v++) {
        const rate = v ? 5.75 : 5.05, vph = r() * TAU2;
        for (let k = 1; k <= 14; k++) {
          const f = k * f0;
          if (f > 1950) break;           // strings stay soft: no held partials above 2 kHz
          const q = f / 1350;
          const a = (0.5 / Math.pow(k, 1.05)) / (1 + q * q * q * q);
          let c = Math.cos(vph * k), s = Math.sin(vph * k);
          for (let i0 = 0; i0 < n; i0 += BL) {
            const t = i0 / SR;
            const depth = 0.0027 * U.sat((t - 0.2) / 0.7);
            const wq = (TAU2 * f * (1 + depth * Math.sin(TAU2 * rate * t + vph))) / SR;
            const cw = Math.cos(wq), sw = Math.sin(wq);
            const end = Math.min(n, i0 + BL);
            for (let i = i0; i < end; i++) {
              buf[i] += a * s;
              const nc = c * cw - s * sw;
              s = s * cw + c * sw; c = nc;
            }
          }
        }
      }
      envelope(buf, Math.max(0.12, atk), ev.dur, relTau);
      return { buf, gain: 0.052 * ev.vel, pan: ev.pan, send: 0.36 };
    },
    // brushed cymbal: a soft burst of shimmer that dies quickly
    cymbal(ev, seed) {
      const n = Math.round(ev.dur * SR);
      const x = DSP.noise(n, seed);
      DSP.filt(x, 'hp', 2600, 0.6, 0, SR);
      DSP.filt(x, 'hp', 1800, 0.7, 0, SR);
      DSP.filt(x, 'lp', 9000, 0.6, 0, SR);
      const d1 = dec(0.035), d2 = dec(0.26);
      let e1 = 0.9, e2 = 0.45;
      for (let i = 0; i < n; i++) { x[i] *= e1 + e2; e1 *= d1; e2 *= d2; }
      envelope(x, ev.atk || 0.003, ev.dur, 0);
      return { buf: x, gain: 0.085 * ev.vel, pan: ev.pan, send: 0.22 };
    },
    swirl(ev, seed) {
      const n = Math.round((ev.dur + 0.04) * SR);
      const x = DSP.noise(n, seed);
      DSP.filt(x, 'hp', 1100, 0.6, 0, SR);
      DSP.filt(x, 'lp', 4600, 0.6, 0, SR);
      DSP.filt(x, 'lp', 7000, 0.7, 0, SR);
      const beat = ev.dur / 4;
      for (let i = 0; i < n; i++) {
        const b = (i / SR) / beat;
        const acc = (Math.floor(b) & 1) ? 1.0 : 0.68;
        const stroke = 0.28 + 0.72 * Math.pow(Math.abs(Math.sin(Math.PI * b)), 1.6);
        x[i] *= stroke * acc;
      }
      const nf = Math.round(0.04 * SR);
      for (let i = 0; i < nf; i++) { const w = i / nf; x[i] *= w; x[n - 1 - i] *= w; }
      return { buf: x, gain: 0.03 * ev.vel, pan: ev.pan, send: 0.1 };
    },
    tap(ev, seed) {
      const buf = new Float32Array(Math.round(0.3 * SR));
      addNoise(buf, seed, 1, 0.038, 520, 3600);
      addNoise(buf, seed + 7, 0.6, 0.012, 150, 900);
      envelope(buf, 0.003, 0.3, 0);
      return { buf, gain: 0.085 * ev.vel, pan: ev.pan, send: 0.16 };
    },
  };

  // Render the song from t = 0 to `dur` seconds. Prefix-stable: a longer render
  // begins with exactly the same samples as a shorter one.
  function renderSong(dur) {
    const { events } = Song.compose();
    const n = Math.round(dur * SR);
    const L = new Float32Array(n), R = new Float32Array(n), sL = new Float32Array(n), sR = new Float32Array(n);
    events.forEach((ev, idx) => {
      const start = Math.round(ev.t * SR);
      if (start >= n) return;
      const o = INST[ev.inst](ev, 9001 + idx * 31);
      const a = ((o.pan + 1) * Math.PI) / 4;
      const gl = Math.cos(a) * Math.SQRT2 * o.gain, gr = Math.sin(a) * Math.SQRT2 * o.gain;
      const m = Math.min(o.buf.length, n - start);
      for (let i = 0; i < m; i++) {
        const v = o.buf[i];
        L[start + i] += v * gl; R[start + i] += v * gr;
        sL[start + i] += v * gl * o.send; sR[start + i] += v * gr * o.send;
      }
    });
    const [wL, wR] = DSP.reverb(sL, sR, SR, { rt: 1.9, damp: 3600, pre: 0.022 });
    for (let i = 0; i < n; i++) { L[i] += wL[i] * 0.85; R[i] += wR[i] * 0.85; }
    for (const x of [L, R]) {
      DSP.filt(x, 'hp', 38, 0.7, 0, SR);
      DSP.filt(x, 'ls', 120, 0.7, -2.0, SR);       // keep the low end from booming
      DSP.filt(x, 'peak', 310, 0.8, -1.5, SR);
      DSP.filt(x, 'peak', 1500, 0.6, 1.0, SR);
      DSP.filt(x, 'peak', 3300, 0.8, -0.8, SR);    // no harshness
      DSP.filt(x, 'hs', 5200, 0.6, 2.0, SR);
      DSP.filt(x, 'lp', 13500, 0.65, 0, SR);
      // gentle tape-style saturation
      const drive = 1.15;
      for (let i = 0; i < n; i++) x[i] = Math.tanh(x[i] * MIX_GAIN * drive) / drive;
    }
    return { L, R };
  }
  const MIX_GAIN = 1.25;

  return { renderSong, mtof, INST, SR };
})();
