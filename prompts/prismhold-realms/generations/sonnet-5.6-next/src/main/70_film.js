// ---------------------------------------------------------------------------------------------
// FILM: the 90 second trailer, rendered by the real engine. Scenes are scripted from a fixed
// state, simulated at 20 ticks per second with interpolation, and every block change is
// journalled so that renderAt(t) gives the same image for the same t however many other
// frames were rendered in between. renderAudio() builds the sound track with the game's own
// synthesiser. Nothing here reads the wall clock or Math.random.
// ---------------------------------------------------------------------------------------------
const FILM = {
  W: 1920, H: 1080, FPS: 60, DUR: 90, BPM: 120, scenes: [], cur: null, simTick: 0, lastTl: -1, ready: false, S: null, overlayCv: null,
};
const filmSmooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const filmLerp = (a, b, t) => a + (b - a) * t;
function filmSpline(keys, t) {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0].slice(1);
  if (t >= keys[n - 1][0]) return keys[n - 1].slice(1);
  let i = 0; while (keys[i + 1][0] < t) i++;
  const p0 = keys[Math.max(0, i - 1)], p1 = keys[i], p2 = keys[i + 1], p3 = keys[Math.min(n - 1, i + 2)];
  const u = (t - p1[0]) / (p2[0] - p1[0]), u2 = u * u, u3 = u2 * u;
  return p1.slice(1).map((_, k) => { const a = p0[k + 1], b = p1[k + 1], c = p2[k + 1], d = p3[k + 1]; return 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3); });
}

// a hand-written 5x7 block font for the title
const FILM_FONT = {
  P: '11110,10001,10001,11110,10000,10000,10000', R: '11110,10001,10001,11110,10100,10010,10001', I: '11111,00100,00100,00100,00100,00100,11111',
  S: '01111,10000,10000,01110,00001,00001,11110', M: '10001,11011,10101,10101,10001,10001,10001', H: '10001,10001,10001,11111,10001,10001,10001',
  O: '01110,10001,10001,10001,10001,10001,01110', L: '10000,10000,10000,10000,10000,10000,11111', D: '11110,10001,10001,10001,10001,10001,11110',
};
function filmTitleCells(word) {
  const cells = []; let x = 0;
  for (const ch of word) { const rows = FILM_FONT[ch].split(','); rows.forEach((r, y) => { for (let i = 0; i < 5; i++) if (r[i] === '1') cells.push([x + i, 6 - y, ch]); }); x += 6; }
  const w = x - 1; return { cells, w };
}

// ---- world helpers for set building (direct writes, journalled, relit by the mesher) ------------------
const FS = {
  bulk(w, x, y, z, v) {
    const c = w.chunks.get(CKEY(x >> 4, z >> 4)); if (!c || !c.blocks || y < -64 || y > 255) return;
    const i = (x & 15) | ((z & 15) << 4) | ((y + 64) << 8), old = c.blocks[i]; if (old === v) return;
    if (w.journal) w.journal.push(x, y, z, old);
    c.blocks[i] = v; c.modified = true; if (c.tiles.has(i)) c.tiles.delete(i);
    (FS.touched || (FS.touched = new Set())).add(c);
  },
  // edited chunks and their neighbours drop their light so that the mesher computes it again from the blocks
  done(w) { if (!FS.touched) return; for (const c of FS.touched) { c.ver++; c.light = null; w.dirty.add(c); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const n = w.chunks.get(CKEY(c.cx + dx, c.cz + dz)); if (n && n.blocks) { n.ver++; n.light = null; w.dirty.add(n); } } } FS.touched = null; },
  fill(w, x0, y0, z0, x1, y1, z1, v) { for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) FS.bulk(w, x, y, z, v); },
  // level a disc of ground to one height with grass on top and air above
  flatten(w, cx, cz, r, y, top = PH.ID.grass_block) { for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) { if (dx * dx + dz * dz > r * r) continue; const x = cx + dx, z = cz + dz; for (let k = y - 12; k < y; k++) FS.bulk(w, x, k, z, PH.ID.dirt); FS.bulk(w, x, y - 1, z, top); for (let k = y; k < y + 40; k++) FS.bulk(w, x, k, z, 0); } },
};

// ---- the scene runner ---------------------------------------------------------------------------------------
Object.assign(FILM, {
  async prepare() {
    if (this.ready) return;
    for (const l of LENSES) await l.prepare();
    this.scenes = FILM_SCENES();
    this.title = filmTitleCells('PRISMHOLD');
    this.overlayCv = document.createElement('canvas'); this.overlayCv.width = this.W; this.overlayCv.height = this.H;
    this.overlayTex = new THREE.CanvasTexture(this.overlayCv); this.overlayTex.minFilter = THREE.LinearFilter; this.overlayTex.magFilter = THREE.LinearFilter; this.overlayTex.generateMipmaps = false; this.overlayTex.colorSpace = THREE.LinearSRGBColorSpace;
    this.overlayMat = fsMat('uniform sampler2D tO; out vec4 o; void main(){ o = texture(tO, vUv); }', { tO: uni(this.overlayTex) }, { transparent: true, blending: THREE.NormalBlending });
    GFX.r.setSize(this.W, this.H, false);
    G.manual = true; G.fixedSize = true; G.titleActive = false; if (G.ui && G.ui.root) { G.ui.close(true); G.ui.hud.style.display = 'none'; }
    this.ready = true;
  },
  sceneAt(t) { for (const s of this.scenes) if (t >= s.t0 && t < s.t1) return s; return this.scenes[this.scenes.length - 1]; },
  revert(w) {
    const j = w.journal; w.journal = null;
    if (j && j.length) { for (let i = j.length - 4; i >= 0; i -= 4) FS.bulk(w, j[i], j[i + 1], j[i + 2], j[i + 3]); FS.done(w); }
  },
  async enter(sc) {
    const S = this.S = { G, FS, load: async (x, z, r) => { await G.world.waitReady(x, z, r || sc.rd || 8); } };
    // undo everything the last scene changed, then start from a fresh state
    if (G.world) { this.revert(G.world); for (const c of [...G.world.chunks.values()]) G.world.unload(c); }
    if (!G.world || !G.viewing || G.world.seed !== 1234) { G.teardown(); G.resetSim(1234, 'survival', 'normal'); G.viewing = true; G.manual = true; G.fixedSize = true; G.titleActive = false; }
    if (!G.world || G.world.dim !== (sc.dim || 0)) G.activateDim(sc.dim || 0);
    const w = G.world; w.film = true; w.journal = [];
    G.state.rain = G.state.storm = G.state.wetness = G.state.snowCover = 0; G.weather.locked = true; G.weather.kind = 'clear'; G.weather.level = 0; G.weather.storm = 0; G.weather.flash = 0; G.weather.bolts = [];
    G.state.bosses = {}; G.state.spires = {}; G.state.flags = {}; G.state.sockets = {}; G.state.bossDark = 0; G.state.bossActive = null; G.state.raid = 0; G.state.ticks = 1000;
    G.entities.clear(); G.entities.nextId = 1; G.fx.reset(0xf11a ^ sc.i);
    G.rng = PH.rng(0xf11a00 + sc.i); G.spawner.reset(); G.mech.reset(); G.mech.attach(w);
    if (G.bosses) { G.bosses.tele.length = G.bosses.clouds.length = G.bosses.undo.length = G.bosses.cooling.length = G.bosses.streams.length = G.bosses.currents.length = 0; G.bosses.intro = null; G.bosses.ending = null; G.bosses.attach(w); }
    if (G.villages) { G.villages.raid = null; G.villages.calledUntil = 0; G.villages.tag.clear(); }
    const p = G.player; p.damage = () => false; p.dead = false; p.hp = 1e6; p.flying = false; p.creative && 0; p.mode = 'survival'; p.sleepingT = 0;
    G.transition = null; G.lanterns = []; G.cutaway = false; G.thirdPerson = 0; G.filmExtra = null; G.settings.unify = false; G.filmCross = true; G.initRealmState();
    G.state.renderDist = sc.rd || 8; G.state.dim = sc.dim || 0; G.worldSpawn = { x: 0, y: 100, z: 0, dim: sc.dim || 0 };
    // preload the area the camera will cross
    const pre = typeof sc.pre === 'function' ? sc.pre(S) : sc.pre;
    const pts = pre || [[sc.cam(0, S).p[0], sc.cam(0, S).p[2]], [sc.cam(sc.t1 - sc.t0, S).p[0], sc.cam(sc.t1 - sc.t0, S).p[2]]];
    for (const [x, z] of pts) { G.player.teleport(x, 100, z); await w.waitReady(x, z, sc.rd || 8); }
    for (const e of w.takeSpawns()) { if (sc.keepSpawn && sc.keepSpawn(e)) G.spawnGenerated(e); }
    this.applyEnv(sc, 0);
    if (sc.setup) await sc.setup(S, sc);
    await w.waitReady(pts[0][0], pts[0][1], sc.rd || 8);
    this.computeClearance(sc, S);
    this.cur = sc; this.curWorld = G.world; this.simTick = -(sc.warm || 0); this.lastTl = -1; this.S = S;
    // warm-up ticks bring the scene to its opening state
    while (this.simTick < 0) { this.tickOnce(sc); this.simTick++; }
    await w.waitReady(pts[0][0], pts[0][1], sc.rd || 8);
  },
  // keep fly-through cameras clear of leaves and roofs: the path's height is raised smoothly where needed
  computeClearance(sc, S) {
    S.clear = null; if (sc.clear === undefined) return;
    const dur = sc.t1 - sc.t0, n = Math.ceil(dur / 0.05) + 1, need = new Float32Array(n), w = G.world;
    for (let i = 0; i < n; i++) {
      const c = sc.cam(Math.min(dur, i * 0.05), S).p; let m = -999;
      for (let dx = -2; dx <= 2; dx += 2) for (let dz = -2; dz <= 2; dz += 2) m = Math.max(m, w.topY(Math.floor(c[0] + dx), Math.floor(c[2] + dz), false) + 1);
      need[i] = m + sc.clear;
    }
    const mx = new Float32Array(n), win = 12; for (let i = 0; i < n; i++) { let m = -999; for (let k = Math.max(0, i - win); k <= Math.min(n - 1, i + win); k++) m = Math.max(m, need[k]); mx[i] = m; }
    const sm = new Float32Array(n); for (let i = 0; i < n; i++) { let a = 0, c = 0; for (let k = Math.max(0, i - 8); k <= Math.min(n - 1, i + 8); k++) { a += mx[k]; c++; } sm[i] = a / c; }
    S.clear = sm;
  },
  applyEnv(sc, tl) {
    const e = sc.env ? sc.env(tl) : {};
    const day = e.day === undefined ? 0.3 : ((e.day % 1) + 1) % 1;
    G.state.dayTime = day; G.state.time = Math.round(day * 24000); G.state.day = 0;
    G.state.rain = e.rain || 0; G.state.storm = e.storm || 0; G.state.wetness = e.wet !== undefined ? e.wet : (e.rain || 0); G.state.snowCover = e.snow || 0; G.state.moonPhase = e.moon || 0;
    G.weather.level = e.rain || 0; G.weather.storm = e.storm || 0; G.weather.wetness = G.state.wetness; G.weather.snowCover = G.state.snowCover;
    G.state.flash = G.weather.flash || 0; G.state.bossDark = e.dark !== undefined ? e.dark : G.state.bossDark;
  },
  tickOnce(sc) {
    const k = this.simTick, tl = k / 20;
    // the particle random stream of tick k is fixed by the scene and k alone: it must not depend on how many frames were rendered (and where the stream was left) before
    G.fx.rng = PH.rng(PH.hashI(0xf1c, sc.i || 0, k + 100000, 5));
    this.applyEnv(sc, tl);
    if (sc.tick) sc.tick(this.S, k, tl, sc);
    G.state.ticks++;
    if (G.weather.flash > 0) G.weather.flash = Math.max(0, G.weather.flash - 0.17);
    G.weather.bolts = G.weather.bolts.filter(b => G.state.ticks - b.t < 9);
    G.entities.tick(G.player); G.mech.tick(); if (G.villages) G.villages.tick(); if (G.bosses) G.bosses.tick(); G.fx.tick();
  },
  // set the camera from a scene's path at local time tl
  placeCamera(sc, tl) {
    const c = sc.cam(tl, this.S), cam = G.camera;
    if (this.S && this.S.clear) { const f = Math.max(0, Math.min(this.S.clear.length - 1, tl / 0.05)), i0 = Math.floor(f), i1 = Math.min(this.S.clear.length - 1, i0 + 1), cy = this.S.clear[i0] + (this.S.clear[i1] - this.S.clear[i0]) * (f - i0); if (c.p[1] < cy) c.p = [c.p[0], cy, c.p[2]]; }
    cam.position.set(c.p[0], c.p[1], c.p[2]); cam.up.set(0, 1, 0); cam.lookAt(c.l[0], c.l[1], c.l[2]); cam.fov = c.fov || 60; cam.rotation.order = 'YXZ'; cam.updateProjectionMatrix();
    if (c.roll) cam.rotateZ(c.roll);
    const p = G.player; if (!sc.scriptedPlayer) { p.x = p.px = c.p[0]; p.y = p.py = c.p[1] - 1.6; p.z = p.pz = c.p[2]; }
    const d = new THREE.Vector3(); cam.getWorldDirection(d); if (!sc.scriptedPlayer) { p.yaw = Math.atan2(-d.x, -d.z); p.pitch = Math.asin(d.y); }
    return c;
  },
  // which realm the camera is in at local time tl, and how far the sky has come through its change from the realm before
  nominal(sc, c) { const R = sc.dim === 2 ? (this.R2 || (this.R2 = PH.makeGen(1234, 2).realms)) : (this.R0 || (this.R0 = PH.makeGen(1234, 0).realms)); return R.nominalInfoAt(c[0], c[1], c[2]); },
  realmBlend(sc, tl) {
    const dur = sc.t1 - sc.t0, S = this.S, BL = sc.blendT || 2.0;
    const at = (t) => { const c = sc.cam(Math.max(0, Math.min(dur, t)), S).p; return this.nominal(sc, c); };
    const now = at(tl); let prev = now.lens, tc = -1;
    for (let s = 0.1; s <= BL + 1e-6; s += 0.1) {
      if (tl - s < 0) break;
      const o = at(tl - s);
      if (o.lens !== now.lens) { prev = o.lens; let lo = tl - s, hi = tl - s + 0.1; for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; if (at(m).lens === now.lens) hi = m; else lo = m; } tc = hi; break; }
    }
    const blend = tc < 0 ? 1 : PH.smooth(0, BL, tl - tc);
    return { cam: now.lens, prev, blend, mood: { a: prev, b: now.lens, t: blend }, info: now };
  },
  // the camera's realm changes through a scene, snapped to bar lines for the music: [{t0, t1, lens, cross}] in local time
  realmSegments(sc) {
    const dur = sc.t1 - sc.t0, S = this.S || {}, step = 0.05, bar = 240 / this.BPM;
    const at = (t) => { const c = sc.cam(Math.max(0, Math.min(dur, t)), S).p; return this.nominal(sc, c).lens; };
    const segs = [{ t0: 0, lens: at(0), cross: null }];
    for (let t = step; t <= dur + 1e-9; t += step) {
      const l = at(t); if (l === segs[segs.length - 1].lens) continue;
      let lo = t - step, hi = t; for (let k = 0; k < 8; k++) { const m = (lo + hi) / 2; if (at(m) === l) hi = m; else lo = m; }
      const gx = sc.t0 + hi, gb = Math.ceil(gx / bar - 1e-9) * bar, lb = gb - sc.t0;
      if (lb >= dur - 0.2) { segs[segs.length - 1].pendingCross = { cross: hi, bar: lb }; continue; }
      const last = segs[segs.length - 1]; if (lb <= last.t0 + 0.01) { last.lens = l; continue; }
      segs.push({ t0: lb, lens: l, cross: hi });
    }
    segs.forEach((s, i) => { s.t1 = i + 1 < segs.length ? segs[i + 1].t0 : dur; });
    return segs;
  },
  // render one frame at global time t (seconds); resolves when the image is on the canvas
  async renderAt(t) {
    if (!this.ready) await this.prepare();
    t = Math.max(0, Math.min(this.DUR - 1e-6, +t));
    const sc = this.sceneAt(t);
    return this.renderScene(sc, t - sc.t0, t);
  },
  // render a scene (a trailer scene or an ad-hoc one) at local time tl
  async renderScene(sc, tl, t) {
    if (!this.ready) await this.prepare();
    if (t === undefined) t = (sc.t0 || 0) + tl;
    if (this.cur !== sc || tl < this.lastTl - 1e-9 || this.curWorld !== G.world || !G.world.film) await this.enter(sc); // a scene is also entered afresh when a game session has replaced the world since
    const target = Math.floor(tl * 20 + 1e-6);
    while (this.simTick < target) { this.tickOnce(sc); this.simTick++; }
    this.lastTl = tl;
    const alpha = tl * 20 - target; G.tickAlpha = alpha; // the camera paths that follow a creature interpolate with it: it must be this frame's, not the previous frame's
    // settings a frame depends on are pinned here, so that nothing a game session or a test left behind can change the picture
    G.state.renderDist = sc.rd || 8; G.settings.unify = false;
    this.applyEnv(sc, tl);
    const c = this.placeCamera(sc, tl);
    G.filmExtra = sc.extra ? (boxes, sprites, glows, a, time) => sc.extra(this.S, { boxes, sprites, glows }, tl, a, time) : null;
    await G.world.waitReady(c.p[0], c.p[2], sc.rd || 8);
    const ctxExtra = { film: true, haze: typeof this.hazeOverride === 'number' ? this.hazeOverride : sc.haze, cutaway: !!(sc.cutaway && sc.cutaway(tl)), target: sc.target ? sc.target(tl, this.S) : null, targetEntity: sc.targetEntity ? sc.targetEntity(tl, this.S) : null };
    let mood = null;
    if (sc.lens === undefined) { const rb = this.realmBlend(sc, tl); ctxExtra.camLens = rb.cam; ctxExtra.skyPrev = rb.prev; ctxExtra.skyBlend = rb.blend; ctxExtra.lantern = null; mood = rb.mood; this.rb = rb; }
    G.cutaway = ctxExtra.cutaway; G.tickAlpha = alpha;
    const time = 10 + t;
    // anything that draws random numbers while rendering gets a stream fixed by scene and tick, never by how many frames came before
    G.fx.rng = PH.rng(PH.hashI(0xf1a, sc.i || 0, this.simTick, 7)); const keepRng = G.rng; G.rng = PH.rng(PH.hashI(0xf1b, sc.i || 0, this.simTick, 9));
    G.drawScene(this.W, this.H, time, { film: true, noPlayer: true, alpha, ctx: ctxExtra, mood, render: (ctx, out) => this.render(sc, tl, ctx, out) });
    G.rng = keepRng;
    this.drawOverlay(sc, tl);
    return { t, scene: sc.id, tl, tick: this.simTick };
  },
  render(sc, tl, ctx, out) {
    if (sc.lens === undefined) { REALM.render(G.realmCtx(ctx), out); return; } // a realm scene: every pixel wears the Lens of its realm
    // which lens, and is a transition under way?
    const segs = sc.lens; let i = 0; for (let k = 0; k < segs.length; k++) if (tl >= segs[k].t - 1e-9) i = k;
    const seg = segs[i], prev = i > 0 ? segs[i - 1] : null;
    if (sc.split && tl >= sc.split.t0 && tl < sc.split.t1) {
      const u = (tl - sc.split.t0) / (sc.split.t1 - sc.split.t0);
      const spin = u * 7.5, open = u < 0.82 ? filmSmooth(0, 0.25, u) : 1 - filmSmooth(0.82, 0.9, u);
      COMPOSER.split(ctx, LENSES, spin, open, out); return;
    }
    if (seg.sweep && prev) {
      const o = seg.sweep.origin(this.S), radius = Math.max(0, (tl - seg.t)) * (seg.sweep.speed || 60) + 0.6, max = G.state.renderDist * 16 * 1.22 + 12;
      if (radius < max) { COMPOSER.pair(ctx, LENS_BY_ID[prev.lens], LENS_BY_ID[seg.lens], 1, new THREE.Vector3(o[0], o[1], o[2]), radius, out); return; }
    }
    LENS_BY_ID[seg.lens].render(ctx, out);
  },
  drawOverlay(sc, tl) {
    if (!sc.overlay) return;
    const cv = this.overlayCv, c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height);
    const used = sc.overlay(c, cv.width, cv.height, tl, this.S);
    if (used === false) return;
    this.overlayTex.needsUpdate = true;
    GFX.r.setRenderTarget(null); GFX.fsMesh.material = this.overlayMat; GFX.r.render(GFX.fsScene, GFX.fsCam);
  },
  // the sound track: music sections and effects from the scene list, on the beat grid
  async renderAudio() {
    if (!this.ready) await this.prepare();
    const sections = [], events = [], beat = 60 / this.BPM;
    const ambience = []; this.crossings = [];
    for (const sc of this.scenes) {
      if (sc.lens === undefined && sc.musicAuto) {
        this.enterQuiet && 0;
        const segs = this.realmSegments(sc);
        for (const sg of segs) { sections.push({ t0: sc.t0 + sg.t0, t1: sc.t0 + sg.t1, theme: sc.musicAuto.theme, lens: LENSES[sg.lens].id, gain: sc.musicAuto.gain, intensity: sc.musicAuto.intensity }); ambience.push({ t0: sc.t0 + sg.t0, t1: sc.t0 + sg.t1, lens: sg.lens }); if (sg.cross !== null) this.crossings.push({ scene: sc.id, crossAt: sc.t0 + sg.cross, barAt: sc.t0 + sg.t0, to: LENSES[sg.lens].id }); }
      }
      for (const k of sc.crossings || []) this.crossings.push({ scene: sc.id, crossAt: sc.t0 + k.t, barAt: sc.t0 + k.bar, to: k.to });
      for (const a of sc.ambience || []) ambience.push({ t0: sc.t0 + a.t0, t1: sc.t0 + a.t1, lens: typeof a.lens === 'string' ? PH.LENS_INDEX[a.lens] : a.lens });
      for (const m of sc.music || []) sections.push({ t0: sc.t0 + m.t, t1: sc.t0 + m.t1, theme: m.theme, lens: m.lens, gain: m.gain, intensity: m.intensity });
      for (const a of sc.audio || []) events.push({ t: sc.t0 + a.t, name: a.name, opts: a.opts, lens: a.lens, gain: a.gain, wet: a.wet, clean: a.clean });
      events.push({ t: sc.t0, name: 'cut_hit', gain: sc.hit === undefined ? 0.5 : sc.hit, clean: true });
      if (sc.lens) for (const seg of sc.lens) if (seg.t > 0 && seg.sweep) events.push({ t: sc.t0 + seg.t, name: 'lens_switch', gain: 0.55, clean: true });
      if (sc.lens === undefined) for (const cr of this.crossings.filter(c => c.scene === sc.id)) events.push({ t: cr.crossAt, name: 'lens_switch', gain: 0.35, clean: true, lens: cr.to });
    }
    this.cuts = this.scenes.map(s => s.t0);
    this.audioSpec = { duration: this.DUR, bpm: this.BPM, sections, events, ambience, master: 0.9 };
    const r = await renderAudioTimeline(this.audioSpec);
    return r;
  },
  // worst offset between any cut and the nearest beat, in milliseconds
  beatOffsets() { const beat = 60 / this.BPM; return this.scenes.map(s => { const k = Math.round(s.t0 / beat); return { cut: s.t0, nearest: k * beat, ms: Math.abs(s.t0 - k * beat) * 1000 }; }); },
  info() { return { dur: this.DUR, fps: this.FPS, w: this.W, h: this.H, scenes: this.scenes.map(s => ({ id: s.id, t0: s.t0, t1: s.t1, lens: s.lens ? s.lens.map(l => l.lens) : ['realms'] })) }; },
});
window.renderAt = (t) => FILM.renderAt(t);
// the browser's offline audio graph is repeatable only to about -60 dB (two renders of the same graph differ in the last bits), so the first render is kept and every call hands back that same PCM
window.renderAudio = async () => { if (!FILM.pcm) FILM.pcm = await FILM.renderAudio(); const r = FILM.pcm; return { sampleRate: r.sampleRate, left: r.left, right: r.right, duration: r.duration }; };
window.filmInfo = () => FILM.info();
G.film = FILM;
G.fonts = FONTS;
