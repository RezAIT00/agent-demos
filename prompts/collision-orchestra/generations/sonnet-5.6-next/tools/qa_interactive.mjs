// Drives the page as a person would: opened normally, real mouse and keyboard input.
import fs from 'node:fs';
import path from 'node:path';
import { launch, ROOT } from './browser.mjs';

const app = await launch({ query: '', viewport: { width: 1280, height: 720 }, quiet: true });
const { page } = app;
const out = { loadMs: app.loadMs };
const shot = (n) => page.screenshot({ path: path.join(ROOT, 'qa', `live_${n}.png`) });
const ui = () => page.evaluate(() => ({ hintShown: getComputedStyle(document.getElementById('hint')).display !== 'none' && Number(getComputedStyle(document.getElementById('hint')).opacity) > 0.5, loaderShown: getComputedStyle(document.getElementById('load')).display !== 'none', audio: window.orchestra.live?.audio.ctx?.state ?? 'not created', clock: window.orchestra.live?.clock(), extra: window.orchestra.stage.extraBalls.length }));
await page.waitForTimeout(1500);
out.opened = await ui();
await shot('1_opened');

// instrument click: project a drumhead into the live view and click on it with the mouse
await page.waitForTimeout(8500);
const target = await page.evaluate(() => {
  const { stage, elements } = window.orchestra;
  const el = elements.find((e) => e.key === 'tom:F2');
  const p = el.strike(0, 0, 0).P;
  const v = stage.camera.position.clone().set(p[0], p[1], p[2]).project(stage.camera);
  const r = document.getElementById('view').getBoundingClientRect();
  return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
});
await page.mouse.click(target.x, target.y);
await page.waitForTimeout(250);
out.afterClick = await ui();
await page.waitForTimeout(900);
await shot('2_fired');

// is sound actually leaving the graph? tap the live master bus with an analyser
out.liveLevel = await page.evaluate(async () => {
  const a = window.orchestra.live.audio;
  const an = a.ctx.createAnalyser(); an.fftSize = 2048; a.master.connect(an);
  let peak = 0;
  const buf = new Float32Array(2048);
  for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 50)); an.getFloatTimeDomainData(buf); for (const x of buf) peak = Math.max(peak, Math.abs(x)); }
  return { peak: +peak.toFixed(3), scheduledVoices: a.active.length, rollingBeds: (a.bedNodes || []).length };
});

// frame rate of the live loop
out.fps = await page.evaluate(() => new Promise((resolve) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else resolve(+(n / 3).toFixed(1)); }; requestAnimationFrame(f); }));

// drag to orbit, wheel to zoom
const camNow = () => page.evaluate(() => window.orchestra.stage.camera.position.toArray().map((v) => +v.toFixed(2)));
await page.mouse.move(640, 300); await page.mouse.down(); await page.mouse.move(900, 340, { steps: 12 }); await page.mouse.up();
await page.waitForTimeout(300);
const orbitA = await camNow();
await page.waitForTimeout(900);
const orbitB = await camNow();
out.orbitHoldsStill = JSON.stringify(orbitA) === JSON.stringify(orbitB);
await shot('3_orbit');
await page.mouse.wheel(0, 520);
await page.waitForTimeout(400);
const zoomed = await camNow();
out.zoomChangedCamera = JSON.stringify(zoomed) !== JSON.stringify(orbitB);
await shot('4_zoomed');

// R restarts the performance and hands the camera back to the film
await page.keyboard.press('r');
await page.waitForTimeout(350);
out.afterR = await ui();

// every tuned instrument must be playable on demand
out.fireAll = await page.evaluate(() => {
  const { elements, fire } = window.orchestra;
  const failed = [];
  let ok = 0;
  const t0 = performance.now();
  for (const el of elements) { if (fire(el.key)) ok++; else failed.push(el.key); }
  return { elements: elements.length, fired: ok, failed, msPerShot: +((performance.now() - t0) / elements.length).toFixed(1) };
});
out.pageErrors = app.errors.filter((e) => !/404/.test(e));
await app.close();
fs.writeFileSync(path.join(ROOT, 'qa', 'interactive.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 1));
