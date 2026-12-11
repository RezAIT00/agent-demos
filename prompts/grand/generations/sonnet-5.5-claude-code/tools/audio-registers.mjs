#!/usr/bin/env node
// Attack, decay and brightness of single held notes per register, through the same physics and
// soundboard as the film. Compare with published grands:
//   Weinreich (KTH lecture), Eb4 on a grand: prompt sound about 8 dB/s, aftersound under 2 dB/s
//     https://www.speech.kth.se/music/5_lectures/weinreic/motion.html
//   Askenfelt and Jansson, contact: about 4 ms bass, 2 ms middle, under 1 ms top treble
//     https://www.speech.kth.se/music/5_lectures/askenflt/stricont.html
//
//   node tools/audio-registers.mjs      -> audio_report/registers.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = (rel) => import(pathToFileURL(path.join(ROOT, 'src', rel)).href);
const { radiate } = await src('audio/index.js');
const { fft } = await src('audio/dsp.js');
const { PianoModel } = await src('physics/strings.js');
const { Performance } = await src('physics/performance.js');
const { simulateContact } = await src('physics/hammer.js');
const { layout } = await src('piano-data/layout.js');
const { noteByName } = await src('piano-data/scale.js');

const SR = 48000;
const VEL = 2.4; // mf
const SECONDS = 12;

/** Least-squares slope (dB/s) of the envelope between two times. */
function slope(env, dt, a, b) {
  let n = 0;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let sxy = 0;
  for (let i = Math.round(a / dt); i < Math.min(env.length, Math.round(b / dt)); i++) {
    if (env[i] < -80) break;
    const x = i * dt;
    n++;
    sx += x;
    sy += env[i];
    sxx += x * x;
    sxy += x * env[i];
  }
  return n > 3 ? (n * sxy - sx * sy) / (n * sxx - sx * sx) : null;
}

const rows = [];
for (const name of ['A0', 'C2', 'C3', 'C4', 'D#4', 'C5', 'E5', 'C6', 'G6', 'C7']) {
  const note = noteByName(name);
  const model = new PianoModel(layout, new Performance(null), { live: false });
  model.addStrike(note, VEL, 0.01, { off: Infinity });
  const bridge = model.bridgeSignal({ tau0: 0, tau1: SECONDS, sampleRate: SR, groups: 8, maxFreq: 12000 });
  const y = radiate(bridge.groups.map((g) => g.force), bridge.length);
  const x = Float32Array.from(y.L, (v, i) => 0.5 * (v + y.R[i]));
  // envelope in 100 ms windows (long enough to average the unison beats)
  const dt = 0.05;
  const env = [];
  for (let t = 0.01; t + 0.1 < SECONDS; t += dt) {
    let s = 0;
    for (let i = Math.round(t * SR); i < Math.round((t + 0.1) * SR); i++) s += x[i] * x[i];
    env.push(10 * Math.log10(s / (0.1 * SR) + 1e-20));
  }
  const top = Math.max(...env);
  const rel = env.map((v) => v - top);
  const t20 = rel.findIndex((v, i) => i > rel.indexOf(0) && v < -20);
  const t40 = rel.findIndex((v, i) => i > rel.indexOf(0) && v < -40);
  // attack: 2 ms rms from 10% to 90% of its early peak
  const fine = [];
  for (let i = Math.round(0.008 * SR); i < Math.round(0.12 * SR); i += 24) {
    let s = 0;
    for (let k = 0; k < 96; k++) s += x[i + k] * x[i + k];
    fine.push(Math.sqrt(s / 96));
  }
  const peak = Math.max(...fine);
  const rise = (fine.findIndex((v) => v > 0.9 * peak) - fine.findIndex((v) => v > 0.1 * peak)) * 0.5;
  const N = 1 << 14;
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  for (let i = 0; i < N; i++) re[i] = x[Math.round(0.01 * SR) + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  fft(re, im);
  let num = 0;
  let den = 0;
  for (let k = 1; k < N / 2; k++) {
    const p = re[k] ** 2 + im[k] ** 2;
    num += (p * k * SR) / N;
    den += p;
  }
  rows.push({
    note: name,
    contactMs: +(simulateContact(note, VEL).contactTime * 1000).toFixed(2),
    attackMs: +rise.toFixed(1),
    promptDbPerS: +(-slope(rel, dt, 0.05, 1.0)).toFixed(1),
    afterDbPerS: slope(rel, dt, 3, 9) === null ? null : +(-slope(rel, dt, 3, 9)).toFixed(1),
    t20s: t20 < 0 ? null : +(t20 * dt).toFixed(2),
    t40s: t40 < 0 ? null : +(t40 * dt).toFixed(2),
    centroidHz: Math.round(num / den),
  });
}
fs.mkdirSync(path.join(ROOT, 'audio_report'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'audio_report/registers.json'), JSON.stringify({ velocity: VEL, rows }, null, 1));
console.table(rows);
