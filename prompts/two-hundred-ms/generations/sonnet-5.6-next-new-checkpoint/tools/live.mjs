// Exercise the live page: load time, GPU cost per shot, a real-time playback with sound, explore mode.
//   node tools/live.mjs [--noplay]
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, ROOT } from './lib.mjs';

const args = process.argv.slice(2);
const OUT = path.join(ROOT, 'work', 'live');
fs.mkdirSync(OUT, { recursive: true });
const { server, port } = await serve();
const { ctx, page } = await launch({ profile: 'edge-live', width: 1920, height: 1080 });
try {
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/two-hundred-ms.html`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForSelector('#play:not([hidden])', { timeout: 180000 });
  const load = (Date.now() - t0) / 1000;
  console.log(`ready: ${load.toFixed(1)} s (page says ${(await page.evaluate(() => window.__loadSeconds)).toFixed(1)} s)`);
  await page.screenshot({ path: path.join(OUT, 'ready.png') });

  // GPU cost of one frame of each shot at a given internal scale
  const cost = await page.evaluate(async () => {
    const e = window.__engine, gl = e.gl, px = new Uint8Array(4);
    const sync = () => { e.renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    const shots = window.__shots();
    const out = [];
    for (const s of shots) {
      const ts = [0.2, 0.5, 0.8].map((k) => s.t0 + (Math.min(s.t1, 60) - s.t0) * k);
      let worst = 0;
      for (const t of ts) {
        e.renderFrame(t, { samples: 1 }); sync();
        const a = performance.now();
        for (let i = 0; i < 4; i++) { e.renderFrame(t + i * 0.001, { samples: 1 }); sync(); }
        worst = Math.max(worst, (performance.now() - a) / 4);
        await new Promise((ok) => setTimeout(ok, 5));
      }
      out.push([s.name, +worst.toFixed(1)]);
    }
    return out;
  });
  console.log('full-resolution frame cost (ms):', cost.map(([n, v]) => `${n}:${v}`).join('  '));

  if (!args.includes('--noplay')) {
    await page.mouse.click(960, 540);
    const frames = await page.evaluate(() => new Promise((ok) => {
      const rec = [];
      let last = performance.now();
      const tick = (now) => {
        const L = window.__live;
        rec.push([L.t, now - last]);
        last = now;
        if (L.playing || L.t < 1) requestAnimationFrame(tick);
        else ok(rec);
      };
      requestAnimationFrame(tick);
    }));
    const shots = await page.evaluate(() => window.__shots());
    const per = shots.map((s) => {
      const d = frames.filter(([t]) => t >= s.t0 + 0.05 && t < s.t1).map((f) => f[1]).sort((a, b) => a - b);
      if (!d.length) return `${s.name}:-`;
      return `${s.name}:${(1000 / (d.reduce((a, b) => a + b, 0) / d.length)).toFixed(0)}fps(p95 ${d[Math.floor(d.length * 0.95)].toFixed(0)}ms)`;
    });
    const all = frames.slice(2).map((f) => f[1]);
    console.log(`playback: ${all.length} frames, mean ${(1000 / (all.reduce((a, b) => a + b, 0) / all.length)).toFixed(1)} fps`);
    console.log(per.join('  '));
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(OUT, 'end-explore.png') });
  } else {
    await page.mouse.click(960, 540);
    await page.waitForTimeout(400);
    await page.keyboard.press('e');
  }
  // explore: stage keys, a hop card, orbit and zoom
  await page.keyboard.press('3');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, 'stage3.png') });
  await page.mouse.move(960, 500); await page.mouse.down(); await page.mouse.move(1180, 430, { steps: 8 }); await page.mouse.up();
  await page.mouse.wheel(0, 240);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, 'orbit.png') });
  await page.keyboard.press('5');
  await page.locator('.hop').nth(7).click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, 'hopcard.png') });
  for (const k of ['1', '2', '4', '6', '7', '8', '9']) { await page.keyboard.press(k); await page.waitForTimeout(500); }
  await page.screenshot({ path: path.join(OUT, 'stage9.png') });
  await page.keyboard.press('t');
  await page.waitForTimeout(900);
  const state = await page.evaluate(() => ({ t: window.__live.t, playing: window.__live.playing }));
  await page.keyboard.press(' ');
  const paused = await page.evaluate(() => window.__live.playing);
  console.log(`replay: t=${state.t.toFixed(2)} playing=${state.playing}; after Space playing=${paused}`);
} finally {
  await ctx.close();
  server.close();
}
