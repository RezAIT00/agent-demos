// Watch the finished film as numbers: every frame against the one before it.
//   node tools/motion.mjs [film.mp4]      (decode only, so it may run outside the GPU queue)
// Finds pops and hidden cuts (one frame unlike both its neighbours' motion), frozen runs, and flashes
// (large luminance swings more than three times in a second). Writes work/motion.txt and work/motion.png.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { writePNG } from './sheet.mjs';
import { ROOT } from './lib.mjs';

const file = process.argv[2] || path.join(ROOT, 'two-hundred-ms.mp4');
const W = 240, H = 135, N = W * H;
const input = file.endsWith('.txt') ? ['-f', 'concat', '-safe', '0', '-i', file] : ['-i', file];     // a segment list also works
const ff = spawn('ffmpeg', ['-v', 'error', '-threads', '4', ...input, '-vf', `scale=${W}:${H}:flags=area,format=gray`, '-f', 'rawvideo', '-'],
  { stdio: ['ignore', 'pipe', 'inherit'] });

// video luma is limited range; ffmpeg's gray output is full range
const LIN = Float32Array.from({ length: 256 }, (_, v) => Math.pow(v / 255, 2.2));
const BX = 3, BY = 3;                       // flash analysis: whole frame and a 3 x 3 grid
const diff = [], mean = [], blocks = [], clipped = [];
let prev = null, pend = Buffer.alloc(0);
for await (const chunk of ff.stdout) {
  pend = Buffer.concat([pend, chunk]);
  while (pend.length >= N) {
    const f = Buffer.from(pend.subarray(0, N));
    pend = pend.subarray(N);
    let d = 0, m = 0, white = 0;
    const b = new Float64Array(BX * BY + 1);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const v = f[y * W + x];
        if (prev) d += Math.abs(v - prev[y * W + x]);
        m += v;
        if (v > 250) white++;
        const l = LIN[v];
        b[Math.floor((y * BY) / H) * BX + Math.floor((x * BX) / W)] += l;
        b[BX * BY] += l;
      }
    }
    for (let k = 0; k < BX * BY; k++) b[k] /= N / (BX * BY);
    b[BX * BY] /= N;
    diff.push(d / N); mean.push(m / N); blocks.push(b); clipped.push(white / N);
    prev = f;
  }
}
const n = diff.length;
const at = (i) => (i / 60).toFixed(3);
const lines = [`${n} frames from ${path.basename(file)}`];

// ---- pops: a step far larger than the motion either side of it
const pops = [];
for (let i = 2; i < n - 2; i++) {
  const around = [diff[i - 2], diff[i - 1], diff[i + 1], diff[i + 2]].sort((a, c) => a - c);
  const typical = (around[1] + around[2]) / 2;
  const ratio = diff[i] / (typical + 0.6);
  if (ratio > 1.8 && diff[i] - typical > 2.5) pops.push({ i, ratio, d: diff[i], typical });
}
pops.sort((a, c) => c.ratio - a.ratio);
lines.push('', `sudden steps (frame-to-frame change well above its neighbours): ${pops.length}`);
for (const p of pops.slice(0, 30)) lines.push(`  t=${at(p.i)} s  frame ${p.i}: change ${p.d.toFixed(1)} against ${p.typical.toFixed(1)} around it (x${p.ratio.toFixed(1)})`);

// ---- frozen runs
const frozen = [];
let run = 0;
for (let i = 1; i <= n; i++) {
  if (i < n && diff[i] < 0.05) run++;
  else { if (run >= 12) frozen.push([i - run, i]); run = 0; }
}
lines.push('', `runs of 0.2 s or more with no change at all: ${frozen.length}`);
for (const [a, b] of frozen) lines.push(`  ${at(a)} - ${at(b)} s`);

// ---- flashes: opposing luminance swings of 10 % of full white, darker state below 0.8
let worst = { flashes: 0, i: 0, region: 0 };
for (let r = 0; r <= BX * BY; r++) {
  const swings = [];
  let ref = blocks[0][r], dir = 0;
  for (let i = 1; i < n; i++) {
    const v = blocks[i][r];
    if (dir >= 0 && v > ref) { ref = v; if (dir === 0) dir = 1; continue; }
    if (dir <= 0 && v < ref) { ref = v; if (dir === 0) dir = -1; continue; }
    if (Math.abs(v - ref) >= 0.1 && Math.min(v, ref) < 0.8) { swings.push(i); dir = v > ref ? 1 : -1; ref = v; }
  }
  for (let a = 0; a < swings.length; a++) {
    let b = a;
    while (b < swings.length && swings[b] - swings[a] < 60) b++;
    const flashes = (b - a) / 2;
    if (flashes > worst.flashes) worst = { flashes, i: swings[a], region: r };
  }
}
lines.push('', `most flashes in any one second, any region: ${worst.flashes}${worst.flashes ? ` (from t=${at(worst.i)} s, region ${worst.region === BX * BY ? 'whole frame' : worst.region})` : ''}  [limit 3]`);

let maxMeanStep = 0, maxMeanAt = 0, maxWhite = 0, maxWhiteAt = 0;
for (let i = 0; i < n; i++) {
  if (i && Math.abs(mean[i] - mean[i - 1]) > maxMeanStep) { maxMeanStep = Math.abs(mean[i] - mean[i - 1]); maxMeanAt = i; }
  if (clipped[i] > maxWhite) { maxWhite = clipped[i]; maxWhiteAt = i; }
}
lines.push(`largest one-frame change of average brightness: ${maxMeanStep.toFixed(1)} / 255 at t=${at(maxMeanAt)} s`);
lines.push(`largest share of near-white pixels: ${(maxWhite * 100).toFixed(1)} % at t=${at(maxWhiteAt)} s`);

// ---- picture: frame change (white), average brightness (amber), a grid line every 5 s
const PW = 1800, PH = 360;
const px = Buffer.alloc(PW * PH * 3, 14);
const plot = (x, y, c) => { if (x >= 0 && x < PW && y >= 0 && y < PH) px.set(c, (Math.round(y) * PW + Math.round(x)) * 3); };
for (let s = 5; s < 60; s += 5) for (let y = 0; y < PH; y += 4) plot(Math.round((s / 60) * PW), y, [70, 70, 70]);
for (let i = 0; i < n; i++) {
  const x = Math.floor((i / n) * PW);
  const h = Math.min(PH - 1, diff[i] * 7);
  for (let y = 0; y < h; y += 1) plot(x, PH - 1 - y, [150, 150, 150]);
  plot(x, PH - 1 - (mean[i] / 255) * (PH - 1), [255, 180, 60]);
}
for (const p of pops.slice(0, 30)) for (let y = 0; y < 14; y++) plot(Math.floor((p.i / n) * PW), y, [255, 70, 70]);
writePNG(path.join(ROOT, 'work', 'motion.png'), { w: PW, h: PH, px });
fs.writeFileSync(path.join(ROOT, 'work', 'motion.txt'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
