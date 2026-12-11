// Small, deterministic DSP kit for the soundtrack: FFT convolution, biquads, a windowed-sinc
// reader for varispeed, and seeded lattice noise. No DOM, no wall clock, no Math.random.

export const SR = 48000;

// ---- FFT (radix 2, in place) ----------------------------------------------------------
const plans = new Map();
function plan(n) {
  let p = plans.get(n);
  if (p) return p;
  const rev = new Uint32Array(n);
  let bits = 0;
  while (1 << bits < n) bits++;
  for (let i = 0; i < n; i++) {
    let r = 0;
    for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
    rev[i] = r;
  }
  const cos = new Float64Array(n / 2);
  const sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) {
    cos[i] = Math.cos((2 * Math.PI * i) / n);
    sin[i] = Math.sin((2 * Math.PI * i) / n);
  }
  p = { rev, cos, sin };
  plans.set(n, p);
  return p;
}

/** In-place complex FFT. inverse = true gives the unscaled inverse. */
export function fft(re, im, inverse = false) {
  const n = re.length;
  const { rev, cos, sin } = plan(n);
  for (let i = 0; i < n; i++) {
    const j = rev[i];
    if (j > i) {
      let t = re[i];
      re[i] = re[j];
      re[j] = t;
      t = im[i];
      im[i] = im[j];
      im[j] = t;
    }
  }
  const sign = inverse ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const step = n / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < half; k++) {
        const wr = cos[k * step];
        const wi = sign * sin[k * step];
        const a = i + k;
        const b = a + half;
        const tr = re[b] * wr - im[b] * wi;
        const ti = re[b] * wi + im[b] * wr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
      }
    }
  }
}

/** Spectrum of a real signal zero-padded to n: {re, im}. */
function spectrum(x, n) {
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  re.set(x);
  fft(re, im);
  return { re, im };
}

/**
 * Overlap-add convolution of several mono inputs, each with its own impulse response into the
 * left and/or right output:  L = sum_i x_i * hl_i,  R = sum_i x_i * hr_i  (full tail kept up
 * to `length`). inputs: [{x, hl, hr}] where hl/hr may be null.
 */
export function convolveStereo(inputs, length) {
  let M = 1;
  for (const s of inputs) M = Math.max(M, s.hl?.length ?? 0, s.hr?.length ?? 0);
  let N = 1024;
  while (N < M * 3) N <<= 1;
  const B = N - M + 1;
  const H = inputs.map((s) => ({
    l: s.hl ? spectrum(s.hl, N) : null,
    r: s.hr ? spectrum(s.hr, N) : null,
  }));
  const outL = new Float32Array(length);
  const outR = new Float32Array(length);
  const zr = new Float64Array(N);
  const zi = new Float64Array(N);
  const lr = new Float64Array(N);
  const li = new Float64Array(N);
  const rr = new Float64Array(N);
  const ri = new Float64Array(N);
  const x1r = new Float64Array(N);
  const x1i = new Float64Array(N);
  const x2r = new Float64Array(N);
  const x2i = new Float64Array(N);
  const accumulate = (xr, xi, h) => {
    if (h.l) {
      const { re, im } = h.l;
      for (let k = 0; k < N; k++) {
        lr[k] += xr[k] * re[k] - xi[k] * im[k];
        li[k] += xr[k] * im[k] + xi[k] * re[k];
      }
    }
    if (h.r) {
      const { re, im } = h.r;
      for (let k = 0; k < N; k++) {
        rr[k] += xr[k] * re[k] - xi[k] * im[k];
        ri[k] += xr[k] * im[k] + xi[k] * re[k];
      }
    }
  };
  for (let start = 0; start < length; start += B) {
    lr.fill(0);
    li.fill(0);
    rr.fill(0);
    ri.fill(0);
    let any = false;
    // two real inputs share one complex transform
    for (let i = 0; i < inputs.length; i += 2) {
      zr.fill(0);
      zi.fill(0);
      let live = false;
      const a = inputs[i].x;
      const b = inputs[i + 1]?.x;
      const end = Math.min(start + B, Math.max(a.length, b?.length ?? 0));
      for (let n = start; n < end; n++) {
        const va = n < a.length ? a[n] : 0;
        const vb = b && n < b.length ? b[n] : 0;
        zr[n - start] = va;
        zi[n - start] = vb;
        if (va !== 0 || vb !== 0) live = true;
      }
      if (!live) continue;
      any = true;
      fft(zr, zi);
      for (let k = 0; k < N; k++) {
        const m = (N - k) & (N - 1);
        x1r[k] = 0.5 * (zr[k] + zr[m]);
        x1i[k] = 0.5 * (zi[k] - zi[m]);
        x2r[k] = 0.5 * (zi[k] + zi[m]);
        x2i[k] = -0.5 * (zr[k] - zr[m]);
      }
      accumulate(x1r, x1i, H[i]);
      if (b) accumulate(x2r, x2i, H[i + 1]);
    }
    if (!any) continue;
    // y_l + i y_r = IFFT(L + i R)
    for (let k = 0; k < N; k++) {
      zr[k] = lr[k] - ri[k];
      zi[k] = li[k] + rr[k];
    }
    fft(zr, zi, true);
    const end = Math.min(length, start + N);
    for (let n = start; n < end; n++) {
      outL[n] += zr[n - start] / N;
      outR[n] += zi[n - start] / N;
    }
  }
  return { L: outL, R: outR };
}

// ---- biquads (RBJ audio EQ cookbook) ----------------------------------------------------
export function biquad(type, f, q = Math.SQRT1_2, gainDb = 0, sr = SR) {
  const w = (2 * Math.PI * Math.min(f, sr * 0.49)) / sr;
  const c = Math.cos(w);
  const s = Math.sin(w);
  const alpha = s / (2 * q);
  const A = 10 ** (gainDb / 40);
  const sq = 2 * Math.sqrt(A) * alpha;
  let b0;
  let b1;
  let b2;
  let a0;
  let a1;
  let a2;
  switch (type) {
    case 'lp':
      b0 = (1 - c) / 2;
      b1 = 1 - c;
      b2 = b0;
      a0 = 1 + alpha;
      a1 = -2 * c;
      a2 = 1 - alpha;
      break;
    case 'hp':
      b0 = (1 + c) / 2;
      b1 = -(1 + c);
      b2 = b0;
      a0 = 1 + alpha;
      a1 = -2 * c;
      a2 = 1 - alpha;
      break;
    case 'bp': // 0 dB peak
      b0 = alpha;
      b1 = 0;
      b2 = -alpha;
      a0 = 1 + alpha;
      a1 = -2 * c;
      a2 = 1 - alpha;
      break;
    case 'peak':
      b0 = 1 + alpha * A;
      b1 = -2 * c;
      b2 = 1 - alpha * A;
      a0 = 1 + alpha / A;
      a1 = -2 * c;
      a2 = 1 - alpha / A;
      break;
    case 'lowshelf':
      b0 = A * (A + 1 - (A - 1) * c + sq);
      b1 = 2 * A * (A - 1 - (A + 1) * c);
      b2 = A * (A + 1 - (A - 1) * c - sq);
      a0 = A + 1 + (A - 1) * c + sq;
      a1 = -2 * (A - 1 + (A + 1) * c);
      a2 = A + 1 + (A - 1) * c - sq;
      break;
    case 'highshelf':
      b0 = A * (A + 1 + (A - 1) * c + sq);
      b1 = -2 * A * (A - 1 + (A + 1) * c);
      b2 = A * (A + 1 + (A - 1) * c - sq);
      a0 = A + 1 - (A - 1) * c + sq;
      a1 = 2 * (A - 1 - (A + 1) * c);
      a2 = A + 1 - (A - 1) * c - sq;
      break;
    default:
      throw new Error('biquad type ' + type);
  }
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

/** Filter x in place. */
export function filter(x, k, start = 0, end = x.length) {
  const { b0, b1, b2, a1, a2 } = k;
  let z1 = 0;
  let z2 = 0;
  for (let i = start; i < end; i++) {
    const v = x[i];
    const y = b0 * v + z1;
    z1 = b1 * v - a1 * y + z2;
    z2 = b2 * v - a2 * y;
    x[i] = y;
  }
  return x;
}

// ---- varispeed reader -------------------------------------------------------------------
const TAPS = 16;
const PHASES = 1024;
let sincTable = null;
function besselI0(x) {
  let s = 1;
  let t = 1;
  for (let k = 1; k < 32; k++) {
    t *= (x / (2 * k)) ** 2;
    s += t;
  }
  return s;
}
function table() {
  if (sincTable) return sincTable;
  const beta = 9;
  const cut = 0.94;
  sincTable = new Float64Array((PHASES + 1) * TAPS);
  for (let p = 0; p <= PHASES; p++) {
    const frac = p / PHASES;
    let sum = 0;
    for (let k = 0; k < TAPS; k++) {
      const d = k - (TAPS / 2 - 1) - frac;
      const s = d === 0 ? 1 : Math.sin(Math.PI * cut * d) / (Math.PI * cut * d);
      const u = d / (TAPS / 2);
      const w = Math.abs(u) >= 1 ? 0 : besselI0(beta * Math.sqrt(1 - u * u)) / besselI0(beta);
      sincTable[p * TAPS + k] = s * w;
      sum += s * w;
    }
    for (let k = 0; k < TAPS; k++) sincTable[p * TAPS + k] /= sum;
  }
  return sincTable;
}

/**
 * out[i] = x(pos[i]) by band-limited interpolation, pos in samples of x. pos moves forward at
 * most one input sample per output sample (slow motion), so nothing can alias.
 */
export function readAt(x, pos, out = new Float32Array(pos.length)) {
  const tab = table();
  const half = TAPS / 2 - 1;
  const last = x.length - TAPS;
  for (let i = 0; i < pos.length; i++) {
    const p = pos[i];
    const i0 = Math.floor(p);
    const first = i0 - half;
    if (first < 0 || first > last) {
      out[i] = 0;
      continue;
    }
    const ph = (p - i0) * PHASES;
    const pi = Math.floor(ph);
    const u = ph - pi;
    let o = pi * TAPS;
    let a = 0;
    let b = 0;
    for (let k = 0; k < TAPS; k++, o++) {
      const v = x[first + k];
      a += v * tab[o];
      b += v * tab[o + TAPS];
    }
    out[i] = a + (b - a) * u;
  }
  return out;
}

// ---- seeded lattice noise ---------------------------------------------------------------
export function hashInt(seed, i) {
  let h = Math.imul((i | 0) ^ seed, 0x2c1b3c6d);
  h ^= h >>> 15;
  h = Math.imul(h ^ (seed >>> 3), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 2147483648 - 1;
}

/** Smooth random function of x (cubic through random values at the integers), about unit size. */
export function valueNoise(seed, x) {
  const i = Math.floor(x);
  const u = x - i;
  const a = hashInt(seed, i - 1);
  const b = hashInt(seed, i);
  const c = hashInt(seed, i + 1);
  const d = hashInt(seed, i + 2);
  return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
}

/** White noise in [-1, 1] from a generator made by core/rng. */
export function noise(r, n) {
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = 2 * r() - 1;
  return x;
}

export const smooth01 = (u) => {
  u = u < 0 ? 0 : u > 1 ? 1 : u;
  return u * u * (3 - 2 * u);
};
export const dB = (v) => 10 ** (v / 20);
