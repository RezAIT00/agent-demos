// Smoke test of live mode: overlay appears, click starts audio and picture, picture keeps changing.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync, mkdirSync } from 'node:fs';
import { launch, serve } from './browser.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(root, 'work', 'shots'), { recursive: true });
const { server, url } = await serve(root);
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
// count animation frames from inside the page and note which film time each one drew
await page.addInitScript(() => {
  window.__ticks = [];
  const raf = window.requestAnimationFrame.bind(window);
  // a headless shell has no vsync; hold the loop to about 30 Hz so screenshots and timers can run
  window.requestAnimationFrame = (f) => setTimeout(() => raf((ts) => { window.__ticks.push(performance.now()); f(ts); }), 33);
});
const t0 = Date.now();
await page.goto(`${url}/ten-thousand-years.html`);
await page.waitForFunction(() => window.__SCENE_READY__ || window.__SCENE_ERROR__, null, { timeout: 300000, polling: 200 });
console.log(`scene ready after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
await page.waitForFunction(() => document.querySelector('#ovmsg').textContent === 'click to begin', null, { timeout: 120000, polling: 200 });
console.log(`soundtrack ready after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
writeFileSync(join(root, 'work', 'shots', 'live_overlay.png'), await page.screenshot());
await page.mouse.click(640, 360);
await page.waitForTimeout(6000);
const a = await page.screenshot({ timeout: 120000 });
const n0 = await page.evaluate(() => window.__ticks.length);
await page.waitForTimeout(4000);
const n1 = await page.evaluate(() => window.__ticks.length);
const b = await page.screenshot({ timeout: 120000 });
writeFileSync(join(root, 'work', 'shots', 'live_playing.png'), b);
console.log(`frames drawn in 4 s: ${n1 - n0}; picture changed: ${!a.equals(b)}`);
console.log(`overlay hidden: ${await page.evaluate(() => document.querySelector('#overlay').classList.contains('hidden'))}`);
console.log(errors.length ? 'errors: ' + errors.slice(0, 5).join(' | ') : 'no page errors');
await browser.close();
server.close();
