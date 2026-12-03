// The soundtrack of "Army ants: the living bridge and the living nest".
// Everything is synthesised here from seeded random numbers; every cue time comes from audio/cues.json,
// which extract_cues.mjs derives from the film's own timing code.   node audio/synth.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SR, FPS, SPF, DUR, LEN, TAU, clamp, lerp, smooth, db, toDb, rng, Biquad, Bus, reverb, pinkNoise, wander, loudness, truePeak, limit, writeWav } from './dsp.mjs';
import * as V from './voices.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const C = JSON.parse(fs.readFileSync(path.join(HERE, 'cues.json'), 'utf8'));
fs.mkdirSync(path.join(ROOT, 'work'), { recursive: true });
// measurement switches used by verify.mjs (neither changes the delivered mix)
const MUTE_HITS = process.argv.includes('--mute-hits');
const ONLY_HIT = Number((process.argv.find(a => a.startsWith('--only-hit=')) || '--only-hit=-1').slice(11));
const PREMASTER = (process.argv.find(a => a.startsWith('--premaster=')) || '').slice(12) || null;

// ---------------------------------------------------------------- timing helpers
const at = frame => frame * SPF;                                  // first sample of a picture frame
const frameOf = t => Math.ceil(t * FPS - 1e-6);                   // first frame that shows an event at time t
// dense events keep their sub-frame spacing, but always sound inside the window of the frame that first shows them
const dense = t => { const f = frameOf(t), frac = clamp(t * FPS - (f - 1), 0, 1); return f * SPF + Math.floor(frac * (SPF - 120)); };
const S = sec => Math.round(sec * SR);
const near = (d, ref) => 1 / (1 + (d / ref) ** 2);
const panOf = p => clamp(p, -1, 1) * 0.82;
const CUT = C.shots[1].from;                                       // hard cut, raid -> bridge
const DIS = C.dissolves[0];
const mixK = t => smooth(DIS.at - DIS.half, DIS.at + DIS.half, t); // the picture's own dissolve curve
const frames = (list, key) => t => {                               // per-frame film data, linearly interpolated
  const x = t * FPS - list[0].n, i = clamp(Math.floor(x), 0, list.length - 1), j = Math.min(list.length - 1, i + 1);
  return lerp(key(list[i]), key(list[j]), clamp(x - i));
};

// ---------------------------------------------------------------- buses
const bus = {};
for (const n of ['day', 'dusk', 'raid', 'prey', 'bridge', 'nest', 'hum', 'inside', 'score', 'sendForest', 'sendClose', 'sendNest', 'sendScore']) bus[n] = new Bus(n);
const put = (b, sample, mono, gain, pan = 0, send = null, amount = 0) => { b.add(sample, mono, gain, pan); if (send && amount) bus[send].add(sample, mono, gain * amount, pan * 0.7); };

// the cue sheet: every headline hit, with the dry sound kept so verify.mjs can find it in the finished file
const sheet = [], templates = [];
function hit(b, frame, mono, gain, pan, label, { send = null, amount = 0, offset = 0 } = {}) {
  const sample = at(frame) + offset;
  if (!MUTE_HITS && (ONLY_HIT < 0 || ONLY_HIT === templates.length)) put(b, sample, mono, gain, pan, send, amount);
  sheet.push({ frame, time: +(frame / FPS).toFixed(4), sample, label, bus: b.name, gain: +gain.toFixed(4), tpl: templates.length });
  templates.push(mono);
}
const cue = (frame, label) => sheet.push({ frame, time: +(frame / FPS).toFixed(4), sample: at(frame), label, bus: 'bed' });

// scatter grains with a time-varying density (events per second)
function scatter(R, from, to, density, fire) {
  const step = 0.004;
  for (let t = from; t < to; t += step) {
    let n = density(t) * step;
    while (n > 0) { if (n >= 1 || R() < n) { const tt = t + R() * step; if (tt < to) fire(tt); } n -= 1; }
  }
}
// continuous filtered noise with a gain curve
function bed(b, from, to, name, { type = 'bp', f = 1000, q = 0.7, hp = 0, gain, flutter = 0, rate = 12, width = 1 }) {
  for (const side of [0, 1]) {
    const R = rng(`${name}-${side}`), noise = pinkNoise(R), flt = new Biquad(type, f, q), high = hp ? new Biquad('hp', hp, 0.7) : null, w = wander(R, rate);
    const out = side ? b.R : b.L;
    let g = 0, target = gain(from);
    for (let i = S(from); i < Math.min(LEN, S(to)); i++) {
      if (i % 64 === 0) target = gain(i / SR);
      g += (target - g) * 0.02;
      let v = flt.p(noise()); if (high) v = high.p(v);
      out[i] += v * g * (1 + flutter * w()) * (side ? width : 1);
    }
  }
}

// ================================================================ THE FOREST BY DAY  (0 s to the dissolve)
{
  const end = DIS.at + DIS.half, R = rng('day');
  bed(bus.day, 0, end, 'air', { type: 'lp', f: 620, hp: 90, gain: () => 0.085, flutter: 0.35, rate: 0.6 });
  bed(bus.day, 0, end, 'canopy', { type: 'bp', f: 5200, q: 0.5, gain: () => 0.012, flutter: 0.3, rate: 1.5 });
  // tree crickets: continuous soft trills that breathe in and out
  for (const [f, rate, pan, g] of [[3140, 41, -0.62, 0.0052], [2760, 35, 0.7, 0.0044], [3620, 47, 0.22, 0.0027]]) {
    const w = wander(R, 0.7), ph = R() * TAU;
    for (let i = 0; i < S(end); i++) {
      const t = i / SR, am = Math.pow(0.5 + 0.5 * Math.sin(ph + TAU * rate * t), 3), v = Math.sin(TAU * f * t) * am * g * (0.6 + 0.4 * w());
      bus.day.L[i] += v * (1 - pan) / 2; bus.day.R[i] += v * (1 + pan) / 2;
    }
  }
  for (const [f, period, pulses, pan, g] of [[4420, 0.47, 3, -0.85, 0.011], [4980, 0.61, 4, 0.55, 0.009], [4650, 0.83, 3, 0.86, 0.007], [5230, 0.97, 4, -0.34, 0.006]]) {
    for (let t = R.range(0, period); t < end; t += period * R.range(0.85, 1.2)) put(bus.day, S(t), V.chirp(R, f, pulses), g * R.range(0.7, 1.1), pan, 'sendForest', 0.35);
  }
  for (const [f, period, n, pan, g] of [[7900, 1.35, 3, 0.4, 0.0085], [9100, 1.72, 2, -0.55, 0.0065], [6900, 2.15, 4, -0.1, 0.0055]]) {
    for (let t = R.range(0.1, period); t < end; t += period * R.range(0.85, 1.25)) put(bus.day, S(t), V.rasp(R, f, n), g, pan, 'sendForest', 0.4);
  }
  // distant birds. Antbirds follow army-ant raids, so their rising whistles open the film.
  const antbird = (t0, pan, g, base) => { let t = t0; for (let k = 0; k < 8; k++) { const f = base * (1 + 0.052 * k - 0.006 * k * k * 0.5); put(bus.day, S(t), V.whistle(R, 0.085 - k * 0.004, [f * 1.07, f * 1.02, f * 0.94], 0.1), g * (0.55 + 0.45 * Math.sin(Math.PI * (k + 1) / 9.5)), pan, 'sendForest', 1.1); t += 0.135 - k * 0.0085; } };
  const trogon = (t0, pan, g) => { for (let k = 0; k < 4; k++) put(bus.day, S(t0 + k * 0.235), V.whistle(R, 0.12, [760, 835, 745], 0.22, 0.05), g * (1 - k * 0.1), pan, 'sendForest', 1.2); };
  const wren = (t0, pan, g) => { const notes = [[0, 0.11, [1750, 2350, 2300]], [0.15, 0.07, [2900, 2500, 2150]], [0.25, 0.17, [1900, 1880, 2750]], [0.47, 0.09, [2450, 3050, 2800]]]; for (const [dt, len, c] of notes) put(bus.day, S(t0 + dt), V.whistle(R, len, c, 0.14, 0.015, 0.004), g, pan, 'sendForest', 0.9); };
  antbird(0.34, 0.58, 0.030, 2050); trogon(1.92, -0.72, 0.022); antbird(3.62, -0.5, 0.017, 2280);
  wren(5.62, 0.66, 0.021); trogon(8.12, 0.45, 0.017); wren(9.38, -0.7, 0.016); antbird(10.52, 0.3, 0.014, 1930);
  for (let t = 0.8; t < end - 0.3; t += R.range(0.7, 1.9)) { const f = R.range(4200, 6400); put(bus.day, S(t), V.whistle(R, R.range(0.035, 0.06), [f, f * R.range(1.08, 1.3), f * 0.96], 0.06), R.range(0.004, 0.009), R.bi() * 0.9, 'sendForest', 1.0); }
  // water: drops off the leaves
  for (let t = 0.22; t < end; t += R.range(0.18, 1.05)) {
    const d = R.range(0.25, 1), f = R.log(820, 2400);
    put(bus.day, S(t), V.drip(R, f, R.range(0.5, 1.2), R.range(0.012, 0.03)), 0.05 * d * d + 0.008, R.bi() * 0.92, 'sendForest', 0.55);
    if (R() < 0.35) put(bus.day, S(t + R.range(0.004, 0.02)), V.crackle(R, 0.018, 3, 1800, 5200), 0.014 * d, R.bi() * 0.9, 'sendForest', 0.4);
  }
  bus.day.shape(t => (t < DIS.at - DIS.half ? 1 : Math.sqrt(1 - mixK(t))));
}
cue(0, 'rainforest day bed starts: canopy air, tree and field crickets, katydids, drips');
cue(frameOf(0.34), 'distant antbird: rising whistles (antbirds follow army-ant raids); trogon and wren phrases later');

// ================================================================ DUSK  (the dissolve to the end)
{
  const start = DIS.at - DIS.half, R = rng('dusk');
  bed(bus.dusk, start, DUR, 'dusk-air', { type: 'lp', f: 430, hp: 80, gain: () => 0.075, flutter: 0.3, rate: 0.5 });
  // cicadas: pulsed, narrow bands that swell at sundown and then hand over to the frogs
  for (const [fc, rate, pan, g, peak] of [[4350, 108, -0.66, 1.0, 12.7], [5080, 142, 0.58, 0.85, 13.3], [5760, 176, 0.12, 0.55, 12.35], [3920, 96, 0.82, 0.6, 14.0], [6420, 205, -0.28, 0.35, 13.0]]) {
    const bp = new Biquad('bp', fc, 11), bp2 = new Biquad('bp', fc * 1.012, 14), w = wander(R, 2.2), ph = R() * TAU, off = R() * TAU;
    for (let i = S(start); i < LEN; i++) {
      const t = i / SR;
      const env = smooth(start, peak, t) * (0.22 + 0.78 * (1 - smooth(peak + 0.7, peak + 3.8, t))) * (0.78 + 0.22 * Math.sin(TAU * 0.55 * t + off));
      const am = Math.pow(0.5 + 0.5 * Math.sin(ph + TAU * rate * t + 1.4 * Math.sin(TAU * 6.3 * t)), 3);
      const v = (bp2.p(bp.p(R.bi())) * 3.2 + 0.12 * Math.sin(TAU * fc * t + 2 * w())) * am * env * 0.040 * g;
      bus.dusk.L[i] += v * (1 - pan) / 2; bus.dusk.R[i] += v * (1 + pan) / 2;
    }
  }
  // tink frogs calling and answering
  for (const [f, first, period, pan, g] of [[2640, 12.42, 0.86, -0.72, 0.034], [2935, 12.97, 1.12, 0.66, 0.028], [3240, 13.74, 0.95, 0.18, 0.019], [2470, 14.58, 1.31, -0.28, 0.022], [3480, 16.1, 0.74, 0.84, 0.012]]) {
    for (let t = first; t < 23.9; t += period * R.range(0.82, 1.22)) put(bus.dusk, S(t), V.tinkFrog(R, f * R.range(0.995, 1.006)), g * R.range(0.75, 1.1), pan, 'sendForest', 0.55);
  }
  for (const [pitch, first, period, pan, g] of [[1.0, 13.18, 1.93, 0.5, 0.034], [0.83, 14.43, 2.37, -0.6, 0.029], [1.17, 22.62, 0.9, -0.15, 0.02]]) {
    for (let t = first; t < 23.75; t += period * R.range(0.85, 1.2)) put(bus.dusk, S(t), V.whoopFrog(R, pitch), g, pan, 'sendForest', 0.6);
  }
  for (const [f, first, period, pan, g] of [[1120, 14.17, 1.47, -0.44, 0.022], [930, 15.36, 1.86, 0.74, 0.019], [1330, 16.88, 1.18, -0.86, 0.012]]) {
    for (let t = first; t < 23.8; t += period * R.range(0.8, 1.25)) put(bus.dusk, S(t), V.croakFrog(R, f), g, pan, 'sendForest', 0.55);
  }
  scatter(R, 12.8, 23.85, t => 4.5 * smooth(12.8, 15.5, t), t => { const f = R.range(3550, 4150); put(bus.dusk, S(t), V.whistle(R, 0.055, [f * 0.9, f, f * 1.06], 0.05), R.range(0.0035, 0.0085), R.bi(), 'sendForest', 0.7); });
  for (const [f, period, pulses, pan, g, first] of [[4120, 0.52, 3, 0.9, 0.0125, 13.4], [4560, 0.43, 4, -0.9, 0.0105, 14.1], [4810, 0.69, 3, 0.36, 0.0075, 15.0], [3890, 0.88, 5, -0.52, 0.007, 12.9]]) {
    for (let t = first; t < 23.9; t += period * R.range(0.9, 1.12)) put(bus.dusk, S(t), V.chirp(R, f, pulses, 0.015, 0.014), g * smooth(first, first + 1.6, t), pan, 'sendForest', 0.3);
  }
  for (let t = 12.3; t < 23.8; t += R.range(0.5, 2.1)) put(bus.dusk, S(t), V.drip(R, R.log(700, 1900), R.range(0.5, 1.1), R.range(0.015, 0.034)), R.range(0.012, 0.038), R.bi() * 0.9, 'sendForest', 0.65);
}
cue(C.dissolveFrames[0], `dissolve (frames ${C.dissolveFrames[0]}-${C.dissolveFrames[1]}): day bed and bridge crossfade into dusk on the picture's own curve`);
cue(frameOf(12.42), 'dusk: cicadas swell, tink frogs begin; peepers, night crickets, whoop frogs and croaking frogs join from 12.8 s on');

// ================================================================ ACT 1: THE RAID  (0 to the cut at 5 s)
{
  const R = rng('raid'), F = C.raidField;
  const loom = frames(F, f => f.loom), maxLoom = Math.max(...F.map(f => f.loom));
  const right = frames(F, f => f.WR / Math.max(1e-6, f.WL + f.WR));
  const level = t => (0.2 + 0.8 * smooth(-0.3, 4.35, t)) * (0.7 + 0.3 * loom(t) / maxLoom); // the tide arriving
  const side = () => (R() < right(clamp(R.cur, 0, 4.96)) ? 1 : -1) * Math.pow(R(), 0.8) * 0.95;
  // thousands of tiny feet: granular, panned by where the visible ants are in each frame
  scatter(R, 0, CUT - 0.004, t => 650 + 4600 * level(t) ** 1.25, t => {
    R.cur = t;
    const amp = Math.exp(R.range(-2.3, 0)) ** 1.25;
    put(bus.raid, S(t), R.pick(V.RUSTLE), 0.062 * amp * level(t) ** 0.9, side(), 'sendClose', 0.18);
  });
  scatter(R, 0, CUT - 0.004, t => 90 + 760 * level(t) ** 1.4, t => { R.cur = t; put(bus.raid, S(t), R.pick(V.SOFT), R.range(0.03, 0.075) * level(t), side(), 'sendClose', 0.2); });
  scatter(R, 0, CUT - 0.08, t => 4 + 20 * level(t), t => { R.cur = t; put(bus.raid, S(t), R.pick(V.CRACKLE), R.range(0.02, 0.095) * level(t), side(), 'sendClose', 0.3); });
  bed(bus.raid, 0, CUT, 'rush', { type: 'bp', f: 2600, q: 0.55, hp: 800, gain: t => 0.2 * level(t) ** 1.8, flutter: 0.45, rate: 21 });
  bed(bus.raid, 0, CUT, 'weight', { type: 'bp', f: 430, q: 0.75, gain: t => 0.15 * level(t) ** 2.2, flutter: 0.3, rate: 9 });
  bus.raid.shape(t => (t < CUT - 0.004 ? 1 : t < CUT ? (CUT - t) / 0.004 : 0), 16);
  cue(0, 'raid: granular footfalls of thousands, panned and swelled from the visible ants (peaks just before the cut)');

  // the ants nearest the lens, foot by foot (touchdowns solved from the same gait phase as the picture)
  for (const s of C.heroSteps) {
    const g = 0.23 * s.size * near(s.d, 4.2) * s.walk * R.range(0.7, 1.1);
    const k = Math.floor(((s.id * 37 + s.leg * 11) % 97) / 97 * 60) + (s.id === 0 ? 0 : 90);
    put(bus.prey, dense(s.t), V.PATTER[(k + Math.floor(R() * 3)) % V.PATTER.length], g, panOf(s.pan), 'sendClose', 0.15);
  }
  const [open, wide, closing, shut] = C.heroJaws;
  hit(bus.prey, open.frame, V.creak(R, 1150, 9, 0.016), 0.085, panOf(open.pan), 'hero major starts to open its jaws (stridulating creak)', { send: 'sendClose', amount: 0.2 });
  hit(bus.prey, wide.frame, V.jawClack(R), 0.1, panOf(wide.pan), 'hero major: jaws wide (click)', { send: 'sendClose', amount: 0.25 });
  put(bus.prey, at(closing.frame), V.creak(R, 1500, 6, 0.014), 0.06, panOf(closing.pan), 'sendClose', 0.2);
  hit(bus.prey, shut.frame, V.jawClack(R), 0.3, panOf(shut.pan), 'hero major snaps its jaws shut', { send: 'sendClose', amount: 0.3 });

  // crickets: kick, wings, landing, and a rush of air when one passes the lens
  for (const k of C.crickets) {
    const seen = k.take.vis || k.land.vis || k.anyVis;
    const vf = on => (on ? 1 : 0.28);
    const p0 = k.take.vis ? panOf(k.take.pan) : clamp(k.take.pan * 2, -0.95, 0.95), p1 = k.land.vis ? panOf(k.land.pan) : clamp(k.land.pan * 2, -0.95, 0.95);
    const dMin = k.closest ? k.closest.d : Math.min(k.take.d, k.land.d);
    if (k.f0 < 150) {
      const g = 0.62 * k.size * near(k.take.d, 8) * vf(k.take.vis);
      if (k.take.vis) hit(bus.prey, k.f0, V.kickOff(R), g, p0, `cricket ${k.id + 1} leaps (hop ${k.hop + 1})`, { send: 'sendClose', amount: 0.35 });
      else put(bus.prey, at(k.f0), V.kickOff(R), g, p0, 'sendClose', 0.35);
      const air = Math.min(k.f1, 150) - k.f0;
      if (air > 2) {
        const w = V.wingFlutter(R, air / FPS, R.range(46, 64)), half = Math.floor(w.length / 2), gw = 0.15 * k.size * near(dMin, 6.5) * vf(seen);
        put(bus.prey, at(k.f0), w.subarray(0, half), gw, p0, 'sendClose', 0.2);
        put(bus.prey, at(k.f0) + half, w.subarray(half), gw, p1, 'sendClose', 0.2);
      }
    }
    if (k.f1 < 150) {
      const g = 0.6 * k.size * near(k.land.d, 7.5) * vf(k.land.vis);
      if (k.land.vis) hit(bus.prey, k.f1, V.leafThud(R, 1.25 - 0.3 * k.size), g, p1, `cricket ${k.id + 1} lands`, { send: 'sendClose', amount: 0.3 });
      else put(bus.prey, at(k.f1), V.leafThud(R, 1.25 - 0.3 * k.size), g, p1, 'sendClose', 0.3);
    }
    if (k.closest && k.anyVis && k.closest.d < 7.2) {
      const len = 0.34, centre = frameOf(k.closest.t), big = near(k.closest.d, 4.6);
      put(bus.prey, at(centre) - S(len * 0.5), V.whoosh(R, len, 420, 2300, 650, 0.5), 0.2 * big * k.size, panOf(k.closest.pan), 'sendClose', 0.25);
      if (k.closest.d < 4.5) cue(centre, `cricket ${k.id + 1} passes close to the lens (air rush peaks)`);
    }
  }
  // spiders: eight-legged skitter, every touchdown from the tetrapod gait the picture uses
  for (const s of C.spiderSteps) put(bus.prey, dense(s.t), V.SPIDER[(s.id * 13 + s.leg * 5) % V.SPIDER.length], 0.34 * s.size * near(s.d, 7) * s.walk * R.range(0.7, 1.15), panOf(s.pan), 'sendClose', 0.2);
  for (const s of C.scurries) if (s.frame > 0) {
    const g = 0.13 * s.size * near(s.d, 8) * (s.vis ? 1 : 0.3);
    const x = V.crackle(R, 0.16, 20, 900, 4800);
    if (s.vis) hit(bus.prey, s.frame, x, g, panOf(s.pan), `spider ${s.id + 1} bolts`, { send: 'sendClose', amount: 0.3 }); else put(bus.prey, at(s.frame), x, g, clamp(s.pan * 2, -0.9, 0.9));
  }
  cue(frameOf(C.spiderSteps[0].t), `spiders skitter: ${C.spiderSteps.length} on-screen foot touchdowns from their gait`);
}

// ================================================================ ACT 2: THE BRIDGE  (5 s to the dissolve)
{
  const R = rng('bridge'), F = C.bridgeFrames, end = DIS.at + DIS.half;
  const W = frames(F, f => f.W), right = frames(F, f => f.WR / Math.max(1e-6, f.WL + f.WR));
  const maxW = Math.max(...F.map(f => f.W));
  // every footfall of the traffic and of the recruits walking to and from their places
  const feet = (list, gain, offsetVoice) => {
    for (const [t, pan, d, seed, waiting] of list) {
      if (t < CUT) continue;
      const voice = (Math.floor(seed * 1999) + offsetVoice) % V.PATTER.length;
      put(bus.bridge, dense(t), V.PATTER[(voice + Math.floor(R() * 2)) % V.PATTER.length], gain * near(d, 2.9) * (waiting ? 0.45 : 1) * R.range(0.6, 1.2), panOf(pan), 'sendClose', 0.16);
    }
  };
  feet(C.bridgeSteps, 0.27, 0);
  feet(C.recruitSteps, 0.17, 71);
  // the dense texture under the countable feet: its weight follows how close the visible traffic is
  scatter(R, CUT, end, t => 150 + 760 * Math.sqrt(W(t) / maxW), t => {
    const pan = (R() < right(t) ? 1 : -1) * Math.pow(R(), 0.9) * 0.85, amp = Math.exp(R.range(-2.2, 0));
    put(bus.bridge, S(t), R() < 0.65 ? R.pick(V.PATTER) : R.pick(V.RUSTLE), (0.012 + 0.048 * Math.sqrt(W(t) / maxW)) * amp, pan, 'sendClose', 0.14);
  });
  bed(bus.bridge, CUT, end, 'legs', { type: 'bp', f: 3300, q: 0.8, hp: 1200, gain: t => 0.016 + 0.04 * Math.sqrt(W(t) / maxW), flutter: 0.5, rate: 26 });

  // claws: one latch on the frame each structural ant finishes hooking in, one on the frame it lets go
  const perFrame = new Map();
  const slotInFrame = f => { const n = perFrame.get(f) || 0; perFrame.set(f, n + 1); return Math.min(n * 131, 1100); };
  let headline = 0;
  for (const l of C.latches) {
    const first = l.t < 6.7, g = 0.2 * near(l.d, 5.2) * (l.vis ? 1 : 0.3) * (first ? 2.1 : 1) * (l.layer === 2 ? 0.7 : 1);
    const claw = V.CLAW[(l.slot * 17) % V.CLAW.length], off = slotInFrame(l.frame);
    if (first && l.vis && off === 0 && headline < 14) { headline++; hit(bus.bridge, l.frame, claw, g, panOf(l.pan), 'claws latch: first chain', { send: 'sendClose', amount: 0.35 }); }
    else put(bus.bridge, at(l.frame) + off, claw, g * R.range(0.75, 1.15), panOf(l.pan), 'sendClose', 0.22);
  }
  for (const l of C.releases) put(bus.bridge, at(l.frame) + slotInFrame(l.frame), V.UNHOOK[(l.slot * 7) % V.UNHOOK.length], 0.13 * near(l.d, 5) * (l.vis ? 1 : 0.3), panOf(l.pan), 'sendClose', 0.2);
  cue(frameOf(CUT), 'hard cut: the raid roar stops (only its short echo remains); close-up patter of legs and claws begins, footfall by footfall');
  cue(C.latches[0].frame, `claws hooking: ${C.latches.length} latches, each on the frame its ant hooks in`);
  cue(C.releases[0].frame, `claws letting go: ${C.releases.length} releases as the trailing edge is abandoned`);

  // the span takes strain and creaks while it migrates away from the apex
  const slide = frames(F, f => Math.max(0, f.slide));
  scatter(R, 7.0, end - 0.1, t => 15 * clamp(slide(t) / 0.8) * smooth(7.0, 8.2, t), t => put(bus.bridge, S(t), V.creak(R, R.log(230, 620), 3 + Math.floor(R() * 4), R.range(0.005, 0.011)), R.range(0.012, 0.032), R.bi() * 0.35, 'sendClose', 0.2));
  cue(frameOf(8.1), 'bridge migrates: soft fibrous creaks follow its speed');
  // first unbroken span: a knot pulling tight
  hit(bus.bridge, C.spanFrame, V.crackle(R, 0.09, 16, 900, 4200), 0.16, 0, 'first unbroken span from leaf to leaf (claws knit together)', { send: 'sendClose', amount: 0.4 });
  // riding across: air over the lens
  const ride = frames(F, f => clamp((f.camSpeed - 2) / 5) * clamp(1 - (f.camToBridge - 2.4) / 6));
  bed(bus.bridge, 9.9, end, 'ride', { type: 'bp', f: 520, q: 0.6, gain: t => 0.12 * ride(t) * smooth(9.9, 10.6, t), flutter: 0.2, rate: 3 });
  cue(frameOf(10.35), 'lens rides onto the bridge: the nearest feet come right up to the ear');
  bus.bridge.shape(t => (t < CUT ? 0 : t < CUT + 0.003 ? (t - CUT) / 0.003 : t < DIS.at - DIS.half ? 1 : Math.sqrt(1 - mixK(t))), 16);
}

// ================================================================ ACT 3: CLIMBING AND BUILDING
const NF = C.nestFrames, nf = key => frames(NF, key);
const insideness = (() => { const open = nf(f => Math.min(1, f.open)), dist = nf(f => f.camToFace); return t => (t < 18 ? 0 : open(t) * clamp((26 - dist(t)) / 15)); })();
{
  const R = rng('climb');
  const walk = nf(f => f.walkW), maxWalk = Math.max(...NF.map(f => f.walkW)), right = nf(f => f.walkR / Math.max(1e-6, f.walkL + f.walkR));
  const busy = t => (t < 18 ? clamp(walk(t) / maxWalk) : 0);
  const from = DIS.at - DIS.half;
  scatter(R, from, 17.98, t => 60 + 1900 * busy(t), t => put(bus.nest, S(t), R.pick(V.SOFT), 0.027 * Math.exp(R.range(-2, 0)) * (0.35 + 0.65 * Math.sqrt(busy(t))), (R() < right(t) ? 1 : -1) * R() * 0.9, 'sendForest', 0.25));
  bed(bus.nest, from, 18.05, 'climb', { type: 'bp', f: 1700, q: 0.55, hp: 600, gain: t => 0.075 * Math.sqrt(busy(t)), flutter: 0.4, rate: 13 });
  // ants hooking into the mass: ticks in proportion to how many settle in each frame
  const weight = Math.max(...NF.map(f => f.latchW));
  for (const f of NF) {
    if (f.n >= at(18) / SPF) break;
    const n = Math.round(f.arrived * 0.22);
    for (let k = 0; k < n; k++) put(bus.nest, at(f.n) + Math.floor(R() * (SPF - 200)), V.CLAW[Math.floor(R() * V.CLAW.length)], 0.017 * Math.sqrt(f.latchW / weight) * R.range(0.4, 1.2), (R() < f.latchR / Math.max(1e-6, f.latchL + f.latchR) ? 1 : -1) * R() * 0.8, 'sendForest', 0.2);
  }
  for (const [t, pan, d, ci, k] of C.chainLinks) put(bus.nest, dense(t), V.CLAW[(ci * 9 + k * 5) % V.CLAW.length], 0.044 * near(d, 17) * R.range(0.4, 1.1), panOf(pan), 'sendForest', 0.25);
  cue(frameOf(12.0), 'climbing columns: soft granular rustle, loudness and pan from the ants walking in view');
  cue(frameOf(C.chainLinks[0][0]), `chains drip from the log: a tiny claw tick as each of ${C.chainLinks.length} visible links hooks on`);
  cue(frameOf(13.0), 'curtain grows: settle ticks in proportion to the ants arriving in each frame');
  const mf = C.marks.floorStrandsFrame;
  hit(bus.nest, mf, V.creak(R, 340, 14, 0.024), 0.085, 0.25, 'strands start reaching for the forest floor (fibrous creak)', { send: 'sendForest', amount: 0.4 });
  hit(bus.nest, C.marks.curtainFullFrame, V.whoosh(R, 0.75, 900, 430, 170, 0.14, 0.9), 0.11, 0, 'bivouac complete: the mass settles', { send: 'sendForest', amount: 0.5 });
  cue(C.marks.curtainHalfFrame, 'bivouac half built; its low hum is rising underneath');
}

// ---------------------------------------------------------------- the hum of the living nest
{
  const R = rng('hum');
  const fill = nf(f => f.filled), dist = nf(f => f.camToFace), open = nf(f => Math.min(1, f.open));
  const queenNear = nf(f => (f.queen.vis && f.open > 0.8 ? near(f.queen.d, 11) : 0));
  const level = t => {
    if (t < 12.4) return 0;
    const mass = Math.pow(smooth(0.04, 0.95, fill(t)), 1.3), prox = clamp((34 - dist(t)) / 24);
    return mass * (0.46 + 0.36 * prox) + (t >= 18 ? open(t) * prox * 0.5 : 0);
  };
  const partials = [[73.42, 1], [73.95, 0.8], [110.0, 0.66], [110.8, 0.5], [146.83, 0.42], [147.9, 0.34], [220.6, 0.16], [294.2, 0.07]];
  const wob = partials.map(() => wander(R, 3.5)), ph = partials.map(() => R() * TAU);
  const murmur = [[196, 3.2, 1.0], [318, 4.5, 0.8], [545, 5.5, 0.42]].map(([f, q, a]) => [0, 1].map(() => ({ f: new Biquad('bp', f, q), w: wander(R, 15), a })));
  const noise = [pinkNoise(rng('hum-nl')), pinkNoise(rng('hum-nr'))];
  let g = 0;
  for (let i = S(12.4); i < LEN; i++) {
    const t = i / SR;
    if (i % 64 === 0) g = level(t) * (1 + 0.22 * Math.sin(3.4 * t + 0.4) * queenNear(t)); // near the queen it breathes with her
    let tone = 0;
    for (let k = 0; k < partials.length; k++) tone += Math.sin(ph[k] + TAU * partials[k][0] * t) * partials[k][1] * (1 + 0.28 * wob[k]());
    for (let c = 0; c < 2; c++) {
      const n = noise[c](); let m = 0;
      for (const band of murmur) { const b = band[c]; m += b.f.p(n) * b.a * (1 + 0.75 * b.w()); }
      (c ? bus.hum.R : bus.hum.L)[i] += (tone * 0.0132 + m * 0.5) * g * 0.62;
    }
  }
  scatter(R, 13.0, DUR, t => 260 * level(t), t => put(bus.hum, S(t), R.pick(V.SOFT), 0.011 * level(t) * R.range(0.3, 1.2), R.bi() * 0.8, 'sendNest', 0.3));
}

// ================================================================ ACT 4: THE CUT-AWAY
{
  const R = rng('cut'), W = C.window;
  const open = nf(f => f.open), moved = nf(f => f.moved), maxMoved = Math.max(...NF.map(f => f.moved)), dist = nf(f => f.camToFace);
  const stirring = t => (t >= 18 ? clamp(moved(t) / maxMoved) : 0);
  // the wall unzips: thousands of legs shuffling aside, spreading from the centre outward (and back again)
  scatter(R, W.firstOpenFrame / FPS, W.sealedFrame / FPS, t => 3600 * Math.sqrt(stirring(t)), t => {
    const spread = 0.12 + 0.82 * clamp(open(t));
    put(bus.inside, S(t), R() < 0.6 ? R.pick(V.RUSTLE) : R.pick(V.SOFT), 0.04 * Math.exp(R.range(-2.1, 0)) * Math.sqrt(stirring(t)), (R() < 0.5 ? -1 : 1) * spread * Math.sqrt(R()), 'sendNest', 0.3);
  });
  hit(bus.inside, W.firstOpenFrame, V.whoosh(R, (W.wideFrame - W.firstOpenFrame) / FPS + 0.35, 170, 1100, 260, 0.52, 0.8), 0.26, 0, 'cut-away: the front wall starts to part (low rush and unzipping legs)', { send: 'sendNest', amount: 0.4 });
  cue(W.wideFrame, 'window fully open: we are inside; the forest ducks and dulls, the hum closes around');
  hit(bus.inside, W.closingFrame, V.whoosh(R, (W.sealedFrame - W.closingFrame) / FPS, 300, 950, 130, 0.42, 0.8), 0.2, 0, 'the wall starts to knit shut', { send: 'sendNest', amount: 0.4 });
  hit(bus.inside, W.sealedFrame, V.leafThud(R, 0.78), 0.3, 0, 'sealed: the last gap closes', { send: 'sendNest', amount: 0.55 });
  // inside: nurses and gallery traffic
  const within = t => (t >= 18 ? clamp(open(t)) * clamp((17 - dist(t)) / 8) : 0);
  scatter(R, 18.4, 23.0, t => 640 * within(t), t => put(bus.inside, S(t), R() < 0.55 ? R.pick(V.PATTER) : R.pick(V.SOFT), 0.021 * Math.exp(R.range(-2, 0)), R.bi() * 0.8, 'sendNest', 0.45));
  // brood: tiny wet clicks, only while a pile of it is in frame
  for (const f of NF) for (const b of f.brood) if (b.kind === 'larva' && b.d < 14 && R() < 0.62 * near(b.d, 9)) put(bus.inside, at(f.n) + Math.floor(R() * 1400), V.pip(R), 0.03 * near(b.d, 8) * R.range(0.4, 1.1), panOf(b.pan + R.bi() * 0.12), 'sendNest', 0.5);
  cue((NF.find(f => f.brood.some(b => b.kind === 'larva' && b.d < 11)) || { n: 600 }).n, 'brood in view: faint wet clicks from the larvae');
  for (const q of C.queenBreaths) hit(bus.inside, q.frame, V.breath(R), 0.3 * near(q.d, 13), panOf(q.pan), 'the queen: a low breath as her gaster swells', { send: 'sendNest', amount: 0.35 });
  cue(C.marks.queenClosestFrame, 'closest pass of the queen: hum pulses in time with her gaster');
  let lastSnap = -99;
  for (const j of C.jawSnaps) if (j.d < 16) {
    const g = 0.5 * near(j.d, 7.2) * (j.featured ? 1.35 : 1), x = V.jawClack(R);
    if (j.d < 12 && j.frame - lastSnap > 1) { hit(bus.inside, j.frame, x, g, panOf(j.pan), `a major at a gallery mouth snaps its jaws${j.featured ? ' (door guard)' : ''}`, { send: 'sendNest', amount: 0.45 }); lastSnap = j.frame; }
    else put(bus.inside, at(j.frame), x, g * 0.7, panOf(j.pan), 'sendNest', 0.45);
  }
  let lastLunge = -99;
  for (const j of C.lunges) if (j.d < 14 && j.frame - lastLunge > 1) {
    lastLunge = j.frame;
    put(bus.inside, at(j.frame) - S(0.09), V.whoosh(R, 0.14, 700, 2600, 900, 0.65, 1.4), 0.11 * near(j.d, 8), panOf(j.pan), 'sendNest', 0.3);
    if (j.d < 10) hit(bus.inside, j.frame, V.crackle(R, 0.035, 5, 700, 2600), 0.13 * near(j.d, 8), panOf(j.pan), 'a major lunges', { send: 'sendNest', amount: 0.35 });
  }
  cue(frameOf(23.0), 'pull-back: the forest opens up again around the whole bivouac, firefly chimes over it');
}

// ================================================================ THE SCORE: 120 BPM, D minor pentatonic
{
  const R = rng('score');
  const N = { D2: 73.42, A2: 110, C3: 130.81, D3: 146.83, F3: 174.61, G3: 196, A3: 220, C4: 261.63, D4: 293.66, F4: 349.23, G4: 392, A4: 440, C5: 523.25, D5: 587.33, F5: 698.46, G5: 783.99, A5: 880, C6: 1046.5, D6: 1174.66 };
  const play = (t, x, g, pan = 0, wet = 0.22) => put(bus.score, S(t), x, g * R.range(0.94, 1.06), pan, 'sendScore', wet);
  const drum = (t, g, f = 80, long = 1) => play(t, V.frameDrum(R, f, long), g, -0.06, 0.18);
  const log = (t, f, g, pan = 0.22) => play(t, V.logDrum(R, f), g, pan);
  const mar = (t, f, g, pan = -0.24) => play(t, V.marimba(R, f), g, pan, 0.3);
  const kal = (t, f, g, pan = 0.18, ring = 1) => play(t, V.kalimba(R, f, ring), g, pan, 0.42);
  const shk = (t, g) => play(t, V.shaker(R), g, 0.38, 0.15);
  const accent = (frame, x, g, pan, label) => hit(bus.score, frame, x, g, pan, label, { send: 'sendScore', amount: 0.4 });

  // I. the march gathers
  for (const [t, g] of [[0.0, 0.12], [1.0, 0.17], [2.0, 0.22], [2.5, 0.13], [3.0, 0.24], [3.5, 0.21], [4.0, 0.28], [4.25, 0.17], [4.5, 0.3], [4.75, 0.23]]) drum(t, g, 78);
  for (const [t, f, g] of [[2.375, N.D3, 0.1], [2.875, N.G3, 0.09], [3.25, N.D3, 0.12], [3.375, N.F3, 0.09], [3.875, N.A3, 0.12], [4.125, N.D3, 0.14], [4.375, N.F3, 0.13], [4.625, N.G3, 0.15], [4.75, N.A3, 0.14], [4.875, N.C4, 0.16]]) log(t, f, g);
  for (let t = 1.0; t < 3.5; t += 0.25) shk(t, 0.018 + 0.03 * (t - 1) / 2.5);
  for (let t = 3.5; t < 4.9; t += 0.125) shk(t, 0.035 + 0.045 * (t - 3.5) / 1.4);
  accent(frameOf(CUT), V.frameDrum(R, 60, 1.5), 0.4, 0, 'score: deep drum on the cut');
  log(CUT, N.D3, 0.12);

  // II. building the bridge
  for (const [t, f, g] of [[5.5, N.D4, 0.08], [6.0, N.A3, 0.075], [6.25, N.D4, 0.085], [6.5, N.F4, 0.07]]) mar(t, f, g);
  accent(C.spanFrame, V.kalimba(R, N.D5), 0.17, 0.2, 'score: the span closes (kalimba D + A, low drum)');
  play(C.spanFrame / FPS + 0.012, V.kalimba(R, N.A4), 0.12, -0.15, 0.45); drum(C.spanFrame / FPS, 0.2, 68);
  accent(C.firstCrossingFrame, V.kalimba(R, N.F4, 0.7), 0.1, -0.1, 'score: first ant out onto the span (rising three notes)');
  kal(C.firstCrossingFrame / FPS + 0.085, N.A4, 0.095, 0.05, 0.7); kal(C.firstCrossingFrame / FPS + 0.17, N.C5, 0.1, 0.2, 0.7);
  const cells = [[N.D4, N.A3, N.F4, N.A3], [N.D4, N.A3, N.G4, N.F4], [N.F4, N.C4, N.A4, N.C4], [N.G4, N.D4, N.C5, N.A4]];
  for (let t = 7.75, i = 0; t < 11.74; t += 0.25, i++) {
    const cell = cells[t < 8.75 ? 0 : t < 9.75 ? 1 : t < 10.75 ? 2 : 3];
    mar(t, cell[i % 4], 0.05 + 0.04 * smooth(7.75, 11.5, t), i % 2 ? -0.3 : -0.12);
    if (t >= 8.0 && i % 2 === 0) shk(t + 0.125, 0.022 + 0.022 * smooth(8, 11, t));
  }
  for (const [t, g] of [[8.0, 0.15], [9.0, 0.15], [10.0, 0.18], [10.5, 0.1], [11.0, 0.2], [11.5, 0.12]]) drum(t, g, 76);
  for (const [t, f] of [[10.375, N.D3], [10.875, N.F3], [11.375, N.G3], [11.625, N.A3]]) log(t, f, 0.085);
  mar(11.75, N.D5, 0.1, 0.1);

  // III. dusk
  accent(frameOf(DIS.at), V.frameDrum(R, 56, 1.8), 0.3, 0, 'score: dusk falls (deep drum, bamboo drone fades in)');
  play(DIS.at, V.udu(R, 150), 0.13, -0.3);
  const env = (a, b, c, d) => t => smooth(a, b, t) * (1 - smooth(c, d, t));
  for (const [f, g, pan] of [[N.D2, 0.03, -0.12], [N.A2, 0.019, 0.2]]) put(bus.score, S(12), V.droneVoice(R, f, 6.7, env(0, 1.9, 5.7, 6.7)), g, pan, 'sendScore', 0.25);
  for (const [t, f] of [[12.5, N.D3], [13.5, N.A2], [14.5, N.C3], [15.5, N.A2]]) log(t, f, 0.12, 0.24);
  for (const [t, f, g] of [[12.75, N.A4, 0.075], [13.25, N.G4, 0.06], [13.75, N.F4, 0.065], [14.75, N.D4, 0.07], [15.25, N.F4, 0.055], [15.75, N.G4, 0.065], [16.25, N.A4, 0.075]]) kal(t, f, g, -0.2);
  play(13.0, V.udu(R, 165), 0.08, 0.32); play(15.0, V.udu(R, 140), 0.09, -0.34); play(16.0, V.udu(R, 185), 0.085, 0.3);
  for (let t = 16.0; t < 17.9; t += 0.25) drum(t, 0.055 + 0.13 * smooth(16, 17.9, t), t % 0.5 ? 96 : 76, 0.7);
  for (let t = 17.0; t < 17.9; t += 0.125) shk(t, 0.015 + 0.05 * (t - 17));
  accent(frameOf(18.0), V.frameDrum(R, 52, 2.2), 0.3, 0, 'score: the finished nest (long low boom)');

  // IV. inside, and away
  const W = C.window, arp = [N.D4, N.F4, N.A4, N.C5, N.D5];
  arp.forEach((f, i) => { const fr = Math.round(lerp(W.firstOpenFrame, W.wideFrame - 7, i / 4)); if (i === 0) accent(fr, V.kalimba(R, f), 0.095, -0.25, 'score: rising kalimba as the wall opens'); else kal(fr / FPS, f, 0.075 + i * 0.008, -0.25 + i * 0.12); });
  accent(W.wideFrame, V.kalimba(R, N.D5, 1.3), 0.11, 0.15, 'score: chord as the window stands open');
  kal(W.wideFrame / FPS + 0.02, N.A4, 0.075, -0.15, 1.3); kal(W.wideFrame / FPS + 0.04, N.F4, 0.07, 0, 1.3);
  for (const [f, g, pan] of [[N.D3, 0.0105, 0.15], [N.A3, 0.0065, -0.2]]) put(bus.score, S(19.2), V.droneVoice(R, f, 4.5, env(0, 1.3, 3.5, 4.5)), g, pan, 'sendScore', 0.35);
  for (const [t, f, g] of [[20.0, N.A4, 0.04], [21.0, N.D5, 0.038], [21.75, N.C5, 0.033]]) kal(t, f, g, 0.3, 1.2);
  [N.D5, N.C5, N.A4, N.F4, N.G4, N.A4].forEach((f, i) => kal((W.closingFrame + i * 8) / FPS, f, 0.062, 0.25 - i * 0.1));
  accent(W.sealedFrame, V.frameDrum(R, 58, 1.6), 0.3, 0, 'score: sealed (low drum and open D chord, ringing to the end)');
  [N.D3, N.A3, N.D4, N.F4].forEach((f, i) => kal(W.sealedFrame / FPS + 0.004 + i * 0.016, f, 0.095 - i * 0.012, -0.3 + i * 0.2, 1.4));

  // fireflies: a soft chime on the brightest flashes; higher on screen sounds higher
  const scale = [N.D5, N.F5, N.G5, N.A5, N.C6, N.D6];
  const choose = (from, to, spacing, gain) => {
    for (let t = from; t < to; t += spacing) {
      const c = C.flashes.filter(f => f.t >= t && f.t < t + spacing).sort((a, b) => b.bright - a.bright)[0];
      if (!c) continue;
      const note = scale[clamp(Math.floor((c.sy + 1) / 2 * scale.length), 0, scale.length - 1) | 0];
      put(bus.score, at(c.frame), V.kalimba(R, note, 0.55), gain * (0.65 + 0.35 * clamp(c.bright * 2.5)), panOf(c.pan), 'sendScore', 0.85);
    }
  };
  choose(14.4, 17.9, 0.62, 0.014);
  choose(22.25, 23.86, 0.15, 0.03);
  cue(C.marks.firstFireflyFrame, 'fireflies appear: quiet chimes on the brightest flashes (pitch follows screen height)');
}

// ================================================================ MIX
const inDuck = t => 1 - 0.68 * insideness(t);
bus.dusk.sweepLowpass(t => lerp(15000, 950, insideness(t)));
bus.dusk.shape(t => (t < DIS.at - DIS.half ? 0 : t < DIS.at + DIS.half ? Math.sqrt(mixK(t)) : inDuck(t) * (1 + 0.12 * smooth(22.4, 23.4, t))));
bus.nest.shape(t => (t < DIS.at - DIS.half ? 0 : t < DIS.at + DIS.half ? Math.sqrt(mixK(t)) : 1));
for (const [name, dusk] of [['sendForest', true]]) bus[name].shape(t => (dusk && t > 18 ? inDuck(t) : 1));

// balance, set from per-act loudness (synth.mjs --stems): the picture's own sounds lead each section, the score sits under them
const GAINS = { day: 1.65, dusk: 2.05, raid: 0.92, prey: 1.26, bridge: 1.4, nest: 1.15, hum: 0.9, inside: 0.8, score: 0.5 };
// millisecond transients get a soft knee on their own layer, so one cricket kick cannot duck the whole mix
for (const [name, kneeDb] of [['prey', -16], ['bridge', -16.5], ['inside', -16.5], ['raid', -18]]) {
  const knee = db(kneeDb) / GAINS[name];
  for (const ch of [bus[name].L, bus[name].R]) for (let i = 0; i < LEN; i++) {
    const a = Math.abs(ch[i]);
    if (a > knee) ch[i] = Math.sign(ch[i]) * knee * (1 + 0.38 * Math.tanh((a / knee - 1) / 0.38)); // at most +2.8 dB over the knee
  }
}
const wet = {
  sendForest: reverb(bus.sendForest, { rt60: 1.9, damp: 3600, predelay: 0.034, size: 1.35, highpass: 220, gain: 0.5 }),
  sendClose: reverb(bus.sendClose, { rt60: 0.42, damp: 6000, predelay: 0.006, size: 0.5, highpass: 300, gain: 0.5 }),
  sendNest: reverb(bus.sendNest, { rt60: 0.55, damp: 2300, predelay: 0.009, size: 0.62, highpass: 130, gain: 0.55 }),
  sendScore: reverb(bus.sendScore, { rt60: 1.35, damp: 4200, predelay: 0.022, size: 1.05, highpass: 180, gain: 0.5 }),
};

const mix = new Bus('mix');
const stemLevels = {};
for (const [name, g] of Object.entries(GAINS)) { bus[name].mixInto(mix, g); stemLevels[name] = +loudness(bus[name]).toFixed(1); }
if (process.argv.includes('--stems')) {
  const acts = [[0, 5, 'raid'], [5, 11.7, 'bridge'], [12.3, 18, 'dusk'], [18, 22, 'inside'], [22, 24, 'away']];
  console.log('per-act loudness of each layer after its mix gain (LUFS):\n' + ['layer'.padEnd(8), ...acts.map(a => a[2].padStart(8))].join(''));
  for (const [name, g] of Object.entries(GAINS)) {
    const copy = bus[name].mixInto(new Bus(name), g);
    console.log([name.padEnd(8), ...acts.map(([a, b]) => { const v = loudness(copy, a, b); return (v < -69 ? '-' : v.toFixed(1)).padStart(8); })].join(''));
  }
  console.log('loudest sample of each layer (dBFS before mastering, and when):');
  for (const [name, g] of Object.entries(GAINS)) {
    let best = 0, where = 0;
    for (let i = 0; i < LEN; i++) { const v = Math.max(Math.abs(bus[name].L[i]), Math.abs(bus[name].R[i])) * g; if (v > best) { best = v; where = i; } }
    console.log(`  ${name.padEnd(8)} ${toDb(best).toFixed(1)}  at ${(where / SR).toFixed(3)} s`);
  }
}
for (const w of Object.values(wet)) w.mixInto(mix, 1);
mix.filter('hp', 32, 0.707).filter('hp', 24, 0.9);
mix.filter('hs', 9000, 0.707, -1.0);

// gentle section ride: keeps the quiet passages present without flattening the build of the raid
const ride = t => db(
  1.6 * (1 - smooth(0.2, 2.2, t)) * -1 +              // start a touch under, let the raid grow
  1.2 * smooth(5.0, 5.4, t) * (1 - smooth(8.5, 10.5, t)) +
  -0.4 * smooth(13.0, 14.0, t) * (1 - smooth(16.5, 17.5, t)));
mix.shape(ride);

// loudness -16 LUFS with a true-peak ceiling that leaves room for the AAC encoder
const TARGET = -16.0, CEILING = -2.75; // the 192k AAC encode adds about 1.2 dB of true-peak overshoot
// verify.mjs renders the mix twice, with and without the headline hits, and subtracts: what is left is only the hits
if (PREMASTER) {
  fs.writeFileSync(PREMASTER, Buffer.concat([Buffer.from(mix.L.buffer), Buffer.from(mix.R.buffer)]));
  process.exit(0);
}
const fades = b => b.shape(t => (t < 0.09 ? Math.sin(Math.PI / 2 * t / 0.09) ** 2 : t > DUR - 0.24 ? Math.sin(Math.PI / 2 * clamp((DUR - 1 / SR - t) / 0.24)) ** 2 : 1), 8);
const pre = { L: mix.L.slice(), R: mix.R.slice() };
if (process.argv.includes('--stems')) {
  const worst = [];
  for (let s = 0; s < LEN; s += 4800) { let p = 0, w = s; for (let i = s; i < Math.min(LEN, s + 4800); i++) { const v = Math.max(Math.abs(mix.L[i]), Math.abs(mix.R[i])); if (v > p) { p = v; w = i; } } worst.push([p, w]); }
  worst.sort((a, b) => b[0] - a[0]);
  for (const [p, w] of worst.slice(0, 6)) {
    const layers = Object.entries(GAINS).map(([name, g]) => {
      let m = 0;
      for (let i = Math.max(0, w - 48); i < Math.min(LEN, w + 48); i++) m = Math.max(m, Math.abs(bus[name].L[i]) * g, Math.abs(bus[name].R[i]) * g);
      return [name, m];
    }).filter(e => e[1] > 0.03).sort((a, b) => b[1] - a[1]);
    console.log('mix peak ' + toDb(p).toFixed(1) + ' dBFS at ' + (w / SR).toFixed(3) + ' s: ' + layers.map(e => e[0] + ' ' + toDb(e[1]).toFixed(1)).join(', '));
  }
}
const preLufs = loudness(mix);
let gainDb = TARGET - preLufs, result;
for (let pass = 0; pass < 5; pass++) {
  mix.L.set(pre.L); mix.R.set(pre.R);
  const g = db(gainDb);
  for (let i = 0; i < LEN; i++) { mix.L[i] *= g; mix.R[i] *= g; }
  const reduction = limit(mix, CEILING, 3, 60);
  fades(mix);
  const lufs = loudness(mix);
  result = { lufs, reduction };
  if (Math.abs(lufs - TARGET) < 0.04) break;
  gainDb += TARGET - lufs;
}
mix.L[0] = mix.R[0] = 0; mix.L[LEN - 1] = mix.R[LEN - 1] = 0;
writeWav(path.join(HERE, 'army-ants.wav'), mix);

sheet.sort((a, b) => a.frame - b.frame || a.sample - b.sample);
// the dry waveform of every headline hit, for verify.mjs to search for in the encoded file
const chunks = [];
let offset = 0;
for (const s of sheet) {
  if (s.tpl === undefined) continue;
  const w = Float32Array.from(templates[s.tpl]);
  chunks.push(Buffer.from(w.buffer));
  s.tplOffset = offset; s.tplLength = w.length; offset += w.length; s.hit = s.tpl; delete s.tpl;
}
fs.writeFileSync(path.join(ROOT, 'work', 'hit-templates.f32'), Buffer.concat(chunks));
fs.writeFileSync(path.join(HERE, 'cue-sheet.json'), JSON.stringify(sheet, null, 1));
console.log('stem loudness before mastering (LUFS):', JSON.stringify(stemLevels));
console.log(`master: ${preLufs.toFixed(2)} LUFS before gain, applied ${gainDb.toFixed(2)} dB -> ${result.lufs.toFixed(2)} LUFS, true peak ${toDb(truePeak(mix)).toFixed(2)} dBTP, deepest limiting ${result.reduction.toFixed(2)} dB`);
console.log(`cue sheet: ${sheet.length} entries (${sheet.filter(s => s.bus !== 'bed').length} measured hits)`);
