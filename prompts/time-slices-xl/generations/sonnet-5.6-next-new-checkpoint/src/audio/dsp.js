// ───────────────────────────────────────────────────────────────────────────
// A small, deterministic DSP toolkit. The soundtrack's loops and hits are
// written sample by sample into Float32Arrays from seeded generators, then
// played through a Web Audio graph. Nothing is loaded or recorded.
// ───────────────────────────────────────────────────────────────────────────
import { rng, TAU, clamp } from '../util.js';

export { rng, TAU, clamp };
export const SR = 48000;
export const sec = (s) => Math.round(s * SR);
export const zeros = (n) => new Float32Array(n);
export const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function white(n, r) {
  const a = zeros(n);
  for (let i = 0; i < n; i++) a[i] = r() * 2 - 1;
  return a;
}

// pink noise (Paul Kellet's filter), about unit RMS / 4
export function pink(n, r) {
  const a = zeros(n);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < n; i++) {
    const w = r() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    a[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  return a;
}

export function brown(n, r) {
  const a = zeros(n);
  let y = 0;
  for (let i = 0; i < n; i++) {
    y = (y + 0.02 * (r() * 2 - 1)) / 1.02;
    a[i] = y * 3.5;
  }
  return a;
}

// RBJ biquads
export function coef(type, f, q = 0.7071) {
  const w = (TAU * clamp(f, 8, SR * 0.45)) / SR;
  const c = Math.cos(w), al = Math.sin(w) / (2 * q);
  const a0 = 1 + al;
  let b0, b1, b2;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
  else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
  else { b0 = al; b1 = 0; b2 = -al; } // bp, unity gain at f
  return [b0 / a0, b1 / a0, b2 / a0, (-2 * c) / a0, (1 - al) / a0];
}

export function filt(x, type, f, q) {
  const [b0, b1, b2, a1, a2] = coef(type, f, q);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y;
    x[i] = y;
  }
  return x;
}

// filter something that repeats: twice round, keeping the second lap, so the
// filter comes to the join already in its stride and the loop does not tick
export function filtLoop(x, type, f, q) {
  const twice = zeros(x.length * 2);
  twice.set(x);
  twice.set(x, x.length);
  filt(twice, type, f, q);
  x.set(twice.subarray(x.length));
  return x;
}

// filter whose frequency follows fn(sampleIndex)
export function swept(x, type, fn, q, block = 96) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, c = null;
  for (let i = 0; i < x.length; i++) {
    if (i % block === 0) c = coef(type, fn(i), q);
    const v = x[i];
    const y = c[0] * v + c[1] * x1 + c[2] * x2 - c[3] * y1 - c[4] * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y;
    x[i] = y;
  }
  return x;
}

// smooth random control signal that repeats exactly over n samples
export function wander(n, rate, r, lo = 0, hi = 1) {
  const K = Math.max(2, Math.round((rate * n) / SR));
  const v = Array.from({ length: K }, () => lo + (hi - lo) * r());
  return (i) => {
    const f = (i / n) * K;
    const j = Math.floor(f);
    const u = (1 - Math.cos(Math.PI * (f - j))) / 2;
    return v[j % K] * (1 - u) + v[(j + 1) % K] * u;
  };
}

export function gainBy(x, fn, step = 48) {
  let a = fn(0), b = fn(step);
  for (let i = 0; i < x.length; i++) {
    const k = i % step;
    if (k === 0) { a = fn(i); b = fn(i + step); }
    x[i] *= a + ((b - a) * k) / step;
  }
  return x;
}

// add src into dst at sample `at`; wrapping keeps event loops seamless
export function put(dst, src, at, g = 1, wrap = true) {
  const n = dst.length;
  let j = Math.round(at);
  if (wrap) j = ((j % n) + n) % n;
  for (let i = 0; i < src.length; i++, j++) {
    if (j >= n) {
      if (!wrap) break;
      j -= n;
    }
    if (j >= 0) dst[j] += src[i] * g;
  }
}

export function putPan(out, src, at, g, pan, wrap = true) {
  const th = ((clamp(pan, -1, 1) + 1) * Math.PI) / 4;
  put(out[0], src, at, g * Math.cos(th), wrap);
  put(out[1], src, at, g * Math.sin(th), wrap);
}

export const stereo = (n) => [zeros(n), zeros(n)];

// fold the tail of a texture back over its head with an equal-power crossfade
export function loopify(x, fade) {
  const n = x.length - fade;
  const out = x.slice(0, n);
  for (let i = 0; i < fade; i++) {
    const u = (i / fade) * (Math.PI / 2);
    out[i] = x[i] * Math.sin(u) + x[n + i] * Math.cos(u);
  }
  return out;
}

// scale a mono or stereo set to a target RMS, rounding off stray peaks
export function level(chs, target) {
  let e = 0, n = 0;
  for (const c of chs) {
    for (let i = 0; i < c.length; i++) e += c[i] * c[i];
    n += c.length;
  }
  const g = target / Math.max(Math.sqrt(e / n), 1e-9);
  for (const c of chs)
    for (let i = 0; i < c.length; i++) {
      let v = c[i] * g;
      const a = Math.abs(v);
      if (a > 0.6) v = Math.sign(v) * (0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35));
      c[i] = v;
    }
  return chs;
}

// scale so the largest sample is `peak`
export function peak(chs, p = 0.8) {
  let m = 0;
  for (const c of chs) for (let i = 0; i < c.length; i++) m = Math.max(m, Math.abs(c[i]));
  const g = p / Math.max(m, 1e-9);
  for (const c of chs) for (let i = 0; i < c.length; i++) c[i] *= g;
  return chs;
}

// attack / exponential-decay envelope applied in place
export function ad(x, attack, decay, hold = 0) {
  const a = Math.max(1, sec(attack)), h = sec(hold), k = Math.exp(-1 / (decay * SR));
  let e = 1;
  const tail = Math.min(sec(0.01), x.length >> 2);
  for (let i = 0; i < x.length; i++) {
    let v;
    if (i < a) v = i / a;
    else if (i < a + h) v = 1;
    else v = e *= k;
    if (i > x.length - tail) v *= (x.length - i) / tail;
    x[i] *= v;
  }
  return x;
}

// swell: rises over `a` seconds, falls over the rest
export function swellEnv(x, a, r = null) {
  const na = sec(a), nr = r === null ? x.length - na : sec(r);
  for (let i = 0; i < x.length; i++) {
    let v;
    if (i < na) v = Math.sin((i / na) * (Math.PI / 2)) ** 2;
    else v = i - na < nr ? Math.cos(((i - na) / nr) * (Math.PI / 2)) ** 2 : 0;
    x[i] *= v;
  }
  return x;
}

// oscillator with a frequency function of time (seconds)
export function osc(dur, freq, shape = 'sine', phase = 0) {
  const n = sec(dur);
  const x = zeros(n);
  let p = phase;
  const f = typeof freq === 'function' ? freq : () => freq;
  let hz = f(0);
  for (let i = 0; i < n; i++) {
    if ((i & 31) === 0) hz = f(i / SR);
    p += hz / SR;
    p -= Math.floor(p);
    x[i] = shape === 'sine' ? Math.sin(TAU * p) : shape === 'saw' ? 2 * p - 1 : shape === 'square' ? (p < 0.5 ? 1 : -1) : 4 * Math.abs(p - 0.5) - 1;
  }
  return x;
}

export function sum(...parts) {
  const n = Math.max(...parts.map((p) => p[0].length));
  const x = zeros(n);
  for (const [p, g = 1] of parts) for (let i = 0; i < p.length; i++) x[i] += p[i] * g;
  return x;
}

// ── things that go bang, click, ring and call ─────────────────────────────
export function burst(r, dur, type, f, q, attack = 0.001, decay = dur / 4) {
  return ad(filt(white(sec(dur), r), type, f, q), attack, decay);
}

// struck metal, pottery, stone or wood: a handful of decaying partials
export function struck(r, base, partials, decay, dur = decay * 5) {
  const n = sec(dur);
  const x = zeros(n);
  for (const [ratio, amp, dk = 1] of partials) {
    const w = (TAU * base * ratio) / SR, k = Math.exp(-1 / (decay * dk * SR)), ph = r() * TAU;
    let e = amp;
    for (let i = 0; i < n; i++) {
      x[i] += Math.sin(w * i + ph) * e;
      e *= k;
    }
  }
  const a = Math.min(48, n);
  for (let i = 0; i < a; i++) x[i] *= i / a;
  for (let i = 0; i < sec(0.02) && i < n; i++) x[n - 1 - i] *= i / sec(0.02);
  return x;
}

// a voiced animal or human call: glottal source through two formants
export function voiced(r, dur, f0, f1, f2, { rough = 0, vib = 0, vibRate = 6, breath = 0.08, a = 0.04, shape = 'saw' } = {}) {
  const n = sec(dur);
  const pitch = typeof f0 === 'function' ? f0 : () => f0;
  const ph = r() * TAU;
  const src = osc(dur, (t) => pitch(t / dur) * (1 + vib * Math.sin(TAU * vibRate * t + ph) + (rough ? rough * (r() - 0.5) : 0)), shape, r());
  for (let i = 0; i < n; i++) src[i] += (r() * 2 - 1) * breath;
  const x = sum([filt(src.slice(), 'bp', f1, 4), 1], [filt(src.slice(), 'bp', f2, 6), 0.6], [filt(src, 'lp', f1 * 0.8, 0.7), 0.25]);
  const na = sec(a);
  for (let i = 0; i < n; i++) x[i] *= Math.min(1, i / na) * Math.min(1, (n - i) / sec(Math.min(0.12, dur * 0.4)));
  return x;
}

// one bird phrase: a few quick glides
export function chirp(r, base, notes = r.int(2, 6), spread = 0.4) {
  const parts = [];
  let t = 0;
  for (let k = 0; k < notes; k++) {
    const d = r.range(0.035, 0.13);
    const f0 = base * r.range(1 - spread, 1 + spread), f1 = f0 * r.range(0.65, 1.5);
    const x = osc(d, (u) => f0 + (f1 - f0) * (u / d));
    for (let i = 0; i < x.length; i++) x[i] *= Math.sin((Math.PI * i) / x.length) ** 2;
    parts.push([x, t]);
    t += d + r.range(0.015, 0.09);
  }
  const out = zeros(sec(t + 0.05));
  for (const [x, at] of parts) put(out, x, sec(at), 1, false);
  return out;
}

// many people talking at once: syllables from independent voices
export function babble(n, r, voices, { lo = 95, hi = 240, pause = 0.4, far = 0.5, width = 0.85, out = stereo(n) } = {}) {
  for (let v = 0; v < voices; v++) {
    const f0 = r.range(lo, hi);
    const F1 = r.range(320, 720), F2 = r.range(950, 2100);
    const pan = r.range(-width, width);
    const dist = r.range(1 - far, 1);
    let at = r() * n;
    const end = at + n;
    while (at < end) {
      if (r.chance(pause * 0.18)) {
        at += sec(r.range(0.3, 1.8));
        continue;
      }
      const d = r.range(0.07, 0.24);
      const p = f0 * r.range(0.86, 1.22), glide = r.range(0.85, 1.15);
      const x = voiced(r, d, (u) => p * (1 + (glide - 1) * u), F1 * r.range(0.7, 1.35), F2 * r.range(0.75, 1.25), { a: 0.02, breath: 0.12 });
      putPan(out, x, at, dist * r.range(0.5, 1), pan);
      at += sec(d + r.range(0.005, 0.07));
    }
  }
  return out;
}

// scatter `count` events from make(k) over a stereo loop
export function scatter(out, r, count, make, { g = [0.4, 1], pan = 0.9, even = true } = {}) {
  const n = out[0].length;
  for (let k = 0; k < count; k++) {
    const at = even ? ((k + r.range(0.1, 0.9)) / count) * n : r() * n;
    putPan(out, make(k), at, r.range(g[0], g[1]), r.range(-pan, pan));
  }
  return out;
}

// stereo noise bed: independent channels shaped by the same recipe, looped
export function noiseBed(n, r, kind, shape) {
  const fade = sec(1.2);
  return [0, 1].map((ch) => {
    const x = (kind === 'pink' ? pink : kind === 'brown' ? brown : white)(n + fade, r);
    shape(x, ch, n);
    return loopify(x, fade);
  });
}

export function addStereo(dst, src, g = 1) {
  for (let c = 0; c < 2; c++) for (let i = 0; i < dst[c].length; i++) dst[c][i] += src[c][i % src[c].length] * g;
  return dst;
}

// Chrome adds a node's inputs in no fixed order, which moves the last bits from
// one render to the next. A mix built as a chain of two-input adders cannot
// (a + b is b + a), so the offline render repeats exactly.
export function adderChain(ctx, to) {
  let slot = ctx.createGain();
  slot.connect(to);
  return (node) => {
    const next = ctx.createGain();
    node.connect(slot);
    next.connect(slot);
    slot = next;
  };
}
