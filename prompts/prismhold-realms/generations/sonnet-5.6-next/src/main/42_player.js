// ---------------------------------------------------------------------------------------------
// PLAYER: movement, survival stats, mining, placing, using, combat.
// ---------------------------------------------------------------------------------------------
const lookFaceOf = (yaw) => { const fx = -Math.sin(yaw), fz = -Math.cos(yaw); return Math.abs(fx) > Math.abs(fz) ? (fx > 0 ? 0 : 1) : (fz > 0 ? 4 : 5); };

class Player {
  constructor(game) {
    this.game = game;
    this.x = 0.5; this.y = 80; this.z = 0.5; this.px = 0.5; this.py = 80; this.pz = 0.5;
    this.vx = 0; this.vy = 0; this.vz = 0; this.yaw = 0; this.pitch = 0; this.hw = 0.3; this.h = 1.8; this.eye = 1.62;
    this.inv = new Inventory(41); this.sel = 0; this.cursor = { s: null };
    this.mode = 'survival'; this.hp = 20; this.maxHp = 20; this.food = 20; this.sat = 5; this.exhaust = 0; this.air = 300; this.fire = 0;
    this.xp = 0; this.level = 0; this.effects = new Map(); this.dead = false;
    this.spawn = null; this.flying = false; this.sprinting = false; this.sneaking = false; this.onGround = false; this.fallY = 80;
    this.breaking = null; this.mineCool = 0; this.attackCool = 0; this.useT = 0; this.using = null; this.hurtT = 0; this.invuln = 0; this.swing = 0; this.bob = 0; this.bobAmt = 0;
    this.riding = null; this.bobber = null; this.sleepingT = 0; this.blocking = false; this.gliding = false; this.lastDamage = '';
    this.stats = { mined: 0, placed: 0, kills: 0, deaths: 0, walked: 0, crafted: 0, ticks: 0, lensSwitches: 0, lenses: {}, biomes: {}, trades: 0, bosses: 0, damageTaken: 0 };
    this.rng = PH.rng(99);
  }
  get world() { return this.game.world; }
  get creative() { return this.mode === 'creative'; }
  get spectator() { return this.mode === 'spectator'; }
  held() { return this.inv.get(this.sel); }
  heldDef() { const s = this.held(); return s ? ITEMS[s.name] : null; }
  eyePos(alpha = 1) { return [this.px + (this.x - this.px) * alpha, this.py + (this.y - this.py) * alpha + this.eye, this.pz + (this.z - this.pz) * alpha]; }
  lookDir() { const cp = Math.cos(this.pitch); return [-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp]; }
  has(effect) { return this.effects.has(effect); }
  addEffect(name, seconds, level = 1) {
    if (name === 'healing') { this.heal(8 * level); return; }
    const cur = this.effects.get(name);
    if (!cur || cur.t < seconds * 20) this.effects.set(name, { t: Math.round(seconds * 20), level });
  }
  teleport(x, y, z) { this.x = this.px = x; this.y = this.py = y; this.z = this.pz = z; this.vx = this.vy = this.vz = 0; this.fallY = y; }
  armorPoints() { let p = 0; for (let i = 36; i < 40; i++) { const s = this.inv.get(i); if (s && ITEMS[s.name].armor) p += ITEMS[s.name].armor.points; } return p; }
  runeLevel(rune, slots) { let l = 0; for (const i of slots) { const s = this.inv.get(i); if (s && s.ench && s.ench[rune]) l += s.ench[rune]; } return l; }
  heldRune(rune) { const s = this.held(); return s && s.ench ? s.ench[rune] || 0 : 0; }
  wearSlot(i, amount = 1) {
    if (this.creative) return;
    const s = this.inv.get(i); if (!s || s.dur === undefined) return;
    const ever = s.ench && s.ench.everlast || 0;
    if (ever && this.rng() < ever / (ever + 1)) return;
    s.dur -= amount; this.inv.version++;
    if (s.dur <= 0) { this.inv.set(i, null); this.game.sound('break_tool', this); this.game.toast('Your ' + ITEMS[s.name].label + ' broke', 'warn'); }
  }
  gainXp(n) {
    this.xp += n;
    for (;;) { const need = 8 + this.level * 2; if (this.xp < need) break; this.xp -= need; this.level++; this.game.sound('levelup', this); }
  }
  give(stack) {
    const s = typeof stack === 'string' ? mkStack(stack) : stack;
    const left = this.inv.add(s, 0, 36);
    if (left > 0) this.dropStack(Object.assign(cloneStack(s), { n: left }));
    return true;
  }
  dropStack(stack, speed = 5) {
    const [ex, ey, ez] = this.eyePos(), d = this.lookDir();
    const e = this.game.dropItem(stack, ex + d[0] * 0.4, ey - 0.35, ez + d[2] * 0.4);
    if (e) { e.vx = d[0] * speed; e.vy = d[1] * speed + 2; e.vz = d[2] * speed; e.pickupDelay = 34; }
  }

  // ------------------------------------------------------------------------------------------
  // movement runs at 60 Hz for responsive controls
  move(dt, input) {
    const w = this.world;
    this.px = this.x; this.py = this.y; this.pz = this.z;
    if (this.dead || this.sleepingT > 0) return;
    if (!w.isLoaded(this.x, this.z)) return;
    if (this.riding) { const r = this.riding; if (r.removed || r.dead) this.dismount(); else { this.x = r.x; this.y = r.y + (r.def.seat || r.h * 0.65); this.z = r.z; this.vx = this.vy = this.vz = 0; this.fallY = this.y; this.eye = 1.15; r.input = input; if (input.sneak) this.dismount(); return; } }
    const fwd = (input.f ? 1 : 0) - (input.b ? 1 : 0), side = (input.r ? 1 : 0) - (input.l ? 1 : 0);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    let wx = -sy * fwd + cy * side, wz = -cy * fwd - sy * side;
    const len = Math.hypot(wx, wz); if (len > 1) { wx /= len; wz /= len; }
    const headFluid = PHYS.fluidAt(w, this.x, this.y + this.eye - 0.05, this.z);
    const bodyFluid = PHYS.fluidAt(w, this.x, this.y + 0.5, this.z) || PHYS.fluidAt(w, this.x, this.y + 0.05, this.z);
    this.headWater = headFluid === 1; this.headLava = headFluid === 2; this.inWater = bodyFluid === 1; this.inLava = bodyFluid === 2;
    const climbing = PH.BLOCKS[w.id(Math.floor(this.x), Math.floor(this.y + 0.2), Math.floor(this.z))].climb || PH.BLOCKS[w.id(Math.floor(this.x), Math.floor(this.y + 1.1), Math.floor(this.z))].climb;
    this.sneaking = !!input.sneak && !this.flying;
    if (fwd <= 0 || this.sneaking || (this.food <= 6 && !this.creative)) this.sprinting = false; else if (input.sprint) this.sprinting = true;
    let speed = this.sneaking ? 1.35 : this.sprinting ? 5.75 : 4.32;
    if (this.has('speed')) speed *= 1.4;
    if (this.has('slowness')) speed *= 0.55;
    if (this.using || this.blocking) speed *= 0.35;
    const spectator = this.spectator;
    if (this.flying || spectator) {
      const fs = (this.sprinting || input.sprint ? 24 : 11) * (spectator ? 1.15 : 1);
      this.vx += (wx * fs - this.vx) * Math.min(1, dt * 9); this.vz += (wz * fs - this.vz) * Math.min(1, dt * 9);
      const wantY = ((input.jump ? 1 : 0) - (input.sneak ? 1 : 0)) * 9;
      this.vy += (wantY - this.vy) * Math.min(1, dt * 12);
      if (spectator) { this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; this.onGround = false; this.fallY = this.y; return; }
    } else if (this.gliding) {
      // moth-wing glider: trade height for speed along the look direction
      const d = this.lookDir();
      const sp = Math.hypot(this.vx, this.vy, this.vz);
      const target = PH.clamp(sp + (-d[1] * 16 - 0.9) * dt, 7, 34);
      const k = Math.min(1, dt * 2.6);
      this.vx += (d[0] * target - this.vx) * k; this.vy += (d[1] * target - 1.6 - this.vy) * k; this.vz += (d[2] * target - this.vz) * k;
      if (this.onGround || this.inWater || !this.glider()) this.gliding = false;
      this.fallY = Math.min(this.fallY, this.y + Math.max(0, -this.vy - 6));
    } else {
      const inFluid = this.inWater || this.inLava;
      const k = inFluid ? 5 : this.onGround ? 15 : 2.6;
      if (inFluid) speed *= this.inLava ? 0.4 : 0.62;
      this.vx += (wx * speed - this.vx) * Math.min(1, dt * k); this.vz += (wz * speed - this.vz) * Math.min(1, dt * k);
      if (inFluid) {
        this.vy -= (this.inLava ? 9 : 11) * dt; this.vy *= Math.pow(0.04, dt);
        if (input.jump) this.vy += 24 * dt;
        if (input.sneak) this.vy -= 12 * dt;
        // climb out onto a ledge
        if (input.jump && !this.headWater && len > 0 && PHYS.overlaps(w, this.x + wx * 0.45, this.y + 0.3, this.z + wz * 0.45, this.hw, 0.5)) this.vy = 6.2;
        this.fallY = this.y;
      } else if (climbing) {
        this.vy = input.jump || (len > 0.1 && this.touchingWall) ? 2.9 : this.sneaking ? 0 : -2.2;
        this.fallY = this.y;
      } else {
        this.vy -= 31 * dt; if (this.vy < -62) this.vy = -62;
        if (this.has('slow_falling') && this.vy < -2.2) { this.vy = -2.2; this.fallY = this.y; }
        if (input.jump && this.onGround) {
          this.vy = 8.95 + (this.has('leaping') ? 3.2 : 0);
          if (this.sprinting) { this.vx += -sy * 1.1; this.vz += -cy * 1.1; }
          this.exhaust += this.sprinting ? 0.2 : 0.05;
          this.game.footstep(this, 'jump');
        }
      }
    }
    // currents carry swimmers
    if (this.inWater && !this.flying) { const f = this.game.entities.currentAt(Math.floor(this.x), Math.floor(this.y + 0.2), Math.floor(this.z)); if (f) { this.vx += f[0] * dt * 7; this.vz += f[1] * dt * 7; this.vy += f[2] * dt * 6; } }
    let dx = this.vx * dt, dz = this.vz * dt;
    // sneaking never walks off a ledge
    if (this.sneaking && this.onGround) {
      const supported = (ox, oz) => PHYS.overlaps(w, this.x + ox, this.y - 0.55, this.z + oz, this.hw - 0.02, 0.5);
      while (dx && !supported(dx, 0)) dx = Math.abs(dx) < 0.02 ? 0 : dx - Math.sign(dx) * 0.02;
      while (dz && !supported(0, dz)) dz = Math.abs(dz) < 0.02 ? 0 : dz - Math.sign(dz) * 0.02;
      while (dx && dz && !supported(dx, dz)) { dx = Math.abs(dx) < 0.02 ? 0 : dx - Math.sign(dx) * 0.02; dz = Math.abs(dz) < 0.02 ? 0 : dz - Math.sign(dz) * 0.02; }
    }
    const was = this.onGround, vyBefore = this.vy;
    const res = PHYS.move(w, this, this.hw, this.sneaking ? 1.5 : 1.8, dx, this.vy * dt, dz, this.flying ? 0 : 0.6);
    this.onGround = res.ground;
    this.touchingWall = res.x || res.z;
    if (res.x) this.vx = 0; if (res.z) this.vz = 0;
    if (res.y) {
      if (this.vy < 0) {
        const fall = this.fallY - this.y;
        if (!was && fall > 0.7) this.game.footstep(this, 'land', Math.min(1, fall / 6));
        const under = w.id(Math.floor(this.x), Math.floor(this.y - 0.2), Math.floor(this.z));
        if (fall > 0.6 && under === PH.ID.farmland) this.game.mech.trample(Math.floor(this.x), Math.floor(this.y - 0.2), Math.floor(this.z));
        if (fall > 3.4 && !this.flying && !this.inWater) {
          let dmg = Math.floor(fall - 3);
          if (under === PH.ID.hay_bale) dmg = Math.floor(dmg * 0.2);
          const ff = this.runeLevel('featherfall', [39]); dmg = Math.floor(dmg * (1 - 0.22 * ff));
          if (dmg > 0) this.damage(dmg, 'fall');
        }
        this.fallY = this.y;
      }
      this.vy = 0;
    }
    if (this.onGround || this.flying) this.fallY = this.y; else if (this.y > this.fallY) this.fallY = this.y;
    if (this.flying && this.onGround && !this.spectator) this.flying = false;
    const moved = Math.hypot(this.x - this.px, this.z - this.pz);
    if (this.onGround && moved > 0.001) {
      this.bob += moved * 2.1; this.bobAmt += (Math.min(1, moved / dt / 4.3) - this.bobAmt) * 0.15;
      this.stepDist = (this.stepDist || 0) + moved;
      if (this.stepDist > (this.sprinting ? 2.15 : 1.75)) { this.stepDist = 0; if (!this.sneaking) this.game.footstep(this, 'step'); }
    } else this.bobAmt *= 0.9;
    this.stats.walked += moved;
    if (this.sprinting && this.onGround) this.exhaust += moved * 0.09; else if (this.inWater) this.exhaust += moved * 0.012;
    if (this.inWater && !this.wasInWater && vyBefore < -3) this.game.splash(this.x, this.y + 0.5, this.z);
    this.wasInWater = this.inWater;
    this.eye += ((this.sneaking ? 1.32 : 1.62) - this.eye) * Math.min(1, dt * 14);
    if (this.y < -80) this.damage(4, 'void');
  }
  glider() { const s = this.inv.get(37); return s && ITEMS[s.name].armor && ITEMS[s.name].armor.glider; }
  dismount() {
    const r = this.riding; if (!r) return;
    this.riding = null; r.rider = null; r.input = null; this.eye = 1.62;
    for (const [dx, dz] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2], [0, 0]]) { const x = r.x + dx, z = r.z + dz; if (!PHYS.overlaps(this.world, x, r.y + 0.6, z, this.hw, this.h)) { this.teleport(x, r.y + 0.6, z); return; } }
    this.teleport(r.x, r.y + 1.5, r.z);
  }
  mount(e) { this.riding = e; e.rider = this; this.flying = false; this.sprinting = false; }

  // ------------------------------------------------------------------------------------------
  tick() {
    if (this.dead) return;
    this.stats.ticks++;
    if (this.hurtT > 0) this.hurtT--;
    if (this.invuln > 0) this.invuln--;
    if (this.attackCool > 0) this.attackCool -= TICK;
    if (this.swing > 0) this.swing = Math.max(0, this.swing - 0.17);
    for (const [k, v] of this.effects) { v.t--; if (k === 'poison' && v.t % 25 === 0 && this.hp > 1) this.damage(1, 'poison'); if (k === 'sleep' && v.t % 10 === 0) this.vx *= 0.3; if (v.t <= 0) this.effects.delete(k); }
    const survival = this.mode === 'survival';
    const diff = this.game.state.difficulty;
    const bid = this.world.biomeAt(Math.floor(this.x), Math.floor(this.z));
    this.stats.biomes[bid] = 1;
    if (!survival) { this.air = 300; this.fire = 0; return; }
    // breathing
    if (this.headWater && !this.has('water_breathing')) {
      const bubble = this.game.mech.airPocket(this.x, this.y + this.eye, this.z);
      this.air -= bubble ? -12 : 1 / (1 + this.runeLevel('tidebreath', [36]) * 0.8);
      if (this.air <= 0) { this.air = 20; this.damage(2, 'drown'); }
    } else this.air = Math.min(300, this.air + 6);
    // heat
    if (this.inLava) { this.fire = Math.max(this.fire, 160); if (this.stats.ticks % 10 === 0) this.damage(4, 'lava'); }
    const feet = this.world.id(Math.floor(this.x), Math.floor(this.y + 0.1), Math.floor(this.z)), under = this.world.id(Math.floor(this.x), Math.floor(this.y - 0.2), Math.floor(this.z));
    if (feet === PH.ID.fire || feet === PH.ID.pale_fire) { this.fire = Math.max(this.fire, 80); if (this.stats.ticks % 12 === 0) this.damage(1, 'fire'); }
    if (this.onGround && !this.sneaking && (under === PH.ID.magma_rock || under === PH.ID.hearth) && this.stats.ticks % 14 === 0) this.damage(1, 'fire');
    if (this.fire > 0) { this.fire--; if (this.inWater || (this.game.weather.raining(this.x, this.y, this.z))) this.fire = 0; if (this.fire % 20 === 0 && !this.inLava) this.damage(1, 'burning'); }
    // contact hazards
    if (this.stats.ticks % 10 === 0) {
      for (const [dx, dz] of [[0.36, 0], [-0.36, 0], [0, 0.36], [0, -0.36], [0, 0]]) for (const dy of [0.1, 1]) { const id = this.world.id(Math.floor(this.x + dx), Math.floor(this.y + dy), Math.floor(this.z + dz)); if (id === PH.ID.cactus || id === PH.ID.thorns) { this.damage(1, id === PH.ID.cactus ? 'cactus' : 'thorns'); return; } }
      if (PHYS.overlaps(this.world, this.x, this.y + 0.9, this.z, 0.22, 0.7) && PH.T_OPAQUE[this.world.id(Math.floor(this.x), Math.floor(this.y + this.eye), Math.floor(this.z))]) this.damage(1, 'suffocate');
    }
    // hunger and healing
    if (diff === 'peaceful') { this.food = 20; if (this.stats.ticks % 20 === 0) this.heal(1); }
    if (this.has('hunger')) this.exhaust += 0.02;
    while (this.exhaust >= 4) { this.exhaust -= 4; if (this.sat > 0) this.sat = Math.max(0, this.sat - 1); else if (diff !== 'peaceful') this.food = Math.max(0, this.food - 1); }
    if (this.hp < this.maxHp) {
      if (this.food >= 20 && this.sat > 0 && this.stats.ticks % 10 === 0) { this.heal(1); this.exhaust += 3; }
      else if (this.food >= 18 && this.stats.ticks % 70 === 0) { this.heal(1); this.exhaust += 4; }
    }
    if (this.food <= 0 && this.stats.ticks % 80 === 0) { const floor = diff === 'hard' ? 0 : diff === 'easy' ? 10 : 1; if (this.hp > floor) this.damage(1, 'starve'); }
  }
  heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); }
  damage(amount, cause, source) {
    if (this.dead || this.creative || this.spectator) return false;
    if (this.invuln > 0 && cause !== 'debug' && cause !== 'void') return false;
    if ((cause === 'fire' || cause === 'burning' || cause === 'lava') && this.has('fire_resistance')) return false;
    const physical = cause === 'mob' || cause === 'arrow' || cause === 'explosion' || cause === 'boss';
    if (this.blocking && physical && source) {
      const d = this.lookDir(), sx = source.x - this.x, sz = source.z - this.z, l = Math.hypot(sx, sz) || 1;
      if ((d[0] * sx + d[2] * sz) / l > 0.25) { this.wearSlot(this.heldDef() && this.heldDef().use === 'shield' ? this.sel : 40, 1 + Math.floor(amount)); this.game.sound('shield_block', this); this.vx -= sx / l * 3; this.vz -= sz / l * 3; this.invuln = 8; return false; }
    }
    if (this.game.state.difficulty === 'easy' && physical) amount *= 0.7;
    if (this.game.state.difficulty === 'hard' && physical) amount *= 1.35;
    if (physical || cause === 'cactus' || cause === 'thorns') {
      const pts = this.armorPoints() + this.runeLevel('warding', [36, 37, 38, 39]) * 1.2;
      amount *= 1 - Math.min(20, pts) * 0.036;
      for (let i = 36; i < 40; i++) if (!(this.inv.get(i) && ITEMS[this.inv.get(i).name].armor.glider)) this.wearSlot(i, 1);
    }
    if (cause === 'fire' || cause === 'burning' || cause === 'lava') amount *= 1 - Math.min(0.75, this.runeLevel('emberward', [36, 37, 38, 39]) * 0.12);
    this.hp -= amount; this.stats.damageTaken += amount;
    this.hurtT = 10; this.invuln = 8; this.exhaust += 0.1; this.lastDamage = cause;
    if (source && source.x !== undefined) { const dx = this.x - source.x, dz = this.z - source.z, d = Math.hypot(dx, dz) || 1; this.vx += dx / d * 5.5; this.vz += dz / d * 5.5; this.vy = Math.max(this.vy, 4.5); this.onGround = false; }
    if (this.sleepingT > 0) this.sleepingT = 0;
    this.game.sound(cause === 'fall' ? 'fall_hurt' : 'player_hurt', this);
    this.game.emit('player_hurt', { amount, cause });
    if (this.hp <= 0.001) this.die(cause);
    return true;
  }
  die(cause) {
    this.dead = true; this.hp = 0; this.stats.deaths++;
    this.dismount();
    for (let i = 0; i < this.inv.slots.length; i++) {
      const s = this.inv.get(i); if (!s) continue;
      const e = this.game.dropItem(s, this.x + (this.rng() - 0.5) * 0.6, this.y + 0.8, this.z + (this.rng() - 0.5) * 0.6);
      if (e) { e.vx = (this.rng() - 0.5) * 4; e.vz = (this.rng() - 0.5) * 4; e.vy = 3 + this.rng() * 2; e.life = 20 * 600; }
      this.inv.set(i, null);
    }
    this.level = Math.floor(this.level / 2); this.xp = 0;
    this.game.emit('player_death', { cause });
  }
  respawn() {
    this.dead = false; this.hp = this.maxHp; this.food = 20; this.sat = 5; this.air = 300; this.fire = 0; this.effects.clear(); this.invuln = 60;
    this.game.respawnAt(this.spawn);
  }

  // ------------------------------------------------------------------------------------------
  // what the crosshair is on
  aim() {
    const [ex, ey, ez] = this.eyePos(), d = this.lookDir();
    const reach = this.creative ? 6 : 5;
    const block = PHYS.raycast(this.world, ex, ey, ez, d[0], d[1], d[2], reach);
    const ent = this.game.entities.raycast(ex, ey, ez, d[0], d[1], d[2], Math.min(reach - 0.8, block ? block.t : 99), (e) => e !== this.riding && !e.def.noTarget);
    this.target = ent ? null : block; this.targetEntity = ent ? ent.e : null; this.targetDist = ent ? ent.t : block ? block.t : reach;
  }
  // primary button: attack entities, mine blocks
  primary(down, pressed, dt) {
    if (!down) { this.breaking = null; return; }
    if (this.dead || this.spectator) return;
    if (this.targetEntity) {
      this.breaking = null;
      if (pressed) this.attack(this.targetEntity);
      return;
    }
    if (pressed) { this.swing = 1; if (!this.target) this.game.sound('swing', this); }
    const t = this.target;
    if (!t) { this.breaking = null; return; }
    if (this.mineCool > 0) { this.mineCool -= dt; return; }
    const v = this.world.get(t.x, t.y, t.z), B = PH.BLOCKS[v & 1023];
    if (this.creative) { if (pressed || !this.breaking) { this.breakBlock(t.x, t.y, t.z, { creative: true }); this.mineCool = 0.2; this.breaking = {}; } else this.breaking = null; return; }
    if (this.mode !== 'survival') return;
    if (B.name === 'fire' || B.name === 'pale_fire') { this.world.set(t.x, t.y, t.z, 0); this.game.sound('fizz', t); return; }
    let br = this.breaking;
    if (!br || br.x !== t.x || br.y !== t.y || br.z !== t.z || br.v !== v) br = this.breaking = { x: t.x, y: t.y, z: t.z, v, progress: 0, hitT: 0, face: t.face };
    br.face = t.face;
    const time = breakTime(v, this.heldDef(), { delving: this.heldRune('delving'), underwater: this.headWater && !this.runeLevel('tidebreath', [36]), onGround: this.onGround || this.flying });
    br.progress += time <= 0 ? 1 : dt / time;
    br.hitT -= dt;
    if (br.hitT <= 0) { br.hitT = 0.24; this.swing = 1; this.game.blockSound('hit', v, t.x + 0.5, t.y + 0.5, t.z + 0.5); this.game.fx.blockHit(v, t); }
    if (br.progress >= 1 && time !== Infinity) { this.breakBlock(t.x, t.y, t.z, {}); this.breaking = null; this.mineCool = time <= 0 ? 0.08 : 0.16; }
  }
  breakBlock(x, y, z, o = {}) {
    const w = this.world, v = w.get(x, y, z), id = v & 1023, B = PH.BLOCKS[id];
    if (!id || (B.h < 0 && !o.creative)) return false;
    if (B.r === PH.R.LIQUID) return false;
    if (this.game.guardBlock && this.game.guardBlock(x, y, z)) { this.game.toast('Something in this place holds the stone fast', 'warn'); return false; }
    const tool = this.heldDef(), st = v >> 10;
    const tile = w.tile(x, y, z);
    this.game.fx.blockBreak(v, x, y, z);
    this.game.blockSound('break', v, x + 0.5, y + 0.5, z + 0.5);
    if (!o.creative) {
      for (const [name, n] of blockDrops(v, tool, this.rng, this.heldRune('bounty'))) this.game.dropItem(mkStack(name, n), x + 0.5, y + 0.35, z + 0.5);
      if (/_ore$/.test(B.name) && (B.name.includes('coal') || B.name.includes('sapphire') || B.name.includes('ruby') || B.name.includes('amber') || B.name.includes('quartz') || B.name.includes('sparkdust'))) this.gainXp(2 + this.rng.int(4));
      if (B.h > 0.05 && this.held() && this.held().dur !== undefined) this.wearSlot(this.sel, tool && tool.tool && tool.tool.type === 'sword' ? 2 : 1);
      this.exhaust += 0.005;
    }
    if (tile) this.game.spillTile(tile, x, y, z);
    const fluidLeft = PH.T_FLUID[id] === 1 ? PH.ID.water : (id === PH.ID.ice && !o.creative && w.id(x, y - 1, z) !== 0) ? PH.ID.water : 0;
    w.set(x, y, z, fluidLeft);
    if (B.orient === 'door') { const oy = (st & 16) ? y - 1 : y + 1; if (w.id(x, oy, z) === id) w.set(x, oy, z, 0); }
    if (B.orient === 'bed') { const f = st & 7, D = PH.DIRS[f || 4], k = (st & 8) ? -1 : 1; if (w.id(x + D[0] * k, y, z + D[2] * k) === id) w.set(x + D[0] * k, y, z + D[2] * k, 0); }
    if (id === PH.ID.piston_head) { const D = PH.DIRS[st & 7]; const bx = x - D[0], by = y - D[1], bz = z - D[2], bv = w.get(bx, by, bz); if ((bv & 1023) === PH.ID.piston || (bv & 1023) === PH.ID.sticky_piston) { if (!o.creative) this.game.dropItem(mkStack(PH.BLOCKS[bv & 1023].name), bx + 0.5, by + 0.5, bz + 0.5); w.set(bx, by, bz, 0); } }
    if ((id === PH.ID.piston || id === PH.ID.sticky_piston) && (st & 8)) { const D = PH.DIRS[st & 7]; if (w.id(x + D[0], y + D[1], z + D[2]) === PH.ID.piston_head) w.set(x + D[0], y + D[1], z + D[2], 0); }
    this.stats.mined++;
    this.game.emit('mine', { x, y, z, v, name: B.name });
    return true;
  }
  attack(e) {
    this.swing = 1;
    const s = this.held(), d = s ? ITEMS[s.name] : null;
    const base = d && d.damage ? d.damage : 1;
    const charge = PH.clamp(1 - this.attackCool / ((d && d.attackSpeed) || 0.4), 0.25, 1);
    let dmg = base * (0.3 + 0.7 * charge * charge);
    if (this.has('strength')) dmg += 3;
    dmg += this.heldRune('keen') * 1.25;
    const crit = !this.onGround && this.vy < -1 && !this.inWater && charge > 0.9;
    if (crit) dmg *= 1.5;
    this.attackCool = (d && d.attackSpeed) || 0.4;
    if (e.onAttacked && e.onAttacked(this, dmg) === false) return;
    if (e.damage(dmg, this, this.sprinting ? 'knock' : 'player')) {
      if (this.heldRune('kindle')) e.fireT = 60 + 40 * this.heldRune('kindle');
      this.game.sound(crit || dmg >= 7 ? 'hit_heavy' : 'hit', e);
      this.game.fx.hit(e, crit);
      if (crit || dmg >= 8) this.game.impact(0.8);
      if (d && d.tool) this.wearSlot(this.sel, d.tool.type === 'sword' ? 1 : 2);
      if (d && d.tool && d.tool.type === 'sword' && charge > 0.92 && this.onGround && !this.sprinting) for (const o of this.game.entities.near(e.x, e.y, e.z, 2.2, (o) => o !== e && o.def.hostile && !o.dead)) o.damage(1.5 + this.heldRune('keen') * 0.5, this, 'player');
      this.sprinting = false;
    }
    this.exhaust += 0.1;
  }

  // ------------------------------------------------------------------------------------------
  // secondary button: use, place, eat, shoot
  secondary(down, pressed, dt) {
    const s = this.held(), d = s ? ITEMS[s.name] : null;
    this.blocking = false;
    if (this.dead || this.spectator) { this.using = null; return; }
    if (this.using) {
      if (!down || this.using.sel !== this.sel) { this.releaseUse(); return; }
      this.using.t += dt;
      const u = this.using;
      if (u.kind === 'eat') {
        u.nom -= dt; if (u.nom <= 0) { u.nom = 0.22; this.game.sound('eat', this); this.game.fx.crumbs(this, u.item); }
        if (u.t > 1.55) { this.consume(); this.using = null; }
      } else if (u.kind === 'crossbow' && u.t > 1.1 / (1 + 0.3 * this.heldRune('swiftdraw')) && !s.loaded) { s.loaded = true; this.inv.remove('bolt', this.creative ? 0 : 1); this.game.sound('crossbow_load', this); this.using = null; this.useBlocked = true; }
      return;
    }
    if (!down) { this.useBlocked = false; this.placeCool = 0; return; }
    const shieldHeld = (d && d.use === 'shield') || (this.inv.get(40) && ITEMS[this.inv.get(40).name].use === 'shield' && (!d || (!d.food && d.kind !== 'block' && !d.use)));
    if (!pressed) {
      if (shieldHeld) { this.blocking = true; return; }
      // holding the button repeats block placement
      this.placeCool -= dt;
      if (this.placeCool > 0 || this.useBlocked || !d || (d.kind !== 'block' && !d.place && !d.plant)) return;
    }
    this.placeCool = 0.22;
    // 1. creatures, townsfolk and vehicles
    if (pressed && this.targetEntity && this.targetEntity.interact && this.targetEntity.interact(this, s)) { this.swing = 1; this.useBlocked = true; return; }
    // 2. interactive blocks
    const t = this.target;
    if (pressed && t && !(this.sneaking && s)) {
      const B = PH.BLOCKS[this.world.id(t.x, t.y, t.z)];
      if (B.interact && this.game.interactBlock(this, t, s)) { this.swing = 1; this.useBlocked = true; return; }
    }
    if (shieldHeld) { this.blocking = true; return; }
    if (!d) return;
    // 3. the held item
    if (d.food) { if (this.food < 20 || this.creative || d.food.effect || d.name === 'honey_bottle') { this.using = { kind: 'eat', t: 0, nom: 0, sel: this.sel, item: s.name }; return; } if (!d.plant) return; }
    if (d.kind === 'potion' || d.use === 'drink') { this.using = { kind: 'eat', t: 0, nom: 0, sel: this.sel, item: s.name }; return; }
    if (d.use === 'bow') { if (this.creative || this.inv.count('arrow')) this.using = { kind: 'bow', t: 0, sel: this.sel }; return; }
    if (d.use === 'crossbow') { if (s.loaded) { this.shoot('bolt', 38, 9 + this.heldRune('trueflight') * 1.5); s.loaded = false; this.wearSlot(this.sel, 1); this.useBlocked = true; } else if (this.creative || this.inv.count('bolt')) this.using = { kind: 'crossbow', t: 0, sel: this.sel }; return; }
    if (d.use === 'spear') { this.using = { kind: 'spear', t: 0, sel: this.sel }; return; }
    if (d.armor) { const slot = 36 + d.armor.slot, cur = this.inv.get(slot); this.inv.set(slot, s); this.inv.set(this.sel, cur); this.game.sound('equip', this); this.useBlocked = true; return; }
    if (this.game.useItem(this, s, d, t)) { this.swing = 1; return; }
    if (t && (d.kind === 'block' || d.place || d.plant)) this.place(s, d, t);
  }
  releaseUse() {
    const u = this.using; this.using = null;
    if (!u) return;
    const s = this.inv.get(u.sel); if (!s || u.sel !== this.sel) return;
    if (u.kind === 'bow') {
      const full = 1.0 / (1 + 0.28 * this.heldRune('swiftdraw'));
      const k = Math.min(1, u.t / full);
      if (k < 0.15) return;
      if (!this.creative) this.inv.remove('arrow', 1);
      this.shoot('arrow', 14 + 26 * k, 2 + 7 * k * k + this.heldRune('trueflight') * 1.4, { fire: this.heldRune('kindle') > 0, crit: k >= 1 });
      this.wearSlot(this.sel, 1);
    } else if (u.kind === 'spear' && u.t > 0.25) {
      const d = ITEMS[s.name];
      this.shoot('spear', 24, d.damage + this.heldRune('keen') * 1.2, { item: Object.assign(cloneStack(s), { n: 1 }) });
      if (!this.creative) this.inv.take(this.sel, 1);
    }
  }
  shoot(kind, speed, damage, o = {}) {
    const [ex, ey, ez] = this.eyePos(), d = this.lookDir();
    const e = this.game.entities.spawn('projectile', ex + d[0] * 0.4, ey - 0.12 + d[1] * 0.4, ez + d[2] * 0.4, { kind, damage });
    e.vx = d[0] * speed; e.vy = d[1] * speed; e.vz = d[2] * speed; e.owner = this; e.fire = o.fire; e.stack = o.item || null; e.pickup = !this.creative;
    this.game.sound(kind === 'spear' ? 'throw' : kind === 'bolt' ? 'crossbow' : 'bow', this);
    this.swing = 1;
  }
  consume() {
    const s = this.held(); if (!s) return;
    const d = ITEMS[s.name];
    if (d.food) { this.food = Math.min(20, this.food + d.food.hunger); this.sat = Math.min(this.food, this.sat + d.food.sat); if (d.food.effect) this.addEffect(d.food.effect[0], d.food.effect[1]); }
    if (d.potion) { this.addEffect(d.potion.effect, d.potion.dur || 1); this.game.emit('drink_potion', { effect: d.potion.effect }); }
    if (d.clears) this.effects.clear();
    this.game.sound(d.potion || d.use === 'drink' ? 'gulp' : 'burp', this);
    this.game.emit('eat', { item: s.name });
    if (this.creative) return;
    const back = d.leaves || (d.name === 'milk_bucket' ? 'bucket' : d.name === 'water_bottle' ? 'glass_bottle' : null);
    if (s.n > 1) { s.n--; if (back) this.give(mkStack(back)); } else this.inv.set(this.sel, back ? mkStack(back) : null);
    this.inv.version++;
  }
  // put a block into the world with the right orientation
  place(s, d, t) {
    const w = this.world;
    let name = d.place || d.plant || (d.kind === 'block' ? PH.BLOCKS[d.block].name : null);
    if (!name) return false;
    const id = PH.ID[name], B = PH.BLOCKS[id];
    const tv = w.get(t.x, t.y, t.z), tid = tv & 1023, TB = PH.BLOCKS[tid];
    const fy = t.point[1] - t.y;
    // stacking: slabs combine, snow piles up
    if (B.orient === 'slab' && tid === id && !(tv >> 10 & 2)) { const top = (tv >> 10) & 1; if ((!top && t.face === 2) || (top && t.face === 3)) { const base = PH.SHAPED.find(x => x[0] + '_slab' === name)[1]; w.set(t.x, t.y, t.z, PH.ID[base]); this.afterPlace(s, PH.ID[base], t.x, t.y, t.z); return true; } }
    if (id === PH.ID.snow_layer && tid === id && ((tv >> 10) & 7) < 7) { const k = ((tv >> 10) & 7) + 1; w.set(t.x, t.y, t.z, k === 7 ? PH.ID.snow_block : id | (k << 10)); this.afterPlace(s, id, t.x, t.y, t.z); return true; }
    const replaceTarget = TB.repl && tid !== PH.ID.water && tid !== PH.ID.lava && tid !== id;
    const D = PH.DIRS[t.face];
    const x = replaceTarget ? t.x : t.x + D[0], y = replaceTarget ? t.y : t.y + D[1], z = replaceTarget ? t.z : t.z + D[2];
    if (y < -64 || y > 255) return false;
    const cur = w.id(x, y, z);
    if (cur && !PH.BLOCKS[cur].repl) return false;
    const look = lookFaceOf(this.yaw), back = look ^ 1;
    const face6 = this.pitch < -0.85 ? 2 : this.pitch > 0.85 ? 3 : back;
    let st = 0;
    const upper = t.face === 3 || (t.face !== 2 && fy > 0.5);
    switch (B.orient) {
      case 'axis': st = t.face < 2 ? 1 : t.face > 3 ? 2 : 0; break;
      case 'facing': st = back; break;
      case 'facing6': st = id === PH.ID.hopper ? (t.face === 2 || t.face === 3 ? 3 : t.face ^ 1) : face6; break;
      case 'slab': st = (upper ? 1 : 0); break;
      case 'stairs': st = back | (upper ? 8 : 0); break;
      case 'door': st = back; break;
      case 'trapdoor': st = (t.face === 2 || t.face === 3 ? back : t.face) | (upper ? 16 : 0); break;
      case 'bed': st = look; break;
    }
    if (id === PH.ID.relay) st = look;
    const attach = t.face === 2 || replaceTarget ? 2 : t.face === 3 ? 3 : t.face ^ 1;
    if (id === PH.ID.torch || id === PH.ID.spark_torch) { if (attach === 3) return false; st = attach; }
    if (id === PH.ID.lever || id === PH.ID.stone_button) st = attach;
    if (id === PH.ID.lantern) st = t.face === 3 ? 8 : 0;
    if (B.r === PH.R.WALL) { if (t.face === 2 || t.face === 3) return false; st = t.face ^ 1; }
    if (id === PH.ID.sign) st = (t.face === 2 ? back : (t.face ^ 1) | 8);
    if (id === PH.ID.rail || id === PH.ID.powered_rail) st = (look < 2) ? 1 : 0;
    if (B.snd === 'leaves' && /_leaves$/.test(B.name)) st = 1; // placed leaves never decay
    const v = id | (st << 10);
    if (!this.game.mech.canStay(w, x, y, z, v)) return false;
    // never place a solid block inside somebody
    const boxes = [];
    if (B.solid) {
      if (B.col) for (const b of B.col(st, 0)) boxes.push(b); else if (B.boxes) boxes.push(...B.boxes(st, 0)); else boxes.push([0, 0, 0, 16, 16, 16]);
      const hits = (e, hw, h) => boxes.some(b => e.x + hw > x + b[0] / 16 && e.x - hw < x + b[3] / 16 && e.y + h > y + b[1] / 16 && e.y < y + b[4] / 16 && e.z + hw > z + b[2] / 16 && e.z - hw < z + b[5] / 16);
      if (!this.spectator && hits(this, this.hw, this.h)) return false;
      if (this.game.entities.list.some(e => !e.removed && !e.def.noCollide && hits(e, e.hw, e.h))) return false;
    }
    if (B.orient === 'door') { if (w.id(x, y + 1, z) && !PH.BLOCKS[w.id(x, y + 1, z)].repl) return false; w.set(x, y, z, v, { noUpdate: true }); w.set(x, y + 1, z, id | ((st | 16) << 10)); }
    else if (B.orient === 'bed') { const L = PH.DIRS[look], hx = x + L[0], hz = z + L[2]; if (w.id(hx, y, hz) && !PH.BLOCKS[w.id(hx, y, hz)].repl) return false; if (!PH.T_SOLID[w.id(hx, y - 1, hz)]) return false; w.set(x, y, z, v, { noUpdate: true }); w.set(hx, y, hz, id | ((st | 8) << 10)); }
    else w.set(x, y, z, PH.T_FLUID[id] === 1 && cur !== PH.ID.water ? 0 : v);
    this.afterPlace(s, id, x, y, z);
    return true;
  }
  afterPlace(s, id, x, y, z) {
    this.swing = 1;
    this.game.blockSound('place', id, x + 0.5, y + 0.5, z + 0.5);
    this.stats.placed++;
    this.game.emit('place', { x, y, z, id, name: PH.BLOCKS[id].name });
    if (!this.creative) { s.n--; if (s.n <= 0) this.inv.set(this.sel, null); this.inv.version++; }
    if (PH.BLOCKS[id].interact === 'sign') this.game.editSign(x, y, z);
  }

  save() {
    return { x: this.x, y: this.y, z: this.z, yaw: this.yaw, pitch: this.pitch, mode: this.mode, hp: this.hp, food: this.food, sat: this.sat, air: this.air, xp: this.xp, level: this.level, spawn: this.spawn, flying: this.flying, sel: this.sel, inv: this.inv.save(), effects: [...this.effects], stats: this.stats, fire: this.fire, exhaust: this.exhaust };
  }
  load(d) {
    this.teleport(d.x, d.y, d.z);
    for (const k of ['yaw', 'pitch', 'mode', 'hp', 'food', 'sat', 'air', 'xp', 'level', 'spawn', 'flying', 'sel', 'fire', 'exhaust']) if (d[k] !== undefined) this[k] = d[k];
    this.inv.load(d.inv); this.effects = new Map(d.effects || []); Object.assign(this.stats, d.stats || {});
    this.dead = this.hp <= 0;
  }
}
