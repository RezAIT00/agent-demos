// hook measurements from the finished video: node tools/hook.mjs [video]
// every 6th frame: HSV hue bins (30 deg) holding >= 3% of the pixels with S >= 0.35 and V >= 0.25, and the mean V
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { root } from './harness.mjs';
import { Canvas, text, hsv2rgb } from './png.mjs';

const video = process.argv[2] || path.join(root, 'mogged.mp4');
const W = 1080, H = 1350, FS = W * H * 3, hook = path.join(root, 'hook');
fs.mkdirSync(hook, { recursive: true });
const ff = spawn('ffmpeg', ['-v', 'error', '-threads', '4', '-i', video, '-vf', "select='not(mod(n,6))',format=rgb24", '-fps_mode', 'passthrough', '-f', 'rawvideo', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
const frames = []; let buf = Buffer.alloc(0), idx = 0;
const GR = 6, GC = 5, cells = [];                       // 6x5 grid of mean luma for the flash check
function analyse(b, n) {
  const bins = new Float64Array(12); let sumV = 0, cnt = 0, white = 0; const cell = new Float64Array(GR * GC), cellN = new Float64Array(GR * GC);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const i = (y * W + x) * 3, r = b[i] / 255, g = b[i + 1] / 255, bl = b[i + 2] / 255;
    const mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), d = mx - mn;
    const s = mx > 0 ? d / mx : 0;
    sumV += mx; cnt++;
    const Y = 0.2126 * r + 0.7152 * g + 0.0722 * bl; if (Y > 0.92) white++;
    const c = Math.floor(y / H * GR) * GC + Math.floor(x / W * GC); cell[c] += Y; cellN[c]++;
    if (s >= 0.35 && mx >= 0.25) {
      let h = d === 0 ? 0 : mx === r ? ((g - bl) / d + 6) % 6 : mx === g ? (bl - r) / d + 2 : (r - g) / d + 4;
      bins[Math.min(11, Math.floor(h * 60 / 30))]++;
    }
  }
  const frac = Array.from(bins, (v) => v / cnt);
  frames.push({ n, t: n / 60, bins: frac.filter((f) => f >= 0.03).length, meanV: sumV / cnt, frac, whiteFrac: white / cnt, cell: Array.from(cell, (v, i) => v / cellN[i]) });
}
ff.stdout.on('data', (d) => {
  buf = buf.length ? Buffer.concat([buf, d]) : d;
  while (buf.length >= FS) { analyse(buf.subarray(0, FS), idx * 6); idx++; buf = buf.subarray(FS); }
});
await new Promise((r) => ff.on('close', r));
const sum = (sel) => { const f = frames.filter(sel); return { frames: f.length, minBins: Math.min(...f.map((x) => x.bins)), maxBins: Math.max(...f.map((x) => x.bins)), minMeanV: Math.min(...f.map((x) => x.meanV)), meanOfMeanV: f.reduce((a, x) => a + x.meanV, 0) / f.length, worstT: f.reduce((a, x) => (x.bins < a.bins || (x.bins === a.bins && x.meanV < a.meanV) ? x : a)).t, darkestT: f.reduce((a, x) => (x.meanV < a.meanV ? x : a)).t }; };
// flash checks at 10 Hz sampling: full-frame white, and reversals of any grid cell / the whole frame larger than 0.12 luma
const rev = []; let maxWhite = 0;
for (const f of frames) maxWhite = Math.max(maxWhite, f.whiteFrac);
for (let c = -1; c < GR * GC; c++) {
  const s = frames.map((f) => (c < 0 ? f.cell.reduce((a, b) => a + b, 0) / f.cell.length : f.cell[c]));
  const ev = []; for (let i = 2; i < s.length; i++) { const a = s[i - 1] - s[i - 2], b = s[i] - s[i - 1]; if (a * b < 0 && Math.abs(a) > 0.12 && Math.abs(b) > 0.12) ev.push(frames[i].t); }
  let worst = 0; for (const t of ev) worst = Math.max(worst, ev.filter((q) => q >= t && q < t + 1).length);
  rev.push({ cell: c, reversalsPerSecondWorst: worst, at: ev.length ? ev.map((e) => +e.toFixed(1)) : [] });
}
const out = {
  video, sampled: frames.length, rule: 'every 6th frame; hue bin = 30 deg; bin counts if >= 3% of pixels have S >= 0.35 and V >= 0.25',
  first5s: sum((f) => f.t < 5), after5s: sum((f) => f.t >= 5), overall: sum(() => true),
  flash: { maxFractionOfPixelsNearWhite: maxWhite, wholeFrameWorstReversalsPerSecond: rev[0].reversalsPerSecondWorst, cellsWithMoreThan3: rev.filter((r) => r.reversalsPerSecondWorst > 3).map((r) => ({ cell: r.cell, worst: r.reversalsPerSecondWorst, times: r.at })), worstLumaReversalsPerSecondAnyCell: Math.max(...rev.map((r) => r.reversalsPerSecondWorst)), note: 'a reversal is a luma swing above 0.12 each way between 10 Hz samples; 3 Hz would show as 3' },
  frames: frames.map((f) => ({ t: +f.t.toFixed(4), bins: f.bins, meanV: +f.meanV.toFixed(4), frac: f.frac.map((v) => +v.toFixed(4)) })),
};
fs.writeFileSync(path.join(hook, 'colour.json'), JSON.stringify(out, null, 1));
// colour.png: one column per sampled frame, one row per hue bin (brighter = more of the frame), counted cells outlined; a strip of mean V under it
{
  const cw = 3, ch = 22, w = frames.length * cw + 40, h = 12 * ch + 150, cv = new Canvas(w, h);
  frames.forEach((f, i) => f.frac.forEach((v, b) => {
    const k = Math.min(1, Math.sqrt(v / 0.25)), c = hsv2rgb(b * 30 + 15, 0.85, 0.15 + 0.85 * k);
    cv.rect(30 + i * cw, 10 + (11 - b) * ch, 30 + (i + 1) * cw, 10 + (12 - b) * ch - 1, c);
    if (v >= 0.03) cv.rect(30 + i * cw, 10 + (12 - b) * ch - 4, 30 + (i + 1) * cw, 10 + (12 - b) * ch - 1, [255, 255, 255], 0.5);
  }));
  const y0 = 12 * ch + 30;
  frames.forEach((f, i) => { cv.rect(30 + i * cw, y0 + 50 * (1 - f.meanV / 0.8), 30 + (i + 1) * cw, y0 + 50, [180, 170, 255]); cv.rect(30 + i * cw, y0 + 60, 30 + (i + 1) * cw, y0 + 60 + f.bins * 5, [255, 190, 90]); });
  cv.line(30, y0 + 50 * (1 - 0.3 / 0.8), w - 10, y0 + 50 * (1 - 0.3 / 0.8), [255, 255, 255], 0.4); cv.line(30, y0 + 50 * (1 - 0.12 / 0.8), w - 10, y0 + 50 * (1 - 0.12 / 0.8), [255, 255, 255], 0.25);
  cv.line(30, y0 + 60 + 4 * 5, w - 10, y0 + 60 + 4 * 5, [255, 255, 255], 0.4);
  cv.line(30 + 50 * cw / 1.0 * (60 / 6) / 10 * 1, y0 - 10, 30 + 50 * cw * 1.0 * 1, y0 - 10, [255, 255, 255], 0);
  const x5 = 30 + (5 * 60 / 6) * cw; cv.line(x5, 4, x5, h - 6, [255, 255, 255], 0.5);
  cv.save(path.join(hook, 'colour.png'));
}
// luma.png: mean luma of every sampled frame with the 6x5 cell envelope
{
  const w = frames.length * 3 + 40, h = 220, cv = new Canvas(w, h);
  frames.forEach((f, i) => {
    const lo = Math.min(...f.cell), hi = Math.max(...f.cell), m = f.cell.reduce((a, b) => a + b, 0) / f.cell.length;
    cv.rect(30 + i * 3, 200 - hi * 180, 30 + i * 3 + 3, 200 - lo * 180, [70, 60, 130], 0.8); cv.rect(30 + i * 3, 200 - m * 180 - 1, 30 + i * 3 + 3, 200 - m * 180 + 1, [255, 240, 200]);
  });
  const x5 = 30 + (5 * 60 / 6) * 3; cv.line(x5, 4, x5, h - 6, [255, 255, 255], 0.5);
  cv.save(path.join(hook, 'luma.png'));
}
for (const [t, name] of [[0, 'phone_0s'], [2, 'phone_2s']]) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', video, '-vf', `select='eq(n,${t * 60})',scale=432:540:flags=lanczos`, '-frames:v', '1', path.join(hook, name + '.png')]);
console.log(JSON.stringify({ first5s: out.first5s, after5s: out.after5s, overall: out.overall, flash: out.flash }, null, 1));
