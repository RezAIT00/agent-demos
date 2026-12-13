// Determinism / seam check: node verify.mjs [size]
// Renders a sequence of times out of order and compares the raw pixels:
//   renderAt(t) twice (with other frames in between) must be identical, and renderAt(12) must equal renderAt(0).
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
const root = fileURLToPath(new URL('../', import.meta.url));
const size = +(process.argv[2] || 1080);
const server = http.createServer(async (req, res) => {
  if (req.url.startsWith('/china-night.html')) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(await readFile(root + 'china-night.html')); return; }
  res.writeHead(404).end();
});
server.listen(40000 + Math.floor(Math.random() * 9000), '127.0.0.1'); await once(server, 'listening');
const port = server.address().port;
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--no-proxy-server'] });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 1200 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error('PAGE ERROR', e.stack || e.message));
  await page.goto(`http://127.0.0.1:${port}/china-night.html?render=1&size=${size}`, { timeout: 120000, waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.renderAt === 'function', {}, { timeout: 120000 });
  const out = await page.evaluate(() => {
    const cv = document.querySelector('canvas'); const c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height;
    const g = c2.getContext('2d', { willReadFrequently: true });
    const grab = t => { window.renderAt(t); g.drawImage(cv, 0, 0); return g.getImageData(0, 0, cv.width, cv.height).data.slice(); };
    const diff = (a, b) => { let mx = 0, n = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d) { n++; if (d > mx) mx = d; } } return { maxAbs: mx, differingChannels: n }; };
    const mad = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 4) s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return +(s / (a.length / 4 * 3)).toFixed(4); };
    const F = n => grab(n / 30); const f357 = F(357), f358 = F(358), f359 = F(359), f0 = F(0), f1 = F(1), f2 = F(2), f360 = F(360);
    return { size: cv.width, 'meanAbsDiff 357→358': mad(f357, f358), '358→359': mad(f358, f359), '359→0 (seam)': mad(f359, f0), '0→1': mad(f0, f1), '1→2': mad(f1, f2), 'frame360 vs frame0': mad(f360, f0) };
  });
  console.log(JSON.stringify(out, null, 1));
} finally { await browser.close(); server.close(); }
