// Dev tool: render selected film times through window.renderAt at low cost, for composition review.
// usage: node tools/filmcheck.mjs "0,2,4" [width] [outDir]
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './browser.mjs';
import { startServer, ROOT } from './server.mjs';
import { build } from './build.mjs';

build({ quiet: true });
const times = (process.argv[2] || '0,5,10').split(',').map(Number);
const W = +(process.argv[3] || 960), H = Math.round((W * 9) / 16);
const outDir = path.join(ROOT, process.argv[4] || 'work/film');
fs.mkdirSync(outDir, { recursive: true });
const { server, base } = await startServer();
const { browser, page } = await launch({ width: W, height: H });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 900)); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + (e.stack || e.message)));
await page.goto(`${base}/castle.html?ss=1&samples=2`, { waitUntil: 'load' });
await page.waitForFunction(() => (window.__ready === true && !!window.__vm) || window.__error, null, { timeout: 240000, polling: 250 });
for (const t of times) {
  const url = await page.evaluate(async (t) => { await window.renderAt(t); return document.getElementById('view').toDataURL('image/png'); }, t);
  fs.writeFileSync(path.join(outDir, `f${String(Math.round(t * 10)).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'));
}
console.log('rendered', times.length);
if (logs.length) console.log([...new Set(logs)].slice(0, 8).join('\n'));
await browser.close();
server.close();
