// ───────────────────────────────────────────────────────────────────────────
// The things that make a noise where you can see them (mono loops, placed and
// panned by the camera), and the single events: hits, calls and the year swells.
// ───────────────────────────────────────────────────────────────────────────
import {
  SR, TAU, rng, sec, zeros, stereo, white, pink, brown, filt, filtLoop, swept, wander, gainBy,
  put, putPan, level, peak, loopify, ad, swellEnv, osc, burst, struck, voiced, babble, sum, midi, chirp,
} from './dsp.js';
import { clop, roar, grains, loopTone } from './beds.js';

const L = sec;
const FADE = L(0.5);
// level a loop, then round off the spikes so clicks and knocks never bite
const mono = (x, target) => {
  const y = level([x], target)[0];
  for (let i = 0; i < y.length; i++) {
    const a = Math.abs(y[i]);
    if (a > 0.26) y[i] = Math.sign(y[i]) * (0.26 + 0.18 * Math.tanh((a - 0.26) / 0.18));
  }
  return y;
};
const mixdown = ([a, b]) => a.map((v, i) => (v + b[i]) * 0.5);

// a looped noise texture
function texture(r, secs, kind, shape) {
  const x = (kind === 'pink' ? pink : kind === 'brown' ? brown : white)(L(secs) + FADE, r);
  shape(x);
  return loopify(x, FADE);
}

// sparse events over a loop
function sprinkle(x, r, count, make, lo = 0.4, hi = 1) {
  for (let k = 0; k < count; k++) put(x, make(k), ((k + r.range(0.05, 0.95)) / count) * x.length, r.range(lo, hi));
  return x;
}

const crackle = (r) => burst(r, 0.025, 'hp', r.range(1500, 4200), 0.8, 0.0005, r.range(0.002, 0.007));
const anvil = (r) => struck(r, 1180, [[1, 0.6], [2.32, 0.4, 0.7], [4.25, 0.26, 0.45], [6.63, 0.14, 0.3]], 0.22, 0.9);
const churchBell = (r, f) => struck(r, f, [[0.5, 0.6, 1.5], [1, 0.85], [1.19, 0.55, 0.8], [1.5, 0.32, 0.6], [2, 0.55, 0.5], [2.74, 0.24, 0.35], [4.07, 0.12, 0.2]], 1.35, 5.2);

// ── loops ─────────────────────────────────────────────────────────────────
export const LOOPS = {
  // the long fall off the edge of a slab
  fall: (r) => {
    const x = texture(r, 8, 'pink', (v) => {
      filt(v, 'lp', 4200, 0.7);
      const a = wander(v.length, 3, r, 0.7, 1);
      gainBy(v, a);
    });
    const low = texture(r, 8, 'brown', (v) => filt(v, 'lp', 260, 0.7));
    return mono(sum([x, 1], [low, 0.7]), 0.16);
  },
  fire: (r) => {
    const x = texture(r, 7, 'brown', (v) => {
      filt(v, 'lp', 420, 0.8);
      const a = wander(v.length, 7, r, 0.25, 1);
      gainBy(v, (i) => a(i) * 0.42);
    });
    sprinkle(x, r, 95, () => crackle(r), 0.06, 0.34);
    sprinkle(x, r, 7, () => burst(r, 0.07, 'bp', r.range(600, 1400), 2, 0.001, 0.018), 0.16, 0.36);
    return mono(x, 0.09);
  },
  lava: (r) => {
    const x = texture(r, 9, 'brown', (v) => {
      filt(v, 'lp', 150, 0.8);
      const a = wander(v.length, 1.6, r, 0.4, 1);
      gainBy(v, a);
    });
    sprinkle(x, r, 60, () => {
      const f = r.range(55, 190), d = r.range(0.07, 0.24);
      return ad(osc(d, (t) => f * (1 + 1.7 * (t / d) ** 2)), 0.01, d / 2.5);
    }, 0.12, 0.55);
    const hiss = texture(r, 9, 'white', (v) => { filt(v, 'hp', 3000, 0.7); const a = wander(v.length, 2.4, r, 0.05, 1); gainBy(v, (i) => a(i) * 0.05); });
    return mono(sum([x, 1], [hiss, 1]), 0.13);
  },
  volcano: (r) => {
    const x = texture(r, 11, 'brown', (v) => {
      filt(v, 'lp', 95, 0.9);
      const a = wander(v.length, 0.9, r, 0.45, 1);
      gainBy(v, a);
    });
    sprinkle(x, r, 4, () => ad(filt(brown(L(1.7), r), 'lp', 180, 0.8), 0.012, 0.36), 0.7, 1.2);
    sprinkle(x, r, 30, () => burst(r, 0.06, 'bp', r.range(250, 900), 1.4, 0.001, 0.015), 0.05, 0.2);
    return mono(x, 0.16);
  },
  // grunts and tearing at a carcass, and the flies over it
  carcass: (r) => {
    const x = zeros(L(8));
    for (let k = 0; k < 3; k++) {
      const f = 190 + k * 37;
      const fly = filtLoop(osc(8, (t) => f + 22 * Math.sin(TAU * (t * (1 + k) / 8) * 3), 'saw'), 'bp', 900, 1.5);
      const a = wander(x.length, 1.2, r, 0, 1);
      gainBy(fly, (i) => a(i) * 0.09);
      put(x, fly, 0);
    }
    sprinkle(x, r, 7, () => voiced(r, r.range(0.25, 0.7), r.range(75, 130), 480, 1150, { rough: 0.8, breath: 0.3 }), 0.25, 0.7);
    sprinkle(x, r, 16, () => burst(r, 0.09, 'bp', r.range(500, 1500), 1.2, 0.004, 0.022), 0.1, 0.35);
    return mono(x, 0.07);
  },
  // sauropods and the horned herd: long low calls
  herd: (r) => {
    const x = texture(r, 10, 'brown', (v) => { filt(v, 'lp', 130, 0.8); gainBy(v, () => 0.12); });
    sprinkle(x, r, 5, () => {
      const f = r.range(62, 118), d = r.range(0.9, 2.0);
      return voiced(r, d, (u) => f * (1 + 0.22 * Math.sin(u * Math.PI)), 300, 720, { vib: 0.02, rough: 0.15, a: d * 0.25 });
    }, 0.35, 0.8);
    sprinkle(x, r, 14, () => ad(filt(brown(L(0.3), r), 'lp', 140, 0.8), 0.01, 0.07), 0.25, 0.6);
    return mono(x, 0.085);
  },
  // mammoths: rumbling and soft feet in the snow
  mammoth: (r) => {
    const x = zeros(L(9));
    sprinkle(x, r, 4, () => {
      const f = r.range(38, 62), d = r.range(1.1, 1.9);
      return voiced(r, d, f, 180, 420, { rough: 0.3, a: d * 0.3, breath: 0.2 });
    }, 0.45, 0.9);
    sprinkle(x, r, 22, () => burst(r, 0.14, 'lp', r.range(500, 1100), 0.7, 0.02, 0.035), 0.12, 0.3);
    sprinkle(x, r, 2, () => burst(r, 0.7, 'bp', 800, 1.1, 0.12, 0.18), 0.12, 0.25);
    return mono(x, 0.075);
  },
  market: (r) => {
    const x = mixdown(babble(L(10), r, 18, { far: 0.35, pause: 0.35 }));
    sprinkle(x, r, 20, () => struck(r, r.range(800, 2100), [[1, 0.6], [2.31, 0.25]], r.range(0.015, 0.07)), 0.05, 0.2);
    sprinkle(x, r, 8, () => struck(r, r.range(170, 340), [[1, 0.7], [2.7, 0.3]], 0.03), 0.15, 0.4);
    sprinkle(x, r, 2, () => voiced(r, r.range(0.4, 0.7), r.range(340, 480), 950, 2300, { vib: 0.06, vibRate: 9 }), 0.25, 0.45);
    return mono(x, 0.085);
  },
  // an amphitheatre: thousands, in waves
  arena: (r) => {
    const x = mixdown(babble(L(10), r, 34, { lo: 120, hi: 320, pause: 0.15, far: 0.4 }));
    for (const [f, g] of [[520, 1], [880, 0.65], [1500, 0.3]]) {
      const v = texture(r, 10, 'pink', (y) => {
        const m = wander(y.length, 0.7, r, -0.12, 0.14), a = wander(y.length, 0.6, r, 0.2, 1);
        swept(y, 'bp', (i) => f * (1 + m(i)), 2.4);
        gainBy(y, (i) => a(i) * a(i) * g * 0.9);
      });
      put(x, v, 0);
    }
    sprinkle(x, r, 18, () => voiced(r, r.range(0.25, 0.6), (u) => 300 * (1 + 0.4 * Math.sin(u * 3)), 800, 1900, { rough: 0.3, breath: 0.3 }), 0.1, 0.3);
    return mono(x, 0.13);
  },
  smithy: (r) => {
    const x = texture(r, 6, 'pink', (v) => {
      filt(v, 'bp', 340, 0.8);
      // bellows
      gainBy(v, (i) => 0.28 * Math.max(0, Math.sin((TAU * 3 * i) / v.length)) ** 2);
    });
    const hit = anvil(r), tap = anvil(r);
    for (let g = 0; g < 4; g++) {
      put(x, hit, L(g * 1.5 + 0.1), 0.65);
      put(x, tap, L(g * 1.5 + 0.55), 0.3);
      put(x, hit, L(g * 1.5 + 0.8), 0.5);
    }
    return mono(x, 0.075);
  },
  bell: (r) => {
    const x = zeros(L(12));
    for (const at of [0.2, 2.6, 5.0, 7.4]) put(x, churchBell(r, 220), L(at), 0.6);
    return mono(x, 0.09);
  },
  // sails turning: a whoosh and a wooden groan each time one comes round
  windmill: (r) => {
    const x = texture(r, 8, 'pink', (v) => {
      filt(v, 'bp', 480, 0.7);
      gainBy(v, (i) => 0.06 + 0.5 * Math.max(0, Math.sin((TAU * 6 * i) / v.length)) ** 4);
    });
    for (let k = 0; k < 6; k++) put(x, swellEnv(filt(osc(0.4, (t) => 170 + 60 * Math.sin(t * 23), 'saw'), 'bp', 720, 5), 0.15), L((k * 8) / 6 + 0.7), 0.2);
    return mono(x, 0.075);
  },
  waterwheel: (r) => {
    const x = texture(r, 8, 'pink', (v) => {
      filt(v, 'bp', 900, 0.6);
      const a = wander(v.length, 9, r, 0.5, 1);
      gainBy(v, (i) => a(i) * (0.3 + 0.55 * Math.max(0, Math.sin((TAU * 12 * i) / v.length)) ** 2));
    });
    for (let k = 0; k < 12; k++) put(x, struck(r, 120, [[1, 0.6], [2.4, 0.25]], 0.05), L((k * 8) / 12), 0.35);
    return mono(x, 0.085);
  },
  gallop: (r) => {
    const x = zeros(L(4));
    // three-beat strides
    for (let t = 0; t < 4 - 0.01; t += 0.5) for (const [dt, g] of [[0, 1], [0.11, 0.8], [0.2, 0.9]]) {
      put(x, clop(r, 700), L(t + dt), g * 0.8);
      put(x, ad(filt(brown(L(0.12), r), 'lp', 190, 0.8), 0.004, 0.03), L(t + dt), g);
    }
    sprinkle(x, r, 20, () => struck(r, r.range(2200, 4200), [[1, 0.4], [1.9, 0.2]], 0.02), 0.04, 0.14);
    return mono(x, 0.1);
  },
  // a locomotive working hard: four exhaust beats to a turn of the drivers
  train: (r) => {
    const beats = 24, secs = 4;
    const x = texture(r, secs, 'brown', (v) => { filt(v, 'lp', 210, 0.8); gainBy(v, () => 0.45); });
    for (let k = 0; k < beats; k++) {
      const chuff = ad(filt(pink(L(0.15), r), 'bp', k % 4 === 0 ? 620 : 900, 0.9), 0.008, 0.045);
      put(x, chuff, L((k * secs) / beats), k % 4 === 0 ? 2.6 : 1.7);
    }
    for (let k = 0; k < 8; k++) for (const dt of [0, 0.09]) put(x, struck(r, 640, [[1, 0.5], [2.9, 0.3]], 0.016), L((k * secs) / 8 + dt), 0.16);
    const hiss = texture(r, secs, 'white', (v) => { filt(v, 'hp', 3200, 0.7); gainBy(v, () => 0.05); });
    return mono(sum([x, 1], [hiss, 1]), 0.14);
  },
  works: (r) => {
    const x = texture(r, 6, 'brown', (v) => { filt(v, 'lp', 240, 0.8); gainBy(v, () => 0.55); });
    for (let k = 0; k < 18; k++) put(x, sum([burst(r, 0.05, 'bp', 1900, 3, 0.001, 0.009), 1], [struck(r, 310, [[1, 0.6], [2.8, 0.3]], 0.024), 0.8]), L(k / 3), 0.35);
    for (let k = 0; k < 6; k++) put(x, ad(filt(pink(L(0.6), r), 'hp', 1800, 0.7), 0.02, 0.14), L(k + 0.55), 0.45);
    return mono(x, 0.09);
  },
  gaslight: (r) => mono(texture(r, 5, 'white', (v) => {
    filt(v, 'bp', 5600, 1.1);
    const a = wander(v.length, 9, r, 0.65, 1);
    gainBy(v, a);
  }), 0.05),
  traffic: (r) => {
    const x = texture(r, 11, 'brown', (v) => { filt(v, 'lp', 420, 0.8); gainBy(v, () => 0.5); });
    for (let k = 0; k < 9; k++) {
      const d = r.range(1.1, 2.4), y = pink(L(d), r), f = r.range(700, 1700);
      swept(y, 'bp', (i) => f * (1.4 - (0.8 * i) / y.length), 1.0);
      put(x, swellEnv(y, d * 0.45), ((k + r()) / 9) * x.length, r.range(0.6, 1.6));
    }
    put(x, swellEnv(filt(sum([osc(0.3, 415, 'square'), 0.5], [osc(0.3, 523, 'square'), 0.4]), 'lp', 1900, 0.8), 0.015), L(3.4), 0.18);
    return mono(x, 0.12);
  },
  // an open-plan floor: air handling, keys, a phone, low talk
  office: (r) => {
    const secs = 9;
    const x = texture(r, secs, 'pink', (v) => { filt(v, 'lp', 900, 0.7); gainBy(v, () => 0.14); });
    put(x, loopTone(x.length, 120, 0.016), 0);
    put(x, loopTone(x.length, 240, 0.007), 0);
    for (let k = 0; k < 17; k++) {
      let t = r.range(0, secs);
      for (let j = r.int(4, 16); j > 0; j--) {
        put(x, burst(r, 0.018, 'bp', r.range(2400, 4600), 2.5, 0.0005, 0.003), L(t), r.range(0.18, 0.5));
        t += r.range(0.055, 0.16);
      }
    }
    for (const at of [2.2, 2.75]) put(x, ad(sum([osc(0.36, 1240), 0.5], [osc(0.36, 1560), 0.4]).map((v, i) => v * (0.5 + 0.5 * Math.sign(Math.sin((TAU * 21 * i) / SR)))), 0.01, 0.4), L(at), 0.075);
    const talk = mixdown(babble(x.length, r, 5, { pause: 0.55, far: 0.5 }));
    put(x, filtLoop(talk, 'lp', 2200, 0.7), 0, 0.22);
    return mono(x, 0.075);
  },
  stadium: (r) => {
    const x = mixdown(babble(L(8), r, 22, { lo: 120, hi: 300, pause: 0.2, far: 0.4 }));
    const chant = texture(r, 8, 'pink', (v) => {
      filt(v, 'bp', 640, 2.2);
      gainBy(v, (i) => 0.35 + 0.9 * Math.max(0, Math.sin((TAU * 10 * i) / v.length)) ** 2);
    });
    return mono(sum([x, 1], [chant, 1]), 0.11);
  },
  heli: (r) => {
    const x = texture(r, 4, 'pink', (v) => {
      filt(v, 'lp', 800, 0.8);
      gainBy(v, (i) => 0.15 + Math.max(0, Math.sin((TAU * 56 * i) / v.length)) ** 6, 16);
    });
    put(x, loopTone(x.length, 98, 0.07), 0);
    return mono(x, 0.1);
  },
  // nanobots at work: a dry, bright, restless buzz
  swarm: (r) => {
    const x = mixdown(grains(L(7), r, 1400, 2300, 9000, 0.09));
    const buzz = texture(r, 7, 'white', (v) => {
      const m = wander(v.length, 2.2, r, 0, 1), a = wander(v.length, 5, r, 0.2, 1);
      swept(v, 'bp', (i) => 2200 + 2600 * m(i), 6);
      gainBy(v, (i) => a(i) * 0.4);
    });
    put(x, loopTone(x.length, 174.6, 0.04), 0);
    return mono(sum([x, 1], [buzz, 1]), 0.085);
  },
  maglev: (r) => {
    const n = L(6);
    const x = texture(r, 6, 'pink', (v) => {
      swept(v, 'bp', (i) => 900 + 900 * Math.max(0, Math.sin((TAU * 2 * i) / v.length)), 2.5);
      gainBy(v, (i) => 0.2 + 1.3 * Math.max(0, Math.sin((TAU * 2 * i) / v.length)) ** 3);
    });
    for (const [f, g] of [[392, 0.05], [588.6, 0.03], [1176, 0.012]]) {
      const tone = loopTone(n, f, g);
      gainBy(tone, (i) => 0.25 + 0.75 * Math.max(0, Math.sin((TAU * 2 * i) / n)) ** 2);
      put(x, tone, 0);
    }
    return mono(x, 0.09);
  },
  // the grown mountain's own note
  arcology: (r) => {
    const n = L(10);
    const x = zeros(n);
    for (const [f, g] of [[73.4, 0.3], [110.1, 0.18], [146.8, 0.1], [220.2, 0.07], [293.7, 0.035]]) {
      put(x, loopTone(n, f, g), 0);
      put(x, loopTone(n, f + 0.4, g * 0.6, 2), 0);
    }
    const air = texture(r, 10, 'pink', (v) => { const m = wander(v.length, 0.5, r, 0, 1); swept(v, 'bp', (i) => 420 + 380 * m(i), 5); gainBy(v, () => 0.35); });
    return mono(sum([x, 1], [air, 1]), 0.11);
  },
  silver: (r) => {
    const x = texture(r, 7, 'white', (v) => { const a = wander(v.length, 13, r, 0.3, 1); filt(v, 'bp', 4800, 1.3); gainBy(v, (i) => a(i) * 0.14); });
    const y = mixdown(grains(L(7), r, 700, 3500, 9500, 0.05));
    return mono(sum([x, 1], [y, 1]), 0.07);
  },
  tether: () => {
    const n = L(9);
    const x = zeros(n);
    for (const [f, g] of [[440, 0.12], [660, 0.08], [880.4, 0.05], [1320.7, 0.025]]) {
      const tone = loopTone(n, f, g);
      gainBy(tone, (i) => 0.6 + 0.4 * Math.sin((TAU * Math.round(f / 150) * i) / n));
      put(x, tone, 0);
    }
    return mono(x, 0.07);
  },
  stream: (r) => {
    const x = texture(r, 8, 'pink', (v) => {
      const a = wander(v.length, 12, r, 0.35, 1), m = wander(v.length, 6, r, -1, 1);
      swept(v, 'bp', (i) => 1300 + 650 * m(i), 1.1);
      gainBy(v, (i) => a(i) * 0.8);
    });
    sprinkle(x, r, 160, () => {
      const f = r.range(450, 1600), d = r.range(0.015, 0.06);
      return ad(osc(d, (t) => f * (1 + (0.9 * t) / d)), 0.004, d / 3);
    }, 0.03, 0.14);
    return mono(x, 0.085);
  },
  // deer at the water: laps, a hoof in the shallows, a breath
  deer: (r) => {
    const x = zeros(L(7));
    for (let k = 0; k < 4; k++) {
      let t = k * 1.7 + r.range(0.1, 0.6);
      for (let j = r.int(3, 6); j > 0; j--) {
        const f = r.range(380, 620);
        put(x, ad(osc(0.07, (u) => f * (1 + 11 * u)), 0.004, 0.02), L(t), r.range(0.25, 0.5));
        put(x, burst(r, 0.05, 'bp', 1900, 1.2, 0.003, 0.012), L(t), 0.25);
        t += r.range(0.17, 0.3);
      }
    }
    sprinkle(x, r, 5, () => burst(r, 0.3, 'bp', r.range(700, 1500), 0.8, 0.01, 0.07), 0.3, 0.7);
    sprinkle(x, r, 2, () => burst(r, 0.35, 'bp', 520, 2, 0.05, 0.09), 0.25, 0.5);
    return mono(x, 0.06);
  },
  // dormant swarms setting stones back into a wall
  masonry: (r) => {
    const x = mixdown(grains(L(6), r, 450, 1800, 6000, 0.05));
    for (let k = 0; k < 11; k++) {
      const at = ((k + r.range(0, 0.5)) / 11) * x.length;
      put(x, struck(r, r.range(190, 320), [[1, 0.8], [2.62, 0.35], [4.9, 0.15]], 0.045), at, r.range(0.4, 0.8));
      put(x, burst(r, 0.06, 'bp', 1300, 1.5, 0.001, 0.014), at, 0.3);
      put(x, struck(r, r.range(1400, 2100), [[1, 0.4], [1.5, 0.25]], 0.09), at + L(0.05), 0.06);
    }
    return mono(x, 0.075);
  },
  // the spire: nothing to say what it is
  spire: (r) => {
    const n = L(12);
    const x = zeros(n);
    for (const [m, g] of [[62, 0.2], [69, 0.15], [74, 0.1], [78, 0.07], [81, 0.055], [86, 0.035]]) {
      const f = midi(m);
      const beat = r.int(2, 6);
      for (const d of [0, 0.31]) {
        const tone = loopTone(n, f + d, g, r() * TAU);
        gainBy(tone, (i) => 0.55 + 0.45 * Math.sin((TAU * beat * i) / n + m));
        put(x, tone, 0);
      }
    }
    put(x, mixdown(grains(n, r, 500, 2350, 9000, 0.018)), 0);
    return mono(x, 0.09);
  },
};

export const buildLoop = (name) => LOOPS[name](rng(61000 + Object.keys(LOOPS).indexOf(name) * 463));

// ── single events ─────────────────────────────────────────────────────────
const wide = (n, fill) => {
  const out = stereo(n);
  fill(out);
  return out;
};

export const SHOTS = {
  // the first instant: a low strike, a breath of air and a high shine
  hook: (r) => wide(L(5.2), (out) => {
    const boom = ad(osc(4.6, (t) => 36 + 40 * Math.exp(-t * 7)), 0.006, 1.15);
    const body = ad(filt(brown(L(2.4), r), 'lp', 240, 0.8), 0.004, 0.42);
    putPan(out, boom, 0, 0.95, 0, false);
    putPan(out, body, 0, 0.6, 0, false);
    for (const [m, g, pan] of [[74, 0.09, -0.6], [81, 0.07, 0.55], [86, 0.05, -0.2], [90, 0.035, 0.3], [93, 0.025, 0]]) {
      putPan(out, ad(osc(4.4, midi(m) * (1 + pan * 0.001)), 0.02, 1.1), 0, g, pan, false);
    }
    const air = filt(pink(L(3.2), r), 'bp', 2400, 0.8);
    putPan(out, ad(air, 0.015, 0.6), 0, 0.35, 0, false);
  }),
  // a year going by: air drawn in for 1.6 s, then a deep soft strike on the frame
  swell: (r, root = 38) => wide(L(5.4), (out) => {
    const lead = 1.6;
    for (let c = 0; c < 2; c++) {
      const air = pink(L(lead + 0.5), r);
      swept(air, 'bp', (i) => 140 + 1500 * Math.pow(Math.min(1, i / L(lead)), 2.4), 1.2);
      for (let i = 0; i < air.length; i++) {
        const t = i / SR;
        air[i] *= t < lead ? Math.pow(t / lead, 2.6) : Math.exp(-(t - lead) / 0.09);
      }
      put(out[c], air, 0, 0.75, false);
    }
    const f = midi(root - 12);
    const rise = osc(lead, (t) => f * (0.75 + 0.25 * (t / lead)));
    for (let i = 0; i < rise.length; i++) rise[i] *= Math.pow(i / rise.length, 2.2) * Math.min(1, (rise.length - i) / L(0.03));
    putPan(out, rise, 0, 0.45, 0, false);
    const hit = ad(osc(3.7, (t) => f * (1 + 0.55 * Math.exp(-t * 11))), 0.008, 0.95);
    const hit2 = ad(osc(3.7, f * 2.003), 0.008, 0.62);
    const thump = ad(filt(brown(L(1.2), r), 'lp', 200, 0.8), 0.003, 0.2);
    putPan(out, hit, L(lead), 1.0, 0, false);
    putPan(out, hit2, L(lead), 0.34, 0, false);
    putPan(out, thump, L(lead), 0.75, 0, false);
    for (const [semi, g, pan] of [[19, 0.05, -0.5], [24, 0.04, 0.5], [31, 0.022, 0]]) putPan(out, ad(osc(3.4, midi(root + semi)), 0.06, 0.85), L(lead), g, pan, false);
  }),
  growl: (r) => [roar(r, 1.5, 84)],
  screech: (r) => [voiced(r, 0.8, (u) => 1250 - 500 * u + 220 * Math.sin(u * 11), 2100, 3900, { rough: 0.45, breath: 0.2, a: 0.03 })],
  sauropod: (r) => [voiced(r, 2.3, (u) => 74 * (1 + 0.3 * Math.sin(u * Math.PI)), 270, 640, { vib: 0.025, rough: 0.12, a: 0.5 })],
  trumpet: (r) => [voiced(r, 1.35, (u) => 290 + 250 * Math.sin(Math.min(1, u * 1.7) * Math.PI * 0.62) - 60 * u, 950, 2300, { rough: 0.28, vib: 0.03, vibRate: 11, breath: 0.18, a: 0.09 })],
  bray: (r) => {
    const x = zeros(L(2.2));
    for (let k = 0; k < 3; k++) {
      put(x, voiced(r, 0.3, 620, 1100, 2500, { rough: 0.35, breath: 0.2 }), L(k * 0.68), 0.8, false);
      put(x, voiced(r, 0.34, 270, 700, 1700, { rough: 0.55, breath: 0.25 }), L(k * 0.68 + 0.31), 1, false);
    }
    return [x];
  },
  bleat: (r) => {
    const x = zeros(L(1.6));
    put(x, voiced(r, 0.7, 440, 950, 2300, { vib: 0.07, vibRate: 9 }), 0, 1, false);
    put(x, voiced(r, 0.55, 370, 880, 2100, { vib: 0.07, vibRate: 10 }), L(0.9), 0.8, false);
    return [x];
  },
  // a curved bronze horn over the arena
  cornu: (r) => {
    const x = zeros(L(2.6));
    const blow = (m, d) => {
      const y = filt(sum([osc(d, midi(m), 'saw', r()), 0.6], [osc(d, midi(m) * 1.004, 'saw', r()), 0.5]), 'lp', 1500, 1.2);
      return swellEnv(y, 0.07, d - 0.07);
    };
    put(x, blow(55, 0.5), 0, 0.8, false);
    put(x, blow(55, 0.28), L(0.55), 0.8, false);
    put(x, blow(62, 1.5), L(0.86), 1, false);
    return [x];
  },
  crowdRoar: (r) => {
    const x = zeros(L(3.4));
    for (const [f, g] of [[600, 1], [950, 0.7], [1700, 0.35], [2800, 0.12]]) {
      const y = pink(L(3.4), r);
      swept(y, 'bp', (i) => f * (0.9 + 0.2 * Math.sin((Math.PI * i) / y.length)), 1.8);
      put(x, y, 0, g, false);
    }
    swellEnv(x, 0.75, 2.6);
    for (let k = 0; k < 40; k++) put(x, voiced(r, r.range(0.2, 0.7), r.range(220, 480), 850, 1900, { rough: 0.3, breath: 0.3, a: 0.06 }), L(r.range(0, 2.2)), r.range(0.03, 0.1), false);
    return [x];
  },
  // two lances break
  clash: (r) => {
    const x = zeros(L(1.6));
    put(x, burst(r, 0.2, 'bp', 1800, 0.7, 0.0008, 0.04), 0, 2.2, false);
    put(x, ad(filt(brown(L(0.5), r), 'lp', 300, 0.8), 0.002, 0.09), 0, 1.6, false);
    put(x, struck(r, 820, [[1, 0.5], [2.76, 0.4], [5.4, 0.3], [8.9, 0.2]], 0.22, 1.1), L(0.008), 0.55, false);
    for (let k = 0; k < 22; k++) put(x, burst(r, 0.03, 'bp', r.range(900, 3600), 2, 0.0005, 0.006), L(r.range(0.02, 0.5)), r.range(0.1, 0.6), false);
    return [x];
  },
  tollBell: (r) => [churchBell(r, 220)],
  whistle: (r) => {
    const d = 1.5;
    const y = sum([osc(d, (t) => 660 * (1 - 0.04 * Math.exp(-t * 9))), 0.6], [osc(d, (t) => 783 * (1 - 0.04 * Math.exp(-t * 9))), 0.5], [osc(d, 1320), 0.12], [filt(white(L(d), r), 'bp', 1500, 1.2), 0.35]);
    return [swellEnv(y, 0.09, d - 0.09)];
  },
  hooter: (r) => [swellEnv(filt(sum([osc(1.8, 175, 'saw', r()), 0.6], [osc(1.8, 233, 'saw', r()), 0.45]), 'lp', 900, 1), 0.2, 1.6)],
  horn: () => {
    const toot = (d) => swellEnv(filt(sum([osc(d, 392, 'square'), 0.5], [osc(d, 494, 'square'), 0.45]), 'lp', 2100, 0.8), 0.012);
    const x = zeros(L(0.9));
    put(x, toot(0.18), 0, 1, false);
    put(x, toot(0.42), L(0.28), 1, false);
    return [x];
  },
  matchWhistle: () => [swellEnv(osc(0.55, (t) => 2900 + 180 * Math.sin(TAU * 34 * t)), 0.02, 0.52)],
  chime: (r) => {
    const x = zeros(L(2.4));
    [74, 78, 81, 86].forEach((m, k) => put(x, struck(r, midi(m), [[1, 0.8], [2, 0.18, 0.5], [3.01, 0.06, 0.3]], 0.38, 1.7), L(k * 0.12), 0.7, false));
    return [x];
  },
  passby: (r) => {
    const y = pink(L(2.2), r);
    swept(y, 'bp', (i) => 600 + 2200 * Math.sin((Math.PI * i) / y.length), 2.2);
    return [swellEnv(y, 1.0)];
  },
  gong: (r) => [struck(r, 98, [[1, 0.9], [2.01, 0.45], [2.98, 0.25], [4.2, 0.14], [5.43, 0.08]], 1.5, 5.5)],
  deerCall: (r) => {
    const x = zeros(L(1.7));
    put(x, voiced(r, 0.75, (u) => 520 + 260 * Math.sin(u * Math.PI) - 110 * u, 900, 2100, { vib: 0.02, breath: 0.2, a: 0.1 }), 0, 1, false);
    put(x, chirp(r, 3600, 3, 0.2), L(1.1), 0.2, false);
    return [x];
  },
  birdBurst: (r) => wide(L(2.6), (out) => {
    for (let k = 0; k < 16; k++) putPan(out, chirp(r, r.range(2600, 5200)), L(r.range(0, 1.7)), r.range(0.2, 0.8), r.range(-0.9, 0.9), false);
    for (let k = 0; k < 26; k++) putPan(out, burst(r, 0.05, 'bp', r.range(700, 1500), 1.2, 0.008, 0.012), L(r.range(0.1, 1.3)), r.range(0.15, 0.5), r.range(-0.8, 0.8), false);
  }),
};

// shots are scaled to a common peak so that event gains mean what they say
export function buildShot(name, arg) {
  const seed = 73000 + Object.keys(SHOTS).indexOf(name) * 211 + (arg || 0);
  return peak(SHOTS[name](rng(seed), arg), 0.7);
}
