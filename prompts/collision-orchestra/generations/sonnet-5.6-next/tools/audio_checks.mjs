// Measurements on the exported WAV itself: levels, clicks, silence, onset alignment and pitch.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './browser.mjs';
import { SCORE } from '../src/score.js';
import { elements } from '../src/layout.js';
import { World, linkElements } from '../src/physics.js';
import { Solver } from '../src/solver.js';
import { instrumentVoice } from '../src/synth.js';

const log = JSON.parse(fs.readFileSync(path.join(ROOT, 'qa/collision_log.json')));
const world = new World();
linkElements();
const S = new Solver(world, SCORE);
for (const p of S.run()) { /* rebuilds the staircase elements so voice templates can be generated */ }

function readWav(p) {
  const b = fs.readFileSync(p);
  const i = b.indexOf('data');
  const n = b.readUInt32LE(i + 4) / 6;
  const L = new Float64Array(n), R = new Float64Array(n);
  for (let s = 0; s < n; s++) { L[s] = b.readIntLE(i + 8 + s * 6, 3) / 8388608; R[s] = b.readIntLE(i + 11 + s * 6, 3) / 8388608; }
  return { L, R, n };
}
const SR = 48000;
const { L, R, n } = readWav(process.argv[2] || path.join(ROOT, 'orchestra.wav'));
const out = { samples: n, seconds: n / SR };

// ---- levels
let peak = 0, clipped = 0, dcL = 0, dcR = 0;
for (let i = 0; i < n; i++) {
  const a = Math.max(Math.abs(L[i]), Math.abs(R[i]));
  if (a > peak) peak = a;
  if (a >= 0.999) clipped++;
  dcL += L[i]; dcR += R[i];
}
out.samplePeakDb = 20 * Math.log10(peak); out.clippedSamples = clipped; out.dc = [dcL / n, dcR / n];

// ---- clicks: a sample-to-sample step far outside the local statistics that no collision accounts for
const allT = log.all.map((e) => e[0]);
let maxStep = 0, maxStepT = 0;
const suspects = [];
for (const x of [L, R]) {
  const d = new Float64Array(n);
  for (let i = 1; i < n; i++) d[i] = x[i] - x[i - 1];
  const sq = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) sq[i + 1] = sq[i] + d[i] * d[i];
  for (let i = 480; i < n - 480; i++) {
    const a = Math.abs(d[i]);
    if (a > maxStep) { maxStep = a; maxStepT = i / SR; }
    if (a < 0.05) continue;
    const local = Math.sqrt(Math.max(0, sq[i + 240] - sq[i - 240] - d[i] * d[i]) / 479);
    if (a > 11 * local) suspects.push([i / SR, a, a / local]);
  }
}
// a transient within 6 ms after a logged collision is that collision's attack
const nearEvent = (t) => allT.some((e) => t - e > -0.001 && t - e < 0.006);
out.maxSampleStep = maxStep; out.maxSampleStepAt = maxStepT;
const unexplained = suspects.filter((s) => !nearEvent(s[0]));
out.outlierSteps = suspects.length; out.outlierStepsNotAtACollision = unexplained.length;
out.unexplained = unexplained.slice(0, 8).map((s) => s.map((v) => +v.toFixed(4)));

// ---- silence: 50 ms windows
const quiet = [];
let minDb = 0, minAt = 0;
for (let s = 0; s + 2400 <= n; s += 2400) {
  let e = 0;
  for (let i = s; i < s + 2400; i++) e += L[i] * L[i] + R[i] * R[i];
  const db = 10 * Math.log10(e / 4800 + 1e-20);
  if (db < -70) quiet.push(+(s / SR).toFixed(2));
  if (s / SR < 44 && db < minDb) { minDb = db; minAt = s / SR; }
}
out.windowsBelowMinus70dB = quiet; out.quietestWindowBefore44s = { db: +minDb.toFixed(1), at: +minAt.toFixed(2) };

const mono = new Float64Array(n);
for (let i = 0; i < n; i++) mono[i] = (L[i] + R[i]) / 2;
const emph = (x) => { const y = new Float64Array(x.length); for (let i = 1; i < x.length; i++) y[i] = x[i] - 0.97 * x[i - 1]; return y; };
const em = emph(mono);

// ---- primary onset detector: linear prediction. Whatever is already ringing before a strike is a sum of
// decaying modes, which an LPC filter fitted to the 40 ms before it predicts well. The first sample it cannot
// predict is the new attack, read straight from the finished mix.
function lpc(x, from, to, order) {
  const len = to - from, w = new Float64Array(len);
  for (let i = 0; i < len; i++) w[i] = x[from + i] * (0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (len - 1)));
  const r = new Float64Array(order + 1);
  for (let k = 0; k <= order; k++) for (let i = k; i < len; i++) r[k] += w[i] * w[i - k];
  r[0] *= 1 + 1e-6;
  const a = new Float64Array(order + 1); a[0] = 1;
  let err = r[0] + 1e-30;
  for (let m = 1; m <= order; m++) {
    let acc = r[m];
    for (let i = 1; i < m; i++) acc += a[i] * r[m - i];
    const k = -acc / err;
    const prev = a.slice();
    for (let i = 1; i < m; i++) a[i] = prev[i] + k * prev[m - i];
    a[m] = k;
    err *= 1 - k * k;
  }
  return a;
}
const residualAt = (x, a, i) => { let e = x[i]; for (let k = 1; k < a.length; k++) e += a[k] * x[i - k]; return e; };
const lp = [];
const strikeTimes = [...new Set(log.hits.map((h) => +h.t.toFixed(5)))].sort((a, b) => a - b);
for (const t of strikeTimes) {
  const i0 = Math.round(t * SR);
  if (i0 < 2600 || i0 + 800 > n) continue;
  const a = lpc(mono, i0 - 1968, i0 - 48, 64);
  let floor = 0;
  for (let i = i0 - 960; i < i0 - 48; i++) floor = Math.max(floor, Math.abs(residualAt(mono, a, i)));
  let peakR = 0;
  for (let i = i0 - 48; i < i0 + 720; i++) peakR = Math.max(peakR, Math.abs(residualAt(mono, a, i)));
  const names = log.hits.filter((h) => Math.abs(h.t - t) < 1e-4).map((h) => h.key).join('+');
  if (peakR < floor * 3) { lp.push({ t, names, ms: null, contrast: peakR / floor }); continue; }
  const threshold = Math.max(floor * 1.5, peakR * 0.04);
  let on = i0 - 720;
  while (on < i0 + 720 && Math.abs(residualAt(mono, a, on)) < threshold) on++;
  lp.push({ t, names, ms: (on / SR - t) * 1000, contrast: peakR / floor });
}
const found = lp.filter((r) => r.ms !== null);
const lpAbs = found.map((r) => Math.abs(r.ms)).sort((a, b) => a - b);
out.lpcOnset = {
  strikeInstants: lp.length, detected: found.length,
  worstMs: lpAbs[lpAbs.length - 1], p99Ms: lpAbs[Math.floor(lpAbs.length * 0.99)], medianMs: lpAbs[lpAbs.length >> 1],
  meanSignedMs: found.reduce((s, r) => s + r.ms, 0) / found.length,
  worstCases: found.slice().sort((a, b) => Math.abs(b.ms) - Math.abs(a.ms)).slice(0, 6).map((r) => `${r.names}@${r.t.toFixed(3)} ${r.ms.toFixed(3)} ms (x${r.contrast.toFixed(1)})`),
  masked: lp.filter((r) => r.ms === null).map((r) => `${r.names}@${r.t.toFixed(3)}`),
};
fs.writeFileSync(path.join(ROOT, 'qa/onsets_lpc.json'), JSON.stringify(lp));

// ---- second opinion: matched filter of each strike's own dry waveform (periodic notes can alias by whole cycles)
const results = [];
for (const h of log.hits) {
  const el = elements[h.el];
  const vx = instrumentVoice(el, { t: h.t, vn: h.vn, u: h.u, v: h.v, p: h.p }, h.i);
  const W = Math.min(vx.data.length, 1440); // the first 30 ms of the strike
  const tpl = emph(Float64Array.from(vx.data.subarray(0, W)));
  let te = 0;
  for (let i = 0; i < W; i++) te += tpl[i] * tpl[i];
  const MAX = 720; // search +-15 ms
  let best = -2, lag = 0;
  for (let d = -MAX; d <= MAX; d++) {
    const s = vx.start + d;
    if (s < 0 || s + W >= n) continue;
    let c = 0, se = 0;
    for (let i = 0; i < W; i++) { c += tpl[i] * em[s + i]; se += em[s + i] * em[s + i]; }
    const r = c / Math.sqrt(te * se + 1e-30);
    if (r > best) { best = r; lag = d; }
  }
  results.push({ key: h.key, t: h.t, offsetMs: ((vx.start + lag - h.t * SR) / SR) * 1000, r: best });
}
const confident = results.filter((r) => r.r > 0.25);
const abs = confident.map((r) => Math.abs(r.offsetMs)).sort((a, b) => a - b);
out.onset = {
  strikes: results.length, identified: confident.length,
  worstMs: abs[abs.length - 1], medianMs: abs[abs.length >> 1], p99Ms: abs[Math.floor(abs.length * 0.99)],
  worstCases: confident.slice().sort((a, b) => Math.abs(b.offsetMs) - Math.abs(a.offsetMs)).slice(0, 5).map((r) => `${r.key}@${r.t.toFixed(3)} ${r.offsetMs.toFixed(3)} ms r=${r.r.toFixed(2)}`),
  notIdentified: results.filter((r) => r.r <= 0.25).map((r) => `${r.key}@${r.t.toFixed(3)} r=${r.r.toFixed(2)}`),
};
fs.writeFileSync(path.join(ROOT, 'qa/onsets.json'), JSON.stringify(results));

// ---- independent threshold detector on strikes that start out of relative quiet
const iso = [];
for (const h of log.hits) {
  const i0 = Math.round(h.t * SR);
  if (i0 < 2000 || i0 + 2000 > n) continue;
  let pre = 0;
  for (let i = i0 - 960; i < i0 - 96; i++) pre = Math.max(pre, Math.abs(em[i]));
  let pk = 0;
  for (let i = i0 - 96; i < i0 + 960; i++) pk = Math.max(pk, Math.abs(em[i]));
  if (pk < pre * 6) continue;
  let on = i0 - 96;
  while (on < i0 + 960 && Math.abs(em[on]) < Math.max(pre * 1.6, pk * 0.08)) on++;
  iso.push({ key: h.key, t: h.t, ms: (on / SR - h.t) * 1000 });
}
const isoAbs = iso.map((r) => Math.abs(r.ms)).sort((a, b) => a - b);
out.thresholdOnset = { strikes: iso.length, worstMs: isoAbs[isoAbs.length - 1], medianMs: isoAbs[isoAbs.length >> 1], worstCases: iso.slice().sort((a, b) => Math.abs(b.ms) - Math.abs(a.ms)).slice(0, 4).map((r) => `${r.key}@${r.t.toFixed(3)} ${r.ms.toFixed(3)} ms`) };

// ---- pitch: spectral peak of sampled notes as they sound in the mix
function fft(re, im) {
  const N = re.length;
  for (let i = 1, j = 0; i < N; i++) {
    let bit = N >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= N; len <<= 1) {
    const a = (-2 * Math.PI) / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < N; i += len) {
      let cr = 1, ci = 0;
      for (let j = 0; j < len / 2; j++) {
        const u = i + j, v = u + len / 2;
        const tr = re[v] * cr - im[v] * ci, ti = re[v] * ci + im[v] * cr;
        re[v] = re[u] - tr; im[v] = im[u] - ti; re[u] += tr; im[u] += ti;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}
function peakFreq(x, t0, t1, expect) {
  const N = 1 << 19, re = new Float64Array(N), im = new Float64Array(N);
  const a = Math.round(t0 * SR), b = Math.min(x.length, Math.round(t1 * SR)), len = b - a;
  for (let i = 0; i < len; i++) re[i] = x[a + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (len - 1)));
  fft(re, im);
  const mag = (k) => Math.hypot(re[k], im[k]);
  const lo = Math.floor((expect * 0.965 * N) / SR), hi = Math.ceil((expect * 1.036 * N) / SR);
  let k = lo;
  for (let i = lo; i <= hi; i++) if (mag(i) > mag(k)) k = i;
  const p = Math.log(mag(k - 1)), q = Math.log(mag(k)), r = Math.log(mag(k + 1));
  return ((k + (0.5 * (p - r)) / (p - 2 * q + r)) * SR) / N;
}
// [key, search from, search to, skip after onset (s), analysed partial relative to the note]
const SAMPLES = [
  ['bell:A4', 1.25, 2.45, 0.03, 2], ['bell:D5', 42.5, 43.9, 0.03, 2], ['tongue:D4', 3.75, 4.35, 0.03, 1], ['tongue:A3', 42.1, 43.9, 0.05, 1],
  ['mar:D5', 5.0, 5.9, 0.02, 1], ['mar:F5', 5.3, 5.9, 0.02, 1], ['mar:A5', 5.6, 6.5, 0.02, 1], ['mar:Bb5', 8.1, 8.75, 0.02, 1], ['mar:C6', 10.9, 11.8, 0.02, 1],
  ['tom:D3', 5.0, 5.9, 0.1, 1], ['tom:Bb2', 7.5, 8.4, 0.1, 1], ['tom:F2', 10.0, 10.9, 0.1, 1],
  ['zith:A4', 10.5, 11.8, 0.03, 1], ['zith:C5', 11.8, 12.45, 0.03, 1],
  ['stair:0', 19.9, 20.31, 0.01, 1], ['stair:7', 22.1, 22.5, 0.01, 1], ['stair:14', 24.37, 24.9, 0.01, 1],
  ['gong', 37.5, 44.0, 1.0, 1],
];
out.pitch = [];
for (const [key, from, to, skip, partialNo] of SAMPLES) {
  const h = log.hits.find((e) => e.key === key && e.t >= from - 0.05 && e.t < to);
  if (!h) { out.pitch.push({ key, missing: true }); continue; }
  const el = elements[h.el];
  const expect = el.freq * partialNo;
  const end = Math.min(to, h.t + (key === 'gong' ? 5 : 0.75));
  const inMix = peakFreq(mono, h.t + skip, Math.max(end, h.t + skip + 0.2), expect) / partialNo;
  const vx = instrumentVoice(el, { t: h.t, vn: h.vn, u: h.u, v: h.v, p: h.p }, h.i);
  const solo = peakFreq(Float64Array.from(vx.data), skip, Math.min(vx.data.length / SR, skip + 0.7), expect) / partialNo;
  const cents = (f) => 1200 * Math.log2(f / el.freq);
  out.pitch.push({ key, note: el.pitch, at: +h.t.toFixed(3), vn: +h.vn.toFixed(2), intendedHz: +el.freq.toFixed(2), mixHz: +inMix.toFixed(2), mixCents: +cents(inMix).toFixed(2), soloHz: +solo.toFixed(2), soloCents: +cents(solo).toFixed(2), measuredPartial: partialNo });
}
fs.writeFileSync(path.join(ROOT, 'qa/audio_checks.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify({ ...out, pitch: undefined }, null, 1));
console.log('key          intended   in mix    cents    solo    cents');
for (const p of out.pitch) console.log(p.missing ? p.key + ' missing' : `${p.key.padEnd(11)} ${String(p.intendedHz).padStart(8)} ${String(p.mixHz).padStart(8)} ${String(p.mixCents).padStart(7)} ${String(p.soloHz).padStart(8)} ${String(p.soloCents).padStart(7)}`);
