// Determinism, loop-seam and live-mode checks. Usage: node check.mjs
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';
import { open, grab, ROOT } from './browser.mjs';

const md5 = (b) => createHash('md5').update(b).digest('hex');
const { browser, page } = await open({ quiet: true });

// 1) same t gives the same pixels, whatever was rendered in between
const order = [3.3, 11.1, 3.3, 0, 7.7, 11.1, 16, 3.3];
const seen = new Map();
let bad = 0;
for (const t of order) {
  const h = md5(await grab(page, t));
  if (seen.has(t) && seen.get(t) !== h) { bad++; console.log('MISMATCH at t=', t); }
  seen.set(t, h);
}
console.log('determinism:', bad === 0 ? 'PASS' : `FAIL (${bad})`);
console.log('t=16 identical to t=0:', seen.get(16) === seen.get(0) ? 'PASS' : 'FAIL');

// 2) a fresh page gives the same image as the first one
const second = await browser.newPage();
await second.goto(pathToFileURL(join(ROOT, 'post-asi.html')).href + '?render=1', { waitUntil: 'load' });
await second.waitForFunction('window.__ready === true', { timeout: 120000 });
console.log('fresh page identical:', md5(await grab(second, 3.3)) === seen.get(3.3) ? 'PASS' : 'FAIL');
await second.close();

// 3) live mode (no ?render) runs, animates and logs no errors
const live = await browser.newPage();
await live.setViewport({ width: 1600, height: 900 });
const errors = [];
live.on('pageerror', (e) => errors.push(e.message));
live.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await live.goto(pathToFileURL(join(ROOT, 'post-asi.html')).href, { waitUntil: 'load' });
await live.waitForFunction('window.__ready === true || window.__error', { timeout: 120000 });
const fps = await live.evaluate(() => new Promise((res) => {
  let n = 0; const t0 = performance.now();
  const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res((n * 1000) / (performance.now() - t0)); };
  requestAnimationFrame(f);
}));
const a = await live.screenshot();
await new Promise((r) => setTimeout(r, 700));
const b = await live.screenshot();
writeFileSync(join(ROOT, 'work', 'live.png'), b);
console.log('live mode errors:', errors.length ? errors.slice(0, 5) : 'none');
console.log('live mode animates:', md5(a) !== md5(b) ? 'PASS' : 'FAIL', `~${fps.toFixed(0)} fps`);
await browser.close();
