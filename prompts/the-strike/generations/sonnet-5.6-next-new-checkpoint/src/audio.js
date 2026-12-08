// All of the film's sound, synthesised: no samples, no speech, no raw saws.
//
// Music in D major: warm additive strings and choir, a felt-piano melody, one
// soft chime per leader step, harp for the upward leaders, a bloom at the
// return stroke. Then rain, gutters and the physical thunder of the channel.
// Deterministic: every random number comes from a seeded generator.
import { synthThunder } from '../strike/thunder.js';
import { T_ATTACH } from '../strike/timemap.js';

export const SR = 48000;
const TAU = Math.PI * 2;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- buses ----
class Bus {
  constructor(n) { this.l = new Float32Array(n); this.r = new Float32Array(n); this.n = n; }
}
const panGains = (p) => [Math.cos((p + 1) * Math.PI / 4), Math.sin((p + 1) * Math.PI / 4)];

// ----------------------------------------------------------- wavetables ----
const TS = 4096;
const tableCache = new Map();
/** band-limited table: amps(h, f) for harmonics up to `top` Hz */
function table(kind, f) {
  const key = kind + ':' + Math.round(f * 4);
  let t = tableCache.get(key);
  if (t) return t;
  t = new Float32Array(TS + 1);
  const R = rng(1000 + Math.round(f));
  // sustained tones stop at 2 kHz
  const top = kind === 'cello' ? 1800 : 2000;
  const H = Math.max(1, Math.floor(top / f));
  let norm = 0;
  for (let h = 1; h <= H; h++) {
    const hz = h * f;
    let a;
    if (kind === 'choir') {
      // a closed "ah-oo": two broad formants and a whisper of a third
      const F = (c, bw, g) => g / (1 + ((hz - c) / bw) ** 2);
      a = (F(520, 140, 1) + F(980, 190, 0.8) + F(1750, 220, 0.22) + 0.03) / Math.pow(h, 0.55);
    } else if (kind === 'cello') {
      a = (1 / Math.pow(h, 1.35)) * (1 + 0.5 / (1 + ((hz - 420) / 160) ** 2)) / (1 + (hz / 1100) ** 2);
    } else {
      a = (1 / Math.pow(h, 1.25)) / (1 + (hz / 2000) ** 2);
    }
    const ph = R() * TAU;
    for (let i = 0; i < TS; i++) t[i] += a * Math.sin((TAU * h * i) / TS + ph);
    norm += a * a;
  }
  const g = 1 / Math.sqrt(norm / 2);
  for (let i = 0; i < TS; i++) t[i] *= g * 0.5;
  t[TS] = t[0];
  tableCache.set(key, t);
  return t;
}

/** sustained voice: detuned copies across the stereo field, raised-cosine edges */
function sustain(bus, kind, midi, t0, t1, amp, { attack = 1.6, release = 2.4, pan = 0, vib = 0.0018, vibRate = 4.8, seed = 1, swell = null } = {}) {
  const f = mtof(midi);
  const tab = table(kind, f);
  const R = rng(seed * 131 + midi * 17 + Math.round(t0 * 100));
  const i0 = Math.max(0, Math.floor(t0 * SR));
  const i1 = Math.min(bus.n, Math.ceil((t1 + release) * SR));
  const voices = [[-0.0042, -0.45], [0.0001, 0], [0.0039, 0.45]];
  const CTRL = 64;
  for (const [det, spread] of voices) {
    const [gl, gr] = panGains(clamp(pan + spread * 0.7, -0.8, 0.8));
    let ph = R() * TS;
    const vph = R() * TAU;
    const vr = vibRate * (0.9 + 0.2 * R());
    const base = (f * (1 + det) * TS) / SR;
    let inc = base, env = 0, envStep = 0;
    for (let i = i0; i < i1; i++) {
      if ((i - i0) % CTRL === 0) {
        const t = i / SR;
        const next = (u) => {
          const a = clamp((u - t0) / attack);
          const r = 1 - clamp((u - t1) / release);
          let e = (0.5 - 0.5 * Math.cos(Math.PI * a)) * (0.5 - 0.5 * Math.cos(Math.PI * r));
          if (swell) e *= swell(u);
          return e;
        };
        env = next(t);
        envStep = (next(t + CTRL / SR) - env) / CTRL;
        inc = base * (1 + vib * Math.sin(TAU * vr * t + vph) * clamp((t - t0 - 0.3) / 1.2));
      }
      const k = ph | 0;
      const s = (tab[k] + (tab[k + 1] - tab[k]) * (ph - k)) * env * amp * 0.34;
      env += envStep;
      bus.l[i] += s * gl;
      bus.r[i] += s * gr;
      ph += inc;
      if (ph >= TS) ph -= TS;
    }
  }
}

/** struck or plucked tone: decaying partials made by rotating phasors */
function struck(bus, f, t, amp, pan, partials, { attack = 0.006, seed = 0 } = {}) {
  const i0 = Math.floor(t * SR);
  if (i0 >= bus.n || i0 < 0) return;
  const [gl, gr] = panGains(pan);
  const atk = Math.max(1, Math.floor(attack * SR));
  const R = rng(seed + Math.round(f * 7) + i0);
  for (const [mult, a, tau0] of partials) {
    const hz = f * mult;
    if (hz > 9000) continue;
    // nothing above 2 kHz may ring: it is gone within half a second
    const tau = hz > 2000 ? Math.min(tau0, 0.1) : tau0;
    const w = (TAU * hz) / SR;
    const cw = Math.cos(w), sw = Math.sin(w);
    const ph = R() * 0.3;
    let s = Math.sin(ph), c = Math.cos(ph);
    const dec = Math.exp(-1 / (tau * SR));
    let e = a * amp;
    const len = Math.min(bus.n - i0, Math.ceil(tau * 7 * SR));
    for (let k = 0; k < len; k++) {
      const ns = s * cw + c * sw;
      c = c * cw - s * sw;
      s = ns;
      let g = e;
      if (k < atk) g *= 0.5 - 0.5 * Math.cos((Math.PI * k) / atk);
      if (len - k < 480) g *= (len - k) / 480;
      const v = s * g;
      bus.l[i0 + k] += v * gl;
      bus.r[i0 + k] += v * gr;
      e *= dec;
    }
  }
}

const piano = (bus, midi, t, vel, pan = 0, len = 1) => {
  const f = mtof(midi);
  const P = [];
  for (let h = 1; h <= 7; h++) P.push([h * Math.sqrt(1 + 0.00035 * h * h), 1 / Math.pow(h, 2.0), (2.4 * len) / Math.pow(h, 0.75)]);
  P.push([1.0022, 0.55, 3.0 * len]); // the second string, a hair sharp
  struck(bus, f, t, vel * 0.22, pan, P, { attack: 0.011 });
};
const chime = (bus, midi, t, vel, pan, clear = false) => {
  const P = clear
    ? [[1, 1, 0.5], [2.0, 0.28, 0.24], [3.0, 0.09, 0.12], [4.16, 0.035, 0.07]]
    : [[1, 1, 0.24], [2.0, 0.12, 0.11]];
  struck(bus, mtof(midi), t, vel, pan, P, { attack: clear ? 0.008 : 0.006 });
};
const harp = (bus, midi, t, vel, pan) => {
  const P = [];
  for (let h = 1; h <= 6; h++) P.push([h, 1 / Math.pow(h, 1.75), 1.3 / Math.pow(h, 0.9)]);
  struck(bus, mtof(midi), t, vel * 0.2, pan, P, { attack: 0.005 });
};
const mallet = (bus, midi, t, vel, tau = 1.8) => {
  struck(bus, mtof(midi), t, vel, 0, [[1, 1, tau], [2.0, 0.35, tau * 0.5], [3.0, 0.08, tau * 0.2]], { attack: 0.045 });
};

// --------------------------------------------------------------- filters ----
function onepole(x, fc, high = false) {
  const k = 1 - Math.exp((-TAU * fc) / SR);
  let a = 0;
  for (let i = 0; i < x.length; i++) {
    a += k * (x[i] - a);
    x[i] = high ? x[i] - a : a;
  }
  return x;
}
function biquad(x, b0, b1, b2, a1, a2) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y;
    x[i] = y;
  }
  return x;
}
function rbj(type, f, q, gainDb = 0) {
  const w = (TAU * f) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q);
  const A = Math.pow(10, gainDb / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = (1 - c) / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
  else if (type === 'hishelf') {
    const sq = 2 * Math.sqrt(A) * al;
    b0 = A * (A + 1 + (A - 1) * c + sq); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - sq);
    a0 = A + 1 - (A - 1) * c + sq; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - sq;
  } else if (type === 'loshelf') {
    const sq = 2 * Math.sqrt(A) * al;
    b0 = A * (A + 1 - (A - 1) * c + sq); b1 = 2 * A * (A - 1 - (A + 1) * c); b2 = A * (A + 1 - (A - 1) * c - sq);
    a0 = A + 1 + (A - 1) * c + sq; a1 = -2 * (A - 1 + (A + 1) * c); a2 = A + 1 + (A - 1) * c - sq;
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
const eq = (bus, ...spec) => { biquad(bus.l, ...rbj(...spec)); biquad(bus.r, ...rbj(...spec)); };

// ---------------------------------------------------------------- reverb ----
/** Schroeder/Moorer room: 8 damped combs and 4 allpasses per side */
function reverb(send, out, { room = 0.87, damp = 0.38, wet = 1, predelay = 0.028 } = {}) {
  const scale = SR / 44100;
  const combs = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116];
  const alls = [556, 441, 341, 225];
  const pd = Math.floor(predelay * SR);
  for (let ch = 0; ch < 2; ch++) {
    const input = ch ? send.r : send.l;
    const other = ch ? send.l : send.r;
    const dst = ch ? out.r : out.l;
    const acc = new Float32Array(send.n);
    for (const c0 of combs) {
      const len = Math.round((c0 + ch * 23) * scale);
      const buf = new Float32Array(len);
      let p = 0, store = 0;
      for (let i = 0; i < send.n; i++) {
        const x = i >= pd ? (input[i - pd] * 0.8 + other[i - pd] * 0.2) * 0.015 : 0;
        const y = buf[p];
        store = y * (1 - damp) + store * damp;
        buf[p] = x + store * room;
        if (++p === len) p = 0;
        acc[i] += y;
      }
    }
    for (const a0 of alls) {
      const len = Math.round((a0 + ch * 23) * scale);
      const buf = new Float32Array(len);
      let p = 0;
      for (let i = 0; i < send.n; i++) {
        const b = buf[p];
        const x = acc[i];
        acc[i] = b - x;
        buf[p] = x + b * 0.5;
        if (++p === len) p = 0;
      }
    }
    for (let i = 0; i < send.n; i++) dst[i] += acc[i] * wet;
  }
}

const mixInto = (dst, src, g) => {
  for (let i = 0; i < dst.n; i++) { dst.l[i] += src.l[i] * g; dst.r[i] += src.r[i] * g; }
};

// ----------------------------------------------------------------- score ----
// [start, end, bass, [pad notes], [choir notes]]
const CHORDS = [
  [0.0, 8.0, 38, [57, 64, 66], []], //              Dadd9
  [8.0, 11.5, 35, [54, 57, 62], []], //             Bm7
  [11.5, 15.0, 43, [54, 59, 62], []], //            Gmaj7
  [15.0, 22.0, 43, [57, 59, 62, 66], [69]], //      Gmaj9
  [22.0, 25.0, 40, [55, 59, 62, 66], [71]], //      Em9
  [25.0, 28.0, 42, [57, 62, 66], [69, 74]], //      D/F#
  [28.0, 33.0, 43, [55, 59, 62, 66], [71, 74]], //  Gmaj7
  [33.0, 36.5, 45, [57, 62, 64, 67], [69, 74, 76]], // A7sus4
  [36.5, 40.0, 38, [54, 57, 62, 66, 69], [62, 66, 69, 74]], // D major: the bloom
  [40.0, 42.5, 38, [55, 59, 62, 67], [67, 71, 74]], // G/D
  [42.5, 44.5, 38, [54, 57, 62, 66], [66, 69, 74]], // D
  [44.5, 46.5, 38, [54, 57, 62], [66, 69]], //      D
  [46.5, 48.5, 35, [54, 57, 62], [66, 69]], //      Bm
  [48.5, 50.5, 43, [55, 59, 62], [67, 71]], //      G
  [50.5, 52.6, 45, [57, 62, 64], [69, 74]], //      Asus
  [52.6, 59.6, 38, [57, 62, 64, 66], [66, 69]], //  Dadd9, home
];

// the tune: [time, midi, velocity]
const MELODY = [
  [1.6, 62, 0.55], [3.2, 64, 0.55], [4.8, 66, 0.62], [6.4, 69, 0.7], [8.8, 66, 0.6], [10.4, 64, 0.55],
  [12.0, 66, 0.5], [13.4, 62, 0.45],
  [15.4, 67, 0.62], [17.0, 71, 0.72], [18.6, 69, 0.66], [20.4, 66, 0.58], [22.2, 64, 0.55], [23.8, 62, 0.52],
  [25.4, 66, 0.55], [26.8, 69, 0.6],
  [28.6, 66, 0.6], [30.2, 69, 0.66], [31.8, 71, 0.72], [33.4, 74, 0.8], [35.0, 76, 0.7],
  [36.55, 78, 1.0], [38.2, 81, 0.82], [39.6, 78, 0.6], [40.4, 79, 0.75], [41.8, 74, 0.6], [42.7, 78, 0.7], [43.8, 76, 0.55],
  [44.8, 69, 0.6], [45.8, 66, 0.5], [46.8, 71, 0.6], [47.8, 66, 0.5], [48.8, 67, 0.56], [49.8, 71, 0.6], [50.8, 69, 0.55], [51.8, 64, 0.5],
  [53.2, 66, 0.55], [54.8, 64, 0.5], [56.4, 62, 0.6],
];

/**
 * Render the soundtrack.
 * opts: { sim, map, listener, right, seconds }
 * Returns { sampleRate, left, right, info }.
 */
export function renderAudio({ sim, map, listener, right, seconds = 60, onProgress = () => {} }) {
  const n = Math.round(seconds * SR);
  const pads = new Bus(n), keys = new Bus(n), bells = new Bus(n), low = new Bus(n), rain = new Bus(n), thunder = new Bus(n);
  const R = rng(20260719);

  // ---- strings, choir and bass
  CHORDS.forEach(([t0, t1, bass, notes, choir], i) => {
    const bloom = Math.abs(t0 - T_ATTACH) < 0.01;
    // a long crescendo into the connection, relaxed again as the stroke fades
    const swell = (t) => 0.62 + 0.2 * smooth(14, 28, t) + 0.36 * smooth(29, 36.4, t) - 0.16 * smooth(39, 46, t) - 0.12 * smooth(46, 53, t) - 0.12 * smooth(55, 59, t);
    const atk = bloom ? 0.16 : i === 0 ? 1.4 : 1.3;
    const rel = bloom ? 2.6 : i === CHORDS.length - 1 ? 1.2 : 2.0;
    const st = Math.max(0, bloom ? t0 - 0.03 : t0 - 0.35);
    for (const [k, m] of notes.entries()) sustain(pads, 'string', m, st, t1 - 0.2, 0.32 * (bloom ? 1.12 : 1), { attack: atk, release: rel, pan: ((k % 2) * 2 - 1) * 0.22, seed: i * 7 + k, swell });
    sustain(low, 'cello', bass, st, t1 - 0.2, 0.34 * (bloom ? 1.25 : 1), { attack: atk * 0.8, release: rel, vib: 0.0012, seed: i * 11, swell });
    sustain(low, 'cello', bass + 12, st, t1 - 0.2, 0.2, { attack: atk, release: rel, vib: 0.0016, seed: i * 13, pan: 0.1, swell });
    for (const [k, m] of choir.entries()) sustain(pads, 'choir', m, st + (bloom ? 0 : 0.4), t1 - 0.1, bloom ? 0.3 : 0.17, { attack: bloom ? 0.22 : 1.8, release: rel + 0.4, vib: 0.0042, vibRate: 5.1, pan: ((k % 3) - 1) * 0.3, seed: i * 17 + k, swell });
  });
  onProgress(0.25);

  // ---- the melody, with a quiet broken-chord figure under it
  for (const [t, m, v] of MELODY) {
    piano(keys, m, t, v, 0.06, t > 55 ? 1.8 : 1.15);
    if (t > T_ATTACH - 0.1 && t < 44) piano(keys, m - 12, t + 0.012, v * 0.5, -0.18);
  }
  CHORDS.forEach(([t0, t1, bass, notes]) => {
    if (t0 >= 36 && t0 < 40) return;
    const seq = [bass + 12, notes[0], notes[1], notes[2]];
    const step = 0.78;
    for (let k = 0, t = t0 + 0.4; t < t1 - 0.3; t += step, k++) harp(keys, seq[k % 4], t, 0.2 + (t < 28 ? 0 : 0.06), ((k % 4) - 1.5) * 0.16);
  });

  // ---- one soft chime for each step of the leader, a clearer one for each branch
  const scale = [74, 76, 78, 81, 83, 86, 88, 90];
  let lastStep = -1, lastBranch = -1;
  const events = [...sim.events].sort((a, b) => a.t - b.t);
  for (const e of events) {
    const t = map.film(e.t);
    if (t < 0.05 || t > T_ATTACH - 0.05 || e.y > 1900) continue;
    const depth = clamp(1 - e.y / 1800);
    const idx = clamp(Math.floor(depth * 6.2 + R() * 2.4), 0, scale.length - 1);
    const pan = clamp((R() - 0.5) * 0.9 + (sim.nodes[e.node].p[0] / 900), -0.6, 0.6);
    if (e.newBranch && t - lastBranch > 0.16) {
      lastBranch = t;
      chime(bells, scale[idx] - 12, t, 0.036 + 0.02 * depth, pan, true);
    } else if (t - lastStep > 0.052) {
      lastStep = t;
      chime(bells, scale[idx], t, 0.01 + 0.017 * depth, pan, false);
    }
  }

  // ---- harp glissandi as the upward leaders rise
  const GLISS = [62, 66, 69, 71, 74, 78, 81, 83];
  const streamerTimes = [];
  for (const s of sim.streamers || []) {
    const t = map.film(s.t0);
    if (t > 0 && t < T_ATTACH) streamerTimes.push(t);
  }
  streamerTimes.sort((a, b) => a - b);
  streamerTimes.forEach((t, i) => {
    const t0 = Math.max(t, (streamerTimes[i - 1] || -9) + 0.55);
    const pan = (i % 2 ? 1 : -1) * 0.32;
    for (let k = 0; k < GLISS.length; k++) harp(bells, GLISS[k] + (i % 3 === 2 ? -5 : 0), t0 + k * 0.085, 0.3 + k * 0.02, pan * (1 - k / 10));
  });
  // the one that will win
  for (let k = 0; k < 11; k++) harp(bells, [50, 57, 62, 66, 69, 74, 76, 78, 81, 83, 86][k], 28.05 + k * 0.095, 0.42, (k - 5) * 0.05);

  // ---- the connection and the return stroke: a warm bloom, never a crack
  mallet(low, 38, T_ATTACH - 0.02, 0.2, 2.2);
  mallet(low, 50, T_ATTACH - 0.01, 0.1, 1.6);
  [50, 57, 62, 66, 69, 74, 78, 81].forEach((m, k) => piano(keys, m, T_ATTACH + k * 0.045, 0.55 - k * 0.02, (k - 3.5) * 0.08, 1.5));
  [86, 90, 93].forEach((m, k) => chime(bells, m - 12, T_ATTACH + 0.3 + k * 0.22, 0.045, (k - 1) * 0.35, true));
  // the later strokes: soft low bells
  for (const [i, d] of [52000, 118000, 176000].entries()) mallet(low, [50, 45, 38][i], map.film(sim.tAttach + d), 0.09 - i * 0.02, 0.7);
  onProgress(0.4);

  // ---- slow water while time is stretched: single drops, tuned
  for (let t = 0.7; t < 27; t += 1.1 + R() * 1.6) {
    const m = [74, 78, 81, 86, 83][Math.floor(R() * 5)];
    struck(bells, mtof(m), t, 0.014, (R() - 0.5) * 1.1, [[1, 1, 0.09], [1.5, 0.2, 0.05]], { attack: 0.004 });
  }

  // ---- rain, drips and gutters come back with real time
  const flow = (t) => smooth(3.9, 0.15, map.logS(t));
  {
    for (const [ch, seed] of [[rain.l, 5], [rain.r, 91]]) {
      const Q = rng(seed);
      let b0 = 0, b1 = 0, b2 = 0, g = 0, gStep = 0, wob = 1;
      for (let i = 0; i < n; i++) {
        if (i % 480 === 0) {
          const t = i / SR;
          wob += (0.82 + 0.36 * Q() - wob) * 0.08;
          const nxt = flow(t + 0.01) * wob;
          gStep = (nxt - g) / 480;
        }
        g += gStep;
        const w = Q() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        ch[i] = (b0 + b1 + b2 + w * 0.1848) * 0.011 * g;
      }
      onepole(ch, 2300);
      onepole(ch, 3200);
      onepole(ch, 220, true);
    }
    // patter on slate and cobbles
    for (let t = 44; t < seconds - 0.1; t += -Math.log(1 - R()) / 46) {
      const f = 520 + R() * R() * 1300;
      struck(rain, f, t, (0.004 + 0.011 * R() * R()) * flow(t), (R() - 0.5) * 1.5, [[1, 1, 0.006 + R() * 0.012]], { attack: 0.002 });
    }
    // the gutter's bubbling
    for (let t = 46; t < seconds - 0.2; t += -Math.log(1 - R()) / 9) {
      const f = 190 + R() * 330;
      struck(rain, f, t, 0.013 * flow(t) * (0.4 + R()), (R() - 0.5) * 0.8, [[1, 1, 0.03], [1.62, 0.3, 0.018]], { attack: 0.008 });
    }
  }
  onProgress(0.55);

  // ---- thunder from the simulated channel
  let thunderInfo = null;
  if (listener) {
    const th = synthThunder({ sim, map, listener, right, sr: SR, seconds });
    thunderInfo = th.info;
    thunder.l.set(th.left);
    thunder.r.set(th.right);
    eq(thunder, 'hp', 34, 0.707);
    eq(thunder, 'hp', 30, 0.707);
    eq(thunder, 'lp', 1500, 0.6);
    // round the leading edge: a roll, not a gunshot
    const i0 = Math.floor(th.info.first * SR);
    for (let i = Math.max(0, i0 - 100); i < Math.min(n, i0 + SR * 0.5); i++) {
      const e = smooth(-0.01, 0.38, (i - i0) / SR);
      thunder.l[i] *= 0.15 + 0.85 * e;
      thunder.r[i] *= 0.15 + 0.85 * e;
    }
    // even out the loudest claps, then set the level
    let peak = 1e-9;
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(thunder.l[i]), Math.abs(thunder.r[i]));
    const drive = 1.7 / peak;
    for (let i = 0; i < n; i++) {
      thunder.l[i] = Math.tanh(thunder.l[i] * drive) * 0.34;
      thunder.r[i] = Math.tanh(thunder.r[i] * drive) * 0.34;
    }
    eq(thunder, 'lp', 1700, 0.6);
    // echoes off hills and cloud keep it rolling
    const dry = [thunder.l.slice(), thunder.r.slice()];
    for (const [d, g, ch] of [[0.43, 0.3, 1], [0.97, 0.24, 0], [1.71, 0.18, 1], [2.63, 0.12, 0]]) {
      const k = Math.floor(d * SR);
      const l = onepole(dry[ch].slice(), 340), r = onepole(dry[1 - ch].slice(), 340);
      for (let i = k; i < n; i++) { thunder.l[i] += l[i - k] * g; thunder.r[i] += r[i - k] * g; }
    }
  }
  onProgress(0.7);

  // ---- mix
  const master = new Bus(n), send = new Bus(n);
  eq(pads, 'hp', 120, 0.7);
  eq(pads, 'peak', 320, 0.8, -2);
  eq(keys, 'hp', 90, 0.7);
  eq(keys, 'peak', 3000, 0.9, -1.5);
  eq(bells, 'hp', 200, 0.7);
  eq(bells, 'lp', 6500, 0.7);
  eq(low, 'hp', 36, 0.7);
  // music steps back a little under the thunder
  const duck = (t) => 1 - 0.3 * smooth(52.5, 53.4, t) * (1 - smooth(56.5, 59, t));
  for (const [bus, dryG, wetG] of [[pads, 0.8, 0.75], [keys, 0.95, 0.55], [bells, 0.9, 0.9], [low, 0.62, 0.12], [rain, 1.0, 0.1], [thunder, 0.78, 0.35]]) {
    const dk = bus === rain || bus === thunder ? null : duck;
    let g = 1;
    for (let i = 0; i < n; i++) {
      if (dk && i % 256 === 0) g = dk(i / SR);
      const l = bus.l[i] * g, r = bus.r[i] * g;
      master.l[i] += l * dryG; master.r[i] += r * dryG;
      send.l[i] += l * wetG; send.r[i] += r * wetG;
    }
  }
  reverb(send, master, { room: 0.885, damp: 0.42, wet: 0.62 });
  onProgress(0.85);

  eq(master, 'hp', 29, 0.707);
  eq(master, 'loshelf', 140, 0.7, -2.0);
  eq(master, 'peak', 1500, 0.65, 3.5);
  eq(master, 'hishelf', 2600, 0.6, 2.5);
  eq(master, 'hishelf', 9000, 0.7, -3.0);
  // open gently, close completely
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const g = (0.5 - 0.5 * Math.cos(Math.PI * clamp(t / 0.35))) * (0.5 - 0.5 * Math.cos(Math.PI * clamp((seconds - t) / 1.1)));
    master.l[i] *= g;
    master.r[i] *= g;
  }
  const loud = masterize(master, -14.0, -1.6);
  onProgress(1);
  return { sampleRate: SR, left: master.l, right: master.r, info: { ...loud, thunder: thunderInfo, streamers: streamerTimes } };
}

// ------------------------------------------------------------- mastering ----
/** ITU-R BS.1770 integrated loudness of a stereo pair at 48 kHz */
export function loudness(l, r) {
  const hop = SR / 10, block = 4 * hop;
  const z = [l, r].map((x) => {
    const y = Float32Array.from(x);
    biquad(y, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585);
    biquad(y, 1.0, -2.0, 1.0, -1.99004745483398, 0.99007225036621);
    return y;
  });
  const P = [];
  for (let s = 0; s + block <= l.length; s += hop) {
    let a = 0;
    for (const y of z) for (let i = s; i < s + block; i++) a += y[i] * y[i];
    P.push(a / block);
  }
  const L = (p) => -0.691 + 10 * Math.log10(p + 1e-20);
  const gated = P.filter((p) => L(p) > -70);
  const mean = (v) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
  const rel = L(mean(gated)) - 10;
  return L(mean(gated.filter((p) => L(p) > rel)));
}

// 4x oversampling taps for inter-sample peaks
const PHASES = [0.25, 0.5, 0.75].map((frac) => {
  const taps = [];
  for (let k = -7; k <= 8; k++) {
    const x = k - frac;
    const win = 0.5 + 0.5 * Math.cos((Math.PI * x) / 8.5);
    taps.push((Math.sin(Math.PI * x) / (Math.PI * x)) * win);
  }
  return taps;
});
export function truePeak(x) {
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    let m = Math.abs(x[i]);
    if (m > 0.2 && i > 8 && i < x.length - 9) {
      for (const t of PHASES) {
        let s = 0;
        for (let k = 0; k < 16; k++) s += x[i + k - 7] * t[k];
        const a = Math.abs(s);
        if (a > m) m = a;
      }
    }
    out[i] = m;
  }
  return out;
}

/** look-ahead peak limiter working on inter-sample peaks */
function limit(bus, ceiling) {
  const n = bus.n, look = Math.floor(0.006 * SR);
  const pl = truePeak(bus.l), pr = truePeak(bus.r);
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) need[i] = Math.min(1, ceiling / Math.max(1e-9, pl[i], pr[i]));
  // sliding minimum over the look-ahead window
  const min = new Float32Array(n);
  const q = new Int32Array(n);
  let head = 0, tail = 0, j = 0;
  for (let i = 0; i < n; i++) {
    while (j < n && j <= i + look) {
      while (tail > head && need[q[tail - 1]] >= need[j]) tail--;
      q[tail++] = j++;
    }
    while (q[head] < i - look) head++;
    min[i] = need[q[head]];
  }
  // smooth: moving average for the attack, exponential for the release
  const rel = 1 - Math.exp(-1 / (0.16 * SR));
  let sum = 0, g = 1;
  const env = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    g = min[i] < g ? min[i] : g + (min[i] - g) * rel;
    env[i] = g;
  }
  const w = look;
  for (let i = 0; i < w; i++) sum += env[Math.min(n - 1, i)];
  for (let i = 0; i < n; i++) {
    const a = sum / w;
    const v = Math.min(a, need[i]);
    bus.l[i] *= v;
    bus.r[i] *= v;
    sum += env[Math.min(n - 1, i + w)] - env[i];
  }
}

function masterize(bus, target, ceilingDb) {
  const ceiling = Math.pow(10, ceilingDb / 20);
  let lufs = loudness(bus.l, bus.r);
  let gain = Math.pow(10, (target - lufs) / 20);
  const orig = [bus.l.slice(), bus.r.slice()];
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < bus.n; i++) { bus.l[i] = orig[0][i] * gain; bus.r[i] = orig[1][i] * gain; }
    limit(bus, ceiling);
    lufs = loudness(bus.l, bus.r);
    if (Math.abs(lufs - target) < 0.15) break;
    gain *= Math.pow(10, (target - lufs) / 20);
  }
  let peak = 0, dc = 0;
  const a = truePeak(bus.l), b = truePeak(bus.r);
  for (let i = 0; i < bus.n; i++) { peak = Math.max(peak, a[i], b[i]); dc += bus.l[i] + bus.r[i]; }
  return { lufs, truePeakDb: 20 * Math.log10(peak), dc: dc / (2 * bus.n) };
}

/** 16-bit WAV bytes with triangular dither */
export function toWav(left, right, sr = SR) {
  const n = left.length;
  const buf = new ArrayBuffer(44 + n * 4);
  const v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, sr, true);
  v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 4, true);
  const R = rng(3);
  for (let i = 0; i < n; i++) {
    for (let ch = 0; ch < 2; ch++) {
      const s = (ch ? right : left)[i] * 32767 + R() - R();
      v.setInt16(44 + i * 4 + ch * 2, Math.max(-32768, Math.min(32767, Math.round(s))), true);
    }
  }
  return new Uint8Array(buf);
}
