// Local popping: a block of the picture that changes far more between two frames
// than it does just before and just after (something appeared or vanished).
// usage: node tools/localpop.mjs [video=the-strike.mp4] [threshold=7]
import { spawn } from 'node:child_process';
import { join, isAbsolute } from 'node:path';
import { ROOT } from './lib.mjs';

const input = process.argv[2] || 'the-strike.mp4';
const limit = Number(process.argv[3] || 7);
const W = 480, H = 270, B = 30, BX = W / B, BY = H / B, size = W * H;
const ff = spawn('ffmpeg', ['-v', 'error', '-threads', '8', '-i', isAbsolute(input) ? input : join(ROOT, input), '-vf', `scale=${W}:${H}:flags=area,format=gray`, '-f', 'rawvideo', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
let pending = Buffer.alloc(0), prev = null;
const diffs = [new Float32Array(BX * BY)];
for await (const chunk of ff.stdout) {
  pending = Buffer.concat([pending, chunk]);
  while (pending.length >= size) {
    const f = Buffer.from(pending.subarray(0, size));
    pending = pending.subarray(size);
    if (prev) {
      const d = new Float32Array(BX * BY);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) d[((y / B) | 0) * BX + ((x / B) | 0)] += Math.abs(f[y * W + x] - prev[y * W + x]);
      }
      for (let k = 0; k < d.length; k++) d[k] /= B * B;
      diffs.push(d);
    }
    prev = f;
  }
}
const hits = new Map();
for (let i = 4; i < diffs.length - 4; i++) {
  for (let k = 0; k < BX * BY; k++) {
    const around = [-4, -3, -2, 2, 3, 4].map((o) => diffs[i + o][k]).sort((a, b) => a - b);
    const base = around[4];
    const over = diffs[i][k] - base;
    if (over > limit && diffs[i][k] > base * 1.8) {
      const h = hits.get(i) || { over: 0, blocks: 0, at: k };
      h.blocks++;
      if (over > h.over) { h.over = over; h.at = k; }
      hits.set(i, h);
    }
  }
}
console.log(`frames ${diffs.length}; frames with a local jump above ${limit}/255: ${hits.size}`);
for (const [i, h] of [...hits].sort((a, b) => b[1].over - a[1].over).slice(0, 40)) {
  console.log(`  frame ${i} (${(i / 60).toFixed(3)} s): +${h.over.toFixed(1)} in ${h.blocks} block(s), worst around ${Math.round(((h.at % BX) + 0.5) * B * 4)},${Math.round((((h.at / BX) | 0) + 0.5) * B * 4)}`);
}
