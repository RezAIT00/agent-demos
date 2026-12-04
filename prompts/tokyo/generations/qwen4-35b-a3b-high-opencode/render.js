const puppeteer = require('puppeteer-core');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const crypto = require('crypto');

const DIR = __dirname;
const PORT = 45000 + Math.floor(Math.random() * 900);
const FRAMES = 360;
const W = 2160; // 2x supersample

const server = http.createServer((req, res) => {
  const f = path.join(DIR, decodeURIComponent(req.url.split('?')[0]));
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404); res.end('nf'); return; }
    res.writeHead(200, { 'Content-Type': path.extname(f) === '.html' ? 'text/html' : 'application/octet-stream' });
    res.end(d);
  });
});

(async () => {
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', `--window-size=${W},${W}`],
    defaultViewport: { width: W, height: W },
  });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${PORT}/tokyo.html?render=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction('window.__ready === true', { timeout: 180000 });
  const gpu = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
  });
  console.log('GPU:', gpu);
  if (/swiftshader/i.test(gpu)) { console.error('SwiftShader detected — aborting'); process.exit(1); }

  // seam check: t=0 vs t=12 must be pixel-identical
  const ph = t => page.evaluate(tt => { renderAt(tt); return window.pixelHash(); }, t);
  const p0 = await ph(0);
  const p0b = await ph(0);
  console.log('same-t repeat identical:', p0 === p0b, p0);
  const p12 = await ph(12);
  console.log('seam t0:', p0, ' t12:', p12, p0 === p12 ? 'IDENTICAL' : 'MISMATCH');
  if (p0 !== p12) { await browser.close(); server.close(); process.exit(2); }

  const ff = spawn('ffmpeg', [
    '-y', '-f', 'image2pipe', '-framerate', '30', '-i', 'pipe:0',
    '-vf', 'scale=1080:1080:flags=lanczos',
    '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '18',
    '-movflags', '+faststart', '-an', path.join(DIR, 'tokyo.mp4'),
  ], { stdio: ['pipe', 'ignore', 'pipe'] });
  let ffErr = '';
  ff.stderr.on('data', d => { ffErr += d; });
  const t0 = Date.now();
  for (let f = 0; f < FRAMES; f++) {
    const t = f / 30;
    const durl = await page.evaluate(tt => { renderAt(tt); return window.snap(); }, t);
    const buf = Buffer.from(durl.split(',')[1], 'base64');
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (f % 30 === 0) console.log(`frame ${f}/${FRAMES}  ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
  ff.stdin.end();
  await new Promise((res, rej) => { ff.on('close', c => c === 0 ? res() : rej(new Error('ffmpeg exit ' + c + '\n' + ffErr.slice(-2000)))); ff.on('error', rej); });
  console.log('encoded in', ((Date.now() - t0) / 1000).toFixed(1), 's');
  console.log('page errors:', errs.length ? errs.slice(0, 5) : 'none');
  await browser.close();
  server.close();
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });