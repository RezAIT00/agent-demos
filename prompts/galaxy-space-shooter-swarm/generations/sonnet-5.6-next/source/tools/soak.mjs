// ASCENDANT soak / leak test (WP-G3).  Runs the REAL game (dist/ascendant.html) headless in the same GPU-forced Chrome as tools/shot.mjs, in deterministic
// stepping mode, for N minutes of SIMULATED time: combat (engine.combat.demoPilot + wave director) -> real warp hops + goto hops between systems ->
// reentry / low flight -> landing + takeoff -> back to the home system.  Every --sample seconds it records renderer.info.memory (geometries/textures),
// programs, draw calls/triangles, JS heap (after gc()), DOM nodes, event listeners, systems, scene children, engine.pending(), errors/faults and frame time.
// Fails (exit 2) on NaN snapshots, console/page errors, faults, or unbounded growth; prints culprits (listener registration sites mapped to src files).
//   node build.mjs game --dev   (unminified bundle -> readable stack traces)
//   node tools/soak.mjs [--minutes 10] [--seed 7] [--w 1280 --h 720] [--sample 10] [--out _orchestration/soak_report.json] [--timeout 900000]
//   node tools/soak.mjs --mode balance ...   (economy simulation, see the bottom of this file)
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const argv = process.argv.slice(2);
const opt = { mode: 'soak', minutes: 10, seed: 7, w: 1280, h: 720, sample: 10, out: '_orchestration/soak_report.json', timeout: 900000, page: 'ascendant', danger: '0.1,0.35,0.6,0.85', tiers: '1,2,3,4,5', simMin: 6, quick: false };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i], nx = () => argv[++i];
  if (a === '--mode') opt.mode = nx(); else if (a === '--minutes') opt.minutes = +nx(); else if (a === '--seed') opt.seed = +nx(); else if (a === '--w') opt.w = +nx(); else if (a === '--h') opt.h = +nx();
  else if (a === '--sample') opt.sample = +nx(); else if (a === '--out') opt.out = nx(); else if (a === '--timeout') opt.timeout = +nx(); else if (a === '--danger') opt.danger = nx(); else if (a === '--tiers') opt.tiers = nx();
  else if (a === '--sim-minutes') opt.simMin = +nx(); else if (a === '--tune') opt.tune = JSON.parse(nx()); else if (a === '--collect') opt.collect = +nx(); else if (a === '--danger-all') opt.dangerAll = +nx(); else if (a === '--no-write') opt.noWrite = true; else if (a === '--explore') opt.explore = JSON.parse(nx()); else if (a === '--quick') opt.quick = true;
}
const pagePath = opt.page + '.html';
if (!fs.existsSync(path.join(DIST, pagePath))) { console.error('missing dist/' + pagePath + ' - run: node build.mjs game --dev'); process.exit(3); }

// ---- static server + browser (launch config copied from tools/shot.mjs; + --expose-gc so the JS heap can be measured after a forced collection) ----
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
      '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion', '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--force-device-scale-factor=1',
      '--js-flags=--expose-gc'],
  });
} catch (e) { console.error('browser launch failed:', e.message); server.close(); process.exit(3); }
const finish = async (code) => { try { await browser.close(); } catch (_) { /* ignore */ } server.close(); process.exit(code); };

const ctx = await browser.newContext({ viewport: { width: opt.w, height: opt.h }, deviceScaleFactor: 1 });
// attribution hook: remember WHERE every engine.on() listener was registered (stack -> bundle line -> src module)
await ctx.addInitScript(() => {
  let _e; const sites = {}; window.__lsites = sites;
  Object.defineProperty(window, 'engine', { configurable: true, get() { return _e; }, set(v) {
    _e = v;
    if (v && v.on && !v.__wrapped) {
      v.__wrapped = true; const on = v.on.bind(v);
      v.on = (name, fn) => { const st = String(new Error().stack || '').split('\n').slice(2, 5).map((s) => s.trim()).join(' <- '); const k = name + ' @ ' + st; sites[k] = (sites[k] || 0) + 1; return on(name, fn); };
    }
  } });
});
const page = await ctx.newPage();
const consoleErrs = new Map(), consoleWarns = new Map();
const bump = (m, k) => m.set(k, (m.get(k) || 0) + 1);
page.on('console', (m) => { const t = m.type(); if (t === 'error') bump(consoleErrs, m.text().slice(0, 300)); else if (t === 'warning') bump(consoleWarns, m.text().slice(0, 300)); });
page.on('pageerror', (e) => bump(consoleErrs, '[pageerror] ' + String(e.stack || e.message).split('\n').slice(0, 3).join(' | ').slice(0, 400)));
const ev = (fn, arg) => page.evaluate(fn, arg);
const t0wall = Date.now(), wall = () => ((Date.now() - t0wall) / 1000).toFixed(0) + 's';
async function load(extra = '') {
  const qs = new URLSearchParams(`seed=${opt.seed}&frames=0&fresh=1&hud=1&w=${opt.w}&h=${opt.h}&mute=1&${extra}`);
  await page.goto(`http://127.0.0.1:${port}/${pagePath}?${qs}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: opt.timeout, polling: 100 });
}
// map a bundle line number to its src module using esbuild's "// src/..." section comments
let BUNDLE = null;
function srcOf(line) {
  if (!BUNDLE) {
    const html = fs.readFileSync(path.join(DIST, pagePath), 'utf8').split('\n'); const marks = [];
    html.forEach((l, i) => { const m = /^\s*\/\/ (src\/[^\s]+\.js|node_modules\/[^\s]+\.js)\s*$/.exec(l); if (m) marks.push({ i: i + 1, f: m[1] }); });
    BUNDLE = { marks };
  }
  let best = null; for (const m of BUNDLE.marks) { if (m.i <= line) best = m; else break; }
  return best ? `${best.f}:~${line - best.i}` : '?';
}
const mapStack = (s) => s.replace(/https?:\/\/[^\s)]+ascendant\.html[^:]*:(\d+):(\d+)/g, (_, l) => srcOf(+l)).replace(/\s+at\s+/g, ' ');

// ---- in-page helpers ----------------------------------------------------------------------------------------------------------------------
await ctx.addInitScript(() => {
  window.__soakSample = () => {
    const e = window.engine, info = e.renderer.info, c = e.combat, st = e.stats();
    if (window.gc) { try { window.gc(); } catch (_) { /* optional */ } }
    let listeners = 0; for (const a of e._listeners.values()) listeners += a.length;
    const pool = c && c.modelPool ? Object.values(c.modelPool).reduce((n, a) => n + a.length, 0) : -1;
    return {
      t: +e.time.toFixed(1), frame: e.frame, geom: info.memory.geometries, tex: info.memory.textures, prog: info.programs ? info.programs.length : -1,
      calls: st.drawCalls, tris: st.triangles, pts: st.points, heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : -1,
      dom: document.getElementsByTagName('*').length, listeners, systems: e.systems.length, kids: e.scene.children.length, pending: e.pending(),
      errs: (window.__errors || []).length, faults: window.__game && window.__game.faults ? window.__game.faults.size : 0,
      en: c ? c.enemies.length : -1, live: c ? c.live.length : -1, pick: c ? c.pickups.length : -1, fxp: c ? c.fx.np : -1, pool, kills: c ? c.kills : -1,
      sys: e.world && e.world.system ? e.world.system.desc.id : -1, mode: e.player ? e.player.ship.mode : '?',
    };
  };
  window.__soakCensus = () => {
    const e = window.engine, out = { systems: {}, scene: {}, listeners: {} };
    for (const s of e.systems) { const n = (s.constructor && s.constructor.name) || 'anon'; out.systems[n] = (out.systems[n] || 0) + 1; }
    e.scene.traverse((o) => { const k = (o.type || '?') + (o.name ? ':' + o.name : '') + (o.geometry ? '/' + (o.geometry.type || 'geo') : ''); out.scene[k] = (out.scene[k] || 0) + 1; });
    for (const [n, a] of e._listeners) out.listeners[n] = a.length;
    return out;
  };
});

const samples = [], events = [];
let nanReports = 0;
async function sample(label, snap) {
  const s = await ev(() => window.__soakSample());
  let b = null; try { b = await ev(() => window.__game.bench(30)); } catch (_) { /* optional */ }
  s.label = label; s.avgMs = b ? b.avgMs : null; s.p95Ms = b ? b.p95Ms : null; s.wall = wall();
  if (snap && snap.finite === false) { nanReports++; events.push(`NaN snapshot at t=${s.t} (${label})`); }
  if (snap && snap.nanEvents) events.push(`NaN guard fired ${snap.nanEvents}x at t=${s.t} (${label})`);
  samples.push(s);
  console.log(`[${s.wall.padStart(5)}] t=${String(s.t).padStart(6)} ${label.padEnd(14)} geom ${String(s.geom).padStart(5)} tex ${String(s.tex).padStart(4)} prog ${String(s.prog).padStart(3)} calls ${String(s.calls).padStart(4)} tris ${(s.tris / 1000).toFixed(0).padStart(5)}k heap ${String(s.heapMB).padStart(6)}MB dom ${String(s.dom).padStart(4)} lst ${String(s.listeners).padStart(3)} sys ${String(s.systems).padStart(3)} kids ${String(s.kids).padStart(3)} pend ${s.pending} en ${s.en} live ${s.live} kills ${s.kills} ${s.avgMs != null ? s.avgMs + 'ms' : ''} ${s.mode}`);
  return s;
}
const step = (n) => ev((n) => window.__game.step(n, 1 / 60), n);
async function stepFor(seconds, label) {
  for (let done = 0; done < seconds - 1e-6;) { const n = Math.max(1, Math.min(Math.round(opt.sample * 60), Math.round((seconds - done) * 60))); const snap = await step(n); done += n / 60; await sample(label, snap); }
}
const revive = async (label) => { const m = await ev(() => { const p = window.engine.player; if (p && p.ship.mode === 'dead') { const hull = p.stats.hull; p.respawn(); return 'dead'; } return p ? p.ship.mode : '?'; }); if (m === 'dead') events.push(`player was DEAD before ${label} (crash/combat death) -> respawned`); };
const sc = (name, o) => ev(([n, o]) => window.__game.scenario(n, o || {}).then((r) => ({ ok: true, snap: r && r.snapshot })).catch((e) => ({ ok: false, err: String(e && e.message || e) })), [name, o]);
async function scenario(name, o, label) { await revive(label || name); const r = await sc(name, o); if (!r.ok) events.push(`scenario ${name} failed: ${r.err}`); else if (r.snap && r.snap.finite === false) { nanReports++; events.push(`NaN after scenario ${name}`); } await sample(label || name, r.snap); return r.ok; }
const demo = (on, seed) => ev(([on, seed]) => { const c = window.engine.combat; if (!c) return; if (on) { c.director.force = true; c.demoPilot.enable({ seed, autoSpawn: false, protect: true, boost: true }); } else c.demoPilot.disable(); }, [on, seed]);

async function realWarp(label) {
  await ev(() => { const e = window.engine; if (!window.__pwInit) { window.__pwInit = true; e.on('warp:start', () => window.__pw.start++); e.on('warp:arrived', () => window.__pw.arrived++); e.on('system:entered', () => window.__pw.entered++); } window.__pw = { start: 0, arrived: 0, entered: 0 }; });   // listeners are registered ONCE (re-registering would itself look like a leak)
  const from = await ev(() => window.engine.world.system.desc.id);
  await demo(false);
  await scenario('warp', { settle: 120 }, label + '-spool');
  let w = null;
  for (let i = 0; i < 6; i++) { const snap = await step(600); w = await ev(() => ({ ...window.__pw, sys: window.engine.world.system.desc.id })); await sample(label + '-warp', snap); if (w.arrived) break; }
  events.push(`${label}: system ${from} -> ${w.sys} (warp events ${JSON.stringify({ start: w.start, arrived: w.arrived, entered: w.entered })})`);
  if (!w.arrived) events.push(`${label}: warp did not arrive within 60 s sim`);
  await step(120);
}
async function hop(label, systemId) {
  await revive(label + '-goto');
  const r = await ev(async (id) => { try { await window.engine.player.autopilot.release(); } catch (_) { /* optional */ } try { return await window.__game.goto({ systemId: id, planetIndex: 0 }); } catch (e) { return { err: String(e && e.message || e) }; } }, systemId);
  if (r.err) events.push(`${label}: goto ${systemId} failed: ${r.err}`); else events.push(`${label}: goto system ${systemId} -> ${r.name} (${r.type})`);
  await sample(label + '-goto');
}
async function combatBlock(label, secs, seed) {
  await scenario('combat', { settle: 60 }, label + '-setup'); await demo(true, seed); await stepFor(secs, label + '-combat'); await demo(false);
}
async function flightBlock(label, lowSecs, landSecs) {
  await scenario('reentry', { settle: 60 }, label + '-reentry'); await stepFor(10, label + '-reentry');
  await scenario('low', { settle: 60 }, label + '-low');
  await ev(() => window.engine.input.inject({ thrustFwd: 1, boost: 1 })); await stepFor(lowSecs, label + '-lowfly'); await ev(() => window.engine.input.inject({ thrustFwd: 0, boost: 0 }));
  { const m = await ev(() => window.engine.player.ship.mode); if (m === 'dead') events.push(`${label}: player CRASHED during the boosted low flight (mode dead)`); }
  if (landSecs) {
    await scenario('land', {}, label + '-land'); await stepFor(landSecs, label + '-landed');
    await ev(() => window.engine.input.inject({ up: 1 })); await stepFor(5, label + '-takeoff'); await ev(() => window.engine.input.inject({ up: 0 }));
  }
}

// ======================================================================================================================================================
async function soak() {
  await load('autostart=1');
  const info = await ev(() => ({ gpu: window.__gpu, health: window.__game.health, missions: !!window.engine.missions, demo: !!(window.engine.combat && window.engine.combat.demoPilot), home: window.engine.world.system.desc.id, heap: !!performance.memory, gc: typeof window.gc }));
  console.log('soak: gpu=' + String(info.gpu).replace(/ANGLE \(|\)/g, '').slice(0, 50) + ' health=' + JSON.stringify(info.health) + ' missions=' + info.missions + ' demoPilot=' + info.demo + ' heap=' + info.heap + ' gc=' + info.gc);
  const near = await ev(() => { const w = window.engine.world, here = w.system.desc, ids = (w.galaxy.near(here.posLy, 40) || []).filter((id) => id !== here.id); return { home: here.id, ids, count: w.galaxy.count }; });
  const home = near.home, hops = [near.ids[0] ?? (home + 1) % near.count, near.ids[1] ?? (home + 2) % near.count, near.ids[2] ?? (home + 3) % near.count, near.ids[3] ?? (home + 4) % near.count];
  events.push(`itinerary: home ${home}, hops ${hops.join(',')}`);
  await step(60); const base = await sample('boot');
  const plan = [
    async () => { await combatBlock('home', 60, 3); await flightBlock('home', 30, 15); },
    async () => { await realWarp('warpA'); await combatBlock('A', 40, 5); await flightBlock('A', 20, 0); },
    async () => { await hop('B', hops[1]); await combatBlock('B', 40, 7); await flightBlock('B', 30, 15); },
    async () => { await realWarp('warpC'); await combatBlock('C', 40, 9); await flightBlock('C', 20, 0); },
    async () => { await hop('D', hops[3]); await combatBlock('D', 40, 11); await flightBlock('D', 20, 15); },
    async () => { await hop('home2', home); await combatBlock('home2', 40, 3); await flightBlock('home2', 20, 0); },
  ];
  for (const seg of plan) {
    const simT = await ev(() => window.engine.time);
    if (simT > opt.minutes * 60) { events.push('time budget reached, skipping remaining segments'); break; }
    try { await seg(); } catch (e) { events.push('segment exception: ' + String(e.message || e).split('\n')[0]); console.log('segment exception:', e.message); }
  }
  await demo(false);
  await step(120); await sample('end');
  return base;
}

// ---- analysis ------------------------------------------------------------------------------------------------------------------------------
function slopePerMin(rows, key) { const n = rows.length; if (n < 3) return 0; const xs = rows.map((r) => r.t / 60), ys = rows.map((r) => r[key]); const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n; let nu = 0, de = 0; for (let i = 0; i < n; i++) { nu += (xs[i] - mx) * (ys[i] - my); de += (xs[i] - mx) ** 2; } return de ? nu / de : 0; }
function analyse() {
  const rows = samples.filter((s) => s.label !== 'boot'), warm = rows.filter((s) => s.t > 90), res = [];
  const keys = [['geom', 15, 0.2], ['tex', 10, 0.2], ['prog', 6, 0.2], ['heapMB', 40, 0.35], ['dom', 40, 0.3], ['listeners', 8, 0.25], ['systems', 6, 0.15], ['kids', 12, 0.3], ['pool', 8, 0.5]];
  const home0 = samples.find((s) => s.label === 'home-combat'), homeN = [...samples].reverse().find((s) => s.label === 'home2-combat');
  for (const [k, abs, rel] of keys) {
    if (!warm.length) break;
    const first = warm[0][k], last = warm[warm.length - 1][k], max = Math.max(...warm.map((s) => s[k])), slope = slopePerMin(warm, k);
    const grew = last - first, flagged = grew > Math.max(abs, rel * Math.abs(first)) && slope > 0 && last >= max * 0.97;
    const ret = home0 && homeN ? homeN[k] - home0[k] : null;
    res.push({ key: k, first, last, max, slopePerMin: +slope.toFixed(2), returnHomeDelta: ret, flagged });
  }
  return res;
}
async function report(code0) {
  const growth = analyse();
  const census = await ev(() => window.__soakCensus()).catch(() => null);
  const lsites = await ev(() => window.__lsites).catch(() => ({}));
  const faults = await ev(() => (window.__game ? [...window.__game.faults.values()].map((f) => `${f.kind}:${f.where}: ${f.msg} x${f.count}`) : [])).catch(() => []);
  const errs = await ev(() => (window.__errors || []).map((s) => String(s).split('\n').slice(0, 3).join(' | ').slice(0, 300))).catch(() => []);
  const frame = samples.filter((s) => s.avgMs != null), avg = frame.reduce((a, b) => a + b.avgMs, 0) / Math.max(1, frame.length), p95 = Math.max(...frame.map((s) => s.p95Ms || 0));
  const top = (o, n) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).slice(0, n);
  const lis = Object.entries(lsites).filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, c]) => `${c}x ${mapStack(k)}`);
  console.log('\n==== SOAK SUMMARY ====');
  console.log(`simulated ${samples.length ? samples[samples.length - 1].t : 0} s in ${wall()} wall | frame ms avg ${avg.toFixed(1)} worst-p95 ${p95} | samples ${samples.length}`);
  console.log('growth (after t>90 s):'); for (const g of growth) console.log(`  ${g.flagged ? 'LEAK? ' : 'ok    '} ${g.key.padEnd(9)} first ${g.first} last ${g.last} max ${g.max} slope ${g.slopePerMin}/min  returned-home delta ${g.returnHomeDelta}`);
  if (census) { console.log('scene census (top 10):', JSON.stringify(top(census.scene, 10))); console.log('systems:', JSON.stringify(top(census.systems, 8))); console.log('listeners:', JSON.stringify(top(census.listeners, 8))); }
  if (lis.length) console.log('multi-registered listeners (count x event @ site):\n  ' + lis.join('\n  '));
  if (events.length) console.log('events:\n  ' + events.join('\n  '));
  if (faults.length) console.log('FAULTS:\n  ' + faults.join('\n  '));
  if (errs.length) console.log('window.__errors:\n  ' + [...new Set(errs)].slice(0, 8).join('\n  '));
  if (consoleErrs.size) console.log('console errors:\n  ' + [...consoleErrs].map(([k, c]) => `${c}x ${k}`).join('\n  '));
  if (consoleWarns.size) console.log('console warnings (top 6):\n  ' + [...consoleWarns].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, c]) => `${c}x ${k}`).join('\n  '));
  const leaks = growth.filter((g) => g.flagged).map((g) => g.key);
  const fail = nanReports > 0 || consoleErrs.size > 0 || faults.length > 0 || errs.length > 0 || leaks.length > 0;
  console.log(`RESULT: ${fail ? 'FAIL' : 'PASS'}  nan=${nanReports} consoleErrors=${consoleErrs.size} faults=${faults.length} pageErrors=${errs.length} leaks=[${leaks.join(',')}]`);
  try { fs.writeFileSync(path.resolve(ROOT, opt.out), JSON.stringify({ opt, samples, events, growth, census, lsites: lis, faults, errs, consoleErrs: [...consoleErrs], consoleWarns: [...consoleWarns].slice(0, 20), nanReports }, null, 1)); console.log('report: ' + opt.out); } catch (e) { console.log('could not write report: ' + e.message); }
  return fail ? 2 : code0;
}

let code = 0;
try {
  if (opt.mode === 'balance') { const b = await import('./soak_balance.mjs').catch(() => null); if (!b) { console.error('balance mode needs tools/soak_balance.mjs'); code = 3; } else code = await b.run({ opt, page, ev, load, step, ctx, ROOT, fs, path, wall, consoleErrs }); }
  else { await soak(); code = await report(0); }
} catch (e) { console.error('soak failed:', e && e.stack || e); code = 3; try { await report(3); } catch (_) { /* best effort */ } }
await finish(code);
