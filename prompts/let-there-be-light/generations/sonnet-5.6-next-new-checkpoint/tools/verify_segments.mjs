// Fully decodes every render segment, one at a time, and checks the decoded pixels against the
// measurements taken from the raw GPU frames at render time:  node tools/verify_segments.mjs <name>
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './cdp.mjs';

const name = process.argv[2] || 'final';
const dir = path.join(ROOT, 'work', name);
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

function decode(file, onFrame) {
  return new Promise((resolve, reject) => {
    const ff = spawn('ffmpeg', ['-v', 'error', '-xerror', '-threads', '4', '-i', file, '-map', '0:v:0', '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-'], { stdio: ['ignore', 'pipe', 'pipe'] });
    try { os.setPriority(ff.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {}
    const buf = Buffer.alloc(FRAME);
    let fill = 0, frames = 0, err = '';
    ff.stderr.on('data', d => { err += d; });
    ff.stdout.on('data', d => {
      let o = 0;
      while (o < d.length) {
        const n = Math.min(FRAME - fill, d.length - o);
        d.copy(buf, fill, o, o + n);
        fill += n; o += n;
        if (fill === FRAME) { onFrame(buf, frames++); fill = 0; }
      }
    });
    ff.on('error', reject);
    ff.on('close', c => resolve({ code: c, frames, rest: fill, err: err.trim() }));
  });
}

const segs = readdirSync(dir).filter(f => /^seg_\d+\.mkv$/.test(f)).sort();
let total = 0, bad = [], prev = null, first = null, firstRec = null;
for (const s of segs) {
  const b = readFileSync(path.join(dir, s.replace('.mkv', '.stats')));
  const stats = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  let worstCode = 0, worstTile = 0, worstDiff = 0;
  const r = await decode(path.join(dir, s), (frame, i) => {
    const rec = measure(frame, prev);
    if (!prev) { prev = Buffer.alloc(FRAME); first = Buffer.from(frame); firstRec = stats.slice(0, REC); }
    else {
      const want = stats.subarray(i * REC, (i + 1) * REC);
      worstDiff = Math.max(worstDiff, Math.abs(rec[TX * TY] - want[TX * TY]));
    }
    const want = stats.subarray(i * REC, (i + 1) * REC);
    worstCode = Math.max(worstCode, Math.abs(rec[TX * TY + 1] - want[TX * TY + 1]));
    for (let k = 0; k < TX * TY; k++) worstTile = Math.max(worstTile, Math.abs(rec[k] - want[k]));
    frame.copy(prev);
  });
  const ok = r.code === 0 && !r.err && r.rest === 0 && r.frames === 300 && stats.length === 300 * REC && worstCode < 1e-3 && worstTile < 1e-4 && worstDiff < 1e-3;
  total += r.frames;
  if (!ok) bad.push(s);
  console.log(`${s}: ${r.frames} frames, exit ${r.code}, max |mean code - stats| ${worstCode.toExponential(1)}, max |tile lum - stats| ${worstTile.toExponential(1)}, max |frame diff - stats| ${worstDiff.toExponential(1)} ${ok ? 'OK' : 'FAIL ' + r.err.slice(0, 300)}`);
}
// the first frame's difference was measured against frame 3599, which is only known at the end
const seam = measure(first, prev)[TX * TY];
console.log(`seam: |decoded frame0 - decoded frame3599| ${seam.toFixed(4)}, recorded at render time ${firstRec[TX * TY].toFixed(4)}`);
console.log(`total ${total} frames in ${segs.length} segments; failed: ${bad.join(' ') || 'none'}`);
process.exitCode = bad.length || total !== 3600 ? 1 : 0;
