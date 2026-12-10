// live page test: ready time, real-time fps through the film (dynamic resolution), explore controls, screenshots
import fs from 'node:fs';
import path from 'node:path';
import { startServer, openPage, root } from './harness.mjs';
const out = path.join(root, 'shots'); fs.mkdirSync(out, { recursive: true });
const tag = process.argv[2] || 'live';
const { server, port } = await startServer();
const t0 = Date.now();
const { page, close } = await openPage(port, '', { width: 1080, height: 1350 });
try {
  await page.evaluate(() => { window.__frames = 0; (function c() { window.__frames++; requestAnimationFrame(c); })(); });
  await page.evaluate(() => window.ready);
  const readyS = (Date.now() - t0) / 1000;
  console.log('ready after', readyS.toFixed(1), 's; gpu', await page.evaluate(() => window.gpuName));
  await page.screenshot({ path: path.join(out, tag + '_idle.png') });
  const sample = async (label, secs, shotAt = []) => {
    const rows = [];
    for (let i = 0; i < secs; i++) {
      const a = await page.evaluate(() => ({ f: window.__frames, w: performance.now() }));
      await page.waitForTimeout(1000);
      const b = await page.evaluate(() => ({ f: window.__frames, w: performance.now(), t: window.__live.t, m: window.__live.mode, s: window.__live.scale, u: window.__live.ex.u, ac: window.__live.audio ? window.__live.audio.ctx.currentTime : -1, st: window.__live.audio ? window.__live.audio.ctx.state : '-' }));
      rows.push(`${label} t=${b.t.toFixed(1)} mode=${b.m} scale=${b.s} u=${b.u.toFixed(2)} fps=${((b.f - a.f) * 1000 / (b.w - a.w)).toFixed(1)} audio=${b.ac.toFixed(1)}/${b.st}`);
      if (shotAt.includes(i)) await page.screenshot({ path: path.join(out, `${tag}_${label}${i}.png`) });
    }
    console.log(rows.join('\n'));
  };
  // click the play icon
  const box = await page.locator('#play').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await sample('film', Number(process.argv[3] || 40), [2, 8, 12, 20, 27, 33, 36]);
  // after the film: explore mode
  console.log('mode after film:', await page.evaluate(() => window.__live.mode));
  await page.keyboard.press('e'); await page.waitForTimeout(300);
  console.log('mode after E:', await page.evaluate(() => window.__live.mode));
  await page.keyboard.press('t'); await page.waitForTimeout(500);
  console.log('mode after T:', await page.evaluate(() => window.__live.mode), 't', await page.evaluate(() => window.__live.t));
  await page.keyboard.press('e'); await page.waitForTimeout(500);
  // wheel zoom out and in through the scales
  const c = await page.locator('#c').boundingBox(); const cx = c.x + c.width / 2, cy = c.y + c.height / 2;
  await page.mouse.move(cx, cy);
  for (let k = 0; k < 14; k++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(250); if (k % 3 === 0) await page.screenshot({ path: path.join(out, `${tag}_wheelout${k}.png`) }); }
  await sample('zoomout', 6, [1, 3, 5]);
  console.log('explore u', await page.evaluate(() => window.__live.ex.u));
  for (let k = 0; k < 18; k++) { await page.mouse.wheel(0, -100); await page.waitForTimeout(250); if (k % 4 === 0) await page.screenshot({ path: path.join(out, `${tag}_wheelin${k}.png`) }); }
  await sample('zoomin', 5, [2]);
  console.log('explore u', await page.evaluate(() => window.__live.ex.u), 'close', await page.evaluate(() => window.__live.ex.close));
  // drag orbit
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 200, cy + 60, { steps: 12 }); await page.mouse.up(); await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(out, `${tag}_orbit.png`) });
  // click a ship
  await page.mouse.click(cx + 20, cy - 40); await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(out, `${tag}_clickship.png`) });
  // finger
  await page.keyboard.press('f'); await page.waitForTimeout(3500);
  await page.screenshot({ path: path.join(out, `${tag}_finger.png`) });
  await page.keyboard.press(' '); await page.waitForTimeout(500);
  console.log('paused', await page.evaluate(() => window.__live.paused));
  await page.keyboard.press(' ');
  console.log('done in', ((Date.now() - t0) / 1000).toFixed(0), 's');
} finally { await close(); server.close(); }
