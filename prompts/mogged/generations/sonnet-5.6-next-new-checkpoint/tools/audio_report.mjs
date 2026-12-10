// audio proof from the finished file: node tools/audio_report.mjs [mp4]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { root } from './harness.mjs';
import { Canvas } from './png.mjs';

const file = process.argv[2] || path.join(root, 'mogged.mp4'), dir = path.join(root, 'audio_report');
fs.mkdirSync(dir, { recursive: true });
const src = fs.readFileSync(path.join(root, 'src', 'js', '80_audio.js'), 'utf8');
const F = new Function(src + '\nreturn audioFactory;')()();
const LEN = F.LEN;
// ffmpeg's own meters
const run = (args) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-threads', '1', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 }); return r.stderr; };
const eb = run(['-i', file, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-']);
fs.writeFileSync(path.join(dir, 'ebur128.txt'), eb.slice(eb.lastIndexOf('Summary:') >= 0 ? eb.lastIndexOf('Summary:') : 0));
const as = run(['-i', file, '-vn', '-af', 'astats=metadata=0', '-f', 'null', '-']);
fs.writeFileSync(path.join(dir, 'astats.txt'), as.slice(as.indexOf('[Parsed_astats')));
const summary = eb.slice(eb.lastIndexOf('Summary:'));
const num = (re) => { const m = summary.match(re); return m ? +m[1] : null; };
// decode, then measure with the same meters (K-weighting, gating) in JS, and make the charts
const dec = execFileSync('ffmpeg', ['-v', 'error', '-threads', '1', '-i', file, '-vn', '-f', 'f32le', '-ac', '2', '-ar', '48000', '-'], { maxBuffer: 1 << 30 });
const n = Math.min(LEN, dec.length / 8), L = new Float32Array(LEN), R = new Float32Array(LEN);
for (let i = 0; i < n; i++) { L[i] = dec.readFloatLE(i * 8); R[i] = dec.readFloatLE(i * 8 + 4); }
let dc = 0, sumL = 0, clip = 0; for (let i = 0; i < n; i++) { sumL += L[i] + R[i]; if (Math.abs(L[i]) >= 0.999 || Math.abs(R[i]) >= 0.999) clip++; } dc = sumL / (2 * n);
const ld = F.meters.loudness(L, R), tp = F.meters.truePeak(L, R), oct = F.meters.octaves(L, R);
// biggest rise in short-term and momentary loudness over one second
const jump = (arr, hop) => { const k = Math.round(1 / hop); let best = -99, at = 0, worstDrop = 0, dropAt = 0; for (let i = k; i < arr.length; i++) { const d = arr[i] - arr[i - k]; if (d > best) { best = d; at = i * hop; } if (d < worstDrop) { worstDrop = d; dropAt = i * hop; } } return { biggestRiseDbPerSecond: +best.toFixed(2), at: +at.toFixed(1), biggestDropDbPerSecond: +worstDrop.toFixed(2), dropAt: +dropAt.toFixed(1) }; };
const st = ld.shortTerm.map((v) => v), mo = ld.momentary;
const pink = oct.filter((o) => o.fc >= 250 && o.fc <= 1000).reduce((a, o) => a + o.db, 0) / 3;
const report = {
  file, ebur128: { integratedLUFS: num(/I:\s+(-?[\d.]+) LUFS/), loudnessRangeLU: num(/LRA:\s+(-?[\d.]+) LU/), truePeakDBTP: num(/Peak:\s+(-?[\d.]+) dBFS/) },
  jsMeters: { integratedLUFS: +ld.integrated.toFixed(2), truePeakDBTP: +(20 * Math.log10(tp)).toFixed(2) },
  dcOffset: dc, samplesAtOrAbove0p999: clip,
  shortTermLoudness: jump(st, ld.hop), momentaryLoudness: jump(mo, ld.hop),
  octaveBandsDbfs: oct.map((o) => ({ centreHz: o.fc, levelDb: +o.db.toFixed(1), relativeToPinkReferenceDb: +(o.db - pink).toFixed(1) })), pinkReference: 'equal energy per octave, anchored at the mean of the 250 Hz, 500 Hz and 1 kHz bands',
  length: { samples: n, seconds: n / 48000 },
};
fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(report, null, 1));
// short-term loudness plot: x 0..40 s, y -30..-6 LUFS; lines at -14 (target) and +-8 dB steps are drawn as faint grid
{
  const w = 1400, h = 420, x0 = 40, x1 = w - 20, y0 = 20, y1 = h - 30, cv = new Canvas(w, h);
  const X = (t) => x0 + (t / 40) * (x1 - x0), Y = (db) => y1 - ((db + 30) / 24) * (y1 - y0);
  for (let db = -30; db <= -6; db += 4) cv.line(x0, Y(db), x1, Y(db), [60, 56, 90], db === -14 ? 0.9 : 0.35);
  for (let t = 0; t <= 40; t += 5) cv.line(X(t), y0, X(t), y1, [60, 56, 90], 0.35);
  for (const [t, c] of [[5, 0], [13, 0], [22, 0], [30, 0], [35, 0], [37.5, 0]]) cv.line(X(t), y0, X(t), y1, [200, 160, 80], 0.5);
  for (let i = 1; i < mo.length; i++) cv.line(X(i * ld.hop), Y(Math.max(-30, mo[i - 1])), X((i + 1) * ld.hop), Y(Math.max(-30, mo[i])), [120, 110, 210], 0.7);
  for (let i = 1; i < st.length; i++) { const a = (i - 1) * ld.hop + 1.5, b = i * ld.hop + 1.5; for (let k = -1; k <= 1; k++) cv.line(X(a), Y(st[i - 1]) + k * 0.5, X(b), Y(st[i]) + k * 0.5, [255, 235, 190], 1); }
  cv.line(x0, Y(report.jsMeters.integratedLUFS), x1, Y(report.jsMeters.integratedLUFS), [120, 255, 160], 0.8);
  cv.save(path.join(dir, 'short_term_loudness.png'));
}
// octave bands against the pink reference
{
  const w = 900, h = 420, x0 = 50, y0 = 20, y1 = h - 30, cv = new Canvas(w, h), bw = 60;
  const lo = -70, hi = -10, Y = (db) => y1 - ((db - lo) / (hi - lo)) * (y1 - y0);
  for (let db = lo; db <= hi; db += 10) cv.line(x0, Y(db), w - 20, Y(db), [60, 56, 90], 0.4);
  oct.forEach((o, i) => { const x = x0 + 30 + i * (bw + 30); cv.rect(x, Y(Math.max(lo, o.db)), x + bw, y1, [140, 120, 230], 0.9); cv.rect(x, Y(pink) - 1, x + bw, Y(pink) + 1, [120, 255, 160]); });
  cv.save(path.join(dir, 'octave_bands.png'));
}
execFileSync('ffmpeg', ['-v', 'error', '-y', '-threads', '2', '-i', file, '-vn', '-lavfi', 'showspectrumpic=s=1600x700:legend=1:scale=log:fscale=log:stop=16000:start=40:color=intensity:gain=1:drange=90', path.join(dir, 'spectrogram.png')]);
console.log(JSON.stringify(report, null, 1));
