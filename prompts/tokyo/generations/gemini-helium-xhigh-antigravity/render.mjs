import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  })
);

const MODE = args.mode || 'preview';
const SIZE = parseInt(args.size || '2160', 10);
const OUT_W = parseInt(args.outSize || '1080', 10);
const FPS = 30;
const DURATION = 12;
const FRAMES = FPS * DURATION; // 360
const CRF = parseInt(args.crf || '16', 10);
const HEADED = args.headed === 'true';
const PREVIEW_DIR = path.join(ROOT, '_preview');
const MP4_PATH = path.join(ROOT, 'tokyo.mp4');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function startServer() {
  return new Promise((resolve) => {
    const port = 42000 + Math.floor(Math.random() * 6000);
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const filePath = path.join(ROOT, urlPath === '/' ? 'tokyo.html' : urlPath);
      if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(port, '127.0.0.1', () => resolve({ server, port }));
  });
}

function findBrowser() {
  const candidates = [
    path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1193', 'chrome-win', 'chrome.exe'),
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  return undefined;
}

async function run() {
  const tStart = Date.now();
  const { server, port } = await startServer();
  const executablePath = findBrowser();
  console.log(`Server on http://127.0.0.1:${port} | Browser: ${executablePath}`);

  const browser = await chromium.launch({
    executablePath,
    headless: !HEADED,
    args: [
      '--use-angle=d3d11',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--enable-webgl',
      '--enable-webgl2',
      '--disable-gpu-sandbox',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      `--window-size=${SIZE},${SIZE}`,
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--hide-scrollbars',
    ],
  });

  const context = await browser.newContext({
    viewport: { width: SIZE, height: SIZE },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
    if (args.verbose === 'true' || msg.type() === 'error' || msg.type() === 'warning') {
      console.log(`[PAGE ${msg.type()}] ${msg.text()}`);
    }
  });
  page.on('pageerror', (err) => {
    consoleErrors.push(String(err));
    console.error(`[PAGEERROR]`, err);
  });

  await page.goto(`http://127.0.0.1:${port}/tokyo.html?render=1`, {
    waitUntil: 'networkidle',
    timeout: 60000,
  });

  await page.waitForFunction(() => window.__TOKYO_READY__ === true, { timeout: 60000 });

  const info = await page.evaluate(() => window.__TOKYO_INFO__);
  console.log('TOKYO_INFO:', JSON.stringify(info, null, 2));

  if (!info || !info.renderer || /swiftshader|llvmpipe|software/i.test(info.renderer)) {
    throw new Error(`GPU check failed! WebGL renderer is: ${info?.renderer}`);
  }

  if (MODE === 'preview') {
    fs.mkdirSync(PREVIEW_DIR, { recursive: true });
    const times = args.times ? args.times.split(',').map(Number) : [0, 3, 6, 9, 12];
    for (const t of times) {
      await page.evaluate((time) => window.renderAt(time), t);
      const out = path.join(PREVIEW_DIR, `frame_t${String(t).replace('.', '_')}.png`);
      await page.screenshot({ path: out, type: 'png' });
      console.log(`Saved ${out}`);
    }

    if (args.views === 'true') {
      const views = [
        { name: 'view_shibuya', pos: [-22, 22, 46], target: [-24, 6, 17], t: 2.2 },
        { name: 'view_sensoji', pos: [26, 20, 30], target: [23, 7, -6], t: 1.5 },
        { name: 'view_imperial', pos: [0, 22, 28], target: [-1, 7, -4], t: 1.0 },
        { name: 'view_meiji', pos: [-30, 18, 22], target: [-35, 6, -8], t: 1.0 },
        { name: 'view_skytree_tower', pos: [4, 24, 68], target: [4, 22, -2], t: 0.0 },
        { name: 'view_back', pos: [0, 42, -138], target: [0, 6, -4], t: 0.0 },
        { name: 'view_under', pos: [65, -24, 122], target: [0, -10, 0], t: 0.0 },
        { name: 'view_bridge_river', pos: [22, 16, 62], target: [10, 3, 24], t: 1.2 },
        { name: 'view_garden_koi', pos: [36, 16, 56], target: [30, 1, 31], t: 0.5 },
        { name: 'view_islets', pos: [88, 12, 62], target: [56, -2, 34], t: 2.0 },
        { name: 'view_tower', pos: [-68, 26, 48], target: [-48, 18, 10], t: 0.0 },
        { name: 'view_shinkansen', pos: [-16, 16, 76], target: [-6, 5, 42], t: 4.5 },
        { name: 'view_top', pos: [0, 178, 14], target: [0, 0, 0], t: 2.0 },
      ];
      for (const v of views) {
        await page.evaluate((view) => window.renderDebugView(view.pos, view.target, view.t), v);
        const out = path.join(PREVIEW_DIR, `${v.name}.png`);
        await page.screenshot({ path: out, type: 'png' });
        console.log(`Saved ${out}`);
      }
    }
  } else if (MODE === 'video') {
    const ffArgs = [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'png',
      '-framerate', String(FPS),
      '-i', '-',
      '-vf', `scale=${OUT_W}:${OUT_W}:flags=lanczos`,
      '-c:v', 'libx264',
      '-profile:v', 'high',
      '-pix_fmt', 'yuv420p',
      '-crf', String(CRF),
      '-preset', 'slow',
      '-movflags', '+faststart',
      '-an',
      MP4_PATH,
    ];
    console.log(`Starting ffmpeg: ffmpeg ${ffArgs.join(' ')}`);
    const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });

    const ffDone = new Promise((resolve, reject) => {
      ff.on('error', reject);
      ff.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`ffmpeg exited with code ${code}`));
      });
    });

    for (let i = 0; i < FRAMES; i++) {
      const t = i / FPS;
      await page.evaluate((time) => window.renderAt(time), t);
      const buf = await page.screenshot({ type: 'png' });
      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
      if (i % 30 === 0 || i === FRAMES - 1) {
        const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
        console.log(`Frame ${i + 1}/${FRAMES} (t=${t.toFixed(3)}s) - ${elapsed}s elapsed`);
      }
    }

    ff.stdin.end();
    await ffDone;
    console.log(`Finished ${MP4_PATH} in ${((Date.now() - tStart) / 1000).toFixed(1)}s`);
  }

  await browser.close();
  server.close();
  if (consoleErrors.length) {
    console.error(`Console errors encountered: ${consoleErrors.length}`);
    process.exitCode = 1;
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
