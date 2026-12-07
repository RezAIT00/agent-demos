// The soundtrack, synthesised from the same forward pass as the picture. Pure arithmetic on
// Float32Arrays: no samples, no Web Audio, seeded noise only, so the page and the renderer
// produce the very same 60 seconds every time.
//
// F major, 72 beats per minute, eighteen bars. A seven-note tune sings the rhythm of
// "hap-pi-ly e-ver af-ter"; it is heard three times without its last two notes and only
// completes when the model chooses " after", on the downbeat of bar seventeen.
import { L, H, FF } from '../model/engine.js';
import { FIRE_T, FOREST_T, LENS_T, CHOICE_T } from '../times.js';

export const SR = 48000;
const DUR = 60;
const N = DUR * SR;
const BEAT = 60 / 72, BAR = 4 * BEAT;
const bar = (b, beat = 0) => (b - 1) * BAR + beat * BEAT;       // bars count from 1

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------------------------------------------------------------- building blocks
const TABLE = 8192;
const SINE = new Float32Array(TABLE + 1);
for (let i = 0; i <= TABLE; i++) SINE[i] = Math.sin((i / TABLE) * Math.PI * 2);
const sine = (phase) => {
  const x = (phase - Math.floor(phase)) * TABLE, i = x | 0;
  return SINE[i] + (SINE[i + 1] - SINE[i]) * (x - i);
};

function rng(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// RBJ biquad, applied in place
function biquad(buf, type, f, q = 0.707, gainDb = 0) {
  const w = 2 * Math.PI * f / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q);
  const A = Math.pow(10, gainDb / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
  else {
    const sq = 2 * Math.sqrt(A) * al, sign = type === 'lowshelf' ? 1 : -1;
    b0 = A * ((A + 1) - sign * (A - 1) * c + sq);
    b1 = sign * 2 * A * ((A - 1) - sign * (A + 1) * c);
    b2 = A * ((A + 1) - sign * (A - 1) * c - sq);
    a0 = (A + 1) + sign * (A - 1) * c + sq;
    a1 = sign * -2 * ((A - 1) + sign * (A + 1) * c);
    a2 = (A + 1) + sign * (A - 1) * c - sq;
  }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2 + 1e-25;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    buf[i] = y;
  }
}

// a stereo bus with its own reverb send
class Bus {
  constructor(send) {
    this.l = new Float32Array(N); this.r = new Float32Array(N); this.send = send;
  }
}

const panGains = (pan) => {
  const a = (pan + 1) * Math.PI / 4;
  return [Math.cos(a), Math.sin(a)];
};

// raised-cosine attack, optional hold, exponential decay, raised-cosine release
const ramp = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, x)));

// A struck or plucked tone: partials [ratio, amplitude, decay seconds]
function strike(bus, t0, freq, gain, partials, { attack = 0.008, pan = 0, length = null } = {}) {
  const [gl, gr] = panGains(pan);
  const longest = Math.max(...partials.map((p) => p[2]));
  const dur = length ?? Math.min(longest * 4.2, DUR - t0);
  const s0 = Math.max(0, Math.round(t0 * SR)), s1 = Math.min(N, Math.round((t0 + dur) * SR));
  for (const [ratio, amp, decay0] of partials) {
    const f = freq * ratio;
    if (f > 11000 || amp <= 0) continue;
    // anything above 2 kHz is only a glint: gone well inside half a second
    const decay = f > 2000 ? Math.min(decay0, 0.095) : decay0;
    const k = Math.exp(-1 / (decay * SR));
    let env = 1, phase = (ratio * 0.137) % 1;
    const inc = f / SR;
    for (let s = s0; s < s1; s++) {
      const age = (s - s0) / SR, left = (s1 - s) / SR;
      let a = env;
      if (age < attack) a *= ramp(age / attack);
      if (left < 0.04) a *= ramp(left / 0.04);
      const v = sine(phase) * a * amp * gain;
      bus.l[s] += v * gl; bus.r[s] += v * gr;
      phase += inc; env *= k;
    }
  }
}

// A held, breathing tone made of harmonics. Left and right wander by a few cents on their
// own slow vibrato, which widens the sound without ever cancelling in mono.
function sustain(bus, t0, t1, freq, gain, harmonics, { attack = 0.9, release = 1.4, pan = 0, vib = 0.0016, rate = 4.4, seed = 0, tremolo = 0.06, swell = null } = {}) {
  const [gl, gr] = panGains(pan);
  harmonics = harmonics.filter(([ratio]) => freq * ratio < 1900);
  const s0 = Math.max(0, Math.round(t0 * SR)), s1 = Math.min(N, Math.round((t1 + release) * SR));
  const rnd = rng(1000 + seed);
  const phL = harmonics.map(() => rnd()), phR = harmonics.map((_, i) => phL[i] + 0.11 * (rnd() - 0.5));
  const vL = rnd(), vR = rnd(), tp = rnd();
  const BLOCK = 64;
  let dl = 1, dr = 1, am = 1;
  for (let s = s0; s < s1; s++) {
    const t = s / SR;
    if ((s - s0) % BLOCK === 0) {
      dl = 1 + vib * sine(vL + t * rate);
      dr = 1 + vib * sine(vR + t * (rate * 1.07));
      am = 1 + tremolo * sine(tp + t * 0.23);
    }
    let a = ramp((t - t0) / attack);
    if (t > t1) a *= 1 - ramp((t - t1) / release);
    if (swell) a *= swell(t);
    a *= gain * am;
    let l = 0, r = 0;
    for (let h = 0; h < harmonics.length; h++) {
      const [ratio, amp] = harmonics[h];
      phL[h] += freq * ratio * dl / SR;
      phR[h] += freq * ratio * dr / SR;
      l += sine(phL[h]) * amp; r += sine(phR[h]) * amp;
    }
    bus.l[s] += l * a * gl; bus.r[s] += r * a * gr;
  }
}

// soft broadband air, band-limited well below the harsh region
function air(bus, t0, t1, gain, f0, f1, seed, { pan0 = 0, pan1 = 0 } = {}) {
  const rnd = rng(seed);
  const s0 = Math.max(0, Math.round(t0 * SR)), s1 = Math.min(N, Math.round(t1 * SR));
  let low = 0, band = 0, low2 = 0;
  for (let s = s0; s < s1; s++) {
    const u = (s - s0) / (s1 - s0);
    const f = f0 * Math.pow(f1 / f0, u);
    const g = 2 * Math.sin(Math.PI * f / SR);
    const x = rnd() * 2 - 1;
    low += g * band;
    const high = x - low - 1.1 * band;
    band += g * high;
    low2 += (band - low2) * 0.22;
    const env = Math.pow(Math.sin(Math.PI * u), 2.0);
    const [gl, gr] = panGains(pan0 + (pan1 - pan0) * u);
    bus.l[s] += low2 * env * gain * gl; bus.r[s] += low2 * env * gain * gr;
  }
}

// a brushed tick: a few tens of milliseconds of soft, airy noise
function brush(bus, t0, gain, seed, pan = 0, decay = 0.035, centre = 4300) {
  const rnd = rng(seed);
  const [gl, gr] = panGains(pan);
  const s0 = Math.max(0, Math.round(t0 * SR)), s1 = Math.min(N, s0 + Math.round(decay * 7 * SR));
  const g = 2 * Math.sin(Math.PI * centre / SR);
  let low = 0, band = 0;
  for (let s = s0; s < s1; s++) {
    const age = (s - s0) / SR;
    low += g * band;
    const high = (rnd() * 2 - 1) - low - 0.9 * band;
    band += g * high;
    const v = band * ramp(age / 0.007) * Math.exp(-age / decay) * gain;
    bus.l[s] += v * gl; bus.r[s] += v * gr;
  }
}

// the deep soft impact kept for the two big moments
function thump(bus, t0, gain, from = 66, to = 43) {
  const s0 = Math.round(t0 * SR), s1 = Math.min(N, s0 + Math.round(2.2 * SR));
  let phase = 0;
  for (let s = s0; s < s1; s++) {
    const age = (s - s0) / SR;
    const f = to + (from - to) * Math.exp(-age * 9);
    phase += f / SR;
    const env = ramp(age / 0.018) * Math.exp(-age / 0.55) * ramp((2.2 - age) / 0.3);
    const v = (sine(phase) + 0.22 * sine(phase * 2)) * env * gain;
    bus.l[s] += v; bus.r[s] += v;
  }
}

// ---------------------------------------------------------------- reverb
// an 8-line feedback delay network behind four diffusers
function reverb(inL, inR, { t60 = 3.0, damp = 4300, pre = 0.024 } = {}) {
  const lens = [1433, 1637, 1867, 2111, 2381, 2677, 2999, 3323];
  const lines = lens.map((n) => new Float32Array(n + 64));
  const gains = lens.map((n) => Math.pow(10, -3 * n / (SR * t60)));
  const idx = lens.map(() => 0);
  const lp = new Float64Array(8);
  const a = Math.exp(-2 * Math.PI * damp / SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const diffuse = [[142, 0.62], [107, 0.62], [379, 0.55], [277, 0.55]].map(([n, g]) => [new Float32Array(n), n, g, 0]);
  const preN = Math.round(pre * SR);
  const x = new Float64Array(8);
  for (let s = 0; s < N; s++) {
    let u = s >= preN ? (inL[s - preN] + inR[s - preN]) * 0.5 : 0;
    for (const d of diffuse) {
      const [buf, n, g] = d;
      const v = buf[d[3]];
      const y = -g * u + v;
      buf[d[3]] = u + g * y;
      d[3] = (d[3] + 1) % n;
      u = y;
    }
    for (let i = 0; i < 8; i++) {
      const L2 = lines[i].length;
      // two of the lines drift by a few samples so no mode can ring
      const mod = i === 2 || i === 5 ? 6 * sine(s / SR * (i === 2 ? 0.61 : 0.43)) : 0;
      let r = idx[i] - lens[i] + mod;
      while (r < 0) r += L2;
      const r0 = Math.floor(r), f = r - r0;
      x[i] = lines[i][r0 % L2] * (1 - f) + lines[i][(r0 + 1) % L2] * f;
    }
    outL[s] = (x[0] - x[2] + x[4] - x[6]) * 0.5;
    outR[s] = (x[1] - x[3] + x[5] - x[7]) * 0.5;
    // Hadamard mix
    for (let h = 1; h < 8; h <<= 1) for (let i = 0; i < 8; i += h << 1) for (let j = i; j < i + h; j++) {
      const p = x[j], q = x[j + h]; x[j] = p + q; x[j + h] = p - q;
    }
    for (let i = 0; i < 8; i++) {
      const v = x[i] * 0.35355339;
      lp[i] = v * (1 - a) + lp[i] * a + 1e-25;
      lines[i][idx[i]] = u * (i % 2 ? -0.5 : 0.5) + lp[i] * gains[i];
      idx[i] = (idx[i] + 1) % lines[i].length;
    }
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- loudness (BS.1770)
function kWeight(src) {
  const b = Float32Array.from(src);
  biquad(b, 'highshelf', 1681.97, 0.7071, 3.999);
  biquad(b, 'hp', 38.135, 0.5003);
  return b;
}
export function loudness(left, right) {
  const a = kWeight(left), b = kWeight(right);
  const block = Math.round(0.4 * SR), hop = Math.round(0.1 * SR);
  const p = [];
  for (let s = 0; s + block <= a.length; s += hop) {
    let q = 0;
    for (let i = s; i < s + block; i++) q += a[i] * a[i] + b[i] * b[i];
    p.push(q / block);
  }
  const lk = (q) => -0.691 + 10 * Math.log10(q + 1e-20);
  const gated = p.filter((q) => lk(q) > -70);
  const mean = (v) => v.reduce((s, q) => s + q, 0) / Math.max(1, v.length);
  const rel = lk(mean(gated)) - 10;
  return lk(mean(gated.filter((q) => lk(q) > rel)));
}

// peak look-ahead limiter working on 4x oversampled peaks
function limit(left, right, ceiling) {
  const n = left.length;
  const need = new Float32Array(n).fill(1);
  const taps = [];
  for (const frac of [0.25, 0.5, 0.75]) {
    const h = [];
    for (let k = -7; k <= 8; k++) {
      const x = k - frac;
      h.push(Math.sin(Math.PI * x) / (Math.PI * x) * (0.5 + 0.5 * Math.cos(Math.PI * x / 8.5)));
    }
    taps.push(h);
  }
  for (const ch of [left, right]) {
    for (let i = 0; i < n; i++) {
      let peak = Math.abs(ch[i]);
      if (peak > ceiling * 0.6) {
        for (const h of taps) {
          let v = 0;
          for (let k = -7; k <= 8; k++) { const j = i + k; if (j >= 0 && j < n) v += ch[j] * h[k + 7]; }
          peak = Math.max(peak, Math.abs(v));
        }
      }
      if (peak > ceiling) need[i] = Math.min(need[i], ceiling / peak);
    }
  }
  // attack over 6 ms of look-ahead, release over 180 ms
  const look = Math.round(0.006 * SR);
  const g = new Float32Array(n);
  const queue = [];
  let head = 0;
  for (let i = n - 1; i >= 0; i--) {
    while (queue.length > head && need[queue[queue.length - 1]] >= need[i]) queue.pop();
    queue.push(i);
    while (queue[head] > i + look) head++;
    g[i] = need[queue[head]];
  }
  const rel = Math.exp(-1 / (0.18 * SR));
  let cur = 1, smooth = 1;
  const atk = Math.exp(-1 / (0.0015 * SR));
  for (let i = 0; i < n; i++) {
    cur = g[i] < cur ? g[i] : g[i] + (cur - g[i]) * rel;
    smooth = cur < smooth ? cur + (smooth - cur) * atk : cur;
    const k = Math.min(smooth, need[i]);
    left[i] *= k; right[i] *= k;
  }
}

// ---------------------------------------------------------------- the data
function gather(d) {
  const n = d.n, f = d.focus;
  // per layer and head: the strongest weight the followed token puts on an earlier token
  const heads = [];
  for (let l = 0; l < L; l++) {
    const row = [];
    for (let h = 0; h < H; h++) {
      let w = 0;
      for (let k = 0; k < f; k++) w = Math.max(w, d.attn[((l * H + h) * n + f) * n + k]);
      row.push(w);
    }
    heads.push(row);
  }
  // per layer: the neurons that fired hardest for it
  let amax = 1e-6;
  const neurons = [];
  for (let l = 0; l < L; l++) {
    const acts = [];
    for (let i = 0; i < FF; i++) {
      const a = d.mlp[(l * n + f) * FF + i];
      if (a > 0) acts.push([a, i]);
    }
    acts.sort((x, y) => y[0] - x[0]);
    amax = Math.max(amax, acts.length ? acts[0][0] : 0);
    neurons.push({ top: acts.slice(0, 14), dense: acts.filter((x) => acts[0] && x[0] > acts[0][0] * 0.15).length });
  }
  const norms = [];
  let nmax = 1e-6;
  for (let l = 0; l <= L; l++) { const v = d.residNorm[2 * l * n + f]; norms.push(v); nmax = Math.max(nmax, v); }
  const lensTop = d.lens.map((x) => x.ids[0]);
  return { heads, neurons, amax, norms: norms.map((v) => v / nmax), lensTop, answer: d.final.ids[0] };
}

// ---------------------------------------------------------------- the score
// one chord per bar: pad voicing, drone root, and the notes small sounds may use
const F_PENTA = [65, 67, 69, 72, 74, 77, 79, 81, 84, 86];
const CHORDS = [
  null,
  { t: bar(1), pad: [53, 57, 60, 67], root: 41, pool: F_PENTA },                    // 1  F add9
  { t: bar(2), pad: [50, 57, 60, 65], root: 38, pool: F_PENTA },                    // 2  Dm7
  { t: bar(3), pad: [46, 57, 62, 65], root: 46, pool: F_PENTA },                    // 3  Bbmaj7
  { t: bar(4), pad: [48, 55, 60, 65], root: 36, pool: [67, 72, 74, 77, 79, 84] },   // 4  Csus4
  { t: bar(5), pad: [50, 57, 60, 64], root: 38, pool: [65, 69, 72, 74, 76, 81, 84] },       // 5  Dm9
  { t: bar(6, 0.5), pad: [46, 58, 62, 65, 72], root: 46, pool: F_PENTA },           // 6  Bbmaj9: the lift
  { t: bar(7), pad: [45, 55, 60, 65], root: 45, pool: F_PENTA },                // 7  F/A
  { t: bar(8), pad: [43, 55, 58, 62, 65], root: 43, pool: [67, 70, 74, 77, 79, 82, 81] },   // 8  Gm7
  { t: bar(9), pad: [46, 53, 57, 62], root: 46, pool: F_PENTA },                    // 9  Bbmaj7
  { t: bar(10), pad: [50, 53, 57, 60], root: 38, pool: [65, 69, 72, 74, 77, 81, 84] },      // 10 Dm7 (the flight)
  { t: bar(11), pad: [43, 53, 58, 62, 69], root: 43, pool: [67, 70, 74, 77, 79, 81, 69] },  // 11 Gm9
  { t: bar(12), pad: [48, 55, 58, 62, 65], root: 36, pool: [67, 72, 74, 77, 79, 84] },      // 12 C9sus4
  { t: bar(13), pad: [46, 53, 57, 62, 72], root: 46, pool: F_PENTA },               // 13 Bbmaj9: the Crown
  { t: bar(14), pad: [45, 52, 55, 60, 64], root: 45, pool: [69, 72, 74, 76, 79, 81, 84] },  // 14 Am7
  { t: bar(15), pad: [43, 50, 58, 65, 69], root: 43, pool: [67, 70, 74, 77, 79, 81] },      // 15 Gm9
  { t: bar(16), pad: [48, 53, 58, 62, 67], root: 36, pool: [67, 72, 74, 77, 79] },          // 16 C11
  { t: bar(17), pad: [53, 57, 60, 67, 72], root: 41, pool: F_PENTA },               // 17 F: the answer
  { t: bar(18), pad: [53, 57, 60, 65, 69], root: 41, pool: [65, 69, 72, 77, 81] },  // 18 F
];
const chordAt = (t) => {
  let c = CHORDS[1];
  for (let b = 1; b < CHORDS.length; b++) if (CHORDS[b].t <= t + 1e-6) c = CHORDS[b];
  return c;
};

const PAD = (bright) => [[1, 1], [2, 0.34 * bright + 0.1], [3, 0.16 * bright], [4, 0.09 * bright], [5, 0.04 * bright], [6, 0.022 * bright]];
const FELT = (b) => [[1, 1, 0.75], [2, 0.40 * b, 0.42], [3, 0.24 * b, 0.22], [4, 0.16 * b, 0.15], [5, 0.10 * b, 0.11], [7, 0.05 * b, 0.07], [9, 0.022 * b, 0.04]];
const VIBE = (b) => [[1, 1, 1.35], [2, 0.18 + 0.24 * b, 0.8], [3, 0.22 * b, 0.45], [4.0, 0.12 * b, 0.3], [6.2, 0.07 * b, 0.12], [9.1, 0.025 * b, 0.06]];
const GLASS = [[1, 1, 0.55], [2.0, 0.18, 0.3], [2.76, 0.14, 0.14], [5.4, 0.07, 0.09], [8.9, 0.03, 0.05]];
const CHIME = [[1, 1, 1.7], [2.0, 0.34, 1.0], [3.0, 0.16, 0.55], [4.2, 0.09, 0.28], [5.4, 0.05, 0.16], [7.9, 0.025, 0.09]];
const BELL = [[0.5, 0.45, 3.4], [1, 1, 3.0], [2.0, 0.40, 2.1], [2.52, 0.14, 1.4], [3.0, 0.18, 1.0], [4.0, 0.12, 0.7], [5.34, 0.07, 0.4], [6.7, 0.045, 0.25], [8.9, 0.025, 0.14]];

// a sung vowel: harmonics weighted by two low formants, nothing sharp above them
function vowel(freq) {
  const out = [];
  for (let k = 1; k <= 14; k++) {
    const f = freq * k;
    if (f > 1900) break;
    const formant = Math.exp(-Math.pow((f - 620) / 260, 2)) + 0.55 * Math.exp(-Math.pow((f - 1040) / 240, 2)) + 0.05;
    out.push([k, formant / Math.pow(k, 0.75) + (k === 1 ? 0.5 : 0)]);
  }
  return out;
}

export function renderScore(d, onProgress = () => {}) {
  const data = gather(d);
  const rnd = rng(20261206);
  const bus = { pad: new Bus(0.45), drone: new Bus(0.08), mallet: new Bus(0.42), glass: new Bus(0.6), bell: new Bus(0.55), choir: new Bus(0.65), air: new Bus(0.35), sub: new Bus(0.05) };

  // ---- pads: warm, slowly building, voices moving by small steps
  const level = [0, 0.062, 0.060, 0.074, 0.078, 0.062, 0.078, 0.064, 0.064, 0.066, 0.058, 0.070, 0.078, 0.094, 0.088, 0.090, 0.100, 0.098, 0.082];
  // how long each chord lingers into the next: briefly where a held note would rub
  const linger = (b) => (b === 5 || b === 16 ? 0.22 : b === 18 ? 0.2 : 0.62);
  const bright = [0, 0.5, 0.45, 0.55, 0.65, 0.55, 0.9, 0.7, 0.7, 0.75, 0.55, 0.8, 0.9, 1.0, 0.85, 0.9, 1.0, 1.0, 0.8];
  for (let b = 1; b <= 18; b++) {
    const c = CHORDS[b];
    const next = b < 18 ? CHORDS[b + 1].t : DUR - 0.2;
    const quick = b === 6 || b === 17;
    c.pad.forEach((m, i) => {
      // bar 4: the fourth of the Csus gives way to the third halfway through
      const sus = b === 4 && m === 65;
      sustain(bus.pad, c.t, sus ? bar(4, 2) - 0.1 : next - (quick ? 0 : 0.05), mtof(m), level[b] * (i === 0 ? 0.8 : 1) / Math.sqrt(c.pad.length / 4), PAD(bright[b]), {
        attack: b === 1 ? 0.12 : quick ? 0.18 : b === 7 ? 0.5 : 0.6, release: sus ? 0.25 : linger(b),
        pan: (i % 2 ? 1 : -1) * Math.min(0.5, i * 0.16), seed: b * 10 + i,
      });
    });
  }
  sustain(bus.pad, bar(4, 2), bar(5) - 0.05, mtof(64), 0.055, PAD(0.6), { attack: 0.3, release: 0.5, pan: 0.2, seed: 44 });
  // voices rise under the first sight of the whole machine
  [[3, [65, 69, 74]], [4, [67, 72]]].forEach(([b, notes]) => {
    notes.forEach((m, i) => sustain(bus.choir, bar(b), bar(b + 1) - 0.15, mtof(m), b === 3 ? 0.017 : 0.013, vowel(mtof(m)), {
      attack: 1.2, release: 0.5, vib: 0.0035, rate: 4.9 + i * 0.2, pan: (i - 1) * 0.35, seed: 700 + b * 5 + i,
    }));
  });
  onProgress(0.2);

  // ---- the residual stream: a low warm drone whose colour follows its length
  for (let b = 1; b <= 18; b++) {
    const c = CHORDS[b];
    const next = b < 18 ? CHORDS[b + 1].t : DUR - 0.3;
    // which layer is the followed vector in?
    let layer = 0;
    for (let l = 0; l < L; l++) if (c.t + BAR / 2 >= FIRE_T[l]) layer = l + 1;
    const nrm = c.t > 40 ? data.norms[L] : data.norms[layer];
    const f = mtof(c.root < 40 ? c.root + 12 : c.root);
    const g = b === 1 ? 0.055 : b === 10 ? 0.05 : b >= 13 ? 0.062 : 0.052;
    sustain(bus.drone, c.t, next, f, g, [[1, 1], [2, 0.28 + 0.3 * nrm], [3, 0.05 + 0.2 * nrm * nrm], [4, 0.1 * nrm * nrm]], { attack: 0.7, release: 0.9, vib: 0.0006, rate: 0.9, seed: 300 + b, tremolo: 0.09 });
  }

  // ---- 0 - 3 s: the stone opens; its numbers stream upward
  strike(bus.bell, 0.012, mtof(65), 0.11, CHIME, { pan: -0.15, attack: 0.012 });
  strike(bus.bell, 0.012, mtof(72), 0.06, CHIME, { pan: 0.2, attack: 0.012 });
  thump(bus.sub, 0.01, 0.16, 60, 44);
  for (let i = 0; i < 26; i++) {
    const u = i / 25;
    const m = F_PENTA[Math.min(F_PENTA.length - 1, Math.floor(u * 8 + rnd() * 2))];
    strike(bus.glass, 0.05 + Math.pow(u, 1.25) * 2.5, mtof(m), 0.030 * (1 - 0.45 * u) * (0.6 + 0.4 * rnd()), GLASS, { pan: (rnd() - 0.5) * 1.1 });
  }
  air(bus.air, 0.0, 3.4, 0.045, 240, 900, 7, { pan0: -0.3, pan1: 0.3 });
  // the rise to the tower
  air(bus.air, 3.0, 8.4, 0.028, 180, 620, 8, { pan0: 0.4, pan1: -0.3 });

  // ---- the tune: "hap - pi - ly   e - ver ..." and, only at the end, "af - ter"
  const tune = [[0, 72], [0.5, 74], [1, 72], [2, 77], [3, 74]];
  const say = (at, gain, shift, instr, parts, pan) => {
    for (const [beat, m] of tune) strike(instr, at + beat * BEAT, mtof(m + shift), gain * (beat === 2 ? 1.1 : 1), parts, { pan: pan + beat * 0.05, attack: 0.012 });
  };
  say(bar(2), 0.105, 0, bus.mallet, VIBE(0.35), -0.1);
  say(bar(3, 0), 0.05, 0, bus.mallet, VIBE(0.2), 0.15);
  say(bar(9), 0.07, 0, bus.mallet, VIBE(0.3), 0.1);
  say(bar(13), 0.12, 0, bus.mallet, VIBE(0.5), -0.1);
  say(bar(13), 0.045, 12, bus.glass, GLASS, 0.3);
  say(bar(15), 0.085, 0, bus.mallet, VIBE(0.4), 0.05);

  // ---- a soft felt pulse that carries the climb
  const pulse = (b, gain, pattern, step = 0.5) => {
    const c = CHORDS[b];
    const tones = c.pad.slice(1).map((m) => (m < 58 ? m + 12 : m));
    for (let k = 0; k * step < 4; k++) {
      const m = tones[pattern[k % pattern.length] % tones.length];
      const t = bar(b, k * step);
      strike(bus.mallet, t, mtof(m), gain * (k % 2 === 0 ? 1 : 0.68), FELT(0.55), { pan: ((k % 4) - 1.5) * 0.18, attack: 0.009 });
    }
  };
  // a light brush in time with it, coming forward as the climb builds
  const brushes = (b, gain) => {
    for (let k = 0; k < 8; k++) {
      brush(bus.air, bar(b, k * 0.5), gain * (k % 2 ? 1 : 0.55) * (k === 6 ? 1.25 : 1), 2000 + b * 16 + k, (k % 4 - 1.5) * 0.22);
    }
  };
  [[4, 0.010], [5, 0.017], [7, 0.016], [8, 0.020], [9, 0.020], [11, 0.022], [12, 0.025], [13, 0.016], [14, 0.015], [15, 0.017], [16, 0.022]].forEach(([b, g]) => brushes(b, g));
  // and a slower, wider wash on the big downbeats
  [[CHORDS[6].t, 0.03], [bar(13), 0.045], [CHOICE_T, 0.05]].forEach(([t, g], i) => brush(bus.air, t, g, 3100 + i, 0, 0.42, 3600));
  pulse(4, 0.028, [0, 1, 2, 1]);
  pulse(5, 0.040, [0, 1, 2, 3, 2, 1]);
  pulse(6, 0.030, [0, 2, 1, 3], 1);
  pulse(7, 0.036, [0, 1, 2, 3]);
  pulse(8, 0.044, [0, 1, 2, 3, 2, 1]);
  pulse(9, 0.046, [0, 2, 1, 3]);
  pulse(10, 0.026, [0, 1, 2, 3]);
  pulse(11, 0.050, [0, 1, 2, 3, 2, 1]);
  pulse(12, 0.056, [0, 2, 1, 3]);
  pulse(13, 0.034, [0, 1, 2, 3]);
  pulse(14, 0.036, [0, 2, 3, 1]);
  pulse(15, 0.040, [0, 1, 3, 2]);
  pulse(16, 0.048, [0, 1, 2, 3]);
  onProgress(0.4);

  // ---- attention: eight voices, one per head, tuned to the chord, as loud as it attends
  for (let l = 0; l < L; l++) {
    const c = chordAt(FIRE_T[l] + 0.3);
    const tones = [];
    for (let o = 0; tones.length < 8; o++) for (const m of c.pad) { const v = m + 12 * (o + 1); if (v <= 84 && tones.length < 8) tones.push(v); if (o > 2) tones.push(c.pad[tones.length % c.pad.length] + 12); }
    for (let h = 0; h < H; h++) {
      const w = data.heads[l][h];
      // (the same 70 ms stagger as the beams firing on screen)
      strike(bus.mallet, FIRE_T[l] + h * 0.07, mtof(tones[h]), 0.016 + 0.07 * Math.pow(w, 0.8), VIBE(0.25 + 0.75 * w), { pan: (h % 2 ? 1 : -1) * (0.15 + 0.05 * h), attack: 0.014 });
    }
  }

  // ---- neurons: glassy pentatonic plucks, the louder the harder they fired
  for (let l = 0; l < L; l++) {
    const nr = data.neurons[l];
    const c = chordAt(FOREST_T[l]);
    const count = Math.min(nr.top.length, 6 + Math.round(8 * Math.min(1, nr.dense / 60)));
    for (let i = 0; i < count; i++) {
      const [a, id] = nr.top[i];
      const m = c.pool[(id * 7) % c.pool.length];
      const t = FOREST_T[l] - 0.1 + i * 0.052 + 0.02 * rnd();
      const gain = 0.058 * Math.pow(a / data.amax, 0.7), pan = ((id % 17) / 8 - 1) * 0.55;
      strike(bus.glass, t, mtof(m > 86 ? m - 12 : m), gain, GLASS, { pan });
      // the hardest-firing few ring an octave above as well
      if (i < 3 && m + 12 < 94) strike(bus.glass, t + 0.012, mtof(m + 12), gain * 0.35, GLASS, { pan: -pan });
    }
  }

  // ---- the logit lens: a gentle chime whenever the best guess changes
  let first = true;
  for (let l = 1; l <= L; l++) {
    if (data.lensTop[l] === data.lensTop[l - 1]) continue;
    const t = LENS_T[l - 1];
    const isAnswer = data.lensTop[l] === data.answer;
    if (isAnswer && first) {
      // the first time the answer takes the lead: the harmony lifts with it
      first = false;
      const at = CHORDS[6].t;
      [[0, 70], [0.07, 74], [0.14, 77], [0.21, 81], [0.30, 84]].forEach(([dt, m], i) => strike(bus.bell, at + dt, mtof(m), 0.085 - i * 0.006, CHIME, { pan: -0.4 + i * 0.2 }));
      thump(bus.sub, at, 0.13, 70, 50);
      for (const m of [65, 70, 74]) sustain(bus.choir, at, at + 2.4, mtof(m), 0.020, vowel(mtof(m)), { attack: 0.5, release: 1.4, vib: 0.0035, rate: 5.0, pan: (m - 70) * 0.07, seed: 600 + m });
      air(bus.air, at - 0.9, at + 0.5, 0.032, 260, 1200, 9);
    } else {
      const c = chordAt(t);
      const m = c.pool[isAnswer ? 5 : 3];
      strike(bus.bell, t, mtof(m), isAnswer ? 0.075 : 0.055, CHIME, { pan: isAnswer ? 0.12 : -0.18 });
    }
  }

  // ---- the long flight along the strongest beam: air and a few slow high notes
  air(bus.air, 29.2, 33.3, 0.040, 300, 780, 11, { pan0: 0.5, pan1: -0.5 });
  [[0, 74], [1.5, 77], [2.5, 81]].forEach(([beat, m], i) => strike(bus.bell, bar(10) + beat * BEAT, mtof(m), 0.036, CHIME, { pan: i * 0.2 - 0.2, attack: 0.03 }));

  // ---- through the roof into the Crown
  air(bus.air, 38.6, 41.2, 0.06, 200, 1300, 12);
  thump(bus.sub, bar(13), 0.20, 68, 45);
  strike(bus.bell, bar(13), mtof(70), 0.07, CHIME, { pan: -0.2 });
  strike(bus.bell, bar(13), mtof(77), 0.05, CHIME, { pan: 0.25 });
  const swell = (t) => 0.55 + 0.45 * Math.min(1, Math.max(0, (t - 40) / 13));
  for (let b = 13; b <= 18; b++) {
    const c = CHORDS[b];
    const next = b < 18 ? CHORDS[b + 1].t : DUR - 0.4;
    const voices = c.pad.slice(-4).map((m) => (m < 57 ? m + 12 : m));
    voices.forEach((m, i) => sustain(bus.choir, c.t, next - 0.05, mtof(m), (b >= 17 ? 0.021 : 0.019) * (b === 18 ? 0.8 : 1), vowel(mtof(m)), {
      attack: b === 13 ? 1.4 : b === 17 ? 0.35 : 0.7, release: b === 18 ? 0.3 : b === 16 ? 0.22 : 0.7, vib: 0.0038, rate: 4.8 + i * 0.17, pan: [-0.5, -0.17, 0.17, 0.5][i], seed: 500 + b * 8 + i, swell,
    }));
  }
  // each of the lesser candidates resolves with a small glass note, quietly
  for (let k = 19; k >= 1; k -= 2) {
    const t = 41.2 + (19 - k) * 0.36;
    const c = chordAt(t);
    strike(bus.glass, t + 0.15, mtof(c.pool[(k * 3) % c.pool.length]), 0.016 + 0.0016 * (19 - k), GLASS, { pan: (rnd() - 0.5) * 0.9 });
  }

  // ---- "after": the last two notes of the tune, a single bell, and home
  strike(bus.mallet, CHOICE_T - BEAT, mtof(79), 0.14, VIBE(0.5), { attack: 0.012 });
  strike(bus.bell, CHOICE_T - BEAT, mtof(79), 0.05, CHIME, { attack: 0.02 });
  air(bus.air, 51.6, CHOICE_T + 0.2, 0.05, 220, 1100, 13);
  strike(bus.bell, CHOICE_T, mtof(77), 0.21, BELL, { attack: 0.01 });
  strike(bus.mallet, CHOICE_T, mtof(65), 0.09, VIBE(0.4), { attack: 0.012, pan: -0.2 });
  thump(bus.sub, CHOICE_T, 0.24, 66, 43.65);
  [[0.9, 69, -0.35], [1.25, 72, 0.3], [1.65, 81, -0.1]].forEach(([dt, m, p]) => strike(bus.bell, CHOICE_T + dt, mtof(m), 0.032, CHIME, { pan: p, attack: 0.015 }));
  strike(bus.bell, bar(18), mtof(77), 0.07, BELL, { attack: 0.02, pan: 0.15 });
  strike(bus.mallet, bar(18, 0), mtof(60), 0.05, VIBE(0.2), { attack: 0.03 });
  onProgress(0.6);

  // ---- mix
  biquad(bus.drone.l, 'hp', 52); biquad(bus.drone.r, 'hp', 52);
  biquad(bus.drone.l, 'lp', 700); biquad(bus.drone.r, 'lp', 700);
  for (const k of ['pad', 'mallet', 'bell', 'choir', 'glass', 'air']) {
    const b = bus[k];
    const cut = { pad: 110, mallet: 130, bell: 160, choir: 170, glass: 300, air: 150 }[k];
    biquad(b.l, 'hp', cut); biquad(b.r, 'hp', cut);
  }
  biquad(bus.air.l, 'lp', 7000); biquad(bus.air.r, 'lp', 7000);
  biquad(bus.pad.l, 'lp', 2600); biquad(bus.pad.r, 'lp', 2600);
  biquad(bus.choir.l, 'lp', 2100); biquad(bus.choir.r, 'lp', 2100);
  biquad(bus.glass.l, 'lp', 9000); biquad(bus.glass.r, 'lp', 9000);
  biquad(bus.mallet.l, 'lp', 8000); biquad(bus.mallet.r, 'lp', 8000);
  const mixGain = { pad: 0.84, drone: 0.80, mallet: 1.22, glass: 1.3, bell: 1.18, choir: 0.92, air: 1.1, sub: 0.85 };
  const left = new Float32Array(N), right = new Float32Array(N), sendL = new Float32Array(N), sendR = new Float32Array(N);
  for (const [k, b] of Object.entries(bus)) {
    const g = mixGain[k], s = b.send * g;
    for (let i = 0; i < N; i++) {
      left[i] += b.l[i] * g; right[i] += b.r[i] * g;
      sendL[i] += b.l[i] * s; sendR[i] += b.r[i] * s;
    }
  }
  biquad(sendL, 'hp', 220); biquad(sendR, 'hp', 220);
  const [wetL, wetR] = reverb(sendL, sendR, { t60: 2.8, damp: 5600 });
  for (let i = 0; i < N; i++) { left[i] += wetL[i] * 0.62; right[i] += wetR[i] * 0.62; }
  onProgress(0.8);
  // tone: clear the very bottom, ease the low mids, keep the top soft
  for (const ch of [left, right]) {
    biquad(ch, 'hp', 31, 0.8);
    biquad(ch, 'lowshelf', 130, 0.7, -2.0);
    biquad(ch, 'peak', 330, 0.7, -3.0);
    biquad(ch, 'highshelf', 1900, 0.55, 6.5);
  }
  // fades: sound from the very first frame, and silence by the last
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const g = ramp(t / 0.012) * ramp((DUR - 0.02 - t) / 1.35);
    left[i] *= g; right[i] *= g;
  }
  // master to -14 LUFS with true peaks under -1 dBTP
  const TARGET = -14.0;
  for (let pass = 0; pass < 2; pass++) {
    const g = Math.pow(10, (TARGET - loudness(left, right)) / 20);
    for (let i = 0; i < N; i++) { left[i] *= g; right[i] *= g; }
    limit(left, right, Math.pow(10, -1.6 / 20));
  }
  onProgress(1);
  return { left, right, sampleRate: SR };
}

// 16-bit WAV with triangular dither from the same seeded generator
export function toWav({ left, right, sampleRate }) {
  const n = left.length;
  const buf = new ArrayBuffer(44 + n * 4);
  const v = new DataView(buf);
  const text = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  text(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); text(8, 'WAVE'); text(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true);
  text(36, 'data'); v.setUint32(40, n * 4, true);
  const rnd = rng(99);
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (const ch of [left, right]) {
      const d = (rnd() - rnd()) / 32767;
      v.setInt16(o, Math.round(Math.max(-1, Math.min(1, ch[i] + d)) * 32767), true);
      o += 2;
    }
  }
  return buf;
}
