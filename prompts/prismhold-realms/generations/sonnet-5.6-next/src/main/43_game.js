// ---------------------------------------------------------------------------------------------
// GAME: the simulation. Time, weather, the 20 Hz tick, block interaction and item use.
// Nothing here knows which Lens is active.
// ---------------------------------------------------------------------------------------------
class Weather {
  constructor(game) { this.game = game; this.reset(); }
  reset() { this.kind = 'clear'; this.timer = 20 * 60 * 6; this.level = 0; this.storm = 0; this.wetness = 0; this.snowCover = 0; this.flash = 0; this.bolts = []; this.locked = false; }
  set(kind, seconds) { this.kind = kind; this.timer = Math.round((seconds || 240) * 20); }
  tick() {
    const rng = this.game.rng;
    if (!this.locked && --this.timer <= 0) {
      if (this.kind === 'clear') this.set(rng() < 0.28 ? 'thunder' : 'rain', 90 + rng() * 150);
      else this.set('clear', 420 + rng() * 600);
    }
    const target = this.kind === 'clear' ? 0 : 1, storm = this.kind === 'thunder' ? 1 : 0;
    this.level += PH.clamp(target - this.level, -0.008, 0.008);
    this.storm += PH.clamp(storm - this.storm, -0.008, 0.008);
    const p = this.game.player, w = this.game.world;
    const precip = w && p ? PH.BIOMES[w.biomeAt(Math.floor(p.x), Math.floor(p.z))].precip : 1;
    this.wetness = PH.clamp(this.wetness + (this.level > 0.5 && precip === 1 ? 0.0022 : -0.0006), 0, 1);
    this.snowCover = PH.clamp(this.snowCover + (this.level > 0.5 && precip === 2 ? 0.0009 : precip === 2 ? -0.00004 : -0.001), 0, precip === 2 ? 0.85 : 0);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - 0.17);
    // lightning picks high or exposed ground near the player, and can start fires
    if (this.storm > 0.7 && w && w.dim === 0 && p && rng() < 0.006) {
      const x = Math.floor(p.x + (rng() - 0.5) * 110), z = Math.floor(p.z + (rng() - 0.5) * 110);
      this.strike(x, w.topY(x, z) + 1, z);
    }
    this.bolts = this.bolts.filter(b => this.game.state.ticks - b.t < 9);
  }
  strike(x, y, z) {
    const g = this.game, w = g.world;
    this.flash = 1;
    this.bolts.push({ x: x + 0.5, y, z: z + 0.5, t: g.state.ticks, seed: PH.hashI(7, x, y, z) });
    g.sound('thunder', { x, y, z });
    if (w.isLoaded(x, z)) {
      if (!w.id(x, y, z) && !g.rules.noFire) { const under = PH.BLOCKS[w.id(x, y - 1, z)]; if (under.flam > 0 || g.rng() < 0.35) w.set(x, y, z, PH.ID.fire); }
      for (const e of g.entities.near(x, y, z, 3.2)) { e.damage(7, null, 'lightning'); e.fireT = 80; }
      const p = g.player; if (p && Math.hypot(p.x - x, p.y - y, p.z - z) < 3) { p.damage(6, 'lightning'); p.fire = 60; }
    }
  }
  precipAt(x, z) { const w = this.game.world; if (w.dim !== 0) return 0; return PH.BIOMES[w.biomeAt(Math.floor(x), Math.floor(z))].precip; }
  raining(x, y, z) { return this.level > 0.4 && this.precipAt(x, z) === 1 && this.game.world.skyLight(Math.floor(x), Math.floor(y + 1), Math.floor(z)) >= 15; }
}

Object.assign(G, {
  TPS: 20,
  rules: { noFire: false, noSpawn: false, keepInventory: false },
  listeners: {},
  on(name, fn) { (this.listeners[name] || (this.listeners[name] = [])).push(fn); },
  emit(name, data) { const l = this.listeners[name]; if (l) for (const f of l) f(data || {}); },
  newState(seed, mode, difficulty) {
    return { seed: seed >>> 0, mode: mode || 'survival', difficulty: difficulty || 'normal', ticks: 0, time: 1400, dayTime: 0.058, day: 0, moonPhase: 0, rain: 0, storm: 0, snowfall: 0, wetness: 0, snowCover: 0, flash: 0, renderDist: 12, bossDark: 0, underwater: 0, waterClarity: 48, bosses: {}, flags: {}, dim: 0, spires: {}, sockets: {} };
  },
  isNight() { const t = this.state.dayTime; return this.world.dim !== 0 || (t > 0.54 && t < 0.97); },
  canSleep() { return this.isNight() || this.weather.storm > 0.6; },

  // ---- sounds, particles and messages (audio and effects modules listen) --------------------
  sound(name, pos, opts) { if (this.audio) this.audio.event(name, pos, opts); this.emit('sound', { name, pos, opts }); },
  blockSound(kind, v, x, y, z) { const B = PH.BLOCKS[v & 1023]; this.sound('block_' + kind, { x, y, z }, { family: B.snd }); },
  footstep(e, kind, strength) {
    const w = this.world;
    let id = w.id(Math.floor(e.x), Math.floor(e.y - 0.15), Math.floor(e.z));
    const here = w.id(Math.floor(e.x), Math.floor(e.y + 0.1), Math.floor(e.z));
    if (here && !PH.BLOCKS[here].solid) id = here;
    if (!id) return;
    this.sound(e.inWater ? 'step_water' : kind === 'land' ? 'land' : 'step', e, { family: PH.BLOCKS[id].snd, strength });
    if (kind === 'step' && e === this.player && this.fx) this.fx.footDust(e, id);
  },
  toast(text, kind) { if (this.ui) this.ui.toast(text, kind); this.emit('toast', { text, kind }); },
  splash(x, y, z) { this.sound('splash', { x, y, z }); if (this.fx) this.fx.splash(x, y, z); },
  impact(strength) { this.impactT = Math.max(this.impactT || 0, strength); this.impactTick = this.state.ticks; },
  shake(amount) { this.shakeAmt = Math.min(1.5, (this.shakeAmt || 0) + amount); },

  dropItem(stack, x, y, z) {
    if (!stack || !stack.n) return null;
    const e = this.entities.spawn('item', x, y, z, { stack: cloneStack(stack) });
    e.vx = (this.rng() - 0.5) * 2.2; e.vz = (this.rng() - 0.5) * 2.2; e.vy = 2.4 + this.rng();
    return e;
  },
  spillTile(tile, x, y, z) {
    if (tile.type === 'chest' || tile.type === 'hopper' || tile.type === 'dispenser') { this.ensureLoot(tile); for (const s of tile.inv) if (s) this.dropItem(s, x + 0.5, y + 0.5, z + 0.5); }
    if (tile.type === 'furnace' || tile.type === 'alchemy') for (const s of tile.inv) if (s) this.dropItem(s, x + 0.5, y + 0.5, z + 0.5);
  },
  // generated chests carry a loot table name until somebody opens them
  ensureLoot(tile) {
    if (tile.inv) return tile;
    tile.inv = new Array(27).fill(null);
    const d = tile.data || {};
    if (d.loot) LOOT.fill(tile.inv, d.loot, PH.hashI(this.state.seed, tile.x, tile.y, tile.z));
    if (d.items) d.items.forEach(([n, c], i) => { tile.inv[i] = mkStack(n, c); });
    delete tile.data;
    return tile;
  },
  containerAt(x, y, z, create) {
    const w = this.world, B = PH.BLOCKS[w.id(x, y, z)];
    let t = w.tile(x, y, z);
    if (B.interact === 'furnace' || B.interact === 'kiln') { if ((!t || t.type !== 'furnace') && create) { t = FURNACE.create(); w.setTile(x, y, z, t); } return t; }
    if (B.interact === 'alchemy') { if ((!t || t.type !== 'alchemy') && create) { t = ALCHEMY.create(); w.setTile(x, y, z, t); } return t; }
    if (B.interact === 'chest') {
      if (!t && create) { t = { type: B.name === 'hopper' ? 'hopper' : B.name === 'dispenser' ? 'dispenser' : 'chest', inv: new Array(B.name === 'hopper' ? 5 : B.name === 'dispenser' ? 9 : 27).fill(null) }; w.setTile(x, y, z, t); }
      if (t && !t.inv) this.ensureLoot(t);
      return t;
    }
    return t;
  },

  interactBlock(p, t, held) {
    const w = this.world, v = w.get(t.x, t.y, t.z), id = v & 1023, B = PH.BLOCKS[id], st = v >> 10;
    const at = { x: t.x + 0.5, y: t.y + 0.5, z: t.z + 0.5 };
    switch (B.interact) {
      case 'craft': this.ui && this.ui.open('crafting', {}); return true;
      case 'chest': { const tile = this.containerAt(t.x, t.y, t.z, true); this.sound(B.name === 'barrel' ? 'barrel_open' : 'chest_open', at); this.ui && this.ui.open('chest', { tile, name: B.label }); this.emit('open_chest', {}); return true; }
      case 'furnace': case 'kiln': { const tile = this.containerAt(t.x, t.y, t.z, true); this.ui && this.ui.open('furnace', { tile, kiln: B.interact === 'kiln' }); return true; }
      case 'alchemy': { const tile = this.containerAt(t.x, t.y, t.z, true); this.ui && this.ui.open('alchemy', { tile }); return true; }
      case 'anvil': this.ui && this.ui.open('anvil', {}); return true;
      case 'inscribe': this.ui && this.ui.open('inscribe', { seed: PH.hashI(this.state.seed, t.x, t.y, t.z) }); return true;
      case 'door': {
        const ns = st ^ 8;
        w.set(t.x, t.y, t.z, id | (ns << 10));
        if (B.orient === 'door') { const oy = (st & 16) ? t.y - 1 : t.y + 1; const o = w.get(t.x, oy, t.z); if ((o & 1023) === id) w.set(t.x, oy, t.z, id | (((o >> 10) & ~8 | (ns & 8)) << 10)); }
        this.sound((ns & 8) ? 'door_open' : 'door_close', at, { family: B.snd });
        return true;
      }
      case 'lever': w.set(t.x, t.y, t.z, id | ((st ^ 8) << 10)); this.sound('click', at); return true;
      case 'button': if (!(st & 8)) { w.set(t.x, t.y, t.z, id | ((st | 8) << 10)); this.mech.schedule(t.x, t.y, t.z, 20, 'button'); this.sound('click', at); } return true;
      case 'relay': { const delay = (((st >> 3) & 3) + 1) % 4; w.set(t.x, t.y, t.z, id | (((st & ~24) | (delay << 3)) << 10)); this.sound('click', at); this.toast('Relay delay: ' + (delay + 1) * 0.1 + ' s'); return true; }
      case 'note': { const pitch = (st + 1) % 25; w.set(t.x, t.y, t.z, id | (pitch << 10), { noUpdate: true }); this.mech.chime(t.x, t.y, t.z); return true; }
      case 'bed': return this.useBed(p, t.x, t.y, t.z);
      case 'sign': this.editSign(t.x, t.y, t.z); return true;
      case 'tablet': { const tile = w.tile(t.x, t.y, t.z); const text = (tile && tile.data && tile.data.text) || this.lore(t.x, t.y, t.z); this.ui && this.ui.open('tablet', { text, title: (tile && tile.data && tile.data.title) || 'Wayfarer Tablet' }); this.sound('rune', at); this.emit('read_tablet', {}); return true; }
      case 'composter': return this.useComposter(p, t, held);
      case 'hive': {
        const tile = w.tile(t.x, t.y, t.z) || { type: 'hive', honey: 0 };
        if (tile.honey >= 3 && held && held.name === 'glass_bottle') { p.give(mkStack('honey_bottle')); p.inv.take(p.sel, 1); tile.honey = 0; w.setTile(t.x, t.y, t.z, tile); this.sound('gulp', at); return true; }
        if (tile.honey >= 3 && held && held.name === 'shears') { this.dropItem(mkStack('honeycomb', 3), at.x, at.y + 0.6, at.z); p.wearSlot(p.sel); tile.honey = 0; w.setTile(t.x, t.y, t.z, tile); return true; }
        this.toast(tile.honey >= 3 ? 'The hive is dripping: use a bottle or shears' : 'The bees are still working'); return true;
      }
      case 'notice': this.villages && this.ui && this.ui.open('notice', { text: this.villages.notice(t.x, t.y, t.z) }); return true;
      case 'bell': this.sound('bell', at); this.villages && this.villages.ringBell(t.x, t.y, t.z); return true;
      case 'station': this.toast('A ' + B.label + ': the townsfolk know its secrets'); return false;
      case 'keg': if (held && (held.name === 'sparker' || held.name === 'torch')) { this.mech.prime(t.x, t.y, t.z); p.wearSlot(p.sel); return true; } return false;
      case 'socket': return this.useSocket ? this.useSocket(p, t, held) : false;
      case 'spire': return this.lightSpire ? this.lightSpire(p, t) : false;
      case 'prism': return this.usePrismLantern ? this.usePrismLantern(p, t) : false;
    }
    return false;
  },
  editSign(x, y, z) {
    const w = this.world;
    let t = w.tile(x, y, z);
    if (!t) { t = { type: 'sign', text: '' }; w.setTile(x, y, z, t); }
    if (this.ui) this.ui.open('sign', { tile: t });
  },
  lore(x, y, z) {
    const lines = [
      'Six lanterns once held back the dusk above the Pale Reach. When they guttered, the Sovereign came to drink what light was left.',
      'The Bramble Matriarch sleeps in the old growth of the Gloamwood. Her heart shows when she rears; strike it then.',
      'Deep under the stone a golem of basalt keeps a core that sings. Set it in a ring of basalt brick and the Cinder Gate will answer.',
      'Beneath the warm sea, in a drowned temple, something armoured guards a pearl that remembers every tide.',
      'When you hold the Heartwood, the Tidepearl and the Crown Ember, bind them to a compass. It will point to the Archive.',
      'The wise carry lenses. One world, they say, and many ways of seeing it.',
      'Embersteel is born where ember crystal meets iron. Only the Cinder Deep grows the crystal.',
      'The townsfolk pay in amber. Keep their hearth safe and their prices soften.'];
    return lines[PH.hashI(this.state.seed, x, y, z) % lines.length];
  },
  useBed(p, x, y, z) {
    if (this.world.dim !== 0) { this.toast('The bed bursts into flame here!', 'warn'); this.world.set(x, y, z, 0); this.mech.explode(x + 0.5, y + 0.5, z + 0.5, 3.2); return true; }
    p.spawn = { x: x + 0.5, y: y + 0.65, z: z + 0.5, dim: 0, bed: [x, y, z] };
    if (!this.canSleep()) { this.toast('Spawn point set. You can only sleep at night.'); return true; }
    if (this.entities.near(x, y, z, 9, e => e.def.hostile && !e.dead).length) { this.toast('Monsters are too close to rest', 'warn'); return true; }
    p.sleepingT = 1; p.teleport(x + 0.5, y + 0.6, z + 0.5);
    this.toast('Sleeping…'); this.emit('sleep', {});
    return true;
  },
  finishSleep() {
    const st = this.state;
    const left = (24000 - (st.time % 24000)) % 24000 || 24000;
    st.time += left + 200; this.weather.set('clear', 600); this.weather.level = 0; this.weather.storm = 0;
    this.player.sleepingT = 0;
    this.player.y += 0.2;
    this.mech.skip(Math.min(left, 12000));
    this.toast('Good morning', 'good');
    this.emit('wake', {});
  },
  useComposter(p, t, held) {
    const w = this.world;
    const tile = w.tile(t.x, t.y, t.z) || { type: 'composter', fill: 0 };
    const compostable = held && (/seeds|sapling|leaves|grass|fern|flower|berries|grain|carrot|potato|beet|apple|melon|pumpkin|mushroom|reeds|kelp|vine|moss|spoiled|rotten/.test(held.name) || PH.FLOWERS.some(f => f[0] === held.name));
    if (compostable && tile.fill < 7) {
      p.inv.take(p.sel, p.creative ? 0 : 1); this.sound('block_place', t, { family: 'grass' });
      if (this.rng() < 0.65) { tile.fill++; this.fx.sparkle(t.x + 0.5, t.y + 1, t.z + 0.5, [0.5, 0.9, 0.3]); }
      if (tile.fill >= 7) { tile.fill = 0; this.dropItem(mkStack('bone_meal', 1 + (this.rng() < 0.4 ? 1 : 0)), t.x + 0.5, t.y + 1.1, t.z + 0.5); this.sound('rune', t); this.emit('compost', {}); }
      w.setTile(t.x, t.y, t.z, tile);
      return true;
    }
    this.toast('Compost: ' + tile.fill + '/7 — add plants and scraps');
    return true;
  },

  // items that do something other than being placed or eaten
  useItem(p, s, d, t) {
    const w = this.world;
    const wear = (n = 1) => p.wearSlot(p.sel, n);
    const consume = () => { if (!p.creative) p.inv.take(p.sel, 1); };
    const tool = d.tool && d.tool.type;
    if (t) {
      const tv = w.get(t.x, t.y, t.z), tid = tv & 1023, TB = PH.BLOCKS[tid];
      if (tool === 'hoe' && (tid === PH.ID.grass_block || tid === PH.ID.dirt || tid === PH.ID.path || tid === PH.ID.coarse_dirt) && t.face !== 3 && !PH.T_SOLID[w.id(t.x, t.y + 1, t.z)]) {
        if (w.id(t.x, t.y + 1, t.z)) this.player.breakBlock(t.x, t.y + 1, t.z, {});
        w.set(t.x, t.y, t.z, tid === PH.ID.coarse_dirt ? PH.ID.dirt : PH.ID.farmland); this.blockSound('place', PH.ID.dirt, t.x, t.y, t.z); wear(); this.emit('till', {}); return true;
      }
      if (tool === 'shovel' && tid === PH.ID.grass_block && !w.id(t.x, t.y + 1, t.z)) { w.set(t.x, t.y, t.z, PH.ID.path); this.blockSound('place', PH.ID.gravel, t.x, t.y, t.z); wear(); return true; }
      if (tool === 'axe' && /_log$/.test(TB.name)) { return false; }
      if (d.use === 'fertilise') { if (this.mech.fertilise(t.x, t.y, t.z)) { consume(); this.fx.sparkle(t.x + 0.5, t.y + 0.8, t.z + 0.5, [0.6, 1, 0.4]); return true; } return false; }
      if (d.dye && /_wool$/.test(TB.name)) { w.set(t.x, t.y, t.z, PH.ID[d.dye + '_wool']); consume(); return true; }
      if (d.use === 'ignite') {
        if (tid === PH.ID.powder_keg) { this.mech.prime(t.x, t.y, t.z); wear(); return true; }
        if ((tid === PH.ID.gate_frame || tid === PH.ID.basalt_bricks || tid === PH.ID.keystone) && this.tryOpenGate && this.tryOpenGate(t)) { wear(); return true; }
        const D = PH.DIRS[t.face], x = t.x + D[0], y = t.y + D[1], z = t.z + D[2];
        if (!w.id(x, y, z) && (PH.T_SOLID[w.id(x, y - 1, z)] || this.mech.flammableAround(x, y, z))) { w.set(x, y, z, PH.ID.fire); this.sound('ignite', { x, y, z }); wear(); return true; }
        return false;
      }
      if (d.use === 'cart') { if (tid === PH.ID.rail || tid === PH.ID.powered_rail) { this.entities.spawn('minecart', t.x + 0.5, t.y + 0.05, t.z + 0.5, { chest: d.cart === 'chest' }); consume(); this.sound('block_place', t, { family: 'metal' }); return true; } this.toast('Carts go on rails'); return false; }
    }
    if (d.use === 'bucket' || d.use === 'fill') {
      const [ex, ey, ez] = p.eyePos(), dir = p.lookDir();
      const hit = PHYS.raycast(w, ex, ey, ez, dir[0], dir[1], dir[2], 5, { fluids: true });
      if (hit) {
        const id = hit.v & 1023;
        if (d.use === 'fill' && id === PH.ID.water) { consume(); p.give(mkStack('water_bottle')); this.sound('fill', hit); return true; }
        if (d.use === 'bucket' && (id === PH.ID.water || id === PH.ID.lava) && (hit.v >> 10) === 0) { w.set(hit.x, hit.y, hit.z, 0); if (!p.creative) { p.inv.take(p.sel, 1); p.give(mkStack(id === PH.ID.water ? 'water_bucket' : 'lava_bucket')); } this.sound(id === PH.ID.water ? 'fill' : 'fill_lava', hit); return true; }
      }
      return false;
    }
    if (d.use === 'pour' && t) {
      const tid = w.id(t.x, t.y, t.z), D = PH.DIRS[t.face], rep = PH.BLOCKS[tid].repl && tid !== PH.ID.water && tid !== PH.ID.lava;
      const x = rep ? t.x : t.x + D[0], y = rep ? t.y : t.y + D[1], z = rep ? t.z : t.z + D[2];
      const cur = w.id(x, y, z);
      if (cur && !PH.BLOCKS[cur].repl) return false;
      if (d.fluid === 'water' && w.dim === 1) { this.sound('fizz', { x, y, z }); this.fx.steam(x + 0.5, y + 0.5, z + 0.5); }
      else w.set(x, y, z, PH.ID[d.fluid]);
      if (!p.creative) p.inv.set(p.sel, mkStack('bucket'));
      this.sound(d.fluid === 'water' ? 'pour' : 'pour_lava', { x, y, z });
      return true;
    }
    if (d.use === 'boat') {
      const [ex, ey, ez] = p.eyePos(), dir = p.lookDir();
      const hit = PHYS.raycast(w, ex, ey, ez, dir[0], dir[1], dir[2], 6, { fluids: true });
      if (hit) { this.entities.spawn('boat', hit.point[0], hit.y + 1.02, hit.point[2], { wood: d.wood, yaw: p.yaw + Math.PI }); consume(); this.sound('splash', hit); return true; }
      return false;
    }
    if (d.use === 'throw') { p.shoot(s.name === 'egg' ? 'egg' : 'snowball', 20, 0.5, {}); consume(); return true; }
    if (d.use === 'fish') {
      if (p.bobber && !p.bobber.removed) { p.bobber.reel(p); p.bobber = null; wear(); return true; }
      const [ex, ey, ez] = p.eyePos(), dir = p.lookDir();
      const e = this.entities.spawn('bobber', ex + dir[0] * 0.6, ey - 0.2, ez + dir[2] * 0.6, {});
      e.vx = dir[0] * 14; e.vy = dir[1] * 14 + 2.5; e.vz = dir[2] * 14; e.owner = p; p.bobber = e; this.sound('cast', p); return true;
    }
    if (d.use === 'horn') { if (this.useHorn) this.useHorn(p); return true; }
    if (d.use === 'makemap') { const m = mkStack('filled_map', 1, { data: { cx: Math.floor(p.x), cz: Math.floor(p.z), dim: this.world.dim } }); consume(); p.give(m); this.sound('paper', p); this.emit('make_map', {}); return true; }
    if (d.use === 'map') { this.ui && this.ui.open('map', { data: s.data || { cx: Math.floor(p.x), cz: Math.floor(p.z), dim: this.world.dim } }); return true; }
    if (d.use === 'write') { this.ui && this.ui.open('book', { stack: s }); return true; }
    if (d.use === 'compass') { const sp = p.spawn || this.worldSpawn; const ang = Math.atan2(sp.x - p.x, sp.z - p.z); this.toast('Home lies ' + this.bearing(ang) + ', ' + Math.round(Math.hypot(sp.x - p.x, sp.z - p.z)) + ' m'); return true; }
    if (d.use === 'clock') { const mins = Math.floor((this.state.dayTime * 24 + 6) % 24 * 60); this.toast('Day ' + (this.state.day + 1) + ', ' + String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0')); return true; }
    if (d.use === 'archive') { const a = this.world.dim === 0 && this.world.gen.locate && this.world.gen.locate('structure', 'sunken_archive', p.x, p.z); if (a) this.toast('The needle leans ' + this.bearing(Math.atan2(a.x - p.x, a.z - p.z)) + ': the Sunken Archive, ' + Math.round(Math.hypot(a.x - p.x, a.z - p.z)) + ' m', 'good'); else this.toast('The needle spins uselessly here'); return true; }
    return false;
  },
  bearing(a) { const names = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west']; return names[(Math.round(a / (Math.PI / 4)) + 8) % 8]; },

  respawnAt(spawn) {
    const sp = spawn || this.worldSpawn;
    const go = () => {
      let x = sp.x, y = sp.y, z = sp.z;
      if (spawn && spawn.bed) { const [bx, by, bz] = spawn.bed; if (this.world.id(bx, by, bz) !== PH.ID.bed) { this.player.spawn = null; this.toast('Your bed is gone', 'warn'); x = this.worldSpawn.x; y = this.worldSpawn.y; z = this.worldSpawn.z; } }
      for (let k = 0; k < 40 && PHYS.overlaps(this.world, x, y, z, 0.3, 1.8); k++) y += 1;
      this.player.teleport(x, y, z);
    };
    const dim = (sp.dim === undefined ? 0 : sp.dim);
    if (this.world.dim !== dim) this.travel(dim, { x: sp.x, y: sp.y, z: sp.z, instant: true }).then(go); else go();
  },

  // one 50 ms step of the whole simulation
  tick() {
    const st = this.state, p = this.player;
    st.ticks++;
    if (!st.timeLocked) st.time++;
    const t = ((st.time % 24000) + 24000) % 24000;
    st.dayTime = t / 24000;
    st.day = Math.floor(st.time / 24000); st.moonPhase = st.day % 8;
    this.weather.tick();
    st.rain = this.weather.level; st.storm = this.weather.storm; st.wetness = this.weather.wetness; st.snowCover = this.weather.snowCover; st.flash = this.weather.flash;
    st.snowfall = p && this.weather.precipAt(p.x, p.z) === 2 ? this.weather.level : 0;
    if (p) {
      if (p.sleepingT > 0) { p.sleepingT++; if (p.sleepingT > 60) this.finishSleep(); }
      p.tick();
    }
    for (const c of [this.world.takeSpawns()]) for (const e of c) this.spawnGenerated(e);
    this.entities.tick(p);
    this.mech.tick();
    if (this.villages) this.villages.tick();
    if (this.spawner) this.spawner.tick();
    if (this.bosses) this.bosses.tick();
    if (this.progress) this.progress.tick();
    if (this.fx) this.fx.tick();
    if (this.impactT > 0 && this.state.ticks - this.impactTick > 2) this.impactT = 0;
  },
  spawnGenerated(rec) {
    if (rec.type === 'villager' || rec.type === 'village') { if (this.villages) this.villages.spawnRecord(rec); return; }
    if (rec.type === 'boss_marker' || rec.type === 'archive_marker') { if (this.bosses) this.bosses.marker(rec); return; }
    if (!SPECIES[rec.type]) return;
    if (rec.data && rec.data.boss && this.state.bosses[rec.type]) return;
    this.entities.spawn(rec.type, rec.x, rec.y, rec.z, Object.assign({ persistent: true }, rec.data));
  },
});
