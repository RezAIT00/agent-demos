// Playwright test suite for ship.html: drives the real page in Edge on the real GPU and
// proves that every interactive feature does what it says.
//
//   node tests/test.mjs            (writes tests/results.json, tests/output.txt, tests/shots/*.png)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { openPage, waitReady, root } from '../tools/harness.mjs';

const here = path.join(root, 'tests'), shots = path.join(here, 'shots');
fs.rmSync(shots, { recursive: true, force: true });
fs.mkdirSync(shots, { recursive: true });
const lines = [], results = [];
const say = s => { console.log(s); lines.push(s); };
async function test(name, fn) {
  const t0 = Date.now();
  try {
    const detail = await fn();
    results.push({ name, pass: true, detail, ms: Date.now() - t0 });
    say(`PASS  ${name}${detail ? '  — ' + detail : ''}`);
  } catch (e) {
    results.push({ name, pass: false, detail: String(e.message || e), ms: Date.now() - t0 });
    say(`FAIL  ${name}  — ${e.message || e}`);
  }
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };

const W = 1920, H = 1080;
const live = await openPage({ width: W, height: H, log: false });
const { page, logs } = live;
await waitReady(page);
const sleep = ms => page.waitForTimeout(ms);
const snap = name => page.screenshot({ path: path.join(shots, name + '.png') });
const ev = (fn, arg) => page.evaluate(fn, arg);
const state = () => ev(() => {
  const S = window.SP, c = S.director.controls, l = c.live, cur = c.current();
  const sp = c.toShip(cur.pos, cur.frame);
  return {
    mode: c.mode, frame: cur.frame, pos: cur.pos.toArray(), ship: sp.toArray(), az: c.orbit.az, dist: c.orbit.dist, zone: c.walk.zone, flying: !!c.flight, poi: c.poi && c.poi.id,
    room: S.director.lastRoom, under: S.director.lastUnder, preset: l.preset, tod: l.tod, moon: l.moon, wind: l.W.wind, windT: l.Wt.wind, cloudT: l.Wt.cloudCover, visT: l.Wt.vis, rainT: l.Wt.rain,
    royal: l.Wt.sails.royal, lights: l.lights, quality: l.quality, fps: l.fps, t: l.t, film: l.film.playing, filmT: l.film.t, render: [S.pipe.w, S.pipe.h],
    camWorld: S.director.camera.position.toArray(), shipMatrix: S.director.shipM.elements.slice(),
  };
});
const settle = async () => { for (let i = 0; i < 80; i++) { if (!(await state()).flying) return; await sleep(150); } throw new Error('flight did not finish'); };
const drag = async (dx, dy) => { await page.mouse.move(700, 540); await page.mouse.down(); await page.mouse.move(700 + dx, 540 + dy, { steps: 12 }); await page.mouse.up(); };
const hold = async (key, ms) => { await page.keyboard.down(key); await sleep(ms); await page.keyboard.up(key); await sleep(120); };
const click = id => page.click(`[data-id="${id}"]`);
const slide = (id, v) => ev(({ id, v }) => { const e = document.querySelector(`[data-id="${id}"]`); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, { id, v });
const lum = () => ev(() => { const c = document.createElement('canvas'); c.width = 240; c.height = 135; const g = c.getContext('2d'); g.drawImage(window.SP.canvas, 0, 0, 240, 135); const d = g.getImageData(0, 0, 240, 135).data; let s = 0, hi = 0; for (let i = 0; i < d.length; i += 4) { const v = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; s += v; if (v > 140) hi++; } return { mean: s / (d.length / 4), bright: hi }; });

say(`Storm Petrel interactive tests · ${new Date().toISOString()}`);
await sleep(3500);

await test('page boots on the real GPU with no errors', async () => {
  const gpu = await ev(() => window.__gpu);
  ok(/NVIDIA|AMD|Intel/.test(gpu) && !/SwiftShader/i.test(gpu), 'software renderer: ' + gpu);
  const bad = logs.filter(l => /^\[(error|pageerror)\]/.test(l) && !/X4000/.test(l));
  ok(!bad.length, bad.slice(0, 3).join(' | '));
  await snap('00_boot');
  return gpu.replace(/^ANGLE \(NVIDIA, /, '').replace(/ Direct3D.*$/, '');
});
await test('sound starts only after the first click and then plays', async () => {
  const before = await ev(() => !!window.SP.director.sound.ctx);
  ok(!before, 'an audio context existed before any gesture');
  await page.mouse.click(600, 300);
  await sleep(1800);
  const r = await ev(() => ({ st: window.SP.director.sound.ctx.state, rate: window.SP.director.sound.ctx.sampleRate, level: window.SP.director.sound.level() }));
  ok(r.st === 'running', 'context is ' + r.st); ok(r.level > 0.001, 'silent: ' + r.level);
  return `AudioContext running at ${r.rate} Hz, analyser rms ${r.level.toFixed(3)}`;
});
await test('mute, volume and score controls change the output', async () => {
  await click('tab-view');
  await ev(() => { const e = document.querySelector('[data-id="sound-on"]'); e.click(); });
  await sleep(900);
  const muted = await ev(() => window.SP.director.sound.level());
  await ev(() => { document.querySelector('[data-id="sound-on"]').click(); });
  await slide('volume', 0.4);
  await sleep(900);
  const r = await ev(() => ({ level: window.SP.director.sound.level(), gain: window.SP.director.sound.engine.userGain.gain.value }));
  ok(muted < 0.0006, 'mute left level ' + muted); ok(r.level > muted * 3, 'unmute stayed quiet'); ok(Math.abs(r.gain - 0.4) < 0.01, 'volume gain ' + r.gain);
  await slide('volume', 0.85);
  await ev(() => document.querySelector('[data-id="music"]').click());
  const music = await ev(() => window.SP.director.sound.music);
  await ev(() => document.querySelector('[data-id="music"]').click());
  ok(music === false, 'score toggle did nothing');
  return `muted rms ${muted.toExponential(1)}, restored ${r.level.toFixed(3)}`;
});
await test('the ship’s bell button strikes four strokes', async () => {
  await click('bell'); await sleep(300);
  const n = await ev(() => window.SP.director.controls.live.bellStrikes.length);
  ok(n >= 4, 'strokes queued: ' + n);
  return `${n} strokes queued, clapper animated from the same list`;
});
await test('orbit camera: drag rotates, wheel zooms', async () => {
  await click('mode-orbit'); await sleep(300);
  const a = await state(); await drag(220, 40); await sleep(250); const b = await state();
  await page.mouse.move(700, 540); await page.mouse.wheel(0, 500); await sleep(300); const c = await state();
  ok(Math.abs(b.az - a.az) > 0.5, 'azimuth unchanged'); ok(c.dist > b.dist * 1.2, 'distance unchanged');
  return `azimuth ${a.az.toFixed(2)} → ${b.az.toFixed(2)} rad, distance ${b.dist.toFixed(0)} → ${c.dist.toFixed(0)} m`;
});
await test('free-fly camera: W flies forward, E climbs, drag looks', async () => {
  await click('mode-fly'); await sleep(300);
  const a = await state(); await hold('KeyW', 1100); const b = await state(); await hold('KeyE', 800); const c = await state();
  const moved = Math.hypot(b.pos[0] - a.pos[0], b.pos[1] - a.pos[1], b.pos[2] - a.pos[2]);
  ok(c.mode === 'fly', 'mode ' + c.mode); ok(moved > 2, 'moved only ' + moved.toFixed(2)); ok(c.pos[1] > b.pos[1] + 1, 'did not climb');
  await snap('01_freefly');
  return `flew ${moved.toFixed(1)} m, climbed ${(c.pos[1] - b.pos[1]).toFixed(1)} m`;
});

const EXPECT_ROOM = { figurehead: 0, bowwave: 0, helm: 0, maintop: 0, cabin: 1, galley: 3, focsle: 4, hold: 5, waterline: 0, keel: 0 };
await click('tab-places');
for (const id of Object.keys(EXPECT_ROOM)) {
  await test(`point of interest: smooth flight to ${id}`, async () => {
    await click('tab-places');
    const a = await state();
    await click('poi-' + id);
    // sample the path on the way: it must move continuously, without teleporting
    const track = [];
    for (let i = 0; i < 80; i++) { const s = await state(); track.push(s); if (!s.flying && i > 2) break; await sleep(110); }
    await settle(); await sleep(900);
    const s = await state();
    const want = await ev(id => { const c = window.SP.director.controls; const p = c.poi; const cur = c.current(); const v = cur.pos.clone().set(...p.pos); return { pos: p.pos, frame: p.frame }; }, id);
    const err = Math.hypot(s.pos[0] - want.pos[0], s.pos[1] - want.pos[1], s.pos[2] - want.pos[2]);
    ok(s.poi === id, 'poi is ' + s.poi); ok(err < 0.6, `ended ${err.toFixed(2)} m from the mark`); ok(s.room === EXPECT_ROOM[id], `room ${s.room}, expected ${EXPECT_ROOM[id]}`);
    if (id === 'keel') ok(s.under === 1, 'not under water'); if (id === 'waterline') ok(s.under === 2, 'lens does not straddle the surface: ' + s.under);
    const flying = track.filter(x => x.flying).length;
    ok(flying >= 3, 'no flight in between');
    await snap('02_poi_' + id);
    return `arrived within ${err.toFixed(2)} m, compartment ${s.room}, under=${s.under}`;
  });
}

await test('walk mode on deck: walking moves along the planks and the view rides the ship', async () => {
  await click('preset-trade').catch(() => {});
  await ev(() => { const c = window.SP.director.controls; c.poi = null; c.placeWalker('main', -3.0, 3.2, 0, 0); });
  await sleep(500);
  const a = await state(); await hold('KeyW', 1500); const b = await state();
  ok(b.zone === 'main', 'zone ' + b.zone); ok(b.ship[0] - a.ship[0] > 1.2, 'walked only ' + (b.ship[0] - a.ship[0]).toFixed(2));
  // standing still: fixed in the ship's frame while the ship carries her through the world and rolls
  const s1 = await state(); await sleep(2000); const s2 = await state();
  const drift = Math.hypot(s2.ship[0] - s1.ship[0], s2.ship[1] - s1.ship[1], s2.ship[2] - s1.ship[2]);
  const m = s2.shipMatrix.reduce((acc, v, i) => acc + Math.abs(v - s1.shipMatrix[i]), 0);
  ok(drift < 0.06, 'slid across the deck ' + drift.toFixed(3)); ok(m > 0.002, 'ship did not move');
  await snap('03_walk_deck');
  return `walked ${(b.ship[0] - a.ship[0]).toFixed(1)} m forward; standing drift ${(drift * 1000).toFixed(0)} mm while the hull moved`;
});
const walkRoute = (name, zone, x, z, yaw, goal, ms, shot) => test('walk below decks: ' + name, async () => {
  await ev(o => window.SP.director.controls.placeWalker(o.zone, o.x, o.z, o.yaw, -0.1), { zone, x, z, yaw });
  await sleep(400);
  const seen = [zone];
  await page.keyboard.down('KeyW');
  for (let i = 0; i < ms / 200; i++) { await sleep(200); const s = await state(); if (seen[seen.length - 1] !== s.zone) seen.push(s.zone); if (s.zone === goal) break; }
  await sleep(500);
  await page.keyboard.up('KeyW'); await sleep(500);
  const s = await state();
  ok(seen.includes(goal), 'path was ' + seen.join(' → '));
  await snap(shot);
  return seen.join(' → ');
});
await walkRoute('through the poop-break door into the saloon', 'main', -14.4, 1.15, Math.PI, 'saloon', 7000, '04_walk_saloon');
await walkRoute('from the saloon into the great cabin', 'saloon', -22.6, -0.66, Math.PI, 'cabin', 6000, '05_walk_cabin');
await walkRoute('through the fo’c’sle door', 'main', 19.4, -2.1, 0, 'focsle', 7000, '06_walk_focsle');
await walkRoute('through the galley door', 'main', 3.15, -3.9, Math.PI / 2, 'galley', 7000, '07_walk_galley');
await walkRoute('up the poop ladder', 'main', -13.6, 3.55, Math.PI, 'poop', 8000, '08_walk_poop');
await walkRoute('up the fo’c’sle ladder', 'main', 18.6, -3.1, 0, 'fdeck', 8000, '08b_walk_focsle_deck');
await walkRoute('down the main hatch into the hold', 'main', -4.6, 0.55, Math.PI, 'hold', 14000, '09_walk_hold');

await click('mode-orbit');
await ev(() => window.SP.director.controls.jumpTo('bowwave'));
await ev(() => { const c = window.SP.director.controls; c.poi = null; c.setOrbit(c.fly.pos.clone().set(52, 16, 46), c.fly.pos.clone().set(0, 9, 0), 'yaw'); c.fov = 46; });
await click('tab-sky');
for (const [id, wind] of [['calm', 2.6], ['trade', 9.6], ['fog', 3.8], ['gale', 24.0], ['clearing', 11.5]]) {
  await test(`weather preset: ${id}`, async () => {
    await click('preset-' + id);
    await sleep(7000);
    const s = await state();
    ok(s.preset === id, 'preset ' + s.preset); ok(Math.abs(s.windT - wind) < 0.01, 'target wind ' + s.windT); ok(Math.abs(s.wind - wind) < Math.max(1.6, wind * 0.12), `wind only reached ${s.wind.toFixed(1)}`);
    await snap('10_weather_' + id);
    return `wind ${s.wind.toFixed(1)} m/s, visibility ${Math.round(s.visT)} m, clock ${s.tod.toFixed(1)} h`;
  });
}
await test('wind slider: Beaufort 0–11 drives sea and sail plan', async () => {
  await click('preset-trade'); await sleep(1500);
  await slide('wind', 10); const a = await state();
  await slide('wind', 2); const b = await state();
  ok(Math.abs(a.windT - 0.836 * Math.pow(10, 1.5)) < 0.05, 'B10 wind ' + a.windT); ok(a.royal < 0.01, 'royals still set in B10'); ok(b.royal > 0.99, 'royals not set in B2');
  const hs = await ev(() => { const l = window.SP.director.controls.live; l.setOverride('wind', 10); const x = l.Wt.seaHs; l.setOverride('wind', 2); return [x, l.Wt.seaHs]; });
  ok(hs[0] > hs[1] * 20, 'wave height did not follow');
  return `B10 → ${a.windT.toFixed(1)} m/s, Hs ${hs[0].toFixed(1)} m, royals furled; B2 → Hs ${hs[1].toFixed(2)} m, royals set`;
});
await test('cloud, fog and rain sliders', async () => {
  await click('preset-trade'); await sleep(800);
  await slide('cloud', 0.95); await slide('fog', 0.9); await slide('rain', 0.7);
  const s = await state();
  ok(Math.abs(s.cloudT - 0.95) < 1e-3, 'cloud ' + s.cloudT); ok(s.visT < 450, 'visibility ' + s.visT); ok(Math.abs(s.rainT - 0.7) < 1e-3, 'rain ' + s.rainT);
  await sleep(6500); await snap('11_sliders');
  return `cloud 95 %, visibility ${Math.round(s.visT)} m, rain 70 %`;
});
await test('time slider and dawn / noon / sunset / night buttons', async () => {
  await click('preset-trade'); await sleep(2500);
  await slide('tod', 14.25); const a = await state(); ok(Math.abs(a.tod - 14.25) < 0.02, 'slider ' + a.tod);
  const out = [];
  for (const [id, h] of [['dawn', 5.95], ['noon', 12], ['sunset', 18.15], ['night', 23.2]]) {
    await click('tod-' + id); await sleep(5200);
    const s = await state(); ok(Math.abs(s.tod - h) < 0.15, `${id}: ${s.tod.toFixed(2)}`);
    await snap('12_time_' + id); out.push(`${id} ${s.tod.toFixed(2)}`);
  }
  return out.join(', ');
});
await test('moon phase slider', async () => {
  await click('preset-trade'); await sleep(2500);
  await slide('tod', 4.4); await sleep(2500);                          // the moon well up, the sun far down
  await ev(() => { window.SP.director.controls.live.paused = true; });
  await slide('moon', 0.5); await sleep(1100); const a = await lum(); await snap('12b_full_moon');
  await slide('moon', 0.02); await sleep(1100); const b = await lum(); await snap('12c_new_moon');
  const s = await state();
  ok(Math.abs(s.moon - 0.02) < 1e-3, 'phase ' + s.moon); ok(a.mean > b.mean * 1.03, `full moon ${a.mean.toFixed(2)} is not brighter than new moon ${b.mean.toFixed(2)}`);
  await slide('moon', 0.64); await ev(() => { window.SP.director.controls.live.paused = false; });
  return `full-moon frame mean ${a.mean.toFixed(1)}, new-moon ${b.mean.toFixed(1)}`;
});
await test('cycle mode runs the clock and rings the watches', async () => {
  await slide('tod', 11.9);
  await ev(() => document.querySelector('[data-id="cycle"]').click());
  const a = await state(); await sleep(3000); const b = await state();
  const bells = await ev(() => window.SP.director.controls.live.bellStrikes.length);
  await ev(() => document.querySelector('[data-id="cycle"]').click());
  ok(((b.tod - a.tod + 24) % 24) > 0.35, 'clock stood still'); ok(bells > 0, 'no bell at the half hour');
  return `${a.tod.toFixed(2)} h → ${b.tod.toFixed(2)} h in 3 s`;
});
await test('light switches: lanterns, cabin lamps, lighthouse', async () => {
  await click('preset-fog'); await click('tod-night'); await sleep(6000);
  await ev(() => { const c = window.SP.director.controls; c.mode = 'orbit'; c.poi = null; c.setOrbit(c.fly.pos.clone().set(-52, 8, 20), c.fly.pos.clone().set(-14, 5, 0), 'yaw'); c.fov = 50; });
  await click('tab-light'); await sleep(1500);
  await ev(() => { window.SP.director.controls.live.paused = true; }); await sleep(900);
  const toggle = id => ev(id => document.querySelector(`[data-id="light-${id}"]`).click(), id);
  const on = await lum(); await snap('13_lights_on');
  await toggle('lantern'); await sleep(1500); const noLantern = await lum(); await snap('14_lanterns_off');
  await toggle('cabin'); await sleep(1500); const noCabin = await lum(); await snap('15_cabin_off');
  const emit = await ev(() => window.SP.director.controls.live.lights);
  const lhOn = await ev(() => window.SP.pipe.mFog.uniforms.uLHInfo.value.x);
  await toggle('lighthouse'); await sleep(900);
  const lhOff = await ev(() => window.SP.pipe.mFog.uniforms.uLHInfo.value.x);
  await toggle('lantern'); await toggle('cabin'); await toggle('lighthouse');
  await ev(() => { window.SP.director.controls.live.paused = false; });
  ok(on.bright > noLantern.bright || on.mean > noLantern.mean * 1.02, `lanterns made no difference (${on.mean.toFixed(2)} / ${noLantern.mean.toFixed(2)})`);
  ok(noLantern.bright > noCabin.bright || noLantern.mean > noCabin.mean * 1.005, `cabin lamps made no difference (${noLantern.mean.toFixed(2)} / ${noCabin.mean.toFixed(2)})`);
  ok(!emit.lantern && !emit.cabin, 'toggles not applied'); ok(lhOn > 0 && lhOff === 0, `lighthouse intensity ${lhOn} → ${lhOff}`);
  return `mean brightness ${on.mean.toFixed(1)} → ${noLantern.mean.toFixed(1)} (lanterns off) → ${noCabin.mean.toFixed(1)} (cabin off); beam ${lhOn.toFixed(0)} → ${lhOff}`;
});
await test('lightning strikes in the gale, with thunder queued after its flight time', async () => {
  await click('tab-sky'); await click('preset-gale'); await sleep(4000);
  const r = await ev(async () => {
    const l = window.SP.director.controls.live, s = window.SP.director.sound, seen = [];
    const orig = s.trigger.bind(s);
    s.trigger = (e, now) => { if (e.type === 'thunder') seen.push({ delay: e.at - now, expect: e.dist / 343 }); orig(e, now); };
    const strike = l.strikeNow(900, 30);
    await new Promise(res => setTimeout(res, 250));
    s.trigger = orig;
    return { seen, flash: !!l.flashAt(strike.t + 0.01) };
  });
  ok(r.flash, 'no flash'); ok(r.seen.length >= 1, 'no thunder queued');
  ok(Math.abs(r.seen[0].delay - r.seen[0].expect) < 0.1, `delay ${r.seen[0].delay.toFixed(3)} s, expected ${r.seen[0].expect.toFixed(3)}`);
  await ev(() => window.SP.director.controls.live.strikeNow(700, -40)); await sleep(40); await snap('16_lightning');
  return `900 m → thunder after ${r.seen[0].delay.toFixed(2)} s (distance / 343 m/s = ${r.seen[0].expect.toFixed(2)} s)`;
});
await click('preset-trade'); await sleep(3000);
await ev(() => { const c = window.SP.director.controls; c.mode = 'orbit'; c.poi = null; c.setOrbit(c.fly.pos.clone().set(52, 16, 46), c.fly.pos.clone().set(0, 9, 0), 'yaw'); c.fov = 46; });
await test('fps readout shows the live frame rate', async () => {
  await sleep(1500);
  const txt = await page.textContent('[data-id="fps"]');
  ok(/^\d+ fps$/.test(txt.trim()), 'readout "' + txt + '"');
  return txt.trim();
});
const perf = {};
for (const q of ['performance', 'high', 'ultra']) {
  await test(`quality ${q}: switches and renders at 1920×1080`, async () => {
    await click('tab-view'); await click('quality-' + q); await sleep(4000);
    const s = await state();
    const scale = { performance: 0.75, high: 1.0, ultra: 1.3 }[q];
    ok(s.quality === q, 'quality ' + s.quality); ok(Math.abs(s.render[0] - Math.round(W * scale)) <= 2, `internal width ${s.render[0]}`);
    const scenes = {};
    // the same four views for every setting: open sea, a gale at night, below decks, the bow
    for (const [name, setup] of [['trade_exterior', { preset: 'trade', poi: null }], ['gale_night', { preset: 'gale', poi: null }], ['captains_cabin', { preset: 'trade', poi: 'cabin' }], ['bow_wave', { preset: 'trade', poi: 'bowwave' }]]) {
      await ev(o => { const c = window.SP.director.controls; c.live.setPreset(o.preset, { instant: true }); if (o.poi) c.jumpTo(o.poi); else { c.flight = null; c.mode = 'orbit'; c.poi = null; c.setOrbit(c.fly.pos.clone().set(52, 16, 46), c.fly.pos.clone().set(0, 9, 0), 'yaw'); c.fov = 46; } }, setup);
      await sleep(3200);
      const rafFps = await ev(() => window.SP.director.controls.live.fps);
      const bench = await ev(q => window.__bench(q, 150, 1920, 1080), q);
      scenes[name] = { liveFps: +rafFps.toFixed(1), benchFps: bench.fps, msPerFrame: bench.msPerFrame };
    }
    perf[q] = scenes;
    await ev(() => { const c = window.SP.director.controls; c.live.setPreset('trade', { instant: true }); });
    await sleep(500); await snap('17_quality_' + q);
    const worst = Math.min(...Object.values(scenes).map(v => v.benchFps));
    ok(q !== 'high' || worst >= 30, `high fell to ${worst} fps`);
    return Object.entries(scenes).map(([k, v]) => `${k} ${v.benchFps.toFixed(0)}`).join(', ') + ' fps';
  });
}
await ev(() => window.SP.director.controls.live.setQuality('high'));
await test('photo mode hides the interface and H brings it back', async () => {
  await page.keyboard.press('KeyH'); await sleep(700);
  const hidden = await ev(() => ({ cls: document.body.classList.contains('photo'), op: [...document.querySelectorAll('.hud')].map(e => +getComputedStyle(e).opacity) }));
  await sleep(2600); await snap('18_photo_mode');
  await page.keyboard.press('KeyH'); await sleep(700);
  const back = await ev(() => +getComputedStyle(document.querySelector('.panel')).opacity);
  ok(hidden.cls && hidden.op.every(v => v < 0.05), 'interface still visible'); ok(back > 0.9, 'interface did not return');
  return `${hidden.op.length} interface elements hidden`;
});
await test('save picture downloads a PNG', async () => {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.keyboard.press('KeyP')]);
  const f = path.join(shots, '19_saved_picture.png'); await dl.saveAs(f);
  const b = fs.readFileSync(f); ok(b.length > 100000 && b.slice(1, 4).toString() === 'PNG', 'bad file');
  return `${(b.length / 1048576).toFixed(1)} MB PNG`;
});
await test('the film plays in the page and Esc returns', async () => {
  await click('tab-view'); await click('film'); await sleep(3200);
  const a = await state(); await snap('20_film_playing');
  await page.keyboard.press('Escape'); await sleep(600);
  const b = await state();
  ok(a.film && a.filmT > 1.5, 'film time ' + a.filmT); ok(!b.film, 'Esc did not stop it');
  return `reached ${a.filmT.toFixed(1)} s`;
});
await test('no console errors during the whole session', async () => {
  const bad = logs.filter(l => /^\[(error|pageerror)\]/.test(l) && !/X4000/.test(l));
  ok(!bad.length, bad.length + ' errors: ' + bad.slice(0, 3).join(' | ').slice(0, 600));
});
await live.close();

// ---- the deterministic render hooks ---------------------------------------
let pcmGot = [];
const open2 = () => openPage({ width: W, height: H, query: '?bench', log: false, handlers: { '/pcm': b => { pcmGot.push(crypto.createHash('sha256').update(b).digest('hex')); } } });
const FRAMES = [4.0, 12.45, 20.5, 30.9, 41.0, 55.0];
const frameHashes = (pg, order) => pg.evaluate(async order => {
  window.SP.director.filmOpts = { samples: 4 };
  const out = {};
  for (const t of order) {
    window.renderAt(t);
    const gl = window.SP.canvas.getContext('webgl2'), px = new Uint8Array(1920 * 1080 * 4);
    gl.readPixels(0, 0, 1920, 1080, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', px))].map(b => b.toString(16).padStart(2, '0')).join('');
    (out[t] || (out[t] = [])).push(h);
  }
  return out;
}, order);
const A = await open2(); await waitReady(A.page);
let first;
await test('renderAt(t) is identical regardless of render order', async () => {
  const order = [...FRAMES, ...[...FRAMES].reverse(), 41.0, 4.0, 55.0, 12.45, 12.45, 30.9, 20.5];
  const r = await frameHashes(A.page, order);
  for (const t of FRAMES) ok(new Set(r[t]).size === 1, `t=${t} gave ${new Set(r[t]).size} different pictures`);
  first = r;
  return `${FRAMES.length} times, ${order.length} renders in shuffled order, all bit-identical`;
});
await test('renderAudio() returns identical 48 kHz stereo float PCM on every call', async () => {
  pcmGot = [];
  let info;
  for (let i = 0; i < 2; i++) info = await A.page.evaluate(async () => { const a = await window.renderAudio(); await fetch('/pcm', { method: 'POST', body: new Uint8Array(a.pcm.buffer) }); return { sr: a.sampleRate, ch: a.channels, frames: a.frames, type: a.pcm.constructor.name, lufs: a.integrated }; });
  ok(info.sr === 48000 && info.ch === 2 && info.frames === 2880000 && info.type === 'Float32Array', JSON.stringify(info));
  ok(pcmGot.length === 2 && pcmGot[0] === pcmGot[1], 'two calls differ');
  return `sha256 ${pcmGot[0].slice(0, 16)}… twice, ${info.lufs.toFixed(1)} LUFS`;
});
await test('rig check: every line starts and ends on a real fitting', async () => {
  const r = await A.page.evaluate(() => window.__rigCheck());
  fs.writeFileSync(path.join(here, 'rigcheck.json'), JSON.stringify(r, null, 1));
  ok(r.errors.length === 0, r.errors.slice(0, 5).join('; '));
  return `${r.ropes} ropes (${r.lines} lines), ${r.byKind.blocks} blocks, ${r.byKind.deadeyes} deadeyes, ${r.checkedEnds} ends checked, largest gap ${(r.maxEndGap * 1000).toFixed(3)} mm`;
});
await test('physics sees the same sea the picture shows (CPU vs GPU wave heights)', async () => {
  const out = [];
  for (const t of [13.0, 43.0]) {
    const r = await A.page.evaluate(t => { window.renderAt(t); return window.__heightCheck(t); }, t);
    out.push(`t=${t}: rms error ${r.rmsErr.toFixed(2)} m on a sea of rms height ${r.rmsGPU.toFixed(2)} m`);
    ok(r.rmsErr < 0.7, 'rms error ' + r.rmsErr);
  }
  return out.join('; ');
});
await A.close();
const B = await open2(); await waitReady(B.page);
await test('renderAt(t) is identical in a fresh browser session', async () => {
  const r = await frameHashes(B.page, [55.0, 20.5, 4.0]);
  for (const t of [55.0, 20.5, 4.0]) ok(r[t][0] === first[t][0], `t=${t} differs between sessions`);
  return '3 frames match the first session bit for bit';
});
await B.close();

await test('pure code: no asset files, data URIs, blobs or baked tables in ship.html', async () => {
  const html = fs.readFileSync(path.join(root, 'ship.html'), 'utf8');
  const urls = [...new Set(html.match(/https?:\/\/[^\s"'<>)`]+/g) || [])];
  ok(urls.every(u => /^https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.170\.0\//.test(u) || /^http:\/\/www\.w3\.org\//.test(u)), 'external urls: ' + urls.join(' '));
  ok(!/data:(image|audio|video|font|application)\//i.test(html), 'data URI');
  ok(!/[A-Za-z0-9+/]{240,}={0,2}/.test(html), 'long base64 run');
  ok(!/\b(TextureLoader|ImageLoader|FileLoader|GLTFLoader|FBXLoader|OBJLoader|AudioLoader|FontLoader|CubeTextureLoader|decodeAudioData|new Image\()\b/.test(html), 'a loader or decoder is used');
  ok(!/url\(\s*['"]?(?!#)[a-z0-9_./-]+\.(png|jpe?g|webp|svg|gif|woff2?|ttf)/i.test(html), 'asset url in CSS');
  const arrays = html.match(/\[(\s*-?\d*\.?\d+(e-?\d+)?\s*,){200,}/g);
  ok(!arrays, 'large numeric array literal');
  const imports = [...html.matchAll(/^\s*import\s.+from\s+['"]([^'"]+)['"]/gm)].map(m => m[1]);
  ok(imports.every(i => i === 'three'), 'imports: ' + imports.join(', '));
  const longest = Math.max(...html.split('\n').map(l => l.length));
  return `${(html.length / 1024).toFixed(0)} KB of source, only import: three@0.170.0, longest line ${longest} characters`;
});

const passed = results.filter(r => r.pass).length;
say(`\n${passed}/${results.length} tests passed`);
say('\nframes per second at 1920×1080 (frame-time benchmark, 150 frames each; “live” is the on-screen readout):');
for (const q in perf) say(`  ${q.padEnd(12)}` + Object.entries(perf[q]).map(([k, v]) => `${k} ${v.benchFps.toFixed(0)} (live ${v.liveFps.toFixed(0)})`).join(' · '));
fs.writeFileSync(path.join(here, 'results.json'), JSON.stringify({ passed, total: results.length, perf, results }, null, 1));
fs.writeFileSync(path.join(here, 'output.txt'), lines.join('\n') + '\n');
process.exit(passed === results.length ? 0 : 1);
