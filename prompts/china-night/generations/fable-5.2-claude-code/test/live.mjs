import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
const root = fileURLToPath(new URL('../', import.meta.url));
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--no-proxy-server'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.addInitScript(() => { let n = 0; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => raf(t => { n++; window.__frames = n; cb(t); }); });
  await page.goto(pathToFileURL(root + 'china-night.html').href, { waitUntil: 'load', timeout: 120000 });
  await page.waitForTimeout(1500); const f1 = await page.evaluate(() => window.__frames || 0);
  await page.waitForTimeout(3000); const f2 = await page.evaluate(() => window.__frames || 0);
  const info = await page.evaluate(() => { const c = document.querySelector('canvas'); const r = c.getBoundingClientRect(); return { cw: c.width, ch: c.height, css: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], renderAt: typeof window.renderAt, bodyChildren: document.body.children.length, bodyText: document.body.innerText.trim().slice(0, 80) }; });
  await writeFile(root + 'test/live.png', await page.screenshot());
  console.log(JSON.stringify({ url: 'file://', framesIn3s: f2 - f1, fps: +((f2 - f1) / 3).toFixed(1), ...info, errs }));
} finally { await browser.close(); }
