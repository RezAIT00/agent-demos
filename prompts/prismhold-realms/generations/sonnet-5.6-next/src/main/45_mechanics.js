// ---------------------------------------------------------------------------------------------
// MECHANICS: block updates, fluids, gravity, support, fire, explosions, growth and weathering,
// rails, and Sparkdust engineering (signal 0..15, logic parts, pistons, hoppers, dispensers).
// ---------------------------------------------------------------------------------------------
const SOILS = () => [PH.ID.grass_block, PH.ID.dirt, PH.ID.coarse_dirt, PH.ID.podzol, PH.ID.moss_block, PH.ID.farmland, PH.ID.mud, PH.ID.snowy_grass, PH.ID.ash_moss, PH.ID.pale_moss];
const HDIRS = [0, 1, 4, 5];
const CROP_BLOCKS = () => [PH.ID.grain_crop, PH.ID.carrot_crop, PH.ID.potato_crop, PH.ID.beet_crop];

class Mechanics {
  constructor(game) {
    this.game = game;
    this.queue = new Map(); this.pending = new Set(); this.soil = null;
    this.sparkDirty = new Map(); this.updating = 0; this.deferred = [];
    this.pockets = []; this.rushes = [];
  }
  get world() { return this.game.world; }
  reset() { this.queue.clear(); this.pending.clear(); this.sparkDirty.clear(); this.deferred.length = 0; this.pockets.length = 0; this.rushes.length = 0; }
  attach(world) { world.listeners.block = (x, y, z, old, v, opts) => this.changed(x, y, z, old, v, opts); }
  schedule(x, y, z, delay, kind) {
    const key = kind + ':' + x + ',' + y + ',' + z;
    if (this.pending.has(key)) return;
    this.pending.add(key);
    const at = this.game.state.ticks + Math.max(1, delay);
    let l = this.queue.get(at); if (!l) this.queue.set(at, l = []);
    l.push({ x, y, z, kind, key, dim: this.world.dim });
  }
  // a block changed: wake its neighbours
  changed(x, y, z, old, v) {
    if (this.updating > 6) { this.deferred.push([x, y, z]); return; }
    this.updating++;
    this.notify(x, y, z);
    for (let d = 0; d < 6; d++) { const D = PH.DIRS[d]; this.notify(x + D[0], y + D[1], z + D[2]); }
    this.updating--;
    const a = old & 1023, b = v & 1023;
    if (this.isSpark(a) || this.isSpark(b)) this.markSpark(x, y, z);
    else if (PH.T_OPAQUE[a] !== PH.T_OPAQUE[b] || a === 0 || b === 0) this.sparkNear(x, y, z);
  }
  notify(x, y, z) {
    const w = this.world, v = w.get(x, y, z);
    if (!v) return;
    const id = v & 1023, B = PH.BLOCKS[id];
    if (id === PH.ID.water || id === PH.ID.lava) { this.schedule(x, y, z, id === PH.ID.water ? 5 : (w.dim === 1 ? 10 : 26), 'fluid'); return; }
    if (PH.T_FLUID[id] === 1) this.schedule(x, y, z, 5, 'fluid');
    if (B.grav) { const bl = w.id(x, y - 1, z); if (!bl || PH.BLOCKS[bl].repl || PH.BLOCKS[bl].r === PH.R.LIQUID) this.schedule(x, y, z, 2, 'fall'); }
    if (B.support || B.r === PH.R.WALL || B.orient === 'door') { if (!this.canStay(w, x, y, z, v)) this.schedule(x, y, z, 1, 'pop'); }
    if (id === PH.ID.rail || id === PH.ID.powered_rail) this.schedule(x, y, z, 1, 'rail');
    if (id === PH.ID.fire || id === PH.ID.pale_fire) this.schedule(x, y, z, 12 + this.game.rng.int(18), 'fire');
  }
  canStay(w, x, y, z, v) {
    const id = v & 1023, B = PH.BLOCKS[id], st = v >> 10;
    const below = w.get(x, y - 1, z), bid = below & 1023, BB = PH.BLOCKS[bid];
    if (!w.isLoaded(x, z)) return true;
    const soil = this.soil || (this.soil = new Set(SOILS()));
    const solidTop = PH.T_OPAQUE[bid] || bid === PH.ID.farmland || bid === PH.ID.path || bid === PH.ID.glass || (BB.orient === 'slab' && (below >> 10) & 1) || (BB.orient === 'stairs' && (below >> 10) & 8) || bid === PH.ID.hopper || BB.snd === 'leaves' && B.name === 'snow_layer';
    if (B.r === PH.R.WALL) { const D = PH.DIRS[st & 7]; const n = w.id(x + D[0], y, z + D[2]); return !!PH.T_OPAQUE[n] || (id === PH.ID.vine && (PH.BLOCKS[n].snd === 'leaves' || w.id(x, y + 1, z) === PH.ID.vine)) || (id === PH.ID.ladder && PH.T_SOLID[n]); }
    if (B.orient === 'door') { return (st & 16) ? bid === id : (solidTop || bid === id); }
    switch (B.support) {
      case 'soil': return soil.has(bid) || (id === PH.ID.berry_bush && bid === PH.ID.snow_block);
      case 'solid': return !!solidTop;
      case 'sandy': return bid === PH.ID.sand || bid === PH.ID.red_sand || bid === PH.ID.dirt || bid === PH.ID.coarse_dirt || bid === PH.ID.ash_block || bid === id || /terracotta/.test(BB.name) || soil.has(bid);
      case 'water': { const self = w.get(x, y, z), above = w.id(x, y + 1, z); return (bid === id || !!PH.T_SOLID[bid]) && (above === PH.ID.water || PH.T_FLUID[above] === 1 || (self & 1023) === PH.ID.water || (self & 1023) === id); }
      case 'onwater': return bid === PH.ID.water;
      case 'farm': return bid === PH.ID.farmland;
      case 'ceiling': { const a = w.id(x, y + 1, z); return !!PH.T_OPAQUE[a] || a === id || (id === PH.ID.dripstone_spike); }
      case 'reed': {
        if (bid === id) return true;
        if (!soil.has(bid) && bid !== PH.ID.sand) return false;
        for (const d of HDIRS) { const D = PH.DIRS[d]; if (w.id(x + D[0], y - 1, z + D[2]) === PH.ID.water) return true; }
        return false;
      }
      case 'bamboo': return bid === id || soil.has(bid) || bid === PH.ID.sand || bid === PH.ID.gravel;
      case 'torch': { const a = st & 7; if (a === 2) return !!solidTop || PH.isFence(bid); const D = PH.DIRS[a]; return !!PH.T_OPAQUE[w.id(x + D[0], y + D[1], z + D[2])]; }
      default: return true;
    }
  }

  // ---- the tick ------------------------------------------------------------------------------
  tick() {
    const now = this.game.state.ticks;
    const list = this.queue.get(now);
    if (list) {
      this.queue.delete(now);
      let budget = 900;
      for (const t of list) {
        this.pending.delete(t.key);
        if (t.dim !== this.world.dim) continue;
        if (budget-- <= 0) { this.schedule(t.x, t.y, t.z, 1, t.kind); continue; }
        this.run(t.x, t.y, t.z, t.kind);
      }
    }
    if (this.deferred.length) { const d = this.deferred.splice(0, 400); for (const [x, y, z] of d) { this.notify(x, y, z); for (let k = 0; k < 6; k++) { const D = PH.DIRS[k]; this.notify(x + D[0], y + D[1], z + D[2]); } } }
    this.flushSpark();
    this.randomTicks();
    this.tickTiles();
    this.rushes = this.rushes.filter(r => r.until > now);
    this.pockets = this.pockets.filter(r => r.until > now);
  }
  run(x, y, z, kind) {
    const w = this.world, v = w.get(x, y, z), id = v & 1023, st = v >> 10, B = PH.BLOCKS[id];
    if (!w.isLoaded(x, z)) return;
    switch (kind) {
      case 'fluid': this.flow(x, y, z); break;
      case 'fall': if (B.grav) { const bl = w.id(x, y - 1, z); if (!bl || PH.BLOCKS[bl].repl || PH.BLOCKS[bl].r === PH.R.LIQUID) { w.set(x, y, z, 0); this.game.entities.spawn('falling', x + 0.5, y, z + 0.5, { block: v }); } } break;
      case 'pop': if (id && !this.canStay(w, x, y, z, v)) { const keep = PH.T_FLUID[id] === 1 && w.id(x, y + 1, z) === PH.ID.water ? PH.ID.water : 0; for (const [name, n] of blockDrops(v, null, this.game.rng)) this.game.dropItem(mkStack(name, n), x + 0.5, y + 0.3, z + 0.5); this.game.fx.blockBreak(v, x, y, z); const tile = w.tile(x, y, z); if (tile) this.game.spillTile(tile, x, y, z); w.set(x, y, z, keep); } break;
      case 'rail': if (id === PH.ID.rail || id === PH.ID.powered_rail) this.shapeRail(x, y, z); break;
      case 'fire': if (id === PH.ID.fire || id === PH.ID.pale_fire) this.burn(x, y, z); break;
      case 'button': if (id === PH.ID.stone_button && (st & 8)) { w.set(x, y, z, id | ((st & ~8) << 10)); this.game.sound('click', { x, y, z }); } break;
      case 'plate': if (id === PH.ID.pressure_plate) this.checkPlate(x, y, z); break;
      case 'torch': if (id === PH.ID.spark_torch) { const should = this.torchShouldBeOff(x, y, z, v) ? 8 : 0; if ((st & 8) !== should) w.set(x, y, z, id | (((st & ~8) | should) << 10)); } break;
      case 'relay': if (id === PH.ID.relay) { const on = this.relayInput(x, y, z, v) ? 32 : 0; if ((st & 32) !== on) w.set(x, y, z, id | (((st & ~32) | on) << 10)); } break;
      case 'piston': if (id === PH.ID.piston || id === PH.ID.sticky_piston) this.updatePiston(x, y, z); break;
      case 'daylight': if (id === PH.ID.daylight_sensor) this.markSpark(x, y, z); break;
    }
  }

  // ---- fluids with levels, sources and the source-making rule --------------------------------
  replaceableBy(v, fluid) {
    const id = v & 1023;
    if (!id) return true;
    const B = PH.BLOCKS[id];
    if (id === PH.ID.water || id === PH.ID.lava) return false;
    if (PH.T_FLUID[id] === 1) return false;
    return B.repl || B.r === PH.R.CROSS || B.r === PH.R.CROP || B.r === PH.R.FLAT || B.r === PH.R.FIRE || id === PH.ID.torch || id === PH.ID.spark_torch;
  }
  flow(x, y, z) {
    const w = this.world, v = w.get(x, y, z), id = v & 1023;
    const isWaterPlant = PH.T_FLUID[id] === 1;
    if (id !== PH.ID.water && id !== PH.ID.lava && !isWaterPlant) return;
    const fluid = isWaterPlant ? PH.ID.water : id, water = fluid === PH.ID.water;
    let st = isWaterPlant ? 0 : v >> 10;
    const maxL = water ? 7 : (w.dim === 1 ? 7 : 3);
    // lava hardens when water touches it
    if (!water) {
      for (let d = 0; d < 6; d++) { if (d === 3) continue; const D = PH.DIRS[d], n = w.id(x + D[0], y + D[1], z + D[2]); if (n === PH.ID.water || PH.T_FLUID[n] === 1) { w.set(x, y, z, st === 0 ? PH.ID.glassrock : PH.ID.cobblestone); this.game.sound('fizz', { x, y, z }); this.game.fx.steam(x + 0.5, y + 1, z + 0.5); return; } if (n === PH.ID.blue_ice) { w.set(x, y, z, PH.ID.basalt); this.game.sound('fizz', { x, y, z }); return; } }
      if (w.id(x, y - 1, z) === PH.ID.water) { w.set(x, y - 1, z, PH.ID.stone); this.game.sound('fizz', { x, y, z }); this.game.fx.steam(x + 0.5, y, z + 0.5); return; }
    }
    // re-evaluate a flowing cell from its feeders
    if (st !== 0) {
      let level = 99, sources = 0, falling = false;
      const above = w.get(x, y + 1, z);
      if ((above & 1023) === fluid || (water && PH.T_FLUID[above & 1023] === 1)) falling = true;
      for (const d of HDIRS) {
        const D = PH.DIRS[d], n = w.get(x + D[0], y, z + D[2]), nid = n & 1023;
        if (nid !== fluid && !(water && PH.T_FLUID[nid] === 1)) continue;
        const ns = PH.T_FLUID[nid] === 1 ? 0 : n >> 10;
        if (ns === 0) { sources++; level = Math.min(level, 1); }
        else level = Math.min(level, (ns & 16 ? 0 : ns & 15) + 1);
      }
      const bl = w.get(x, y - 1, z), blid = bl & 1023;
      let next;
      if (water && sources >= 2 && (PH.T_SOLID[blid] || (blid === PH.ID.water && (bl >> 10) === 0))) next = 0;
      else if (falling) next = 16;
      else next = level <= maxL ? level : -1;
      if (next !== st) {
        if (next < 0) { w.set(x, y, z, 0); return; }
        w.set(x, y, z, fluid | (next << 10)); st = next;
      }
    }
    // spread: straight down first, otherwise sideways toward the nearest drop
    const below = w.get(x, y - 1, z), bid = below & 1023;
    if (y > -64 && this.replaceableBy(below, fluid)) { this.wash(x, y - 1, z); w.set(x, y - 1, z, fluid | (16 << 10)); return; }
    if (bid === fluid && (below >> 10) !== 0) { if (st !== 0) return; }
    if (!water && bid === PH.ID.water) return;
    const level = (st & 16) ? 0 : st & 15;
    if (level >= maxL) return;
    if (st !== 0 && bid === fluid) return;
    const options = [];
    let bestDrop = 99;
    for (const d of HDIRS) {
      const D = PH.DIRS[d], nx = x + D[0], nz = z + D[2], n = w.get(nx, y, nz), nid = n & 1023;
      const same = nid === fluid && (n >> 10) !== 0 && !((n >> 10) & 16) && ((n >> 10) & 15) > level + 1;
      if (!same && !this.replaceableBy(n, fluid)) { if (!water && nid === PH.ID.water) options.push([nx, nz, 0]); continue; }
      const drop = this.dropDistance(nx, y, nz, d ^ 1, 4, fluid);
      options.push([nx, nz, drop]); bestDrop = Math.min(bestDrop, drop);
    }
    for (const [nx, nz, drop] of options) {
      if (bestDrop < 99 && drop > bestDrop) continue;
      if (w.id(nx, y, nz) === PH.ID.water && !water) { w.set(nx, y, nz, PH.ID.cobblestone); this.game.sound('fizz', { x: nx, y, z: nz }); continue; }
      this.wash(nx, y, nz); w.set(nx, y, nz, fluid | ((level + 1) << 10));
    }
  }
  dropDistance(x, y, z, from, depth, fluid) {
    const w = this.world;
    const open = (a, b, c) => this.replaceableBy(w.get(a, b, c), fluid) || w.id(a, b, c) === fluid;
    if (open(x, y - 1, z)) return 0;
    let frontier = [[x, z, from]];
    for (let k = 1; k <= depth; k++) {
      const next = [];
      for (const [a, b, f] of frontier) for (const d of HDIRS) { if (d === f) continue; const D = PH.DIRS[d], nx = a + D[0], nz = b + D[2]; if (!open(nx, y, nz)) continue; if (open(nx, y - 1, nz)) return k; next.push([nx, nz, d ^ 1]); }
      frontier = next; if (frontier.length > 24) frontier.length = 24;
    }
    return 99;
  }
  wash(x, y, z) { const v = this.world.get(x, y, z); if (v && PH.BLOCKS[v & 1023].r !== PH.R.FIRE) for (const [name, n] of blockDrops(v, null, this.game.rng)) this.game.dropItem(mkStack(name, n), x + 0.5, y + 0.4, z + 0.5); }
  rush(x, y, z) { for (const r of this.rushes) if (Math.hypot(x - r.x, y - r.y, z - r.z) < r.r) return [(r.x2 - x) * 0.16, (r.z2 - z) * 0.16, (r.y2 - y) * 0.1]; return null; }
  airPocket(x, y, z) { for (const p of this.pockets) if (Math.hypot(x - p.x, y - p.y, z - p.z) < p.r) return true; return false; }

  // ---- fire -------------------------------------------------------------------------------------
  flammableAround(x, y, z) { for (let d = 0; d < 6; d++) { const D = PH.DIRS[d]; if (PH.BLOCKS[this.world.id(x + D[0], y + D[1], z + D[2])].flam > 0) return true; } return false; }
  burn(x, y, z) {
    const w = this.world, v = w.get(x, y, z), id = v & 1023, age = v >> 10, rng = this.game.rng;
    const under = w.id(x, y - 1, z), eternal = under === PH.ID.cinder_rock || under === PH.ID.magma_rock || under === PH.ID.pale_stone || id === PH.ID.pale_fire;
    const fuel = this.flammableAround(x, y, z);
    if (!eternal && this.game.weather.raining(x, y, z) && rng() < 0.6) { w.set(x, y, z, 0); this.game.sound('fizz', { x, y, z }); return; }
    if (!eternal && ((!fuel && (!PH.T_SOLID[under] || age > 3)) || age >= 15)) { w.set(x, y, z, 0); return; }
    if (!this.game.rules.noFire && fuel) {
      for (let d = 0; d < 6; d++) {
        const D = PH.DIRS[d], nx = x + D[0], ny = y + D[1], nz = z + D[2], n = w.id(nx, ny, nz), B = PH.BLOCKS[n];
        if (B.flam > 0 && rng() < B.flam * 0.2) {
          if (n === PH.ID.powder_keg) { this.prime(nx, ny, nz); continue; }
          w.set(nx, ny, nz, rng() < 0.55 && age < 10 ? PH.ID.fire | (Math.min(15, age + 1) << 10) : 0);
          this.game.fx.smoke(nx + 0.5, ny + 0.5, nz + 0.5, 3);
        }
      }
      // leap to nearby open cells beside fuel
      for (let k = 0; k < 3; k++) { const nx = x + rng.int(3) - 1, ny = y + rng.int(3) - 1, nz = z + rng.int(3) - 1; if (!w.id(nx, ny, nz) && this.flammableAround(nx, ny, nz) && rng() < 0.18) w.set(nx, ny, nz, PH.ID.fire | (Math.min(15, age + 2) << 10)); }
    }
    if (!eternal) w.set(x, y, z, id | (Math.min(15, age + 1) << 10), { noUpdate: true });
    this.schedule(x, y, z, 14 + rng.int(20), 'fire');
  }

  // ---- explosions ----------------------------------------------------------------------------------
  prime(x, y, z, fuse) { const w = this.world; if (w.id(x, y, z) !== PH.ID.powder_keg) return; w.set(x, y, z, 0); const e = this.game.entities.spawn('keg', x + 0.5, y, z + 0.5, { fuse: fuse || 60 }); e.vy = 3; this.game.sound('fuse', e); }
  explode(cx, cy, cz, power, opts = {}) {
    const w = this.world, rng = this.game.rng;
    const r = Math.ceil(power);
    if (!opts.noBlocks) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const d = Math.hypot(dx, dy, dz);
      if (d > power) continue;
      const x = Math.floor(cx + dx), y = Math.floor(cy + dy), z = Math.floor(cz + dz), v = w.get(x, y, z), id = v & 1023;
      if (!id || id === PH.ID.water || id === PH.ID.lava) continue;
      const B = PH.BLOCKS[id];
      if (B.h < 0 || id === PH.ID.glassrock || id === PH.ID.gate_frame || id === PH.ID.keystone || id === PH.ID.spire_core || id === PH.ID.lore_tablet) continue;
      if (d > power * (1 - Math.min(0.55, B.h * 0.09)) - rng() * 0.8) continue;
      if (id === PH.ID.powder_keg) { this.prime(x, y, z, 6 + rng.int(14)); continue; }
      const tile = w.tile(x, y, z); if (tile) this.game.spillTile(tile, x, y, z);
      if (rng() < 0.3) for (const [name, n] of blockDrops(v, ITEMS.iron_pickaxe, rng)) this.game.dropItem(mkStack(name, n), x + 0.5, y + 0.5, z + 0.5);
      if (rng() < 0.12) this.game.fx.debris(v, x + 0.5, y + 0.5, z + 0.5, (x + 0.5 - cx) * 3, 5 + rng() * 5, (z + 0.5 - cz) * 3);
      w.set(x, y, z, 0);
    }
    const hurt = (e, isPlayer) => {
      const d = Math.hypot(e.x - cx, e.y + 0.8 - cy, e.z - cz), reach = power * 2.1;
      if (d > reach) return;
      const k = 1 - d / reach, dmg = Math.floor(k * k * power * 7 + k * 3);
      if (isPlayer) e.damage(dmg, 'explosion', { x: cx, y: cy, z: cz }); else if (e !== opts.owner) e.damage(dmg, { x: cx, y: cy, z: cz }, 'explosion');
      const l = Math.hypot(e.x - cx, e.z - cz) || 1; e.vx += (e.x - cx) / l * k * 11; e.vz += (e.z - cz) / l * k * 11; e.vy += k * 8;
    };
    for (const e of this.game.entities.near(cx, cy, cz, power * 2.2)) { if (e.type === 'item') { if (Math.hypot(e.x - cx, e.z - cz) < power * 0.8) e.removed = true; continue; } hurt(e, false); }
    if (this.game.player) hurt(this.game.player, true);
    this.game.fx.explosion(cx, cy, cz, power);
    this.game.sound('explode', { x: cx, y: cy, z: cz }, { power });
    const p = this.game.player; if (p) this.game.shake(Math.max(0, 1.2 - Math.hypot(p.x - cx, p.z - cz) / 30));
  }

  // ---- growth and weathering -------------------------------------------------------------------------
  lightAt(x, y, z) { const w = this.world, l = w.getLightPacked(x, y, z); return Math.max(((l >> 12) & 15) * (w.dim === 0 ? Math.max(0.25, this.game.state.dayTime < 0.52 ? 1 : 0.25) : 0.5), (l >> 8) & 15, (l >> 4) & 15, l & 15); }
  randomTicks() {
    const w = this.world, p = this.game.player;
    if (!p || w.film) return;
    const rng = this.game.rng, pcx = Math.floor(p.x) >> 4, pcz = Math.floor(p.z) >> 4, psec = (Math.floor(p.y) + 64) >> 4;
    const R = 5;
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      const c = w.chunk(pcx + dx, pcz + dz); if (!c || !c.blocks) continue;
      for (let s = Math.max(0, psec - 2); s <= Math.min(19, psec + 2); s++) for (let k = 0; k < 3; k++) {
        const i = (s << 12) | rng.int(4096), v = c.blocks[i];
        if (v) this.randomTick(c.cx * 16 + (i & 15), (i >> 8) - 64, c.cz * 16 + ((i >> 4) & 15), v);
      }
    }
    // precipitation settles on exposed ground
    if (this.game.weather.level > 0.5 && w.dim === 0) for (let k = 0; k < 6; k++) {
      const x = Math.floor(p.x) + rng.int(96) - 48, z = Math.floor(p.z) + rng.int(96) - 48;
      if (this.game.weather.precipAt(x, z) !== 2) continue;
      const y = w.topY(x, z), id = w.id(x, y, z);
      if (id === PH.ID.water && (w.get(x, y, z) >> 10) === 0 && this.lightAt(x, y + 1, z) < 12) { if (rng() < 0.35) w.set(x, y, z, PH.ID.ice); }
      else if (id === PH.ID.snow_layer) { const v = w.get(x, y, z), n = (v >> 10) & 7; if (n < 3 && rng() < 0.25) w.set(x, y, z, id | ((n + 1) << 10)); }
      else if ((PH.T_OPAQUE[id] || PH.BLOCKS[id].snd === 'leaves') && !w.id(x, y + 1, z) && this.lightAt(x, y + 1, z) < 14) w.set(x, y + 1, z, PH.ID.snow_layer);
    }
  }
  randomTick(x, y, z, v) {
    const w = this.world, rng = this.game.rng, id = v & 1023, st = v >> 10, B = PH.BLOCKS[id];
    if (id === PH.ID.grain_crop || id === PH.ID.carrot_crop || id === PH.ID.potato_crop || id === PH.ID.beet_crop) {
      if ((st & 7) < 7 && this.lightAt(x, y, z) >= 9) { const wet = (w.get(x, y - 1, z) >> 10) & 1; if (rng() < (wet ? 0.62 : 0.26)) w.set(x, y, z, id | ((st + 1) << 10)); }
    } else if (id === PH.ID.pumpkin_stem || id === PH.ID.melon_stem) {
      if (this.lightAt(x, y, z) < 9) return;
      if ((st & 7) < 7) { if (rng() < 0.5) w.set(x, y, z, id | ((st + 1) << 10)); }
      else if (rng() < 0.25) { const D = PH.DIRS[HDIRS[rng.int(4)]], nx = x + D[0], nz = z + D[2]; if (!w.id(nx, y, nz) && this.soilSet().has(w.id(nx, y - 1, nz))) w.set(nx, y, nz, id === PH.ID.pumpkin_stem ? PH.ID.pumpkin : PH.ID.melon); }
    } else if (id === PH.ID.berry_bush) { if ((st & 7) < 7 && rng() < 0.35 && this.lightAt(x, y, z) >= 8) w.set(x, y, z, id | (Math.min(7, st + 2) << 10)); }
    else if (id === PH.ID.farmland) {
      const wet = this.nearWater(x, y, z) || this.game.weather.raining(x, y + 1, z);
      if (wet !== !!(st & 1)) { if (wet || rng() < 0.3) w.set(x, y, z, id | ((wet ? 1 : 0) << 10)); }
      else if (!wet && !CROP_BLOCKS().includes(w.id(x, y + 1, z)) && rng() < 0.12) w.set(x, y, z, PH.ID.dirt);
    } else if (/_sapling$/.test(B.name)) { if (this.lightAt(x, y, z) >= 9 && rng() < 0.16) this.growTree(x, y, z, B.name.replace('_sapling', '')); }
    else if (id === PH.ID.grass_block) {
      if (PH.T_LOP[w.id(x, y + 1, z)] >= 15) w.set(x, y, z, PH.ID.dirt);
      else if (this.lightAt(x, y + 1, z) >= 9) { const nx = x + rng.int(3) - 1, ny = y + rng.int(5) - 3, nz = z + rng.int(3) - 1; if (w.id(nx, ny, nz) === PH.ID.dirt && PH.T_LOP[w.id(nx, ny + 1, nz)] < 2 && this.lightAt(nx, ny + 1, nz) >= 4) w.set(nx, ny, nz, PH.ID.grass_block); }
    } else if (B.snd === 'leaves' && /_leaves$/.test(B.name)) { if (!(st & 1) && !this.hasLog(x, y, z)) { for (const [name, n] of blockDrops(v, null, rng)) this.game.dropItem(mkStack(name, n), x + 0.5, y + 0.5, z + 0.5); this.game.fx.blockBreak(v, x, y, z, 6); w.set(x, y, z, 0); } }
    else if (id === PH.ID.ice) { if (((w.getLightPacked(x, y + 1, z) >> 8) & 15) >= 11 || ((w.getLightPacked(x, y + 1, z) >> 4) & 15) >= 11) w.set(x, y, z, PH.ID.water); }
    else if (id === PH.ID.snow_layer) { if (w.blockLight(x, y, z) >= 11) w.set(x, y, z, 0); }
    else if (id === PH.ID.reeds || id === PH.ID.cactus || id === PH.ID.bamboo) {
      if (w.id(x, y + 1, z) || rng() > 0.3) return;
      let h = 1; while (w.id(x, y - h, z) === id) h++;
      if (h < (id === PH.ID.bamboo ? 11 : 4)) w.set(x, y + 1, z, id);
    } else if (id === PH.ID.hanging_roots) { if (!w.id(x, y - 1, z) && rng() < 0.08) w.set(x, y - 1, z, id); }
    else if (id === PH.ID.lava && w.dim === 0 && !this.game.rules.noFire) { const nx = x + rng.int(3) - 1, ny = y + 1 + rng.int(2), nz = z + rng.int(3) - 1; if (!w.id(nx, ny, nz) && this.flammableAround(nx, ny, nz) && rng() < 0.2) w.set(nx, ny, nz, PH.ID.fire); }
    else if (id === PH.ID.bee_hive) { const t = w.tile(x, y, z) || { type: 'hive', honey: 0 }; if (rng() < 0.2 && t.honey < 3) { t.honey++; w.setTile(x, y, z, t); } }
    else if (id === PH.ID.composter) { }
  }
  soilSet() { return this.soil || (this.soil = new Set(SOILS())); }
  nearWater(x, y, z) { const w = this.world; for (let dy = 0; dy <= 1; dy++) for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) if (w.id(x + dx, y + dy, z + dz) === PH.ID.water) return true; return false; }
  hasLog(x, y, z) {
    const w = this.world, seen = new Set([x + ',' + y + ',' + z]);
    let frontier = [[x, y, z]];
    for (let k = 0; k < 6; k++) {
      const next = [];
      for (const [a, b, c] of frontier) for (let d = 0; d < 6; d++) {
        const D = PH.DIRS[d], nx = a + D[0], ny = b + D[1], nz = c + D[2], key = nx + ',' + ny + ',' + nz;
        if (seen.has(key)) continue; seen.add(key);
        const n = PH.BLOCKS[w.id(nx, ny, nz)];
        if (/_log$|mushroom_stem/.test(n.name)) return true;
        if (/_leaves$/.test(n.name)) next.push([nx, ny, nz]);
      }
      frontier = next;
    }
    return false;
  }
  growTree(x, y, z, wood) {
    const w = this.world;
    for (let k = 1; k < 6; k++) { const id = w.id(x, y + k, z); if (id && PH.BLOCKS[id].snd !== 'leaves') return false; }
    w.set(x, y, z, 0);
    // run the world generator's tree builder against the live world
    const placer = {
      get: (a, b, c) => w.get(a, b, c),
      set: (a, b, c, v) => w.set(a, b, c, v),
      air: (a, b, c, v) => { const id = w.id(a, b, c); if (!id || (PH.BLOCKS[id].repl && id !== PH.ID.water)) w.set(a, b, c, v); },
      soft: (a, b, c, v) => { const id = w.id(a, b, c), r = PH.T_R[id]; if (!id || r === PH.R.CUTOUT || r === PH.R.CROSS || PH.BLOCKS[id].repl) w.set(a, b, c, v); },
    };
    const type = wood === 'spruce' ? 'spruce' : wood === 'jungle' ? 'jungle' : wood === 'gloam' ? 'gloam' : wood === 'redwood' ? 'redwood' : wood;
    const fakeGen = w.gen;
    const col = fakeGen.column2D;
    // trunks must not grow downward to the natural terrain height under a planted tree
    fakeGen.column2D = () => ({ ih: y - 1 });
    try { fakeGen.buildTree(placer, type, x, y, z, PH.rng(PH.hashI(this.game.state.seed, x, y, z))); } finally { fakeGen.column2D = col; }
    this.game.sound('grow', { x, y, z });
    this.game.fx.sparkle(x + 0.5, y + 1, z + 0.5, [0.5, 1, 0.4]);
    this.game.emit('grow_tree', {});
    return true;
  }
  fertilise(x, y, z) {
    const w = this.world, v = w.get(x, y, z), id = v & 1023, st = v >> 10, B = PH.BLOCKS[id];
    if (CROP_BLOCKS().includes(id) || id === PH.ID.pumpkin_stem || id === PH.ID.melon_stem || id === PH.ID.berry_bush) { if ((st & 7) >= 7) return false; w.set(x, y, z, id | (Math.min(7, st + 2 + this.game.rng.int(2)) << 10)); return true; }
    if (/_sapling$/.test(B.name)) { if (this.game.rng() < 0.45) this.growTree(x, y, z, B.name.replace('_sapling', '')); return true; }
    if (id === PH.ID.grass_block) {
      for (let k = 0; k < 24; k++) { const nx = x + this.game.rng.int(7) - 3, nz = z + this.game.rng.int(7) - 3; if (w.id(nx, y, nz) === PH.ID.grass_block && !w.id(nx, y + 1, nz)) { const roll = this.game.rng(); if (roll < 0.55) w.set(nx, y + 1, nz, PH.ID.short_grass); else if (roll < 0.68) w.set(nx, y + 1, nz, PH.ID[PH.FLOWERS[this.game.rng.int(PH.FLOWERS.length)][0]]); } }
      return true;
    }
    return false;
  }
  trample(x, y, z) { const w = this.world; if (w.id(x, y, z) !== PH.ID.farmland) return; if (this.game.rng() < 0.55) { if (CROP_BLOCKS().includes(w.id(x, y + 1, z))) { for (const [name, n] of blockDrops(w.get(x, y + 1, z), null, this.game.rng)) this.game.dropItem(mkStack(name, n), x + 0.5, y + 1.2, z + 0.5); w.set(x, y + 1, z, 0); } w.set(x, y, z, PH.ID.dirt); this.game.emit('trample', {}); } }
  // catch nearby farms up after sleeping through the night
  skip(ticks) {
    const w = this.world, p = this.game.player; if (!p) return;
    const pcx = Math.floor(p.x) >> 4, pcz = Math.floor(p.z) >> 4, per = ticks * 3 / 4096;
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      const c = w.chunk(pcx + dx, pcz + dz); if (!c || !c.blocks) continue;
      const list = [];
      for (let i = 0; i < c.blocks.length; i++) { const id = c.blocks[i] & 1023; if (id && (CROP_BLOCKS().includes(id) || id === PH.ID.pumpkin_stem || id === PH.ID.melon_stem || id === PH.ID.berry_bush)) list.push(i); }
      for (const i of list) if (this.game.rng() < per) this.randomTick(c.cx * 16 + (i & 15), (i >> 8) - 64, c.cz * 16 + ((i >> 4) & 15), c.blocks[i]);
    }
  }

  // ---- block entities that work on their own -------------------------------------------------------
  tickTiles() {
    const w = this.world, p = this.game.player, now = this.game.state.ticks;
    if (!p) return;
    const pcx = Math.floor(p.x) >> 4, pcz = Math.floor(p.z) >> 4;
    for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
      const c = w.chunk(pcx + dx, pcz + dz); if (!c || !c.tiles.size) continue;
      for (const t of c.tiles.values()) {
        if (t.type === 'furnace') {
          const id = w.id(t.x, t.y, t.z); if (id !== PH.ID.furnace && id !== PH.ID.kiln) continue;
          const r = FURNACE.tick(t, id === PH.ID.kiln);
          if (r.changed) { const v = w.get(t.x, t.y, t.z); w.set(t.x, t.y, t.z, id | ((((v >> 10) & ~8) | (r.lit ? 8 : 0)) << 10), { keepTile: true }); }
          if (t.burn > 0 && now % 90 === 0) this.game.sound('furnace', t);
          if (t.burn > 0 || t.cook > 0) c.modified = true;
        } else if (t.type === 'alchemy') { if (ALCHEMY.tick(t)) { this.game.sound('brew', t); this.game.emit('brew', {}); } else if (t.progress && now % 20 === 0) this.game.fx.sparkle(t.x + 0.5, t.y + 1, t.z + 0.5, [0.4, 1, 0.7], 3); }
        else if (t.type === 'hopper' && (now + t.x + t.z) % 8 === 0) this.hopper(t);
        else if (t.type === 'spawner') { if (this.game.spawner) this.game.spawner.nest(t); }
      }
    }
  }
  hopper(t) {
    const w = this.world, g = this.game;
    if (w.id(t.x, t.y, t.z) !== PH.ID.hopper) return;
    if (this.isPowered(t.x, t.y, t.z)) return;
    const inv = { inv: t.inv };
    const addTo = (slots, stack, from = 0, to = slots.length) => { for (let i = from; i < to; i++) { const s = slots[i]; if (s && sameKind(s, stack) && s.n < ITEMS[s.name].stack) { s.n++; return true; } } for (let i = from; i < to; i++) if (!slots[i]) { slots[i] = Object.assign(cloneStack(stack), { n: 1 }); return true; } return false; };
    // push one item onward
    const D = PH.DIRS[(w.get(t.x, t.y, t.z) >> 10) & 7];
    const dest = g.containerAt(t.x + D[0], t.y + D[1], t.z + D[2], true);
    if (dest && dest.inv) {
      const i = t.inv.findIndex(s => s);
      if (i >= 0) {
        const s = t.inv[i];
        let ok;
        if (dest.type === 'furnace') ok = addTo(dest.inv, s, D[1] === -1 ? 0 : 1, D[1] === -1 ? 1 : 2);
        else ok = addTo(dest.inv, s);
        if (ok) { s.n--; if (!s.n) t.inv[i] = null; this.game.world.chunkAt(t.x, t.z).modified = true; }
      }
    }
    // pull from above: a container, otherwise loose items
    const src = g.containerAt(t.x, t.y + 1, t.z, false);
    if (src && src.inv) {
      const range = src.type === 'furnace' ? [2] : src.inv.map((_, i) => i);
      for (const i of range) { const s = src.inv[i]; if (s && addTo(inv.inv, s)) { s.n--; if (!s.n) src.inv[i] = null; break; } }
    } else for (const e of g.entities.near(t.x + 0.5, t.y + 1.2, t.z + 0.5, 0.9, e => e.type === 'item')) { if (addTo(t.inv, e.stack)) { e.stack.n--; if (e.stack.n <= 0) e.removed = true; break; } }
  }
  chime(x, y, z) {
    const v = this.world.get(x, y, z), pitch = (v >> 10) & 31;
    const below = PH.BLOCKS[this.world.id(x, y - 1, z)].snd;
    this.game.sound('chime', { x: x + 0.5, y: y + 0.5, z: z + 0.5 }, { pitch, family: below });
    this.game.fx.note(x + 0.5, y + 1.2, z + 0.5, pitch);
    this.game.emit('chime', {});
  }
  checkPlate(x, y, z) {
    const w = this.world, v = w.get(x, y, z), st = v >> 10, g = this.game, p = g.player;
    const on = (e, hw) => Math.abs(e.x - x - 0.5) < 0.4 + hw && Math.abs(e.z - z - 0.5) < 0.4 + hw && e.y >= y - 0.2 && e.y < y + 0.4;
    const pressed = (p && !p.spectator && on(p, 0.3)) || g.entities.list.some(e => !e.removed && !e.dead && e.type !== 'projectile' && on(e, e.hw));
    if (pressed !== !!(st & 8)) { w.set(x, y, z, PH.ID.pressure_plate | ((pressed ? 8 : 0) << 10)); g.sound('click', { x, y, z }); }
    if (pressed) this.schedule(x, y, z, 10, 'plate');
  }

  // ---- rails --------------------------------------------------------------------------------------
  isRail(id) { return id === PH.ID.rail || id === PH.ID.powered_rail; }
  shapeRail(x, y, z) {
    const w = this.world, v = w.get(x, y, z), id = v & 1023, st = v >> 10;
    const conn = {};
    for (const d of HDIRS) { const D = PH.DIRS[d]; for (const dy of [0, 1, -1]) if (this.isRail(w.id(x + D[0], y + dy, z + D[2]))) { conn[d] = dy; break; } }
    const E = conn[0] !== undefined, W = conn[1] !== undefined, S = conn[4] !== undefined, N = conn[5] !== undefined;
    let shape = st & 15;
    const straightNS = N || S, straightEW = E || W;
    if (id === PH.ID.rail && straightNS && straightEW && !(N && S) && !(E && W)) shape = (S && E) ? 2 : (S && W) ? 3 : (N && W) ? 4 : 5;
    else if (id === PH.ID.rail && ((N && S && (E || W)) || (E && W && (N || S)))) {
      // junction: a powered signal throws the points from straight onto the branch
      const thrown = this.isPowered(x, y, z);
      if (thrown) shape = S && E ? 2 : S && W ? 3 : N && W ? 4 : 5; else shape = (N && S) ? 0 : 1;
    } else if (straightEW && !straightNS) shape = 1;
    else if (straightNS && !straightEW) shape = 0;
    if (shape === 1) { if (conn[0] === 1) shape = 6; else if (conn[1] === 1) shape = 7; }
    if (shape === 0) { if (conn[4] === 1) shape = 8; else if (conn[5] === 1) shape = 9; }
    const power = id === PH.ID.powered_rail ? (this.railPowered(x, y, z) ? 16 : 0) : 0;
    const ns = shape | power;
    if (ns !== st) w.set(x, y, z, id | (ns << 10), { noUpdate: false });
  }
  railPowered(x, y, z) {
    if (this.isPowered(x, y, z)) return true;
    // power relays along up to eight connected powered rails
    for (const d of HDIRS) { const D = PH.DIRS[d]; for (let k = 1; k <= 8; k++) { const nx = x + D[0] * k, nz = z + D[2] * k; if (this.world.id(nx, y, nz) !== PH.ID.powered_rail) break; if (this.isPowered(nx, y, nz)) return true; } }
    return false;
  }

  // ---- Sparkdust ------------------------------------------------------------------------------------
  isSpark(id) {
    if (!this.sparkIds) this.sparkIds = new Set(['spark_wire', 'spark_torch', 'lever', 'stone_button', 'pressure_plate', 'daylight_sensor', 'relay', 'spark_lamp', 'piston', 'sticky_piston', 'dispenser', 'hopper', 'note_block', 'powered_rail', 'powder_keg'].map(n => PH.ID[n]));
    return this.sparkIds.has(id) || /_door$|_trapdoor$/.test(PH.BLOCKS[id].name);
  }
  markSpark(x, y, z) { this.sparkDirty.set(x + ',' + y + ',' + z, [x, y, z]); }
  sparkNear(x, y, z) { for (let d = 0; d < 6; d++) { const D = PH.DIRS[d]; if (this.isSpark(this.world.id(x + D[0], y + D[1], z + D[2]))) { this.markSpark(x, y, z); return; } } }
  // wire neighbours, including steps one block up or down
  wireLinks(x, y, z) {
    const w = this.world, out = [];
    const WIRE = PH.ID.spark_wire;
    for (const d of HDIRS) {
      const D = PH.DIRS[d], nx = x + D[0], nz = z + D[2];
      if (w.id(nx, y, nz) === WIRE) out.push([nx, y, nz]);
      else if (!PH.T_OPAQUE[w.id(nx, y, nz)] && w.id(nx, y - 1, nz) === WIRE) out.push([nx, y - 1, nz]);
      if (!PH.T_OPAQUE[w.id(x, y + 1, z)] && w.id(nx, y + 1, nz) === WIRE) out.push([nx, y + 1, nz]);
    }
    return out;
  }
  wirePointsTo(x, y, z, d) {
    const m = this.wireShape(x, y, z);
    const bit = d === 0 ? 1 : d === 1 ? 2 : d === 4 ? 4 : 8;
    if (!m) return true;
    if (m & bit) return true;
    const opp = d === 0 ? 2 : d === 1 ? 1 : d === 4 ? 8 : 4;
    return m === opp;
  }
  wireShape(x, y, z) {
    const w = this.world; let m = 0;
    HDIRS.forEach((d, k) => {
      const D = PH.DIRS[d], nx = x + D[0], nz = z + D[2], n = w.id(nx, y, nz);
      if ((n !== 0 && this.isSpark(n)) || (!PH.T_OPAQUE[n] && w.id(nx, y - 1, nz) === PH.ID.spark_wire) || w.id(nx, y + 1, nz) === PH.ID.spark_wire) m |= 1 << k;
    });
    return m;
  }
  // signal emitted by the part at (x,y,z) toward its neighbour in direction d
  emits(x, y, z, d) {
    const v = this.world.get(x, y, z), id = v & 1023, st = v >> 10;
    if (id === PH.ID.lever || id === PH.ID.stone_button) return (st & 8) ? 15 : 0;
    if (id === PH.ID.pressure_plate) return (st & 8) ? 15 : 0;
    if (id === PH.ID.spark_torch) return !(st & 8) && d !== (st & 7) ? 15 : 0;
    if (id === PH.ID.relay) return (st & 32) && d === (st & 7) ? 15 : 0;
    if (id === PH.ID.daylight_sensor) return this.sunSignal(x, y, z);
    return 0;
  }
  sunSignal(x, y, z) { if (this.world.dim !== 0) return 0; const sky = this.world.skyLight(x, y + 1, z) / 15, t = this.game.state.dayTime; const sun = PH.clamp(Math.sin(t * Math.PI * 2) * 1.6 + 0.15, 0, 1) * (1 - this.game.weather.level * 0.4); return Math.round(15 * sun * sky); }
  // is a solid block energised?  strong = from a part attached to it; weak = also from dust
  blockSignal(x, y, z, weak = true) {
    const w = this.world;
    if (!PH.T_OPAQUE[w.id(x, y, z)]) return 0;
    let best = 0;
    for (let d = 0; d < 6; d++) {
      const D = PH.DIRS[d], nx = x + D[0], ny = y + D[1], nz = z + D[2], v = w.get(nx, ny, nz), id = v & 1023, st = v >> 10;
      if ((id === PH.ID.lever || id === PH.ID.stone_button) && (st & 8) && (st & 7) === (d ^ 1)) return 15;
      if (id === PH.ID.pressure_plate && (st & 8) && d === 2) return 15;
      if (id === PH.ID.relay && (st & 32) && (st & 7) === (d ^ 1)) return 15;
      if (id === PH.ID.spark_torch && !(st & 8) && d === 3) return 15;
      if (weak && id === PH.ID.spark_wire && (st & 15) > best && (d === 2 || (d !== 3 && this.wirePointsTo(nx, ny, nz, d ^ 1)))) best = st & 15;
    }
    return best;
  }
  isPowered(x, y, z, ignore = -1) {
    const w = this.world;
    for (let d = 0; d < 6; d++) {
      if (d === ignore) continue;
      const D = PH.DIRS[d], nx = x + D[0], ny = y + D[1], nz = z + D[2], v = w.get(nx, ny, nz), id = v & 1023, st = v >> 10;
      if (this.emits(nx, ny, nz, d ^ 1) > 0) return true;
      if (id === PH.ID.spark_wire && (st & 15) > 0 && (d === 2 || (d !== 3 && this.wirePointsTo(nx, ny, nz, d ^ 1)))) return true;
      if (this.blockSignal(nx, ny, nz) > 0) return true;
    }
    return false;
  }
  torchShouldBeOff(x, y, z, v) { const a = (v >> 10) & 7, D = PH.DIRS[a]; return this.blockSignal(x + D[0], y + D[1], z + D[2]) > 0; }
  relayInput(x, y, z, v) {
    const out = (v >> 10) & 7, back = out ^ 1, D = PH.DIRS[back], nx = x + D[0], ny = y + D[1], nz = z + D[2];
    const n = this.world.get(nx, ny, nz);
    if ((n & 1023) === PH.ID.spark_wire && ((n >> 10) & 15) > 0) return true;
    return this.emits(nx, ny, nz, out) > 0 || this.blockSignal(nx, ny, nz) > 0;
  }
  flushSpark() {
    let rounds = 0;
    while (this.sparkDirty.size && rounds++ < 4) {
      const seeds = [...this.sparkDirty.values()]; this.sparkDirty.clear();
      const w = this.world, WIRE = PH.ID.spark_wire;
      const net = new Map(), parts = new Map();
      const K = (a, b, c) => a + ',' + b + ',' + c;
      const addPart = (a, b, c) => { if (this.isSpark(w.id(a, b, c)) && w.id(a, b, c) !== WIRE) parts.set(K(a, b, c), [a, b, c]); };
      const stack = [];
      const addWire = (a, b, c) => { const k = K(a, b, c); if (!net.has(k) && w.id(a, b, c) === WIRE && net.size < 512) { net.set(k, { x: a, y: b, z: c, p: 0 }); stack.push([a, b, c]); } };
      for (const [x, y, z] of seeds) {
        for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { addWire(x + dx, y + dy, z + dz); addPart(x + dx, y + dy, z + dz); }
        for (let d = 0; d < 6; d++) { const D = PH.DIRS[d]; addWire(x + D[0] * 2, y + D[1] * 2, z + D[2] * 2); addPart(x + D[0] * 2, y + D[1] * 2, z + D[2] * 2); }
      }
      while (stack.length) {
        const [x, y, z] = stack.pop();
        for (const [a, b, c] of this.wireLinks(x, y, z)) addWire(a, b, c);
        for (let dy = -2; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) <= 2) addPart(x + dx, y + dy, z + dz);
      }
      // direct input to every wire from parts and strongly powered blocks
      const buckets = Array.from({ length: 16 }, () => []);
      for (const n of net.values()) {
        let p = 0;
        for (let d = 0; d < 6; d++) { const D = PH.DIRS[d], a = n.x + D[0], b = n.y + D[1], c = n.z + D[2]; p = Math.max(p, this.emits(a, b, c, d ^ 1), this.blockSignal(a, b, c, false)); }
        n.p = p; if (p > 0) buckets[p].push(n);
      }
      for (let level = 15; level > 1; level--) for (let i = 0; i < buckets[level].length; i++) {
        const n = buckets[level][i]; if (n.p !== level) continue;
        for (const [a, b, c] of this.wireLinks(n.x, n.y, n.z)) { const m = net.get(K(a, b, c)); if (m && m.p < level - 1) { m.p = level - 1; buckets[level - 1].push(m); } }
      }
      for (const n of net.values()) { const v = w.get(n.x, n.y, n.z); if (((v >> 10) & 15) !== n.p) w.set(n.x, n.y, n.z, WIRE | (n.p << 10), { noUpdate: true }); }
      for (const [x, y, z] of parts.values()) this.updatePart(x, y, z);
    }
  }
  updatePart(x, y, z) {
    const w = this.world, v = w.get(x, y, z), id = v & 1023, st = v >> 10, B = PH.BLOCKS[id];
    if (id === PH.ID.spark_torch) { if (!!(st & 8) !== this.torchShouldBeOff(x, y, z, v)) this.schedule(x, y, z, 2, 'torch'); return; }
    if (id === PH.ID.relay) { if (!!(st & 32) !== this.relayInput(x, y, z, v)) this.schedule(x, y, z, 2 * (((st >> 3) & 3) + 1), 'relay'); return; }
    if (id === PH.ID.pressure_plate) { this.schedule(x, y, z, 2, 'plate'); return; }
    if (id === PH.ID.daylight_sensor) { this.schedule(x, y, z, 40, 'daylight'); return; }
    if (id === PH.ID.spark_lamp) { const on = this.isPowered(x, y, z) ? 1 : 0; if ((st & 1) !== on) { w.set(x, y, z, id | (on << 10)); if (on) this.game.emit('lamp_lit', { x, y, z }); } return; }
    if (id === PH.ID.piston || id === PH.ID.sticky_piston) { const want = this.isPowered(x, y, z, st & 7); if (want !== !!(st & 8)) this.schedule(x, y, z, 2, 'piston'); return; }
    if (id === PH.ID.powered_rail) { this.shapeRail(x, y, z); return; }
    if (id === PH.ID.powder_keg) { if (this.isPowered(x, y, z)) this.prime(x, y, z); return; }
    const powered = this.isPowered(x, y, z) || (B.orient === 'door' && this.isPowered(x, (st & 16) ? y - 1 : y + 1, z));
    const key = x + ',' + y + ',' + z;
    if (!this.edge) this.edge = new Set();
    const was = this.edge.has(key);
    if (powered) this.edge.add(key); else this.edge.delete(key);
    if (powered === was) return;
    if (B.orient === 'door' || B.orient === 'trapdoor') {
      const ns = powered ? (st | 8) : (st & ~8);
      if (ns !== st) { w.set(x, y, z, id | (ns << 10)); this.game.sound(powered ? 'door_open' : 'door_close', { x, y, z }, { family: B.snd }); if (B.orient === 'door') { const oy = (st & 16) ? y - 1 : y + 1, o = w.get(x, oy, z); if ((o & 1023) === id) w.set(x, oy, z, id | (((o >> 10) & ~8 | (ns & 8)) << 10)); } }
    } else if (id === PH.ID.note_block && powered) this.chime(x, y, z);
    else if (id === PH.ID.dispenser && powered) this.dispense(x, y, z);
  }
  dispense(x, y, z) {
    const g = this.game, t = g.containerAt(x, y, z, true), w = this.world;
    const filled = t.inv.map((s, i) => s ? i : -1).filter(i => i >= 0);
    if (!filled.length) { g.sound('click', { x, y, z }); return; }
    const i = filled[g.rng.int(filled.length)], s = t.inv[i], d = ITEMS[s.name];
    const face = (w.get(x, y, z) >> 10) & 7, D = PH.DIRS[face];
    const ox = x + 0.5 + D[0] * 0.75, oy = y + 0.45 + D[1] * 0.75, oz = z + 0.5 + D[2] * 0.75;
    const take = () => { s.n--; if (!s.n) t.inv[i] = null; };
    if (s.name === 'arrow' || s.name === 'bolt' || s.name === 'egg' || s.name === 'snowball') { const e = g.entities.spawn('projectile', ox, oy, oz, { kind: s.name, damage: s.name === 'arrow' || s.name === 'bolt' ? 6 : 0.5 }); e.vx = D[0] * 22; e.vy = D[1] * 22 + 1.4; e.vz = D[2] * 22; e.pickup = true; take(); g.sound('bow', { x, y, z }); }
    else if (d.use === 'pour') { const nx = x + D[0], ny = y + D[1], nz = z + D[2]; if (!w.id(nx, ny, nz) || PH.BLOCKS[w.id(nx, ny, nz)].repl) { w.set(nx, ny, nz, PH.ID[d.fluid]); t.inv[i] = mkStack('bucket'); g.sound('pour', { x, y, z }); } }
    else if (s.name === 'bone_meal') { if (this.fertilise(x + D[0], y + D[1], z + D[2])) take(); }
    else { const e = g.dropItem(Object.assign(cloneStack(s), { n: 1 }), ox, oy, oz); e.vx = D[0] * 6; e.vy = D[1] * 6 + 1.5; e.vz = D[2] * 6; take(); g.sound('dispense', { x, y, z }); }
    w.chunkAt(x, z).modified = true;
  }
  movable(v) {
    const id = v & 1023, B = PH.BLOCKS[id];
    if (!id) return true;
    if (B.h < 0 || id === PH.ID.glassrock || id === PH.ID.piston_head || B.interact === 'chest' || B.interact === 'furnace' || B.interact === 'kiln' || B.interact === 'alchemy' || id === PH.ID.monster_nest || id === PH.ID.keystone || id === PH.ID.gate_frame || B.orient === 'door' || B.orient === 'bed') return false;
    if ((id === PH.ID.piston || id === PH.ID.sticky_piston) && ((v >> 10) & 8)) return false;
    return true;
  }
  updatePiston(x, y, z) {
    const w = this.world, v = w.get(x, y, z), id = v & 1023, st = v >> 10, f = st & 7, D = PH.DIRS[f];
    const want = this.isPowered(x, y, z, f), out = !!(st & 8), sticky = id === PH.ID.sticky_piston;
    if (want === out) return;
    const slide = (bv, fx, fy, fz, tx, ty, tz) => { if (this.game.fx) this.game.fx.slide(bv, fx, fy, fz, tx, ty, tz); };
    if (want) {
      // gather the line of blocks to push: at most twelve
      const line = [];
      let k = 1;
      for (; k <= 13; k++) {
        const nx = x + D[0] * k, ny = y + D[1] * k, nz = z + D[2] * k, n = w.get(nx, ny, nz), nid = n & 1023, NB = PH.BLOCKS[nid];
        if (!nid || NB.repl || NB.r === PH.R.CROSS || NB.r === PH.R.CROP || NB.r === PH.R.FLAT || NB.r === PH.R.FIRE) break;
        if (!this.movable(n) || k === 13) { this.game.sound('click', { x, y, z }); return; }
        line.push(n);
      }
      const ex = x + D[0] * k, ey = y + D[1] * k, ez = z + D[2] * k;
      if (ey < -64 || ey > 255) return;
      if (w.id(ex, ey, ez) && PH.BLOCKS[w.id(ex, ey, ez)].r !== PH.R.LIQUID) this.wash(ex, ey, ez);
      for (let i = line.length - 1; i >= 0; i--) { const tx = x + D[0] * (i + 2), ty = y + D[1] * (i + 2), tz = z + D[2] * (i + 2); w.set(tx, ty, tz, line[i]); slide(line[i], tx - D[0], ty - D[1], tz - D[2], tx, ty, tz); }
      w.set(x + D[0], y + D[1], z + D[2], PH.ID.piston_head | ((f | (sticky ? 8 : 0)) << 10), { noUpdate: true });
      w.set(x, y, z, id | ((f | 8) << 10));
      this.changed(x + D[0], y + D[1], z + D[2], 0, PH.ID.piston_head);
      // shove anything standing in the way
      for (const e of [...this.game.entities.list, this.game.player]) { if (!e || e.removed) continue; for (let i = 1; i <= line.length + 1; i++) { const bx = x + D[0] * i, by = y + D[1] * i, bz = z + D[2] * i; if (Math.abs(e.x - bx - 0.5) < 0.7 && Math.abs(e.z - bz - 0.5) < 0.7 && e.y + 1 > by && e.y < by + 1) { e.x += D[0]; e.y += D[1]; e.z += D[2]; break; } } }
      this.game.sound('piston_out', { x, y, z });
      this.game.emit('piston_push', { n: line.length });
    } else {
      const hx = x + D[0], hy = y + D[1], hz = z + D[2];
      if (w.id(hx, hy, hz) === PH.ID.piston_head) w.set(hx, hy, hz, 0);
      if (sticky) { const px = x + D[0] * 2, py = y + D[1] * 2, pz = z + D[2] * 2, n = w.get(px, py, pz), nid = n & 1023, NB = PH.BLOCKS[nid]; if (nid && this.movable(n) && NB.r !== PH.R.LIQUID && !NB.repl && NB.r !== PH.R.CROSS && NB.r !== PH.R.FLAT) { w.set(px, py, pz, 0); w.set(hx, hy, hz, n); slide(n, px, py, pz, hx, hy, hz); } }
      w.set(x, y, z, id | (f << 10));
      this.game.sound('piston_in', { x, y, z });
    }
  }
}
