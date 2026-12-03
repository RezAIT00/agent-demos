// Small deterministic DSP kit: seeded noise, filters, stereo buses, a feedback-delay-network reverb,
// BS.1770 loudness, a look-ahead true-peak limiter and a 24-bit WAV writer. No dependencies.
import fs from 'node:fs';

export const SR = 48000;
export const FPS = 30;
export const SPF = SR / FPS; // samples per picture frame (1600)
export const DUR = 24;
export const LEN = SR * DUR;
export const TAU = Math.PI * 2;

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const db = d => Math.pow(10, d / 20);
export const toDb = a => 20 * Math.log10(Math.max(a, 1e-12));

const SEED = 20261126;
export function rng(name) {
  let h = 2166136261 ^ SEED;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  let a = h >>> 0;
  const f = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.log = (lo, hi) => lo * Math.pow(hi / lo, f());
  f.bi = () => f() * 2 - 1;
  f.pick = list => list[Math.floor(f() * list.length)];
  return f;
}

export class Biquad {
  constructor(type, f, q = 0.707, gain = 0) { this.z1 = 0; this.z2 = 0; if (type) this.set(type, f, q, gain); }
  set(type, f, q = 0.707, gain = 0) {
    const w = TAU * clamp(f, 10, SR * 0.45) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, gain / 40);
    let b0, b1, b2, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
    if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
    else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
    else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; }
    else if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
    else if (type === 'hs' || type === 'ls') {
      const k = type === 'hs' ? 1 : -1, r = 2 * Math.sqrt(A) * al;
      b0 = A * ((A + 1) + k * (A - 1) * c + r); b1 = -2 * k * A * ((A - 1) + k * (A + 1) * c); b2 = A * ((A + 1) + k * (A - 1) * c - r);
      a0 = (A + 1) - k * (A - 1) * c + r; a1 = 2 * k * ((A - 1) - k * (A + 1) * c); a2 = (A + 1) - k * (A - 1) * c - r;
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
    return this;
  }
  p(x) { const y = this.b0 * x + this.z1; this.z1 = this.b1 * x - this.a1 * y + this.z2; this.z2 = this.b2 * x - this.a2 * y; return y; }
}

export function pinkNoise(R) {
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  return () => {
    const w = R() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
    const y = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926;
    return y * 0.11;
  };
}
// smooth random control signal in [-1, 1] changing about `rate` times a second
export function wander(R, rate) {
  const step = SR / rate; let a = R.bi(), b = R.bi(), i = 0;
  return () => { if (++i >= step) { i -= step; a = b; b = R.bi(); } const k = i / step; return a + (b - a) * k * k * (3 - 2 * k); };
}

export class Bus {
  constructor(name) { this.name = name; this.L = new Float32Array(LEN); this.R = new Float32Array(LEN); }
  // place a mono buffer at an absolute sample position, constant-power panned
  add(at, mono, gain = 1, pan = 0) {
    const th = (clamp(pan, -1, 1) + 1) * Math.PI / 4, gl = Math.cos(th) * gain, gr = Math.sin(th) * gain;
    const s = Math.max(0, -at), e = Math.min(mono.length, LEN - at);
    for (let i = s; i < e; i++) { this.L[at + i] += mono[i] * gl; this.R[at + i] += mono[i] * gr; }
  }
  mixInto(dst, gain = 1) { for (let i = 0; i < LEN; i++) { dst.L[i] += this.L[i] * gain; dst.R[i] += this.R[i] * gain; } return dst; }
  // multiply by a gain curve g(t)
  shape(g, every = 32) {
    let prev = g(0);
    for (let i = 0; i < LEN; i += every) {
      const next = g(Math.min(LEN - 1, i + every) / SR);
      for (let k = 0; k < every && i + k < LEN; k++) { const v = prev + (next - prev) * k / every; this.L[i + k] *= v; this.R[i + k] *= v; }
      prev = next;
    }
    return this;
  }
  filter(type, f, q = 0.707, gain = 0) {
    for (const ch of [this.L, this.R]) { const flt = new Biquad(type, f, q, gain); for (let i = 0; i < LEN; i++) ch[i] = flt.p(ch[i]); }
    return this;
  }
  // low-pass whose corner follows fc(t)
  sweepLowpass(fc, every = 64) {
    const a = new Biquad('lp', fc(0)), b = new Biquad('lp', fc(0));
    for (let i = 0; i < LEN; i++) {
      if (i % every === 0) { const f = fc(i / SR); a.set('lp', f); b.set('lp', f); }
      this.L[i] = a.p(this.L[i]); this.R[i] = b.p(this.R[i]);
    }
    return this;
  }
}

// 8-line feedback delay network with a Hadamard mix and damping; returns a new wet-only bus
export function reverb(input, { rt60 = 1.6, damp = 4500, predelay = 0.018, size = 1, highpass = 160, gain = 1 }) {
  const base = [1433, 1601, 1867, 2053, 2251, 2399, 2617, 2797].map(n => Math.round(n * size) | 1);
  const lines = base.map(n => ({ buf: new Float32Array(n), i: 0, g: Math.pow(10, -3 * n / (SR * rt60)), lp: 0 }));
  const a = Math.exp(-TAU * damp / SR);
  const out = new Bus('rev'), pd = Math.round(predelay * SR);
  const hpL = new Biquad('hp', highpass), hpR = new Biquad('hp', highpass);
  const v = new Float64Array(8);
  for (let n = 0; n < LEN; n++) {
    const inL = n >= pd ? input.L[n - pd] : 0, inR = n >= pd ? input.R[n - pd] : 0;
    for (let k = 0; k < 8; k++) { const l = lines[k]; l.lp = l.buf[l.i] * (1 - a) + l.lp * a; v[k] = l.lp * l.g; }
    out.L[n] = hpL.p(v[0] - v[2] + v[4] - v[6]) * 0.5 * gain;
    out.R[n] = hpR.p(v[1] - v[3] + v[5] - v[7]) * 0.5 * gain;
    // Hadamard butterfly
    for (let h = 1; h < 8; h <<= 1) for (let i = 0; i < 8; i += h << 1) for (let j = i; j < i + h; j++) { const x = v[j], y = v[j + h]; v[j] = x + y; v[j + h] = x - y; }
    for (let k = 0; k < 8; k++) { const l = lines[k]; l.buf[l.i] = v[k] * 0.35355339 + (k & 1 ? inR : inL) * (k & 2 ? -0.5 : 0.5); if (++l.i >= l.buf.length) l.i = 0; }
  }
  return out;
}

// ---------------------------------------------------------------- loudness (ITU-R BS.1770-4)
function kWeighted(x) {
  const out = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, u1 = 0, u2 = 0, z1 = 0, z2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = 1.53512485958697 * x[i] - 2.69169618940638 * x1 + 1.19839281085285 * x2 + 1.69065929318241 * y1 - 0.73248077421585 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = y;
    const z = y - 2 * u1 + u2 + 1.99004745483398 * z1 - 0.99007225036621 * z2;
    u2 = u1; u1 = y; z2 = z1; z1 = z; out[i] = z;
  }
  return out;
}
export function loudness(bus, from = 0, to = DUR) {
  const L = kWeighted(bus.L), R = kWeighted(bus.R);
  const block = Math.round(0.4 * SR), hop = Math.round(0.1 * SR), blocks = [];
  for (let s = Math.round(from * SR); s + block <= Math.round(to * SR); s += hop) {
    let e = 0; for (let i = s; i < s + block; i++) e += L[i] * L[i] + R[i] * R[i];
    blocks.push(e / block);
  }
  const lk = e => -0.691 + 10 * Math.log10(Math.max(e, 1e-12));
  const abs = blocks.filter(e => lk(e) > -70);
  if (!abs.length) return -70;
  const rel = lk(abs.reduce((a, b) => a + b, 0) / abs.length) - 10;
  const kept = abs.filter(e => lk(e) > rel);
  return lk(kept.reduce((a, b) => a + b, 0) / kept.length);
}

// ---------------------------------------------------------------- true peak + limiter
const PHASES = [0.25, 0.5, 0.75].map(frac => {
  const taps = [];
  for (let k = -11; k <= 12; k++) {
    const x = k - frac, sinc = Math.sin(Math.PI * x) / (Math.PI * x), w = 0.5 + 0.5 * Math.cos(Math.PI * x / 12.5);
    taps.push(sinc * w);
  }
  return taps;
});
function peakEnvelope(bus) {
  const env = new Float32Array(LEN);
  for (const x of [bus.L, bus.R]) for (let n = 0; n < LEN; n++) {
    let p = Math.abs(x[n]);
    if (p > 0.2 || (n > 0 && Math.abs(x[n - 1]) > 0.2)) for (const taps of PHASES) {
      let s = 0;
      for (let k = 0; k < 24; k++) { const j = n + k - 11; if (j >= 0 && j < LEN) s += x[j] * taps[k]; }
      if (Math.abs(s) > p) p = Math.abs(s);
    }
    if (p > env[n]) env[n] = p;
  }
  return env;
}
export const truePeak = bus => peakEnvelope(bus).reduce((a, b) => Math.max(a, b), 0);
export function limit(bus, ceilingDb = -2.0, lookMs = 3, releaseMs = 90) {
  const ceil = db(ceilingDb), env = peakEnvelope(bus), look = Math.round(lookMs * SR / 1000);
  const need = new Float32Array(LEN);
  for (let i = 0; i < LEN; i++) need[i] = env[i] > ceil ? ceil / env[i] : 1;
  // sliding minimum over the look-ahead window, then a moving average so the gain never steps
  const held = new Float32Array(LEN), q = new Int32Array(LEN); let head = 0, tail = 0;
  for (let i = 0, j = 0; i < LEN; i++) {
    for (; j < Math.min(LEN, i + look + 1); j++) { while (tail > head && need[q[tail - 1]] >= need[j]) tail--; q[tail++] = j; }
    while (q[head] < i - look) head++;
    held[i] = need[q[head]];
  }
  const rel = Math.exp(-1 / (releaseMs * SR / 1000));
  let g = 1, sum = 0, maxRed = 1;
  const ring = new Float32Array(look).fill(1); sum = look;
  for (let i = 0; i < LEN; i++) {
    g = held[i] < g ? held[i] : 1 - (1 - g) * rel;
    if (g > held[i]) g = held[i];
    sum += g - ring[i % look]; ring[i % look] = g;
    const a = Math.min(sum / look, need[i]);
    if (a < maxRed) maxRed = a;
    bus.L[i] *= a; bus.R[i] *= a;
  }
  return toDb(maxRed);
}

export function writeWav(file, bus) {
  const R = rng('dither'), data = Buffer.alloc(LEN * 6);
  const full = 8388607;
  let o = 0;
  for (let i = 0; i < LEN; i++) for (const ch of [bus.L, bus.R]) {
    const silent = ch[i] === 0;
    const v = clamp(Math.round(ch[i] * full + (silent ? 0 : R() - R())), -full, full);
    data.writeIntLE(v, o, 3); o += 3;
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 6, 28); h.writeUInt16LE(6, 32); h.writeUInt16LE(24, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, data]));
}
