import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const WORK_DIR = path.resolve(import.meta.dirname, '..');
const HTML_FILE = path.join(WORK_DIR, 'blockworld-hdr.html');
const MODE = process.argv.includes('--render') ? 'render' : (process.argv.includes('--det-check') ? 'det' : 'preview');

const CHROME_CANDIDATES = [
  path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1193', 'chrome-win', 'chrome.exe'),
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];
const EXEC_PATH = CHROME_CANDIDATES.find(p => p && fs.existsSync(p));
if (!EXEC_PATH) throw new Error('No Chromium/Chrome/Edge executable found');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      const filePath = path.join(WORK_DIR, reqPath === '/' ? 'blockworld-hdr.html' : reqPath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
        fs.createReadStream(filePath).pipe(res);
      } else {
        res.writeHead(404); res.end('Not found');
      }
    });
    const port = 43000 + Math.floor(Math.random() * 5000);
    server.listen(port, '127.0.0.1', () => resolve({ server, port }));
  });
}

async function launchBrowser() {
  const args = [
    '--use-angle=d3d11',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--enable-unsafe-webgpu',
    '--disable-gpu-sandbox',
    '--no-sandbox',
  ];
  return chromium.launch({ executablePath: EXEC_PATH, headless: true, args });
}

async function run() {
  const { server, port } = await startServer();
  const browser = await launchBrowser();
  const tStart = Date.now();
  const consoleErrors = [];

  try {
    const width = MODE === 'render' ? 3840 : 1920;
    const height = MODE === 'render' ? 2160 : 1080;
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    page.on('console', msg => {
      if (msg.type() === 'error' || msg.type() === 'warning') {
        consoleErrors.push(`[${msg.type()}] ${msg.text()}`);
      }
    });
    page.on('pageerror', err => consoleErrors.push(`[pageerror] ${err.message}`));

    const url = `http://127.0.0.1:${port}/blockworld-hdr.html?capture=1`;
    console.log(`Loading ${url} (${width}x${height}, browser=${EXEC_PATH})...`);
    await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForFunction(() => window.__READY__ === true, { timeout: 60000 });

    const dbg = await page.evaluate(() => ({
      gpuRenderer: window.__DEBUG__?.gpuRenderer,
      clearance: window.__DEBUG__?.clearance,
      stats: window.__DEBUG__?.getStats(),
    }));
    console.log('GPU:', dbg.gpuRenderer);
    console.log('Clearance audit:', dbg.clearance);
    console.log('Initial stats:', dbg.stats);
    if (/swiftshader|llvmpipe|software/i.test(String(dbg.gpuRenderer))) {
      throw new Error(`Refusing software WebGL renderer: ${dbg.gpuRenderer}`);
    }

    const canvas = page.locator('canvas');

    if (MODE === 'preview') {
      const prevDir = path.join(WORK_DIR, 'preview');
      fs.mkdirSync(prevDir, { recursive: true });
      const times = [0.0, 2.0, 4.0, 6.2, 8.8, 11.5, 13.966];
      for (const t of times) {
        const f0 = Date.now();
        const stats = await page.evaluate((time) => {
          window.renderAt(time);
          return window.__DEBUG__.getStats();
        }, t);
        const out = path.join(prevDir, `t_${t.toFixed(2).replace('.', '_')}.png`);
        await canvas.screenshot({ path: out, type: 'png' });
        console.log(`Preview t=${t.toFixed(2)}s -> ${path.basename(out)} (${Date.now() - f0}ms) chunks=${stats.chunks} lod=${stats.lodChunks} tris=${stats.triangles} cam=${stats.cam.join(',')}`);
      }
      // Determinism quick check
      const b1 = await page.evaluate(() => { window.renderAt(2.5); return true; });
      const p1 = await canvas.screenshot({ type: 'png' });
      await page.evaluate(() => { window.renderAt(11.0); window.renderAt(2.5); return true; });
      const p2 = await canvas.screenshot({ type: 'png' });
      console.log('Determinism check (t=2.5s before/after jump):', Buffer.compare(p1, p2) === 0 ? 'IDENTICAL' : 'DIFFERS');
    } else if (MODE === 'det') {
      await page.evaluate(() => window.renderAt(0.0));
      const p1 = await canvas.screenshot({ type: 'png' });
      await page.evaluate(() => { window.renderAt(10.0); window.renderAt(0.0); });
      const p2 = await canvas.screenshot({ type: 'png' });
      console.log('Determinism:', Buffer.compare(p1, p2) === 0 ? 'IDENTICAL' : 'DIFFERS');
    } else {
      const TOTAL_FRAMES = 420;
      const FPS = 30;
      const outMp4 = path.join(WORK_DIR, 'blockworld-hdr.mp4');
      const stillsDir = path.join(WORK_DIR, 'stills');
      fs.mkdirSync(stillsDir, { recursive: true });
      const stillFrames = new Map([
        [0, 'still_00_sunrise_river.png'],
        [105, 'still_01_village_bridge.png'],
        [205, 'still_02_waterfall_cave.png'],
        [419, 'still_03_endless_world.png'],
      ]);

      const ffArgs = [
        '-y',
        '-f', 'image2pipe',
        '-vcodec', 'png',
        '-framerate', String(FPS),
        '-i', 'pipe:0',
        '-vf', 'scale=1920:1080:flags=lanczos',
        '-c:v', 'libx264',
        '-profile:v', 'high',
        '-pix_fmt', 'yuv420p',
        '-crf', '16',
        '-preset', 'slow',
        '-r', String(FPS),
        '-movflags', '+faststart',
        '-an',
        outMp4,
      ];
      console.log('Starting ffmpeg:', ffArgs.join(' '));
      const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
      let ffErr = null;
      ff.on('error', e => { ffErr = e; });

      for (let i = 0; i < TOTAL_FRAMES; i++) {
        const t = i / FPS;
        await page.evaluate((time) => window.renderAt(time), t);
        const buf = await canvas.screenshot({ type: 'png' });
        if (stillFrames.has(i)) {
          fs.writeFileSync(path.join(stillsDir, stillFrames.get(i)), buf);
        }
        if (!ff.stdin.write(buf)) {
          await new Promise(r => ff.stdin.once('drain', r));
        }
        if (i % 30 === 0 || i === TOTAL_FRAMES - 1) {
          const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
          console.log(`Frame ${i + 1}/${TOTAL_FRAMES} (t=${t.toFixed(2)}s) elapsed=${elapsed}s`);
        }
      }
      ff.stdin.end();
      const exitCode = await new Promise(r => ff.on('close', r));
      if (ffErr || exitCode !== 0) throw new Error(`ffmpeg failed with code ${exitCode}: ${ffErr}`);
      console.log(`DONE! Rendered ${TOTAL_FRAMES} supersampled 3840x2160 frames -> ${outMp4} in ${((Date.now() - tStart) / 1000).toFixed(1)}s`);
    }

    if (consoleErrors.length) {
      console.log(`--- Console warnings/errors (${consoleErrors.length}) ---`);
      for (const e of consoleErrors.slice(0, 30)) console.log(e);
    } else {
      console.log('Console: ZERO errors/warnings.');
    }
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch(e => { console.error(e); process.exit(1); });
