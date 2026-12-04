// Deterministic 60 fps showcase: every frame is stepped by the page clock, screenshotted
// from real headless Edge (GPU / ANGLE D3D11) and piped losslessly into ffmpeg (H.264 High).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(here, '..');
const FPS = 60, DUR = +(process.env.DUR || 13.5), N = Math.round(FPS * DUR);
const OUT = process.env.OUT || path.join(rootDir, 'showcase.mp4');
const url = pathToFileURL(path.join(rootDir, 'index.html')).href + '?capture';
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__hesper && window.__hesper.ready, null, { timeout: 15000 });
await page.evaluate(() => document.fonts.ready);
const gpu = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl'); const e = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(e.UNMASKED_RENDERER_WEBGL); });
console.log('GPU:', gpu);
const I = await page.evaluate(() => { const i = window.__hesper.info(); const b = document.querySelector('.btn').getBoundingClientRect(); i.cta = { x: b.left + b.width * 0.62, y: b.top + b.height / 2 }; return i; });
const { cx, cy, R } = I;
// pointer choreography: [time s, x, y]
const K = [
  [2.6, 1330, cy - 0.15 * R], [3.5, cx + 0.78 * R, cy - 0.5 * R], [4.35, cx + 0.2 * R, cy - 0.86 * R], [5.05, cx - 0.62 * R, cy + 0.12 * R],
  [5.62, I.toggle.x, I.toggle.y], [6.6, I.toggle.x + 8, I.toggle.y - 6], [7.7, cx - 0.15 * R, cy + 0.62 * R], [8.55, cx + 0.72 * R, cy + 0.12 * R],
  [9.45, cx + 0.38 * R, cy - 0.7 * R], [10.6, cx + 0.86 * R, cy - 0.22 * R], [11.5, cx + 0.3 * R, cy + 0.5 * R], [12.45, I.cta.x, I.cta.y], [13.6, I.cta.x + 3, I.cta.y + 2],
];
function pointer(t) {
  if (t < K[0][0]) return null;
  let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const p0 = K[Math.max(0, i - 1)], p1 = K[i], p2 = K[i + 1], p3 = K[Math.min(K.length - 1, i + 2)];
  let u = Math.min(1, Math.max(0, (t - p1[0]) / (p2[0] - p1[0]))); u = u * u * (3 - 2 * u) * 0.55 + u * 0.45;
  const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
  return [cr(p0[1], p1[1], p2[1], p3[1]), cr(p0[2], p1[2], p2[2], p3[2])];
}
const EV = { start: 0.22, down: 5.72, up: 5.80, key: 9.72 };
const ff = spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
  '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart', '-an', OUT], { stdio: ['pipe', 'inherit', 'inherit'] });
const write = (buf) => new Promise((res) => (ff.stdin.write(buf) ? res() : ff.stdin.once('drain', res)));
const done = { start: false, down: false, up: false, key: false };
const t0 = Date.now(); let stepMax = 0, stepSum = 0;
for (let f = 0; f < N; f++) {
  const t = f / FPS;
  if (!done.start && t >= EV.start) { done.start = true; await page.evaluate(() => window.__hesper.start()); }
  const p = pointer(t); if (p) await page.mouse.move(p[0], p[1]);
  if (!done.down && t >= EV.down) { done.down = true; await page.mouse.down(); }
  if (!done.up && t >= EV.up) { done.up = true; await page.mouse.up(); }
  if (!done.key && t >= EV.key) { done.key = true; await page.keyboard.press('t'); }
  const ms = await page.evaluate((dt) => { const a = performance.now(); window.__hesper.step(dt); return performance.now() - a; }, 1000 / FPS);
  stepMax = Math.max(stepMax, ms); stepSum += ms;
  await write(await page.screenshot({ type: 'png' }));
  if (f % 60 === 0) console.log(`frame ${f}/${N}  t=${t.toFixed(2)}s  ${JSON.stringify(await page.evaluate(() => { const i = window.__hesper.info(); return { theme: i.theme, p: i.p }; }))}`);
}
ff.stdin.end();
await new Promise((r) => ff.on('close', r));
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s · page step avg ${(stepSum / N).toFixed(2)}ms max ${stepMax.toFixed(2)}ms`);
await browser.close();
