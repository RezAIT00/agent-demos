// Does the page work when it is simply double-clicked (file://), and does a click
// start the film with sound?   node filetest.js
const path = require('path');
const { chromium } = require('playwright-core');
const { CHROME, ROOT } = require('./lib');

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--use-gl=angle'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  const t0 = Date.now();
  await page.goto('file:///' + path.join(ROOT, 'music-box-city.html').replace(/\\/g, '/'), { timeout: 240000, waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 240000 });
  await page.evaluate(() => window.ready);
  console.log('file:// ready ms', Date.now() - t0);
  await page.mouse.click(960, 540);
  await page.waitForTimeout(4000);
  console.log(await page.evaluate(() => JSON.stringify({ mode: window.__mbc.live.mode, filmT: +(window.__mbc.live.filmT || 0).toFixed(2) })));
  console.log('page errors', errors.length, errors.slice(0, 2));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
