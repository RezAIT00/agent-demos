// Measure tick onsets and levels in a finished soundtrack.
//   node checks/audio-check.mjs [file.wav|file.mp4]   (default first-tick.mp4)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tickSchedule } from '../src/audio.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.resolve(process.argv[2] || path.join(ROOT, 'first-tick.mp4'));
const SR = 48000;
const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-map', '0:a:0', '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 28 });
const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.length >> 2);
const n = pcm.length / 2;
const mono = new Float32Array(n);
for (let i = 0; i < n; i++) mono[i] = Math.max(Math.abs(pcm[2 * i]), Math.abs(pcm[2 * i + 1]));
const db = (v) => 20 * Math.log10(Math.max(v, 1e-9));
const peakIn = (a, b) => { let p = 0; for (let i = Math.max(0, Math.round(a * SR)); i < Math.min(n, Math.round(b * SR)); i++) p = Math.max(p, mono[i]); return p; };

// a "frame" is the nearest one, as in the timing check: frame n is renderAt(n/30)
// onset: first sample, searching from 12 ms before the expected time, that
// rises well above what was sounding just before (and above 6 % of the event)
function onset(t, slow) {
  const before = peakIn(t - (slow ? 0.12 : 0.05), t - 0.012);
  const peak = peakIn(t - 0.005, t + (slow ? 0.25 : 0.045));
  const thr = Math.max(before * 1.8, peak * 0.06);
  for (let i = Math.round((t - 0.012) * SR); i < Math.round((t + 0.2) * SR); i++) if (mono[i] > thr) return { at: i / SR, peak };
  return { at: null, peak };
}

const ticks = tickSchedule().map((e) => {
  const o = onset(e.t, e.kind !== 'tick');
  return { beat: e.k, kind: e.kind, expected_s: +e.t.toFixed(4), expectedFrame: Math.round(e.t * 30), measured_s: o.at === null ? null : +o.at.toFixed(4), error_ms: o.at === null ? null : +((o.at - e.t) * 1000).toFixed(2), measuredFrame: o.at === null ? null : Math.round(o.at * 30), fromFrameTime_ms: o.at === null ? null : +((o.at - Math.round(e.t * 30) / 30) * 1000).toFixed(2), peak_dBFS: +db(o.peak).toFixed(1) };
});
const found = ticks.filter((t) => t.measured_s !== null);
const onFrame = found.filter((t) => t.measuredFrame === t.expectedFrame).length;
const errs = found.map((t) => Math.abs(t.error_ms));
let peak = 0, sq = 0;
for (let i = 0; i < pcm.length; i++) { peak = Math.max(peak, Math.abs(pcm[i])); sq += pcm[i] * pcm[i]; }
const rms = (a, b) => { let s = 0, c = 0; for (let i = Math.round(a * SR) * 2; i < Math.round(b * SR) * 2; i++, c++) s += pcm[i] * pcm[i]; return +db(Math.sqrt(s / c)).toFixed(1); };
const summary = {
  file: path.basename(file), seconds: +(n / SR).toFixed(3),
  peak_dBFS: +db(peak).toFixed(2), rms_dBFS: +db(Math.sqrt(sq / pcm.length)).toFixed(1),
  ticksExpected: ticks.length, ticksFound: found.length, onExpectedFrame: onFrame,
  maxOnsetError_ms: +Math.max(...errs).toFixed(2), meanOnsetError_ms: +(errs.reduce((a, b) => a + b, 0) / errs.length).toFixed(2),
  firstTick: ticks[0], slowMotion: ticks.filter((t) => t.kind !== 'tick'), lastTick: ticks[ticks.length - 1],
  roomTone_rms_dBFS: rms(38.5, 39.3), silenceBeforeFirstTick_rms_dBFS: rms(39.5, 39.98), afterLastTick_rms_dBFS: rms(59.8, 60),
};
fs.writeFileSync(path.join(ROOT, 'checks', `audio-${path.extname(file).slice(1)}.json`), JSON.stringify({ summary, ticks }, null, 1));
console.log(JSON.stringify(summary, null, 1));
const off = found.filter((t) => t.measuredFrame !== t.expectedFrame);
if (off.length) console.log('off expected frame:', off.slice(0, 12).map((t) => `beat ${t.beat} ${t.kind} ${t.error_ms} ms`).join(', '));
