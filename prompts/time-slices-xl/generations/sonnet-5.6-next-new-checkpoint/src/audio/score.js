// ───────────────────────────────────────────────────────────────────────────
// The score: slow string-like pads and a few soft bell notes, one harmony per
// age, building under the climb of the spire and resolving in D major as the
// whole spiral comes back into frame. Oscillators and filters only.
// ───────────────────────────────────────────────────────────────────────────
import { midi, adderChain } from './dsp.js';

// where to plug a voice: a node, or an adder chain
const into = (out) => (typeof out === 'function' ? out : (node) => node.connect(out));

// [screen time it arrives, notes, filter brightness]
export const CHORDS = [
  [0.0, [38, 45, 50, 53, 57, 64], 1500], //  the spiral: D minor 9
  [6.0, [38, 45, 53, 57, 62], 850], //       66,000,000 BC: low D minor
  [14.1, [34, 46, 50, 57, 64], 1100], //     ice: Bb maj7 #11
  [22.1, [43, 50, 53, 58, 62, 69], 1150], // 2500 BC: G minor 9
  [29.7, [36, 48, 55, 62, 64], 1250], //     AD 100: C add 9
  [38.1, [41, 48, 53, 60, 65], 1050], //     1350: open fifths on F
  [46.0, [34, 46, 50, 57, 60, 65], 1150], // 1890: Bb maj9
  [54.4, [43, 50, 53, 58, 60, 65], 1500], // 2025: G minor 11
  [62.2, [45, 53, 57, 60, 64, 67], 1700], // 2025 street: F maj9 over A
  [69.8, [39, 46, 55, 62, 69, 74], 1900], // 2200: Eb maj7 #11
  [79.2, [41, 48, 57, 64, 67, 72], 1800], // 4000: F maj9
  [86.2, [34, 46, 53, 60, 62, 69], 1100], // 10,000: Bb add9, at rest
  [92.7, [36, 48, 55, 58, 62, 65], 1800], // the build: C9 sus
  [94.8, [38, 50, 57, 62, 67, 69, 74], 2500], // D sus4 add9
  [96.8, [38, 50, 57, 62, 66, 69, 74, 78], 2700], // resolve: D major
];
// the harmony heard while standing in each age (0 = out in the open sky)
export const ERA_CHORD = [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11];

// a few notes of theme: [time, note, strength]
const BELLS = [
  [1.3, 74, 0.7], [2.5, 81, 0.55], [3.9, 76, 0.5],
  [15.6, 77, 0.45], [17.0, 76, 0.4], [20.9, 69, 0.4],
  [23.4, 74, 0.4], [24.6, 70, 0.35],
  [30.4, 76, 0.45], [31.8, 79, 0.35],
  [39.0, 72, 0.4], [40.2, 69, 0.35],
  [47.0, 74, 0.4], [48.2, 77, 0.35],
  [55.6, 74, 0.45], [57.0, 77, 0.4], [58.4, 82, 0.4], [63.4, 81, 0.4], [64.8, 76, 0.35],
  [70.8, 79, 0.45], [72.0, 81, 0.4], [74.4, 86, 0.35],
  [80.2, 81, 0.45], [81.6, 79, 0.4], [83.0, 76, 0.35],
  [87.0, 74, 0.5], [88.4, 77, 0.4], [90.4, 81, 0.4],
  [93.0, 74, 0.5], [94.0, 79, 0.55], [94.9, 81, 0.6], [95.8, 86, 0.65], [96.8, 90, 0.8], [98.2, 86, 0.4],
];

// overall shape of the score across the film
const SWELL = [[0, 0.95], [2.5, 1.0], [7, 0.7], [20, 0.72], [36, 0.78], [54, 0.86], [69, 0.9], [84, 0.82], [90, 0.7], [93, 0.95], [95.5, 1.35], [97.1, 1.5], [98.6, 1.15], [99.4, 0.55], [100, 0]];

const waves = new WeakMap();
// a warm tone with a soft fall of harmonics
function warm(ctx) {
  let w = waves.get(ctx);
  if (!w) {
    const n = 24;
    const re = new Float32Array(n), im = new Float32Array(n);
    for (let k = 1; k < n; k++) im[k] = Math.pow(k, -1.55) * (k % 2 ? 1 : 0.72);
    w = ctx.createPeriodicWave(re, im);
    waves.set(ctx, w);
  }
  return w;
}

// one chord from t0, held to t1, crossfading with its neighbours
export function padChord(ctx, out, notes, t0, t1, { level = 1, bright = 1300, attack = 1.9, release = 2.8 } = {}) {
  const start = Math.max(0, t0);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 0.5;
  filter.frequency.setValueAtTime(bright * 0.55, start);
  filter.frequency.linearRampToValueAtTime(bright, start + attack + 1);
  filter.frequency.linearRampToValueAtTime(bright * 0.7, Math.max(t1, start + attack + 1.2) + release);
  const env = ctx.createGain();
  const a = start + Math.max(attack, 0.02);
  const b = Math.max(t1, a);
  env.gain.setValueAtTime(0, start);
  env.gain.linearRampToValueAtTime(level, a);
  env.gain.setValueAtTime(level, b);
  env.gain.linearRampToValueAtTime(0, b + release);
  filter.connect(env);
  into(out)(env);
  const voices = adderChain(ctx, filter);
  const stop = b + release + 0.05;
  const share = 0.2 / Math.sqrt(notes.length);
  notes.forEach((m, i) => {
    const f = midi(m);
    const low = i === 0;
    for (const side of [-1, 1]) {
      const o = ctx.createOscillator();
      if (low) o.type = 'sine';
      else o.setPeriodicWave(warm(ctx));
      o.frequency.value = f;
      o.detune.value = side * (low ? 2 : 6 + (i % 3) * 1.5);
      // a slow drift so held notes keep moving
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.11 + 0.037 * i + (side > 0 ? 0.021 : 0);
      const depth = ctx.createGain();
      depth.gain.value = low ? 1 : 3.5;
      lfo.connect(depth).connect(o.detune);
      const g = ctx.createGain();
      g.gain.value = share * (low ? 1.5 : 1 / (1 + 0.12 * i));
      const p = ctx.createStereoPanner();
      p.pan.value = low ? side * 0.12 : side * (0.25 + 0.09 * i);
      o.connect(g).connect(p);
      voices(p);
      o.start(start);
      lfo.start(start);
      o.stop(stop);
      lfo.stop(stop);
    }
  });
}

export function bell(ctx, out, m, t, level = 0.5, pan = 0) {
  const f = midi(m);
  const p = ctx.createStereoPanner();
  p.pan.value = pan;
  into(out)(p);
  const partials = adderChain(ctx, p);
  for (const [ratio, amp, decay] of [[1, 1, 2.6], [2.001, 0.28, 1.4], [3.012, 0.1, 0.8]]) {
    const o = ctx.createOscillator();
    o.frequency.value = f * ratio;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level * amp * 0.075, t + 0.025);
    g.gain.setTargetAtTime(0, t + 0.025, decay / 4);
    o.connect(g);
    partials(g);
    o.start(t);
    o.stop(t + decay * 1.6);
  }
}

// the whole timeline, scheduled so that film time 0 falls at context time `zero`
export function scheduleScore(ctx, out, zero = 0, from = 0) {
  const master = ctx.createGain();
  master.connect(out);
  const add = adderChain(ctx, master);
  const swellAt = (t) => {
    let i = 0;
    while (i < SWELL.length - 2 && t >= SWELL[i + 1][0]) i++;
    const [a, va] = SWELL[i], [b, vb] = SWELL[i + 1];
    return va + (vb - va) * Math.min(1, Math.max(0, (t - a) / (b - a)));
  };
  master.gain.setValueAtTime(swellAt(from), zero + from);
  for (const [t, v] of SWELL) if (t > from) master.gain.linearRampToValueAtTime(v, zero + t);

  CHORDS.forEach(([t, notes, bright], i) => {
    const next = i + 1 < CHORDS.length ? CHORDS[i + 1][0] : 99.2;
    if (next + 2.8 < from) return;
    const first = i === 0;
    const final = i === CHORDS.length - 1;
    const t0 = Math.max(t - (first ? 0 : 0.8), from);
    padChord(ctx, add, notes, zero + t0, zero + Math.max(next - 0.6, from + 0.1), {
      bright,
      level: i >= 12 ? 1.15 : 1,
      attack: first ? 0.35 : final ? 0.8 : i >= 12 ? 1.2 : 2.0,
      release: final ? 0.75 : 2.6,
    });
  });
  // under the spire: high strings entering one above another
  [[92.9, 74], [93.9, 79], [94.8, 81], [95.7, 86], [96.8, 90]].forEach(([t, m], i) => {
    if (t < from) return;
    padChord(ctx, add, [m, m + 12], zero + t, zero + 98.6, { level: 0.26 + i * 0.03, bright: 5200, attack: 1.1, release: 1.3 });
  });
  BELLS.forEach(([t, m, v], i) => {
    if (t >= from) bell(ctx, add, m, zero + t, v, ((i * 37) % 11) / 11 - 0.45);
  });
  return master;
}
