// The score: slow pads and a four-note figure, written to the flight. It sits under the
// world, gathers itself on the way down to the core and comes home to D at the end.
import { TAU } from '../lib/math.js';
import { plug } from './graph.js';

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// [start, bass, chord (midi), brightness, level]
export const CHORDS = [
  [0.0, 38, [50, 57, 64, 66, 69], 0.75, 1.15],
  [6.6, 35, [54, 59, 62, 64], 0.45, 0.8],       // Japan
  [12.0, 43, [54, 57, 59, 62], 0.5, 0.85],
  [17.4, 38, [50, 55, 57, 63], 0.45, 0.8],      // Egypt
  [21.6, 34, [53, 57, 58, 62], 0.55, 0.85],
  [25.4, 33, [52, 57, 62, 64], 0.3, 0.85],      // between the faces
  [28.8, 35, [54, 57, 61, 62], 0.45, 0.8],      // Iceland
  [34.3, 31, [50, 54, 57, 59, 66], 0.8, 1.0],
  [38.2, 43, [55, 59, 62, 66], 0.55, 0.8],      // Brazil
  [41.6, 40, [55, 59, 62, 66], 0.6, 0.85],
  [44.2, 33, [57, 61, 64, 71], 0.95, 0.85],     // the summit
  [47.8, 38, [53, 57, 60, 64], 0.25, 0.85],     // the reef
  [52.0, 36, [55, 62, 64, 67], 0.7, 1.05],      // the canyon
  [56.2, 34, [53, 57, 62, 65], 0.55, 0.85],
  [59.2, 38, [54, 57, 62, 69], 0.5, 0.8],       // India
  [63.6, 43, [54, 59, 61, 66], 0.7, 0.95],
  [67.4, 42, [52, 57, 61, 64], 0.3, 0.85],
  [70.4, 40, [56, 59, 64, 66], 0.7, 0.85],      // Australia
  [75.8, 33, [56, 59, 61, 64], 0.65, 0.95],
  [80.4, 38, [54, 57, 59, 64], 0.55, 0.8],      // Kenya
  [85.4, 43, [52, 57, 59, 62], 0.55, 0.85],
  [88.6, 35, [50, 54, 59, 62], 0.45, 1.25],     // down to the core
  [90.6, 31, [50, 55, 59, 61], 0.65, 1.5],
  [92.6, 33, [50, 52, 57, 62, 64], 0.85, 1.7],
  [94.45, 26, [50, 54, 57, 62, 64, 66, 69], 1.0, 1.25], // home
];
export const SCORE_END = 100;

// calm chords for wandering about
export const FREE_CHORDS = [[38, [50, 57, 64, 66]], [35, [54, 59, 62, 64]], [43, [54, 57, 59, 62]], [40, [55, 59, 62, 66]], [33, [52, 57, 62, 64]], [43, [54, 59, 61, 66]]];

const FIGURES = [
  [1.1, [[69, 0], [74, 0.55], [76, 1.1], [78, 1.9]], 0.9],
  [13.1, [[78, 0], [76, 0.6], [74, 1.2]], 0.6],
  [31.6, [[73, 0], [74, 0.7], [66, 1.6]], 0.55],
  [44.75, [[69, 0], [74, 0.42], [76, 0.84], [81, 1.36]], 0.8],
  [53.2, [[67, 0], [74, 0.8], [76, 1.7]], 0.55],
  [60.4, [[69, 0], [74, 0.6], [78, 1.2]], 0.5],
  [72.4, [[71, 0], [76, 0.5], [80, 1.0], [78, 1.8]], 0.55],
  [83.4, [[69, 0], [71, 0.55], [74, 1.1], [76, 1.65]], 0.55],
  [95.0, [[69, 0], [74, 0.48], [76, 0.96], [78, 1.5], [81, 2.25]], 0.75],
];

export class Instruments {
  constructor(ctx, dest, reverb) {
    this.ctx = ctx;
    this.dest = dest;
    this.reverb = reverb;
    const wave = (n, p) => {
      const real = new Float32Array(n + 1), imag = new Float32Array(n + 1);
      for (let k = 1; k <= n; k++) imag[k] = 1 / Math.pow(k, p) * (k % 2 ? 1 : 0.7);
      return ctx.createPeriodicWave(real, imag);
    };
    this.warm = wave(14, 1.75);
    this.reed = wave(24, 1.15);
    this.low = wave(6, 2.2);
  }

  gain(value, to = this.dest) {
    const g = this.ctx.createGain();
    g.gain.value = value;
    plug(this.ctx, g, to);
    return g;
  }

  osc(freq, wave, t0, t1, to, detune = 0) {
    const o = this.ctx.createOscillator();
    if (wave === 'sine') o.type = 'sine';
    else o.setPeriodicWave(wave);
    o.frequency.value = freq;
    o.detune.value = detune;
    plug(this.ctx, o, to);
    o.start(Math.max(0, t0));
    o.stop(Math.max(0, t1));
    return o;
  }

  envelope(t0, t1, peak, attack, release, to) {
    const g = this.gain(0, to);
    const a = Math.max(0, t0);
    g.gain.setValueAtTime(0, a);
    g.gain.linearRampToValueAtTime(peak, a + attack);
    const hold = Math.max(a + attack, t1);
    g.gain.setValueAtTime(peak, hold);
    g.gain.linearRampToValueAtTime(0, hold + release);
    return { node: g, end: hold + release + 0.05 };
  }

  // one chord: a bass, the pad and an airy octave, all behind a filter that slowly opens
  chord(t0, t1, bass, notes, bright, level, { attack = 2.2, release = 3.2 } = {}) {
    const ctx = this.ctx;
    const out = this.gain(level);
    const send = this.gain(0.65, this.reverb);
    out.connect(send);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.5;
    lp.frequency.setValueAtTime(420 + 500 * bright, Math.max(0, t0));
    lp.frequency.linearRampToValueAtTime(700 + 2300 * bright, Math.max(0.01, t0 + Math.min(4, (t1 - t0) * 0.8)));
    lp.frequency.linearRampToValueAtTime(600 + 1100 * bright, Math.max(0.02, t1 + release));
    plug(ctx, lp, out);
    notes.forEach((m, i) => {
      const pan = ctx.createStereoPanner();
      pan.pan.value = ((i % 2) * 2 - 1) * (0.18 + 0.5 * (i / notes.length));
      plug(ctx, pan, lp);
      const e = this.envelope(t0, t1, 0.052 / Math.sqrt(notes.length / 4), attack + i * 0.12, release, pan);
      this.osc(hz(m), this.warm, t0, e.end, e.node, -5.5 - i * 0.4);
      this.osc(hz(m), this.warm, t0, e.end, e.node, 5.5 + i * 0.4);
    });
    const b = this.envelope(t0, t1, 0.066, attack * 0.7, release * 0.8, out);
    this.osc(hz(bass), this.low, t0, b.end, b.node);
    this.osc(hz(bass + 12), 'sine', t0, b.end, this.gain(0.35, b.node), 3);
    const air = this.envelope(t0 + 0.6, t1, 0.011 * (0.3 + bright), attack * 1.4, release, out);
    for (const m of notes.slice(-2)) this.osc(hz(m + 12), 'sine', t0 + 0.6, air.end, air.node, m % 2 ? 4 : -4);
    return { out, end: t1 + release };
  }

  // glass-like notes of the figure
  bell(t, midi, level, pan = 0) {
    const ctx = this.ctx;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    plug(ctx, p, this.dest);
    const send = this.gain(1.1, this.reverb);
    p.connect(send);
    for (const [ratio, a, decay] of [[1, 1, 1.3], [2.0, 0.22, 0.6], [3.01, 0.09, 0.3], [4.2, 0.04, 0.16]]) {
      const g = this.gain(0, p);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level * a * 0.052, t + 0.012);
      g.gain.setTargetAtTime(0, t + 0.012, decay * 0.55);
      this.osc(hz(midi) * ratio, 'sine', t, t + decay * 3.5, g);
    }
  }

  // wordless voices for the build: saws through two vowel formants, with a slow vibrato
  choir(t0, t1, notes, level, attack, release) {
    const ctx = this.ctx;
    const mix = this.gain(1);
    const send = this.gain(0.9, this.reverb);
    mix.connect(send);
    const e = this.envelope(t0, t1, level, attack, release, mix);
    const input = ctx.createGain();
    for (const [f, q, g] of [[640, 5, 1], [1080, 7, 0.6], [2500, 8, 0.14]]) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f;
      bp.Q.value = q;
      const gg = this.gain(g, e.node);
      bp.connect(gg);
      input.connect(bp);
    }
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 4.7;
    const depth = ctx.createGain();
    depth.gain.value = 9;
    lfo.connect(depth);
    lfo.start(Math.max(0, t0));
    lfo.stop(e.end);
    notes.forEach((m, i) => {
      for (const d of [-9, 8]) depth.connect(this.osc(hz(m), this.reed, t0, e.end, input, d + i).detune);
    });
  }

  // a soft deep drum, felt like a heartbeat
  pulse(t, level) {
    const g = this.gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + 0.008);
    g.gain.setTargetAtTime(0, t + 0.01, 0.16);
    const o = this.osc(86, 'sine', t, t + 1.1, g);
    o.frequency.setValueAtTime(86, t);
    o.frequency.exponentialRampToValueAtTime(41, t + 0.22);
    const send = this.gain(0.5, this.reverb);
    g.connect(send);
  }
}

// the score as cues on the flight's timeline: { t, end, play(instruments, at) }, where `at`
// is the audio-clock time of timeline zero. A cue already under way can be joined at `from`.
export function scoreCues() {
  const cues = [];
  CHORDS.forEach(([t, bass, notes, bright, level], i) => {
    const next = i + 1 < CHORDS.length ? CHORDS[i + 1][0] : SCORE_END;
    const shape = i === 0 ? { attack: 0.35, release: 3.2 } : { attack: Math.min(2.2, (next - t) * 0.6), release: 2.8 };
    cues.push({ t, end: next, play: (ins, at, from = t) => ins.chord(at + Math.max(t, from), at + next, bass, notes, bright, level, shape) });
  });
  for (const [t, notes, level] of FIGURES) {
    notes.forEach(([m, dt], k) => cues.push({ t: t + dt, end: t + dt, play: (ins, at) => ins.bell(at + t + dt, m, level, (k % 2 ? 0.35 : -0.35) * (1 - dt / 4)) }));
  }
  // the build
  cues.push({ t: 86.5, end: 94.4, play: (ins, at) => ins.choir(at + 86.5, at + 94.4, [50, 57, 62], 0.11, 6.5, 0.8) });
  cues.push({ t: 91.0, end: 94.4, play: (ins, at) => ins.choir(at + 91.0, at + 94.4, [66, 69], 0.075, 3.0, 0.7) });
  [89.0, 90.05, 90.95, 91.7, 92.35, 92.9, 93.35, 93.75, 94.1].forEach((t, i) => cues.push({ t, end: t, play: (ins, at) => ins.pulse(at + t, 0.16 + i * 0.038) }));
  // and the arrival
  cues.push({ t: 94.62, end: 94.62, play: (ins, at) => ins.pulse(at + 94.62, 0.65) });
  cues.push({ t: 94.5, end: 97.6, play: (ins, at) => ins.choir(at + 94.5, at + 97.6, [50, 57, 62, 66, 69, 74], 0.08, 0.7, 2.4) });
  return cues.sort((a, b) => a.t - b.t);
}
