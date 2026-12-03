// Opens the deliverable like a viewer would (no ?render=1, three.js straight from the CDN) over http and file://.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { startServer, ROOT } from './common.mjs';
const { server, port } = await startServer();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [label, url, measure] of [
  ['http', `http://127.0.0.1:${port}/army-ants.html`, true],
  ['file', pathToFileURL(path.join(ROOT, 'army-ants.html')).href, false],
]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const msgs = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') msgs.push(m.text()); });
  page.on('pageerror', e => msgs.push(String(e)));
  const t0 = Date.now();
  await page.goto(url, { timeout: 180000 }); // a cold CDN download can take a while
  await page.waitForFunction(() => window.__ready === true || window.__error, null, { timeout: 180000, polling: 250 });
  console.log(`${label}: ready in ${((Date.now() - t0) / 1000).toFixed(1)} s, error=${await page.evaluate(() => window.__error || 'none')}, canvas=${await page.evaluate(() => document.querySelector('canvas').width)}`);
  if (measure) {
    const fps = await page.evaluate(() => new Promise(done => {
      const out = []; let n = 0, mark = performance.now(), total = performance.now();
      const f = () => { n++; const now = performance.now(); if (now - mark >= 3000) { out.push(+(n / (now - mark) * 1000).toFixed(1)); n = 0; mark = now; } if (now - total < 24500) requestAnimationFrame(f); else done(out); };
      requestAnimationFrame(f);
    }));
    console.log('live fps per 3 s slice of the loop:', JSON.stringify(fps));
  }
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(ROOT, 'work', `live_${label}.png`) });
  console.log(`${label}: ${msgs.length} console errors/warnings ${msgs.slice(0, 3).join(' | ').slice(0, 600)}`);
  await page.close();
}
await browser.close(); server.close();
