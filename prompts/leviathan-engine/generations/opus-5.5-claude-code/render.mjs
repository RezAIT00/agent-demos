// LEVIATHAN ENGINE - offline renderer.
// Opens index.html?capture in the cached Playwright headless shell on the GPU, steps
// window.__renderFrame(i / 60) for every frame and pipes lossless PNG frames into ffmpeg.
//   node render.mjs                -> leviathan-engine.mp4 + poster.png + still_03s/12s/18s/24s.png
//   FRAMES=120 node render.mjs     -> quick partial test (writes leviathan-engine-test.mp4)
import { chromium } from 'playwright';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';

const FPS = 60, DURATION = 30;
const TOTAL = FPS * DURATION;                                    // 1800 frames
const N = process.env.FRAMES ? Math.min(TOTAL, parseInt(process.env.FRAMES, 10)) : TOTAL;
const root = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const OUT = path.join(root, N === TOTAL ? 'leviathan-engine.mp4' : 'leviathan-engine-test.mp4');
const STILLS = new Map([[3 * FPS, 'still_03s.png'], [12 * FPS, 'still_12s.png'], [18 * FPS, 'still_18s.png'], [24 * FPS, 'still_24s.png'], [Math.round(28.6 * FPS), 'poster.png']]);

// cached Chromium headless shell from %LOCALAPPDATA%\ms-playwright (newest build present)
function findShell() {
  const base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  const dirs = fs.existsSync(base) ? fs.readdirSync(base).filter(d => d.startsWith('chromium_headless_shell-')).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1])) : [];
  for (const d of dirs) {
    const exe = path.join(base, d, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
    if (fs.existsSync(exe)) return exe;
  }
  throw new Error('no cached chromium_headless_shell found in ' + base);
}

const t0 = Date.now();
const exe = findShell();
console.log('browser :', exe);
const browser = await chromium.launch({
  executablePath: exe,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--enable-unsafe-swiftshader=false'],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on('console', m => { const s = m.text(); if (!/X4713/.test(s)) console.log('[page]', s.slice(0, 400)); });
page.on('pageerror', e => console.log('[pageerror]', e.message));

// serve the pinned three@0.160.0 from the local npm copy when present (identical files to the CDN);
// otherwise the import map fetches it from cdn.jsdelivr.net
const localThree = path.join(root, 'node_modules', 'three');
if (fs.existsSync(path.join(localThree, 'build', 'three.module.js'))) {
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (route) => {
    const rel = route.request().url().split('three@0.160.0/')[1];
    const file = path.join(localThree, rel);
    if (fs.existsSync(file)) route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
    else route.continue();
  });
}

await page.goto('file:///' + path.join(root, 'index.html').split(path.sep).join('/') + '?capture');
await page.waitForFunction(() => window.__ready === true || document.getElementById('load').textContent.startsWith('ERROR'), null, { timeout: 900000 });
const ready = await page.evaluate(() => window.__ready === true);
if (!ready) { console.error('scene failed to initialise:', await page.textContent('#load')); await browser.close(); process.exit(1); }

const gpu = await page.evaluate(() => window.__gpu);
console.log('WebGL   :', gpu);
if (/swiftshader|llvmpipe|software/i.test(gpu)) { console.error('ABORT: software rasteriser detected - refusing to render'); await browser.close(); process.exit(1); }
if (!/nvidia/i.test(gpu)) console.warn('WARNING: renderer is not an NVIDIA GPU');
console.log('init    :', ((Date.now() - t0) / 1000).toFixed(1), 's');

const box = await page.$eval('canvas', c => { const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, cw: c.width, ch: c.height }; });
if (box.cw !== 1920 || box.ch !== 1080) throw new Error(`canvas is ${box.cw}x${box.ch}, expected 1920x1080`);
const cdp = await page.context().newCDPSession(page);
const clip = { x: box.x, y: box.y, width: box.w, height: box.h, scale: 1 };

const ff = spawn('ffmpeg', [
  '-y', '-hide_banner', '-loglevel', 'warning',
  '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
  '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
  '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-level:v', '4.2', '-crf', '16',
  '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  '-r', String(FPS), '-frames:v', String(N), '-movflags', '+faststart', '-an', OUT,
], { stdio: ['pipe', 'inherit', 'inherit'] });
const ffDone = new Promise((res, rej) => ff.on('close', c => c === 0 ? res() : rej(new Error('ffmpeg exited ' + c))));
const write = (buf) => new Promise((res) => { if (ff.stdin.write(buf)) res(); else ff.stdin.once('drain', res); });

const tr = Date.now();
let tRender = 0, tGrab = 0;
for (let i = 0; i < N; i++) {
  const a = Date.now();
  await page.evaluate((t) => window.__renderFrame(t), i / FPS);
  const b = Date.now();
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: false, optimizeForSpeed: true });
  const png = Buffer.from(data, 'base64');
  tRender += b - a; tGrab += Date.now() - b;
  if (STILLS.has(i)) fs.writeFileSync(path.join(root, STILLS.get(i)), png);
  await write(png);
  if ((i + 1) % 60 === 0 || i === N - 1) {
    const el = (Date.now() - tr) / 1000, eta = el / (i + 1) * (N - i - 1);
    console.log(`frame ${String(i + 1).padStart(4)}/${N}  t=${(i / FPS).toFixed(2)}s  ${(el / (i + 1) * 1000).toFixed(0)} ms/frame  (render ${(tRender / (i + 1)).toFixed(0)}, grab ${(tGrab / (i + 1)).toFixed(0)})  eta ${(eta / 60).toFixed(1)} min`);
  }
}
ff.stdin.end();
await ffDone;
await browser.close();
const total = (Date.now() - t0) / 1000;
console.log('output  :', OUT, (fs.statSync(OUT).size / 1048576).toFixed(1), 'MB');
console.log('GPU     :', gpu);
console.log('total render time:', (total / 60).toFixed(1), 'min (' + total.toFixed(0) + ' s) for', N, 'frames');
