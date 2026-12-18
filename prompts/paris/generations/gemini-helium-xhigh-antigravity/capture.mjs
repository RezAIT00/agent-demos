import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from './node_modules/playwright-core/index.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const mode = process.argv[2] || '--inspect';
const port = 42000 + Math.floor(Math.random() * 7000);
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.mjs': 'application/javascript', '.css': 'text/css' };

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const filePath = path.join(ROOT, urlPath === '/' ? 'paris.html' : urlPath);
  if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath)) {
    res.writeHead(404); res.end('not found'); return;
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});
await new Promise((r) => server.listen(port, '127.0.0.1', r));
console.log(`Server listening on http://127.0.0.1:${port}/paris.html`);

const chromePath = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1193', 'chrome-win', 'chrome.exe');
const execPath = fs.existsSync(chromePath) ? chromePath : 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const browser = await chromium.launch({
  executablePath: execPath,
  headless: true,
  args: [
    '--use-angle=d3d11',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--disable-gpu-sandbox',
    '--no-sandbox',
  ],
});

const CAP_W = mode === '--render' ? 2560 : 1280;
const CAP_H = mode === '--render' ? 1440 : 720;

const page = await browser.newPage({ viewport: { width: CAP_W, height: CAP_H }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error' || msg.type() === 'warning') console.log(`[console.${msg.type()}]`, msg.text());
  if (msg.type() === 'error') errors.push(msg.text());
});
page.on('pageerror', (err) => { console.log('[pageerror]', err.message); errors.push(err.message); });

await page.goto(`http://127.0.0.1:${port}/paris.html`, { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForFunction(() => window.__PARIS_READY === true, { timeout: 60000 });

// Resize explicitly to capture buffer resolution
await page.evaluate(([w, h]) => window.__resizeRender(w, h), [CAP_W, CAP_H]);

const glInfo = await page.evaluate(() => {
  const c = document.querySelector('canvas');
  const gl = c.getContext('webgl2') || c.getContext('webgl');
  const ext = gl?.getExtension('WEBGL_debug_renderer_info');
  return {
    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER),
    w: c.width, h: c.height,
  };
});
console.log('GPU:', JSON.stringify(glInfo));
if (/swiftshader/i.test(glInfo.renderer || '')) {
  throw new Error('Refusing to render on SwiftShader!');
}

const stillsDir = path.join(ROOT, 'stills');
fs.mkdirSync(stillsDir, { recursive: true });

if (mode === '--inspect') {
  const shots = [
    { name: 'qa_t00.png', t: 0.0 },
    { name: 'qa_t03.png', t: 3.5 },
    { name: 'qa_t07.png', t: 7.0 },
    { name: 'qa_t10.png', t: 10.5 },
    { name: 'qa_t14.png', t: 13.96 },
    // Close-up harsh inspection views!
    { name: 'qa_close_tower.png', t: 4.0, pos: [40, 44, 34], tgt: [0, 38, -5.5] },
    { name: 'qa_close_legs.png', t: 4.0, pos: [34, 18, 28], tgt: [0, 14, -5.5] },
    { name: 'qa_close_bridge.png', t: 6.8, pos: [26, 9, 43], tgt: [0, 1.5, 24] },
    { name: 'qa_close_yard.png', t: 3.0, pos: [-34, 14, 32], tgt: [-17, 4, 2] },
    { name: 'qa_close_crowds.png', t: 2.0, pos: [16, 7, 50], tgt: [10, 1.5, 36] },
    { name: 'qa_close_back.png', t: 5.0, pos: [-62, 26, -72], tgt: [0, 14, -6] },
  ];
  for (const s of shots) {
    if (s.pos) {
      await page.evaluate(([t, pos, tgt]) => window.__inspectAt(t, pos, tgt), [s.t, s.pos, s.tgt]);
    } else {
      await page.evaluate((t) => window.renderAt(t), s.t);
    }
    const buf = await page.screenshot({ type: 'png' });
    fs.writeFileSync(path.join(stillsDir, s.name), buf);
    console.log('Saved', s.name, `${(buf.length / 1024).toFixed(0)} KB`);
  }
  // Determinism check: render t=7.0 twice via canvas dataURL
  const d1 = await page.evaluate(() => { window.renderAt(7.0); return document.querySelector('canvas').toDataURL('image/png'); });
  await page.evaluate(() => window.renderAt(1.5));
  const d2 = await page.evaluate(() => { window.renderAt(7.0); return document.querySelector('canvas').toDataURL('image/png'); });
  console.log('Determinism exact match:', d1 === d2);
} else if (mode === '--render') {
  const TOTAL_FRAMES = 420;
  const FPS = 30;
  const outMp4 = path.join(ROOT, 'paris.mp4');
  const tStart = Date.now();

  const ffmpegArgs = [
    '-y',
    '-f', 'rawvideo',
    '-pix_fmt', 'rgba',
    '-s', `${CAP_W}x${CAP_H}`,
    '-r', String(FPS),
    '-i', 'pipe:0',
    '-vf', `vflip,scale=1280:720:flags=lanczos`,
    '-c:v', 'libx264',
    '-profile:v', 'high',
    '-pix_fmt', 'yuv420p',
    '-crf', '16',
    '-preset', 'slow',
    '-movflags', '+faststart',
    '-an',
    outMp4,
  ];
  const ff = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'inherit', 'inherit'] });

  // Fast direct WebGL2 readPixels -> POST binary to local node endpoint (10x faster than PNG encoding!)
  // Wait: simpler & zero extra sockets -> expose callback or reuse existing HTTP server!
  let pendingResolve = null;
  let frameBuf = null;
  const captureServer = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      frameBuf = Buffer.concat(chunks);
      res.writeHead(200, { 'Access-Control-Allow-Origin': '*' });
      res.end('ok');
      if (pendingResolve) { pendingResolve(); pendingResolve = null; }
    });
  });
  const capPort = port + 1;
  await new Promise((r) => captureServer.listen(capPort, '127.0.0.1', r));

  // Verify determinism first
  const det = await page.evaluate(async () => {
    const c = document.querySelector('canvas');
    const gl = c.getContext('webgl2');
    const px = new Uint8Array(c.width * c.height * 4);
    window.renderAt(7.0); gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let h1 = 0; for (let i = 0; i < px.length; i += 97) h1 = (h1 * 31 + px[i]) | 0;
    window.renderAt(2.1);
    window.renderAt(7.0); gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let h2 = 0; for (let i = 0; i < px.length; i += 97) h2 = (h2 * 31 + px[i]) | 0;
    return h1 === h2;
  });
  console.log('Determinism check (t=7.0):', det);
  if (!det) console.warn('WARNING: determinism mismatch!');

  for (let i = 0; i < TOTAL_FRAMES; i++) {
    const t = i / FPS;
    const waitP = new Promise((r) => { pendingResolve = r; });
    await page.evaluate(async ([tVal, cp]) => {
      window.renderAt(tVal);
      const c = document.querySelector('canvas');
      const gl = c.getContext('webgl2');
      if (!window.__pxBuf || window.__pxBuf.length !== c.width * c.height * 4) {
        window.__pxBuf = new Uint8Array(c.width * c.height * 4);
      }
      gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, window.__pxBuf);
      await fetch(`http://127.0.0.1:${cp}/f`, { method: 'POST', body: window.__pxBuf });
    }, [t, capPort]);
    await waitP;
    if (!ff.stdin.write(frameBuf)) {
      await new Promise((r) => ff.stdin.once('drain', r));
    }
    if ((i + 1) % 30 === 0 || i === 0 || i === TOTAL_FRAMES - 1) {
      const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
      console.log(`Frame ${i + 1}/${TOTAL_FRAMES} (t=${t.toFixed(2)}s) elapsed=${elapsed}s`);
    }
  }
  ff.stdin.end();
  await new Promise((res, rej) => ff.on('close', (code) => code === 0 ? res() : rej(new Error('ffmpeg failed ' + code))));
  captureServer.close();
  console.log(`DONE ${outMp4} in ${((Date.now() - tStart) / 1000).toFixed(1)}s`);
}

await browser.close();
server.close();
if (errors.length > 0) {
  console.error('ERRORS DETECTED:', errors.length);
  process.exit(1);
}
