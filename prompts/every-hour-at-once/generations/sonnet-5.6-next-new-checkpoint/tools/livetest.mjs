// Drive the live page as a visitor would and measure it: boot time, frame rate through the whole film,
// every control, and that the camera never ends up inside something.
//   node tools/livetest.mjs [seconds of film to watch]
import fs from 'node:fs';
import path from 'node:path';
import { open, ROOT } from './browser.mjs';

const OUT = path.join(ROOT, '.tmp', 'live');
fs.mkdirSync(OUT, { recursive: true });
const WATCH = +(process.argv[2] || 101);

const t0 = Date.now();
const { page, errors, close } = await open({ width: 1920, height: 1080, profile: 'profile-live', quiet: true });
const shot = (name) => page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 90 });
const state = () => page.evaluate(() => {
  const L = window.__app.live, S = L.explorer.state, m = L.state();
  return { mode: m.mode, scale: +m.scale.toFixed(2), emode: S.mode, pos: S.pos.map((v) => +v.toFixed(1)), dist: +S.dist.toFixed(1), inside: L.explorer.solid(S.pos, S.time, 0), clock: S.clock };
});
const wait = (s) => page.waitForTimeout(s * 1000);

try {
  await page.waitForFunction(() => window.__ready, null, { timeout: 90000, polling: 100 });
  console.log('play button after', await page.evaluate(() => Math.round(window.__ready)), 'ms (page clock), wall', Date.now() - t0, 'ms');
  console.log('boot marks', JSON.stringify(await page.evaluate(() => window.__app.marks)));
  console.log('gpu', await page.evaluate(() => { const gl = window.__app.pipeline.r.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(e.UNMASKED_RENDERER_WEBGL); }));
  console.log('visible words:', JSON.stringify(await page.evaluate(() => document.body.innerText.trim())));
  await wait(1);
  await shot('00_wait');
  await page.evaluate(() => {
    window.__fps = [];
    let n = 0, t = performance.now(), worst = 0, last = t;
    const tick = (s) => {
      n++; worst = Math.max(worst, s - last); last = s;
      if (s - t >= 1000) { window.__fps.push([+(n * 1000 / (s - t)).toFixed(1), Math.round(worst), +window.__app.live.state().scale.toFixed(2)]); n = 0; t = s; worst = 0; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.click('#play');
  await wait(6);
  await shot('01_film6');
  console.log('after 6 s', JSON.stringify(await state()));
  await wait(Math.max(0, WATCH - 6));
  const fps = await page.evaluate(() => window.__fps);
  console.log('fps per second [fps, worst ms, scale]:');
  console.log(fps.map((f, i) => `${i}:${f.join('/')}`).join('  '));
  const v = fps.slice(2).map((f) => f[0]).sort((a, b) => a - b);
  console.log('fps min', v[0], 'p10', v[Math.floor(v.length * 0.1)], 'median', v[Math.floor(v.length / 2)]);
  console.log('after film', JSON.stringify(await state()));
  await shot('02_after');

  if (WATCH < 100) { await page.keyboard.press('KeyE'); await wait(1); }
  for (let i = 0; i < 3; i++) { await page.keyboard.press('ArrowRight'); await wait(i === 0 ? 4.5 : 3.8); await shot(`03_hour${i}`); console.log('hour step', JSON.stringify(await state())); }
  await page.mouse.move(960, 540);
  await page.mouse.down();
  await page.mouse.move(1260, 600, { steps: 12 });
  await page.mouse.up();
  await wait(1);
  await shot('04_orbit');
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(900, 700, { steps: 12 });
  await page.mouse.up({ button: 'right' });
  await wait(1);
  console.log('after pan', JSON.stringify(await state()));
  for (let i = 0; i < 24; i++) { await page.mouse.wheel(0, -200); await wait(0.12); }
  await wait(1.5);
  await shot('05_zoomed');
  console.log('zoomed in', JSON.stringify(await state()));
  console.log('camera height above what is below it (m):', await page.evaluate(() => { const ex = window.__app.live.explorer, s = ex.state, at = ex.locate(s.pos, s.time); return at ? +(s.pos[1] - ex.topAt(at)).toFixed(2) : null; }));
  for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 300); await wait(0.08); }
  await wait(1);
  await shot('06_zoomedout');
  console.log('zoomed out', JSON.stringify(await state()));
  await page.keyboard.press('KeyC');
  await wait(4);
  await shot('07_clock');
  console.log('clock', JSON.stringify(await state()));
  await page.keyboard.press('ArrowRight');
  await wait(4);
  await page.keyboard.press('KeyF');
  await wait(0.5);
  await page.keyboard.down('KeyW');
  let insides = 0;
  for (let i = 0; i < 16; i++) { await wait(0.25); if ((await state()).inside) insides++; }
  await page.keyboard.up('KeyW');
  await page.keyboard.down('KeyQ');
  for (let i = 0; i < 10; i++) { await wait(0.25); if ((await state()).inside) insides++; }
  await page.keyboard.up('KeyQ');
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyA');
  for (let i = 0; i < 10; i++) { await wait(0.25); if ((await state()).inside) insides++; }
  await page.keyboard.up('KeyA');
  await page.keyboard.up('ShiftLeft');
  await shot('08_fly');
  console.log('fly', JSON.stringify(await state()), 'samples inside solid:', insides);
  await page.keyboard.press('KeyT');
  await wait(4);
  await shot('09_replay');
  console.log('replay', JSON.stringify(await state()));
} finally {
  console.log('errors:', errors.length ? errors.slice(0, 8) : 'none');
  await close();
}
