// An original recital piece in C major, 3/4, quarter = 96. Written for this film.
// Playable by a gifted child: no chord or stretch wider than an octave in either hand,
// nothing faster than eighth notes (0.31 s), fingering given for every note.
//
// Form (tau seconds):  hero note 0 | theme bars 2-6 | una corda echo 7-8 | pedal passage
// 9-11 | top-treble sparkle 12 | crescendo 13 | fortissimo fermata 14 | quiet ending (starts
// at film 36.0 s) | encore: the first note again.
import { tau, NEXT_PHRASE_T, TAU_AT_ZERO } from './time.js';
import { noteByName, midiOfNote } from '../piano-data/scale.js';
import { rng } from '../core/rng.js';
import { DURATION } from '../core/constants.js';

export const BPM = 96;
export const BEAT = 60 / BPM;
export const BAR = 3 * BEAT;

// hammer velocity at the string, m/s
export const DYN = { pp: 1.1, p: 1.5, mp: 1.9, mf: 2.4, f: 3.2, ff: 4.8 };
export const HERO_VELOCITY = 4.2; // the opening note, struck firmly

const TAU_Q = tau(NEXT_PHRASE_T); // first note after the fermata lands at film 36.0
export const TAU_ENCORE = tau(DURATION) - TAU_AT_ZERO; // so state(50) = state(0)
const barStart = (k) => (k - 1) * BAR;
export const TAU_CHORD = barStart(14);

// [beat, name, beats, finger, dyn]
const BARS = [
  { at: barStart(1), R: [[0, 'E5', 3, 3, 'f']], L: [] },
  { at: barStart(2), R: [[0, 'D5', 1, 4, 'mf'], [1, 'C5', 1, 3, 'mp'], [2, 'G4', 1, 1, 'mp']],
    L: [[0, 'C3', 1, 5, 'p'], [1, 'E3', 1, 3, 'pp'], [2, 'G3', 1, 1, 'pp']] },
  { at: barStart(3), R: [[0, 'A4', 2, 2, 'mf'], [2, 'C5', 1, 4, 'mp']],
    L: [[0, 'F3', 1, 5, 'p'], [1, 'A3', 1, 3, 'pp'], [2, 'C4', 1, 1, 'pp']] },
  { at: barStart(4), R: [[0, 'D5', 2, 5, 'mf'], [2, 'B4', 1, 3, 'mp']],
    L: [[0, 'G3', 1, 5, 'p'], [1, 'B3', 1, 3, 'pp'], [2, 'D4', 1, 1, 'pp']] },
  { at: barStart(5), R: [[0, 'E5', 2, 5, 'mf'], [2, 'G4', 1, 1, 'mp']],
    L: [[0, 'C3', 1, 5, 'p'], [1, 'E3', 1, 3, 'pp'], [2, 'G3', 1, 1, 'pp']] },
  { at: barStart(6), R: [[0, 'A4', 1, 1, 'mp'], [1, 'C5', 1, 2, 'mp'], [2, 'E5', 1, 4, 'mf']],
    L: [[0, 'A2', 1, 5, 'p'], [1, 'E3', 1, 2, 'pp'], [2, 'A3', 1, 1, 'pp']] },
  // the echo, with the soft pedal
  { at: barStart(7), R: [[0, 'E5', 3, 3, 'p']], L: [[0, 'C3', 2, 5, 'pp'], [0, 'G3', 2, 2, 'pp']] },
  { at: barStart(8), R: [[0, 'D5', 1, 4, 'p'], [1, 'C5', 1, 3, 'pp'], [2, 'G4', 1, 1, 'pp']],
    L: [[0, 'E3', 3, 3, 'pp']] },
  // sustain pedal: rolling broken chords, up and down in one hand position
  { at: barStart(9), eighths: 'R',
    R: [['A4', 1, 'mp'], ['C5', 2, 'p'], ['F5', 4, 'p'], ['A5', 5, 'mp'], ['F5', 4, 'p'], ['C5', 2, 'p']],
    L: [[0, 'F2', 2, 5, 'mp'], [2, 'C3', 1, 1, 'p']] },
  { at: barStart(10), eighths: 'R',
    R: [['G4', 1, 'mp'], ['C5', 2, 'p'], ['E5', 4, 'p'], ['G5', 5, 'mp'], ['E5', 4, 'p'], ['C5', 2, 'p']],
    L: [[0, 'E3', 2, 5, 'p'], [2, 'C4', 1, 1, 'p']] },
  { at: barStart(11), eighths: 'R',
    R: [['A4', 1, 'mp'], ['D5', 2, 'p'], ['F5', 4, 'p'], ['A5', 5, 'mp'], ['F5', 4, 'p'], ['D5', 2, 'p']],
    L: [[0, 'D3', 2, 5, 'p'], [2, 'A3', 1, 1, 'p']] },
  // a bell-like climb into the district that has no dampers
  { at: barStart(12), eighths: 'R',
    R: [['G5', 1, 'p'], ['B5', 2, 'p'], ['D6', 3, 'mp'], ['G6', 1, 'p'], ['B6', 2, 'p'], ['D7', 4, 'pp']],
    L: [[0, 'G3', 3, 2, 'p']] },
  // crescendo: rising chords after a breath for the right hand
  { at: barStart(13),
    R: [[1, 'B4', 1, 1, 'mf'], [1, 'D5', 1, 2, 'mf'], [1, 'G5', 1, 5, 'mf'],
      [2, 'D5', 1, 1, 'f'], [2, 'F5', 1, 2, 'f'], [2, 'B5', 1, 5, 'f']],
    L: [[0, 'G2', 1.5, 5, 'mf'], [1.5, 'G3', 1.5, 1, 'f']] },
];

function buildNotes() {
  const out = [];
  const jitter = rng('humanise');
  const add = (o) => {
    const n = noteByName(o.name);
    out.push({ note: n, midi: midiOfNote(n), ...o });
  };
  BARS.forEach((bar, bi) => {
    const isHero = bi === 0;
    for (const hand of ['R', 'L']) {
      const list = bar[hand];
      const eighths = bar.eighths === hand;
      list.forEach((e, i) => {
        const [beat, name, beats, finger, dyn] = eighths
          ? [i * 0.5, e[0], 0.5, e[1], e[2]]
          : e;
        // melody leads the left hand by about 12 ms, as pianists do (Goebl 2001)
        const lead = isHero ? 0 : (hand === 'L' ? 0.012 : 0) + (jitter() - 0.5) * 0.008;
        const t0 = bar.at + beat * BEAT + lead;
        add({
          name,
          hand,
          finger,
          dyn,
          vel: isHero ? HERO_VELOCITY : DYN[dyn] * (1 + (jitter() - 0.5) * 0.06),
          tau: t0,
          off: bar.at + (beat + beats) * BEAT - 0.035,
          bar: bi + 1,
        });
      });
    }
  });
  // the fortissimo chord under the fermata: held until just before the next phrase
  const chordOff = TAU_Q - 0.06;
  [['G4', 'R', 1, 4.6], ['C5', 'R', 3, 4.7], ['E5', 'R', 5, 4.8], ['C2', 'L', 5, 5.6], ['C3', 'L', 1, 5.0]]
    .forEach(([name, hand, finger, vel], i) => {
      add({ name, hand, finger, dyn: 'ff', vel, tau: TAU_CHORD + i * 0.0015, off: chordOff, bar: 14 });
    });
  // quiet ending
  const q = [
    [0, 'E5', 1.5, 'R', 3, 'p'], [1.5, 'D5', 0.5, 'R', 2, 'pp'], [2, 'C5', 1, 'R', 1, 'pp'],
    [0, 'C3', 3, 'L', 5, 'pp'], [0, 'G3', 3, 'L', 1, 'pp'],
  ];
  for (const [beat, name, beats, hand, finger, dyn] of q) {
    add({ name, hand, finger, dyn, vel: DYN[dyn], tau: TAU_Q + beat * BEAT + (hand === 'L' ? 0.012 : 0),
      off: TAU_Q + (beat + beats) * BEAT - 0.035, bar: 15 });
  }
  const last = TAU_Q + BAR + 0.04; // a breath before the last chord
  const lastOff = last + 3.0;
  for (const [name, hand, finger, vel, d] of [['C3', 'L', 5, 1.2, 0.014], ['E4', 'R', 1, 1.1, 0.006],
    ['G4', 'R', 2, 1.1, 0.003], ['C5', 'R', 4, 1.35, 0]]) {
    add({ name, hand, finger, dyn: 'pp', vel, tau: last + d, off: lastOff, bar: 16 });
  }
  // encore: the very first note again, same key, same touch
  const hero = out.find((n) => n.tau === 0);
  out.push({ ...hero, tau: TAU_ENCORE, off: TAU_ENCORE + (hero.off - hero.tau), bar: 17, encore: true });
  out.sort((a, b) => a.tau - b.tau || a.note - b.note);
  out.forEach((n, i) => (n.id = i));
  return { notes: out, lastChordTau: last, lastOff };
}

const built = buildNotes();

const sustain = [
  { tau: barStart(9) + 0.07, value: 1 },
  { tau: barStart(11) - 0.02, value: 0 },
  { tau: barStart(11) + 0.1, value: 1 },
  { tau: barStart(13) - 0.02, value: 0 },
  { tau: barStart(13) + 0.1, value: 1 },
  { tau: TAU_CHORD - 0.02, value: 0 },
  { tau: TAU_CHORD + 0.07, value: 1 },
  { tau: TAU_Q - 0.1, value: 0 },
  { tau: built.lastChordTau + 0.09, value: 1 },
  { tau: built.lastOff + 0.12, value: 0 },
];
const soft = [
  { tau: barStart(7) - 0.36, value: 1 },
  { tau: barStart(9) - 0.17, value: 0 },
];

export const score = {
  bpm: BPM,
  beat: BEAT,
  bar: BAR,
  key: 'C major',
  meter: '3/4',
  notes: built.notes,
  heroNote: built.notes[0],
  encoreIndex: built.notes.findIndex((n) => n.encore),
  pedals: { sustain, soft, sostenuto: [] },
  sections: {
    hero: [0, barStart(2)],
    theme: [barStart(2), barStart(7)],
    echo: [barStart(7), barStart(9)],
    pedal: [barStart(9), barStart(12)],
    top: [barStart(12), barStart(13)],
    crescendo: [barStart(13), TAU_CHORD],
    fermata: [TAU_CHORD, TAU_Q],
    ending: [TAU_Q, built.lastOff],
    encore: [TAU_ENCORE, TAU_ENCORE + BAR],
  },
  tauChord: TAU_CHORD,
  tauNextPhrase: TAU_Q,
  tauEncore: TAU_ENCORE,
  tauLastRelease: built.lastOff,
};

/** Checks that a child can play it: spans, speed, leaps and fingering. */
export function checkPlayability(sc = score) {
  const problems = [];
  const stats = { notes: sc.notes.length, maxSpan: 0, minOnsetGap: Infinity, maxLeapPerSecond: 0 };
  for (const hand of ['R', 'L']) {
    const ns = sc.notes.filter((n) => n.hand === hand && !n.encore).sort((a, b) => a.tau - b.tau);
    // group onsets within 30 ms into chords
    const groups = [];
    for (const n of ns) {
      const g = groups[groups.length - 1];
      if (g && n.tau - g[0].tau < 0.03) g.push(n);
      else groups.push([n]);
    }
    groups.forEach((g, i) => {
      const held = ns.filter((n) => n.tau <= g[0].tau + 0.029 && n.off > g[0].tau + 0.029);
      const pitches = held.map((n) => n.midi);
      const span = Math.max(...pitches) - Math.min(...pitches);
      stats.maxSpan = Math.max(stats.maxSpan, span);
      if (span > 12) problems.push(`${hand} span ${span} semitones at tau ${g[0].tau.toFixed(2)}`);
      const fingers = new Set(held.map((n) => n.finger));
      if (fingers.size !== held.length) problems.push(`${hand} finger used twice at tau ${g[0].tau.toFixed(2)}`);
      // chord fingering must not cross: right hand rises with pitch, left hand falls
      const sorted = [...g].sort((a, b) => a.midi - b.midi);
      for (let k = 1; k < sorted.length; k++) {
        const ok = hand === 'R' ? sorted[k].finger > sorted[k - 1].finger : sorted[k].finger < sorted[k - 1].finger;
        if (!ok) problems.push(`${hand} crossed fingers in chord at tau ${g[0].tau.toFixed(2)}`);
      }
      if (i > 0) {
        const gap = g[0].tau - groups[i - 1][0].tau;
        stats.minOnsetGap = Math.min(stats.minOnsetGap, gap);
        if (gap < 0.27) problems.push(`${hand} onsets ${gap.toFixed(3)} s apart at tau ${g[0].tau.toFixed(2)}`);
        const centre = (x) => x.reduce((s, n) => s + n.midi, 0) / x.length;
        const leap = Math.abs(centre(g) - centre(groups[i - 1]));
        if (gap < 1.0) stats.maxLeapPerSecond = Math.max(stats.maxLeapPerSecond, leap / gap);
        if (gap < 0.4 && leap > 9) problems.push(`${hand} fast leap of ${leap.toFixed(0)} at tau ${g[0].tau.toFixed(2)}`);
      }
    });
  }
  // the same key may not be pressed by two fingers at once
  for (const a of sc.notes) {
    for (const b of sc.notes) {
      if (a !== b && a.note === b.note && b.tau >= a.tau && b.tau < a.off) {
        problems.push(`key ${a.name} struck again while held at tau ${b.tau.toFixed(2)}`);
      }
    }
  }
  return { ok: problems.length === 0, problems, stats };
}
