import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
// The above works on Windows file URLs; fall back to cwd-relative known path if needed.
const ROOT_DIR = fs.existsSync(path.join(ROOT, 'apollo.html')) ? ROOT : '<this folder>';
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const mode = process.argv[2] || 'stills';
const W = mode === 'video' ? 2560 : 1280;
const H = mode === 'video' ? 1440 : 720;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
function startServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const url = decodeURIComponent(req.url.split('?')[0]);
      const rel = url === '/' ? 'apollo.html' : url.replace(/^\//, '');
      const file = path.join(ROOT_DIR, rel);
      if (!file.startsWith(ROOT_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); res.end('not found'); return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(file).pipe(res);
    });
    let port = 41000 + Math.floor(Math.random() * 8000);
    const tryListen = () => {
      server.once('error', (e) => {
        if (e.code === 'EADDRINUSE') { port += 1; tryListen(); } else reject(e);
      });
      server.listen(port, '127.0.0.1', () => resolve({ server, port }));
    };
    tryListen();
  });
}

const { server, port } = await startServer();
console.log('serving', ROOT_DIR, 'on port', port);

const browser = await chromium.launch({
  executablePath: EDGE,
  headless: true,
  args: [
    '--use-angle=d3d11',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--enable-webgl',
    '--disable-dev-shm-usage',
    '--mute-audio',
  ],
});
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
page.on('console', (m) => console.log('[page]', m.type(), m.text()));
page.on('pageerror', (e) => console.log('[pageerror]', e.message));

await page.goto(`http://127.0.0.1:${port}/apollo.html`, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__ready && typeof window.renderAt === 'function', null, { timeout: 60000 });

const gpuInfo = await page.evaluate(() => {
  const gl = window.__three.renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown',
    vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : 'unknown',
    version: gl.getParameter(gl.VERSION),
  };
});
console.log('GPU:', JSON.stringify(gpuInfo));

async function frameAt(t) {
  const ms = await page.evaluate((tt) => {
    const s = performance.now();
    window.renderAt(tt);
    return performance.now() - s;
  }, t);
  return ms;
}

if (mode === 'stills') {
  const times = (process.argv[3] ? process.argv[3].split(',').map(Number) : [0, 1.5, 3.2, 6, 9, 12, 13.9]);
  const outDir = path.join(ROOT_DIR, 'stills');
  fs.mkdirSync(outDir, { recursive: true });
  for (const t of times) {
    const ms = await frameAt(t);
    await page.waitForTimeout(120);
    const file = path.join(outDir, `test-${String(t).replace('.', '_')}.png`);
    await page.screenshot({ path: file, type: 'png' });
    console.log(`t=${t} render=${ms.toFixed(1)}ms -> ${file}`);
  }
} else if (mode === 'video') {
  const outFile = path.join(ROOT_DIR, 'apollo.mp4');
  const tmpFile = path.join(ROOT_DIR, 'apollo.rendering.mp4');
  const ff = spawn('ffmpeg', [
    '-y', '-f', 'image2pipe', '-vcodec', 'png', '-r', '30', '-i', '-',
    '-an', '-vf', 'scale=1280:720:flags=lanczos',
    '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
    '-crf', '17', '-preset', 'medium', '-movflags', '+faststart', tmpFile,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  const FRAMES = 420;
  for (let f = 0; f < FRAMES; f++) {
    const t = f / 30;
    await frameAt(t);
    const buf = await page.screenshot({ type: 'png' });
    await new Promise((resolve, reject) => {
      ff.stdin.write(buf, (err) => (err ? reject(err) : resolve()));
    });
    if (f % 30 === 0 || f === FRAMES - 1) {
      const el = ((Date.now() - t0) / 1000).toFixed(1);
      console.log(`frame ${f}/${FRAMES} t=${t.toFixed(2)} elapsed=${el}s`);
    }
  }
  ff.stdin.end();
  const code = await new Promise((resolve) => ff.on('close', resolve));
  console.log('ffmpeg exit', code, 'total', ((Date.now() - t0) / 1000).toFixed(1) + 's');
  if (code !== 0) process.exit(1);
  fs.renameSync(tmpFile, outFile);
  console.log('wrote', outFile);
}

await browser.close();
server.close();
process.exit(0);
