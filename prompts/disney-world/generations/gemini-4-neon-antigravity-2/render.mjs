import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { chromium } from 'playwright-core';

const WORK_DIR = 'C:\\Users\\Ryner\\demos\\disney-world\\2026-12-04-gemini-4-neon-2';
const HTML_PATH = path.join(WORK_DIR, 'disney-world.html');
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 43719;

const args = process.argv.slice(2);
const mode = args[0] || 'preview'; // 'preview' | 'video' | 'verify-seam'

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      if (urlPath === '/' || urlPath === '/disney-world.html') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(fs.readFileSync(HTML_PATH));
      } else if (urlPath === '/favicon.ico') {
        res.writeHead(204);
        res.end();
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

async function main() {
  const tStart = Date.now();
  const server = await startServer();
  console.log(`HTTP server listening on http://127.0.0.1:${PORT}`);

  const isVideo = mode === 'video';
  const viewportSize = isVideo ? 2160 : 1080; // 2x supersampled (2160x2160 -> 1080x1080) for final video!

  const browser = await chromium.launch({
    executablePath: EDGE_PATH,
    headless: true,
    args: [
      '--use-angle=d3d11',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--disable-gpu-vsync',
      '--no-sandbox'
    ]
  });

  const context = await browser.newContext({
    viewport: { width: viewportSize, height: viewportSize },
    deviceScaleFactor: 1
  });
  const page = await context.newPage();

  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      console.error('[BROWSER ERROR]', msg.text());
      errors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    console.error('[PAGE ERROR]', err.message);
    errors.push(err.message);
  });

  await page.goto(`http://127.0.0.1:${PORT}/disney-world.html?render=1`, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForFunction(() => window.__READY__ === true, { timeout: 60000 });

  // Verify real hardware GPU WebGL renderer (must NOT be SwiftShader!)
  const glInfo = await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return {
      vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : 'unknown',
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown',
      width: canvas.width,
      height: canvas.height
    };
  });
  console.log('WebGL Info:', glInfo);
  if (!glInfo.renderer || /swiftshader/i.test(glInfo.renderer)) {
    throw new Error(`GPU check FAILED! Renderer reported: ${glInfo.renderer}`);
  }
  if (errors.length > 0) {
    throw new Error(`Browser errors during init:\n${errors.join('\n')}`);
  }

  if (mode === 'preview') {
    const outDir = path.join(WORK_DIR, 'preview');
    fs.mkdirSync(outDir, { recursive: true });
    const times = [0.0, 3.0, 6.0, 9.0];
    for (const t of times) {
      await page.evaluate((time) => window.renderAt(time), t);
      const outPath = path.join(outDir, `preview_t${t.toFixed(1)}.png`);
      await page.screenshot({ path: outPath, type: 'png' });
      console.log(`Saved ${outPath}`);
    }
    // Also verify determinism & t=12 === t=0 seam right now!
    await page.evaluate(() => window.renderAt(0.0));
    const buf0 = await page.screenshot({ type: 'png' });
    await page.evaluate(() => window.renderAt(12.0));
    const buf12 = await page.screenshot({ type: 'png' });
    console.log('Determinism/Seam t=0 vs t=12 identical bytes:', Buffer.compare(buf0, buf12) === 0, `(len=${buf0.length})`);
  } else if (mode === 'closeups') {
    // Capture close-up landmark inspection shots by temporarily placing camera via debug hook if present
    const outDir = path.join(WORK_DIR, 'preview');
    fs.mkdirSync(outDir, { recursive: true });
    const views = await page.evaluate(() => window.__CLOSEUP_VIEWS__ || []);
    for (const v of views) {
      await page.evaluate((name) => window.renderCloseup(name), v);
      const outPath = path.join(outDir, `closeup_${v}.png`);
      await page.screenshot({ path: outPath, type: 'png' });
      console.log(`Saved ${outPath}`);
    }
  } else if (mode === 'video') {
    const outMp4 = path.join(WORK_DIR, 'disney-world.mp4');
    const totalFrames = 360; // 30 fps * 12.0 s
    const fps = 30;

    console.log(`Rendering ${totalFrames} frames at ${viewportSize}x${viewportSize} -> downscaling Lanczos to 1080x1080...`);
    const ffmpeg = spawn('ffmpeg', [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'png',
      '-framerate', String(fps),
      '-i', '-',
      '-vf', 'scale=1080:1080:flags=lanczos',
      '-c:v', 'libx264',
      '-profile:v', 'high',
      '-pix_fmt', 'yuv420p',
      '-crf', '16',
      '-preset', 'slow',
      '-movflags', '+faststart',
      '-an',
      outMp4
    ], { stdio: ['pipe', 'inherit', 'inherit'] });

    const ffmpegDone = new Promise((resolve, reject) => {
      ffmpeg.on('exit', (code) => code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`)));
      ffmpeg.on('error', reject);
    });

    for (let i = 0; i < totalFrames; i++) {
      const t = i / fps;
      await page.evaluate((time) => window.renderAt(time), t);
      const pngBuf = await page.screenshot({ type: 'png' });
      if (!ffmpeg.stdin.write(pngBuf)) {
        await new Promise((r) => ffmpeg.stdin.once('drain', r));
      }
      if ((i + 1) % 30 === 0 || i === 0) {
        const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
        console.log(`Frame ${i + 1}/${totalFrames} (t=${t.toFixed(2)}s) elapsed=${elapsed}s`);
      }
    }
    ffmpeg.stdin.end();
    await ffmpegDone;
    const totalSec = ((Date.now() - tStart) / 1000).toFixed(1);
    console.log(`Finished rendering ${outMp4} in ${totalSec}s!`);
  }

  await browser.close();
  server.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
