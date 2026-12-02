// The whole soundtrack, synthesised from the simulation's collision log and recorded ball motion.
// Nothing here reads the score: if a ball does not hit something, it makes no sound.
import { clamp, rng, besselJ, dot, sub, norm, cross, TAU } from './math.js';
import { ELEV } from './layout.js';
import { M_RAIL, REC } from './machine.js';
import { DT } from './physics.js';

export const SR = 48000;

// ---------------------------------------------------------------- building blocks
// Add an exponentially decaying sinusoid. t60 in s, offset = time of the first sample after the contact.
function partial(buf, f, amp, t60, offset, attack = 0, rise = 0) {
  if (f > SR * 0.46 || Math.abs(amp) < 2e-5) return;
  const w = (TAU * f) / SR;
  const r = Math.pow(10, -3 / (t60 * SR));
  const n = Math.min(buf.length, Math.ceil(t60 * SR * 1.15));
  let re = Math.sin(TAU * f * offset), im = Math.cos(TAU * f * offset);
  const cr = Math.cos(w) * r, ci = Math.sin(w) * r;
  const na = Math.max(1, Math.round(attack * SR));
  const kr = rise > 0 ? Math.exp(-1 / (rise * SR)) : 0;
  let bloom = rise > 0 ? 1 : 0;
  for (let i = 0; i < n; i++) {
    let s = re * amp;
    if (i < na) s *= 0.5 - 0.5 * Math.cos((Math.PI * (i + 0.5)) / na);
    if (kr) { s *= 1 - bloom; bloom *= kr; }
    buf[i] += s;
    const t = re * cr + im * ci;
    im = im * cr - re * ci;
    re = t;
  }
}
// Magnitude spectrum of a half-sine force pulse of duration T: longer contacts cannot excite high modes.
function pulse(f, T) {
  const x = f * T;
  if (Math.abs(x - 0.5) < 1e-3) return Math.PI / 4;
  const y = Math.abs(Math.cos(Math.PI * x) / (1 - 4 * x * x));
  return Math.max(y, 0.34 / (1 + 3 * x * x));
}
// Hertzian contact: duration shrinks with impact speed as v^-1/5.
const hertz = (T3, v) => T3 * Math.pow(3 / clamp(v, 0.3, 10), 0.2);

function biquad(type, f, q) {
  const w = (TAU * clamp(f, 10, SR * 0.45)) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q);
  let b0, b1, b2;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; } else { b0 = al; b1 = 0; b2 = -al; }
  const a0 = 1 + al;
  return [b0 / a0, b1 / a0, b2 / a0, (-2 * c) / a0, (1 - al) / a0];
}
function filterInPlace(x, k) {
  let z1 = 0, z2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = k[0] * x[i] + z1;
    z1 = k[1] * x[i] - k[3] * y + z2;
    z2 = k[2] * x[i] - k[4] * y;
    x[i] = y;
  }
  return x;
}
function noiseBurst(buf, R, amp, decay, filters, attack = 0.0003, lengthS = decay * 7) {
  const n = Math.min(buf.length, Math.ceil(lengthS * SR));
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = (R() * 2 - 1) * Math.exp(-i / (decay * SR)) * Math.min(1, (i + 1) / (attack * SR));
  for (const k of filters) filterInPlace(x, k);
  for (let i = 0; i < n; i++) buf[i] += x[i] * amp;
}

// free-free beam mode shape at relative position x (0..1)
const BETA = [4.73004, 7.85320, 10.99561, 14.13717, 17.27876, 20.42035, 23.56194, 26.70354];
function beamShape(n, x) {
  const b = BETA[n];
  if (n > 3) return Math.abs(Math.cos(b * (x - 0.5) + (n % 2 ? Math.PI / 2 : 0))) * 1.4 + 0.15;
  const s = (Math.cosh(b) - Math.cos(b)) / (Math.sinh(b) - Math.sin(b));
  return Math.abs(Math.cosh(b * x) + Math.cos(b * x) - s * (Math.sinh(b * x) + Math.sin(b * x))) / 2;
}
// ideal circular membrane: [angular order m, Bessel zero]
const MEMBRANE = [[0, 2.4048], [1, 3.8317], [2, 5.1356], [0, 5.5201], [3, 6.3802], [1, 7.0156], [4, 7.5883], [2, 8.4172], [0, 8.6537], [5, 8.7715], [3, 9.761], [6, 9.9361], [1, 10.1735]];

// ---------------------------------------------------------------- instrument voices
const V = {
  marimba(el, ev, R) {
    const buf = new Float32Array(Math.ceil(1.9 * SR));
    const f = el.freq, v = ev.vn, T = hertz(0.00052, v), off = ev.offset;
    const x = clamp(0.5 + ev.u, 0.03, 0.97);
    const ratios = [1, 3.99, 9.2, 16.4], base = [1.0, 0.42, 0.2, 0.07];
    const d = Math.pow(440 / f, 0.45);
    const t60 = [1.05 * d, 0.34 * d, 0.13 * d, 0.07];
    for (let n = 0; n < 4; n++) {
      const a = base[n] * (0.18 + beamShape(n, x)) * pulse(f * ratios[n], T) * Math.pow(v / 4, 0.28 * n);
      partial(buf, f * ratios[n], a * 0.8, t60[n], off, 0.0008);
    }
    // the quarter-wave tube under the bar couples to the fundamental and swells over a few cycles
    partial(buf, f, 0.55 * (0.18 + beamShape(0, x)), 1.5 * d, off, 0.012);
    partial(buf, f * 2.42, 0.05 * Math.abs(ev.v) * 3, 0.1, off, 0.001); // torsional mode, off-centre hits only
    noiseBurst(buf, R, 0.16 * Math.pow(v / 4, 0.9), 0.0016, [biquad('bp', 2600 + 300 * v, 0.9)]);
    return buf;
  },
  glock(el, ev, R) {
    const buf = new Float32Array(Math.ceil(1.9 * SR));
    const f = el.freq, v = ev.vn, T = hertz(0.00012, v), x = clamp(0.5 + ev.u, 0.03, 0.97);
    const ratios = [1, 2.756, 5.404, 8.933], base = [1.0, 0.42, 0.2, 0.09];
    const t60 = [1.7, 0.55, 0.22, 0.1];
    for (let n = 0; n < 4; n++) partial(buf, f * ratios[n], base[n] * (0.25 + beamShape(n, x)) * pulse(f * ratios[n], T) * Math.pow(v / 3, 0.25 * n), t60[n], ev.offset, 0.0003);
    noiseBurst(buf, R, 0.10 * (v / 3), 0.0009, [biquad('hp', 5200, 0.7)]);
    return buf;
  },
  bell(el, ev, R) {
    const buf = new Float32Array(Math.ceil(5.2 * SR));
    const f = el.freq, v = ev.vn, T = hertz(0.0003, v);
    // free-free tube: partials go as (2n+1)^2; the strike note is the virtual pitch under modes 4, 5 and 6
    const sq = [9, 25, 49, 81, 121, 169, 225, 289];
    const base = [0.05, 0.09, 0.2, 1.0, 0.66, 0.42, 0.22, 0.11];
    const t60 = [3.0, 3.2, 2.6, 4.6, 3.1, 2.0, 1.1, 0.7];
    const x = clamp(ev.u, 0.015, 0.3);
    for (let n = 0; n < 8; n++) {
      const fr = (f * sq[n]) / 40.5;
      const a = base[n] * (0.35 + beamShape(n, x)) * pulse(fr, T) * Math.pow(v / 2.2, 0.22 * Math.max(0, n - 3)) * 0.55;
      partial(buf, fr - 0.22, a * 0.7, t60[n], ev.offset, 0.0006);
      partial(buf, fr + 0.22 + 0.05 * n, a * 0.3, t60[n] * 0.9, ev.offset, 0.0006);
    }
    // a faint hum at the strike note itself, as the hanging cap resonates with it
    partial(buf, f, 0.16, 2.4, ev.offset, 0.004);
    noiseBurst(buf, R, 0.09 * (v / 2.5), 0.002, [biquad('bp', 3800, 1.2)]);
    return buf;
  },
  tongue(el, ev, R) {
    const buf = new Float32Array(Math.ceil(2.8 * SR));
    const f = el.freq, v = ev.vn, T = hertz(0.0009, v);
    const off = Math.hypot(ev.u, ev.v);
    const ratios = [1, 2.003, 2.985, 5.12], base = [1.0, 0.3 + 0.2 * off, 0.1 + 0.08 * off, 0.045];
    const d = Math.pow(330 / f, 0.35);
    const t60 = [2.3 * d, 1.2 * d, 0.55, 0.22];
    for (let n = 0; n < 4; n++) partial(buf, f * ratios[n], base[n] * pulse(f * ratios[n], T) * Math.pow(v / 3.5, 0.3 * n), t60[n], ev.offset, 0.0025);
    partial(buf, f + 0.7, 0.18, 1.8 * d, ev.offset, 0.02);
    partial(buf, 118, 0.12, 0.22, ev.offset, 0.004);
    noiseBurst(buf, R, 0.05 * (v / 4), 0.0025, [biquad('bp', 1700, 0.9)]);
    return buf;
  },
  membrane(f01, opts, ev, R) {
    const buf = new Float32Array(Math.ceil(opts.len * SR));
    const v = ev.vn, T = hertz(opts.contact, v);
    const rho = clamp(Math.hypot(ev.u, ev.v), 0, 0.97);
    for (let i = 0; i < MEMBRANE.length; i++) {
      const [m, z] = MEMBRANE[i];
      const ratio = z / 2.4048;
      const shape = Math.abs(besselJ(m, z * rho)) / Math.abs(besselJ(m + 1, z));
      let a = (0.12 + shape) / Math.pow(ratio, opts.tilt);
      a *= pulse(f01 * ratio, T) * Math.pow(v / 4, 0.3 * (ratio - 1));
      if (i === 0) a *= opts.fundamental;
      const t60 = i === 0 ? opts.t60 : (i === 1 ? opts.t60 * 0.55 : opts.t60 * 0.38 / Math.sqrt(ratio));
      partial(buf, f01 * ratio, a * 0.3, t60, ev.offset, 0.0012);
    }
    return buf;
  },
  tom(el, ev, R) {
    const buf = V.membrane(el.freq, { len: 1.0, contact: 0.0034, tilt: 1.25, fundamental: 2.5, t60: 0.62 }, ev, R);
    // tension rises with amplitude, so a hard hit starts a few cents sharp and settles
    const glide = new Float32Array(buf.length);
    partial(glide, el.freq * 1.012, 0.28 * clamp((ev.vn - 2.5) / 4, 0, 1), 0.09, ev.offset, 0.001);
    for (let i = 0; i < buf.length; i++) buf[i] += glide[i];
    partial(buf, el.freq * 2.0, 0.09, 0.3, ev.offset, 0.003); // shell coupling reinforces the octave
    noiseBurst(buf, R, 0.14 * (ev.vn / 4), 0.0045, [biquad('lp', 1500 + 260 * ev.vn, 0.7), biquad('hp', 220, 0.7)]);
    return buf;
  },
  snare(el, ev, R) {
    const buf = V.membrane(el.freq, { len: 0.55, contact: 0.0013, tilt: 0.85, fundamental: 1.3, t60: 0.22 }, ev, R);
    const v = ev.vn, n = Math.ceil(0.42 * SR);
    const wires = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const slap = 0.55 + 0.45 * Math.abs(Math.sin(TAU * el.freq * 1.03 * t)); // wires leave and slap the resonant head
      wires[i] = (R() * 2 - 1) * slap * (Math.exp(-t / 0.062) + 0.12 * Math.exp(-t / 0.16)) * Math.min(1, (i + 1) / 40);
    }
    filterInPlace(wires, biquad('hp', 1500, 0.7));
    filterInPlace(wires, biquad('lp', 6500 + 800 * v, 0.7));
    for (let i = 0; i < n; i++) buf[i] += wires[i] * 0.62 * Math.pow(v / 4, 0.9);
    noiseBurst(buf, R, 0.35 * (v / 4), 0.0012, [biquad('bp', 3400, 0.8)]);
    return buf;
  },
  kick(el, ev, R) {
    const buf = new Float32Array(Math.ceil(0.8 * SR));
    const v = ev.vn, f = el.freq;
    let ph = TAU * f * ev.offset;
    for (let i = 0; i < buf.length; i++) {
      const t = i / SR;
      ph += (TAU * f * (1 + 1.25 * Math.exp(-t / 0.021) * clamp(v / 3, 0.5, 1.4))) / SR;
      buf[i] = Math.sin(ph) * Math.exp(-t / 0.14) * Math.min(1, (i + 1) / 24) * 1.25;
    }
    const m = V.membrane(f * 1.02, { len: 0.8, contact: 0.005, tilt: 1.6, fundamental: 0.2, t60: 0.3 }, ev, R);
    for (let i = 0; i < buf.length; i++) buf[i] += m[i] * 0.6;
    noiseBurst(buf, R, 0.45 * (v / 3), 0.004, [biquad('lp', 2600, 0.7), biquad('hp', 300, 0.7)]);
    return buf;
  },
  cymbal(el, ev, R, hat) {
    const buf = new Float32Array(Math.ceil((hat ? 0.5 : 3.4) * SR));
    const v = ev.vn, T = hertz(0.00016, v);
    const rho = clamp(Math.hypot(ev.u, ev.v), 0.05, 1);
    // Chladni's law for a free circular plate: f ~ C (m + 2n)^p, with a fixed per-instrument scatter
    const S = rng(el.index * 977 + 13);
    const C = el.freq * (hat ? 0.62 : 0.34);
    const modes = [];
    for (let n = 0; n <= 7; n++) for (let m = 0; m <= 16; m++) {
      const k = m + 2 * n;
      if (k < 2) continue;
      const f = C * Math.pow(k, hat ? 1.28 : 1.5) * (1 + (S() - 0.5) * 0.11);
      if (f > 15500 || f < 220) continue;
      const shape = 0.25 + Math.abs(Math.cos((n + 0.5) * Math.PI * rho + m * 0.7)) * Math.pow(rho, Math.min(m, 6) * 0.2);
      modes.push([f, shape * (0.5 + S())]);
    }
    const norm1 = 1 / Math.sqrt(modes.length);
    for (const [f, s] of modes) {
      const a = s * norm1 * pulse(f, T) * Math.pow(v / 4, f / 7000) * (hat ? Math.min(1, f / 3500) : Math.pow(900 / (f + 600), 0.12));
      const t60 = hat ? 0.2 * (0.6 + S()) : 2.9 * Math.sqrt(1200 / (f + 700)) * (0.7 + 0.6 * S());
      partial(buf, f, a * 0.75, t60, ev.offset, 0.0006, !hat && f > 2400 ? 0.004 + 0.012 * S() : 0);
    }
    noiseBurst(buf, R, (hat ? 0.52 : 0.2) * Math.pow(v / 4, 1.3), hat ? 0.032 : 0.26, [biquad('hp', hat ? 7200 : 5000, 0.8), biquad('lp', 13500, 0.7)], 0.002);
    noiseBurst(buf, R, 0.18 * (v / 4), 0.002, [biquad('bp', 4200, 0.8)]);
    return buf;
  },
  hat(el, ev, R) { return V.cymbal(el, ev, R, true); },
  crash(el, ev, R) { return V.cymbal(el, ev, R, false); },
  string(el, ev, R) {
    const f = el.freq;
    const t60 = 2.5 * Math.pow(293.66 / f, 0.55);
    const buf = new Float32Array(Math.ceil(Math.min(2.6, t60 * 1.1) * SR));
    // Karplus-Strong loop: delay line + two-point loss filter + all-pass fractional delay
    const S = 0.18;
    const w = (TAU * f) / SR;
    const lpDelay = Math.atan2(S * Math.sin(w), 1 - S + S * Math.cos(w)) / w;
    const total = SR / f - lpDelay;
    let N = Math.floor(total - 0.15);
    const frac = total - N;
    const C = Math.sin(((1 - frac) * w) / 2) / Math.sin(((1 + frac) * w) / 2);
    const gain = Math.pow(10, -3 / (t60 * f)) / Math.hypot(1 - S + S * Math.cos(w), S * Math.sin(w));
    const line = new Float32Array(N);
    const beta = clamp(0.5 + ev.u, 0.1, 0.9);
    const bright = clamp(0.16 + ev.vn * 0.1, 0.2, 0.92);
    let lp = 0;
    // initial shape: the triangle a plucked string is let go from (pluck position combs the spectrum)
    for (let i = 0; i < N; i++) {
      const x = i / N;
      const tri = x < beta ? x / beta : (1 - x) / (1 - beta);
      lp += bright * (tri - lp);
      line[i] = lp + (R() - 0.5) * 0.09 * bright;
    }
    let mean = 0;
    for (let i = 0; i < N; i++) mean += line[i] / N;
    for (let i = 0; i < N; i++) line[i] -= mean;
    let p = 0, prev = line[N - 1], apx = 0, apy = 0, dcx = 0, dcy = 0;
    for (let i = 0; i < buf.length; i++) {
      const x = line[p];
      const filtered = ((1 - S) * x + S * prev) * Math.min(gain, 0.99999);
      prev = x;
      const y = C * filtered + apx - C * apy;
      apx = filtered; apy = y;
      line[p] = y;
      p = p + 1 === N ? 0 : p + 1;
      // radiation from the soundboard behaves roughly like a first difference
      const d = x - dcx * 0.78;
      dcx = x;
      dcy = d;
      buf[i] = dcy * 0.9 * Math.min(1, (i + 1) / 30);
    }
    partial(buf, f, 0.22, t60 * 0.8, ev.offset, 0.004);
    noiseBurst(buf, R, 0.045 * (ev.vn / 4), 0.0012, [biquad('bp', 3000, 1)]);
    return buf;
  },
  gong(el, ev, R) {
    const buf = new Float32Array(Math.ceil(7.5 * SR));
    const f0 = el.freq, v = ev.vn, T = hertz(0.0042, v);
    // the tuned boss: a few strong low modes
    [[1, 1.0, 8], [1.504, 0.42, 6.5], [2.0, 0.5, 6], [2.44, 0.22, 5], [2.98, 0.2, 4.5]].forEach(([r, a, d]) => {
      partial(buf, f0 * r - 0.17, a * 0.45, d, ev.offset, 0.006);
      partial(buf, f0 * r + 0.23 * r, a * 0.25, d * 0.85, ev.offset, 0.006);
    });
    // a dense inharmonic forest; energy cascades upward over about a second, beating pairs make the shimmer
    const S = rng(4242);
    for (let i = 0; i < 150; i++) {
      const u = (i + S()) / 150;
      const f = 150 * Math.pow(34, u);
      const a = (0.4 + S()) * 0.062 * Math.pow(520 / (f + 380), 0.55) * Math.max(0.3, pulse(f * 0.2, T));
      const d = 6.2 * Math.pow(500 / (f + 350), 0.42) * (0.7 + 0.6 * S());
      const rise = f < 400 ? 0.02 : 0.08 + 0.55 * u * u * (0.5 + S());
      const beat = 0.35 + 2.4 * S();
      partial(buf, f, a, d, ev.offset, 0.004, rise);
      partial(buf, f + beat, a * 0.8, d * 0.92, ev.offset, 0.004, rise * 1.2);
    }
    noiseBurst(buf, R, 0.7, 0.035, [biquad('lp', 320, 0.7)], 0.003);
    noiseBurst(buf, R, 0.12, 0.5, [biquad('bp', 2600, 0.6)], 0.25);
    return buf;
  },
};

// level trim per instrument so the arrangement balances (melody forward, percussion supporting)
export const LEVEL = { marimba: 0.62, glock: 0.34, bell: 0.46, tongue: 0.34, tom: 0.50, snare: 0.36, kick: 0.62, hat: 0.17, crash: 0.27, string: 0.44, gong: 0.82 };
const SEND = { marimba: 0.24, glock: 0.3, bell: 0.34, tongue: 0.32, tom: 0.14, snare: 0.18, kick: 0.07, hat: 0.1, crash: 0.22, string: 0.28, gong: 0.3 };
const REF_V = { marimba: 4, glock: 2, bell: 2.2, tongue: 3.5, tom: 4.2, snare: 4, kick: 2.8, hat: 3.2, crash: 3.8, string: 4.2, gong: 4.4 };

// One tuned strike from one collision event.
export function instrumentVoice(el, ev, seed) {
  const R = rng(seed * 7919 + 17);
  const offset = Math.ceil(ev.t * SR) / SR - ev.t;
  const e = { vn: ev.vn, u: ev.u, v: ev.v, offset };
  const data = V[el.inst](el, e, R);
  // loudness follows impact speed; slight compression keeps soft notes audible in the mix
  const speed = el.inst === 'string' ? Math.max(ev.vn, 0.5) : ev.vn;
  const g = LEVEL[el.inst] * Math.pow(clamp(speed / REF_V[el.inst], 0.12, 1.8), 0.85);
  const fade = Math.min(data.length, 960);
  for (let i = 0; i < fade; i++) data[data.length - 1 - i] *= i / fade;
  return { data, gain: g, send: SEND[el.inst], start: Math.ceil(ev.t * SR), pos: ev.p };
}

// ---------------------------------------------------------------- the machine's own noises
let bank = null;
function makeBank() {
  if (bank) return bank;
  const R = rng(99);
  const make = (len, fn) => { const out = []; for (let i = 0; i < 6; i++) { const b = new Float32Array(Math.ceil(len * SR)); fn(b, i); out.push(b); } return out; };
  bank = {
    steel: make(0.06, (b, i) => {
      [3900 + 310 * i, 6350 + 190 * i, 9200 - 260 * i].forEach((f, j) => partial(b, f, 0.5 / (1 + j), 0.018 + 0.006 * R(), 0, 0.0002));
      noiseBurst(b, R, 0.5, 0.0007, [biquad('hp', 2500, 0.7)]);
    }),
    bowl: make(0.22, (b, i) => {
      partial(b, 640 + 45 * i, 0.28, 0.13, 0, 0.0006); partial(b, 1530 + 70 * i, 0.18, 0.09, 0, 0.0006); partial(b, 2870 - 50 * i, 0.08, 0.05, 0, 0.0003);
      noiseBurst(b, R, 0.4, 0.0009, [biquad('bp', 3300, 0.9)]);
    }),
    net: make(0.16, (b) => { noiseBurst(b, R, 1.0, 0.018, [biquad('lp', 420, 0.8), biquad('hp', 70, 0.7)], 0.002); noiseBurst(b, R, 0.2, 0.012, [biquad('bp', 1800, 0.7)], 0.002); }),
    tick: make(0.03, (b, i) => { partial(b, 2350 + 130 * i, 0.4, 0.012, 0, 0.0002); partial(b, 5100 + 90 * i, 0.2, 0.008, 0, 0.0002); noiseBurst(b, R, 0.35, 0.0006, [biquad('hp', 1800, 0.7)]); }),
    cup: make(0.2, (b, i) => { partial(b, 880 + 60 * i, 0.4, 0.14, 0, 0.001); partial(b, 2210 + 80 * i, 0.15, 0.08, 0, 0.001); noiseBurst(b, R, 0.35, 0.004, [biquad('lp', 900, 0.7)]); }),
  };
  return bank;
}
function launchVoice(ev, seed) {
  const R = rng(seed * 131 + 5);
  const heavy = ev.heavy;
  const buf = new Float32Array(Math.ceil((heavy ? 0.9 : 0.24) * SR));
  let ph = 0;
  for (let i = 0; i < buf.length; i++) {
    const t = i / SR;
    ph += (TAU * (heavy ? 44 + 60 * Math.exp(-t / 0.05) : 78 + 75 * Math.exp(-t / 0.022))) / SR;
    buf[i] = Math.sin(ph) * Math.exp(-t / (heavy ? 0.16 : 0.034)) * Math.min(1, (i + 1) / 40) * 0.75;
  }
  noiseBurst(buf, R, 0.85, heavy ? 0.07 : 0.018, [biquad('lp', heavy ? 700 : 1100, 0.7), biquad('hp', 90, 0.7)], 0.001);
  noiseBurst(buf, R, 0.22, heavy ? 0.2 : 0.05, [biquad('hp', 2600, 0.7), biquad('lp', 8000, 0.7)], 0.004);
  return buf;
}
function rollVoice(ev) {
  const R = rng(5150);
  const n = Math.ceil(0.78 * SR);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = (R() * 2 - 1) * Math.sin((Math.PI * i) / n) * (0.7 + 0.3 * Math.sin((TAU * 19 * i) / SR));
  filterInPlace(x, biquad('lp', 340, 0.9));
  return x;
}

// Machine noise voice for any non-tuned event, or null if it is too faint to matter.
export function machineVoice(ev, seed) {
  const B = makeBank();
  const pick = (a) => a[seed % a.length];
  const mk = (data, gain, send = 0.1) => ({ data, gain, send, start: Math.ceil(ev.t * SR), pos: ev.p });
  switch (ev.type) {
    case 'launch': return mk(launchVoice(ev, seed), ev.heavy ? 0.42 : 0.052 * clamp(ev.speed / 5, 0.5, 1.5), 0.12);
    case 'hit': return ev.mat === 'net' ? mk(pick(B.net), 0.05 * clamp(ev.vn / 3.5, 0.1, 1.6) * (ev.r > 0.04 ? 3 : 1), 0.08) : mk(pick(B.bowl), 0.04 * clamp(ev.vn / 3, 0.1, 1.5));
    case 'ballball': return mk(pick(B.steel), 0.07 * clamp(ev.vn / 2, 0.08, 1.4), 0.16);
    case 'clack': {
      if (ev.vn < 0.22) return null;
      if (ev.where === 'home') return mk(pick(B.bowl), 0.07);
      const g = Math.pow(clamp(ev.vn / 1.2, 0, 1.5), 1.2);
      if (ev.where === 'rail') return mk(pick(B.steel), 0.024 * g);
      return mk(pick(ev.where.endsWith('wall') ? B.bowl : B.steel), 0.014 * g);
    }
    case 'tick': return mk(pick(B.tick), (ev.loaded ? 0.0085 : 0.0048) * (ev.bottom ? 0.8 : 1), 0.06);
    case 'pickup': return mk(pick(B.tick), 0.011);
    case 'gate': return mk(pick(B.tick), ev.what === 'open' ? 0.05 : 0.035, 0.2);
    case 'drop': return mk(pick(B.cup), 0.02 * clamp(ev.vn / 1.2, 0.25, 1.3));
    case 'roll': return mk(rollVoice(ev), 0.2);
    default: return null;
  }
}

// ---------------------------------------------------------------- stereo placement
export function spatialGains(pos, cam, out = [0, 0]) {
  const fwd = norm(sub(cam.target, cam.pos));
  const right = norm(cross(fwd, [0, 1, 0]));
  const d = sub(pos, cam.pos);
  const dist = Math.hypot(d[0], d[1], d[2]) || 1;
  const pan = clamp((dot(d, right) / dist) * 1.15, -0.88, 0.88);
  const att = Math.sqrt(4.2 / (2.2 + dist * 0.62)) * (dot(d, fwd) < 0 ? 0.85 : 1);
  const a = ((pan + 1) * Math.PI) / 4;
  out[0] = Math.cos(a) * att; out[1] = Math.sin(a) * att;
  return out;
}

function mixVoice(vx, camAt, L, R, sendL, sendR) {
  const n = Math.min(vx.data.length, L.length - vx.start);
  if (n <= 0 || vx.start < 0) return;
  const HOP = 240;
  const g = [0, 0];
  spatialGains(vx.pos, camAt(vx.start / SR), g);
  let gl = g[0], gr = g[1];
  const sg = vx.gain * vx.send;
  const al = Math.cos(((clamp(vx.pos[0] / 3.2, -1, 1) * 0.6 + 1) * Math.PI) / 4), ar = Math.sqrt(1 - al * al);
  for (let i0 = 0; i0 < n; i0 += HOP) {
    spatialGains(vx.pos, camAt((vx.start + i0 + HOP) / SR), g);
    const m = Math.min(HOP, n - i0);
    // glide towards the camera's current view so cuts never click a ringing note
    const nl = gl + (g[0] - gl) * 0.22, nr = gr + (g[1] - gr) * 0.22;
    for (let i = 0; i < m; i++) {
      const f = i / HOP, s = vx.data[i0 + i], j = vx.start + i0 + i;
      L[j] += s * vx.gain * (gl + (nl - gl) * f);
      R[j] += s * vx.gain * (gr + (nr - gr) * f);
      sendL[j] += s * sg * al * 1.3;
      sendR[j] += s * sg * ar * 1.3;
    }
    gl = nl; gr = nr;
  }
}

// ---------------------------------------------------------------- rolling balls on the rails
export function mixRolling(machine, camAt, L, R, sendL, sendR, t0 = 0, t1 = L.length / SR, sectors = null) {
  const BLOCK = 240, N = machine.N, dtF = REC * DT;
  const g = [0, 0];
  for (let b = 0; b < N; b++) {
    const noise = rng(7000 + b);
    let z1 = 0, z2 = 0, w1 = 0, amp = 0, pl = 0, pr = 0, travel = 0, bumps = 0;
    const heavy = b === 0 ? 4 : 1;
    const nBlocks = Math.floor(((t1 - t0) * SR) / BLOCK);
    for (let q = 0; q < nBlocks; q++) {
      const t = t0 + (q * BLOCK) / SR;
      const f = Math.min(machine.nFrames - 1, Math.round(t / dtF));
      const onRail = machine.mode[f * N + b] === M_RAIL;
      const v = onRail ? machine.spd[f * N + b] : 0;
      const target = onRail ? 0.0062 * Math.pow(v, 1.5) * heavy : 0;
      if (target === 0 && amp < 1e-6) { amp = 0; continue; }
      const o = (f * N + b) * 3;
      if (camAt) spatialGains([machine.pos[o], machine.pos[o + 1], machine.pos[o + 2]], camAt(t), g);
      const sector = machine.pos[o] < -0.9 ? 0 : machine.pos[o] > 0.9 ? 2 : 1;
      const k = biquad('bp', (260 + 620 * v) / (heavy > 1 ? 2.2 : 1), 1.5);
      travel += v * (BLOCK / SR);
      if (travel > 0.14) { travel -= 0.14; bumps = 1; } // a rail tie passes under the ball
      const na = amp + (target - amp) * 0.35;
      const start = Math.round(t * SR);
      for (let i = 0; i < BLOCK; i++) {
        const j = start + i;
        if (j >= L.length) break;
        const x = noise() * 2 - 1;
        const y = k[0] * x + z1;
        z1 = k[1] * x - k[3] * y + z2;
        z2 = k[2] * x - k[4] * y;
        bumps *= 0.985;
        w1 += 0.22 * (y - w1);
        const a = amp + ((na - amp) * i) / BLOCK;
        const s = (y + w1 * 0.5) * a * (1 + bumps * 1.6);
        const fl = i / BLOCK;
        if (sectors) { sectors[sector][j] += s; continue; }
        const l = s * (pl + (g[0] - pl) * fl), r = s * (pr + (g[1] - pr) * fl);
        L[j] += l; R[j] += r; sendL[j] += l * 0.08; sendR[j] += r * 0.08;
      }
      pl = g[0]; pr = g[1]; amp = na;
    }
  }
}

// ---------------------------------------------------------------- concert hall: 8-line feedback delay network
export function hallReverb(inL, inR, len = inL.length) {
  const outL = new Float32Array(len), outR = new Float32Array(len);
  const delays = [1559, 1801, 2053, 2339, 2683, 2999, 3371, 3739];
  const rtLow = 2.35, rtHigh = 1.15;
  const lines = delays.map((d) => new Float32Array(d));
  const idx = new Int32Array(8), lp = new Float64Array(8);
  const gl = delays.map((d) => Math.pow(10, (-3 * d) / (rtLow * SR)));
  const damp = delays.map((d) => { const gh = Math.pow(10, (-3 * d) / (rtHigh * SR)); const g = Math.pow(10, (-3 * d) / (rtLow * SR)); const ratio = gh / g; return (1 - ratio) / (1 + ratio); });
  const diff = (sizes) => sizes.map((s) => ({ b: new Float32Array(s), i: 0 }));
  const apL = diff([142, 379, 557]), apR = diff([167, 331, 601]);
  const allpass = (chain, x) => { for (const a of chain) { const d = a.b[a.i]; const y = d - 0.62 * x; a.b[a.i] = x + 0.62 * y; a.i = (a.i + 1) % a.b.length; x = y; } return x; };
  const pre = Math.round(0.024 * SR);
  const early = [[0.011, 0.34, 0], [0.019, 0.27, 1], [0.027, 0.22, 0], [0.036, 0.18, 1], [0.049, 0.14, 0], [0.063, 0.11, 1]].map(([t, g, c]) => [Math.round(t * SR), g, c]);
  const s = new Float64Array(8);
  for (let n = 0; n < len; n++) {
    const xl = n >= pre ? inL[n - pre] || 0 : 0, xr = n >= pre ? inR[n - pre] || 0 : 0;
    const dl = allpass(apL, xl), dr = allpass(apR, xr);
    for (let i = 0; i < 8; i++) s[i] = lines[i][idx[i]];
    outL[n] = (s[0] - s[1] + s[2] - s[3] + s[4] - s[5] + s[6] - s[7]) * 0.36;
    outR[n] = (s[0] + s[1] - s[2] - s[3] + s[4] + s[5] - s[6] - s[7]) * 0.36;
    for (const [d, g, c] of early) if (n >= d) { const e = (c ? inR[n - d] || 0 : inL[n - d] || 0) * g; if (c) outR[n] += e; else outL[n] += e; }
    // Hadamard feedback matrix
    for (let step = 1; step < 8; step *= 2) for (let i = 0; i < 8; i += step * 2) for (let j = i; j < i + step; j++) { const a = s[j], b = s[j + step]; s[j] = a + b; s[j + step] = a - b; }
    for (let i = 0; i < 8; i++) {
      let y = s[i] * 0.35355339 * gl[i];
      lp[i] = y * (1 - damp[i]) + lp[i] * damp[i];
      y = lp[i] + (i & 1 ? dr : dl) * 0.32;
      lines[i][idx[i]] = y;
      idx[i] = (idx[i] + 1) % delays[i];
    }
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- loudness (ITU-R BS.1770) and true-peak limiting
export function integratedLoudness(L, R) {
  const k1 = [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585];
  const k2 = [1.0, -2.0, 1.0, -1.99004745483398, 0.99007225036621];
  const a = filterInPlace(filterInPlace(Float32Array.from(L), k1), k2), b = filterInPlace(filterInPlace(Float32Array.from(R), k1), k2);
  const block = 0.4 * SR, hop = 0.1 * SR;
  const z = [];
  for (let s = 0; s + block <= a.length; s += hop) {
    let e = 0;
    for (let i = s; i < s + block; i++) e += a[i] * a[i] + b[i] * b[i];
    z.push(e / block);
  }
  const lk = (e) => -0.691 + 10 * Math.log10(e + 1e-20);
  let g1 = z.filter((e) => lk(e) > -70);
  const rel = lk(g1.reduce((p, q) => p + q, 0) / g1.length) - 10;
  g1 = g1.filter((e) => lk(e) > rel);
  return lk(g1.reduce((p, q) => p + q, 0) / g1.length);
}
const TP_TAPS = (() => {
  const out = [];
  for (let ph = 1; ph < 4; ph++) {
    const h = [];
    for (let k = -7; k <= 8; k++) { const x = k - ph / 4; h.push((Math.sin(Math.PI * x) / (Math.PI * x)) * (0.5 + 0.5 * Math.cos((Math.PI * x) / 8.5))); }
    out.push(h);
  }
  return out;
})();
function peakAt(x, i) {
  let p = Math.abs(x[i]);
  if (p < 0.35) return p;
  for (const h of TP_TAPS) {
    let s = 0;
    for (let k = -7; k <= 8; k++) s += (x[i + k] || 0) * h[k + 7];
    if (Math.abs(s) > p) p = Math.abs(s);
  }
  return p;
}
export function truePeak(L, R) {
  let p = 0;
  for (let i = 0; i < L.length; i++) { const a = peakAt(L, i), b = peakAt(R, i); if (a > p) p = a; if (b > p) p = b; }
  return 20 * Math.log10(p + 1e-12);
}
function limit(L, R, ceiling) {
  const n = L.length, look = Math.round(0.004 * SR);
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = Math.max(peakAt(L, i), peakAt(L, Math.max(0, i - 1)), peakAt(R, i), peakAt(R, Math.max(0, i - 1))); need[i] = p > ceiling ? ceiling / p : 1; }
  // minimum over the look-ahead window, then smoothed attack and slow release
  const held = new Float32Array(n);
  const q = new Int32Array(n);
  let h = 0, t = 0, j = 0;
  for (let i = 0; i < n; i++) {
    while (j < Math.min(n, i + look + 1)) { while (t > h && need[q[t - 1]] >= need[j]) t--; q[t++] = j++; }
    while (q[h] < i) h++;
    held[i] = need[q[h]];
  }
  const rel = Math.exp(-1 / (0.11 * SR));
  let g = 1, acc = 0;
  const ring = new Float32Array(look).fill(1);
  acc = look;
  let minReduction = 1;
  for (let i = 0; i < n; i++) {
    const target = held[i];
    g = target < g ? target : target + (g - target) * rel;
    acc += g - ring[i % look];
    ring[i % look] = g;
    const sm = Math.min(acc / look, need[i]);
    if (sm < minReduction) minReduction = sm;
    L[i] *= sm; R[i] *= sm;
  }
  return 20 * Math.log10(minReduction);
}

// ---------------------------------------------------------------- the full soundtrack
export async function renderSoundtrack({ machine, elements, camAt, duration = 45, onProgress, pause, solo }) {
  const n = Math.round(duration * SR);
  const pad = n + SR;
  const L = new Float32Array(pad), R = new Float32Array(pad), sL = new Float32Array(pad), sR = new Float32Array(pad);
  const events = machine.events;
  let done = 0, count = 0;
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (ev.t < 0 || ev.t >= duration) continue;
    let vx = null;
    if (ev.type === 'hit' && ev.tuned && ev.el >= 0) vx = instrumentVoice(elements[ev.el], ev, i);
    else if (!solo) vx = machineVoice(ev, i);
    if (!vx) continue;
    mixVoice(vx, camAt, L, R, sL, sR);
    count++;
    if (++done % 60 === 0 && pause) { if (onProgress) onProgress((0.75 * i) / events.length); await pause(); }
  }
  if (!solo) mixRolling(machine, camAt, L, R, sL, sR, 0, duration);
  if (pause) await pause();
  const [wl, wr] = hallReverb(sL, sR, pad);
  const room = rng(31337);
  let n1 = 0, n2 = 0;
  for (let i = 0; i < pad; i++) {
    n1 += 0.02 * (room() * 2 - 1 - n1); n2 += 0.02 * (room() * 2 - 1 - n2);
    L[i] += wl[i] * 0.55 + n1 * 0.0011; R[i] += wr[i] * 0.55 + n2 * 0.0011;
  }
  if (pause) await pause();
  const outL = L.slice(0, n), outR = R.slice(0, n);
  for (const x of [outL, outR]) filterInPlace(x, biquad('hp', 27, 0.707));
  // end with the lights: fade the last 0.8 s of the final bell
  const fadeN = Math.round(0.85 * SR);
  for (let i = 0; i < fadeN; i++) {
    const g = 0.5 - 0.5 * Math.cos((Math.PI * i) / fadeN);
    outL[n - 1 - i] *= g; outR[n - 1 - i] *= g;
  }
  for (let i = 0; i < 96; i++) { outL[i] *= i / 96; outR[i] *= i / 96; }
  const raw = integratedLoudness(outL, outR);
  let gain = Math.pow(10, (-15.95 - raw) / 20);
  const baseL = Float32Array.from(outL), baseR = Float32Array.from(outR);
  let lufs = 0, reduction = 0, total = gain;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < n; i++) { outL[i] = baseL[i] * total; outR[i] = baseR[i] * total; }
    reduction = limit(outL, outR, Math.pow(10, -1.45 / 20));
    lufs = integratedLoudness(outL, outR);
    if (Math.abs(lufs + 16) < 0.08) break;
    total *= Math.pow(10, (-16 - lufs) / 20);
    if (pause) await pause();
  }
  return { L: outL, R: outR, sampleRate: SR, stats: { voices: count, lufs, truePeak: truePeak(outL, outR), maxLimiterDb: reduction, masterGain: total } };
}
