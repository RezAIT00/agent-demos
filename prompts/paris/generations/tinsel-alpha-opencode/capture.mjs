// Deterministic capture: drives paris.html frame-by-frame via window.renderAt(t).
// Usage:
//   node capture.mjs probe
//   node capture.mjs stills <W> <H> <outDir> <t1,t2,...>
//   node capture.mjs full                 (2560x1440 -> downscale 1280x720, 420 frames -> paris.mp4)
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = 44917;
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const MIME = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.json':'application/json', '.png':'image/png' };
function serve() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/') p = '/paris.html';
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(r => server.listen(PORT, '127.0.0.1', () => r(server)));
}

async function launch(w, h) {
  const browser = await chromium.launch({
    executablePath: EDGE, headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--force-device-scale-factor=1'],
  });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[console]', m.type(), m.text().slice(0, 400)); });
  page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 600)));
  await page.goto(`http://127.0.0.1:${PORT}/paris.html`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  return { browser, page };
}

async function gpuInfo(page) {
  return page.evaluate(() => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return 'NO WEBGL';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) + ' | ' + gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : 'no debug ext';
  });
}

const mode = process.argv[2] || 'probe';
const server = await serve();
try {
  if (mode === 'probe') {
    const { browser, page } = await launch(1280, 720);
    console.log('GPU:', await gpuInfo(page));
    console.log('counts:', await page.evaluate(() => window.__counts));
    const t0 = Date.now();
    await page.evaluate(() => window.renderAt(3.5));
    const shot = await page.screenshot({ type: 'png' });
    fs.writeFileSync(path.join(ROOT, 'probe.png'), shot);
    console.log('probe frame ms:', Date.now() - t0, 'bytes:', shot.length);
    await browser.close();
  } else if (mode === 'stills') {
    const W = +process.argv[3], H = +process.argv[4], outDir = process.argv[5], times = process.argv[6].split(',').map(Number);
    fs.mkdirSync(outDir, { recursive: true });
    const { browser, page } = await launch(W, H);
    console.log('GPU:', await gpuInfo(page));
    for (const t of times) {
      const t0 = Date.now();
      await page.evaluate(tt => window.renderAt(tt), t);
      const shot = await page.screenshot({ type: 'png' });
      const name = `t${t.toFixed(1)}.png`;
      fs.writeFileSync(path.join(outDir, name), shot);
      console.log(name, shot.length, (Date.now() - t0) + 'ms');
    }
    await browser.close();
  } else if (mode === 'full') {
    const { browser, page } = await launch(2560, 1440);
    console.log('GPU:', await gpuInfo(page));
    const ffargs = ['-y', '-f', 'image2pipe', '-vcodec', 'png', '-framerate', '30', '-i', 'pipe:0',
      '-vf', 'scale=1280:720:flags=lanczos', '-r', '30', '-c:v', 'libx264', '-profile:v', 'high',
      '-pix_fmt', 'yuv420p', '-crf', '16', '-preset', 'medium', '-movflags', '+faststart',
      path.join(ROOT, 'paris.mp4')];
    const ff = spawn('ffmpeg', ffargs, { stdio: ['pipe', 'inherit', 'inherit'] });
    const tStart = Date.now();
    for (let i = 0; i < 420; i++) {
      await page.evaluate(tt => window.renderAt(tt), i / 30);
      const shot = await page.screenshot({ type: 'png' });
      if (!ff.stdin.write(shot)) await new Promise(r => ff.stdin.once('drain', r));
      if (i % 30 === 0 || i === 419) console.log(`frame ${i}/420 elapsed ${((Date.now() - tStart) / 1000).toFixed(1)}s`);
    }
    ff.stdin.end();
    await new Promise((res, rej) => { ff.on('close', c => c === 0 ? res() : rej(new Error('ffmpeg exit ' + c))); });
    console.log('render seconds:', ((Date.now() - tStart) / 1000).toFixed(1));
    await browser.close();
  } else {
    console.log('unknown mode', mode);
  }
} finally {
  server.close();
}
