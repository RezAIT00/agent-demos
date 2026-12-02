// Drives the page the way a person would: loads, clicks for sound, scrubs, drags, pauses, then walks.
import fs from 'node:fs';
import path from 'node:path';
import { launch, startServer, ROOT } from './browser.mjs';
const out = path.join(ROOT, 'checks', 'interactive');
fs.mkdirSync(out, { recursive: true });
const { srv, url } = await startServer();
const { browser, page, logs } = await launch({ width: 1280, height: 720 });
const report = [];
const say = (s) => { report.push(s); console.log(s); };
const t0 = Date.now();
await page.goto(url + 'house.html');
await page.waitForFunction('window.__audioReady || window.__error', null, { timeout: 240000 });
say(`ready (bake + score) after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
const shot = (n) => page.screenshot({ path: path.join(out, n + '.png') });
const wait = (ms) => page.waitForTimeout(ms);
await wait(600);
say('hint before click: ' + await page.evaluate(() => getComputedStyle(document.getElementById('hint')).display + ' / ' + document.getElementById('hint').textContent));
await shot('01_loaded');
await page.mouse.click(640, 360);
await wait(1500);
say('after click: audio ' + await page.evaluate(() => JSON.stringify({ state: window.liveAudio.ctx?.state, playing: window.liveAudio.playing, hint: getComputedStyle(document.getElementById('hint')).display })));
const fps = await page.evaluate(() => new Promise((res) => { let n = 0; const s = performance.now(); const f = () => { n++; if (performance.now() - s < 3000) requestAnimationFrame(f); else res((n * 1000) / (performance.now() - s)); }; requestAnimationFrame(f); }));
say(`live frame rate (headless, 1280x720): ${fps.toFixed(0)} fps`);
const tau = () => page.evaluate(() => +window.__live.tau.toFixed(2));
const a = await tau(); await wait(1000); const b = await tau();
say(`plays: tau ${a} -> ${b}`);
await page.keyboard.press('Space'); await wait(150); const c = await tau(); await wait(700); const d = await tau();
say(`space pauses: tau ${c} -> ${d}`);
await page.mouse.wheel(0, 600); await wait(300); const e = await tau();
await page.keyboard.press('ArrowRight'); await wait(200); const f = await tau();
await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await wait(200); const g = await tau();
say(`wheel and arrows scrub: ${d} -> wheel ${e} -> right ${f} -> left x2 ${g}`);
await shot('02_scrubbed');
await page.mouse.move(640, 360); await page.mouse.down(); await page.mouse.move(900, 300, { steps: 8 }); await page.mouse.up(); await wait(250);
await shot('03_dragged_look');

// walking: put the tour somewhere, press W, then steer by setting the walker's heading
const walkFrom = async (t, name) => {
  await page.keyboard.press('KeyR');
  await page.evaluate((t) => { window.__live.tau = t; window.__live.paused = true; }, t);
  await wait(250);
  await page.keyboard.down('KeyW'); await wait(60); await page.keyboard.up('KeyW'); await wait(120);
};
const where = () => page.evaluate(() => { const w = window.walker; return { cell: w.cell.name, p: w.pos.toArray().map((v) => +v.toFixed(2)), up: w.up.toArray().map((v) => +v.toFixed(1)), active: w.active }; });
const face = (dx, dy, dz) => page.evaluate(([x, y, z]) => { const w = window.walker; const h = w.head.clone().set(x, y, z); h.sub(w.up.clone().multiplyScalar(h.dot(w.up))).normalize(); w.head.copy(h); w.pitch = 0; }, [dx, dy, dz]);
// steer toward waypoints by holding W
const walkPath = async (points, label, maxSec = 14) => {
  const cells = [];
  for (const [tx, ty, tz, expectCell] of points) {
    const start = Date.now();
    await page.keyboard.down('KeyW');
    while (Date.now() - start < maxSec * 1000) {
      const s = await page.evaluate(([x, y, z, arrive]) => {
        // once in the target room, stop steering: the waypoint is in the previous room's coordinates
        const w = window.walker; if (w.dive || (arrive && w.cell.name === arrive)) return { cell: w.cell.name, d: 9 };
        const d = w.pos.clone().set(x, y, z).sub(w.pos); d.sub(w.up.clone().multiplyScalar(d.dot(w.up)));
        const dist = d.length(); if (dist > 0.12) { w.head.copy(d.normalize()); w.pitch = 0; }
        return { cell: w.cell.name, d: dist };
      }, [tx, ty, tz, expectCell]);
      if (cells[cells.length - 1] !== s.cell) cells.push(s.cell);
      if (expectCell ? s.cell === expectCell : s.d < 0.28) break;
      await wait(40);
    }
    await page.keyboard.up('KeyW');
  }
  const w = await where();
  say(`${label}: rooms ${cells.join(' > ')}; ended at ${w.cell} ${JSON.stringify(w.p)} up ${JSON.stringify(w.up)}`);
  return w;
};

// 1. courtyard -> through the 3 m passage -> 30 m gallery -> out the far end
await walkFrom(3.0, 'patio');
say('walk start ' + JSON.stringify(await where()));
await walkPath([[-2.9, 1.55, 0.6], [-2.9, 1.55, -2.0, 'gallery']], 'passage mouth');
await shot('04_walk_gallery_entry');
await walkPath([[0, 1.55, -8], [0, 1.55, -20], [0, 1.55, -28.6], [0, 1.55, -31, 'patio']], 'gallery to far end', 20);
await shot('05_walk_out_far_end');
// 2. courtyard -> blue door -> gravity cube -> up the east wall -> ceiling door -> roof
await walkPath([[2.0, 1.55, -5.1], [5.6, 1.55, -2.0], [9, 1.55, -2.0, 'gravity']], 'to the gravity door');
await walkPath([[-2, 1.55, 0], [4.6, 1.55, 0]], 'walk into the east wall');
await shot('06_walk_gravity_turned');
await walkPath([[3.4, 7.5, 0], [3.4, 12, 0, 'roof']], 'up the wall and through the ceiling door');
await shot('07_walk_roof_gate');
// 3. up the never-ending staircase twice round
await walkFrom(25.6, 'stair');
say('stair start ' + JSON.stringify(await where()));
let joins = 0;
for (let lap = 0; lap < 2; lap++) {
  await walkPath([[2.9, 0, -3.0], [3.0, 0, -2.2], [3.0, 0, 2.9], [2.2, 0, 3.0], [-4.9, 0, 3.0], [-5.1, 0, 2.2], [-5.1, 0, -2.0], [-5.1, 0, -4.2]], `stair lap ${lap + 1}, climbing`);
  const before = await where();
  await page.keyboard.down('KeyW');
  for (let i = 0; i < 60; i++) { const w = await where(); if (w.p[0] > -3.9) break; await face(0, 0, -1); await wait(40); }
  await page.keyboard.up('KeyW');
  const after = await where();
  say(`  through the join: ${JSON.stringify(before.p)} -> ${JSON.stringify(after.p)}`);
  if (after.p[0] > -3.9) joins++;
  await walkPath([[-3.0, 0, -3.0]], '  back on the first landing');
}
say(`stair joins taken: ${joins} of 2`);
await shot('08_walk_stair');
// 4. library: out through the north window, then into the model
await walkFrom(35.0, 'library');
await walkPath([[0.1, 1.55, -2.6], [0.1, 1.55, -4.4]], 'through the arched window');
await shot('09_walk_window');
await walkPath([[0.2, 1.55, 0.6], [1.8, 1.55, -0.55, 'patio']], 'into the tabletop model', 18);
await wait(3200);
say('after the model: ' + JSON.stringify(await where()));
await shot('10_walk_after_model');
await page.keyboard.press('KeyR'); await wait(300);
say('R returns to tour: walker active = ' + (await where()).active);
const bad = logs.filter((l) => /\[error\]|pageerror/i.test(l) && !/404/.test(l)).slice(0, 8);
say('page errors: ' + (bad.length ? bad.join(' | ').slice(0, 2000) : 'none'));
fs.writeFileSync(path.join(out, 'report.txt'), report.join('\n') + '\n');
await browser.close(); srv.close();
