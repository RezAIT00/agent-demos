// ───────────────────────────────────────────────────────────────────────────
// Finishing: DC removal, keeping the score under the scene, loudness to
// -14 LUFS (ITU-R BS.1770) and a look-ahead true-peak limiter. Plain
// arithmetic on the rendered samples, so it is as repeatable as the render.
// ───────────────────────────────────────────────────────────────────────────

const SR = 48000;

function biquad(x, b0, b1, b2, a1, a2) {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = o;
    y[i] = o;
  }
  return y;
}

// second-order Butterworth high-pass at 28 Hz: no DC, no wasted sub-bass
export function dcBlock(x) {
  const w = (2 * Math.PI * 28) / SR, c = Math.cos(w), al = Math.sin(w) / Math.SQRT2, a0 = 1 + al;
  return biquad(x, (1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0, (-2 * c) / a0, (1 - al) / a0);
}

// the K weighting of BS.1770 at 48 kHz
export const kWeight = (x) => biquad(biquad(x, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585), 1, -2, 1, -1.99004745483398, 0.99007225036621);

// summed K-weighted power of consecutive 100 ms steps
export function powerSteps(chs, step = SR / 10) {
  const k = chs.map(kWeight);
  const n = Math.floor(k[0].length / step);
  const p = new Float64Array(n);
  for (const c of k)
    for (let s = 0; s < n; s++) {
      let e = 0;
      for (let i = s * step; i < (s + 1) * step; i++) e += c[i] * c[i];
      p[s] += e / step;
    }
  return p;
}

const lufs = (p) => -0.691 + 10 * Math.log10(Math.max(p, 1e-12));

export function integrated(chs) {
  const p = powerSteps(chs);
  const blocks = [];
  for (let i = 0; i + 4 <= p.length; i++) blocks.push((p[i] + p[i + 1] + p[i + 2] + p[i + 3]) / 4);
  const mean = (a) => a.reduce((s, v) => s + v, 0) / Math.max(a.length, 1);
  const loud = blocks.filter((v) => lufs(v) > -70);
  const gate = lufs(mean(loud)) - 10;
  return lufs(mean(loud.filter((v) => lufs(v) > gate)));
}

// 4x oversampling filter for peaks between samples
const PHASES = [1, 2, 3].map((ph) => {
  const taps = 16, h = new Float32Array(taps);
  let sum = 0;
  for (let i = 0; i < taps; i++) {
    const x = i - (taps / 2 - 1) - ph / 4;
    const win = 0.5 + 0.5 * Math.cos((Math.PI * x) / (taps / 2));
    h[i] = (Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * win;
    sum += h[i];
  }
  for (let i = 0; i < taps; i++) h[i] /= sum;
  return h;
});

// largest magnitude at or just after each sample, including between samples
export function truePeaks(chs) {
  const n = chs[0].length;
  const out = new Float32Array(n);
  for (const c of chs) {
    for (let i = 0; i < n; i++) {
      let m = Math.abs(c[i]);
      if (i >= 7 && i + 8 < n)
        for (const h of PHASES) {
          let v = 0;
          for (let k = 0; k < 16; k++) v += h[k] * c[i - 7 + k];
          const a = Math.abs(v);
          if (a > m) m = a;
        }
      if (m > out[i]) out[i] = m;
    }
  }
  return out;
}

export const dbtp = (chs) => {
  const p = truePeaks(chs);
  let m = 0;
  for (let i = 0; i < p.length; i++) if (p[i] > m) m = p[i];
  return 20 * Math.log10(Math.max(m, 1e-9));
};

// gain that never lets a true peak over the ceiling: it reaches down 5 ms
// early and recovers over about a tenth of a second
function limit(chs, ceiling) {
  const n = chs[0].length;
  const peaks = truePeaks(chs);
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    // a peak between i and i+1 must be covered on both sides
    const p = Math.max(peaks[i], i > 0 ? peaks[i - 1] : 0);
    need[i] = p > ceiling ? ceiling / p : 1;
  }
  const look = Math.round(SR * 0.005);
  // sliding minimum over the look-ahead window
  const low = new Float32Array(n);
  const q = new Int32Array(n);
  let head = 0, tail = 0, j = 0;
  for (let i = 0; i < n; i++) {
    for (; j < Math.min(n, i + look); j++) {
      while (tail > head && need[q[tail - 1]] >= need[j]) tail--;
      q[tail++] = j;
    }
    while (q[head] < i) head++;
    low[i] = need[q[head]];
  }
  // released slowly, then averaged over the window so it arrives smoothly
  const rel = 1 - Math.exp(-1 / (0.11 * SR));
  let g = 1;
  for (let i = 0; i < n; i++) {
    g = low[i] < g ? low[i] : g + (low[i] - g) * rel;
    low[i] = g;
  }
  const out = new Float32Array(n);
  let acc = look;
  for (let i = 0; i < n; i++) {
    acc += low[i] - (i >= look ? low[i - look] : 1);
    out[i] = Math.min(1, acc / look);
  }
  return chs.map((c) => {
    const y = new Float32Array(n);
    for (let i = 0; i < n; i++) y[i] = c[i] * out[i];
    return y;
  });
}

// keep the score at least `under` dB below the scene, moment by moment
export function duckUnder(score, scene, under = 5) {
  const ps = powerSteps(scene), pm = powerSteps(score);
  const n = ps.length;
  const around = (p, i) => {
    let s = 0, c = 0;
    for (let k = -4; k <= 4; k++) if (i + k >= 0 && i + k < n) { s += p[i + k]; c++; }
    return s / c;
  };
  const raw = Array.from({ length: n }, (_, i) => Math.min(1, Math.sqrt((around(ps, i) * Math.pow(10, -under / 10)) / Math.max(around(pm, i), 1e-12))));
  // dip early, come back gently
  const g = raw.map((_, i) => Math.min(...raw.slice(Math.max(0, i - 2), i + 4)));
  for (let pass = 0; pass < 2; pass++) for (let i = 1; i < n; i++) g[i] = Math.min(g[i], g[i - 1] + 0.09);
  for (let i = n - 2; i >= 0; i--) g[i] = Math.min(g[i], g[i + 1] + 0.09);
  const step = score[0].length / n;
  const out = score.map((c) => {
    const y = new Float32Array(c.length);
    for (let i = 0; i < c.length; i++) {
      const f = Math.max(0, Math.min(n - 1, i / step - 0.5));
      const a = Math.floor(f), b = Math.min(n - 1, a + 1);
      y[i] = c[i] * (g[a] + (g[b] - g[a]) * (f - a));
    }
    return y;
  });
  return { score: out, gain: g };
}

export function master(chs, { target = -14, ceilingDb = -2.0 } = {}) {
  const clean = chs.map(dcBlock);
  const ceiling = Math.pow(10, ceilingDb / 20);
  let gain = Math.pow(10, (target - integrated(clean)) / 20);
  let out = null, got = 0;
  for (let pass = 0; pass < 4; pass++) {
    out = limit(clean.map((c) => c.map((v) => v * gain)), ceiling);
    got = integrated(out);
    if (Math.abs(got - target) < 0.05) break;
    gain *= Math.pow(10, (target - got) / 20);
  }
  // no step at either end of the file
  const inN = Math.round(SR * 0.004), outN = Math.round(SR * 1.3);
  for (const c of out) {
    for (let i = 0; i < inN; i++) c[i] *= i / inN;
    for (let i = 0; i < outN; i++) c[c.length - 1 - i] *= Math.sin((i / outN) * (Math.PI / 2)) ** 2;
  }
  return { channels: out, lufs: integrated(out), truePeak: dbtp(out) };
}

// 24-bit PCM WAV
export function wav24(channels, rate = SR) {
  const n = channels[0].length, chn = channels.length;
  const bytes = n * chn * 3;
  const buf = new ArrayBuffer(44 + bytes);
  const v = new DataView(buf);
  const str = (at, s) => { for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i)); };
  str(0, 'RIFF');
  v.setUint32(4, 36 + bytes, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, chn, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * chn * 3, true);
  v.setUint16(32, chn * 3, true);
  v.setUint16(34, 24, true);
  str(36, 'data');
  v.setUint32(40, bytes, true);
  const u8 = new Uint8Array(buf, 44);
  let o = 0;
  for (let i = 0; i < n; i++)
    for (let c = 0; c < chn; c++) {
      const s = Math.max(-8388608, Math.min(8388607, Math.round(channels[c][i] * 8388607)));
      u8[o++] = s & 255;
      u8[o++] = (s >> 8) & 255;
      u8[o++] = (s >> 16) & 255;
    }
  return new Uint8Array(buf);
}
