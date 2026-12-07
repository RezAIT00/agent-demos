// Drives the live page the way a viewer would: load time, frame rate through the loop,
// wheel takeover in both directions, the return to autoplay, and Space.
//   node livecheck.mjs
import { chromium } from 'playwright-core';
import { startServer, GPU_ARGS } from './server.mjs';

const { server, base } = await startServer(() => {});
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: GPU_ARGS });
const logs = [];
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.setDefaultTimeout(240000);
  page.on('console', m => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', e => logs.push('[pageerror] ' + e.message));
  const t0 = Date.now();
  await page.goto(`${base}/ouroboros.html?debug`);
  await page.waitForFunction(() => document.getElementById('msg').textContent === 'Click to start');
  console.log(`ready after ${((Date.now() - t0) / 1000).toFixed(1)} s (in page: ${await page.evaluate(() => window.__loadMs)} ms)`);
  console.log('build steps', JSON.stringify(await page.evaluate(() => window.__buildTimes)), 'load parts', JSON.stringify(await page.evaluate(() => window.__loadParts)));
  if (process.argv[2] === 'load') throw new Error('load-only run, stopping here');
  const wait = ms => page.waitForTimeout(ms);
  const state = () => page.evaluate(() => window.__live.state());
  await page.mouse.click(960, 540);
  await wait(1500);
  console.log('after click', JSON.stringify(await state()));
  const fps = [];
  for (const t of [29.5, 0.8, 3.0, 5.0, 8.0, 11.5, 14.0, 16.5, 20.0, 22.5, 24.0, 26.5, 28.0]) {
    await page.evaluate(t => window.__live.seek(t), t);
    // count animation frames over two seconds of autoplay starting here
    const f = await page.evaluate(() => new Promise(res => {
      let n = 0, start = null, worst = 0, prev = null;
      const tick = now => {
        if (start === null) start = now; else { n++; worst = Math.max(worst, now - prev); }
        prev = now;
        if (now - start < 2000) requestAnimationFrame(tick); else res([n * 1000 / (now - start), worst]);
      };
      requestAnimationFrame(tick);
    }));
    fps.push(`t=${t}: ${f[0].toFixed(0)} fps (longest frame ${f[1].toFixed(0)} ms)`);
  }
  console.log(fps.join('\n'));
  await page.evaluate(() => window.__live.seek(10));
  const a = await state();
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -120); await wait(60); }
  await wait(900);
  const b = await state();
  console.log(`wheel up:   t ${a.t.toFixed(2)} -> ${b.t.toFixed(2)}`);
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 120); await wait(60); }
  await wait(900);
  const c = await state();
  console.log(`wheel down: t ${b.t.toFixed(2)} -> ${c.t.toFixed(2)}`);
  await wait(1200);
  const d = await state();
  await wait(4000);
  const e = await state();
  await wait(2000);
  const g = await state();
  console.log(`held ${d.t.toFixed(2)}; after the pause ${e.t.toFixed(2)}; two seconds later ${g.t.toFixed(2)} (autoplay rate ${((g.t - e.t + 30) % 30 / 2).toFixed(2)}x)`);
  await page.keyboard.press('Space');
  await wait(300);
  const p1 = await state(); await wait(1000); const p2 = await state();
  console.log(`space: paused=${p2.paused} t ${p1.t.toFixed(3)} -> ${p2.t.toFixed(3)} audio=${p2.audio}`);
  await page.keyboard.press('Space');
  await wait(1000);
  const p3 = await state();
  console.log(`space again: paused=${p3.paused} t=${p3.t.toFixed(3)} audio=${p3.audio} samples=${p3.level}`);
} catch (err) { console.log('ERROR', err.message); }
finally {
  const bad = logs.filter(l => !l.includes('GPU stall') && !l.includes('404') && !l.includes('warning X'));
  if (bad.length) console.log(bad.slice(0, 20).join('\n').slice(0, 3000));
  await browser.close(); server.close();
}
