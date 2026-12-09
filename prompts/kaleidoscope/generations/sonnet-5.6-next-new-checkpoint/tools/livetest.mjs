// Drives the live page like a person would: play, explore, mirrors, drag, wheel, dive, replay, pause.
// Also times true frame cost at 1080x1350 (each frame forced to finish with a 1 px read-back).
//   node D:/demos/_gpu/turn.mjs --name kaleidoscope -- node tools/livetest.mjs
import { launch, serve, ROOT } from './browser.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const out = path.join(ROOT, '.tmp', 'live');
fs.mkdirSync(out, { recursive: true });
for (const d of ['edge-profile-cold', 'cache-cold']) fs.rmSync(path.join(ROOT, '.tmp', d), { recursive: true, force: true });
process.env.KPROFILE = 'cold';
const vram = () => Number(String(execFileSync('nvidia-smi', ['--query-gpu=memory.used', '--format=csv,noheader,nounits'])).trim());
const report = { vramBeforeMiB: vram(), errors: [] };
const server = await serve();
const { page, close } = await launch({ viewport: { width: 1080, height: 1350 } });
page.on('pageerror', (e) => report.errors.push(String(e.message)));
page.on('console', (m) => { if (m.type() === 'error') report.errors.push(m.text()); });
const shot = (n) => page.screenshot({ path: path.join(out, n + '.png') });
const wait = (ms) => page.waitForTimeout(ms);
const state = () => page.evaluate(() => ({ mode: Live.mode, paused: Live.paused, mirrors: Live.mirrors, level: Live.level, filmT: +Live.filmT.toFixed(2), dive: Live.explore?.dive ? { ...Live.explore.dive } : null, zoom: Live.explore ? +Live.explore.zoom.toFixed(2) : null }));
const bench = () => page.evaluate(async () => {
  const gl = renderer.getContext(), px = new Uint8Array(4);
  const finish = () => { renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  const keep = [App.W, App.H];
  App.W = 1080; App.H = 1350;
  const res = {};
  if (Live.mode === 'explore') {
    for (let i = 0; i < 6; i++) { App.stepExplore(1 / 60); App.drawExplore(i); finish(); }
    const t0 = performance.now();
    for (let i = 0; i < 48; i++) { App.stepExplore(1 / 60); App.drawExplore(i); finish(); }
    res.explore = +((performance.now() - t0) / 48).toFixed(1);
  } else {
    for (const T of [0, 2, 5, 8, 10.8, 12.4, 14.4, 15.8, 18, 22, 25.9, 27.2, 28.7, 30.4, 33, 36, 39.2, 39.7]) {
      for (let i = 0; i < 6; i++) { App.renderFrame(T + i / 60, { live: true }); finish(); }
      const t0 = performance.now();
      for (let i = 6; i < 30; i++) { App.renderFrame(T + i / 60, { live: true }); finish(); }
      res[T] = +((performance.now() - t0) / 24).toFixed(1);
    }
  }
  [App.W, App.H] = keep;
  return res;
});

try {
  const t0 = Date.now();
  await page.goto(`${server.url}/kaleidoscope.html`);
  await wait(1200); await shot('00_loading');
  await page.waitForFunction(() => window.Live && Live.mode === 'ready', null, { timeout: 90000 });
  report.coldReadySeconds = (Date.now() - t0) / 1000;
  report.compileLog = await page.evaluate(() => App.compileLog);
  report.gpu = await page.evaluate(() => { const gl = renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(e.UNMASKED_RENDERER_WEBGL); });
  await shot('01_ready');
  await page.click('#play');
  await wait(2500); report.film = await state(); await shot('02_film');
  report.frameMsFilm = await bench();
  // jump near the end and let the film hand over to explore by itself
  await page.evaluate(() => { Live.startAt = Live.ctx.currentTime - 38.8; });
  await wait(2600); report.afterFilm = await state(); await shot('03_explore');
  report.frameMsExplore = (await bench()).explore;
  // free-running frame rate with the adaptive resolution
  report.rafFps = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 4000) requestAnimationFrame(f); else res({ fps: +(n / 4).toFixed(1), level: Live.level }); }; requestAnimationFrame(f); }));
  // drag in a circle to turn the tube
  await page.mouse.move(830, 600); await page.mouse.down();
  for (let i = 1; i <= 30; i++) { const a = i / 30 * 2.4; await page.mouse.move(540 + 290 * Math.cos(a), 600 + 290 * Math.sin(a)); await wait(30); }
  await page.mouse.up(); await wait(900); await shot('04_after_drag'); report.drag = await state();
  for (let i = 1; i <= 3; i++) { await page.keyboard.press('m'); await wait(1200); await shot('05_mirrors_' + i); }
  report.mirrors = await state();
  await page.keyboard.press('m'); await wait(500);
  // wheel: look further into the chamber
  await page.mouse.move(540, 600);
  for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, -240); await wait(120); }
  await wait(1600); await shot('06_wheel'); report.wheel = await state();
  // click a place piece to dive in
  const target = await page.evaluate(() => {
    let best = null;
    for (let y = 0.7; y >= -0.7; y -= 0.07) for (let x = -0.8; x <= 0.8; x += 0.07) {
      const h = App.pick(x, y);
      if (h >= 0 && App.sim.defs[h].kind === 'place') { const d = x * x + y * y; if (!best || d < best.d) best = { x, y, h, d }; }
    }
    return best;
  });
  report.pickTarget = target;
  if (target) {
    const r = await page.evaluate(() => { const b = document.getElementById('c').getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height }; });
    await page.mouse.click(r.l + (target.x + 1) / 2 * r.w, r.t + (1 - target.y) / 2 * r.h);
    await wait(900); await shot('07_dive_mid');
    await wait(1800); await shot('08_dive_in'); report.dive = await state();
    await page.keyboard.press('Escape'); await wait(1600); report.diveOut = await state();
  }
  await page.keyboard.press('t'); await wait(2000); report.replay = await state(); await shot('09_replay');
  await page.keyboard.press(' '); await wait(300); const a = await state(); await wait(900); const b = await state();
  report.pause = { paused: a.paused, held: a.filmT === b.filmT };
  await page.mouse.move(500, 1200); await wait(500); await shot('10_paused_bar');
  await page.keyboard.press(' '); await page.keyboard.press('e'); await wait(1500); report.eKey = await state(); await shot('11_e_key');
  report.vramAfterMiB = vram();
} catch (e) {
  report.errors.push(String(e.stack || e));
  await shot('zz_failed').catch(() => {});
} finally {
  await close(); server.close();
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
  console.log(JSON.stringify(report));
}
