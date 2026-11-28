// ASCENDANT - game entry (WP-INT). One self-contained page: window -> Engine -> every WP's install* in CONTRACT order (each in try/catch,
// missing/failed modules only warn) -> world.pickHome() -> enterSystem -> player at a stunning arrival point -> title (cinematic orbit) -> play.
// QA / video hooks:  ?autostart=1&seed=N&scenario=title|orbit|approach|reentry|low|land|combat|warp&tier=N&hud=0|1&frames=N
//                    window.__game = { engine, scenario(name), step(n), ready (Promise), ... }   window.__ready = true when streamed in.
import * as THREE from 'three';
import { Engine, installCore } from './core/index.js';
import { readParams } from './boot/params.js';
import { loadModules, findInstall, MODS, REPORT } from './boot/modules.js';
import { createOverlay } from './boot/overlay.js';
import { installTimeControl, makeGuard, makeReadyWatcher, bench, installProfiler } from './boot/frame.js';
import { MotionTracker, TerrainProbe, findHomeBody, orbitPose, groundTargetAhead } from './boot/space.js';
import { createTitle } from './boot/title.js';
import { createScenarios, SCENARIOS } from './boot/scenarios.js';
import { installFallbackPlayer } from './boot/fallback.js';
import { installFaultIsolation, FAULTS, COMPILE_READY } from './boot/fault.js';
import { warmUp } from './boot/warmup.js';

// ---- global error capture (QA reads window.__errors) ---------------------------------------------------------------------------------
window.__errors = window.__errors || [];
window.addEventListener('error', (e) => window.__errors.push(String((e.error && e.error.stack) || e.message)));
window.addEventListener('unhandledrejection', (e) => window.__errors.push(String((e.reason && e.reason.stack) || e.reason)));

const INSTALLS = [
  // key, install function names, options builder, loading-screen label
  ['sky', ['installSky'], null, 'Charting the heavens'],
  ['planet', ['installPlanets'], null, 'Sculpting worlds'],
  ['atmo', ['installAtmosphere'], null, 'Breathing atmosphere'],
  ['surface', ['installSurface'], null, 'Seeding the surface'],
  ['world', ['installWorld'], (p) => ({ seed: p.seed }), 'Forging the galaxy'],
  ['player', ['installPlayer'], null, 'Fuelling the ship'],
  ['combat', ['installCombat'], null, 'Arming weapons'],
  ['missions', ['installMissions'], null, 'Briefing objectives'],
  ['game', ['installGame'], null, 'Loading systems'],
  ['audio', ['installAudio'], null, 'Tuning engines'],
  ['ui', ['installUI'], null, 'Lighting the cockpit'],
];
const errMsg = (e) => String((e && e.message) || e).split('\n')[0];

function computeSize(params) {
  const w = Math.max(2, params.w || window.innerWidth), h = Math.max(2, params.h || window.innerHeight);
  let pr = params.pr || Math.min(window.devicePixelRatio || 1, 2);
  if (!params.pr) { const budget = 3.7e6; if (w * h * pr * pr > budget) pr = Math.max(0.5, Math.sqrt(budget / (w * h))); } // <= ~1440p of pixels
  return { w, h, pr };
}

async function main() {
  const params = readParams();
  const overlay = createOverlay({ hidden: params.automation || !params.hud });
  overlay.progress(0.02, 'Initialising');
  await new Promise((r) => setTimeout(r, 0)); // let the loading screen paint

  // ---- engine ---------------------------------------------------------------------------------------------------------------------------
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block;outline:none;touch-action:none';
  canvas.tabIndex = 0;
  document.body.appendChild(canvas);
  const size = computeSize(params);
  const engine = new Engine({ canvas, width: size.w, height: size.h, pixelRatio: size.pr });
  window.engine = engine;
  try { const gl = engine.renderer.getContext(); const dbg = gl.getExtension('WEBGL_debug_renderer_info'); window.__gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown'; window.__gl = { version: gl.getParameter(gl.VERSION), floatRT: !!gl.getExtension('EXT_color_buffer_float') }; } catch (_) { /* informational */ }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); overlay.fatal('WebGL context lost - reload the page.'); });

  // ---- game object (window.__game) ------------------------------------------------------------------------------------------------------
  let resolveReady;
  const readyPromise = new Promise((r) => { resolveReady = r; });
  const ctx = { engine, world: null, home: null, probe: null, tracker: new MotionTracker(), mods: MODS, params };
  const game = {
    engine, params, mods: MODS, report: REPORT, ctx, THREE,
    state: 'boot', menu: null, paused: false, timeScale: 1, maxDt: 1 / 20, realtime: false, lastScenario: null, isReady: false,
    ready: readyPromise, health: {}, home: null, capture: null,
  };
  window.__game = game;
  game.faults = FAULTS;
  installFaultIsolation(engine);
  installTimeControl(engine, game);
  if (params.mute) { try { engine.audio && engine.audio.setMuted && engine.audio.setMuted(true); } catch (_) { /* optional */ } }

  // ---- install every module, CONTRACT order ---------------------------------------------------------------------------------------------
  overlay.progress(0.06, 'Loading modules');
  await loadModules();
  try { installCore(engine); } catch (e) { game.health.core = 'failed: ' + errMsg(e); window.__errors.push('[install core] ' + ((e && e.stack) || e)); }
  if (params.quality && engine.setQuality) { try { engine.setQuality(params.quality); } catch (_) { /* optional */ } }
  // E: bake the hull textures on the loading card (CPU heavy) instead of inside installPlayer / the first frame
  if (MODS.ship && typeof MODS.ship.warmShipAssets === 'function') { overlay.progress(0.08, 'Machining hulls'); try { MODS.ship.warmShipAssets(); } catch (e) { console.warn('[ascendant] warmShipAssets failed: ' + errMsg(e)); } }
  let step = 0;
  for (const [key, names, mkOpts, label] of INSTALLS) {
    overlay.progress(0.1 + 0.5 * (step++ / INSTALLS.length), label);
    const ns = MODS[key];
    if (!ns) { game.health[key] = 'missing'; continue; }
    const fn = findInstall(ns, names);
    if (!fn) { game.health[key] = 'no install fn'; console.warn(`[ascendant] module '${key}' has no ${names[0]}()`); continue; }
    try { const r = fn(engine, mkOpts ? mkOpts(params) : undefined); if (r && typeof r.then === 'function') await r; game.health[key] = 'ok'; }
    catch (e) { game.health[key] = 'failed: ' + errMsg(e); console.warn(`[ascendant] ${names[0]} failed: ${errMsg(e)}`); window.__errors.push(`[${names[0]}] ${(e && e.stack) || e}`); }
    await new Promise((r) => setTimeout(r, 0));
  }
  if (!engine.player) { try { installFallbackPlayer(engine, MODS.ship); game.health.player = (game.health.player || 'missing') + ' -> fallback'; } catch (e) { console.warn('[ascendant] fallback player failed: ' + errMsg(e)); } }
  window.__modules = { loaded: REPORT, health: game.health };
  console.info('[ascendant] modules: ' + Object.entries(game.health).map(([k, v]) => `${k}=${v}`).join(' '));

  // ---- integrator systems -----------------------------------------------------------------------------------------------------------------
  engine.addSystem(ctx.tracker, 11);
  const title = createTitle(engine, game);
  game.title = title;
  title.tune(params.title);
  for (const s of title.systems) engine.addSystem(s);
  const guard = makeGuard(engine, game);
  engine.addSystem(guard);
  game.guard = guard.stats;
  let respawnIn = -1;
  engine.addSystem({
    order: 6,
    update(dt, e) {
      if (respawnIn >= 0) { respawnIn -= dt; if (respawnIn < 0) { const p = e.player; if (p && p.ship && p.ship.mode === 'dead' && p.respawn) { try { p.respawn(); } catch (_) { /* F owns respawn */ } } } }
    },
  });
  let hits = 0;
  engine.on('player:hit', (e) => { if (hits++ < 6) { const s = engine.player && engine.player.ship; console.info('[ascendant] player:hit ' + (e && e.amount) + ' t=' + engine.time.toFixed(2) + (s ? ' mode=' + s.mode + ' alt=' + Math.round(s.altitude) + ' spd=' + Math.round(s.speed) : '')); } });
  engine.on('player:destroyed', () => { respawnIn = 6; const s = engine.player && engine.player.ship; console.info('[ascendant] player:destroyed t=' + engine.time.toFixed(2) + ' state=' + game.state + (s ? ' alt=' + Math.round(s.altitude) + ' spd=' + Math.round(s.speed) + ' vz=' + Math.round(s.vertSpeed || 0) : '')); }); // safety net: H/F normally show the death screen + respawn first
  if (params.prof) game.profiler = installProfiler(engine);

  // ---- world: home system + arrival ----------------------------------------------------------------------------------------------------
  overlay.progress(0.66, 'Entering the home system');
  const world = engine.world;
  ctx.world = world;
  if (world && typeof world.enterSystem === 'function') {
    try {
      let home = { systemId: 0, planetIndex: 0 };
      try { const h = world.pickHome && world.pickHome(); if (h) home = h; } catch (e) { console.warn('[ascendant] pickHome failed: ' + errMsg(e)); window.__errors.push('[pickHome] ' + ((e && e.stack) || e)); }
      await world.enterSystem(home.systemId, { arrive: 'planet:' + home.planetIndex });
      const body = findHomeBody(world, home);
      if (!body) throw new Error('home planet body not found after enterSystem');
      ctx.home = game.home = { systemId: home.systemId, planetIndex: home.planetIndex, body, star: (world.bodies || []).find((b) => b.kind === 'star') || null };
      ctx.probe = new TerrainProbe(MODS, body);
      ctx.tracker.setBody(body);
      console.info(`[ascendant] home: system ${home.systemId} planet ${home.planetIndex} '${body.desc && body.desc.name}' (${body.desc && body.desc.type}, R=${Math.round(body.radius / 1000)} km)`);
    } catch (e) {
      console.warn('[ascendant] world/home setup failed: ' + errMsg(e));
      window.__errors.push('[world setup] ' + ((e && e.stack) || e));
    }
  } else { console.warn('[ascendant] engine.world missing - nothing to fly in'); window.__errors.push('[world] engine.world missing'); }
  if (!ctx.home && !params.automation) overlay.fatal('The galaxy failed to initialise.\n\n' + (window.__errors.slice(-3).join('\n\n') || 'engine.world is missing') + '\n\nReload the page; if it persists, open the browser console.');
  if (ctx.home && engine.prewarm && params.prewarm) { overlay.progress(0.72, 'Compiling shaders'); try { const r = await Promise.race([engine.prewarm(), new Promise((res) => setTimeout(() => res({ timeout: true }), 60000))]); game.prewarmInfo = r; console.info('[ascendant] prewarm ' + JSON.stringify(r)); } catch (e) { console.warn('[ascendant] prewarm failed: ' + errMsg(e)); } }
  // keep "home" meaningful after warps: nearest planet to the player in the new system
  engine.on('system:entered', () => {
    const w = engine.world; if (!w || !w.bodies) return;
    const ship = engine.player && engine.player.ship;
    let best = null, bd = Infinity;
    for (const b of w.bodies) { if (b.kind === 'star' || !ship) continue; const d = b.centerUniv.distanceToSquared(ship.pos); if (d < bd) { bd = d; best = b; } }
    if (!best) best = w.bodies.find((b) => b.kind === 'planet');
    if (best && game.home && best !== game.home.body) { game.home.body = best; ctx.probe = new TerrainProbe(MODS, best); ctx.tracker.setBody(best); }
  });

  // ---- UI glue (WP-H owns the menus + HUD + save format; we own the state machine) -----------------------------------------------------
  // H: engine.ui.paused (any menu except 'title') freezes the sim via installTimeControl; 'ui:menu' {name} fires on every menu change;
  //    the title buttons emit 'game:start' {continue}; H relocks the pointer itself via engine.input.requestLock().
  const ui = () => engine.ui;
  const callUi = (fn) => { try { fn(); } catch (e) { console.warn('[ascendant] ui call failed: ' + errMsg(e)); } };
  engine.on('ui:menu', (e) => {
    game.menu = (e && e.name) || null;
    if (engine.input) engine.input.enabled = !game.menu;                    // A: engine.input.enabled=false while a menu is open (inject() still works)
    if (!game.menu && game.state === 'play') requestLock();
  });
  // hud=0 => nothing but the canvas (clean video frames): hides every DOM overlay incl. toasts, menus, perf overlay, our boot card
  const hudStyle = document.createElement('style');
  hudStyle.textContent = 'body > :not(canvas):not(script):not(style){display:none !important}';
  const applyHudStyle = (on) => { if (!on && !hudStyle.parentNode) document.head.appendChild(hudStyle); else if (on && hudStyle.parentNode) hudStyle.remove(); };
  applyHudStyle(params.hud);
  const hud = (on) => callUi(() => { const u = ui(); if (u && u.hud && u.hud.show) u.hud.show(!!on && params.hud); });
  const menu = (name) => callUi(() => { const u = ui(); if (u && u.showMenu) u.showMenu(name); });
  function requestLock() {
    if (params.automation) return;
    try {
      if (document.pointerLockElement === canvas) return;
      if (engine.input && engine.input.requestPointerLock) { engine.input.requestPointerLock(); return; } // A's name (H calls requestLock: see int_issues H-4)
      const r = canvas.requestPointerLock && canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {});
    } catch (_) { /* needs a user gesture */ }
  }
  game.setHud = (on) => { params.hud = !!on; applyHudStyle(on); hud(on); };

  game.enterTitle = (o = {}) => {
    if (!ctx.home) throw new Error('enterTitle: no home planet (world not available)');
    game.state = 'title'; game.paused = false;
    title.begin(o);
    hud(false); menu('title');
    if (!engine.ui && params.hud) { overlay.show(); overlay.title(); }
    callUi(() => engine.audio && engine.audio.setMusic && engine.audio.setMusic('calm'));
    return game.snapshot();
  };
  game.enterPlay = ({ immediate = false, lock = false } = {}) => {
    title.release({ immediate });
    game.state = 'play'; game.paused = false;
    menu(null); hud(true);
    if (!immediate || params.hud) overlay.hide(); else overlay.root.style.display = 'none';
    callUi(() => { if (engine.game && engine.game.started === false) engine.game.started = true; }); // lets H's Esc open the pause menu
    if (!params.automation) callUi(() => { if (engine.audio) { if (engine.audio.init) engine.audio.init(); if (engine.audio.setMusic) engine.audio.setMusic('space'); } }); // needs a user gesture; never in capture / QA
    if (lock) requestLock();
    return game.snapshot();
  };
  game.start = () => { if (game.state === 'title') game.enterPlay({ lock: true }); };
  game.pause = (on = true) => { game.paused = !!on; };

  if (!params.capture && !params.mute && params.frames == null) {          // browsers only allow audio after a gesture: first key / click unlocks it (idempotent)
    const unlock = () => { window.removeEventListener('pointerdown', unlock, true); window.removeEventListener('keydown', unlock, true); callUi(() => { if (engine.audio && engine.audio.init) engine.audio.init(); }); };
    window.addEventListener('pointerdown', unlock, true); window.addEventListener('keydown', unlock, true);
  }
  // title -> play. With H's UI present its title buttons emit 'game:start' (they also load / reset the save). Without a UI: Enter or click.
  engine.on('game:start', () => game.start());
  engine.on('game:quit', () => { try { if (ctx.home) game.enterTitle(); } catch (e) { console.warn('[ascendant] quit to title failed: ' + errMsg(e)); } }); // pause menu -> Quit: back to the cinematic orbit
  for (const ev of ['ui:start', 'title:start']) engine.on(ev, () => game.start());
  window.addEventListener('keydown', (e) => { if (!engine.ui && game.state === 'title' && (e.code === 'Enter' || e.code === 'NumpadEnter')) { e.preventDefault(); game.start(); } });
  window.addEventListener('pointerdown', () => {
    if (game.state === 'title' && !engine.ui) game.start();
    else if (game.state === 'play' && !game.menu && document.pointerLockElement !== canvas) requestLock();
  });
  document.addEventListener('pointerlockchange', () => { // Esc while locked is swallowed by the browser -> open H's pause menu
    if (game.state === 'play' && !game.menu && document.pointerLockElement !== canvas && !params.automation) callUi(() => { const u = ui(); if (u && u.showMenu) u.showMenu('pause'); });
  });

  // ---- resize ---------------------------------------------------------------------------------------------------------------------------
  const onResize = () => { const s = computeSize(params); engine.resize(s.w, s.h, s.pr); };
  window.addEventListener('resize', onResize);

  // ---- state / QA API -----------------------------------------------------------------------------------------------------------------------
  const v3 = (v) => (v ? [v.x, v.y, v.z] : null);
  game.snapshot = () => {
    const p = engine.player, s = p && p.ship;
    const snap = {
      frame: engine.frame, time: +engine.time.toFixed(3), state: game.state, menu: game.menu, paused: !!(game.paused || (engine.ui && engine.ui.paused)), scenario: game.lastScenario, pending: engine.pending(),
      nanEvents: guard.stats.events, cam: { pos: v3(engine.camPos), quat: engine.camQuat ? [engine.camQuat.x, engine.camQuat.y, engine.camQuat.z, engine.camQuat.w] : null, fov: engine.fov },
      ship: s ? { pos: v3(s.pos), vel: v3(s.vel), speed: s.speed, altitude: s.altitude, mode: s.mode, throttle: s.throttle, gearDown: s.gearDown } : null,
      stats: p && p.stats ? { ...p.stats } : null, fx: engine.post && engine.post.fx ? { ...engine.post.fx } : null,
      nearest: s && s.nearest ? { id: s.nearest.body && s.nearest.body.id, dist: s.nearest.dist, altitude: s.nearest.altitude } : null,
    };
    const nums = JSON.stringify(snap, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? '__NaN__' : v));
    snap.finite = !nums.includes('__NaN__');
    return snap;
  };
  game.step = async (n = 1, dt = params.dt) => { for (let i = 0; i < n; i++) await engine.stepAsync(dt); return game.snapshot(); };
  game.bench = (n = 120, dt = 1 / 60) => bench(engine, n, dt);
  game.profile = async (n = 120, dt = 1 / 60) => { if (!game.profiler) game.profiler = installProfiler(engine); return game.profiler.profile(n, dt); };
  const scenarios = createScenarios(game);
  game.scenarios = SCENARIOS;
  game.scenario = (name, o = {}) => scenarios.run(name, o);
  game.orbitPose = (o) => orbitPose(ctx, o);
  /** Fly to another system / planet (D1 postcards: world.pickShowcase(kind) -> { systemId, planetIndex }) and make it the scenario 'home'. */
  game.goto = async ({ systemId, planetIndex = 0 }) => {
    const w = engine.world; if (!w || !w.enterSystem) throw new Error('goto: no world');
    const was = !!engine._raf; if (was) engine.stop();
    try {
      await w.enterSystem(systemId, { arrive: 'planet:' + planetIndex });
      const body = findHomeBody(w, { planetIndex });
      if (!body) throw new Error('goto: planet ' + planetIndex + ' not found in system ' + systemId);
      ctx.home = game.home = { systemId, planetIndex, body, star: (w.bodies || []).find((b) => b.kind === 'star') || null };
      ctx.probe = new TerrainProbe(MODS, body); ctx.tracker.setBody(body);
      await engine.stepAsync(0);
      return { systemId, planetIndex, name: body.desc && body.desc.name, type: body.desc && body.desc.type };
    } finally { if (was) engine.start(); }
  };
  game.targetAhead = (arcMeters) => groundTargetAhead(ctx, arcMeters); // { lat, lon, body } for autopilot.descendTo/land
  /** Who is the long pole of the cold launch? Per unique material in the scene: owner path, type, shader size, ms until its async compile finished (only materials compiled via compileAsync). */
  game.compileReport = () => {
    const rows = new Map();
    engine.scene.traverse((o) => {
      const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      for (const m of mats) {
        if (rows.has(m)) continue;
        let a = o, name = o.name || ''; while (a.parent && a.parent !== engine.scene) { a = a.parent; if (a.name) name = a.name + (o.name ? '/' + o.name : ''); }
        rows.set(m, { owner: name || o.type, type: m.type, name: m.name || '', fragChars: m.fragmentShader ? m.fragmentShader.length : 0, readyMs: COMPILE_READY.ready && COMPILE_READY.ready.get(m) });
      }
    });
    return [...rows.values()].sort((x, y) => (y.readyMs || 0) - (x.readyMs || 0) || y.fragChars - x.fragChars).slice(0, 25);
  };
  game.stopLoop = () => { engine.stop(); game.realtime = false; };
  game.startLoop = () => { game.realtime = true; engine.start(); };

  // showcase / capture hook (WP-I): optional
  if (MODS.showcase) {
    game.capture = MODS.showcase;
    const fn = findInstall(MODS.showcase, ['installCaptureHook', 'installCapture', 'installShowcase']);
    if (fn) { try { await fn(engine, game); } catch (e) { console.warn('[ascendant] capture-hook failed: ' + errMsg(e)); window.__errors.push('[capture-hook] ' + ((e && e.stack) || e)); } }
  }

  // ---- first state ----------------------------------------------------------------------------------------------------------------------
  overlay.progress(0.85, 'Warming up');
  const dt0 = params.dt;
  if (ctx.home && !params.automation && params.warm) { try { await warmUp(game, (p, t) => overlay.progress(p, t)); } catch (e) { console.warn('[ascendant] warm-up failed: ' + errMsg(e)); } }
  if (ctx.home) {
    try {
      if (params.scenario) {
        if (params.tier > 1) { try { engine.player.setTier(params.tier); } catch (_) { /* optional */ } }
        await scenarios.run(params.scenario, { tier: params.tier });
      } else if (params.autostart || params.capture) {
        if (params.tier > 1) { try { engine.player.setTier(params.tier); } catch (_) { /* optional */ } }
        await scenarios.run('orbit', { tier: params.tier, settle: params.capture ? 2 : 30 }); // capture: engine.time ~ 0 at ready
      } else {
        game.enterTitle();
        if (params.tier > 1) { try { engine.player.setTier(params.tier); } catch (_) { /* optional */ } }
      }
    } catch (e) { console.warn('[ascendant] start state failed: ' + errMsg(e)); window.__errors.push('[start] ' + ((e && e.stack) || e)); }
  }
  const warm = params.frames != null ? params.frames : (params.scenario ? 0 : 8); // pre-compile shaders / drain streaming behind the loading screen
  for (let i = 0; i < warm; i++) await engine.stepAsync(dt0);
  if (warm === 0) await engine.stepAsync(dt0 * 0); // at least one rendered frame, no sim time

  const finish = () => {
    if (game.isReady) return;
    game.isReady = true; window.__ready = true; resolveReady(true);
    if (params.hud && engine.ui) overlay.hide(); else if (!engine.ui && game.state === 'title' && params.hud) { /* fallback title card stays */ } else overlay.hide();
  };
  if (params.frames != null) {
    // DETERMINISTIC mode: no real-time loop; the capture tool / playtest steps the engine itself.
    finish();
  } else {
    game.startLoop();
    engine.addSystem(makeReadyWatcher(engine, finish));
  }
}

main().catch((e) => {
  console.error('[ascendant] fatal: ' + ((e && e.stack) || e));
  window.__errors.push('[fatal] ' + ((e && e.stack) || e));
  try { const ov = document.getElementById('asc-boot'); if (ov) { ov.className = 'asc-err'; ov.style.display = ''; ov.innerHTML = '<pre>ASCENDANT failed to start\n\n' + String((e && e.stack) || e).replace(/[<&]/g, (c) => (c === '<' ? '&lt;' : '&amp;')) + '</pre>'; } } catch (_) { /* nothing more to do */ }
  window.__ready = true; // never leave QA tools hanging
});
