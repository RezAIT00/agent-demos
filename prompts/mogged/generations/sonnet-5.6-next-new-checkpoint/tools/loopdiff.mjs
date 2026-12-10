// mean absolute pixel difference (of 255) between frames of the film: node tools/loopdiff.mjs
import { execFileSync } from 'node:child_process';
const fr = (n) => execFileSync('ffmpeg', ['-v', 'error', '-i', 'mogged.mp4', '-vf', `select='eq(n,${n})',scale=540:675`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 28 });
const d = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return (s / a.length).toFixed(2); };
const f0 = fr(0), f1 = fr(1), f2 = fr(2398), f3 = fr(2399);
console.log(`frame 2399 vs frame 0: ${d(f3, f0)}   frame 0 vs 1: ${d(f0, f1)}   frame 2398 vs 2399: ${d(f2, f3)}`);
