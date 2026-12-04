// Loudness over time of the score (or of an MP4's audio): integrated, true peak, momentary and short-term maxima,
// and the windows at the detonation.   node tools/loudness.mjs <file>
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { ROOT } from './cdp.mjs';

const file = path.resolve(ROOT, process.argv[2] || 'soundtrack.wav');
const run = args => spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-threads', '8', ...args], { encoding: 'utf8', maxBuffer: 1 << 27 });
const r = run(['-i', file, '-map', '0:a:0', '-af', 'ebur128=metadata=1:peak=true,ametadata=print:file=-', '-f', 'null', '-']);
if (r.status !== 0) throw new Error(r.stderr.slice(-3000));
const rows = [];
let cur = null;
for (const line of r.stdout.split(/\r?\n/)) {
  let m = line.match(/pts_time:([\d.]+)/);
  if (m) { cur = { t: Number(m[1]) + 0.1 }; rows.push(cur); continue; } // end of the measured window
  m = line.match(/lavfi\.r128\.(M|S)=(-?[\d.]+|nan|-inf)/);
  if (m && cur) cur[m[1]] = Number(m[2]);
}
const summary = r.stderr.slice(r.stderr.lastIndexOf('Summary:'));
const I = summary.match(/I:\s+(-?[\d.]+) LUFS/), P = summary.match(/Peak:\s+(-?[\d.]+) dBFS/);
console.log(`${path.basename(file)}: integrated ${I?.[1]} LUFS, true peak ${P?.[1]} dBTP`);
const best = (key, a, b) => rows.filter(x => x.t >= a && x.t <= b && Number.isFinite(x[key])).reduce((p, x) => (!p || x[key] > p[key] ? x : p), null);
for (const [key, win] of [['M', 0.4], ['S', 3]]) {
  const all = best(key, 0, 61), det = best(key, 29.5 + (key === 'M' ? 0.4 : 3) - 0.05, 32.55);
  const rest = rows.filter(x => Number.isFinite(x[key]) && (x.t < 29.5 || x.t > 29.5 + win + 3.0)).reduce((p, x) => (!p || x[key] > p[key] ? x : p), null);
  console.log(`${key === 'M' ? 'momentary' : 'short-term'}: film maximum ${all[key].toFixed(1)} LUFS (window ending ${all.t.toFixed(1)} s); ` +
    `after the detonation ${det[key].toFixed(1)} (ending ${det.t.toFixed(1)}); loudest elsewhere ${rest[key].toFixed(1)} (ending ${rest.t.toFixed(1)})`);
}
