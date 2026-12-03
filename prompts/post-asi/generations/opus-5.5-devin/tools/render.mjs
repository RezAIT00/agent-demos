// Deterministic frame-by-frame renderer for post-asi.html.
//   node tools/render.mjs --stills 0,4,8,12 --out tmp/a        -> PNG stills
//   node tools/render.mjs --video post-asi.mp4                 -> 480 frames piped into ffmpeg
// Options: --ss 2 (supersample) --w 1920 --h 1080 --fps 30 --dur 16 --q "k=v&k2=v2" --headed --check
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true); };
const W = +opt('w', 1920), H = +opt('h', 1080), SS = +opt('ss', 3), FPS = +opt('fps', 30), DUR = +opt('dur', 16);
const extraQ = opt('q', '');
const CHROME = opt('chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe');

const mime = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  if (req.url.startsWith('/favicon')) { res.writeHead(204); return res.end(); }
  const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': mime[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(p).pipe(res);
});
let port;
for (let tries = 0; ; tries++) {
  port = 40000 + Math.floor(Math.random() * 9999);
  const ok = await new Promise(r => { server.once('error', () => r(false)); server.listen(port, '127.0.0.1', () => r(true)); });
  if (ok) break;
  if (tries > 20) throw new Error('no free port');
}

const t0 = Date.now();
const browser = await chromium.launch({
  executablePath: CHROME,
  headless: !opt('headed', false),
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    '--force-color-profile=srgb', '--hide-scrollbars'],
});
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', m => { const t = m.text(); if (m.type() === 'error' || m.type() === 'warning') errors.push(t); console.log(`[page:${m.type()}] ${t}`); });
page.on('pageerror', e => { errors.push(String(e)); console.log('[pageerror]', e); });

const url = `http://127.0.0.1:${port}/post-asi.html?render=1&ss=${SS}&w=${W}&h=${H}${extraQ ? '&' + extraQ : ''}`;
await page.goto(url);
await page.waitForFunction(() => window.__ready === true || window.__error, null, { timeout: 300000, polling: 200 });
const info = await page.evaluate(() => ({ err: window.__error, gpu: window.__gpuInfo, build: window.__buildMs, stats: window.__stats }));
if (info.err) { console.error('PAGE ERROR', info.err); await browser.close(); server.close(); process.exit(1); }
console.log('GPU:', info.gpu, '| build ms:', info.build, '| stats:', JSON.stringify(info.stats));
if (/swiftshader|software|llvmpipe/i.test(info.gpu || '')) { console.error('Refusing to render on a software rasterizer'); process.exit(2); }

async function frame(t) {
  await page.evaluate(t => window.renderAt(t), t);
  return page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: W, height: H } });
}

if (opt('stills', false)) {
  const outDir = path.resolve(root, opt('out', 'tmp'));
  fs.mkdirSync(outDir, { recursive: true });
  for (const s of String(opt('stills')).split(',')) {
    const t = +s, ts = Date.now();
    const buf = await frame(t);
    const f = path.join(outDir, `t${t.toFixed(2).padStart(5, '0')}.png`);
    fs.writeFileSync(f, buf);
    console.log('wrote', f, `${Date.now() - ts} ms`);
  }
}

if (opt('check', false)) {
  const a = await frame(0), b = await frame(3.7), c = await frame(0), d = await frame(DUR);
  console.log('determinism t=0 vs t=0 (after other frame):', Buffer.compare(a, c) === 0 ? 'IDENTICAL' : 'DIFFERENT');
  console.log('loop seam t=0 vs t=16:', Buffer.compare(a, d) === 0 ? 'IDENTICAL' : 'DIFFERENT');
  void b;
}

if (opt('video', false)) {
  const out = path.resolve(root, opt('video'));
  const N = Math.round(FPS * DUR), start = +opt('from', 0), count = +opt('frames', N);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', String(opt('crf', 16)), '-tune', 'film',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-r', String(FPS), '-movflags', '+faststart', '-an', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise(r => ff.on('close', r));
  const tv = Date.now();
  for (let i = start; i < start + count; i++) {
    const buf = await frame(i / FPS);
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 30 === 0) console.log(`frame ${i}/${N}  ${((Date.now() - tv) / (i - start + 1)).toFixed(0)} ms/frame`);
  }
  ff.stdin.end();
  const code = await done;
  console.log('ffmpeg exit', code, 'video render s:', ((Date.now() - tv) / 1000).toFixed(1));
}

console.log('total s:', ((Date.now() - t0) / 1000).toFixed(1), '| page errors/warnings:', errors.length);
await browser.close();
server.close();
