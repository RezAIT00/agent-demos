// Photosensitivity check, measured on the encoded film.
// usage: node tools/luma.mjs [video=the-strike.mp4] [outDir=strike]
//
// Relative luminance (linear light, 0..1) per frame for the whole picture and for
// overlapping quarter-screen windows (about a 10 degree field at desk distance).
// A "transition" is a swing of 0.10 or more with the darker state below 0.80; a
// flash is a pair of opposing transitions (WCAG 2.3.1 / ITU-R BT.1702). The limit
// is three flashes in any one second.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, isAbsolute } from 'node:path';
import { Canvas } from './plot.mjs';
import { ROOT } from './lib.mjs';

const abs = (p) => (isAbsolute(p) ? p : join(ROOT, p));
const input = abs(process.argv[2] || 'the-strike.mp4');
const out = abs(process.argv[3] || 'strike');
mkdirSync(out, { recursive: true });

const W = 192, H = 108, FPS = 60;
const lin = new Float64Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
const windows = [];
for (const y of [0, H / 4, H / 2]) for (const x of [0, W / 4, W / 2]) windows.push([x, y, W / 2, H / 2]);

const ff = spawn('ffmpeg', ['-v', 'error', '-threads', '8', '-i', input, '-vf', `scale=${W}:${H}:flags=area:in_color_matrix=bt709,format=rgb24`, '-f', 'rawvideo', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
const size = W * H * 3;
let pending = Buffer.alloc(0);
const full = [], regions = windows.map(() => []), maxPix = [], area = [];
let prev = null;
for await (const chunk of ff.stdout) {
  pending = Buffer.concat([pending, chunk]);
  while (pending.length >= size) {
    const f = pending.subarray(0, size);
    pending = pending.subarray(size);
    const L = new Float32Array(W * H);
    let sum = 0, top = 0;
    for (let i = 0; i < W * H; i++) {
      const v = 0.2126 * lin[f[i * 3]] + 0.7152 * lin[f[i * 3 + 1]] + 0.0722 * lin[f[i * 3 + 2]];
      L[i] = v;
      sum += v;
      if (v > top) top = v;
    }
    full.push(sum / (W * H));
    maxPix.push(top);
    windows.forEach(([x0, y0, w, h], k) => {
      let s = 0;
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) s += L[y * W + x];
      regions[k].push(s / (w * h));
    });
    // share of the picture that jumped by a tenth since the previous frame
    let changed = 0;
    if (prev) for (let i = 0; i < W * H; i++) if (Math.abs(L[i] - prev[i]) >= 0.1 && Math.min(L[i], prev[i]) < 0.8) changed++;
    area.push(changed / (W * H));
    prev = L;
  }
}

function transitions(series) {
  const list = [];
  let lo = series[0], hi = series[0], dir = 0;
  for (let i = 1; i < series.length; i++) {
    const v = series[i];
    if (dir <= 0 && v - lo >= 0.1 && lo < 0.8) { list.push(i); dir = 1; hi = v; }
    else if (dir >= 0 && hi - v >= 0.1 && v < 0.8) { list.push(i); dir = -1; lo = v; }
    if (dir >= 0) hi = Math.max(hi, v);
    if (dir <= 0) lo = Math.min(lo, v);
    if (dir === 0) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  }
  return list;
}
const worstPerSecond = (t) => t.reduce((best, a) => Math.max(best, t.filter((b) => b >= a && b < a + FPS).length / 2), 0);
const step = (s) => s.reduce((best, v, i) => (i && Math.abs(v - s[i - 1]) > best.d ? { d: Math.abs(v - s[i - 1]), i } : best), { d: 0, i: 0 });
const within = (s, frames) => s.reduce((best, v, i) => {
  for (let k = 1; k <= frames && i - k >= 0; k++) if (Math.abs(v - s[i - k]) > best.d) best = { d: Math.abs(v - s[i - k]), i };
  return best;
}, { d: 0, i: 0 });

const all = [full, ...regions];
const flashes = all.map((s) => worstPerSecond(transitions(s)));
const steps = all.map(step);
const bigStep = steps.reduce((a, b) => (b.d > a.d ? b : a));
const tenth = all.map((s) => within(s, 6)).reduce((a, b) => (b.d > a.d ? b : a));
const maxArea = area.reduce((best, v, i) => (v > best.v ? { v, i } : best), { v: 0, i: 0 });
const peakFull = full.reduce((best, v, i) => (v > best.v ? { v, i } : best), { v: 0, i: 0 });
const pass = Math.max(...flashes) <= 3;

const report = [
  `frames analysed: ${full.length}`,
  `mean frame luminance: min ${Math.min(...full).toFixed(4)}, max ${peakFull.v.toFixed(4)} (at ${(peakFull.i / FPS).toFixed(2)} s)`,
  `largest frame-to-frame change of mean luminance (whole picture or any quarter window): ${bigStep.d.toFixed(4)} at ${(bigStep.i / FPS).toFixed(2)} s`,
  `largest change within 0.1 s: ${tenth.d.toFixed(4)} at ${(tenth.i / FPS).toFixed(2)} s`,
  `largest share of pixels changing by 0.10 or more between two frames: ${(maxArea.v * 100).toFixed(2)} % at ${(maxArea.i / FPS).toFixed(2)} s`,
  `flashes in the worst one-second window: whole picture ${flashes[0]}, worst quarter window ${Math.max(...flashes.slice(1))}`,
  `transitions of 0.10 or more over the whole film: whole picture ${transitions(full).length} (at ${transitions(full).map((i) => (i / FPS).toFixed(2)).join(', ') || 'none'})`,
  pass ? 'PASS: never more than three flashes in a second' : 'FAIL',
];
writeFileSync(join(out, 'photosensitivity.txt'), `${report.join('\n')}\n`);
console.log(report.join('\n'));

// the plot
const CW = 1600, CH = 640, left = 80, bottom = 60, topY = 70;
const cv = new Canvas(CW, CH);
const vmax = Math.max(0.2, Math.ceil(Math.max(...all.map((s) => Math.max(...s))) * 11) / 10);
const X = (i) => left + (i / (full.length - 1)) * (CW - left - 20);
const Y = (v) => topY + (1 - v / vmax) * (CH - topY - bottom);
for (let k = 0; k <= 5; k++) {
  const v = (vmax * k) / 5;
  cv.line(left, Y(v), CW - 20, Y(v), [52, 56, 70], 1);
  cv.text(8, Y(v) - 6, v.toFixed(2));
}
for (let s = 0; s <= 60; s += 5) {
  cv.line(X(Math.min(full.length - 1, s * FPS)), topY, X(Math.min(full.length - 1, s * FPS)), CH - bottom, [44, 48, 60], 1);
  cv.text(X(Math.min(full.length - 1, s * FPS)) - 8, CH - bottom + 12, String(s));
}
const draw = (s, c, w, a) => { for (let i = 1; i < s.length; i++) cv.line(X(i - 1), Y(s[i - 1]), X(i), Y(s[i]), c, w, a); };
for (const s of regions) draw(s, [90, 130, 200], 1, 0.45);
draw(full, [240, 200, 110], 2.6, 1);
cv.text(left, 14, 'RELATIVE LUMINANCE  AMBER = WHOLE FRAME  BLUE = QUARTER WINDOWS  X = SECONDS');
cv.text(left, 40, `WORST SECOND ${Math.max(...flashes)} FLASHES (LIMIT 3)   BIGGEST FRAME STEP ${bigStep.d.toFixed(3)}   PEAK MEAN ${peakFull.v.toFixed(3)}`);
cv.save(join(out, 'luma.png'));
