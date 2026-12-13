// Offline renderer: node render.mjs [--ss 3240] [--out china-night.mp4] [--crf 14] [--frames 360] [--headed]
// Drives the machine's Edge/Chrome through playwright-core, calls window.renderAt(frame / 30) for frames 0..359 and
// pipes lossless PNG frames into ffmpeg (supersampled, Lanczos-downscaled to 1080x1080, H.264 High, yuv420p, +faststart).
// Nothing is screen-recorded and nothing depends on wall-clock time.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = fileURLToPath(new URL('./', import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const SS = +arg('ss', 3240), OUT = arg('out', 'china-night.mp4'), CRF = arg('crf', '14'), FPS = 30, FRAMES = +arg('frames', 360), FINAL = 1080;
const headed = process.argv.includes('--headed');

const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(existsSync);
if (!exe) throw new Error('No Edge/Chrome found');

const server = http.createServer(async (req, res) => {
  if (req.url.startsWith('/china-night.html')) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(await readFile(root + 'china-night.html')); return; }
  res.writeHead(404).end();
});
server.listen(40000 + Math.floor(Math.random() * 9000), '127.0.0.1'); await once(server, 'listening');
const port = server.address().port;

const browser = await chromium.launch({
  executablePath: exe, headless: !headed,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--no-proxy-server'],
});
let ff;
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 1200 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => { console.error('PAGE ERROR', e.stack || e.message); process.exitCode = 1; });
  await page.goto(`http://127.0.0.1:${port}/china-night.html?render=1&size=${SS}`, { timeout: 180000, waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.renderAt === 'function', {}, { timeout: 180000 });
  const info = await page.evaluate(() => {
    const cv = document.querySelector('canvas'), gl = cv.getContext('webgl2'); const d = gl.getExtension('WEBGL_debug_renderer_info');
    return { gpu: d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'unknown', w: cv.width, h: cv.height, scene: window.sceneInfo() };
  });
  console.log('GPU:', info.gpu); console.log('canvas:', info.w + 'x' + info.h, 'scene:', JSON.stringify(info.scene));
  if (/swiftshader|llvmpipe|software|basic render/i.test(info.gpu)) throw new Error('Software renderer detected (' + info.gpu + ') – re-run with --headed');
  if (info.w !== SS || info.h !== SS) throw new Error('unexpected canvas size');

  ff = spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'warning', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
    '-vf', `scale=${FINAL}:${FINAL}:flags=lanczos+accurate_rnd+full_chroma_int:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p`,
    '-frames:v', String(FRAMES), '-r', String(FPS), '-c:v', 'libx264', '-profile:v', 'high', '-level:v', '4.2', '-preset', 'slow', '-crf', String(CRF), '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', '-an', root + OUT], { stdio: ['pipe', 'inherit', 'inherit'] });
  const ffDone = once(ff, 'close');
  ff.stdin.on('error', e => console.error('ffmpeg stdin', e.message));

  const t0 = Date.now();
  for (let f = 0; f < FRAMES; f++) {
    const b64 = await page.evaluate(t => { window.renderAt(t); return document.querySelector('canvas').toDataURL('image/png').slice(22); }, f / FPS);
    const buf = Buffer.from(b64, 'base64');
    if (!ff.stdin.write(buf)) await once(ff.stdin, 'drain');
    if (f % 30 === 0 || f === FRAMES - 1) console.log(`frame ${f + 1}/${FRAMES}  t=${(f / FPS).toFixed(3)}s  ${((Date.now() - t0) / 1000).toFixed(1)}s elapsed`);
  }
  ff.stdin.end();
  const [code] = await ffDone;
  if (code !== 0) throw new Error('ffmpeg exited with ' + code);
  console.log('wrote', OUT, 'in', ((Date.now() - t0) / 1000).toFixed(1), 's');
} finally { await browser.close(); server.close(); if (ff && ff.exitCode === null) ff.stdin.destroy(); }
