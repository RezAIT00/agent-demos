// Look for popping, flicker and camera hitches: the mean difference between
// consecutive frames should change smoothly, so report frames that stand out
// from their neighbours.
// usage: node tools/popcheck.mjs <video>
import { spawn } from 'node:child_process';
import { join, isAbsolute } from 'node:path';
import { ROOT } from './lib.mjs';

const input = process.argv[2] || 'the-strike.mp4';
const W = 192, H = 108, size = W * H;
const ff = spawn('ffmpeg', ['-v', 'error', '-threads', '8', '-i', isAbsolute(input) ? input : join(ROOT, input), '-vf', `scale=${W}:${H}:flags=area,format=gray`, '-f', 'rawvideo', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
let pending = Buffer.alloc(0), prev = null;
const diff = [0], worstPix = [0];
for await (const chunk of ff.stdout) {
  pending = Buffer.concat([pending, chunk]);
  while (pending.length >= size) {
    const f = Buffer.from(pending.subarray(0, size));
    pending = pending.subarray(size);
    if (prev) {
      let s = 0, m = 0;
      for (let i = 0; i < size; i++) { const d = Math.abs(f[i] - prev[i]); s += d; if (d > 24) m++; }
      diff.push(s / size);
      worstPix.push(m);
    }
    prev = f;
  }
}
const spikes = [];
for (let i = 3; i < diff.length - 3; i++) {
  const around = [diff[i - 3], diff[i - 2], diff[i - 1], diff[i + 1], diff[i + 2], diff[i + 3]].sort((a, b) => a - b);
  const median = (around[2] + around[3]) / 2;
  if (diff[i] - median > 0.45 && diff[i] > median * 1.35) spikes.push({ i, d: diff[i], median });
}
spikes.sort((a, b) => b.d - b.median - (a.d - a.median));
console.log(`frames ${diff.length}; mean step ${(diff.reduce((a, b) => a + b, 0) / diff.length).toFixed(2)} (of 255); max ${Math.max(...diff).toFixed(2)}`);
console.log(`isolated spikes: ${spikes.length}`);
for (const s of spikes.slice(0, 20)) console.log(`  frame ${s.i} (${(s.i / 60).toFixed(3)} s): ${s.d.toFixed(2)} vs neighbours ${s.median.toFixed(2)}`);
// per second, to see where motion is fastest
const per = [];
for (let s = 0; s < diff.length / 60; s++) per.push(Math.max(...diff.slice(s * 60, s * 60 + 60)).toFixed(1));
console.log('max step per second:', per.join(' '));
