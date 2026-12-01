// Writes stills/: the interface and photo mode from the live page, and one still of every district
// (which between them use all six atmosphere presets), supersampled at 1920x1080.
//   node tools/stills.mjs [--only=substring]
import fs from 'node:fs';
import path from 'node:path';
import { launch, gpuInfo } from './browser.mjs';
import { startServer, ROOT } from './server.mjs';
import { build } from './build.mjs';

build({ quiet: true });
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7);
const OUT = path.join(ROOT, 'stills');
fs.mkdirSync(OUT, { recursive: true });
const { server, base } = await startServer();
const { browser, page } = await launch({ width: 1920, height: 1080 });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto(`${base}/castle.html?quality=ultra`);
await page.waitForFunction(() => window.__ready && window.__vm, null, { timeout: 300000 });
console.log((await gpuInfo(page)).renderer);
const want = (name) => !only || name.includes(only);
const shot = async (name) => { await page.screenshot({ path: path.join(OUT, name + '.png') }); console.log(name); };
const sleep = (ms) => page.waitForTimeout(ms);

// ---------- the interface, from the running page
if (want('01_title')) { await sleep(6000); await shot('01_title'); }
if (want('02_') || want('12_')) {
  await page.click('#m-enter');
  await page.evaluate(() => { document.exitPointerLock?.(); window.__vm.app.travel('ward'); });
  await sleep(9500); // let the district's name fade
  if (want('02_')) {
    await page.keyboard.press('KeyO');
    await sleep(1200);
    await shot('02_ui_settings_compass_minimap');
    await page.keyboard.press('Escape');
    await sleep(500);
  }
  if (want('12_')) {
    // photo mode in the cathedral, framed with a shallow lens
    await page.evaluate(() => {
      const app = window.__vm.app;
      app.travel('cathedral');
      const a = 33 * Math.PI / 180, at = (x, y, z) => [-12 + Math.cos(a) * x + Math.sin(a) * z, y, 14 - Math.sin(a) * x + Math.cos(a) * z];
      for (const c of app.world.candelabra) c.lit = true;
      const p = at(3.9, 0.7, -63.5);
      app.player.teleport(p[0], p[1], p[2], 0, 0);
      const t = at(-3.0, 2.4, -71.8);
      window.__vm.lookAt(t[0], t[1], t[2]);
    });
    await sleep(7500);
    await page.keyboard.press('KeyP');
    await sleep(700);
    await page.evaluate(() => {
      const ph = window.__vm.app.player.photo;
      ph.autofocus = true; ph.aperture = 0.22;
      window.__vm.app.ui.syncPhoto();
    });
    await sleep(4500);
    await shot('12_photo_mode');
    await page.keyboard.press('KeyP');
  }
}

// ---------- the districts, one frame each at any hour and weather
const STILLS = [
  ['03_pale_causeway__dying_sun', { preset: 'dyingsun', cam: [1.6, 2.5, 543.5], target: [-3.5, 17, 380], fov: 62 }],
  ['04_vigil_gate__ashen_dusk', { preset: 'ashendusk', cam: [8.5, 4.2, 150], target: [-1.5, 12.5, 106], fov: 66, mech: { drawbridge: 1, portcullis: 1 } }],
  ['05_sootmarket_ward__grey_dawn', { preset: 'greydawn', cam: [1.2, 4.6, 91], target: [-4.5, 4.4, 52], fov: 66, mech: { drawbridge: 1, portcullis: 1 } }],
  ['06_cathedral_of_the_last_flame__dying_sun', { preset: 'dyingsun', frame: 'cathedral', cam: [5.4, 5.6, -24.5], target: [-2.4, 4.6, -47], fov: 68, lightAll: true }],
  ['07_cloister__moonlit_mist', { preset: 'moonlitmist', frame: 'cloister', cam: [13.2, 2.9, 13.0], target: [-3, 2.4, -3], fov: 72, lightAll: true, exposure: 1.9 }],
  ['08_aqueduct__blood_moon', { preset: 'bloodmoon', cam: [-175, 12, -72], target: [-203, 4, -129], fov: 68, lightAll: true }],
  ['09_great_keep_throne_hall__dying_sun', { preset: 'dyingsun', cam: [12.6, 26.4, -122.5], target: [5.6, 27.0, -160], fov: 70, lightAll: true }],
  ['10_vaels_needle__thunderstorm', { preset: 'thunderstorm', cam: [78, 196, -128], target: [2, 205, -202], fov: 58, beacon: true, strike: [-230, -30, -420], flash: 0.55 }],
  ['11_vistas_forgotten_king__dying_sun', { preset: 'dyingsun', cam: [62, 16, 300], target: [214, -8, 142], fov: 54 }],
];
for (const [name, spec] of STILLS) {
  if (!want(name)) continue;
  // render and read the canvas in one go: once the browser has presented a frame, the drawing buffer is gone
  const url = await page.evaluate(async (s) => { await window.__vm.still(s); return document.getElementById('view').toDataURL('image/png'); }, { width: 1920, height: 1080, scale: 1.5, samples: 4, t: 14, ...spec });
  if (url.length < 200000) throw new Error(name + ' came out blank');
  fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
  console.log(name);
}
await browser.close();
server.close();
