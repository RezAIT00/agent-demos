// Dev tool: cost of one live frame at several viewpoints, with passes switched off one at a time.
import { launch } from './browser.mjs';
import { startServer } from './server.mjs';
import { build } from './build.mjs';
import { execSync } from 'node:child_process';

build({ quiet: true });
const quality = process.argv[2] || 'high';
const { server, base } = await startServer();
const { browser, page } = await launch({ width: 1920, height: 1080 });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
console.log(execSync('nvidia-smi --query-gpu=utilization.gpu,memory.used --format=csv,noheader').toString().trim(), '(before launch)');
await page.goto(`${base}/castle.html?quality=${quality}`);
await page.waitForFunction(() => window.__ready && window.__vm, null, { timeout: 200000 });
await page.evaluate(() => { window.__vm.app.enter(); window.__vm.app.liveStep = false; });

const views = [['causeway', 'bridge'], ['ward', 'ward'], ['cathedral', null], ['throne', 'throne'], ['keep ground', 'keep']];
const measure = (variant) => page.evaluate(async (variant) => {
  const app = window.__vm.app, pipe = app.pipe, gl = pipe.r.getContext(), px = new Uint8Array(4);
  const sync = () => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  const saved = {};
  const stub = (name) => { saved[name] = pipe[name]; pipe[name] = () => (name === 'updatePointShadows' ? [-1, -1, -1, -1] : undefined); };
  const Qs = Object.assign({}, Q_REF());
  if (variant === 'noCascade') stub('updateCascades');
  if (variant === 'noPointShadow') stub('updatePointShadows');
  if (variant === 'noPoint') { saved.pm = pipe.pointScene.visible; pipe.pointScene.visible = false; }
  if (variant === 'noFX') { saved.fx = app.fx.scene.visible; app.fx.scene.visible = false; }
  if (variant === 'noGeom') { saved.ws = app.world.scene.visible; app.world.scene.visible = false; }
  const times = [];
  for (let i = 0; i < 40; i++) {
    const t0 = performance.now();
    app.step(1 / 60); app.draw(1 / 60); sync();
    if (i >= 10) times.push(performance.now() - t0);
  }
  for (const k of ['updateCascades', 'updatePointShadows']) if (saved[k]) pipe[k] = saved[k];
  if ('pm' in saved) pipe.pointScene.visible = saved.pm;
  if ('fx' in saved) app.fx.scene.visible = saved.fx;
  if ('ws' in saved) app.world.scene.visible = saved.ws;
  times.sort((a, b) => a - b);
  // CPU side alone
  let c0 = performance.now(); for (let i = 0; i < 20; i++) app.step(1 / 60); const cpuStep = (performance.now() - c0) / 20;
  return { med: times[times.length >> 1], cpuStep, calls: pipe.r.info.render.calls, tris: pipe.r.info.render.triangles, lights: app.lights.count };
}, variant);
await page.evaluate(() => { window.Q_REF = () => ({}); });
for (const [name, id] of views) {
  await page.evaluate((id) => {
    const app = window.__vm.app;
    if (id) app.travel(id);
    else { const y = 33 * Math.PI / 180; app.player.teleport(-12 + Math.sin(y) * -20, 0.1, 14 + Math.cos(y) * -20, y, 0.1); }
  }, id);
  const full = await measure('full');
  let line = `${name.padEnd(12)} ${full.med.toFixed(1).padStart(6)} ms  calls ${full.calls}  tris ${(full.tris / 1e6).toFixed(1)}M  lights ${full.lights}  step ${full.cpuStep.toFixed(1)} ms |`;
  for (const v of ['noCascade', 'noPointShadow', 'noPoint', 'noFX', 'noGeom']) { const r = await measure(v); line += ` ${v} ${r.med.toFixed(1)}`; }
  console.log(line);
}
console.log(execSync('nvidia-smi --query-gpu=utilization.gpu,memory.used --format=csv,noheader').toString().trim(), '(during run)');
await browser.close(); server.close();
