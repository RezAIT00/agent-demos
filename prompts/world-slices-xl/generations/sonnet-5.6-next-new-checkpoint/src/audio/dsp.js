// Sample-level building blocks for the soundtrack. Everything comes from seeded generators,
// so the same code always makes the same samples.
import { rng, TAU } from '../lib/math.js';

export const SR = 48000;
export const samples = (sec) => new Float32Array(Math.max(1, Math.round(sec * SR)));

// trapezoidal state-variable filter; the cutoff may change every sample
export class SVF {
  constructor() { this.a = 0; this.b = 0; this.lp = 0; this.bp = 0; this.hp = 0; }
  run(x, f, q = 0.707) {
    const g = Math.tan(Math.PI * Math.min(Math.max(f, 10), SR * 0.45) / SR);
    const k = 1 / q;
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    const v3 = x - this.b;
    const v1 = a1 * this.a + a2 * v3;
    const v2 = this.b + a2 * this.a + a3 * v3;
    this.a = 2 * v1 - this.a;
    this.b = 2 * v2 - this.b;
    this.lp = v2;
    this.bp = v1 * k;                    // unity gain at the centre frequency
    this.hp = x - k * v1 - v2;
    return this;
  }
}

export function white(seed) {
  const R = rng(seed);
  return () => R() * 2 - 1;
}
export function pink(seed) {
  const w = white(seed);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  return () => {
    const x = w();
    b0 = 0.99886 * b0 + x * 0.0555179;
    b1 = 0.99332 * b1 + x * 0.0750759;
    b2 = 0.969 * b2 + x * 0.153852;
    b3 = 0.8665 * b3 + x * 0.3104856;
    b4 = 0.55 * b4 + x * 0.5329522;
    b5 = -0.7616 * b5 - x * 0.016898;
    const y = b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362;
    b6 = x * 0.115926;
    return y * 0.11;
  };
}
export function brown(seed) {
  const w = white(seed);
  let v = 0;
  return () => {
    v = (v + 0.02 * w()) / 1.02;
    return v * 3.5;
  };
}

// scale to a given RMS (loops) or peak (one-shots)
export function setRms(channels, rms = 0.14) {
  let sum = 0, n = 0;
  for (const c of channels) { for (let i = 0; i < c.length; i++) sum += c[i] * c[i]; n += c.length; }
  const k = rms / Math.max(1e-9, Math.sqrt(sum / n));
  for (const c of channels) for (let i = 0; i < c.length; i++) c[i] *= k;
  return channels;
}
export function setPeak(channels, peak = 0.8) {
  let m = 1e-9;
  for (const c of channels) for (let i = 0; i < c.length; i++) m = Math.max(m, Math.abs(c[i]));
  const k = peak / m;
  for (const c of channels) for (let i = 0; i < c.length; i++) c[i] *= k;
  return channels;
}

// make a continuous signal loop without a seam: the overrun is faded into the start
export function seamless(x, loopSeconds) {
  const n = Math.round(loopSeconds * SR);
  const fade = x.length - n;
  const out = x.slice(0, n);
  for (let i = 0; i < fade; i++) {
    const w = (i + 0.5) / fade;
    out[i] = x[i] * Math.sin(w * Math.PI / 2) + x[n + i] * Math.cos(w * Math.PI / 2);
  }
  return out;
}

// add a grain into a loop, wrapping past the end
export function wrapAdd(dst, src, atSeconds, gain = 1) {
  const n = dst.length;
  let k = ((Math.round(atSeconds * SR) % n) + n) % n;
  for (let i = 0; i < src.length; i++) {
    dst[k] += src[i] * gain;
    if (++k === n) k = 0;
  }
}

export function add(dst, src, atSeconds = 0, gain = 1) {
  const k = Math.round(atSeconds * SR);
  for (let i = 0; i < src.length && k + i < dst.length; i++) if (k + i >= 0) dst[k + i] += src[i] * gain;
}

// one voiced note with a pitch contour: the basic unit of every call and horn
export function tone(out, t0, dur, freq, o = {}) {
  const { amp = 1, harm = [1], attack = 0.012, release = 0.04, vib = 0, vibRate = 6, noise = 0, rough = 0, am = 0, amRate = 0, seed = 7, shape = null, decay = 0 } = o;
  const n = Math.round(dur * SR), s0 = Math.round(t0 * SR);
  const w = white(seed);
  const lp = new SVF(), bp = new SVF();
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const idx = s0 + i;
    if (idx >= out.length) break;
    const u = i / n, t = i / SR;
    let f = typeof freq === 'function' ? freq(u) : freq;
    if (vib) f *= 1 + vib * Math.sin(TAU * vibRate * t);
    const x = w();
    if (rough) f *= 1 + rough * 6 * lp.run(x, 90).lp;
    ph += f / SR;
    let v = 0;
    for (let h = 0; h < harm.length; h++) if (harm[h] && f * (h + 1) < SR * 0.45) v += harm[h] * Math.sin(TAU * ph * (h + 1));
    if (noise) v += noise * 2.2 * bp.run(x, Math.min(f * 2, 9000), 1.4).bp;
    if (am) v *= 1 - am + am * (0.5 + 0.5 * Math.sin(TAU * amRate * t));
    let e = Math.max(0, Math.min(1, t / attack, (dur - t) / release));
    if (decay) e *= Math.exp(-t / decay);
    if (shape) e *= shape(u);
    if (idx >= 0) out[idx] += v * amp * e;
  }
  return out;
}

// filtered noise burst with a sweeping centre
export function burst(out, t0, dur, freq, o = {}) {
  const { amp = 1, q = 1, type = 'bp', attack = 0.005, release = 0.05, decay = 0, seed = 11, shape = null } = o;
  const n = Math.round(dur * SR), s0 = Math.round(t0 * SR);
  const w = white(seed);
  const f = new SVF();
  for (let i = 0; i < n; i++) {
    const idx = s0 + i;
    if (idx >= out.length) break;
    const u = i / n, t = i / SR;
    f.run(w(), typeof freq === 'function' ? freq(u) : freq, q);
    let e = Math.max(0, Math.min(1, t / attack, (dur - t) / release));
    if (decay) e *= Math.exp(-t / decay);
    if (shape) e *= shape(u);
    if (idx >= 0) out[idx] += f[type] * amp * e;
  }
  return out;
}

// struck metal: decaying inharmonic partials, each split into a slowly beating pair
export function struck(out, t0, f0, partials, o = {}) {
  const { amp = 1, click = 0.25, seed = 5, beat = 0.35 } = o;
  const R = rng(seed);
  const s0 = Math.round(t0 * SR);
  for (const [ratio, a, decay] of partials) {
    const f = f0 * ratio;
    if (f > SR * 0.45) continue;
    const p1 = R() * TAU, p2 = R() * TAU, df = beat * (0.4 + R());
    const n = Math.min(out.length - s0, Math.round(decay * 6 * SR));
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const e = Math.min(1, t / 0.002) * Math.exp(-t / decay);
      out[s0 + i] += amp * a * e * (0.62 * Math.sin(TAU * f * t + p1) + 0.38 * Math.sin(TAU * (f + df) * t + p2));
    }
  }
  if (click) burst(out, t0, 0.025, f0 * 4, { amp: amp * click, q: 0.8, decay: 0.006, seed: seed + 1 });
  return out;
}

// a room, a hall or a canyon: decaying noise that darkens as it dies
export function impulse(seconds, { seed = 90, bright = 6000, dark = 900, pre = 0.012, early = 6 } = {}) {
  const out = [samples(seconds), samples(seconds)];
  out.forEach((d, c) => {
    const w = white(seed + c * 31);
    const f = new SVF();
    const R = rng(seed + 400 + c);
    const start = Math.round(pre * SR);
    for (let i = start; i < d.length; i++) {
      const u = (i - start) / (d.length - start);
      f.run(w(), bright * Math.pow(dark / bright, u), 0.6);
      d[i] = f.lp * Math.exp(-6.9 * u) * Math.min(1, (i - start) / (0.02 * SR));
    }
    for (let k = 0; k < early; k++) {
      const at = Math.round((pre + R() * 0.07) * SR);
      d[at] += R.sign() * 0.35 * (1 - k / early);
    }
  });
  return setRms(out, 0.045);
}
