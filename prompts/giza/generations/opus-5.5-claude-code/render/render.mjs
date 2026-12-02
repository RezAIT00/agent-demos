// Deterministic frame-by-frame renderer for giza.html.
// Usage:
//   node render.mjs stills 0,3.5,7,10.5,13.97 [outDir]     -> PNG stills (1280x720)
//   node render.mjs video [out.mp4]                          -> 420 frames piped into ffmpeg
//   node render.mjs check                                    -> GPU string + determinism check
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const OUT_W = 1280, OUT_H = 720, SS = 3, FPS = 30, DUR = 14;
const mode = process.argv[2] || 'check';

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
const port = 40000 + Math.floor(Math.random() * 9000);
await new Promise(r => server.listen(port, '127.0.0.1', r));

const t0 = Date.now();
const browser = await chromium.launch({
  executablePath: EDGE,
  headless: true,
  args: ['--use-angle=d3d11', '--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization',
         '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
const page = await browser.newPage({ viewport: { width: OUT_W, height: OUT_H }, deviceScaleFactor: 1 });
page.on('console', m => { const t = m.text(); if (!/GPU stall|Automatic fallback/.test(t)) console.log('[page]', t); });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(`http://127.0.0.1:${port}/giza.html?capture&w=${OUT_W * SS}&h=${OUT_H * SS}${process.env.EXTRA || ""}`);
await page.waitForFunction(() => window.__ready === true || window.__error, null, { timeout: 300000 });
const err = await page.evaluate(() => window.__error);
if (err) { console.error('PAGE ERROR', err); await browser.close(); server.close(); process.exit(1); }
const gpu = await page.evaluate(() => window.__gpu);
console.log('GPU:', gpu, ` (setup ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
if (/swiftshader|software/i.test(gpu)) { console.error('Refusing to render on a software rasterizer'); process.exit(2); }

async function grab(t, fmt) {
  return page.evaluate(([t, fmt]) => { window.renderAt(t); return window.grabFrame(fmt); }, [t, fmt]);
}

if (mode === 'check') {
  const a = await grab(5.0, 'raw'), b = await grab(9.0, 'raw'), c = await grab(5.0, 'raw');
  if (process.env.DUMP) fs.writeFileSync(process.env.DUMP, Buffer.from(a, 'base64'));
  const h = s => crypto.createHash('md5').update(s).digest('hex');
  console.log('t=5 :', h(a)); console.log('t=9 :', h(b)); console.log('t=5 again:', h(c), h(a) === h(c) ? 'DETERMINISTIC' : 'MISMATCH');
  const d = await grab(5.0, 'raw');
  console.log('t=5 third (consecutive):', h(d), h(c) === h(d) ? 'same as previous' : 'differs from previous');
  const A = Buffer.from(a, 'base64'), Cb = Buffer.from(c, 'base64');
  let n = 0, mx = 0, first = -1; for (let i = 0; i < A.length; i++) { const df = Math.abs(A[i] - Cb[i]); if (df) { n++; if (df > mx) mx = df; if (first < 0) first = i; } }
  console.log(`diff bytes ${n} / ${A.length}, max ${mx}, first px (${(first / 4) % 1280}, ${Math.floor(first / 4 / 1280)})`);
} else if (mode === 'stills') {
  const times = (process.argv[3] || '0,3.5,7,10.5,13.9667').split(',').map(Number);
  const outDir = path.resolve(process.argv[4] || path.join(HERE, '..', 'preview'));
  fs.mkdirSync(outDir, { recursive: true });
  for (const t of times) {
    const ts = Date.now();
    const url = await grab(t, 'png');
    const f = path.join(outDir, `t${t.toFixed(2).replace('.', '_')}.png`);
    fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
    console.log('wrote', f, `${Date.now() - ts}ms`);
  }
} else if (mode === 'dbg') {
  // node render.mjs dbg <t> "<px,py,pz,tx,ty,tz>" <name>
  const t = Number(process.argv[3]); const cam = process.argv[4].split(',').map(Number); const name = process.argv[5] || 'dbg';
  await page.evaluate((c) => { window.__dbgCam = c; }, cam);
  const url = await grab(t, 'png');
  const outDir = path.join(HERE, '..', 'preview'); fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
  console.log('wrote', name);
} else if (mode === 'video') {
  const out = path.resolve(process.argv[3] || path.join(ROOT, 'giza.mp4'));
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${OUT_W}x${OUT_H}`, '-r', String(FPS), '-i', '-',
    '-frames:v', String(FPS * DUR), '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart', '-an', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const N = FPS * DUR; const tr = Date.now();
  for (let i = 0; i < N; i++) {
    const b64 = await grab(i / FPS, 'raw');
    const buf = Buffer.from(b64, 'base64');
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 30 === 0) console.log(`frame ${i}/${N}  ${((Date.now() - tr) / 1000).toFixed(1)}s`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  console.log('video written', out, `render ${((Date.now() - tr) / 1000).toFixed(1)}s`);
}
await browser.close();
server.close();
console.log(`total ${((Date.now() - t0) / 1000).toFixed(1)}s`);
