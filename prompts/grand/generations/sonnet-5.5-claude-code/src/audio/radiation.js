// From bridge force to sound in air: the soundboard (a dense set of damped plate modes), the
// resonance of the rim and lid heard close up, and a concert hall heard from the front rows.
// All three are impulse responses applied in piano real time, so slow motion slows them too.
//
// Soundboard figures follow the measurements of Ege, Boutillon and Rebillat (2013): modal
// spacing about 20 Hz up to 1 kHz, loss factor of a few percent; radiation falls away below
// about 100 Hz (Giordano 1998, Suzuki 1986).
import { SR, biquad, filter, noise, dB, fft } from './dsp.js';
import { rng } from '../core/rng.js';

const SOUNDBOARD_SECONDS = 0.32;

/** Radiation weighting of a mode at f (dB): weak low end, sweet rather than hard on top. */
function radiationDb(f) {
  let g = 0;
  if (f < 105) g += 40 * Math.log10(f / 105);
  if (f > 200 && f < 480) g -= 1.0;
  if (f > 900 && f < 2200) g += 1.5;
  if (f > 3600) g -= 1.5 * Math.log2(f / 3600);
  if (f > 7000) g -= 7 * Math.log2(f / 7000);
  return g;
}

/**
 * One stereo impulse response per bridge-force group. All groups share the board's modes but
 * each position and each ear weighs them a little differently.
 */
export function soundboardIRs(groups, sr = SR) {
  const r = rng('soundboard');
  const n = Math.round(SOUNDBOARD_SECONDS * sr);
  const irs = Array.from({ length: groups }, () => ({ l: new Float32Array(n), r: new Float32Array(n) }));
  const mode = new Float64Array(n);
  let f = 56;
  while (f < 9500) {
    const df = f < 200 ? 18 : f < 1100 ? 22 : f < 2500 ? 40 : 90;
    const fm = f + (r() - 0.5) * 0.6 * df;
    const alpha = Math.min(430, 24 + 0.048 * fm);
    const amp = dB(radiationDb(fm) + 2.0 * r.normal()) * Math.sqrt(8 * alpha * df) * r.sign() / sr;
    const w = (2 * Math.PI * fm) / sr;
    const dec = Math.exp(-alpha / sr);
    const cr = dec * Math.cos(w);
    const ci = dec * Math.sin(w);
    let re = 1;
    let im = 0;
    for (let i = 0; i < n; i++) {
      mode[i] = amp * im;
      const t = re * cr - im * ci;
      im = re * ci + im * cr;
      re = t;
    }
    for (let g = 0; g < groups; g++) {
      const common = 1 + 0.32 * r.normal();
      const wl = common * (1 + 0.22 * r.normal());
      const wr = common * (1 + 0.22 * r.normal());
      const { l, r: rr } = irs[g];
      for (let i = 0; i < n; i++) {
        l[i] += wl * mode[i];
        rr[i] += wr * mode[i];
      }
    }
    f += df;
  }
  // the direct, unresonant part of the radiation keeps the attack clear
  const direct = new Float32Array(n);
  direct[0] = 0.62;
  filter(direct, biquad('hp', 110, 0.7, 0, sr));
  filter(direct, biquad('highshelf', 5000, 0.7, -2, sr));
  filter(direct, biquad('lp', 14000, 0.6, 0, sr));
  const fade = Math.round(0.03 * sr);
  for (const ir of irs) {
    for (const h of [ir.l, ir.r]) {
      for (let i = 0; i < n; i++) h[i] = 0.78 * h[i] + direct[i];
      for (let i = 0; i < fade; i++) h[n - 1 - i] *= i / fade;
    }
  }
  return irs;
}

/** Exponentially decaying noise in one band, from `start` seconds. rt = time to fall 60 dB. */
function bandTail(r, n, lo, hi, rt, start, rise, sr) {
  const x = noise(r, n);
  if (lo > 0) {
    filter(x, biquad('hp', lo, 0.6, 0, sr));
    filter(x, biquad('hp', lo, 0.8, 0, sr));
  }
  if (hi < sr / 2) {
    filter(x, biquad('lp', hi, 0.6, 0, sr));
    filter(x, biquad('lp', hi, 0.8, 0, sr));
  }
  const i0 = Math.round(start * sr);
  const k = 6.908 / rt / sr;
  for (let i = 0; i < n; i++) {
    if (i < i0) x[i] = 0;
    else {
      const t = (i - i0) / sr;
      x[i] *= Math.exp(-k * (i - i0)) * Math.min(1, t / rise);
    }
  }
  return x;
}

function addTap(h, ms, gain, lpHz, sr) {
  // a short, soft-edged reflection: a one-pole smear of an impulse
  const i0 = Math.round((ms / 1000) * sr);
  const a = Math.exp((-2 * Math.PI * lpHz) / sr);
  let v = gain * (1 - a);
  for (let i = i0; i < Math.min(h.length, i0 + 64); i++) {
    h[i] += v;
    v *= a;
  }
}

/**
 * Scale h so that its response over 200 Hz .. 2 kHz, where the music lives, averages `gain`
 * (a plain energy norm would let a band-limited tail run several dB hot).
 */
function normalise(h, gain, sr) {
  let n = 1;
  while (n < h.length) n <<= 1;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  re.set(h);
  fft(re, im);
  let s = 0;
  let c = 0;
  for (let k = Math.ceil((200 * n) / sr); k <= (2000 * n) / sr; k++, c++) s += re[k] * re[k] + im[k] * im[k];
  const g = gain / Math.sqrt(s / c || 1);
  for (let i = 0; i < h.length; i++) h[i] *= g;
  const fade = Math.min(h.length, 2400);
  for (let i = 0; i < fade; i++) h[h.length - 1 - i] *= i / fade;
  return h;
}

// the two ears share part of every tail, so the room stays whole when summed to mono
const SHARED = 0.68;
const OWN = Math.sqrt(1 - SHARED * SHARED);

/** Inside the case: early reflections off lid, rim and braces, then a short dense ring. */
export function caseIR(sr = SR) {
  const n = Math.round(0.6 * sr);
  const r = rng('case');
  const tail = () => {
    const h = bandTail(r, n, 150, 3800, 0.5, 0.004, 0.012, sr);
    const low = bandTail(r, n, 90, 600, 0.65, 0.006, 0.02, sr);
    for (let i = 0; i < n; i++) h[i] += 0.5 * low[i];
    return normalise(h, 1, sr);
  };
  const common = tail();
  const make = (taps) => {
    const own = tail();
    const h = new Float32Array(n);
    for (let i = 0; i < n; i++) h[i] = 0.75 * (SHARED * common[i] + OWN * own[i]);
    for (const [ms, g] of taps) addTap(h, ms, g, 5200, sr);
    return normalise(h, 0.55, sr);
  };
  return {
    l: make([[0.83, 0.34], [1.9, -0.28], [3.1, 0.22], [4.4, 0.17], [6.7, -0.15], [9.8, 0.11], [13.1, -0.09]]),
    r: make([[1.07, 0.32], [2.3, -0.27], [2.9, 0.2], [5.1, -0.17], [7.4, 0.14], [10.9, -0.1], [14.6, 0.08]]),
  };
}

/** A concert hall from the front rows: RT60 near 2 s, longer low, shorter high. */
export function hallIR(sr = SR) {
  const n = Math.round(2.7 * sr);
  const r = rng('hall');
  const bands = [
    [110, 320, 2.25, 0.9],
    [320, 1400, 2.0, 1.0],
    [1400, 4200, 1.6, 0.72],
    [4200, 9000, 1.0, 0.32],
  ];
  const tail = () => {
    const h = new Float32Array(n);
    for (const [lo, hi, rt, g] of bands) {
      const b = bandTail(r, n, lo, hi, rt, 0.034, 0.055, sr);
      for (let i = 0; i < n; i++) h[i] += g * b[i];
    }
    return normalise(h, 1, sr);
  };
  const common = tail();
  const make = (taps) => {
    const own = tail();
    const h = new Float32Array(n);
    for (let i = 0; i < n; i++) h[i] = 0.9 * (SHARED * common[i] + OWN * own[i]);
    for (const [ms, g] of taps) addTap(h, ms, g, 4200, sr);
    return normalise(h, 1, sr);
  };
  return {
    l: make([[19, 0.26], [27, -0.2], [34, 0.17], [41, 0.19], [52, -0.14], [63, 0.12], [77, -0.1]]),
    r: make([[22, 0.25], [30, -0.21], [37, 0.16], [46, -0.18], [57, 0.13], [68, -0.11], [81, 0.09]]),
  };
}
