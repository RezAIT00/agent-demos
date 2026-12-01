// Feature tests for castle.html. Drives the live page in the installed browser on the real GPU.
// Setup uses the page's test surface (teleport / look); every action under test is a real key,
// mouse or UI event, and every assertion reads the running world.
//   node tests/features.mjs [--only=substring[,substring...]] [--quality=high]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { launch, gpuInfo } from '../tools/browser.mjs';
import { startServer, ROOT } from '../tools/server.mjs';

const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7);
const quality = (process.argv.find((a) => a.startsWith('--quality=')) || '--quality=high').slice(10);
const SHOTS = path.join(ROOT, 'tests', 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });
// a full run leaves only its own screenshots behind
if (!only) for (const f of fs.readdirSync(SHOTS)) if (f.endsWith('.png')) fs.unlinkSync(path.join(SHOTS, f));

const { server, base } = await startServer();
const { browser, page, context, executablePath } = await launch({ width: 1600, height: 900 });
const consoleErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 600)); });
page.on('pageerror', (e) => consoleErrors.push('PAGEERROR ' + (e.stack || e.message)));
page.on('crash', () => { consoleErrors.push('PAGE CRASHED'); console.log('PAGE CRASHED'); });

const out = [];
const log = (s) => { console.log(s); out.push(s); };
const results = [];
class Fail extends Error {}
const ok = (cond, msg) => { if (!cond) throw new Fail(msg); };

const S = () => page.evaluate(() => window.__vm.state());
const ev = (fn, arg) => page.evaluate(fn, arg);
const sleep = (ms) => page.waitForTimeout(ms);
const shot = async (name) => { await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const tp = (x, y, z, yaw = 0, pitch = 0) => ev((a) => window.__vm.teleport(...a), [x, y, z, yaw, pitch]);
const hold = async (key, ms) => { await page.keyboard.down(key); await sleep(ms); await page.keyboard.up(key); };
const tap = async (key) => { await page.keyboard.press(key); await sleep(90); };
const waitFor = async (fn, arg, timeout = 15000, what = 'condition') => {
  try { await page.waitForFunction(fn, arg, { timeout, polling: 100 }); } catch { throw new Fail('timed out waiting for ' + what); }
};
const settle = async () => { await sleep(450); };
// (the simulation never steps more than 50 ms at once, so on a busy card it can run behind the clock: waits are generous)
const mechAt = async (id, v, timeout = 16000) => {
  try { await waitFor(([id, v]) => Math.abs(window.__vm.app.world.mech.get(id).value - v) < 0.001, [id, v], Math.max(timeout, 40000), `${id} to reach ${v}`); }
  catch (e) { throw new Fail(`${e.message} (it is at ${await ev((id) => window.__vm.app.world.mech.get(id).value, id)})`); }
};

// steer on foot through waypoints [[x, z], ...] by turning the head and holding W (and Shift)
async function walkRoute(points, { run = true, perPoint = 9000, reach = 0.75, label = 'route' } = {}) {
  await page.keyboard.down('KeyW');
  if (run) await page.keyboard.down('ShiftLeft');
  try {
    for (let i = 0; i < points.length; i++) {
      const [x, z] = points[i];
      const t0 = Date.now();
      for (;;) {
        const d = await ev(([x, z]) => { const p = window.__vm.app.player; const dx = x - p.pos.x, dz = z - p.pos.z; p.yaw = Math.atan2(-dx, -dz); return Math.hypot(dx, dz); }, [x, z]);
        if (d < reach) break;
        if (Date.now() - t0 > perPoint) {
          const s = await S();
          throw new Fail(`${label}: stuck before waypoint ${i} (${x.toFixed(1)}, ${z.toFixed(1)}) at ${s.pos.join(', ')}`);
        }
        await sleep(30);
      }
    }
  } finally {
    await page.keyboard.up('KeyW');
    if (run) await page.keyboard.up('ShiftLeft');
  }
}
async function walkForward(ms, run = false) {
  if (run) await page.keyboard.down('ShiftLeft');
  await hold('KeyW', ms);
  if (run) await page.keyboard.up('ShiftLeft');
  await sleep(250);
}
// stand at 'from', look at an interactable, confirm it lights up, and press E
async function useOn(id, from, { key = 'KeyE', shotName = null, look = null } = {}) {
  await tp(from[0], from[1], from[2]);
  await sleep(500);
  await ev(([id, look]) => { const it = window.__vm.interactable(id); const p = look || it.pos; window.__vm.lookAt(p[0], p[1], p[2]); }, [id, look]);
  await waitFor((id) => window.__vm.state().focus === id, id, 5000, `focus on ${id} (focus is ${(await S()).focus})`);
  const prompt = await ev(() => ({ shown: document.querySelector('#prompt').classList.contains('show'), text: document.querySelector('#prompt .text').textContent }));
  ok(prompt.shown && prompt.text.length > 3, `no prompt for ${id}`);
  if (shotName) { await sleep(300); await shot(shotName); }
  await tap(key);
  return prompt.text;
}

async function test(group, name, fn) {
  const full = `${group} · ${name}`;
  if (only && !only.toLowerCase().split(',').some((part) => full.toLowerCase().includes(part))) return;
  const t0 = Date.now();
  try {
    const note = await fn();
    results.push({ group, name, pass: true, note: note || '', ms: Date.now() - t0 });
    log(`  PASS  ${full}${note ? '  —  ' + note : ''}`);
  } catch (e) {
    results.push({ group, name, pass: false, note: e.message, ms: Date.now() - t0 });
    log(`  FAIL  ${full}  —  ${e instanceof Fail ? e.message : e.stack}`);
    try { await shot('FAIL_' + name.replace(/[^a-z0-9]+/gi, '_').slice(0, 50)); await ev(() => { const a = window.__vm.app; if (a.state === 'film' || a.state === 'tour') a.endTour(true); a.ui.closeAll(); if (a.player.mode === 'photo') a.togglePhoto(false); a.player.setMode('walk'); a.player.keys.clear(); }); } catch { /* page gone */ }
    for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'Space', 'KeyC']) await page.keyboard.up(k);
  }
}

log(`Vaelmorrow feature tests  ·  ${new Date().toISOString()}`);
const t0 = Date.now();
await page.goto(`${base}/castle.html?quality=${quality}`, { waitUntil: 'load' });
await page.waitForFunction(() => (window.__ready && window.__vm) || window.__error, null, { timeout: 240000, polling: 250 });
const bootSeconds = (Date.now() - t0) / 1000;
const gpu = await gpuInfo(page);
log(`browser: ${executablePath}`);
log(`WebGL renderer: ${await ev(() => window.__vm.app.pipe.gpuName)}`);
log(`quality: ${quality}   boot: ${bootSeconds.toFixed(1)} s`);
log('');

// a filtered run still has to leave the title screen the way a person would
if (only && !'boot title silent first click'.includes(only.toLowerCase())) { await page.click('#m-enter'); await sleep(900); }

// ============================================================ boot and title
await test('boot', 'runs on the real GPU, not a software rasteriser', async () => {
  const name = await ev(() => window.__vm.app.pipe.gpuName);
  ok(!/swiftshader|software|basic render/i.test(name) && !/swiftshader/i.test(gpu.renderer), name);
  return name.replace(/^ANGLE \(/, '').split(',')[1].trim();
});
await test('boot', 'title screen is shown with its menu', async () => {
  const s = await S();
  ok(s.app === 'title', 'state ' + s.app);
  const items = await page.locator('#menu button:visible').allTextContents();
  ok(items.length >= 5, 'menu items ' + items.length);
  await sleep(1200); await shot('01_title');
  return items.join(' / ').replace(/\s+/g, ' ');
});
await test('sound', 'is silent until the first click, then starts', async () => {
  const before = await ev(() => !!window.__vm.app.audio.engine);
  ok(!before, 'audio engine existed before any input');
  await page.click('#m-enter');
  await waitFor(() => window.__vm.app.audio.engine && window.__vm.app.audio.engine.ctx.state === 'running', null, 8000, 'AudioContext running');
  const s = await S(); ok(s.app === 'play', 'state ' + s.app);
  return 'AudioContext running at ' + (await ev(() => window.__vm.app.audio.engine.ctx.sampleRate)) + ' Hz';
});
await test('sound', 'beds are audible: analyser sees signal on the master bus', async () => {
  await sleep(2500);
  const rms = await ev(async () => { const E = window.__vm.app.audio.engine; const a = E.ctx.createAnalyser(); a.fftSize = 8192; E.master.connect(a); await new Promise((r) => setTimeout(r, 900)); const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); E.master.disconnect(a); return Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length); });
  ok(rms > 0.002, 'rms ' + rms);
  return 'rms ' + rms.toFixed(3);
});

await test('sound', 'wind rises with height, rain and fires are heard, the score follows the district', async () => {
  const at = async (x, y, z) => { await tp(x, y, z, 0, 0); await ev(() => window.__vm.app.player.setMode('fly')); await sleep(2600); const r = await ev(() => window.__vm.soundNow()); await ev(() => window.__vm.app.player.setMode('walk')); return r; };
  const low = await at(0, 1, 470), high = await at(30, 215, -190), gate = await at(0, 1.5, 103), cath = await at(-28, 2, -11);
  ok(high.windGain > low.windGain * 1.35, `wind ${low.windGain.toFixed(3)} -> ${high.windGain.toFixed(3)}`);
  ok(gate.fires >= 2, 'no torch crackle in the gate passage');
  ok(cath.theme === 'cathedral' && low.theme === 'bridge' && high.theme === 'spire', `themes ${low.theme}/${cath.theme}/${high.theme}`);
  await ev(() => window.__vm.app.game.setWeather('rain', true)); const wet = await at(0, 1, 470); await ev(() => window.__vm.app.game.setWeather('clear', true));
  ok(wet.rainGain > 0.15 && low.rainGain < 0.02, `rain ${low.rainGain} -> ${wet.rainGain}`);
  await tp(0, 0.02, 534, 0, 0.07);
  return `wind ${low.windGain.toFixed(2)} on the road, ${high.windGain.toFixed(2)} at 215 m; ${gate.fires} fires in the gate; themes ${low.theme}, ${cath.theme}, ${high.theme}`;
});

// ============================================================ walking and collision
await test('walk', 'gravity drops the pilgrim onto the road', async () => {
  await tp(0, 3.5, 505, 0, 0);
  await sleep(1300);
  const s = await S();
  ok(s.onGround && Math.abs(s.pos[1]) < 0.15, 'y ' + s.pos[1]);
  return `fell 3.5 m to y=${s.pos[1]}`;
});
await test('walk', 'W walks and Shift runs faster', async () => {
  await tp(0, 0.02, 505, 0, 0); await settle();
  const a = (await S()).pos; await walkForward(1500); const b = (await S()).pos;
  await tp(0, 0.02, 505, 0, 0); await settle();
  await walkForward(1500, true); const c = (await S()).pos;
  const w = 505 - b[2], r = 505 - c[2];
  ok(w > 4 && w < 9, 'walk distance ' + w.toFixed(2)); ok(r > w * 1.5, `run ${r.toFixed(2)} vs walk ${w.toFixed(2)}`);
  ok(Math.abs(a[0] - b[0]) < 0.4, 'drifted sideways');
  return `walk ${w.toFixed(1)} m, run ${r.toFixed(1)} m in 1.5 s`;
});
await test('walk', 'Space jumps and gravity brings you back', async () => {
  await tp(0, 0.02, 505); await settle();
  await page.keyboard.down('Space'); await sleep(260); const up = (await S()).pos[1]; await page.keyboard.up('Space'); await sleep(1100);
  const s = await S();
  ok(up > 0.5, 'apex ' + up); ok(s.onGround && Math.abs(s.pos[1]) < 0.15, 'did not land');
  return `rose to ${up.toFixed(2)} m`;
});
await test('walk', 'head bob moves the eye and can be switched off with B', async () => {
  const sample = async () => { await tp(0, 0.02, 505, 0, 0); await settle(); await page.keyboard.down('KeyW'); await sleep(500); const ys = []; for (let i = 0; i < 14; i++) { ys.push(await ev(() => window.__vm.app.camera.position.y - window.__vm.app.player.eyeY)); await sleep(45); } await page.keyboard.up('KeyW'); return Math.max(...ys) - Math.min(...ys); };
  const on = await sample(); await tap('KeyB'); const off = await sample(); await tap('KeyB');
  ok(on > 0.02, 'bob on amplitude ' + on); ok(off < 0.002, 'bob off amplitude ' + off);
  return `amplitude on ${on.toFixed(3)} m, off ${off.toFixed(3)} m`;
});
await test('walk', 'walking on from the starting point crosses onto the causeway (real keys, no running)', async () => {
  await tp(0, 0.02, 534.5, 0, 0.05); await sleep(700);
  await page.keyboard.down('KeyW');
  try { await waitFor(() => window.__vm.app.player.pos.z < 512 || window.__vm.app.player.pos.y < -3, null, 40000, 'the walk to reach the causeway'); }
  finally { await page.keyboard.up('KeyW'); }
  const s = await S();
  ok(s.pos[2] < 512 && Math.abs(s.pos[1]) < 0.2, `ended at ${s.pos.join(', ')}`);
  return `from z=534.5 to z=${s.pos[2].toFixed(1)}, feet at y=${s.pos[1].toFixed(2)}`;
});
await test('walk', 'the whole route is walkable on foot, in order, from the start to the summit', async () => {
  const goals = await ev(() => {
    const D = Object.fromEntries(window.__vm.app.ui.districts.map((d) => [d.id, d.pos]));
    const a = 33 * Math.PI / 180, nave = [-12 + Math.sin(a) * -20, 0, 14 + Math.cos(a) * -20];
    return [['start of the causeway', D.bridge], ['Vigil Gate', D.gate], ['Sootmarket Ward', D.ward], ["Keepers' Rest", D.graveyard], ['cathedral nave', nave], ['Cloister', D.cloister],
      ['Drowned Cistern', D.cistern], ['Weeping Aqueduct', D.aqueduct], ['Great Keep', D.keep], ['throne hall', D.throne], ['West Gallery', D.balcony], ["summit of Vael's Needle", D.spire]].map(([name, pos]) => ({ name, pos }));
  });
  // route.js is a comment block followed by one arrow function
  const source = fs.readFileSync(path.join(ROOT, 'tests', 'route.js'), 'utf8');
  const script = source.slice(source.indexOf('(goals) => {'));
  const legs = await page.evaluate(`(${script})(${JSON.stringify(goals)})`);
  const bad = legs.find((l) => !l.found || !l.walked);
  ok(!bad && legs.length === goals.length - 1, `broke at ${JSON.stringify(bad)}`);
  const metres = legs.reduce((n, l) => n + l.metres, 0), seconds = legs.reduce((n, l) => n + l.seconds, 0);
  return `${legs.length} legs, ${metres} m, ${(seconds / 60).toFixed(1)} min of walking with only W held, no teleport after the start: ${legs.map((l) => `${l.to} ${l.metres} m`).join(', ')}`;
});

await test('collision', 'the causeway parapet holds', async () => {
  await tp(0, 0.02, 492, -Math.PI / 2, 0); await settle();
  await walkForward(2600, true);
  const s = await S();
  ok(s.pos[0] > 5.4 && s.pos[0] < 6.35 && Math.abs(s.pos[1]) < 0.2, s.pos.join(','));
  return `stopped at x=${s.pos[0]} (parapet inner face 6.37)`;
});
await test('collision', 'the curtain wall stops you', async () => {
  await tp(30, 0.02, 94, Math.PI, 0); await settle();
  await walkForward(3200, true);
  const s = await S();
  ok(s.pos[2] > 96 && s.pos[2] < 106 && s.pos[1] < 1, s.pos.join(','));
  return `halted at z=${s.pos[2]}`;
});
await test('collision', 'cathedral piers and aisle walls are solid', async () => {
  const run = async (from, to, ms) => { const a = await ev(([f, t]) => { const F = window.__vm.app.ui.districts; return null; }, [from, to]); void a; await tp(...from); await settle(); await ev((t) => window.__vm.lookAt(t[0], t[1], t[2]), to); await walkForward(ms, true); return (await S()).pos; };
  const cf = await ev(() => { const c = { x: -12, z: 14, yaw: 33 * Math.PI / 180 }; const w = (x, y, z) => [c.x + Math.cos(c.yaw) * x + Math.sin(c.yaw) * z, y, c.z - Math.sin(c.yaw) * x + Math.cos(c.yaw) * z]; return { pierFrom: w(3, 0.1, -21), pier: w(8.4, 1.7, -21), wallFrom: w(12, 0.1, -17.5), wall: w(22, 1.7, -17.5) }; });
  const local = (p) => { const yaw = 33 * Math.PI / 180, dx = p[0] + 12, dz = p[2] - 14; return [Math.cos(yaw) * dx - Math.sin(yaw) * dz, Math.sin(yaw) * dx + Math.cos(yaw) * dz]; };
  // a round pier may be slid around, but never entered: track the closest approach to its axis
  await tp(...cf.pierFrom); await settle(); await ev((t) => window.__vm.lookAt(t[0], t[1], t[2]), cf.pier);
  await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW');
  let closest = 99;
  for (let i = 0; i < 34; i++) { const q = (await S()).pos; closest = Math.min(closest, Math.hypot(q[0] - cf.pier[0], q[2] - cf.pier[2])); await sleep(50); }
  await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
  ok(closest > 1.2 && closest < 1.5, 'closest approach to pier axis ' + closest.toFixed(2));
  const p2 = local(await run(cf.wallFrom, cf.wall, 1800));
  ok(p2[0] > 13.5 && p2[0] < 15.3, 'aisle wall, local x ' + p2[0].toFixed(2));
  return `never nearer than ${closest.toFixed(2)} m to the pier axis (collider 0.93 + body 0.34); wall stop x=${p2[0].toFixed(2)}`;
});
await test('collision', 'stepping off the road falls into the clouds and recovers', async () => {
  await tp(0, 0.02, 140, 0, -0.2); await sleep(1500);
  await walkForward(2600, true);
  await waitFor(() => { const s = window.__vm.state(); return s.onGround && s.pos[1] > -1; }, null, 9000, 'respawn');
  const s = await S();
  ok(s.pos[2] > 129.5, 'respawned beyond the open pit: ' + s.pos.join(','));
  return `raised drawbridge leaves the pit open; woke at z=${s.pos[2]}`;
});
await test('walk', 'stairs: climb to the wall walk', async () => {
  const route = await ev(() => { const ax = -21, az = 110.4, bx = -52, bz = 101; const d = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / d, uz = (bz - az) / d; let nx = -uz, nz = ux; if (nz > 0) { nx = -nx; nz = -nz; } const at = (along, off) => [ax + ux * along + nx * off, az + uz * along + nz * off]; return { start: at(1.4, 2.75), mid: at(12, 2.75), top: at(23.2, 2.75), walk: at(23.6, 0.6) }; });
  await tp(route.start[0], 0.05, route.start[1]); await settle();
  await walkRoute([route.mid, route.top, route.walk], { run: false, label: 'wall stair', perPoint: 12000 });
  await settle(); const s = await S();
  ok(s.pos[1] > 12.6, 'only reached y=' + s.pos[1]);
  await shot('02_wall_walk');
  return `y=${s.pos[1]} on the curtain wall`;
});
await test('walk', "the keep's spiral stair climbs 22 m to the throne hall", async () => {
  const c = [29, -123], pts = [];
  const a0 = -Math.PI * 0.75;
  for (let y = 0.5; y <= 22; y += 0.9) { const a = a0 + (y / 11) * Math.PI * 2; pts.push([c[0] + Math.cos(a) * 3.2, c[1] + Math.sin(a) * 3.2]); }
  pts.push([c[0] + Math.cos(a0) * 5.8, c[1] + Math.sin(a0) * 5.8], [20, -131]);
  await tp(c[0] + Math.cos(a0 - 0.2) * 4.2, 0.05, c[1] + Math.sin(a0 - 0.2) * 4.2); await settle();
  await walkRoute(pts, { run: false, label: 'keep spiral', reach: 0.8 });
  await settle(); const s = await S();
  ok(Math.abs(s.pos[1] - 22) < 0.3, 'y=' + s.pos[1]);
  return `arrived at y=${s.pos[1]}`;
});
await test('walk', "the High Spire's outer stair winds upward", async () => {
  const setup = await ev(() => ({ a0: Math.atan2(30, 12) }));
  const pts = [];
  const R = (y) => { const P = [[0, 14.2], [8, 12.6], [30, 11.2], [80, 8.9], [150, 6.7], [205, 5.2], [212, 5.2]]; for (let i = 0; i < P.length - 1; i++) if (y <= P[i + 1][0]) return P[i][1] + (P[i + 1][1] - P[i][1]) * Math.max(0, (y - P[i][0]) / (P[i + 1][0] - P[i][0])); return 5.2; };
  for (let y = 22.8; y <= 42; y += 0.9) { const a = setup.a0 + ((y - 22) / 14.6) * Math.PI * 2, r = R(y) + 1.25; pts.push([8 + Math.cos(a) * r, -200 + Math.sin(a) * r]); }
  const r0 = R(22) + 1.3;
  await tp(8 + Math.cos(setup.a0) * r0, 22.1, -200 + Math.sin(setup.a0) * r0); await settle();
  await walkRoute(pts, { run: true, label: 'spire stair', reach: 1.0 });
  await settle(); const s = await S();
  ok(s.pos[1] > 40, 'y=' + s.pos[1]);
  await shot('03_spire_stair');
  return `climbed from 22 m to ${s.pos[1]} m`;
});

// ============================================================ flight
await test('modes', 'V toggles free flight; Space and C move vertically; wheel sets speed', async () => {
  await tp(0, 0.02, 300); await settle();
  await tap('KeyV'); ok((await S()).mode === 'fly', 'not flying');
  const y0 = (await S()).pos[1]; await hold('Space', 900); await sleep(300); const y1 = (await S()).pos[1];
  await hold('KeyC', 600); await sleep(300); const y2 = (await S()).pos[1];
  ok(y1 > y0 + 5, `rise ${y0} -> ${y1}`); ok(y2 < y1 - 2, `sink ${y1} -> ${y2}`);
  const v0 = await ev(() => window.__vm.app.player.flySpeed);
  await page.mouse.move(800, 450); await page.mouse.wheel(0, -600); await sleep(250);
  const v1 = await ev(() => window.__vm.app.player.flySpeed);
  ok(v1 > v0, `speed ${v0} -> ${v1}`);
  await tp(0, 30, 130, 0, -0.2); await page.keyboard.down('KeyW'); await waitFor(() => window.__vm.app.player.pos.z < 108, null, 9000, 'flight through the gatehouse'); await page.keyboard.up('KeyW'); const p = (await S()).pos;
  ok(p[2] < 110, 'flight should pass through masonry, z=' + p[2]);
  await tap('KeyV'); ok((await S()).mode === 'walk', 'did not return to walking');
  return `speed ${v0.toFixed(0)} -> ${v1.toFixed(0)} m/s`;
});

// ============================================================ mechanisms and doors
await ev(() => window.__vm.app.game.resetWorld());
await test('mechanism', 'the lever lowers the drawbridge, and its collision follows', async () => {
  const text = await useOn('drawbridge-lever', [4.4, 0.02, 133.4], { shotName: '04_drawbridge_lever' });
  await sleep(3400); await shot('05_drawbridge_moving');
  await mechAt('drawbridge', 1);
  await tp(0, 0.05, 131.5, 0, 0); await settle();
  await walkRoute([[0, 124], [0, 116.2]], { run: false, label: 'across the drawbridge' });
  const s = await S();
  ok(Math.abs(s.pos[1]) < 0.25, 'fell through the bridge y=' + s.pos[1]);
  ok(s.surface === 'stone' || s.surface === 'wood', s.surface);
  return `"${text}"; walked across to z=${s.pos[2]}`;
});
await test('sound', 'footsteps follow the surface: wood, stone, gravel and water', async () => {
  const at = async (x, y, z) => { await tp(x, y, z, 0, 0); await settle(); await walkForward(420); return (await S()).surface; };
  const got = { drawbridge: await at(0, 0.05, 126), causeway: await at(0, 0.05, 470), graveyard: await at(61, 0.05, 19), cistern: await at(-101.5 - 4.4, -10.4, -62) };
  ok(got.drawbridge === 'wood' && got.causeway === 'stone' && got.graveyard === 'gravel' && got.cistern === 'water', JSON.stringify(got));
  const steps = await ev(() => window.__vm.app.audio.engine.stepCount || 0);
  ok(steps >= 4, 'step sounds played ' + steps);
  return Object.entries(got).map(([k, v]) => `${k}:${v}`).join(' ') + `, ${steps} step sounds`;
});
await test('mechanism', 'the lever raises the drawbridge again', async () => {
  await useOn('drawbridge-lever', [4.4, 0.02, 133.4]); await mechAt('drawbridge', 0);
  await useOn('drawbridge-lever', [4.4, 0.02, 133.4]); await mechAt('drawbridge', 1);
  return 'down -> up -> down';
});
await test('mechanism', 'the closed portcullis blocks; the winch raises it', async () => {
  await tp(0, 0.05, 116.3, 0, 0); await settle(); await walkForward(1200, true);
  const before = (await S()).pos[2];
  ok(before > 113.9, 'walked through the closed portcullis, z=' + before);
  await useOn('winch', [1.2, 0.05, 116.4], { shotName: '06_winch' });
  await mechAt('portcullis', 1);
  await tp(0, 0.05, 116.3, 0, 0); await settle(); await walkRoute([[0, 108]], { run: false, label: 'under the portcullis' });
  return `blocked at z=${before}, then walked under`;
});
await test('mechanism', 'the great gate doors swing shut and block, then open', async () => {
  await useOn('gate-doors', [0, 0.05, 101.4], { look: [0, 1.5, 97.9] }); await mechAt('gate-doors', 0);
  await tp(0.9, 0.05, 101.6, 0, 0); await settle(); await walkForward(1500, true);
  const z = (await S()).pos[2]; ok(z > 98.2, 'passed through shut gate, z=' + z);
  await shot('07_gate_doors_shut');
  await useOn('gate-doors', [0, 0.05, 101.4], { look: [0, 1.5, 97.9] }); await mechAt('gate-doors', 1);
  await tp(0.4, 0.05, 101.6, 0, 0); await settle(); await walkRoute([[0.4, 93]], { run: false, label: 'out of the gate' });
  return `shut gate stopped at z=${z}`;
});
const DOORS = [
  ['guard-door', -2.4, 99.4], ['chapel-door', null], ['cathedral-doors', null], ['cathedral-side-door', null], ['cloister-door', null], ['keep-doors', null], ['house-door-a', null], ['house-door-b', null], ['house-door-c', null],
];
for (const [id] of DOORS) {
  await test('doors', `${id} opens and closes on its hinges`, async () => {
    const info = await ev((id) => {
      const W = window.__vm.app.world, it = window.__vm.interactable(id);
      // stand on whichever side of the door is clear ground at its height
      const P = window.__vm.app.player.physics;
      let best = null;
      for (const r of [2.2, 2.7, 1.8]) for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2, x = it.pos[0] + Math.cos(a) * r, z = it.pos[2] + Math.sin(a) * r;
        const s = P.support(x, z, it.pos[1] - 1.2, 0.6);
        if (!Number.isFinite(s.y) || Math.abs(s.y - (it.pos[1] - 1.4)) > 0.8) continue;
        const q = { x, y: s.y, z }; P.resolve(q);
        const moved = Math.hypot(q.x - x, q.z - z);
        if (moved < 0.05) { best = best || [x, s.y + 0.02, z]; }
      }
      return { stand: best, start: W.mech.get(id).value, pos: it.pos };
    }, id);
    ok(info.stand, 'no clear spot beside the door');
    // candidates on both sides: take the first from which the door takes focus
    const g0 = info.start > 0.5 ? 0 : 1;
    await useOn(id, info.stand);
    await mechAt(id, g0, 9000);
    const rot = await ev((id) => window.__vm.app.world.mech.get(id).value, id);
    await useOn(id, info.stand).catch(async () => {
      // an open leaf may stand in the way; try from the mirrored side
      const m = [2 * info.pos[0] - info.stand[0], info.stand[1], 2 * info.pos[2] - info.stand[2]];
      await useOn(id, m);
    });
    await mechAt(id, 1 - g0, 9000);
    return `${info.start > 0.5 ? 'open' : 'shut'} -> ${rot > 0.5 ? 'open' : 'shut'} -> back`;
  });
}
await test('mechanism', 'the counterweight lift carries you up while the weight sinks', async () => {
  await tp(-13, 0.05, -123, -Math.PI / 2, 0.1); await sleep(900);
  const weightY = () => ev(() => { let y = null; window.__vm.app.world.scene.traverse((o) => { if (o.isGroup && Math.abs(o.position.x + 17.45) < 0.01 && Math.abs(o.position.z + 123) < 0.01) y = o.position.y; }); return y; });
  const w0 = await weightY();
  await ev(() => { const it = window.__vm.interactable('lift'); window.__vm.lookAt(it.pos[0] + 1.6, it.pos[1] - 0.4, it.pos[2]); });
  await waitFor(() => window.__vm.state().focus === 'lift', null, 5000, 'lift focus');
  await shot('08_lift_bottom');
  await tap('KeyE');
  await waitFor(() => window.__vm.app.world.mech.get('lift').value > 0.45, null, 40000, 'the lift to get half way');
  const mid = (await S()).pos[1], wm = await weightY();
  await shot('09_lift_midway');
  await mechAt('lift', 1, 14000); await sleep(600);
  const s = await S(), w1 = await weightY();
  ok(mid > 6 && mid < 18, 'mid-ride y=' + mid); ok(Math.abs(s.pos[1] - 22) < 0.2, 'top y=' + s.pos[1]);
  ok(w0 > 18 && wm < w0 - 5 && w1 < 4, `counterweight ${w0} -> ${wm} -> ${w1}`);
  await walkRoute([[-7, -123]], { run: false, label: 'stepping off the lift' });
  const off = await S(); ok(Math.abs(off.pos[1] - 22) < 0.2, 'fell stepping off');
  return `pilgrim 0 -> ${mid.toFixed(1)} -> ${s.pos[1]} m; weight ${w0.toFixed(1)} -> ${w1.toFixed(1)} m`;
});
await test('mechanism', 'the call lever brings the lift down again and you can ride back', async () => {
  // the cage waits upstairs: call it from the lever on the ground floor, then from the upper one
  await useOn('lift-call-low', [-8.2, 0.05, -119.4]);
  await mechAt('lift', 0, 14000);
  await useOn('lift-call-high', [-8.2, 22.05, -119.4]);
  await mechAt('lift', 1, 14000);
  return 'called down from below and up from above';
});
await test('mechanism', 'the bell tolls when its rope is pulled', async () => {
  const id = 'bell';
  const p = await ev(() => { const it = window.__vm.interactable('bell'); return it.pos; });
  const before = await ev(() => window.__vm.app.world.bell.ringT);
  await useOn(id, [p[0] + 1.35, 0.05, p[2] + 1.35], { shotName: '10_bell_rope' });
  await sleep(700);
  const r = await ev(() => ({ t: window.__vm.app.world.bell.ringT, a: window.__vm.app.world.bell.swing.rotation.x }));
  ok(r.t > before, 'bell did not ring'); ok(Math.abs(r.a) > 0.02, 'bell not swinging ' + r.a);
  return `swinging ${(r.a * 57.3).toFixed(1)} degrees`;
});
await test('mechanism', 'a torch can be snuffed and lit again', async () => {
  const t = await ev(() => window.__vm.interactables().find((i) => i.id.startsWith('torch') && i.lit && i.pos[1] > 1.5 && i.pos[1] < 3.6 && i.pos[2] > 99 && i.pos[2] < 112 && Math.abs(i.pos[0]) < 4));
  ok(t, 'no gate torch found');
  const from = [t.pos[0] > 0 ? t.pos[0] - 1.7 : t.pos[0] + 1.7, 0.05, t.pos[2] + 0.2];
  await useOn(t.id, from); await sleep(500);
  let lit = (await ev((id) => window.__vm.interactable(id).lit, t.id)); ok(!lit, 'did not go out');
  await shot('11_torch_out');
  await useOn(t.id, from); await sleep(1100);
  lit = await ev((id) => window.__vm.interactable(id).lit, t.id); ok(lit, 'did not relight');
  await shot('12_torch_lit');
  return t.id;
});
await test('mechanism', 'a cold brazier can be lit', async () => {
  const t = await ev(() => window.__vm.interactables().find((i) => i.id.startsWith('brazier') && !i.lit && i.pos[2] > 525));
  ok(t, 'no unlit waystation brazier');
  await useOn(t.id, [t.pos[0] - 1.5, 0.05, t.pos[2] + 1.6]);
  await sleep(1200);
  ok(await ev((id) => window.__vm.interactable(id).lit, t.id), 'still cold');
  await shot('13_brazier_lit');
  return t.id;
});
await test('mechanism', 'the beacon on the High Spire ignites', async () => {
  const info = await ev(() => { const a = window.__vm.app.world.spireEndAngle + 1.25; return { stand: [8 + Math.cos(a) * 5.0, 212.05, -200 + Math.sin(a) * 5.0] }; });
  ok(!(await S()).beacon, 'already lit');
  await useOn('beacon', info.stand, { shotName: '14_beacon_cold' });
  await sleep(2600);
  ok((await S()).beacon, 'not lit');
  await shot('15_beacon_lit');
  return 'beacon burning at 212 m';
});
await test('story', 'something knocks behind the barricaded door', async () => {
  const p = await ev(() => { const b = window.__vm.app.world.barricade; return { pos: b.pos.toArray(), yaw: b.yaw }; });
  const from = [p.pos[0] + Math.sin(p.yaw) * 2.3 + Math.cos(p.yaw) * 0.2, 0.05, p.pos[2] + Math.cos(p.yaw) * 2.3 - Math.sin(p.yaw) * 0.2];
  await ev(() => { window.__vm.app.game.knockNext = 1e9; window.__vm.app.world.barricade.knockT = -99; });
  await useOn('barricaded-door', from, { look: p.pos });
  await sleep(1750);
  const r = await ev(() => ({ eyes: window.__vm.app.world.barricade.eyes.visible, k: window.__vm.app.game.time - window.__vm.app.world.barricade.knockT }));
  await shot('16_barricaded_door');
  ok(r.k > 0 && r.k < 3.4, 'no knock'); ok(r.eyes, 'nothing looked out');
  return 'knock and a pair of eyes between the boards';
});

// ============================================================ hidden passages
await test('hidden', 'the keeper statue swivels to reveal a stair, which can be walked', async () => {
  const w = await ev(() => { const yaw = 33 * Math.PI / 180; const cath = (x, z) => [-12 + Math.cos(yaw) * x + Math.sin(yaw) * z, 14 - Math.sin(yaw) * x + Math.cos(yaw) * z]; const cl = (x, y, z) => { const p = cath(-44 + x, -45 + z); return [p[0], y, p[1]]; }; return { stand: cl(-8.6, 0.05, 9.6), top: cl(-11.6, 0.05, 12.2), a: cl(-11.6, 0, 9), b: cl(-11.6, 0, 3.6), c: cl(-11.6, 0, 0.4) }; });
  await tp(w.top[0], 0.05, w.top[2]); await settle();
  const closed = await ev((p) => window.__vm.support(p[0], 0.1, p[2]).y, w.a);
  ok(Math.abs(closed) < 0.7, 'floor before opening ' + closed);
  await useOn('keeper-statue', w.stand, { shotName: '17_keeper_closed' });
  await mechAt('keeper-statue', 1);
  await shot('18_keeper_open');
  await tp(w.top[0], 0.05, w.top[2]); await settle();
  await walkRoute([[w.a[0], w.a[2]], [w.b[0], w.b[2]], [w.c[0], w.c[2]]], { run: false, label: 'secret stair', perPoint: 12000 });
  await settle(); const s = await S();
  ok(s.pos[1] < -3.7, 'did not reach the reliquary, y=' + s.pos[1]);
  await ev(() => { window.__vm.app.player.pitch = -0.1; });
  await sleep(500); await shot('19_reliquary');
  return `walked down to y=${s.pos[1]}`;
});
await test('hidden', 'the illusory wall is solid until struck, then dissolves', async () => {
  const face = -90, z = -61;
  await tp(face - 2.2, -10.1, z, -Math.PI / 2, 0); await sleep(700);
  await walkForward(1300);
  const blocked = (await S()).pos[0];
  ok(blocked < face - 0.1, 'walked through the unstruck wall, x=' + blocked);
  await tp(face - 2.3, -10.1, z, -Math.PI / 2, -0.04); await sleep(700);
  await shot('20_illusory_wall');
  await tap('KeyE'); await sleep(500);
  ok((await ev(() => window.__vm.app.world.mech.get('illusion').target)) === 0, 'E must not open it');
  await tap('KeyF'); await sleep(900);
  await shot('21_wall_dissolving');
  await mechAt('illusion', 1);
  await walkRoute([[face + 3.6, z]], { run: false, label: 'into the treasury' });
  const s = await S(); ok(s.pos[0] > face + 2.8, 'x=' + s.pos[0]);
  await ev(() => { window.__vm.app.player.pitch = -0.18; });
  await sleep(500); await shot('22_treasury');
  return `solid at x=${blocked}; after the strike reached x=${s.pos[0]}`;
});
await test('hidden', 'lighting all seven candelabra opens the crypt beneath the altar', async () => {
  const stands = await ev(() => {
    const P = window.__vm.app.player.physics;
    return window.__vm.interactables().filter((i) => i.id.startsWith('candelabrum')).map((i) => {
      const base = i.pos[1] - 1.5;
      for (const r of [1.5, 1.9, 1.2]) for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2, x = i.pos[0] + Math.cos(a) * r, z = i.pos[2] + Math.sin(a) * r;
        const s = P.support(x, z, base + 0.1, 0.55); if (Math.abs(s.y - base) > 0.5) continue;
        const q = { x, y: s.y, z }; P.resolve(q); if (Math.hypot(q.x - x, q.z - z) < 0.04) return { id: i.id, from: [x, s.y + 0.02, z] };
      }
      return { id: i.id, from: null };
    });
  });
  ok(stands.length === 7, 'candelabra ' + stands.length);
  let n = 0;
  for (const c of stands) {
    ok(c.from, 'no standing room by ' + c.id);
    ok((await ev(() => window.__vm.app.world.mech.get('crypt').value)) === 0, 'crypt opened early');
    await useOn(c.id, c.from, n === 3 ? { shotName: '23_candles_partway' } : {});
    n++;
    await waitFor((n) => window.__vm.state().litCandelabra === n, n, 5000, `${n} candelabra lit`);
  }
  await mechAt('crypt', 1, 16000);
  await shot('24_crypt_open');
  const g = await ev(() => { const yaw = 33 * Math.PI / 180; const w = (x, z) => [-12 + Math.cos(yaw) * x + Math.sin(yaw) * z, 14 - Math.sin(yaw) * x + Math.cos(yaw) * z]; return { top: w(0, -68.6), a: w(0, -73), b: w(0, -79.6), c: w(0.6, -84.4) }; });
  await tp(g.top[0], 0.08, g.top[1]); await settle();
  await walkRoute([g.a, g.b, g.c], { run: false, label: 'crypt stair', perPoint: 12000 });
  await settle(); const s = await S();
  ok(s.pos[1] < -5.2, 'crypt floor not reached, y=' + s.pos[1]);
  await ev(() => { window.__vm.app.player.yaw = 33 * Math.PI / 180; window.__vm.app.player.pitch = -0.02; });
  await sleep(700); await shot('25_crypt');
  return `7 of 7 lit; walked down to y=${s.pos[1]}`;
});

// ============================================================ life
await test('life', 'crows take off when you come near', async () => {
  await ev(() => { window.__vm.app.fx.crows.reset(); });
  await tp(0, 0.02, 90); await sleep(600);
  const before = (await S()).crowsUp;
  await walkRoute([[1, 70], [-2, 58]], { label: 'into the market' });
  await sleep(900);
  const after = (await S()).crowsUp;
  await shot('26_crows');
  ok(after >= before + 4, `crows airborne ${before} -> ${after}`);
  return `${after} crows in the air`;
});
await test('life', 'lanterns, chains and chandeliers sway', async () => {
  const sample = () => ev(() => window.__vm.app.world.swingers.map((s) => s.group.rotation.z));
  const a = await sample(); await sleep(900); const b = await sample();
  const moved = a.filter((v, i) => Math.abs(v - b[i]) > 1e-4).length;
  ok(a.length > 10 && moved > a.length * 0.9, `${moved}/${a.length} moved`);
  return `${moved} of ${a.length} hanging things moving`;
});
await test('life', 'bats fly only after dark; ash, leaves and waterfalls are present', async () => {
  await ev(() => window.__vm.app.game.setPreset('dyingsun', true)); await sleep(600);
  const day = await ev(() => window.__vm.app.fx.bats.flock.mesh.count);
  await ev(() => window.__vm.app.game.setPreset('moonlitmist', true)); await sleep(900);
  const night = await ev(() => window.__vm.app.fx.bats.flock.mesh.count);
  const more = await ev(() => ({ falls: window.__vm.app.world.waterfalls.length, leaves: window.__vm.app.world.leafEmitters.length, flames: window.__vm.app.fx.flameGeo.instanceCount, lights: window.__vm.app.world.lights.length }));
  ok(day === 0 && night > 40, `bats day ${day}, night ${night}`); ok(more.falls >= 2 && more.leaves >= 1 && more.flames > 50, JSON.stringify(more));
  await ev(() => window.__vm.app.game.setPreset('dyingsun', true));
  return `bats ${day} by day, ${night} by night; ${more.lights} light sources, ${more.flames} flames drawn here`;
});

// ============================================================ sky, weather, presets
await ev(() => window.__vm.app.travel('ward'));
const lum = (a) => a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
const frameStats = () => ev(() => { const p = window.__vm.pixel(); let r = 0, g = 0, b = 0; for (let i = 0; i < p.length; i += 3) { r += p[i]; g += p[i + 1]; b += p[i + 2]; } const n = p.length / 3; return [r / n, g / n, b / n]; });
for (const w of ['overcast', 'rain', 'storm', 'ashfall', 'fog', 'clear']) {
  await test('weather', `${w} transitions smoothly from the settings panel`, async () => {
    await tap('KeyO');
    const from = (await S()).weatherNow;
    await page.click(`#s-weather button[data-weather="${w}"]`);
    await page.click('#settings [data-close]');
    await sleep(900);
    const mid = (await S()).weatherNow;
    await ev(() => window.__vm.advance(9));
    await sleep(900);
    const s = await S(); const t = s.weatherNow;
    const target = await ev((w) => ({ clear: [0.455, 0, 0, 1.0], overcast: [0.745, 0, 0, 1.5], rain: [0.8, 0.7, 0, 2.1], storm: [0.855, 1.0, 0, 2.2], ashfall: [0.7, 0, 1.0, 2.5], fog: [0.5, 0, 0, 6.2] })[w], w);
    ok(s.weather === w, 'weather ' + s.weather);
    ok(Math.abs(t.cover - target[0]) < 0.03 && Math.abs(t.rain - target[1]) < 0.03 && Math.abs(t.ash - target[2]) < 0.03 && Math.abs(t.fog - target[3]) < 0.12, `settled at ${[t.cover, t.rain, t.ash, t.fog].map((v) => v.toFixed(2))}`);
    const keys = ['cover', 'rain', 'ash', 'fog'].filter((k) => Math.abs(from[k] - t[k]) > 0.08);
    for (const k of keys) { const u = (mid[k] - from[k]) / (t[k] - from[k]); ok(u > 0.05 && u < 0.9, `${k} jumped (progress ${u.toFixed(2)} after 0.9 s)`); }
    let extra = '';
    if (w === 'rain') ok(s.wetness > 0.8, 'stone not wet: ' + s.wetness);
    if (w === 'storm') {
      await waitFor(() => !!window.__vm.app.game.flash, null, 20000, 'a lightning strike');
      await shot('30_weather_storm_flash'); extra = ', lightning struck';
    }
    await shot(`31_weather_${w}`);
    return `cover ${t.cover.toFixed(2)} rain ${t.rain.toFixed(2)} ash ${t.ash.toFixed(2)} fog x${t.fog.toFixed(1)} wet ${s.wetness.toFixed(2)}${extra}`;
  });
}
await test('sound', 'thunder is delayed by the distance of the strike at 343 m/s', async () => {
  await ev(() => window.__vm.app.game.setWeather('storm', true));
  await tp(0, 0.02, 80);
  await sleep(500);
  const r = [];
  for (const pos of [[-200, 0, -150], [600, 0, -700]]) {
    // the call returns the thunder it scheduled, before any natural strike can overwrite it
    r.push(await ev((p) => window.__vm.forceStrike(p), pos));
    await sleep(250);
  }
  for (const x of r) ok(Math.abs(x.delay - x.distance / 343) < 0.001, 'delay mismatch');
  ok(r[1].delay > r[0].delay + 1.2, 'farther strike not later');
  await ev(() => window.__vm.app.game.setWeather('clear', true));
  return r.map((x) => `${x.distance.toFixed(0)} m -> ${x.delay.toFixed(2)} s`).join(', ');
});
await test('sound', 'reverb follows the space: open air, cathedral, cistern', async () => {
  const at = async (id) => { await ev((id) => window.__vm.app.travel(id), id); await sleep(700); return ev(() => window.__vm.app.audio.engine.space); };
  await tp(0, 0.02, 400); await sleep(700);
  const open = await ev(() => window.__vm.app.audio.engine.space);
  await ev(() => { const cf = { x: -12, z: 14, yaw: 33 * Math.PI / 180 }; window.__vm.teleport(cf.x + Math.sin(cf.yaw) * -30, 0.1, cf.z + Math.cos(cf.yaw) * -30, cf.yaw, 0); }); await sleep(900);
  const cath = await ev(() => window.__vm.app.audio.engine.space);
  const cis = await at('cistern');
  ok(open === 'open' && cath === 'cathedral' && cis === 'cistern', `${open} ${cath} ${cis}`);
  const lens = await ev(() => { const E = window.__vm.app.audio.engine; return [E.bank.get('impulse', 'open').duration, E.bank.get('impulse', 'cathedral').duration]; });
  return `${open} (${lens[0].toFixed(1)} s tail) -> ${cath} (${lens[1].toFixed(1)} s) -> ${cis}`;
});
await ev(() => window.__vm.app.travel('keep'));
const presetStats = {};
for (const p of ['dyingsun', 'ashendusk', 'bloodmoon', 'greydawn', 'thunderstorm', 'moonlitmist']) {
  await test('presets', `${p} applies a complete look`, async () => {
    await tap('KeyO');
    await page.click(`#s-preset button[data-preset="${p}"]`);
    await page.click('#settings [data-close]');
    await tp(0, 0.02, 440, 0.05, 0.13);
    await ev(() => window.__vm.advance(10));
    await sleep(1200);
    const s = await S(); ok(s.preset === p, s.preset);
    presetStats[p] = { hour: s.hour, weather: s.weather, rgb: await frameStats() };
    await shot(`32_preset_${p}`);
    return `hour ${s.hour}, ${s.weather}, mean RGB ${presetStats[p].rgb.map((v) => v.toFixed(0)).join('/')}`;
  });
}
await test('presets', 'the six looks are visibly different from one another', async () => {
  const keys = Object.keys(presetStats); ok(keys.length === 6, 'missing presets');
  let min = 1e9, pair = '';
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) { const a = presetStats[keys[i]], b = presetStats[keys[j]]; const d = Math.hypot(...a.rgb.map((v, k) => v - b.rgb[k])) + (a.weather !== b.weather ? 4 : 0) + Math.abs(a.hour - b.hour); if (d < min) { min = d; pair = keys[i] + ' / ' + keys[j]; } }
  ok(min > 6, `too similar: ${pair} (${min.toFixed(1)})`);
  return `closest pair ${pair}, distance ${min.toFixed(1)}`;
});
await test('time', 'the slider moves sun, sky, fog and shadows continuously', async () => {
  await ev(() => window.__vm.app.game.setPreset('dyingsun', true));
  await tap('KeyO');
  const set = (h) => ev((h) => { const el = document.querySelector('#s-hour'); el.value = h; el.dispatchEvent(new Event('input', { bubbles: true })); }, h);
  const samples = [];
  for (let h = 0; h <= 24; h += 0.25) {
    await set(h);
    const e = await ev(() => { const g = window.__vm.app.game; g.blend = 1; g.fromEnv = null; const env = g.targetEnv(); return { sunY: env.sunDir.y, zen: env.zen.toArray(), hor: env.hor.toArray(), fog: env.fog.toArray(), light: env.lightColor.toArray(), dir: env.lightDir.toArray(), night: env.night }; });
    samples.push({ h, ...e });
  }
  await page.click('#settings [data-close]');
  let worst = 0;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i];
    const d = Math.max(...a.zen.map((v, k) => Math.abs(v - b.zen[k])), ...a.hor.map((v, k) => Math.abs(v - b.hor[k]) * 0.5), ...a.fog.map((v, k) => Math.abs(v - b.fog[k])));
    worst = Math.max(worst, d);
    ok(Math.abs(a.sunY - b.sunY) < 0.1, `sun jumped at ${b.h}`);
  }
  ok(worst < 0.2, 'sky colour jumped by ' + worst.toFixed(3));
  const noon = samples.find((s) => s.h === 13), dusk = samples.find((s) => s.h === 17.5), mid = samples.find((s) => s.h === 0);
  ok(noon.sunY > 0.5 && dusk.sunY > 0.05 && dusk.sunY < 0.25 && mid.sunY < -0.4 && mid.night > 0.9, 'sun path wrong');
  const looks = [];
  for (const h of [6.5, 13, 17.6, 22]) { await ev((h) => window.__vm.app.game.setHour(h), h); await ev(() => window.__vm.advance(1.5)); await sleep(900); await shot(`33_hour_${String(h).replace('.', '_')}`); looks.push((await frameStats()).map((v) => v.toFixed(0)).join('/')); }
  return `97 samples, largest step ${worst.toFixed(3)}; frames at 06:30/13:00/17:36/22:00 mean ${looks.join(' ')}`;
});

// ============================================================ interface
await ev(() => window.__vm.app.game.setPreset('dyingsun', true));
await test('ui', 'fast travel: every district is reached on solid footing', async () => {
  const ids = await ev(() => window.__vm.app.ui.districts.map((d) => d.id));
  const bad = [];
  for (const id of ids) {
    await tap('KeyT');
    await page.click(`#travellist button[data-travel="${id}"]`);
    await sleep(1500);
    const s = await S();
    const want = await ev((id) => window.__vm.app.ui.districts.find((d) => d.id === id).pos, id);
    const off = Math.hypot(s.pos[0] - want[0], s.pos[2] - want[2]);
    if (!s.onGround || Math.abs(s.pos[1] - want[1]) > 0.8 || off > 1.5) bad.push(`${id} -> ${s.pos.join(',')} onGround=${s.onGround}`);
    if (s.district !== id) bad.push(`${id} detected as ${s.district}`);
    await shot(`40_district_${id}`);
  }
  ok(!bad.length, bad.join('; '));
  return `${ids.length} destinations`;
});
await test('ui', 'compass turns with the pilgrim and names districts', async () => {
  await tp(0, 0.02, 200, 0, 0); await sleep(600);
  const read = () => ev(() => { const marks = window.__vm.app.ui.marks; return { names: marks.filter((m) => m.node.style.display !== 'none' && m.label.style.display !== 'none').map((m) => m.label.textContent), n: window.__vm.app.ui.ticks.find((t) => t.deg === 0).node.getAttribute('transform') }; });
  const a = await read(); await ev(() => { window.__vm.app.player.yaw = -0.5; }); await sleep(300); const b = await read();
  ok(a.n !== b.n, 'compass did not move'); ok(a.names.length >= 2, 'no district names: ' + a.names);
  return a.names.join(', ');
});
await test('ui', 'minimap is drawn from the real layout and follows you', async () => {
  const grab = () => ev(() => { const c = document.querySelector('#minimap'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let lit = 0; const set = new Set(); for (let i = 0; i < d.length; i += 64) { if (d[i] > 40) lit++; set.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); } return { lit, colours: set.size, url: c.toDataURL().length }; });
  await tp(0, 0.02, 60); await sleep(700); const a = await grab();
  await tp(0, 0.02, 400); await sleep(700); const b = await grab();
  ok(a.colours > 20 && a.lit > 200, 'map looks empty ' + JSON.stringify(a)); ok(a.url !== b.url, 'map did not change');
  await tap('KeyM'); await sleep(500); await shot('41_large_map');
  const shown = await page.isVisible('#bigmap'); await tap('KeyM');
  ok(shown, 'large map not shown');
  return `${a.colours} colours in the ward view; large map opens with M`;
});
await test('ui', 'settings panel: tabs, quality tiers, audio mix and head bob', async () => {
  await tap('KeyO'); ok(await page.isVisible('#settings'), 'panel hidden');
  await shot('42_settings_world');
  await page.click('[data-tab="graphics"]'); await shot('43_settings_graphics');
  const sizes = [];
  for (const q of ['low', 'medium', 'ultra', 'high']) { await page.click(`#s-quality button[data-quality="${q}"]`); await sleep(700); sizes.push(await ev(() => `${window.__vm.app.pipe.W}x${window.__vm.app.pipe.H}`)); }
  await page.uncheck('#s-bob'); const off = await ev(() => window.__vm.app.player.headBob); await page.check('#s-bob');
  ok(!off, 'bob checkbox had no effect');
  await page.click('[data-tab="audio"]');
  await ev(() => { const el = document.querySelector('#a-music'); el.value = 0.2; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await sleep(200);
  const g = await ev(() => window.__vm.app.audio.engine.bus.music.gain.value);
  ok(Math.abs(g - 0.2) < 0.02, 'music bus ' + g);
  await shot('44_settings_audio');
  await ev(() => { const el = document.querySelector('#a-music'); el.value = 0.75; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await tap('Escape'); ok(!(await page.isVisible('#settings')), 'Esc did not close');
  return `internal sizes ${sizes.join(' ')}`;
});
await test('modes', 'photo mode hides the UI, frees the camera, focuses and captures', async () => {
  await ev(() => window.__vm.app.travel('cathedral')); await sleep(900);
  await tap('KeyP');
  const vis = await ev(() => ({ hud: !document.querySelector('#hud').classList.contains('hidden'), panel: !document.querySelector('#photo').classList.contains('hidden') }));
  ok(!vis.hud && vis.panel && (await S()).mode === 'photo', JSON.stringify(vis));
  const p0 = await ev(() => window.__vm.app.player.photo.pos.toArray()); const feet = (await S()).pos;
  await hold('KeyW', 700); await hold('Space', 300); await sleep(300);
  const p1 = await ev(() => window.__vm.app.player.photo.pos.toArray());
  ok(Math.hypot(...p1.map((v, i) => v - p0[i])) > 2, 'camera did not move'); ok((await S()).pos.every((v, i) => Math.abs(v - feet[i]) < 0.05), 'pilgrim moved with the camera');
  const slider = (id, v) => ev(([id, v]) => { const el = document.querySelector(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, [id, v]);
  await slider('#p-aperture', 0); await sleep(700); const sharp = await frameStats(); const a = await ev(() => window.__vm.pixel());
  await slider('#p-aperture', 0.9); await ev(() => { document.querySelector('#p-auto').click(); }); await slider('#p-focus', 18); await sleep(900); const b = await ev(() => window.__vm.pixel());
  const diff = a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
  ok(diff > 0.4, 'depth of field made no difference: ' + diff.toFixed(2));
  await slider('#p-fov', 38); await slider('#p-roll', 8); await sleep(500);
  const cam = await ev(() => ({ fov: window.__vm.app.camera.fov, focus: window.__vm.app.player.photo.focus, roll: window.__vm.app.player.photo.roll }));
  ok(Math.abs(cam.fov - 38) < 0.1 && Math.abs(cam.roll) > 0.1, JSON.stringify(cam));
  await shot('45_photo_mode');
  await tap('KeyH'); ok(!(await page.isVisible('#photo')), 'H did not hide panel'); await shot('46_photo_clean');
  await tap('KeyH');
  const download = page.waitForEvent('download', { timeout: 15000 }).catch(() => null);
  await page.click('#p-shot'); const dl = await download;
  await waitFor(() => !!window.__vm.app.lastCapture, null, 8000, 'capture');
  const cap = await ev(() => window.__vm.app.lastCapture);
  ok(cap.bytes > 100000, 'capture too small ' + cap.bytes);
  await tap('KeyP'); ok((await S()).mode === 'walk', 'did not leave photo mode');
  return `DoF changed pixels by ${diff.toFixed(1)}/255; captured ${cap.w}x${cap.h} PNG, ${(cap.bytes / 1e6).toFixed(1)} MB${dl ? ' (download fired)' : ''}`;
});

// ============================================================ tours
for (const id of ['siege', 'flame', 'ascent']) {
  await test('tours', `guided walk "${id}" plays with captions and restores the world`, async () => {
    await ev(() => window.__vm.app.game.resetWorld());
    await tap('KeyG'); await page.click(`#walkpanel button[data-tour="${id}"]`);
    await sleep(1600);
    const a = await ev(() => ({ s: window.__vm.app.state, t: window.__vm.app.tour?.t, p: window.__vm.app.camera.position.toArray(), cap: document.querySelector('#caption b').textContent, len: window.__vm.app.tour?.def.length }));
    ok(a.s === 'tour' && a.cap.length > 3, JSON.stringify(a));
    await shot(`47_tour_${id}_a`);
    await ev((len) => window.__vm.advance(len * 0.45), a.len);
    await sleep(900);
    const b = await ev(() => ({ s: window.__vm.app.state, p: window.__vm.app.camera.position.toArray(), cap: document.querySelector('#caption b').textContent }));
    ok(Math.hypot(...b.p.map((v, i) => v - a.p[i])) > 8, 'camera barely moved');
    await shot(`47_tour_${id}_b`);
    await tap('Escape'); await sleep(500);
    const c = await S(); ok(c.app === 'play' && c.mech.drawbridge === 0 && c.mech.lift === 0 && !c.beacon, 'world not restored ' + JSON.stringify(c.mech));
    return `${a.len} s, captions "${a.cap}" … "${b.cap}"`;
  });
}
await test('tours', 'the cinematic tour plays live with its soundtrack', async () => {
  await tap('KeyG'); await page.click('#walkpanel button[data-tour="film"]');
  await waitFor(() => window.__vm.app.state === 'film', null, 180000, 'film to start');
  await sleep(2500);
  const a = await ev(() => ({ t: window.__vm.app.filmT, playing: !!window.__vm.app.audio.filmMode }));
  await sleep(2000);
  const b = await ev(() => window.__vm.app.filmT);
  ok(a.playing && b > a.t + 1.4, `t ${a.t} -> ${b}`);
  await shot('48_film_live');
  await tap('Escape'); await sleep(500);
  ok((await S()).app === 'play', 'did not return');
  return `film clock ${a.t.toFixed(1)} s -> ${b.toFixed(1)} s with audio`;
});

// ============================================================ the film's API
await test('film', 'renderAudio(): 60 s of 48 kHz stereo, identical on every call, at about -16 LUFS', async () => {
  const run = () => ev(async () => {
    const r = await window.renderAudio();
    const bytes = new Uint8Array(r.channelData[0].length * 8);
    const f = new Float32Array(bytes.buffer);
    f.set(r.channelData[0], 0); f.set(r.channelData[1], r.channelData[0].length);
    const h = await crypto.subtle.digest('SHA-256', bytes);
    return { sr: r.sampleRate, n: r.channelData[0].length, ch: r.channelData.length, lufs: r.lufs, tp: r.truePeakDb, hash: [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('') };
  });
  const a = await run(), b = await run();
  ok(a.sr === 48000 && a.ch === 2 && a.n === 48000 * 60, JSON.stringify(a));
  ok(a.hash === b.hash, 'two renders differ');
  ok(Math.abs(a.lufs + 16) < 0.6 && a.tp <= -1.0, `${a.lufs} LUFS, ${a.tp} dBTP`);
  return `sha256 ${a.hash.slice(0, 16)}… twice; ${a.lufs.toFixed(2)} LUFS, ${a.tp.toFixed(2)} dBTP`;
});
await test('film', 'renderAt(t) is deterministic, even after other frames and live play', async () => {
  await page.setViewportSize({ width: 960, height: 540 });
  const grab = (t) => ev(async (t) => { await window.renderAt(t); return document.getElementById('view').toDataURL('image/png'); }, t);
  const hash = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
  const times = [12.5, 37.0, 46.6, 58.0];
  const first = [];
  for (const t of times) first.push(hash(await grab(t)));
  await grab(3); await grab(51.9);
  const again = [];
  for (const t of [...times].reverse()) again.unshift(hash(await grab(t)));
  const same = times.map((t, i) => first[i] === again[i]);
  ok(same.every(Boolean), 'mismatch at ' + times.filter((t, i) => !same[i]).join(', '));
  ok(new Set(first).size === times.length, 'different times gave identical frames');
  return times.map((t, i) => `t=${t}:${first[i].slice(0, 8)}`).join('  ');
});

await test('health', 'no page errors or console errors during the whole run', async () => {
  ok(!consoleErrors.length, consoleErrors.slice(0, 4).join(' | '));
  return 'clean console';
});

const passed = results.filter((r) => r.pass).length;
log('');
log(`${passed} of ${results.length} tests passed   (${((Date.now() - t0) / 60000).toFixed(1)} min)`);
if (!only) {
  fs.writeFileSync(path.join(ROOT, 'tests', 'results.json'), JSON.stringify({ date: new Date().toISOString(), quality, passed, total: results.length, results }, null, 2));
  fs.writeFileSync(path.join(ROOT, 'tests', 'output.txt'), out.join('\n') + '\n');
}
await browser.close();
server.close();
process.exit(passed === results.length ? 0 : 1);
