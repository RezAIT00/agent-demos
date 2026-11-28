// WP-A helper: drives dist/dev/a_core.html with REAL keyboard/mouse events (playwright) and checks engine.input.
//   node build.mjs a_core && node src/core/a_inputtest.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const exe = process.env.ASC_BROWSER || ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p));
const gpu = fs.existsSync('_orchestration/gpu_args.txt') ? fs.readFileSync('_orchestration/gpu_args.txt', 'utf8').trim().split(/\s+/).filter(Boolean) : [];
const browser = await chromium.launch({ executablePath: exe, headless: true, args: [...gpu, '--use-angle=d3d11', '--use-gl=angle', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(pathToFileURL(path.resolve('dist/dev/a_core.html')).href + '?w=800&h=450');
await page.waitForFunction(() => window.__ready === true);
const step = (n = 1) => page.evaluate((n) => {
  for (let i = 0; i < n; i++) window.engine.step(1 / 60, false);
  const i = window.engine.input, a = i.actions;
  return { thrustFwd: a.thrustFwd, strafeL: a.strafeL, boost: a.boost, fire1: a.fire1, fire2: a.fire2, pitch: a.pitch, yaw: a.yaw, up: a.up, pause: a.pause,
    pressedPause: i.pressed('pause'), mouseButtons: i.mouse.buttons, locked: i.mouse.locked };
}, n);
const ok = [], bad = [];
const t = (n, c) => (c ? ok : bad).push(n);

await page.keyboard.down('KeyW'); let s = await step(); t('W -> thrustFwd', s.thrustFwd === 1);
await page.keyboard.down('KeyA'); await page.keyboard.down('ShiftLeft'); s = await step(); t('A -> strafeL, Shift -> boost', s.strafeL === 1 && s.boost === 1 && s.thrustFwd === 1);
await page.keyboard.up('KeyW'); await page.keyboard.up('KeyA'); await page.keyboard.up('ShiftLeft'); s = await step(); t('release', s.thrustFwd === 0 && s.strafeL === 0 && s.boost === 0);
await page.keyboard.down('KeyP'); s = await step(); t('P -> pause pressed edge', s.pause === 1 && s.pressedPause === true);
s = await step(); t('pause edge lasts one frame', s.pause === 1 && s.pressedPause === false); await page.keyboard.up('KeyP');
await page.keyboard.down('ArrowUp'); await page.keyboard.down('ArrowRight'); s = await step(); t('arrows -> pitch +1 / yaw +1', s.pitch === 1 && s.yaw === 1);
await page.keyboard.up('ArrowUp'); await page.keyboard.up('ArrowRight');
await page.keyboard.down('Space'); s = await step(); t('Space -> up', s.up === 1); await page.keyboard.up('Space');
await page.mouse.move(400, 225); await page.mouse.down({ button: 'left' }); s = await step(); t('LMB -> fire1', s.fire1 === 1 && (s.mouseButtons & 1) === 1);
await page.mouse.down({ button: 'right' }); s = await step(); t('RMB -> fire2', s.fire2 === 1);
await page.mouse.up({ button: 'left' }); await page.mouse.up({ button: 'right' }); s = await step(); t('mouse release', s.fire1 === 0 && s.fire2 === 0);
await page.keyboard.down('KeyW');
await page.evaluate(() => { window.engine.input.inject({ thrustFwd: 0 }); }); s = await step(); t('inject wins over key', s.thrustFwd === 0);
await page.evaluate(() => { window.engine.input.clearInject(); window.engine.input.enabled = false; }); s = await step(); t('enabled=false ignores keys', s.thrustFwd === 0);
await page.evaluate(() => { window.engine.input.inject({ boost: 1 }); }); s = await step(); t('inject works while disabled', s.boost === 1);
await page.evaluate(() => { window.engine.input.clearInject(); window.engine.input.enabled = true; }); await page.keyboard.up('KeyW'); s = await step(); t('re-enable', s.thrustFwd === 0);
await page.mouse.click(400, 225); await page.waitForTimeout(200); s = await step();
if (s.locked) {
  await page.mouse.move(520, 225, { steps: 4 }); s = await step(); t('locked mouse -> yaw stick > 0.05', s.yaw > 0.05);
  const r = await step(20); t('stick relaxes', Math.abs(r.yaw) < Math.abs(s.yaw));
} else console.log('(pointer lock not granted in headless - mouse-stick path not exercised)');
console.log(JSON.stringify({ exe: !!exe, ok: ok.length, bad, errors }));
await browser.close();
process.exit(bad.length || errors.length ? 1 : 0);
