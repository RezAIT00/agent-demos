#!/usr/bin/env node
// A scripted visit to the live page: open, play, explore, orbit, zoom, play the piano, slow
// time, replay. Asserts what it sees, saves screenshots and reports fps, GPU and ready time.
//
//   node tools/live-test.mjs [--build] [--html grand.html] [--out scratch/live]
//        [--full]      play the whole 50 s film before exploring (else skip to its end)
//        [--uncapped]  no vsync: rAF runs as fast as the GPU allows
//        [--file]      open over file:// instead of a local server
//        [--part a,b]  only these parts: film, explore, play, slow, replay, cost
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { acquireBrowserLock, launchChrome, serveFiles, serveThreeLocally, assertRealGPU } from './shot.mjs';
import { build, ROOT } from './build.mjs';

const argv = process.argv.slice(2);
const val = (f, d) => {
  const i = argv.indexOf(f);
  return i >= 0 ? argv[i + 1] : d;
};
const has = (f) => argv.includes(f);
const out = path.resolve(ROOT, val('--out', 'scratch/live'));
fs.mkdirSync(out, { recursive: true });
const html = path.resolve(ROOT, val('--html', 'grand.html'));
const parts = val('--part') ? val('--part').split(',') : ['film', 'explore', 'play', 'slow', 'replay', 'cost'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const report = { checks: [], fps: {}, errors: [] };
const check = (name, ok, detail = '') => {
  report.checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
};

if (has('--build')) await build({ out: html });
if (os.freemem() / 2 ** 30 < 3) throw new Error(`only ${(os.freemem() / 2 ** 30).toFixed(1)} GB free, need 3`);

const release = await acquireBrowserLock({ timeoutMs: Number(val('--wait', 200)) * 1000, label: 'live-test' });
const killer = setTimeout(() => {
  console.error('[live-test] out of time');
  release();
  process.exit(3);
}, Number(val('--budget', 230)) * 1000);
let browser, server;
try {
  server = await serveFiles(path.dirname(html));
  const extra = has('--uncapped') ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [];
  browser = await launchChrome({ args: ['--window-size=1080,1350', ...extra] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1350, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => { report.errors.push(String(e.stack || e).slice(0, 800)); console.error('[page error]', String(e.stack || e).slice(0, 800)); });
  page.on('console', (m) => {
    const text = m.text().slice(0, 600);
    if (m.type() === 'error') report.errors.push(text);
    if (m.type() === 'error' || m.type() === 'warn') console.log(`[page ${m.type()}] ${text}`);
  });
  if (!has('--file')) await serveThreeLocally(page);
  const url = has('--file') ? pathToFileURL(html).href : `${server.url}/${encodeURIComponent(path.basename(html))}`;
  const started = Date.now();
  await page.goto(url, { waitUntil: 'load' });
  report.gpu = await assertRealGPU(page);
  console.log('GPU', report.gpu);
  await sleep(1500);
  await page.screenshot({ path: path.join(out, 'page_loading.png') });

  await page.waitForFunction(() => window.__live && window.__live.mode === 'idle', { timeout: 90_000, polling: 100 });
  report.readySeconds = (await page.evaluate(() => window.__live.readyAt)) / 1000;
  report.readyWall = (Date.now() - started) / 1000;
  report.load = await page.evaluate(() => ({ stamps: window.__live.timings, areas: window.__live.areaTimes, soundtrackWorkerMs: window.__live.sound.stats.filmMs }));
  console.log('load', JSON.stringify(report.load));
  check('ready within 20 s', report.readySeconds < 20, `${report.readySeconds.toFixed(1)} s`);
  check('soundtrack rendered', await page.evaluate(() => window.__live.sound.hasFilm));
  await sleep(700);
  await page.screenshot({ path: path.join(out, 'page_idle.png') });

  const info = () => page.evaluate(() => {
    const L = window.__live;
    return {
      mode: L.mode, t: L.t, tau: L.tau, rate: L.rate, fps: L.fps, dial: L.dial,
      scale: L.harness.resolutionScale, audio: L.sound.context?.state ?? 'none',
      level: L.sound.level(), meter: { ...L.sound.meter }, stats: { ...L.sound.stats },
    };
  });
  const centre = async (selector) => {
    const b = await (await page.$(selector)).boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  const noWords = async (where) => {
    const found = await page.evaluate(() => ({
      text: document.body.innerText.trim(),
      titled: document.querySelectorAll('[title], [alt], [placeholder], [data-tooltip]').length,
      svgText: document.querySelectorAll('svg text, svg title').length,
    }));
    check(`no words (${where})`, !found.text && !found.titled && !found.svgText, JSON.stringify(found));
  };
  await noWords('idle');

  // ---------------------------------------------------------------- the film
  await page.mouse.click(540, 675);
  await sleep(2500);
  let s = await info();
  check('click plays the film', s.mode === 'film' && s.t > 1.5 && s.t < 4, `t=${s.t.toFixed(2)}`);
  check('sound is playing with it', s.audio === 'running' && s.stats.filmStarts === 1 && s.level.peak > 0.01, `peak ${s.level.peak.toFixed(3)}, audio ${s.audio}`);
  if (parts.includes('film') && has('--full')) {
    const fps = [];
    let shot = 0;
    const times = [1, 6, 11, 17, 22, 27, 32, 39, 43, 48];
    await page.evaluate(() => window.__live.clearFrames());
    for (;;) {
      s = await info();
      if (s.mode !== 'film') break;
      fps.push({ t: s.t, fps: s.fps, scale: s.scale });
      if (shot < times.length && s.t >= times[shot]) {
        await page.screenshot({ path: path.join(out, `film_${String(times[shot]).padStart(2, '0')}.png`) });
        shot++;
      }
      await sleep(600);
    }
    const settled = fps.filter((f) => f.t > 4);
    report.fps.film = {
      min: Math.min(...settled.map((f) => f.fps)), mean: settled.reduce((a, f) => a + f.fps, 0) / settled.length,
      minScale: Math.min(...settled.map((f) => f.scale)),
      bySecond: fps.filter((_, i) => i % 3 === 0).map((f) => [Math.round(f.t), Math.round(f.fps), +f.scale.toFixed(2)]),
    };
    console.log('film fps', JSON.stringify(report.fps.film));
  } else {
    await sleep(2500);
    report.fps.filmStart = (await info()).fps;
    await page.screenshot({ path: path.join(out, 'film_start.png') });
    await page.mouse.move(500, 600);
    await page.mouse.move(520, 620);
    await sleep(600);
    await page.screenshot({ path: path.join(out, 'film_controls.png') });
    await page.evaluate(() => window.__live.seek(49));
  }
  await page.waitForFunction(() => window.__live.mode === 'explore', { timeout: 80_000, polling: 100 });
  await sleep(500);
  s = await info();
  // piano time carries on from where the film left it
  const filmEnd = await page.evaluate(() => window.__live.harness.time.tau(50));
  check('the film ends into explore mode', s.mode === 'explore' && s.tau - filmEnd > 0 && s.tau - filmEnd < 4, `tau ${s.tau.toFixed(2)}, film ended at ${filmEnd.toFixed(2)}`);
  await sleep(900);
  s = await info();
  check('the last strike rings on in explore', s.meter.most > 0.005 && s.stats.voicesStarted >= 1, `meter ${s.meter.most.toFixed(3)}, voices ${s.stats.voicesStarted}`);
  await page.screenshot({ path: path.join(out, 'explore_start.png') });
  await noWords('explore');

  const view = () => page.evaluate(() => {
    const L = window.__live;
    const p = L.explorer.pose;
    const solid = L.floor.solid(p.position[0], p.position[2]);
    return { d: L.explorer.distance, position: p.position, target: p.target, solid: solid < -1e8 || p.position[1] < -240 ? null : solid };
  });
  const clearOfThings = (v) => v.solid === null || v.position[1] >= v.solid + 1.2;
  const wheel = async (x, y, delta, times) => {
    await page.mouse.move(x, y);
    for (let i = 0; i < times; i++) {
      await page.mouse.wheel({ deltaY: delta });
      await sleep(90);
    }
  };
  const drag = async (x, y, dx, dy, steps = 14) => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(x + (dx * i) / steps, y + (dy * i) / steps);
      await sleep(25);
    }
    await page.mouse.up();
  };

  // ---------------------------------------------------------------- orbit and zoom
  if (parts.includes('explore')) {
    const a = await view();
    await drag(540, 200, 260, 90);
    await sleep(600);
    const b = await view();
    check('drag orbits', Math.hypot(...a.position.map((v, i) => v - b.position[i])) > 5);

    await wheel(540, 600, 240, 22);
    await sleep(900);
    let v = await view();
    check('wheel pulls back to the hall', v.d > 3000, `distance ${v.d.toFixed(0)}`);
    await page.screenshot({ path: path.join(out, 'explore_hall.png') });
    await drag(540, 300, -330, 0);
    await sleep(700);
    await page.screenshot({ path: path.join(out, 'explore_hall2.png') });
    await drag(540, 300, 330, 0);
    await sleep(500);

    // down to a commuter on a treble wire: aim the cursor at one and wheel in
    await page.evaluate(() => window.__live.explorer.set({ T: [200, 30, -640], d: 320, az: 0.5, el: 0.75 }));
    await sleep(500);
    await page.screenshot({ path: path.join(out, 'explore_mid.png') });
    const aim = await page.evaluate(() => {
      const L = window.__live;
      // a rider standing on a plain steel wire, from the city's own instances
      let best = null;
      const THREE = L.harness.ctx.THREE;
      const m = new THREE.Matrix4(), p = new THREE.Vector3();
      L.harness.world.traverse((o) => {
        if (!o.isInstancedMesh || !o.visible || !/rider|walk|hero/i.test(`${o.name} ${o.parent?.name} ${o.parent?.parent?.name}`)) return;
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, m);
          p.setFromMatrixPosition(m);
          const q = L.explorer.project([p.x, p.y + 0.9, p.z]);
          if (!q || Math.abs(q[0]) > 0.7 || Math.abs(q[1]) > 0.7 || p.y > 40) continue;
          const score = Math.hypot(p.x - 200, p.z + 640);
          if (!best || score < best.score) best = { score, q, p: [p.x, p.y, p.z] };
        }
      });
      return best;
    });
    let sx = 540, sy = 600;
    if (aim) {
      const r = await (await page.$('canvas')).boundingBox();
      sx = r.x + ((aim.q[0] + 1) / 2) * r.width;
      sy = r.y + ((1 - aim.q[1]) / 2) * r.height;
    }
    await page.mouse.move(sx, sy);
    let clear = true;
    for (let i = 0; i < 24; i++) {
      await page.mouse.wheel({ deltaY: -220 });
      await sleep(110);
      v = await view();
      clear &&= clearOfThings(v);
    }
    await sleep(900);
    v = await view();
    const onWire = await page.evaluate((t) => {
      let least = Infinity;
      for (const s of window.__live.harness.ctx.layout.strings) {
        const a = s.agraffe, v = s.bridge.map((x, i) => x - a[i]), w = t.map((x, i) => x - a[i]);
        const u = Math.max(0, Math.min(1, (w[0] * v[0] + w[1] * v[1] + w[2] * v[2]) / (v[0] * v[0] + v[1] * v[1] + v[2] * v[2])));
        least = Math.min(least, Math.hypot(w[0] - v[0] * u, w[1] - v[1] * u, w[2] - v[2] * u));
      }
      return least;
    }, v.target);
    const from = aim ? Math.hypot(...v.target.map((n, i) => n - aim.p[i])) : Infinity;
    check('wheel comes down to the commuter on a wire', v.d < 12 && onWire < 2.2 && from < 40, `distance ${v.d.toFixed(1)}, ${onWire.toFixed(2)} from a wire, ${from.toFixed(1)} from where the rider was aimed at`);
    const kept = await page.evaluate((t) => {
      let least = Infinity;
      window.__live.harness.world.traverse((o) => {
        if (!o.isInstancedMesh || !o.visible || !o.name.startsWith('riders-')) return;
        const a = o.instanceMatrix.array;
        for (let i = 0; i < o.count; i++) least = Math.min(least, Math.hypot(a[i * 16 + 12] - t[0], a[i * 16 + 13] + 0.9 - t[1], a[i * 16 + 14] - t[2]));
      });
      return least;
    }, (await view()).target);
    check('and stays with the commuter', kept < 1.2, `${kept.toFixed(2)} from the nearest one`);
    await page.screenshot({ path: path.join(out, 'explore_close.png') });
    await drag(540, 250, 220, -60);
    await sleep(700);
    await page.screenshot({ path: path.join(out, 'explore_close2.png') });

    // throw the camera about: it must never end up inside anything
    let worst = Infinity;
    for (let i = 0; i < 24; i++) {
      await page.evaluate((i) => {
        const r = (k) => Math.abs(Math.sin((i + 1) * k) * 43758.5453) % 1;
        window.__live.explorer.set({ T: [r(12.9) * 1400 - 700, r(78.2) * 60 - 10, -r(3.7) * 2500], d: 6 + r(9.1) ** 3 * 900, az: r(5.3) * 6.28, el: r(1.7) * 0.5 });
      }, i);
      await sleep(60);
      v = await view();
      if (v.solid !== null) worst = Math.min(worst, v.position[1] - v.solid);
    }
    check('camera stays out of geometry', clear && worst >= 1.2, `least height above surfaces ${worst.toFixed(2)}`);
    report.fps.exploreMoving = (await info()).fps;
  }

  // ---------------------------------------------------------------- the piano
  const strikes = () => page.evaluate(() => window.__live.player.live.strikes.map((e) => ({ note: e.note, tau: e.tau, off: e.off, soft: e.soft })));
  if (parts.includes('play')) {
    await page.waitForFunction(() => window.__live.sound.stats.synthesised >= 24, { timeout: 40_000 }).catch(() => {});
    await page.evaluate(() => window.__live.explorer.set({ T: [40, 10, -520], d: 420, az: 0.15, el: 0.7 }));
    await sleep(600);
    const before = (await strikes()).length;
    await page.evaluate(() => { window.__live.sound.meter.most = 0; });
    await page.keyboard.down('KeyZ');
    await sleep(25);
    const rising = await page.evaluate(() => window.__live.harness.ctx.kinematics.hammerGap[39]);
    await sleep(250);
    // and a few frames, for a slow machine
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
    let k = await page.evaluate(() => ({ dip: window.__live.harness.ctx.kinematics.keyDip[39], lift: window.__live.harness.ctx.kinematics.damperLift[39] }));
    await page.screenshot({ path: path.join(out, 'play_key.png') });
    await page.keyboard.up('KeyZ');
    await sleep(300);
    let after = await strikes();
    s = await info();
    check('a computer key strikes its note', after.length === before + 1 && after.at(-1).note === 40, `strikes ${after.length - before}`);
    check('its key goes down and its gatehouse lifts', k.dip > 8 && k.lift > 4, `dip ${k.dip.toFixed(1)} lift ${k.lift.toFixed(1)} gap seen ${rising.toFixed(1)}`);
    check('it sounds', s.meter.most > 0.02, `meter ${s.meter.most.toFixed(3)}`);

    await page.keyboard.down('Space');
    await sleep(350);
    k = await page.evaluate(() => {
      const K = window.__live.harness.ctx.kinematics;
      return { all: [0, 10, 30, 50, 70].map((i) => K.damperLift[i]), pedal: K.pedal.sustain };
    });
    check('Space lifts every damper', k.all.every((v) => v > 4.5) && k.pedal > 0.95, k.all.map((v) => v.toFixed(1)).join(' '));
    for (const code of ['KeyZ', 'KeyC', 'KeyB', 'Comma']) {
      await page.keyboard.down(code);
      await sleep(120);
      await page.keyboard.up(code);
    }
    await sleep(500);
    await page.screenshot({ path: path.join(out, 'play_sustain.png') });
    await page.keyboard.up('Space');
    await sleep(400);

    await page.keyboard.down('ShiftLeft');
    await sleep(350);
    k = await page.evaluate(() => window.__live.harness.ctx.kinematics.shiftX);
    await page.keyboard.down('Slash');
    await sleep(250);
    await page.keyboard.up('Slash');
    after = await strikes();
    check('Shift slides the action (una corda)', k > 3.5 && after.at(-1).soft === true && after.at(-1).note === 56, `shift ${k.toFixed(2)} mm`);
    await page.keyboard.up('ShiftLeft');
    await sleep(400);

    // click a key, then a hammer, with the mouse
    await page.evaluate(() => window.__live.explorer.set({ T: [60, -160, -60], d: 520, az: 0, el: 0.95 }));
    await sleep(700);
    const aimAt = (what, note) => page.evaluate(({ what, note }) => {
      const L = window.__live;
      const layout = L.harness.ctx.layout;
      let p;
      if (what === 'key') {
        const key = layout.keys[note - 1];
        p = [key.x, key.yTop, key.zFront - 30];
      } else {
        const h = layout.notes[note - 1].hammer;
        const a = L.harness.ctx.kinematics.hammerAngle[note - 1];
        const y = h.rise * Math.cos(a) + h.shank * Math.sin(a);
        const z = h.rise * Math.sin(a) - h.shank * Math.cos(a);
        p = [h.pivot[0] + z * Math.sin(h.yaw), h.pivot[1] + y, h.pivot[2] + z * Math.cos(h.yaw)];
      }
      const q = L.explorer.project(p);
      const r = document.querySelector('canvas').getBoundingClientRect();
      return [r.x + ((q[0] + 1) / 2) * r.width, r.y + ((1 - q[1]) / 2) * r.height];
    }, { what, note });
    for (const [what, note] of [['key', 45], ['hammer', 52]]) {
      if (what === 'hammer') {
        // look down at that hammer
        await page.evaluate((note) => {
          const h = window.__live.harness.ctx.layout.notes[note - 1].hammer;
          window.__live.explorer.set({ T: [h.pivot[0], h.pivot[1] + h.rise, h.pivot[2] - h.shank], d: 130, az: 0.05, el: 1.15 });
        }, note);
        await sleep(900);
      }
      const n0 = (await strikes()).length;
      const [x, y] = await aimAt(what, note);
      await page.mouse.move(x, y);
      await page.mouse.down();
      await sleep(220);
      await page.screenshot({ path: path.join(out, `play_click_${what}.png`) });
      await page.mouse.up();
      await sleep(200);
      after = await strikes();
      check(`clicking a ${what} plays its note`, after.length === n0 + 1 && after.at(-1).note === note, `wanted ${note}, got ${after.length > n0 ? after.at(-1).note : 'none'}`);
    }
    report.fps.explorePlaying = (await info()).fps;
  }

  // ---------------------------------------------------------------- slow motion
  if (parts.includes('slow')) {
    await page.evaluate(() => window.__live.explorer.set({ T: [95, 28, -562], d: 90, az: 0.7, el: 0.55 }));
    await sleep(500);
    const [x, y] = await centre('.dial');
    await drag(x, y, 0, -260, 12);
    await sleep(2200);
    const a = await info();
    await sleep(1000);
    const b = await info();
    const speed = (b.tau - a.tau) / 1.0;
    check('the dial slows time 1000x', a.dial === 1 && a.rate < 0.0012 && speed > 0.0005 && speed < 0.002, `rate ${a.rate.toFixed(5)}, tau/s ${speed.toFixed(5)}`);
    await page.evaluate(() => { window.__live.sound.meter.most = 0; });
    await page.keyboard.down('Slash');
    await sleep(2600);
    const gap = await page.evaluate(() => window.__live.harness.ctx.kinematics.hammerGap[55]);
    const e = (await strikes()).at(-1);
    const now = await info();
    check('a strike in slow motion arrives in about a second', e.note === 56 && now.tau > e.tau && gap > -3, `gap ${gap.toFixed(2)} mm, ${((now.tau - e.tau) * 1000).toFixed(2)} ms past touch`);
    await page.screenshot({ path: path.join(out, 'slow_strike.png') });
    await page.keyboard.up('Slash');
    // halfway: the sound comes back up with the picture
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 165, { steps: 8 });
    await page.mouse.up();
    await sleep(1500);
    const c = await info();
    check('the dial runs continuously', c.dial > 0.1 && c.dial < 0.4 && c.rate > 0.05 && c.rate < 0.6, `dial ${c.dial.toFixed(2)}, rate ${c.rate.toFixed(3)}`);
    await page.screenshot({ path: path.join(out, 'slow_half.png') });
    await page.mouse.click(x, y, { count: 2 });
    await sleep(1500);
    check('double click returns to real time', (await info()).rate > 0.98);
  }

  // ---------------------------------------------------------------- replay
  if (parts.includes('replay')) {
    await page.keyboard.press('KeyT');
    await sleep(2500);
    s = await info();
    check('T replays the film', s.mode === 'film' && s.t > 1.5 && s.t < 4 && s.stats.filmStarts === 2, `t=${s.t.toFixed(2)}`);
    const restored = await page.evaluate(() => window.__live.harness.ctx.physics.perf.strikes.length === window.__live.harness.ctx.score.notes.length && !window.__live.harness.ctx.physics.live);
    check('the film score is back after playing', restored);
    await page.screenshot({ path: path.join(out, 'replay.png') });
    await page.keyboard.press('KeyE');
    await sleep(900);
    s = await info();
    check('E leaves the film for explore mode', s.mode === 'explore' && s.audio === 'running');
    await page.screenshot({ path: path.join(out, 'explore_mid_film.png') });
  }

  // ---------------------------------------------------------------- what a frame costs
  if (parts.includes('cost')) {
    report.cost = await page.evaluate(async () => {
      const h = window.__live.harness;
      const gl = h.renderer.getContext();
      const px = new Uint8Array(4);
      h.setResolutionScale(1, { automatic: false });
      const timed = async (opts) => {
        let sum = 0;
        for (let i = 0; i < 8; i++) {
          const a = performance.now();
          h.renderLive(typeof opts === 'function' ? opts(i) : opts);
          h.renderer.setRenderTarget(null);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          if (i > 1) sum += performance.now() - a;
          await new Promise((r) => setTimeout(r, 0));
        }
        return +(sum / 6).toFixed(1);
      };
      const film = {};
      for (const t of [0, 2, 5, 9, 13, 17, 21, 25, 29, 33, 37, 40, 43, 47]) film[t] = await timed((i) => ({ t: t + i / 60 }));
      const stats = h.stats?.();
      return { msAtFullResolution: film, stats };
    });
    console.log('frame cost, ms at 1080x1350', JSON.stringify(report.cost.msAtFullResolution));
    report.fps.worstFull = 1000 / Math.max(...Object.values(report.cost.msAtFullResolution));
  }

  const end = await info();
  report.stats = end.stats;
  report.failures = await page.evaluate(() => window.__live.sound.failures);
  check('no page errors', !report.errors.length && !report.failures.length, [...report.errors, ...report.failures].join(' | ').slice(0, 400));
} finally {
  clearTimeout(killer);
  await browser?.close().catch(() => {});
  server?.close();
  release();
}
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
const failed = report.checks.filter((c) => !c.ok).length;
console.log(`fps ${JSON.stringify(report.fps, (k, v) => (typeof v === 'number' ? +v.toFixed(1) : v))}`);
console.log(`ready ${report.readySeconds?.toFixed(1)} s | ${report.gpu} | ${report.checks.length - failed}/${report.checks.length} checks passed`);
process.exitCode = failed ? 1 : 0;
