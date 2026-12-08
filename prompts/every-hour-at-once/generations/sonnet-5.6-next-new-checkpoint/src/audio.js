// The score, synthesised sample by sample: one theme in D major, re-orchestrated for every hour,
// with a light layer of city sound. Deterministic (seeded noise only), no samples, no speech.
// The 100 seconds are a circle: every note, tail and filter wraps, so the loop has no seam.
//
// Time: the 24 hours are 24 bars of 4 beats (0.9375 s a beat, 64 bpm) from t = 6 s, the same
// grid as the camera. The 10 s over the top of the disc are two slower bars (48 bpm).

export const SR = 48000;
export const DUR = 100;
const N = SR * DUR;
const TAU = Math.PI * 2;
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const wrap = (i) => { i %= N; return i < 0 ? i + N : i; };

function makeBus() { return { L: new Float32Array(N), R: new Float32Array(N), sL: new Float32Array(N), sR: new Float32Array(N) }; }

// mix a mono voice into the bus at time t with pan (-1..1) and reverb send
function place(bus, t, buf, gain, pan, send) {
  const i0 = Math.round(t * SR);
  const a = ((pan + 1) * Math.PI) / 4;
  const gl = Math.cos(a) * gain * Math.SQRT2 * 0.707, gr = Math.sin(a) * gain * Math.SQRT2 * 0.707;
  for (let i = 0, j = wrap(i0); i < buf.length; i++, j++) {
    if (j >= N) j = 0;
    const v = buf[i];
    bus.L[j] += v * gl; bus.R[j] += v * gr;
    bus.sL[j] += v * gl * send; bus.sR[j] += v * gr * send;
  }
}

// a decaying sinusoid added into buf (recursive oscillator, so partials are cheap)
function partial(buf, f, amp, tau, phase = 0, start = 0) {
  if (f > SR * 0.45 || amp < 1e-5) return;
  const w = (TAU * f) / SR;
  const k = 2 * Math.cos(w);
  let y1 = Math.sin(phase - w), y2 = Math.sin(phase - 2 * w);
  const d = Math.exp(-1 / (tau * SR));
  let e = amp;
  for (let i = start; i < buf.length; i++) {
    const y = k * y1 - y2;
    y2 = y1; y1 = y;
    buf[i] += y * e;
    e *= d;
    if (e < 2e-5) break;
  }
}

// raised-cosine attack and release, so nothing ever clicks
function shape(buf, attack, releaseAt, release) {
  const na = Math.max(1, Math.round(attack * SR));
  for (let i = 0; i < na && i < buf.length; i++) buf[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / na);
  const r0 = Math.round(releaseAt * SR), nr = Math.max(1, Math.round(release * SR));
  for (let i = Math.max(0, r0); i < buf.length; i++) {
    const x = (i - r0) / nr;
    buf[i] *= x >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * x);
  }
  const tail = Math.min(buf.length, 240);
  for (let i = 0; i < tail; i++) buf[buf.length - 1 - i] *= i / tail;
  return buf;
}

// ------------------------------------------------------------------ instruments
function piano(bus, t, midi, dur, vel, pan = 0, send = 0.34) {
  const f = hz(midi);
  const tau = Math.min(3.4, Math.max(0.55, 2.3 * Math.sqrt(220 / f)));
  const buf = new Float32Array(Math.round((dur + 0.7) * SR));
  for (let n = 1; n <= 9; n++) {
    const fn = f * n * Math.sqrt(1 + 0.00032 * n * n);
    const a = Math.pow(n, -1.38) * Math.exp(-fn / (2300 + 2300 * vel)) * (n === 1 ? 1.2 : 1);
    partial(buf, fn, a * (fn > 1900 ? 0.75 : 1), Math.min(tau / (1 + 0.62 * (n - 1)), fn > 1900 ? 0.13 : 9), (n * n) % 3);
  }
  shape(buf, 0.007, dur, 0.55);
  place(bus, t, buf, vel * 0.27, pan, send);
  // the felt touching the string
  noiseHit(bus, t, vel * 0.011, 1800, 6500, 0.035, 0.007, pan, midi * 131 + Math.round(t * 100), 0.3, 0.0045);
}

// yangqin: struck strings, bright for a moment; long notes are rolled as a player would
function yangqin(bus, t, midi, dur, vel, pan = 0.22, send = 0.4) {
  const f = hz(midi);
  const strikes = dur > 0.8 ? Math.min(14, Math.floor((dur - 0.1) / 0.1171875)) : 1;
  const buf = new Float32Array(Math.round((dur + 0.8) * SR));
  for (let s = 0; s < strikes; s++) {
    const v = s === 0 ? 1 : 0.34 + 0.12 * Math.sin(s * 2.1);
    const i0 = Math.round(s * 0.1171875 * SR);
    const one = new Float32Array(Math.min(buf.length - i0, Math.round(0.9 * SR)));
    [[1, 1, 0.62], [2, 0.5, 0.36], [3, 0.26, 0.22], [4, 0.13, 0.14], [5, 0.07, 0.1]].forEach(([n, a, tau]) => {
      const fn = f * n * (1 + 0.0001 * n * n);
      // above 2 kHz a rolled string would hang as a steady whistle: only the first strike keeps it, and softly
      if (fn > 1900) { if (s === 0 && fn < 4200) partial(one, fn, a * 0.45, Math.min(tau, 0.1), n); }
      else partial(one, fn, a * v, tau, n);
    });
    shape(one, 0.004, 0.8, 0.1);
    for (let i = 0; i < one.length; i++) buf[i0 + i] += one[i];
  }
  place(bus, t, buf, vel * 0.17, pan, send);
  // bamboo on metal
  noiseHit(bus, t, vel * 0.017, 3000, 9000, 0.028, 0.005, pan, midi * 151 + Math.round(t * 100), 0.35, 0.0045);
}

// pipa: a plucked string (Karplus-Strong) with a soft pick
function pipa(bus, t, midi, dur, vel, pan = -0.24, send = 0.3, seed = 1) {
  const f = hz(midi);
  const period = SR / f;
  const L = Math.ceil(period) + 2;
  const line = new Float32Array(L);
  const r = rng(seed * 977 + midi);
  let lp = 0;
  for (let i = 0; i < L; i++) {
    lp += 0.38 * (r() * 2 - 1 - lp);
    const tri = Math.abs(((i / period) * 1) % 1 - 0.28);
    line[i] = lp * 0.55 + (0.5 - tri) * 0.9;
  }
  let mean = 0;
  for (let i = 0; i < L; i++) mean += line[i];
  for (let i = 0; i < L; i++) line[i] -= mean / L;
  const n = Math.round((Math.min(dur, 1.6) + 0.25) * SR);
  const buf = new Float32Array(n);
  const loss = Math.pow(10, -3 / (1.35 * f));
  let w = 0, prev = 0;
  for (let i = 0; i < n; i++) {
    let rp = w - period; while (rp < 0) rp += L;
    const i0 = Math.floor(rp), fr = rp - i0;
    const x = line[i0 % L] * (1 - fr) + line[(i0 + 1) % L] * fr;
    const y = (x * 0.62 + prev * 0.38) * loss;
    prev = x;
    line[w] = y;
    w = (w + 1) % L;
    buf[i] = x;
  }
  // round the top off
  let s1 = 0, s2 = 0;
  const c = 1 - Math.exp((-TAU * 4300) / SR);
  for (let i = 0; i < n; i++) { s1 += c * (buf[i] - s1); s2 += c * (s1 - s2); buf[i] = s2; }
  shape(buf, 0.008, Math.min(dur, 1.6), 0.22);
  place(bus, t, buf, vel * 0.3, pan, send);
  noiseHit(bus, t, vel * 0.014, 2400, 7600, 0.026, 0.005, pan, midi * 171 + Math.round(t * 100), 0.3, 0.0045);
}

// erhu: bowed, sliding into the note, vibrato that blooms; kept dark
function erhu(bus, t, midi, dur, vel, pan = -0.12, send = 0.46, from = null) {
  const f1 = hz(midi), f0 = from === null ? f1 * 0.985 : hz(from);
  const n = Math.round((dur + 0.28) * SR);
  const buf = new Float32Array(n);
  const amps = [1, 0.46, 0.3, 0.14, 0.08, 0.04];
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const s = i / SR;
    const glide = Math.min(1, s / 0.11);
    const bloom = Math.min(1, Math.max(0, (s - 0.18) / 0.35));
    const f = (f0 + (f1 - f0) * (0.5 - 0.5 * Math.cos(Math.PI * glide))) * (1 + 0.0058 * bloom * Math.sin(TAU * 5.4 * s));
    ph += (TAU * f) / SR;
    let v = 0;
    for (let h = 0; h < amps.length; h++) if (f1 * (h + 1) < 1900) v += amps[h] * Math.sin(ph * (h + 1));
    buf[i] = v * (0.82 + 0.18 * Math.min(1, s / Math.max(0.3, dur * 0.6)));
  }
  shape(buf, 0.1, dur, 0.26);
  place(bus, t, buf, vel * 0.085, pan, send);
}

// warm strings: slow bows, nothing above 1.8 kHz
function strings(bus, t, midi, dur, vel, pan = 0, send = 0.55, attack = 0.5) {
  const f = hz(midi);
  const rel = 0.9;
  const n = Math.round((dur + rel) * SR);
  const buf = new Float32Array(n);
  const amps = [];
  for (let h = 1; h <= 9 && f * h < 1800; h++) amps.push(Math.pow(h, -1.65));
  let ph = 0;
  const vp = (midi * 1.7) % TAU;
  for (let i = 0; i < n; i++) {
    const s = i / SR;
    ph += (TAU * f * (1 + 0.0022 * Math.sin(TAU * 4.7 * s + vp))) / SR;
    const s1 = Math.sin(ph), c2 = 2 * Math.cos(ph);
    let y0 = 0, y1 = s1, v = 0;
    for (let h = 0; h < amps.length; h++) { v += amps[h] * y1; const y2 = c2 * y1 - y0; y0 = y1; y1 = y2; }
    buf[i] = v;
  }
  shape(buf, attack, dur, rel);
  place(bus, t, buf, vel * 0.07, pan, send);
}

function bass(bus, t, midi, dur, vel, send = 0.05) {
  const f = hz(midi);
  const buf = new Float32Array(Math.round((dur + 0.16) * SR));
  partial(buf, f, 1, 1.4);
  partial(buf, f * 2, 0.36, 0.55);
  partial(buf, f * 3, 0.1, 0.3);
  shape(buf, 0.014, dur, 0.14);
  place(bus, t, buf, vel * 0.19, 0, send);
}

// small bronze: harmonic partials, the high ones very short
function bell(bus, t, midi, vel, pan = 0, send = 0.5, long = 1) {
  const f = hz(midi);
  const buf = new Float32Array(Math.round(2.6 * long * SR));
  partial(buf, f, 1, 0.75 * long);
  partial(buf, f * 2, 0.34, Math.min(f > 950 ? 0.15 : 0.36, 0.4 * long), 1);
  partial(buf, f * 3, 0.15, 0.16, 2);
  partial(buf, f * 4.2, 0.05, 0.07);
  shape(buf, 0.004, 2.4 * long, 0.2);
  place(bus, t, buf, vel * 0.1, pan, send);
}

function kick(bus, t, vel) {
  const n = Math.round(0.34 * SR);
  const buf = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const s = i / SR;
    ph += (TAU * (62 + 52 * Math.exp(-s / 0.028))) / SR;
    buf[i] = Math.sin(ph) * Math.exp(-s / 0.1);
  }
  shape(buf, 0.004, 0.28, 0.06);
  place(bus, t, buf, vel * 0.2, 0, 0.04);
}

// 4th-order Butterworth low-pass in place: noise must fall away steeply or it reads as hiss
function steep(buf, fc) {
  for (const q of [0.5412, 1.3066]) {
    const w = (TAU * fc) / SR, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al;
    const b0 = (1 - c) / 2 / a0, b1 = (1 - c) / a0, a1 = (-2 * c) / a0, a2 = (1 - al) / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < buf.length; i++) {
      const x = buf[i];
      const y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      buf[i] = y;
    }
  }
  return buf;
}

// filtered noise burst: brush, shaker, hand slap
function noiseHit(bus, t, vel, lo, hi, dur, decay, pan, seed, send = 0.22, attack = 0.006) {
  const n = Math.round(dur * SR);
  const buf = new Float32Array(n);
  const r = rng(seed);
  const ch = 1 - Math.exp((-TAU * lo) / SR);
  for (let i = 0; i < n; i++) buf[i] = r() * 2 - 1;
  steep(buf, hi);
  let c = 0;
  for (let i = 0; i < n; i++) { c += ch * (buf[i] - c); buf[i] = (buf[i] - c) * Math.exp(-i / (decay * SR)); }
  shape(buf, attack, dur * 0.8, dur * 0.2);
  place(bus, t, buf, vel, pan, send);
}

function wood(bus, t, f, vel, pan = 0.18, send = 0.4) {
  const buf = new Float32Array(Math.round(0.3 * SR));
  partial(buf, f, 1, 0.05);
  partial(buf, f * 1.5, 0.35, 0.028, 1);
  shape(buf, 0.003, 0.25, 0.05);
  place(bus, t, buf, vel * 0.09, pan, send);
}

function handDrum(bus, t, f, vel, pan, seed) {
  const buf = new Float32Array(Math.round(0.4 * SR));
  partial(buf, f, 1, 0.11);
  partial(buf, f * 1.59, 0.3, 0.06, 1);
  shape(buf, 0.003, 0.34, 0.06);
  place(bus, t, buf, vel * 0.09, pan, 0.25);
  noiseHit(bus, t, vel * 0.05, 250, 1600, 0.09, 0.02, pan, seed);
}

// ------------------------------------------------------------------ city layer
// a bed of filtered noise whose loudness follows env(s); s runs from 0 over [t0, t1]
function bed(bus, t0, t1, vel, lo, hi, seed, env, send = 0.25, width = 0.6) {
  const n = Math.round((t1 - t0) * SR);
  for (const side of [-1, 1]) {
    const buf = new Float32Array(n);
    const r = rng(seed * 31 + side + 5);
    const ch = 1 - Math.exp((-TAU * lo) / SR);
    for (let i = 0; i < n; i++) buf[i] = r() * 2 - 1;
    steep(buf, hi);
    let c = 0, d = 0;
    for (let i = 0; i < n; i++) {
      c += ch * (buf[i] - c); d += ch * (c - d);
      buf[i] = (buf[i] - d) * env(i / SR);
    }
    shape(buf, 0.3, (t1 - t0) - 0.4, 0.4);
    place(bus, t0, buf, vel, side * width, send);
  }
}

const fade = (s, len, a, b) => Math.max(0, Math.min(1, s / a, (len - s) / b));

// a crowd without words: many soft vowel-ish pulses of band-limited noise
function murmur(bus, t0, t1, vel, seed) {
  const len = t1 - t0;
  const r = rng(seed);
  bed(bus, t0, t1, vel * 0.22, 180, 520, seed, (s) => fade(s, len, 0.9, 1.1), 0.3);
  const count = Math.round(len * 13);
  for (let i = 0; i < count; i++) {
    const t = r() * (len - 0.3);
    const g = vel * (0.12 + 0.2 * r()) * fade(t, len, 0.9, 1.1);
    const f = 260 + r() * 520;
    noiseHit(bus, t0 + t, g, f * 0.8, f * 1.2, 0.12 + r() * 0.16, 0.09, r() * 1.2 - 0.6, seed * 100 + i, 0.5, 0.03);
  }
}

function rain(bus, t0, t1, vel) {
  const len = t1 - t0;
  const env = (s) => fade(s, len, 1.2, 1.4);
  bed(bus, t0, t1, vel * 0.11, 500, 2300, 901, env, 0.16, 0.7);
  const r = rng(77);
  const penta = [86, 88, 90, 93, 95];
  for (let i = 0; i < len * 11; i++) {
    const s = r() * len;
    const buf = new Float32Array(Math.round(0.09 * SR));
    partial(buf, hz(penta[Math.floor(r() * 5)] - (r() < 0.5 ? 12 : 0)), 1, 0.016);
    shape(buf, 0.003, 0.07, 0.02);
    place(bus, t0 + s, buf, vel * 0.022 * (0.4 + r()) * env(s), r() * 1.4 - 0.7, 0.5);
  }
}

function laps(bus, t0, t1, vel, seed) {
  const len = t1 - t0;
  bed(bus, t0, t1, vel, 110, 520, seed, (s) => fade(s, len, 1, 1.2) * (0.18 + 0.82 * Math.pow(0.5 + 0.5 * Math.sin(TAU * s * 0.43 + seed), 3)), 0.35, 0.5);
}

function horn(bus, t, vel, pan) {
  const n = Math.round(2.1 * SR);
  const buf = new Float32Array(n);
  const f = hz(38); // D2, with its fifth: in key with everything
  for (const [mult, a] of [[1, 0.7], [2, 1], [3, 0.5], [4, 0.28], [5, 0.12], [1.5, 0.42], [3.0, 0.2]]) {
    const w = (TAU * f * mult) / SR;
    for (let i = 0; i < n; i++) buf[i] += a * Math.sin(w * i);
  }
  let s1 = 0, s2 = 0;
  const c = 1 - Math.exp((-TAU * 520) / SR);
  for (let i = 0; i < n; i++) { s1 += c * (buf[i] - s1); s2 += c * (s1 - s2); buf[i] = s2; }
  shape(buf, 0.22, 1.35, 0.7);
  place(bus, t, buf, vel * 0.05, pan, 0.75);
}

function tramDing(bus, t, vel, pan) {
  bell(bus, t, 81, vel, pan, 0.35, 0.45);
  bell(bus, t + 0.21, 81, vel * 0.75, pan, 0.35, 0.5);
}

function noonGun(bus, t) {
  const n = Math.round(1.1 * SR);
  const buf = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const s = i / SR;
    ph += (TAU * (52 + 40 * Math.exp(-s / 0.06))) / SR;
    buf[i] = Math.sin(ph) * Math.exp(-s / 0.24);
  }
  shape(buf, 0.006, 0.9, 0.2);
  place(bus, t, buf, 0.2, 0.15, 0.35);
  noiseHit(bus, t, 0.2, 60, 620, 0.7, 0.12, 0.15, 3535, 0.7);
}

// ------------------------------------------------------------------ the theme
// [midi, beat, beats]
const THEME = [
  [[66, 0, 1], [69, 1, 1], [71, 2, 1.5], [69, 3.5, 0.5]],
  [[66, 0, 2], [64, 2, 1], [62, 3, 1]],
  [[64, 0, 1], [66, 1, 1], [69, 2, 1.5], [66, 3.5, 0.5]],
  [[64, 0, 3]],
  [[66, 0, 1], [69, 1, 1], [74, 2, 1.5], [71, 3.5, 0.5]],
  [[69, 0, 2], [66, 2, 1], [69, 3, 1]],
  [[71, 0, 1], [69, 1, 1], [66, 2, 1], [64, 3, 1]],
  [[62, 0, 3.4]],
];
const CHORDS = [
  { root: 38, tones: [50, 57, 62, 66] }, // D
  { root: 35, tones: [47, 54, 59, 62] }, // Bm
  { root: 43, tones: [43, 55, 59, 62] }, // G
  { root: 45, tones: [45, 52, 57, 61] }, // A
  { root: 38, tones: [50, 57, 62, 66] }, // D
  { root: 35, tones: [47, 54, 59, 62] }, // Bm
  { root: 40, tones: [52, 55, 59, 62] }, // Em7
  { root: 38, tones: [50, 57, 62, 66] }, // D
];

export const barTime = (k) => 6 + 3.75 * k;
const BEAT = 0.9375;

function score(bus) {
  const r = rng(2026);
  // orchestration of one hour-bar
  const bar = (k, o) => {
    const t0 = barTime(k);
    const th = THEME[k % 8], ch = CHORDS[k % 8];
    const at = (b) => t0 + b * BEAT;
    const hum = () => (r() - 0.5) * 0.012;
    for (const [m, b, d] of th) {
      const dur = d * BEAT;
      if (o.piano) piano(bus, at(b) + hum(), m + (o.pianoUp || 0), dur * 1.05, o.piano * (b === 0 ? 1 : 0.86), 0.04);
      if (o.yang) yangqin(bus, at(b) + hum(), m + 12, dur * 0.95, o.yang);
      if (o.erhu) erhu(bus, at(b), m + (o.erhuOct || 0), dur * 0.98, o.erhu, -0.14, 0.45, b > 0 ? null : m - 2);
      if (o.pipaTune) {
        pipa(bus, at(b) + hum(), m, dur, o.pipaTune, -0.22, 0.32, k * 10 + b);
        if (d >= 1.5) for (let s = 1; s < d * 4 - 1; s++) pipa(bus, at(b + s * 0.25), m, 0.22, o.pipaTune * 0.42, -0.22, 0.3, k * 90 + s);
      }
      if (o.lead) strings(bus, at(b), m, dur * 0.96, o.lead, 0.1, 0.5, 0.14);
    }
    // left hand / accompaniment
    if (o.rolled) ch.tones.slice(0, 3).forEach((m, i) => piano(bus, at(0) + i * 0.07, m, BEAT * 3.6, o.rolled * 0.55, -0.12));
    if (o.arp) {
      const seq = [0, 1, 2, 3, 2, 1, 2, 1];
      seq.forEach((i, s) => piano(bus, at(s * 0.5) + hum(), ch.tones[i], BEAT * 0.9, o.arp * (s % 2 ? 0.4 : 0.52), -0.18, 0.3));
    }
    if (o.pipaArp) [1, 2, 3, 2, 1, 2, 3, 2].forEach((i, s) => pipa(bus, at(s * 0.5 + 0.0) + hum(), ch.tones[i] + 12, 0.5, o.pipaArp * (s % 4 === 0 ? 1 : 0.7), -0.3, 0.3, k * 100 + s));
    if (o.pad) ch.tones.forEach((m, i) => strings(bus, at(0), m + (m < 50 ? 12 : 0), BEAT * 4, o.pad * (i === 0 ? 0.9 : 0.62), [-0.4, 0.34, -0.16, 0.45][i], 0.6, o.padAttack || 0.6));
    if (o.bass) {
      bass(bus, at(0), ch.root, BEAT * 1.4, o.bass);
      bass(bus, at(2), ch.root + (k % 2 ? 7 : 0), BEAT * 1.1, o.bass * 0.75);
      if (o.walk) bass(bus, at(3.5), ch.root + 7, BEAT * 0.4, o.bass * 0.55);
    }
    // percussion
    if (o.light) for (let b = 0; b < 4; b++) {
      noiseHit(bus, at(b + 0.5), o.light * 0.06, 2600, 7200, 0.07, 0.018, 0.34, k * 50 + b);
      if (b % 2 === 1) wood(bus, at(b), 880, o.light * 0.7);
      if (b % 2 === 0) handDrum(bus, at(b), 147, o.light * 0.8, -0.2, k * 61 + b);
    }
    if (o.groove) for (let b = 0; b < 4; b++) {
      if (b === 0 || b === 2) kick(bus, at(b), o.groove * (b ? 0.75 : 0.95));
      if (b === 2) kick(bus, at(b + 0.75), o.groove * 0.35);
      if (b === 1 || b === 3) noiseHit(bus, at(b), o.groove * 0.12, 500, 2600, 0.2, 0.055, 0.08, k * 71 + b, 0.35, 0.012);
      for (let h = 0; h < 4; h++) noiseHit(bus, at(b + h * 0.25) + (h % 2 ? 0.018 : 0), o.groove * (h === 2 ? 0.046 : 0.023), 2800, 7600, 0.06, 0.014, 0.3 - 0.6 * (h % 2), k * 400 + b * 4 + h, 0.12, 0.009);
    }
    if (o.sparkle) ch.tones.concat(ch.tones.map((m) => m + 12)).forEach((m, s) => yangqin(bus, at(2 + s * 0.25), m + 12, 0.3, o.sparkle * 0.55, s % 2 ? 0.45 : -0.45, 0.55));
  };

  // 5 a.m. one soft piano
  bar(0, { piano: 0.62, rolled: 0.5 });
  bar(1, { piano: 0.66, arp: 0.5, pad: 0.55, erhu: 0, padAttack: 1.4 });
  // 7-8 a.m. the day gathers
  bar(2, { piano: 0.56, pipaArp: 0.45, pad: 0.5, bass: 0.5 });
  bar(3, { yang: 0.78, pipaArp: 0.5, pad: 0.45, bass: 0.62, light: 0.55 });
  // 9 a.m. - noon bright ensemble
  bar(4, { yang: 0.8, piano: 0.52, pipaArp: 0.55, pad: 0.55, bass: 0.82, light: 0.85, walk: true });
  bar(5, { pipaTune: 0.8, yang: 0.32, arp: 0.5, pad: 0.55, bass: 0.82, light: 0.8 });
  bar(6, { yang: 0.8, pipaTune: 0.35, arp: 0.52, pad: 0.6, bass: 0.86, light: 0.95, walk: true });
  bar(7, { yang: 0.84, piano: 0.62, pianoUp: 12, arp: 0.55, pad: 0.66, bass: 0.88, light: 1, sparkle: 0.35 });
  // 1 p.m. the temple: slow bronze and erhu
  bar(8, { erhu: 0.9, erhuOct: 0, pad: 0.62, rolled: 0.4, padAttack: 1.0 });
  bar(9, { pipaTune: 0.72, pad: 0.6, arp: 0.42, bass: 0.55 });
  // 3 p.m. rain: delicate
  bar(10, { piano: 0.6, pianoUp: 12, rolled: 0.45, pad: 0.45 });
  bar(11, { yang: 0.72, pipaArp: 0.4, pad: 0.45, bass: 0.6, light: 0.5 });
  // 5-6 p.m. warm strings
  bar(12, { lead: 0.7, piano: 0.4, arp: 0.46, pad: 0.75, bass: 0.6 });
  bar(13, { lead: 0.95, erhu: 0.6, erhuOct: 12, arp: 0.52, pad: 0.92, bass: 0.7 });
  // 7-8 p.m. night comes on
  bar(14, { lead: 0.55, piano: 0.55, pad: 0.7, bass: 0.7, groove: 0.45, pipaArp: 0.3 });
  bar(15, { yang: 0.7, pipaTune: 0.5, lead: 0.5, pad: 0.7, bass: 0.9, groove: 0.8, sparkle: 0.75 });
  // 9 p.m. - 1 a.m. gentle night groove
  bar(16, { pipaTune: 0.85, pad: 0.45, bass: 0.95, groove: 0.9, arp: 0.34, walk: true });
  bar(17, { erhu: 0.85, erhuOct: 12, pad: 0.55, bass: 0.9, groove: 0.85, arp: 0.38 });
  bar(18, { piano: 0.62, rolled: 0.45, pad: 0.5, bass: 0.65, groove: 0.55 });
  bar(19, { piano: 0.6, arp: 0.38, pad: 0.4, bass: 0.55, groove: 0.4 });
  bar(20, { piano: 0.58, arp: 0.36, bass: 0.45, groove: 0.22, pad: 0.3 });
  // 2-4 a.m. back to the single piano
  bar(21, { piano: 0.55, rolled: 0.45, pad: 0.36, padAttack: 1.2 });
  bar(22, { piano: 0.46, rolled: 0.32 });
  bar(23, { piano: 0.55, rolled: 0.45, pad: 0.22, padAttack: 1.5 });
  // over the top of the disc: two slow bars (G, then A) that lead back to D
  const B = 1.25;
  const o0 = 96, o1 = 101;
  [[67 - 12, 0], [62, 0.5], [66, 1], [71, 1.5], [69, 2.5]].forEach(([m, b], i) => piano(bus, o0 + b * B, m + (i ? 0 : 0), B * 1.8, i ? 0.5 : 0.34, 0.02, 0.46));
  [43, 55].forEach((m, i) => piano(bus, o0 + i * 0.09, m, B * 3.8, 0.34, -0.14, 0.46));
  [[69, 0], [64, 0.5], [69, 1], [71, 1.5], [69, 2], [64, 3]].forEach(([m, b]) => piano(bus, o1 + b * B, m, B * 1.5, 0.46, 0.02, 0.46));
  [45, 52, 57].forEach((m, i) => piano(bus, o1 + i * 0.09, m, B * 3.7, 0.3, -0.14, 0.46));
  [55, 62, 66, 71].forEach((m, i) => strings(bus, o0, m, 4.8, 0.34, [-0.4, 0.3, -0.1, 0.4][i], 0.65, 1.6));
  [57, 62, 64, 69].forEach((m, i) => strings(bus, o1, m, 4.7, 0.36, [-0.4, 0.3, -0.1, 0.4][i], 0.65, 1.2));
}

function city(bus) {
  // 5 a.m. water against the boats; a bell from the bakery
  laps(bus, 3.5, 12.5, 0.11, 1);
  bell(bus, 8.4, 86, 0.28, 0.35, 0.4, 0.5);
  // 7 a.m. the market and the first trams
  murmur(bus, 14.2, 19.2, 0.5, 11);
  tramDing(bus, 14.9, 0.62, -0.4);
  tramDing(bus, 17.3, 0.42, 0.4);
  // 8 a.m. teacups
  for (const [t, m, p] of [[19.0, 93, 0.3], [19.62, 95, -0.2], [20.5, 90, 0.1]]) bell(bus, t, m, 0.13, p, 0.4, 0.3);
  murmur(bus, 18.4, 21.6, 0.3, 23);
  // 9 a.m. the ferry
  horn(bus, 23.1, 0.85, -0.2);
  laps(bus, 22, 28, 0.08, 5);
  // 10 a.m. deeper horn from the container ship
  horn(bus, 25.9, 0.45, 0.4);
  // diving through the gap: water all around
  laps(bus, 27.8, 32.2, 0.13, 9);
  tramDing(bus, 31.2, 0.28, 0.3);
  // noon
  murmur(bus, 33.6, 36.4, 0.34, 31);
  noonGun(bus, 35.15);
  // 1 p.m. the temple: a great bowl, and the wooden fish
  bell(bus, barTime(8), 50, 0.85, -0.1, 0.8, 2.2);
  bell(bus, barTime(8) + 1.875, 62, 0.4, 0.2, 0.8, 1.6);
  for (let b = 0; b < 4; b++) wood(bus, barTime(8) + b * BEAT, 587.33, 0.55, 0.2, 0.5);
  // 2 p.m. rigging and water; the second dive
  laps(bus, 39.6, 46.2, 0.12, 13);
  // 3 p.m. the shower, then the bow
  rain(bus, 43.9, 50.4, 0.95);
  [74, 78, 81, 86].forEach((m, i) => bell(bus, 47.35 + i * 0.234, m, 0.3 - i * 0.02, -0.3 + i * 0.2, 0.7, 0.8));
  // 5 p.m. the Peak Tram
  tramDing(bus, 51.9, 0.4, 0.25);
  // 6 p.m. the crowd at the lookout, hushed
  murmur(bus, 54.4, 58.4, 0.16, 41);
  // 8 p.m. the harbour audience
  murmur(bus, 62.4, 66.2, 0.22, 43);
  // 9 p.m. night market
  murmur(bus, 66.2, 70.4, 0.52, 47);
  // 10 p.m. a tram under the neon
  tramDing(bus, 71.3, 0.36, -0.3);
  // 11 p.m. the last ferry
  horn(bus, 76.2, 0.5, 0.3);
  laps(bus, 73.5, 78, 0.07, 17);
  // midnight: the cat
  bed(bus, 79.4, 81.6, 0.07, 60, 260, 55, (s) => fade(s, 2.2, 0.5, 0.6) * (0.55 + 0.45 * Math.sin(TAU * 24 * s)) * (0.65 + 0.35 * Math.sin(TAU * 0.9 * s)), 0.05, 0.1);
  // 1 a.m. chopsticks on a bowl
  for (const [t, m] of [[82.7, 90], [83.1, 93]]) bell(bus, t, m, 0.12, 0.25, 0.4, 0.3);
  // 3 a.m. only the water
  laps(bus, 88.4, 93, 0.075, 21);
  // 4 a.m. the bakers again
  bell(bus, 94.4, 86, 0.2, -0.3, 0.5, 0.5);
  laps(bus, 93.5, 99, 0.06, 25);
}

// ------------------------------------------------------------------ room, mastering
// 8-line feedback delay network; run twice round the loop so the tail at the end is in the start
function reverb(inL, inR, outL, outR, wet) {
  const lens = [1433, 1601, 1867, 2053, 2251, 2399, 2617, 2797];
  const T60 = 2.3;
  const lines = lens.map((l) => new Float32Array(l));
  const g = lens.map((l) => Math.pow(10, (-3 * l) / (T60 * SR)));
  const lp = new Float64Array(8), pos = new Int32Array(8), v = new Float64Array(8);
  const pre = 5 * SR, dly = Math.round(0.022 * SR);
  for (let i = -pre; i < N; i++) {
    const j = wrap(i), jd = wrap(i - dly);
    const xl = inL[jd], xr = inR[jd];
    for (let k = 0; k < 8; k++) {
      const out = lines[k][pos[k]];
      lp[k] += 0.58 * (out - lp[k]);
      v[k] = lp[k] * g[k];
    }
    // Hadamard mix
    for (let s = 1; s < 8; s <<= 1) for (let a = 0; a < 8; a += s << 1) for (let b = a; b < a + s; b++) { const x = v[b], y = v[b + s]; v[b] = x + y; v[b + s] = x - y; }
    for (let k = 0; k < 8; k++) {
      lines[k][pos[k]] = v[k] * 0.35355339 + (k & 1 ? xr : xl) * 0.5;
      pos[k] = (pos[k] + 1) % lens[k];
    }
    if (i >= 0) {
      outL[j] += (lp[0] - lp[2] + lp[4] - lp[6] + 0.5 * (lp[1] + lp[5])) * wet;
      outR[j] += (lp[1] - lp[3] + lp[5] - lp[7] + 0.5 * (lp[0] + lp[4])) * wet;
    }
  }
}

function biquad(x, b0, b1, b2, a1, a2, preroll = SR) {
  const y = new Float32Array(N);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = -preroll; i < N; i++) {
    const j = wrap(i);
    const v = x[j];
    const o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = o;
    if (i >= 0) y[j] = o;
  }
  return y;
}
function highpass(x, f, q = 0.707) {
  const w = (TAU * f) / SR, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al;
  return biquad(x, (1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0, (-2 * c) / a0, (1 - al) / a0);
}
function shelf(x, f, db, high) {
  const A = Math.pow(10, db / 40), w = (TAU * f) / SR, c = Math.cos(w), s = Math.sin(w);
  const al = (s / 2) * Math.SQRT2, sq = 2 * Math.sqrt(A) * al;
  const sg = high ? 1 : -1;
  const b0 = A * (A + 1 + sg * (A - 1) * c + sq), b1 = -2 * sg * A * (A - 1 + sg * (A + 1) * c), b2 = A * (A + 1 + sg * (A - 1) * c - sq);
  const a0 = A + 1 - sg * (A - 1) * c + sq, a1 = 2 * sg * (A - 1 - sg * (A + 1) * c), a2 = A + 1 - sg * (A - 1) * c - sq;
  return biquad(x, b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0);
}

// BS.1770 K-weighting at 48 kHz
const kWeight = (x) => biquad(biquad(x, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585), 1, -2, 1, -1.99004745483398, 0.99007225036621);

function blocks(kl, kr, win, hop) {
  const W = Math.round(win * SR), H = Math.round(hop * SR);
  const sq = new Float64Array(N + 1);
  for (let i = 0; i < N; i++) sq[i + 1] = sq[i] + kl[i] * kl[i] + kr[i] * kr[i];
  const out = [];
  for (let s = 0; s < N; s += H) {
    const e = s + W;
    const sum = e <= N ? sq[e] - sq[s] : sq[N] - sq[s] + sq[e - N];
    out.push(-0.691 + 10 * Math.log10(sum / W + 1e-12));
  }
  return out;
}

export function integratedLoudness(L, R) {
  const m = blocks(kWeight(L), kWeight(R), 0.4, 0.1);
  const mean = (list) => 10 * Math.log10(list.reduce((a, l) => a + Math.pow(10, l / 10), 0) / list.length);
  const a = m.filter((l) => l > -70);
  const rel = mean(a) - 10;
  return mean(a.filter((l) => l > rel));
}

// where each moment should sit, LUFS short-term (relative; the whole is normalised afterwards)
const RIDE = [[0, -17.5], [6, -18], [10, -16], [14, -15.2], [21, -13.6], [30, -13.8], [33.7, -13], [36, -13.2], [38.5, -16], [41, -15], [46, -15.4], [50, -14.4], [55, -13.4], [59, -13.2], [63, -12.8], [70, -13.4], [74, -15], [81, -16.2], [86, -17], [90, -18.4], [94, -18], [100, -17.5]];
function target(t) {
  for (let i = 0; i < RIDE.length - 1; i++) {
    const [a, va] = RIDE[i], [b, vb] = RIDE[i + 1];
    if (t >= a && t <= b) return va + ((vb - va) * (t - a)) / (b - a);
  }
  return RIDE[0][1];
}

function ride(L, R) {
  const hop = 0.25;
  const st = blocks(kWeight(L), kWeight(R), 3, hop); // window starting at each hop
  const n = st.length;
  const shift = Math.round(1.5 / hop);
  const gain = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const measured = st[(i - shift + n) % n];
    gain[i] = Math.max(-7, Math.min(8, (target((i * hop) % 100) - measured) * 0.8));
  }
  // smooth round the circle
  const sm = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0, w = 0;
    for (let j = -8; j <= 8; j++) { const k = Math.exp(-(j * j) / 18); s += gain[(i + j + n) % n] * k; w += k; }
    sm[i] = s / w;
  }
  const H = Math.round(hop * SR);
  for (let i = 0; i < N; i++) {
    const x = i / H, a = Math.floor(x), f = x - a;
    const db = sm[a % n] * (1 - f) + sm[(a + 1) % n] * f;
    const g = Math.pow(10, db / 20);
    L[i] *= g; R[i] *= g;
  }
}

// 4x oversampled peak per sample, for a true-peak limiter
const PHASES = [0.25, 0.5, 0.75].map((d) => {
  const taps = [];
  for (let k = -7; k <= 8; k++) {
    const x = k - d;
    const w = 0.5 + 0.5 * Math.cos((Math.PI * x) / 8.5);
    taps.push((Math.sin(Math.PI * x) / (Math.PI * x)) * w);
  }
  return taps;
});
function truePeaks(L, R) {
  const p = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    let m = Math.max(Math.abs(L[i]), Math.abs(R[i]));
    if (m > 0.2) {
      for (const taps of PHASES) {
        let a = 0, b = 0;
        for (let k = 0; k < 16; k++) { let j = i + k - 7; if (j < 0) j += N; else if (j >= N) j -= N; a += L[j] * taps[k]; b += R[j] * taps[k]; }
        m = Math.max(m, Math.abs(a), Math.abs(b));
      }
    }
    p[i] = m;
  }
  return p;
}

function limit(L, R, ceiling) {
  const peaks = truePeaks(L, R);
  const look = Math.round(0.004 * SR);
  const need = new Float32Array(N);
  for (let i = 0; i < N; i++) need[i] = peaks[i] > ceiling ? ceiling / peaks[i] : 1;
  // minimum over the look-ahead window, then a gentle release
  const held = new Float32Array(N).fill(1);
  for (let i = 0; i < N; i++) {
    if (need[i] >= 1) continue;
    for (let k = -look; k <= look; k++) { const j = wrap(i + k); if (need[i] < held[j]) held[j] = need[i]; }
  }
  const rel = Math.exp(-1 / (0.09 * SR));
  const g = new Float32Array(N);
  let c = 1;
  for (let i = -SR; i < N; i++) {
    const j = wrap(i);
    c = held[j] < c ? held[j] : held[j] + (c - held[j]) * rel;
    if (i >= 0) g[j] = c;
  }
  // soften the attack with a short average (never rising above what is needed)
  const half = look >> 1;
  let sum = 0;
  for (let k = -half; k <= half; k++) sum += g[wrap(k)];
  const sm = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    sm[i] = Math.min(sum / (2 * half + 1), need[i]);
    sum += g[wrap(i + half + 1)] - g[wrap(i - half)];
  }
  for (let i = 0; i < N; i++) { L[i] *= sm[i]; R[i] *= sm[i]; }
}

export function renderScore(progress = () => {}) {
  const bus = makeBus();
  score(bus);
  progress(0.35);
  city(bus);
  progress(0.5);
  reverb(bus.sL, bus.sR, bus.L, bus.R, 0.24);
  progress(0.65);
  // nothing useful lives under the lowest bass note (B1, 62 Hz): cut it away steeply
  let L = highpass(highpass(bus.L, 44, 0.54), 44, 1.31), R = highpass(highpass(bus.R, 44, 0.54), 44, 1.31);
  // tilt the balance toward warmth
  L = shelf(L, 190, -1.2, false); R = shelf(R, 190, -1.2, false);
  L = shelf(L, 1700, 3.6, true); R = shelf(R, 1700, 3.6, true);
  L = shelf(L, 4200, 4.5, true); R = shelf(R, 4200, 4.5, true);
  progress(0.75);
  ride(L, R);
  progress(0.85);
  for (let pass = 0; pass < 2; pass++) {
    const g = Math.pow(10, (-14.0 - integratedLoudness(L, R)) / 20);
    for (let i = 0; i < N; i++) { L[i] *= g; R[i] *= g; }
    limit(L, R, Math.pow(10, -1.7 / 20));
  }
  progress(1);
  return { sampleRate: SR, left: L, right: R };
}

export function toWav({ sampleRate, left, right }) {
  const n = left.length;
  const buf = new ArrayBuffer(44 + n * 8);
  const v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 8, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 3, true); v.setUint16(22, 2, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 8, true); v.setUint16(32, 8, true); v.setUint16(34, 32, true);
  str(36, 'data'); v.setUint32(40, n * 8, true);
  const out = new Float32Array(buf, 44, n * 2);
  for (let i = 0; i < n; i++) { out[2 * i] = left[i]; out[2 * i + 1] = right[i]; }
  return buf;
}
