// ASCENDANT automated playthrough / regression test (WP-INT).
//   node tools/playtest.mjs [--w 1920 --h 1080] [--seed 7] [--phases title,orbit,descent,low,land,combat,warp,map,upgrades,save,bench] [--bench]
//                           [--quick] [--out shots/pt] [--timeout 240000] [--q "extra=params"] [--keep-going]
// Drives the REAL game (dist/ascendant.html) in the same GPU-forced Chrome as tools/shot.mjs, in DETERMINISTIC mode (frames=0, fixed dt stepping
// through window.__game), injects input via engine.input.inject, screenshots every checkpoint, and reports:
//   console/page errors (deduped) | NaN/non-finite ship+camera state | module health | per-phase PASS/FAIL | frame-time stats (--bench / phase 'bench').
// Exit code: 0 = clean, 2 = failures/errors found, 3 = launch/timeout failure.  Screenshots: <out>/<phase>_<checkpoint>.png (default shots/pt).
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const argv = process.argv.slice(2);
const opt = { soakSeconds: 25, w: 1920, h: 1080, seed: 7, phases: null, bench: false, quick: false, out: 'shots/pt', timeout: 300000, q: '', keepGoing: true, page: 'ascendant' };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--w') opt.w = +argv[++i]; else if (a === '--h') opt.h = +argv[++i]; else if (a === '--seed') opt.seed = +argv[++i];
  else if (a === '--phases') opt.phases = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
  else if (a === '--bench') opt.bench = true; else if (a === '--quick') opt.quick = true; else if (a === '--out') opt.out = argv[++i];
  else if (a === '--timeout') opt.timeout = +argv[++i]; else if (a === '--soak-seconds') opt.soakSeconds = +argv[++i]; else if (a === '--q') opt.q = argv[++i]; else if (a === '--page') opt.page = argv[++i];
}
const ALL = ['title', 'transition', 'orbit', 'descent', 'reentry', 'low', 'land', 'combat', 'dogfight', 'warp', 'station', 'dust', 'site', 'postcards', 'map', 'pause', 'quit', 'settings', 'capturehook', 'upgrades', 'resize', 'save', 'soak', 'bench'];
let phases = opt.phases || (opt.quick ? ['title', 'orbit', 'low', 'combat', 'map'] : ALL);
if (opt.bench && !phases.includes('bench')) phases = [...phases, 'bench'];
const outDir = path.resolve(ROOT, opt.out);
fs.mkdirSync(outDir, { recursive: true });
const pagePath = opt.page.endsWith('.html') ? opt.page : opt.page + '.html';
if (!fs.existsSync(path.join(DIST, pagePath))) { console.error(`missing dist/${pagePath} - run: node src/boot/devbuild.mjs`); process.exit(3); }

// ---- static server + browser (same launch config as tools/shot.mjs) ----------------------------------------------------------------------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.wasm': 'application/wasm', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/favicon.ico') { res.writeHead(204); return res.end(); }
  const p = path.normalize(path.join(DIST, decodeURIComponent(u.pathname)));
  if (!p.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end('not found'); } res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(d); });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const exe = process.env.ASC_BROWSER || ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p));
const gpuArgsFile = path.join(ROOT, '_orchestration', 'gpu_args.txt');
const gpuArgs = fs.existsSync(gpuArgsFile) ? fs.readFileSync(gpuArgsFile, 'utf8').trim().split(/\s+/).filter(Boolean) : [];
let browser;
try {
  browser = await chromium.launch({
    executablePath: exe, headless: true,
    args: [...gpuArgs, '--use-angle=d3d11', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion', '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--force-device-scale-factor=1'],
  });
} catch (e) { console.error('browser launch failed:', e.message); server.close(); process.exit(3); }

// ---- bookkeeping -------------------------------------------------------------------------------------------------------------------------
const results = [];          // { phase, ok, ms, notes[] }
const consoleErrs = new Map(); // text -> count
const consoleWarns = new Map();
const nanReports = [];
const benchRows = [];
const t00 = Date.now();
const fmtMs = (ms) => (ms / 1000).toFixed(1) + 's';
const bump = (m, k) => m.set(k, (m.get(k) || 0) + 1);

let page;
async function shot(name) {
  const f = path.join(outDir, `${name}.png`);
  await page.screenshot({ path: f });
  return f;
}
const ev = (fn, arg) => page.evaluate(fn, arg);
const step = (n, dt) => ev(([n, dt]) => window.__game.step(n, dt), [n, dt || 1 / 60]);
const snap = () => ev(() => window.__game.snapshot());
function checkSnap(s, where, notes) {
  if (!s) return;
  if (!s.finite) { const m = `NON-FINITE state at ${where}: ${JSON.stringify(s.ship)} cam=${JSON.stringify(s.cam)}`; nanReports.push(m); notes.push('NaN: ' + m); }
  if (s.nanEvents) notes.push(`NaN guard fired ${s.nanEvents}x (restored last good state) at ${where}`);
}
async function loadGame(extra = '') {
  const qs = new URLSearchParams(`seed=${opt.seed}&frames=0&fresh=1&hud=1&w=${opt.w}&h=${opt.h}&mute=1&${opt.q}&${extra}`);
  await page.goto(`http://127.0.0.1:${port}/${pagePath}?${qs}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: opt.timeout, polling: 100 });
  const info = await ev(() => ({ gpu: window.__gpu, health: window.__game && window.__game.health, errors: window.__errors || [], faults: window.__game ? [...window.__game.faults.values()].map((f) => `${f.kind}:${f.where}: ${f.msg} x${f.count}`) : [] }));
  return info;
}

async function runPhase(name, fn) {
  const t0 = Date.now(), notes = [];
  let ok = true;
  let skipped = false;
  try { const r = await fn(notes); if (r === false) ok = false; else if (r === 'skip') skipped = true; }
  catch (e) { ok = false; notes.push('EXCEPTION: ' + String(e.message || e).split('\n')[0]); }
  const errsBefore = results.__errs || 0;
  results.push({ phase: name, ok, skipped, ms: Date.now() - t0, notes });
  console.log(`${skipped ? 'SKIP' : ok ? 'PASS' : 'FAIL'}  ${name.padEnd(9)} ${fmtMs(Date.now() - t0).padStart(6)}  ${notes.slice(0, 4).join(' | ')}`);
  for (const n of notes.slice(4)) console.log('                          ' + n);
}

// ---- phases ------------------------------------------------------------------------------------------------------------------------------
const P = {
  async title(notes) {
    const info = await loadGame('scenario=title');
    notes.push('gpu=' + String(info.gpu).replace(/ANGLE \(|\)/g, '').slice(0, 40));
    const post = await ev(() => ({ enabled: window.engine.post.enabled, pipeline: !!window.engine.pipeline, quality: window.engine.quality, prewarm: window.__game.prewarmInfo || null }));
    notes.push(`post.enabled=${post.enabled} pipeline=${post.pipeline} quality=${post.quality} prewarm=${post.prewarm ? post.prewarm.ms + 'ms/' + post.prewarm.materials + ' mats' : 'n/a'}`);
    if (post.enabled === false || !post.pipeline) notes.push('HDR post stack is DISABLED in the shipped game');
    const bad = Object.entries(info.health || {}).filter(([, v]) => v !== 'ok');
    if (bad.length) notes.push('modules not ok: ' + bad.map(([k, v]) => `${k}=${v}`).join(' '));
    if (info.faults.length) notes.push('faults: ' + info.faults.join(' ; '));
    const s = await snap(); checkSnap(s, 'title', notes);
    await step(60);
    await shot('title');
    const s2 = await snap(); checkSnap(s2, 'title+60', notes);
    if (s2.state !== 'title') { notes.push('state=' + s2.state + ' (expected title)'); return false; }
    // Enter -> play
    await page.keyboard.press('Enter');
    await step(90);
    const s3 = await snap(); checkSnap(s3, 'after Enter', notes);
    if (s3.state !== 'play') { notes.push('Enter did not start the game (state=' + s3.state + ')'); return false; }
    await shot('title_play');
    return !(bad.length && bad.some(([k]) => ['player', 'world', 'planet'].includes(k)));
  },
  async transition(notes) {
    // title -> Launch: the cinematic camera must blend into the chase camera (no cut / jump relative to the ship)
    await loadGame('scenario=title');
    await step(120);
    await shot('transition_0_title');
    await page.keyboard.press('Enter');
    const rec = await ev(async () => {
      const e = window.engine, g = window.__game, s = e.player.ship, out = [];
      const rel = () => [e.camPos.x - s.pos.x, e.camPos.y - s.pos.y, e.camPos.z - s.pos.z];
      let prev = rel();
      for (let i = 0; i < 180; i++) {
        await e.stepAsync(1 / 60);
        const r = rel(); const d = Math.hypot(r[0] - prev[0], r[1] - prev[1], r[2] - prev[2]);
        out.push({ i, d, dist: Math.hypot(r[0], r[1], r[2]), state: g.state, fov: e.fov });
        prev = r;
        if (i === 20 || i === 50 || i === 100) window['__t' + i] = true;
      }
      return out;
    });
    await shot('transition_3_end');
    const worst = rec.reduce((m, r) => (r.d > m.d ? r : m), rec[0]);
    notes.push(`state after Enter: ${rec[rec.length - 1].state}; camera-ship distance ${rec[0].dist.toFixed(0)} -> ${rec[rec.length - 1].dist.toFixed(0)} m; worst per-frame camera jump ${worst.d.toFixed(1)} m at frame ${worst.i}; fov ${rec[0].fov.toFixed(0)} -> ${rec[rec.length - 1].fov.toFixed(0)}`);
    return rec[rec.length - 1].state === 'play' && worst.d < 30;
  },
  async orbit(notes) {
    await loadGame();
    const r = await ev(() => window.__game.scenario('orbit', { tier: 1 }));
    checkSnap(r.snapshot, 'orbit', notes);
    await shot('orbit');
    // idle orbit stays alive: 120 more frames, then thrust forward with input injection and make sure the ship moves
    const a = await snap();
    await ev(() => { window.engine.input.inject({ thrustFwd: 1 }); });
    const b = await step(90);
    await ev(() => window.engine.input.inject({ thrustFwd: 0 }));
    checkSnap(b, 'orbit+thrust', notes);
    if (a.ship && b.ship) notes.push(`speed ${Math.round(a.ship.speed)} -> ${Math.round(b.ship.speed)} m/s, alt ${Math.round(b.ship.altitude)} m, mode ${b.ship.mode}`);
    await shot('orbit_thrust');
  },
  async descent(notes) {
    // Seamless descent test, the way a player flies it: cruise toward the planet (speed cap = 0.35*altitude), then the autopilot plunge for the last 100 km.
    await loadGame();
    await ev(() => window.__game.scenario('approach'));
    await shot('descent_approach');
    const r0 = await ev(() => window.__game.scenario('approach', { yaw: 0 }));   // planet dead ahead so plain thrust dives straight at it
    checkSnap(r0.snapshot, 'approach', notes);
    const mode0 = (await snap()).ship.mode;
    if (mode0 !== 'cruise') { await ev(() => window.engine.input.inject({ cruise: 1 })); await step(2); }   // 'cruise' is a toggle action (press edge); the approach scenario already starts in cruise
    await ev(() => { const I = window.engine.input; I.inject({ cruise: 0 }); I.inject({ thrustFwd: 1 }); });
    const marks = [1e6, 3e5, 1e5, 3e4, 1e4, 3e3, 1e3, 300, 100];
    const names = (m) => (m >= 1000 ? Math.round(m / 1000) + 'km' : m + 'm');
    let mi = 0, frames = 0, last = null, worstJump = 0, handedOver = false;
    while (mi < marks.length && frames < 12000) {
      if (!handedOver && last && last.ship && last.ship.altitude < 1.2e5) { // hand the last 100 km to the autopilot (needs a ground point ahead)
        handedOver = true;
        const how = await ev(() => {
          const g = window.__game, p = g.engine.player;
          g.engine.input.inject({ thrustFwd: 0 });
          if (p.autopilot && p.autopilot.descendTo) { const t = g.targetAhead(2.5e5); p.autopilot.descendTo(t.body, t.lat, t.lon, 0, { speed: 3000 }); return 'autopilot'; }
          g.engine.input.inject({ thrustFwd: 1 }); return 'input';
        });
        notes.push('last 100 km via ' + how);
      }
      const alt = last && last.ship ? last.ship.altitude : 1e9, spd = last && last.ship ? Math.max(1, last.ship.speed) : 1000;
      const gap = Math.max(1, alt - marks[mi]);
      const n = Math.max(1, Math.min(40, Math.floor((0.25 * gap) / spd / (1 / 60))));
      const s = await step(n);
      frames += n;
      checkSnap(s, `descent f${frames}`, notes);
      if (last && last.ship && s.ship && s.cam && last.cam) { // camera continuity: no teleport-sized jumps relative to the ship motion
        const d = Math.hypot(s.cam.pos[0] - last.cam.pos[0], s.cam.pos[1] - last.cam.pos[1], s.cam.pos[2] - last.cam.pos[2]);
        const expect = (Math.max(s.ship.speed, last.ship.speed) + 1) * (n / 60) * 1.6 + 80;
        if (d > expect) worstJump = Math.max(worstJump, d / expect);
      }
      last = s;
      while (mi < marks.length && s.ship && s.ship.altitude <= marks[mi]) { await shot('descent_' + names(marks[mi])); mi++; }
      if (s.ship && (s.ship.mode === 'landed' || s.ship.mode === 'dead')) { if (s.ship.mode === 'dead') notes.push('ship destroyed during descent'); break; }
    }
    await ev(() => window.engine.input.inject({ thrustFwd: 0 }));
    notes.push(`reached ${mi}/${marks.length} altitude marks in ${frames} frames, final alt ${last && last.ship ? Math.round(last.ship.altitude) : '?'} m, mode ${last && last.ship && last.ship.mode}`);
    if (worstJump > 1) notes.push(`camera jump ${worstJump.toFixed(1)}x over the expected motion (pop/jitter?)`);
    return mi >= 6 && worstJump <= 1;
  },
  async reentry(notes) {
    await loadGame();
    const r = await ev(() => window.__game.scenario('reentry'));
    checkSnap(r.snapshot, 'reentry', notes);
    const s = await step(120); checkSnap(s, 'reentry+120', notes);
    notes.push(`alt ${s.ship && Math.round(s.ship.altitude)} m speed ${s.ship && Math.round(s.ship.speed)} heat ${s.fx && s.fx.heat}`);
    await shot('reentry');
  },
  async low(notes) {
    await loadGame();
    const r = await ev(() => window.__game.scenario('low'));
    checkSnap(r.snapshot, 'low', notes);
    notes.push('spot ' + JSON.stringify(r.extra && r.extra.spot));
    await shot('low');
    const s = await step(180); checkSnap(s, 'low+180', notes);
    await shot('low_flying');
    if (s.ship) notes.push(`alt ${Math.round(s.ship.altitude)} m speed ${Math.round(s.ship.speed)} mode ${s.ship.mode}`);
    // terrain pop / jitter probe: fly forward at speed for 600 frames; a pop shows up as a spike in the SECOND difference of ground altitude
    const pr = await ev(async () => {
      const e = window.engine, s = e.player.ship;
      e.input.inject({ thrustFwd: 1, boost: 0 });
      const alt = [], sp = [], cam = [];
      for (let i = 0; i < 600; i++) { await e.stepAsync(1 / 60); alt.push(Number.isFinite(s.groundAlt) ? s.groundAlt : s.altitude); sp.push(s.speed); cam.push(e.camPos.x, e.camPos.y, e.camPos.z); }
      e.input.inject({ thrustFwd: 0 });
      let worst = 0, wi = 0, sum = 0, n = 0;
      for (let i = 2; i < alt.length; i++) { const d = Math.abs(alt[i] - 2 * alt[i - 1] + alt[i - 2]); sum += d; n++; if (d > worst) { worst = d; wi = i; } }
      let cworst = 0;
      for (let i = 2; i < sp.length; i++) { const a = [0, 1, 2].map((k) => cam[3 * i + k] - 2 * cam[3 * (i - 1) + k] + cam[3 * (i - 2) + k]); const d = Math.hypot(a[0], a[1], a[2]); if (d > cworst) cworst = d; }
      return { worst: +worst.toFixed(3), at: wi, mean: +(sum / n).toFixed(4), minAlt: +Math.min(...alt).toFixed(1), maxAlt: +Math.max(...alt).toFixed(1), speed: +sp[sp.length - 1].toFixed(0), camAccelMax: +cworst.toFixed(2), speedStart: +sp[0].toFixed(0) };
    });
    notes.push(`flight probe: alt ${pr.minAlt}..${pr.maxAlt} m, speed ${pr.speedStart}->${pr.speed}, |d2 alt| worst ${pr.worst} m (mean ${pr.mean}) at f${pr.at}, cam accel max ${pr.camAccelMax} m/f^2`);
    if (pr.minAlt < 1) { notes.push('ship touched the ground during the low flight probe'); }
    await shot('low_probe_end');
    // a pop is an isolated spike: ground-altitude second difference scales with speed^2 over rugged terrain (10 m/frame at 600 m/s), so judge outliers against the mean
    return (pr.worst < 4 || pr.worst < 16 * pr.mean) && pr.minAlt >= 1;
  },
  async land(notes) {
    await loadGame();
    const r = await ev(() => window.__game.scenario('land'));
    checkSnap(r.snapshot, 'land', notes);
    await shot('land');
    notes.push('mode ' + (r.extra && r.extra.mode));
    // take off again: up + forward
    await ev(() => window.engine.input.inject({ up: 1 }));
    const s = await step(180); await ev(() => window.engine.input.inject({ up: 0 }));
    checkSnap(s, 'takeoff', notes);
    notes.push(`after takeoff: alt ${s.ship && Math.round(s.ship.altitude)} m mode ${s.ship && s.ship.mode}`);
    await shot('takeoff');
    return r.extra && r.extra.mode === 'landed';
  },
  async combat(notes) {
    await loadGame();
    await ev(() => { const e = window.engine; window.__pt = { kills: 0, loot: 0, hits: 0 }; e.on('enemy:destroyed', () => window.__pt.kills++); e.on('loot', () => window.__pt.loot++); e.on('player:hit', () => window.__pt.hits++); });
    const r = await ev(() => window.__game.scenario('combat'));
    checkSnap(r.snapshot, 'combat', notes);
    await shot('combat_start');
    const n0 = await ev(() => (window.engine.combat && window.engine.combat.entities ? window.engine.combat.entities.size : -1));
    await ev(() => window.engine.input.inject({ fire1: 1, thrustFwd: 0.6 }));
    let s;
    for (let i = 0; i < 6; i++) { s = await step(60); checkSnap(s, 'combat+' + (i + 1) * 60, notes); if (i === 2) await shot('combat_mid'); }
    await ev(() => window.engine.input.inject({ fire1: 0, thrustFwd: 0 }));
    await shot('combat_end');
    const pt = await ev(() => window.__pt);
    const n1 = await ev(() => (window.engine.combat && window.engine.combat.entities ? window.engine.combat.entities.size : -1));
    notes.push(`entities ${n0} -> ${n1}, kills ${pt.kills}, loot ${pt.loot}, hits taken ${pt.hits}`);
    return n0 >= 0;
  },
  async warp(notes) {
    await loadGame();
    await ev(() => { const e = window.engine; window.__pw = { start: 0, arrived: 0, entered: 0 }; e.on('warp:start', () => window.__pw.start++); e.on('warp:arrived', () => window.__pw.arrived++); e.on('system:entered', () => window.__pw.entered++); });
    const sys0 = await ev(() => window.engine.world && window.engine.world.system && window.engine.world.system.desc.id);
    const r = await ev(() => window.__game.scenario('warp', { settle: 120 }));
    checkSnap(r.snapshot, 'warp', notes);
    await shot('warp_mid');
    let s;
    for (let i = 0; i < 12; i++) { s = await step(60); checkSnap(s, 'warp+' + i, notes); const w = await ev(() => window.__pw); if (w.arrived) break; if (i === 2) await shot('warp_late'); }
    const w = await ev(() => window.__pw);
    const sys1 = await ev(() => window.engine.world && window.engine.world.system && window.engine.world.system.desc.id);
    await step(60); await shot('warp_arrived');
    notes.push(`events ${JSON.stringify(w)}, system ${sys0} -> ${sys1}`);
    return w.arrived > 0 && sys1 !== sys0;
  },
  async dogfight(notes) {
    // WP-G demoPilot flies the player through a wave: kills > 0, player survives, no faults
    await loadGame();
    await ev(() => { const e = window.engine; window.__pd = { kills: 0, loot: 0, hits: 0, spawned: 0 }; e.on('enemy:destroyed', () => window.__pd.kills++); e.on('loot', () => window.__pd.loot++); e.on('player:hit', () => window.__pd.hits++); e.on('enemy:spawned', () => window.__pd.spawned++); });
    const r = await ev(() => window.__game.scenario('dogfight', { settle: 120 }).then((x) => x, (e) => ({ error: String((e && e.message) || e) })));
    if (r.error) { notes.push(r.error); return /demoPilot missing|no player/.test(r.error) ? 'skip' : false; }
    checkSnap(r.snapshot, 'dogfight', notes);
    await shot('dogfight_start');
    let s;
    for (let i = 0; i < 16; i++) { s = await step(120); checkSnap(s, 'dogfight+' + (i + 1) * 120, notes); if (i === 5) await shot('dogfight_mid'); if (s.ship && s.ship.mode === 'dead') break; }
    await shot('dogfight_end');
    const pd = await ev(() => window.__pd);
    const ents = await ev(() => (window.engine.combat.entities ? window.engine.combat.entities.size : -1));
    notes.push(`spawned ${pd.spawned}, kills ${pd.kills}, loot ${pd.loot}, hits taken ${pd.hits}, enemies left ${ents}, hull ${s.stats && Math.round(s.stats.hull)}, mode ${s.ship && s.ship.mode}`);
    return pd.kills >= 3 && !(s.ship && s.ship.mode === 'dead');
  },
  async station(notes) {
    await loadGame('autostart=1');
    const r = await ev(() => window.__game.scenario('station').then((x) => x, (e) => ({ error: String((e && e.message) || e) })));
    if (r.error) { notes.push(r.error); return /no orbital station|stations/.test(r.error) ? 'skip' : false; }
    checkSnap(r.snapshot, 'station', notes);
    notes.push(`model ${r.extra.model}, radius ${r.extra.radius} m, shot distance ${r.extra.dist} m`);
    await shot('station');
    const s = await step(240); checkSnap(s, 'station+240', notes);
    await shot('station_later');
    return r.extra.model !== 'none';
  },
  async dust(notes) {
    // D2 spaceDust: streaks that convey speed in empty space
    await loadGame();
    const has = await ev(() => !!window.engine.spaceDust);
    if (!has) { notes.push('engine.spaceDust missing'); return 'skip'; }
    await ev(() => window.__game.scenario('combat', { settle: 20 }));
    await ev(() => { window.engine.input.inject({ thrustFwd: 1, boost: 1 }); });
    const s = await step(150); checkSnap(s, 'dust', notes);
    await shot('dust_fast');
    await ev(() => window.engine.input.inject({ thrustFwd: 0, boost: 0 }));
    notes.push(`speed ${s.ship && Math.round(s.ship.speed)} m/s mode ${s.ship && s.ship.mode}`);
    return true;
  },
  async site(notes) {
    // D1b findSite + setSunElevation + sitePose: one low flight per biome archetype
    await loadGame();
    const has = await ev(() => !!(window.engine.world && window.engine.world.findSite));
    if (!has) { notes.push('world.findSite missing'); return 'skip'; }
    const kinds = opt.quick ? ['coast', 'forest'] : ['coast', 'forest', 'mountains'];   // desert / snow / plains do not exist (or are night) on the terran home: covered by the postcards phase
    const bad = [];
    for (const kind of kinds) {
      const r = await ev((k) => window.__game.scenario('site', { kind: k, settle: 70 }).then((x) => x, (e) => ({ error: String((e && e.message) || e) })), kind);
      if (r.error) { bad.push(kind + ': ' + r.error); continue; }
      checkSnap(r.snapshot, 'site ' + kind, notes);
      await shot('site_' + kind);
      notes.push(`${kind}: biome ${r.extra.biome} sun ${r.extra.sun && r.extra.sun.elevDeg}deg alt ${r.snapshot.ship && Math.round(r.snapshot.ship.altitude)} m`);
    }
    if (bad.length) notes.push('bad: ' + bad.join(' | '));
    return bad.length === 0;
  },
  async postcards(notes) {
    // D1b curated showcase planets (every archetype / star class): enter each system, orbit shot, no errors
    await loadGame();
    const kinds = await ev(() => { const w = window.engine.world; return w && w.postcards ? w.postcards.map((c) => c.kind) : null; });
    if (!kinds) { notes.push('world.postcards missing'); return 'skip'; }
    let ok = 0; const bad = [];
    for (const kind of [...new Set(kinds)]) {
      try {
        const info = await ev(async (k) => {
          const g = window.__game, w = g.engine.world, pick = w.pickShowcase(k);
          if (!pick) return null;
          const at = await g.goto(pick);
          const r = await g.scenario('orbit', { settle: 40 });
          return { name: pick.name, at, snap: r.snapshot };
        }, kind);
        if (!info) { bad.push(kind + ': no pick'); continue; }
        checkSnap(info.snap, 'postcard ' + kind, notes);
        await shot('postcard_' + kind);
        ok++;
      } catch (e) { bad.push(kind + ': ' + String(e.message).split('\n')[0]); }
    }
    notes.push(`${ok}/${new Set(kinds).size} postcards rendered`);
    if (bad.length) notes.push('bad: ' + bad.join(' | '));
    return bad.length === 0;
  },
  async map(notes) {
    await loadGame('autostart=1');
    await step(30);
    const has = await ev(() => !!(window.engine.ui && window.engine.ui.showMenu));
    if (!has) { notes.push('engine.ui.showMenu missing'); return false; }
    await ev(() => window.engine.ui.showMenu('map')); await step(30); await shot('map');
    const s = await snap(); notes.push('menu=' + s.menu + ' paused=' + s.paused);
    await ev(() => window.engine.ui.showMenu(null)); await step(10);
    const s2 = await snap(); return s.menu === 'map' && s2.menu === null && !s2.paused;
  },
  async pause(notes) {
    // Esc -> H's pause menu: the simulation freezes (dt=0), input is ignored, Esc again resumes
    await loadGame('autostart=1');
    await step(30);
    await page.keyboard.press('Escape');
    await step(5);
    const a = await snap();
    await ev(() => window.engine.input.inject({ thrustFwd: 1 }));
    await step(40);
    const b = await snap();
    await ev(() => window.engine.input.inject({ thrustFwd: 0 }));
    const frozen = b.time === a.time && JSON.stringify(a.ship.pos) === JSON.stringify(b.ship.pos);
    await shot('pause_menu');
    await page.keyboard.press('Escape');
    await step(30);
    const c = await snap();
    notes.push(`menu ${a.menu} paused=${a.paused} frozen=${frozen} (t ${a.time} -> ${b.time}) | after Esc: menu ${c.menu} paused=${c.paused} t ${c.time}`);
    return a.menu === 'pause' && a.paused && frozen && c.menu === null && !c.paused && c.time > b.time;
  },
  async quit(notes) {
    // pause menu -> Quit: back to the cinematic title orbit, then Launch again
    await loadGame('autostart=1');
    await step(30);
    await ev(() => { window.engine.ui.showMenu('pause'); });
    await step(5);
    await ev(() => window.engine.ui.menus.act('quit'));
    await step(40);
    const s = await snap();
    notes.push(`after quit: state ${s.state} menu ${s.menu} mode ${s.ship && s.ship.mode}`);
    checkSnap(s, 'quit', notes);
    if (s.state !== 'title') return false;
    await shot('quit_title');
    await page.keyboard.press('Enter');
    await step(60);
    const s2 = await snap();
    notes.push('after Enter: ' + s2.state);
    return s2.state === 'play' && !(s2.ship && s2.ship.mode === 'dead');
  },
  async settings(notes) {
    // H3: settings + controls menus open from the title and return to it; both must render without errors
    await loadGame('scenario=title');
    await step(30);
    const has = await ev(() => !!(window.engine.ui && window.engine.ui.menus && window.engine.ui.menus.act));
    if (!has) { notes.push('engine.ui.menus.act missing'); return 'skip'; }
    const r = {};
    for (const name of ['settings', 'controls']) {
      try {
        await ev((n) => window.engine.ui.menus.act(n), name);
        await step(15);
        r[name] = (await snap()).menu;
        await shot('menu_' + name);
        await ev(() => window.engine.ui.menus.act('back'));
        await step(10);
      } catch (e) { r[name] = 'ERR ' + String(e.message).split('\n')[0]; }
    }
    const s2 = await snap();
    notes.push(`settings -> ${r.settings}, controls -> ${r.controls}, after back: ${s2.menu}`);
    return r.settings === 'settings' && (r.controls === 'controls' || r.controls === 'settings') && s2.menu === 'title';   // 'controls' is a tab of the settings menu
  },
  async capturehook(notes) {
    // the film pipeline's page side (?capture=1 -> window.__capture): boots without a title / audio / rAF loop, begin() + a few frames run, no errors
    await page.goto(`http://127.0.0.1:${port}/${pagePath}?seed=${opt.seed}&capture=1&w=${opt.w}&h=${opt.h}&mute=1&hud=1`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__ready === true, null, { timeout: opt.timeout, polling: 100 });
    const pre = await ev(() => ({ cap: !!window.__capture, state: window.__game.state, time: window.engine.time, raf: !!window.engine._raf, errors: (window.__errors || []).length }));
    notes.push(`__capture=${pre.cap} state=${pre.state} engine.time=${pre.time.toFixed(3)} rAF loop=${pre.raf}`);
    if (!pre.cap) return 'skip';
    const r = await ev(async () => {
      const info = await window.__capture.begin({ fps: 30, simHz: 60, fromFrame: 0 });
      for (let i = 0; i < 6; i++) await window.__capture.frame(i);
      return { total: info && info.total, snap: window.__game.snapshot() };
    });
    checkSnap(r.snap, 'capture frames', notes);
    notes.push(`begin() -> ${r.total} frames; after 6 frames: mode ${r.snap.ship && r.snap.ship.mode}, alt ${r.snap.ship && Math.round(r.snap.ship.altitude)} m`);
    return pre.state === 'play' && !pre.raf && pre.time < 0.5 && pre.errors === 0;
  },
  async upgrades(notes) {
    await loadGame('autostart=1');
    await step(30);
    const info = await ev(() => {
      const e = window.engine, g = e.game; if (!g) return null;
      window.__pu = { purchased: 0 }; e.on('upgrade:purchased', () => window.__pu.purchased++);
      g.credits = 1e6; if (g.resources) for (const k of Object.keys(g.resources)) g.resources[k] = 1e4;
      e.ui && e.ui.showMenu && e.ui.showMenu('upgrades');
      const ups = (g.UPGRADES || []).map((u) => u.id);
      let bought = 0; for (const id of ups) { try { if (g.canAfford(id) && g.buy(id)) bought++; } catch (_) { /* reported below */ } }
      return { ups: ups.length, bought, tier: g.tier };
    });
    if (!info) { notes.push('engine.game missing'); return false; }
    await step(30); await shot('upgrades');
    const pu = await ev(() => window.__pu);
    notes.push(`upgrades ${info.ups}, bought ${info.bought}, events ${pu.purchased}, tier ${info.tier}`);
    await ev(() => window.engine.ui && window.engine.ui.showMenu && window.engine.ui.showMenu(null));
    return info.ups > 0 && info.bought > 0;
  },
  async resize(notes) {
    // window resize / DPR: the canvas, the HDR targets and H's HUD must follow (no stretched or cropped frame)
    // no w/h params here: they pin the render size for QA tools; a real player's window drives it
    await page.goto(`http://127.0.0.1:${port}/${pagePath}?seed=${opt.seed}&autostart=1&frames=0&fresh=1&mute=1&hud=1`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__ready === true, null, { timeout: opt.timeout, polling: 100 });
    const sizes = [[1000, 600], [1600, 900], [800, 800]];
    let ok = true;
    for (const [w, h] of sizes) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(400);
      await step(3);
      const r = await ev(() => { const e = window.engine, c = e.canvas; return { win: [window.innerWidth, window.innerHeight], canvas: [c.width, c.height], css: [c.clientWidth, c.clientHeight], pr: e.pixelRatio, aspect: +e.camera.aspect.toFixed(3), hdr: [e.hdr.width, e.hdr.height] }; });
      const good = r.css[0] === w && r.css[1] === h && Math.abs(r.aspect - w / h) < 0.01 && r.canvas[0] === Math.floor(w * r.pr) && r.hdr[0] === Math.floor(w * r.pr);
      notes.push(`${w}x${h}: canvas ${r.canvas.join('x')} css ${r.css.join('x')} pr ${r.pr} aspect ${r.aspect} hdr ${r.hdr.join('x')} ${good ? 'ok' : 'MISMATCH'}`);
      if (!good) ok = false;
      if (w === 800) await shot('resize_800x800');
    }
    await page.setViewportSize({ width: opt.w, height: opt.h });
    return ok;
  },
  async save(notes) {
    // end-to-end: real-time page (no automation params, so H's noSave is off) -> Launch -> change state -> save -> reload -> Continue -> state restored
    const plain = async () => {
      await page.goto(`http://127.0.0.1:${port}/${pagePath}?seed=${opt.seed}&w=${opt.w}&h=${opt.h}&mute=1`, { waitUntil: 'load' });
      await page.waitForFunction(() => window.__ready === true, null, { timeout: opt.timeout, polling: 100 });
    };
    await page.goto(`http://127.0.0.1:${port}/${pagePath}?mute=1`, { waitUntil: 'load' });
    await ev(() => { try { localStorage.clear(); } catch (_) { /* ignore */ } });
    await plain();
    const t0 = await ev(() => ({ has: window.engine.game.hasSave(), state: window.__game.state }));
    await page.keyboard.press('Enter');                       // H title: Launch
    await page.waitForTimeout(800);
    const s1 = await ev(() => { const g = window.engine.game; g.credits = 4321; g.resources.ore = 77; return { saved: g.save(), started: g.started, state: window.__game.state }; });
    await plain();                                            // reload
    const t1 = await ev(() => ({ has: window.engine.game.hasSave(), menu: window.engine.ui && window.engine.ui.menu }));
    await page.keyboard.press('Enter');                       // H title: Continue is the hot button when a save exists
    await page.waitForTimeout(800);
    const t2 = await ev(() => ({ credits: window.engine.game.credits, ore: window.engine.game.resources.ore, state: window.__game.state, started: window.engine.game.started }));
    notes.push(`fresh hasSave=${t0.has} | launch -> state ${s1.state}, saved=${s1.saved} | reload hasSave=${t1.has} menu=${t1.menu} | continue -> credits ${t2.credits} ore ${t2.ore} state ${t2.state}`);
    return !t0.has && s1.saved === true && t1.has && t2.credits === 4321 && t2.ore === 77 && t2.state === 'play';
  },
  async soak(notes) {
    // REAL-TIME play (rAF loop, normal boot incl. warm-up tour): Launch -> low flight over fresh terrain at boost speed for N s.
    // Reports the frame-interval distribution (hitches / GC), JS heap and three.js resource growth, faults. N = --soak-seconds (default 25).
    await page.goto(`http://127.0.0.1:${port}/${pagePath}?seed=${opt.seed}&w=${opt.w}&h=${opt.h}&mute=1`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__ready === true, null, { timeout: opt.timeout, polling: 100 });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1500);
    await ev(() => window.__game.scenario('low', { settle: 40 }));       // stops / restarts the loop itself
    await page.waitForTimeout(500);
    const r = await ev(async (secs) => {
      const e = window.engine, I = e.input;
      const dts = [], res0 = e.stats(), heap0 = performance.memory ? performance.memory.usedJSHeapSize : 0, ents0 = e.combat && e.combat.entities ? e.combat.entities.size : -1;
      I.inject({ thrustFwd: 1, boost: 1 });
      let last = 0; const t00 = performance.now(); let minAlt = 1e9;
      await new Promise((resolve) => { const tick = (t) => { if (last) dts.push(t - last); last = t; const s = e.player.ship; if (s.altitude < minAlt) minAlt = s.altitude; if (t - t00 < secs * 1000) requestAnimationFrame(tick); else resolve(); }; requestAnimationFrame(tick); });
      I.inject({ thrustFwd: 0, boost: 0 });
      const a = dts.slice().sort((x, y) => x - y), q = (p) => +a[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(1);
      const res1 = e.stats(), s = e.player.ship;
      return { frames: dts.length, fps: +(1000 / (dts.reduce((x, y) => x + y, 0) / dts.length)).toFixed(1), p50: q(0.5), p95: q(0.95), p99: q(0.99), max: q(1), over25: dts.filter((d) => d > 25).length, over50: dts.filter((d) => d > 50).length,
        heapMB: [Math.round(heap0 / 1048576), Math.round((performance.memory ? performance.memory.usedJSHeapSize : 0) / 1048576)], geom: [res0.geometries, res1.geometries], tex: [res0.textures, res1.textures], ents: [ents0, e.combat && e.combat.entities ? e.combat.entities.size : -1],
        speed: Math.round(s.speed), alt: Math.round(s.altitude), minAlt: Math.round(minAlt), mode: s.mode, faults: [...window.__game.faults.values()].map((f) => `${f.kind}:${f.where}: ${f.msg} x${f.count}`) };
    }, opt.soakSeconds);
    const s = await snap(); checkSnap(s, 'soak end', notes);
    await shot('soak_end');
    notes.push(`${r.frames} frames: ${r.fps} fps | dt ms p50 ${r.p50} p95 ${r.p95} p99 ${r.p99} max ${r.max} | >25ms: ${r.over25}, >50ms: ${r.over50} | heap MB ${r.heapMB.join('->')} | geometries ${r.geom.join('->')} textures ${r.tex.join('->')} | enemies ${r.ents.join('->')} | speed ${r.speed} m/s alt ${r.alt} m (min ${r.minAlt}) ${r.mode}`);
    if (r.faults.length) notes.push('faults: ' + r.faults.join(' ; '));
    return r.fps >= 40 && r.max < 500 && !r.faults.length && r.minAlt > 0 && r.geom[1] < r.geom[0] * 2 + 200;
  },
  async bench(notes) {
    // frame-time stats per state: p95 <= 16.7 ms is the target at 1080p
    await loadGame();
    const states = [['orbit', {}], ['approach', {}], ['reentry', {}], ['low', {}], ['land', { noAutopilot: true, maxFrames: 60 }], ['combat', {}], ['dogfight', { settle: 200 }], ['station', {}]];
    let allOk = true;
    for (const [name, o] of states) {
      try {
        await ev(([n, o]) => window.__game.scenario(n, o), [name, o]);
        const b = await ev(() => window.__game.bench(150));
        const ok = b.p95Ms <= 16.7;
        allOk = allOk && ok;
        benchRows.push({ state: name, ...b, ok });
        const st = await ev(() => window.engine.stats());
        benchRows[benchRows.length - 1].draws = st.drawCalls; benchRows[benchRows.length - 1].tris = st.triangles;
      } catch (e) { const msg = String(e.message).split('\n')[0]; const missing = /no orbital station|demoPilot missing/.test(msg); benchRows.push({ state: name, error: msg, skipped: missing }); if (!missing) allOk = false; }
    }
    return allOk;
  },
};

// ---- run ---------------------------------------------------------------------------------------------------------------------------------
let code = 0;
try {
  const ctx = await browser.newContext({ viewport: { width: opt.w, height: opt.h }, deviceScaleFactor: 1 });
  page = await ctx.newPage();
  page.setDefaultTimeout(opt.timeout);
  page.on('console', (m) => {
    const t = m.type(), text = m.text().slice(0, 400);
    if (t === 'error') bump(consoleErrs, text); else if (t === 'warning') bump(consoleWarns, text);
  });
  page.on('pageerror', (e) => bump(consoleErrs, '[pageerror] ' + String(e.stack || e.message).split('\n').slice(0, 3).join(' | ')));
  console.log(`ASCENDANT playtest  ${opt.w}x${opt.h}  seed ${opt.seed}  phases: ${phases.join(',')}`);
  for (const ph of phases) {
    if (!P[ph]) { console.log('SKIP  unknown phase ' + ph); continue; }
    await runPhase(ph, P[ph]);
    // page-level errors collected by the game itself (window.__errors) after each phase
    try {
      const errs = await ev(() => window.__errors || []);
      for (const e of errs) bump(consoleErrs, '[window.__errors] ' + String(e).split('\n').slice(0, 3).join(' | '));
      await ev(() => { window.__errors = []; });
    } catch (_) { /* page may be gone */ }
  }
} catch (e) {
  console.error('playtest aborted:', e.message);
  code = 3;
} finally {
  await browser.close().catch(() => {});
  server.close();
}

// ---- report ------------------------------------------------------------------------------------------------------------------------------
console.log('\n==== SUMMARY ====');
const failed = results.filter((r) => !r.ok);
const nSkip = results.filter((r) => r.skipped).length;
console.log(`phases: ${results.length - failed.length - nSkip}/${results.length - nSkip} passed${nSkip ? ` (${nSkip} skipped: feature not present yet)` : ''} in ${fmtMs(Date.now() - t00)}`);
if (benchRows.length) {
  console.log('\nframe time (1080p, forced GPU sync):');
  console.log('  state      avg ms   p95 ms   p99 ms   max ms   fps    cpu avg  draws   tris');
  for (const r of benchRows) console.log(r.error ? `  ${r.state.padEnd(9)} ERROR ${r.error}` : `  ${r.state.padEnd(9)} ${String(r.avgMs).padStart(6)}   ${String(r.p95Ms).padStart(6)}   ${String(r.p99Ms).padStart(6)}   ${String(r.maxMs).padStart(6)}  ${String(r.fps).padStart(5)}   ${String(r.cpuAvgMs).padStart(6)}  ${String(r.draws).padStart(5)}  ${String(r.tris).padStart(7)}  ${r.ok ? 'OK' : 'SLOW'}`);
}
if (nanReports.length) { console.log('\nNaN / non-finite state:'); for (const n of [...new Set(nanReports)].slice(0, 8)) console.log('  ' + n); }
const errs = [...consoleErrs.entries()].filter(([t]) => !/Failed to load resource.*404/.test(t));
if (errs.length) { console.log(`\nconsole/page ERRORS (${errs.length} distinct):`); for (const [t, n] of errs.slice(0, 25)) console.log(`  x${n}  ${t}`); }
if (consoleWarns.size) { console.log(`\nconsole warnings (${consoleWarns.size} distinct, first 12):`); for (const [t, n] of [...consoleWarns.entries()].slice(0, 12)) console.log(`  x${n}  ${t.slice(0, 220)}`); }
if (benchRows.length) {
  try {
    const f = path.join(ROOT, '_orchestration', 'perf_table.md');
    let head = '';
    if (!fs.existsSync(f)) head = '# GPU / frame time per scenario (tools/playtest.mjs bench: 1080p, forced GPU sync via readPixels, RTX 3090). Newest at the bottom.\n\n| time | build | state | avg ms | p95 ms | p99 ms | max ms | fps | cpu avg ms | draws | tris | res |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n';
    let build = '?';
    try { build = fs.statSync(path.join(DIST, pagePath)).size > 2.2e6 ? 'dev' : 'min'; build += ' ' + new Date(fs.statSync(path.join(DIST, pagePath)).mtimeMs).toTimeString().slice(0, 8); } catch (_) { /* ignore */ }
    const hm = new Date().toTimeString().slice(0, 5);
    const rows = benchRows.filter((r) => !r.error).map((r) => `| ${hm} | ${build} | ${r.state} | ${r.avgMs} | ${r.p95Ms} | ${r.p99Ms} | ${r.maxMs} | ${r.fps} | ${r.cpuAvgMs} | ${r.draws} | ${r.tris} | ${opt.w}x${opt.h} |`).join('\n');
    if (rows) fs.appendFileSync(f, head + rows + '\n');
    console.log('perf table appended: _orchestration/perf_table.md');
  } catch (e) { console.log('perf table write failed: ' + e.message); }
}
console.log(`\nscreenshots: ${path.relative(ROOT, outDir)}${path.sep}*.png`);
if (code === 0 && (failed.length || errs.length || nanReports.length)) code = 2;
console.log(code === 0 ? 'RESULT: GREEN' : code === 2 ? 'RESULT: RED (see above)' : 'RESULT: ABORTED');
process.exit(code);
