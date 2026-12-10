// Drive the live page like a person would, record frame rates, save screenshots.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, serve, openEdge } from './browser.mjs';

const out = path.join(ROOT, 'test/live');
fs.mkdirSync(out, { recursive: true });
const { server, port } = await serve();
// local:false serves three.js from the CDN exactly as a visitor would get it
const { context, page, logs } = await openEdge({ profile: 'edge-profile', local: !process.argv.includes('--cdn') });
const shot = (n) => page.screenshot({ path: path.join(out, n + '.png') });
const sleep = (s) => page.waitForTimeout(s * 1000);
const fps = (s) => page.evaluate((sec) => new Promise((res) => {
  const times = [];
  const t0 = performance.now();
  const tick = (now) => { times.push(now); if (now - t0 < sec * 1000) requestAnimationFrame(tick); else {
    const d = times.slice(1).map((v, i) => v - times[i]).sort((a, b) => a - b);
    res({ fps: +(1000 * d.length / (times[times.length - 1] - times[0])).toFixed(1), p95ms: +d[Math.floor(d.length * 0.95)].toFixed(1), worstms: +d[d.length - 1].toFixed(1), scale: window.live.scale, t: +window.live.t.toFixed(1), mode: window.live.mode });
  } };
  requestAnimationFrame(tick);
}), s);
try {
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/spectrum-slices.html`, { waitUntil: 'load', timeout: 60000 });
  await sleep(0.7);
  await shot('00-loading');
  await page.waitForFunction(() => window.live && window.live.mode === 'idle', null, { timeout: 60000 });
  console.log('ready to play after', ((Date.now() - t0) / 1000).toFixed(1), 's');
  await shot('01-idle');
  await page.mouse.click(540, 675);
  await page.waitForFunction(() => window.live.mode === 'play', null, { timeout: 20000 });
  for (let i = 0; i < 8; i++) {
    console.log('film', JSON.stringify(await fps(4.2)));
    if (i === 0 || i === 3 || i === 6) await shot('02-play-' + i);
  }
  await page.keyboard.press('Space');
  await sleep(0.5);
  const a = await page.evaluate(() => window.live.t); await sleep(1.0);
  const b = await page.evaluate(() => window.live.t);
  console.log('paused holds time:', a === b, a.toFixed(2));
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.live.mode === 'explore', null, { timeout: 30000 });
  console.log('film ended into explore');
  await sleep(0.5);
  await shot('03-explore-start');
  const at = (x, y, z) => page.evaluate(([x, y, z]) => window.live.screenOf(x, y, z), [x, y, z]);
  const land = (i, v) => page.evaluate(([i, v]) => window.live.landPoint(i, v), [i, v]);
  // wheel all the way out
  for (let i = 0; i < 8; i++) { await page.mouse.move(540, 600); await page.mouse.wheel(0, 300); await sleep(0.08); }
  await sleep(0.4); await shot('04-zoomed-out');
  console.log('explore wide', JSON.stringify(await fps(3)));
  await page.mouse.move(250, 300);
  await page.mouse.down(); await page.mouse.move(290, 330, { steps: 8 }); await page.mouse.up();
  await sleep(0.3); await shot('05-orbit');
  // click the prism: back to the high view of the whole fan
  let q = await at(0, 170, 0);
  await page.mouse.click(q[0], q[1]); await sleep(2.6);
  await shot('06-home');
  for (const n of [1, 2, 3, 4, 5]) {
    await page.keyboard.press('g'); await sleep(0.5);
    const name = await page.evaluate(() => window.live.glass);
    console.log('glass', name); await shot('07-glass-' + n + '-' + name);
  }
  q = await at(0, 170, 0);
  await page.mouse.move(q[0], q[1]); await page.mouse.down(); await page.mouse.move(q[0] + 110, q[1], { steps: 20 }); await page.mouse.up();
  await sleep(0.4); console.log('prism turn deg', await page.evaluate(() => window.live.turn.toFixed(1)));
  await shot('08-prism-turned-right');
  q = await at(0, 170, 0);
  await page.mouse.move(q[0], q[1]); await page.mouse.down(); await page.mouse.move(q[0] - 190, q[1], { steps: 20 }); await page.mouse.up();
  await sleep(0.4); console.log('prism turn deg', await page.evaluate(() => window.live.turn.toFixed(1)));
  await shot('08-prism-turned-left');
  q = await at(0, 170, 0);
  await page.mouse.move(q[0], q[1]); await page.mouse.down(); await page.mouse.move(q[0] + 74, q[1], { steps: 20 }); await page.mouse.up();
  console.log('prism turn deg', await page.evaluate(() => window.live.turn.toFixed(1)));
  // click bands to fly into them, then wheel down to street level
  const names = ['red', 'orange', 'yellow', 'green', 'blue', 'indigo', 'violet'];
  for (const i of [3, 5, 1]) {
    q = await at(0, 170, 0);
    await page.mouse.click(q[0], q[1]); await sleep(2.8);
    q = await land(i, 3200);
    await page.mouse.click(q[0], q[1]); await sleep(3.6);
    await shot('09-fly-' + names[i]);
    console.log('after click', names[i], JSON.stringify(await fps(2)));
    for (let k = 0; k < 9; k++) { await page.mouse.move(540, 900); await page.mouse.wheel(0, -260); await sleep(0.1); }
    await sleep(0.4); await shot('10-street-' + names[i]);
    console.log('street', names[i], await page.evaluate(() => window.live.orbit.dist.toFixed(1)), JSON.stringify(await fps(2)));
    for (let k = 0; k < 14; k++) { await page.mouse.move(540, 700); await page.mouse.wheel(0, 300); await sleep(0.05); }
    await sleep(0.3);
  }
  await page.keyboard.press('t');
  await page.waitForFunction(() => window.live.mode === 'play', null, { timeout: 10000 });
  await sleep(1.5); console.log('replay', JSON.stringify(await fps(2)));
  await page.keyboard.press('e'); await sleep(0.8); await shot('11-explore-from-film');
  console.log('mode', await page.evaluate(() => window.live.mode));
} catch (e) {
  console.log('FAILED', e.message);
} finally {
  const bad = logs.filter((l) => !l.includes('[debug]') && !l.includes('[log]'));
  if (bad.length) console.log([...new Set(bad)].slice(0, 15).map((s) => s.slice(0, 600)).join('\n'));
  await context.close();
  server.close();
}
