// Drive the live page like a visitor and measure its frame rate at 1920x1080.
// usage: node tools/live.mjs [outDir]
import { serve, browser, watch, ROOT } from './lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = join(ROOT, process.argv[2] || '.tmp/live');
mkdirSync(out, { recursive: true });
const { server, url } = await serve(async () => {});
const ctx = await browser({ width: 1920, height: 1080 });
const page = await ctx.newPage();
const errors = [];
watch(page, (m) => { if (!/X4000|ReadPixels/.test(m)) { console.log(m.slice(0, 300)); if (/pageerror|error/i.test(m)) errors.push(m); } });
const log = [];
try {
  const t0 = Date.now();
  await page.goto(`${url}/the-strike.html`);
  await page.waitForSelector('#play', { timeout: 60000 });
  await page.waitForFunction(() => !document.getElementById('load'), null, { timeout: 60000 });
  log.push(`ready after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await page.screenshot({ path: join(out, '0-ready.png') });
  await page.click('#play');
  await page.waitForTimeout(1500);
  const fps = (seconds) => page.evaluate((s) => new Promise((res) => {
    let n = 0, worst = 0, last = performance.now();
    const start = last;
    const tick = (now) => {
      n++;
      worst = Math.max(worst, now - last);
      last = now;
      if (now - start < s * 1000) requestAnimationFrame(tick);
      else res({ fps: +(n / ((now - start) / 1000)).toFixed(1), worstMs: Math.round(worst), t: +window.live.t.toFixed(1), scale: +window.live.scale.toFixed(2), canvas: `${document.getElementById('c').width}x${document.getElementById('c').height}` });
    };
    requestAnimationFrame(tick);
  }), seconds);
  for (const at of [0, 8, 17, 24, 30, 36, 40, 44, 50, 55]) {
    await page.evaluate((a) => window.live.seek(a), at);
    await page.waitForTimeout(500);
    log.push(`film t=${at}: ${JSON.stringify(await fps(3))}`);
    if (at === 40) await page.screenshot({ path: join(out, '1-film40.png') });
  }
  await page.evaluate(() => window.live.seek(59.5));
  await page.waitForTimeout(2500);
  log.push(`after the end: mode=${await page.evaluate(() => window.live.mode)}`);
  await page.screenshot({ path: join(out, '2-explore.png') });
  // wheel in and orbit
  await page.mouse.move(960, 500);
  for (let i = 0; i < 9; i++) await page.mouse.wheel(0, -300);
  await page.mouse.down();
  await page.mouse.move(1160, 560, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(out, '3-orbit.png') });
  // plant a rod on a roof, then strike again
  for (const [x, y] of [[560, 860], [1400, 880], [800, 900], [1250, 800], [300, 900]]) {
    await page.mouse.click(x, y);
    await page.waitForTimeout(400);
    if (await page.evaluate(() => window.live.rods) > 0) { log.push(`rod planted by a click at ${x},${y}`); break; }
  }
  await page.screenshot({ path: join(out, '4-rod.png') });
  const s0 = Date.now();
  await page.keyboard.press('Space');
  log.push(`re-strike call returned after ${Date.now() - s0} ms`);
  await page.waitForTimeout(1000);
  log.push(`strike: ${JSON.stringify(await fps(4))}`);
  await page.waitForTimeout(12000);
  await page.screenshot({ path: join(out, '5-strike.png') });
  log.push(`strike later: ${JSON.stringify(await fps(3))}`);
  await page.keyboard.press('KeyT');
  await page.waitForTimeout(1500);
  log.push(`after T: mode=${await page.evaluate(() => window.live.mode)} t=${(await page.evaluate(() => window.live.t)).toFixed(1)}`);
  log.push(`errors: ${errors.length}`);
} finally {
  await ctx.close();
  server.close();
  console.log(log.join('\n'));
  writeFileSync(join(out, 'log.txt'), log.join('\n'));
}
