// node tools/stills.mjs — pulls the PNG stills out of the finished video (frame-accurate).
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib.mjs';

const VIDEO = join(ROOT, 'world-slices-xl.mp4');
const OUT = join(ROOT, 'stills');

// [file name, seconds into the flight]
const STILLS = [
  ['01_overview', 0.5],
  ['02_japan', 8.6],
  ['03_egypt', 19.2],
  ['04_cutface_egypt_tomb', 27.2],
  ['05_iceland', 33.8],
  ['06_brazil', 40.4],
  ['07_united_states', 54.4],
  ['08_india', 62.4],
  ['09_australia', 73.6],
  ['10_kenya', 83.6],
  ['11_cutface_brazil_reef', 49.4],
  ['12_core', 93.8],
];

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const [name, t] of STILLS) {
  const frame = Math.round(t * 30);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', ((frame - 0.25) / 30).toFixed(4), '-i', VIDEO, '-frames:v', '1', '-update', '1', '-pix_fmt', 'rgb24', join(OUT, `${name}.png`)], { stdio: 'inherit' });
  console.log(`${name}.png  frame ${frame}  t=${(frame / 30).toFixed(2)} s`);
}
