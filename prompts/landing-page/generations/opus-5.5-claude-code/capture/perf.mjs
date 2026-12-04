import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const url = pathToFileURL(path.join(here, '..', 'index.html')).href;
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [w, h, d] of [[1280, 720, 1.5], [1440, 900, 2]]) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d })).newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(3800);
  const res = await page.evaluate(async () => {
    const info = window.__hesper.info();
    const ts = []; let run = true;
    const f = (t) => { ts.push(t); if (run) requestAnimationFrame(f); }; requestAnimationFrame(f);
    // cursor sweep + a full transition while measuring
    const t0 = performance.now();
    await new Promise((r) => { const iv = setInterval(() => { const k = (performance.now() - t0) / 1000; window.dispatchEvent(new PointerEvent('pointermove', { clientX: info.cx + Math.cos(k * 2) * info.R, clientY: info.cy + Math.sin(k * 2) * info.R, pointerType: 'mouse' })); if (k > 3) { clearInterval(iv); r(); } }, 16); setTimeout(() => window.__hesper.toggle(), 600); });
    run = false;
    const dt = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b);
    return { frames: dt.length, avg: (dt.reduce((a, b) => a + b, 0) / dt.length).toFixed(2), p50: dt[dt.length >> 1].toFixed(2), p95: dt[Math.floor(dt.length * 0.95)].toFixed(2), max: dt[dt.length - 1].toFixed(2) };
  });
  console.log(w + 'x' + h + '@' + d, JSON.stringify(res));
}
await browser.close();
