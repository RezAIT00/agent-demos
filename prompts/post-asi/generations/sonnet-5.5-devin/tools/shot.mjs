// usage: node tools/shot.mjs out_prefix "t1,t2,..." "query" [timeoutSec]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [prefix, times = '0', query = '', tmo = '240'] = process.argv.slice(2);
const root = path.resolve('.');
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-gpu-vsync', '--disable-background-timer-throttling']
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('console', m => { const t = m.text(); if (!/GPU stall|Automatic fallback/.test(t)) console.log('[page]', m.type(), t.slice(0, 400)); });
page.on('pageerror', e => console.log('[pageerror]', (e.stack||e.message).slice(0, 900)));
await page.route('https://cdn.jsdelivr.net/npm/three@0.187.0/**', route => {
  const rel = route.request().url().split('three@0.187.0/')[1].split('?')[0];
  const f = path.join(root, 'node_modules/three', rel);
  if (fs.existsSync(f)) route.fulfill({ body: fs.readFileSync(f), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
  else route.abort();
});
const url = pathToFileURL(path.join(root, 'post-asi.html')).href + '?render=1' + (query ? '&' + query : '');
const t0 = Date.now();
await page.goto(url);
await page.waitForFunction(() => window.__ready === true, null, { timeout: Number(tmo) * 1000 });
console.log('ready in', ((Date.now() - t0) / 1000).toFixed(1), 's');
const info = await page.evaluate(() => window.__info || '');
if (info) console.log(info);
for (const ts of times.split(',')) {
  const t = Number(ts);
  const t1 = Date.now();
  const data = await page.evaluate(t => { window.renderAt(t); return document.querySelector('canvas').toDataURL('image/png'); }, t);
  const file = `${prefix}_${ts.replace('.', 'p')}.png`;
  fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  console.log('wrote', file, ((Date.now() - t1) / 1000).toFixed(2) + 's');
}
await browser.close();
