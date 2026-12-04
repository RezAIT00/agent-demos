// Deterministic stills: light / transition / dark, captured in real headless Edge (GPU).
import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(here, '..');
const W = +(process.env.W || 1440), H = +(process.env.H || 900), DSF = +(process.env.DSF || 2);
const OUT = process.env.OUT || path.join(rootDir, 'stills');
const TP = +(process.env.TP || 0.34);
const url = pathToFileURL(path.join(rootDir, 'index.html')).href + '?capture';
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF });
const page = await ctx.newPage();
page.on('console', (m) => console.log('[console]', m.type(), m.text()));
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__hesper && window.__hesper.ready, null, { timeout: 15000 });
await page.evaluate(() => document.fonts.ready);
const step = (n, ms = 1000 / 60) => page.evaluate(([n, ms]) => { for (let i = 0; i < n; i++) window.__hesper.step(ms); }, [n, ms]);
const shot = async (name) => { const f = path.join(OUT, name); await page.screenshot({ path: f }); console.log('saved', f); };
await page.evaluate(() => window.__hesper.start());
const info0 = await page.evaluate(() => window.__hesper.info());
console.log('info', JSON.stringify(info0));
// glide the pointer over the instrument
const p0 = { x: info0.cx + info0.R * 0.56, y: info0.cy - info0.R * 0.36 };
for (let i = 0; i < 200; i++) {
  if (i === 40) await page.mouse.move(p0.x, p0.y);
  await step(1);
}
await step(60);
await shot(process.env.LIGHT || 'light.png');
// to the toggle, click, catch mid-wave
const info = await page.evaluate(() => window.__hesper.info());
for (let i = 1; i <= 30; i++) { const t = i / 30, e = t * t * (3 - 2 * t); await page.mouse.move(p0.x + (info.toggle.x - p0.x) * e, p0.y + (info.toggle.y - p0.y) * e); await step(1); }
await step(12);
await page.mouse.click(info.toggle.x, info.toggle.y);
let p = 0;
while (p < TP) { await step(1); p = (await page.evaluate(() => window.__hesper.info())).p ?? 1; }
await shot(process.env.TRANS || 'transition.png');
await step(150);
for (let i = 1; i <= 40; i++) { const t = i / 40, e = t * t * (3 - 2 * t); await page.mouse.move(info.toggle.x + (p0.x - 30 - info.toggle.x) * e, info.toggle.y + (p0.y + 40 - info.toggle.y) * e); await step(1); }
await step(90);
await shot(process.env.DARK || 'dark.png');
await browser.close();
