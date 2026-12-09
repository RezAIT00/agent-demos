// Drives the live page like a person would: load time, play, frame rate, explore, follow a wheel.
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from './lib.mjs';

const out = path.join(ROOT, 'work', 'live');
fs.mkdirSync(out, { recursive: true });
const { server, base } = await serve();
const ctx = await launch('live');
const report = {};
const shot = (page, name) => page.screenshot({ path: path.join(out, name + '.png') });
try {
  const page = ctx.pages()[0] || (await ctx.newPage());
  await page.setViewportSize({ width: 1080, height: 1350 });
  const t0 = Date.now();
  const opened = openPage(ctx, base);
  await opened;
  await page.waitForTimeout(150);
  await shot(page, 'a_loading');
  await page.evaluate(() => window.ready);
  report.readySeconds = (Date.now() - t0) / 1000;
  report.gpu = await page.evaluate(() => window.gpuInfo());
  await page.waitForTimeout(600);
  await shot(page, 'b_idle');

  // time the GPU for single live frames at the playback times that matter
  report.frameMs = await page.evaluate(async () => {
    const live = window.__live, pipe = live.pipeline, o = {};
    for (const t of [0, 2, 5.5, 7.5, 9.4, 12, 14.5, 17, 19.5, 22.5, 26, 28.5, 31, 34, 37]) {
      live.draw(t, {}, 1, 1); await pipe.fence();
      const s = performance.now();
      for (let i = 0; i < 20; i++) { live.draw(t + i / 60, {}, 1, i); await pipe.fence(); }
      o[t] = Math.round((performance.now() - s) / 20 * 10) / 10;
    }
    return o;
  });

  // play, and measure the real frame rate with the sound clock
  await page.mouse.click(540, 675);
  const fps = [];
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(3200);
    fps.push(await page.evaluate(() => ({ t: Math.round(window.__live.t * 10) / 10, fps: Math.round(window.__live.fps), ss: Math.round(window.__live.pipeline.ss * 100) / 100, mode: window.__live.mode })));
    if (i === 0 || i === 3 || i === 7) await shot(page, 'c_play' + i);
  }
  report.playback = fps;
  await page.waitForTimeout(3000);
  report.afterFilm = await page.evaluate(() => window.__live.mode);
  await shot(page, 'd_ended');

  // explore: wheel through the ring, speed up, follow a wheel, drag
  await page.keyboard.press('t');
  await page.waitForTimeout(700);
  await page.keyboard.press('Space');
  await page.waitForTimeout(900);
  await shot(page, 'e_paused');
  await page.keyboard.press('Space');
  await page.keyboard.press('e');
  await page.waitForTimeout(500);
  const goto = async (z) => page.evaluate((z) => { window.__live.zGoal = z; window.__live.z = z; }, z);
  for (const [name, z] of [['pallets', 0], ['watch', 1.6], ['tower', 9.2], ['city', 15.6], ['planet', 24.6], ['orrery', 30.6], ['return', 38]]) {
    await goto(z);
    await page.waitForTimeout(900);
    await shot(page, 'f_' + name);
    report['explore_' + name] = await page.evaluate(() => ({ fps: Math.round(window.__live.fps), ss: window.__live.pipeline.ss }));
  }
  await goto(2.0);
  await page.mouse.move(540, 600);
  await page.mouse.down();
  for (let i = 0; i < 10; i++) await page.mouse.move(540 + i * 22, 600 + i * 8);
  await page.mouse.up();
  await page.waitForTimeout(900);
  await shot(page, 'g_drag');
  // find a clickable fourth wheel on screen and follow it
  await goto(4.2);
  await page.waitForTimeout(900);
  const picked = await page.evaluate(() => {
    const live = window.__live;
    for (const [x, y] of [[540, 760], [500, 700], [620, 640], [400, 820], [700, 800], [540, 560], [300, 600], [800, 500]]) {
      const r = live.canvas.getBoundingClientRect();
      live.pick({ clientX: r.left + (x / 1080) * r.width, clientY: r.top + (y / 1350) * r.height });
      if (live.follow && ['fourth', 'third', 'centre'].includes(live.follow.name)) return { name: live.follow.name, x, y };
    }
    return live.follow ? { name: live.follow.name } : null;
  });
  report.picked = picked;
  await page.waitForTimeout(1500);
  await shot(page, 'h_follow');
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(600);
  await shot(page, 'i_fast');
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(900);
  await shot(page, 'j_followout');
  report.errors = page.errors.filter((e) => !/toNonIndexed|X4008/.test(e)).slice(0, 12);
} finally {
  console.log(JSON.stringify(report, null, 1));
  await ctx.close();
  server.close();
}
