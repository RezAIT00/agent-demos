// Debug helper: run a JS snippet inside the page, then render stills.
// usage: node dbg.mjs "<js snippet using window.__dbg>" <outDir> <ss> <t1,t2,...>
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.dirname(fileURLToPath(import.meta.url));
const [snippet = '', outArg = 'shots', ssArg = '1', timesArg = '0'] = process.argv.slice(2);
const outDir = path.join(root, outArg);
const ss = parseInt(ssArg, 10);
const times = timesArg.split(',').map(Number);
fs.mkdirSync(outDir, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-gpu-vsync', '--disable-frame-rate-limit'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (!m.text().includes('404')) console.log(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => console.log(`[pageerror] ${e.message}`));
await page.goto(`http://127.0.0.1:${server.address().port}/light-park.html?capture=1&ss=${ss}`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 240000 });
if (snippet) {
  const r = await page.evaluate(`(() => { const D = window.__dbg; ${snippet} })()`);
  if (r !== undefined) console.log('snippet ->', typeof r === 'string' ? r : JSON.stringify(r));
}
for (const t of times) {
  const data = await page.evaluate((tt) => { window.renderAt(tt); return document.getElementById('c').toDataURL('image/png'); }, t);
  const file = path.join(outDir, `t${t.toFixed(2).padStart(5, '0')}.png`);
  fs.writeFileSync(file, Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'));
  console.log(`t=${t} -> ${file}`);
}
await browser.close();
server.close();
