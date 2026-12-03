// Deterministic offline capture: renderAt(i/30) for 480 frames, piped as PNG into ffmpeg.
// Usage: node render.mjs [out.mp4]
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { open, grab, ROOT } from './browser.mjs';

const FPS = 30, SECONDS = 16, FRAMES = FPS * SECONDS;
const out = resolve(process.argv[2] ?? join(ROOT, 'post-asi.mp4'));
const started = Date.now();

const { browser, page } = await open({ profile: 'profile-render' });

const ffmpeg = spawn('ffmpeg', [
  '-y', '-v', 'error',
  '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
  '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p',
  '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p',
  '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
  '-x264-params', 'colorprim=bt709:transfer=bt709:colormatrix=bt709',
  '-r', String(FPS), '-an', '-movflags', '+faststart', out,
], { stdio: ['pipe', 'inherit', 'inherit'] });

for (let i = 0; i < FRAMES; i++) {
  const png = await grab(page, i / FPS);
  if (!ffmpeg.stdin.write(png)) await once(ffmpeg.stdin, 'drain');
  if (i % 60 === 59) console.log(`frame ${i + 1}/${FRAMES}  ${((Date.now() - started) / 1000).toFixed(1)} s`);
}
ffmpeg.stdin.end();
const [code] = await once(ffmpeg, 'close');
await browser.close();
if (code !== 0) throw new Error(`ffmpeg exited with ${code}`);
console.log(`wrote ${out}  ${(statSync(out).size / 1e6).toFixed(1)} MB in ${((Date.now() - started) / 1000).toFixed(1)} s`);
