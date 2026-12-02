import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const ROOT = path.resolve('<this folder>');
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const args = process.argv.slice(2);
const mode = args.includes('--video') ? 'video' : 'stills';
const supersample = args.includes('--1x') ? 1 : 2;
const checkDet = args.includes('--check-det');

const W = 1280 * supersample;
const H = 720 * supersample;
const FPS = 30;
const DURATION = 14.0;
const TOTAL_FRAMES = Math.round(FPS * DURATION); // 420

// Minimal static HTTP server on a random 4xxxx port
function startServer() {
  return new Promise((resolve) => {
    const port = 41000 + Math.floor(Math.random() * 8000);
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const filePath = path.join(ROOT, urlPath === '/' ? 'giza.html' : urlPath);
      if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      const mime = ext === '.html' ? 'text/html; charset=utf-8'
        : ext === '.js' ? 'application/javascript'
        : 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': mime });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(port, '127.0.0.1', () => resolve({ server, port }));
  });
}

async function main() {
  const tStart = Date.now();
  const { server, port } = await startServer();
  console.log(`[server] http://127.0.0.1:${port}/giza.html?capture=1 (${W}x${H})`);

  const browser = await chromium.launch({
    executablePath: EDGE_PATH,
    headless: true,
    args: [
      '--use-angle=d3d11',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--enable-webgl',
      '--headless=new',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
    ],
  });

  const context = await browser.newContext({
    viewport: { width: W, height: H },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(`console.error: ${msg.text()}`);
      console.error(`[page console.error] ${msg.text()}`);
    }
  });
  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`);
    console.error(`[pageerror] ${err.message}`);
  });

  await page.goto(`http://127.0.0.1:${port}/giza.html?capture=1`, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForFunction(() => window.__GIZA_READY__ === true, { timeout: 30000 });

  // Verify real GPU (must NOT be SwiftShader!)
  const gpuInfo = await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return {
      vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : 'unknown',
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown',
    };
  });
  console.log(`[gpu] vendor="${gpuInfo.vendor}" renderer="${gpuInfo.renderer}"`);
  if (/swiftshader/i.test(gpuInfo.renderer)) {
    throw new Error(`SwiftShader detected! Refusing software WebGL: ${gpuInfo.renderer}`);
  }

  if (checkDet) {
    await page.evaluate(() => window.renderAt(5.0));
    const b1 = await page.screenshot({ type: 'png' });
    await page.evaluate(() => window.renderAt(11.3));
    await page.screenshot({ type: 'png' });
    await page.evaluate(() => window.renderAt(5.0));
    const b2 = await page.screenshot({ type: 'png' });
    const h1 = crypto.createHash('sha256').update(b1).digest('hex');
    const h2 = crypto.createHash('sha256').update(b2).digest('hex');
    console.log(`[determinism] t=5.0 hash1=${h1} hash2=${h2} match=${h1 === h2}`);
    if (h1 !== h2) throw new Error('Non-deterministic render detected!');
  }

  if (mode === 'stills') {
    const outDir = path.join(ROOT, 'preview');
    fs.mkdirSync(outDir, { recursive: true });
    const times = [0.0, 4.5, 9.5, 13.97];
    for (const t of times) {
      await page.evaluate((sec) => window.renderAt(sec), t);
      const outPath = path.join(outDir, `frame_t${t.toFixed(2).replace('.', '_')}.png`);
      await page.screenshot({ path: outPath, type: 'png' });
      console.log(`[still] saved ${outPath}`);
    }
    if (errors.length) {
      console.error(`[errors] ${errors.length} error(s) occurred`);
      process.exitCode = 1;
    }
  } else {
    const mp4Path = path.join(ROOT, 'giza.mp4');
    const ffArgs = [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'png',
      '-r', String(FPS),
      '-i', '-',
      '-vf', 'scale=1280:720:flags=lanczos',
      '-c:v', 'libx264',
      '-profile:v', 'high',
      '-level:v', '4.1',
      '-pix_fmt', 'yuv420p',
      '-crf', '16',
      '-preset', 'slow',
      '-movflags', '+faststart',
      '-an',
      mp4Path,
    ];
    console.log(`[ffmpeg] spawning: ffmpeg ${ffArgs.join(' ')}`);
    const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
    const ffDone = new Promise((res, rej) => {
      ff.on('error', rej);
      ff.on('close', (code) => (code === 0 ? res() : rej(new Error(`ffmpeg exited ${code}`))));
    });

    for (let f = 0; f < TOTAL_FRAMES; f++) {
      const t = f / FPS;
      await page.evaluate((sec) => window.renderAt(sec), t);
      const buf = await page.screenshot({ type: 'png' });
      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
      if ((f + 1) % 30 === 0 || f === 0 || f === TOTAL_FRAMES - 1) {
        const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
        console.log(`[video] frame ${f + 1}/${TOTAL_FRAMES} (t=${t.toFixed(2)}s) elapsed=${elapsed}s`);
      }
    }
    ff.stdin.end();
    await ffDone;
    const totalSec = ((Date.now() - tStart) / 1000).toFixed(1);
    console.log(`[done] rendered ${mp4Path} in ${totalSec}s`);
  }

  await browser.close();
  server.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
