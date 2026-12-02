// Deterministic frame-by-frame capture of taj.html through window.renderAt(t).
// Usage:
//   node render.mjs stills <outDir> t1 t2 ...     -> PNG stills (downscaled 2x -> 1280x720)
//   node render.mjs video  <out.mp4>              -> 420 frames @30fps piped into ffmpeg
// Env: SS=2 (supersample factor), FRAMES=420, FPS=30, HEADED=1
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const W = 1280, H = 720;
const SS = Number(process.env.SS || 2);
const FPS = Number(process.env.FPS || 30);
const FRAMES = Number(process.env.FRAMES || 420);
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

const mode = process.argv[2] || 'stills';
const out = process.argv[3] || path.join(ROOT, 'stills');
const times = process.argv.slice(4).map(Number);

// --- tiny static server on a random high port ---------------------------------
const port = 40000 + Math.floor(Math.random() * 9000);
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'taj.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(port, '127.0.0.1', r));

const t0 = Date.now();
const browser = await chromium.launch({
  executablePath: EDGE,
  headless: !process.env.HEADED,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu',
    '--disable-gpu-sandbox', '--force-color-profile=srgb', '--hide-scrollbars'],
});
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: SS });
page.on('console', (m) => { const t = m.text(); if (!t.includes('GPU stall')) console.log('[page]', t); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`http://127.0.0.1:${port}/taj.html?capture=1${process.env.Q ? '&' + process.env.Q : ''}`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
const gpu = await page.evaluate(() => window.__gpuInfo);
console.log('GPU:', gpu, '| load', ((Date.now() - t0) / 1000).toFixed(1) + 's');
if (/swiftshader/i.test(gpu)) { console.error('SwiftShader detected - aborting'); process.exit(2); }

async function grab(t) {
  await page.evaluate((tt) => window.renderAt(tt), t);
  return page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: W, height: H }, scale: 'device' });
}

function ff(args, input) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', args, { stdio: [input ? 'pipe' : 'ignore', 'inherit', 'inherit'] });
    p.on('error', reject);
    p.on('close', (c) => (c === 0 ? resolve() : reject(new Error('ffmpeg exit ' + c))));
    if (input) input(p.stdin);
  });
}

if (mode === 'stills') {
  fs.mkdirSync(out, { recursive: true });
  for (const t of times) {
    const png = await grab(t);
    const name = path.join(out, `t${t.toFixed(2).padStart(5, '0')}.png`);
    await ff(['-y', '-loglevel', 'error', '-f', 'png_pipe', '-i', '-', '-vf', `scale=${W}:${H}:flags=lanczos`, name], (stdin) => { stdin.end(png); });
    console.log('wrote', name);
  }
} else if (mode === 'video') {
  const args = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
    '-vf', `scale=${W}:${H}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow',
    '-crf', '16', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-frames:v', String(FRAMES), '-movflags', '+faststart', '-an', out];
  let feed;
  const done = ff(args, (stdin) => { feed = stdin; });
  for (let i = 0; i < FRAMES; i++) {
    const png = await grab(i / FPS);
    if (!feed.write(png)) await new Promise((r) => feed.once('drain', r));
    if (i % 30 === 0) console.log(`frame ${i}/${FRAMES}  ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
  feed.end();
  await done;
  console.log('video written', out);
}
console.log('total', ((Date.now() - t0) / 1000).toFixed(1) + 's');
await browser.close();
server.close();
