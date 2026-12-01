// Dev tool: build, open the page on the real GPU, render still frames to work/shots/.
// usage: node tools/shot.mjs <spec.json> [--no-build]
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './browser.mjs';
import { startServer, ROOT } from './server.mjs';
import { build } from './build.mjs';

const specFile = process.argv[2];
if (!process.argv.includes('--no-build')) build({ quiet: true });
const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
const W = spec.width || 1600, H = spec.height || 900;
const outDir = path.join(ROOT, spec.outDir || 'work/shots');
fs.mkdirSync(outDir, { recursive: true });

const { server, base } = await startServer();
const { browser, page } = await launch({ width: W, height: H });
const logs = [];
page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || m.type() === 'warning' || t.startsWith('[vm]')) logs.push(`${m.type()}: ${t.slice(0, 1800)}`); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + (e.stack || e.message)));
const t0 = Date.now();
let failed = false;
try {
  await page.goto(`${base}/castle.html?dev&render${spec.quality ? '&quality=' + spec.quality : ''}`, { waitUntil: 'load' });
  await page.waitForFunction(() => (window.__ready === true && !!window.__vm) || window.__error, null, { timeout: 240000, polling: 250 });
  const err = await page.evaluate(() => window.__error || null);
  if (err) throw new Error(err);
  console.log(`ready in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  for (const s of spec.shots) {
    const t1 = Date.now();
    const res = await page.evaluate(async (s) => {
      const info = await window.__vm.still(s);
      return { url: document.getElementById('view').toDataURL('image/png'), info };
    }, Object.assign({ width: W, height: H }, s));
    fs.writeFileSync(path.join(outDir, s.name + '.png'), Buffer.from(res.url.split(',')[1], 'base64'));
    console.log(`${s.name}  ${Date.now() - t1}ms  ${JSON.stringify(res.info || {})}`);
  }
  if (spec.eval) console.log(await page.evaluate(spec.eval));
} catch (e) {
  failed = true;
  console.log('FAILED: ' + e.message);
}
if (logs.length) {
  const seen = new Map();
  for (const l of logs) seen.set(l, (seen.get(l) || 0) + 1);
  console.log('--- console ---');
  let n = 0;
  for (const [l, c] of seen) { console.log((c > 1 ? `(x${c}) ` : '') + l); if (++n > 14) break; }
}
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
