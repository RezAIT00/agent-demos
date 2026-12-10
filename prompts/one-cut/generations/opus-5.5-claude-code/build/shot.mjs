// Test renders: node shot.mjs <scale> <outdir> t1 t2 ...   (wrap in gpu-turns)
import { chromium } from 'playwright-core';
import fs from 'fs'; import path from 'path';
import { serve, EXE, ARGS } from './serve.mjs';
const [scale = '1', outdir = 'test/shots', ...ts] = process.argv.slice(2);
fs.mkdirSync(outdir, { recursive: true });
const W = Math.round(1920 * +scale), H = Math.round(1080 * +scale);
const srv = serve(path.resolve('..'));
const browser = await chromium.launch({ executablePath: EXE, args: ARGS });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('console.' + m.type() + ':', m.text().slice(0, 400)); });
  page.on('pageerror', e => console.log('pageerror:', e.message));
  await page.goto(`http://127.0.0.1:${srv.port}/one-cut.html?render=1&scale=${scale}`);
  await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 60000 });
  const t0 = Date.now();
  await page.evaluate(() => window.ready);
  console.log('ready in', Date.now() - t0, 'ms; GPU:', await page.evaluate(() => window.gpuRenderer));
  for (const t of ts) {
    const a = Date.now();
    await page.evaluate(t => window.renderAt(t), +t);
    const b = Date.now();
    const f = Math.floor(+t * 24 + 1e-4);
    await page.screenshot({ path: `${outdir}/f${String(f).padStart(3, '0')}.png` });
    console.log('t', t, 'frame', f, 'render', b - a, 'ms', 'shot', Date.now() - b, 'ms');
  }
} finally { await browser.close(); srv.close(); }
