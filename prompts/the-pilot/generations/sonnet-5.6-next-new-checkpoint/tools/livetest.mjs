// drives the live page the way a visitor would and measures it
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, startServer, launch } from './common.mjs';

const dir = path.join(ROOT, 'tmp', 'live');
fs.mkdirSync(dir, { recursive: true });
const { server, base } = await startServer(async () => {});
const { ctx, page, errors } = await launch('live-profile');
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (n) => fs.writeFileSync(path.join(dir, n + '.png'), await page.screenshot());
const state = () => page.evaluate(() => { const s = window.__live; return { mode: s.mode, paused: s.paused, filmT: +s.filmT.toFixed(2), d: +Math.exp(s.logd).toExponential(3), seat: s.seat, fps: +s.fps.toFixed(1), ss: s.ss }; });
const bench = (film, t, ss) => page.evaluate(([film, t, ss]) => window.__bench(20, film, t, ss), [film, t, ss]);
const out = {};
try {
  const t0 = Date.now();
  await page.goto(base + '/the-pilot.html', { waitUntil: 'load' });
  await page.waitForFunction(() => document.getElementById('play').classList.contains('on'), null, { timeout: 120000 });
  out.readySeconds = (Date.now() - t0) / 1000;
  out.gpu = await page.evaluate(() => window.engineInfo().renderer);
  await wait(600);
  await shot('00_poster');

  await page.click('#play');
  const film = [];
  for (const [at, name] of [[2.5, 'f02'], [8, 'f08'], [17, 'f17'], [25, 'f25'], [30, 'f30'], [34, 'f34'], [38.5, 'f38']]) {
    await page.waitForFunction((a) => window.__live.filmT >= a || window.__live.mode !== 'film', at, { timeout: 90000, polling: 50 });
    film.push({ name, ...(await state()) });
    await shot(name);
  }
  out.film = film;
  await page.waitForFunction(() => window.__live.mode === 'explore', null, { timeout: 30000 });
  await wait(1500);
  out.afterFilm = await state();
  await shot('10_explore_start');

  // wheel out to the planet and back, tier by tier
  await page.mouse.move(540, 600);
  const zoom = [];
  for (let i = 0; i < 9; i++) {
    for (let k = 0; k < (i === 0 ? 1 : 6); k++) await page.mouse.wheel(0, i === 0 ? 100 : 340);
    await wait(1600);
    const st = await state();
    zoom.push({ ...st, ms_ss1: +(await bench(false, 0, 1.0)).toFixed(1), ms_ss075: +(await bench(false, 0, 0.75)).toFixed(1) });
    await shot('2' + i + '_zoom');
  }
  out.zoom = zoom;
  // drag to orbit at planet range
  await page.mouse.move(300, 600); await page.mouse.down(); await page.mouse.move(700, 560, { steps: 20 }); await page.mouse.up();
  await wait(900);
  await shot('29_orbited');
  for (let k = 0; k < 40; k++) await page.mouse.wheel(0, -600);
  await wait(2600);
  out.zoomedIn = await state();
  await shot('30_zoomed_in');

  // gesture
  for (let k = 0; k < 7; k++) await page.mouse.wheel(0, 340);
  await wait(1500);
  await page.keyboard.press('g');
  await wait(1500);
  await shot('31_gesture_15');
  await wait(2500);
  await shot('32_gesture_40');

  // click a mech to sit behind it
  await page.mouse.click(540, 560);
  await wait(1200);
  out.clicked = await state();
  await shot('40_clicked');
  const seats = [];
  for (let m = 0; m < 5; m++) {
    await page.evaluate((m) => { window.__live.seat = m; window.__live.lookYaw = 0; window.__live.lookPitch = 0; }, m);
    await wait(1500);
    seats.push({ ...(await state()), ms_ss1: +(await bench(false, 0, 1.0)).toFixed(1), ms_ss075: +(await bench(false, 0, 0.75)).toFixed(1) });
    await shot('4' + (m + 1) + '_seat' + m);
  }
  out.seats = seats;

  await page.keyboard.press('t');
  await wait(1500);
  out.replay = await state();
  await page.keyboard.press('Space');
  await wait(300);
  const a = await state(); await wait(900); const b = await state();
  out.pause = { a: a.filmT, b: b.filmT, held: Math.abs(a.filmT - b.filmT) < 0.02 };
  await shot('50_paused');
  await page.keyboard.press('Space');
  await wait(700);
  out.resumed = (await state()).filmT > b.filmT;
  await page.keyboard.press('e');
  await wait(900);
  out.eKey = await state();

  // the film as played live: GPU time per frame at several resolutions
  const filmBench = [];
  for (const t of [0.5, 2, 4.5, 8, 12, 15, 19, 24, 28, 30.5, 33, 35, 37, 39]) filmBench.push({ t, ss1: +(await bench(true, t, 1.0)).toFixed(1), ss075: +(await bench(true, t, 0.75)).toFixed(1) });
  out.filmBench = filmBench;
} catch (e) {
  console.log('LIVETEST FAILED', e.message);
  await shot('99_failed').catch(() => {});
}
out.errors = errors.slice(0, 10);
console.log(JSON.stringify(out, null, 1));
fs.writeFileSync(path.join(dir, 'result.json'), JSON.stringify(out, null, 1));
await ctx.close();
server.close();
