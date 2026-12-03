// Determinism / seam probe: renders sequences of t and reports pixel differences between consecutive renders.
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
let port;
for (;;) { port = 40000 + Math.floor(Math.random() * 9999); if (await new Promise(r => { server.once('error', () => r(false)); server.listen(port, '127.0.0.1', () => r(true)); })) break; }
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => console.log('[pageerror]', e));
await page.goto(`http://127.0.0.1:${port}/post-asi.html?render=1&ss=${process.argv[3] || 2}${process.argv[4] ? '&' + process.argv[4] : ''}`);
await page.waitForFunction(() => window.__ready === true || window.__error, null, { timeout: 300000 });
const seq = (process.argv[2] || '0,0,3.7,0,16').split(',').map(Number);
for (const t of seq) { const r = await page.evaluate(t => { window.renderAt(t); return window.__diff(); }, t); console.log('t=' + t, JSON.stringify(r)); }
await browser.close(); server.close();
