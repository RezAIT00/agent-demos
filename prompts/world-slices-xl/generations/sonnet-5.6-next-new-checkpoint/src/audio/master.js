// Mastering on the rendered samples: rumble and DC removal, loudness to ITU-R BS.1770
// (gated, K-weighted) and a look-ahead limiter that holds the inter-sample peaks.
import { SR } from './dsp.js';

function filter(x, b, a) {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const out = b[0] * v + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = out;
    y[i] = out;
  }
  return y;
}

export function highpass(x, f = 24) {
  const w = (2 * Math.PI * f) / SR, c = Math.cos(w), alpha = Math.sin(w) / Math.SQRT2;
  const a0 = 1 + alpha;
  return filter(x, [(1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0], [1, (-2 * c) / a0, (1 - alpha) / a0]);
}

export function loudness(channels) {
  const weighted = channels.map((x) => filter(
    filter(x, [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]),
    [1, -2, 1], [1, -1.99004745483398, 0.99007225036621]));
  const hop = SR / 10, block = hop * 4;
  const hops = Math.floor(channels[0].length / hop);
  const energy = new Float64Array(hops);
  for (const x of weighted) for (let k = 0; k < hops; k++) {
    let s = 0;
    for (let i = k * hop; i < (k + 1) * hop; i++) s += x[i] * x[i];
    energy[k] += s;
  }
  const z = [];
  for (let k = 0; k + 4 <= hops; k++) z.push((energy[k] + energy[k + 1] + energy[k + 2] + energy[k + 3]) / block);
  const db = (v) => -0.691 + 10 * Math.log10(Math.max(v, 1e-12));
  const mean = (list) => list.reduce((a, v) => a + v, 0) / Math.max(1, list.length);
  const loud = z.filter((v) => db(v) > -70);
  const gate = db(mean(loud)) - 10;
  return db(mean(loud.filter((v) => db(v) > gate)));
}

// four-times oversampling: windowed-sinc interpolators for the three in-between phases
const TAPS = 16;
const PHASES = [1, 2, 3].map((p) => {
  const h = new Float64Array(TAPS * 2);
  for (let k = 0; k < TAPS * 2; k++) {
    const d = k - (TAPS - 1) - p / 4;
    const sinc = d === 0 ? 1 : Math.sin(Math.PI * d) / (Math.PI * d);
    const w = 0.42 + 0.5 * Math.cos((Math.PI * d) / TAPS) + 0.08 * Math.cos((2 * Math.PI * d) / TAPS);
    h[k] = sinc * w;
  }
  return h;
});

// the largest value around each sample, between samples included
export function peaks(channels) {
  const n = channels[0].length;
  const out = new Float32Array(n);
  for (const x of channels) {
    for (let i = 0; i < n; i++) {
      let m = Math.abs(x[i]);
      // only worth interpolating where the signal is loud enough to matter
      if (m > 0.25 || (i + 1 < n && Math.abs(x[i + 1]) > 0.25)) {
        for (const h of PHASES) {
          let v = 0;
          for (let k = 0; k < TAPS * 2; k++) {
            const j = i + k - (TAPS - 1);
            if (j >= 0 && j < n) v += x[j] * h[k];
          }
          if (v < 0) v = -v;
          if (v > m) m = v;
        }
      }
      if (m > out[i]) out[i] = m;
    }
  }
  return out;
}

export function limit(channels, ceiling, { look = 0.005, release = 0.14 } = {}) {
  const n = channels[0].length;
  const L = Math.round(look * SR);
  const p = peaks(channels);
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) need[i] = p[i] > ceiling ? ceiling / p[i] : 1;
  // sliding minimum over [i - L, i + L]
  const low = new Float32Array(n);
  const q = new Int32Array(n);
  let head = 0, tail = 0, next = 0;
  for (let i = 0; i < n; i++) {
    while (next < n && next <= i + L) {
      while (tail > head && need[q[tail - 1]] >= need[next]) tail--;
      q[tail++] = next++;
    }
    while (q[head] < i - L) head++;
    low[i] = need[q[head]];
  }
  const k = 1 - Math.exp(-1 / (release * SR));
  let g = 1;
  for (let i = 0; i < n; i++) { g = Math.min(low[i], g + (1 - g) * k); low[i] = g; }
  // a running mean over [i - L, i + L] turns the steps into smooth ramps that still arrive in time
  const out = channels.map((x) => new Float32Array(n));
  let sum = 0, count = 0, deepest = 1;
  for (let i = 0; i < Math.min(n, L); i++) { sum += low[i]; count++; }
  for (let i = 0; i < n; i++) {
    if (i + L < n) { sum += low[i + L]; count++; }
    if (i - L - 1 >= 0) { sum -= low[i - L - 1]; count--; }
    const gain = Math.min(1, sum / count);
    if (gain < deepest) deepest = gain;
    for (let c = 0; c < channels.length; c++) out[c][i] = channels[c][i] * gain;
  }
  return { channels: out, reduction: 20 * Math.log10(deepest) };
}

export const truePeak = (channels) => {
  let m = 0;
  const p = peaks(channels);
  for (let i = 0; i < p.length; i++) if (p[i] > m) m = p[i];
  return 20 * Math.log10(Math.max(m, 1e-9));
};

export function master(channels, { target = -14, ceilingDb = -1.9, fadeOut = 1.5 } = {}) {
  const n = channels[0].length;
  const clean = channels.map((x) => highpass(highpass(x, 22), 16));
  const inEnd = Math.round(0.012 * SR), outStart = n - Math.round(fadeOut * SR);
  for (const x of clean) {
    for (let i = 0; i < inEnd; i++) x[i] *= i / inEnd;
    for (let i = outStart; i < n; i++) x[i] *= Math.cos(((i - outStart) / (n - 1 - outStart)) * Math.PI / 2);
  }
  const ceiling = Math.pow(10, ceilingDb / 20);
  let gain = Math.pow(10, (target - loudness(clean)) / 20);
  let result = null, lufs = 0;
  for (let pass = 0; pass < 4; pass++) {
    result = limit(clean.map((x) => { const y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = x[i] * gain; return y; }), ceiling);
    lufs = loudness(result.channels);
    if (Math.abs(lufs - target) < 0.04) break;
    gain *= Math.pow(10, (target - lufs) / 20);
  }
  // the very last samples land on silence
  for (const x of result.channels) x[n - 1] = 0;
  return { channels: result.channels, lufs, gain, reduction: result.reduction, peak: truePeak(result.channels) };
}
