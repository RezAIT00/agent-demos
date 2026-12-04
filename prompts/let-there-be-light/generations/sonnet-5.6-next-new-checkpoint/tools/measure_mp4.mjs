// Measures a delivered MP4 from its decoded pixels:  node tools/measure_mp4.mjs <file.mp4> <name>
// 1. the same per-frame measurements a render writes (work/<name>/seg_0000.stats), for tools/audit.mjs;
// 2. screen-space motion speed by block matching, in pixels per frame at 1920 wide
//    (work/<name>_speed.csv and work/<name>_speed.png).
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './cdp.mjs';
import { writePNG } from './png.mjs';

os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL);
const [file, name = 'mp4'] = process.argv.slice(2);
const W = 1920, H = 1080, FRAME = W * H * 3 / 2, TX = 32, TY = 18, REC = TX * TY + 2;
const LIN = new Float64Array(256);
for (let v = 0; v < 256; v++) { const x = Math.min(1, Math.max(0, (v - 16) / 219)); LIN[v] = x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }

function measure(buf, prev) {
  const rec = new Float32Array(REC);
  const bw = W / TX, bh = H / TY;
  let diff = 0, code = 0;
  for (let y = 0; y < H; y++) {
    const ty = (y / bh) | 0;
    let o = y * W;
    for (let tx = 0; tx < TX; tx++) {
      let s = 0;
      for (let x = 0; x < bw; x++, o++) {
        const v = buf[o];
        s += LIN[v]; code += v;
        if (prev) diff += Math.abs(v - prev[o]);
      }
      rec[ty * TX + tx] += s;
    }
  }
  for (let i = 0; i < TX * TY; i++) rec[i] /= bw * bh;
  rec[TX * TY] = prev ? diff / (W * H) : 0;
  rec[TX * TY + 1] = code / (W * H);
  return rec;
}

// luma pyramid: 240x135 and 120x67
function shrink(buf) {
  const a = new Float32Array(240 * 135), b = new Float32Array(120 * 67);
  for (let y = 0; y < 135 * 8; y++) { const r = (y >> 3) * 240; for (let x = 0; x < W; x++) a[r + (x >> 3)] += buf[y * W + x] / 64; }
  for (let y = 0; y < 67; y++) for (let x = 0; x < 120; x++) b[y * 120 + x] = (a[2 * y * 240 + 2 * x] + a[2 * y * 240 + 2 * x + 1] + a[(2 * y + 1) * 240 + 2 * x] + a[(2 * y + 1) * 240 + 2 * x + 1]) / 4;
  return [a, b];
}
function search(cur, ref, w, h, bx, by, size, cx, cy, range) {
  let best = Infinity, vx = cx, vy = cy;
  for (let dy = cy - range; dy <= cy + range; dy++) {
    if (by + dy < 0 || by + dy + size > h) continue;
    for (let dx = cx - range; dx <= cx + range; dx++) {
      if (bx + dx < 0 || bx + dx + size > w) continue;
      let s = 0.15 * size * size * Math.hypot(dx, dy) * 0.1;
      for (let y = 0; y < size && s < best; y++) {
        const o = (by + y) * w + bx, p = (by + dy + y) * w + bx + dx;
        for (let x = 0; x < size; x++) s += Math.abs(cur[o + x] - ref[p + x]);
      }
      if (s < best) { best = s; vx = dx; vy = dy; }
    }
  }
  return [vx, vy];
}
function speeds(cur, prev) {
  const out = [];
  for (let by = 0; by + 8 <= 67; by += 8) for (let bx = 0; bx + 8 <= 120; bx += 8) {
    let m = 0, v = 0;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) m += cur[1][(by + y) * 120 + bx + x] / 64;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) v += (cur[1][(by + y) * 120 + bx + x] - m) ** 2 / 64;
    if (v < 9) continue;                       // flat blocks carry no motion information
    const c = search(cur[1], prev[1], 120, 67, bx, by, 8, 0, 0, 6);
    const f = search(cur[0], prev[0], 240, 135, 2 * bx, 2 * by, 16, 2 * c[0], 2 * c[1], 2);
    out.push(8 * Math.hypot(f[0], f[1]));
  }
  out.sort((a, b) => a - b);
  const q = p => out.length ? out[Math.min(out.length - 1, Math.floor(p * out.length))] : 0;
  return [q(0.5), q(0.9), out.length];
}

const stats = [], speed = [];
let first = null, prevFrame = null, prevPyr = null, firstPyr = null;
await new Promise((resolve, reject) => {
  const ff = spawn('ffmpeg', ['-v', 'error', '-xerror', '-threads', '6', '-i', path.resolve(ROOT, file), '-map', '0:v:0', '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const buf = Buffer.alloc(FRAME);
  let fill = 0;
  ff.stdout.on('data', d => {
    let o = 0;
    while (o < d.length) {
      const n = Math.min(FRAME - fill, d.length - o);
      d.copy(buf, fill, o, o + n);
      fill += n; o += n;
      if (fill === FRAME) {
        fill = 0;
        const pyr = shrink(buf);
        stats.push(measure(buf, prevFrame));
        speed.push(prevPyr ? speeds(pyr, prevPyr) : [0, 0, 0]);
        if (!first) { first = Buffer.from(buf); firstPyr = pyr; prevFrame = Buffer.alloc(FRAME); }
        buf.copy(prevFrame); prevPyr = pyr;
      }
    }
  });
  ff.on('error', reject);
  ff.on('close', c => c === 0 ? resolve() : reject(new Error('ffmpeg ' + c)));
});
// frame 0 is compared with the last frame: the loop seam
stats[0] = measure(first, prevFrame);
speed[0] = speeds(firstPyr, prevPyr);

const N = stats.length;
mkdirSync(path.join(ROOT, 'work', name), { recursive: true });
const all = new Float32Array(N * REC);
stats.forEach((r, i) => all.set(r, i * REC));
writeFileSync(path.join(ROOT, 'work', name, 'seg_0000.stats'), Buffer.from(all.buffer));
writeFileSync(path.join(ROOT, 'work', `${name}_speed.csv`), 'frame,t,medianPx,p90Px,texturedBlocks\n' + speed.map((s, f) => `${f},${(f / 60).toFixed(3)},${s[0].toFixed(1)},${s[1].toFixed(1)},${s[2]}`).join('\n'));

const PW = Math.ceil(N / 2), PH = 260, img = Buffer.alloc(PW * PH * 4);
for (let i = 0; i < PW * PH; i++) img[i * 4 + 3] = 255;
const dot = (x, y, r, g, b) => { if (y >= 0 && y < PH) { const o = (y * PW + x) * 4; img[o] = r; img[o + 1] = g; img[o + 2] = b; } };
const TOP = 120;                               // pixels per frame at the top of the plot
for (let x = 0; x < PW; x++) {
  const s = x * 2 / 60;
  if ((x * 2) % 60 === 0) for (let y = 0; y < PH; y += (x * 2) % 600 === 0 ? 1 : 4) dot(x, y, 70, 70, 100);
  for (let g = 20; g <= TOP; g += 20) if (x % 6 === 0) dot(x, PH - 10 - Math.round(g / TOP * 240), 60, 60, 60);
  const a = speed[x * 2] || [0, 0], b = speed[x * 2 + 1] || a;
  const y = v => PH - 10 - Math.round(Math.min(1, v / TOP) * 240);
  for (let k = y(Math.max(a[1], b[1])); k <= y(Math.max(a[1], b[1])) + 1; k++) dot(x, k, 255, 150, 40);
  for (let k = y((a[0] + b[0]) / 2) - 1; k <= y((a[0] + b[0]) / 2) + 1; k++) dot(x, k, 235, 235, 235);
}
writePNG(path.join(ROOT, 'work', `${name}_speed.png`), PW, PH, img);

console.log(`${N} frames decoded from ${file}`);
const rows = [];
for (let s = 0; s < 60; s += 2) {
  const part = speed.slice(s * 60, (s + 2) * 60);
  const med = part.map(p => p[0]).sort((a, b) => a - b)[part.length >> 1];
  rows.push(`${s}-${s + 2}s: ${med.toFixed(0)}/${Math.max(...part.map(p => p[0])).toFixed(0)}`);
}
console.log('median screen speed per 2 s (typical/peak, px per frame at 1920 wide):\n  ' + rows.join('  '));
// jumps in speed: a frame far faster than its neighbourhood is a candidate camera snap
const snaps = [];
for (let f = 0; f < N; f++) {
  const near = [];
  for (let k = -6; k <= 6; k++) if (k) near.push(speed[(f + k + N) % N][0]);
  near.sort((a, b) => a - b);
  const med = near[near.length >> 1];
  if (speed[f][2] >= 20 && speed[f][0] > 2.5 * med + 24) snaps.push(`${(f / 60).toFixed(3)} (${speed[f][0].toFixed(0)} vs ${med.toFixed(0)})`);
}
console.log(`isolated speed spikes: ${snaps.join(', ') || 'none'}`);
