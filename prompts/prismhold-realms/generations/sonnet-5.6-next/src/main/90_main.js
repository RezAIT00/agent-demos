// ---------------------------------------------------------------------------------------------
// MAIN: boot, the title screen, worlds and dimensions, the frame loop, Lens switching.
// ---------------------------------------------------------------------------------------------
const bootFill = document.getElementById('boot-fill'), bootText = document.getElementById('boot-text');
function bootProgress(p, text) { bootFill.style.width = Math.round(p * 100) + '%'; if (text) bootText.textContent = text; }

const PRESETS = {
  low: { renderDistance: 6, shadow: 0, scale: 0.72 },
  medium: { renderDistance: 9, shadow: 1024, scale: 0.86 },
  high: { renderDistance: 12, shadow: 2048, scale: 1 },
  ultra: { renderDistance: 16, shadow: 3072, scale: 1.25 },
};
const DEFAULT_SETTINGS = { renderDistance: 12, fov: 72, sensitivity: 1, invertY: false, quality: 'high', lens: 'classic', transition: 'sweep', musicVol: 0.7, ambientVol: 0.8, sfxVol: 0.9, bobbing: true, unify: false, shimmer: 1 };

const LANTERN_RADIUS = 14;

Object.assign(G, {
  loadSettings() {
    let s = {};
    try { s = JSON.parse(localStorage.getItem('prismhold.settings') || '{}'); } catch (e) { s = {}; }
    this.settings = Object.assign({}, DEFAULT_SETTINGS, s.settings || {});
    this.keys = Object.assign({}, DEFAULT_KEYS, s.keys || {});
  },
  saveSettings() { try { localStorage.setItem('prismhold.settings', JSON.stringify({ settings: this.settings, keys: this.keys })); } catch (e) { /* private mode */ } },
  applyPreset(name) {
    const q = PRESETS[name] || PRESETS.high;
    this.settings.quality = name; this.settings.renderDistance = q.renderDistance;
    this.applySettings(); this.saveSettings();
  },
  applySettings() {
    const S = this.settings, q = PRESETS[S.quality] || PRESETS.high;
    if (this.state) this.state.renderDist = S.renderDistance;
    const size = q.shadow || 512;
    if (SHADOWS.size !== size) SHADOWS.resize(size);
    this.shadowSize = q.shadow;
    this.renderScale = q.scale;
    if (this.audio) this.audio.setVolumes(S.musicVol, S.ambientVol, S.sfxVol);
    this.resize();
  },
  resize() {
    if (this.fixedSize) return;
    const w = Math.max(320, Math.round(window.innerWidth * this.renderScale)), h = Math.max(200, Math.round(window.innerHeight * this.renderScale));
    const c = GFX.r.domElement;
    if (c.width !== w || c.height !== h) GFX.r.setSize(w, h, false);
  },
  toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => { if (navigator.keyboard && navigator.keyboard.lock) navigator.keyboard.lock().catch(() => { }); this.input.capture(); }).catch(() => this.toast('Full screen is not available', 'warn'));
    } else { if (navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock(); document.exitFullscreen(); }
  },
  screenshot() {
    GFX.r.domElement.toBlob((blob) => { if (!blob) return; const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'prismhold-realms-' + this.lens.id + '-' + this.state.ticks + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); this.toast('Screenshot saved', 'good'); this.emit('screenshot', {}); });
  },

  // ---- Lenses ----------------------------------------------------------------------------------
  async switchLens(id, opts = {}) {
    const lens = LENS_BY_ID[id];
    if (!lens) return false;
    const token = this.lensToken = (this.lensToken || 0) + 1;
    if (!lens.ready) {
      const note = this.ui && this.ui.root ? h('div', 'lens-loading', this.ui.root, 'Grinding the ' + lens.name + ' lens…') : null;
      const bar = note ? h('i', '', note) : null;
      try { await lens.prepare((p) => { if (bar) bar.style.width = Math.round(p * 100) + '%'; }); }
      catch (e) { console.error(e); this.toast('That lens failed to compile', 'warn'); if (note) note.remove(); return false; }
      if (note) note.remove();
      if (token !== this.lensToken) return false;
    }
    if (lens === this.lens) return true;
    const style = opts.style || this.settings.transition;
    const from = this.lens;
    const p = this.player;
    this.lens = lens;
    if (style === 'instant' || !from || !this.world) this.transition = null;
    else this.transition = { from, to: lens, t0: this.clock, style, origin: opts.origin ? opts.origin.clone() : new THREE.Vector3(p && this.playing ? p.x : this.camera.position.x, p && this.playing ? p.y + 1 : this.camera.position.y, p && this.playing ? p.z : this.camera.position.z) };
    if (this.ui && this.ui.root) this.ui.setSkin(lens);
    if (this.audio) this.audio.setLens(lens.id, style === 'instant');
    if (!opts.silent) this.sound('lens_switch', null, { lens: lens.id });
    if (p && this.playing) { p.stats.lensSwitches++; p.stats.lenses[lens.id] = 1; this.settings.lens = lens.id; this.saveSettings(); }
    this.emit('lens', { id: lens.id });
    return true;
  },
  cycleLens(d) { const i = LENSES.indexOf(this.lens); return this.switchLens(LENSES[(i + d + LENSES.length) % LENSES.length].id); },
  toggleCutaway() { this.cutaway = !this.cutaway; if (this.lens.id !== 'blueprint') this.toast('The cutaway is drawn by the Blueprint lens'); else this.toast(this.cutaway ? 'Cutaway on' : 'Cutaway off'); },

  renderLenses(ctx, out) {
    if (!this.settings.unify && this.world && !ctx.unify) { REALM.render(this.realmCtx(ctx), out); return; }
    const T = this.transition;
    if (T) {
      const radius = Math.max(0, (ctx.time - T.t0)) * 60 + 0.6;
      const max = this.state.renderDist * 16 * 1.22 + 12;
      if (radius > max || ctx.time < T.t0 - 1) this.transition = null;
      else { COMPOSER.pair(ctx, T.from, T.to, T.style === 'flip' ? 2 : 1, T.origin, radius, out); return; }
    }
    // a standing Prism Lantern bubble shows another Lens inside its radius
    const lan = this.nearLantern(ctx.camera.position);
    if (lan && LENS_BY_ID[lan.lens] && LENS_BY_ID[lan.lens].ready && lan.lens !== this.lens.id) { COMPOSER.pair(ctx, this.lens, LENS_BY_ID[lan.lens], 3, new THREE.Vector3(lan.x, lan.y, lan.z), LANTERN_RADIUS, out); return; }
    this.lens.render(ctx, out);
  },
  nearLantern(cam) {
    if (!this.lanterns || !this.lanterns.length) return null;
    let best = null, bd = 90 * 90;
    for (const l of this.lanterns) { if (l.dim !== this.world.dim) continue; const d = (l.x - cam.x) ** 2 + (l.y - cam.y) ** 2 + (l.z - cam.z) ** 2; if (d < bd) { bd = d; best = l; } }
    return best;
  },
  usePrismLantern(p, t) {
    const x = t.x + 0.5, y = t.y + 0.5, z = t.z + 0.5;
    this.lanterns = this.lanterns || [];
    let l = this.lanterns.find(l => l.x === x && l.y === y && l.z === z && l.dim === this.world.dim);
    const options = LENSES.map(l => l.id);
    if (!l) { l = { x, y, z, dim: this.world.dim, lens: options[(options.indexOf(this.lens.id) + 1) % options.length] }; this.lanterns.push(l); }
    else if (p.sneaking) { this.lanterns.splice(this.lanterns.indexOf(l), 1); this.toast('The lantern dims'); return true; }
    else l.lens = options[(options.indexOf(l.lens) + 1) % options.length];
    if (l.lens === this.lens.id) l.lens = options[(options.indexOf(l.lens) + 1) % options.length];
    const target = LENS_BY_ID[l.lens];
    target.prepare().then(() => this.toast('The lantern now shows: ' + target.name, 'good'));
    this.state.lanterns = this.lanterns;
    this.sound('lens_switch', { x, y, z }); this.progress.award('lantern'); this.fx.rune(x, y, z, [0.9, 0.8, 1], 30, 2);
    return true;
  },

  // ---- worlds and dimensions -------------------------------------------------------------------
  attachWorld(world) {
    world.onRealms = (c) => REALMTEX.add(c);
    world.scenes = world.roots.map((root) => { const s = new THREE.Scene(); s.add(root); s.matrixWorldAutoUpdate = false; return s; });
    return world;
  },
  newWorld(seed, dim) { return this.attachWorld(new World(this.pool, seed, dim || 0)); },
  getDim(dim) {
    let w = this.worlds[dim];
    if (!w) {
      w = this.worlds[dim] = this.newWorld(this.state.seed, dim);
      const store = this.dimStore[dim];
      if (store && store.chunks) for (const [key, c] of store.chunks) w.savedChunks.set(key, c);
    }
    return w;
  },
  activateDim(dim) {
    const world = this.getDim(dim);
    this.world = world; this.state.dim = dim;
    this.entities = new EntityManager(world, this);
    this.initRealmState();
    if (REALMTEX.ready) { REALMTEX.reset(); for (const c of world.chunks.values()) if (c.realms) REALMTEX.add(c); }
    this.mech.reset(); this.mech.attach(world);
    this.fx.reset(this.state.seed ^ dim);
    this.entities.on('death', (e, info) => this.onEntityDeath(e, info));
    const store = this.dimStore[dim];
    // chunks that already handed out their generated residents must not do it again
    if (!world.spawnedBefore) {
      world.spawnedBefore = new Set(store ? store.spawned : []);
      const take = world.acceptGen.bind(world);
      world.acceptGen = (c, m) => { take(c, m); if (world.spawnedBefore.has(c.key)) { c.spawned = true; c.genEnts = null; const k = world.spawnQueue.indexOf(c); if (k >= 0) world.spawnQueue.splice(k, 1); } };
    }
    if (this.spawner) { this.spawner.reset(); for (const k of (store && store.seeded) || []) this.spawner.seeded.add(k); }
    if (this.villages) this.villages.attach(world);
    if (store) for (const rec of store.entities || []) this.restoreEntity(rec);
    if (this.bosses) this.bosses.attach(world);
  },
  restoreEntity(rec) {
    if (!rec) return null;
    if (rec.type === 'villager' && this.villages) return this.villages.restore(rec);
    if (!SPECIES[rec.type]) return null;
    return this.entities.spawn(rec.type, rec.x, rec.y, rec.z, Object.assign({ persistent: true }, rec.data));
  },
  stashDim() {
    const w = this.world; if (!w) return;
    const dim = w.dim;
    for (const c of [...w.chunks.values()]) { if (c.spawned) w.spawnedBefore.add(c.key); w.unload(c); }
    this.dimStore[dim] = { entities: this.entities.list.filter(e => !e.removed && !e.dead && (e.persistent || e.type === 'item')).map(e => e.save()).filter(Boolean), spawned: [...w.spawnedBefore], seeded: this.spawner ? [...this.spawner.seeded] : [], chunks: new Map(w.savedChunks) };
    this.spawnedChunks[dim] = w.spawnedBefore; this.spawnedSeeds[dim] = this.dimStore[dim].seeded;
  },
  resetSim(seed, mode, difficulty) {
    this.state = this.newState(seed, mode, difficulty);
    this.state.renderDist = this.settings.renderDistance;
    this.rng = PH.rng((seed ^ 0x9e3779b9) >>> 0);
    this.worlds = [null, null, null]; this.dimStore = {}; this.spawnedChunks = {}; this.spawnedSeeds = {};
    this.lanterns = []; this.transition = null; this.petTarget = null; this.impactT = 0; this.shakeAmt = 0; this.cutaway = false; this.photo = null;
    this.player = new Player(this);
    this.weather = new Weather(this);
    this.mech = new Mechanics(this);
    this.fx = new Effects(this);
    this.spawner = new Spawner(this);
    this.villages = typeof Villages !== 'undefined' ? new Villages(this) : null;
    this.bosses = typeof BossDirector !== 'undefined' ? new BossDirector(this) : null;
    this.acc = 0; this.physAcc = 0; this.alpha = 0; this.tickAlpha = 0;
    this.initRealmState();
  },
  teardown() {
    this.playing = false;
    if (this.worlds) for (const w of this.worlds) if (w) w.dispose();
    this.worlds = [null, null, null]; this.world = null; this.viewing = false;
  },
  loadingScreen(text) {
    if (this.loader) this.loader.remove();
    if (text === null) { this.loader = null; return () => { }; }
    const el = this.loader = h('div', 'loading', this.ui.root);
    const t = h('div', 'loading-text', el, text), bar = h('div', 'loading-bar', el), fill = h('i', '', bar);
    return (p, label) => { fill.style.width = Math.round(p * 100) + '%'; if (label) t.textContent = label; };
  },
  async waitChunks(x, z, radius, report) {
    const w = this.world, t0 = performance.now();
    const need = w.ringOffsets(radius).filter(o => o[2] <= radius + 0.5);
    for (;;) {
      w.update(x, z, radius, 40);
      let have = 0;
      const pcx = Math.floor(x / 16), pcz = Math.floor(z / 16);
      for (const [dx, dz] of need) { const c = w.chunk(pcx + dx, pcz + dz); if (c && c.meshVer) have++; }
      if (report) report(have / need.length);
      if (have >= need.length || performance.now() - t0 > 60000) return;
      await new Promise(r => setTimeout(r, 12));
    }
  },
  async createWorld(o) {
    this.stopTitle();
    const report = this.loadingScreen('Shaping the world…');
    this.teardown();
    this.resetSim(o.seed, o.mode, o.difficulty);
    this.activateDim(0);
    const spawn = this.world.gen.findSpawn();
    this.worldSpawn = Object.assign({ dim: 0 }, spawn);
    const p = this.player;
    p.mode = o.mode === 'hardcore' ? 'survival' : o.mode;
    if (o.mode === 'hardcore') this.state.difficulty = 'hard';
    p.teleport(spawn.x, spawn.y, spawn.z);
    p.yaw = this.rng() * 6.28;
    if (p.mode === 'creative') ['stone_bricks', 'oak_planks', 'glass', 'torch', 'oak_log', 'sparkdust', 'piston', 'lantern', 'sparker'].forEach((n, i) => { p.inv.set(i, mkStack(n, ITEMS[n].stack)); });
    if (p.mode === 'spectator') p.flying = true;
    this.progress.reset({});
    this.worldMeta = { id: 'w' + Date.now().toString(36), name: o.name, seed: this.state.seed, mode: o.mode, day: 0, saved: Date.now() };
    await this.waitChunks(p.x, p.z, Math.min(6, this.state.renderDist), (f) => report(f, 'Shaping the world… ' + Math.round(f * 100) + '%'));
    for (let y = p.y; y < 250 && PHYS.overlaps(this.world, p.x, y, p.z, 0.3, 1.8); y++) p.y = p.py = y + 1;
    this.loadingScreen(null);
    this.startPlaying();
    this.toast('Day 1. Punch a tree.', 'good');
    await this.saves.save(this);
    this.emit('world_ready', {});
  },
  async loadWorld(id) {
    this.stopTitle();
    const report = this.loadingScreen('Opening the saved world…');
    const loaded = await this.saves.load(id);
    if (!loaded) { this.loadingScreen(null); this.toast('That world could not be read', 'warn'); this.showTitle(); return false; }
    const { meta, data } = loaded;
    this.teardown();
    this.resetSim(data.state.seed, data.state.mode, data.state.difficulty);
    Object.assign(this.state, data.state);
    this.state.renderDist = this.settings.renderDistance;
    this.worldMeta = meta; this.worldSpawn = data.worldSpawn;
    for (const d in data.dims) { const dd = data.dims[d]; this.dimStore[d] = { entities: dd.entities, spawned: dd.spawned, seeded: dd.seeded, chunks: dd.chunks }; this.spawnedChunks[d] = new Set(dd.spawned); this.spawnedSeeds[d] = dd.seeded; }
    this.rng.restore(data.rng);
    this.player.load(data.player);
    this.progress.reset(data.progress);
    Object.assign(this.weather, data.weather);
    if (this.villages && data.villages) this.villages.load(data.villages);
    if (this.bosses && data.bosses) this.bosses.load(data.bosses);
    this.lanterns = data.state.lanterns || [];
    this.activateDim(data.state.dim || 0);
    await this.waitChunks(this.player.x, this.player.z, Math.min(6, this.state.renderDist), (f) => report(f));
    this.loadingScreen(null);
    this.startPlaying();
    this.toast('Welcome back to ' + meta.name, 'good');
    if (this.player.dead) this.ui.open('death');
    this.emit('world_ready', {});
    return true;
  },
  startPlaying() {
    this.playing = true; this.titleActive = false; this.viewing = false;
    if (this.ui.screen) this.ui.close(true);
    this.ui.setHidden(false);
    this.ui.hud.style.display = '';
    this.input.capture();
    this.autosaveT = 0;
    if (this.audio) this.audio.enterWorld();
    if (this.settings.unify) { if (this.settings.lens !== this.lens.id) this.switchLens(this.settings.lens, { style: 'instant', silent: true }); }
    else { this.initRealmState(); this.updateRealms(0.016); }
    this.player.stats.lenses[this.lens.id] = 1;
  },
  setMode(mode) {
    const p = this.player;
    this.state.mode = mode;
    p.mode = mode === 'hardcore' ? 'survival' : mode;
    if (p.mode === 'survival') { p.flying = false; p.gliding = false; }
    if (p.mode === 'spectator') p.flying = true; else this.photo = null;
    this.ui.cache = {};
    this.toast('Mode: ' + mode);
    this.emit('mode', { mode });
  },
  togglePhoto() {
    if (this.photo) { this.photo = null; this.ui.setHidden(false); this.toast('Photo mode off'); }
    else { this.photo = { fov: this.settings.fov }; this.toast('Photo mode: wheel zooms, F2 captures, P leaves'); this.ui.setHidden(true); }
  },
  async quitToTitle() {
    if (this.playing) await this.saves.save(this);
    if (this.audio) this.audio.leaveWorld();
    this.teardown();
    await this.showTitle();
  },
  // travel between the three dimensions with a gate animation and a short loading moment
  async travel(dim, o = {}) {
    if (this.travelling) return;
    this.travelling = true;
    const p = this.player;
    p.dismount(); p.gliding = false; p.bobber = null;
    const overlay = this.ui && this.ui.root && !o.instant ? h('div', 'gate-anim gate-' + dim, this.ui.root) : null;
    if (overlay) { overlay.innerHTML = '<div class="gate-rings"><i></i><i></i><i></i><i></i></div><div class="gate-title">' + ['The Overworld', 'The Cinder Deep', 'The Pale Reach'][dim] + '</div>'; this.sound('portal_travel', null, { dim }); await new Promise(r => setTimeout(r, 900)); }
    const wasPlaying = this.playing;
    this.playing = false;
    const from = this.world.dim;
    this.stashDim();
    this.activateDim(dim);
    const x = o.x !== undefined ? o.x : p.x, y = o.y !== undefined ? o.y : p.y, z = o.z !== undefined ? o.z : p.z;
    p.teleport(x, y, z);
    await this.waitChunks(x, z, 3);
    if (o.arrive) o.arrive();
    for (let k = 0; k < 60 && PHYS.overlaps(this.world, p.x, p.y, p.z, 0.3, 1.8); k++) p.teleport(p.x, p.y + 1, p.z);
    await this.waitChunks(p.x, p.z, Math.min(5, this.state.renderDist));
    this.playing = wasPlaying; this.travelling = false;
    this.portalCool = 80;
    if (overlay) { overlay.classList.add('out'); setTimeout(() => overlay.remove(), 900); }
    this.emit('travel', { dim, from });
  },
  onEntityDeath(e, info) {
    if (!e.def.rig) return;
    this.fx.death(e);
    this.sound('mob_death', e, { species: e.type });
    const byPlayer = info.source === this.player || (info.source && info.source.owner === this.player);
    if (!e.baby) for (const [name, lo, hi] of e.def.drops || []) { const bonus = byPlayer && this.player.heldRune('bounty') ? this.rng.int(this.player.heldRune('bounty') + 1) : 0; const n = lo + this.rng.int(hi - lo + 1) + (hi > 0 ? bonus : 0); if (n > 0) { const item = e.fireT > 0 && SMELT[name] && /^raw_/.test(name) ? SMELT[name].out : name; this.dropItem(mkStack(item, n), e.x, e.y + 0.4, e.z); } }
    if (e.type === 'sheep' && !e.sheared && !e.baby) this.dropItem(mkStack((e.wool || 'white') + '_wool', 1), e.x, e.y + 0.5, e.z);
    if (e.saddled) this.dropItem(mkStack('saddle'), e.x, e.y + 0.5, e.z);
    if (byPlayer) { this.player.gainXp(e.def.xp || 3); this.player.stats.kills++; }
    if (e.def.onDeath) e.def.onDeath(e, info);
    if (this.villages) this.villages.onDeath(e, info);
    if (this.bosses && e.def.boss) this.bosses.onDeath(e, info);
  },

  // ---- the frame -------------------------------------------------------------------------------
  placeCamera(alpha) {
    const p = this.player, cam = this.camera, S = this.settings;
    let x = p.px + (p.x - p.px) * alpha, y = p.py + (p.y - p.py) * alpha + p.eye, z = p.pz + (p.z - p.pz) * alpha;
    if (p.riding) { const r = p.riding, a = this.tickAlpha; x = r.px + (r.x - r.px) * a; y = r.py + (r.y - r.py) * a + (r.def.seat || r.h * 0.65) + 1.15; z = r.pz + (r.z - r.pz) * a; }
    let roll = 0, bx = 0, by = 0;
    if (S.bobbing && !p.flying && !this.thirdPerson) { by = Math.abs(Math.sin(p.bob)) * 0.055 * p.bobAmt; bx = Math.cos(p.bob) * 0.03 * p.bobAmt; roll = Math.cos(p.bob) * 0.0035 * p.bobAmt; }
    const pitch = p.pitch, yaw = p.yaw;
    if (p.dead) { y -= 1.2; roll = 0.5; }
    if (p.sleepingT > 0) { y -= 0.9; roll = 0.35; }
    cam.position.set(x + Math.cos(yaw) * bx, y + by, z - Math.sin(yaw) * bx);
    if (this.shakeAmt > 0.002) { const t = this.clock * 40; cam.position.x += Math.sin(t * 1.7) * this.shakeAmt * 0.14; cam.position.y += Math.sin(t * 2.3) * this.shakeAmt * 0.12; roll += Math.sin(t * 1.9) * this.shakeAmt * 0.018; }
    cam.rotation.set(pitch + (p.hurtT > 5 ? (p.hurtT - 5) * 0.006 : 0), yaw, roll);
    if (this.thirdPerson) {
      const d = p.lookDir(), sign = this.thirdPerson === 1 ? -1 : 1;
      const hit = PHYS.raycast(this.world, x, y, z, d[0] * sign, d[1] * sign, d[2] * sign, 4.4);
      const dist = hit && PH.T_SOLID[hit.v & 1023] ? Math.max(0.6, hit.t - 0.25) : 4.4;
      cam.position.set(x + d[0] * sign * dist, y + d[1] * sign * dist, z + d[2] * sign * dist);
      if (this.thirdPerson === 2) cam.rotation.set(-pitch, yaw + Math.PI, 0);
    }
    const base = this.photo ? this.photo.fov : S.fov;
    const want = base * (p.sprinting ? 1.1 : 1) * (p.using && p.using.kind === 'bow' ? 1 - Math.min(1, p.using.t) * 0.14 : 1) * (p.gliding ? 1.12 : 1);
    this.fovNow = this.fovNow === undefined ? want : this.fovNow + (want - this.fovNow) * 0.18;
    cam.fov = this.fovNow;
  },
  // the hand and held item, drawn in front of the camera
  drawHeld(batch, alpha) {
    const p = this.player;
    if (this.thirdPerson || p.spectator || p.dead || (this.ui && this.ui.hidden) || (p.riding && p.riding.type === 'boat')) return;
    const cam = this.camera, s = p.held(), l = this.playerLight();
    const swing = Math.max(0, p.swing - 0.17 * this.tickAlpha), k = swing > 0 ? Math.sin((1 - swing) * Math.PI) : 0;
    const aspectFix = Math.min(1.25, cam.aspect / 1.6);
    const parent = new THREE.Matrix4().copy(cam.matrixWorld);
    const bx = Math.cos(p.bob) * 0.014 * p.bobAmt, by = -Math.abs(Math.sin(p.bob)) * 0.016 * p.bobAmt;
    let ox = 0.34 * aspectFix + bx - k * 0.16, oy = -0.27 + by + k * 0.04, oz = -0.52 - k * 0.08, rx = -k * 1.15, rz = 0;
    if (p.using) { const u = p.using; if (u.kind === 'eat') { ox = 0.1; oy = -0.2 + Math.sin(u.t * 22) * 0.025; oz = -0.42; rx = 0.4; } if (u.kind === 'bow') { ox = 0.14; oy = -0.17; rz = 0.5; oz = -0.46 + Math.min(1, u.t) * 0.07; } if (u.kind === 'spear') { ox = 0.3; oy = -0.14; oz = -0.4; rx = 0.5; } }
    if (p.blocking) { ox = 0.1; oy = -0.2; oz = -0.42; }
    const fov = Math.tan(cam.fov * Math.PI / 360) / Math.tan(36 * Math.PI / 180);
    ox *= fov; oy *= fov;
    parent.multiply(new THREE.Matrix4().makeTranslation(ox, oy, oz).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, -0.25, rz, 'YXZ'))));
    PUSH_PARENT = parent;
    const flags = BF.noshadow;
    if (!s) {
      pushBox(batch, 0.075, -0.075, 0.02, 0.072, 0.072, 0.26, -0.22, 0.48, 0, [0.82, 0.62, 0.48], [0.74, 0.54, 0.42], PAT.skin, flags, l);
      pushBox(batch, 0.105, -0.14, 0.13, 0.084, 0.084, 0.15, -0.22, 0.48, 0, [0.28, 0.42, 0.52], [0.78, 0.66, 0.36], PAT.cloth, flags, l);
    } else {
      pushBox(batch, 0.1, -0.15, 0.13, 0.058, 0.058, 0.24, -0.22, 0.52, 0, [0.82, 0.62, 0.48], [0.74, 0.54, 0.42], PAT.skin, flags, l);
      const d = ITEMS[s.name];
      if (d.kind === 'block') { const B = PH.BLOCKS[d.block]; const flat = B.r === PH.R.CROSS || B.r === PH.R.FLAT || B.name === 'torch'; pushBlockCube(batch, d.block, 0, 0, 0, flat ? 0.2 : 0.15, 0.72, 0.1, 0, l, flags); }
      else drawItemModel(batch, s, 0, 0, 0, d.tool || d.use === 'bow' ? -0.5 : 0.5, 0.2, l);
    }
    PUSH_PARENT = null;
  },
  playerLight() {
    const p = this.player, w = this.world;
    const l = w.getLightPacked(Math.floor(this.camera.position.x), Math.floor(this.camera.position.y), Math.floor(this.camera.position.z));
    const t = [((l >> 12) & 15) / 15, ((l >> 8) & 15) / 15, ((l >> 4) & 15) / 15, (l & 15) / 15];
    if (p.held() && ITEMS[p.held().name].kind === 'block') { const e = PH.BLOCKS[ITEMS[p.held().name].block].light; if (e) for (let i = 0; i < 3; i++) t[i + 1] = Math.max(t[i + 1], e[i] / 15 * 0.8); }
    return t;
  },
  // fill the instance batches for the current state
  buildBatches(alpha, time, camera, o = {}) {
    const boxes = this.boxes, sprites = this.sprites, glows = this.glows;
    boxes.begin(); sprites.begin(); glows.begin();
    const lensOpts = { fur: this.lens.id === 'photoreal' };
    if (this.entities) this.entities.render(boxes, alpha, time, camera.position, lensOpts);
    if (this.fx) this.fx.render({ boxes, sprites, glows }, alpha, camera);
    if (this.bosses) this.bosses.render({ boxes, sprites, glows }, alpha, time);
    if (this.villages) this.villages.render({ boxes, sprites, glows }, alpha, time);
    if (this.filmExtra) this.filmExtra(boxes, sprites, glows, alpha, time);
    if (!o.noPlayer && this.playing) {
      this.fx.renderOverlay({ boxes, sprites, glows }, this.player);
      this.drawHeld(boxes, alpha);
      if (this.thirdPerson && this.drawAvatar) this.drawAvatar(boxes, alpha, time);
    }
    if (o.extra) o.extra({ boxes, sprites, glows }, alpha, time);
    boxes.end(); sprites.end(); glows.end();
  },
  frameContext(w, hh, time, film) {
    const p = this.player;
    return { w, h: hh, time, film: !!film, camera: this.camera, world: this.world, boxes: this.boxes, sprites: this.sprites, glows: this.glows,
      shadowSize: film ? 2048 : this.shadowSize, targets: this.targets, quality: film ? 'high' : this.settings.quality, dt: this.frameDt || 0.016,
      hurt: p && this.playing && !film ? Math.max(0, p.hurtT - 2) / 14 : 0, speed: p && this.playing ? Math.hypot(p.vx, p.vz) : 0, sprinting: !!(p && p.sprinting), gliding: !!(p && p.gliding),
      impact: this.impactT || 0, target: p && this.playing && !film ? p.target : null, targetEntity: p && this.playing && !film ? p.targetEntity : null, cutaway: this.cutaway, outW: w, outH: hh, game: this };
  },
  // render the current camera through the active Lens (used by play, title, tools and film)
  drawScene(w, hh, time, o = {}) {
    const cam = this.camera;
    cam.aspect = w / hh; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    U.uViewProj.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    U.uInvViewProj.value.copy(U.uViewProj.value).invert();
    U.uView.value.copy(cam.matrixWorldInverse); U.uInvView.value.copy(cam.matrixWorld);
    U.uProj.value.copy(cam.projectionMatrix); U.uInvProj.value.copy(cam.projectionMatrixInverse);
    this.state.underwater = PHYS.fluidAt(this.world, cam.position.x, cam.position.y, cam.position.z);
    ENV.apply(this.state, cam, this.world.dim);
    if (!this.settings.unify) ENV.mood(o.mood || (this.realmState && !o.film ? { a: this.realmState.prev, b: this.realmState.lens, t: this.realmState.blend } : { a: this.world.lensAtBlock(cam.position.x, cam.position.y, cam.position.z), b: this.world.lensAtBlock(cam.position.x, cam.position.y, cam.position.z), t: 1 }), this.world.dim);
    const p = this.player, live = p && this.playing && !o.noPlayer;
    U.uPlayerPos.value.set(live ? p.x : cam.position.x, live ? p.y : cam.position.y - 1.6, live ? p.z : cam.position.z);
    if (live && p.has('night_vision') && !o.film) U.uDay.value = Math.max(U.uDay.value, 0.75);
    this.world.warm(10);
    this.world.cull(cam, this.state.renderDist);
    this.world.sortTransparent(cam.position, !!o.film);
    this.buildBatches(o.alpha === undefined ? 1 : o.alpha, time, cam, o);
    const ctx = this.frameContext(w, hh, time, o.film);
    if (o.ctx) Object.assign(ctx, o.ctx);
    if (o.noTAA) ctx.noTAA = true;
    GFX.r.info.reset();
    if (o.render) o.render(ctx, o.out || null); else this.renderLenses(ctx, o.out || null);
    return ctx;
  },
  renderThumbnail(lens, w, hh) {
    if (!this.world) return null;
    const rt = this.targets.get('thumb', w, hh, { type: THREE.UnsignedByteType });
    const keep = this.lens;
    this.lens = lens;
    this.drawScene(w, hh, this.clock, { out: rt, noTAA: true, noPlayer: true, alpha: this.tickAlpha, render: (ctx, out) => lens.render(ctx, out) });
    this.lens = keep;
    const data = new Uint8Array(w * hh * 4);
    GFX.r.readRenderTargetPixels(rt, 0, 0, w, hh, data);
    GFX.r.setRenderTarget(null);
    const c = document.createElement('canvas'); c.width = w; c.height = hh;
    const img = c.getContext('2d').createImageData(w, hh);
    for (let y = 0; y < hh; y++) img.data.set(data.subarray((hh - 1 - y) * w * 4, (hh - y) * w * 4), y * w * 4);
    for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
    c.getContext('2d').putImageData(img, 0, 0);
    return c;
  },

  // ---- the title screen: a drifting camera over a living world while the Lenses cycle ------------
  async showTitle() {
    this.titleActive = false; this.playing = false;
    this.ui.hud.style.display = 'none';
    this.ui.open('title');
    this.resetSim(20260312, 'creative', 'peaceful');
    this.activateDim(0);
    const gen = this.world.gen;
    const v = (gen.locate && gen.locate('structure', 'village', 0, 0)) || gen.findSpawn();
    this.titleCentre = { x: v.x, y: Math.max(66, gen.heightAt(Math.floor(v.x), Math.floor(v.z))), z: v.z };
    this.state.time = 800; this.state.dayTime = 800 / 24000;
    this.titleT0 = this.clock;
    this.titleLensAt = this.clock + 9;
    this.titleY = undefined;
    this.worldSpawn = { x: v.x, y: this.titleCentre.y + 2, z: v.z, dim: 0 };
    this.player.teleport(v.x, this.titleCentre.y + 30, v.z);
    this.player.mode = 'spectator';
    this.titleActive = true;
  },
  stopTitle() { this.titleActive = false; if (this.ui && this.ui.screen && ['title', 'newworld', 'load'].includes(this.ui.screen.name)) this.ui.close(true); },
  titleCamera() {
    const c = this.titleCentre, t = this.clock - this.titleT0;
    const a = t * 0.035 + 0.6, r = 46 + Math.sin(t * 0.05) * 8;
    const x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r;
    let ground = c.y;
    for (let k = -1; k <= 1; k++) ground = Math.max(ground, this.world.gen.heightAt(Math.floor(x + k * 4), Math.floor(z + k * 3)));
    this.titleY = this.titleY === undefined ? ground + 17 : this.titleY + (ground + 17 - this.titleY) * 0.01;
    this.camera.position.set(x, this.titleY + Math.sin(t * 0.11) * 2, z);
    this.camera.rotation.set(-0.3, Math.atan2(x - c.x, z - c.z), 0);
    this.camera.fov = 68;
    this.player.teleport(c.x, c.y + 8, c.z);
  },
  // background work that costs the GPU a long frame (texture baking) waits until the player has stopped moving
  async waitIdle(maxWait = 6000) {
    const t0 = performance.now();
    while (performance.now() - t0 < maxWait && performance.now() - (this.lastMove || 0) < 700) await new Promise(r => setTimeout(r, 120));
  },
  async prepareAllLenses() {
    HDTEX.gate = () => G.waitIdle();
    for (const lens of LENSES) {
      if (lens.ready) continue;
      await G.waitIdle();
      try { await lens.prepare(); } catch (e) { console.error('lens ' + lens.id + ' failed', e); this.lensErrors = (this.lensErrors || []).concat(lens.id + ': ' + e.message); }
      await new Promise(r => setTimeout(r, 30));
    }
    HDTEX.gate = null;
    this.allLensesReady = true;
    this.emit('lenses_ready', {});
  },

  // ---- main loop -----------------------------------------------------------------------------------
  frame(now) {
    requestAnimationFrame((t) => this.frame(t));
    if (this.manual) return;
    const dt = Math.min(0.1, Math.max(0.0001, (now - (this.lastNow || now)) / 1000));
    this.lastNow = now;
    { const p = this.player; if (this.playing && p && (Math.abs(p.x - p.px) + Math.abs(p.z - p.pz) > 0.03 || Math.abs(p.y - p.py) > 0.06)) this.lastMove = now; }
    this.step(dt);
    this.draw();
  },
  step(dt) {
    this.frameDt = dt;
    this.clock += dt;
    const w = this.world;
    if (!w) return;
    const paused = this.playing && this.ui.screen && ['pause', 'settings', 'controls'].includes(this.ui.screen.name);
    if (this.playing && !paused && !(this.credits && this.credits.active)) {
      const p = this.player, input = this.input;
      const uiOpen = this.ui.isOpen() || input.chatting;
      const idle = { f: false, b: false, l: false, r: false, jump: false, sneak: false, sprint: false };
      const state = uiOpen ? idle : input.state();
      const introLock = this.bosses && this.bosses.intro;
      this.physAcc += dt;
      let steps = 0;
      while (this.physAcc >= 1 / 60 && steps++ < 8) { this.physAcc -= 1 / 60; p.move(1 / 60, introLock ? idle : state); }
      if (steps >= 8) this.physAcc = 0;
      this.alpha = this.physAcc * 60;
      if (!uiOpen && !introLock) {
        p.aim();
        p.primary(input.buttons[0] || !!input.virtual.primary, input.pressed[0], dt);
        p.secondary(input.buttons[2] || !!input.virtual.secondary, input.pressed[2], dt);
      } else p.breaking = null;
      input.pressed = [false, false, false];
      this.acc += dt;
      let ticks = 0;
      while (this.acc >= TICK && ticks++ < 4) { this.acc -= TICK; this.tick(); this.checkPortals(); }
      if (ticks >= 4) this.acc = 0;
      this.tickAlpha = this.acc / TICK;
      if (p.dead && !this.ui.isOpen()) this.ui.open('death');
      this.autosaveT += dt;
      if (this.autosaveT > 60) { this.autosaveT = 0; this.saves.save(this).then((ok) => { if (ok) this.emit('autosave', {}); }); }
    } else if (this.titleActive) {
      this.acc += dt;
      let ticks = 0;
      while (this.acc >= TICK && ticks++ < 3) { this.acc -= TICK; this.state.ticks++; this.state.time += 1; this.state.dayTime = (this.state.time % 24000) / 24000; for (const e of w.takeSpawns()) this.spawnGenerated(e); this.entities.tick(this.player); this.mech.tick(); if (this.villages) this.villages.tick(); this.fx.tick(); }
      this.tickAlpha = this.acc / TICK; this.alpha = 1;
      if (this.settings.unify && this.clock > this.titleLensAt && !this.transition) {
        this.titleLensAt = this.clock + 7;
        const ready = LENSES.filter(l => l.ready);
        if (ready.length > 1) { const next = ready[(ready.indexOf(this.lens) + 1) % ready.length]; this.switchLens(next.id, { style: 'sweep', silent: true, origin: new THREE.Vector3(this.titleCentre.x, this.titleCentre.y + 1, this.titleCentre.z) }); }
      }
    }
    if (this.shakeAmt > 0) this.shakeAmt = Math.max(0, this.shakeAmt - dt * 2.2);
    if (this.audio) this.audio.update(dt);
  },
  draw() {
    if (!this.world) return;
    if (this.credits && this.credits.active) { this.credits.draw(); return; }
    if (this.titleActive) this.titleCamera();
    else if (this.bosses && this.bosses.intro) this.bosses.introCamera(this.camera, this.tickAlpha);
    else this.placeCamera(this.alpha || 0);
    const cx = this.camera.position.x, cz = this.camera.position.z;
    this.world.update(this.playing ? this.player.x : cx, this.playing ? this.player.z : cz, this.state.renderDist, 5);
    this.updateRealms(this.frameDt || 0.016);
    this.resize();
    const c = GFX.r.domElement;
    this.drawScene(c.width, c.height, this.clock, { alpha: this.tickAlpha || 0 });
    if (this.playing) this.ui.update(this.frameDt);
    else if (this.ui.screen && this.ui.screen.update) this.ui.screen.update(this.frameDt);
  },
  checkPortals() {
    if (this.portalCool > 0) { this.portalCool--; return; }
    const p = this.player, w = this.world;
    const id = w.id(Math.floor(p.x), Math.floor(p.y + 0.5), Math.floor(p.z));
    if (id === PH.ID.cinder_portal || id === PH.ID.pale_portal) {
      this.inPortal = (this.inPortal || 0) + 1;
      this.fadeAmount = Math.min(0.85, this.inPortal / 45);
      if (this.inPortal > (p.creative ? 8 : 40)) { this.inPortal = 0; this.fadeAmount = 0; if (this.usePortal) this.usePortal(id === PH.ID.cinder_portal ? 1 : 2); }
    } else if (this.inPortal) { this.inPortal = 0; this.fadeAmount = 0; }
  },

  // ---- /bench: a fixed flight through every Lens ---------------------------------------------------
  async bench(seconds = 4, opts = {}) {
    const keepUnify = this.settings.unify; this.settings.unify = true; // the per-Lens flight measures one Lens at a time
    try { return await this.benchLenses(seconds, opts); } finally { this.settings.unify = keepUnify; }
  },
  async benchLenses(seconds = 4, opts = {}) {
    const W = opts.w || 1920, Hh = opts.h || 1080;
    const wasManual = this.manual, keep = this.lens, keepFixed = this.fixedSize;
    this.manual = true; this.fixedSize = true;
    GFX.r.setSize(W, Hh, false);
    const results = [];
    const start = this.player ? { x: this.player.x, z: this.player.z } : { x: this.camera.position.x, z: this.camera.position.z };
    const ids = opts.lenses || LENSES.map(l => l.id);
    if (!opts.noPrep) { this.lastMove = 0; await this.prepareAllLenses(); }
    const frames = Math.max(30, Math.round(seconds * 60));
    const gl = GFX.gl, px = new Uint8Array(4);
    let li = 0; const path = (k) => { const x = start.x + li * 9000 + k * 96, z = start.z + Math.sin(k * 3.1) * 24; let top = 63; for (let dx = 0; dx <= 24; dx += 8) top = Math.max(top, this.world.gen.heightAt(Math.floor(x + dx), Math.floor(z))); return [x, top + 16, z, -Math.PI / 2 + Math.cos(k * 3.1) * 0.35, -0.24]; };
    for (const id of ids) {
      const lens = LENS_BY_ID[id]; await lens.prepare(); this.lens = lens; this.transition = null; li = ids.indexOf(id) + (opts.salt || 0) * 40;
      const first = path(0);
      this.camera.position.set(first[0], first[1], first[2]); this.camera.rotation.set(first[4], first[3], 0);
      await this.waitChunks(first[0], first[2], this.state.renderDist);
      for (let i = 0; i < 8; i++) this.drawScene(W, Hh, 10 + i / 60, { noPlayer: true });
      const times = [], spikes = [];
      let last = performance.now();
      for (let i = 0; i < frames; i++) {
        const [x, y, z, yaw, pitch] = path(i / frames * (seconds / 4));
        this.camera.position.set(x, y, z); this.camera.rotation.set(pitch, yaw, 0); this.camera.fov = 72;
        const ta = performance.now(); const pg0 = GFX.r.info.programs.length;
        this.world.update(x, z, this.state.renderDist, 4);
        if (i % 3 === 0) { this.state.ticks++; this.fx.tick(); }
        const tb = performance.now();
        this.drawScene(W, Hh, 10 + i / 60, { noPlayer: true });
        const tc = performance.now();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const td = performance.now();
        await new Promise(r => setTimeout(r, 0));
        const now = performance.now(); times.push(now - last); if (now - last > 35 && spikes.length < 6) spikes.push({ i, ms: +(now - last).toFixed(1), update: +(tb - ta).toFixed(1), draw: +(tc - tb).toFixed(1), gpuWait: +(td - tc).toFixed(1), idle: +(now - td).toFixed(1), gap: +(ta - last).toFixed(1), prog: pg0 + '>' + GFX.r.info.programs.length, tris: GFX.r.info.render.triangles, calls: GFX.r.info.render.calls, geos: GFX.r.info.memory.geometries, tex: GFX.r.info.memory.textures, cam: [Math.round(x), Math.round(y), Math.round(z)] }); last = now;
      }
      times.shift();
      const sorted = times.slice().sort((a, b) => a - b);
      const avg = times.reduce((a, b) => a + b, 0) / times.length;
      const p99 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))];
      results.push({ lens: id, fps: +(1000 / avg).toFixed(1), low1: +(1000 / p99).toFixed(1), avgMs: +avg.toFixed(2), worstMs: +sorted[sorted.length - 1].toFixed(1), calls: GFX.r.info.render.calls, tris: GFX.r.info.render.triangles, spikes });
      console.log('bench ' + id + ' ' + JSON.stringify(results[results.length - 1]));
    }
    this.lens = keep; this.manual = wasManual; this.fixedSize = keepFixed;
    if (!this.fixedSize) this.resize();
    this.lastBench = results;
    return results;
  },
  // /bench for realms: a flight that crosses borders, timed per number of Lenses on screen, and a flight inside one realm
  async benchRealms(seconds = 24, opts = {}) {
    const W = opts.w || 1920, Hh = opts.h || 1080, wasManual = this.manual, keepFixed = this.fixedSize, keepUnify = this.settings.unify;
    this.manual = true; this.fixedSize = true; this.settings.unify = false; GFX.r.setSize(W, Hh, false);
    if (!opts.noPrep) { this.lastMove = 0; await this.prepareAllLenses(); }
    const gen = this.world.gen, R = gen.realms, sp = this.worldSpawn || { x: 0, z: 0 };
    // the flight direction that meets the most different realms in 1000 blocks, and one that stays in the home realm
    let best = null, home = null;
    for (let k = 0; k < 48; k++) { const a = k / 48 * 6.2832, ids = new Set(), runs = []; let last = -1, run = 0, water = 0;
      for (let d = 0; d <= 1000; d += 10) { const x = sp.x + Math.cos(a) * d, z = sp.z + Math.sin(a) * d, o = R.infoAt(x, 100, z); ids.add(o.id); if (o.id !== last) { if (last !== -1) runs.push(run); last = o.id; run = 0; } run += 10; if (gen.heightAt(Math.floor(x), Math.floor(z)) < 62) water++; }
      const score = ids.size * 10 - water * 0.2; if (!best || score > best.score) best = { a, score, n: ids.size }; }
    let hd = 0; for (let k = 0; k < 48; k++) { const a = k / 48 * 6.2832; let d = 0; while (d < 600 && R.infoAt(sp.x + Math.cos(a) * d, 100, sp.z + Math.sin(a) * d).id === R.infoAt(sp.x, 100, sp.z).id) d += 10; if (!home || d > home.d) home = { a, d }; }
    const fly = async (a, x0, z0, speed, secs, label) => {
      const frames = Math.round(secs * 60), gl = GFX.gl, px = new Uint8Array(4), rec = [];
      const place = (k) => { const x = x0 + Math.cos(a) * speed * k / 60, z = z0 + Math.sin(a) * speed * k / 60; let top = 63; for (let dx = -8; dx <= 8; dx += 8) top = Math.max(top, gen.heightAt(Math.floor(x + dx), Math.floor(z))); return [x, top + 26, z]; };
      const p0 = place(0); this.camera.position.set(p0[0], p0[1], p0[2]); this.camera.rotation.set(-0.16, -a - Math.PI / 2, 0); this.camera.fov = 72;
      this.world.film = false; await this.waitChunks(p0[0], p0[2], this.state.renderDist);
      for (let i = 0; i < 10; i++) this.drawScene(W, Hh, 10 + i / 60, { noPlayer: true });
      let last = performance.now();
      for (let i = 0; i < frames; i++) {
        const p = place(i); this.camera.position.set(p[0], p[1], p[2]); this.camera.rotation.set(-0.16, -a - Math.PI / 2, 0);
        this.world.update(p[0], p[2], this.state.renderDist, 4); if (i % 3 === 0) { this.state.ticks++; this.fx.tick(); }
        this.drawScene(W, Hh, 10 + i / 60, { noPlayer: true }); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        await new Promise(r => setTimeout(r, 0)); const now = performance.now(); rec.push({ ms: now - last, n: REALM.stats.lenses }); last = now;
      }
      rec.shift(); return rec;
    };
    const sum = (rec) => { const t = rec.map(r => r.ms).sort((x, y) => x - y), avg = t.reduce((x, y) => x + y, 0) / t.length; return { frames: t.length, fps: +(1000 / avg).toFixed(1), low1: +(1000 / t[Math.min(t.length - 1, Math.floor(t.length * 0.99))]).toFixed(1), worstMs: +t[t.length - 1].toFixed(1) }; };
    const one = await fly(home.a, sp.x, sp.z, 14, Math.min(seconds, Math.max(4, home.d / 14 - 1)), 'single');
    const cross = await fly(best.a, sp.x + 4000, sp.z + 4000, 1000 / seconds * 0.97, seconds, 'cross');
    const byN = {}; for (const r of cross) (byN[r.n] = byN[r.n] || []).push(r);
    const out = { single: sum(one.filter(r => r.n <= 1).length > 10 ? one.filter(r => r.n <= 1) : one), singleAll: sum(one), crossing: sum(cross), byLenses: {}, realmsMet: best.n };
    for (const n in byN) out.byLenses[n] = sum(byN[n].length > 5 ? byN[n] : byN[n].concat(byN[n]));
    const three = cross.filter(r => r.n >= 3 && r.n <= 3), four = cross.filter(r => r.n >= 4);
    if (three.length > 5) out.three = sum(three); if (four.length > 5) out.fourPlus = sum(four);
    const upto3 = cross.filter(r => r.n <= 3); if (upto3.length > 5) out.upToThree = sum(upto3);
    this.manual = wasManual; this.fixedSize = keepFixed; this.settings.unify = keepUnify; if (!this.fixedSize) this.resize();
    this.lastBench = out; return out;
  },
  benchText(r) {
    if (r && r.crossing) return 'Realm flight at 1920×1080, render distance ' + this.state.renderDist + ': single realm ' + r.single.fps + ' fps, ' + (r.upToThree ? 'up to 3 realms ' + r.upToThree.fps + ' fps, ' : '') + (r.fourPlus ? '4+ realms ' + r.fourPlus.fps + ' fps, ' : '') + 'whole crossing ' + r.crossing.fps + ' fps (1% low ' + r.crossing.low1 + ').'; return 'Benchmark at 1920×1080, render distance ' + this.state.renderDist + ', preset ' + this.settings.quality + ':\n' + r.map(x => x.lens + ': ' + x.fps + ' fps avg, ' + x.low1 + ' fps 1% low').join('\n'); },
});

// developer view helper used by the inspection tools: load around a point and render one frame
G.view = async function (o) {
  G.manual = true; G.fixedSize = true; G.titleActive = false;
  if (G.ui && G.ui.root) { G.ui.close(true); G.ui.hud.style.display = 'none'; }
  const seed = o.seed === undefined ? (G.world ? G.world.seed : 1234) : o.seed >>> 0, dim = o.dim || 0;
  if (!G.world || !G.viewing || G.world.seed !== seed || G.world.dim !== dim) {
    G.teardown(); G.resetSim(seed, 'creative', 'peaceful'); G.activateDim(dim); G.viewing = true; G.world.film = !o.life;
    G.worldSpawn = { x: 0, y: 100, z: 0, dim };
  }
  if (o.lens && G.lens.id !== o.lens) { const L = LENS_BY_ID[o.lens]; await L.prepare(); G.lens = L; }
  G.state.renderDist = o.rd || 10;
  if (o.dayTime !== undefined) { G.state.dayTime = o.dayTime; G.state.time = Math.round(o.dayTime * 24000); }
  G.state.rain = o.rain || 0; G.state.storm = o.storm || 0; G.state.wetness = o.wet !== undefined ? o.wet : (o.rain || 0); G.state.snowCover = o.snow || 0; G.state.moonPhase = o.moon || 0;
  G.weather.level = o.rain || 0;
  const cam = G.camera;
  if (o.above !== undefined) { let top = -64; for (let dx = -2; dx <= 2; dx += 2) for (let dz = -2; dz <= 2; dz += 2) top = Math.max(top, G.world.gen.heightAt(Math.floor(o.x) + dx, Math.floor(o.z) + dz)); o.y = Math.max(63, top) + o.above; }
  cam.position.set(o.x, o.y, o.z);
  cam.rotation.set(o.pitch || 0, o.yaw || 0, 0);
  cam.fov = o.fov || 72;
  const w = o.w || 1280, hh = o.h || 720;
  GFX.r.setSize(w, hh, false);
  const t0 = performance.now();
  await G.world.waitReady(o.x, o.z, G.state.renderDist);
  const loadMs = performance.now() - t0;
  G.player.teleport(o.x, o.y - 1.6, o.z);
  for (const e of G.world.takeSpawns()) G.spawnGenerated(e);
  let evalOut;
  if (o.eval) evalOut = await (new Function('G', 'return (async () => { ' + o.eval + ' })()'))(G);
  if (o.ticks) { for (let i = 0; i < o.ticks; i++) { G.state.ticks++; if (o.advance) { G.state.time++; G.state.dayTime = (G.state.time % 24000) / 24000; } G.entities.tick(G.player); G.mech.tick(); if (G.villages) G.villages.tick(); if (G.bosses) G.bosses.tick(); G.fx.tick(); } await G.world.waitReady(o.x, o.z, G.state.renderDist); }
  let evalAfter; if (o.evalAfter) evalAfter = await (new Function('G', 'return (async () => { ' + o.evalAfter + ' })()'))(G);
  cam.position.set(o.x, o.y, o.z); cam.rotation.set(o.pitch || 0, o.yaw || 0, 0); cam.fov = o.fov || 72;
  if (o.focus) {
    const f = o.focus, list = G.entities.list.filter(e => !e.removed && (e.type === f || e.prof === f || e.vname === f)), tgt = list[o.focusIndex || 0];
    if (tgt) { const ang = (o.focusAng || 0) + tgt.yaw, d = o.focusDist || 3.2; const cx = tgt.x + Math.sin(ang) * d, cz = tgt.z + Math.cos(ang) * d, cy = tgt.y + tgt.h * (o.focusH || 0.7); cam.position.set(cx, cy, cz); const dx = tgt.x - cx, dz = tgt.z - cz; cam.rotation.set(Math.atan2(-(tgt.y + tgt.h * 0.6 - cy), Math.hypot(dx, dz)) + (o.pitch || 0), Math.atan2(-dx, -dz), 0); G.player.teleport(cx, cy - 1.6, cz); await G.world.waitReady(cx, cz, G.state.renderDist); evalOut = (evalOut || '') + ' focus ' + tgt.type + ' ' + (tgt.prof || '') + ' at ' + tgt.x.toFixed(1) + ',' + tgt.y.toFixed(1) + ',' + tgt.z.toFixed(1); }
    else evalOut = (evalOut || '') + ' focus-miss';
  }
  const time = o.time === undefined ? 10 : o.time;
  G.drawScene(w, hh, time, { film: true, noPlayer: true, alpha: 1 });
  G.drawScene(w, hh, time, { film: true, noPlayer: true, alpha: 1 });
  const gl = GFX.gl, px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return { loadMs: Math.round(loadMs), calls: GFX.r.info.render.calls, tris: GFX.r.info.render.triangles, quads: G.world.stats.quads, chunks: G.world.chunks.size, ents: G.entities.list.length, err: gl.getError(), evalOut, evalAfter };
};

async function boot() {
  const t0 = performance.now();
  const canvas = document.getElementById('view');
  G.loadSettings();
  GFX.init(canvas);
  SHADOWS.init();
  COMPOSER.init();
  G.pool = new WorkerPool(Math.max(2, Math.min(6, Math.floor((navigator.hardwareConcurrency || 4) / 2))));
  G.camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.06, 2400);
  G.camera.rotation.order = 'YXZ';
  G.targets = new TargetSet();
  G.boxes = new BoxBatch(); G.sprites = new SpriteBatch(false); G.glows = new SpriteBatch(true);
  G.clock = 0; G.renderScale = 1;
  bootProgress(0.1, 'Drawing the alphabets…');
  await FONTS.load();
  bootProgress(0.2, 'Carving Classic Pixel textures…');
  await new Promise(r => setTimeout(r, 0));
  await CLASSIC.prepare();
  G.lens = CLASSIC;
  bootProgress(0.8, 'Waking the world…');
  G.ui = UI; UI.init(G);
  G.input = new Input(G, canvas);
  G.saves = new SaveSystem();
  await G.saves.open();
  G.state = G.newState(1, 'survival', 'normal');
  G.progress = new Progress(G);
  if (typeof AudioEngine !== 'undefined') G.audio = new AudioEngine(G);
  G.applySettings();
  UI.setSkin(CLASSIC);
  window.addEventListener('resize', () => G.resize());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && G.playing) G.saves.save(G); });
  window.addEventListener('pagehide', () => { if (G.playing) G.saves.save(G); });
  window.addEventListener('beforeunload', (e) => { if (G.playing && !G.noUnloadPrompt) { G.saves.save(G); e.preventDefault(); e.returnValue = ''; } });
  const query = new URLSearchParams(location.search);
  if (!query.has('quiet')) await G.showTitle(); else UI.hud.style.display = 'none';
  bootProgress(1, 'Ready');
  G.bootMs = performance.now() - t0;
  document.getElementById('boot').style.display = 'none';
  G.ready = true;
  requestAnimationFrame((t) => G.frame(t));
  if (!query.has('quiet')) {
    const wanted = LENS_BY_ID[G.settings.lens];
    if (wanted && wanted !== G.lens) wanted.prepare().catch(() => { });
    setTimeout(() => G.prepareAllLenses(), 1200);
  }
}

G.THREE = THREE;
G.debug = { ANVIL, INSCRIBE, ALCHEMY, LOOT, SMELT, heraldCharge, FURNACE, LENSES, LENS_BY_ID, HDTEX, PHYS, ITEMS, RECIPES, SPECIES, CRAFT, ENV, SHADOWS, COMPOSER, GFX, mkStack, bakeNames: () => [0, 1, 2, 3, 4, 5], compileOne: (i) => HDTEX.compileOne(i),
  compileMaterial: async (m) => { const scene = new THREE.Scene(), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 4)); const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; scene.add(mesh); await GFX.r.compileAsync(scene, GFX.fsCam); } };
boot().catch((e) => { console.error(e); bootText.textContent = 'Boot failed: ' + e.message; });

// ---- realms, the game side: the camera's realm, the sky blend, the lantern override ---------------------
Object.assign(G, {
  // per-frame facts the realm renderer needs; a live game smooths the sky over a few seconds, a film passes its own
  realmCtx(ctx) {
    const cam = ctx.camera, w = ctx.world;
    if (ctx.camLens === undefined) {
      const rs = this.realmState;
      if (rs && this.playing && !this.manual && !ctx.film && rs.dimId === w.dim) { ctx.camLens = rs.lens; ctx.skyPrev = rs.prev; ctx.skyBlend = rs.blend; }
      else ctx.camLens = w.lensAtBlock(cam.position.x, cam.position.y, cam.position.z);
    }
    if (ctx.lantern === undefined) {
      const lan = this.nearLantern(cam.position);
      ctx.lantern = lan && LENS_BY_ID[lan.lens] && LENS_BY_ID[lan.lens].ready ? { lens: LENS_BY_ID[lan.lens].index, x: lan.x, y: lan.y, z: lan.z, r: LANTERN_RADIUS } : null;
    }
    if (ctx.shimmer === undefined) ctx.shimmer = this.settings.shimmer === undefined ? 1 : this.settings.shimmer;
    return ctx;
  },
});
