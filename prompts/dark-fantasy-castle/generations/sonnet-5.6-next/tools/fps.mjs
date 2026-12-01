// Measures the live game loop while walking: real requestAnimationFrame intervals at 1920x1080,
// walking with real key presses and turning the head, in several districts and in every weather.
// Also reports the GPU-inclusive cost of one frame (draw + a one-pixel read-back), which is not
// capped by the display, and how busy the shared card was at the time.
//   node tools/fps.mjs [quality] [out.json]
import fs from 'node:fs';
import { launch, gpuInfo } from './browser.mjs';
import { startServer } from './server.mjs';
import { build } from './build.mjs';
import { execSync } from 'node:child_process';

build({ quiet: true });
const quality = process.argv[2] || 'high';
const outFile = process.argv[3] || 'tests/fps.json';
const { server, base } = await startServer();
const { browser, page } = await launch({ width: 1920, height: 1080 });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
const smi = () => { try { return execSync('nvidia-smi --query-gpu=utilization.gpu,memory.used --format=csv,noheader,nounits').toString().trim().split('\n')[0].split(',').map((v) => +v.trim()); } catch { return [null, null]; } };
const idleBefore = smi();
await page.goto(`${base}/castle.html?quality=${quality}`);
await page.waitForFunction(() => window.__ready && window.__vm, null, { timeout: 200000 });
const gpu = await gpuInfo(page);
await page.click('#m-enter');
await page.waitForTimeout(1500);

const DISTRICTS = [['bridge', 'Approach Bridge'], ['ward', 'Lower Ward'], ['cathedral', 'Cathedral of the Last Flame'], ['cloister', 'Cloister'], ['throne', 'Throne Hall'], ['spire', 'High Spire']];
const MATRIX = ['bridge', 'ward', 'cathedral'];
const WEATHERS = ['clear', 'overcast', 'rain', 'storm', 'ashfall', 'fog'];

const ids = await page.evaluate(() => window.__vm.app.ui.districts.map((d) => d.id));

console.log('districts on offer:', ids.join(' '));

async function walkAndMeasure(district, weather) {
  await page.evaluate(([district, weather]) => {
    const app = window.__vm.app;
    app.game.setWeather(weather, true);
    app.travel(district);
  }, [district, weather]);
  await page.waitForTimeout(2200);
  await page.evaluate(() => {
    const app = window.__vm.app, base = app.player.yaw;
    const rec = (window.__rec = { times: [], on: true, start: app.player.pos.clone(), path: 0 });
    let last = performance.now(), prev = app.player.pos.clone();
    const t0 = last;
    const tick = (now) => {
      if (!rec.on) return;
      rec.times.push(now - last); last = now;
      app.player.yaw = base + Math.sin((now - t0) / 1100) * 0.75; // looking about while walking
      rec.path += app.player.pos.distanceTo(prev); prev.copy(app.player.pos);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const samples = [];
  for (const key of ['KeyW', 'KeyS', 'KeyW']) {
    await page.keyboard.down(key);
    await page.waitForTimeout(1300);
    samples.push(smi());
    await page.waitForTimeout(700);
    await page.keyboard.up(key);
  }
  const live = await page.evaluate(() => {
    const rec = window.__rec; rec.on = false;
    const t = rec.times.slice(2).sort((a, b) => a - b);
    const sum = t.reduce((a, b) => a + b, 0);
    return { frames: t.length, fps: (1000 * t.length) / sum, median: t[t.length >> 1], p99: t[Math.min(t.length - 1, Math.floor(t.length * 0.99))], walked: rec.path };
  });
  const cost = await page.evaluate(() => {
    const app = window.__vm.app, gl = app.pipe.r.getContext(), px = new Uint8Array(4);
    const sync = () => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    app.liveStep = false;
    const times = [];
    for (let i = 0; i < 34; i++) { const t0 = performance.now(); app.step(1 / 60); app.draw(1 / 60); sync(); if (i >= 8) times.push(performance.now() - t0); }
    app.liveStep = true; app.last = performance.now();
    times.sort((a, b) => a - b);
    return { frameMs: times[times.length >> 1], calls: app.pipe.r.info.render.calls, tris: app.pipe.r.info.render.triangles, size: [app.pipe.W, app.pipe.H], mode: app.player.mode, weather: app.game.weatherName };
  });
  const util = samples.map((s) => s[0]).filter((v) => v !== null);
  return { district, ...live, ...cost, gpuUtil: util.length ? Math.round(util.reduce((a, b) => a + b, 0) / util.length) : null };
}

const rows = [];
const show = (r) => console.log(`${r.district.padEnd(10)} ${r.weather.padEnd(9)} ${r.fps.toFixed(1).padStart(5)} fps  median ${r.median.toFixed(1).padStart(5)} ms  99th ${r.p99.toFixed(1).padStart(5)} ms  | one frame ${r.frameMs.toFixed(1).padStart(5)} ms  calls ${r.calls}  tris ${(r.tris / 1e6).toFixed(1)}M  walked ${r.walked.toFixed(0)} m  gpu ${r.gpuUtil}%`);
for (const district of MATRIX) for (const weather of WEATHERS) { const r = await walkAndMeasure(district, weather); rows.push(r); show(r); }
for (const [district] of DISTRICTS) if (!MATRIX.includes(district) && ids.includes(district)) { const r = await walkAndMeasure(district, 'clear'); rows.push(r); show(r); }

const result = { date: new Date().toISOString(), quality, viewport: [1920, 1080], gpu: gpu.renderer, gpuBeforeLaunch: { utilPercent: idleBefore[0], memoryMiB: idleBefore[1] }, rows };
fs.writeFileSync(outFile, JSON.stringify(result, null, 1));
console.log('written', outFile, gpu.renderer);
await browser.close(); server.close();
