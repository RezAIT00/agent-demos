import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const outDir = path.join(root, args[0] || 'shots');
const ss = parseInt(args[1] || '1', 10);
const times = (args[2] || '0').split(',').map(Number);
fs.mkdirSync(outDir, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.mp4': 'video/mp4' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-gpu-vsync', '--disable-frame-rate-limit'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack || ''}`));
const t0 = Date.now();
const pageFile = process.env.PAGE || 'light-park.html';
await page.goto(`http://127.0.0.1:${port}/${pageFile}?capture=1&ss=${ss}`, { waitUntil: 'load', timeout: 180000 });
try {
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 240000 });
} catch (e) {
  console.log('NOT READY');
  console.log(logs.join('\n'));
  await browser.close(); server.close(); process.exit(1);
}
console.log(`ready in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
console.log('gpu:', await page.evaluate(() => window.__gpu));
console.log('info:', JSON.stringify(await page.evaluate(() => window.__info)));
for (const t of times) {
  const s = Date.now();
  const data = await page.evaluate((tt) => { window.renderAt(tt); return document.getElementById('c').toDataURL('image/png'); }, t);
  const file = path.join(outDir, `t${t.toFixed(2).padStart(5, '0')}.png`);
  fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  console.log(`t=${t} -> ${file} (${Date.now() - s} ms)`);
}
if (logs.length) console.log(logs.slice(0, 40).join('\n'));
await browser.close();
server.close();
