// Drive the live page like a visitor: node tools/live_test.mjs [width height]  (GPU queue).
// Reports load time, frame rate in each mode, and exercises every control.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, startServer, openBrowser, gpuName } from './common.mjs';

const W = Number(process.argv[2] || 1920), H = Number(process.argv[3] || 1080);
const out = path.join(ROOT, '.cache', 'live');
fs.mkdirSync(out, { recursive: true });
const { server, base } = await startServer();
const { context, page, logs } = await openBrowser({ width: W, height: H, profile: 'live' });
const shot = (name) => page.screenshot({ path: path.join(out, name + '.png') });
const wait = (ms) => page.waitForTimeout(ms);
const fps = (ms = 2500) => page.evaluate((span) => new Promise((resolve) => {
  const gaps = [];
  let last = 0, start = 0;
  const tick = (now) => {
    if (last) gaps.push(now - last); else start = now;
    last = now;
    if (now - start < span) requestAnimationFrame(tick);
    else {
      gaps.sort((a, b) => a - b);
      const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      resolve({ fps: +(1000 / mean).toFixed(1), p95ms: +gaps[Math.floor(gaps.length * 0.95)].toFixed(1), scale: +window.app.live.scale.toFixed(2), size: [window.app.pipeline.size?.w, window.app.pipeline.size?.h].join('x') });
    }
  };
  requestAnimationFrame(tick);
}), ms);

try {
  const t0 = Date.now();
  await page.goto(`${base}/inside-one-token.html`, { waitUntil: 'load', timeout: 120000 });
  console.log('GPU:', await gpuName(page));
  await page.evaluate(() => window.ready);
  console.log(`ready after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await wait(2500);
  await shot('00-title');

  const a0 = Date.now();
  await page.click('#play');
  await page.waitForFunction(() => window.app.live.mode === 'film' && window.app.live.t > 0.05, null, { timeout: 90000 });
  console.log(`film started ${((Date.now() - a0) / 1000).toFixed(1)} s after the click`);
  for (const t of [0.2, 6, 12.6, 18, 30.2, 43, 54.5]) {
    await page.evaluate((at) => window.app.ui.seek(at), t);
    await wait(2200);
    console.log(`film ${t}s`, JSON.stringify(await fps(2000)));
    await shot('film-' + String(t).replace('.', '_'));
  }
  await page.evaluate(() => window.app.ui.seek(59.2));
  await page.waitForFunction(() => window.app.live.mode === 'explore', null, { timeout: 20000 });
  console.log('film ends in explore mode');
  await wait(3000);
  console.log('explore (end of film)', JSON.stringify(await fps()));
  await shot('01-explore');
  await page.keyboard.press(' ');
  await wait(2500);
  console.log('idle rAF rate (view paused and settled)', JSON.stringify(await fps(1500)));
  await page.keyboard.press(' ');

  for (const key of ['1', '3', '6', '8', 'c', 'l']) {
    await page.keyboard.press(key);
    await wait(3200);
    console.log(`view ${key}`, JSON.stringify(await fps(1800)), 'GPU ms/frame at 100%:', (await page.evaluate(() => window.app.ui.bench(30, 1))).toFixed(1), 'at 75%:', (await page.evaluate(() => window.app.ui.bench(30, 0.75))).toFixed(1));
    await shot('view-' + key);
  }

  // hover: aim at the middle of the strongest beam on layer 6
  await page.keyboard.press('6');
  await wait(2600);
  const aim = await page.evaluate(() => {
    const { city, camera, canvas } = window.app;
    const rect = canvas.getBoundingClientRect();
    const list = city.beams.list.filter((b) => b.q === city.data.focus).sort((a, b) => b.w - a.w);
    for (const b of list) {
      for (const u of [0.5, 0.35, 0.65, 0.2, 0.8, 0.9, 0.1]) {
        const v = 1 - u, c = b.c;
        const p = camera.position.clone().set(0, 0, 0);
        p.x = v * v * v * c[0] + 3 * v * v * u * c[3] + 3 * v * u * u * c[6] + u * u * u * c[9];
        p.y = v * v * v * c[1] + 3 * v * v * u * c[4] + 3 * v * u * u * c[7] + u * u * u * c[10];
        p.z = v * v * v * c[2] + 3 * v * v * u * c[5] + 3 * v * u * u * c[8] + u * u * u * c[11];
        p.project(camera);
        if (Math.abs(p.x) < 0.9 && Math.abs(p.y) < 0.8 && p.z < 1) {
          const x = rect.left + (p.x * 0.5 + 0.5) * rect.width, y = rect.top + (0.5 - p.y * 0.5) * rect.height;
          if (window.app.ui.pickBeam(x, y)) return { x, y, w: b.w, l: b.l, h: b.h };
        }
      }
    }
    return null;
  });
  console.log('hover aim', JSON.stringify(aim));
  if (aim) {
    await page.mouse.move(aim.x - 3, aim.y);
    await page.mouse.move(aim.x, aim.y);
    await wait(900);
    console.log('tooltip:', (await page.evaluate(() => document.getElementById('tip').hidden ? '(hidden)' : document.getElementById('tip').innerText)).replace(/\n/g, ' | '));
    await shot('02-hover');
  }

  // wheel zoom toward the cursor
  await page.mouse.move(W * 0.55, H * 0.55);
  const before = await page.evaluate(() => window.app.camera.position.toArray().map(Math.round));
  for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, -260); await wait(120); }
  await wait(1500);
  console.log('zoom from', before, 'to', await page.evaluate(() => window.app.camera.position.toArray().map(Math.round)));
  await shot('03-zoomed');

  // click a neuron tower
  await page.keyboard.press('2');
  await wait(2600);
  const neuron = await page.evaluate(() => {
    const { city, camera, canvas } = window.app;
    const l = 1;
    // stand in the forest, in front of its brightest tower
    let best = null;
    for (const it of city.neurons ?? []) if (it.l === l && (!best || it.a > best.a)) best = it;
    return { has: !!city.neurons, keys: Object.keys(city).filter((k) => /neuron|forest/i.test(k)), best };
  });
  console.log('neuron lookup', JSON.stringify(neuron).slice(0, 300));
  const f = await page.evaluate(() => ({ x: window.app.city.focusTower.x, z: window.app.city.focusTower.z }));
  await page.evaluate((p) => {
    const { camera } = window.app;
    window.app.ui.flyTo(camera.position.clone().set(p.x + 100, 120 + 160 + 108 + 34, p.z + 20), camera.position.clone().set(p.x + 30, 120 + 160 + 108 + 8, p.z), 1);
  }, f);
  await wait(2200);
  console.log('neuron forest', JSON.stringify(await fps(1500)));
  let card = '(hidden)';
  for (const [fx, fy] of [[0.5, 0.62], [0.44, 0.66], [0.58, 0.6], [0.36, 0.58], [0.64, 0.7], [0.5, 0.75], [0.3, 0.7], [0.72, 0.64], [0.5, 0.52]]) {
    await page.mouse.click(W * fx, H * fy);
    await wait(250);
    card = await page.evaluate(() => document.getElementById('card').hidden ? '(hidden)' : document.getElementById('card').innerText);
    if (card !== '(hidden)') break;
  }
  console.log('neuron card:', card.replace(/\n/g, ' | ').slice(0, 500));
  await shot('04-neuron');

  // type a sentence
  await page.fill('#text', 'The little dog ran into the garden and found a');
  const s0 = Date.now();
  await page.press('#text', 'Enter');
  await page.waitForFunction(() => window.app.lastRebuild !== undefined, null, { timeout: 30000 });
  console.log(`rebuild: ${(await page.evaluate(() => window.app.lastRebuild)).toFixed(2)} s in page, ${((Date.now() - s0) / 1000).toFixed(2)} s round trip`);
  await wait(2800);
  console.log('answer:', (await page.innerText('#answer')).replace(/\n/g, ' | '));
  console.log('typed city', JSON.stringify(await fps()));
  await shot('05-typed');
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => { window.app.lastRebuild = undefined; });
    await page.keyboard.press('g');
    await page.waitForFunction(() => window.app.lastRebuild !== undefined, null, { timeout: 30000 });
    console.log('G:', (await page.innerText('#answer')).replace(/\n/g, ' | ').slice(0, 240));
    await wait(600);
  }
  await wait(2000);
  await shot('06-generated');

  // long sentence: the avenue grows
  await page.fill('#text', 'Once upon a time there was a little girl named Lily. She loved to play in the park with her friends. One day she found a small red box under a tree. Inside the box was a tiny key. She did not know what it opened, so she asked her mother. Her mother smiled and said that every key has a door.');
  await page.evaluate(() => { window.app.lastRebuild = undefined; });
  await page.press('#text', 'Enter');
  await page.waitForFunction(() => window.app.lastRebuild !== undefined, null, { timeout: 30000 });
  console.log(`long rebuild: ${(await page.evaluate(() => window.app.lastRebuild)).toFixed(2)} s`);
  await wait(3200);
  console.log('long city', JSON.stringify(await fps()));
  await shot('07-long');

  await page.keyboard.press('f');
  await page.keyboard.down('w'); await wait(1200); await page.keyboard.up('w');
  console.log('fly', JSON.stringify(await fps(1200)));
  await page.keyboard.press('f');
  await page.keyboard.press(' ');
  await wait(2500);
  await shot('08-paused');

  await page.keyboard.press('t');
  await page.waitForFunction(() => window.app.live.mode === 'film' && window.app.live.t > 0.5, null, { timeout: 30000 });
  console.log('replay ok, tokens', await page.evaluate(() => window.app.city.data.n));
  await page.keyboard.press('e');
  await wait(1500);
  console.log('E during film ->', await page.evaluate(() => window.app.live.mode));
  await shot('09-skip');
} catch (e) {
  console.log('FAILED', e.message.slice(0, 2000));
  process.exitCode = 1;
} finally {
  fs.writeFileSync(path.join(out, 'console.log'), logs.join('\n'));
  await context.close();
  server.close();
}
