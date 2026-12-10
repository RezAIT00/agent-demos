// ---------- the music: every sample synthesised here, deterministic, no recordings ----------
// D major, 84 bpm, exactly 14 bars in 40 s. Self-contained: it also runs in a worker and in node.
function audioFactory() {
  'use strict';
  const SR = 48000, SECS = 40, LEN = SR * SECS, TAU = Math.PI * 2, BEAT = 60 / 84;
  const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
  const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const dryL = new Float32Array(LEN), dryR = new Float32Array(LEN), sndL = new Float32Array(LEN), sndR = new Float32Array(LEN);
  function rng(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // a mono voice dropped on the buses at time t (it wraps round the loop, so tails join the start)
  function place(buf, t, amp, p, send) {
    const a = (p + 1) * Math.PI / 4, gl = Math.cos(a) * amp, gr = Math.sin(a) * amp;
    const i0 = Math.round(t * SR), n = buf.length;
    for (let i = 0; i < n; i++) {
      let j = (i0 + i) % LEN; if (j < 0) j += LEN;
      const v = buf[i];
      dryL[j] += v * gl; dryR[j] += v * gr; sndL[j] += v * gl * send; sndR[j] += v * gr * send;
    }
  }

  // ---- instruments ----
  // sustained harmonic voice: partials 1/n^slope shaped by a steep low-pass, optional formants, slow vibrato
  function harmonic(f0, dur, o) {
    const a = o.a ?? 0.05, rel = o.r ?? 0.25, total = Math.ceil((dur + rel) * SR);
    const out = new Float32Array(total), nMax = o.nMax ?? 22, slope = o.slope ?? 1;
    const vibD = (o.vib ?? 0) / 1200 * Math.LN2, vibR = o.vibRate ?? 5.2, vibDel = o.vibDelay ?? 0.4, ph = (o.ph ?? 0) * TAU;
    const g = new Float64Array(nMax + 2), tg = new Float64Array(nMax + 2), inc = new Float64Array(nMax + 2);
    const BLK = 64, rnd = rng(o.seed ?? 11), breath = o.breath ?? 0;
    let phase = ph, b1 = 0, b2 = 0;
    for (let b0 = 0; b0 < total; b0 += BLK) {
      const t = b0 / SR;
      let e = smooth(t / a);
      if (t > dur) e *= Math.pow(Math.max(0, 1 - (t - dur) / rel), 1.6);
      const f = f0 * Math.exp(vibD * smooth((t - vibDel) / 0.9) * Math.sin(TAU * vibR * t + ph * 2.3));
      const fc = o.fc1 !== undefined ? o.fc0 + (o.fc1 - o.fc0) * smooth(t / (o.fcT ?? 0.5)) : (o.fc0 ?? 2000);
      for (let n = 1; n <= nMax; n++) {
        const fn = f * n;
        let v = 0;
        if (fn < 7500) { v = Math.pow(n, -slope) / (1 + Math.pow(fn / fc, 4)); if (o.formant) v *= o.formant(fn, t); }
        tg[n] = v * e; inc[n] = (tg[n] - g[n]) / BLK;
      }
      const w = TAU * f / SR, end = Math.min(total, b0 + BLK);
      for (let i = b0; i < end; i++) {
        phase += w;
        const s1 = Math.sin(phase), c2 = 2 * Math.cos(phase);
        let s0 = 0, sp = s1, sum = g[1] * s1; g[1] += inc[1];
        for (let n = 2; n <= nMax; n++) { const s2 = c2 * sp - s0; sum += g[n] * s2; g[n] += inc[n]; s0 = sp; sp = s2; }
        if (breath > 0) { const wn = rnd() * 2 - 1; b1 += 0.08 * (wn - b1); b2 += 0.08 * (b1 - b2); sum += breath * b2 * e * 6; }
        out[i] = sum;
      }
      if (phase > 1e5) phase %= TAU;
    }
    return out;
  }
  // vowels: formant centres (Hz) and weights, all kept below 2.5 kHz and the third formant held very low
  const VOW = { oo: [[300, 1], [870, 0.45], [2240, 0.03]], oh: [[450, 1], [800, 0.7], [2830, 0.03]], ah: [[730, 1], [1090, 0.8], [2440, 0.04]] };
  function vowel(a, b, morph) {
    return (fn, t) => {
      const k = smooth(t / morph); let s = 0;
      for (const [F, G] of VOW[a]) s += (1 - k) * G * Math.exp(-0.5 * Math.pow(Math.log(fn / F) / 0.32, 2));
      for (const [F, G] of VOW[b]) s += k * G * Math.exp(-0.5 * Math.pow(Math.log(fn / F) / 0.32, 2));
      return s + 0.015;
    };
  }
  // piano: inharmonic partials, hammer position comb, higher partials die first, one string per note
  function piano(midi, vel, hold) {
    const f0 = mtof(midi), B = 0.00004 + 0.00012 * Math.pow(f0 / 262, 1.4);
    const T60 = cl(12 * Math.pow(110 / f0, 0.55), 1.2, 11), tail = 0.3;
    const total = Math.ceil((Math.min(hold, T60) + tail) * SR), out = new Float32Array(total);
    for (let n = 1; n <= 28; n++) {
      const fn = f0 * n * Math.sqrt(1 + B * n * n);
      if (fn > 7000) break;
      const strike = Math.abs(Math.sin(Math.PI * n / 7.2)) + 0.14;
      const amp = vel * Math.pow(n, -0.95) * strike * Math.exp(-n * (1.2 - vel) * 0.21);
      if (amp < 1e-4) continue;
      const t60 = Math.max(0.1, T60 / (1 + 1.15 * (n - 1)));
      const d = Math.pow(10, -3 / (t60 * SR)), w = TAU * fn / SR, cd = Math.cos(w) * d, sd = Math.sin(w) * d;
      let x = amp, y = 0;
      for (let i = 0; i < total; i++) { out[i] += y; const nx = x * cd - y * sd; y = x * sd + y * cd; x = nx; }
    }
    const rs = Math.min(hold, T60) * SR, tl = tail * SR;
    for (let i = 0; i < total; i++) { let e = Math.min(1, i / (0.0018 * SR)); if (i > rs) e *= Math.pow(Math.max(0, 1 - (i - rs) / tl), 2); out[i] *= e; }
    // soft felt thump
    const r = rng(midi * 7 + 3); let lp = 0;
    for (let i = 0; i < 0.012 * SR && i < total; i++) { lp += 0.09 * (r() * 2 - 1 - lp); out[i] += lp * vel * vel * 0.9 * Math.exp(-i / (0.0035 * SR)); }
    return out;
  }
  function timpani(midi, vel) {
    const f = mtof(midi), len = Math.ceil(2.6 * SR), out = new Float32Array(len), r = rng(midi * 13 + 5);
    let p1 = 0, p2 = 0, p3 = 0, lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / SR, gl = 1 + 0.32 * Math.exp(-t / 0.035);
      p1 += TAU * f * gl / SR; p2 += TAU * f * 1.504 * gl / SR; p3 += TAU * f * 1.995 * gl / SR;
      const att = Math.min(1, t / 0.006);
      let v = Math.sin(p1) * Math.exp(-t / 0.62) + 0.34 * Math.sin(p2) * Math.exp(-t / 0.3) + 0.16 * Math.sin(p3) * Math.exp(-t / 0.17);
      lp += 0.05 * (r() * 2 - 1 - lp); v += lp * 1.8 * Math.exp(-t / 0.022);
      out[i] = v * att * vel;
    }
    return out;
  }
  function celesta(midi, vel) {
    const f = mtof(midi), len = Math.ceil(2.4 * SR), out = new Float32Array(len);
    const P = [[1, 1, 1.5], [4.0, 0.30, 0.34], [9.9, 0.05, 0.1]];
    for (const [m, a, t60] of P) {
      if (f * m > 5200) continue;
      const d = Math.pow(10, -3 / (t60 * SR)), w = TAU * f * m / SR, cd = Math.cos(w) * d, sd = Math.sin(w) * d;
      let x = a * vel, y = 0;
      for (let i = 0; i < len; i++) { out[i] += y; const nx = x * cd - y * sd; y = x * sd + y * cd; x = nx; }
    }
    for (let i = 0; i < len; i++) out[i] *= Math.min(1, i / (0.001 * SR));
    return out;
  }
  // a drive heard as a soft low swell: smoothed rumble plus a quiet tone, nothing above 300 Hz
  function driveSwell(f, dur, peak, seed) {
    const len = Math.ceil(dur * SR), out = new Float32Array(len), r = rng(seed);
    let a1 = 0, a2 = 0, a3 = 0, ph = 0;
    for (let i = 0; i < len; i++) {
      const t = i / SR, x = t / dur;
      const e = smooth(x / peak) * (1 - smooth((x - peak) / (1 - peak)));
      const wn = r() * 2 - 1; a1 += 0.018 * (wn - a1); a2 += 0.018 * (a1 - a2); a3 += 0.018 * (a2 - a3);
      ph += TAU * f / SR;
      out[i] = (a3 * 26 + 0.55 * Math.sin(ph) + 0.18 * Math.sin(2 * ph + 0.7)) * e * e;
    }
    return out;
  }
  const strings = (f, dur, amp, o = {}) => harmonic(f, dur, Object.assign({ a: 0.35, r: 0.5, slope: 1.05, fc0: 2300, fc1: 3300, fcT: 0.8, vib: 4.5, vibRate: 5.3, vibDelay: 0.5, nMax: 32 }, o));
  const horn = (f, dur, o = {}) => harmonic(f, dur, Object.assign({ a: 0.4, r: 0.6, slope: 0.9, fc0: 420, fc1: 1800, fcT: 0.9, vib: 3, vibRate: 5.0, vibDelay: 0.7, nMax: 28 }, o));
  const choir = (f, dur, v0, v1, o = {}) => harmonic(f, dur, Object.assign({ a: 0.6, r: 0.8, slope: 1.3, fc0: 2600, vib: 8, vibRate: 5.5, vibDelay: 0.6, nMax: 28, breath: 0.012, formant: vowel(v0, v1, 2.2) }, o));

  // ---- the score ----
  const T = (b) => b * BEAT;
  const PAD = {
    D: [38, 45, 50, 54, 57, 62], A: [45, 52, 57, 61, 64, 69], Bm: [47, 54, 59, 62, 66, 71], Fm: [42, 49, 54, 57, 61, 66], G: [43, 50, 55, 59, 62, 67],
    Dadd9: [38, 45, 50, 54, 57, 64], Deep: [31, 38, 43, 50, 59, 64],
  };
  const BARS = ['D', 'A', 'Bm', 'Fm', 'G', 'D', 'G', 'A', 'D', 'G', 'A', 'Dadd9', 'Dadd9', 'A'];
  const THEME = [
    [[69, 0, 1.5], [74, 1.5, 0.5], [73, 2, 1], [71, 3, 1], [69, 4, 2], [66, 6, 1], [67, 7, 1]],
    [[71, 0, 1.5], [78, 1.5, 0.5], [76, 2, 1], [74, 3, 1], [73, 4, 2], [69, 6, 1], [71, 7, 1]],
    [[74, 0, 1.5], [79, 1.5, 0.5], [78, 2, 1], [76, 3, 1], [74, 4, 2], [71, 6, 1], [69, 7, 1]],
    [[71, 0, 1.5], [74, 1.5, 0.5], [76, 2, 1], [78, 3, 1], [79, 4, 2], [76, 6, 1], [73, 7, 1]],
    [[81, 0, 1.5], [86, 1.5, 0.5], [85, 2, 1], [83, 3, 1], [81, 4, 2], [78, 6, 1], [79, 7, 1]],
  ];
  const ramp = (b, b0, b1, v0, v1) => (b <= b0 ? v0 : b >= b1 ? v1 : v0 + (v1 - v0) * smooth((b - b0) / (b1 - b0)));
  const spread = (i, n, w) => (n > 1 ? ((i / (n - 1)) * 2 - 1) * w : 0);
  const MASTER = { sendGain: 1 };

  function compose() {
    // --- drives: soft low swells, space itself stays silent
    place(driveSwell(mtof(38), 2.6, 0.32, 5), 39.55, 0.20, 0, 0);          // hero drive, lighting just before the loop point
    place(driveSwell(mtof(43), 3.2, 0.5, 6), 10.9, 0.15, 0, 0.1);           // the dreadnought's violet drive
    place(driveSwell(mtof(40), 4.2, 0.42, 7), 18.6, 0.20, 0, 0.1);          // the world-ship's polar drive
    place(driveSwell(mtof(45), 5.5, 0.55, 8), 23.0, 0.11, 0, 0.1);          // the armada
    place(driveSwell(mtof(38), 3.4, 0.5, 9), 35.0 - 0.2, 0.10, 0, 0.1);     // the whole fleet turning

    // --- low-string ostinato: eighth-note pulse on root, fifth, octave
    const OST = [0, 7, 12, 7, 0, 7, 12, 7];
    for (let b = 0; b < 56; b += 0.5) {
      if (b >= 42 && b < 52) continue;
      const bar = Math.floor(b / 4), chordName = b >= 40 && b < 42 ? 'A' : BARS[bar], root = PAD[chordName][0];
      let amp = b < 7 ? 0.50 : b < 18 ? ramp(b, 7, 9, 0.5, 0.34) : b < 31 ? ramp(b, 18, 20, 0.34, 0.20) : b < 42 ? ramp(b, 30, 34, 0.20, 0.30) : ramp(b, 52, 55.5, 0.12, 0.55);
      if (b >= 52) amp *= 1; if (b < 4 && b % 4 === 0) amp *= 1.1;
      const step = Math.round(b * 2) % 8, accent = step % 2 === 0 ? 1 : 0.8;
      const n = root + OST[step];
      place(strings(mtof(n), 0.28, { a: 0.02, r: 0.07, fc0: 700, fc1: 1100, fcT: 0.15, vib: 0, nMax: 14, slope: 1.1 }), T(b), amp * accent * 0.55, spread(step, 8, 0.25), 0.22);
    }

    // --- piano: the theme at the start, then a soft broken-chord figure underneath
    const arp = [0, 7, 12, 16, 19, 16, 12, 7];
    for (let b = 0; b < 56; b += 0.5) {
      if (b >= 42 && b < 52) continue;
      const bar = Math.floor(b / 4), name = b >= 40 && b < 42 ? 'A' : BARS[bar], root = PAD[name][0] + 12;
      const third = name === 'Bm' || name === 'Fm' ? 15 : 16, k = Math.round(b * 2) % 8;
      const off = [0, 7, 12, third, 19, third, 12, 7][k];
      const vel = b < 8 ? 0.22 : b < 31 ? 0.26 : b < 42 ? 0.2 : ramp(b, 52, 56, 0.1, 0.34);
      place(piano(root + off, vel * (k % 2 === 0 ? 1.15 : 0.9), 0.55), T(b), 0.9, -0.15 + k * 0.04, 0.3);
    }
    for (const [m, s, d] of THEME[0]) place(piano(m, 0.62, d * BEAT * 1.4), T(s), 1.0, 0.1, 0.35);
    for (const [m, s, d] of THEME[0]) place(piano(m - 12, 0.4, d * BEAT * 1.2), T(s), 0.8, -0.1, 0.35);
    // arrival: the opening downbeat of the loop
    place(piano(38, 0.7, 3.5), T(0), 1.1, -0.1, 0.35); place(piano(50, 0.6, 3.5), T(0), 1.0, 0, 0.35);
    place(timpani(38, 0.55), T(0), 0.85, 0, 0.25);
    place(harmonic(mtof(26), 3.0, { a: 0.03, r: 1.4, slope: 2.2, fc0: 160, vib: 0, nMax: 4 }), T(0), 0.4, 0, 0.05);   // one soft D1 for the big downbeat

    // --- brass: warm pads from the dreadnought on, with a horn countermelody
    const padRange = [[7, 31, 0.5], [31, 42, 0.8]];
    for (let bar = 1; bar < 11; bar++) {
      const b0 = bar * 4;
      if (b0 + 4 <= 7) continue;
      const name = BARS[bar], pad = PAD[name], d = (b0 + 4 > 40 ? 2 : 4) * BEAT;
      const amp = b0 < 18 ? ramp(b0, 7, 12, 0.5, 0.7) : b0 < 31 ? 0.38 : 0.85;
      const idx = b0 < 18 ? [0, 1, 2, 4, 5] : b0 < 31 ? [0, 2, 4] : [0, 1, 2, 3, 4, 5];
      idx.forEach((k, j) => place(horn(mtof(pad[k] - (k === 0 ? 0 : 0)), d + 0.35, { seed: bar * 7 + k, ph: j * 0.31 }), T(b0) - 0.12, amp * 0.34, spread(j, idx.length, 0.5), 0.3));
    }
    for (let ph = 0; ph < 2; ph++) for (const [m, s, d] of THEME[1 + ph]) place(horn(mtof(m - 12), d * BEAT * 0.98, { a: 0.14, r: 0.3, fc0: 500, fc1: 1400, fcT: 0.4, vib: 4, seed: m }), T(8 + ph * 8 + s), 0.5 * (ph ? 1 : 0.9), -0.3, 0.3);

    // --- soft timpani: first beats of the dreadnought and every bar line after
    for (let b = 7; b < 42; b += 2) {
      const bar = Math.floor(b / 4), name = BARS[bar], root = PAD[name][0], v = b < 18 ? 0.34 : b < 31 ? 0.24 : ramp(b, 31, 40, 0.34, 0.5);
      if (b % 4 === 0 || b === 7) place(timpani(root, v * (b === 7 ? 1.2 : 1)), T(b), 0.9, spread(b % 4, 4, 0.3), 0.3);
      else if (b >= 31 && b < 42) place(timpani(root + 7, v * 0.7), T(b), 0.9, 0.3, 0.3);
    }
    // timpani roll up to the hush's threshold
    for (let b = 38.5; b < 42; b += 0.25) place(timpani(PAD[b >= 40 ? 'A' : 'G'][0], 0.14 + 0.2 * ramp(b, 38.5, 41.5, 0, 1)), T(b), 0.9, 0.1, 0.3);

    // --- choir: wordless voices in the world-ship's long phrases
    const chPhrases = [[18, 4, 'oo', 'oh'], [22, 4, 'oh', 'ah'], [26, 4, 'oh', 'ah'], [30, 4, 'oh', 'ah']];
    for (let b0 = 17.5; b0 < 31.2; b0 += 4) {
      const bar = Math.floor((b0 + 0.5) / 4), name = BARS[bar], pad = PAD[name];
      const amp = b0 < 22 ? ramp(b0, 17.5, 21, 0.5, 0.8) : 0.9;
      const notes = [pad[1] + 12 - 12, pad[2], pad[3], pad[4], pad[5]];
      notes.forEach((m, j) => place(choir(mtof(m), 4 * BEAT + 0.4, 'oo', j > 2 ? 'ah' : 'oh', { seed: bar * 5 + j, ph: j * 0.27 }), T(b0) - 0.08, amp * 0.27, spread(j, notes.length, 0.65), 0.45));
    }
    for (let ph = 0; ph < 2; ph++) for (const [m, s, d] of THEME[2 + ph]) place(choir(mtof(m), d * BEAT * 1.0, 'oh', 'ah', { a: 0.16, r: 0.6, vib: 9, vibDelay: 0.3, seed: m + 30 }), T(24 + ph * 8 - 8 + s + 0), 0.22, 0.2, 0.5);

    // --- the armada: full orchestra, the theme in the strings and horns together
    for (let b0 = 31; b0 < 42; b0 += 4) {
      const s0 = b0, dur = Math.min(4, 42 - b0) * BEAT;
      const bar = Math.floor(b0 / 4), name = b0 >= 40 ? 'A' : BARS[bar], pad = PAD[name];
      const amp = ramp(b0, 31, 40, 0.8, 1.0);
      pad.forEach((m, j) => {
        const f = mtof(m + (j > 3 ? 12 : 0));
        place(strings(f, dur + 0.5, { seed: 100 + j + bar, ph: j * 0.19 }), T(s0) - 0.1, amp * 0.20, spread(j, 6, 0.8), 0.35);
        if (j < 5) place(horn(mtof(m), dur + 0.4, { fc0: 500, fc1: 1500, seed: 200 + j }), T(s0) - 0.1, amp * 0.20, spread(j, 5, 0.5), 0.3);
        if (j > 1) place(choir(mtof(m), dur + 0.4, 'ah', 'ah', { seed: 300 + j, formant: vowel('ah', 'ah', 1) }), T(s0) - 0.1, amp * 0.13, spread(j, 6, 0.7), 0.5);
      });
    }
    for (let b0 = 32; b0 < 40; b0 += 8) for (const [m, s, d] of THEME[4]) {
      place(strings(mtof(m), d * BEAT * 1.02, { a: 0.12, r: 0.4, vib: 5, vibDelay: 0.3, seed: m + 400 }), T(b0 + s), 0.5, 0.15, 0.4);
      place(horn(mtof(m - 12), d * BEAT * 0.98, { a: 0.12, r: 0.3, fc0: 500, fc1: 1500, fcT: 0.4, seed: m + 500 }), T(b0 + s), 0.42, -0.2, 0.3);
      place(piano(m, 0.5, d * BEAT), T(b0 + s), 0.5, 0.0, 0.3);
    }
    place(strings(mtof(76), 2 * BEAT + 0.5, { a: 0.2, r: 0.7, seed: 640 }), T(40), 0.46, 0.15, 0.4);
    place(strings(mtof(78), 2 * BEAT + 0.5, { a: 0.2, r: 0.7, seed: 641 }), T(40) + T(1) * 0.0 + BEAT, 0.0, 0.15, 0.4);

    // --- the hush: one sustained warm chord, held and barely moving
    const hush = PAD.Dadd9;
    hush.forEach((m, j) => {
      place(strings(mtof(m + (j > 3 ? 12 : 0)), 7.5 * BEAT, { a: 1.2, r: 1.8, fc0: 900, fc1: 1500, fcT: 4, vib: 3.5, seed: 700 + j, ph: j * 0.21 }), T(42), 0.16, spread(j, 6, 0.75), 0.55);
    });
    place(horn(mtof(38), 7 * BEAT, { a: 1.5, r: 2.2, fc0: 300, fc1: 700, fcT: 3, seed: 710 }), T(42), 0.34, 0, 0.35);
    place(horn(mtof(50), 7 * BEAT, { a: 1.7, r: 2.2, fc0: 300, fc1: 650, fcT: 3, seed: 711 }), T(42), 0.2, 0.15, 0.4);
    place(choir(mtof(62), 7 * BEAT, 'oo', 'oo', { a: 2.2, r: 2.2, seed: 720, formant: vowel('oo', 'oh', 5) }), T(42), 0.12, -0.2, 0.6);
    place(choir(mtof(66), 7 * BEAT, 'oo', 'oo', { a: 2.4, r: 2.2, seed: 721, formant: vowel('oo', 'oh', 5) }), T(42), 0.1, 0.25, 0.6);
    // the quiet celesta motif, the theme once and its answer
    const cel = [[81, 0, 1.5], [86, 1.5, 0.5], [85, 2, 1], [83, 3, 1], [81, 4, 2], [78, 6, 1], [79, 7, 1]];
    for (const [m, s] of cel) place(celesta(m - 12, 0.5), T(44 + s), 0.7, 0.35, 0.6);
    for (const [m, s] of cel) place(celesta(m - 12 + (s > 3 ? 0 : 0), 0.34), T(44 + s) + 0.012, 0.55, -0.4, 0.6);

    // --- the finger: one deep, soft chord
    const deep = PAD.Deep;
    deep.forEach((m, j) => {
      place(strings(mtof(m), 3.3 * BEAT + 1, { a: 0.5, r: 2.4, fc0: 700, fc1: 1100, fcT: 1.2, vib: 3.5, seed: 800 + j, ph: j * 0.23 }), T(49) - 0.18, j === 0 ? 0.32 : 0.2, spread(j, 6, 0.7), 0.5);
      place(horn(mtof(m + (j < 2 ? 0 : 0)), 3.2 * BEAT + 0.6, { a: 0.55, r: 2.0, fc0: 300, fc1: 800, fcT: 1.5, seed: 850 + j }), T(49) - 0.18, j < 4 ? 0.26 : 0.12, spread(j, 6, 0.5), 0.35);
    });
    place(timpani(43, 0.38), T(49), 0.7, 0, 0.3);
    place(harmonic(mtof(31), 3.0, { a: 0.4, r: 1.8, slope: 1.6, fc0: 220, vib: 0, nMax: 6 }), T(49) - 0.1, 0.30, 0, 0.1);

    // --- the dive: the swell that carries us home, landing on the opening downbeat
    const rise = PAD.A;
    rise.forEach((m, j) => {
      place(strings(mtof(m + (j > 3 ? 12 : 0)), 52 * 0 + 3.85 * BEAT + 0.0, { a: 2.2, r: 0.3, fc0: 700, fc1: 2000, fcT: 2.4, vib: 4, seed: 900 + j, ph: j * 0.17 }), T(52) - 0.0, 0.26, spread(j, 6, 0.8), 0.4);
      if (j < 5) place(horn(mtof(m), 3.85 * BEAT, { a: 2.4, r: 0.3, fc0: 350, fc1: 1500, fcT: 2.6, seed: 950 + j }), T(52), 0.28, spread(j, 5, 0.5), 0.3);
    });
    place(choir(mtof(69), 3.8 * BEAT, 'oo', 'ah', { a: 2.3, r: 0.3, seed: 990, formant: vowel('oo', 'ah', 2.6) }), T(52), 0.18, 0.2, 0.5);
    for (let b = 53.5; b < 56; b += 0.125) place(timpani(45, 0.12 + 0.34 * ramp(b, 53.5, 55.9, 0, 1)), T(b), 0.9, 0, 0.3);
    // the loop's own downbeat chord (these wrap to 0)
    const dn = PAD.D;
    dn.forEach((m, j) => {
      place(strings(mtof(m + (j > 3 ? 12 : 0)), 3 * BEAT, { a: 0.04, r: 1.5, fc0: 1200, fc1: 1800, fcT: 1, vib: 4, seed: 1000 + j, ph: j * 0.21 }), T(56), 0.17, spread(j, 6, 0.75), 0.45);
      if (j < 5) place(horn(mtof(m), 3 * BEAT, { a: 0.05, r: 1.4, fc0: 500, fc1: 1100, fcT: 1, seed: 1050 + j }), T(56), 0.15, spread(j, 5, 0.5), 0.35);
    });
  }

  // ---- reverb: eight-line feedback delay network with air-absorption damping ----
  function reverb(inL, inR, rt60, rtHi) {
    const base = [2399, 2851, 3319, 3797, 4261, 4733, 5237, 5701], N = 8, delayed = base;
    const buf = delayed.map((d) => new Float32Array(d)), idx = new Int32Array(N);
    const gLo = delayed.map((d) => Math.pow(10, -3 * d / (SR * rt60))), gHi = delayed.map((d) => Math.pow(10, -3 * d / (SR * rtHi)));
    const dmp = gLo.map((g, i) => (g - gHi[i]) / (g + gHi[i])), lpState = new Float64Array(N);
    const pre = Math.round(0.024 * SR), pdL = new Float32Array(pre), pdR = new Float32Array(pre); let pi = 0;
    // input diffusion
    const apD = [347, 521, 709, 911], apBuf = apD.map((d) => new Float32Array(d)), apI = new Int32Array(4);
    const outL = new Float32Array(LEN), outR = new Float32Array(LEN), o = new Float64Array(N);
    let hpL = 0, hpR = 0, lpL = 0, lpR = 0;
    const total = LEN * 2;
    for (let n = 0; n < total; n++) {
      const j = n % LEN;
      const xl = inL[j], xr = inR[j];
      const dl = pdL[pi], dr = pdR[pi]; pdL[pi] = xl; pdR[pi] = xr; pi = (pi + 1) % pre;
      let x = (dl + dr) * 0.5;
      for (let k = 0; k < 4; k++) { const bf = apBuf[k], ii = apI[k], z = bf[ii]; const v = x + 0.62 * z; bf[ii] = v; x = z - 0.62 * v; apI[k] = (ii + 1) % bf.length; }
      let sum = 0;
      for (let i = 0; i < N; i++) { o[i] = buf[i][idx[i]]; sum += o[i]; }
      const fb = sum * 0.25;
      for (let i = 0; i < N; i++) {
        const v = o[i] - fb;
        lpState[i] = (1 - dmp[i]) * v * gLo[i] + dmp[i] * lpState[i];
        const inj = (i & 1 ? dr : dl) * 0.5 + x * 0.35;
        buf[i][idx[i]] = lpState[i] + inj * 0.22;
        idx[i] = (idx[i] + 1) % delayed[i];
      }
      let l = (o[0] - o[1] + o[2] - o[3] + o[4] - o[5] + o[6] - o[7]) * 0.45, r = (o[0] + o[1] - o[2] - o[3] + o[4] + o[5] - o[6] - o[7]) * 0.45;
      // keep the wet field clean at both ends
      hpL += 0.0166 * (l - hpL); l -= hpL; hpR += 0.0166 * (r - hpR); r -= hpR;
      lpL += 0.36 * (l - lpL); lpR += 0.36 * (r - lpR);
      if (n >= LEN) { outL[j] = lpL; outR[j] = lpR; }
    }
    return [outL, outR];
  }

  // ---- filters and meters ----
  function biquad(type, f, q, gdb) {
    const w = TAU * f / SR, c = Math.cos(w), s = Math.sin(w), A = Math.pow(10, (gdb || 0) / 40), al = s / (2 * q);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'ls') { const sq = 2 * Math.sqrt(A) * al; b0 = A * ((A + 1) - (A - 1) * c + sq); b1 = 2 * A * ((A - 1) - (A + 1) * c); b2 = A * ((A + 1) - (A - 1) * c - sq); a0 = (A + 1) + (A - 1) * c + sq; a1 = -2 * ((A - 1) + (A + 1) * c); a2 = (A + 1) + (A - 1) * c - sq; }
    else if (type === 'hs') { const sq = 2 * Math.sqrt(A) * al; b0 = A * ((A + 1) + (A - 1) * c + sq); b1 = -2 * A * ((A - 1) + (A + 1) * c); b2 = A * ((A + 1) + (A - 1) * c - sq); a0 = (A + 1) - (A - 1) * c + sq; a1 = 2 * ((A - 1) - (A + 1) * c); a2 = (A + 1) - (A - 1) * c - sq; }
    else { const al2 = al; b0 = 1 + al2 * A; b1 = -2 * c; b2 = 1 - al2 * A; a0 = 1 + al2 / A; a1 = -2 * c; a2 = 1 - al2 / A; }   // peaking
    return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
  }
  // run twice round the loop so the filter state at the seam is the true one
  function filt(x, co) {
    const [b0, b1, b2, a1, a2] = co, n = x.length, y = new Float32Array(n);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let p = 0; p < 2; p++) for (let i = 0; i < n; i++) {
      const xi = x[i], yi = b0 * xi + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = xi; y2 = y1; y1 = yi;
      if (p === 1) y[i] = yi;
    }
    return y;
  }
  function kweight(x) {
    const s1 = [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585];
    const s2 = [1, -2, 1, -1.99004745483398, 0.99007225036621];
    return filt(filt(x, s1), s2);
  }
  function loudness(L, R) {
    const kl = kweight(L), kr = kweight(R), n = L.length, blk = Math.round(0.4 * SR), hop = Math.round(0.1 * SR);
    const cum = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) cum[i + 1] = cum[i] + kl[i] * kl[i] + kr[i] * kr[i];
    const ms = [], z = [];
    for (let s = 0; s + blk <= n; s += hop) { const e = (cum[s + blk] - cum[s]) / blk; ms.push(e); z.push(-0.691 + 10 * Math.log10(e + 1e-20)); }
    let sum = 0, cnt = 0;
    for (let i = 0; i < ms.length; i++) if (z[i] > -70) { sum += ms[i]; cnt++; }
    const rel = -0.691 + 10 * Math.log10(sum / Math.max(1, cnt)) - 10;
    sum = 0; cnt = 0;
    for (let i = 0; i < ms.length; i++) if (z[i] > -70 && z[i] > rel) { sum += ms[i]; cnt++; }
    const integrated = -0.691 + 10 * Math.log10(sum / Math.max(1, cnt));
    const sw = Math.round(3 * SR), shortT = [];
    for (let s = 0; s + sw <= n; s += hop) shortT.push(-0.691 + 10 * Math.log10((cum[s + sw] - cum[s]) / sw + 1e-20));
    return { integrated, momentary: z, shortTerm: shortT, hop: hop / SR };
  }
  function truePeak(L, R) {
    let best = 0; const taps = 24, sinc = (x) => (Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));
    const ker = [1, 2, 3].map((p) => { const k = []; for (let m = -taps + 1; m <= taps; m++) { const x = p / 4 - m; k.push(sinc(x) * (0.5 + 0.5 * Math.cos(Math.PI * x / (taps + 1)))); } return k; });
    for (const ch of [L, R]) {
      let mx = 0; for (let i = 0; i < ch.length; i++) mx = Math.max(mx, Math.abs(ch[i]));
      const thr = mx * 0.7;
      for (let i = 0; i < ch.length; i++) {
        const a = Math.abs(ch[i]); if (a > best) best = a;
        if (a < thr) continue;
        for (let p = 0; p < 3; p++) { let s = 0; for (let m = -taps + 1, k = 0; m <= taps; m++, k++) { const j = (i - m + ch.length) % ch.length; s += ch[j] * ker[p][k]; } if (Math.abs(s) > best) best = Math.abs(s); }
      }
    }
    return best;
  }
  // look-ahead peak limiter with a slow release: only the odd peak should ever touch it
  function limit(L, R, ceil) {
    const n = L.length, W = Math.round(0.003 * SR), need = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = Math.max(Math.abs(L[i]), Math.abs(R[i])); need[i] = a > ceil ? ceil / a : 1; }
    // running minimum over the look-ahead window (circular), then smooth
    const mn = new Float32Array(n);
    for (let i = 0; i < n; i++) { let m = 1; for (let k = -W; k <= 0; k++) { const v = need[(i + k + n) % n]; if (v < m) m = v; } mn[i] = m; }
    const rel = Math.exp(-1 / (0.18 * SR)); let g = 1; const gain = new Float32Array(n);
    for (let p = 0; p < 2; p++) for (let i = 0; i < n; i++) { g = Math.min(mn[i], 1 - (1 - g) * rel); if (p === 1) gain[i] = g; }
    const sm = new Float32Array(n); let acc = 0;
    for (let i = 0; i < W; i++) acc += gain[(i - W + n) % n];
    for (let i = 0; i < n; i++) { acc += gain[i] - gain[(i - W + n) % n]; sm[i] = Math.min(gain[i], acc / W); }
    for (let i = 0; i < n; i++) { L[i] *= sm[(i + W / 2 | 0) % n]; R[i] *= sm[(i + W / 2 | 0) % n]; }
  }
  // octave-band levels from one big FFT (dBFS rms per octave band, centres 63 Hz .. 16 kHz)
  function octaves(L, R) {
    const n = 1 << 21, re = new Float64Array(n), im = new Float64Array(n);
    for (let i = 0; i < LEN; i++) re[i] = (L[i] + R[i]) * 0.5;
    fft(re, im);
    const res = [];
    for (const fc of [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]) {
      const lo = fc / Math.SQRT2, hi = Math.min(fc * Math.SQRT2, SR / 2 - 1);
      let e = 0; for (let k = Math.ceil(lo * n / SR); k <= Math.floor(hi * n / SR); k++) e += (re[k] * re[k] + im[k] * im[k]) * 2;
      res.push({ fc, db: 10 * Math.log10(e / n / LEN + 1e-20) });
    }
    return res;
  }
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = -TAU / len, wr = Math.cos(ang), wi = Math.sin(ang), half = len >> 1;
      const cr = new Float64Array(half), ci = new Float64Array(half); cr[0] = 1; ci[0] = 0;
      for (let k = 1; k < half; k++) { cr[k] = Math.cos(ang * k); ci[k] = Math.sin(ang * k); }
      for (let i = 0; i < n; i += len) for (let k = 0; k < half; k++) {
        const a = i + k, b = a + half, xr = re[b] * cr[k] - im[b] * ci[k], xi = re[b] * ci[k] + im[b] * cr[k];
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  }

  // the programme: short-term loudness we want over the film (dB LUFS, 3 s window) before the final normalise
  const TARGET = [[0, -14.5], [3.5, -14.8], [5, -15.5], [11, -15], [13, -14.5], [17, -14.5], [21, -14], [23, -13], [25, -12], [29.4, -12], [30.5, -19], [34.4, -19.5], [35.3, -14.5], [36.6, -16], [37.6, -15], [39.4, -12.8], [40, -14.5]];
  function tgtAt(t) { for (let i = 1; i < TARGET.length; i++) if (t <= TARGET[i][0]) { const a = TARGET[i - 1], b = TARGET[i]; return a[1] + (b[1] - a[1]) * smooth((t - a[0]) / (b[0] - a[0])); } return TARGET[TARGET.length - 1][1]; }
  // an offline level rider: measures the short-term loudness, moves slowly toward the target, never more than +-7 dB
  function rider(L, R, target) {
    for (let pass = 0; pass < 3; pass++) {
      const ld = loudness(L, R), n = ld.shortTerm.length, hop = ld.hop, d = new Float64Array(n);
      for (let i = 0; i < n; i++) { const t = i * hop + 1.5; d[i] = cl(tgtAt(t) - ld.shortTerm[i], -7, 7); }
      const k = Math.round(1.2 / hop), sm = new Float64Array(n);
      for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let j = -k; j <= k; j++) { const q = i + j; if (q >= 0 && q < n) { s += d[q]; c++; } } sm[i] = s / c; }
      const damp = pass === 0 ? 1 : 0.8;
      for (let i = 0; i < LEN; i++) {
        const x = (i / SR - 1.5) / hop, i0 = cl(Math.floor(x), 0, n - 2), f = cl(x - i0, 0, 1);
        const g = Math.pow(10, damp * (sm[i0] * (1 - f) + sm[i0 + 1] * f) / 20);
        L[i] *= g; R[i] *= g;
      }
    }
  }
  function render(opts = {}) {
    compose();
    const [wl, wr] = reverb(sndL, sndR, opts.rt60 ?? 3.6, opts.rtHi ?? 1.5);
    const REV = opts.rev ?? 0.85;
    let L = new Float32Array(LEN), R = new Float32Array(LEN);
    for (let i = 0; i < LEN; i++) { L[i] = dryL[i] + wl[i] * REV; R[i] = dryR[i] + wr[i] * REV; }
    // master: clean the very bottom, take the top down a little, a gentle warmth shelf
    for (const co of [biquad('hp', 34, 0.707), biquad('hp', 34, 0.707), biquad('hs', 4200, 0.7, -2.0), biquad('ls', 180, 0.7, opts.lowShelf ?? -1.5), biquad('lp', 14000, 0.707)]) { L = filt(L, co); R = filt(R, co); }
    rider(L, R, opts.target || TARGET);
    const target = opts.lufs ?? -14, ceil = Math.pow(10, (opts.ceiling ?? -1.7) / 20);
    for (let it = 0; it < 4; it++) {
      const I = loudness(L, R).integrated, g = Math.pow(10, (target - I) / 20);
      for (let i = 0; i < LEN; i++) { L[i] *= g; R[i] *= g; }
      limit(L, R, ceil);
      if (Math.abs(loudness(L, R).integrated - target) < 0.05) break;
    }
    const ld = loudness(L, R), tp = truePeak(L, R);
    return { left: L, right: R, sampleRate: SR, stats: { integrated: ld.integrated, truePeakDb: 20 * Math.log10(tp), shortTerm: ld.shortTerm, momentary: ld.momentary, hop: ld.hop, octaves: octaves(L, R) } };
  }
  return { render, SR, LEN, meters: { loudness, truePeak, octaves } };
}
