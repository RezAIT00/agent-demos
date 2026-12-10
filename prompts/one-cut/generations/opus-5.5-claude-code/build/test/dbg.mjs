// node test/dbg.mjs "<js expression evaluated in page after ready>"
import { chromium } from 'playwright-core';
import path from 'path';
import { serve, EXE, ARGS } from '../serve.mjs';
const srv = serve(path.resolve('..'));
const browser = await chromium.launch({ executablePath: EXE, args: ARGS });
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('console', m => console.log('console.' + m.type() + ':', m.text().slice(0, 600)));
  page.on('pageerror', e => console.log('pageerror:', e.message));
  await page.goto(`http://127.0.0.1:${srv.port}/one-cut.html?render=1&scale=0.5`);
  await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 60000 });
  await page.evaluate(() => window.ready);
  const r = await page.evaluate(new Function('return (async () => {' + process.argv[2] + '})()'));
  console.log(JSON.stringify(r, null, 1).slice(0, 4000));
} finally { await browser.close(); srv.close(); }
