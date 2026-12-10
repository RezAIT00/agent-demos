// Final capture, one resumable chunk per call (wrap each call in gpu-turns):
//   node capture.mjs <chunk 0..3>
// Drives the page in ?render=1&scale=1.5 (2880x1620), calls window.renderAt(frame/24) for every
// frame, pipes PNG screenshots into ffmpeg, which downsamples with lanczos to 1920x1080 and stores
// a lossless FFV1 chunk. A finished chunk with the right frame count is skipped on re-runs.
import { chromium } from 'playwright-core';
import { spawn, execFileSync } from 'child_process';
import fs from 'fs'; import path from 'path';
import { serve, EXE, ARGS } from './serve.mjs';
const CH = 54, SCALE = 1.5, RW = Math.round(1920 * SCALE), RH = Math.round(1080 * SCALE);
const ci = +process.argv[2];
const f0 = ci * CH, f1 = Math.min(216, f0 + CH);
fs.mkdirSync('cap', { recursive: true });
const out = `cap/chunk${ci}.mkv`;
const countFrames = (p) => { try { return +execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', p]).toString().trim(); } catch { return -1; } };
if (fs.existsSync(out) && countFrames(out) === f1 - f0) { console.log(`chunk ${ci} already done (${f1 - f0} frames)`); process.exit(0); }
const tmp = out.replace('.mkv', '.part.mkv');
const srv = serve(path.resolve('..'));
const browser = await chromium.launch({ executablePath: EXE, args: ARGS });
const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', '24', '-c:v', 'png', '-i', '-',
  '-vf', 'scale=1920:1080:flags=lanczos+accurate_rnd+full_chroma_int', '-c:v', 'ffv1', '-level', '3', '-pix_fmt', 'bgr0', '-threads', '8', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
const ffDone = new Promise((res, rej) => ff.on('close', c => c === 0 ? res() : rej(new Error('ffmpeg exit ' + c))));
try {
  const page = await browser.newPage({ viewport: { width: RW, height: RH }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.log('pageerror:', e.message));
  page.on('console', m => { if (m.type() === 'error') console.log('console.error:', m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${srv.port}/one-cut.html?render=1&scale=${SCALE}`);
  await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 60000 });
  await page.evaluate(() => window.ready);
  const gpu = await page.evaluate(() => window.gpuRenderer);
  console.log('GPU:', gpu);
  if (/swiftshader|llvmpipe|software/i.test(gpu)) throw new Error('software renderer: ' + gpu);
  const dims = await page.evaluate(() => { const c = document.querySelector('canvas'); return [c.width, c.height]; });
  if (dims[0] !== RW || dims[1] !== RH) throw new Error('canvas size ' + dims);
  const t0 = Date.now();
  for (let f = f0; f < f1; f++) {
    await page.evaluate(t => window.renderAt(t), f / 24);
    const png = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: RW, height: RH } });
    if (!ff.stdin.write(png)) await new Promise(r => ff.stdin.once('drain', r));
    if ((f - f0) % 9 === 0) console.log(`frame ${f} (${((Date.now() - t0) / (f - f0 + 1)).toFixed(0)} ms/frame)`);
  }
  ff.stdin.end();
  await ffDone;
  const n = countFrames(tmp);
  if (n !== f1 - f0) throw new Error(`chunk has ${n} frames, expected ${f1 - f0}`);
  fs.renameSync(tmp, out);
  console.log(`chunk ${ci}: frames ${f0}-${f1 - 1} done in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
} finally { await browser.close(); srv.close(); try { ff.stdin.end(); } catch { } }
