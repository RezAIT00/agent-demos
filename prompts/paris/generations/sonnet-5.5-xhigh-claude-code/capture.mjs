// Deterministic frame-by-frame capture of paris.html through window.renderAt(t).
// usage: node capture.mjs stills t1,t2,...        -> PNGs in ./work/
//        node capture.mjs video [out.mp4]         -> renders 420 frames and pipes into ffmpeg
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const mode = process.argv[2] || 'stills';
const SS = parseFloat(process.env.SS || '2');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 40000 + Math.floor(Math.random() * 9000);

const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/') u = '/paris.html';
  const f = path.join(dir, u);
  if (!f.startsWith(dir) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const browser = await chromium.launch({
  executablePath: EDGE, headless: false,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--window-position=0,0'],
});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: SS });
const page = await ctx.newPage();
page.on('console', (m) => console.log('[page]', m.text()));
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
// serve three.js from the local copy (pinned 0.170.0) so capture needs no network
await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', async (route) => {
  const rel = route.request().url().split('three@0.170.0/')[1];
  const f = path.join(dir, 'node_modules', 'three', rel);
  if (fs.existsSync(f)) await route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(f) });
  else await route.abort();
});
const t0 = Date.now();
await page.goto(`http://127.0.0.1:${PORT}/paris.html?capture=1&ss=${SS}`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
const gpu = await page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2');
  const e = gl.getExtension('WEBGL_debug_renderer_info');
  return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown';
});
console.log('GPU renderer:', gpu, '| load', ((Date.now() - t0) / 1000).toFixed(1) + 's');
console.log('counts', JSON.stringify(await page.evaluate(() => window.__counts)));

const canvas = page.locator('#c');
if (process.env.CAM) { const c = process.env.CAM.split(',').map(Number); await page.evaluate((c) => { window.__cam = { x: c[0], y: c[1], z: c[2], tx: c[3], ty: c[4], tz: c[5], fov: c[6] || 30 }; }, c); }
async function grab(t) {
  await page.evaluate((tt) => window.renderAt(tt), t);
  return await canvas.screenshot({ type: 'png', scale: 'device' });
}
fs.mkdirSync(path.join(dir, 'work'), { recursive: true });
if (mode === 'probe') {
  for (const t of [0, 5, 10, 14]) {
    const r = await page.evaluate((t) => { window.renderAt(t); const o = []; for (const P of window.__dbg.PEOPLE) { const s = window.__dbg.islandS(P.x, P.z); if (s > 0.93 || P.y < -1) o.push([P.id, P.kind, P.mode, +P.x.toFixed(1), +P.y.toFixed(1), +P.z.toFixed(1), +s.toFixed(2)]); } return o; }, t);
    console.log('t', t, JSON.stringify(r));
  }
}

if (mode === 'stills') {
  const ts = (process.argv[3] || '0').split(',').map(Number);
  for (const t of ts) {
    const t1 = Date.now();
    const buf = await grab(t);
    fs.writeFileSync(path.join(dir, 'work', `f_${t.toFixed(2)}.png`), buf);
    console.log('frame', t, buf.length, 'bytes', Date.now() - t1, 'ms');
  }
} else if (mode === 'video') {
  const out = process.argv[3] || path.join(dir, 'paris.mp4');
  const N = 420;
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'png', '-i', '-',
    '-vf', 'scale=1280:720:flags=lanczos', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '15', '-pix_fmt', 'yuv420p',
    '-r', '30', '-movflags', '+faststart', '-an', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const frames = process.env.FRAMES ? Number(process.env.FRAMES) : N;
  for (let i = 0; i < frames; i++) {
    const buf = await grab(i / 30);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % 30 === 0) console.log('frame', i, ((Date.now() - t0) / 1000).toFixed(0) + 's');
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  console.log('done', out, ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
await browser.close(); server.close();
