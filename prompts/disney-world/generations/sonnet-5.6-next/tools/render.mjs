// Deterministic offline render: steps renderAt(t) frame by frame and pipes PNGs into ffmpeg.
//   node tools/render.mjs [--ss 2] [--samples 16] [--out disney-world.mp4]
import { spawn, execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { openDiorama, grab, root } from './browser.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const SIZE = 1080, FPS = 30, FRAMES = 360;
const ss = +arg('ss', 2), samples = +arg('samples', 16);
const out = join(root, arg('out', 'disney-world.mp4'));
const STILLS = { 0: 'still_01_t00.0s', 90: 'still_02_t03.0s', 180: 'still_03_t06.0s', 270: 'still_04_t09.0s' };
mkdirSync(join(root, 'stills'), { recursive: true });

const started = Date.now();
const { browser, page, info, logs } = await openDiorama({ size: SIZE, ss, samples });
console.log('GPU:', info.gpu);
console.log(`rendering ${FRAMES} frames at ${SIZE * ss}px internal, ${samples} accumulation samples per frame`);

const ff = spawn('ffmpeg', [
  '-y', '-v', 'error',
  '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
  '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p',
  '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.2', '-preset', 'slow', '-crf', '16',
  '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  '-r', String(FPS), '-an', '-movflags', '+faststart', out,
], { stdio: ['pipe', 'inherit', 'inherit'] });
const done = new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exited ' + c)))));

for (let i = 0; i < FRAMES; i++) {
  const png = await grab(page, i / FPS);
  if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once('drain', r));
  if (i % 60 === 59) console.log(`  ${i + 1}/${FRAMES}  ${((Date.now() - started) / 1000).toFixed(0)}s`);
}
ff.stdin.end();
await done;
const bad = logs.filter((l) => /\[error\]|pageerror/i.test(l));
if (bad.length) console.log(bad.slice(0, 8).join('\n'));
await browser.close();
console.log(`done in ${((Date.now() - started) / 1000).toFixed(1)}s`);
// stills are pulled back out of the encoded video, so they show exactly what it contains
for (const [n, name] of Object.entries(STILLS))
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', out, '-vf', `select=eq(n\\,${n}),scale=in_color_matrix=bt709:in_range=tv:out_range=full,format=rgb24`, '-frames:v', '1', join(root, 'stills', name + '.png')]);
console.log(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries',
  'stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,nb_read_frames,duration:format=duration,size,bit_rate', '-of', 'default=noprint_wrappers=1', out]).toString());
