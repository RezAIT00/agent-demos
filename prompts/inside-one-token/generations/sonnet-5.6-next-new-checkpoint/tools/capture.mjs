// Render a stretch of the film to one H.264 segment (GPU queue, resumable):
//   node tools/capture.mjs --start 0 --end 360 --out .cache/seg/000.mp4
// The page renders frame f with window.renderAt(f / 60), reads it back and POSTs the raw
// pixels to this process, which pipes them straight into ffmpeg. No frames touch the disk.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFile } from 'node:child_process';
import { ROOT, startServer, openBrowser, gpuName } from './common.mjs';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : def; };
const W = Number(arg('w', 1920)), H = Number(arg('h', 1080)), FPS = 60;
const start = Number(arg('start', 0)), end = Number(arg('end', 3600)), step = Number(arg('step', 1));
const samples = Number(arg('samples', 24)), ss = Number(arg('ss', 1.5));
// --page renders a frozen copy of the build, so work on the live page cannot split the film
const pageFile = arg('page', fs.existsSync(path.join(ROOT, '.cache', 'film.html')) ? '.cache/film.html' : 'inside-one-token.html');
// fast passes take up to this many sub-frames (0 = always --samples)
const maxSamples = Number(arg('max', 0));
const crf = arg('crf', '14'), preset = arg('preset', 'slow');
const out = path.resolve(arg('out', path.join(ROOT, '.cache', 'seg', 'draft.mp4')));
fs.mkdirSync(path.dirname(out), { recursive: true });
if (fs.existsSync(out) && !process.argv.includes('--force')) { console.log('exists, skipping', out); process.exit(0); }
const part = out.replace(/\.mp4$/, '.part.mp4');

const ffmpeg = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y',
  '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-framerate', String(FPS / step), '-i', 'pipe:0',
  '-vf', 'vflip,scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p',
  '-c:v', 'libx264', '-profile:v', 'high', '-preset', preset, '-crf', crf, '-tune', 'film', '-g', '120', '-bf', '3',
  '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
  '-video_track_timescale', '60000', '-threads', '8', part], { stdio: ['pipe', 'inherit', 'inherit'] });
const ffDone = new Promise((resolve, reject) => ffmpeg.on('close', (code) => (code === 0 ? resolve() : reject(new Error('ffmpeg ' + code)))));

let received = 0;
const { server, base } = await startServer(async (url, body) => {
  if (body.length !== W * H * 4) throw new Error('bad frame size ' + body.length);
  received++;
  if (!ffmpeg.stdin.write(body)) await new Promise((r) => ffmpeg.stdin.once('drain', r));
});
const { context, page, logs } = await openBrowser({ width: W, height: H, profile: 'capture' });

let peakMem = 0, peakTemp = 0;
const smi = setInterval(() => execFile('nvidia-smi', ['--query-gpu=memory.used,temperature.gpu', '--format=csv,noheader,nounits'], (e, s) => {
  if (e) return;
  const [m, t] = s.split(',').map(Number);
  peakMem = Math.max(peakMem, m); peakTemp = Math.max(peakTemp, t);
}), 3000);

const t0 = Date.now();
try {
  await page.goto(`${base}/${pageFile}?render=1`, { waitUntil: 'load', timeout: 120000 });
  const gpu = await gpuName(page);
  console.log('GPU:', gpu);
  if (!/NVIDIA|RTX/i.test(gpu)) throw new Error('not rendering on the NVIDIA GPU');
  await page.evaluate(() => window.ready);
  const frames = [];
  for (let f = start; f < end; f += step) frames.push(f);
  for (let i = 0; i < frames.length; i += 30) {
    await page.evaluate(async ({ batch, post, W, H, opts, FPS }) => {
      const gl = window.app.pipeline.renderer.getContext();
      const buf = (window.__frame ??= new Uint8Array(W * H * 4));
      for (const f of batch) {
        window.renderAt(f / FPS, opts);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
        gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        const res = await fetch(post + '?f=' + f, { method: 'POST', body: buf });
        if (!res.ok) throw new Error('post failed: ' + await res.text());
      }
    }, { batch: frames.slice(i, i + 30), post: base + '/frame', W, H, FPS, opts: { width: W, height: H, ss, samples, maxSamples } });
    const done = Math.min(frames.length, i + 30);
    const per = (Date.now() - t0) / 1000 / done;
    console.log(`${done}/${frames.length} frames, ${per.toFixed(2)} s each, ${(per * (frames.length - done) / 60).toFixed(1)} min left; VRAM peak ${peakMem} MiB, ${peakTemp} C`);
  }
  ffmpeg.stdin.end();
  await ffDone;
  if (received !== frames.length) throw new Error(`got ${received} of ${frames.length} frames`);
  fs.renameSync(part, out);
  console.log(`wrote ${out}: ${received} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s, VRAM peak ${peakMem} MiB, GPU peak ${peakTemp} C`);
} catch (e) {
  console.log('FAILED', e.message.slice(0, 2000));
  process.exitCode = 1;
  ffmpeg.stdin.destroy();
} finally {
  clearInterval(smi);
  fs.writeFileSync(out + '.log', logs.join('\n'));
  await context.close();
  server.close();
}
