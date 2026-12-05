// ───────────────────────────────────────────────────────────────────────────
// One looping stereo soundscape per age, built from what is actually in that
// slab, plus the high air heard from out beyond the spiral.
// ───────────────────────────────────────────────────────────────────────────
import {
  SR, TAU, rng, sec, stereo, pink, filt, filtLoop, swept, wander, gainBy, put, putPan,
  level, ad, swellEnv, osc, burst, struck, voiced, chirp, babble, scatter, noiseBed, addStereo, zeros, sum,
} from './dsp.js';

const L = (s) => sec(s);

// moving air: pink noise through a wandering band, breathing in gusts
function wind(n, r, { f = 420, range = 260, q = 0.9, gust = 0.18, depth = 0.75, rate = 0.22, g = 1 } = {}) {
  const out = noiseBed(n, r, 'pink', (x, ch) => {
    const m = wander(x.length, rate, r, -1, 1), a = wander(x.length, gust, r, 1 - depth, 1);
    swept(x, 'bp', (i) => f + range * m(i), q);
    gainBy(x, a);
  });
  for (const c of out) for (let i = 0; i < c.length; i++) c[i] *= g;
  return out;
}

function hissBed(n, r, f, g, rate = 0.3, depth = 0.5) {
  return noiseBed(n, r, 'white', (x) => {
    filt(x, 'hp', f, 0.7);
    const a = wander(x.length, rate, r, 1 - depth, 1);
    gainBy(x, (i) => a(i) * g);
  });
}

function rumble(n, r, f, g, rate = 0.4, depth = 0.6) {
  return noiseBed(n, r, 'brown', (x) => {
    filt(x, 'lp', f, 0.8);
    filt(x, 'hp', 24, 0.7);
    const a = wander(x.length, rate, r, 1 - depth, 1);
    gainBy(x, (i) => a(i) * g);
  });
}

// water running over stones: a bubbling band of noise and little rising blips
function trickle(n, r, g = 1, blips = 18) {
  const out = noiseBed(n, r, 'pink', (x) => {
    const a = wander(x.length, 11, r, 0.45, 1), m = wander(x.length, 5, r, -1, 1);
    swept(x, 'bp', (i) => 1500 + 700 * m(i), 0.9);
    gainBy(x, (i) => a(i) * g * 0.7);
  });
  scatter(out, r, Math.round((blips * n) / SR), () => {
    const f = r.range(500, 1500), d = r.range(0.015, 0.05);
    const x = osc(d, (t) => f * (1 + (t / d) * 0.8));
    return ad(x, 0.004, d / 3);
  }, { g: [0.02 * g, 0.09 * g], even: false });
  return out;
}

function birds(out, r, perSec, species, g = [0.05, 0.14]) {
  const n = out[0].length;
  const kinds = Array.from({ length: species }, () => ({ base: r.range(2100, 5200), notes: r.int(2, 7), spread: r.range(0.1, 0.45), pan: r.range(-0.9, 0.9), far: r.range(0.35, 1) }));
  for (let k = 0; k < Math.round((perSec * n) / SR); k++) {
    const s = r.pick(kinds);
    putPan(out, chirp(r, s.base, Math.max(2, s.notes + r.int(-1, 1)), s.spread), r() * n, r.range(g[0], g[1]) * s.far, s.pan + r.range(-0.1, 0.1));
  }
  return out;
}

// cicadas and crickets: a high tone chopped by a pulse train
function insects(n, r, count, g) {
  const out = stereo(n);
  for (let k = 0; k < count; k++) {
    const f = r.range(3900, 7200), pulse = r.range(28, 68), pan = r.range(-1, 1);
    const swell = wander(n, r.range(0.12, 0.4), r, -0.7, 1);
    // whole cycles over the loop, so the join is silent
    const fc = Math.round((f * n) / SR) / n, pc = Math.round((pulse * n) / SR) / n;
    const x = zeros(n);
    for (let i = 0; i < n; i++) {
      const p = 0.5 - 0.5 * Math.cos(TAU * pc * i);
      x[i] = Math.sin(TAU * fc * i) * p * p * p * Math.max(0, swell(i));
    }
    putPan(out, x, 0, g * r.range(0.5, 1), pan);
  }
  return out;
}

const roar = (r, d, f0, g = 1) => {
  const x = voiced(r, d, (u) => f0 * (1.25 - 0.5 * u + 0.18 * Math.sin(u * 7)), f0 * 4.2, f0 * 9, { rough: 0.5, breath: 0.35, a: d * 0.22 });
  filt(x, 'lp', 1400, 0.7);
  for (let i = 0; i < x.length; i++) x[i] *= g;
  return x;
};

const clop = (r, f = 1100) => sum([burst(r, 0.07, 'bp', f * r.range(0.85, 1.2), 3, 0.001, 0.012), 1], [struck(r, r.range(170, 240), [[1, 0.35]], 0.016), 0.6]);

// a horse walking past: two-beat pairs on the road
function walkingHorse(r, secs, f, beat = 0.27) {
  const x = zeros(L(secs));
  for (let t = 0, k = 0; t < secs - 0.1; k++) {
    const env = Math.sin((Math.PI * t) / secs);
    put(x, clop(r, f), L(t), env * (k % 4 === 0 ? 1 : 0.75), false);
    t += k % 2 ? beat * 1.25 : beat * 0.75;
  }
  return x;
}

// ── 0: out beyond the spiral ──────────────────────────────────────────────
function overview(r) {
  const n = L(16);
  const out = wind(n, r, { f: 330, range: 190, q: 0.8, depth: 0.55, gust: 0.14 });
  addStereo(out, wind(n, r, { f: 900, range: 420, q: 1.6, depth: 0.8, gust: 0.2 }), 0.28);
  addStereo(out, rumble(n, r, 120, 0.2), 1);
  addStereo(out, hissBed(n, r, 5200, 0.012), 1);
  return level(out, 0.11);
}

// ── 66,000,000 BC ─────────────────────────────────────────────────────────
function cretaceous(r) {
  const n = L(17);
  const out = rumble(n, r, 90, 0.5, 0.6, 0.7);
  addStereo(out, wind(n, r, { f: 520, range: 200, depth: 0.6 }), 0.42);
  addStereo(out, insects(n, r, 11, 0.05), 1);
  // frogs: short pulsed croaks
  scatter(out, r, 16, () => {
    const f = r.range(170, 420), pulses = r.int(3, 8);
    const x = zeros(L(pulses * 0.045 + 0.05));
    for (let k = 0; k < pulses; k++) put(x, ad(voiced(r, 0.04, f, f * 2.6, f * 5, { a: 0.003, breath: 0.1 }), 0.004, 0.012), L(k * 0.045), 1, false);
    return x;
  }, { g: [0.06, 0.2], even: false });
  // far animals calling across the forest
  scatter(out, r, 5, () => roar(r, r.range(1.2, 2.4), r.range(70, 130)), { g: [0.12, 0.3] });
  scatter(out, r, 4, () => voiced(r, r.range(0.35, 0.7), (u) => 900 + 500 * Math.sin(u * 3.4), 1900, 3400, { rough: 0.35, breath: 0.2 }), { g: [0.03, 0.09] });
  return level(out, 0.12);
}

// ── 20,000 BC ─────────────────────────────────────────────────────────────
function iceAge(r) {
  const n = L(18);
  const out = wind(n, r, { f: 430, range: 240, q: 3.2, depth: 0.82, gust: 0.22, rate: 0.3 });
  addStereo(out, wind(n, r, { f: 980, range: 380, q: 7, depth: 0.95, gust: 0.17, rate: 0.35 }), 0.4);
  addStereo(out, wind(n, r, { f: 220, range: 80, q: 0.8, depth: 0.5 }), 0.9);
  addStereo(out, hissBed(n, r, 4200, 0.03, 0.5, 0.85), 1);
  // the ice working: sharp cracks and a long groan
  scatter(out, r, 7, () => struck(r, r.range(900, 2400), [[1, 0.5], [1.7, 0.4], [2.9, 0.3]], r.range(0.012, 0.05)), { g: [0.08, 0.22], even: false });
  scatter(out, r, 2, () => swellEnv(filt(osc(1.6, (t) => 74 - t * 14, 'saw'), 'lp', 260, 2), 0.7), { g: [0.1, 0.18] });
  return level(out, 0.115);
}

// ── 2500 BC ───────────────────────────────────────────────────────────────
function bronze(r) {
  const n = L(17);
  const out = babble(n, r, 20, { far: 0.65 });
  for (const c of out) { for (let i = 0; i < c.length; i++) c[i] *= 0.55; filtLoop(c, 'lp', 3200, 0.7); }
  addStereo(out, wind(n, r, { f: 480, range: 160, depth: 0.5 }), 0.22);
  addStereo(out, trickle(n, r, 0.12, 8), 1);
  // pots set down, wood knocked, copper tapped
  scatter(out, r, 22, () => struck(r, r.range(700, 1900), [[1, 0.6], [2.31, 0.25], [3.9, 0.12]], r.range(0.02, 0.09)), { g: [0.04, 0.14], even: false });
  scatter(out, r, 18, () => struck(r, r.range(150, 330), [[1, 0.7], [2.7, 0.3]], 0.028), { g: [0.08, 0.2], even: false });
  // goats and a sheep
  scatter(out, r, 5, () => voiced(r, r.range(0.4, 0.8), r.range(330, 520), 950, 2300, { vib: 0.06, vibRate: 9, breath: 0.1 }), { g: [0.1, 0.22] });
  birds(out, r, 0.9, 4, [0.03, 0.09]);
  return level(out, 0.105);
}

// ── AD 100 ────────────────────────────────────────────────────────────────
function rome(r) {
  const n = L(19);
  const out = babble(n, r, 30, { far: 0.7, pause: 0.3 });
  for (const c of out) { for (let i = 0; i < c.length; i++) c[i] *= 0.5; filtLoop(c, 'lp', 2800, 0.7); }
  // the far crowd in the bowl, rising and falling
  const crowd = noiseBed(n, r, 'pink', (x) => {
    const a = wander(x.length, 0.45, r, 0.25, 1), m = wander(x.length, 0.5, r, -90, 120);
    swept(x, 'bp', (i) => 620 + m(i), 1.4);
    gainBy(x, a);
  });
  addStereo(out, crowd, 0.62);
  addStereo(out, trickle(n, r, 0.18, 10), 1);
  addStereo(out, insects(n, r, 3, 0.014), 1);
  // iron tyres on paving, and a creaking axle
  addStereo(out, noiseBed(n, r, 'brown', (x) => { filt(x, 'bp', 190, 0.9); const a = wander(x.length, 1.8, r, 0.1, 1); gainBy(x, (i) => a(i) * 0.35); }), 1);
  scatter(out, r, 6, () => swellEnv(filt(osc(0.5, (t) => 380 + 130 * Math.sin(t * 17), 'saw'), 'bp', 1100, 4), 0.2), { g: [0.04, 0.09] });
  // the legion's tread, in step
  const march = zeros(n);
  const steps = Math.round(n / SR / 0.55);
  for (let k = 0; k < steps; k++) put(march, sum([burst(r, 0.13, 'lp', 520, 0.8, 0.008, 0.03), 1], [burst(r, 0.08, 'bp', 2600, 2, 0.004, 0.018), 0.25]), (k * n) / steps, 0.35);
  putPan(out, march, 0, 0.5, -0.4);
  birds(out, r, 0.5, 3, [0.02, 0.07]);
  return level(out, 0.11);
}

// ── 1350 ──────────────────────────────────────────────────────────────────
function medieval(r) {
  const n = L(18);
  const out = babble(n, r, 13, { far: 0.7 });
  for (const c of out) { for (let i = 0; i < c.length; i++) c[i] *= 0.45; filtLoop(c, 'lp', 3000, 0.7); }
  addStereo(out, wind(n, r, { f: 430, range: 180, depth: 0.55 }), 0.3);
  // a smith somewhere: three on the anvil, then a pause
  const anvil = () => struck(r, 1240, [[1, 0.5], [2.32, 0.35, 0.7], [4.25, 0.22, 0.45], [6.63, 0.12, 0.3]], 0.19, 0.8);
  for (let g = 0; g < 3; g++) {
    const at = ((g + 0.25) / 3) * n;
    for (let k = 0; k < 3; k++) putPan(out, anvil(), at + L(k * 0.46), 0.1 - k * 0.012, 0.45);
  }
  // the cathedral's bell, far off
  const bell = () => struck(r, 196, [[0.5, 0.6, 1.6], [1, 0.8], [1.19, 0.5, 0.8], [1.5, 0.3, 0.6], [2, 0.5, 0.5], [2.74, 0.2, 0.35]], 1.3, 5);
  putPan(out, bell(), L(2.1), 0.09, -0.35);
  putPan(out, bell(), L(11.4), 0.08, -0.35);
  for (let k = 0; k < 3; k++) putPan(out, walkingHorse(r, 3.6, 1000), r() * n, 0.13, r.range(-0.7, 0.7));
  // geese and pigs
  scatter(out, r, 5, () => voiced(r, 0.22, r.range(430, 560), 1300, 2600, { rough: 0.4, breath: 0.18 }), { g: [0.07, 0.16] });
  scatter(out, r, 4, () => voiced(r, 0.3, r.range(90, 140), 520, 1100, { rough: 0.9, breath: 0.4 }), { g: [0.08, 0.15] });
  addStereo(out, trickle(n, r, 0.1, 6), 1);
  birds(out, r, 1.1, 5, [0.03, 0.1]);
  return level(out, 0.1);
}

// ── 1890 ──────────────────────────────────────────────────────────────────
function steam(r) {
  const n = L(16);
  const out = rumble(n, r, 150, 0.65, 1.2, 0.35);
  // looms and line shafting: a fast clatter in strict time
  const beats = 48;
  const clack = [0, 1, 2, 3].map(() => sum([burst(r, 0.05, 'bp', r.range(1500, 2600), 3, 0.001, 0.008), 1], [struck(r, r.range(240, 420), [[1, 0.5], [2.8, 0.3]], 0.018), 0.6]));
  for (let k = 0; k < beats; k++) {
    putPan(out, clack[k % 2], (k / beats) * n, 0.11, -0.45);
    putPan(out, clack[2 + (k % 2)], ((k + 0.47) / beats) * n, 0.07, -0.25);
  }
  // valves blowing off
  scatter(out, r, 6, () => swellEnv(filt(filt(pink(L(r.range(0.8, 1.8)), r), 'hp', 1600, 0.7), 'lp', 7800, 0.7), 0.08), { g: [0.18, 0.5] });
  // gas lamps whispering
  addStereo(out, hissBed(n, r, 6000, 0.022, 4, 0.35), 1);
  for (let k = 0; k < 5; k++) putPan(out, walkingHorse(r, 3.0, 1450, 0.22), ((k + r()) / 5) * n, 0.17, r.range(-0.8, 0.8));
  scatter(out, r, 3, () => struck(r, 1480, [[1, 0.6], [2.4, 0.3]], 0.14), { g: [0.04, 0.08] });
  const town = babble(n, r, 7, { far: 0.7 });
  for (const c of town) filtLoop(c, 'lp', 2400, 0.7);
  addStereo(out, town, 0.3);
  addStereo(out, trickle(n, r, 0.12, 6), 1);
  return level(out, 0.11);
}

// ── 2025 ──────────────────────────────────────────────────────────────────
function now(r) {
  const n = L(19);
  const out = rumble(n, r, 230, 0.8, 0.5, 0.35);
  addStereo(out, wind(n, r, { f: 820, range: 190, q: 0.7, depth: 0.3 }), 0.4);
  // passing cars, each sweeping across
  for (let k = 0; k < 13; k++) {
    const d = r.range(1.6, 3.4);
    const x = pink(L(d), r);
    const f = r.range(500, 1200);
    swept(x, 'bp', (i) => f * (1.35 - (0.7 * i) / x.length), 0.9);
    swellEnv(x, d * 0.48);
    const at = ((k + r()) / 13) * n, dir = r.sign(), g = r.range(0.14, 0.42);
    for (let i = 0; i < x.length; i++) {
      const th = ((dir * (i / x.length - 0.5) * 1.7 + 1) * Math.PI) / 4;
      const j = (Math.round(at) + i) % n;
      out[0][j] += x[i] * g * Math.cos(th);
      out[1][j] += x[i] * g * Math.sin(th);
    }
  }
  const horn = (d) => swellEnv(filt(sum([osc(d, 392, 'square'), 0.5], [osc(d, 494, 'square'), 0.4]), 'lp', 1700, 0.8), 0.02);
  scatter(out, r, 3, () => horn(r.range(0.2, 0.45)), { g: [0.035, 0.08] });
  // a siren a long way off, and a crossing signal
  const siren = swellEnv(osc(4, (t) => 860 + 260 * Math.sin(TAU * 0.55 * t)), 2);
  putPan(out, siren, L(9), 0.018, 0.6);
  for (let k = 0; k < 9; k++) putPan(out, ad(osc(0.07, 1980), 0.004, 0.03), L(4.2 + k * 0.17), 0.04, -0.55);
  const street = babble(n, r, 10, { far: 0.75 });
  for (const c of street) filtLoop(c, 'lp', 2600, 0.7);
  addStereo(out, street, 0.2);
  addStereo(out, hissBed(n, r, 3800, 0.012), 1);
  return level(out, 0.115);
}

// ── 2200 ──────────────────────────────────────────────────────────────────
// a tone that closes on itself over a loop of n samples
const loopTone = (n, f, g, phase = 0) => {
  const c = Math.round((f * n) / SR) / n;
  const x = zeros(n);
  for (let i = 0; i < n; i++) x[i] = Math.sin(TAU * c * i + phase) * g;
  return x;
};

function near(r) {
  const n = L(18);
  const out = stereo(n);
  // the city's power: soft chords of hum, slowly beating
  for (const [f, g] of [[98, 0.11], [147, 0.07], [196.4, 0.055], [294.3, 0.03], [392.7, 0.014]]) {
    put(out[0], loopTone(n, f, g), 0);
    put(out[1], loopTone(n, f + 0.22, g, 1.7), 0);
    put(out[0], loopTone(n, f + 0.33, g * 0.5, 0.4), 0);
    put(out[1], loopTone(n, f - 0.17, g * 0.5, 2.9), 0);
  }
  addStereo(out, wind(n, r, { f: 640, range: 220, depth: 0.5 }), 0.3);
  // silent-running pods: a soft pure whoosh
  scatter(out, r, 8, () => {
    const d = r.range(1.2, 2.4), x = pink(L(d), r), f = r.range(900, 1900);
    swept(x, 'bp', (i) => f * (0.6 + 0.9 * Math.sin((Math.PI * i) / x.length)), 5);
    return swellEnv(x, d * 0.5);
  }, { g: [0.2, 0.5] });
  const chime = () => {
    const base = [587.3, 698.5, 880, 1046.5][r.int(0, 3)];
    const x = zeros(L(1.6));
    for (let k = 0; k < 3; k++) put(x, struck(r, base * [1, 1.25, 1.5][k], [[1, 0.8], [2, 0.15, 0.5]], 0.22, 1.0), L(k * 0.11), 1, false);
    return x;
  };
  scatter(out, r, 4, chime, { g: [0.04, 0.08] });
  addStereo(out, trickle(n, r, 0.14, 9), 1);
  birds(out, r, 0.8, 4, [0.03, 0.08]);
  return level(out, 0.1);
}

// ── 4000 ──────────────────────────────────────────────────────────────────
// a cloud of tiny tuned grains: machines too small to hear singly
function grains(n, r, count, lo, hi, g) {
  const out = stereo(n);
  const scale = [0, 2, 5, 7, 9];
  for (let k = 0; k < count; k++) {
    const oct = r.int(0, 2);
    let f = lo * Math.pow(2, oct + r.pick(scale) / 12);
    if (f > hi) f /= 2;
    const d = r.range(0.03, 0.16);
    const x = osc(d, f);
    for (let i = 0; i < x.length; i++) x[i] *= Math.sin((Math.PI * i) / x.length) ** 2;
    putPan(out, x, r() * n, g * r.range(0.3, 1), r.range(-1, 1));
  }
  return out;
}

function far(r) {
  const n = L(19);
  const out = stereo(n);
  for (const [f, g] of [[55, 0.2], [82.4, 0.13], [110, 0.08], [164.8, 0.045], [220, 0.02]]) {
    put(out[0], loopTone(n, f, g), 0);
    put(out[1], loopTone(n, f + 0.16, g, 2.1), 0);
    put(out[0], loopTone(n, f + 0.27, g * 0.55, 1), 0);
    put(out[1], loopTone(n, f - 0.11, g * 0.55, 3.3), 0);
  }
  // the mountain breathing
  addStereo(out, noiseBed(n, r, 'pink', (x) => {
    const m = wander(x.length, 0.16, r, 0, 1);
    swept(x, 'bp', (i) => 280 + 700 * m(i), 3.5);
    gainBy(x, (i) => 0.25 + 0.75 * m(i));
  }), 0.55);
  addStereo(out, grains(n, r, 1500, 1760, 7400, 0.016), 1);
  addStereo(out, trickle(n, r, 0.16, 8), 1);
  const gong = () => struck(r, 146.8, [[1, 0.8], [2.01, 0.4], [3.98, 0.18], [5.4, 0.1]], 1.4, 5);
  scatter(out, r, 2, gong, { g: [0.06, 0.09], pan: 0.5 });
  return level(out, 0.105);
}

// ── 10,000 ────────────────────────────────────────────────────────────────
function deep(r) {
  const n = L(19);
  const out = wind(n, r, { f: 520, range: 200, depth: 0.7, gust: 0.2, g: 0.55 });
  // leaves
  addStereo(out, noiseBed(n, r, 'white', (x) => {
    filt(x, 'hp', 2600, 0.7);
    filt(x, 'lp', 7000, 0.7);
    const a = wander(x.length, 0.35, r, 0.15, 1), f = wander(x.length, 7, r, 0.55, 1);
    gainBy(x, (i) => a(i) * f(i) * 0.075);
  }), 1);
  addStereo(out, trickle(n, r, 0.26, 16), 1);
  addStereo(out, insects(n, r, 4, 0.016), 1);
  birds(out, r, 3.4, 9, [0.05, 0.17]);
  // a woodpecker, and an owl once
  const peck = zeros(L(0.9));
  for (let k = 0; k < 11; k++) put(peck, struck(r, 820, [[1, 0.7], [2.2, 0.3]], 0.012), L(k * 0.062), 1 - k * 0.05, false);
  putPan(out, peck, L(5.3), 0.09, 0.55);
  const hoo = (d) => swellEnv(osc(d, 342), d * 0.3);
  putPan(out, hoo(0.45), L(13.0), 0.07, -0.6);
  putPan(out, hoo(0.8), L(13.7), 0.09, -0.6);
  return level(out, 0.1);
}

// index 0 = overview, 1..10 = the ten ages
export const BED_BUILDERS = [overview, cretaceous, iceAge, bronze, rome, medieval, steam, now, near, far, deep];
export const buildBed = (k) => BED_BUILDERS[k](rng(52000 + k * 977));
export { wind, rumble, trickle, grains, insects, walkingHorse, clop, roar, loopTone, hissBed };
