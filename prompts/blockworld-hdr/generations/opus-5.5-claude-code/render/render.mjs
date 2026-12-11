// Deterministic frame-by-frame capture of blockworld-hdr.html through window.renderAt(t).
// usage:
//   node render.mjs --stills 0,4,8.5,14 [--out ../stills] [--query "capture&ss=1&msaa=0"]
//   node render.mjs --video [--frames 420] [--crf 16] [--out ../blockworld-hdr.mp4]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : d; };
const EDGE = opt('browser', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe');
const query = opt('query', 'capture');
const FPS = 30;

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = path.join(ROOT, u === '/' ? 'blockworld-hdr.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});
const port = 40000 + Math.floor(Math.random() * 10000);
await new Promise(r => server.listen(port, '127.0.0.1', r));
console.log(`server http://127.0.0.1:${port}/`);

const t0 = Date.now();
const browser = await chromium.launch({
  executablePath: EDGE, headless: opt('headed', false) ? false : true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--disable-gpu-watchdog', '--disable-features=CalculateNativeWinOcclusion',
    '--force-gpu-mem-available-mb=24000', '--js-flags=--max-old-space-size=8192', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', m => { const s = `[page:${m.type()}] ${m.text()}`; logs.push(s); if (m.type() !== 'warning' || /error/i.test(s)) console.log(s.slice(0, 2000)); });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(`http://127.0.0.1:${port}/blockworld-hdr.html?${query}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready === true || window.__error, null, { timeout: 30 * 60 * 1000, polling: 500 });
const err = await page.evaluate(() => window.__error);
if (err) { console.error('init failed:', err); await browser.close(); server.close(); process.exit(1); }
const gpu = await page.evaluate(() => window.__gpu);
console.log('GPU renderer:', gpu);
if (/swiftshader|llvmpipe|software/i.test(gpu)) { console.error('Refusing to render on a software rasterizer'); await browser.close(); server.close(); process.exit(2); }
console.log('camera clearance:', JSON.stringify(await page.evaluate(() => window.__camClear)));
const tInit = Date.now();
console.log(`init ${(tInit - t0) / 1000}s`);

async function frame(t) {
  const url = await page.evaluate((tt) => { window.renderAt(tt); return window.grab(); }, t);
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
}

if (opt('stills', false)) {
  const outDir = path.resolve(ROOT, opt('out', 'stills'));
  fs.mkdirSync(outDir, { recursive: true });
  const prefix = opt('prefix', 'still');
  for (const ts of String(opt('stills')).split(',')) {
    const t = parseFloat(ts);
    const s = Date.now();
    const png = await frame(t);
    const f = path.join(outDir, `${prefix}_t${t.toFixed(2).replace('.', '_')}.png`);
    fs.writeFileSync(f, png);
    console.log(`t=${t} -> ${f} (${((Date.now() - s) / 1000).toFixed(2)}s)`);
  }
}

if (opt('video', false)) {
  const out = path.resolve(ROOT, opt('out', 'blockworld-hdr.mp4'));
  const frames = parseInt(opt('frames', String(14 * FPS)), 10);
  const crf = String(opt('crf', '16'));
  const ff = spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'warning', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv',
    '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', crf, '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-r', String(FPS), '-frames:v', String(frames), '-movflags', '+faststart', '-an', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => ff.on('close', c => c === 0 ? res() : rej(new Error('ffmpeg exit ' + c))));
  const sv = Date.now();
  const keep = new Set(String(opt('keep', '')).split(',').filter(Boolean).map(Number));
  for (let i = 0; i < frames; i++) {
    const t = i / FPS;
    const png = await frame(t);
    if (keep.has(i)) fs.writeFileSync(path.join(ROOT, 'stills', `frame_${String(i).padStart(3, '0')}.png`), png);
    if (!ff.stdin.write(png)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 15 === 0) console.log(`frame ${i}/${frames}  ${((Date.now() - sv) / 1000).toFixed(1)}s elapsed, ${((Date.now() - sv) / (i + 1)).toFixed(0)} ms/frame`);
  }
  ff.stdin.end();
  await done;
  console.log(`video written: ${out} in ${((Date.now() - sv) / 1000).toFixed(1)}s (render+encode)`);
}
fs.writeFileSync(path.join(ROOT, 'render', 'last-run.log'), logs.join('\n'));
await browser.close();
server.close();
console.log(`total ${(Date.now() - t0) / 1000}s`);
