// live-page benchmark at 1920x1080 (no render mode): node test/bench.mjs
import { chromium } from 'playwright-core';
import path from 'path';
import { serve, EXE, ARGS } from '../serve.mjs';
const srv = serve(path.resolve('..'));
const browser = await chromium.launch({ executablePath: EXE, args: ARGS });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('pageerror', e => console.log('pageerror:', e.message));
  page.on('console', m => { if (m.type() === 'error') console.log('console.error', m.text().slice(0, 300)); });
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${srv.port}/one-cut.html?bench=1`);
  await page.waitForFunction(() => window.ready !== undefined);
  await page.evaluate(() => window.ready);
  console.log('ready (incl. warm-up) in', Date.now() - t0, 'ms; GPU:', await page.evaluate(() => window.gpuRenderer));
  console.log('canvas', await page.evaluate(() => { const c = document.querySelector('canvas'); return [c.width, c.height]; }));
  await page.waitForFunction(() => window.benchResult, null, { timeout: 240000, polling: 500 });
  console.log(JSON.stringify(await page.evaluate(() => window.benchResult)));
  // the real player: click to play, then count rendered frames for 3 s
  await page.goto(`http://127.0.0.1:${srv.port}/one-cut.html`);
  await page.evaluate(() => window.ready);
  await page.screenshot({ path: 'test/live_ui.png' });
  await page.mouse.click(960, 540);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'test/live_3s.png' });
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test/live_step.png' });
} finally { await browser.close(); srv.close(); }
