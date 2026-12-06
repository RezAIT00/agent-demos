// Seamless beds and textures, computed sample by sample: wind, water, surf, insects, crowds,
// fire, lava, drums. Each maker returns [left, right] (or [mono]) at 48 kHz.
import { rng, TAU, smooth, sat, lerp } from '../lib/math.js';
import { SR, SVF, samples, white, pink, brown, setRms, seamless, wrapAdd, tone, burst, struck } from './dsp.js';

// periodic wobble with a whole number of cycles per loop, so it joins up
const lfo = (t, loop, cycles, phase = 0) => Math.sin(TAU * (cycles * t / loop) + phase);

// filtered noise whose colour and level drift with periodic gusts
function windLoop(seed, { loop = 14, lo = 250, hi = 800, q = 0.8, gust = 0.55, body = 0.35, whistle = 0, hiss = 0, hissF = 3500 }) {
  const out = [0, 1].map((c) => {
    const R = rng(seed + c * 17);
    const src = pink(seed + 1 + c), low = brown(seed + 3 + c), hi2 = white(seed + 5 + c);
    const f = new SVF(), w = new SVF(), h = new SVF(), b = new SVF();
    const p = [R() * TAU, R() * TAU, R() * TAU, R() * TAU, R() * TAU];
    const x = samples(loop + 0.5);
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      const g = 0.5 + 0.28 * lfo(t, loop, 2, p[0]) + 0.16 * lfo(t, loop, 3, p[1]) + 0.1 * lfo(t, loop, 7, p[2]);
      const level = 1 - gust + gust * g * 1.6;
      const fc = lo + (hi - lo) * sat(g + 0.12 * lfo(t, loop, 5, p[3]));
      let v = f.run(src(), fc, q).bp * 1.5 * level;
      v += b.run(low(), 160, 0.7).lp * body;
      if (whistle) v += w.run(hi2(), 520 + 520 * sat(g) + 60 * lfo(t, loop, 11, p[4]), 22).bp * whistle * g * g;
      if (hiss) v += h.run(hi2(), hissF * (0.8 + 0.4 * g), 1.2).bp * hiss * g * g;
      x[i] = v;
    }
    return seamless(x, loop);
  });
  return setRms(out);
}

// leaves and grass: many tiny dry ticks, thicker when a gust arrives
function rustleLoop(seed, { loop = 12, lo = 2200, hi = 6500, grains = 420 }) {
  const out = [0, 1].map((c) => {
    const R = rng(seed + c * 13);
    const x = samples(loop);
    const grain = [];
    for (let k = 0; k < 10; k++) {
      const dur = R.range(0.008, 0.05);
      grain.push(burst(samples(dur), 0, dur, R.range(lo, hi), { q: R.range(0.8, 2.5), attack: dur * 0.3, release: dur * 0.5, seed: seed + k * 7 + c }));
    }
    for (let i = 0; i < grains * loop; i++) {
      const at = R() * loop;
      const g = 0.5 + 0.32 * lfo(at, loop, 2, seed) + 0.18 * lfo(at, loop, 5, seed * 2);
      wrapAdd(x, grain[R.int(0, 9)], at, R.range(0.1, 1) * g * g);
    }
    return x;
  });
  return setRms(out);
}

function cicadaLoop(seed, loop = 8) {
  const out = [0, 1].map((c) => {
    const w = white(seed + c);
    const a = new SVF(), b = new SVF();
    const x = samples(loop + 0.4);
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      const n = w();
      const swell1 = sat(0.55 + 0.6 * lfo(t, loop, 1, c * 2.1));
      const swell2 = sat(0.45 + 0.7 * lfo(t, loop, 3, 1.3 + c));
      const am1 = 0.5 + 0.5 * Math.sin(TAU * 138 * t), am2 = 0.5 + 0.5 * Math.sin(TAU * 211 * t);
      x[i] = a.run(n, 5200 + c * 240, 11).bp * am1 * am1 * swell1 + b.run(n, 7300 - c * 310, 14).bp * am2 * swell2 * 0.6;
    }
    return seamless(x, loop);
  });
  return setRms(out);
}

function cricketLoop(seed, loop = 8) {
  const R = rng(seed);
  const out = [samples(loop), samples(loop)];
  for (let k = 0; k < 7; k++) {
    const f = R.range(3900, 5100), every = loop / R.int(9, 16), off = R() * every, pulses = R.int(3, 4);
    const chirp = samples(pulses * 0.032);
    for (let p = 0; p < pulses; p++) tone(chirp, p * 0.032, 0.018, f, { harm: [1, 0.06], attack: 0.003, release: 0.008 });
    const pan = R(), g = R.range(0.25, 1);
    for (let t = off; t < loop - 1e-6; t += every) {
      const at = t + R.range(-0.015, 0.015);
      wrapAdd(out[0], chirp, at, g * Math.cos(pan * Math.PI / 2));
      wrapAdd(out[1], chirp, at, g * Math.sin(pan * Math.PI / 2));
    }
  }
  return setRms(out, 0.1);
}

function frogLoop(seed, loop = 10) {
  const R = rng(seed);
  const out = [samples(loop), samples(loop)];
  const voices = [];
  for (let k = 0; k < 6; k++) {
    const f = R.range(420, 1150), dur = R.range(0.07, 0.2);
    voices.push(tone(samples(dur), 0, dur, (u) => f * (1 + 0.12 * u), { harm: [0.6, 1, 0.5, 0.25], am: 0.92, amRate: R.range(46, 92), attack: 0.012, release: 0.03, noise: 0.08 }));
  }
  for (let chorus = 0; chorus < 26; chorus++) {
    const v = voices[R.int(0, 5)], pan = R(), g = R.range(0.12, 1);
    let t = R() * loop;
    for (let i = 0, n = R.int(2, 8); i < n; i++) {
      wrapAdd(out[0], v, t, g * Math.cos(pan * Math.PI / 2));
      wrapAdd(out[1], v, t, g * Math.sin(pan * Math.PI / 2));
      t += v.length / SR + R.range(0.06, 0.2);
    }
  }
  return setRms(out, 0.09);
}

// running water: a soft broadband hiss with hundreds of little resonant bubbles
function waterLoop(seed, { loop = 9, rate = 90, f0 = 350, f1 = 1600, hiss = 0.12, hissF = 2400, long = 0.05, slap = 0 }) {
  const out = [0, 1].map((c) => {
    const R = rng(seed + c * 29);
    const x = samples(loop);
    const bank = [];
    for (let k = 0; k < 36; k++) {
      const f = f0 * Math.pow(f1 / f0, R()), dur = R.range(0.012, long), rise = R.range(0.15, 0.9);
      bank.push(tone(samples(dur), 0, dur, (u) => f * (1 + rise * u), { harm: [1], attack: 0.003, release: dur * 0.4, decay: dur * 0.45 }));
    }
    for (let i = 0; i < rate * loop; i++) wrapAdd(x, bank[R.int(0, 35)], R() * loop, R() ** 2.2);
    if (slap) {
      for (let i = 0; i < slap; i++) {
        const dur = R.range(0.18, 0.42);
        wrapAdd(x, burst(samples(dur), 0, dur, (u) => 900 - 500 * u, { q: 0.7, attack: dur * 0.25, release: dur * 0.6, seed: seed + i * 3 }), R() * loop, R.range(0.5, 1.3));
      }
    }
    const n = pink(seed + 7 + c), f = new SVF();
    const wash = samples(loop + 0.3);
    for (let i = 0; i < wash.length; i++) {
      const t = i / SR;
      wash[i] = f.run(n(), hissF * (1 + 0.18 * lfo(t, loop, 4, c)), 0.55).bp * hiss * (1 + 0.3 * lfo(t, loop, 7, 2 + c));
    }
    const w = seamless(wash, loop);
    for (let i = 0; i < x.length; i++) x[i] += w[i] * 3;
    return x;
  });
  return setRms(out);
}

// a big fall: spray hiss on top of a heavy body
function fallLoop(seed, loop = 10) {
  const out = [0, 1].map((c) => {
    const p = pink(seed + c), w = white(seed + 2 + c), b = brown(seed + 4 + c);
    const lp = new SVF(), hp = new SVF(), low = new SVF(), mid = new SVF();
    const x = samples(loop + 0.6);
    let wob = 0;
    const flutter = white(seed + 8 + c);
    const fl = new SVF();
    for (let i = 0; i < x.length; i++) {
      wob = fl.run(flutter(), 9, 0.7).lp;
      const v = p();
      x[i] = (lp.run(v, 3600, 0.6).lp * 1.1 + hp.run(w(), 5200, 0.7).hp * 0.07 + low.run(b(), 190, 0.8).lp * 1.25 + mid.run(v, 520, 1.1).bp * 0.6) * (1 + wob * 5);
    }
    return seamless(x, loop);
  });
  return setRms(out);
}

function rapidsLoop(seed, loop = 10) {
  const water = waterLoop(seed + 40, { loop, rate: 150, f0: 220, f1: 1300, hiss: 0.05, long: 0.07 });
  const out = [0, 1].map((c) => {
    const p = pink(seed + c), t1 = white(seed + 6 + c);
    const a = new SVF(), b = new SVF(), turb = new SVF();
    const x = samples(loop + 0.4);
    for (let i = 0; i < x.length; i++) {
      const v = p();
      const k = turb.run(t1(), 14, 0.7).lp * 14;
      x[i] = a.run(v, 700 * (1 + 0.35 * k), 0.8).bp * (1 + 0.5 * k) + b.run(v, 190, 0.9).lp * 0.9;
    }
    const s = seamless(x, loop);
    for (let i = 0; i < s.length; i++) s[i] = s[i] * 0.9 + water[c][i] * 0.55;
    return s;
  });
  return setRms(out);
}

// waves arriving: a low swell, the crash, then a long fizzing run up the sand
function surfLoop(seed, { loop = 25.2, shingle = 0 } = {}) {
  const waves = [[0.6, 1.0], [8.3, 0.72], [16.9, 0.9]];
  const out = [0, 1].map((c) => {
    const p = pink(seed + c), w = white(seed + 2 + c), b = brown(seed + 4 + c);
    const body = new SVF(), crash = new SVF(), fizz = new SVF(), bed = new SVF();
    const x = samples(loop + 0.4);
    const g = rng(seed + 9 + c);
    let grit = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      let swell = 0, hit = 0, run = 0, cut = 600;
      for (const [at, size] of waves) {
        let d = t - at - c * 0.09;
        if (d < -loop / 2) d += loop;
        if (d > loop / 2) d -= loop;
        if (d < -2.6 || d > 8) continue;
        swell += size * smooth(-2.6, 0, d) * (d > 0 ? Math.exp(-d / 1.1) : 1);
        if (d > -0.15) {
          const a = size * smooth(-0.15, 0.22, d);
          hit += a * Math.exp(-Math.max(0, d - 0.22) / 0.85);
          run += a * smooth(0.3, 1.5, d) * Math.exp(-Math.max(0, d - 1.5) / 2.0);
          cut = Math.max(cut, 700 + 3800 * size * Math.exp(-Math.max(0, d - 0.1) / 1.4));
        }
      }
      const v = p();
      let s = body.run(b(), 220, 0.8).lp * (0.25 + 1.4 * swell);
      s += crash.run(v, cut, 0.55).lp * hit * 2.1;
      s += fizz.run(w(), 4200, 0.8).bp * run * 0.42;
      s += bed.run(v, 480, 0.5).bp * 0.22;
      if (shingle) {
        if (g() < (run * 90 * shingle) / SR) grit = g.range(0.4, 1);
        s += (g() * 2 - 1) * grit * 0.4;
        grit *= 0.993;
      }
      x[i] = s;
    }
    return seamless(x, loop);
  });
  return setRms(out);
}

// a crowd heard from a distance: hundreds of short voiced syllables through two formants
function murmurLoop(seed, loop = 12) {
  const R = rng(seed);
  const out = [samples(loop), samples(loop)];
  const vowels = [[700, 1100], [450, 1800], [320, 800], [550, 950], [400, 2100], [620, 1250]];
  const syl = [];
  for (let k = 0; k < 48; k++) {
    const dur = R.range(0.09, 0.24), f0 = R.range(105, 250), [v1, v2] = R.pick(vowels), glide = R.range(-0.16, 0.2);
    const n = Math.round(dur * SR);
    const a = new SVF(), b = new SVF();
    const s = new Float32Array(n);
    let ph = R();
    for (let i = 0; i < n; i++) {
      const u = i / n;
      ph += (f0 * (1 + glide * u)) / SR;
      const saw = 2 * (ph - Math.floor(ph)) - 1;
      s[i] = (a.run(saw, v1, 6).bp + 0.5 * b.run(saw, v2, 8).bp) * Math.sin(Math.PI * u) ** 1.5;
    }
    syl.push(s);
  }
  for (let speaker = 0; speaker < 40; speaker++) {
    const pan = R(), g = R.range(0.15, 1);
    let t = R() * loop;
    for (let phrase = 0; phrase < 3; phrase++) {
      for (let i = 0, n = R.int(3, 10); i < n; i++) {
        const s = syl[R.int(0, 47)];
        wrapAdd(out[0], s, t, g * Math.cos(pan * Math.PI / 2));
        wrapAdd(out[1], s, t, g * Math.sin(pan * Math.PI / 2));
        t += (s.length / SR) * R.range(0.7, 1.05);
      }
      t += R.range(0.4, 2.2);
    }
  }
  return setRms(out, 0.12);
}

// distant road: a low wash with the swell of passing cars
function trafficLoop(seed, loop = 14) {
  const R = rng(seed);
  const out = [0, 1].map((c) => {
    const b = brown(seed + c), p = pink(seed + 2 + c);
    const lo = new SVF(), hi = new SVF();
    const x = samples(loop + 0.5);
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      x[i] = lo.run(b(), 240, 0.8).lp * (1 + 0.2 * lfo(t, loop, 3, c)) + hi.run(p(), 900, 0.5).bp * 0.14;
    }
    return seamless(x, loop);
  });
  for (let k = 0; k < 9; k++) {
    const dur = R.range(2.2, 4), at = R() * loop, dir = R.sign();
    const w = pink(seed + 50 + k), f = new SVF();
    const n = Math.round(dur * SR);
    const l = new Float32Array(n), r = new Float32Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const e = Math.exp(-(((u - 0.5) / 0.17) ** 2));
      ph += (82 * (u < 0.5 ? 1.05 : 0.94)) / SR;
      const s = (f.run(w(), 600 + 900 * e, 0.7).bp * 1.6 + 0.07 * Math.sin(TAU * ph) + 0.04 * Math.sin(TAU * ph * 2)) * e;
      const pan = sat(0.5 + dir * (u - 0.5) * 1.8);
      l[i] = s * Math.cos(pan * Math.PI / 2);
      r[i] = s * Math.sin(pan * Math.PI / 2);
    }
    const g = R.range(0.3, 1);
    wrapAdd(out[0], l, at, g);
    wrapAdd(out[1], r, at, g);
  }
  return setRms(out);
}

function fireLoop(seed, loop = 8) {
  const out = [0, 1].map((c) => {
    const R = rng(seed + c * 5);
    const b = brown(seed + c), p = pink(seed + 3 + c);
    const lo = new SVF(), mid = new SVF();
    const x = samples(loop + 0.3);
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      x[i] = lo.run(b(), 300, 0.8).lp * 0.25 * (1 + 0.5 * lfo(t, loop, 9, c) * lfo(t, loop, 4, 1)) + mid.run(p(), 900, 0.6).bp * 0.07;
    }
    const s = seamless(x, loop);
    const pops = [];
    for (let k = 0; k < 14; k++) {
      const dur = R.range(0.003, 0.03);
      pops.push(burst(samples(dur), 0, dur, R.range(900, 6500), { q: R.range(0.7, 3), decay: dur * 0.3, attack: 0.0004, seed: seed + k * 11 }));
    }
    for (let i = 0; i < 26 * loop; i++) wrapAdd(s, pops[R.int(0, 13)], R() * loop, R() ** 3 * 2.4);
    return s;
  });
  return setRms(out, 0.1);
}

// molten rock: heavy bubbles breaking over a deep roar
function lavaLoop(seed, loop = 12) {
  const R = rng(seed);
  const out = [0, 1].map((c) => {
    const b = brown(seed + c), p = pink(seed + 2 + c);
    const lo = new SVF(), hi = new SVF();
    const x = samples(loop + 0.5);
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      x[i] = lo.run(b(), 130, 0.9).lp * (1.2 + 0.4 * lfo(t, loop, 4, c)) + hi.run(p(), 1500, 0.7).bp * 0.05 * (1 + lfo(t, loop, 7, c));
    }
    return seamless(x, loop);
  });
  for (let k = 0; k < 90; k++) {
    const dur = R.range(0.08, 0.34), f = R.range(52, 150);
    const bub = tone(samples(dur), 0, dur, (u) => f * (1 + 1.1 * u * u), { harm: [1, 0.3, 0.1], attack: dur * 0.3, release: dur * 0.15, noise: 0.15, seed: seed + k });
    const pan = R(), g = R() ** 1.6 * 0.85;
    const at = R() * loop;
    wrapAdd(out[0], bub, at, g * Math.cos(pan * Math.PI / 2));
    wrapAdd(out[1], bub, at, g * Math.sin(pan * Math.PI / 2));
    if (k % 3 === 0) {
      const spit = burst(samples(0.16), 0, 0.16, R.range(700, 2600), { q: 0.8, decay: 0.035, seed: seed + 300 + k });
      wrapAdd(out[0], spit, at + dur, g * 0.35);
      wrapAdd(out[1], spit, at + dur + 0.004, g * 0.3);
    }
  }
  return setRms(out);
}

function hoofLoop(seed, loop = 8) {
  const R = rng(seed);
  const out = [samples(loop), samples(loop)];
  const hoof = [];
  for (let k = 0; k < 8; k++) {
    const dur = R.range(0.05, 0.1);
    const h = burst(samples(dur), 0, dur, R.range(110, 420), { q: 0.9, decay: dur * 0.3, attack: 0.001, seed: seed + k });
    burst(h, 0, 0.012, R.range(1200, 2800), { amp: 0.25, decay: 0.004, seed: seed + 20 + k });
    hoof.push(h);
  }
  for (let i = 0; i < 70 * loop; i++) {
    const h = hoof[R.int(0, 7)], pan = R(), g = R() ** 1.5, at = R() * loop;
    wrapAdd(out[0], h, at, g * Math.cos(pan * Math.PI / 2));
    wrapAdd(out[1], h, at, g * Math.sin(pan * Math.PI / 2));
  }
  return setRms(out, 0.11);
}

// samba heard across the city: two bars at 104 bpm
function sambaLoop(seed) {
  const beat = 60 / 104, loop = beat * 8;
  const R = rng(seed);
  const out = [samples(loop), samples(loop)];
  const put = (grain, at, g, pan) => {
    wrapAdd(out[0], grain, at, g * Math.cos(pan * Math.PI / 2));
    wrapAdd(out[1], grain, at, g * Math.sin(pan * Math.PI / 2));
  };
  const surdo = tone(samples(0.5), 0, 0.5, (u) => 74 - 14 * u, { harm: [1, 0.25], attack: 0.004, release: 0.2, decay: 0.16 });
  const muted = tone(samples(0.2), 0, 0.2, (u) => 92 - 18 * u, { harm: [1, 0.2], attack: 0.003, release: 0.08, decay: 0.05 });
  const tamb = burst(samples(0.07), 0, 0.07, 3100, { q: 3.5, decay: 0.014, seed });
  tone(tamb, 0, 0.05, 820, { amp: 0.35, harm: [1, 0.5], decay: 0.012 });
  const shaker = burst(samples(0.08), 0, 0.08, 6800, { q: 1.2, attack: 0.02, decay: 0.025, seed: seed + 1 });
  const bellLo = struck(samples(0.5), 0, 640, [[1, 1, 0.07], [2.31, 0.5, 0.05], [3.7, 0.2, 0.03]], { click: 0.05 });
  const bellHi = struck(samples(0.5), 0, 890, [[1, 1, 0.06], [2.31, 0.5, 0.045], [3.7, 0.2, 0.025]], { click: 0.05 });
  const tambPattern = [0, 3, 5, 7, 10, 12, 14, 19, 21, 23, 26, 28, 30];
  for (let b = 0; b < 8; b++) {
    put(b % 2 ? surdo : muted, b * beat, b % 2 ? 1.1 : 0.7, 0.5);
    for (let s = 0; s < 4; s++) put(shaker, (b + s / 4) * beat, (s === 0 ? 0.28 : 0.14) * R.range(0.8, 1.15), 0.72);
  }
  for (const s of tambPattern) put(tamb, (s / 4) * beat + R.range(-0.004, 0.004), R.range(0.36, 0.55), 0.3);
  for (const [s, hi] of [[0, 0], [3, 1], [6, 1], [8, 0], [11, 1], [16, 0], [19, 1], [22, 0], [24, 1], [27, 1]]) put(hi ? bellHi : bellLo, (s / 4) * beat, 0.2, 0.4);
  return setRms(out, 0.1);
}

function underwaterLoop(seed, loop = 10) {
  const R = rng(seed);
  const out = [0, 1].map((c) => {
    const b = brown(seed + c), f = new SVF();
    const x = samples(loop + 0.4);
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      x[i] = f.run(b(), 260 + 90 * lfo(t, loop, 3, c), 1.4).lp * (1 + 0.35 * lfo(t, loop, 2, c * 2));
    }
    return seamless(x, loop);
  });
  for (let k = 0; k < 16; k++) {
    const at = R() * loop, pan = R();
    let t = at;
    for (let i = 0, n = R.int(3, 12); i < n; i++) {
      const f = R.range(280, 900), dur = R.range(0.02, 0.06);
      const bub = tone(samples(dur), 0, dur, (u) => f * (1 + 0.8 * u), { attack: 0.003, release: dur * 0.3, decay: dur * 0.5 });
      wrapAdd(out[0], bub, t, 0.55 * Math.cos(pan * Math.PI / 2));
      wrapAdd(out[1], bub, t, 0.55 * Math.sin(pan * Math.PI / 2));
      t += R.range(0.02, 0.09);
    }
  }
  return setRms(out, 0.11);
}

function jingleLoop(seed, loop = 6) {
  const R = rng(seed);
  const out = [samples(loop), samples(loop)];
  const bells = [0, 1, 2, 3].map((k) => struck(samples(1.6), 0, R.range(430, 760), [[1, 1, 0.16], [1.47, 0.6, 0.11], [2.09, 0.45, 0.08], [2.56, 0.3, 0.05]], { click: 0.12, seed: seed + k }));
  for (let k = 0; k < 4; k++) {
    const every = loop / (5 + k), pan = 0.2 + 0.2 * k, g = R.range(0.4, 1);
    for (let t = R() * every; t < loop - 1e-6; t += every) {
      const at = t + R.range(-0.06, 0.06);
      wrapAdd(out[0], bells[k], at, g * Math.cos(pan * Math.PI / 2));
      wrapAdd(out[1], bells[k], at, g * Math.sin(pan * Math.PI / 2));
      wrapAdd(out[0], bells[k], at + 0.14, g * 0.35 * Math.cos(pan * Math.PI / 2));
      wrapAdd(out[1], bells[k], at + 0.14, g * 0.35 * Math.sin(pan * Math.PI / 2));
    }
  }
  return setRms(out, 0.07);
}

// a small diesel: soft pulses and the wash of its wake
function boatLoop(seed, loop = 6) {
  const w = waterLoop(seed + 60, { loop, rate: 40, f0: 220, f1: 900, hiss: 0.14, hissF: 1200 });
  const out = [0, 1].map((c) => {
    const n = pink(seed + c), f = new SVF(), g = new SVF();
    const x = samples(loop + 0.3);
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      const phase = (t * 13) % 1;
      const pulse = Math.exp(-phase * 9);
      x[i] = f.run(n(), 150, 1.2).bp * pulse * 2.2 + 0.16 * Math.sin(TAU * 52 * t) * (0.6 + 0.4 * pulse) + g.run(n(), 60, 0.9).lp * 0.3 + w[c][i % w[c].length] * 0.7;
    }
    return seamless(x, loop);
  });
  return setRms(out, 0.12);
}

function engineLoop(seed, loop = 6) {
  const out = [0, 1].map((c) => {
    const n = pink(seed + c), road = new SVF(), body = new SVF();
    const x = samples(loop + 0.3);
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      const drift = 0.6 * lfo(t, loop, 2, c);
      const a = Math.sin(TAU * 62 * t + drift) + 0.55 * Math.sin(TAU * 124 * t + drift * 2) + 0.3 * Math.sin(TAU * 186 * t) + 0.18 * Math.sin(TAU * 248 * t + 1);
      x[i] = body.run(a, 320, 0.7).lp * 0.09 * (1 + 0.15 * lfo(t, loop, 31)) + road.run(n(), 700, 0.6).bp * 0.5;
    }
    return seamless(x, loop);
  });
  return setRms(out, 0.12);
}

// the bullet train: an airy roar, the whine of the motors and a soft double knock per bogie
function trainLoop(seed, loop = 6) {
  const out = [0, 1].map((c) => {
    const p = pink(seed + c), b = brown(seed + 2 + c);
    const air = new SVF(), low = new SVF();
    const x = samples(loop + 0.3);
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      x[i] = air.run(p(), 1150 + 120 * lfo(t, loop, 5, c), 0.55).bp * 1.2 + low.run(b(), 190, 0.8).lp * 0.8 + 0.02 * Math.sin(TAU * 930 * t) + 0.013 * Math.sin(TAU * 1397 * t + c) + 0.008 * Math.sin(TAU * 1860 * t);
    }
    const s = seamless(x, loop);
    const knock = burst(samples(0.08), 0, 0.08, 150, { q: 1.4, decay: 0.022, seed: seed + 9 });
    for (let t = 0; t < loop - 1e-6; t += loop / 9) {
      wrapAdd(s, knock, t + c * 0.006, 0.9);
      wrapAdd(s, knock, t + 0.085 + c * 0.006, 0.7);
    }
    return s;
  });
  return setRms(out, 0.13);
}

function metroLoop(seed, loop = 4.8) {
  const out = [0, 1].map((c) => {
    const p = pink(seed + c), b = brown(seed + 2 + c);
    const air = new SVF(), low = new SVF();
    const x = samples(loop + 0.3);
    for (let i = 0; i < x.length; i++) x[i] = air.run(p(), 650, 0.7).bp * 0.8 + low.run(b(), 170, 0.9).lp;
    const s = seamless(x, loop);
    const clack = burst(samples(0.1), 0, 0.1, 720, { q: 2.2, decay: 0.018, seed: seed + 4 });
    burst(clack, 0, 0.1, 140, { amp: 1.4, q: 1.2, decay: 0.025, seed: seed + 5 });
    for (let k = 0; k < 4; k++) for (const d of [0, 0.13, 0.52, 0.65]) wrapAdd(s, clack, (k * loop) / 4 + d, 0.9);
    return s;
  });
  return setRms(out, 0.12);
}

// the deep voice of the core
function rumbleLoop(seed, loop = 14) {
  const out = [0, 1].map((c) => {
    const b = brown(seed + c), p = pink(seed + 2 + c);
    const lo = new SVF(), mid = new SVF();
    const x = samples(loop + 0.6);
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      const swell = 1 + 0.3 * lfo(t, loop, 3, c) + 0.2 * lfo(t, loop, 5, 1 + c);
      x[i] = (lo.run(b(), 78, 1.1).lp * 1.5 + mid.run(p(), 210, 1.3).bp * 0.55) * swell;
    }
    const s = seamless(x, loop);
    for (let i = 0; i < s.length; i++) {
      const t = i / SR;
      s[i] += 0.17 * Math.sin(TAU * (36 + 1 / loop) * t + c) * (0.7 + 0.3 * lfo(t, loop, 2)) + 0.12 * Math.sin(TAU * 55 * t + c * 2) * (0.7 + 0.3 * lfo(t, loop, 3, 2));
    }
    return s;
  });
  return setRms(out, 0.17);
}

// cable car: a smooth electric hum with the sheaves ticking over
function cableLoop(seed, loop = 4) {
  const out = [0, 1].map((c) => {
    const p = pink(seed + c), f = new SVF();
    const y = samples(loop + 0.2);
    for (let i = 0; i < y.length; i++) {
      const t = i / SR;
      y[i] = 0.2 * Math.sin(TAU * 98 * t) + 0.11 * Math.sin(TAU * 196 * t + c) + 0.05 * Math.sin(TAU * 392 * t) + f.run(p(), 900, 1).bp * 0.12;
    }
    const x = seamless(y, loop);
    const tick = burst(samples(0.04), 0, 0.04, 1500, { q: 3, decay: 0.008, seed: seed + 3 });
    for (let t = 0; t < loop - 1e-6; t += loop / 14) wrapAdd(x, tick, t + c * 0.01, 0.35);
    return x;
  });
  return setRms(out, 0.08);
}

function dripLoop(seed, loop = 11) {
  const R = rng(seed);
  const out = [samples(loop), samples(loop)];
  for (let k = 0; k < 11; k++) {
    const f = R.range(900, 2100), d = tone(samples(0.14), 0, 0.14, (u) => f * (1 + 0.5 * u), { attack: 0.002, release: 0.03, decay: 0.032 });
    const at = (k + R() * 0.7) * (loop / 11), pan = R();
    for (let e = 0; e < 4; e++) {
      const g = Math.pow(0.42, e);
      wrapAdd(out[0], d, at + e * 0.17, g * Math.cos(pan * Math.PI / 2));
      wrapAdd(out[1], d, at + e * 0.17 + 0.023, g * Math.sin(pan * Math.PI / 2));
    }
  }
  return setRms(out, 0.045);
}

function steamLoop(seed, loop = 8) {
  const out = [0, 1].map((c) => {
    const w = white(seed + c), f = new SVF(), g = new SVF();
    const x = samples(loop + 0.4);
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      const v = w();
      x[i] = f.run(v, 3200 + 700 * lfo(t, loop, 3, c), 0.7).bp * (0.8 + 0.25 * lfo(t, loop, 11, c)) + g.run(v, 850, 1.2).bp * 0.35;
    }
    return seamless(x, loop);
  });
  return setRms(out, 0.1);
}

// plain noise for the rush of speed (filtered live)
function airLoop(seed, loop = 7) {
  const out = [0, 1].map((c) => {
    const p = pink(seed + c);
    const x = samples(loop + 0.3);
    for (let i = 0; i < x.length; i++) x[i] = p();
    return seamless(x, loop);
  });
  return setRms(out, 0.16);
}

export const LOOPS = {
  windSoft: () => windLoop(101, { lo: 240, hi: 720, gust: 0.45 }),
  windCold: () => windLoop(113, { lo: 300, hi: 1100, gust: 0.7, whistle: 0.55 }),
  windSand: () => windLoop(127, { lo: 350, hi: 900, gust: 0.62, hiss: 0.9, hissF: 3600, body: 0.25 }),
  windCanyon: () => windLoop(131, { lo: 170, hi: 430, q: 2.4, gust: 0.55, body: 0.45 }),
  windSky: () => windLoop(139, { lo: 220, hi: 520, q: 0.6, gust: 0.35, body: 0.55 }),
  windGrass: () => windLoop(149, { lo: 500, hi: 1500, gust: 0.65, hiss: 0.5, hissF: 5200, body: 0.15 }),
  leaves: () => rustleLoop(151, { lo: 1800, hi: 5200 }),
  grass: () => rustleLoop(157, { lo: 3000, hi: 8000, grains: 300 }),
  cicada: () => cicadaLoop(163),
  cricket: () => cricketLoop(167),
  frogs: () => frogLoop(173),
  stream: () => waterLoop(179, { rate: 170, f0: 500, f1: 2600, hiss: 0.16, hissF: 2800, long: 0.035 }),
  river: () => waterLoop(181, { loop: 10, rate: 80, f0: 260, f1: 1300, hiss: 0.2, hissF: 1300, long: 0.07 }),
  lap: () => waterLoop(191, { loop: 12, rate: 14, f0: 220, f1: 900, hiss: 0.035, hissF: 900, long: 0.09, slap: 15 }),
  fall: () => fallLoop(193),
  rapids: () => rapidsLoop(197),
  surf: () => surfLoop(199),
  shingle: () => surfLoop(211, { shingle: 1 }),
  murmur: () => murmurLoop(223),
  traffic: () => trafficLoop(227),
  fire: () => fireLoop(229),
  lava: () => lavaLoop(233),
  hooves: () => hoofLoop(239),
  samba: () => sambaLoop(241),
  underwater: () => underwaterLoop(251),
  jingle: () => jingleLoop(257),
  boat: () => boatLoop(263),
  engine: () => engineLoop(269),
  train: () => trainLoop(271),
  metro: () => metroLoop(277),
  rumble: () => rumbleLoop(281),
  cable: () => cableLoop(283),
  drips: () => dripLoop(293),
  steam: () => steamLoop(307),
  air: () => airLoop(311),
};
