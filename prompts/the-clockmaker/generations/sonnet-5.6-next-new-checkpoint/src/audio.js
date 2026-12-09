// The whole soundtrack, synthesised offline and deterministically: C major, 120 beats a minute, so the
// escapement's eight ticks a second are semiquavers. The forty seconds are rendered as a circle:
// every note, reverb tail and filter state that runs past the end folds back onto the beginning.

const SR = 48000;
const LEN = 40 * SR;
const TAU = Math.PI * 2;
// the first tick of the escapement: the balance crosses centre 54.2 ms after frame 0
export const GRID = (90 - 12) / 1440;
const BEAT = 0.5;

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const n = (s) => { const m = /^([A-G])(#?)(\d)$/.exec(s); return 12 * (Number(m[3]) + 1) + NOTE[m[1]] + (m[2] ? 1 : 0); };

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// one bar = two seconds; chord tones for each of the twenty bars
const CHORDS = [
  ['C', 'C3', ['E4', 'G4', 'C5']], ['Am', 'A2', ['E4', 'A4', 'C5']], ['F', 'F2', ['F4', 'A4', 'C5']], ['G', 'G2', ['D4', 'G4', 'B4']],
  ['C', 'C3', ['E4', 'G4', 'C5']], ['Am', 'A2', ['E4', 'A4', 'C5']], ['F', 'F2', ['F4', 'A4', 'C5']], ['G', 'G2', ['D4', 'G4', 'B4']],
  ['Am', 'A2', ['E4', 'A4', 'C5']], ['F', 'F2', ['F4', 'A4', 'C5']], ['C', 'C3', ['E4', 'G4', 'C5']], ['G', 'G2', ['D4', 'G4', 'B4']],
  ['Am', 'A2', ['E4', 'A4', 'C5']], ['F', 'F2', ['F4', 'A4', 'C5']], ['C/E', 'E2', ['G4', 'C5', 'E5']], ['G', 'G2', ['D4', 'G4', 'B4']],
  ['F', 'F2', ['F4', 'A4', 'C5']], ['C', 'C3', ['E4', 'G4', 'C5']], ['Dm7/F', 'F2', ['F4', 'A4', 'D5']], ['G7', 'G2', ['F4', 'G4', 'B4']],
];

// wavetables, band limited by construction
const TABLE = 4096;
function table(harm) {
  const t = new Float32Array(TABLE + 1);
  let peak = 0;
  for (let i = 0; i < TABLE; i++) {
    let v = 0;
    for (let h = 0; h < harm.length; h++) v += harm[h] * Math.sin((TAU * (h + 1) * i) / TABLE);
    t[i] = v; peak = Math.max(peak, Math.abs(v));
  }
  for (let i = 0; i < TABLE; i++) t[i] /= peak;
  t[TABLE] = t[0];
  return t;
}
const bow = table(Array.from({ length: 14 }, (_, i) => 1 / Math.pow(i + 1, 1.35)));
const horn = table([1, 0.66, 0.30, 0.15, 0.08, 0.04, 0.02, 0.01]);
const reed = table([1, 0.03, 0.42, 0.02, 0.18, 0.01, 0.07]);
const flute = table([1, 0.075, 0.03, 0.006]);
const choir = (f) => table(Array.from({ length: Math.min(18, Math.max(3, Math.floor(3200 / f))) }, (_, i) => {
  const hz = f * (i + 1);
  const formant = Math.exp(-(((hz - 620) / 240) ** 2)) + 0.55 * Math.exp(-(((hz - 1100) / 260) ** 2)) + 0.03 * Math.exp(-(((hz - 2600) / 400) ** 2));
  return (0.12 + formant) / Math.pow(i + 1, 0.8);
}));

class Mix {
  constructor() {
    this.L = new Float64Array(LEN); this.R = new Float64Array(LEN);
    this.SL = new Float64Array(LEN); this.SR_ = new Float64Array(LEN);
  }
  // write a mono voice with equal-power pan and a reverb send, wrapping round the loop
  put(start, buf, pan, send) {
    const i0 = ((Math.round(start * SR) % LEN) + LEN) % LEN;
    const a = ((pan + 1) * Math.PI) / 4, l = Math.cos(a), r = Math.sin(a);
    for (let k = 0; k < buf.length; k++) {
      const i = (i0 + k) % LEN, v = buf[k];
      this.L[i] += v * l; this.R[i] += v * r;
      this.SL[i] += v * l * send; this.SR_[i] += v * r * send;
    }
  }
}

// attack / release envelope in seconds
const env = (t, dur, a, r) => Math.min(1, t / a) ** 1.6 * (t > dur ? Math.max(0, 1 - (t - dur) / r) ** 1.8 : 1);

// ------------------------------------------------------------ instruments
function partials(dur, list, attack) {
  const N = Math.round(dur * SR);
  const out = new Float32Array(N);
  for (const [f, amp, decay, ph = 0] of list) {
    if (f > 15000) continue;
    const w = (TAU * f) / SR, k = Math.exp(-1 / (decay * SR));
    let e = amp, c = Math.cos(w), s = Math.sin(w), x = Math.cos(ph), y = Math.sin(ph);
    for (let i = 0; i < N; i++) {
      out[i] += y * e * Math.min(1, i / (attack * SR));
      const nx = x * c - y * s; y = x * s + y * c; x = nx;
      e *= k;
    }
  }
  const rel = Math.min(N, Math.round(0.02 * SR));
  for (let i = 0; i < rel; i++) out[N - 1 - i] *= i / rel;
  return out;
}
const musicBox = (m, vel) => {
  const f = mtof(m);
  return partials(2.2, [[f, vel, 0.55], [f * 1.002, vel * 0.35, 0.8], [f * 2.0, vel * 0.22, 0.22], [f * 3.01, vel * 0.12, 0.11], [f * 5.42, vel * 0.060, 0.045], [f * 8.93, vel * 0.022, 0.018]], 0.003);
};
const marimba = (m, vel) => {
  const f = mtof(m);
  return partials(0.9, [[f, vel, 0.20], [f * 2.0, vel * 0.07, 0.06], [f * 3.93, vel * 0.30, 0.040], [f * 9.2, vel * 0.055, 0.014], [f * 0.5, vel * 0.07, 0.12]], 0.003);
};
const bellTone = (m, vel, long = 1) => {
  const f = mtof(m);
  return partials(4.6 * long, [[f * 0.5, vel * 0.50, 2.2 * long], [f, vel, 1.5 * long], [f * 1.003, vel * 0.5, 1.8 * long], [f * 1.2, vel * 0.42, 1.0 * long], [f * 1.5, vel * 0.20, 0.8 * long],
    [f * 2.0, vel * 0.34, 0.75 * long], [f * 2.51, vel * 0.10, 0.35 * long], [f * 3.01, vel * 0.07, 0.25 * long], [f * 4.1, vel * 0.025, 0.12]], 0.006);
};
function pizz(m, vel, seed) {
  const f = mtof(m);
  const list = [];
  for (let h = 1; h <= 12; h++) list.push([f * h * (1 + 0.0004 * h * h), vel / Math.pow(h, 1.3), 0.34 / Math.pow(h, 0.85), h * 0.7]);
  const out = partials(0.8, list, 0.004);
  const r = rng(seed);
  let lp = 0;
  for (let i = 0; i < 0.012 * SR; i++) { lp += 0.18 * (r() * 2 - 1 - lp); out[i] += lp * vel * 0.5 * (1 - i / (0.012 * SR)); }
  return out;
}
// sustained voices from a wavetable, with ensemble detune, vibrato and a gentle low pass
function sustain(tab, m, dur, vel, { attack = 0.3, release = 0.5, voices = 3, detune = 0.0035, vib = 0.003, rate = 5.1, cutoff = 2400, seed = 1, swell = 0 } = {}) {
  const f = mtof(m), N = Math.round((dur + release) * SR), out = new Float32Array(N), r = rng(seed * 977 + m);
  for (let v = 0; v < voices; v++) {
    let ph = r() * TABLE;
    const df = f * (1 + (voices === 1 ? 0 : (v / (voices - 1) - 0.5) * 2 * detune));
    const vr = rate * (0.9 + 0.2 * r()), vp = r() * TAU;
    for (let i = 0; i < N; i++) {
      const t = i / SR;
      const inc = (df * (1 + vib * Math.sin(TAU * vr * t + vp) * Math.min(1, t / 0.5)) * TABLE) / SR;
      ph += inc; if (ph >= TABLE) ph -= TABLE;
      const k = ph | 0, fr = ph - k;
      out[i] += (tab[k] + (tab[k + 1] - tab[k]) * fr) / voices;
    }
  }
  const a = 1 - Math.exp((-TAU * cutoff * 1.2) / SR);
  let l1 = 0, l2 = 0, l3 = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    l1 += a * (out[i] - l1); l2 += a * (l1 - l2); l3 += a * (l2 - l3);
    out[i] = l3 * vel * env(t, dur, attack, release) * (1 + swell * Math.sin(Math.PI * Math.min(1, t / dur)));
  }
  return out;
}
// the watch's own voice: a small tuned click
function tick(freq, vel, seed) {
  const out = partials(0.05, [[freq, vel, 0.0065], [freq * 2.37, vel * 0.34, 0.0030], [freq * 0.5, vel * 0.30, 0.009]], 0.0012);
  const r = rng(seed);
  let lp = 0, hp = 0;
  for (let i = 0; i < 0.004 * SR; i++) { const w = r() * 2 - 1; lp += 0.30 * (w - lp); hp += 0.06 * (lp - hp); out[i] += (lp - hp) * vel * 0.55 * (1 - i / (0.004 * SR)); }
  return out;
}
// a wooden / brass mechanism knock
function knock(freq, vel, seed, decay = 0.05) {
  const out = partials(0.4, [[freq, vel, decay], [freq * 1.58, vel * 0.5, decay * 0.7], [freq * 2.74, vel * 0.2, decay * 0.4]], 0.002);
  const r = rng(seed);
  let lp = 0;
  for (let i = 0; i < 0.01 * SR; i++) { lp += 0.12 * (r() * 2 - 1 - lp); out[i] += lp * vel * 0.6 * (1 - i / (0.01 * SR)); }
  return out;
}
function timpani(m, vel, seed) {
  const f = mtof(m), N = Math.round(2.4 * SR), out = new Float32Array(N), r = rng(seed);
  let ph = 0, ph2 = 0, lp = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const fi = f * (1 + 0.06 * Math.exp(-t * 14));
    ph += (TAU * fi) / SR; ph2 += (TAU * fi * 1.5) / SR;
    lp += 0.02 * (r() * 2 - 1 - lp);
    out[i] = vel * Math.min(1, t / 0.008) * (Math.sin(ph) * Math.exp(-t / 0.55) + 0.4 * Math.sin(ph2) * Math.exp(-t / 0.28) + lp * 3 * Math.exp(-t / 0.04)) * Math.min(1, (N - i) / 2000);
  }
  return out;
}

// ------------------------------------------------------------ the score
function compose(mix) {
  const at = (bar, beat = 0) => GRID + bar * 2 + beat * BEAT;
  let seed = 11;
  const box = (t, note, vel, pan = -0.12) => mix.put(t, musicBox(n(note), vel), pan, 0.55);
  const pz = (t, note, vel, pan = 0.18) => mix.put(t, pizz(n(note), vel, seed++), pan, 0.30);
  const mar = (t, note, vel, pan) => mix.put(t, marimba(n(note), vel), pan, 0.32);
  const str = (t, note, dur, vel, pan, o = {}) => mix.put(t - 0.06, sustain(bow, n(note), dur, vel, { attack: 0.45, release: 0.7, voices: 4, cutoff: 1900, seed: seed++, ...o }), pan, 0.55);
  const hrn = (t, note, dur, vel, pan, o = {}) => mix.put(t - 0.03, sustain(horn, n(note), dur, vel, { attack: 0.16, release: 0.45, voices: 3, detune: 0.0022, vib: 0.002, cutoff: 1500, seed: seed++, ...o }), pan, 0.6);
  const chr = (t, note, dur, vel, pan) => mix.put(t - 0.1, sustain(choir(mtof(n(note))), n(note), dur, vel, { attack: 0.7, release: 0.9, voices: 5, detune: 0.006, vib: 0.006, rate: 5.4, cutoff: 2600, seed: seed++ }), pan, 0.75);
  const flt = (t, note, dur, vel, pan = -0.25) => mix.put(t - 0.01, sustain(flute, n(note), dur, vel, { attack: 0.05, release: 0.14, voices: 1, vib: 0.009, rate: 5.6, cutoff: 2600, seed: seed++ }), pan, 0.45);
  const clr = (t, note, dur, vel, pan = 0.28) => mix.put(t - 0.01, sustain(reed, n(note), dur, vel, { attack: 0.06, release: 0.16, voices: 1, vib: 0.003, cutoff: 2000, seed: seed++ }), pan, 0.4);
  const bass = (t, note, dur, vel) => mix.put(t, sustain(table([1, 0.35, 0.12, 0.04]), n(note), dur, vel, { attack: 0.09, release: 0.35, voices: 1, vib: 0.001, cutoff: 700, seed: seed++ }), 0, 0.12);

  // ---- the escapement: eight ticks a second, tick and tock, from the first frame to the last
  const loud = (t) => {
    // full in the watch, receding behind the town and the heavens, back for the reveal
    const pts = [[0, 1.0], [4.6, 1.0], [6.5, 0.55], [11, 0.40], [18, 0.22], [24, 0.17], [32.5, 0.16], [33.6, 0.30], [35.5, 0.9], [37, 1.0], [40, 1.0]];
    let i = 0;
    while (i < pts.length - 2 && t >= pts[i + 1][0]) i++;
    const [a, va] = pts[i], [b, vb] = pts[i + 1];
    return va + (vb - va) * Math.min(1, Math.max(0, (t - a) / (b - a)));
  };
  for (let k = 0; k < 320; k++) {
    const t = GRID + k * 0.125;
    const tock = k % 2;
    const accent = k % 4 === 0 ? 1.0 : tock ? 0.62 : 0.74;
    mix.put(t - 0.002, tick(tock ? 1567.98 : 2093.0, 0.105 * accent * loud(t), 400 + k), tock ? 0.16 : -0.16, 0.18);
    if (k % 4 === 0) mix.put(t - 0.002, tick(783.99, 0.07 * loud(t), 900 + k), 0, 0.2);
  }

  // ---- the watch: music box and pizzicato (bars 1-2 and the last three, which lead back round)
  const boxLine = {
    0: ['E5', 'G5', 'C6', 'G5', 'E6', 'C6', 'G5', 'C6'],
    1: ['E5', 'A5', 'C6', 'A5', 'E6', 'C6', 'A5', 'C6'],
    2: ['F5', 'A5', 'C6', 'A5', 'F6', null, 'C6', null],
    16: [null, null, 'C6', null, 'A5', null, 'F5', null],
    17: ['E5', null, 'G5', null, 'C6', 'G5', 'E6', 'C6'],
    18: ['F5', 'A5', 'D6', 'A5', 'C6', 'A5', 'F5', 'A5'],
    19: ['G5', 'B5', 'D6', 'B5', 'F6', 'D6', 'B5', 'G5'],
  };
  for (const [bar, notes] of Object.entries(boxLine)) {
    notes.forEach((note, i) => { if (note) box(at(Number(bar), i * 0.5), note, (i % 2 ? 0.15 : 0.19) * (Number(bar) === 2 ? 0.8 : 1), i % 2 ? -0.05 : -0.2); });
  }
  for (const bar of [0, 1, 2, 17, 18, 19]) {
    const [, root, tri] = CHORDS[bar];
    pz(at(bar, 0), root, 0.30, 0.05);
    pz(at(bar, 1), tri[0], 0.13, 0.28); pz(at(bar, 1), tri[1], 0.10, 0.34);
    pz(at(bar, 2), root, 0.20, 0.05);
    pz(at(bar, 3), tri[1], 0.13, 0.28); pz(at(bar, 3), tri[2], 0.10, 0.34);
  }
  // a soft bed under the watch so the loop never falls silent between notes
  for (const bar of [0, 1, 17, 18, 19]) CHORDS[bar][2].forEach((note, i) => str(at(bar), note, 2.0, 0.034, [-0.35, 0.05, 0.35][i], { attack: 0.5, release: 0.6, cutoff: 1300 }));

  // ---- the tower: strings, and a warm bell on the pendulum's beat
  for (let bar = 2; bar <= 5; bar++) {
    const [, root, tri] = CHORDS[bar];
    const v = [0.060, 0.082, 0.095, 0.075][bar - 2];
    str(at(bar), root.replace('2', '3'), 2.0, v * 1.15, 0.12);
    tri.forEach((note, i) => str(at(bar), note, 2.0, v, [-0.4, 0.0, 0.4][i]));
    bass(at(bar), root, 1.8, 0.062);
  }
  // a rising breath of strings into the great bell
  str(8.62, 'G4', 1.35, 0.050, -0.3, { attack: 1.2, release: 0.6, cutoff: 1700 });
  str(8.62, 'D5', 1.35, 0.045, 0.3, { attack: 1.25, release: 0.6, cutoff: 2000 });
  // melody of the strings above the movement
  [[3, 0, 'B4', 2], [3, 2, 'D5', 2], [4, 0, 'E5', 3], [4, 3, 'G5', 1], [5, 0, 'E5', 2]].forEach(([b, bt, note, d]) => str(at(b, bt), note, d * BEAT, 0.075, -0.1, { attack: 0.2, release: 0.35, cutoff: 2400 }));
  for (const [t, note, vel] of [[4.0, 'C4', 0.07], [6.0, 'G3', 0.135], [8.0, 'C4', 0.15]]) mix.put(t, bellTone(n(note), vel), -0.08, 0.5);
  mix.put(10.0, bellTone(n('C4'), 0.21, 1.15), 0.06, 0.62);       // the great bell, struck on screen
  mix.put(10.0, bellTone(n('G4'), 0.075), -0.25, 0.6);
  for (const t of [4.0, 6.0, 8.0, 10.0]) { mix.put(t + 0.01, knock(196, 0.085 * (t < 5 ? 0.4 : 1), 70 + t), 0.2, 0.35); mix.put(t + 0.30, knock(392, 0.045 * (t < 5 ? 0.4 : 1), 90 + t, 0.03), 0.24, 0.35); }

  // ---- the town: interlocking marimba and woodwinds
  for (let bar = 5; bar <= 8; bar++) {
    const [, root, tri] = CHORDS[bar];
    const up = tri.map((x) => x.replace(/\d/, (d) => String(Number(d) + 1)));
    const pat = [0, 2, 1, 2, 0, 1, 2, 1, 0, 2, 1, 2, 2, 1, 0, 1];
    const sw = bar === 5 ? 0.6 : 1;
    for (let i = 0; i < 16; i++) {
      if (i % 2 === 0) mar(at(bar, i * 0.25), tri[pat[i]], 0.165 * sw * (i % 4 === 0 ? 1 : 0.7), -0.34);
      else mar(at(bar, i * 0.25), up[pat[i]], 0.095 * sw, 0.38);
    }
    for (const b of [0, 1.5, 3]) mar(at(bar, b), root.replace('2', '3'), 0.20, 0.0);
    bass(at(bar), root, 0.9, 0.072); bass(at(bar, 2), root, 0.8, 0.056);
    tri.forEach((note, i) => str(at(bar), note, 2.0, 0.038 + 0.006 * (bar - 5), [-0.45, 0, 0.45][i], { cutoff: 1500 }));
  }
  const fl = [[5, 2, 'E5', 0.5], [5, 2.5, 'A5', 0.5], [5, 3, 'C6', 1], [6, 0, 'A5', 1.5], [6, 1.5, 'F5', 0.5], [6, 2, 'A5', 1], [6, 3, 'C6', 1], [7, 0, 'B5', 1.5], [7, 1.5, 'G5', 0.5], [7, 2, 'D6', 2], [8, 0, 'C6', 1], [8, 1, 'A5', 1], [8, 2, 'E6', 1.5], [8, 3.5, 'D6', 0.5]];
  fl.forEach(([b, bt, note, d]) => flt(at(b, bt), note, d * BEAT * 0.92, 0.075));
  const cl = [[6, 0, 'C5', 2], [6, 2, 'D5', 1], [6, 3, 'E5', 1], [7, 0, 'D5', 2], [7, 2, 'G4', 1], [7, 3, 'B4', 1], [8, 0, 'E5', 2], [8, 2, 'C5', 2]];
  cl.forEach(([b, bt, note, d]) => clr(at(b, bt), note, d * BEAT * 0.95, 0.062));
  // bridges swinging to their timetable
  for (const [t, f] of [[11.6, 261.6], [13.1, 329.6], [14.6, 261.6], [16.1, 392]]) mix.put(t, knock(f, 0.05, 130 + (t | 0), 0.08), t % 3 < 1.5 ? -0.4 : 0.4, 0.5);
  mix.put(14.0, bellTone(n('A3'), 0.075), -0.3, 0.7);      // the town's master pendulum

  // ---- the planet and the orrery: full orchestra, a slow broad tune over the ticking
  const lift = { 9: 0.72, 10: 0.82, 11: 0.88, 12: 0.92, 13: 1.0, 14: 1.12, 15: 1.0, 16: 0.7 };
  for (let bar = 9; bar <= 16; bar++) {
    const [, root, tri] = CHORDS[bar];
    const g = lift[bar];
    str(at(bar), root.replace('2', '3'), 2.0, 0.095 * g, 0.2);
    tri.forEach((note, i) => str(at(bar), note, 2.0, 0.070 * g, [-0.5, -0.1, 0.45][i], { cutoff: 1900, vib: 0.0045 }));
    chr(at(bar), tri[0], 1.9, 0.040 * g, -0.3); chr(at(bar), tri[2], 1.9, 0.034 * g, 0.3);
    bass(at(bar), root, 1.85, 0.092 * g);
    hrn(at(bar), tri[0].replace('4', '3').replace('5', '4'), 1.8, 0.055 * g, 0.34, { attack: 0.3 });
    // harp-like pizzicato rolling over the chord
    [tri[0], tri[1], tri[2], tri[0].replace(/\d/, (d) => String(Number(d) + 1))].forEach((note, i) => { pz(at(bar, i * 0.5) + 0.0, note, 0.085 * g, -0.4 + i * 0.1); pz(at(bar, 2 + i * 0.5), note, 0.065 * g, -0.1 + i * 0.12); });
  }
  const tune = [[9, 0, 'A4', 2], [9, 2, 'C5', 1], [9, 3, 'D5', 1], [10, 0, 'E5', 3], [10, 3, 'D5', 1], [11, 0, 'D5', 2], [11, 2, 'B4', 2], [12, 0, 'C5', 2], [12, 2, 'E5', 2], [13, 0, 'F5', 2], [13, 2, 'E5', 1], [13, 3, 'D5', 1], [14, 0, 'G5', 4], [15, 0, 'F5', 2], [15, 2, 'D5', 2], [16, 0, 'C5', 2], [16, 2, 'A4', 1.6]];
  tune.forEach(([b, bt, note, d]) => {
    const g = lift[b];
    hrn(at(b, bt), note, d * BEAT * 0.96, 0.108 * g, -0.12, { cutoff: 1450, swell: 0.12, vib: 0.004 });
    str(at(b, bt), note.replace(/\d/, (x) => String(Number(x) + 1)), d * BEAT * 0.96, 0.034 * g, 0.12, { attack: 0.2, release: 0.4, cutoff: 1750, vib: 0.0065 });
  });
  mix.put(at(9), timpani(n('F2'), 0.17, 501), 0, 0.5);
  mix.put(at(14), timpani(n('C2'), 0.21, 503), 0, 0.55);
  mix.put(at(14), bellTone(n('C5'), 0.07), 0.2, 0.7);
  mix.put(at(15, 3.5), timpani(n('G2'), 0.07, 505), 0, 0.5);
  // glints of the gems: high notes of the music box, far away
  for (const [b, bt, note] of [[12, 1, 'E6'], [12, 3, 'A6'], [13, 1.5, 'F6'], [14, 1, 'G6'], [14, 2, 'E6'], [14, 3, 'C6'], [15, 1, 'D6']]) box(at(b, bt), note, 0.055, bt % 2 ? 0.4 : -0.4);
  // the planets come to rest: one soft catch before the balance is released
  mix.put(33.43, knock(523.25, 0.085, 611, 0.06), 0.1, 0.5);
  mix.put(33.49, knock(1046.5, 0.05, 612, 0.04), -0.1, 0.5);
}

// ------------------------------------------------------------ room, tone and level
function reverb(mix) {
  const lens = [1423, 1637, 1867, 2053, 2251, 2399, 2687, 2939];
  const fb = lens.map((l) => Math.pow(10, (-3 * l) / (2.1 * SR)));
  const lines = lens.map((l) => new Float64Array(l));
  const idx = lens.map(() => 0), lp = lens.map(() => 0);
  const outL = new Float64Array(LEN), outR = new Float64Array(LEN);
  const apL = [new Float64Array(241), new Float64Array(383)], apR = [new Float64Array(263), new Float64Array(409)];
  const api = [0, 0, 0, 0];
  const allpass = (buf, k, x) => { const i = api[k]; const d = buf[i]; const y = d - 0.6 * x; buf[i] = x + 0.6 * y; api[k] = (i + 1) % buf.length; return y; };
  const v = new Float64Array(8);
  const PRE = 8 * SR;
  for (let j = -PRE; j < LEN; j++) {
    const i = (j + LEN) % LEN;
    let inL = allpass(apL[1], 1, allpass(apL[0], 0, mix.SL[i]));
    let inR = allpass(apR[1], 3, allpass(apR[0], 2, mix.SR_[i]));
    for (let k = 0; k < 8; k++) { const o = lines[k][idx[k]]; lp[k] += 0.42 * (o - lp[k]); v[k] = lp[k]; }
    if (j >= 0) { outL[i] = (v[0] - v[2] + v[4] - v[6] + v[1] * 0.5) * 0.30; outR[i] = (v[1] - v[3] + v[5] - v[7] + v[0] * 0.5) * 0.30; }
    // Hadamard feedback
    for (let h = 1; h < 8; h *= 2) for (let a = 0; a < 8; a += h * 2) for (let b = a; b < a + h; b++) { const x = v[b], y = v[b + h]; v[b] = x + y; v[b + h] = x - y; }
    for (let k = 0; k < 8; k++) {
      lines[k][idx[k]] = (k % 2 ? inR : inL) * 0.5 + v[k] * fb[k] * 0.35355339;
      idx[k] = (idx[k] + 1) % lens[k];
    }
  }
  for (let i = 0; i < LEN; i++) { mix.L[i] += outL[i]; mix.R[i] += outR[i]; }
}

function biquad(x, b0, b1, b2, a1, a2, pre = 2 * SR) {
  const out = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const L = x.length;
  for (let j = -pre; j < L; j++) {
    const i = (j + L) % L, v = x[i];
    const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y;
    if (j >= 0) out[i] = y;
  }
  return out;
}
function rbj(type, f, q, gainDb = 0) {
  const w = (TAU * f) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, gainDb / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
  else if (type === 'lowshelf') {
    const k = 2 * Math.sqrt(A) * al;
    b0 = A * (A + 1 - (A - 1) * c + k); b1 = 2 * A * (A - 1 - (A + 1) * c); b2 = A * (A + 1 - (A - 1) * c - k);
    a0 = A + 1 + (A - 1) * c + k; a1 = -2 * (A - 1 + (A + 1) * c); a2 = A + 1 + (A - 1) * c - k;
  } else {
    const k = 2 * Math.sqrt(A) * al;
    b0 = A * (A + 1 + (A - 1) * c + k); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - k);
    a0 = A + 1 - (A - 1) * c + k; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - k;
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

// ITU-R BS.1770 integrated loudness of a stereo pair at 48 kHz
export function loudness(L, R) {
  const k = (x) => biquad(biquad(x, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585), 1, -2, 1, -1.99004745483398, 0.99007225036621);
  const a = k(L), b = k(R);
  const blk = 0.4 * SR, hop = 0.1 * SR, z = [];
  for (let s = 0; s + blk <= a.length; s += hop) {
    let e = 0;
    for (let i = s; i < s + blk; i++) e += a[i] * a[i] + b[i] * b[i];
    z.push(e / blk);
  }
  const lk = (p) => -0.691 + 10 * Math.log10(p);
  const abs = z.filter((p) => lk(p) > -70);
  const rel = lk(abs.reduce((s, p) => s + p, 0) / abs.length) - 10;
  const gated = abs.filter((p) => lk(p) > rel);
  return lk(gated.reduce((s, p) => s + p, 0) / gated.length);
}

// four times oversampled peak around each sample
function truePeaks(x) {
  const T = 12, phases = [];
  for (let p = 1; p < 4; p++) {
    const h = [];
    for (let k = -T + 1; k <= T; k++) {
      const u = k - p / 4;
      h.push((Math.sin(Math.PI * u) / (Math.PI * u)) * (0.5 + 0.5 * Math.cos((Math.PI * u) / T)));
    }
    phases.push(h);
  }
  const L = x.length, out = new Float32Array(L);
  for (let i = 0; i < L; i++) {
    let m = Math.abs(x[i]);
    if (m > 0.2 || Math.abs(x[(i + 1) % L]) > 0.2) {
      for (const h of phases) {
        let v = 0;
        for (let k = -T + 1, j = 0; k <= T; k++, j++) v += x[(i + k + L) % L] * h[j];
        m = Math.max(m, Math.abs(v));
      }
    }
    out[i] = m;
  }
  return out;
}

function limit(L, R, ceiling) {
  const a = truePeaks(L), b = truePeaks(R);
  const N = L.length, need = new Float32Array(N);
  for (let i = 0; i < N; i++) { const p = Math.max(a[i], b[i]); need[i] = p > ceiling ? ceiling / p : 1; }
  const look = Math.round(0.004 * SR);
  const held = new Float32Array(N);
  for (let i = 0; i < N; i++) held[i] = 1;
  for (let i = 0; i < N; i++) if (need[i] < 1) for (let k = -look; k <= look; k++) { const j = (i + k + N) % N; if (need[i] < held[j]) held[j] = need[i]; }
  const rel = Math.exp(-1 / (0.09 * SR));
  let g = 1;
  const env2 = new Float32Array(N);
  for (let j = -SR; j < N; j++) { const i = (j + N) % N; g = held[i] < g ? held[i] : 1 - (1 - g) * rel; if (g > held[i]) g = Math.min(g, 1); if (j >= 0) env2[i] = Math.min(g, held[i]); }
  // smooth the attack so the gain never steps
  let acc = 0;
  const win = look;
  for (let k = -win; k <= 0; k++) acc += env2[(k + N) % N];
  const sm = new Float32Array(N);
  for (let i = 0; i < N; i++) { sm[i] = acc / (win + 1); acc += env2[(i + 1) % N] - env2[(i - win + N) % N]; }
  for (let i = 0; i < N; i++) { const gg = Math.min(sm[i], held[i]); L[i] *= gg; R[i] *= gg; }
}

// the arc of the piece in decibels: close and small in the watch, broadest among the planets
const RIDE = [[0, -3.9], [4.2, -3.9], [6.2, 0.2], [10, 0.4], [11, 0], [16.8, 0.3], [18.2, 5.6], [21, 6.0], [24, 4.4], [27, 4.6], [28.6, 5.0], [31, 3.8], [32.6, 2.6], [34.2, -1.6], [36, -3.9], [40, -3.9]];
function ride(L, R) {
  let k = 0;
  for (let i = 0; i < LEN; i++) {
    const t = i / SR;
    while (k < RIDE.length - 2 && t >= RIDE[k + 1][0]) k++;
    const [a, va] = RIDE[k], [b, vb] = RIDE[k + 1];
    let u = Math.min(1, Math.max(0, (t - a) / (b - a)));
    u = u * u * (3 - 2 * u);
    const g = Math.pow(10, (va + (vb - va) * u) / 20);
    L[i] *= g; R[i] *= g;
  }
}

export function renderScore({ target = -14.0 } = {}) {
  const mix = new Mix();
  compose(mix);
  reverb(mix);
  let { L, R } = mix;
  ride(L, R);
  const chain = [
    rbj('hp', 42, 0.707), rbj('hp', 30, 0.707),
    rbj('lowshelf', 160, 0.707, -2.0),
    rbj('peak', 320, 0.9, -1.0),
    rbj('peak', 1100, 0.8, -1.5),
    rbj('highshelf', 2900, 0.707, 3.5),
    rbj('lp', 13500, 0.707),
  ];
  for (const c of chain) { L = biquad(L, ...c); R = biquad(R, ...c); }
  // remove any offset
  for (const x of [L, R]) { let m = 0; for (let i = 0; i < LEN; i++) m += x[i]; m /= LEN; for (let i = 0; i < LEN; i++) x[i] -= m; }
  for (let pass = 0; pass < 3; pass++) {
    const gain = Math.pow(10, (target - loudness(L, R)) / 20);
    for (let i = 0; i < LEN; i++) { L[i] *= gain; R[i] *= gain; }
    limit(L, R, Math.pow(10, -1.8 / 20));
  }
  return { sampleRate: SR, left: Float32Array.from(L), right: Float32Array.from(R) };
}

export function encodeWav({ sampleRate, left, right }) {
  const N = left.length, buf = new ArrayBuffer(44 + N * 4), v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + N * 4, true); str(8, 'WAVE'); str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, N * 4, true);
  const r = rng(4242);
  for (let i = 0; i < N; i++) {
    const d1 = (r() - r()) / 32768, d2 = (r() - r()) / 32768;
    v.setInt16(44 + i * 4, Math.max(-32768, Math.min(32767, Math.round((left[i] + d1) * 32767))), true);
    v.setInt16(46 + i * 4, Math.max(-32768, Math.min(32767, Math.round((right[i] + d2) * 32767))), true);
  }
  return buf;
}
