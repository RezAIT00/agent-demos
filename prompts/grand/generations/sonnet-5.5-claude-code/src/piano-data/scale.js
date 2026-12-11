// Concert grand scale design: a 274 cm grand modelled on the Steinway D, string by string.
//
// Published values (see piano/scaling.md for links):
//   plain-wire gauges per note ... Steinway Model D stringing scale (steinwayreference.com)
//   gauge -> diameter ............ US music wire sizes (Howard Piano Industries, Roslau list)
//   speaking length F2, D#1, C2, F3, C#5, G6 ... Overs Pianos (D F21 = 183 cm); Chabassier,
//                                  Chaigne and Joly, JASA 134 (2013) Table III (Steinway D)
//   longest string 201 cm ........ Steinway Model D specification
//   core diameter, wrap factor, tension of D#1 and C2; tension of F3, C#5, G6 ... Chabassier 2013
//   hammer mass, felt K and p, striking positions ... Chabassier 2013 Table III (to G6)
//   top hammer mass 3.5 g ........ Conklin, KTH Five Lectures; felt K above G6 extends the
//                                  published log trend
// Everything between published points is monotone-cubic interpolation; tensions of plain strings
// are derived from length, diameter and tuned pitch; wrap sizes of bass strings are derived from
// the tension. Each value carries a source flag in `src`.

import { pchip, solveDense, clamp, smoothstep } from '../core/interp.js';
import { A4, NOTE_COUNT } from '../core/constants.js';

export const STEEL_E = 2.0e11; // Pa (Chabassier et al. 2013)
export const STEEL_RHO = 7850; // kg/m^3
export const COPPER_RHO = 8960; // kg/m^3

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const midiOfNote = (note) => note + 20;
export const noteName = (note) => {
  const m = midiOfNote(note);
  return NAMES[m % 12] + (Math.floor(m / 12) - 1);
};
export function noteByName(name) {
  for (let n = 1; n <= NOTE_COUNT; n++) if (noteName(n) === name) return n;
  throw new Error('unknown note ' + name);
}

// ---- unisons and sections -------------------------------------------------------------
// 8 single wound, 12 double wound, 68 triple plain = 236 strings.
export const stringsPerNote = (n) => (n <= 8 ? 1 : n <= 20 ? 2 : 3);
export const isWound = (n) => n <= 20;
export const sectionOf = (n) =>
  n <= 20 ? 'bass' : n <= 40 ? 'tenor' : n <= 52 ? 'middle' : n <= 70 ? 'treble' : 'top';
export const USES_CAPO = (n) => n >= 53; // agraffes below, capo bar above
export const LAST_DAMPER_NOTE = 71; // Steinway D has 71 dampers (A0..G6)

// ---- published gauge chart, counted down from C8 --------------------------------------
const GAUGE_RUNS = [
  [13.5, 4], [14, 4], [14.5, 4], [15, 5], [15.5, 8], [16, 6],
  [16.5, 6], [17, 8], [18, 6], [19, 7], [20, 6], [21, 4],
];
const GAUGE_INCH = {
  13.5: 0.032, 14: 0.033, 14.5: 0.034, 15: 0.035, 15.5: 0.036, 16: 0.037,
  16.5: 0.038, 17: 0.039, 18: 0.041, 19: 0.043, 20: 0.045, 21: 0.047,
};
export const gaugeOfNote = (() => {
  const g = new Array(NOTE_COUNT + 1).fill(null);
  let top = 88;
  for (const [gauge, count] of GAUGE_RUNS) {
    for (let i = 0; i < count; i++) g[top--] = gauge;
  }
  return g; // notes 21..88
})();

// ---- speaking length (m) --------------------------------------------------------------
const bassLength = pchip([[1, 2.01], [7, 1.945], [16, 1.6], [20, 1.46]]);
const plainLogLength = pchip([
  [21, Math.log(1.83)], [33, Math.log(0.961)], [53, Math.log(0.326)],
  [71, Math.log(0.124)], [88, Math.log(0.053)],
]);
const PUB_L = new Set([1, 7, 16, 21, 33, 53, 71, 88]);

// ---- bass cores and tensions ----------------------------------------------------------
const bassCore = pchip([[1, 1.6], [7, 1.48], [16, 0.9502], [20, 0.975]]); // mm
const monoTension = pchip([[1, 1850], [7, 1781], [8, 1760]]); // N, one string per note
const biTension = pchip([[9, 900], [16, 865], [20, 855]]); // N per string

// ---- striking position (fraction of speaking length from the agraffe or capo) ---------
const strikeRatio = pchip([
  [1, 0.129], [7, 0.1285], [16, 0.125], [33, 0.1197], [53, 0.1196], [71, 0.121],
  [80, 0.098], [88, 0.0714],
]);

// ---- hammers ---------------------------------------------------------------------------
const hammerMass = pchip([[1, 12.3], [7, 12.0], [16, 10.2], [33, 9.0], [53, 7.9], [71, 6.77], [88, 3.5]]); // g
const feltLogK = pchip([
  [1, Math.log(3.2e8)], [7, Math.log(4.0e8)], [16, Math.log(2.0e9)], [33, Math.log(1.0e9)],
  [53, Math.log(2.8e10)], [71, Math.log(2.3e11)], [88, Math.log(1.8e12)],
]);
const feltP = pchip([[1, 2.4], [7, 2.4], [16, 2.27], [33, 2.4], [53, 2.6], [71, 3.0], [88, 3.1]]);

// ---- inharmonicity (Fletcher 1964) -----------------------------------------------------
export function inharmonicity(dCore, T, L) {
  // B = pi^3 E d^4 / (64 T L^2); for wound strings the core carries the bending stiffness
  return (Math.PI ** 3 * STEEL_E * dCore ** 4) / (64 * T * L * L);
}
export const partialFrequency = (n, f0, B) => n * f0 * Math.sqrt(1 + B * n * n);
const equalTempered = (note) => A4 * 2 ** ((note - 49) / 12);

// ---- static geometry per note (does not depend on tuning) -------------------------------
function baseNote(n) {
  const wound = isWound(n);
  const L = wound ? bassLength(n) : Math.exp(plainLogLength(n));
  const d = (wound ? bassCore(n) : GAUGE_INCH[gaugeOfNote[n]] * 25.4) * 1e-3; // m
  return { note: n, wound, L, d };
}

/** Solve one string at a given tuned first partial. */
function solveString(base, f1) {
  const { note, wound, L, d } = base;
  const muCore = STEEL_RHO * Math.PI * (d / 2) ** 2;
  let B = 0;
  let f0 = f1;
  let T;
  let mu;
  if (wound) {
    T = stringsPerNote(note) === 1 ? monoTension(note) : biTension(note);
    for (let i = 0; i < 4; i++) {
      B = inharmonicity(d, T, L);
      f0 = f1 / Math.sqrt(1 + B);
      mu = T / (4 * L * L * f0 * f0);
    }
  } else {
    mu = muCore;
    for (let i = 0; i < 4; i++) {
      T = 4 * L * L * f0 * f0 * mu;
      B = inharmonicity(d, T, L);
      f0 = f1 / Math.sqrt(1 + B);
    }
    T = 4 * L * L * f0 * f0 * mu;
  }
  return { T, mu, muCore, f0, B };
}

// ---- stretch tuning derived from B (Railsback curve) -------------------------------------
// Octaves are tuned by matching partials: 6:3 in the bass, 4:2 in the middle, 2:1 in the
// treble. D(n) is how many cents note n+12 must sit above an exact octave of note n.
function octaveStretch(Blow, Bup, k) {
  // partial 2k of the lower note equals partial k of the upper note
  const ratio = 2 * Math.sqrt(((1 + 4 * k * k * Blow) * (1 + Bup)) / ((1 + k * k * Bup) * (1 + Blow)));
  return 1200 * Math.log2(ratio / 2);
}
function stretchFromB(B) {
  const D = [];
  for (let n = 1; n <= NOTE_COUNT - 12; n++) {
    const w63 = 1 - smoothstep(22, 34, n); // bass
    const w21 = smoothstep(52, 66, n); // treble
    const w42 = Math.max(0, 1 - w63 - w21);
    const d =
      w63 * octaveStretch(B[n], B[n + 12], 3) +
      w42 * octaveStretch(B[n], B[n + 12], 2) +
      w21 * octaveStretch(B[n], B[n + 12], 1);
    D[n] = d;
  }
  // least squares: s(n+12) - s(n) = D(n), smooth, s(A4) = 0
  const N = NOTE_COUNT;
  const A = Array.from({ length: N }, () => new Array(N).fill(0));
  const b = new Array(N).fill(0);
  const addRow = (terms, rhs, w) => {
    for (const [i, ci] of terms) {
      b[i] += w * ci * rhs;
      for (const [j, cj] of terms) A[i][j] += w * ci * cj;
    }
  };
  for (let n = 1; n <= N - 12; n++) addRow([[n + 11, 1], [n - 1, -1]], D[n], 1);
  for (let n = 2; n <= N - 1; n++) addRow([[n - 2, 1], [n - 1, -2], [n, 1]], 0, 12);
  addRow([[48, 1]], 0, 1e4);
  const s = solveDense(A, b);
  const offset = s[48];
  return [0, ...s.map((v) => v - offset)]; // 1-based
}

function buildNotes() {
  const bases = [];
  for (let n = 1; n <= NOTE_COUNT; n++) bases[n] = baseNote(n);
  let cents = new Array(NOTE_COUNT + 1).fill(0);
  const B = new Array(NOTE_COUNT + 1).fill(0);
  for (let pass = 0; pass < 3; pass++) {
    for (let n = 1; n <= NOTE_COUNT; n++) {
      B[n] = solveString(bases[n], equalTempered(n) * 2 ** (cents[n] / 1200)).B;
    }
    cents = stretchFromB(B);
  }
  const notes = [];
  for (let n = 1; n <= NOTE_COUNT; n++) {
    const base = bases[n];
    const f1 = equalTempered(n) * 2 ** (cents[n] / 1200);
    const s = solveString(base, f1);
    const F = s.mu / s.muCore;
    let dOuter = base.d;
    let dWrap = 0;
    if (base.wound) {
      // copper wrap wire diameter from the extra mass per metre
      const extra = s.mu - s.muCore;
      const k = extra / (COPPER_RHO * (Math.PI ** 2 / 4));
      dWrap = (-base.d + Math.sqrt(base.d * base.d + 4 * k)) / 2;
      dOuter = base.d + 2 * dWrap;
    }
    const pubL = PUB_L.has(n);
    notes.push({
      note: n,
      midi: midiOfNote(n),
      name: noteName(n),
      strings: stringsPerNote(n),
      wound: base.wound,
      gauge: base.wound ? null : gaugeOfNote[n],
      L: base.L,
      d: base.d,
      dWrap,
      dOuter,
      F,
      mu: s.mu,
      T: s.T,
      Z: Math.sqrt(s.T * s.mu),
      f0: s.f0,
      f1,
      B: s.B,
      cents: cents[n],
      strikeRatio: clamp(strikeRatio(n), 0.06, 0.135),
      hammer: { mass: hammerMass(n) * 1e-3, K: Math.exp(feltLogK(n)), p: feltP(n) },
      damped: n <= LAST_DAMPER_NOTE,
      section: sectionOf(n),
      src: {
        L: pubL ? 'published' : 'interpolated',
        d: base.wound ? ([7, 16].includes(n) ? 'published' : 'interpolated') : 'published gauge',
        T: base.wound ? ([7, 16].includes(n) ? 'published' : 'interpolated') : 'derived',
      },
    });
  }
  return notes;
}

export const NOTES = buildNotes();
export const note = (n) => NOTES[n - 1];

export const STRING_COUNT = NOTES.reduce((s, n) => s + n.strings, 0);
export const TOTAL_TENSION = NOTES.reduce((s, n) => s + n.strings * n.T, 0); // N

export const SCALE_SUMMARY = {
  stringCount: STRING_COUNT,
  totalTensionN: TOTAL_TENSION,
  totalTensionTonnes: TOTAL_TENSION / 9806.65,
  Bmin: Math.min(...NOTES.map((n) => n.B)),
  Bmax: Math.max(...NOTES.map((n) => n.B)),
  centsA0: NOTES[0].cents,
  centsA7: NOTES[84].cents,
};
