// ---------------------------------------------------------------- the soundtrack, synthesised from nothing
// 96 bpm in A major: one bar = 2.5 s, so every cut (0, 10, 15, 20, 25 s) and the drop (37.5 s) land on a downbeat.
// Pure arithmetic with seeded noise: no samples, no speech, the same 40 s every time. Runs in Node and in a worker too.
function SoundtrackFactory() {
  const SR = 48000, DUR = 40, N = SR * DUR;
  const BEAT = 0.625, BAR = 2.5, E8 = BEAT / 2, S16 = BEAT / 4;
  const TAU2 = Math.PI * 2;

  const prng = (seed) => { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const cl = (x, a, b) => Math.min(b, Math.max(a, x));
  const ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ---- RBJ biquads
  const biquad = (type, f, q = 0.707, gain = 0) => {
    const w = TAU2 * cl(f, 10, SR * 0.45) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, gain / 40);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
    else { const sq = 2 * Math.sqrt(A) * al, k = type === 'lowshelf' ? 1 : -1;
      b0 = A * ((A + 1) - k * (A - 1) * c + sq); b1 = 2 * k * A * ((A - 1) - k * (A + 1) * c); b2 = A * ((A + 1) - k * (A - 1) * c - sq);
      a0 = (A + 1) + k * (A - 1) * c + sq; a1 = -2 * k * ((A - 1) + k * (A + 1) * c); a2 = (A + 1) + k * (A - 1) * c - sq; }
    const o = { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0, x1: 0, x2: 0, y1: 0, y2: 0 };
    o.run = (x) => { const y = o.b0 * x + o.b1 * o.x1 + o.b2 * o.x2 - o.a1 * o.y1 - o.a2 * o.y2; o.x2 = o.x1; o.x1 = x; o.y2 = o.y1; o.y1 = y; return y; };
    return o;
  };

  const bus = () => [new Float64Array(N), new Float64Array(N)];
  const pan = (p) => { const a = (cl(p, -1, 1) + 1) * Math.PI / 4; return [Math.cos(a), Math.sin(a)]; };
  const add = (out, t0, mono, gain = 1, p = 0) => {
    const [gl, gr] = pan(p), i0 = Math.round(t0 * SR);
    for (let i = 0; i < mono.length; i++) {
      const j = i0 + i;
      if (j < 0 || j >= N) continue;
      out[0][j] += mono[i] * gl * gain; out[1][j] += mono[i] * gr * gain;
    }
  };
  const edge = (buf, att = 0.004, rel = 0.012) => {
    const a = Math.round(att * SR), r = Math.round(rel * SR);
    for (let i = 0; i < a && i < buf.length; i++) buf[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / a);
    for (let i = 0; i < r && i < buf.length; i++) buf[buf.length - 1 - i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / r);
    return buf;
  };

  // ---- instruments
  // marimba: rosewood bar partials 1 : 3.93 : 9.2, the upper ones dying very fast, plus a felt-mallet knock
  const marimba = (m, vel = 1, len = 1.1) => {
    const f = hz(m), n = Math.round(len * SR), b = new Float64Array(n), r = prng(m * 131 + 7);
    const d0 = 0.55 * Math.pow(220 / f, 0.35);
    const knock = biquad('lp', Math.min(2600, f * 5), 0.7);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      let v = Math.sin(TAU2 * f * t) * Math.exp(-t / d0);
      v += 0.30 * Math.sin(TAU2 * f * 3.93 * t) * Math.exp(-t / (d0 * 0.16)) * (f * 3.93 < 7000 ? 1 : 0);
      v += 0.08 * Math.sin(TAU2 * f * 9.2 * t) * Math.exp(-t / (d0 * 0.06)) * (f * 9.2 < 7000 ? 1 : 0);
      v += 0.16 * Math.sin(TAU2 * f * 0.5 * t) * Math.exp(-t / (d0 * 0.7));
      v += knock.run(r() * 2 - 1) * Math.exp(-t / 0.006) * 0.55;
      b[i] = v * vel;
    }
    return edge(b, 0.003, 0.05);
  };
  // kalimba: a clamped tine, its second mode near 5.9x, with a little buzz of the sound board
  const kalimba = (m, vel = 1, len = 1.4) => {
    const f = hz(m), n = Math.round(len * SR), b = new Float64Array(n), r = prng(m * 17 + 3);
    const click = biquad('bp', 2400, 0.8);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      let v = Math.sin(TAU2 * f * t + 0.35 * Math.sin(TAU2 * f * t) * Math.exp(-t / 0.08)) * Math.exp(-t / 0.5);
      v += 0.18 * Math.sin(TAU2 * f * 5.93 * t) * Math.exp(-t / 0.035) * (f * 5.93 < 8000 ? 1 : 0);
      v += 0.10 * Math.sin(TAU2 * f * 2.01 * t) * Math.exp(-t / 0.18);
      v += click.run(r() * 2 - 1) * Math.exp(-t / 0.004) * 0.5;
      b[i] = v * vel;
    }
    return edge(b, 0.003, 0.08);
  };
  // plucked string (Karplus-Strong), soft or bright, used for the nylon guitar and the pizzicato strings
  const pluck = (m, { vel = 1, len = 1.6, damp = 0.996, tone = 2600, pos = 0.23, seed = 1, body = true } = {}) => {
    const f = hz(m), n = Math.round(len * SR), b = new Float64Array(n);
    const period = SR / f, L = Math.floor(period - 0.5), frac = period - 0.5 - L;
    const line = new Float64Array(L + 2), r = prng(seed * 977 + m);
    const pre = biquad('lp', tone, 0.6);
    const exc = new Float64Array(L + 2);
    for (let i = 0; i < L + 2; i++) exc[i] = pre.run(r() * 2 - 1);
    const off = Math.max(1, Math.round(pos * L));
    for (let i = 0; i < L + 2; i++) line[i] = exc[i] - exc[(i + off) % (L + 2)];
    let mean = 0; for (const v of line) mean += v; mean /= line.length;
    for (let i = 0; i < line.length; i++) line[i] -= mean;
    let idx = 0, prev = 0, ap = 0, apx = 0, soft = 0;
    const C = (1 - frac) / (1 + frac);
    const wood = body ? biquad('peak', 190, 1.1, 4) : null;
    const top = biquad('lp', Math.min(5200, tone * 2), 0.6);
    for (let i = 0; i < n; i++) {
      const y = line[idx];
      soft += ((y + prev) * 0.5 - soft) * 0.82; prev = y;
      const lpv = soft * damp;
      const out = C * lpv + apx - C * ap; apx = lpv; ap = out;
      line[idx] = out;
      idx = (idx + 1) % L;
      let v = top.run(y);
      if (wood) v = wood.run(v);
      b[i] = v * vel * 1.5;
    }
    return edge(b, 0.003, 0.09);
  };
  const guitar = (m, vel = 1, len = 2.0) => pluck(m, { vel, len, damp: 0.9975, tone: Math.min(2200, Math.max(900, hz(m) * 7.5)), pos: 0.18, seed: 3 });
  const pizz = (m, vel = 1) => {
    const b = pluck(m, { vel, len: 0.55, damp: 0.988, tone: 1500, pos: 0.4, seed: 11 });
    for (let i = 0; i < b.length; i++) b[i] *= Math.exp(-i / SR / 0.16);
    return b;
  };
  // warm bowed strings: a few harmonics each, detuned players, slow bow
  const strings = (notes, len, vel = 1, bright = 1400) => {
    const n = Math.round(len * SR), b = new Float64Array(n);
    notes.forEach((m, k) => {
      for (let v = 0; v < 3; v++) {
        const f = hz(m) * (1 + (v - 1) * 0.0032), ph = (k * 1.7 + v * 2.9) % TAU2;
        for (let h = 1; h <= 9; h++) {
          if (f * h > Math.min(bright * 1.6, 1850)) break;
          const amp = (1 / h ** 1.35) * (1 / (1 + (f * h / bright) ** 4));
          for (let i = 0; i < n; i++) {
            const t = i / SR;
            b[i] += amp * Math.sin(TAU2 * f * h * t + ph * h + h * 0.0022 * f / 5.2 * Math.sin(TAU2 * 5.2 * t + v) * ss(0.2, 0.8, t));
          }
        }
      }
    });
    for (let i = 0; i < n; i++) b[i] *= vel / (notes.length * 2.2);
    return edge(b, Math.min(0.5, len * 0.35), Math.min(0.7, len * 0.4));
  };
  // glass bell: struck softly, low passed so that it chimes without piercing
  const bell = (m, vel = 1, len = 2.2) => {
    const f = hz(m), n = Math.round(len * SR), b = new Float64Array(n), lp = biquad('lp', 3000, 0.6);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      let v = Math.sin(TAU2 * f * t) * Math.exp(-t / 0.75) + 0.5 * Math.sin(TAU2 * f * 1.0045 * t) * Math.exp(-t / 0.6);
      v += 0.28 * Math.sin(TAU2 * f * 2.76 * t) * Math.exp(-t / 0.13);   // short, so no glass partial rings on
      v += 0.07 * Math.sin(TAU2 * f * 5.4 * t) * Math.exp(-t / 0.08);
      b[i] = lp.run(v) * vel * 0.7;
    }
    return edge(b, 0.009, 0.2);
  };
  // hand percussion
  const kick = (vel = 1) => {
    const n = Math.round(0.34 * SR), b = new Float64Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / SR; ph += TAU2 * (62 + 48 * Math.exp(-t / 0.028)) / SR; b[i] = Math.sin(ph) * Math.exp(-t / 0.09) * vel; }
    return edge(b, 0.005, 0.06);
  };
  const tom = (f, vel = 1, decay = 0.12, seed = 5) => {
    const n = Math.round(decay * 4 * SR), b = new Float64Array(n), r = prng(seed), lp = biquad('lp', f * 6, 0.7);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR; ph += TAU2 * f * (1 + 0.22 * Math.exp(-t / 0.018)) / SR;
      b[i] = (Math.sin(ph) * Math.exp(-t / decay) + 0.22 * Math.sin(ph * 1.59) * Math.exp(-t / (decay * 0.4)) + lp.run(r() * 2 - 1) * Math.exp(-t / 0.008) * 0.8) * vel;
    }
    return edge(b, 0.003, 0.03);
  };
  const shaker = (vel, seed) => {
    const n = Math.round(0.09 * SR), b = new Float64Array(n), r = prng(seed), hp = biquad('hp', 4200, 0.6), lp = biquad('lp', 9500, 0.6);
    for (let i = 0; i < n; i++) { const t = i / SR; b[i] = lp.run(hp.run(r() * 2 - 1)) * Math.min(1, t / 0.016) * Math.exp(-Math.max(0, t - 0.016) / 0.022) * vel; }
    return edge(b, 0.006, 0.02);
  };
  const woodblock = (f, vel) => {
    const n = Math.round(0.12 * SR), b = new Float64Array(n);
    for (let i = 0; i < n; i++) { const t = i / SR; b[i] = (Math.sin(TAU2 * f * t) + 0.4 * Math.sin(TAU2 * f * 2.37 * t) * Math.exp(-t / 0.01)) * Math.exp(-t / 0.022) * vel; }
    return edge(b, 0.003, 0.02);
  };

  // ---- foley
  const noise = (len, seed) => { const n = Math.round(len * SR), b = new Float64Array(n), r = prng(seed); for (let i = 0; i < n; i++) b[i] = r() * 2 - 1; return b; };
  const pink = (len, seed) => {
    const w = noise(len, seed);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < w.length; i++) { const x = w[i]; b0 = 0.99765 * b0 + x * 0.099046; b1 = 0.963 * b1 + x * 0.2965164; b2 = 0.57 * b2 + x * 1.0526913; w[i] = (b0 + b1 + b2 + x * 0.1848) * 0.22; }
    return w;
  };
  // air drawn along the blade, rising into the cut
  const whoosh = (len, peakAt, seed, vel = 1) => {
    const b = pink(len, seed);
    let lp = biquad('lp', 300, 0.7);
    const hp = biquad('hp', 160, 0.7);
    for (let i = 0; i < b.length; i++) {
      const t = i / SR;
      const env = t < peakAt ? Math.pow(t / peakAt, 2.2) : Math.exp(-(t - peakAt) / 0.11);
      if (i % 64 === 0) { const f = 280 + 1900 * env; const q = biquad('lp', f, 0.7); q.x1 = lp.x1; q.x2 = lp.x2; q.y1 = lp.y1; q.y2 = lp.y2; lp = q; }
      b[i] = hp.run(lp.run(b[i])) * env * vel * 2.2;
    }
    return edge(b, 0.006, 0.05);
  };
  // flesh parting: small wet bubbles, each a quick upward chirp, over a soft squelch
  const wet = (seed, vel = 1, len = 0.75) => {
    const n = Math.round(len * SR), b = new Float64Array(n), r = prng(seed);
    for (let g = 0; g < 46; g++) {
      const t0 = Math.pow(r(), 1.7) * (len - 0.1), f = 260 + 900 * r() * r(), d = 0.008 + 0.02 * r(), a = (0.25 + 0.75 * r()) * Math.exp(-t0 / 0.28);
      const i0 = Math.round(t0 * SR), m = Math.round(d * 4 * SR);
      let ph = 0;
      for (let i = 0; i < m && i0 + i < n; i++) { const t = i / SR; ph += TAU2 * f * (1 + 0.9 * t / (d * 4)) / SR; b[i0 + i] += Math.sin(ph) * Math.min(1, t / 0.003) * Math.exp(-t / d) * a * 0.34; }
    }
    const nz = noise(len, seed + 1), lp = biquad('lp', 1500, 0.8), hp = biquad('hp', 220, 0.7);
    for (let i = 0; i < n; i++) { const t = i / SR; b[i] = (b[i] + hp.run(lp.run(nz[i])) * 0.5 * Math.exp(-t / 0.12) * (0.6 + 0.4 * Math.sin(TAU2 * 23 * t))) * vel; }
    return edge(b, 0.005, 0.1);
  };
  // the edge meeting the board
  const tock = (vel = 1) => {
    const n = Math.round(0.3 * SR), b = new Float64Array(n), r = prng(41), lp = biquad('lp', 900, 0.7);
    for (let i = 0; i < n; i++) { const t = i / SR; b[i] = (0.8 * Math.sin(TAU2 * 168 * t) * Math.exp(-t / 0.045) + 0.45 * Math.sin(TAU2 * 392 * t) * Math.exp(-t / 0.022) + lp.run(r() * 2 - 1) * Math.exp(-t / 0.01) * 0.8) * vel; }
    return edge(b, 0.004, 0.05);
  };
  // a bird: a few short gliding whistles (never a held tone)
  const chirp = (seed, vel = 1) => {
    const r = prng(seed), parts = 2 + Math.floor(r() * 3), n = Math.round((parts * 0.11 + 0.1) * SR), b = new Float64Array(n);
    const base = 1700 + 1500 * r();
    for (let p = 0; p < parts; p++) {
      const t0 = p * 0.1 + r() * 0.02, d = 0.045 + 0.04 * r(), f0 = base * (0.85 + 0.3 * r()), f1 = f0 * (r() < 0.5 ? 1.35 : 0.72);
      const i0 = Math.round(t0 * SR), m = Math.round(d * SR);
      let ph = 0;
      for (let i = 0; i < m && i0 + i < n; i++) { const u = i / m; ph += TAU2 * (f0 + (f1 - f0) * u + 90 * Math.sin(TAU2 * 31 * u * d)) / SR; b[i0 + i] += Math.sin(ph) * Math.pow(Math.sin(Math.PI * u), 1.6) * vel; }
    }
    return b;
  };
  // the drop: the bubble it traps rings once, its pitch climbing as it shrinks
  const plip = (f0, f1, vel = 1, decay = 0.14) => {
    const n = Math.round((decay * 5) * SR), b = new Float64Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR, f = f1 + (f0 - f1) * Math.exp(-t / 0.035);
      ph += TAU2 * f / SR;
      b[i] = (Math.sin(ph) + 0.12 * Math.sin(2 * ph) * Math.exp(-t / 0.03)) * Math.min(1, t / 0.006) * Math.exp(-t / decay) * vel;
    }
    return edge(b, 0.004, 0.05);
  };
  // long beds with slow shapes
  const bed = (t0, t1, seed, { lo = 150, hi = 1200, mod = 0.25, rate = 0.4, vel = 1, fade = 1.0, pinkish = true } = {}) => {
    const len = t1 - t0, b = pinkish ? pink(len, seed) : noise(len, seed);
    const hp = biquad('hp', lo, 0.6), lp = biquad('lp', hi, 0.6), lp2 = biquad('lp', hi * 1.3, 0.6);
    for (let i = 0; i < b.length; i++) {
      const t = i / SR;
      const sw = 1 - mod + mod * (0.5 + 0.5 * Math.sin(TAU2 * rate * t + seed)) ** 2 * 2;
      b[i] = lp2.run(lp.run(hp.run(b[i]))) * sw * ss(0, fade, t) * ss(len, len - fade, t) * vel;
    }
    return b;
  };

  // ---- harmony: one chord per bar
  const CH = {
    A: { bass: 45, tones: [57, 61, 64, 69] }, Aadd9: { bass: 45, tones: [57, 59, 64, 69] }, Es: { bass: 44, tones: [56, 59, 64, 68] },
    E: { bass: 40, tones: [56, 59, 64, 68] }, Fm: { bass: 42, tones: [57, 61, 64, 66] }, D: { bass: 38, tones: [57, 62, 66, 69] },
    Dmaj7: { bass: 38, tones: [57, 61, 66, 69] }, Bm: { bass: 47, tones: [57, 59, 62, 66] }, Cm: { bass: 49, tones: [56, 59, 64, 68] },
    Esus: { bass: 40, tones: [57, 59, 64, 69] },
  };
  //            0     1     2     3        4     5        6    7       8    9     10    11       12   13    14      15
  const PROG = ['A', 'Es', 'Fm', 'Dmaj7', 'Fm', 'Dmaj7', 'E', 'Aadd9', 'D', 'Bm', 'Cm', 'Dmaj7', 'A', 'E', 'Esus', 'A'];

  function compose() {
    const music = bus(), perc = bus(), fx = bus(), amb = bus(), low = bus(), send = bus();
    const both = (dry, t, buf, g, p, s) => { add(dry, t, buf, g, p); add(send, t, buf, g * s, p); };
    const cache = new Map();
    const memo = (key, make) => { let v = cache.get(key); if (!v) { v = make(); cache.set(key, v); } return v; };
    const mar = (m, v) => memo(`m${m}_${v}`, () => marimba(m, v));
    const kal = (m, v) => memo(`k${m}_${v}`, () => kalimba(m, v));
    const gtr = (m, v) => memo(`g${m}_${v}`, () => guitar(m, v));
    const pz = (m, v) => memo(`p${m}_${v}`, () => pizz(m, v));
    const r = prng(96);
    const human = () => (r() - 0.5) * 0.008;

    // the kalimba tune, in eighths; null = rest. Two bars to a phrase, in A major pentatonic.
    const TUNE_A = [76, null, 81, 78, null, 76, 73, null, 71, null, 76, null, 73, 71, null, null];
    const TUNE_B = [78, null, 81, 83, null, 81, 78, 76, 73, null, 76, 78, null, 76, null, null];
    const TUNE_C = [81, 83, 85, null, 83, null, 81, 78, 81, null, 76, null, 78, 81, null, null];

    for (let bar = 0; bar < 15; bar++) {
      const t0 = bar * BAR, c = CH[PROG[bar]], T = c.tones;
      // how full each stretch plays
      const world = bar >= 2 && bar <= 3 ? 'kiwi' : bar >= 4 && bar <= 5 ? 'dragon' : bar >= 6 && bar <= 7 ? 'melon' : bar >= 8 && bar <= 9 ? 'orange' : bar >= 10 && bar <= 11 ? 'pom' : bar >= 12 ? 'finale' : 'hook';
      const full = world === 'hook' || world === 'finale';

      // marimba: rolling eighths, the heart of the piece
      const shapes = [[0, 2, 1, 3, 2, 1, 3, 2], [3, 1, 2, 0, 3, 2, 1, 2], [0, 1, 2, 3, 2, 3, 1, 2]];
      const shape = shapes[bar % 3];
      for (let i = 0; i < 8; i++) {
        if (world === 'dragon' && i % 2 === 1 && i !== 7) continue;
        if (world === 'orange' && (i === 1 || i === 5)) continue;
        if (world === 'pom' && i % 4 === 2) continue;
        const m = T[shape[i]] + 12;
        const v = (i === 0 ? 1.0 : i % 2 ? 0.62 : 0.8) * (world === 'dragon' ? 0.8 : world === 'pom' ? 0.75 : 1);
        both(music, t0 + i * E8 + human(), mar(m, Math.round(v * 20) / 20), full ? 0.17 : 0.13, -0.28 + 0.1 * shape[i], 0.22);
      }
      if (full) for (const i of [3, 11, 13]) both(music, t0 + i * S16 + human(), mar(T[(i + bar) % 4] + 24, 0.4), 0.09, 0.35, 0.3);

      // kalimba tune
      const tune = world === 'finale' ? TUNE_C : (bar % 4 < 2 ? TUNE_A : TUNE_B);
      if (world !== 'orange' || bar === 9) {
        for (let i = 0; i < 8; i++) {
          const m = tune[(bar % 2) * 8 + i];
          if (m == null) continue;
          both(music, t0 + i * E8 + human(), kal(m, 0.8), world === 'pom' ? 0.07 : full ? 0.13 : 0.1, 0.3, 0.35);
        }
      }

      // nylon guitar: bass note then a soft brushed chord
      if (world !== 'pom') {
        both(music, t0 + human(), gtr(c.bass + 12, 0.9), 0.15, -0.15, 0.12);
        both(music, t0 + 2 * BEAT + human(), gtr(c.bass + 19, 0.7), 0.11, -0.15, 0.12);
        for (const [beat, g] of [[1.5, 0.075], [3, 0.09], [3.5, 0.055]]) {
          T.slice(0, 3).forEach((m, k) => both(music, t0 + beat * BEAT + k * 0.014, gtr(m, 0.7), g, 0.18 - k * 0.08, 0.2));
        }
      }
      // pizzicato strings: bass on the beat, answers off it
      add(low, t0, pz(c.bass + 12, 1), 0.2);
      add(low, t0 + 2 * BEAT, pz(c.bass + (bar % 2 ? 19 : 12), 0.8), 0.17);
      if (full || world === 'kiwi' || world === 'melon') {
        for (const beat of [1, 3]) T.slice(1, 4).forEach((m, k) => both(music, t0 + beat * BEAT + k * 0.004, pz(m, 0.8), 0.07, 0.45 - k * 0.1, 0.28));
        if (bar % 2) both(music, t0 + 3.5 * BEAT, pz(T[3] + 7, 0.7), 0.08, 0.4, 0.3);
      }

      // hand percussion
      const quietDrums = world === 'orange' || world === 'pom';
      if (world !== 'melon') {
        add(perc, t0, kick(0.9), full ? 0.27 : 0.21);
        add(perc, t0 + 2 * BEAT, kick(0.7), full ? 0.23 : 0.17);
        if (bar % 4 === 3) add(perc, t0 + 3.5 * BEAT, kick(0.5), 0.12);
      }
      for (let i = 0; i < 16; i++) {
        const accent = i % 4 === 2 ? 1 : i % 2 === 0 ? 0.55 : 0.3;
        if (quietDrums && i % 2 === 1) continue;
        add(perc, t0 + i * S16 + human() * 0.5, shaker(accent, bar * 31 + i), (quietDrums ? 0.05 : 0.07), 0.38);
      }
      if (!quietDrums) {
        add(perc, t0 + BEAT, tom(330, 0.6, 0.06, bar + 1), 0.11, -0.35);
        add(perc, t0 + 3 * BEAT, tom(330, 0.65, 0.06, bar + 2), 0.12, -0.35);
        add(perc, t0 + 2.75 * BEAT, tom(247, 0.5, 0.08, bar + 3), 0.1, -0.45);
        add(perc, t0 + 3.5 * BEAT, woodblock(920, 0.5), 0.07, 0.5);
      }
    }

    // ---- world colours
    // kiwi: birdsong and a soft waterfall
    add(amb, 2.6, bed(0, 7.2, 21, { lo: 260, hi: 1700, mod: 0.12, rate: 0.7, fade: 1.2 }), 0.16, -0.25);
    add(amb, 2.7, bed(0, 7.0, 22, { lo: 320, hi: 1500, mod: 0.15, rate: 0.55, fade: 1.2 }), 0.14, 0.3);
    for (const [t, s, p, v] of [[3.3, 101, -0.6, 0.8], [4.15, 102, 0.55, 0.65], [5.2, 103, -0.25, 0.9], [5.95, 104, 0.7, 0.6], [6.8, 105, -0.7, 0.75], [7.55, 106, 0.2, 0.9], [8.15, 107, -0.45, 0.8], [8.75, 108, 0.5, 0.7]]) both(amb, t, chirp(s, v), 0.045, p, 0.5);
    // the macaw calls once as the lens reaches it
    both(amb, 8.0, chirp(131, 1), 0.055, 0.15, 0.55);
    // dragonfruit: gentle waves at dusk
    add(amb, 10.7, bed(0, 4.4, 31, { lo: 110, hi: 900, mod: 0.75, rate: 0.42, fade: 0.8 }), 0.34, -0.4);
    add(amb, 10.9, bed(0, 4.3, 33, { lo: 130, hi: 1100, mod: 0.75, rate: 0.37, fade: 0.8 }), 0.3, 0.45);
    // watermelon: desert wind and a slow drum
    add(amb, 15.2, bed(0, 4.9, 41, { lo: 240, hi: 780, mod: 0.6, rate: 0.31, fade: 0.9 }), 0.3, -0.35);
    add(amb, 15.4, bed(0, 4.7, 43, { lo: 380, hi: 1050, mod: 0.65, rate: 0.23, fade: 0.9 }), 0.2, 0.4);
    for (let t = 15.0; t < 20 - 0.01; t += BEAT * 2) { add(perc, t, tom(86, 1, 0.24, 61), 0.3); add(perc, t + BEAT * 1.5, tom(104, 0.5, 0.16, 62), 0.16, 0.2); }
    // blood orange: warm low strings
    both(music, 19.9, strings([50, 57, 62, 66], 2.85, 1, 1300), 0.24, -0.2, 0.3);
    both(music, 22.45, strings([47, 54, 59, 62], 2.8, 1, 1300), 0.23, 0.2, 0.3);
    // pomegranate: glassy bells
    const BELLS = [[26.25, 80], [26.9, 76], [27.5, 83], [27.8125, 80], [28.4375, 78], [28.75, 81], [29.375, 85]];
    BELLS.forEach(([t, m], i) => both(fx, t, bell(m, 0.9), 0.065, i % 2 ? 0.45 : -0.45, 0.6));
    for (const [k, m] of [68, 73, 76].entries()) both(fx, 25.0 + k * 0.05, bell(m, 0.8), 0.06, -0.3 + 0.3 * k, 0.5);
    both(music, 25.0, strings([49, 56, 64], 2.7, 0.7, 1100), 0.16, 0, 0.35);
    both(music, 27.4, strings([50, 57, 66], 2.7, 0.7, 1100), 0.16, 0, 0.35);
    // the finale opens out
    both(music, 29.9, strings([57, 61, 64, 69], 2.8, 1, 1800), 0.2, -0.25, 0.35);
    both(music, 32.4, strings([56, 59, 64, 68], 2.8, 1, 1800), 0.18, 0.25, 0.35);
    both(music, 34.9, strings([57, 59, 64, 69], 2.5, 1, 1500), 0.14, 0, 0.35);

    // ---- the cuts
    const CUTS = [[0, 2.5], [10.0, 11.0], [15.0, 15.9], [20.0, 20.8], [25.0, 25.95]];
    CUTS.forEach(([t, board], i) => {
      if (t > 0) both(fx, t - 0.42, whoosh(0.85, 0.42, 200 + i, 1), 0.2, 0, 0.2);
      else both(fx, 0, whoosh(0.5, 0.035, 200, 1), 0.2, 0, 0.2);
      both(fx, t + 0.01, wet(300 + i * 7, 1), 0.2, i % 2 ? 0.2 : -0.2, 0.2);
      both(fx, board, tock(0.8), 0.14, 0, 0.12);
      // a bright mallet flourish on each new world
      const c = CH[PROG[Math.round(t / BAR)]];
      c.tones.forEach((m, k) => both(music, t + k * 0.028, mar(m + 12, 0.85), 0.09, -0.4 + 0.27 * k, 0.4));
      add(perc, t, kick(1), 0.1);
    });
    // later drips from the open kiwi, and the juice of the later cuts
    for (const [t, f] of [[0.62, 760], [1.18, 920], [1.9, 680], [10.9, 840], [16.1, 700], [21.2, 880], [26.1, 760]]) both(fx, t, plip(f * 0.7, f, 0.5, 0.05), 0.07, (t * 7) % 1 - 0.5, 0.4);
    // the knife laid down beside the fruit
    both(fx, 28.9, tock(0.5), 0.08, -0.15, 0.2);

    // ---- bar 15: a breath, then one drop and the last chord
    for (let k = 0; k < 4; k++) both(music, 36.25 + k * E8, mar([64, 68, 71, 76][k] + 12, 0.55 + k * 0.05), 0.09, -0.3 + 0.2 * k, 0.45);
    both(fx, 37.5, plip(520, 1060, 1, 0.16), 0.4, 0, 0.5);
    both(fx, 37.66, plip(900, 1580, 0.5, 0.07), 0.1, 0.2, 0.6);
    both(fx, 38.12, plip(700, 1240, 0.4, 0.08), 0.07, -0.25, 0.6);
    add(low, 37.5, pz(57, 1), 0.2);
    [45, 52, 57, 61, 64, 69].forEach((m, k) => both(music, 37.56 + k * 0.045, pluck(m, { vel: 0.85, len: 2.4, damp: 0.9972, tone: 900, pos: 0.18, seed: 3 }), 0.13, -0.35 + 0.14 * k, 0.3));
    [69, 73, 76, 81].forEach((m, k) => both(music, 37.58 + k * 0.07, mar(m, 0.7), 0.1, -0.3 + 0.2 * k, 0.5));
    both(music, 37.7, kal(81, 0.6), 0.07, 0.35, 0.35);
    both(music, 37.45, strings([57, 64, 69, 73], 2.55, 0.9, 1600), 0.17, 0, 0.45);
    return { music, perc, fx, amb, low, send };
  }

  // ---- a small room: parallel combs and series allpasses, different lengths left and right
  function reverb(send) {
    const out = bus();
    for (let ch = 0; ch < 2; ch++) {
      const combs = [1557, 1617, 1491, 1422, 1277, 1356].map((d) => ({ buf: new Float64Array(d + ch * 31), i: 0, lp: 0 }));
      const alls = [225, 556, 441].map((d) => ({ buf: new Float64Array(d + ch * 13), i: 0 }));
      const pre = new Float64Array(Math.round(0.013 * SR) + ch * 90);
      let pi = 0;
      const hp = biquad('hp', 240, 0.7), lp = biquad('lp', 3400, 0.7);
      const src = send[ch], dst = out[ch];
      for (let n = 0; n < N; n++) {
        const x = pre[pi]; pre[pi] = lp.run(hp.run(src[n])); pi = (pi + 1) % pre.length;
        let s = 0;
        for (const c of combs) {
          const y = c.buf[c.i];
          c.lp = y * 0.62 + c.lp * 0.38;
          c.buf[c.i] = x + c.lp * 0.8;
          c.i = (c.i + 1) % c.buf.length;
          s += y;
        }
        s /= combs.length;
        for (const a of alls) {
          const y = a.buf[a.i], v = s + y * 0.55;
          a.buf[a.i] = v; a.i = (a.i + 1) % a.buf.length;
          s = y - v * 0.55;
        }
        dst[n] = s * 2.4;
      }
    }
    return out;
  }

  // ---- ITU-R BS.1770 integrated loudness
  function loudness(L, R) {
    const k = (x) => {
      const s1 = { b: [1.53512485958697, -2.69169618940638, 1.19839281085285], a: [-1.69065929318241, 0.73248077421585] };
      const s2 = { b: [1.0, -2.0, 1.0], a: [-1.99004745483398, 0.99007225036621] };
      let y = x;
      for (const s of [s1, s2]) {
        const o = new Float64Array(y.length);
        let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
        for (let i = 0; i < y.length; i++) { const v = s.b[0] * y[i] + s.b[1] * x1 + s.b[2] * x2 - s.a[0] * y1 - s.a[1] * y2; x2 = x1; x1 = y[i]; y2 = y1; y1 = v; o[i] = v; }
        y = o;
      }
      return y;
    };
    const a = k(L), b = k(R), block = Math.round(0.4 * SR), hop = Math.round(0.1 * SR), z = [];
    for (let s = 0; s + block <= a.length; s += hop) { let e = 0; for (let i = s; i < s + block; i++) e += a[i] * a[i] + b[i] * b[i]; z.push(e / block); }
    const lk = (e) => -0.691 + 10 * Math.log10(e + 1e-20);
    let g = z.filter((e) => lk(e) > -70);
    const rel = lk(g.reduce((p, q) => p + q, 0) / g.length) - 10;
    g = g.filter((e) => lk(e) > rel);
    return lk(g.reduce((p, q) => p + q, 0) / g.length);
  }

  // 4x oversampled peak, to keep the true peak under the ceiling
  const FIR = (() => {
    const taps = [];
    for (let p = 1; p < 4; p++) {
      const h = [];
      for (let k = -11; k <= 12; k++) { const x = k - p / 4; h.push((Math.sin(Math.PI * x) / (Math.PI * x)) * (0.54 + 0.46 * Math.cos(Math.PI * x / 12.5))); }
      const s = h.reduce((a, b) => a + b, 0);
      taps.push(h.map((v) => v / s));
    }
    return taps;
  })();
  function peakEnv(L, R) {
    const e = new Float64Array(L.length);
    for (let i = 0; i < L.length; i++) {
      let m = Math.max(Math.abs(L[i]), Math.abs(R[i]));
      if (m > 0.3 && i > 11 && i < L.length - 13) {
        for (const h of FIR) { let a = 0, b = 0; for (let k = -11; k <= 12; k++) { a += L[i + k] * h[k + 11]; b += R[i + k] * h[k + 11]; } m = Math.max(m, Math.abs(a), Math.abs(b)); }
      }
      e[i] = m;
    }
    return e;
  }
  function limit(L, R, ceil) {
    const env = peakEnv(L, R), look = Math.round(0.004 * SR), rel = Math.exp(-1 / (0.12 * SR));
    const need = new Float64Array(L.length);
    for (let i = 0; i < L.length; i++) need[i] = env[i] > ceil ? ceil / env[i] : 1;
    // hold the minimum over the lookahead, then smooth
    const held = new Float64Array(L.length), q = [];
    let head = 0;
    for (let i = L.length - 1; i >= 0; i--) {
      while (q.length > head && need[q[q.length - 1]] >= need[i]) q.pop();
      q.push(i);
      while (q[head] > i + look) head++;
      held[i] = need[q[head]];
    }
    let g = 1, avg = 0;
    const win = new Float64Array(look);
    for (let i = 0; i < look; i++) win[i] = 1;
    avg = look;
    for (let i = 0; i < L.length; i++) {
      g = held[i] < g ? held[i] : 1 - (1 - g) * rel;
      if (g > held[i]) g = held[i];
      const w = i % look; avg += g - win[w]; win[w] = g;
      const gs = Math.min(avg / look, need[i]);
      L[i] *= gs; R[i] *= gs;
    }
  }

  function render() {
    const mix = compose();
    const room = reverb(mix.send);
    const L = new Float64Array(N), R = new Float64Array(N), out = [L, R];
    for (let ch = 0; ch < 2; ch++) {
      const o = out[ch];
      // everything that is not bass is high-passed, so the low end stays clean
      const hm = biquad('hp', 130, 0.707), hp = biquad('hp', 180, 0.707), ha = biquad('hp', 110, 0.707), hf = biquad('hp', 90, 0.707);
      const hl = biquad('hp', 52, 0.707);
      for (let i = 0; i < N; i++) o[i] = hm.run(mix.music[ch][i]) * 1.0 + hp.run(mix.perc[ch][i]) * 0.2 + mix.perc[ch][i] * 0.8 + ha.run(mix.amb[ch][i]) + hf.run(mix.fx[ch][i]) + hl.run(mix.low[ch][i]) * 1.5 + room[ch][i] * 0.8;
      // gentle master tone: tuck the boom, soften the 3 kHz edge, a little air
      const chain = [biquad('hp', 34, 0.707), biquad('hp', 34, 0.707), biquad('lowshelf', 150, 0.7, 2.0), biquad('peak', 620, 0.7, -2.5), biquad('highshelf', 2200, 0.6, 7.0), biquad('highshelf', 6500, 0.7, 1.5), biquad('lp', 15500, 0.707)];
      for (const f of chain) for (let i = 0; i < N; i++) o[i] = f.run(o[i]);
    }
    // soft ends
    const fin = Math.round(0.004 * SR), fout = Math.round(0.45 * SR);
    for (const o of out) {
      for (let i = 0; i < fin; i++) o[i] *= i / fin;
      for (let i = 0; i < fout; i++) o[N - 1 - i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / fout);
    }
    // to -14 LUFS with a true peak under -1.5 dBTP (room for the AAC encoder)
    const ceil = Math.pow(10, -1.7 / 20);
    for (let pass = 0; pass < 3; pass++) {
      const g = Math.pow(10, (-14.0 - loudness(L, R)) / 20);
      for (let i = 0; i < N; i++) { L[i] *= g; R[i] *= g; }
      limit(L, R, ceil);
    }
    return { sampleRate: SR, left: Float32Array.from(L), right: Float32Array.from(R), lufs: loudness(L, R) };
  }
  // one cut on its own (for cutting fruit by hand): whoosh, the flesh parting, the edge meeting the board
  function foley() {
    const n = Math.round(2.2 * SR), L = new Float64Array(n), R = new Float64Array(n);
    const lay = (t0, buf, g) => { const i0 = Math.round(t0 * SR); for (let i = 0; i < buf.length && i0 + i < n; i++) { L[i0 + i] += buf[i] * g; R[i0 + i] += buf[i] * g; } };
    lay(0, whoosh(0.85, 0.42, 201, 1), 0.5);
    lay(0.43, wet(307, 1), 0.55);
    lay(1.07, tock(0.8), 0.4);
    return { sampleRate: SR, left: Float32Array.from(L), right: Float32Array.from(R) };
  }
  return { render, foley, SR, DUR };
}
const Soundtrack = SoundtrackFactory();
