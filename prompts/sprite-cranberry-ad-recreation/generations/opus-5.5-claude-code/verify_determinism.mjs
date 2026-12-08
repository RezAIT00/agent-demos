// Determinism check: renders the same t after different histories (final quality, motion blur on) and compares pixels.
// Usage: node verify_determinism.mjs
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.m4a': 'audio/mp4' };
const server = http.createServer((req, res) => {
  const f = path.join(DIR, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
let exe;
if (fs.existsSync(base)) for (const d of fs.readdirSync(base).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const e = path.join(base, d, 'chrome-win', 'chrome.exe'); if (fs.existsSync(e)) { exe = e; break; } }
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-gpu-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => { console.error('page error:', e.message); process.exit(1); });
await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.170\.0\/(.*)$/, (route) => {
  const rel = route.request().url().match(/three@0\.170\.0\/(.*)$/)[1];
  const f = path.join(DIR, 'node_modules', 'three', rel);
  if (fs.existsSync(f)) route.fulfill({ path: f, contentType: 'text/javascript' }); else route.continue();
});
await page.goto(`http://127.0.0.1:${port}/index.html?final=1`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 900000 });
const res = await page.evaluate(() => {
  const c = document.getElementById('c');
  const grab = () => { const k = document.createElement('canvas'); k.width = c.width; k.height = c.height; const x = k.getContext('2d'); x.drawImage(c, 0, 0); return x.getImageData(0, 0, k.width, k.height).data; };
  const out = [];
  for (const t of [1.25, 4.5, 7.875, 13.6, 16.4, 18.6, 20.5, 22.0, 25.2, 27.5, 29.0]) {
    window.renderAt(t); const a = grab();
    // different history: a far-away shot, then a neighbouring time, then t again
    window.renderAt(t + 3.3 > 29.9 ? t - 5 : t + 3.3); window.renderAt(t - 0.01); window.renderAt(t); const b = grab();
    let n = 0, mx = 0;
    for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); if (d) { n++; mx = Math.max(mx, d); } }
    out.push({ t, diffPixels: n, maxDiff: mx });
  }
  return out;
});
console.log(JSON.stringify(res));
const exact = res.filter((r) => r.diffPixels === 0).length;
const worst = res.reduce((m, r) => Math.max(m, r.maxDiff), 0), worstN = res.reduce((m, r) => Math.max(m, r.diffPixels), 0);
console.log(`${exact}/${res.length} frames bit-identical across histories; worst case ${worstN} of 2073600 pixels differ, by at most ${worst}/255`);
await browser.close(); server.close();
