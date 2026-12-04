// Captures stills/light.png, stills/dark.png, stills/transition.png in headless Edge (GPU).
const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');
const { serve } = require('./serve');

const OUT = path.join(__dirname, '..', 'stills');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const srv = await serve();
  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist',
           '--enable-gpu-rasterization', '--hide-scrollbars', '--force-color-profile=srgb'],
  });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') console.log('PAGE ERROR:', m.text()); });
  page.on('pageerror', (e) => console.log('PAGE EXCEPTION:', e.message));

  await page.goto(srv.url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__lunarium && window.__lunarium.ready && window.__lunarium.fontsReady, null, { timeout: 20000 });

  // report GPU renderer
  const gpu = await page.evaluate(() => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (!gl) return 'no webgl';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  console.log('GPU renderer:', gpu);

  await sleep(2300); // let entrance choreography finish

  const boxes = await page.evaluate(() => {
    const r = (el) => { const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height }; };
    return {
      toggle: r(document.getElementById('toggle')),
      cta: r(document.getElementById('ctaMain')),
      dial: r(document.getElementById('dial')),
    };
  });

  // --- light.png ---
  await page.evaluate(() => window.__lunarium.setTheme('light'));
  await page.mouse.move(boxes.cta.x + 40, boxes.cta.y + 26);
  await sleep(500);
  await page.screenshot({ path: path.join(OUT, 'light.png') });
  console.log('light.png captured');

  // --- transition.png (frozen mid-wave, theme flipped, orb mid-morph) ---
  await page.evaluate(() => window.__lunarium.waveEnd());
  await page.mouse.move(boxes.toggle.x, boxes.toggle.y + 60);
  await sleep(450);
  await page.evaluate(() => window.__lunarium.wave(0.5));
  await sleep(270);
  await page.screenshot({ path: path.join(OUT, 'transition.png') });
  console.log('transition.png captured');

  // --- dark.png ---
  await page.evaluate(() => { window.__lunarium.waveEnd(); window.__lunarium.setTheme('dark'); });
  await page.mouse.move(boxes.dial.x + boxes.dial.w * 0.18, boxes.dial.y - boxes.dial.h * 0.1);
  await sleep(600);
  await page.screenshot({ path: path.join(OUT, 'dark.png') });
  console.log('dark.png captured');

  await browser.close();
  srv.close();
  console.log('done');
})().catch((e) => { console.error(e); process.exit(1); });