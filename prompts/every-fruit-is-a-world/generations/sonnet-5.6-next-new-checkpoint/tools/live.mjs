// Drive the live page like a visitor: load, play, pause, explore, zoom, cut a fruit; measure frame times.
// node tools/live.mjs [--cdn]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, serve, launch } from './lib.mjs';

const cdn = process.argv.includes('--cdn');
const out = path.join(ROOT, 'work/live');
fs.mkdirSync(out, { recursive: true });
const { server, url } = await serve();
const { ctx, page, logs } = await launch({ width: 1080, height: 1350, profile: 'edge-live', cdn });
const shot = (n) => page.screenshot({ path: path.join(out, n + '.png') });
const sleep = (ms) => page.waitForTimeout(ms);
const stat = () => page.evaluate(() => { const S = window.__live.S; return `mode=${S.mode} t=${S.t.toFixed(2)} ema=${S.ema.toFixed(1)}ms level=${window.__live.LEVELS[S.level]} out=${S.outW}x${S.outH}`; });
try {
  const t0 = Date.now();
  await page.goto(`${url}/every-fruit-is-a-world.html`, { waitUntil: 'load', timeout: 120000 });
  await sleep(300); await shot('0_loading');
  await page.waitForSelector('#play:not(.hidden)', { timeout: 120000 });
  console.log(`ready to play in ${((Date.now() - t0) / 1000).toFixed(1)} s (${cdn ? 'three.js from the CDN' : 'three.js from node_modules'})`);
  console.log('load marks (ms):', await page.evaluate(() => window.__boot.join(', ')));
  await sleep(500); await shot('1_poster');
  // raw GPU cost of a live frame at full size, scale 1.0 and 0.8
  const cost = await page.evaluate(() => {
    const { film, world, S, LEVELS } = window.__live;
    const px = new Uint8Array(4), gl = film.gl;
    const res = {};
    for (const ss of [1.0, 0.8]) {
      film.setSize(1080, 1350, ss);
      const rows = [];
      for (const t of [0.5, 3.5, 6.5, 8.2, 11, 13, 17, 21.5, 23.4, 27.4, 31.5, 36]) {
        film._forceWide = true; film.renderLiveFrame(world, t, 1); gl.finish();
        const a = performance.now();
        for (let i = 0; i < 6; i++) { film.renderLiveFrame(world, t + i / 60, i + 1); }
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        rows.push(`${t}:${((performance.now() - a) / 6).toFixed(1)}`);
      }
      res[ss] = rows.join(' ');
    }
    film.setSize(S.outW, S.outH, LEVELS[S.level]);
    return res;
  });
  console.log('ms per live frame at 1080x1350 (scale 1.0):', cost[1]);
  console.log('ms per live frame at 1080x1350 (scale 0.8):', cost[0.8]);
  await page.click('#play');
  for (let i = 0; i < 8; i++) { await sleep(2500); console.log(await stat()); if (i === 0) await shot('2_film_2s'); if (i === 3) await shot('3_film_10s'); }
  await page.keyboard.press('Space'); await sleep(400); console.log('paused', await stat()); await sleep(400); console.log('still paused', await stat()); await shot('4_paused');
  await page.keyboard.press('Space');
  await page.keyboard.press('KeyE'); await sleep(1200); console.log(await stat()); await shot('5_explore_enter');
  await page.evaluate(() => window.__live.explorer.overview()); await sleep(1500); console.log(await stat()); await shot('6_overview');
  // drag to orbit
  await page.mouse.move(540, 700); await page.mouse.down(); await page.mouse.move(760, 640, { steps: 12 }); await page.mouse.up(); await sleep(900); await shot('7_orbit');
  // click a whole fruit in the bowl
  const hit = await page.evaluate(() => {
    const { world, explorer } = window.__live;
    const cam = explorer.cam; explorer.ray(0, 0);
    const r = document.getElementById('film').getBoundingClientRect();
    const out = [];
    for (const f of world.bowl) {
      const v = f.center.clone(); v.y += f.R * 0.9; v.project(cam);
      const x = r.left + (v.x + 1) / 2 * r.width, y = r.top + (1 - v.y) / 2 * r.height;
      const g = explorer.wholeFruitAt(v.x, v.y);
      if (g) out.push({ x, y, name: g.source.name, on: v.x > -1 && v.x < 1 && v.y > -1 && v.y < 1 });
    }
    return out.filter((o) => o.on);
  });
  console.log('clickable fruit on screen:', hit.map((h) => h.name).join(', '));
  if (hit.length) {
    await page.mouse.click(hit[0].x, hit[0].y);
    await sleep(900); await shot('8_cut_lift');
    await sleep(1300); await shot('9_cut_open');
    await sleep(2200); await shot('10_cut_done'); console.log(await stat());
  }
  // zoom right down into a world
  await page.evaluate(() => { const e = window.__live.explorer, w = window.__live.world; const m = w.fruits.pom.restMatrix(0); e.goal.target.setFromMatrixPosition(m).y += 2; e.goal.dist = 120; });
  await sleep(1200); await shot('11_zoom_pom');
  for (let i = 0; i < 12; i++) { await page.mouse.move(560, 760); await page.mouse.wheel(0, -200); await sleep(90); }
  await sleep(1200); console.log(await stat()); await shot('12_zoom_people');
  await page.evaluate(() => { const e = window.__live.explorer, w = window.__live.world; const m = w.fruits.kiwi.restMatrix(0); e.goal.target.setFromMatrixPosition(m).y += 1; e.goal.dist = 40; e.goal.el = 0.7; });
  await sleep(1500); await shot('13_zoom_kiwi'); console.log(await stat());
  await page.keyboard.press('KeyT'); await sleep(1500); console.log('after T:', await stat()); await shot('14_replay');
  const errs = logs.filter((l) => /^\[(error|warning)\]/.test(l) && !/X4008|Program Info/.test(l));
  console.log(`console errors/warnings: ${errs.length}`);
  for (const e of [...new Set(errs)].slice(0, 8)) console.log(e.slice(0, 300));
} finally {
  await ctx.close();
  server.close();
}
