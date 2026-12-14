// Deterministic 2x-supersampled renderer for paris.html -> paris.mp4
// Usage:
//   node tools/render.mjs                      # render all 420 frames -> paris.mp4
//   node tools/render.mjs --limit=5 --out=renders/test.mp4
//   node tools/render.mjs --frames=0,210,419 --stills=renders/check  (PNG only, no video)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.css': 'text/css' };
const FPS = 30, TOTAL = 420, SS = 2;

const args = process.argv.slice(2);
const getArg = (name, def = null) => {
  const a = args.find((x) => x.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : def;
};
const limit = getArg('limit') ? parseInt(getArg('limit'), 10) : TOTAL;
const outPath = path.resolve(ROOT, getArg('out', 'paris.mp4'));
const crf = getArg('crf', '15');
const framesArg = getArg('frames');
const stillsDir = getArg('stills') ? path.resolve(ROOT, getArg('stills')) : null;

function serve() {
  return new Promise((resolve, reject) => {
    const tryListen = (port, attempts = 0) => {
      const srv = http.createServer((req, res) => {
        let p = decodeURIComponent(req.url.split('?')[0]);
        if (p === '/') p = '/paris.html';
        const file = path.join(ROOT, p);
        if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        fs.createReadStream(file).pipe(res);
      });
      srv.once('error', (err) => {
        if (err.code === 'EADDRINUSE' && attempts < 20) tryListen(40000 + Math.floor(Math.random() * 9000), attempts + 1);
        else reject(err);
      });
      srv.listen(port, '127.0.0.1', () => resolve(srv));
    };
    tryListen(40000 + Math.floor(Math.random() * 9000));
  });
}

function startFfmpeg(out) {
  const ffArgs = [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'image2pipe', '-vcodec', 'png', '-framerate', String(FPS), '-i', '-',
    '-vf', `scale=1280:720:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-profile:v', 'high', '-level', '4.1',
    '-x264-params', 'colorprim=bt709:transfer=bt709:colormatrix=bt709',
    '-pix_fmt', 'yuv420p', '-r', String(FPS), '-g', '60', '-keyint_min', '30', '-sc_threshold', '0',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-movflags', '+faststart', '-an', out
  ];
  const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((resolve, reject) => {
    ff.on('error', reject);
    ff.on('close', (code) => code === 0 ? resolve() : reject(new Error('ffmpeg exited with code ' + code)));
  });
  return { ff, done };
}

const srv = await serve();
const port = srv.address().port;
console.log(`server on 127.0.0.1:${port}`);
const browser = await chromium.launch({
  executablePath: EDGE, headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--enable-webgl', '--force-color-profile=srgb', '--hide-scrollbars', '--disable-background-timer-throttling', '--disable-renderer-backgrounding']
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: SS });
page.on('console', (msg) => { if (msg.type() === 'error' || msg.type() === 'warning') console.log('[console.' + msg.type() + ']', msg.text()); });
page.on('pageerror', (err) => console.log('[pageerror]', err.message));
const tLoad0 = Date.now();
await page.goto(`http://127.0.0.1:${port}/paris.html?capture=1`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
const info = await page.evaluate(() => window.__debugInfo());
console.log('page ready in', Date.now() - tLoad0, 'ms');
console.log(JSON.stringify(info, null, 1));
if (/SwiftShader|Software/i.test(info.renderer)) { throw new Error('WebGL is not running on the GPU: ' + info.renderer); }
if (info.W !== 1280 * SS || info.H !== 720 * SS) throw new Error(`Unexpected canvas size ${info.W}x${info.H}`);

async function grab(t) {
  await page.evaluate((tt) => window.__captureAt(tt), t);
  return await page.screenshot({ type: 'png' });
}

if (framesArg) {
  // diagnostic PNG captures (2x supersampled, hash them to verify determinism)
  const times = framesArg.split(',').map(Number);
  if (stillsDir) fs.mkdirSync(stillsDir, { recursive: true });
  for (const t of times) {
    const buf = await grab(t);
    const h = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 12);
    console.log(`t=${t.toFixed(3)} -> ${buf.length} bytes  sha1:${h}`);
    if (stillsDir) fs.writeFileSync(path.join(stillsDir, `t_${t.toFixed(3).replace('.', '_')}.png`), buf);
  }
} else {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const { ff, done } = startFfmpeg(outPath);
  const t0 = Date.now();
  let firstSize = 0;
  for (let i = 0; i < limit; i++) {
    const t = i / FPS;
    const buf = await grab(t);
    if (i === 0) {
      firstSize = buf.length;
      // parse PNG IHDR dimensions
      const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
      if (w !== 1280 * SS || h !== 720 * SS) throw new Error(`Screenshot is ${w}x${h}, expected ${1280 * SS}x${720 * SS}`);
      console.log(`first screenshot: ${w}x${h}, ${buf.length} bytes`);
    }
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % 30 === 0 || i === limit - 1) {
      const el = (Date.now() - t0) / 1000;
      const rate = (i + 1) / Math.max(el, 0.001);
      const eta = (limit - i - 1) / Math.max(rate, 0.001);
      console.log(`frame ${i + 1}/${limit}  t=${t.toFixed(2)}s  ${rate.toFixed(2)} fps  elapsed ${el.toFixed(1)}s  eta ${eta.toFixed(0)}s`);
    }
  }
  ff.stdin.end();
  await done;
  const elapsed = (Date.now() - t0) / 1000;
  console.log(`DONE ${limit} frames in ${elapsed.toFixed(1)}s (${(limit / elapsed).toFixed(2)} fps) -> ${outPath} (${(fs.statSync(outPath).size / 1048576).toFixed(2)} MB)`);
}
await browser.close();
srv.close();
