// B2 surface life - per planet-type kits: which species live where (3 distance rings), material looks, ambient, ground particles.
// A rule's weight w(e) is the PROBABILITY that a cell of that ring holds that species (max = upper bound, used for early rejection).
import { sstep } from './util.js';

/** ring: cell size (m), tile = cells per tile edge, radius (m), fade [start,end] (m), maxAlt = ring active below this height above ground, lod = geometry detail. */
export const RING_CFG = [
  { cell: 1.5, tile: 8, radius: 48, fade: [26, 46], maxAlt: 60, slope: false, lod: 2 },
  { cell: 6.5, tile: 8, radius: 240, fade: [125, 225], maxAlt: 270, slope: true, lod: 1 },
  { cell: 28, tile: 8, radius: 1200, fade: [660, 1140], maxAlt: 1400, slope: true, lod: 0 },
];

const sp = (fn, o, mat, n = 1, lod = null) => ({ fn, o: o || {}, mat: mat || {}, n, lod });
const R = (i, max, w, s0, s1, x = {}) => ({ sp: i, max, w, s0, s1, sink: 0.05, tilt: 0, ...x });
const T3 = (a) => a;

// tone helpers: 0..1 mapped by material toneA->toneB
const dry = (e) => 1 - e.H;
const autumn = (e, u) => clamp01(sstep(0.62, 0.86, e.cl2) * 0.7 + u * 0.1);   // forest-scale colour patches: whole stands turn rust/gold
const conTone = (e, u) => clamp01(u * 0.75 + e.warm * 0.25);

// ---------------------------------------------------------------------------------------------------------------------------
const terran = {
  amb: { sky: [0.05, 0.07, 0.11], gnd: [0.03, 0.028, 0.018] },
  wind: { amp: 0.34, speed: 1.5 },
  particles: { kind: 'pollen', count: 700, box: 46, size: 0.02, fall: -0.04, flow: 0.5, colA: [1.6, 1.3, 0.7], colB: [2.2, 1.9, 1.1], twinkle: 0.6, dusk: 4 },
  mist: { kind: 'mist', count: 110, box: 150, size: 7, fall: 0, flow: 0.4, colA: [0.05, 0.06, 0.08], colB: [0.08, 0.08, 0.09], twinkle: 0, band: 14, mul: 1 },
  rings: [
    { // R0 : ground cover
      species: [
        sp('grass', { c0: [0.014, 0.04, 0.008], c1: [0.13, 0.3, 0.04] }, { sway: 0.28, swaySpeed: 2.0, hue: 0.2, toneA: [0.8, 1, 0.9], toneB: [1.9, 1.3, 0.3], trans: 0.8, double: true, ao: 0.6 }, 2),
        sp('flower', { glow: [1.0, 0.5, 0.2], petal: [0.45, 0.1, 0.18] }, { sway: 0.15, swaySpeed: 2.2, hue: 6.2, pulse: 0.15, double: true }, 2),
        sp('pebbles', {}, { sway: 0, hue: 0.2 }),
        sp('fern', {}, { sway: 0.4, swaySpeed: 1.8, hue: 0.3, double: true, trans: 0.7, toneA: [0.8, 1, 0.8], toneB: [1.5, 1.2, 0.5] }),
        sp('shrub', {}, { sway: 0.3, hue: 0.6, toneA: [0.8, 1, 0.8], toneB: [1.6, 1.1, 0.5], trans: 0.4 }),
      ],
      rules: [
        R(0, 0.9, (e) => 0.95 * sstep(0.1, 0.32, e.fert) * e.flat * (0.5 + 0.5 * e.cl1) * e.tl, 0.8, 1.5, { sink: 0.02, tone: (e, u) => clamp01(dry(e) * 1.2 - 0.1 + u * 0.35) }),
        R(1, 0.09, (e) => 0.09 * sstep(0.3, 0.6, e.fert) * sstep(0.55, 0.75, e.cl1) * e.flat, 0.8, 1.4, {}),
        R(2, 0.16, (e) => 0.05 + 0.14 * sstep(0.1, 0.5, e.S) + 0.07 * (1 - e.fert), 0.7, 1.9, { sink: 0.2 }),
        R(3, 0.08, (e) => 0.08 * sstep(0.45, 0.8, e.H) * e.flat * e.fert, 0.5, 1.0, { tone: (e, u) => u }),
        R(4, 0.05, (e) => 0.05 * e.fert * e.flat * sstep(0.45, 0.7, e.cl1), 0.4, 0.8, { tone: (e, u) => u }),
      ],
    },
    { // R1 : mid distance
      species: [
        sp('shrub', {}, { sway: 0.3, hue: 0.7, toneA: [0.8, 1, 0.8], toneB: [1.7, 1.1, 0.45], trans: 0.4 }),
        sp('fern', {}, { sway: 0.4, swaySpeed: 1.8, hue: 0.3, double: true, trans: 0.7, toneA: [0.8, 1, 0.8], toneB: [1.5, 1.2, 0.5] }),
        sp('boulder', { moss: 0.6 }, { sway: 0, hue: 0.15, toneA: [1, 1, 1], toneB: [1.25, 1.1, 0.95] }),
        sp('broadleaf', {}, { sway: 0.5, swaySpeed: 1.2, hue: 0.8, toneA: [0.8, 1, 0.8], toneB: [1.55, 0.78, 0.3], trans: 0.8, ao: 0.6 }, 2),
        sp('broadleaf', { shape: 1 }, { sway: 0.5, swaySpeed: 1.2, hue: 0.8, toneA: [0.8, 1, 0.8], toneB: [1.55, 0.78, 0.3], trans: 0.8, ao: 0.6 }),
        sp('broadleaf', { shape: 2 }, { sway: 0.5, swaySpeed: 1.2, hue: 0.8, toneA: [0.8, 1, 0.8], toneB: [1.55, 0.78, 0.3], trans: 0.8, ao: 0.6 }),
        sp('conifer', {}, { sway: 0.4, swaySpeed: 1.2, hue: 0.5, trans: 0.4, ao: 0.6, toneA: [0.55, 0.75, 1.0], toneB: [1.25, 1.1, 0.65] }, 2),
        sp('conifer', { slim: 0.62, H: 20 }, { sway: 0.4, swaySpeed: 1.2, hue: 0.5, trans: 0.4, ao: 0.6, toneA: [0.55, 0.75, 1.0], toneB: [1.25, 1.1, 0.65] }),
        sp('deadTree', { bark: [0.1, 0.085, 0.07] }, { sway: 0.1, hue: 0.1 }),
        sp('log', {}, { sway: 0, hue: 0.2 }),
        sp('conifer', { broken: true }, { sway: 0.3, swaySpeed: 1.2, hue: 0.5, trans: 0.4, ao: 0.6, toneA: [0.5, 0.7, 0.9], toneB: [1.0, 0.95, 0.7] }),
      ],
      rules: [
        R(0, 0.16, (e) => 0.16 * e.fert * sstep(0.3, 0.6, e.cl1) * e.flat, 0.7, 1.4, { tone: (e, u) => u }),
        R(1, 0.15, (e) => 0.15 * sstep(0.45, 0.8, e.H) * e.flat, 0.9, 1.8, {}),
        R(2, 0.14, (e) => 0.025 + 0.22 * sstep(0.2, 0.6, e.S), 0.5, 2.0, { sink: 0.3, tilt: 0.6, tone: (e, u) => u }),
        R(3, 0.14, (e) => 0.16 * e.fert * e.warm * sstep(0.35, 0.55, e.cl2) * e.flat * e.tl, 0.5, 1.2, { tone: autumn }),
        R(4, 0.08, (e) => 0.09 * e.fert * e.warm * sstep(0.4, 0.6, e.cl2) * e.flat * e.tl, 0.5, 1.1, { tone: autumn }),
        R(5, 0.08, (e) => 0.09 * e.fert * e.warm * sstep(0.4, 0.6, e.cl2) * e.flat * e.tl, 0.5, 1.1, { tone: autumn }),
        R(6, 0.14, (e) => 0.17 * e.fert * (0.3 + 0.7 * e.cold) * sstep(0.4, 0.6, e.cl2) * e.flat * e.tl, 0.5, 1.2, { tone: conTone }),
        R(7, 0.07, (e) => 0.08 * e.fert * (0.3 + 0.7 * e.cold) * sstep(0.45, 0.65, e.cl2) * e.flat * e.tl, 0.5, 1.1, { tone: conTone }),
        R(8, 0.012, (e) => 0.012 * e.flat, 0.6, 1.2, { sink: 0.05 }),
        R(9, 0.016, (e) => 0.016 * e.fert * e.flat, 0.7, 1.3, { sink: 0.1 }),
        R(10, 0.012, (e) => 0.012 * e.fert * (0.3 + 0.7 * e.cold) * e.flat * e.tl, 0.6, 1.2, { tone: conTone }),
      ],
    },
    { // R2 : far, incl. emergent giants for skyline scale
      species: [
        sp('conifer', {}, { sway: 0.5, swaySpeed: 1.0, hue: 0.5, trans: 0.4, ao: 0.6, toneA: [0.55, 0.75, 1.0], toneB: [1.25, 1.1, 0.65] }, 2),
        sp('conifer', { slim: 0.62, H: 20 }, { sway: 0.5, swaySpeed: 1.0, hue: 0.5, trans: 0.4, ao: 0.6, toneA: [0.55, 0.75, 1.0], toneB: [1.25, 1.1, 0.65] }),
        sp('broadleaf', {}, { sway: 0.6, swaySpeed: 1.0, hue: 0.8, toneA: [0.8, 1, 0.8], toneB: [1.55, 0.78, 0.3], trans: 0.8, ao: 0.6 }, 2),
        sp('broadleaf', { shape: 1 }, { sway: 0.6, swaySpeed: 1.0, hue: 0.8, toneA: [0.8, 1, 0.8], toneB: [1.55, 0.78, 0.3], trans: 0.8, ao: 0.6 }),
        sp('broadleaf', { shape: 2 }, { sway: 0.6, swaySpeed: 1.0, hue: 0.8, toneA: [0.8, 1, 0.8], toneB: [1.55, 0.78, 0.3], trans: 0.8, ao: 0.6 }),
        sp('boulder', { moss: 0.6 }, { sway: 0, hue: 0.15 }),
        sp('conifer', { slim: 0.8, H: 34 }, { sway: 0.5, swaySpeed: 0.8, hue: 0.5, trans: 0.4, ao: 0.6, toneA: [0.5, 0.7, 0.95], toneB: [1.2, 1.05, 0.65] }, 1, 1),
        sp('broadleaf', { shape: 0 }, { sway: 0.6, swaySpeed: 0.8, hue: 0.8, toneA: [0.8, 1, 0.8], toneB: [1.55, 0.78, 0.3], trans: 0.8, ao: 0.6 }, 1, 1),
        sp('deadTree', { bark: [0.1, 0.085, 0.07] }, { sway: 0.1, hue: 0.1 }),
        sp('conifer', { broken: true }, { sway: 0.4, swaySpeed: 1.0, hue: 0.5, trans: 0.4, ao: 0.6, toneA: [0.5, 0.7, 0.9], toneB: [1.0, 0.95, 0.7] }),
      ],
      rules: [
        R(0, 0.3, (e) => 0.38 * e.fert * (0.3 + 0.7 * e.cold) * sstep(0.3, 0.5, e.cl2) * e.flat * e.tl, 0.9, 1.7, { tone: conTone }),
        R(1, 0.14, (e) => 0.16 * e.fert * (0.3 + 0.7 * e.cold) * sstep(0.4, 0.6, e.cl2) * e.flat * e.tl, 0.9, 1.6, { tone: conTone }),
        R(2, 0.22, (e) => 0.28 * e.fert * e.warm * sstep(0.35, 0.55, e.cl2) * e.flat * e.tl, 0.8, 1.5, { tone: autumn }),
        R(3, 0.1, (e) => 0.12 * e.fert * e.warm * sstep(0.4, 0.6, e.cl2) * e.flat * e.tl, 0.8, 1.5, { tone: autumn }),
        R(4, 0.1, (e) => 0.12 * e.fert * e.warm * sstep(0.4, 0.6, e.cl2) * e.flat * e.tl, 0.8, 1.5, { tone: autumn }),
        R(5, 0.14, (e) => 0.03 + 0.25 * sstep(0.2, 0.6, e.S), 1.5, 4.5, { sink: 0.35, tilt: 0.7, tone: (e, u) => u }),
        R(6, 0.04, (e) => 0.035 * e.fert * (0.3 + 0.7 * e.cold) * e.flat * e.tl, 1.5, 2.3, { sink: 0.04, tone: conTone }),
        R(7, 0.04, (e) => 0.035 * e.fert * e.warm * e.flat * e.tl, 2.0, 3.0, { sink: 0.04, tone: autumn }),
        R(8, 0.012, (e) => 0.012 * e.flat, 0.9, 1.5, { sink: 0.05 }),
        R(9, 0.02, (e) => 0.022 * e.fert * (0.3 + 0.7 * e.cold) * e.flat * e.tl, 0.9, 1.6, { tone: conTone }),
      ],
    },
  ],
};

const ocean = {
  ...terran,
  wind: { amp: 0.4, speed: 1.7 },
  particles: { kind: 'pollen', count: 600, box: 46, size: 0.02, fall: -0.02, flow: 0.9, colA: [1.6, 1.6, 1.4], colB: [2.2, 2.2, 2.0], twinkle: 0.6 },
  rings: [
    terran.rings[0],
    {
      species: [
        sp('palm', {}, { sway: 0.7, swaySpeed: 1.4, hue: 0.2, trans: 0.7, double: true }, 2),
        sp('shrub', {}, { sway: 0.3, hue: 0.3, trans: 0.4 }),
        sp('fern', {}, { sway: 0.5, hue: 0.2, double: true, trans: 0.7 }),
        sp('boulder', { moss: 0.6 }, { sway: 0, hue: 0.1, toneB: [1.3, 1.15, 1.0] }),
      ],
      rules: [
        R(0, 0.12, (e) => 0.14 * sstep(0.25, 0.5, e.fert + 0.2) * e.flat * sstep(0.35, 0.6, e.cl2), 0.55, 1.1, {}),
        R(1, 0.2, (e) => 0.2 * e.fert * e.flat, 0.7, 1.3, { tone: (e, u) => u }),
        R(2, 0.15, (e) => 0.15 * sstep(0.35, 0.7, e.H) * e.flat, 0.9, 1.6, {}),
        R(3, 0.1, (e) => 0.03 + 0.2 * sstep(0.2, 0.6, e.S) + 0.06 * (1 - sstep(2, 14, e.alt)), 0.5, 1.8, { sink: 0.3, tone: (e, u) => u }),
      ],
    },
    {
      species: [
        sp('palm', {}, { sway: 0.7, swaySpeed: 1.2, hue: 0.2, trans: 0.7, double: true }, 2),
        sp('broadleaf', {}, { sway: 0.6, hue: 0.4, trans: 0.8 }),
        sp('boulder', { moss: 0.6 }, { sway: 0, hue: 0.1 }),
      ],
      rules: [
        R(0, 0.3, (e) => 0.32 * sstep(0.2, 0.45, e.fert + 0.15) * e.flat * sstep(0.4, 0.6, e.cl2), 0.9, 1.8, {}),
        R(1, 0.3, (e) => 0.3 * e.fert * e.flat * sstep(0.45, 0.65, e.cl2), 0.8, 1.4, { tone: (e, u) => u * 0.4 }),
        R(2, 0.12, (e) => 0.03 + 0.2 * sstep(0.2, 0.6, e.S), 1.5, 4, { sink: 0.35 }),
      ],
    },
  ],
};

const desert = {
  amb: { sky: [0.07, 0.065, 0.06], gnd: [0.06, 0.04, 0.025] },
  wind: { amp: 0.25, speed: 1.1 },
  particles: { kind: 'sand', count: 1100, box: 52, size: 0.03, fall: 0.0, flow: 3.5, colA: [3.0, 2.2, 1.3], colB: [3.4, 2.7, 1.8], twinkle: 0.2, streak: 1 },
  rings: [
    {
      species: [
        sp('grass', { c0: [0.1, 0.07, 0.02], c1: [0.4, 0.3, 0.1], fat: 0.8, h: 0.7 }, { sway: 0.3, swaySpeed: 1.8, hue: 0.15, trans: 0.3, double: true }, 2),
        sp('pebbles', { a: [0.42, 0.28, 0.17], b: [0.22, 0.14, 0.09] }, { sway: 0, hue: 0.15 }),
      ],
      rules: [
        R(0, 0.3, (e) => 0.3 * sstep(0.05, 0.3, e.fert + 0.05) * e.flat * sstep(0.35, 0.7, e.cl1), 0.7, 1.2, { sink: 0.02, tone: (e, u) => u }),
        R(1, 0.3, (e) => 0.12 + 0.2 * sstep(0.1, 0.5, e.S), 0.7, 1.7, { sink: 0.2 }),
      ],
    },
    {
      species: [
        sp('cactus', {}, { sway: 0.1, hue: 0.4, spec: 0.0 }, 2),
        sp('shrub', { dk: [0.1, 0.07, 0.02], lt: [0.38, 0.28, 0.08] }, { sway: 0.3, hue: 0.2, trans: 0.2 }),
        sp('boulder', { a: [0.5, 0.3, 0.17], b: [0.28, 0.15, 0.09] }, { sway: 0, hue: 0.1, toneB: [1.2, 1.1, 1.0] }),
        sp('deadTree', { bark: [0.16, 0.12, 0.09] }, { sway: 0.1, hue: 0.1 }),
      ],
      rules: [
        R(0, 0.08, (e) => 0.09 * e.flat * sstep(0.3, 0.55, e.cl2), 0.55, 1.1, {}),
        R(1, 0.12, (e) => 0.12 * e.flat * sstep(0.25, 0.6, e.cl1) * (0.4 + 0.6 * e.fert), 0.6, 1.2, { tone: (e, u) => u }),
        R(2, 0.2, (e) => 0.04 + 0.28 * sstep(0.15, 0.55, e.S), 0.5, 2.2, { sink: 0.3, tilt: 0.7, tone: (e, u) => u }),
        R(3, 0.03, (e) => 0.03 * e.flat, 0.5, 0.9, {}),
      ],
    },
    {
      species: [
        sp('spire', { bands: [[0.55, 0.2, 0.09], [0.7, 0.38, 0.14], [0.78, 0.62, 0.4], [0.32, 0.1, 0.05], [0.6, 0.3, 0.12]] }, { sway: 0, hue: 0.15, toneB: [1.2, 1.1, 1.0] }, 3),
        sp('boulder', { a: [0.5, 0.3, 0.17], b: [0.28, 0.15, 0.09] }, { sway: 0, hue: 0.1 }),
        sp('cactus', {}, { sway: 0.1, hue: 0.4 }),
      ],
      rules: [
        R(0, 0.14, (e) => 0.03 + 0.22 * sstep(0.1, 0.5, e.S) + 0.05 * sstep(0.6, 0.8, e.cl2), 0.55, 2.1, { sink: 0.04, tone: (e, u) => u }),
        R(1, 0.16, (e) => 0.04 + 0.18 * sstep(0.2, 0.6, e.S), 1.8, 5.5, { sink: 0.35, tilt: 0.7, tone: (e, u) => u }),
        R(2, 0.08, (e) => 0.08 * e.flat * sstep(0.45, 0.7, e.cl2), 1.5, 3.2, {}),
      ],
    },
  ],
};

const ice = {
  amb: { sky: [0.07, 0.1, 0.15], gnd: [0.05, 0.065, 0.085] },
  wind: { amp: 0.2, speed: 1.0 },
  particles: { kind: 'snow', count: 1800, box: 50, size: 0.045, fall: 1.1, flow: 1.8, colA: [3.0, 3.2, 3.6], colB: [3.6, 3.8, 4.0], twinkle: 0.25 },
  rings: [
    {
      species: [
        sp('grass', { c0: [0.12, 0.2, 0.26], c1: [0.55, 0.78, 0.9], glowTip: [0.15, 0.55, 0.8], h: 0.5, fat: 0.8 }, { sway: 0.2, swaySpeed: 1.3, hue: 0.2, glow: 0.7, double: true }, 2),
        sp('crystal', { ice: true, len: 1.4, glow: [0.15, 0.55, 0.9], alb: [0.14, 0.24, 0.34], count: 5 }, { sway: 0, hue: 0.3, spec: 2.5, gloss: 90, rim: 1.8, glow: 1.0, ao: 0.1, irid: 0.5, spark: 1 }, 2),
        sp('pebbles', { a: [0.55, 0.62, 0.7], b: [0.3, 0.34, 0.4] }, { sway: 0, hue: 0.1, snow: 0.5 }),
      ],
      rules: [
        R(0, 0.5, (e) => 0.5 * sstep(0.0, 0.3, e.fert + 0.1) * e.flat * sstep(0.3, 0.6, e.cl1), 0.8, 1.2, { sink: 0.02, tone: (e, u) => u }),
        R(1, 0.14, (e) => 0.14 * sstep(0.45, 0.65, e.cl1) + 0.02, 0.5, 1.6, { sink: 0.15, tilt: 0.8 }),
        R(2, 0.2, (e) => 0.08 + 0.1 * e.S, 0.7, 1.7, { sink: 0.2 }),
      ],
    },
    {
      species: [
        sp('crystal', { ice: true, len: 3.4, glow: [0.15, 0.55, 0.9], alb: [0.14, 0.24, 0.34], count: 7 }, { sway: 0, hue: 0.3, spec: 2.5, gloss: 90, rim: 1.8, glow: 1.0, ao: 0.1, irid: 0.5, spark: 1 }, 2),
        sp('conifer', {}, { sway: 0.25, swaySpeed: 1.0, hue: 0.1, snow: 0.95, toneA: [0.5, 0.7, 0.8], toneB: [0.8, 0.95, 1.0] }, 2),
        sp('boulder', { a: [0.5, 0.58, 0.66], b: [0.25, 0.3, 0.36] }, { sway: 0, hue: 0.1, snow: 0.85 }),
      ],
      rules: [
        R(0, 0.14, (e) => 0.1 + 0.08 * sstep(0.5, 0.7, e.cl2), 0.5, 1.4, { sink: 0.1, tilt: 0.7, tone: (e, u) => u }),
        R(1, 0.16, (e) => 0.2 * sstep(0.2, 0.5, e.fert + 0.1) * e.flat * sstep(0.45, 0.65, e.cl2), 0.45, 0.95, {}),
        R(2, 0.1, (e) => 0.03 + 0.2 * sstep(0.2, 0.6, e.S), 0.6, 2.0, { sink: 0.3, tilt: 0.6 }),
      ],
    },
    {
      species: [
        sp('crystal', { ice: true, len: 8, glow: [0.15, 0.55, 0.9], alb: [0.14, 0.24, 0.34] }, { sway: 0, hue: 0.3, spec: 3, gloss: 90, rim: 1.9, glow: 1.0, ao: 0.1, irid: 0.5, spark: 1, noHalo: true }, 3),
        sp('conifer', {}, { sway: 0.3, swaySpeed: 0.9, hue: 0.1, snow: 0.95, toneA: [0.5, 0.7, 0.8], toneB: [0.8, 0.95, 1.0] }, 2),
        sp('spire', { bands: [[0.55, 0.7, 0.8], [0.4, 0.55, 0.68], [0.7, 0.8, 0.88], [0.3, 0.42, 0.55]] }, { sway: 0, hue: 0.1, snow: 0.7, spec: 1.0, gloss: 40 }),
      ],
      rules: [
        R(0, 0.3, (e) => 0.16 + 0.2 * sstep(0.45, 0.7, e.cl2) + 0.1 * e.S, 0.6, 2.4, { sink: 0.08, tilt: 0.6, tone: (e, u) => u }),
        R(1, 0.3, (e) => 0.4 * sstep(0.25, 0.5, e.fert + 0.15) * e.flat * sstep(0.45, 0.65, e.cl2), 0.9, 1.6, {}),
        R(2, 0.1, (e) => 0.02 + 0.2 * sstep(0.2, 0.6, e.S), 0.6, 1.6, { sink: 0.05 }),
      ],
    },
  ],
};

const lava = {
  amb: { sky: [0.07, 0.04, 0.035], gnd: [0.09, 0.04, 0.02] },
  wind: { amp: 0.15, speed: 0.9 },
  particles: { kind: 'embers', count: 1400, box: 50, size: 0.035, fall: -1.2, flow: 1.4, colA: [10, 3.0, 0.5], colB: [14, 5.0, 1.0], twinkle: 0.6 },
  rings: [
    {
      species: [
        sp('grass', { c0: [0.02, 0.015, 0.015], c1: [0.1, 0.05, 0.04], glowTip: [3.5, 0.7, 0.08], h: 0.55, fat: 0.7 }, { sway: 0.2, swaySpeed: 1.5, hue: 0.1, glow: 0.8, pulse: 0.3, double: true }, 2),
        sp('pebbles', { a: [0.09, 0.08, 0.08], b: [0.03, 0.03, 0.03], glowFn: (nx, ny, nz, k) => (k < 0.92 ? [4.5, 0.9, 0.1] : null) }, { sway: 0, hue: 0.1, pulse: 0.3 }, 2),
      ],
      rules: [
        R(0, 0.35, (e) => 0.35 * sstep(0.0, 0.3, e.fert + 0.2) * e.flat * sstep(0.35, 0.65, e.cl1), 0.7, 1.2, { sink: 0.02 }),
        R(1, 0.4, (e) => 0.22 + 0.2 * e.S, 0.6, 1.5, { sink: 0.2 }),
      ],
    },
    {
      species: [
        sp('basalt', { glow: [2.0, 0.4, 0.05] }, { sway: 0, hue: 0.1, pulse: 0.25, rim: 0.5 }, 2),
        sp('vent', {}, { sway: 0, hue: 0.12, pulse: 0.35 }),
        sp('deadTree', { bark: [0.04, 0.035, 0.035], glow: [0.5, 0.1, 0.02] }, { sway: 0.1, hue: 0.1, pulse: 0.3 }, 2),
        sp('boulder', { a: [0.1, 0.09, 0.09], b: [0.035, 0.033, 0.035] }, { sway: 0, hue: 0.1 }),
      ],
      rules: [
        R(0, 0.14, (e) => 0.06 + 0.12 * sstep(0.5, 0.7, e.cl2), 0.45, 1.0, { sink: 0.15 }),
        R(1, 0.04, (e) => 0.03 * sstep(0.3, 0.6, e.cl2) * e.flat, 0.4, 0.8, { sink: 0.1 }),
        R(2, 0.06, (e) => 0.05 * e.flat, 0.6, 1.1, {}),
        R(3, 0.15, (e) => 0.04 + 0.2 * sstep(0.2, 0.6, e.S), 0.5, 1.8, { sink: 0.3, tilt: 0.6 }),
      ],
    },
    {
      species: [
        sp('basalt', { glow: [2.0, 0.4, 0.05] }, { sway: 0, hue: 0.1, pulse: 0.25 }, 2),
        sp('vent', {}, { sway: 0, hue: 0.12, pulse: 0.3 }),
        sp('spire', { bands: [[0.03, 0.028, 0.03], [0.015, 0.014, 0.018], [0.045, 0.04, 0.045], [0.02, 0.018, 0.022]], glow: [2.2, 0.45, 0.06] }, { sway: 0, hue: 0.1, spec: 0.35, gloss: 40, pulse: 0.2 }),
        sp('deadTree', { bark: [0.04, 0.035, 0.035], glow: [0.5, 0.1, 0.02] }, { sway: 0.1, hue: 0.1, pulse: 0.3 }),
      ],
      rules: [
        R(0, 0.2, (e) => 0.06 + 0.2 * sstep(0.45, 0.7, e.cl2), 0.8, 2.0, { sink: 0.15 }),
        R(1, 0.06, (e) => 0.04 * sstep(0.35, 0.6, e.cl2) * e.flat, 0.9, 2.4, { sink: 0.1 }),
        R(2, 0.12, (e) => 0.02 + 0.2 * sstep(0.2, 0.6, e.S), 0.6, 1.8, { sink: 0.04 }),
        R(3, 0.1, (e) => 0.1 * e.flat * sstep(0.3, 0.6, e.cl1), 1.0, 1.8, {}),
      ],
    },
  ],
};

const jungle = {
  amb: { sky: [0.035, 0.07, 0.09], gnd: [0.02, 0.035, 0.03] },
  wind: { amp: 0.3, speed: 1.3 },
  particles: { kind: 'spores', count: 1100, box: 46, size: 0.05, fall: -0.12, flow: 0.4, colA: [0.4, 3.0, 2.2], colB: [1.2, 4.0, 1.4], twinkle: 0.8 },
  rings: [
    {
      species: [
        sp('grass', { c0: [0.01, 0.045, 0.03], c1: [0.05, 0.3, 0.16], glowTip: [0.1, 1.2, 0.9], h: 1.0 }, { sway: 0.3, swaySpeed: 1.7, hue: 0.9, glow: 0.7, pulse: 0.2, trans: 0.6, double: true }, 2),
        sp('fern', { c0: [0.01, 0.05, 0.04], c1: [0.05, 0.26, 0.13], g1: [0.05, 0.5, 0.45] }, { sway: 0.4, hue: 0.6, double: true, trans: 0.7 }),
        sp('flower', { glow: [0.9, 0.2, 1.1], petal: [0.3, 0.05, 0.4] }, { sway: 0.15, swaySpeed: 2.0, hue: 6.0, pulse: 0.25, double: true }, 2),
        sp('glowStalk', {}, { sway: 0.35, swaySpeed: 1.6, hue: 1.8, pulse: 0.3 }),
        sp('fungus', { h: 1.2, cap: 0.7 }, { sway: 0.2, hue: 3.0, pulse: 0.25 }),
      ],
      rules: [
        R(0, 0.95, (e) => 0.95 * sstep(0.1, 0.35, e.fert + 0.1) * e.flat * (0.6 + 0.4 * e.cl1), 0.8, 1.4, { sink: 0.02, tone: (e, u) => u }),
        R(1, 0.2, (e) => 0.2 * e.flat * sstep(0.4, 0.65, e.cl1), 0.6, 1.3, {}),
        R(2, 0.1, (e) => 0.1 * sstep(0.55, 0.75, e.cl1), 0.8, 1.3, {}),
        R(3, 0.08, (e) => 0.08 * sstep(0.45, 0.7, e.cl2), 0.35, 0.75, { sink: 0.02 }),
        R(4, 0.08, (e) => 0.08 * sstep(0.5, 0.7, e.cl2), 0.5, 1.0, {}),
      ],
    },
    {
      species: [
        sp('fern', { c0: [0.01, 0.05, 0.04], c1: [0.05, 0.26, 0.13], g1: [0.05, 0.5, 0.45] }, { sway: 0.4, hue: 0.6, double: true, trans: 0.7 }),
        sp('glowStalk', {}, { sway: 0.4, swaySpeed: 1.5, hue: 1.8, pulse: 0.3 }, 2),
        sp('fungus', { h: 3.0, cap: 1.8 }, { sway: 0.15, hue: 3.0, pulse: 0.25 }, 2),
        sp('shrub', { dk: [0.01, 0.05, 0.04], lt: [0.03, 0.17, 0.09], berry: [0.2, 0.05, 0.3], berryGlow: [2.0, 0.4, 3.0] }, { sway: 0.3, hue: 0.5, trans: 0.5 }),
        sp('palm', {}, { sway: 0.6, swaySpeed: 1.2, hue: 0.6, toneA: [0.5, 1.2, 1.0], toneB: [0.8, 1.4, 1.1], trans: 0.8, double: true }),
      ],
      rules: [
        R(0, 0.25, (e) => 0.25 * e.flat * sstep(0.35, 0.6, e.cl1), 1.0, 2.0, {}),
        R(1, 0.14, (e) => 0.14 * sstep(0.4, 0.65, e.cl2), 0.7, 1.4, {}),
        R(2, 0.12, (e) => 0.12 * sstep(0.45, 0.7, e.cl2), 0.7, 1.4, {}),
        R(3, 0.14, (e) => 0.14 * e.flat * sstep(0.4, 0.65, e.cl1), 0.8, 1.5, { tone: (e, u) => u }),
        R(4, 0.14, (e) => 0.14 * e.flat * sstep(0.45, 0.65, e.cl2), 0.55, 1.0, {}),
      ],
    },
    {
      species: [
        sp('alienTree', {}, { sway: 0.5, swaySpeed: 0.8, hue: 1.6, pulse: 0.2, trans: 0.5, noHalo: true }, 2, 0),
        sp('palm', {}, { sway: 0.6, swaySpeed: 1.0, hue: 0.6, toneA: [0.5, 1.2, 1.0], toneB: [0.8, 1.4, 1.1], trans: 0.8, double: true }),
        sp('fungus', { h: 3.0, cap: 1.8 }, { sway: 0.15, hue: 3.0, pulse: 0.25 }, 2),
      ],
      rules: [
        R(0, 0.1, (e) => 0.12 * sstep(0.1, 0.35, e.fert + 0.1) * e.flat * sstep(0.4, 0.6, e.cl2), 0.6, 1.3, { tone: (e, u) => u }),
        R(1, 0.1, (e) => 0.11 * e.flat * sstep(0.3, 0.5, e.cl2), 0.9, 1.5, {}),
        R(2, 0.04, (e) => 0.05 * sstep(0.5, 0.7, e.cl2), 2.2, 4.5, {}),
      ],
    },
  ],
};

const crystalK = {
  amb: { sky: [0.06, 0.055, 0.11], gnd: [0.035, 0.03, 0.06] },
  wind: { amp: 0.12, speed: 0.9 },
  particles: { kind: 'sparkle', count: 1300, box: 46, size: 0.04, fall: -0.1, flow: 0.3, colA: [1.0, 2.0, 4.0], colB: [4.0, 1.2, 3.5], twinkle: 0.95 },
  rings: [
    {
      species: [
        sp('grass', { c0: [0.03, 0.03, 0.07], c1: [0.2, 0.25, 0.5], glowTip: [0.5, 1.5, 3.0], h: 0.5, fat: 0.6 }, { sway: 0.15, swaySpeed: 1.2, hue: 6.0, glow: 0.9, pulse: 0.3, spec: 1, gloss: 60, double: true }, 2),
        sp('crystal', { len: 1.2, glow: [0.4, 0.9, 1.0], count: 5 }, { sway: 0, hue: 2.5, spec: 1.4, gloss: 120, rim: 2, pulse: 0.2, glow: 1.0, ao: 0.1, irid: 0.5, spark: 1 }, 3),
        sp('pebbles', { a: [0.12, 0.1, 0.16], b: [0.04, 0.035, 0.07], glowFn: (nx, ny, nz, k) => (k < 0.88 ? [0.8, 0.9, 3.0] : null) }, { sway: 0, hue: 4.0 }),
      ],
      rules: [
        R(0, 0.55, (e) => 0.55 * e.flat * sstep(0.3, 0.55, e.cl1), 0.8, 1.3, { sink: 0.02, tone: (e, u) => u }),
        R(1, 0.22, (e) => 0.12 + 0.1 * sstep(0.45, 0.7, e.cl1), 0.5, 1.5, { sink: 0.2, tilt: 0.7 }),
        R(2, 0.2, (e) => 0.12 + 0.1 * e.S, 0.7, 1.6, { sink: 0.2 }),
      ],
    },
    {
      species: [
        sp('crystal', { len: 3.4, glow: [0.4, 0.9, 1.0], count: 8 }, { sway: 0, hue: 2.5, spec: 1.4, gloss: 120, rim: 2, pulse: 0.15, glow: 1.0, ao: 0.1, irid: 0.5, spark: 1 }, 4),
        sp('glowStalk', { glow: [0.9, 0.3, 1.0], stem: [0.04, 0.03, 0.08] }, { sway: 0.2, hue: 6.0, pulse: 0.3 }),
        sp('boulder', { a: [0.1, 0.07, 0.16], b: [0.03, 0.025, 0.06] }, { sway: 0, hue: 0.0, spec: 0.8, gloss: 40 }),
      ],
      rules: [
        R(0, 0.3, (e) => 0.15 + 0.18 * sstep(0.45, 0.7, e.cl2), 0.45, 1.3, { sink: 0.12, tilt: 0.7, tone: (e, u) => u }),
        R(1, 0.08, (e) => 0.08 * sstep(0.4, 0.65, e.cl1) * e.flat, 0.6, 1.2, {}),
        R(2, 0.12, (e) => 0.03 + 0.18 * sstep(0.2, 0.6, e.S), 0.6, 2.0, { sink: 0.3, tilt: 0.6 }),
      ],
    },
    {
      species: [
        sp('crystal', { len: 8, glow: [0.4, 0.9, 1.0] }, { sway: 0, hue: 2.5, spec: 1.4, gloss: 120, rim: 2.2, pulse: 0.12, glow: 1.0, ao: 0.1, irid: 0.5, spark: 1, noHalo: true }, 5),
        sp('crystal', { len: 14, glow: [0.9, 0.35, 1.0], fat: 0.55, count: 3 }, { sway: 0, hue: 2.5, spec: 1.4, gloss: 120, rim: 2.2, glow: 1.0, ao: 0.1, irid: 0.5, spark: 1, noHalo: true }, 2),
        sp('boulder', { a: [0.1, 0.07, 0.16], b: [0.03, 0.025, 0.06] }, { sway: 0, hue: 0.0, spec: 0.8, gloss: 40 }),
      ],
      rules: [
        R(0, 0.34, (e) => 0.12 + 0.3 * sstep(0.35, 0.65, e.cl2) + 0.1 * e.S, 0.7, 3.0, { sink: 0.08, tilt: 0.6, tone: (e, u) => u }),
        R(1, 0.1, (e) => 0.04 + 0.1 * sstep(0.55, 0.75, e.cl2), 0.8, 2.4, { sink: 0.06, tilt: 0.4, tone: (e, u) => u }),
        R(2, 0.12, (e) => 0.03 + 0.2 * sstep(0.2, 0.6, e.S), 1.5, 4.5, { sink: 0.3, tilt: 0.7 }),
      ],
    },
  ],
};

const toxic = {
  amb: { sky: [0.06, 0.07, 0.04], gnd: [0.04, 0.045, 0.02] },
  wind: { amp: 0.22, speed: 0.9 },
  particles: { kind: 'spores', count: 1300, box: 48, size: 0.09, fall: -0.05, flow: 0.5, colA: [0.6, 2.4, 0.2], colB: [1.8, 2.8, 0.1], twinkle: 0.3 },
  rings: [
    {
      species: [
        sp('grass', { c0: [0.05, 0.05, 0.015], c1: [0.28, 0.3, 0.06], glowTip: [0.5, 1.8, 0.1], h: 0.7 }, { sway: 0.3, swaySpeed: 1.0, hue: 0.4, glow: 0.7, pulse: 0.25, double: true }, 2),
        sp('fungus', { h: 1.0, cap: 0.55, glow: [0.6, 2.0, 0.1] }, { sway: 0.2, hue: 0.5, pulse: 0.3 }, 2),
        sp('pebbles', { a: [0.2, 0.2, 0.1], b: [0.08, 0.08, 0.04] }, { sway: 0, hue: 0.2 }),
      ],
      rules: [
        R(0, 0.6, (e) => 0.6 * e.flat * sstep(0.25, 0.5, e.cl1), 0.8, 1.2, { sink: 0.02, tone: (e, u) => u }),
        R(1, 0.12, (e) => 0.12 * sstep(0.45, 0.7, e.cl1), 0.5, 1.1, {}),
        R(2, 0.2, (e) => 0.1 + 0.15 * e.S, 0.7, 1.6, { sink: 0.2 }),
      ],
    },
    {
      species: [
        sp('glowStalk', { glow: [0.7, 2.0, 0.08], stem: [0.06, 0.07, 0.02] }, { sway: 0.45, swaySpeed: 1.0, hue: 0.5, pulse: 0.3 }, 2),
        sp('fungus', { h: 2.6, cap: 1.5, glow: [0.6, 2.0, 0.1] }, { sway: 0.15, hue: 0.5, pulse: 0.3 }, 2),
        sp('deadTree', { bark: [0.06, 0.06, 0.03], glow: [0.1, 0.4, 0.02] }, { sway: 0.15, hue: 0.3, pulse: 0.2 }),
        sp('shrub', { dk: [0.05, 0.05, 0.015], lt: [0.26, 0.3, 0.05] }, { sway: 0.3, hue: 0.4 }),
      ],
      rules: [
        R(0, 0.2, (e) => 0.2 * sstep(0.35, 0.6, e.cl2), 0.7, 1.4, {}),
        R(1, 0.16, (e) => 0.16 * sstep(0.4, 0.65, e.cl1) * e.flat, 0.7, 1.4, {}),
        R(2, 0.08, (e) => 0.08 * e.flat, 0.6, 1.1, {}),
        R(3, 0.1, (e) => 0.1 * e.flat * sstep(0.4, 0.7, e.cl1), 0.8, 1.4, { tone: (e, u) => u }),
      ],
    },
    {
      species: [
        sp('fungus', { h: 3.2, cap: 1.9, glow: [0.6, 2.0, 0.1] }, { sway: 0.15, hue: 0.5, pulse: 0.25 }, 3),
        sp('deadTree', { bark: [0.06, 0.06, 0.03], glow: [0.1, 0.4, 0.02] }, { sway: 0.15, hue: 0.3 }, 2),
        sp('alienTree', { glow: [0.6, 2.0, 0.1], leaf: [0.08, 0.1, 0.02], leaf2: [0.2, 0.26, 0.04], bark: [0.07, 0.06, 0.03] }, { sway: 0.4, hue: 0.5, pulse: 0.2 }),
      ],
      rules: [
        R(0, 0.16, (e) => 0.03 + 0.16 * sstep(0.45, 0.65, e.cl2), 2.2, 4.2, {}),
        R(1, 0.15, (e) => 0.15 * e.flat * sstep(0.3, 0.55, e.cl2), 0.9, 1.6, {}),
        R(2, 0.06, (e) => 0.06 * e.flat * sstep(0.5, 0.7, e.cl2), 0.7, 1.2, {}),
      ],
    },
  ],
};

const barren = {
  amb: { sky: [0.05, 0.05, 0.055], gnd: [0.05, 0.045, 0.04] },
  wind: { amp: 0.1, speed: 0.8 },
  particles: { kind: 'dust', count: 600, box: 50, size: 0.025, fall: 0.0, flow: 1.2, colA: [2.0, 1.9, 1.7], colB: [2.4, 2.2, 2.0], twinkle: 0.1, streak: 1 },
  rings: [
    {
      species: [sp('pebbles', { a: [0.3, 0.24, 0.2], b: [0.12, 0.1, 0.09] }, { sway: 0, hue: 0.2, toneB: [1.25, 1.05, 0.9] }, 3)],
      rules: [R(0, 0.5, (e) => 0.25 + 0.25 * e.S, 0.6, 1.8, { sink: 0.2, tone: (e, u) => u })],
    },
    {
      species: [
        sp('boulder', { a: [0.3, 0.24, 0.2], b: [0.1, 0.085, 0.08] }, { sway: 0, hue: 0.2, toneB: [1.3, 1.05, 0.85] }, 2),
        sp('pebbles', { a: [0.3, 0.24, 0.2], b: [0.12, 0.1, 0.09] }, { sway: 0, hue: 0.2 }),
        sp('spire', { h: 10, bands: [[0.3, 0.22, 0.18], [0.16, 0.12, 0.1], [0.38, 0.27, 0.2], [0.22, 0.16, 0.13]] }, { sway: 0, hue: 0.1, toneB: [1.3, 1.05, 0.85] }),
        sp('basalt', { dk: [0.05, 0.045, 0.045], glow: [0.15, 0.1, 0.05] }, { sway: 0, hue: 0.1, noHalo: true }, 2),
      ],
      rules: [
        R(0, 0.22, (e) => 0.06 + 0.2 * sstep(0.1, 0.5, e.S) + 0.06 * sstep(0.5, 0.7, e.cl2), 0.5, 2.4, { sink: 0.3, tilt: 0.6, tone: (e, u) => u }),
        R(1, 0.25, (e) => 0.12, 1.5, 3.5, { sink: 0.2 }),
        R(2, 0.03, (e) => 0.015 + 0.03 * e.S, 0.5, 1.0, { sink: 0.05 }),
        R(3, 0.09, (e) => 0.03 + 0.1 * sstep(0.5, 0.75, e.cl2), 0.7, 1.6, { sink: 0.2 }),
      ],
    },
    {
      species: [
        sp('boulder', { a: [0.3, 0.24, 0.2], b: [0.1, 0.085, 0.08] }, { sway: 0, hue: 0.2, toneB: [1.3, 1.05, 0.85] }, 3),
        sp('spire', { bands: [[0.3, 0.22, 0.18], [0.16, 0.12, 0.1], [0.38, 0.27, 0.2], [0.22, 0.16, 0.13]] }, { sway: 0, hue: 0.1, toneB: [1.3, 1.05, 0.85] }, 2),
        sp('crystal', { len: 5, glow: [1.0, 0.55, 0.15], alb: [0.1, 0.07, 0.05] }, { sway: 0, hue: 0.5, spec: 1.4, gloss: 60, rim: 1.2, noHalo: true }),
        sp('basalt', { dk: [0.05, 0.045, 0.045], glow: [0.15, 0.1, 0.05] }, { sway: 0, hue: 0.1, noHalo: true }, 2),
      ],
      rules: [
        R(0, 0.22, (e) => 0.06 + 0.2 * sstep(0.1, 0.5, e.S) + 0.08 * sstep(0.45, 0.7, e.cl2), 1.5, 5.0, { sink: 0.35, tilt: 0.7, tone: (e, u) => u }),
        R(1, 0.05, (e) => 0.015 + 0.04 * sstep(0.15, 0.5, e.S), 0.7, 1.8, { sink: 0.05 }),
        R(2, 0.04, (e) => 0.02 * sstep(0.5, 0.75, e.cl2), 0.8, 2.0, { sink: 0.1, tilt: 0.5 }),
        R(3, 0.12, (e) => 0.03 + 0.12 * sstep(0.5, 0.75, e.cl2), 1.0, 2.6, { sink: 0.2 }),
      ],
    },
  ],
};

function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

export const KITS = { terran, ocean, desert, ice, lava, jungle, crystal: crystalK, toxic, barren };
export function getKit(type) { return KITS[type] || KITS.terran; }
