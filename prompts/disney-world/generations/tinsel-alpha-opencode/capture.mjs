// Deterministic frame capture for disney-world.html via Edge + renderAt(t).
// Usage: node capture.mjs shots | node capture.mjs video
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const PORT = 48123 + Math.floor(Math.random() * 800);
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const mode = process.argv[2] || 'shots';

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'disney-world.html';
  const file = path.join(DIR, rel);
  if (!file.startsWith(DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(PORT, '127.0.0.1', r));
console.log('server on', PORT);

const browser = await chromium.launch({
  executablePath: EDGE,
  headless: process.env.HEADED ? false : true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox',
         '--hide-scrollbars', '--mute-audio'],
});
const page = await browser.newPage();
page.on('console', m => console.log('[console]', m.type(), m.text().slice(0, 400)));
page.on('pageerror', e => console.log('[pageerror]', (e.stack || String(e)).slice(0, 1200)));

async function openAt(size) {
  await page.setViewportSize({ width: size, height: size });
  await page.goto(`http://127.0.0.1:${PORT}/disney-world.html?render=1`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => typeof window.renderAt === 'function', null, { timeout: 120000 });
  await page.waitForTimeout(600);
  const rendererInfo = await page.evaluate(() => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return 'no webgl';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'no debug ext';
  });
  console.log('WEBGL renderer:', rendererInfo);
}

async function renderAt(t) {
  await page.evaluate(tt => window.renderAt(tt), t);
}

if (mode === 'shots') {
  await openAt(1100);
  const outDir = path.join(DIR, 'preview');
  fs.mkdirSync(outDir, { recursive: true });
  for (const t of [0, 1.5, 3, 6, 9, 11.9]) {
    const t0 = Date.now();
    await renderAt(t);
    const f = path.join(outDir, `t${String(t).replace('.', '_')}.png`);
    await page.screenshot({ path: f });
    console.log('shot', t, Date.now() - t0 + 'ms', f);
  }
} else if (mode === 'video') {
  const SIZE = 2160, FPS = 30, FRAMES = 360;
  await openAt(SIZE);
  const out = path.join(DIR, 'disney-world.mp4');
  const ff = spawn('ffmpeg', [
    '-y', '-f', 'image2pipe', '-vcodec', 'png', '-framerate', String(FPS), '-i', '-',
    '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17',
    '-pix_fmt', 'yuv420p', '-vf', 'scale=1080:1080:flags=lanczos',
    '-movflags', '+faststart', out,
  ], { stdio: ['pipe', 'pipe', 'pipe'] });
  ff.stderr.on('data', d => process.stderr.write(d));
  const done = new Promise((res, rej) => { ff.on('close', c => c === 0 ? res() : rej(new Error('ffmpeg exit ' + c))); ff.on('error', rej); });
  const tStart = Date.now();
  for (let i = 0; i < FRAMES; i++) {
    await renderAt(i / FPS);
    const buf = await page.screenshot({ type: 'png' });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 30 === 0) console.log('frame', i, ((Date.now() - tStart) / 1000).toFixed(1) + 's');
  }
  ff.stdin.end();
  await done;
  console.log('video done in', ((Date.now() - tStart) / 1000).toFixed(1) + 's', out);
}

await browser.close();
server.close();
