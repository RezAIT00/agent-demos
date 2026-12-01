// Opens worlds.html straight from disk like a person would (webdriver flag hidden)
// and exercises play, Space, wheel, arrows and drag.
import { chromium } from '../node_modules/playwright-core/index.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { writeFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => { Object.defineProperty(Object.getPrototypeOf(navigator), 'webdriver', { get: () => false }); });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const t0 = Date.now();
await page.goto(pathToFileURL(join(root, 'worlds.html')).href, { waitUntil: 'commit', timeout: 300000 });
await page.waitForFunction(() => window.__ready !== undefined, null, { timeout: 300000 });
await page.evaluate(() => window.__ready);
console.log('file:// load', ((Date.now() - t0) / 1000).toFixed(1) + 's');
/* progress bar scale = t / 40 */
const T = () => page.evaluate(() => { const m = document.getElementById('bar').style.transform.match(/scaleX\(([\d.e-]+)\)/); return m ? +m[1] * 40 : 0; });
const frames = (ms) => page.evaluate((ms) => new Promise((r) => { let n = 0; const s = performance.now(); const f = () => { n++; if (performance.now() - s < ms) requestAnimationFrame(f); else r(n / ((performance.now() - s) / 1000)); }; requestAnimationFrame(f); }), ms);
const a = await T(); const fps = await frames(3000); const b = await T();
console.log('autoplay: t', a.toFixed(2), '->', b.toFixed(2), '| about', fps.toFixed(0), 'fps at 1280x720');
await page.keyboard.press('Space'); await frames(300); const c = await T(); await frames(900); const d = await T();
console.log('space pauses:', c.toFixed(2), d.toFixed(2), Math.abs(d - c) < 1e-6 ? 'OK' : 'FAIL');
await page.mouse.move(640, 360); for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 240); await frames(60); }
const e = await T(); console.log('wheel forward:', d.toFixed(2), '->', e.toFixed(2), e > d + 3 ? 'OK' : 'FAIL');
for (let i = 0; i < 3; i++) await page.mouse.wheel(0, -240); await frames(300); const f = await T();
console.log('wheel back:', e.toFixed(2), '->', f.toFixed(2), f < e ? 'OK' : 'FAIL');
for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight'); await frames(300); const g = await T();
await page.keyboard.press('ArrowLeft'); await frames(300); const h = await T();
console.log('arrows:', f.toFixed(2), '->', g.toFixed(2), '->', h.toFixed(2), g > f && h < g ? 'OK' : 'FAIL');
const shot1 = await page.screenshot();
await page.mouse.move(640, 360); await page.mouse.down(); await page.mouse.move(900, 300, { steps: 12 }); await page.mouse.up(); await frames(500);
const shot2 = await page.screenshot();
console.log('drag changes the view while paused:', Buffer.compare(shot1, shot2) !== 0 ? 'OK' : 'FAIL', '| t unchanged', Math.abs((await T()) - h) < 1e-6 ? 'OK' : 'FAIL');
writeFileSync(join(root, 'work/interactive_dragged.png'), shot2);
await page.keyboard.press('Space'); await frames(1200); console.log('space resumes:', (await T()) > h + 0.2 ? 'OK' : 'FAIL');
console.log('errors:', errors.length ? errors.slice(0, 5) : 'none');
await browser.close();
