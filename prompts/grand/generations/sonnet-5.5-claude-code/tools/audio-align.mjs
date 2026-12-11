#!/usr/bin/env node
// Does every strike sound on the frame where it is seen?
//
// For each entry of piano/strikes.json the soundtrack's own code renders that one blow alone
// (physics -> soundboard -> the clock tau(t)). Three checks:
//  1. The dry piano layer minus every OTHER strike's sound leaves this strike; a matched
//     filter (+/- 50 ms) finds where it really is.
//  2. The finished mix is cross-correlated with the dry layer over whole passages, so any
//     delay added by case, hall, filtering or limiting would show. (Single notes are periodic
//     and cannot decide this on their own.)
//  3. The strike's own first motion gives the physical delay from the hammer touching to the
//     bridge moving (one wave transit).
//
//   node tools/audio-align.mjs [audio_report/grand.wav]   -> audio_report/alignment.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = (rel) => import(pathToFileURL(path.join(ROOT, 'src', rel)).href);
const { radiate } = await src('audio/index.js');
const { readAt, biquad, filter, fft } = await src('audio/dsp.js');
const { PianoModel } = await src('physics/strings.js');
const { Performance } = await src('physics/performance.js');
const { layout } = await src('piano-data/layout.js');
const { score } = await src('score/score.js');
const { time } = await src('score/time.js');

const SR = 48000;
function readMono(file) {
  if (!fs.existsSync(file)) return null;
  const b = fs.readFileSync(file);
  const n = (b.length - 44) / 8;
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = 0.5 * (b.readFloatLE(44 + 8 * i) + b.readFloatLE(48 + 8 * i));
  return x;
}
// emphasise the attack: above the hum of what is already ringing
function emphasise(x) {
  const y = Float32Array.from(x);
  filter(y, biquad('hp', 500, 0.7));
  filter(y, biquad('hp', 500, 0.7));
  return y;
}
const mixRaw = readMono(process.argv[2] ?? path.join(ROOT, 'audio_report/grand.wav'));
const stemRaw = readMono(path.join(ROOT, 'scratch/audio/stem_piano.wav'));
if (!stemRaw) throw new Error('run `node tools/audio-render.mjs --stems` first');

const stem = emphasise(stemRaw);
const mix = emphasise(mixRaw);
const { strikes } = JSON.parse(fs.readFileSync(path.join(ROOT, 'piano/strikes.json'), 'utf8'));
const LAG = Math.round(0.05 * SR);
const RING = 3.5; // s of each strike that is subtracted from its neighbours

/** Best lag of tpl inside target around sample `at`. */
function match(target, tpl, at) {
  let et = 0;
  for (const v of tpl) et += v * v;
  let best = 0;
  let bestLag = 0;
  for (let lag = -LAG; lag <= LAG; lag++) {
    let c = 0;
    let e = 0;
    for (let i = 0; i < tpl.length; i++) {
      const v = target[at + lag + i] ?? 0;
      c += v * tpl[i];
      e += v * v;
    }
    const r = c / Math.sqrt(e * et + 1e-30);
    if (r > best) {
      best = r;
      bestLag = lag;
    }
  }
  return { lag: bestLag, r: best };
}

/** Lag (ms) of the mix behind the dry layer over film seconds [a, b). */
function passageLag(a, b) {
  const i0 = Math.round(a * SR);
  const len = Math.round((b - a) * SR);
  let n = 1;
  while (n < len + 2 * LAG) n <<= 1;
  const xr = new Float64Array(n);
  const xi = new Float64Array(n);
  const yr = new Float64Array(n);
  const yi = new Float64Array(n);
  xr.set(stem.subarray(i0, i0 + len));
  yr.set(mix.subarray(i0, i0 + len));
  fft(xr, xi);
  fft(yr, yi);
  for (let k = 0; k < n; k++) {
    const re = xr[k] * yr[k] + xi[k] * yi[k];
    const im = xr[k] * yi[k] - xi[k] * yr[k];
    xr[k] = re;
    xi[k] = im;
  }
  fft(xr, xi, true);
  let best = -Infinity;
  let lag = 0;
  for (let l = -LAG; l <= LAG; l++) {
    const v = xr[(l + n) % n];
    if (v > best) {
      best = v;
      lag = l;
    }
  }
  return +((lag / SR) * 1000).toFixed(2);
}

// ---- every strike on its own, at film time ------------------------------------------------
const solo = [];
const total = new Float32Array(stemRaw.length);
for (const s of strikes) {
  const tf = time.filmTime(s.tau);
  if (tf < 0.05 || time.rate(tf) < 0.98) {
    solo.push({ s, tf, slow: true });
    continue;
  }
  const perf = new Performance(null);
  for (const name of ['sustain', 'soft']) for (const e of score.pedals[name]) perf.setPedal(name, e.value, e.tau);
  const model = new PianoModel(layout, perf, { live: false });
  model.addStrike(s.key, s.velocity, s.tau, { off: s.release });
  const bridge = model.bridgeSignal({ tau0: s.tau - 0.01, tau1: s.tau + RING, sampleRate: SR, groups: 8, maxFreq: 12000 });
  const dry = radiate(bridge.groups.map((g) => g.force), bridge.length);
  const first = Math.round((tf - 0.003) * SR);
  const n = Math.min(Math.round(RING * SR), total.length - first);
  const pos = new Float64Array(n);
  for (let i = 0; i < n; i++) pos[i] = (time.tau((first + i) / SR) - bridge.tau0) * SR;
  const l = readAt(dry.L, pos);
  const r = readAt(dry.R, pos);
  const y = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    y[i] = 0.5 * (l[i] + r[i]);
    total[first + i] += y[i];
  }
  solo.push({ s, tf, first, y });
}

const delays = { main: passageLag(4.5, 28.5), ending: passageLag(36, 40.8) };
const rows = [];
let residual = 0;
let energy = 0;
const WIN = Math.round(0.06 * SR);
for (const q of solo) {
  const { s, tf } = q;
  if (q.slow) {
    rows.push({ id: s.id, name: s.name, frame: s.frame, filmTime: +tf.toFixed(4), slowMotion: true });
    continue;
  }
  const { first, y } = q;
  let peak = 0;
  for (let i = 0; i < WIN; i++) peak = Math.max(peak, Math.abs(y[i]));
  let onset = 0;
  while (onset < WIN && Math.abs(y[onset]) < 0.03 * peak) onset++;
  // 1. this strike, isolated from the dry layer
  const from = first - LAG - 4800;
  const span = WIN + 2 * LAG + 9600;
  const iso = new Float32Array(span);
  for (let i = 0; i < span; i++) {
    const n = from + i;
    const own = n >= first && n < first + y.length ? y[n - first] : 0;
    iso[i] = stemRaw[n] - total[n] + own;
  }
  const tpl = emphasise(y.subarray(0, WIN));
  const m = match(emphasise(iso), tpl, first - from);
  for (let i = 0; i < WIN; i++) {
    residual += (stemRaw[first + i] - total[first + i]) ** 2;
    energy += stemRaw[first + i] ** 2;
  }
  const offsetMs = (m.lag / SR) * 1000 + (tf > 36 ? delays.ending : delays.main);
  rows.push({
    id: s.id,
    name: s.name,
    frame: s.frame,
    filmTime: +tf.toFixed(4),
    onsetAfterTouchMs: +(((first + onset) / SR - tf) * 1000).toFixed(2),
    isolatedLagMs: +((m.lag / SR) * 1000).toFixed(2),
    isolatedMatch: +m.r.toFixed(3),
    soundFrame: Math.round((tf + offsetMs / 1000) * 60),
  });
}

// ---- strikes the matched filter cannot place: difference of two whole performances ----------
// A blow on a string that is still ringing does not sound like the same blow on a still one, so
// for any strike flagged above, render the full piece with and without it; the difference is
// exactly what this strike adds, and its first sample above threshold is when it sounds.
function dryPiece(skipId) {
  const perf = new Performance(null);
  for (const name of ['sustain', 'soft']) for (const e of score.pedals[name]) perf.setPedal(name, e.value, e.tau);
  const model = new PianoModel(layout, perf, { live: false });
  // the skipped strike keeps its key and damper movement; only its hammer blow is silenced
  for (const s of strikes) model.addStrike(s.key, s.id === skipId ? 1e-3 : s.velocity, s.tau, { off: s.release });
  const bridge = model.bridgeSignal({ tau0: -0.2, tau1: time.tau(49) + 0.05, sampleRate: SR, groups: 8, maxFreq: 12000 });
  return { bridge, dry: radiate(bridge.groups.map((g) => g.force), bridge.length) };
}
const flagged = rows.filter((r) => !r.slowMotion && Math.abs(r.soundFrame - r.frame) > 0);
if (flagged.length) {
  const full = dryPiece(-1);
  for (const r of flagged) {
    const less = dryPiece(r.id);
    const tf = r.filmTime;
    const first = Math.round((tf - 0.02) * SR);
    const n = Math.round(0.12 * SR);
    const pos = new Float64Array(n);
    for (let i = 0; i < n; i++) pos[i] = (time.tau((first + i) / SR) - full.bridge.tau0) * SR;
    const a = readAt(full.dry.L, pos);
    const b = readAt(less.dry.L, pos);
    let peak = 0;
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(a[i] - b[i]));
    let onset = 0;
    while (onset < n && Math.abs(a[onset] - b[onset]) < 0.03 * peak) onset++;
    const onsetMs = ((first + onset) / SR - tf) * 1000;
    r.differenceOnsetMs = +onsetMs.toFixed(2);
    r.method = 'difference';
    r.soundFrame = Math.round((tf + onsetMs / 1000) * 60);
  }
}

const live = rows.filter((r) => !r.slowMotion);
const worst = (k) => live.reduce((m, r) => Math.max(m, Math.abs(r[k])), 0);
const mean = (k) => live.reduce((m, r) => m + r[k], 0) / live.length;
const out = {
  strikes_total: rows.length,
  checked: live.length,
  largest_frame_offset: live.reduce((m, r) => Math.max(m, Math.abs(r.soundFrame - r.frame)), 0),
  checked_by_difference: live.filter((r) => r.method === 'difference').length,
  largest_isolated_lag_ms: Math.max(0, ...live.filter((r) => r.method !== 'difference').map((r) => Math.abs(r.isolatedLagMs))),
  mean_isolated_match: +mean('isolatedMatch').toFixed(3),
  lowest_isolated_match: Math.min(...live.map((r) => r.isolatedMatch)),
  mix_vs_dry_lag_ms: delays,
  largest_onset_after_touch_ms: worst('onsetAfterTouchMs'),
  dry_layer_not_explained_by_strikes_db: +(10 * Math.log10(residual / energy)).toFixed(1),
  slow_motion_not_audible: rows.filter((r) => r.slowMotion).map((r) => `${r.name}@${r.frame}`),
  strikes: rows,
};
fs.writeFileSync(path.join(ROOT, 'audio_report/alignment.json'), JSON.stringify(out, null, 1));
const { strikes: _, ...head } = out;
console.log(JSON.stringify(head, null, 1));
