// ---------------------------------------------------------------------------
// soundtrack: everything synthesised, seeded and deterministic. 40 s = 15 bars
// of 4/4 at 90 bpm, E minor rising to G major. One four-bar subject, answered by
// voices that enter a tier at a time and move ever more slowly. The buffer is
// circular: every tail that runs past 40 s lands back at the start.
// Self-contained on purpose (no three.js), so it also runs under Node.
// ---------------------------------------------------------------------------
function renderSoundtrack(stems) {
  const SR = 48000, DUR = 40, N = SR * DUR, TAU2 = Math.PI * 2;
  const BEAT = 60 / 90, BAR = BEAT * 4;
  const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const bus = () => [new Float32Array(N), new Float32Array(N)];
  const dry = bus(), send = bus();
  const stemOut = {};
  let current = 'music';
  const wrap = (i) => { const k = i % N; return k < 0 ? k + N : k; };

  // mix a mono voice into the master and the reverb send
  function place(buf, at, gain, pan, rev) {
    const i0 = Math.round(at * SR);
    const a = (pan + 1) * Math.PI / 4, gl = Math.cos(a) * gain, gr = Math.sin(a) * gain;
    const st = stems ? (stemOut[current] || (stemOut[current] = bus())) : null;
    for (let i = 0; i < buf.length; i++) {
      const k = wrap(i0 + i), v = buf[i];
      dry[0][k] += v * gl; dry[1][k] += v * gr;
      send[0][k] += v * gl * rev; send[1][k] += v * gr * rev;
      if (st) { st[0][k] += v * gl; st[1][k] += v * gr; }
    }
  }

  // ------------------------------------------------------------ filters
  function biquad(type, f, q, gainDb = 0) {
    const w = TAU2 * f / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, gainDb / 40);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
    else { // shelves, slope 0.7
      const sq = 2 * Math.sqrt(A) * (s / 2 * Math.SQRT2), k = type === 'ls' ? 1 : -1;
      b0 = A * (A + 1 - k * (A - 1) * c + sq); b1 = k * 2 * A * (A - 1 - k * (A + 1) * c); b2 = A * (A + 1 - k * (A - 1) * c - sq);
      a0 = A + 1 + k * (A - 1) * c + sq; a1 = -k * 2 * (A - 1 + k * (A + 1) * c); a2 = A + 1 + k * (A - 1) * c - sq;
    }
    b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    const f1 = (x) => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
    f1.run = (buf) => { for (let i = 0; i < buf.length; i++) buf[i] = f1(buf[i]); return buf; };
    return f1;
  }

  // ------------------------------------------------------------ wavetables
  const TS = 4096;
  const tables = new Map();
  function table(key, f0, amp) {
    const nmax = Math.max(1, Math.min(48, Math.floor(5200 / f0)));
    const id = key + ':' + Math.round(f0);
    let t = tables.get(id);
    if (t) return t;
    t = new Float32Array(TS + 1);
    const ph = mulberry(77);
    for (let n = 1; n <= nmax; n++) {
      const a = amp(n, n * f0);
      if (a < 1e-4) continue;
      const p = ph() * TAU2;
      for (let i = 0; i <= TS; i++) t[i] += a * Math.sin(TAU2 * n * i / TS + p);
    }
    let m = 0; for (let i = 0; i < TS; i++) m = Math.max(m, Math.abs(t[i]));
    for (let i = 0; i <= TS; i++) t[i] /= m || 1;
    tables.set(id, t);
    return t;
  }
  const roll = (f, fc, order) => 1 / (1 + Math.pow(f / fc, order));
  const TIMBRE = {
    cello: (n, f) => (1 / Math.pow(n, 0.9)) * roll(f, 1700, 5) * (1 + 0.8 * Math.exp(-Math.pow(Math.log2(f / 420), 2) * 2)),
    violin: (n, f) => (1 / Math.pow(n, 0.8)) * roll(f, 1650, 8),
    horn: (n, f) => Math.exp(-Math.pow(Math.log2(f / 500), 2) / 2.2) * roll(f, 1800, 6) + (n === 1 ? 0.35 : 0),
    brass: (n, f) => Math.exp(-Math.pow(Math.log2(f / 330), 2) / 2.0) * roll(f, 1500, 4) + (n === 1 ? 0.3 : 0),
    glottis: (n, f) => (1 / Math.pow(n, 1.15)) * roll(f, 2400, 4),
  };

  // a sustained, ensemble-style note
  function voice(kind, at, midi, dur, gain, o = {}) {
    const f = hz(midi);
    const att = o.att ?? 0.12, rel = o.rel ?? 0.35, vib = o.vib ?? 0, vr = o.vr ?? 5.2;
    const n = Math.ceil((dur + rel) * SR);
    const tab = table(kind, f, TIMBRE[kind]);
    const r = mulberry(Math.round(at * 1000) * 131 + midi * 7 + kind.length);
    const players = o.players ?? 3, spread = o.spread ?? 0.45;
    for (let v = 0; v < players; v++) {
      const buf = new Float32Array(n);
      const cents = players === 1 ? 0 : (v - (players - 1) / 2) * (o.detune ?? 4);
      const inc0 = f * Math.pow(2, cents / 1200) * TS / SR;
      let p = r() * TS;
      const vp = r() * TAU2, vrate = vr * (0.92 + 0.16 * r());
      const lag = r() * 0.012;
      let lfo = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR - lag;
        if ((i & 63) === 0) lfo = vib * Math.sin(TAU2 * vrate * t + vp) * clamp01((t - att * 0.6) / 0.5);
        p += inc0 * (1 + lfo * 0.000578);
        if (p >= TS) p -= TS;
        const k = p | 0, fr = p - k;
        let env = t < 0 ? 0 : t < att ? 0.5 - 0.5 * Math.cos(Math.PI * t / att) : 1;
        if (o.swell) env *= 0.62 + 0.38 * clamp01(t / Math.max(0.01, dur * 0.7));
        if (o.decay) env *= o.sus + (1 - o.sus) * Math.exp(-Math.max(0, t - att) / o.decay);
        if (t > dur) env *= Math.max(0, 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, (t - dur) / rel)));
        buf[i] = (tab[k] + (tab[k + 1] - tab[k]) * fr) * env;
      }
      // held notes never carry a bright tone: two poles twice, above the fundamental
      const cut = Math.max(Math.min(o.lp ?? 1900, 1900), f * 1.5);
      biquad('lp', cut, 0.6).run(buf); biquad('lp', cut * 1.15, 0.6).run(buf);
      const pan = (o.pan ?? 0) + (players === 1 ? 0 : (v / (players - 1) - 0.5) * spread);
      place(buf, at, gain / Math.sqrt(players), Math.max(-1, Math.min(1, pan)), o.rev ?? 0.3);
    }
  }

  // wordless choir: a glottal source through two vowel formants
  function choir(at, midi, dur, gain, o = {}) {
    const f = hz(midi);
    const vowel = o.vowel === 'oo' ? [[340, 5, 1.0], [780, 7, 0.35]] : o.vowel === 'oh' ? [[470, 5, 1.0], [850, 7, 0.55]] : [[690, 5, 1.0], [1120, 8, 0.62]];
    const att = o.att ?? 0.5, rel = o.rel ?? 0.8;
    const n = Math.ceil((dur + rel) * SR);
    const tab = table('glottis', f, TIMBRE.glottis);
    const r = mulberry(Math.round(at * 1000) * 977 + midi * 13);
    for (let v = 0; v < 4; v++) {
      const buf = new Float32Array(n);
      let p = r() * TS;
      const inc = f * Math.pow(2, (v - 1.5) * 3.5 / 1200) * TS / SR, vp = r() * TAU2, vrate = 4.6 + r() * 1.1;
      let lfo = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        if ((i & 63) === 0) lfo = 11 * Math.sin(TAU2 * vrate * t + vp) * clamp01((t - 0.3) / 0.7);
        p += inc * (1 + lfo * 0.000578); if (p >= TS) p -= TS;
        const k = p | 0, fr = p - k;
        let env = t < att ? 0.5 - 0.5 * Math.cos(Math.PI * t / att) : 1;
        if (t > dur) env *= Math.max(0, 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, (t - dur) / rel)));
        buf[i] = (tab[k] + (tab[k + 1] - tab[k]) * fr) * env;
      }
      const f1 = biquad('bp', vowel[0][0] * (0.96 + 0.08 * r()), vowel[0][1]), f2 = biquad('bp', vowel[1][0] * (0.96 + 0.08 * r()), vowel[1][1]), lp = biquad('lp', 1500, 0.6), lp2 = biquad('lp', 1900, 0.6), body = biquad('lp', f * 1.6, 0.7);
      for (let i = 0; i < n; i++) { const x = buf[i]; buf[i] = lp2(lp(f1(x) * vowel[0][2] * 2.6 + f2(x) * vowel[1][2] * 2.6 + body(x) * 0.35)); }
      place(buf, at, gain * 0.5, (v / 3 - 0.5) * 0.9 + (o.pan ?? 0), o.rev ?? 0.55);
    }
  }

  // felt piano: slightly stretched partials, each with its own decay
  function piano(at, midi, dur, gain, o = {}) {
    const f = hz(midi), rel = 0.35;
    const n = Math.ceil((Math.min(dur + 1.2, 4) + rel) * SR);
    const buf = new Float32Array(n);
    const r = mulberry(Math.round(at * 977) + midi);
    for (let k = 1; k <= 10; k++) {
      const fk = k * f * Math.sqrt(1 + 0.00035 * k * k);
      if (fk > 3000) break;
      const a = Math.pow(k, -1.35) * Math.exp(-fk / (o.bright ?? 2300)) * (k === 1 ? 1 : 0.9);
      const tau = 1.5 / (1 + 0.45 * (k - 1)) * Math.pow(220 / f, 0.35) * (fk > 1800 ? 0.22 : 1);
      const w = TAU2 * fk / SR, cw = Math.cos(w), sw = Math.sin(w), dec = Math.exp(-1 / (tau * SR));
      const ph = r() * 0.6;
      let s = Math.sin(ph) * a, c = Math.cos(ph) * a;
      for (let i = 0; i < n; i++) {
        buf[i] += s;
        const ns = (s * cw + c * sw) * dec; c = (c * cw - s * sw) * dec; s = ns;
      }
    }
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      let env = t < 0.007 ? t / 0.007 : 1;
      if (t > dur) env *= Math.exp(-(t - dur) / 0.22);
      if (i > n - 2400) env *= (n - i) / 2400;
      buf[i] *= env;
    }
    place(buf, at, gain, o.pan ?? clamp01((midi - 40) / 48) * 0.5 - 0.25, o.rev ?? 0.28);
    tick(at, 1200, 5200, 0.007, gain * 0.2, o.pan ?? 0, Math.round(at * 1000) + midi * 3);
  }

  function bell(at, midi, gain, o = {}) {
    const f = hz(midi), tau = o.tau ?? 0.9, n = Math.ceil(tau * 4 * SR), buf = new Float32Array(n);
    for (const [m, a, d] of [[1, 1, 1], [2.0, 0.07, 0.14]]) {
      if (f * m > 4000) continue;
      for (let i = 0; i < n; i++) { const t = i / SR; buf[i] += a * Math.sin(TAU2 * f * m * t) * Math.exp(-t / (tau * d)) * (t < 0.008 ? t / 0.008 : 1); }
    }
    for (let i = n - 2400; i < n; i++) buf[i] *= (n - i) / 2400;
    place(buf, at, gain, o.pan ?? 0, o.rev ?? 0.6);
  }

  function noiseBuf(n, seed) { const r = mulberry(seed), b = new Float32Array(n); for (let i = 0; i < n; i++) b[i] = r() * 2 - 1; return b; }

  // timpani / deep drum: a falling sine with a soft skin thump
  function drum(at, midi, gain, o = {}) {
    const f = hz(midi), tau = o.tau ?? 0.7, n = Math.ceil(tau * 4 * SR), buf = new Float32Array(n);
    let p = 0, p2 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR, fr = f * (1 + 0.28 * Math.exp(-t / 0.03));
      p += TAU2 * fr / SR; p2 += TAU2 * fr * 1.5 / SR;
      buf[i] = (Math.sin(p) + 0.28 * Math.sin(p2) * Math.exp(-t / (tau * 0.4))) * Math.exp(-t / tau) * (t < 0.006 ? t / 0.006 : 1);
    }
    const th = noiseBuf(4800, 31 + midi);
    biquad('lp', 380, 0.7).run(th);
    for (let i = 0; i < 4800; i++) buf[i] += th[i] * 0.5 * Math.exp(-i / 900) * Math.min(1, i / 200);
    for (let i = n - 2400; i < n; i++) buf[i] *= (n - i) / 2400;
    place(buf, at, gain, o.pan ?? 0, o.rev ?? 0.35);
  }

  // soft suspended-cymbal swell, kept well below the top octave
  function swell(at, dur, gain, seed) {
    const n = Math.ceil((dur + 1.4) * SR), buf = noiseBuf(n, seed);
    biquad('hp', 2200, 0.6).run(buf); biquad('lp', 7800, 0.5).run(buf); biquad('lp', 10500, 0.6).run(buf);
    for (let i = 0; i < n; i++) { const t = i / SR; buf[i] *= t < dur ? Math.pow(t / dur, 2.6) : Math.exp(-(t - dur) / 0.36) * Math.min(1, (n - i) / 2400); }
    place(buf, at, gain, 0.1, 0.4);
  }

  // ------------------------------------------------------------ machinery
  // a deep clank tuned to the key: root, fifth, octave, minor tenth
  function clank(at, midi, gain, o = {}) {
    const f = hz(midi), tau = o.tau ?? 0.8, n = Math.ceil(tau * 3.5 * SR), buf = new Float32Array(n);
    const r = mulberry(midi * 31 + Math.round(at * 100));
    for (const [m, a, d] of [[1, 1, 1], [1.4983, 0.55, 0.7], [2, 0.5, 0.55], [2.3784, 0.3, 0.4], [3.0, 0.16, 0.25], [4.0, 0.1, 0.18]]) {
      if (f * m > 1800) continue;
      const ph = r() * TAU2;
      for (let i = 0; i < n; i++) { const t = i / SR; buf[i] += a * Math.sin(TAU2 * f * m * t + ph) * Math.exp(-t / (tau * d)); }
    }
    const th = noiseBuf(2400, midi + 5);
    biquad('lp', 900, 0.7).run(th);
    for (let i = 0; i < n; i++) { const t = i / SR; buf[i] = buf[i] * (t < 0.004 ? t / 0.004 : 1) + (i < 2400 ? th[i] * 0.9 * Math.exp(-i / 420) * Math.min(1, i / 96) : 0); }
    for (let i = n - 2400; i < n; i++) buf[i] *= (n - i) / 2400;
    place(buf, at, gain, o.pan ?? 0, o.rev ?? 0.4);
  }

  // hydraulic breath: band-limited noise with a slow envelope
  function hiss(at, dur, gain, f0, f1, o = {}) {
    const n = Math.ceil(dur * SR), buf = noiseBuf(n, Math.round(at * 313) + 7);
    let low = 0, band = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n, fc = f0 * Math.pow(f1 / f0, u), g = 2 * Math.sin(Math.PI * fc / SR);
      low += g * band; const high = buf[i] - low - 0.9 * band; band += g * high;
      buf[i] = band * Math.pow(Math.sin(Math.PI * Math.min(1, u * (o.skew ?? 1))) , 1.5) * (u * (o.skew ?? 1) >= 1 ? 0 : 1);
    }
    biquad('lp', o.lp ?? 2200, 0.6).run(buf);
    place(buf, at, gain, o.pan ?? 0, o.rev ?? 0.35);
  }

  // welding sparks: sparse, tiny, low-passed ticks
  function crackle(t0, t1, gain, seed) {
    const r = mulberry(seed), n = Math.ceil((t1 - t0) * SR) + 4800;
    const l = new Float32Array(n), rr = new Float32Array(n);
    for (let t = 0; t < t1 - t0; ) {
      t += -Math.log(1 - r()) / 46;
      const i0 = Math.floor(t * SR), a = Math.pow(r(), 2.4), len = 60 + ((r() * 190) | 0), tgt = r() < 0.5 ? l : rr;
      const fade = Math.min(1, t / 0.4, (t1 - t0 - t) / 0.5);
      for (let i = 0; i < len && i0 + i < n; i++) tgt[i0 + i] += (r() * 2 - 1) * a * Math.max(0, fade) * Math.min(1, i / 14) * Math.exp(-i / (len * 0.3));
    }
    for (const [buf, pan] of [[l, -0.35], [rr, 0.4]]) { biquad('lp', 4200, 0.6).run(buf); biquad('lp', 5600, 0.6).run(buf); biquad('hp', 900, 0.7).run(buf); place(buf, t0, gain, pan, 0.2); }
  }

  function thunder(at, gain, pan, seed) {
    const n = Math.ceil(3.2 * SR), buf = noiseBuf(n, seed);
    biquad('lp', 170, 0.7).run(buf); biquad('lp', 260, 0.6).run(buf); biquad('hp', 42, 0.7).run(buf);
    const r = mulberry(seed + 1);
    const bumps = [[0.05, 1.0, 0.55], [0.5 + r() * 0.3, 0.6, 0.45], [1.2 + r() * 0.4, 0.45, 0.6]];
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      let e = 0; for (const [s, a, d] of bumps) if (t > s) e += a * Math.min(1, (t - s) / 0.12) * Math.exp(-(t - s) / d);
      buf[i] *= e * Math.min(1, (n - i) / 9600);
    }
    place(buf, at, gain, pan, 0.4);
  }

  // a very short filtered noise burst: bow bite, hammer felt, escapement tick
  function tick(at, lo, hi, tau, gain, pan, seed, rev = 0.25) {
    const n = Math.ceil(tau * 6 * SR), buf = noiseBuf(n, seed);
    biquad('hp', lo, 0.6).run(buf); biquad('lp', hi, 0.6).run(buf);
    for (let i = 0; i < n; i++) { const t = i / SR; buf[i] *= Math.min(1, t / 0.0025) * Math.exp(-t / tau) * Math.min(1, (n - i) / 96); }
    place(buf, at, gain, pan, rev);
  }

  // ============================================================ the score
  const barT = (b) => (b - 1) * BAR;           // bars are 1-based
  const at = (b, beat) => barT(b) + beat * BEAT;

  // [bass midi, chord tones around middle C]
  const CH = {
    Em: [40, [52, 55, 59, 64]], C: [36, [52, 55, 60, 64]], G: [43, [50, 55, 59, 62]], D: [38, [50, 54, 57, 62]],
    Am: [45, [52, 57, 60, 64]], Cmaj7: [36, [52, 55, 59, 64]], Am7: [45, [52, 55, 60, 64]], Cadd9: [36, [52, 55, 62, 64]], Bsus: [35, [52, 54, 59, 64]], B: [35, [51, 54, 59, 63]],
  };
  const PROG = ['Em', 'C', 'G', 'D', 'Em', 'C', 'Am', 'D', 'C', 'D', 'G', 'Cmaj7', 'Am7', 'Cadd9', 'Bsus'];

  // --- tier 1: the taut ostinato on low strings
  current = 'ostinato';
  const OST_G = [0.72, 0.68, 0.7, 0.72, 0.8, 0.82, 0.82, 0.86, 0.92, 0.98, 0.9, 0.55, 0.0, 0.0, 0.72];
  for (let b = 1; b <= 15; b++) {
    const [root, tones] = CH[b === 15 ? 'Bsus' : PROG[b - 1]];
    const r2 = root < 40 ? root + 12 : root;
    const fig = [r2, r2 + 7, r2 + 12, r2 + 7, tones[1] > r2 + 12 ? tones[1] : tones[2], r2 + 7, r2 + 12, r2 + 7];
    for (let i = 0; i < 8; i++) {
      let g = OST_G[b - 1];
      if (b === 15) g = 0.3 + 0.6 * (i / 7);           // rises back into bar 1
      if (b === 14) g = i >= 4 ? 0.1 + 0.05 * (i - 4) : 0;
      if (g <= 0) continue;
      let note = fig[i];
      if (b === 15 && i >= 4) { const [, bt] = CH.B; note = [bt[1] , r2 + 7, r2 + 12, r2 + 7][i - 4]; if (i === 4) note = 51; }
      const acc = i % 4 === 0 ? 1.25 : i % 2 === 0 ? 1.0 : 0.82;
      tick(at(b, i * 0.5), 1900, 5000, 0.011, 0.05 * g * acc, -0.12, b * 17 + i);
      if (b <= 11) tick(at(b, i * 0.5 + 0.25), 3000, 6200, 0.005, 0.018 * g * (i % 2 ? 1.4 : 0.8), i % 4 < 2 ? 0.45 : -0.45, b * 29 + i + 400, 0.4);
      voice('cello', at(b, i * 0.5), note, BEAT * 0.34, 0.082 * g * acc, { att: 0.016, rel: 0.12, decay: 0.12, sus: 0.45, players: 2, detune: 3, spread: 0.35, pan: -0.12, rev: 0.18, lp: 2100 });
    }
  }

  // --- the subject, on piano
  current = 'piano';
  const SUBJ = [
    [[64, 1.5], [67, 0.5], [71, 1], [69, 0.5], [71, 0.5]],
    [[72, 1.5], [71, 0.5], [67, 2]],
    [[74, 1.5], [71, 0.5], [67, 1], [71, 1]],
    [[69, 3], [66, 1]],
  ];
  const sing = (bar0, notes, gain, shift = 0, o = {}) => {
    let t = barT(bar0);
    for (const [m, d] of notes) { if (m) piano(t, m + shift, d * BEAT * 0.98, gain, o); t += d * BEAT; }
  };
  SUBJ.forEach((n, i) => sing(1 + i, n, i < 2 ? 0.15 : 0.14));
  SUBJ.slice(0, 2).forEach((n, i) => sing(5 + i, n, 0.13));
  sing(7, SUBJ[2], 0.1, 0); sing(8, SUBJ[3], 0.1, 0);
  // left hand: root on each bar, soft
  for (let b = 1; b <= 8; b++) { const [root] = CH[PROG[b - 1]]; piano(barT(b), root < 40 ? root + 12 : root, BAR * 0.7, b <= 2 ? 0.15 : 0.12, { pan: -0.2 }); }
  // the hush: the subject remembered, slow and high
  for (const [t, m, g] of [[at(13, 0), 76, 0.085], [at(13, 1.5), 79, 0.062], [at(13, 2), 83, 0.07], [at(14, 0), 84, 0.062], [at(14, 1.5), 83, 0.052], [at(14, 2), 79, 0.06]]) piano(t, m, BEAT * 1.6, g, { bright: 1600, rev: 0.6 });
  for (const [t, m] of [[at(13, 0), 45], [at(14, 0), 48]]) piano(t, m, BAR * 0.8, 0.075);
  // the opening figure gathers again
  piano(at(15, 0), 47, BEAT * 3, 0.13); piano(at(15, 2), 66, BEAT, 0.1); piano(at(15, 3), 69, BEAT * 0.5, 0.12); piano(at(15, 3.5), 71, BEAT * 0.5, 0.14); piano(at(15, 3), 63, BEAT, 0.09);

  // --- tier 2: horns, the subject at half speed
  current = 'horns';
  const line = (kind, notes, gain, o) => { for (const [b, beat, m, d] of notes) voice(kind, at(b, beat), m, d * BEAT * 0.97, gain, o); };
  const hornO = { att: 0.11, rel: 0.45, vib: 8, players: 3, detune: 3, spread: 0.35, pan: -0.3, rev: 0.5, swell: true };
  line('horn', [[3, 0, 59, 3], [3, 3, 62, 1], [4, 0, 66, 4], [5, 0, 64, 3], [5, 3, 66, 1], [6, 0, 67, 4]], 0.095, hornO);
  line('horn', [[7, 0, 64, 2], [7, 2, 69, 2], [8, 0, 66, 2], [8, 2, 62, 2], [9, 0, 64, 2], [9, 2, 67, 2], [10, 0, 69, 4]], 0.1, hornO);
  line('horn', [[11, 0, 71, 3], [11, 3, 69, 1], [12, 0, 67, 4]], 0.135, hornO);
  line('horn', [[11, 0, 62, 3], [11, 3, 62, 1], [12, 0, 64, 4]], 0.08, Object.assign({}, hornO, { pan: -0.45 }));

  // --- tier 3: low brass, four times slower
  current = 'brass';
  const brassO = { att: 0.16, rel: 0.6, vib: 5, players: 3, detune: 3, spread: 0.3, pan: 0.28, rev: 0.45, swell: true };
  line('brass', [[5, 0, 52, 6], [6, 2, 55, 2], [7, 0, 57, 6], [8, 2, 54, 2]], 0.085, brassO);
  line('brass', [[9, 0, 55, 4], [10, 0, 57, 4]], 0.115, brassO);
  line('brass', [[11, 0, 55, 4], [12, 0, 52, 4]], 0.13, brassO);
  line('brass', [[11, 0, 47, 4], [12, 0, 48, 4]], 0.085, Object.assign({}, brassO, { pan: 0.4 }));

  // --- tier 4: wordless choir, eight times slower
  current = 'choir';
  const sch = (b, mids, len, g, o) => mids.forEach((m, i) => choir(barT(b) - 0.12, m, len, g, Object.assign({ pan: (i - (mids.length - 1) / 2) * 0.28 }, o)));
  sch(7, [60, 64], BAR, 0.075, { vowel: 'oo', att: 0.9 });
  sch(8, [57, 62, 66], BAR, 0.074, { vowel: 'oh', att: 0.6 });
  sch(9, [60, 64, 67], BAR, 0.088, { vowel: 'oh' });
  sch(10, [62, 66, 69], BAR, 0.1, { vowel: 'ah' });
  sch(11, [62, 67, 71, 74], BAR, 0.12, { vowel: 'ah', att: 0.3 });
  sch(12, [64, 67, 71, 74], BAR, 0.095, { vowel: 'ah' });
  sch(13, [57, 64, 67], BAR, 0.028, { vowel: 'oo', att: 0.9, rel: 1.2 });
  sch(14, [55, 62, 64], BAR, 0.026, { vowel: 'oo', att: 0.9, rel: 1.2 });
  sch(15, [54, 59], BAR * 0.9, 0.025, { vowel: 'oo', att: 1.2, rel: 0.7 });

  // --- string bed, growing with each tier
  current = 'strings';
  const PAD_G = [0.1, 0.12, 0.2, 0.28, 0.5, 0.62, 0.78, 0.95, 1.1, 1.3, 1.55, 1.25, 0.3, 0.34, 0.3];
  for (let b = 1; b <= 15; b++) {
    const name = PROG[b - 1], [root, tones] = CH[name];
    const g = PAD_G[b - 1];
    const o = { att: b >= 13 ? 0.9 : 0.35, rel: 0.7, vib: 9, players: 3, detune: 4.5, spread: 0.9, rev: 0.5, lp: b >= 13 ? 1300 : 2600 };
    for (let i = 0; i < 3; i++) voice('cello', barT(b) - 0.05, tones[i + 1], BAR * 0.98, 0.034 * g, o);
    if (b >= 5 && b !== 15) voice('cello', barT(b) - 0.05, root < 40 ? root + 12 : root, BAR * 0.98, 0.045 * g, Object.assign({}, o, { pan: 0.1, spread: 0.2 }));
    if (b === 15) { voice('cello', barT(b) + BEAT * 2, 51, BEAT * 1.9, 0.03, o); voice('cello', barT(b), 47, BEAT * 3.9, 0.025, o); }
  }

  // --- tier 5: the whole orchestra for the giant
  current = 'violins';
  const vlnO = { att: 0.28, rel: 0.55, vib: 17, vr: 5.6, players: 5, detune: 3.5, spread: 1.1, rev: 0.55, swell: true, lp: 3000 };
  line('violin', [[9, 0, 76, 3], [9, 3, 79, 1], [10, 0, 81, 4]], 0.05, vlnO);
  line('violin', [[11, 0, 83, 3], [11, 3, 81, 1], [12, 0, 79, 4]], 0.094, Object.assign({}, vlnO, { att: 0.16 }));
  line('violin', [[11, 0, 74, 3], [11, 3, 74, 1], [12, 0, 76, 4]], 0.064, vlnO);
  line('violin', [[9, 0, 67, 4], [10, 0, 69, 4], [11, 0, 71, 4], [12, 0, 72, 4]], 0.035, vlnO);

  current = 'percussion';
  // roll into the giant, one broad hit as we leave the last canopy
  for (let i = 0; i < 18; i++) drum(at(10, 2) + i * (BEAT * 2 / 18), 38, 0.025 + 0.11 * Math.pow(i / 18, 2), { tau: 0.16, rev: 0.3 });
  drum(barT(11), 31, 0.34, { tau: 1.1 }); drum(barT(11), 43, 0.16, { tau: 0.8 });
  swell(barT(11) - 2.0, 2.0, 0.095, 501);
  swell(barT(5) - 1.1, 1.1, 0.03, 502); swell(barT(9) - 1.2, 1.2, 0.045, 503); swell(barT(3) - 0.8, 0.8, 0.022, 504); swell(barT(12) - 0.9, 0.9, 0.04, 505);
  drum(at(11, 2), 38, 0.12, { tau: 0.7 }); drum(barT(12), 36, 0.17, { tau: 0.9 });
  // heartbeat under the ostinato for the biggest halls
  for (let b = 5; b <= 10; b++) { drum(barT(b), 40, 0.085 + 0.016 * (b - 5), { tau: 0.32 }); drum(at(b, 2.5), 35, 0.05 + 0.01 * (b - 5), { tau: 0.26 }); }
  // sub: only under the big moments
  voice('brass', barT(11), 31, BAR * 1.9, 0.055, { att: 0.2, rel: 1.4, players: 1, lp: 110, rev: 0.1 });
  voice('brass', barT(9), 36, BAR * 1.9, 0.03, { att: 1.2, rel: 0.8, players: 1, lp: 120, rev: 0.1 });

  // ============================================================ the machines
  current = 'sparks';
  crackle(37.35, 44.4, 0.12, 808);               // wraps: begins before the loop point, carries over it
  crackle(5.6, 9.5, 0.025, 809);

  current = 'machines';
  // the iris snaps into focus, the hands close on the yokes
  hiss(0.28, 0.62, 0.05, 700, 1500, { pan: 0.1 });
  bell(1.0, 83, 0.075, { tau: 0.9 }); bell(1.012, 88, 0.035, { tau: 0.7 });
  clank(1.06, 40, 0.1, { tau: 0.45, pan: -0.45 }); clank(1.14, 47, 0.08, { tau: 0.4, pan: 0.45 });
  // pull-back and the first canopy
  hiss(1.5, 1.6, 0.045, 500, 900, { pan: -0.2 });
  hiss(3.35, 1.5, 0.12, 220, 900, { skew: 1, lp: 1700 });
  // the pilot raises its hand; the 200 m mech copies, four and a half times slower
  hiss(5.35, 1.1, 0.075, 900, 1600, { pan: -0.35 }); clank(6.3, 52, 0.05, { tau: 0.35, pan: -0.35 });
  hiss(6.05, 4.4, 0.085, 230, 520, { pan: 0.3, lp: 1200 }); clank(10.4, 40, 0.1, { tau: 0.9, pan: 0.3 });
  clank(at(5, 0), 40, 0.11, { tau: 1.4 });
  // through the canopies
  hiss(11.0, 1.7, 0.09, 180, 700, { lp: 1500 }); clank(13.4, 35, 0.07, { tau: 1.3, pan: -0.4 });
  hiss(16.6, 1.8, 0.09, 150, 600, { lp: 1300 }); clank(at(8, 2), 43, 0.06, { tau: 1.6, pan: 0.4 });
  hiss(25.9, 1.9, 0.13, 120, 640, { lp: 1200 });
  // storms inside the largest head, after the light, from far off
  current = 'weather';
  [[22.15, -0.5], [22.9, -0.35], [23.85, 0.5], [24.75, -0.45], [25.45, 0.5]].forEach(([t, p], i) => thunder(t + 0.28, 0.085, p, 900 + i));
  hiss(18.8, 4.5, 0.05, 260, 420, { lp: 900, pan: 0.2, rev: 0.5 });
  hiss(21.6, 4.8, 0.045, 380, 250, { lp: 900, pan: -0.25, rev: 0.5 });
  // diving back: air, and one bell for each ring of light flown through
  current = 'dive';
  hiss(31.6, 3.2, 0.055, 200, 800, { lp: 1500 });
  [[33.95, 76], [34.45, 79], [34.95, 81], [35.45, 83], [35.95, 86]].forEach(([t, m], i) => bell(t, m, 0.05 + 0.006 * i, { tau: 1.1, pan: (i % 2 ? 0.4 : -0.4) }));
  hiss(36.2, 1.5, 0.08, 260, 900, { lp: 1600 });
  clank(37.55, 40, 0.07, { tau: 0.5 });

  // ============================================================ space
  // eight-line feedback network; two passes so the tail wraps around the loop
  const wet = bus();
  {
    const lens = [1423, 1777, 1999, 2339, 2713, 3089, 3461, 3989];
    const lines = lens.map((l) => new Float32Array(l)), idx = new Array(8).fill(0), lp = new Float32Array(8);
    const g = lens.map((l) => Math.pow(10, -3 * l / (SR * 2.5)));
    const pre = [new Float32Array(1200), new Float32Array(1200)];
    const inHP = [biquad('hp', 190, 0.7), biquad('hp', 190, 0.7)], inLP = [biquad('lp', 6800, 0.6), biquad('lp', 6800, 0.6)];
    const s = new Float64Array(8);
    let pi = 0;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
      const il = inLP[0](inHP[0](send[0][i])), ir = inLP[1](inHP[1](send[1][i]));
      const dl = pre[0][pi], dr = pre[1][pi]; pre[0][pi] = il; pre[1][pi] = ir; pi = (pi + 1) % 1200;
      let sum = 0;
      for (let k = 0; k < 8; k++) { const v = lines[k][idx[k]]; lp[k] += (v - lp[k]) * 0.66; s[k] = lp[k] * g[k]; sum += s[k]; }
      const h = sum * 0.25; // Householder reflection
      for (let k = 0; k < 8; k++) { lines[k][idx[k]] = s[k] - h + (k % 2 ? dr : dl) * 0.5; idx[k] = (idx[k] + 1) % lens[k]; }
      if (pass === 1) { wet[0][i] = (s[0] - s[2] + s[4] - s[6]) * 0.55 + (s[1] + s[3]) * 0.12; wet[1][i] = (s[1] - s[3] + s[5] - s[7]) * 0.55 + (s[0] + s[2]) * 0.12; }
    }
  }

  // ============================================================ master
  const mix = bus();
  for (let c = 0; c < 2; c++) {
    const chain = [biquad('hp', 34, 0.54), biquad('hp', 34, 1.31), biquad('ls', 170, 0.7, -3.2), biquad('peak', 520, 0.8, -6.0), biquad('peak', 1700, 0.55, 2.4), biquad('hs', 2800, 0.7, 6.0), biquad('lp', 14500, 0.6)];
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
      let v = dry[c][i] + wet[c][i] * 0.9;
      for (const f of chain) v = f(v);
      if (pass === 1) mix[c][i] = v;
    }
    let mean = 0; for (let i = 0; i < N; i++) mean += mix[c][i]; mean /= N;
    for (let i = 0; i < N; i++) mix[c][i] -= mean;
  }
  // mono-safe bass: sum the lows to the centre
  {
    const lpL = biquad('lp', 140, 0.707), lpR = biquad('lp', 140, 0.707), lpL2 = biquad('lp', 140, 0.707), lpR2 = biquad('lp', 140, 0.707);
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
      const a = lpL2(lpL(mix[0][i])), b = lpR2(lpR(mix[1][i]));
      if (pass === 1) { const m = (a + b) * 0.5; mix[0][i] += m - a; mix[1][i] += m - b; }
    }
  }

  // ITU-R BS.1770 integrated loudness
  function loudness(buf) {
    const z = buf.map((ch) => {
      const s1 = [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585];
      const s2 = [1.0, -2.0, 1.0, -1.99004745483398, 0.99007225036621];
      const out = new Float64Array(N);
      let a = [0, 0, 0, 0], b = [0, 0, 0, 0];
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
        const x = ch[i];
        const y = s1[0] * x + s1[1] * a[0] + s1[2] * a[1] - s1[3] * a[2] - s1[4] * a[3];
        a = [x, a[0], y, a[2]];
        const w = s2[0] * y + s2[1] * b[0] + s2[2] * b[1] - s2[3] * b[2] - s2[4] * b[3];
        b = [y, b[0], w, b[2]];
        if (pass === 1) out[i] = w * w;
      }
      return out;
    });
    const blk = 19200, hop = 4800, e = [];
    for (let s = 0; s + blk <= N; s += hop) { let sum = 0; for (let c = 0; c < 2; c++) for (let i = s; i < s + blk; i++) sum += z[c][i]; e.push(sum / blk); }
    const L = (v) => -0.691 + 10 * Math.log10(v);
    let sel = e.filter((v) => L(v) > -70);
    const rel = L(sel.reduce((a, b) => a + b, 0) / sel.length) - 10;
    sel = sel.filter((v) => L(v) > rel);
    return L(sel.reduce((a, b) => a + b, 0) / sel.length);
  }

  // true peak by 4x polyphase interpolation
  const PH = [1, 2, 3].map((p) => {
    const h = new Float64Array(24);
    let sum = 0;
    for (let k = 0; k < 24; k++) { const x = k - 11 - p / 4, w = 0.5 + 0.5 * Math.cos(Math.PI * x / 12.5); h[k] = (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * w; sum += h[k]; }
    return h.map((v) => v / sum);
  });
  const truePeakAt = (ch, i) => {
    let m = Math.abs(ch[i]);
    for (const h of PH) { let v = 0; for (let k = 0; k < 24; k++) v += h[k] * ch[wrap(i + k - 11)]; m = Math.max(m, Math.abs(v)); }
    return m;
  };

  const CEIL = Math.pow(10, -1.45 / 20);
  let gain = Math.pow(10, (-14.0 - loudness(mix)) / 20);
  let out = null;
  for (let iter = 0; iter < 2; iter++) {
    const L = new Float32Array(N), R = new Float32Array(N);
    for (let i = 0; i < N; i++) { L[i] = mix[0][i] * gain; R[i] = mix[1][i] * gain; }
    // gain needed at each sample to stay under the ceiling
    const need = new Float32Array(N).fill(1);
    for (let i = 0; i < N; i++) {
      if (Math.max(Math.abs(L[i]), Math.abs(R[i]), Math.abs(L[wrap(i + 1)]), Math.abs(R[wrap(i + 1)])) < CEIL * 0.7) continue;
      const p = Math.max(truePeakAt(L, i), truePeakAt(R, i));
      if (p > CEIL) need[i] = CEIL / p;
    }
    // look-ahead: minimum over +-3 ms, then smoothed, with a 90 ms release
    const W = 144, held = new Float32Array(N).fill(1);
    for (let i = 0; i < N; i++) if (need[i] < 1) for (let k = -W; k <= W; k++) { const j = wrap(i + k); if (need[i] < held[j]) held[j] = need[i]; }
    const rel = Math.exp(-1 / (0.09 * SR));
    let g = 1;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { g = Math.min(held[i], 1 - (1 - g) * rel); if (pass === 1) need[i] = g; }
    let acc = 0; for (let k = -W; k < 0; k++) acc += need[wrap(k)];
    const half = W >> 1, sm = new Float32Array(N);
    let sum = 0; for (let k = -half; k <= half; k++) sum += need[wrap(k)];
    for (let i = 0; i < N; i++) { sm[i] = Math.min(sum / (2 * half + 1), held[i]); sum += need[wrap(i + half + 1)] - need[wrap(i - half)]; }
    for (let i = 0; i < N; i++) { L[i] *= sm[i]; R[i] *= sm[i]; }
    out = [L, R];
    const got = loudness(out);
    gain *= Math.pow(10, (-14.0 - got) / 20);
  }
  const result = { sampleRate: SR, left: out[0], right: out[1], lufs: loudness(out) };
  if (stems) result.stems = stemOut;
  return result;
}
