// One-shot sounds: birds, animals, bells, horns and the larger events. Each maker takes a
// variant number and returns [mono] or [left, right] at 48 kHz, peak-normalised.
import { rng, TAU, smooth, sat } from '../lib/math.js';
import { SR, SVF, samples, white, pink, brown, setPeak, add, tone, burst, struck } from './dsp.js';

const mono = (x, peak = 0.9) => setPeak([x], peak);
const hump = (u) => Math.sin(Math.PI * Math.min(1, Math.max(0, u)));

// ---- birds ----------------------------------------------------------------------
const uguisu = (v) => {
  const x = samples(2.0), k = 1 + (v % 3) * 0.03;
  tone(x, 0, 0.85, (u) => (1420 + 90 * u) * k, { amp: 0.55, harm: [1, 0.1], attack: 0.35, release: 0.08, vib: 0.004 });
  tone(x, 1.0, 0.1, 1980 * k, { harm: [1, 0.12] });
  tone(x, 1.14, 0.12, (u) => (2250 + 950 * u) * k, { harm: [1, 0.12] });
  tone(x, 1.3, 0.34, (u) => (3050 - 1350 * u) * k, { harm: [1, 0.18], release: 0.12 });
  return mono(x);
};
const crow = (v) => {
  const x = samples(1.6), k = 1 + (v % 3) * 0.05;
  for (let i = 0; i < 3; i++) tone(x, i * 0.46, 0.27, (u) => (640 - 130 * u) * k, { harm: [0.35, 1, 0.8, 0.55, 0.4, 0.25], rough: 0.055, noise: 0.28, attack: 0.02, release: 0.07, seed: 31 + i + v });
  return mono(x);
};
const raven = (v) => {
  const x = samples(1.2);
  for (let i = 0; i < 2; i++) tone(x, i * 0.42, 0.2, (u) => 390 - 75 * u + v * 8, { harm: [0.5, 1, 0.85, 0.55, 0.3], rough: 0.04, am: 0.5, amRate: 92, noise: 0.15, release: 0.06, seed: 41 + i });
  return mono(x);
};
const hoopoe = (v) => {
  const x = samples(0.9);
  for (let i = 0; i < 3; i++) tone(x, i * 0.21, 0.12, 545 + v * 9, { harm: [1, 0.16, 0.05], attack: 0.02, release: 0.045 });
  return mono(x);
};
const sparrow = (v) => {
  const R = rng(500 + v);
  const x = samples(1.7);
  let t = 0;
  for (let i = 0, n = R.int(7, 13); i < n && t < 1.55; i++) {
    const f = R.range(3300, 5200), s = R.range(-1100, 1100), d = R.range(0.028, 0.07);
    tone(x, t, d, (u) => f + s * u + 350 * hump(u), { harm: [1, 0.28], amp: R.range(0.4, 1), attack: 0.006, release: 0.012 });
    t += d + R.range(0.03, 0.17);
  }
  return mono(x);
};
const gull = (v) => {
  const x = samples(2.2), k = 1 + (v % 4) * 0.045;
  const call = (t, d, g) => tone(x, t, d, (u) => (840 + 640 * hump(Math.pow(u, 0.6)) - 230 * u) * k, { amp: g, harm: [0.55, 1, 0.6, 0.45, 0.25, 0.12], rough: 0.012, noise: 0.06, attack: 0.025, release: 0.09, seed: 51 + v });
  call(0, 0.62, 1);
  for (let i = 0; i < 4; i++) call(0.78 + i * 0.31, 0.22, 0.8 - i * 0.12);
  return mono(x);
};
const tern = (v) => {
  const R = rng(520 + v);
  const x = samples(1.4);
  for (let i = 0; i < 8; i++) tone(x, i * 0.11 + R.range(0, 0.03), R.range(0.04, 0.08), (u) => 3150 - 600 * u + R.range(-150, 150), { harm: [1, 0.55, 0.3], rough: 0.05, noise: 0.3, am: 0.4, amRate: 120, amp: R.range(0.4, 1), seed: 60 + i });
  return mono(x);
};
const puffin = (v) => {
  const x = samples(2.0);
  for (let i = 0; i < 3; i++) tone(x, i * 0.62, 0.48, (u) => 262 - 38 * u + v * 6, { harm: [0.3, 0.7, 1, 0.85, 0.6, 0.4, 0.3, 0.18], am: 0.75, amRate: 36, attack: 0.08, release: 0.1 });
  return mono(x);
};
const toucan = (v) => {
  const x = samples(2.3);
  for (let i = 0; i < 7; i++) tone(x, i * 0.3, 0.13, (u) => 520 + v * 22 - 40 * u, { harm: [0.4, 1, 0.65, 0.3, 0.15], am: 0.9, amRate: 72, noise: 0.12, amp: 0.75 + 0.25 * hump(i / 6), seed: 71 + i });
  return mono(x);
};
const parrot = (v) => {
  const R = rng(540 + v);
  const x = samples(1.5);
  for (let i = 0; i < 4; i++) tone(x, i * 0.24 + R.range(0, 0.06), R.range(0.1, 0.18), (u) => R.range(2200, 2600) + 700 * hump(u), { harm: [0.7, 1, 0.55, 0.35], rough: 0.09, noise: 0.14, amp: R.range(0.5, 1), seed: 80 + i });
  return mono(x);
};
const bellbird = (v) => {
  const x = samples(1.9);
  for (const [t, g] of [[0, 1], [0.85, 0.8]]) struck(x, t, 2320 + v * 40, [[1, 1, 0.11], [2.01, 0.5, 0.07], [3.02, 0.15, 0.04]], { amp: g, click: 0.15, beat: 3 });
  return mono(x);
};
const warbler = (v) => {
  const R = rng(560 + v);
  const x = samples(2.1);
  let t = 0;
  for (let i = 0, n = R.int(8, 15); i < n && t < 1.9; i++) {
    const a = R.range(1300, 3400), b = a * R.range(0.65, 1.5), d = R.range(0.05, 0.16);
    tone(x, t, d, (u) => a + (b - a) * u + a * 0.07 * Math.sin(u * R.range(4, 22)), { harm: [1, 0.18], amp: R.range(0.35, 1), attack: 0.012, release: 0.025 });
    t += d + R.range(0.01, 0.11);
  }
  return mono(x);
};
const magpie = (v) => {
  const R = rng(580 + v);
  const x = samples(2.6);
  let t = 0;
  while (t < 2.35) {
    const a = R.range(700, 1900), b = R.range(700, 2200), d = R.range(0.07, 0.24);
    tone(x, t, d, (u) => a + (b - a) * u, { harm: [1, 0.32, 0.12], vib: R.chance(0.3) ? 0.05 : 0, vibRate: 26, amp: R.range(0.45, 1), attack: 0.018, release: 0.03 });
    t += d + R.range(0.0, 0.08);
  }
  return mono(x);
};
const kookaburra = () => {
  const R = rng(590);
  const x = samples(4.6);
  let t = 0;
  // a slow chuckle, the rolling laugh, then it winds down
  for (let i = 0; t < 4.2; i++) {
    const u = t / 4.2;
    const rush = smooth(0.12, 0.35, u) * (1 - smooth(0.7, 1, u));
    const f = 470 + 640 * rush + R.range(-40, 60);
    const d = 0.15 - 0.085 * rush;
    tone(x, t, d, (k) => f * (1 + 0.35 * hump(k) - 0.1 * k), { harm: [0.55, 1, 0.7, 0.4, 0.2], rough: 0.018, noise: 0.1, amp: 0.4 + 0.6 * Math.max(rush, 0.2), attack: 0.012, release: d * 0.35, seed: 600 + i });
    t += d + 0.075 - 0.045 * rush + R.range(0, 0.012);
  }
  return mono(x);
};
const cockatoo = (v) => {
  const x = samples(1.3);
  for (const t of [0, 0.55]) tone(x, t, 0.42, (u) => 2100 + 500 * hump(u) + v * 90, { harm: [0.8, 1, 0.5], rough: 0.14, noise: 0.5, attack: 0.04, release: 0.12, seed: 610 + v });
  return mono(x);
};
const hawk = (v) => {
  const x = samples(1.7);
  tone(x, 0, 1.55, (u) => 3050 - 780 * u - 260 * u * u + v * 60, { harm: [1, 0.42, 0.2], rough: 0.045, noise: 0.38, attack: 0.07, release: 0.65, seed: 620 + v });
  return mono(x);
};
const peacock = (v) => {
  const x = samples(3.0);
  for (let i = 0; i < 3; i++) tone(x, i * 0.92, 0.66, (u) => (u < 0.22 ? 600 + 1100 * u : 842 - 380 * (u - 0.22)) + v * 15, { harm: [0.4, 0.75, 1, 0.55, 0.35, 0.2, 0.1], rough: 0.012, vib: 0.012, vibRate: 13, noise: 0.05, attack: 0.04, release: 0.14, amp: 1 - i * 0.12 });
  return mono(x);
};
const koel = (v) => {
  const x = samples(4.4);
  let t = 0;
  for (let i = 0; i < 5; i++) {
    const f = 690 * Math.pow(1.045, i) + v * 10;
    tone(x, t, 0.19, (u) => f * (1 + 0.05 * u), { harm: [1, 0.22, 0.08], attack: 0.03, release: 0.05, amp: 0.7 + i * 0.06 });
    tone(x, t + 0.27, 0.34, (u) => f * (1.34 + 0.22 * u), { harm: [1, 0.2, 0.06], attack: 0.04, release: 0.08, amp: 0.8 + i * 0.05 });
    t += 0.86 - i * 0.04;
  }
  return mono(x);
};
const fisheagle = () => {
  const x = samples(2.4);
  tone(x, 0, 0.72, (u) => 2250 - 180 * u + 130 * hump(u * 2), { harm: [1, 0.55, 0.3, 0.12], rough: 0.01, noise: 0.08, attack: 0.05, release: 0.12 });
  for (let i = 0; i < 4; i++) tone(x, 0.82 + i * 0.3, 0.24, (u) => 2050 - 560 * u, { harm: [1, 0.6, 0.35, 0.15], rough: 0.012, noise: 0.07, amp: 0.95 - i * 0.12, release: 0.07 });
  return mono(x);
};
const dove = (v) => {
  const x = samples(1.4), k = 1 + (v % 3) * 0.04;
  tone(x, 0, 0.22, (u) => (475 + 22 * u) * k, { harm: [1, 0.09], attack: 0.05, release: 0.07, amp: 0.7 });
  tone(x, 0.3, 0.48, (u) => (505 + 45 * hump(u)) * k, { harm: [1, 0.09], attack: 0.09, release: 0.14 });
  tone(x, 0.9, 0.24, 462 * k, { harm: [1, 0.07], attack: 0.06, release: 0.1, amp: 0.6 });
  return mono(x);
};
const egret = (v) => {
  const x = samples(0.5);
  tone(x, 0, 0.3, (u) => 470 - 90 * u + v * 20, { harm: [0.4, 1, 0.8, 0.5, 0.3], am: 0.92, amRate: 52, noise: 0.5, attack: 0.02, release: 0.09, seed: 640 + v });
  return mono(x);
};
const hornbill = (v) => {
  const x = samples(2.2);
  for (let i = 0; i < 9; i++) tone(x, i * 0.2, 0.11, (u) => 980 + v * 30 + 90 * hump(u), { harm: [1, 0.45, 0.2], amp: 0.35 + 0.65 * i / 9, attack: 0.012, release: 0.04 });
  return mono(x);
};
const kite = (v) => {                       // the thin whinny of a black kite
  const x = samples(1.6);
  tone(x, 0, 1.3, (u) => 2500 - 650 * u + 190 * Math.sin(u * 62) * u, { harm: [1, 0.3, 0.1], noise: 0.12, attack: 0.08, release: 0.4, seed: 650 + v });
  return mono(x);
};
const wings = (v) => {                      // a big bird passing close
  const x = samples(2.2);
  for (let i = 0; i < 4; i++) burst(x, i * 0.46, 0.34, (u) => 190 + 340 * hump(u), { q: 0.8, attack: 0.12, release: 0.18, seed: 660 + i + v, amp: 1 - 0.18 * Math.abs(i - 1) });
  return mono(x);
};

// ---- animals ---------------------------------------------------------------------
const bleat = (v) => {                      // sheep (v 0-2) and goats (v 3-5)
  const goat = v >= 3;
  const dur = goat ? 0.62 : 0.95;
  const x = samples(dur + 0.1);
  const f = goat ? 430 + (v - 3) * 35 : 262 + v * 28;
  tone(x, 0, dur, (u) => f * (1 + 0.05 * hump(u) - 0.07 * u), { harm: [0.45, 0.8, 1, 0.65, 0.75, 0.45, 0.28, 0.2, 0.13], vib: goat ? 0.065 : 0.035, vibRate: goat ? 11 : 8.5, am: 0.42, amRate: goat ? 11 : 8.5, noise: 0.07, attack: 0.06, release: 0.22, seed: 700 + v });
  return mono(x);
};
const donkey = () => {
  const x = samples(4.2);
  let t = 0;
  for (let i = 0; i < 3; i++) {
    const g = 1 - i * 0.18;
    tone(x, t, 0.46, (u) => 640 + 190 * u, { amp: 0.55 * g, harm: [0.6, 1, 0.5, 0.35, 0.2], noise: 0.55, rough: 0.04, attack: 0.06, release: 0.08, seed: 710 + i });
    tone(x, t + 0.5, 0.68, (u) => 270 - 85 * u, { amp: g, harm: [0.4, 0.8, 1, 0.85, 0.6, 0.45, 0.3, 0.2], rough: 0.035, noise: 0.2, am: 0.3, amRate: 31, attack: 0.04, release: 0.2, seed: 720 + i });
    t += 1.24;
  }
  return mono(x);
};
const camel = (v) => {
  const x = samples(2.4);
  tone(x, 0, 1.25, (u) => 108 + 34 * hump(u) + v * 6, { harm: [0.4, 0.7, 1, 0.8, 0.65, 0.5, 0.35, 0.25, 0.16], am: 0.7, amRate: 21, rough: 0.06, noise: 0.3, attack: 0.18, release: 0.3, seed: 730 + v });
  tone(x, 1.45, 0.7, (u) => 140 - 50 * u, { amp: 0.7, harm: [0.4, 0.8, 1, 0.6, 0.4, 0.3], am: 0.65, amRate: 26, rough: 0.08, noise: 0.35, attack: 0.1, release: 0.3, seed: 740 + v });
  return mono(x);
};
const horse = (v) => {
  const x = samples(1.9);
  tone(x, 0, 1.35, (u) => 1250 - 760 * u * u + 150 * hump(u) + v * 40, { harm: [0.6, 1, 0.6, 0.42, 0.28, 0.16], vib: 0.085, vibRate: 11.5, rough: 0.015, noise: 0.14, attack: 0.07, release: 0.4, seed: 750 + v });
  burst(x, 1.38, 0.35, 700, { q: 0.8, amp: 0.2, attack: 0.04, release: 0.2, seed: 760 + v });
  return mono(x);
};
const cow = (v) => {
  const x = samples(2.0);
  tone(x, 0, 1.65, (u) => 118 + 34 * hump(u) + v * 7, { harm: [0.5, 0.8, 1, 0.75, 0.6, 0.45, 0.35, 0.22, 0.16, 0.1], vib: 0.012, rough: 0.012, noise: 0.05, attack: 0.22, release: 0.4, seed: 770 + v });
  return mono(x);
};
const monkey = (v) => {
  const x = samples(2.1);
  let t = 0;
  for (let i = 0; i < 3; i++) {
    tone(x, t, 0.16, (u) => 400 + v * 25 + 160 * hump(u), { amp: 0.55 + i * 0.1, harm: [1, 0.4, 0.15], attack: 0.03, release: 0.05, noise: 0.05, seed: 780 + i });
    t += 0.24 - i * 0.015;
  }
  for (let i = 0; i < 5; i++) {
    tone(x, t, 0.13, (u) => 760 + v * 40 + 330 * hump(u) - 140 * u, { harm: [0.55, 1, 0.7, 0.35, 0.18], noise: 0.14, rough: 0.025, amp: 1 - i * 0.12, attack: 0.012, release: 0.045, seed: 790 + i });
    t += 0.19;
  }
  return mono(x);
};
const elephantRumble = (v) => {
  const x = samples(3.4);
  tone(x, 0, 3.1, (u) => 47 + 15 * hump(u) + v * 3, { harm: [0.65, 1, 0.9, 0.7, 0.52, 0.36, 0.24, 0.15, 0.1], am: 0.26, amRate: 13, rough: 0.03, noise: 0.05, attack: 0.6, release: 1.0, seed: 800 + v });
  return mono(x);
};
const trumpet = (v) => {
  const x = samples(2.0);
  tone(x, 0, 1.55, (u) => 350 + 330 * hump(Math.min(1, u * 1.35)) - 60 * u + v * 20, { harm: [0.7, 1, 0.9, 0.75, 0.6, 0.45, 0.34, 0.24, 0.16], rough: 0.032, noise: 0.28, vib: 0.02, vibRate: 17, attack: 0.07, release: 0.45, seed: 810 + v });
  return mono(x);
};
const hippo = () => {
  const x = samples(3.0);
  let t = 0;
  tone(x, t, 0.55, (u) => 150 - 30 * u, { harm: [0.6, 1, 0.9, 0.7, 0.5, 0.3, 0.2], rough: 0.03, noise: 0.18, attack: 0.07, release: 0.15, seed: 820 });
  t = 0.7;
  for (let i = 0; i < 6; i++) {
    const d = 0.2 - i * 0.012;
    tone(x, t, d, (u) => 135 - 45 * u - i * 5, { amp: 0.9 - i * 0.09, harm: [0.6, 1, 0.85, 0.6, 0.4, 0.25], rough: 0.04, noise: 0.22, attack: 0.025, release: 0.07, seed: 821 + i });
    t += d + 0.1;
  }
  return mono(x);
};
const gnu = (v) => {
  const x = samples(0.7);
  tone(x, 0, 0.42, (u) => 205 + v * 18 + 70 * hump(u), { harm: [0.3, 0.75, 1, 0.95, 0.55, 0.3, 0.18], am: 0.3, amRate: 31, rough: 0.02, noise: 0.1, attack: 0.05, release: 0.13, seed: 830 + v });
  return mono(x);
};
const lion = () => {
  const x = samples(5.0);
  const roar = (t, d, f, g, s) => tone(x, t, d, (u) => f * (1 + 0.22 * hump(u) - 0.18 * u), { amp: g, harm: [0.5, 1, 0.85, 0.65, 0.5, 0.35, 0.22, 0.14], am: 0.55, amRate: 27, rough: 0.09, noise: 0.5, attack: d * 0.22, release: d * 0.42, seed: s });
  roar(0, 1.5, 82, 0.8, 840);
  roar(1.7, 1.7, 96, 1, 841);
  for (let i = 0; i < 4; i++) roar(3.5 + i * 0.36, 0.26, 76 - i * 4, 0.5 - i * 0.08, 842 + i);
  return mono(x);
};

// ---- bells, horns and signals ------------------------------------------------------
const bonsho = () => {
  const x = samples(8.5);
  struck(x, 0, 104, [[0.5, 0.45, 3.4], [1, 1, 2.8], [1.19, 0.55, 2.2], [1.56, 0.36, 1.7], [2.02, 0.42, 1.3], [2.66, 0.26, 0.9], [3.3, 0.18, 0.65], [4.2, 0.12, 0.4]], { beat: 0.8, click: 0 });
  burst(x, 0, 0.12, 320, { q: 0.8, amp: 0.7, decay: 0.03, seed: 850 });
  return mono(x);
};
const brassbell = (v) => {
  const x = samples(2.6);
  struck(x, 0, [880, 990, 1175, 1320][v % 4], [[1, 1, 0.55], [2.0, 0.5, 0.35], [2.76, 0.42, 0.25], [4.07, 0.24, 0.14], [5.4, 0.12, 0.08]], { beat: 2.2, click: 0.3 });
  return mono(x);
};
const templeBells = (v) => {                // a rope of small bells set swinging
  const R = rng(860 + v);
  const x = samples(3.6);
  let t = 0;
  for (let i = 0; i < 13; i++) {
    struck(x, t, R.pick([1040, 1175, 1318, 1568]), [[1, 1, 0.28], [2.76, 0.35, 0.14], [5.4, 0.1, 0.05]], { amp: R.range(0.35, 1) * (1 - i / 18), beat: 3, click: 0.2, seed: 861 + i });
    t += R.range(0.09, 0.2) + i * 0.006;
  }
  return mono(x);
};
const chime = (v) => {
  const R = rng(880 + v);
  const x = samples(3.2);
  for (let i = 0, t = 0; i < 7; i++) {
    struck(x, t, R.pick([2093, 2349, 2637, 3136, 3520]), [[1, 1, 0.45], [2.74, 0.2, 0.18]], { amp: R.range(0.25, 0.9), beat: 2, click: 0.05, seed: 881 + i });
    t += R.range(0.07, 0.38);
  }
  return mono(x);
};
const churchBell = () => {
  const x = samples(6.5);
  for (let i = 0; i < 3; i++) struck(x, i * 1.35, 440, [[0.5, 0.35, 2.0], [1, 1, 1.5], [1.2, 0.6, 1.2], [1.5, 0.3, 0.9], [2.0, 0.45, 0.8], [2.66, 0.2, 0.5], [3.0, 0.14, 0.35]], { amp: 1 - i * 0.18, beat: 1.2, click: 0.15, seed: 890 + i });
  return mono(x);
};
const cowbell = (v) => {
  const R = rng(900 + v);
  const x = samples(1.8);
  for (let i = 0, t = 0; i < 5; i++) {
    struck(x, t, 540 + v * 55, [[1, 1, 0.09], [1.51, 0.75, 0.07], [2.43, 0.3, 0.045]], { amp: R.range(0.35, 1), beat: 5, click: 0.2, seed: 901 + i });
    t += R.range(0.17, 0.36);
  }
  return mono(x);
};
const bikebell = () => {
  const x = samples(1.3);
  for (const t of [0, 0.14]) struck(x, t, 2230, [[1, 1, 0.22], [1.52, 0.6, 0.17], [2.71, 0.2, 0.07]], { beat: 6, click: 0.2, seed: 910 });
  return mono(x);
};
const ferryHorn = () => {
  const raw = samples(3.4);
  for (const [f, g] of [[92, 1], [116, 0.75]]) tone(raw, 0, 2.9, f, { amp: g, harm: [1, 0.8, 0.65, 0.5, 0.4, 0.3, 0.22, 0.16, 0.11, 0.08], attack: 0.18, release: 0.55, vib: 0.0025, vibRate: 4.5 });
  const lp = new SVF();
  for (let i = 0; i < raw.length; i++) raw[i] = lp.run(raw[i], 900, 0.7).lp;
  return mono(raw);
};
const carHorn = (v) => {
  const x = samples(0.9);
  const tap = (t, d) => { for (const f of [415 + v * 20, 523 + v * 25]) tone(x, t, d, f, { harm: [1, 0.55, 0.4, 0.22, 0.14, 0.08], attack: 0.008, release: 0.02 }); };
  tap(0, 0.14);
  tap(0.22, 0.3);
  return mono(x);
};
const tuktuk = (v) => {
  const x = samples(0.8);
  for (let i = 0; i < 3; i++) tone(x, i * 0.17, 0.11, 605 + v * 40, { harm: [0.5, 1, 0.85, 0.6, 0.35, 0.2, 0.12], attack: 0.006, release: 0.018 });
  return mono(x);
};
const stationChime = () => {                // an original four-note platform melody
  const x = samples(4.0);
  [[659.3, 0], [880, 0.28], [830.6, 0.56], [659.3, 0.84], [740, 1.4], [987.8, 1.68], [880, 1.96]].forEach(([f, t], i) => {
    struck(x, t, f, [[1, 1, 0.38], [2, 0.18, 0.2], [3.01, 0.07, 0.1]], { beat: 1, click: 0.04, seed: 920 + i });
  });
  return mono(x);
};
const crossing = () => {                    // the pedestrian signal on a harbour city corner
  const x = samples(3.4);
  for (let t = 0; t < 1.0; t += 0.5) burst(x, t, 0.012, 1100, { q: 4, amp: 0.7, decay: 0.004, seed: 930 });
  tone(x, 1.1, 0.14, (u) => 2800 * Math.pow(0.2, u), { harm: [1, 0.2], attack: 0.003, release: 0.02, amp: 0.8 });
  for (let t = 1.28; t < 3.2; t += 0.105) burst(x, t, 0.011, 950, { q: 4.5, decay: 0.004, seed: 931 });
  return mono(x);
};
const woodknock = (v) => {                  // bamboo stems knocking in the wind
  const R = rng(940 + v);
  const x = samples(1.4);
  for (let i = 0, t = 0; i < 4; i++) {
    struck(x, t, R.range(420, 900), [[1, 1, 0.045], [2.7, 0.35, 0.02]], { amp: R.range(0.3, 1), beat: 0, click: 0.35, seed: 941 + i });
    t += R.range(0.1, 0.4);
  }
  return mono(x);
};
const windmill = () => {                    // a dry bearing complaining once a turn
  const x = samples(1.2);
  tone(x, 0, 0.55, (u) => 760 + 210 * hump(u * 1.3), { harm: [1, 0.55, 0.35, 0.2], rough: 0.028, noise: 0.12, attack: 0.15, release: 0.25, seed: 950 });
  burst(x, 0.72, 0.05, 340, { q: 2, amp: 0.7, decay: 0.012, seed: 951 });
  return mono(x);
};
const flap = (v) => {                       // sailcloth filling
  const x = samples(1.1);
  const R = rng(960 + v);
  for (let i = 0; i < 6; i++) burst(x, i * 0.13 + R.range(0, 0.04), 0.09, R.range(260, 800), { q: 0.7, amp: R.range(0.3, 1), decay: 0.025, seed: 961 + i });
  return mono(x);
};
const splash = (v) => {
  const R = rng(970 + v);
  const x = samples(1.6);
  burst(x, 0, 0.6, (u) => 2400 - 1500 * u, { q: 0.6, attack: 0.015, release: 0.3, decay: 0.16, seed: 971 + v });
  burst(x, 0, 0.18, 230, { q: 0.9, amp: 1.2, decay: 0.05, seed: 972 + v });
  for (let i = 0; i < 40; i++) {
    const f = R.range(500, 2400);
    tone(x, R.range(0.1, 1.3), R.range(0.012, 0.035), (u) => f * (1 + 0.6 * u), { amp: R.range(0.03, 0.2), attack: 0.002, release: 0.01 });
  }
  return mono(x);
};
const crack = (v) => {                      // the glacier shifting
  const R = rng(980 + v);
  const x = samples(3.6);
  for (let i = 0; i < 5; i++) burst(x, i === 0 ? 0 : R.range(0.02, 0.6), 0.09, R.range(500, 2600), { q: 0.6, amp: i === 0 ? 1 : R.range(0.2, 0.7), decay: 0.014, attack: 0.0005, seed: 981 + i + v });
  tone(x, 0.03, 2.4, (u) => 52 - 18 * u, { amp: 0.9, harm: [1, 0.35], rough: 0.2, noise: 0.2, attack: 0.04, release: 1.2, decay: 0.8, seed: 986 + v });
  burst(x, 0.1, 3.0, (u) => 420 - 300 * u, { q: 0.7, amp: 0.8, attack: 0.1, release: 1.4, decay: 0.9, seed: 987 + v });
  return mono(x);
};
const creak = (v) => {                      // timber and rope under strain
  const x = samples(1.3);
  tone(x, 0, 0.95, (u) => 150 + v * 22 + 90 * u, { harm: [0.2, 0.5, 1, 0.8, 0.6, 0.45, 0.3], am: 0.95, amRate: 38, rough: 0.07, attack: 0.1, release: 0.3, seed: 990 + v });
  return mono(x);
};

// ---- the big ones ---------------------------------------------------------------------
// one eruption: the thump as the dome bursts, a roaring column, then the water coming down
const geyser = () => {
  const dur = 6.2;
  const out = [0, 1].map((c) => {
    const x = samples(dur);
    tone(x, 0, 0.7, (u) => 78 - 44 * u, { amp: 1.0, harm: [1, 0.25], attack: 0.012, release: 0.3, decay: 0.2 });
    burst(x, 0, 0.5, 190, { q: 0.8, amp: 1.5, attack: 0.008, decay: 0.12, seed: 1000 + c });
    const w = white(1010 + c), p = pink(1012 + c), turb = white(1014 + c);
    const a = new SVF(), b = new SVF(), t1 = new SVF();
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      const jet = smooth(0, 0.28, t) * (1 - smooth(1.9, 3.1, t));
      const cut = 500 + 4600 * smooth(0, 0.45, t) * (1 - 0.6 * smooth(1.8, 3.6, t));
      const k = 1 + 7 * t1.run(turb(), 16, 0.7).lp;
      x[i] += a.run(p(), cut, 0.6).lp * jet * 1.7 * k + b.run(w(), 3800, 0.8).bp * jet * 0.22 * k;
    }
    // falling water slapping back onto the sinter
    const R = rng(1020 + c);
    for (let i = 0; i < 520; i++) {
      const t = 1.1 + Math.pow(R(), 0.8) * 4.6;
      const g = smooth(1.0, 2.4, t) * (1 - smooth(3.4, 5.8, t)) * R.range(0.04, 0.32);
      burst(x, t, R.range(0.008, 0.045), R.range(500, 4200), { q: 0.9, amp: g, decay: 0.012, attack: 0.001, seed: 1030 + i + c * 600 });
    }
    return x;
  });
  return setPeak(out, 0.92);
};
// a cut face passing under the camera: a clean low blade, felt more than heard. The attack
// is on the very first samples so it lands on its frame
const slice = (v) => {
  const dur = 1.5;
  const out = [0, 1].map((c) => {
    const x = samples(dur);
    let ph = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      const f = 36 + 74 * Math.exp(-t / 0.085);
      ph += f / SR;
      const e = Math.min(1, t / 0.003) * (0.72 * Math.exp(-t / 0.2) + 0.28 * Math.exp(-t / 0.55)) * Math.min(1, (dur - t) / 0.25);
      x[i] = (Math.sin(TAU * ph) + 0.22 * Math.sin(TAU * ph * 2) * Math.exp(-t / 0.09)) * e;
    }
    // the edge itself: a very short bright tick and a thin falling shear of air
    burst(x, 0, 0.018, 5200, { q: 0.9, amp: 0.2, attack: 0.0008, decay: 0.004, seed: 1100 + c + v });
    burst(x, 0.002, 0.34, (u) => 2600 * Math.pow(0.12, u), { q: 2.6, amp: 0.13, attack: 0.004, decay: 0.085, seed: 1110 + c + v });
    burst(x, 0, 0.12, 150, { q: 0.8, amp: 0.7, attack: 0.002, decay: 0.03, seed: 1120 + c + v });
    return x;
  });
  return setPeak(out, 0.95);
};
// the opening breath: a deep soft bloom with a high shimmer rising out of it
const bloom = () => {
  const dur = 6;
  const out = [0, 1].map((c) => {
    const x = samples(dur);
    tone(x, 0, 4.5, (u) => 36.7 + 18 * Math.exp(-u * 14), { amp: 0.9, harm: [1, 0.3, 0.08], attack: 0.035, release: 1.6, decay: 1.4 });
    burst(x, 0, 2.5, (u) => 300 + 2600 * smooth(0, 0.5, u), { q: 0.7, amp: 0.32, attack: 0.6, release: 1.2, seed: 1200 + c });
    for (const [f, g, at] of [[587.3, 0.1, 0.05], [880, 0.08, 0.2], [1174.7, 0.06, 0.38], [1480, 0.045, 0.55], [1760, 0.035, 0.75]]) tone(x, at, 4.2, f * (1 + (c ? 0.0018 : -0.0018)), { amp: g, attack: 0.7, release: 2.0, vib: 0.002, vibRate: 3 + c });
    return x;
  });
  return setPeak(out, 0.9);
};

export const CALLS = {
  uguisu, crow, raven, hoopoe, sparrow, gull, tern, puffin, toucan, parrot, bellbird, warbler, magpie, kookaburra, cockatoo, hawk, peacock, koel, fisheagle, dove, egret, hornbill, kite, wings,
  bleat, donkey, camel, horse, cow, monkey, elephantRumble, trumpet, hippo, gnu, lion,
  bonsho, brassbell, templeBells, chime, churchBell, cowbell, bikebell, ferryHorn, carHorn, tuktuk, stationChime, crossing, woodknock, windmill, flap, splash, crack, creak,
  geyser, slice, bloom,
};
