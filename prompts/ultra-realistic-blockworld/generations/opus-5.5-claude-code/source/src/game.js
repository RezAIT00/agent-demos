// ===================== game: loop, input, modes, persistence =====================
const SAVE_KEY = 'lithos.save.v1';
let LAST = performance.now(); const FPSC = [];
G.chests = {}; G.furnaces = {}; G.mode = 'survival';
const GAME = {
  lock() { if (DEMO) return; const c = $('#gl'); if (document.pointerLockElement !== c) { try { const p = c.requestPointerLock(); if (p && p.catch) p.catch(() => GAME.noLock()); } catch (e) { } } },
  noLock() { if (window.__nolock) return; window.__nolock = true; G.ui.toast('Pointer lock unavailable here: move the mouse to look, Esc to pause', 5000); },
  findSpawn(seed) {
    const gen = G.world.gen; let best = null, bs = -1e9;
    for (let r = 0; r < 600; r += 24) for (let a = 0; a < 6.28; a += 0.5) {
      const x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r); const o = gen.column(x, z, {});
      if (o.h < SEA + 2 || o.biome === BIOME.OCEAN || o.biome === BIOME.RIVER || o.mount > 0.3) continue;
      const s = (o.biome === BIOME.MEADOW || o.biome === BIOME.FOREST || o.biome === BIOME.GROVE ? 50 : 0) - r * 0.05 - Math.abs(o.h - (SEA + 12)) * 0.5;
      if (s > bs) { bs = s; best = [x, z]; }
      if (bs > 40) break;
    }
    return best || [0, 0];
  },
  async start(mode, cont, seed) {
    const ui = G.ui; G.audio = G.audio || new Audio(); G.audio.resume();
    let save = null;
    if (cont) { try { save = JSON.parse(STORE.get(SAVE_KEY)); } catch (e) { save = null; } }
    const wantSeed = save ? save.seed : seed;
    if (wantSeed !== G.world.seed) { SETTINGS.seed = wantSeed; saveSettings(); location.reload(); return; } // regenerate with the new seed
    G.mode = save ? save.mode : mode;
    const p = G.player;
    if (save) {
      G.world.load(save.edits || {}); for (const c of G.world.chunks.values()) { if (c.blocks) { const e = G.world.edits.get(G.world.key(c.cx, c.cz)); if (e) { for (const [i, v] of e) { c.blocks[i] = v & 255; c.meta[i] = v >> 8; } G.world.updateEmitters(c); G.world.requestMesh(c, true); BLOCK_ENT.syncChunk(c); } } }
      p.pos.fromArray(save.pos); p.yaw = p.sYaw = save.yaw; p.pitch = p.sPitch = save.pitch; p.hp = save.hp; p.food = save.food; p.spawn.fromArray(save.spawn || save.pos);
      p.inv.slots = save.inv.map(s => s ? { ...s } : null); G.chests = save.chests || {}; G.furnaces = save.furnaces || {}; ENV.time = save.time; ENV.day = save.day || 0;
    } else {
      const [sx, sz] = this.spawnXZ; p.pos.set(sx + 0.5, G.world.gen.surfaceY(sx, sz) + 1.5, sz + 0.5); p.spawn.copy(p.pos); p.yaw = p.sYaw = 0.8; p.pitch = p.sPitch = -0.05;
      p.inv.clear(); if (G.mode === 'creative') { [B.grass, B.stone_bricks, B.oak_planks, B.glass, B.torch, B.lamp, B.oak_log, B.cobble, I.gem_pick].forEach((id, i) => p.inv.slots[i] = { id, n: ITEMS[id].stack, dur: ITEMS[id].dur }); }
      else { p.inv.slots[0] = { id: B.torch, n: 4 }; p.inv.slots[1] = { id: I.berries, n: 3 }; }
      ENV.time = 0.3;
    }
    ENV.frozen = false; ENV.timeScale = 1;
    // wait for terrain around the player
    while (!G.world.isMeshedAround(p.pos.x, p.pos.z, 2)) { G.world.update(p.pos.x, p.pos.z); await sleep(50); }
    for (let i = 0; i < 40 && p.collides(p.pos, 1.8); i++) p.pos.y += 1;
    G.started = true; ui.setMode('play'); ui.refreshHotbar(); ui.showItemName();
    ui.toast(G.mode === 'creative' ? 'CREATIVE' : 'SURVIVAL', 2000);
    RENDER_.resetHistory = true;
  },
  save() {
    const p = G.player; if (!G.started) return;
    const o = { v: 1, seed: G.world.seed, mode: G.mode, pos: p.pos.toArray(), yaw: p.yaw, pitch: p.pitch, hp: p.hp, food: p.food, spawn: p.spawn.toArray(), inv: p.inv.slots, chests: G.chests, furnaces: G.furnaces, time: ENV.time, day: ENV.day, edits: G.world.serialize() };
    try { STORE.set(SAVE_KEY, JSON.stringify(o)); } catch (e) { G.ui.toast('Save failed: storage full'); }
  },
};
function setupInput() {
  const c = $('#gl'); const p = G.player;
  c.addEventListener('click', () => { if (G.ui.mode === 'play') GAME.lock(); G.audio && G.audio.resume(); });
  document.addEventListener('pointerlockerror', () => GAME.noLock());
  if (!DEMO) document.addEventListener('keydown', e => { if (window.__nolock && e.code === 'Escape' && G.ui.mode === 'play') G.ui.setMode('pause'); });
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.ui.mode === 'play' && !DEMO && !window.__nolock) G.ui.setMode('pause'); });
  document.addEventListener('mousemove', e => { if ((document.pointerLockElement !== c && !window.__nolock) || G.ui.mode !== 'play') return; const s = 0.0022 * SETTINGS.sens; p.yaw -= e.movementX * s; p.pitch = clamp(p.pitch - e.movementY * s, -1.55, 1.55); });
  document.addEventListener('mousedown', e => { if (G.ui.mode !== 'play' || (document.pointerLockElement !== c && !window.__nolock)) return; if (e.button === 0) { p.mouse.l = true; p.mouse.lPressed = true; } if (e.button === 2) { p.mouse.r = true; p.useCool = 0; } });
  document.addEventListener('mouseup', e => { if (e.button === 0) p.mouse.l = false; if (e.button === 2) p.mouse.r = false; });
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('wheel', e => { if (G.ui.mode !== 'play') return; p.sel = (p.sel + (e.deltaY > 0 ? 1 : 8)) % 9; G.ui.refreshHotbar(); G.ui.showItemName(); });
  let lastW = 0, lastSpace = 0;
  document.addEventListener('keydown', e => {
    if (e.target && e.target.tagName === 'INPUT') return;
    const ui = G.ui;
    if (e.code === 'Escape') { if (ui.mode === 'inv' || ui.mode === 'container') ui.setMode('play'); else if (ui.mode === 'play') ui.setMode('pause'); else if (ui.mode === 'pause') ui.setMode('play'); return; }
    if (e.code === 'F3') { e.preventDefault(); ui.debugEl.classList.toggle('hidden'); return; }
    if (e.code === 'Enter' && ui.mode === 'title') { GAME.start(ui.pickMode, false, +$('#seedIn').value || SETTINGS.seed); return; }
    if (e.code === 'KeyE' && (ui.mode === 'play' || ui.mode === 'inv' || ui.mode === 'container')) { if (ui.mode === 'play') ui.openInventory(); else ui.setMode('play'); return; }
    if (ui.mode !== 'play') return;
    p.keys[e.code] = true;
    if (e.code.startsWith('Digit')) { const n = +e.code.slice(5); if (n >= 1 && n <= 9) { p.sel = n - 1; ui.refreshHotbar(); ui.showItemName(); } }
    if (e.code === 'KeyW' && !e.repeat) { const t = performance.now(); if (t - lastW < 280) p.sprintLatch = true; lastW = t; }
    if (e.code === 'Space' && !e.repeat && G.mode === 'creative') { const t = performance.now(); if (t - lastSpace < 280) { p.flying = !p.flying; p.vel.y = 0; } lastSpace = t; }
    if (e.code === 'KeyF' && G.mode === 'creative') { p.flying = !p.flying; p.vel.y = 0; ui.toast(p.flying ? 'Flight on' : 'Flight off', 900); }
    if (e.code === 'KeyQ') { const s = p.inv.take(p.sel, e.ctrlKey ? 64 : 1); if (s) G.ents.drop(s.id, s.n, RENDER_.camera.position.clone().add(p.look().multiplyScalar(0.6)), p.look().multiplyScalar(6).add(V3(0, 2, 0))); }
    if (e.code === 'KeyT') ENV.time = (ENV.time + 0.125) % 1; // skip time (handy for testing the cycle)
  });
  document.addEventListener('keyup', e => { p.keys[e.code] = false; });
  window.addEventListener('resize', () => RENDER_.resize());
  window.addEventListener('beforeunload', () => { if (G.started) GAME.save(); });
}
function senseEnvironment() {
  const cam = RENDER_.camera.position; const W = G.world; const x = Math.floor(cam.x), y = Math.floor(cam.y), z = Math.floor(cam.z);
  const env = { skyLight: 1, cave: 0, water: 0, ocean: 0, trees: 0, fire: 0, firePos: null, underwater: false, covered: false };
  const l = W.getLight(x, y, z); env.skyLight = l[0] / 15;
  // enclosure: average sky light in a shell around the camera
  let s = 0, n = 0, wat = 0, tr = 0;
  for (let k = 0; k < 24; k++) { const a = k * 2.399, r = 4 + (k % 3) * 5; const dx = Math.round(Math.cos(a) * r), dz = Math.round(Math.sin(a) * r), dy = (k % 5) - 2; const ll = W.getLight(x + dx, y + dy, z + dz); s += ll[0]; n++; const b = W.getBlock(x + dx, y + dy - 2, z + dz); if (b === B.water) wat++; if (b > 0 && RENDER[b] === RT.leaves) tr++; const b2 = W.getBlock(x + dx, y + dy + 4, z + dz); if (b2 > 0 && RENDER[b2] === RT.leaves) tr++; }
  env.cave = clamp(1 - (s / n) / 9, 0, 1) * (l[0] < 10 ? 1 : 0.3);
  env.water = wat * 3; env.trees = clamp(tr / 8, 0, 1);
  const c = W.getChunk(x >> 4, z >> 4); const bi = c && c.biome ? c.biome[(z & 15) * 16 + (x & 15)] : BIOME.MEADOW; env.biome = bi;
  env.ocean = (bi === BIOME.OCEAN || bi === BIOME.BEACH || bi === BIOME.REEF) && cam.y < SEA + 20 ? 1 : 0;
  env.underwater = W.getBlock(x, Math.floor(cam.y), z) === B.water;
  env.covered = l[0] < 14;
  env.cold = c && c.cold ? !!c.cold[(z & 15) * 16 + (x & 15)] : false;
  // fire sources
  let best = 1e9; for (let i = 0; i < U.uNumLights.value; i++) { const L = U.uLights.value[i]; const d = Math.hypot(L.x - cam.x, L.y - cam.y, L.z - cam.z); const col = U.uLightCols.value[i]; if (col.x > col.z * 2 && d < best) { best = d; env.firePos = V3(L.x, L.y, L.z); } }
  env.fire = best < 1e9 ? clamp(3 / (best + 0.5), 0, 1.5) : 0;
  // ground albedo for bounce light (warm sand, white snow, green grass)
  const ga = { [BIOME.DESERT]: [0.55, 0.45, 0.3], [BIOME.BEACH]: [0.5, 0.43, 0.32], [BIOME.MESA]: [0.5, 0.3, 0.2], [BIOME.TAIGA]: [0.7, 0.72, 0.75], [BIOME.ALPINE]: [0.55, 0.56, 0.58], [BIOME.OCEAN]: [0.08, 0.12, 0.14] }[bi] || [0.2, 0.25, 0.14];
  ENV.groundAlbedo = env.cave > 0.6 ? [0.15, 0.13, 0.12] : ga;
  return env;
}
function tickFurnaces(dt) {
  for (const k in G.furnaces) {
    const f = G.furnaces[k]; const can = f.in && SMELT[f.in.id] !== undefined && (!f.out || (f.out.id === SMELT[f.in.id] && f.out.n < 64));
    if (f.burn <= 0 && can && f.fuel && FUEL[f.fuel.id]) { f.burn = f.burnMax = FUEL[f.fuel.id] * 10; f.fuel.n--; if (f.fuel.n <= 0) f.fuel = null; f._dirty = true; }
    const lit = f.burn > 0;
    if (lit) { f.burn -= dt; if (can) { f.cook += dt / 10 * 2; if (f.cook >= 1) { f.cook = 0; const o = SMELT[f.in.id]; f.in.n--; if (f.in.n <= 0) f.in = null; if (f.out) f.out.n++; else f.out = { id: o, n: 1 }; f._dirty = true; } } else f.cook = 0; } else f.cook = Math.max(0, f.cook - dt * 0.1);
    const id = G.world.getBlock(f.x, f.y, f.z);
    if (id === B.furnace && lit) G.world.setBlock(f.x, f.y, f.z, B.furnace_lit, G.world.getMeta(f.x, f.y, f.z));
    else if (id === B.furnace_lit && !lit) G.world.setBlock(f.x, f.y, f.z, B.furnace, G.world.getMeta(f.x, f.y, f.z));
    else if (id !== B.furnace && id !== B.furnace_lit && id >= 0) delete G.furnaces[k];
  }
}
function sunOcclusion(cam) {
  const d = U.uSunDir.value; if (d.y < -0.02) return 0;
  const hit = G.world.raycast(cam, d, 64, { solidOnly: true }); if (hit && OPAQUE[hit.id]) return 0;
  if (hit && RENDER[hit.id] === RT.leaves) return 0.15;
  return 1 - clamp((ENV.coverage - 0.5) * 2 + ENV.storm, 0, 1) * 0.8;
}
async function GAME_BOOT(L, R) {
  const cam = R.camera; cam.rotation.order = 'YXZ';
  BLOCK_ENT = new BlockEntities(); PARTICLES = new Particles(); DROP_MAT = entityMaterials();
  G.ents = new EntityManager(); G.weather = new Weather(); G.lod = new FarLOD(); G.lightVol = new LightVolume(); G.player = new Player(); G.ui = new UI();
  G.world.on('chunkLoaded', c => BLOCK_ENT.syncChunk(c)); G.world.on('chunkUnload', c => BLOCK_ENT.unloadChunk(c));
  G.player.inv.onChange = () => G.ui.refreshHotbar();
  L.set(0.72, 'rendering item icons'); await raf();
  renderIcons(R.r);
  if (DEMO) { await DEMO_BOOT(L, R); return; }
  setupInput();
  // title scene: a slow drift over the spawn area
  const [sx, sz] = GAME.spawnXZ = GAME.findSpawn(SETTINGS.seed);
  const p = URLP.get('cam'); let tx = sx, tz = sz, ty = 0, tyaw = 0.6, tpitch = -0.12;
  if (p) { const a = p.split(',').map(Number); [tx, ty, tz, tyaw, tpitch] = a; }
  if (!ty) ty = G.world.gen.surfaceY(tx, tz) + 9;
  G.titleCam = { x: tx, y: ty, z: tz, yaw: tyaw, pitch: tpitch };
  cam.position.set(tx, ty, tz); cam.rotation.set(tpitch, tyaw, 0);
  ENV.time = URLP.get('time') ? +URLP.get('time') : 0.29; ENV.frozen = false; ENV.timeScale = 0.6;
  if (URLP.get('rain')) { ENV.rain = ENV.weatherTarget.rain = +URLP.get('rain'); ENV.wetness = +URLP.get('rain'); ENV.coverage = ENV.weatherTarget.coverage = 0.8; ENV.weatherTimer = 1e9; }
  if (URLP.get('storm')) { ENV.storm = ENV.weatherTarget.storm = +URLP.get('storm'); }
  if (URLP.get('freeze')) ENV.frozen = true;
  for (let i = 0; i < 3000; i++) { G.world.update(cam.position.x, cam.position.z); if (G.world.isMeshedAround(cam.position.x, cam.position.z, Math.min(QUALITY.renderDist, 7))) break; L.set(0.74 + 0.26 * Math.min(1, G.world.stats.mesh / 180), 'shaping terrain · ' + G.world.stats.mesh + ' chunks'); await sleep(30); }
  Object.assign(window, { THREE, B, I, BLOCKS, ITEMS, itemLabel, matchRecipe, V3, SOLID, OPAQUE, IDX, TX, RENDER_: R, GAME, G, ENV, U, PARTICLES, BLOCK_ENT });
  window.__ready = true;
  if (URLP.get('autostart')) GAME.start(URLP.get('autostart'), false, SETTINGS.seed);
  requestAnimationFrame(frame);
}
let FRAME_MS = 0;
function frame() {
  const now = performance.now(); const dt = Math.min(0.1, (now - LAST) / 1000); LAST = now;
  const R = RENDER_, cam = R.camera, ui = G.ui, p = G.player;
  if (!G.paused || ui.mode === 'title') G.t += dt; G.dt = dt; U.uTime.value = G.t;
  if (ui.mode === 'title' && G.titleCam) { const tc = G.titleCam; const a = G.t * 0.02; cam.position.set(tc.x + Math.sin(a) * 6, tc.y + Math.sin(a * 0.7) * 1.5, tc.z + Math.cos(a) * 6); cam.rotation.set(tc.pitch, tc.yaw + Math.sin(a * 0.5) * 0.15, 0); }
  else if (G.started && !G.paused) {
    if (ui.mode === 'play') p.update(dt);
    p.updateCamera(dt);
    if (ui.mode === 'play') p.interact(dt);
    p.mouse.lPressed = false;
  } else if (G.started) p.updateCamera(dt);
  const pos = G.started ? p.pos : cam.position;
  G.world.update(pos.x, pos.z); G.lod.update(cam.position); G.lightVol.update(cam.position);
  const env = senseEnvironment();
  if (!G.paused || ui.mode === 'title') {
    updateEnv(dt, cam.position);
    G.weather.update(dt, cam.position, env.cold);
    G.ents.update(dt, G.started ? p : null);
    PARTICLES.update(dt); BLOCK_ENT.update(dt); tickFurnaces(dt);
  }
  BLOCK_ENT.extraLights = G.started && p.heldId === B.torch ? [[cam.position.clone().add(p.look().multiplyScalar(0.5)).add(V3(0, -0.2, 0)), -1]] : null;
  BLOCK_ENT.updateLights(cam.position, G.t);
  R.fogU.uUnderwater.value = env.underwater ? 1 : 0; U.uUnderwater.value = env.underwater ? 1 : 0;
  R.fogU.uCave.value = lerp(R.fogU.uCave.value, env.cave, Math.min(1, dt * 2));
  R.sunVis = lerp(R.sunVis || 0, sunOcclusion(cam.position), Math.min(1, dt * 8));
  R.finalU.uDamage.value = G.started && G.mode === 'survival' && p.hp <= 6 ? (1 - p.hp / 6) * 0.5 : 0;
  G.audio && G.audio.update(dt, env);
  const t0 = performance.now();
  R.render(dt);
  G.lastCalls = R.r.info.render.calls; G.lastTris = R.r.info.render.triangles;
  FRAME_MS = lerp(FRAME_MS, performance.now() - t0, 0.1);
  FPSC.push(dt); if (FPSC.length > 60) FPSC.shift(); window.__fps = FPSC.length / FPSC.reduce((a, b) => a + b, 0);
  if (G.started) { ui.updateHUD(); ui.tickFurnaceUI(); ui.updateDebug(window.__fps, FRAME_MS); }
  if (G.started && (G.saveT = (G.saveT || 0) + dt) > 60) { G.saveT = 0; GAME.save(); }
  requestAnimationFrame(frame);
}
