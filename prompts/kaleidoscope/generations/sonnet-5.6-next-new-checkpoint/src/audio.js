// ---------- soundtrack: an original waltz in G, synthesised sample by sample ----------
// Self-contained on purpose: the live page runs it inside a worker.
function composeSoundtrack() {
  const SR = 48000, DUR = 40, N = SR * DUR, TAIL = SR * 4, LEN = N + TAIL;
  const BEAT = 60 / 132, BAR = BEAT * 3;
  const T = (bar, beat = 0) => (bar - 1) * BAR + beat * BEAT;
  const TAU2 = Math.PI * 2;
  let seed = 91237;
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

  // ----- buses -----
  const bus = () => [new Float32Array(LEN), new Float32Array(LEN)];
  const mel = bus(), pad = bus(), low = bus(), amb = bus(), big = bus(), send = bus();
  // equal-power pan gains are worked out once per note
  const gains = (pan) => [Math.cos((pan + 1) * Math.PI / 4), Math.sin((pan + 1) * Math.PI / 4)];
  // add a block of mono samples to a bus (and its reverb send)
  const SCRATCH = new Float32Array(SR * 14);
  function emit(dst, i0, n, pan, wet) {
    const [gl, gr] = gains(pan);
    const a = Math.max(0, -i0), b = Math.min(n, LEN - i0);
    const L0 = dst[0], R0 = dst[1], SL = send[0], SR_ = send[1];
    for (let i = a; i < b; i++) {
      const v = SCRATCH[i], j = i0 + i;
      L0[j] += v * gl; R0[j] += v * gr;
    }
    if (wet) { const wl = gl * wet, wr = gr * wet; for (let i = a; i < b; i++) { const v = SCRATCH[i], j = i0 + i; SL[j] += v * wl; SR_[j] += v * wr; } }
  }

  // ----- struck and plucked: decaying partials -----
  function struck(dst, t, f, vel, pan, wet, partials, attack = 0.004, maxDur = 3.2) {
    const i0 = Math.round(t * SR);
    for (const [ratio, amp, tau] of partials) {
      const fr = f * ratio;
      if (fr > 7600) continue;
      const w = TAU2 * fr / SR, c = 2 * Math.cos(w);
      let y1 = Math.sin(-w), y2 = Math.sin(-2 * w);
      const dur = Math.min(maxDur, tau * 6.5);
      const n = Math.floor(dur * SR), k = Math.exp(-1 / (tau * SR));
      let env = vel * amp;
      const na = Math.max(1, Math.round(attack * SR)), nr = Math.round(0.03 * SR);
      for (let i = 0; i < n; i++) {
        const y = c * y1 - y2; y2 = y1; y1 = y;
        let a = env; env *= k;
        if (i < na) a *= 0.5 - 0.5 * Math.cos(Math.PI * i / na);
        if (n - i < nr) a *= (n - i) / nr;
        SCRATCH[i] = y * a;
      }
      emit(dst, i0, n, pan, wet);
    }
  }
  const musicBox = (t, m, v, pan = -0.12) => {
    const f = mtof(m), d = Math.min(1.5, 900 / f + 0.35);
    struck(mel, t, f, v * 0.2, pan, 0.42, [[1, 1, d * 0.62], [2.001, 0.2, d * 0.25], [3.0, 0.14, 0.13], [4.01, 0.09, 0.08], [6.27, 0.12, 0.04]], 0.003);
  };
  const celesta = (t, m, v, pan = 0.34) => struck(mel, t, mtof(m), v * 0.16, pan, 0.5, [[1, 1, 0.55], [2, 0.24, 0.24], [3, 0.1, 0.12], [4.02, 0.12, 0.08], [6.0, 0.04, 0.04]], 0.007);
  const harp = (t, m, v, pan = -0.4, dst = mel) => {
    const f = mtof(m), d = Math.min(1.5, 260 / f + 0.28);
    const parts = [];
    for (let h = 1; h <= 14; h++) parts.push([h * (1 + 0.0002 * h * h), Math.pow(h, -1.3) * (h % 7 === 0 ? 0.3 : 1), d / (1 + (h - 1) * 0.5)]);
    struck(dst, t, f, v * 0.2, pan, 0.3, parts, 0.005);
  };
  const bell = (dst, t, f, v, pan, wet = 0.45, tau = 0.7) => struck(dst, t, f, v, pan, wet, [[1, 1, tau], [2.0, 0.25, tau * 0.6], [2.76, 0.22, tau * 0.35], [5.4, 0.07, tau * 0.12]], 0.004);

  // ----- sustained voices from wavetables -----
  const TS = 4096;
  function table(f, amps) {
    const w = new Float32Array(TS + 1);
    for (let h = 1; h <= amps.length; h++) {
      if (h * f > 7000) break;
      const a = amps[h - 1], ph = h * h * 0.7;
      for (let i = 0; i <= TS; i++) w[i] += a * Math.sin(TAU2 * h * i / TS + ph);
    }
    let pk = 0; for (const x of w) pk = Math.max(pk, Math.abs(x));
    for (let i = 0; i <= TS; i++) w[i] /= pk || 1;
    return w;
  }
  const cache = new Map();
  const tab = (kind, m) => {
    const key = kind + m;
    if (!cache.has(key)) {
      const f = mtof(m);
      let amps;
      if (kind === 's') { amps = []; for (let h = 1; h <= 24; h++) amps.push((1 / h) / (1 + Math.pow(h * f / 3400, 2.2))); }
      else if (kind === 'a') amps = [1, 0.55, 0.42, 0.24, 0.17, 0.09, 0.07, 0.04, 0.025].map((a, i) => a / (1 + Math.pow((i + 1) * f / 2600, 2)));
      else amps = [1, 0.3, 0.06, 0.16, 0.0, 0.04, 0.0, 0.025];
      cache.set(key, table(f, amps));
    }
    return cache.get(key);
  };
  function sustained(dst, kind, t, dur, m, vel, pan, o = {}) {
    const w = tab(kind, m), f = mtof(m);
    const i0 = Math.round(t * SR);
    const att = o.att ?? 0.2, rel = o.rel ?? 0.3, vibF = o.vibF ?? 5.1, vib = o.vib ?? 0.0025, trem = o.trem ?? 0, tremF = o.tremF ?? 5.6, wet = o.wet ?? 0.35;
    const n = Math.floor((dur + rel) * SR);
    let ph = rnd() * TS;
    const base = f * TS / SR, vph = rnd() * 6.28;
    for (let i = 0; i < n; i++) {
      const ts = i / SR;
      let env = ts < att ? 0.5 - 0.5 * Math.cos(Math.PI * ts / att) : 1;
      if (ts > dur) env *= 0.5 + 0.5 * Math.cos(Math.PI * clamp01((ts - dur) / rel));
      if (o.swell) env *= 0.75 + 0.25 * Math.sin(Math.PI * clamp01(ts / dur));
      const vd = clamp01((ts - 0.25) * 2.5);
      ph += base * (1 + vib * vd * Math.sin(TAU2 * vibF * ts + vph));
      if (ph >= TS) ph -= TS;
      const k = ph | 0, fr = ph - k;
      const s = w[k] + (w[k + 1] - w[k]) * fr;
      const am = trem ? 1 - trem * (0.5 + 0.5 * Math.sin(TAU2 * tremF * ts)) : 1;
      SCRATCH[i] = s * env * am * vel;
    }
    emit(dst, i0, n, pan, wet);
  }
  const strings = (t, dur, m, v, pan) => sustained(pad, 's', t, dur, m, v * 0.05, pan, { att: 0.32, rel: 0.55, vib: 0.0028, swell: true, wet: 0.5 });
  const accordion = (t, dur, m, v, pan = 0.42) => sustained(pad, 'a', t, dur, m, v * 0.043, pan, { att: 0.035, rel: 0.09, vib: 0.0012, trem: 0.07, wet: 0.22 });
  const organ = (t, dur, m, v, pan = 0.08) => {
    sustained(pad, 'o', t, dur, m, v * 0.07, pan, { att: 0.03, rel: 0.1, vib: 0.0016, vibF: 6.0, trem: 0.1, tremF: 6.0, wet: 0.32 });
    // breath at the start of each pipe
    noise(pad, t, 0.07, v * 0.012, pan, { bp: mtof(m) * 2, q: 3, att: 0.006, rel: 0.05, wet: 0.2 });
  };

  // ----- filtered noise -----
  function biquad(type, f, q) {
    const w = TAU2 * Math.min(f, SR * 0.45) / SR, c = Math.cos(w), a = Math.sin(w) / (2 * q);
    let b0, b1, b2;
    if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
    else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
    else { b0 = a; b1 = 0; b2 = -a; }
    const a0 = 1 + a, a1 = -2 * c, a2 = 1 - a;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    return (x) => { const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
  }
  function noise(dst, t, dur, vel, pan, o = {}) {
    const i0 = Math.round(t * SR), att = o.att ?? 0.05, rel = o.rel ?? 0.1;
    const fl = o.bp ? biquad('bp', o.bp, o.q ?? 1) : biquad('lp', o.lp ?? 1000, o.q ?? 0.7);
    const fl2 = o.lp && o.bp ? biquad('lp', o.lp, 0.7) : o.hp ? biquad('hp', o.hp, 0.7) : null;
    const n = Math.floor((dur + rel) * SR);
    let mod = 1;
    for (let i = 0; i < n; i++) {
      const ts = i / SR;
      let env = ts < att ? 0.5 - 0.5 * Math.cos(Math.PI * ts / att) : 1;
      if (ts > dur) env *= 0.5 + 0.5 * Math.cos(Math.PI * clamp01((ts - dur) / rel));
      if (o.mod) { if ((i & 63) === 0) mod = o.mod(ts); env *= mod; }
      let x = fl(rnd() * 2 - 1);
      if (fl2) x = fl2(x);
      SCRATCH[i] = x * env * vel;
    }
    emit(dst, i0, n, typeof pan === 'function' ? pan(dur * 0.5) : pan, o.wet ?? 0);
  }
  function thud(t, f, v, tau = 0.45) {
    const i0 = Math.round(t * SR), n = Math.floor(tau * 6 * SR);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const ts = i / SR;
      ph += TAU2 * f * (1 + 0.5 * Math.exp(-ts / 0.03)) / SR;
      const env = (ts < 0.012 ? ts / 0.012 : 1) * Math.exp(-ts / tau) * clamp01((n - i) / 2400);
      SCRATCH[i] = (Math.sin(ph) + 0.25 * Math.sin(ph * 2)) * env * v;
    }
    emit(big, i0, n, 0, 0.12);
  }

  // ----- harmony -----
  const CH = {
    G: [43, [59, 62, 67]], D7: [38, [60, 66, 69]], D: [38, [62, 66, 69]], Em: [40, [59, 64, 67]], C: [36, [60, 64, 67]],
    Bm: [35, [59, 62, 66]], Am: [45, [60, 64, 69]],
  };
  const PROG = [null, 'G', 'G', 'D7', 'D7', 'Em', 'C', 'D7', 'G', 'Em', 'Bm', 'C', 'D7', 'G', 'D', 'Em', 'C', 'G', 'Am', 'D7', 'D7', 'C', 'G', 'Am', 'D7', 'G', 'C', 'D7', 'G', 'D7'];
  // ----- melody: [bar, beat, midi, beats] -----
  const A4 = 69, B4 = 71, C5 = 72, D5 = 74, E5 = 76, Fs5 = 78, G5 = 79, A5 = 81, B5 = 83, C6 = 84, D6 = 86, E6 = 88, Fs6 = 90, G6 = 91;
  const MEL = [
    [1, 0, B4, 1], [1, 1, D5, 1], [1, 2, G5, 1], [2, 0, B5, 2], [2, 2, A5, 1], [3, 0, A5, 1], [3, 1, Fs5, 1], [3, 2, D5, 1], [4, 0, C5, 2], [4, 2, A4, 1],
    [5, 0, B4, 1], [5, 1, E5, 1], [5, 2, G5, 1], [6, 0, E5, 2], [6, 2, C5, 1], [7, 0, D5, 1], [7, 1, Fs5, 1], [7, 2, A5, 1], [8, 0, G5, 3],
    [9, 0, G5, 1.5], [9, 1.5, Fs5, 0.5], [9, 2, E5, 1], [10, 0, D5, 2], [10, 2, Fs5, 1], [11, 0, E5, 1], [11, 1, G5, 1], [11, 2, C6, 1], [12, 0, A5, 2], [12, 2, D5, 1],
    [13, 0, B5, 2], [13, 2, G5, 0.5], [13, 2.5, A5, 0.5], [14, 0, A5, 2], [14, 2, Fs5, 1], [15, 0, G5, 1], [15, 1, B5, 1], [15, 2, E6, 1], [16, 0, E6, 1.5], [16, 1.5, D6, 0.5], [16, 2, C6, 1],
    [17, 0, B5, 2], [17, 2, D6, 1], [18, 0, C6, 1], [18, 1, A5, 1], [18, 2, E5, 1], [19, 0, Fs5, 1], [19, 1, A5, 1], [19, 2, C6, 1], [20, 0, D6, 2], [20, 2, D5, 0.5], [20, 2.5, E5, 0.5],
    [21, 0, E5, 1], [21, 1, G5, 1], [21, 2, C6, 1], [22, 0, D6, 3], [23, 0, C6, 1], [23, 1, B5, 1], [23, 2, A5, 1], [24, 0, A5, 2], [24, 2, D5, 1],
    [25, 0, G5, 1], [25, 1, B5, 1], [25, 2, D6, 1], [26, 0, E6, 2], [26, 2, C6, 1], [27, 0, A5, 1], [27, 1, C6, 1], [27, 2, Fs6, 1], [28, 0, G6, 2], [28, 2, D6, 1],
    [29, 0, C6, 1], [29, 1, A5, 1], [29, 2, Fs5, 1], [30, 0, D5, 0.5], [30, 0.5, A4, 0.5],
  ];

  // diatonic helpers for canon and mirror inversion
  const SCALE = [0, 2, 4, 6, 7, 9, 11]; // G major as pitch classes from C: C D E F# G A B
  const PCS = [0, 2, 4, 6, 7, 9, 11];
  const degree = (m) => { const oct = Math.floor(m / 12); const i = PCS.indexOf(((m % 12) + 12) % 12); return oct * 7 + (i < 0 ? 0 : i); };
  const fromDeg = (d) => Math.floor(d / 7) * 12 + PCS[((d % 7) + 7) % 7];
  const snap = (m, bar) => {
    const ch = CH[PROG[((bar - 1) % 29) + 1]];
    const pcs = new Set(ch[1].map((x) => x % 12));
    for (let d = 0; d < 5; d++) { if (pcs.has((m + d) % 12)) return m + d; if (pcs.has((m - d + 120) % 12)) return m - d; }
    return m;
  };
  const invert = (m, axis) => fromDeg(2 * degree(axis) - degree(m));

  // ----- the tune on the music box -----
  for (const [bar, beat, m, dur] of MEL) {
    const t = T(bar, beat);
    const accent = beat === 0 ? 1 : beat === 2 ? 0.82 : 0.74;
    const section = bar <= 8 ? 1.05 : bar <= 12 ? 0.72 : bar <= 20 ? 0.86 : bar <= 27 ? 0.95 : 1.0;
    musicBox(t + rnd() * 0.004, m, accent * section);
    if (bar === 1 || bar === 22 || (bar >= 25 && bar <= 28 && beat === 0)) musicBox(t + 0.012, m + 12 > 93 ? m : m + 12, 0.3 * accent, 0.15);
  }
  // ----- the answer: canon one bar later, then upside down -----
  for (const [bar, beat, m, dur] of MEL) {
    if (bar >= 2 && bar <= 6) { const b = bar + 1; let n = m - 12 + 12; if (beat !== 1.5 && beat !== 2.5) n = snap(n, b); celesta(T(b, beat), n, 0.5, 0.42); }
    if ((bar >= 8 && bar <= 11) || (bar >= 16 && bar <= 19)) { const b = bar + 1; const n = snap(invert(m, B4) + 12, b); celesta(T(b, beat), n, bar <= 11 ? 0.62 : 0.4, 0.44); }
    if (bar >= 21 && bar <= 27) { const b = bar + 1; const n = snap(invert(m, D5) + 12, b); if (n < 92) celesta(T(b, beat), n, 0.42, 0.46); if (bar >= 24) harp(T(b, beat), snap(m - 12, b), 0.42, -0.5); }
  }

  // ----- accompaniment -----
  for (let bar = 1; bar <= 29; bar++) {
    const [root, chord] = CH[PROG[bar]];
    const t = T(bar);
    // harp: oom, pah, pah
    const hv = bar <= 8 ? 0.8 : bar <= 12 ? 0.45 : bar <= 20 ? 0.65 : 0.7;
    harp(t, root + 12, hv * 0.9, -0.25, low);
    if (bar < 28) for (const beat of [1, 2]) chord.forEach((m, i) => harp(t + beat * BEAT + i * 0.012, m, hv * 0.34, -0.42 + i * 0.08));
    if (bar >= 9 && bar <= 12) { // rippling arpeggio among the pieces
      const arp = [chord[0], chord[1], chord[2], chord[0] + 12, chord[1] + 12, chord[2]];
      arp.forEach((m, i) => harp(t + i * BEAT * 0.5, m + 12, 0.34, -0.3 + i * 0.1));
    }
    // strings: widely voiced, left and right take different notes
    const sv = [0, 0.55, 0.6, 0.62, 0.66, 0.7, 0.72, 0.75, 0.8, 0.72, 0.68, 0.72, 0.85, 1.05, 1.05, 1.1, 1.1, 1.05, 1.08, 1.15, 1.25, 1.1, 1.3, 1.2, 1.25, 1.35, 1.35, 1.3, 0.85, 0.65][bar];
    strings(t, BAR * 0.97, chord[0] - 12 < 52 ? chord[0] : chord[0] - 12, sv * 0.75, -0.38);
    strings(t, BAR * 0.97, chord[1], sv * 0.65, 0.38);
    strings(t, BAR * 0.97, chord[2], sv * 0.6, -0.12);
    if (bar >= 13) strings(t, BAR * 0.97, chord[0] + 12, sv * 0.34, 0.16);
    // accordion from the tulip field on
    if (bar >= 13 && bar <= 27) {
      const av = bar <= 20 ? 0.7 : bar <= 21 ? 0.5 : 0.85;
      for (const beat of [1, 2]) for (const m of chord) accordion(t + beat * BEAT, BEAT * 0.55, m, av * 0.62);
    }
    // the carousel organ joins in daylight
    if (bar >= 22) {
      const ov = bar === 22 ? 0.6 : bar <= 27 ? 0.85 : bar === 28 ? 0.5 : 0.28;
      organ(t, BEAT * 0.8, root + 24, ov * 0.8, -0.2);
      for (const beat of [1, 2]) for (const m of chord) organ(t + beat * BEAT, BEAT * 0.42, m, ov * 0.34, 0.2);
    }
  }
  // organ and strings take the tune at the climax
  for (const [bar, beat, m, dur] of MEL) {
    if (bar >= 22 && bar <= 27) organ(T(bar, beat), BEAT * dur * 0.9, m - 12, bar >= 25 ? 0.8 : 0.55, -0.05);
    if (bar >= 13 && bar <= 20 && dur >= 1) sustained(pad, 's', T(bar, beat), BEAT * dur * 0.96, m - 12, 0.042, 0.05, { att: 0.09, rel: 0.2, vib: 0.0042, wet: 0.5 });
    if (bar >= 25 && bar <= 27) sustained(pad, 's', T(bar, beat), BEAT * dur * 0.96, m - 12, 0.046, 0.25, { att: 0.07, rel: 0.2, vib: 0.0042, wet: 0.5 });
  }

  // ----- a small triangle: short, soft strokes that give the daylight its air -----
  const triangle = (t, v, pan = 0.3) => struck(amb, t, 2637, v * 0.016, pan, 0.4, [[1, 0.5, 0.12], [1.51, 0.7, 0.1], [2.04, 0.8, 0.09], [2.83, 0.55, 0.06]], 0.003, 0.6);
  triangle(0.0, 1.1); triangle(T(2), 0.7); triangle(T(5), 0.6); triangle(T(13), 1.0);
  for (let bar = 13; bar <= 20; bar += 2) triangle(T(bar, 2), 0.45, -0.3);
  for (let bar = 22; bar <= 28; bar++) { triangle(T(bar), 0.95); triangle(T(bar, 1), 0.4, -0.35); triangle(T(bar, 2), 0.4, -0.35); }

  // ----- sparkle, glissandi and the big moments -----
  const gliss = (t, from, to, step, v, pan0, pan1, inst = harp) => {
    const notes = [];
    for (let m = from; from < to ? m <= to : m >= to; m += from < to ? 1 : -1) if (PCS.includes(m % 12) && (m % 12 !== 0 && m % 12 !== 6)) notes.push(m);
    notes.forEach((m, i) => inst(t + i * step, m, v * (0.6 + 0.4 * i / notes.length), pan0 + (pan1 - pan0) * i / notes.length));
  };
  gliss(0.0, 55, 86, 0.026, 0.34, -0.5, 0.4);
  gliss(0.92, 62, 91, 0.022, 0.4, -0.4, 0.5);
  [[0.0, 91, 0.9], [0.455, 86, 0.5], [0.91, 83, 0.55], [1.02, 95, 0.3]].forEach(([t, m, v]) => bell(mel, t, mtof(m - 12), 0.05 * v, 0.2));
  thud(0.0, 98, 0.15, 0.3);
  gliss(T(7, 1), 62, 86, 0.04, 0.3, -0.5, 0.3);
  // diving into the tulip window
  gliss(14.75, 55, 91, 0.036, 0.42, -0.55, 0.55);
  noise(amb, 14.6, 1.35, 0.035, 0, { bp: 900, q: 0.8, att: 1.25, rel: 0.5, wet: 0.5 });
  thud(T(13), 98, 0.17, 0.35);
  bell(mel, T(13), mtof(79), 0.07, 0.1, 0.5, 0.9);
  // rising into the mirrored sky, then out through the window
  gliss(24.7, 55, 88, 0.055, 0.34, -0.5, 0.5);
  gliss(26.0, 62, 93, 0.036, 0.36, 0.5, -0.3, celesta);
  gliss(27.55, 50, 91, 0.036, 0.46, -0.6, 0.6);
  noise(amb, 27.0, 1.6, 0.05, 0, { bp: 2400, q: 0.6, lp: 5200, att: 1.55, rel: 0.9, wet: 0.5 });
  noise(amb, T(22), 0.02, 0.07, 0, { bp: 3600, q: 0.5, lp: 7000, att: 0.006, rel: 1.5, wet: 0.45 });
  thud(T(22), 49, 0.34, 0.55);
  thud(T(22), 98, 0.18, 0.4);
  [74, 79, 83, 86].forEach((m, i) => bell(mel, T(22) + i * 0.055, mtof(m), 0.05, -0.3 + i * 0.2, 0.55, 1.1));
  thud(T(25), 98, 0.2, 0.35);
  bell(mel, T(25), mtof(91 - 12), 0.06, -0.15, 0.5, 1.0);
  gliss(T(28, 0), 91, 67, 0.045, 0.22, 0.4, -0.4, celesta);

  // ----- the pieces tumbling: tiny glass touches -----
  const clinks = (from, to, rate, v) => {
    for (let t = from; t < to; t += (0.4 + rnd() * 1.2) / rate) {
      const m = [86, 88, 91, 93, 95, 98][Math.floor(rnd() * 6)];
      struck(amb, t, mtof(m), v * (0.4 + rnd()) * 0.03, rnd() * 1.2 - 0.6, 0.3, [[1, 1, 0.045 + rnd() * 0.04], [1.58, 0.3, 0.02]], 0.0035, 0.35);
    }
  };
  clinks(0.7, 9.5, 5, 0.7); clinks(9.5, 14.5, 7, 0.55); clinks(26.2, 27.8, 7, 0.55); clinks(38.9, 39.9, 5, 0.45);

  // ----- places -----
  const waveMod = (period, ph) => (t) => 0.45 + 0.55 * Math.pow(0.5 - 0.5 * Math.cos(TAU2 * (t / period + ph)), 2);
  // reef: a slow wash of water and a few bubbles
  noise(amb, 10.3, 1.5, 0.12, -0.3, { lp: 620, att: 0.5, rel: 0.5, mod: waveMod(1.6, 0.1), wet: 0.15 });
  noise(amb, 10.35, 1.5, 0.1, 0.3, { lp: 760, att: 0.6, rel: 0.5, mod: waveMod(1.7, 0.45), wet: 0.15 });
  for (let i = 0; i < 9; i++) { const t = 10.5 + rnd() * 1.1, f = 380 + rnd() * 420; struck(amb, t, f, 0.018, rnd() - 0.5, 0.3, [[1, 1, 0.035]], 0.008, 0.2); struck(amb, t + 0.03, f * 1.26, 0.012, rnd() - 0.5, 0.3, [[1, 1, 0.025]], 0.008, 0.15); }
  // lava: low rumble, soft crackle, a breath of steam
  noise(big, 11.5, 1.1, 0.34, 0.1, { lp: 150, att: 0.35, rel: 0.55 });
  noise(amb, 11.8, 0.7, 0.05, 0.35, { bp: 1500, q: 0.7, att: 0.2, rel: 0.5 });
  for (let i = 0; i < 26; i++) noise(amb, 11.6 + rnd() * 1.1, 0.003, 0.05 + rnd() * 0.06, rnd() * 0.8 - 0.4, { bp: 900 + rnd() * 1300, q: 2.5, att: 0.002, rel: 0.012 });
  // neon street: rain, two gentle tram bells, the rail hum
  noise(amb, 12.6, 1.4, 0.016, -0.2, { bp: 2600, q: 0.5, lp: 4800, att: 0.35, rel: 0.45 });
  for (let i = 0; i < 60; i++) noise(amb, 12.6 + rnd() * 1.6, 0.002, 0.02 + rnd() * 0.04, rnd() * 1.6 - 0.8, { bp: 1500 + rnd() * 2000, q: 1.5, att: 0.002, rel: 0.008 });
  bell(amb, 13.05, mtof(79), 0.05, 0.25, 0.4, 0.35); bell(amb, 13.34, mtof(79), 0.042, 0.28, 0.4, 0.4);
  noise(amb, 12.7, 1.3, 0.09, (t) => -0.6 + t, { lp: 220, att: 0.4, rel: 0.5 });
  // tulip field: breeze, the windmill's creak and sweep, a bicycle bell, larks
  noise(amb, 16.0, 8.6, 0.05, -0.45, { bp: 420, q: 0.55, att: 1.0, rel: 1.6, mod: waveMod(3.3, 0.0) });
  noise(amb, 16.0, 8.6, 0.044, 0.45, { bp: 560, q: 0.55, att: 1.2, rel: 1.6, mod: waveMod(4.1, 0.3) });
  for (let k = 0; k < 6; k++) { const t = 19.0 + k * 0.78; noise(amb, t, 0.28, 0.05 * (1 - Math.abs(k - 2.5) / 4), -0.35, { bp: 300, q: 0.8, att: 0.22, rel: 0.3 }); }
  for (const t0 of [19.55, 21.1]) for (let i = 0; i < 16; i++) noise(amb, t0 + i * 0.019 + rnd() * 0.005, 0.004, 0.1 * Math.sin(Math.PI * i / 16), -0.4, { bp: 340 + i * 9, q: 9, att: 0.003, rel: 0.016, wet: 0.2 });
  for (const t of [21.95, 22.12]) bell(amb, t, mtof(93), 0.022, 0.4, 0.3, 0.22);
  for (let k = 0; k < 7; k++) { // larks: short soft chirps
    let t = 16.6 + rnd() * 6.5; const pan = rnd() * 1.4 - 0.7;
    for (let i = 0; i < 3 + (rnd() * 3 | 0); i++) { const f = 2100 + rnd() * 900; struck(amb, t, f, 0.007, pan, 0.45, [[1, 1, 0.018]], 0.008, 0.09); t += 0.07 + rnd() * 0.05; }
  }
  // the fair: a murmur of voices without words, distant ride bells
  for (let v = 0; v < 30; v++) {
    const pan = rnd() * 1.7 - 0.85, f = 210 + rnd() * 520, rate = 2.2 + rnd() * 3.5, ph = rnd() * 10, level = 0.02 + rnd() * 0.022;
    const start = T(22) - 0.35 + rnd() * 0.4;
    noise(amb, start, 39.35 - start, level, pan, {
      bp: f, q: 5.5, lp: 1500, att: 1.1, rel: 0.55, wet: 0.25,
      mod: (t) => Math.pow(Math.max(0, Math.sin(t * rate + ph) * Math.sin(t * rate * 0.37 + ph * 2.1)), 1.5) * (t > 8.0 ? Math.max(0.35, 1 - (t - 8.0) * 0.35) : 1),
    });
  }
  noise(amb, T(22), 10.5, 0.018, 0, { lp: 380, att: 1.4, rel: 1.0 });
  for (const [t, m] of [[30.9, 86], [31.05, 91], [34.6, 83], [34.72, 86], [35.9, 91]]) bell(amb, t, mtof(m), 0.014, 0.55, 0.6, 0.3);
  // the child lifts the kaleidoscope: one rising line back to the start
  gliss(38.35, 62, 86, 0.07, 0.3, -0.3, 0.3, celesta);
  noise(amb, 38.9, 0.9, 0.022, 0, { bp: 1100, q: 0.7, att: 0.85, rel: 0.25, wet: 0.4 });

  // ----- room reverb (feedback delay network) -----
  const wetL = new Float32Array(LEN), wetR = new Float32Array(LEN);
  {
    const D = [1423, 1607, 1801, 2053, 2251, 2473, 2689, 2909];
    const lines = D.map((d) => new Float32Array(d)), pos = new Array(8).fill(0), lp = new Float32Array(8);
    const RT = 1.85;
    const g = D.map((d) => Math.pow(10, -3 * d / (RT * SR)));
    // short diffusers ahead of the tank
    const allpass = (d, k) => { const b = new Float32Array(d); let p = 0; return (x) => { const y = b[p] - k * x; b[p] = x + k * y; p = (p + 1) % d; return y; }; };
    const apL = [allpass(142, 0.7), allpass(379, 0.7)], apR = [allpass(107, 0.7), allpass(277, 0.7)];
    const hpL = biquad('hp', 220, 0.7), hpR = biquad('hp', 220, 0.7), lpL = biquad('lp', 6200, 0.7), lpR = biquad('lp', 6200, 0.7);
    const out = new Float32Array(8);
    for (let i = 0; i < LEN; i++) {
      let il = lpL(hpL(send[0][i])), ir = lpR(hpR(send[1][i]));
      il = apL[1](apL[0](il)); ir = apR[1](apR[0](ir));
      let sum = 0;
      for (let k = 0; k < 8; k++) { const v = lines[k][pos[k]]; lp[k] = v * 0.62 + lp[k] * 0.38; out[k] = lp[k] * g[k]; sum += out[k]; }
      const h = sum * 0.25;
      for (let k = 0; k < 8; k++) { lines[k][pos[k]] = out[k] - h + (k & 1 ? ir : il) * 0.5; pos[k] = (pos[k] + 1) % D[k]; }
      wetL[i] = (out[0] - out[2] + out[4] - out[6]) * 0.6;
      wetR[i] = (out[1] - out[3] + out[5] - out[7]) * 0.6;
    }
  }

  // ----- mix: clean up the lows of every bus, wrap the tail round the loop -----
  const L = new Float32Array(N), R = new Float32Array(N);
  const mixIn = (src, gain, hpf, out) => {
    for (let c = 0; c < 2; c++) {
      const a = biquad('hp', hpf, 0.72), b = biquad('hp', hpf * 0.8, 0.6), dst = out ? out[c] : c ? R : L, s = src[c];
      for (let i = 0; i < LEN; i++) dst[i % N] += b(a(s[i])) * gain;
    }
  };
  mixIn(mel, 1.0, 190);
  mixIn(pad, 1.0, 150);
  mixIn(low, 0.74, 60);
  mixIn(amb, 0.9, 130);
  mixIn(big, 0.85, 32);
  mixIn([wetL, wetR], 0.5, 200);

  // shape the arc: intimate among the pieces, widest in the daylight
  {
    const KEYS = [[0, 0.6], [1.2, -0.4], [7.5, -1.2], [11, -3.8], [14, -3.2], [16.3, -0.6], [22, -0.8], [25, -2.6], [27.3, -1.6], [28.64, 1.2], [32.7, 2.4], [36.5, 1.6], [38.4, -2.4], [39.5, -1.2], [40, 0.6]];
    let k = 0;
    for (let i = 0; i < N; i++) {
      const t = i / SR;
      while (k < KEYS.length - 2 && t > KEYS[k + 1][0]) k++;
      const [t0, a] = KEYS[k], [t1, b] = KEYS[k + 1];
      const u = clamp01((t - t0) / (t1 - t0));
      const g = Math.pow(10, (a + (b - a) * u * u * (3 - 2 * u)) / 20);
      L[i] *= g; R[i] *= g;
    }
  }
  // master tone: remove DC, tame the middle, open the top gently
  const shelf = (f, dB) => {
    const A = Math.pow(10, dB / 40), w = TAU2 * f / SR, c = Math.cos(w), al = Math.sin(w) / 2 * Math.SQRT2, r = 2 * Math.sqrt(A) * al;
    const b0 = A * ((A + 1) + (A - 1) * c + r), b1 = -2 * A * ((A - 1) + (A + 1) * c), b2 = A * ((A + 1) + (A - 1) * c - r);
    const a0 = (A + 1) - (A - 1) * c + r, a1 = 2 * ((A - 1) - (A + 1) * c), a2 = (A + 1) - (A - 1) * c - r;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    return (x) => { const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
  };
  const peaking = (f, q, dB) => {
    const A = Math.pow(10, dB / 40), w = TAU2 * f / SR, a = Math.sin(w) / (2 * q), c = Math.cos(w);
    const b0 = 1 + a * A, b1 = -2 * c, b2 = 1 - a * A, a0 = 1 + a / A, a1 = -2 * c, a2 = 1 - a / A;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    return (x) => { const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
  };
  for (const buf of [L, R]) {
    const chain = [biquad('hp', 28, 0.7), peaking(82, 0.9, 3.0), peaking(850, 0.7, -3.4), shelf(2400, 5.5), shelf(6500, 4.0), biquad('lp', 15000, 0.6)];
    // run twice around the loop so the filter state at sample 0 is the loop's own
    for (let i = N - 9600; i < N; i++) { let x = buf[i]; for (const f of chain) x = f(x); }
    for (let i = 0; i < N; i++) { let x = buf[i]; for (const f of chain) x = f(x); buf[i] = x; }
  }

  // ----- loudness (ITU-R BS.1770) and a true-peak limiter -----
  function lufs(l, r) {
    const kw = (x) => {
      const out = new Float64Array(x.length);
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0, u1 = 0, u2 = 0, v1 = 0, v2 = 0;
      for (let i = 0; i < x.length; i++) {
        const a = x[i];
        const y = 1.53512485958697 * a - 2.69169618940638 * x1 + 1.19839281085285 * x2 + 1.69065929318241 * y1 - 0.73248077421585 * y2;
        x2 = x1; x1 = a; y2 = y1; y1 = y;
        const v = y - 2 * u1 + u2 + 1.99004745483398 * v1 - 0.99007225036621 * v2;
        u2 = u1; u1 = y; v2 = v1; v1 = v;
        out[i] = v * v;
      }
      return out;
    };
    const a = kw(l), b = kw(r), blk = SR * 0.4, hop = SR * 0.1, z = [];
    for (let s = 0; s + blk <= a.length; s += hop) { let e = 0; for (let i = s; i < s + blk; i++) e += a[i] + b[i]; z.push(e / blk); }
    const L_ = (e) => -0.691 + 10 * Math.log10(e + 1e-12);
    let g = z.filter((e) => L_(e) > -70);
    const rel = L_(g.reduce((p, e) => p + e, 0) / g.length) - 10;
    g = g.filter((e) => L_(e) > rel);
    return L_(g.reduce((p, e) => p + e, 0) / g.length);
  }
  // 4x oversampled peak detector
  const FIR = [1, 2, 3].map((p) => {
    const h = new Float64Array(16);
    let s = 0;
    for (let k = 0; k < 16; k++) { const x = k - 7 - p / 4; const w = 0.5 + 0.5 * Math.cos(Math.PI * x / 8.5); h[k] = (Math.sin(Math.PI * x) / (Math.PI * x)) * w; s += h[k]; }
    for (let k = 0; k < 16; k++) h[k] /= s;
    return h;
  });
  function peaks(l, r) {
    const pk = new Float32Array(N);
    for (const buf of [l, r]) for (let i = 0; i < N; i++) {
      let m = Math.abs(buf[i]);
      for (const h of FIR) { let s = 0; for (let k = 0; k < 16; k++) s += h[k] * buf[(i + k - 7 + N) % N]; if (Math.abs(s) > m) m = Math.abs(s); }
      if (m > pk[i]) pk[i] = m;
    }
    return pk;
  }
  function limit(l, r, ceil) {
    const pk = peaks(l, r);
    const look = 240; // 5 ms
    const need = new Float32Array(N);
    for (let i = 0; i < N; i++) need[i] = pk[i] > ceil ? ceil / pk[i] : 1;
    // minimum over the look-ahead window, then smooth
    const mn = new Float32Array(N);
    const q = new Int32Array(N + look + 2); let head = 0, tail = 0;
    for (let i = 0, j = 0; i < N; i++) {
      while (j < Math.min(N, i + look + 1)) { while (tail > head && need[q[tail - 1]] >= need[j]) tail--; q[tail++] = j++; }
      while (q[head] < i - look) head++;
      mn[i] = need[q[head]];
    }
    const rel = Math.exp(-1 / (0.09 * SR));
    let g = 1;
    const env = new Float32Array(N);
    for (let i = 0; i < N; i++) { g = mn[i] < g ? mn[i] : 1 - (1 - g) * rel; if (g > mn[i]) g = mn[i]; env[i] = g; }
    let acc = 0;
    for (let i = 0; i < look; i++) acc += env[(N - look + i) % N];
    for (let i = 0; i < N; i++) {
      acc += env[i] - env[(i - look + N) % N];
      const s = Math.min(acc / look, need[i]);
      l[i] *= s; r[i] *= s;
    }
  }
  const CEIL = Math.pow(10, -1.6 / 20);
  let gain = Math.pow(10, (-14 - lufs(L, R)) / 20);
  for (let i = 0; i < N; i++) { L[i] *= gain; R[i] *= gain; }
  limit(L, R, CEIL);
  gain = Math.pow(10, (-14 - lufs(L, R)) / 20);
  for (let i = 0; i < N; i++) { L[i] *= gain; R[i] *= gain; }
  limit(L, R, CEIL);

  return { sampleRate: SR, left: L, right: R, lufs: lufs(L, R) };
}
