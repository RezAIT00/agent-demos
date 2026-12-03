import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { chromium } from 'playwright-core';

const WORK_DIR = '<this folder>';
const HTML_PATH = path.join(WORK_DIR, 'light-park.html');
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const args = process.argv.slice(2);
const mode = args.includes('--video') ? 'video' : 'stills';
const stillsArgIdx = args.indexOf('--stills');
const stillTimes = stillsArgIdx >= 0 && args[stillsArgIdx + 1]
  ? args[stillsArgIdx + 1].split(',').map(Number)
  : [0.0, 0.75, 1.45, 3.5, 7.5, 11.8, 12.95, 13.65];

const supersample = args.includes('--1x') ? 1 : 2;
const outWidth = 1280;
const outHeight = 720;
const capWidth = outWidth * supersample;
const capHeight = outHeight * supersample;

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      if (req.url === '/' || req.url === '/light-park.html') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(HTML_PATH).pipe(res);
      } else if (req.url === '/favicon.ico') {
        res.writeHead(204);
        res.end();
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    const port = 42000 + Math.floor(Math.random() * 6000);
    server.listen(port, '127.0.0.1', () => {
      resolve({ server, url: `http://127.0.0.1:${port}/light-park.html` });
    });
  });
}

async function main() {
  const t0 = Date.now();
  const { server, url } = await startServer();
  console.log(`Serving ${HTML_PATH} at ${url}`);

  // Launch Edge on real GPU (headed hidden offscreen OR new headless with ANGLE D3D11)
  const browser = await chromium.launch({
    executablePath: EDGE_PATH,
    headless: true,
    channel: undefined,
    args: [
      '--headless=new',
      '--use-angle=d3d11',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--enable-webgl',
      '--enable-unsafe-swiftshader=false',
      '--disable-blink-features=AutomationControlled',
      `--window-size=${capWidth},${capHeight}`
    ]
  });

  const context = await browser.newContext({
    viewport: { width: capWidth, height: capHeight },
    deviceScaleFactor: 1
  });
  const page = await context.newPage();

  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
      console.error('[Browser Error]', msg.text());
    }
  });
  page.on('pageerror', (err) => {
    consoleErrors.push(err.message);
    console.error('[Page Error]', err.message);
  });

  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForFunction(() => window.__lightParkReady === true, { timeout: 30000 });

  const glInfo = await page.evaluate(() => window.getWebGLInfo());
  console.log('WebGL Info:', JSON.stringify(glInfo));
  if (/swiftshader|llvmpipe|software/i.test(glInfo.renderer || '')) {
    throw new Error(`Software renderer detected (${glInfo.renderer})! Must run on real GPU.`);
  }

  if (mode === 'stills') {
    const outDir = path.join(WORK_DIR, 'test-stills');
    fs.mkdirSync(outDir, { recursive: true });

    for (const t of stillTimes) {
      await page.evaluate((sec) => window.renderAt(sec), t);
      const rawBuf = await page.screenshot({ type: 'png' });
      const rawFile = path.join(outDir, `still_t${t.toFixed(2).replace('.', '_')}_raw.png`);
      const outFile = path.join(outDir, `still_t${t.toFixed(2).replace('.', '_')}.png`);
      if (supersample > 1) {
        fs.writeFileSync(rawFile, rawBuf);
        await new Promise((res, rej) => {
          const ff = spawn('ffmpeg', [
            '-y', '-loglevel', 'error', '-i', rawFile,
            '-vf', `scale=${outWidth}:${outHeight}:flags=lanczos`,
            outFile
          ]);
          ff.on('exit', (code) => code === 0 ? res() : rej(new Error(`ffmpeg downscale failed: ${code}`)));
        });
        fs.unlinkSync(rawFile);
      } else {
        fs.writeFileSync(outFile, rawBuf);
      }
      console.log(`Captured t=${t.toFixed(2)}s -> ${outFile}`);
    }

    // Determinism check: render t=5.0, then t=12.8, then t=5.0 again
    await page.evaluate(() => window.renderAt(5.0));
    const bufA = await page.screenshot({ type: 'png' });
    await page.evaluate(() => window.renderAt(12.8));
    await page.screenshot({ type: 'png' });
    await page.evaluate(() => window.renderAt(5.0));
    const bufB = await page.screenshot({ type: 'png' });
    const deterministic = Buffer.compare(bufA, bufB) === 0;
    console.log(`Determinism check (t=5.0 re-render byte-identical): ${deterministic}`);
  } else {
    // Full 14.0s @ 30fps = 420 frames piped directly to ffmpeg!
    const fps = 30;
    const totalFrames = 420;
    const mp4Path = path.join(WORK_DIR, 'light-park.mp4');

    const ff = spawn('ffmpeg', [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'png',
      '-framerate', String(fps),
      '-i', 'pipe:0',
      '-vf', `scale=${outWidth}:${outHeight}:flags=lanczos`,
      '-c:v', 'libx264',
      '-profile:v', 'high',
      '-pix_fmt', 'yuv420p',
      '-crf', '16',
      '-preset', 'slow',
      '-movflags', '+faststart',
      '-an',
      mp4Path
    ], { stdio: ['pipe', 'inherit', 'inherit'] });

    const ffDone = new Promise((resolve, reject) => {
      ff.on('exit', (code) => code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`)));
      ff.on('error', reject);
    });

    // Use CDP Page.captureScreenshot for faster raw PNG capture!
    const cdp = await context.newCDPSession(page);
    for (let i = 0; i < totalFrames; i++) {
      const t = i / fps;
      await page.evaluate((sec) => window.renderAt(sec), t);
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
      const buf = Buffer.from(data, 'base64');
      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
      if ((i + 1) % 30 === 0 || i === 0 || i === totalFrames - 1) {
        const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
        console.log(`Frame ${i + 1}/${totalFrames} (t=${t.toFixed(2)}s) [${elapsed}s elapsed]`);
      }
    }
    ff.stdin.end();
    await ffDone;
    console.log(`Rendered ${mp4Path} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }

  await browser.close();
  server.close();
  if (consoleErrors.length > 0) {
    console.error(`Finished with ${consoleErrors.length} browser console error(s).`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
