// ============================================================================
// The film's soundtrack, 60 s, 48 kHz stereo, deterministic.
// The song comes ONLY from the decoded groove. Everything else is the city
// (citizens' own wordless choir and chimes, wind, murmur, footsteps), the
// needle passing, and the room (rain). Mastered to -14 LUFS, <= -1.5 dBTP.
// ============================================================================
const Sound = (() => {
  const SR = K.FS, DUR = K.FILM, N = Math.round(DUR * SR), TAU2 = Math.PI * 2;
  const db = (d) => Math.pow(10, d / 20);
  const env = (pts) => (t) => {          // [[t, dB]...] piecewise linear in dB
    if (t <= pts[0][0]) return db(pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      if (t < pts[i][0]) {
        const [a, va] = pts[i - 1], [b, vb] = pts[i];
        return db(va + ((vb - va) * (t - a)) / (b - a));
      }
    }
    return db(pts[pts.length - 1][1]);
  };
  const bus = () => [new Float32Array(N), new Float32Array(N)];
  const mixIn = (dst, src, gainFn) => {
    const BL = 64;
    for (let i0 = 0; i0 < N; i0 += BL) {
      const g0 = gainFn(i0 / SR), g1 = gainFn((i0 + BL) / SR);
      for (let i = i0; i < Math.min(N, i0 + BL); i++) {
        const g = g0 + ((g1 - g0) * (i - i0)) / BL;
        dst[0][i] += src[0][i] * g; dst[1][i] += src[1][i] * g;
      }
    }
  };
  const addMono = (dst, x, at, gain, pan) => {
    const s = Math.round(at * SR), a = ((pan + 1) * Math.PI) / 4;
    const gl = Math.cos(a) * Math.SQRT2 * gain, gr = Math.sin(a) * Math.SQRT2 * gain;
    for (let i = Math.max(0, -s); i < x.length && s + i < N; i++) { dst[0][s + i] += x[i] * gl; dst[1][s + i] += x[i] * gr; }
  };
  const ar = (x, atk, rel) => {
    const na = Math.round(atk * SR), nr = Math.round(rel * SR);
    for (let i = 0; i < na && i < x.length; i++) x[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / na);
    for (let i = 0; i < nr && i < x.length; i++) x[x.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / nr);
    return x;
  };

  // ------------------------------------------------------------------ choir ---
  const VOWELS = {
    oo: [[330, 90, 1.0], [760, 130, 0.30], [2300, 260, 0.015]],
    oh: [[480, 110, 1.0], [860, 140, 0.50], [2450, 260, 0.025]],
    ah: [[680, 130, 1.0], [1120, 160, 0.55], [2550, 300, 0.045]],
  };
  const formant = (f, a, b, m) => {
    let s = 0.02 / (1 + (f / 900) ** 2);
    for (let i = 0; i < 3; i++) {
      const fc = U.lerp(a[i][0], b[i][0], m), bw = U.lerp(a[i][1], b[i][1], m), g = U.lerp(a[i][2], b[i][2], m);
      const x = (f - fc) / bw;
      s += g / (1 + x * x);
    }
    return s;
  };
  const sing = (out, midi, t0, t1, level, pan, seed, v0, v1) => {
    const r = U.rng(seed);
    const atk = 1.1, rel = 1.2;
    const a = Math.max(0, t0 - 0.35), b = Math.min(DUR, t1 + rel);
    const i0 = Math.round(a * SR), i1 = Math.round(b * SR);
    const f0 = Synth.mtof(midi), BL = 256;
    for (let s = 0; s < 3; s++) {
      const vr = 4.7 + 0.9 * r(), vp = r() * TAU2, vd = 0.0032 + 0.0012 * r();
      const x = new Float32Array(i1 - i0);
      for (let k = 1; k <= 24; k++) {
        const f = k * f0;
        if (f > 1900) break;
        let ph = r() * TAU2;
        let c = Math.cos(ph), sn = Math.sin(ph), prevA = 0;
        for (let j = 0; j < x.length; j += BL) {
          const t = (i0 + j) / SR;
          const m = U.sat((t - t0) / Math.max(0.5, t1 - t0));
          const amp = formant(f, VOWELS[v0], VOWELS[v1], m) / Math.pow(k, 0.85);
          const wq = (TAU2 * f * (1 + vd * Math.sin(TAU2 * vr * t + vp))) / SR;
          const cw = Math.cos(wq), sw = Math.sin(wq);
          const end = Math.min(x.length, j + BL);
          const from = j === 0 ? amp : prevA;
          for (let i = j; i < end; i++) {
            const am = from + ((amp - from) * (i - j)) / BL;
            x[i] += am * sn;
            const nc = c * cw - sn * sw;
            sn = sn * cw + c * sw; c = nc;
          }
          prevA = amp;
        }
      }
      for (let i = 0; i < x.length; i++) {
        const t = (i0 + i) / SR;
        const e = U.smooth(t0 - 0.35, t0 + atk, t) * (1 - U.smooth(t1 - 0.25, t1 + rel, t));
        x[i] *= e;
      }
      addMono(out, x, i0 / SR, level / 3, U.clamp(pan + (s - 1) * 0.22, -0.8, 0.8));
    }
  };
  const CHOIR = [
    // t0, t1, notes (midi), level, vowel from/to
    [0.0, 5.0, [53, 57, 64, 67], 0.9, 'oo', 'oh'],
    [5.0, 11.0, [50, 57, 64, 65], 0.8, 'oh', 'oo'],
    [11.0, 17.0, [53, 58, 62, 69], 0.85, 'oo', 'ah'],
    [17.0, 23.0, [55, 58, 62, 69], 0.8, 'oh', 'oo'],
    [23.0, 29.0, [48, 58, 62, 65], 0.75, 'oo', 'oh'],
    [29.0, 35.0, [52, 57, 60, 67], 0.9, 'oh', 'ah'],
    [35.0, 41.0, [50, 57, 60, 65], 0.9, 'ah', 'oh'],
    [41.0, 44.0, [53, 57, 62, 69], 0.95, 'oh', 'ah'],
    [44.0, 47.0, [55, 58, 65, 70], 1.1, 'ah', 'ah'],
    [47.0, 49.9, [48, 58, 62, 70], 1.3, 'ah', 'ah'],
  ];
  const choirBus = () => {
    const out = bus();
    CHOIR.forEach(([t0, t1, notes, lv, v0, v1], ci) => {
      notes.forEach((n, vi) => {
        const last = ci === CHOIR.length - 1;
        sing(out, n, t0, last ? 49.55 : t1, lv * [0.7, 0.8, 0.85, 0.75][vi], [-0.45, 0.3, -0.15, 0.45][vi], 300 + ci * 7 + vi, v0, v1);
      });
      if (ci >= 7) sing(out, notes[3] + 7 > 77 ? notes[3] + 3 : notes[3] + 5, t0 + 0.4, ci === CHOIR.length - 1 ? 49.5 : t1, lv * 0.35, 0.05, 900 + ci, 'oo', 'ah');
    });
    // the final release must be gone as the record's first chord blooms
    for (const x of out) for (let i = Math.round(49.7 * SR); i < N; i++) x[i] *= Math.max(0, 1 - U.smooth(49.7, 50.5, i / SR));
    return out;
  };

  // ------------------------------------------------------------------ chimes --
  const chimeBus = () => {
    const out = bus();
    const r = U.rng(4242);
    const penta = [72, 74, 77, 79, 81, 84, 86];
    const strike = (t, midi, v, pan) => {
      const o = Synth.INST.bell({ midi, vel: 1, pan: 0, t, dur: 3 }, 1);
      addMono(out, o.buf, t, o.gain * v, pan);
    };
    CHOIR.forEach(([t0, , notes], i) => {
      if (i === 0) { strike(0.02, 77, 0.55, -0.35); strike(0.19, 81, 0.4, 0.3); return; }
      strike(t0 + 0.05, notes[3] + 12 > 86 ? notes[3] : notes[3] + 12, 0.55, -0.3);
      strike(t0 + 0.28, notes[2] + 12, 0.4, 0.35);
    });
    let t = 1.1;
    while (t < 46.5) {
      strike(t, penta[(r() * penta.length) | 0], 0.12 + 0.22 * r(), r() * 1.2 - 0.6);
      t += 0.55 + 1.5 * r();
    }
    // ramp: chimes gather
    [46.7, 47.2, 47.7, 48.15, 48.55, 48.9, 49.2].forEach((tt, k) => strike(tt, [74, 77, 79, 81, 82, 84, 86][k], 0.25 + 0.03 * k, k % 2 ? 0.4 : -0.4));
    return out;
  };

  // ----------------------------------------------------------- wind & crowd ---
  const windBus = () => {
    const out = bus();
    for (let ch = 0; ch < 2; ch++) {
      const x = out[ch];
      const r = U.rng(60 + ch);
      let b0 = 0, b1 = 0, b2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < N; i++) {
        const w = r() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        const pink = (b0 + b1 + b2 + w * 0.1848) * 0.09;
        const t = i / SR;
        const fc = 420 + 190 * U.noise1(t * 0.45, 5 + ch) + 80 * U.noise1(t * 1.3, 9 + ch);
        const a = Math.exp((-TAU2 * fc) / SR);
        y1 = pink + (y1 - pink) * a;
        y2 = y1 + (y2 - y1) * a;
        x[i] = y2 * (0.8 + 0.35 * U.noise1(t * 0.31, 21 + ch));
      }
      DSP.filt(x, 'hp', 110, 0.7, 0, SR);
    }
    return out;
  };
  const crowdBus = () => {
    const out = bus();
    const vows = [[320, 800], [500, 900], [700, 1150], [450, 1700], [300, 2000], [600, 1000]];
    for (let v = 0; v < 14; v++) {
      const r = U.rng(700 + v);
      const x = new Float32Array(N);
      const base = v % 3 === 0 ? 105 + 30 * r() : 170 + 90 * r();
      let t = r() * 1.5, ph = 0, z1 = 0, z2 = 0, w1 = 0, w2 = 0;
      while (t < 50) {
        const phrase = 0.5 + 1.8 * r();
        let s = t;
        while (s < t + phrase && s < DUR - 0.3) {
          const dur = 0.11 + 0.16 * r();
          const [F1, F2] = vows[(r() * vows.length) | 0];
          const f0 = base * (1 + 0.22 * (r() - 0.4));
          const c1 = DSP.biquad('bp', F1, 5, 0, SR), c2 = DSP.biquad('bp', F2, 7, 0, SR);
          const i0 = Math.round(s * SR), n = Math.round(dur * SR);
          for (let i = 0; i < n && i0 + i < N; i++) {
            ph += (TAU2 * f0) / SR;
            const src = Math.sin(ph) + 0.55 * Math.sin(2 * ph) + 0.36 * Math.sin(3 * ph) + 0.25 * Math.sin(4 * ph) + 0.17 * Math.sin(5 * ph) + 0.12 * Math.sin(6 * ph) + 0.35 * (r() - 0.5);
            const y1 = c1.b0 * src + z1; z1 = c1.b1 * src - c1.a1 * y1 + z2; z2 = c1.b2 * src - c1.a2 * y1;
            const y2 = c2.b0 * src + w1; w1 = c2.b1 * src - c2.a1 * y2 + w2; w2 = c2.b2 * src - c2.a2 * y2;
            const e = Math.sin((Math.PI * i) / n);
            x[i0 + i] += (y1 + 0.5 * y2) * e * e * 0.5;
          }
          s += dur * (0.9 + 0.3 * r());
        }
        t = s + 0.35 + 2.2 * r();
      }
      DSP.filt(x, 'lp', 1500, 0.7, 0, SR);
      DSP.filt(x, 'hp', 190, 0.7, 0, SR);
      addMono(out, x, 0, 0.08, ((v * 0.37) % 1) * 1.5 - 0.75);
    }
    const [wl, wr] = DSP.reverb(out[0], out[1], SR, { rt: 2.4, damp: 2200, pre: 0.04, size: 1.3 });
    for (let i = 0; i < N; i++) { out[0][i] = out[0][i] * 0.4 + wl[i] * 0.9; out[1][i] = out[1][i] * 0.4 + wr[i] * 0.9; }
    return out;
  };
  const stepsBus = () => {
    const out = bus();
    const r = U.rng(88);
    let t = 0.1, k = 0;
    while (t < 43) {
      const x = new Float32Array(Math.round(0.09 * SR));
      const nz = DSP.noise(x.length, 4000 + k);
      DSP.filt(nz, 'lp', 1100 + 700 * r(), 0.7, 0, SR);
      DSP.filt(nz, 'hp', 160, 0.7, 0, SR);
      const f = 150 + 80 * r();
      for (let i = 0; i < x.length; i++) {
        const tt = i / SR;
        x[i] = nz[i] * Math.exp(-tt / 0.011) + 0.5 * Math.sin(TAU2 * f * tt) * Math.exp(-tt / 0.018);
      }
      ar(x, 0.003, 0.02);
      addMono(out, x, t, 0.05 + 0.06 * r(), r() * 1.3 - 0.65);
      t += 0.16 + 0.42 * r();
      k++;
    }
    return out;
  };

  // ------------------------------------------------------------------ needle --
  const rumbleBus = () => {
    const out = bus();
    for (let ch = 0; ch < 2; ch++) {
      const r = U.rng(30 + ch);
      const lo = new Float32Array(N), mid = new Float32Array(N), common = U.rng(29);
      let br = 0, bc = 0;
      for (let i = 0; i < N; i++) {
        const w = r() * 2 - 1, wc = common() * 2 - 1;
        br = br * 0.996 + w * 0.06; bc = bc * 0.996 + wc * 0.06;
        lo[i] = bc * 0.85 + br * 0.35;
        mid[i] = w * 0.7 + wc * 0.3;
      }
      DSP.filt(lo, 'lp', 105, 0.7, 0, SR); DSP.filt(lo, 'lp', 150, 0.7, 0, SR);
      DSP.filt(lo, 'hp', 44, 0.7, 0, SR); DSP.filt(lo, 'hp', 34, 0.7, 0, SR);
      DSP.filt(mid, 'bp', 270, 0.8, 0, SR); DSP.filt(mid, 'lp', 700, 0.7, 0, SR);
      for (let i = 0; i < N; i++) {
        const t = i / SR;
        const roll = 0.74 + 0.26 * U.noise1(t * 5.2, 71);
        const grain = 0.5 + 0.5 * Math.abs(U.noise1(t * 17, 72 + ch));
        out[ch][i] = lo[i] * roll * 1.0 + mid[i] * roll * grain * 0.2;
      }
    }
    return out;
  };
  const crackBus = () => {
    const out = bus();
    Rec.GRAINS.filter((g) => g.tag === 'passing' || g.tag === 'needle').forEach((g, gi) => {
      const t = TM.tOfG(g.g);
      const r = U.rng(1200 + gi);
      const x = new Float32Array(Math.round(0.7 * SR));
      const size = g.size / 20;
      for (let k = 0; k < 14; k++) {
        const at = k === 0 ? 0 : 0.008 + 0.3 * r() * r();
        const len = Math.round((0.004 + 0.01 * r()) * SR);
        const nz = DSP.noise(len, 1300 + gi * 20 + k);
        DSP.filt(nz, 'lp', 1500 + 1600 * r(), 0.7, 0, SR);
        DSP.filt(nz, 'hp', 220, 0.7, 0, SR);
        ar(nz, 0.0012, len / SR * 0.6);
        const i0 = Math.round(at * SR), amp = k === 0 ? 1 : 0.4 * r() * Math.exp(-at / 0.14);
        for (let i = 0; i < len && i0 + i < x.length; i++) x[i0 + i] += nz[i] * amp;
      }
      const f = 330 - 90 * size;
      for (let i = 0; i < x.length; i++) {
        const tt = i / SR;
        x[i] += (0.55 * Math.sin(TAU2 * f * tt) + 0.5 * Math.sin(TAU2 * 0.5 * f * tt)) * Math.exp(-tt / 0.045) * U.sat(tt / 0.002);
      }
      addMono(out, x, t, 0.19 + 0.1 * size, (g.wall ? 0.3 : -0.3));
    });
    return out;
  };

  // -------------------------------------------------------------------- room --
  const rainBus = () => {
    const out = bus();
    for (let ch = 0; ch < 2; ch++) {
      const nz = DSP.noise(N, 90 + ch);
      DSP.filt(nz, 'lp', 1500, 0.7, 0, SR); DSP.filt(nz, 'lp', 2600, 0.7, 0, SR); DSP.filt(nz, 'hp', 280, 0.7, 0, SR);
      for (let i = 0; i < N; i++) out[ch][i] = nz[i] * 0.16 * (0.8 + 0.3 * U.noise1(i / SR * 0.7, 40 + ch));
    }
    const r = U.rng(555);
    let t = 49, k = 0;
    while (t < DUR - 0.05) {
      const len = Math.round((0.006 + 0.018 * r()) * SR);
      const nz = DSP.noise(len, 7000 + k);
      DSP.filt(nz, 'bp', 700 + 1900 * r() * r(), 1.2, 0, SR);
      const tau = len / SR / 3;
      for (let i = 0; i < len; i++) nz[i] *= Math.exp(-i / SR / tau);
      ar(nz, 0.0015, 0.003);
      addMono(out, nz, t, 0.12 + 0.5 * r() * r(), r() * 1.4 - 0.7);
      t += -Math.log(1 - r()) / 38;
      k++;
    }
    return out;
  };

  // --------------------------------------------------------------- mastering --
  const kWeight = (x) => {
    const y = Float32Array.from(x);
    DSP.run(y, { b0: 1.53512485958697, b1: -2.69169618940638, b2: 1.19839281085285, a1: -1.69065929318241, a2: 0.73248077421585 });
    DSP.run(y, { b0: 1.0, b1: -2.0, b2: 1.0, a1: -1.99004745483398, a2: 0.99007225036621 });
    return y;
  };
  const loudness = (L, R) => {
    const kl = kWeight(L), kr = kWeight(R);
    const bl = Math.round(0.4 * SR), hop = Math.round(0.1 * SR), z = [];
    for (let s = 0; s + bl <= L.length; s += hop) {
      let e = 0;
      for (let i = s; i < s + bl; i++) e += kl[i] * kl[i] + kr[i] * kr[i];
      z.push(e / bl);
    }
    const lk = (e) => -0.691 + 10 * Math.log10(e + 1e-20);
    const abs = z.filter((e) => lk(e) > -70);
    const m1 = abs.reduce((a, b) => a + b, 0) / abs.length;
    const rel = abs.filter((e) => lk(e) > lk(m1) - 10);
    const integrated = lk(rel.reduce((a, b) => a + b, 0) / rel.length);
    const st = [];
    for (let s = 0; s + 30 <= z.length; s++) { let e = 0; for (let k = 0; k < 30; k++) e += z[s + k]; st.push(lk(e / 30)); }
    return { integrated, shortTerm: st };
  };
  const tpFir = (() => {
    const h = [];
    for (let p = 0; p < 4; p++) {
      const c = [];
      for (let k = -7; k <= 8; k++) {
        const x = k - p / 4;
        const s = Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
        c.push(s * (0.5 + 0.5 * Math.cos((Math.PI * x) / 8.5)));
      }
      h.push(c);
    }
    return h;
  })();
  const truePeakAt = (x, i) => {
    let m = Math.abs(x[i]);
    for (let p = 1; p < 4; p++) {
      let s = 0;
      for (let k = -7; k <= 8; k++) { const j = i + k; if (j >= 0 && j < x.length) s += x[j] * tpFir[p][k + 7]; }
      m = Math.max(m, Math.abs(s));
    }
    return m;
  };
  const limit = (L, R, ceil) => {
    const n = L.length, need = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let p = Math.max(Math.abs(L[i]), Math.abs(R[i]));
      if (p > ceil * 0.6) p = Math.max(truePeakAt(L, i), truePeakAt(R, i));
      need[i] = p > ceil ? ceil / p : 1;
    }
    const LA = Math.round(0.004 * SR), rel = Math.exp(-1 / (0.14 * SR));
    const held = new Float32Array(n);
    let g = 1;
    // look-ahead minimum then smooth release, then a short average for soft edges
    const dq = new Int32Array(n);
    let h = 0, t = 0;
    for (let i = 0, j = 0; i < n; i++) {
      while (j < Math.min(n, i + LA + 1)) { while (t > h && need[dq[t - 1]] >= need[j]) t--; dq[t++] = j++; }
      while (dq[h] < i) h++;
      const target = need[dq[h]];
      g = target < g ? target : target + (g - target) * rel;
      held[i] = g;
    }
    const W = LA;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      sum += held[i];
      if (i >= W) sum -= held[i - W];
      const a = sum / Math.min(i + 1, W);
      const gg = Math.min(a, need[i]);
      L[i] *= gg; R[i] *= gg;
    }
  };

  const master = (L, R, target = -14, ceilDb = -1.7) => {
    for (const x of [L, R]) {
      DSP.filt(x, 'hp', 30, 0.7, 0, SR);
      DSP.filt(x, 'peak', 470, 0.7, -2.2, SR);     // keep the choir and piano body from massing
      DSP.filt(x, 'hs', 3200, 0.55, 3.8, SR);      // open, airy top
      DSP.filt(x, 'lp', 15500, 0.65, 0, SR);
    }
    const ceil = db(ceilDb);
    let gain = db(target - loudness(L, R).integrated);
    let outL, outR, info;
    for (let it = 0; it < 3; it++) {
      outL = Float32Array.from(L, (v) => v * gain);
      outR = Float32Array.from(R, (v) => v * gain);
      limit(outL, outR, ceil);
      info = loudness(outL, outR);
      if (Math.abs(info.integrated - target) < 0.08) break;
      gain *= db(target - info.integrated);
    }
    return { L: outL, R: outR, integrated: info.integrated, gainDb: 20 * Math.log10(gain) };
  };

  // --------------------------------------------------------------- the film ---
  // rec: { yL, yR, g0 } traced groove covering g in [g0, 12+]
  function render(rec, opt = {}) {
    const mix = bus();
    const choir = choirBus();
    const [cwl, cwr] = DSP.reverb(choir[0], choir[1], SR, { rt: 3.2, damp: 3000, pre: 0.045, size: 1.45 });
    for (let i = 0; i < N; i++) { choir[0][i] = choir[0][i] * 0.55 + cwl[i] * 0.62; choir[1][i] = choir[1][i] * 0.55 + cwr[i] * 0.62; }
    const chimes = chimeBus();
    const [hwl, hwr] = DSP.reverb(chimes[0], chimes[1], SR, { rt: 2.8, damp: 4200, pre: 0.03, size: 1.2 });
    for (let i = 0; i < N; i++) { chimes[0][i] = chimes[0][i] * 0.7 + hwl[i] * 0.8; chimes[1][i] = chimes[1][i] * 0.7 + hwr[i] * 0.8; }
    const wind = windBus(), crowd = crowdBus(), steps = stepsBus(), rumble = rumbleBus(), cracks = crackBus(), rain = rainBus();

    // the record, decoded from the groove at the film's time map
    const record = [Rec.play(rec.yL, rec.g0, TM.g, N), Rec.play(rec.yR, rec.g0, TM.g, N)];
    const [rwl, rwr] = DSP.reverb(record[0], record[1], SR, { rt: 0.55, damp: 3800, pre: 0.008, size: 0.45 });
    const roomRec = bus();
    for (let i = 0; i < N; i++) {
      const t = i / SR;
      const room = U.smooth(52.0, 57.5, t);
      const m = 0.5 * (record[0][i] + record[1][i]), narrow = 1 - 0.22 * room;
      roomRec[0][i] = m + (record[0][i] - m) * narrow + rwl[i] * 0.42 * room;
      roomRec[1][i] = m + (record[1][i] - m) * narrow + rwr[i] * 0.42 * room;
    }

    mixIn(mix, choir, env([[0, -20], [3, -16.4], [14, -13.8], [20, -13.4], [26, -14.8], [34, -15], [40, -14.6], [45, -13.8], [47, -13.2], [49.2, -10.8], [50, -14]]));
    mixIn(mix, chimes, env([[0, 1], [3, 1], [15, 2.5], [28, -1], [40, -2], [46, -1], [50, -2], [52, -30]]));
    mixIn(mix, wind, env([[0, -11], [3, -7], [14, -7], [20, -9], [28, -11], [40, -10], [45, -8], [48, -15], [50, -40], [52, -90]]));
    mixIn(mix, crowd, env([[0, 5], [3, 3], [10, -1], [15, 3], [19, 5], [27, 3], [30, 6], [40, 4], [45, -6], [47, -24], [49, -90]]));
    mixIn(mix, steps, env([[0, 2], [3, -2], [8, -16], [17, -4], [20, 1], [27, -2], [30, 1], [40, -1], [43, -18], [44, -90]]));
    mixIn(mix, rumble, env([[0, -16], [1.8, -12], [3, -11], [6, -18], [10, -26], [26, -23], [29, -11], [33, -9.5], [40, -11], [44, -16], [47, -25], [50, -42], [52, -90]]));
    mixIn(mix, cracks, env([[0, -2], [27, -2], [40, -3]]));
    mixIn(mix, roomRec, env([[0, 3.4], [50, 3.4], [58, 2.8], [60, 2.0]]));
    mixIn(mix, rain, env([[0, -90], [49.5, -90], [52.5, -29], [56, -20], [60, -19]]));
    // soft start and a gentle final fade
    for (let i = 0; i < N; i++) {
      const t = i / SR;
      const f = U.sat(t / 0.012) * (1 - 0.92 * U.smooth(59.15, 60.0, t)) * U.sat((DUR - t) / 0.02);
      mix[0][i] *= f; mix[1][i] *= f;
    }
    const out = master(mix[0], mix[1]);
    if (opt.stems) out.stems = { choir, chimes, wind, crowd, steps, rumble, cracks, record, rain };
    return out;
  }

  return { render, master, loudness, truePeakAt };
})();
