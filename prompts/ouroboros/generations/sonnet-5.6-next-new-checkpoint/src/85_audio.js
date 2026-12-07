// ---------------------------------------------------------------------------
// The score. Everything is synthesised here, deterministically, as one 30 s
// loop of exactly 1,440,000 stereo samples. It loops without a seam because
// every part of it is periodic by construction:
//   * sustained tones are tuned to whole numbers of cycles per 30 s,
//   * one-shot sounds are placed on a circular clock, so tails wrap round,
//   * noise is indexed modulo the loop, and every filter and the reverb are run
//     twice through the loop, keeping the second pass.
// The function is self-contained so that it can also run inside a Worker.
// ---------------------------------------------------------------------------
function synthScore() {
  const SR = 48000, DUR = 30, N = SR * DUR, TAU = Math.PI * 2;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const mod = (a, n) => ((a % n) + n) % n;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  const TS = 16384;
  const SIN = new Float32Array(TS + 1);
  for (let i = 0; i <= TS; i++) SIN[i] = Math.sin(TAU * i / TS);
  const sinC = cycles => { const p = (cycles - Math.floor(cycles)) * TS; const i = p | 0; return SIN[i] + (SIN[i + 1] - SIN[i]) * (p - i); };
  const midi = m => 440 * Math.pow(2, (m - 69) / 12);
  const tune = f => Math.round(f * DUR) / DUR;               // whole cycles per loop

  const bus = () => [new Float32Array(N), new Float32Array(N)];
  const music = bus(), world = bus(), send = bus();

  const noiseA = new Float32Array(N), noiseB = new Float32Array(N);
  { const r = rng(7001), s = rng(7002); for (let i = 0; i < N; i++) { noiseA[i] = r() * 2 - 1; noiseB[i] = s() * 2 - 1; } }

  // window over film time (circular): rises over `inn` around a, falls over `out` around b
  const windowAt = (t, a, b, inn, out) => {
    const len = mod(b - a, DUR) || DUR;
    const u = mod(t - a + inn / 2, DUR);
    if (u > len + (inn + out) / 2) return 0;
    return smooth(0, inn, u) * (1 - smooth(len + inn / 2 - out / 2, len + inn / 2 + out / 2, u));
  };
  const envelope = (a, b, inn, out) => {                       // control-rate lookup
    const step = 64, n = N / step, e = new Float32Array(n + 1);
    for (let i = 0; i <= n; i++) e[i] = windowAt((i * step) / SR, a, b, inn, out);
    return i => { const p = i / step, k = p | 0; return e[k] + (e[k + 1] - e[k]) * (p - k); };
  };

  // state variable filter run twice round the loop
  function filtered(src, type, freqFn, q) {
    const out = new Float32Array(N);
    let ic1 = 0, ic2 = 0, g = 0, k = 1 / q, a1 = 0, a2 = 0, a3 = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < N; i++) {
        if ((i & 31) === 0) { g = Math.tan(Math.PI * clamp(freqFn(i / SR), 10, 20000) / SR); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
        const v0 = src[i], v3 = v0 - ic2;
        const v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
        ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
        if (pass) out[i] = type === 'lp' ? v2 : type === 'bp' ? v1 * k : v0 - k * v1 - v2;
      }
    }
    return out;
  }
  const add = (b, i, l, r, wet = 0) => {
    b[0][i] += l; b[1][i] += r;
    if (wet) { send[0][i] += l * wet; send[1][i] += r * wet; }
  };
  const panLR = p => [Math.cos((p + 1) * Math.PI / 4), Math.sin((p + 1) * Math.PI / 4)];
  // a one-shot placed on the circular clock
  function shot(start, length, fn, wet = 0.2, b = world) {
    const i0 = Math.round(mod(start, DUR) * SR), n = Math.round(length * SR);
    for (let j = 0; j < n; j++) {
      const s = fn(j / SR, j);
      if (!s) continue;
      add(b, (i0 + j) % N, s[0], s[1], wet);
    }
  }

  // ---- 1. the endless rise (Shepard-Risset glissando) ----------------------
  {
    const T = 10, f0 = 20, P = 10, K = f0 * T / Math.LN2;        // one octave every T seconds
    for (let i = 0; i < N; i++) {
      const t = i / SR;
      const tau = (t % T) / T;
      const g = Math.pow(2, tau);
      let l = 0, r = 0;
      for (let p = 0; p < P; p++) {
        const lf = Math.log2(f0) + p + tau;
        const d = (lf - Math.log2(330)) / 1.35;
        const a = Math.exp(-d * d);
        if (a < 0.004) continue;
        const ph = K * Math.pow(2, p) * g;
        l += a * (sinC(ph) + 0.55 * sinC(ph * 1.5015 + 0.21) * (p < 7 ? 1 : 0));
        r += a * (sinC(ph * 1.0 + 0.23) + 0.55 * sinC(ph * 1.5015 + 0.67) * (p < 7 ? 1 : 0));
      }
      const lift = 0.78 + 0.22 * sinC(t / 7.5);
      add(music, i, l * 0.030 * lift, r * 0.030 * lift, 0.35);
    }
  }

  // ---- 2. a slow warm progression that comes home every 30 s ---------------
  {
    const chords = [
      [38, 45, 53, 60, 64],   // Dm9
      [34, 41, 50, 57, 62],   // Bbmaj7
      [41, 48, 57, 64, 67],   // Fmaj9
      [36, 43, 52, 57, 62],   // C6/9
      [43, 50, 58, 65, 69],   // Gm9
      [41, 50, 57, 62, 65],   // Dm/F
      [34, 41, 50, 64, 69],   // Bbmaj7#11
      [33, 40, 50, 52, 57],   // Asus4, leaning home
    ];
    const L = 3.75;
    chords.forEach((notes, c) => {
      const start = c * L - 0.75, length = L + 1.5;
      const i0 = Math.round(mod(start, DUR) * SR), n = Math.round(length * SR);
      notes.forEach((m, v) => {
        const base = midi(m);
        const f1 = tune(base * 0.9975), f2 = tune(base * 1.0027);
        const amp = (v === 0 ? 0.050 : 0.030) * (v > 2 ? 0.8 : 1);
        const harm = v === 0 ? [1, 0.45, 0.16, 0.06] : [1, 0.38, 0.22, 0.10, 0.05];
        const pan = [-0.1, 0.25, -0.45, 0.5, -0.25][v];
        const [pl, pr] = panLR(pan);
        for (let j = 0; j < n; j++) {
          const i = (i0 + j) % N, tt = i / SR, u = j / SR;
          const e = smooth(0, 1.5, u) * (1 - smooth(length - 1.5, length, u));
          let a = 0, b = 0;
          for (let h = 0; h < harm.length; h++) {
            a += harm[h] * sinC(f1 * (h + 1) * tt + h * 0.13);
            b += harm[h] * sinC(f2 * (h + 1) * tt + h * 0.37 + 0.2);
          }
          const sw = 0.85 + 0.15 * sinC(tt * (4 + v) / 30 + v * 0.3);
          add(music, i, (a * 0.75 + b * 0.35) * amp * e * sw * pl, (b * 0.75 + a * 0.35) * amp * e * sw * pr, 0.45);
        }
      });
    });
  }

  // ---- 3. the galaxy's choir ----------------------------------------------
  {
    const env = envelope(1.6, 6.4, 2.0, 2.4);
    const voices = [50, 57, 62, 65, 69, 74];
    const formants = [[640, 90, 1.0], [1080, 120, 0.55], [2600, 220, 0.16]];
    voices.forEach((m, v) => {
      const f = tune(midi(m));
      const weights = [];
      for (let h = 1; h <= 18; h++) {
        const hz = f * h;
        let w = 0.02;
        for (const [fc, bw, g] of formants) w += g * Math.exp(-Math.pow((hz - fc) / (bw * 1.6), 2));
        weights.push(w / Math.pow(h, 0.7));
      }
      const [pl, pr] = panLR(-0.7 + v * 0.28);
      for (let i = 0; i < N; i++) {
        const e = env(i);
        if (e <= 0) continue;
        const t = i / SR;
        const vib = 0.0045 * f / 5.0 / TAU * sinC(5.0 * t + v * 0.17) + 0.0016 * f / 0.7 / TAU * sinC(0.7 * t + v * 0.41);
        let s = 0, s2 = 0;
        const ph = f * t + vib;
        for (let h = 0; h < 18; h++) { if (weights[h] < 0.012) continue; s += weights[h] * sinC(ph * (h + 1) + h * v * 0.11); s2 += weights[h] * sinC((ph + 0.31 / f * 0 + vib * 0.6) * (h + 1) + h * 0.29 + 0.37); }
        const a = 0.0135 * e * (0.8 + 0.2 * sinC(t * 3 / 30 + v * 0.2));
        add(world, i, s * a * pl, s2 * a * pr, 0.75);
      }
    });
    const air = filtered(noiseA, 'bp', () => 2400, 0.9), air2 = filtered(noiseB, 'bp', () => 3100, 0.9);
    for (let i = 0; i < N; i++) { const e = env(i); if (e > 0) add(world, i, air[i] * 0.010 * e, air2[i] * 0.010 * e, 0.6); }
  }

  // ---- 4. the star's hum and the planets rushing past ---------------------
  {
    const env = envelope(6.0, 10.4, 1.2, 1.6);
    const rumble = filtered(noiseA, 'lp', () => 140, 0.8);
    const f1 = tune(55), f2 = tune(82.5), f3 = tune(110.3);
    for (let i = 0; i < N; i++) {
      const e = env(i);
      if (e <= 0) continue;
      const t = i / SR;
      const wob = 1 + 0.25 * sinC(t * 111 / 30);
      const hum = (sinC(f1 * t) * 0.55 + sinC(f2 * t + 0.2) * 0.3 + sinC(f3 * t) * 0.25 * wob) * 0.075;
      add(world, i, e * (hum + rumble[i] * 0.22), e * (hum * 0.92 + rumble[(i + 9000) % N] * 0.22), 0.12);
    }
    const planet = (at, len, f0, f1_, from, to, level) => {
      const sweep = filtered(noiseB, 'bp', t => { const u = clamp((mod(t - (at - len / 2), DUR)) / len, 0, 1); return f0 + (f1_ - f0) * Math.sin(Math.PI * u); }, 1.3);
      shot(at - len / 2, len, (u, j) => {
        const x = u / len, e = Math.pow(Math.sin(Math.PI * x), 3);
        const i = (Math.round(mod(at - len / 2, DUR) * SR) + j) % N;
        const [pl, pr] = panLR(from + (to - from) * smooth(0.2, 0.8, x));
        const low = Math.sin(TAU * 46 * u - 9 * x) * e * 0.35;
        return [(sweep[i] * e + low) * level * pl, (sweep[i] * e + low) * level * pr];
      }, 0.3);
    };
    planet(7.25, 1.5, 200, 1300, 0.9, -0.9, 0.22);
    planet(8.40, 1.3, 250, 1700, -0.9, 0.8, 0.17);
    planet(9.55, 1.7, 150, 900, 0.6, -0.4, 0.26);
  }

  // ---- 5. wind high above the blue world, and the roar of entry ------------
  {
    const env = envelope(10.6, 14.9, 1.6, 0.9);
    const w1 = filtered(noiseA, 'bp', t => 420 + 260 * Math.sin(TAU * t * 5 / 30) + 140 * Math.sin(TAU * t * 13 / 30), 1.6);
    const w2 = filtered(noiseB, 'bp', t => 520 + 240 * Math.sin(TAU * t * 7 / 30 + 1.0) + 120 * Math.sin(TAU * t * 11 / 30), 1.6);
    for (let i = 0; i < N; i++) { const e = env(i); if (e > 0) add(world, i, w1[i] * 0.095 * e, w2[i] * 0.095 * e, 0.2); }
    const roarE = envelope(13.0, 14.75, 1.5, 0.7);
    const r1 = filtered(noiseA, 'lp', t => 180 + 1500 * windowAt(t, 13.2, 14.5, 1.4, 0.8), 0.9);
    const r2 = filtered(noiseB, 'lp', t => 160 + 1400 * windowAt(t, 13.2, 14.5, 1.4, 0.8), 0.9);
    const flutter = filtered(noiseA, 'lp', () => 22, 0.7);
    for (let i = 0; i < N; i++) {
      const e = roarE(i);
      if (e <= 0) continue;
      const k = 0.75 + flutter[(i + 20000) % N] * 3.0;
      add(world, i, Math.tanh(r1[i] * 2.2 * k) * 0.24 * e, Math.tanh(r2[i] * 2.2 * k) * 0.24 * e, 0.15);
    }
  }

  // ---- 6. the coast: surf, gulls, a far foghorn ----------------------------
  {
    const env = envelope(14.7, 19.2, 1.0, 1.4);
    const s1 = filtered(noiseA, 'lp', t => 500 + 1600 * Math.pow(0.5 + 0.5 * Math.sin(TAU * t * 8 / 30), 3), 0.7);
    const s2 = filtered(noiseB, 'lp', t => 500 + 1600 * Math.pow(0.5 + 0.5 * Math.sin(TAU * t * 9 / 30 + 2.0), 3), 0.7);
    for (let i = 0; i < N; i++) {
      const e = env(i);
      if (e <= 0) continue;
      const t = i / SR;
      const a = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * sinC(t * 8 / 30), 2), b = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * sinC(t * 9 / 30 + 0.32), 2);
      add(world, i, s1[i] * a * 0.17 * e, s2[i] * b * 0.17 * e, 0.14);
    }
    const gull = (at, pitch, pan, level) => {
      const [pl, pr] = panLR(pan);
      let ph = 0;
      shot(at, 0.42, (u) => {
        const x = u / 0.42;
        const f = pitch * (1.0 + 0.28 * Math.sin(Math.PI * Math.min(1, x * 2.2)) - 0.22 * x) * (1 + 0.012 * Math.sin(TAU * 31 * u));
        ph += f / SR;
        const e = smooth(0, 0.08, x) * (1 - smooth(0.55, 1, x));
        const s = (Math.sin(TAU * ph) + 0.6 * Math.sin(TAU * ph * 2 + 0.4) + 0.35 * Math.sin(TAU * ph * 3)) * e * level;
        return [s * pl, s * pr];
      }, 0.5);
    };
    gull(15.55, 1450, -0.5, 0.030); gull(16.02, 1380, -0.45, 0.026); gull(16.40, 1500, -0.4, 0.018);
    gull(17.05, 1180, 0.6, 0.020); gull(18.25, 1320, 0.2, 0.024); gull(18.62, 1260, 0.25, 0.017);
    const horn = (at, level) => {
      shot(at, 1.9, (u) => {
        const e = smooth(0, 0.25, u) * (1 - smooth(1.25, 1.9, u));
        let s = 0;
        for (let h = 1; h <= 7; h++) s += Math.sin(TAU * 92.5 * h * u) / Math.pow(h, 1.35) + 0.7 * Math.sin(TAU * 116.5 * h * u + h) / Math.pow(h, 1.45);
        return [s * e * level * 0.8, s * e * level];
      }, 0.8);
    };
    horn(17.25, 0.030);
  }

  // ---- 7. the city: traffic, a tram, voices, the evening bell --------------
  const bell = (at, base, level, decay, pan, wet = 0.6) => {
    const partials = [[0.5, 0.5, 1.2], [1.0, 1.0, 1.0], [1.19, 0.75, 0.8], [1.5, 0.35, 0.65], [2.0, 0.6, 0.55], [2.66, 0.28, 0.4], [3.01, 0.22, 0.3], [4.1, 0.14, 0.22]];
    const [pl, pr] = panLR(pan);
    shot(at, Math.min(7, decay * 4), (u) => {
      let a = 0, b = 0;
      for (const [r, g, d] of partials) {
        const e = Math.exp(-u / (decay * d));
        a += g * e * Math.sin(TAU * base * r * u);
        b += g * e * Math.sin(TAU * base * r * 1.0016 * u + r);
      }
      const on = smooth(0, 0.004, u);
      return [a * level * on * pl, b * level * on * pr];
    }, wet);
  };
  {
    const env = envelope(18.8, 23.5, 1.2, 0.9);
    const road = filtered(noiseA, 'lp', () => 260, 0.7), road2 = filtered(noiseB, 'lp', () => 240, 0.7);
    const hiss = filtered(noiseB, 'bp', () => 1500, 0.6);
    for (let i = 0; i < N; i++) {
      const e = env(i);
      if (e > 0) add(world, i, (road[i] * 0.25 + hiss[i] * 0.016) * e, (road2[i] * 0.25 + hiss[(i + 5000) % N] * 0.016) * e, 0.08);
    }
    // cars passing close
    const pass = filtered(noiseA, 'bp', () => 700, 0.8);
    for (const [at, from] of [[19.6, -0.9], [20.7, 0.9], [21.55, -0.8], [22.35, 0.7]]) {
      shot(at - 0.6, 1.2, (u, j) => {
        const x = u / 1.2, e = Math.pow(Math.sin(Math.PI * x), 4);
        const i = (Math.round((at - 0.6) * SR) + j) % N;
        const [pl, pr] = panLR(from * (1 - 2 * x));
        return [pass[i] * e * 0.10 * pl, pass[i] * e * 0.10 * pr];
      }, 0.15);
    }
    // far voices: syllables of formant-filtered noise
    const R = rng(4242);
    const venv = envelope(19.9, 23.0, 1.0, 0.7);
    for (let v = 0; v < 26; v++) {
      const at = 19.8 + R() * 3.1, f1 = 380 + R() * 420, f2 = 1100 + R() * 900, f0 = 110 + R() * 170, len = 0.10 + R() * 0.22, pan = R() * 1.6 - 0.8;
      const [pl, pr] = panLR(pan);
      let ph = 0;
      shot(at, len, (u) => {
        const x = u / len, e = Math.sin(Math.PI * x);
        ph += f0 * (1 + 0.1 * Math.sin(TAU * 4 * u) - 0.12 * x) / SR;
        let s = 0;
        for (let h = 1; h <= 14; h++) {
          const hz = f0 * h;
          const w = Math.exp(-Math.pow((hz - f1) / 170, 2)) + 0.5 * Math.exp(-Math.pow((hz - f2) / 260, 2));
          if (w > 0.02) s += w * Math.sin(TAU * ph * h) / Math.sqrt(h);
        }
        const g = s * e * e * 0.020 * venv(Math.round(mod(at + u, DUR) * SR) % N);
        return [g * pl, g * pr];
      }, 0.45);
    }
    // the tram's bell: two bright strikes
    for (const [at, g] of [[20.45, 0.050], [20.72, 0.044], [21.9, 0.020]]) bell(at, 1180, g, 0.33, 0.35, 0.3);
    // the evening bell from the old quarter
    bell(19.25, 220, 0.052, 1.9, -0.45, 0.7);
    bell(21.10, 220, 0.044, 1.7, -0.4, 0.7);
  }

  // ---- 8. the bedroom: rain on the glass, the clock, the mobile ------------
  {
    const rainE = envelope(23.0, 27.9, 0.5, 1.8);
    const pane = envelope(23.15, 24.2, 0.5, 1.0);
    const hp = filtered(noiseA, 'hp', () => 1800, 0.7), hp2 = filtered(noiseB, 'hp', () => 1900, 0.7);
    const soft = filtered(noiseA, 'bp', () => 900, 0.5);
    for (let i = 0; i < N; i++) {
      const e = rainE(i);
      if (e <= 0) continue;
      const near = 0.32 + 0.68 * pane(i);
      add(world, i, (hp[i] * 0.034 + soft[i] * 0.05) * e * near, (hp2[i] * 0.034 + soft[(i + 31000) % N] * 0.05) * e * near, 0.08);
    }
    const R = rng(808);
    for (let d = 0; d < 330; d++) {
      const at = 22.9 + R() * 4.9, f = 1400 + R() * R() * 4200, pan = R() * 1.8 - 0.9, g = (0.006 + R() * R() * 0.038);
      const lvl = g * windowAt(at, 23.0, 27.4, 0.5, 1.6) * (0.4 + 0.6 * windowAt(at, 23.1, 24.1, 0.4, 0.9));
      if (lvl < 0.0008) continue;
      const [pl, pr] = panLR(pan);
      shot(at, 0.022, (u) => { const s = Math.sin(TAU * f * u * (1 + 6 * u)) * Math.exp(-u / 0.0045) * lvl; return [s * pl, s * pr]; }, 0.12);
    }
    // the clock on the wall: heard in the room and in the marble's hush
    const tickNoise = rng(99);
    for (let s = 0; s < 30; s++) {
      const g = windowAt(s, 23.4, 1.9, 1.2, 1.0);
      if (g <= 0.01) continue;
      const f = s % 2 ? 2350 : 1750;
      const [pl, pr] = panLR(0.42);
      shot(s + 0.02, 0.05, (u) => {
        const v = (Math.sin(TAU * f * u) * 0.6 + Math.sin(TAU * f * 2.71 * u) * 0.25 + (tickNoise() * 2 - 1) * Math.exp(-u / 0.0012) * 0.8) * Math.exp(-u / 0.0075) * 0.050 * g;
        return [v * pl, v * pr];
      }, 0.22);
    }
    // the mobile's soft clink
    const clink = (at, base, pan, level) => {
      const [pl, pr] = panLR(pan);
      shot(at, 1.6, (u) => {
        const s = (Math.sin(TAU * base * u) * Math.exp(-u / 0.5) + 0.55 * Math.sin(TAU * base * 2.756 * u) * Math.exp(-u / 0.22) + 0.25 * Math.sin(TAU * base * 5.404 * u) * Math.exp(-u / 0.1)) * level * smooth(0, 0.002, u);
        return [s * pl, s * pr];
      }, 0.55);
    };
    clink(24.35, 2093, -0.4, 0.022); clink(24.58, 2637, -0.3, 0.015); clink(26.05, 1760, -0.5, 0.019); clink(26.4, 2349, -0.2, 0.010);
  }

  // ---- 9. the marble: a ring of glass and the child's breath ---------------
  {
    const glass = (at, base, level, decay, wet) => {
      const parts = [[1, 1, 1], [2.32, 0.42, 0.62], [4.25, 0.22, 0.38], [6.63, 0.10, 0.24]];
      shot(at, Math.min(9, decay * 4.5), (u) => {
        let a = 0, b = 0;
        for (const [r, g, d] of parts) {
          const e = Math.exp(-u / (decay * d)) * g;
          a += e * (Math.sin(TAU * base * r * u) + 0.6 * Math.sin(TAU * (base * r + 1.3) * u));
          b += e * (Math.sin(TAU * base * r * u + 1.1) + 0.6 * Math.sin(TAU * (base * r - 1.1) * u + 0.4));
        }
        const on = smooth(0, 0.35, u);
        return [a * level * on, b * level * on];
      }, wet);
    };
    glass(28.35, midi(81), 0.017, 1.7, 0.7);       // A5
    glass(29.25, midi(86), 0.014, 1.9, 0.7);       // D6, ringing across the seam
    glass(0.65, midi(88), 0.008, 1.2, 0.8);
    // breathing, in time with the child's shoulders (period 3.75 s)
    const br = filtered(noiseA, 'bp', t => 700 + 320 * Math.sin(TAU * t / 3.75), 1.1);
    const br2 = filtered(noiseB, 'lp', () => 2200, 0.6);
    const env = envelope(25.2, 1.9, 1.6, 0.9);
    for (let i = 0; i < N; i++) {
      const e = env(i);
      if (e <= 0) continue;
      const t = i / SR, c = (t / 3.75) % 1;
      const inh = c < 0.42 ? Math.pow(Math.sin(Math.PI * c / 0.42), 2) : 0;
      const exh = c > 0.50 && c < 0.96 ? Math.pow(Math.sin(Math.PI * (c - 0.50) / 0.46), 2) * 0.75 : 0;
      const a = (inh + exh) * e;
      add(world, i, br[i] * a * 0.052 + br2[i] * a * 0.004, br[(i + 700) % N] * a * 0.047 + br2[(i + 900) % N] * a * 0.004, 0.1);
    }
    // a soft breath of air as each world gives way to the next
    const sw = filtered(noiseB, 'bp', t => 500 + 900 * (0.5 + 0.5 * Math.sin(TAU * t * 7 / 30)), 0.8);
    for (const at of [1.5, 6.0, 10.3, 14.6, 18.9, 23.2, 27.5]) {
      shot(at - 1.0, 1.8, (u, j) => {
        const x = u < 1.0 ? smooth(0, 1.0, u) : 1 - smooth(1.0, 1.8, u);
        const i = (Math.round(mod(at - 1.0, DUR) * SR) + j) % N;
        const g = x * x * 0.040;
        return [sw[i] * g, sw[(i + 2400) % N] * g];
      }, 0.4);
    }
    // and a deep soft note as we pass into it
    [[1.5, 38], [6.0, 43], [10.3, 36], [14.6, 41], [18.9, 38], [23.2, 34], [27.5, 33]].forEach(([at, m]) => {
      const f = midi(m);
      shot(at - 0.08, 2.6, (u) => { const e = smooth(0, 0.12, u) * Math.exp(-u / 0.8); const s = (Math.sin(TAU * f * u) + 0.3 * Math.sin(TAU * f * 2 * u)) * e * 0.060; return [s, s]; }, 0.2);
    });
  }

  // ---- reverb: eight cross-coupled delay lines, twice round the loop -------
  const wet = bus();
  {
    const lens = [1423, 1777, 2203, 2557, 2999, 3469, 3931, 4519];
    const lines = lens.map(n => new Float32Array(n));
    const idx = new Int32Array(8), damp = new Float64Array(8);
    const gains = lens.map(n => Math.pow(10, -3 * n / SR / 3.4));       // 3.4 s to -60 dB
    const ap = [new Float32Array(211), new Float32Array(337)];
    let a0 = 0, a1 = 0;
    const v = new Float64Array(8);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < N; i++) {
        let inL = send[0][i], inR = send[1][i];
        { const d = ap[0][a0]; const x = inL + d * 0.6; ap[0][a0] = x; inL = d - 0.6 * x; a0 = (a0 + 1) % 211; }
        { const d = ap[1][a1]; const x = inR + d * 0.6; ap[1][a1] = x; inR = d - 0.6 * x; a1 = (a1 + 1) % 337; }
        for (let k = 0; k < 8; k++) { const o = lines[k][idx[k]]; damp[k] += (o - damp[k]) * 0.46; v[k] = damp[k] * gains[k]; }
        // fast Hadamard mix
        for (let s = 1; s < 8; s <<= 1) for (let k = 0; k < 8; k += s * 2) for (let j = k; j < k + s; j++) { const a = v[j], b = v[j + s]; v[j] = a + b; v[j + s] = a - b; }
        for (let k = 0; k < 8; k++) { lines[k][idx[k]] = v[k] * 0.353553 + (k & 1 ? inR : inL) * 0.5; idx[k] = (idx[k] + 1) % lens[k]; }
        if (pass) {
          wet[0][i] = (lines[0][idx[0]] + lines[2][idx[2]] - lines[4][idx[4]] + lines[6][idx[6]]) * 0.5;
          wet[1][i] = (lines[1][idx[1]] - lines[3][idx[3]] + lines[5][idx[5]] + lines[7][idx[7]]) * 0.5;
        }
      }
    }
  }

  // ---- master: gentle high-pass, loudness to -14 LUFS, true-peak limiting --
  const out = bus();
  for (let c = 0; c < 2; c++) {
    const mix = new Float32Array(N);
    for (let i = 0; i < N; i++) mix[i] = music[c][i] * 0.95 + world[c][i] + wet[c][i] * 0.55;
    out[c].set(filtered(filtered(mix, 'hp', () => 36, 0.707), 'hp', () => 30, 0.707));
  }

  // BS.1770 K-weighted integrated loudness of the loop
  function loudness(b) {
    const biquad = (x, b0, b1, b2, a1, a2) => {
      const y = new Float64Array(x.length);
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < x.length; i++) {
        const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1; x1 = x[i]; y2 = y1; y1 = v;
        if (pass) y[i] = v;
      }
      return y;
    };
    const k = b.map(ch => biquad(biquad(ch, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585),
      1.0, -2.0, 1.0, -1.99004745483398, 0.99007225036621));
    const block = 0.4 * SR, hop = 0.1 * SR, z = [];
    for (let s = 0; s + block <= N; s += hop) {
      let e = 0;
      for (let c = 0; c < 2; c++) { let acc = 0; for (let i = s; i < s + block; i++) acc += k[c][i] * k[c][i]; e += acc / block; }
      z.push(e);
    }
    const lk = e => -0.691 + 10 * Math.log10(e);
    const abs = z.filter(e => lk(e) > -70);
    const rel = lk(abs.reduce((a, b2) => a + b2, 0) / abs.length) - 10;
    const g = abs.filter(e => lk(e) > rel);
    return lk(g.reduce((a, b2) => a + b2, 0) / g.length);
  }

  // inter-sample peak at each sample (4x, windowed sinc), circular
  const FIR = [1, 2, 3].map(ph => {
    const taps = [];
    for (let k = -7; k <= 8; k++) {
      const x = k - ph / 4;
      const s = Math.sin(Math.PI * x) / (Math.PI * x);
      const w = 0.5 + 0.5 * Math.cos(Math.PI * x / 8.5);
      taps.push(s * w);
    }
    return taps;
  });
  function truePeaks(b) {
    const p = new Float32Array(N);
    for (let c = 0; c < 2; c++) {
      const x = b[c];
      for (let i = 0; i < N; i++) {
        let m = Math.abs(x[i]);
        if (m > p[i] * 0.5 || Math.abs(x[(i + 1) % N]) > p[i] * 0.5) {
          for (let ph = 0; ph < 3; ph++) {
            const t = FIR[ph];
            let s = 0;
            for (let k = 0; k < 16; k++) s += t[k] * x[(i + k - 7 + N) % N];
            if (Math.abs(s) > m) m = Math.abs(s);
          }
        }
        if (m > p[i]) p[i] = m;
      }
    }
    return p;
  }
  function limit(b, ceiling) {
    const peaks = truePeaks(b);
    const need = new Float32Array(N);
    for (let i = 0; i < N; i++) need[i] = peaks[i] > ceiling ? ceiling / peaks[i] : 1;
    // look ahead 5 ms, release over 120 ms; run twice so the gain is periodic
    const look = 240, g = new Float32Array(N).fill(1);
    for (let i = 0; i < N; i++) {
      if (need[i] < 1) for (let j = 0; j <= look; j++) {
        const k = (i - j + N) % N;
        const v = need[i] + (1 - need[i]) * smooth(0, look, j);
        if (v < g[k]) g[k] = v;
      }
    }
    const rel = Math.exp(-1 / (0.12 * SR));
    let cur = 1;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
      cur = g[i] < cur ? g[i] : 1 - (1 - cur) * rel;
      if (cur > g[i]) cur = g[i];
      if (pass) g[i] = cur;
    }
    for (let c = 0; c < 2; c++) for (let i = 0; i < N; i++) b[c][i] *= g[i];
  }

  const CEIL = Math.pow(10, -1.9 / 20);
  for (let it = 0; it < 3; it++) {
    const l = loudness(out);
    const gain = Math.pow(10, (-14.0 - l) / 20);
    if (Math.abs(-14.0 - l) < 0.15 && it > 0) break;
    for (let c = 0; c < 2; c++) for (let i = 0; i < N; i++) out[c][i] *= gain;
    limit(out, CEIL);
  }
  return out;
}

let audioCache = null;
function renderAudioLoop() {
  if (!audioCache) {
    audioCache = new Promise((resolve) => {
      try {
        const src = synthScore.toString() + ';onmessage=()=>{const o=synthScore();postMessage(o,[o[0].buffer,o[1].buffer]);};';
        const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
        const w = new Worker(url);
        w.onmessage = e => { resolve(e.data); w.terminate(); URL.revokeObjectURL(url); };
        w.onerror = () => { w.terminate(); resolve(synthScore()); };
        w.postMessage(0);
      } catch (e) { resolve(synthScore()); }
    });
  }
  return audioCache;
}
