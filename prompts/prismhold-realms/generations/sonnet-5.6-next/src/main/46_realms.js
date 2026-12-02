// ---------------------------------------------------------------------------------------------
// REALMS, the game side: which realm the player stands in, the sky and mood that follow it, the
// arrival card, the UI skin, creatures that change style as they cross a border, the atlas data
// and the milestones. (The map itself is src/shared/07_realms.js; drawing is 08_realm_render.js.)
// ---------------------------------------------------------------------------------------------
// The mood of the sky and light in each realm: tint = [r, g, b, strength] pulled into the sky colours
const REALM_MOOD = [
  /* photoreal */ {},
  /* classic */ {},
  /* neon */ { top: [0.06, 0.0, 0.18, 0.78], hor: [0.34, 0.05, 0.48, 0.62], day: 0.5, fog: 0.8, stars: 0.75, sun: 0.35 },
  /* anime */ { top: [0.22, 0.5, 1.0, 0.4], hor: [1.0, 0.7, 0.5, 0.3], day: 1.06 },
  /* clay */ { top: [0.72, 0.56, 0.46, 0.28], hor: [0.96, 0.8, 0.64, 0.4], day: 0.94 },
  /* watercolor */ { top: [0.8, 0.87, 0.95, 0.38], hor: [0.97, 0.93, 0.88, 0.5], day: 1.08, fog: 0.8 },
  /* woodblock */ { top: [0.32, 0.4, 0.52, 0.34], hor: [0.92, 0.76, 0.56, 0.42], day: 0.92, fog: 0.85 },
  /* blueprint */ { top: [0.08, 0.22, 0.52, 0.6], hor: [0.22, 0.42, 0.72, 0.52], day: 0.9 },
  /* paper */ { top: [0.86, 0.88, 0.9, 0.3], hor: [0.97, 0.95, 0.9, 0.42], day: 1.08, fog: 0.82 },
  /* console */ { hor: [0.72, 0.76, 0.8, 0.3], fog: 0.62 },
  /* handheld */ {},
  /* ascii */ { top: [0.0, 0.05, 0.02, 0.72], hor: [0.0, 0.16, 0.05, 0.5], day: 0.58, stars: 0.6 },
];
ENV.mood = function (m, dim) {
  if (!m || dim !== 0) return;
  const A = REALM_MOOD[m.a] || {}, B = REALM_MOOD[m.b] || {}, t = m.t === undefined ? 1 : m.t;
  const top = U.uSkyTop.value, hor = U.uSkyHorizon.value, fog = U.uFogColor.value, as = U.uAmbSky.value;
  const tint = (out, ta, tb) => { const f = (v, x) => { if (!v) return; const k = v[3] * x; out.x += (v[0] - out.x) * k; out.y += (v[1] - out.y) * k; out.z += (v[2] - out.z) * k; }; f(ta, 1 - t); f(tb, t); };
  const pre = hor.clone();
  tint(top, A.top, B.top); tint(hor, A.hor, B.hor);
  if (U.uUnderwater.value < 0.5) fog.add(hor.clone().sub(pre));
  const mix = (a, b, d) => (a === undefined ? d : a) * (1 - t) + (b === undefined ? d : b) * t;
  const day = mix(A.day, B.day, 1); U.uDay.value *= day;
  as.multiplyScalar(0.5 + 0.5 * day);
  const f = mix(A.fog, B.fog, 1); U.uFogNear.value *= f; U.uFogFar.value = U.uFogNear.value + (U.uFogFar.value - U.uFogNear.value) * (0.5 + 0.5 * f);
  U.uStars.value = Math.min(1, U.uStars.value + mix(A.stars, B.stars, 0) * (1 - U.uDay.value * 0.5));
  U.uSunVis.value *= mix(A.sun, B.sun, 1);
};

// the number of ticks a creature spends turning from one style to the other
const CROSS_TICKS = 14;

// state saved with every world
const _newState = G.newState;
G.newState = function (...a) { const s = _newState.apply(this, a); s.realmsSeen = {}; s.atlas = []; s.crossings = 0; s.creatureCross = 0; return s; };

Object.assign(G, {
  initRealmState() {
    this.realmState = { lens: 1, id: -1, name: '', prev: 1, t: 99, blend: 1, cand: -1, candT: 0, dimId: this.world ? this.world.dim : 0, deep: false, cardT: -99 };
    this.atlasSet = new Set((this.state && this.state.atlas) || []);
    this.atlasCache = new Map(); this.atlasDirty = true;
  },
  // creatures and items wear the realm at their feet (or the one global Lens when the world is unified)
  entityLens(e) {
    if (this.settings.unify) return this.lens.index;
    return this.world.lensAtBlock(e.x, e.y + 0.1, e.z);
  },
  trackEntityLens(e) {
    const want = this.entityLens(e);
    if (e.lens === undefined) { e.lens = want; e.lensT = 99; e.lensFrom = want; e.lensPend = 0; return; }
    if (want === e.lens) { e.lensPend = 0; if (e.lensT < 99) e.lensT++; return; }
    if (++e.lensPend < 4) { if (e.lensT < 99) e.lensT++; return; }  // a few ticks of hysteresis so mosaic blocks do not flicker a creature
    e.lensFrom = e.lens; e.lens = want; e.lensT = 0; e.lensPend = 0;
    this.onEntityCross(e, e.lensFrom, want);
  },
  onEntityCross(e, from, to) {
    if (this.world.film && !this.filmCross) return;
    const col = PH.hexRGB(PH.LENS_COLORS[to]).map(v => v / 255);
    if (this.fx) { this.fx.sparkle(e.x, e.y + e.h * 0.5, e.z, col, 22); this.fx.sparkle(e.x, e.y + e.h * 0.9, e.z, [1, 1, 1], 8); }
    this.sound('lens_switch', { x: e.x, y: e.y + 1, z: e.z }, { quiet: true });
    if (e.def && !e.def.noTarget && e.type !== 'item') { this.state.creatureCross = (this.state.creatureCross || 0) + 1; if (this.progress) this.progress.award('kindred'); }
    this.emit('entity_cross', { e, from, to });
  },
  // called every frame while the world is drawn
  updateRealms(dt) {
    const w = this.world, rs = this.realmState; if (!w) return;
    if (!rs || rs.dimId !== w.dim) this.initRealmState();
    const R = this.realmState, p = this.player, live = this.playing && p && !(this.credits && this.credits.active);
    const pos = live ? { x: p.x, y: p.y + 0.9, z: p.z } : { x: this.camera.position.x, y: this.camera.position.y - (this.titleActive ? 20 : 1), z: this.camera.position.z };
    const info = w.realmNominal(pos.x, pos.y, pos.z);
    R.dimId = w.dim;
    if (R.id === -1) this.enterRealm(info, true);
    else if (info.id !== R.id) { R.cand = info.id; R.candT += dt; if (R.candT > (live ? 0.7 : 0.4)) this.enterRealm(info, false); }
    else R.candT = 0;
    R.t += dt; R.blend = PH.smooth(0, 3, R.t);
    R.pos = pos;
    if (live) this.markAtlas(pos.x, pos.z);
  },
  enterRealm(info, first) {
    const R = this.realmState; R.candT = 0; R.cand = -1;
    const prevLens = R.lens, changed = info.lens !== R.lens;
    R.prev = first ? info.lens : R.lens; R.lens = info.lens; R.id = info.id; R.name = info.name; R.deep = !!info.deep; R.t = first ? 99 : 0; R.blend = first ? 1 : 0;
    const L = LENSES[info.lens];
    if (!this.settings.unify && this.lens !== L) {
      this.lens = L;
      if (this.ui && this.ui.root) { this.ui.setSkin(L); if (!first) this.ui.skinWipe(); }
      if (this.audio) this.audio.setLens(L.id, first);
    }
    if (this.audio) this.audio.setRealm && this.audio.setRealm(info, first);
    const p = this.player, st = this.state;
    if (first || !this.playing || !p) return;
    if (!st.realmsSeen[info.id]) { st.realmsSeen[info.id] = { name: info.name, lens: info.lens, x: Math.round(p.x), z: Math.round(p.z), day: st.day + 1 }; this.emit('realm_new', { info }); }
    if (changed || !this.world.film) { if (this.progress) { this.progress.award('crossing'); if (info.deep) this.progress.award('neondeep'); const seen = new Set(Object.values(st.realmsSeen).map(r => r.lens)); if (seen.size >= 12) this.progress.award('realms12'); } }
    st.crossings = (st.crossings || 0) + 1;
    p.stats.lenses[L.id] = 1;
    if (this.ui && this.ui.realmCard && (info.id !== R.cardId || this.clock - R.cardT > 20)) { this.ui.realmCard(info, L); R.cardT = this.clock; R.cardId = info.id; }
    this.sound('lens_switch', null, { quiet: true });
    this.emit('realm', { info, lens: L.id, prev: LENSES[prevLens].id });
  },
  // ---- the atlas: 32-block tiles seen so far ----
  markAtlas(x, z) {
    const tx = Math.floor(x / 32), tz = Math.floor(z / 32), set = this.atlasSet, base = this.world.dim * 134217728; let add = 0;
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { if (dx * dx + dz * dz > 10) continue; const k = base + (tx + dx + 4096) * 8192 + (tz + dz + 4096); if (!set.has(k)) { set.add(k); add++; } }
    if (add) { this.atlasDirty = true; this.state.atlas = [...set]; }
  },
  atlasTile(tx, tz) {
    const key = tx * 100003 + tz; let t = this.atlasCache.get(key);
    if (!t) {
      const w = this.world, x = tx * 32 + 16, z = tz * 32 + 16, info = w.gen.realms.infoAt(x, 100, z), c = w.dim === 0 ? w.gen.column2D(x, z) : null;
      t = { lens: info.lens, id: info.id, name: info.name, h: c ? c.ih : 64, biome: c ? c.biome : -1 }; this.atlasCache.set(key, t);
    }
    return t;
  },
  setUnify(on) {
    this.settings.unify = !!on; this.saveSettings();
    if (on) { const id = this.settings.lens || 'classic'; this.switchLens(id, { style: 'instant', silent: true }); }
    else if (this.realmState) { const L = LENSES[this.realmState.lens]; this.lens = L; if (this.ui && this.ui.root) this.ui.setSkin(L); if (this.audio) this.audio.setLens(L.id, true); }
    this.toast(on ? 'The world is unified in one Lens' : 'The Realms wear their own Lenses', 'good');
  },
});
