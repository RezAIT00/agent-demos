// Scans decoded frames for one-frame events: tiles whose change from the previous frame is far larger than in
// the steps just before and after (things appearing or vanishing).   node tools/popscan.mjs <file.mp4> [minTiles]
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './cdp.mjs';

os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL);
const [file, minArg = '3'] = process.argv.slice(2);
const W = 480, H = 270, TX = 16, TY = 9, FRAME = W * H;
const diffs = [];
let first = null, prev = null;
const tiles = (a, b) => {
  const d = new Float32Array(TX * TY);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d[Math.floor(y / 30) * TX + Math.floor(x / 30)] += Math.abs(a[y * W + x] - b[y * W + x]) / 900;
  return d;
};
await new Promise((resolve, reject) => {
  const ff = spawn('ffmpeg', ['-v', 'error', '-xerror', '-threads', '6', ...(file.endsWith('.txt') ? ['-f', 'concat', '-safe', '0'] : []), '-i', path.resolve(ROOT, file), '-map', '0:v:0', '-vf', `scale=${W}:${H},format=gray`, '-fps_mode', 'passthrough', '-f', 'rawvideo', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
  let pending = Buffer.alloc(0);
  ff.stdout.on('data', d => {
    pending = Buffer.concat([pending, d]);
    while (pending.length >= FRAME) {
      const fr = Buffer.from(pending.subarray(0, FRAME));
      pending = pending.subarray(FRAME);
      if (!first) first = fr;
      diffs.push(prev ? tiles(fr, prev) : null);
      prev = fr;
    }
  });
  ff.on('error', reject);
  ff.on('close', c => c === 0 ? resolve() : reject(new Error('ffmpeg ' + c)));
});
diffs[0] = tiles(first, prev);
const N = diffs.length, hits = [];
for (let f = 0; f < N; f++) {
  let n = 0, worst = 0;
  for (let i = 0; i < TX * TY; i++) {
    const v = diffs[f][i];
    const around = Math.max(diffs[(f - 2 + N) % N][i], diffs[(f - 1 + N) % N][i], diffs[(f + 1) % N][i], diffs[(f + 2) % N][i]);
    if (v > 2.2 * around + 2.5) { n++; worst = Math.max(worst, v - around); }
  }
  if (n >= Number(minArg)) hits.push(`  t=${(f / 60).toFixed(3)} f${f}: ${n} tiles, largest excess ${worst.toFixed(1)}`);
}
console.log(`${N} frames; one-frame events in ${minArg}+ tiles:\n${hits.join('\n') || '  none'}`);
