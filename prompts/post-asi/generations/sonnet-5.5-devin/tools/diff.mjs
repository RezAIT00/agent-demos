import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root = path.resolve('.');
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => console.log('[pageerror]', (e.stack || e.message).slice(0, 600)));
await page.route('https://cdn.jsdelivr.net/npm/three@0.187.0/**', route => { const rel = route.request().url().split('three@0.187.0/')[1].split('?')[0]; const f = path.join(root, 'node_modules/three', rel); fs.existsSync(f) ? route.fulfill({ body: fs.readFileSync(f), contentType: 'text/javascript' }) : route.abort(); });
await page.goto(pathToFileURL(path.join(root, 'post-asi.html')).href + '?render=1&ss=' + (process.argv[2] || '1'));
await page.waitForFunction(() => window.__ready === true, null, { timeout: 200000 });
const r = await page.evaluate(async () => {
  const cv = document.querySelector('canvas');
  const grab = t => { window.renderAt(t); const c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height; const x = c2.getContext('2d'); x.drawImage(cv, 0, 0); return x.getImageData(0, 0, cv.width, cv.height).data; };
  const a = grab(0), b = grab(16), c = grab(0), d = grab(0);
  const diff = (p, q) => { let n = 0, mx = 0, sum = 0; for (let i = 0; i < p.length; i += 4) { const dd = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])); if (dd > 0) { n++; sum += dd; if (dd > mx) mx = dd; } } return { n, mx, avg: n ? sum / n : 0 }; };
  // locate region of max difference between a and c
  let minx = 1e9, maxx = 0, miny = 1e9, maxy = 0;
  for (let i = 0; i < a.length; i += 4) { if (Math.abs(a[i] - c[i]) > 8) { const p = i / 4, x = p % cv.width, y = (p / cv.width) | 0; minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); } }
  const gw = 16, gh = 9, grid = Array.from({ length: gh }, () => Array(gw).fill(0));
  for (let i = 0; i < a.length; i += 4) { if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 6) { const p = i / 4, x = p % cv.width, y = (p / cv.width) | 0; grid[Math.floor(y / cv.height * gh)][Math.floor(x / cv.width * gw)]++; } }
  return { grid: grid.map(r => r.join(' ')).join(' | '), a_c: diff(a, c), c_d: diff(c, d), a_b: diff(a, b), c_b: diff(c, b), box: [minx, miny, maxx, maxy] };
});
console.log(JSON.stringify(r));
await browser.close();
