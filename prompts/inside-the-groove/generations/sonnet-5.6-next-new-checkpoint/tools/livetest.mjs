// Drive the live page like a person would, from a file:// URL, on the real GPU:
// load, click to play, explore, zoom, stop/start the turntable, scratch, replay.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { ROOT } from './lib.mjs';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const shots = path.join(ROOT, '.tmp', 'shots');
fs.mkdirSync(shots, { recursive: true });
const context = await chromium.launchPersistentContext(path.join(ROOT, '.tmp', 'edge-profile'), {
  executablePath: EDGE, headless: true, viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1,
  args: ['--use-angle=d3d11', '--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const errors = [];
try {
  const page = context.pages()[0] || (await context.newPage());
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/X3595|X4000/.test(m.text()))) errors.push(m.text().slice(0, 600)); });
  page.on('pageerror', (e) => errors.push('pageerror ' + String(e).slice(0, 900)));
  const t0 = Date.now();
  await page.goto(pathToFileURL(path.join(ROOT, 'inside-the-groove.html')).href);
  await page.waitForFunction(() => window.liveReady === true, null, { timeout: 90000 });
  console.log('ready after', ((Date.now() - t0) / 1000).toFixed(1), 's');
  const shot = async (name) => { await page.screenshot({ path: path.join(shots, `live_${name}.png`) }); };
  const state = () => page.evaluate(() => { const c = window.liveControls; return { mode: c.mode(), N: c.samples(), ms: +c.ms().toFixed(1), frames: c.frames(), filmT: +c.filmTime().toFixed(2), dist: Math.round(c.ex.dist), g: +(c.ex.theta / 3.4906585 - 1.8049).toFixed(2) }; });
  const fps = async (label, sec = 2) => {
    const a = await state(); await page.waitForTimeout(sec * 1000); const b = await state();
    console.log(label.padEnd(26), 'fps', ((b.frames - a.frames) / sec).toFixed(1), JSON.stringify(b));
  };
  const listen = () => page.evaluate(async () => {
    const a = window.liveControls.audio();
    if (!a) return 'no audio';
    if (!window.an) { window.an = a.ctx.createAnalyser(); window.an.fftSize = 32768; a.explore.connect(window.an); }
    await new Promise((r) => setTimeout(r, 700));
    const x = new Float32Array(window.an.fftSize); window.an.getFloatTimeDomainData(x);
    let s = 0, p = 0; for (const v of x) { s += v * v; p = Math.max(p, Math.abs(v)); }
    return `ctx ${a.ctx.state}  decoder ${a.node ? a.node.kind : 'none'}  rms ${(10 * Math.log10(s / x.length + 1e-12)).toFixed(1)} dB  peak ${p.toFixed(3)}`;
  });
  await shot('0_ready');
  await page.mouse.click(960, 540);
  // frames shown in every second of the film's playback
  await page.evaluate(() => {
    window.fpsLog = [];
    let n = window.liveControls.frames(), t = performance.now();
    window.fpsTimer = setInterval(() => {
      const c = window.liveControls, m = c.frames(), now = performance.now();
      if (c.mode() === 'film' && c.filmTime() > 1 && c.filmTime() < 59.5) window.fpsLog.push([+c.filmTime().toFixed(1), +(((m - n) * 1000) / (now - t)).toFixed(1)]);
      n = m; t = now;
    }, 1000);
  });
  await page.waitForTimeout(1500);
  await fps('film 1.5 s');
  await shot('1_film');
  await page.waitForTimeout(8000);
  await fps('film 12 s');
  await page.waitForTimeout(20000);
  await fps('film 34 s');
  await shot('2_needle');
  await page.waitForTimeout(8000);
  await fps('film 44 s (ramp)');
  await shot('3_ramp');
  await page.waitForFunction(() => window.liveControls.mode() === 'explore', null, { timeout: 60000 });
  const log = await page.evaluate(() => { clearInterval(window.fpsTimer); return window.fpsLog; });
  const rates = log.map((e) => e[1]).sort((a, b) => a - b);
  const worst = log.reduce((a, b) => (b[1] < a[1] ? b : a));
  console.log(`whole film: ${rates.length} one-second windows, median ${rates[rates.length >> 1]} fps, 5th percentile ${rates[Math.floor(rates.length * 0.05)]}, slowest ${worst[1]} fps at ${worst[0]} s, below 40 fps: ${rates.filter((r) => r < 40).length}`);
  await page.waitForTimeout(1200);
  await fps('explore, room');
  await shot('4_explore_room');
  console.log('  audio (record playing):', await listen());
  await page.keyboard.press('Space');
  await page.waitForTimeout(450);
  console.log('  audio (spinning down):', await listen());
  await page.waitForTimeout(2500);
  console.log('  audio (stopped):', await listen());
  await page.keyboard.press('Space');
  await page.waitForTimeout(1500);
  // scratch: circle the hand on the record
  const centre = await page.evaluate(() => ({ x: 960, y: 540 }));
  await page.mouse.move(centre.x - 60, centre.y - 40);
  await page.mouse.down();
  const probe = [];
  for (let i = 0; i < 60; i++) {
    const a = Math.PI + Math.sin(i / 4) * 0.9;
    await page.mouse.move(centre.x + Math.cos(a) * 80, centre.y + Math.sin(a) * 40 - 20);
    await page.waitForTimeout(30);
    if (i === 20) probe.push(listen());
  }
  await shot('5_scratch');
  await page.mouse.up();
  console.log('  audio (scratching):', await probe[0]);
  // zoom in toward the needle, all the way to the street
  await page.mouse.move(1180, 640);
  for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, -240); await page.waitForTimeout(60); }
  await page.waitForTimeout(800);
  await fps('explore, turntable zoom');
  await shot('6_zoom_mid');
  for (let i = 0; i < 16; i++) { await page.mouse.wheel(0, -240); await page.waitForTimeout(60); }
  await page.waitForTimeout(800);
  await shot('7_zoom_city');
  await page.evaluate(() => { const s = document.getElementById('ts'); s.value = 1000; s.dispatchEvent(new Event('input')); });
  for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, -240); await page.waitForTimeout(60); }
  await page.waitForTimeout(1200);
  await fps('explore, street 10000x');
  await shot('8_zoom_street');
  console.log('  audio (city, slow motion):', await listen());
  await page.mouse.move(900, 600); await page.mouse.down(); await page.mouse.move(600, 580, { steps: 12 }); await page.mouse.up();
  await page.waitForTimeout(800);
  await shot('9_orbit');
  await page.keyboard.press('KeyT');
  await page.waitForTimeout(2500);
  await fps('replay');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(1500);
  await shot('10_E_during_film');
  console.log('errors:', errors.length ? errors.slice(0, 8) : 'none');
} catch (e) {
  console.log('FAILED', String(e).slice(0, 1500));
  console.log('errors:', errors.slice(0, 8));
  process.exitCode = 1;
} finally {
  await context.close();
}
