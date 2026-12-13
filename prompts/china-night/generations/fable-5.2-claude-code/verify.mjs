// Determinism / seam check: node verify.mjs [size]
// Renders a sequence of times out of order and compares the raw pixels:
//   renderAt(t) twice (with other frames in between) must be identical, and renderAt(12) must equal renderAt(0).
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
const root = fileURLToPath(new URL('./', import.meta.url));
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
    const times = [0, 2.2, 4.5, 7.3, 9.9, 11.9], first = times.map(grab), r = { size: cv.width };
    for (let i = times.length - 1; i >= 0; i--) r['t=' + times[i] + ' rendered twice (out of order)'] = diff(first[i], grab(times[i]));
    r['t=12 vs t=0'] = diff(grab(12), first[0]); r['t=24 vs t=0'] = diff(grab(24), first[0]); r['t=-12 vs t=0'] = diff(grab(-12), first[0]);
    r['sanity t=0 vs t=7.3 (must differ)'] = diff(first[0], first[3]);
    const f359 = grab(359 / 30), f1 = grab(1 / 30);
    r['seam step frame359→frame0'] = diff(f359, first[0]); r['normal step frame0→frame1'] = diff(first[0], f1);
    return r;
  });
  console.log(JSON.stringify(out, null, 1));
} finally { await browser.close(); server.close(); }
