import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.json': 'application/json',
};

function startServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      if (urlPath === '/favicon.ico') {
        res.writeHead(204);
        res.end();
        return;
      }
      const safePath = urlPath === '/' ? 'giza.html' : urlPath.replace(/^\/+/, '');
      const fullPath = path.resolve(__dirname, safePath);
      if (!fullPath.startsWith(__dirname) || !fs.existsSync(fullPath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    const port = 41000 + Math.floor(Math.random() * 8000);
    server.listen(port, '127.0.0.1', () => resolve({ server, port }));
    server.on('error', reject);
  });
}

function findBrowsers() {
  const candidates = [];
  const localAppData = process.env.LOCALAPPDATA || '';
  const pwChrome = path.join(localAppData, 'ms-playwright', 'chromium-1234', 'chrome-win64', 'chrome.exe');
  if (fs.existsSync(pwChrome)) candidates.push({ name: 'chromium-1234', exe: pwChrome });
  const edgePaths = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const ep of edgePaths) {
    if (fs.existsSync(ep)) {
      candidates.push({ name: 'msedge', exe: ep });
      break;
    }
  }
  const chromePaths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ];
  for (const cp of chromePaths) {
    if (fs.existsSync(cp)) {
      candidates.push({ name: 'chrome', exe: cp });
      break;
    }
  }
  return candidates;
}

async function launchHardwareBrowser(url) {
  const browsers = findBrowsers();
  if (browsers.length === 0) throw new Error('No Chrome or Edge executable found');

  const configs = [];
  for (const b of browsers) {
    configs.push({
      label: `${b.name} (headless=new d3d11)`,
      exe: b.exe,
      headless: true,
      args: [
        '--headless=new',
        '--use-gl=angle',
        '--use-angle=d3d11',
        '--enable-gpu',
        '--ignore-gpu-blocklist',
        '--force_high_performance_gpu',
        '--enable-webgl',
        '--no-sandbox',
        '--disable-dev-shm-usage',
      ],
    });
    configs.push({
      label: `${b.name} (headed d3d11)`,
      exe: b.exe,
      headless: false,
      args: [
        '--use-gl=angle',
        '--use-angle=d3d11',
        '--enable-gpu',
        '--ignore-gpu-blocklist',
        '--force_high_performance_gpu',
        '--enable-webgl',
        '--no-sandbox',
        '--window-size=2560,1440',
      ],
    });
  }

  let lastErr = null;
  for (const cfg of configs) {
    let browser = null;
    try {
      browser = await chromium.launch({
        executablePath: cfg.exe,
        headless: cfg.headless,
        args: cfg.args,
      });
      const context = await browser.newContext({
        viewport: { width: 2560, height: 1440 },
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(`CONSOLE ERROR: ${msg.text()}`);
      });

      await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
      await page.waitForFunction(() => window.__gizaReady === true, { timeout: 60000 });

      const gpu = await page.evaluate(() => window.__gpuInfo);
      console.log(`[${cfg.label}] GPU Vendor: ${gpu?.vendor} | Renderer: ${gpu?.renderer}`);
      if (!gpu || !gpu.renderer || /swiftshader|llvmpipe|software|microsoft basic render/i.test(gpu.renderer)) {
        throw new Error(`Software renderer detected: ${gpu?.renderer}`);
      }
      if (errors.length > 0) {
        throw new Error(`Runtime errors during load:\n${errors.join('\n')}`);
      }
      return { browser, context, page, errors, gpu, label: cfg.label };
    } catch (err) {
      lastErr = err;
      console.warn(`Launch attempt failed (${cfg.label}): ${err.message}`);
      if (browser) await browser.close().catch(() => {});
    }
  }
  throw lastErr || new Error('Failed to initialize hardware WebGL browser');
}

function runFfmpegDownscale(pngBuffer, outPath) {
  return new Promise((resolve, reject) => {
    const ff = spawn('ffmpeg', [
      '-y', '-loglevel', 'error',
      '-f', 'image2pipe', '-vcodec', 'png', '-i', 'pipe:0',
      '-vf', 'scale=1280:720:flags=lanczos',
      '-frames:v', '1',
      outPath,
    ]);
    let stderr = '';
    ff.stderr.on('data', (d) => { stderr += d.toString(); });
    ff.on('error', reject);
    ff.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg still scale failed (${code}): ${stderr}`));
    });
    ff.stdin.end(pngBuffer);
  });
}

async function runPreview(page, errors) {
  const previewDir = path.join(__dirname, 'preview');
  fs.mkdirSync(previewDir, { recursive: true });

  // Determinism check
  await page.evaluate(() => window.renderAt(5.0));
  const bufA = await page.screenshot({ type: 'png' });
  await page.evaluate(() => window.renderAt(11.0));
  await page.screenshot({ type: 'png' });
  await page.evaluate(() => window.renderAt(5.0));
  const bufB = await page.screenshot({ type: 'png' });
  if (Buffer.compare(bufA, bufB) !== 0) {
    throw new Error(`DETERMINISM CHECK FAILED: bufA=${bufA.length} bufB=${bufB.length}`);
  }
  console.log('Determinism check PASSED: renderAt(5.0) is bit-identical.');

  const times = [
    { t: 0.0, file: 'preview_00s.png' },
    { t: 3.0, file: 'preview_03s.png' },
    { t: 6.0, file: 'preview_06s.png' },
    { t: 9.0, file: 'preview_09s.png' },
    { t: 12.0, file: 'preview_12s.png' },
    { t: 419 / 30, file: 'preview_14s.png' },
  ];

  for (const item of times) {
    await page.evaluate((t) => window.renderAt(t), item.t);
    const png = await page.screenshot({ type: 'png' });
    const outPath = path.join(previewDir, item.file);
    await runFfmpegDownscale(png, outPath);
    console.log(`Saved ${outPath} (t=${item.t.toFixed(3)}s)`);
  }

  if (errors.length > 0) {
    throw new Error(`Runtime errors during preview:\n${errors.join('\n')}`);
  }
}

async function runRender(page, errors) {
  const outMp4 = path.join(__dirname, 'giza.mp4');
  const totalFrames = 420;
  const fps = 30;

  const ffArgs = [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'png',
    '-framerate', String(fps),
    '-i', 'pipe:0',
    '-vf', 'scale=1280:720:flags=lanczos',
    '-c:v', 'libx264',
    '-profile:v', 'high',
    '-level', '4.1',
    '-pix_fmt', 'yuv420p',
    '-crf', '16',
    '-preset', 'slow',
    '-movflags', '+faststart',
    '-an',
    outMp4,
  ];

  const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'pipe'] });
  let ffErr = '';
  ff.stderr.on('data', (d) => { ffErr += d.toString(); });

  const ffDone = new Promise((resolve, reject) => {
    ff.on('error', reject);
    ff.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}:\n${ffErr}`));
    });
  });

  const t0 = Date.now();
  for (let f = 0; f < totalFrames; f++) {
    const t = f / fps;
    await page.evaluate((time) => window.renderAt(time), t);
    const buf = await page.screenshot({ type: 'png' });
    if (!ff.stdin.write(buf)) {
      await new Promise((res) => ff.stdin.once('drain', res));
    }
    if ((f + 1) % 30 === 0 || f === 0 || f === totalFrames - 1) {
      const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
      console.log(`Frame ${f + 1}/${totalFrames} (t=${t.toFixed(2)}s) | elapsed ${elapsed}s`);
    }
  }
  ff.stdin.end();
  await ffDone;
  const totalSec = ((Date.now() - t0) / 1000).toFixed(2);
  console.log(`Render complete: ${outMp4} in ${totalSec}s`);

  if (errors.length > 0) {
    throw new Error(`Runtime errors during render:\n${errors.join('\n')}`);
  }
}

async function main() {
  const mode = process.argv.includes('--render') ? 'render' : 'preview';
  const { server, port } = await startServer();
  const url = `http://127.0.0.1:${port}/giza.html?capture=1`;
  console.log(`Static server listening on ${url}`);

  let session = null;
  try {
    session = await launchHardwareBrowser(url);
    if (mode === 'render') {
      await runRender(session.page, session.errors);
    } else {
      await runPreview(session.page, session.errors);
    }
  } finally {
    if (session?.browser) await session.browser.close().catch(() => {});
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
