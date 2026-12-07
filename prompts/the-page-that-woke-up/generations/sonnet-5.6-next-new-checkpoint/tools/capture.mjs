// Film capture in resumable chunks: full-viewport screenshots at t = frame/60, drawn at 2880x1620,
// piped into ffmpeg (lanczos to 1920x1080, x264 High). One chunk per queue turn.
// node capture.mjs --chunk k [--size 450] [--samples 24] [--limit n] [--force: render it again]
import { mkdirSync, existsSync, renameSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { open, ready, root } from './lib.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const FRAMES = 3600, FPS = 60;
const size = +opt('--size', 450), k = +opt('--chunk', 0), samples = +opt('--samples', 24), limit = +opt('--limit', size);
const from = k * size, to = Math.min(FRAMES, from + size, from + limit);
const dir = join(root, 'tmp', 'chunks');
mkdirSync(dir, { recursive: true });
const out = join(dir, `c${String(k).padStart(2, '0')}.mp4`), part = out.replace('.mp4', '.part.mp4');
if (existsSync(out) && !args.includes('--force')) { console.log('chunk', k, 'already done'); process.exit(0); }
if (from >= FRAMES) { console.log('no frames in chunk', k); process.exit(0); }
rmSync(part, { force: true });

const t0 = Date.now();
const b = await open({ dsf: 1.5, query: '?render=1&samples=' + samples });
let ff = null;
try {
  await ready(b.page);
  const info = await b.page.evaluate(() => window.__info());
  console.log('GPU:', info.gpu, '| ready in', ((Date.now() - t0) / 1000).toFixed(1), 's | frames', from, '..', to - 1);
  if (!/NVIDIA|AMD|Radeon|Intel/i.test(info.gpu) || /SwiftShader|Basic Render/i.test(info.gpu)) throw new Error('not drawing on a GPU: ' + info.gpu);
  writeFileSync(join(dir, 'info.json'), JSON.stringify(info, null, 1));

  ff = spawn('ffmpeg', ['-hide_banner', '-v', 'error', '-y', '-threads', '8', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
    '-vf', 'scale=1920:1080:flags=lanczos+accurate_rnd+full_chroma_int:out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.2', '-preset', 'slow', '-crf', String(+opt('--crf', 16)), '-g', '120', '-bf', '3', '-maxrate', '48M', '-bufsize', '96M',
    '-x264-params', 'threads=8:aq-mode=2',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-video_track_timescale', '15360', part], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => { ff.on('error', rej); ff.on('close', code => code === 0 ? res() : rej(new Error('ffmpeg exit ' + code))); });
  let slow = 0;
  const start = Date.now();
  for (let n = from; n < to; n++) {
    const s = Date.now();
    await b.page.evaluate(t => window.renderAt(t), n / FPS);
    const png = await b.shot('png');
    if (!ff.stdin.write(png)) await new Promise(r => ff.stdin.once('drain', r));
    slow = Math.max(slow, Date.now() - s);
    if ((n - from) % 60 === 59) console.log(`  ${n + 1 - from}/${to - from}  ${((Date.now() - start) / (n + 1 - from)).toFixed(0)} ms/frame  slowest ${slow} ms`);
  }
  ff.stdin.end();
  await done;
  if (b.errors.length) throw new Error('page errors: ' + b.errors.join(' | '));
  const check = spawnSync('ffmpeg', ['-v', 'error', '-threads', '8', '-i', part, '-f', 'null', '-'], { encoding: 'utf8' });
  if (check.status !== 0 || check.stderr.trim()) throw new Error('chunk does not decode cleanly: ' + check.stderr);
  const probe = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', part], { encoding: 'utf8' });
  if (+probe.stdout.trim() !== to - from) throw new Error(`chunk has ${probe.stdout.trim()} frames, wanted ${to - from}`);
  renameSync(part, out);
  console.log('chunk', k, 'done:', to - from, 'frames in', ((Date.now() - t0) / 1000).toFixed(0), 's');
} catch (e) {
  if (ff) ff.kill();
  console.error(e.message);
  process.exitCode = 1;
} finally { await b.close(); }
