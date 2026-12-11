// Mastering in code: ITU-R BS.1770 loudness, a slow fader, filtering that wraps around the
// loop point, and a look-ahead true-peak limiter.
import { SR, filter, biquad } from './dsp.js';

// K weighting at 48 kHz (BS.1770-4)
const K1 = { b0: 1.53512485958697, b1: -2.69169618940638, b2: 1.19839281085285, a1: -1.69065929318241, a2: 0.73248077421585 };
const K2 = { b0: 1, b1: -2, b2: 1, a1: -1.99004745483398, a2: 0.99007225036621 };

/** Process a loop: run in with the end of the signal first, so there is no seam. */
export function circular(x, fn, preSeconds = 2) {
  const n = x.length;
  const pre = Math.min(n, Math.round(preSeconds * SR));
  const y = new Float32Array(n + pre);
  y.set(x.subarray(n - pre), 0);
  y.set(x, pre);
  fn(y);
  x.set(y.subarray(pre));
  return x;
}

/** Mean-square of the K-weighted stereo signal in 100 ms steps, treating it as a loop. */
function kSteps(L, R) {
  const step = SR / 10;
  const n = Math.floor(L.length / step);
  const e = new Float64Array(n);
  for (const ch of [L, R]) {
    const y = Float32Array.from(ch);
    circular(y, (b) => {
      filter(b, K1);
      filter(b, K2);
    });
    for (let s = 0; s < n; s++) {
      let sum = 0;
      for (let i = s * step; i < (s + 1) * step; i++) sum += y[i] * y[i];
      e[s] += sum / step;
    }
  }
  return e;
}

const lk = (ms) => -0.691 + 10 * Math.log10(ms + 1e-12);

/** Gated integrated loudness (LUFS). */
export function integrated(L, R) {
  const e = kSteps(L, R);
  const blocks = [];
  for (let i = 0; i + 4 <= e.length; i++) blocks.push((e[i] + e[i + 1] + e[i + 2] + e[i + 3]) / 4);
  const abs = blocks.filter((b) => lk(b) > -70);
  const mean = abs.reduce((s, b) => s + b, 0) / (abs.length || 1);
  const rel = lk(mean) - 10;
  const kept = abs.filter((b) => lk(b) > rel);
  return lk(kept.reduce((s, b) => s + b, 0) / (kept.length || 1));
}

/** Short-term loudness (3 s, centred) every 100 ms, around the loop. */
export function shortTerm(L, R, seconds = 3) {
  const e = kSteps(L, R);
  const w = Math.round(seconds * 10);
  const n = e.length;
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = 0; k < w; k++) s += e[(i + k - (w >> 1) + n) % n];
    out[i] = lk(s / w);
  }
  return out;
}

/** Periodic smoothing of a gain track (one value per 100 ms) with a Gaussian of sigma s. */
export function smoothLoop(v, sigma) {
  const n = v.length;
  const r = Math.ceil(sigma * 30);
  const w = [];
  let norm = 0;
  for (let k = -r; k <= r; k++) {
    const g = Math.exp(-0.5 * (k / (sigma * 10)) ** 2);
    w.push(g);
    norm += g;
  }
  return Float64Array.from(v, (_, i) => {
    let s = 0;
    for (let k = -r; k <= r; k++) s += w[k + r] * v[(i + k + 10 * n) % n];
    return s / norm;
  });
}

/** Multiply by a gain track given in dB every 100 ms (linear between points, periodic). */
export function applyGainTrack(L, R, track) {
  const step = SR / 10;
  const n = track.length;
  for (let i = 0; i < L.length; i++) {
    const p = i / step - 0.5;
    const k = Math.floor(p);
    const u = p - k;
    const a = track[(k + n) % n];
    const b = track[(k + 1 + n) % n];
    const g = 10 ** ((a + (b - a) * u) / 20);
    L[i] *= g;
    R[i] *= g;
  }
}

// ---- true peak and limiting ---------------------------------------------------------------
const OS = 4;
const FIR = 16;
let phases = null;
function oversampler() {
  if (phases) return phases;
  phases = [];
  for (let p = 1; p < OS; p++) {
    const h = new Float64Array(FIR);
    let sum = 0;
    for (let k = 0; k < FIR; k++) {
      const d = k - (FIR / 2 - 1) - p / OS;
      const s = Math.sin(Math.PI * d) / (Math.PI * d);
      const win = 0.5 + 0.5 * Math.cos((Math.PI * d) / (FIR / 2));
      h[k] = s * win;
      sum += h[k];
    }
    for (let k = 0; k < FIR; k++) h[k] /= sum;
    phases.push(h);
  }
  return phases;
}

/** Largest magnitude of x around sample i, including the values between samples. */
function peaks(x) {
  const ph = oversampler();
  const n = x.length;
  const out = new Float32Array(n);
  const half = FIR / 2 - 1;
  for (let i = 0; i < n; i++) {
    let m = Math.abs(x[i]);
    // only bother between samples where it could matter
    if (Math.abs(x[i]) + Math.abs(x[(i + 1) % n]) > 0.5) {
      for (const h of ph) {
        let s = 0;
        for (let k = 0; k < FIR; k++) s += h[k] * x[(i - half + k + n) % n];
        m = Math.max(m, Math.abs(s));
      }
    }
    out[i] = m;
  }
  return out;
}

export function truePeak(L, R) {
  let m = 0;
  for (const ch of [L, R]) for (const v of peaks(ch)) if (v > m) m = v;
  return 20 * Math.log10(m + 1e-12);
}

/** Stereo-linked look-ahead limiter on a loop. ceiling in dB true peak. */
export function limit(L, R, ceiling = -1.3, lookMs = 4, releaseMs = 120) {
  const n = L.length;
  const c = 10 ** (ceiling / 20);
  const pl = peaks(L);
  const pr = peaks(R);
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    // the interpolated peak after sample i also belongs to sample i + 1
    const j = (i - 1 + n) % n;
    const p = Math.max(pl[i], pr[i], pl[j], pr[j]);
    need[i] = p > c ? c / p : 1;
  }
  const la = Math.round((lookMs / 1000) * SR);
  // minimum over [i, i + la] by a monotonic queue, wrapping around
  const ahead = new Float32Array(n);
  const q = new Int32Array(n + la + 1);
  let head = 0;
  let tail = 0;
  const val = (i) => need[i % n];
  for (let i = n + la - 1; i >= 0; i--) {
    while (tail > head && val(q[tail - 1]) >= val(i)) tail--;
    q[tail++] = i;
    while (q[head] > i + la) head++;
    if (i < n) ahead[i] = val(q[head]);
  }
  // release (one pole, upward only), then average over the look-ahead to round the corners
  const rel = Math.exp(-1 / ((releaseMs / 1000) * SR));
  const g = new Float32Array(n);
  let s = 1;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      s = ahead[i] < s ? ahead[i] : ahead[i] + (s - ahead[i]) * rel;
      g[i] = s;
    }
  }
  let acc = 0;
  for (let k = 0; k < la; k++) acc += g[(n - 1 - k) % n];
  let minGain = 1;
  let over1 = 0;
  let over3 = 0;
  let deepestAt = 0;
  const smooth = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    acc += g[i] - g[(i - la + n) % n];
    smooth[i] = acc / la;
  }
  for (let i = 0; i < n; i++) {
    L[i] *= smooth[i];
    R[i] *= smooth[i];
    if (smooth[i] < minGain) {
      minGain = smooth[i];
      deepestAt = i;
    }
    if (smooth[i] < 0.891) over1++;
    if (smooth[i] < 0.708) over3++;
  }
  return { db: 20 * Math.log10(minGain), at: deepestAt / SR, over1: over1 / SR, over3: over3 / SR };
}

/** Corrective filtering of the whole mix. */
export function equalise(ch) {
  return circular(ch, (y) => {
    // 4th order Butterworth high-pass: no DC, no subsonic wallowing
    filter(y, biquad('hp', 40, 0.541));
    filter(y, biquad('hp', 40, 1.307));
    filter(y, biquad('lowshelf', 110, 0.7, -2.5));
    filter(y, biquad('highshelf', 2800, 0.6, 3.5));
    filter(y, biquad('highshelf', 5500, 0.7, 3));
    filter(y, biquad('lp', 13000, 0.6));
    filter(y, biquad('lp', 17000, 0.7));
  });
}
