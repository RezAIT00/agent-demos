// Everyone who makes a sound without speaking: the citizens' wordless murmur, the audience's
// hush and its applause. Seeded synthesis only; all made in piano real time (tau).
import { biquad, filter, noise, smooth01, valueNoise } from './dsp.js';
import { rng, hashString } from '../core/rng.js';

// vowel formants (Hz) for hummed and open sounds
const VOWELS = [
  [320, 870], // oo
  [450, 800], // oh
  [700, 1150], // ah
  [530, 1700], // eh
  [300, 1900], // ee, kept faint
];

/**
 * A crowd of small voices: short pitched syllables through two formants, none of them a word.
 * Made at a third of the sample rate (nothing here is above 2.5 kHz) and interpolated up.
 */
export function murmur(tau0, length, sr) {
  const D = 3;
  const low = sr / D;
  const m = Math.ceil(length / D) + 4;
  const L = new Float32Array(m);
  const R = new Float32Array(m);
  const r = rng('murmur');
  const SIN = new Float32Array(4097);
  for (let i = 0; i <= 4096; i++) SIN[i] = Math.sin((2 * Math.PI * i) / 4096);
  const amps = new Float32Array(12);
  const phase = new Float64Array(12);
  for (let v = 0; v < 38; v++) {
    const f0 = 128 * 2 ** r.range(0, 1.35);
    const pan = r.range(-0.85, 0.85);
    const far = r.range(0.35, 1);
    const gl = far * Math.cos(((pan + 1) * Math.PI) / 4);
    const gr = far * Math.sin(((pan + 1) * Math.PI) / 4);
    let t = r.range(0, 1.5);
    let talking = 0;
    while (t * low < m) {
      if (talking <= 0) {
        talking = 2 + r.int(9); // syllables in this phrase
        t += r.range(0.4, 2.6);
      }
      talking--;
      const dur = r.range(0.11, 0.3);
      const [f1, f2] = VOWELS[r.int(r() < 0.9 ? 4 : 5)];
      const pitch = f0 * 2 ** r.range(-0.22, 0.22);
      const glide = r.range(-0.12, 0.12);
      const loud = r.range(0.4, 1);
      let top = 0;
      for (let h = 1; h <= 12 && h * pitch < 2400; h++) {
        const f = h * pitch;
        const res = 1 / (1 + ((f - f1) / 110) ** 2) + 0.5 / (1 + ((f - f2) / 160) ** 2) + 0.05;
        amps[h - 1] = (res / h ** 0.5) * loud;
        phase[h - 1] = r() * 4096;
        top = h;
      }
      const i0 = Math.floor(t * low);
      const n = Math.floor(dur * low);
      for (let i = 0; i < n && i0 + i < m; i++) {
        const u = i / n;
        const env = smooth01(u * 4) * smooth01((1 - u) * 2.5);
        const bend = ((pitch * (1 + glide * (u - 0.5))) / low) * 4096;
        let s = 0;
        for (let h = 0; h < top; h++) {
          let p = phase[h] + bend * (h + 1);
          p -= 4096 * Math.floor(p / 4096);
          phase[h] = p;
          s += amps[h] * SIN[p | 0];
        }
        s *= env;
        L[i0 + i] += gl * s;
        R[i0 + i] += gr * s;
      }
      t += dur * r.range(0.85, 1.35);
    }
  }
  // the breath of a thousand more, further off
  for (const [ch, seed] of [[L, 'murmur-air-l'], [R, 'murmur-air-r']]) {
    const x = noise(rng(seed), m);
    filter(x, biquad('hp', 260, 0.7, 0, low));
    filter(x, biquad('lp', 900, 0.7, 0, low));
    filter(x, biquad('lp', 1400, 0.6, 0, low));
    const s = hashString(seed) | 0;
    for (let i = 0; i < m; i++) ch[i] += x[i] * 1.6 * (1 + 0.6 * valueNoise(s, (i / low) * 1.7));
  }
  for (const ch of [L, R]) {
    filter(ch, biquad('hp', 170, 0.7, 0, low));
    filter(ch, biquad('lp', 2200, 0.7, 0, low));
  }
  // cubic (Catmull-Rom) back up to the full rate
  const up = (x) => {
    const y = new Float32Array(length);
    for (let n = 0; n < length; n++) {
      const p = n / D;
      const i = Math.floor(p);
      const u = p - i;
      const a = x[i > 0 ? i - 1 : 0];
      const b = x[i];
      const c = x[i + 1];
      const d = x[i + 2];
      y[n] = b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
    }
    return y;
  };
  const out = { L: up(L), R: up(R) };
  // clear the images the interpolation leaves above the voices
  for (const ch of [out.L, out.R]) {
    filter(ch, biquad('lp', 3200, 0.54, 0, sr));
    filter(ch, biquad('lp', 3200, 1.31, 0, sr));
  }
  return out;
}

/** The hall holding its breath: faint low room air and the odd creak or rustle. */
export function hush(tau0, length, sr, from, to) {
  const L = new Float32Array(length);
  const R = new Float32Array(length);
  const r = rng('hush');
  const i0 = Math.max(0, Math.floor((from - tau0) * sr));
  const i1 = Math.min(length, Math.ceil((to - tau0) * sr));
  for (const [ch, seed] of [[L, 'room-l'], [R, 'room-r']]) {
    const x = noise(rng(seed), i1 - i0);
    filter(x, biquad('hp', 90, 0.7, 0, sr));
    filter(x, biquad('lp', 420, 0.7, 0, sr));
    filter(x, biquad('lp', 700, 0.6, 0, sr));
    for (let i = i0; i < i1; i++) {
      const edge = Math.min(1, (i - i0) / (sr * 0.8), (i1 - i) / (sr * 0.8));
      ch[i] = 0.011 * edge * x[i - i0];
    }
  }
  // seats, programmes put down, a shoe: soft and sparse
  for (let t = from + 0.6; t < to - 0.6; t += r.range(0.25, 0.9)) {
    const n = Math.round(r.range(0.04, 0.16) * sr);
    const x = noise(r, n);
    filter(x, biquad('bp', r.range(500, 1800), 0.8, 0, sr));
    filter(x, biquad('lp', 3600, 0.54, 0, sr));
    filter(x, biquad('lp', 3600, 1.31, 0, sr));
    const pan = r.range(-0.9, 0.9);
    const g = r.range(0.004, 0.012);
    const at = Math.round((t - tau0) * sr);
    for (let i = 0; i < n && at + i < length; i++) {
      const env = Math.sin((Math.PI * i) / n) ** 2;
      L[at + i] += g * (1 - 0.5 * pan) * env * x[i];
      R[at + i] += g * (1 + 0.5 * pan) * env * x[i];
    }
  }
  return { L, R };
}

/**
 * Gentle applause (after Peltola et al. 2007): each listener has a hand shape (a resonance),
 * a distance, a clapping rate, and joins and leaves in their own time.
 */
export function applause(tau0, length, sr, { start, full, fade, end }) {
  const L = new Float32Array(length);
  const R = new Float32Array(length);
  const r = rng('applause');
  const clapLen = Math.round(0.028 * sr);
  for (let c = 0; c < 170; c++) {
    const near = r() ** 1.7; // most of the hall is further off
    const pan = r.range(-0.9, 0.9);
    const gain = 0.02 + 0.036 * near;
    const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4);
    const gr = gain * Math.sin(((pan + 1) * Math.PI) / 4);
    const centre = 620 * 2 ** r.range(0, 1.5);
    const q = r.range(1.3, 2.8);
    const templates = [0, 1, 2].map(() => {
      const x = noise(r, clapLen);
      const a = r.range(0.002, 0.0038) * sr;
      const d = r.range(0.0028, 0.0055) * sr;
      for (let i = 0; i < clapLen; i++) {
        x[i] *= (i < a ? smooth01(i / a) : Math.exp(-(i - a) / d)) * Math.min(1, (clapLen - i) / 96);
      }
      filter(x, biquad('bp', centre * r.range(0.93, 1.07), q, 0, sr));
      filter(x, biquad('lp', 2200 + 2600 * near, 0.7, 0, sr));
      filter(x, biquad('lp', 5200, 0.7, 0, sr));
      return x;
    });
    const period = 1 / r.range(2.7, 4.3);
    const join = start + r() ** 0.8 * (full - start);
    const leave = fade + r() * (end - fade);
    for (let t = join; t < leave; t += period * r.range(0.9, 1.1)) {
      const x = templates[r.int(3)];
      const at = Math.round((t - tau0) * sr);
      // a clapper starts shyly and tires at the end
      // the first hands are tentative; the hall gathers over a second and a half
      const swell = (smooth01((t - join) / 0.7) * 0.6 + 0.4) * (0.3 + 0.7 * smooth01((t - start) / 1.5));
      const tire = 1 - 0.65 * smooth01((t - (leave - 0.9)) / 0.9);
      const g = swell * tire * r.range(0.7, 1.15);
      for (let i = 0; i < clapLen && at + i < length; i++) {
        L[at + i] += gl * g * x[i];
        R[at + i] += gr * g * x[i];
      }
    }
  }
  return { L, R };
}
