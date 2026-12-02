// ---------------------------------------------------------------------------------------------
// SPECIES AND BEHAVIOUR. 22 animals, 17 hostile creatures, taming, breeding, riding, spawning.
// ---------------------------------------------------------------------------------------------
const BRAIN = {
  // pick a standable point near a centre
  randomPoint(e, cx, cz, r, opts = {}) {
    const w = e.mgr.world;
    for (let k = 0; k < 6; k++) {
      const x = Math.floor(cx + e.rng.range(-r, r)), z = Math.floor(cz + e.rng.range(-r, r));
      if (opts.water) { const y = Math.floor(e.y + e.rng.range(-3, 3)); if (w.id(x, y, z) === PH.ID.water && w.id(x, y + 1, z) === PH.ID.water) return { x: x + 0.5, y: y + 0.2, z: z + 0.5 }; continue; }
      for (let y = Math.floor(e.y) + 3; y >= Math.floor(e.y) - 5; y--) if (PATH.node(w, x, y, z, Math.ceil(e.h - 0.05), false, false) && PH.T_SOLID[w.id(x, y - 1, z)]) return { x: x + 0.5, y, z: z + 0.5 };
    }
    return null;
  },
  wander(e, radius = 8, chance = 0.012, speed) {
    const a = e.ai;
    if (a.path) return;
    if (e.rng() > chance) return;
    const home = e.home && Math.hypot(e.x - e.home.x, e.z - e.home.z) > (e.homeRange || 24) ? e.home : e;
    const p = this.randomPoint(e, home.x, home.z, radius);
    if (p) e.goTo(p.x, p.y, p.z, speed || e.def.speed * 0.55);
  },
  idleLook(e) {
    const p = e.mgr.game.player;
    if (e.ai.lookT > 0) { e.ai.lookT--; const t = e.ai.lookAt || p; if (t) e.lookAt(t.x, (t.eyeY ? t.eyeY() : t.y + 1.6), t.z, 0.14); }
    else { e.headYaw *= 0.9; e.headPitch *= 0.9; if (e.rng() < 0.006 && p && e.distTo(p) < 7) { e.ai.lookT = 30 + e.rng.int(50); e.ai.lookAt = p; } else if (e.rng() < 0.008) { e.ai.lookT = 20 + e.rng.int(30); e.ai.lookAt = { x: e.x + e.rng.range(-5, 5), y: e.y + 1, z: e.z + e.rng.range(-5, 5) }; } }
  },
  flee(e, from, speed, dist = 12) {
    const a = e.ai;
    if (a.path && a.fleeing > 0) { a.fleeing--; return; }
    const ang = Math.atan2(e.x - from.x, e.z - from.z) + e.rng.range(-0.8, 0.8);
    const p = this.randomPoint(e, e.x + Math.sin(ang) * dist, e.z + Math.cos(ang) * dist, 3);
    if (p) { e.goTo(p.x, p.y, p.z, speed); a.fleeing = 14; }
  },
  chase(e, t, speed) { if (e.ai.repath <= 0 || !e.ai.path) e.goTo(t.x, t.y, t.z, speed); else if (e.distTo(t) < 2.2) { const d = Math.hypot(t.x - e.x, t.z - e.z) || 1; e.ai.path = [[t.x, t.y, t.z]]; e.ai.pi = 0; e.ai.speed = speed; } },
  // strike when in reach, with a visible wind-up
  melee(e, t, dmg, reach, cool = 24) {
    const d = Math.hypot(t.x - e.x, t.z - e.z), dy = t.y - e.y;
    if (e.ai.wind > 0) {
      e.turnToward(t.x, t.z, 0.5);
      if (--e.ai.wind === 0) {
        if (d < reach + 0.55 && dy < e.h + 0.6 && dy > -2 && !t.dead) {
          const ok = t.damage(dmg, t === e.mgr.game.player ? 'mob' : e, t === e.mgr.game.player ? e : 'mob');
          if (ok && e.def.onHit) e.def.onHit(e, t);
        }
        e.ai.cool = cool;
      }
      return true;
    }
    if (d < reach + t.hw * 0.4 && dy < e.h && dy > -1.8 && e.ai.cool <= 0 && PHYS.sees(e.mgr.world, { x: e.x, y: e.eyeY(), z: e.z }, { x: t.x, y: t.y + 1, z: t.z })) { e.ai.wind = 6; e.anim.attack = 1; e.mgr.game.sound('mob_attack', e, { species: e.type }); return true; }
    return false;
  },
  canSee(e, t, range) {
    if (!t || t.dead || t.spectator || t.creative) return false;
    let r = range;
    if (t.has && t.has('invisibility')) r = 3;
    if (t.sneaking) r *= 0.65;
    if (Math.hypot(t.x - e.x, t.y - e.y, t.z - e.z) > r) return false;
    return PHYS.sees(e.mgr.world, { x: e.x, y: e.eyeY(), z: e.z }, { x: t.x, y: t.y + (t.eye || 1.4), z: t.z });
  },
  // hostile targeting with memory and a leash back to where it started
  acquire(e, range, villagersToo) {
    const g = e.mgr.game, p = g.player, a = e.ai;
    if (g.state.difficulty === 'peaceful') { a.target = null; return null; }
    if (a.target && (a.target.dead || a.target.removed || (a.target === p && (p.creative || p.spectator)))) a.target = null;
    if (e.age % 10 === 0 || !a.target) {
      if (!a.target) {
        if (this.canSee(e, p, range)) { a.target = p; a.memory = 120; g.sound('mob_alert', e, { species: e.type }); }
        else if (villagersToo && e.age % 20 === 0) { const v = e.mgr.nearest(e.x, e.y, e.z, range, o => (o.type === 'villager' || o.type === 'hearthguard') && !o.dead); if (v) { a.target = v; a.memory = 120; } }
      } else if (this.canSee(e, a.target, range * 1.35)) a.memory = 120;
      else if ((a.memory -= 10) <= 0) a.target = null;
    }
    if (a.target && e.home && Math.hypot(e.x - e.home.x, e.z - e.home.z) > (e.homeRange || 56)) { a.target = null; e.goTo(e.home.x, e.home.y, e.home.z, e.def.speed); }
    return a.target;
  },
  // burn away in direct sunlight
  sunlight(e, rate = 1) {
    const g = e.mgr.game, w = e.mgr.world;
    if (w.dim !== 0 || e.age % 10 !== 0 || e.persistent) return false;
    const t = g.state.dayTime;
    if (t < 0.02 || t > 0.5 || g.weather.level > 0.5 || e.inWater) return false;
    if (w.skyLight(Math.floor(e.x), Math.floor(e.y + e.h), Math.floor(e.z)) >= 15) { e.damage(rate, null, 'sunlight'); g.fx.smoke(e.x, e.y + e.h * 0.6, e.z, 4, true); return true; }
    return false;
  },
};

// ---- animals -------------------------------------------------------------------------------------
function animalAI(e) {
  const g = e.mgr.game, p = g.player, def = e.def, a = e.ai;
  if (e.loveT > 0) e.loveT--; if (e.breedCool > 0) e.breedCool--;
  if (e.baby && --e.growT <= 0) { e.baby = false; e.hw = def.w / 2 * e.scale; e.h = def.h * e.scale; }
  if (e.rider) { rideControl(e); return; }
  if (e.leashed) { const d = e.distTo(p); if (d > 12) { e.leashed = false; g.dropItem(mkStack('lead'), e.x, e.y + 1, e.z); } else if (d > 3.2) BRAIN.chase(e, p, def.speed * 1.1); else e.stop(); BRAIN.idleLook(e); return; }
  if (e.panic > 0) { e.panic--; BRAIN.flee(e, e.threat || p, def.speed * 1.9, 10); return; }
  if (e.sitting) { e.stop(); BRAIN.idleLook(e); return; }
  // tamed companions follow their owner and fight beside them
  if (e.tamed && (def.pet)) {
    const foe = g.petTarget && !g.petTarget.dead && def.fights ? g.petTarget : null;
    if (foe && e.distTo(foe) < 20) { BRAIN.chase(e, foe, def.speed * 1.5); BRAIN.melee(e, foe, def.dmg || 3, 1.3, 20); return; }
    const d = e.distTo(p);
    if (d > 28 && p.onGround) { const q = BRAIN.randomPoint(e, p.x, p.z, 3); if (q) { e.x = e.px = q.x; e.y = e.py = q.y; e.z = e.pz = q.z; e.stop(); } }
    else if (d > 4.5) BRAIN.chase(e, p, def.speed * (d > 10 ? 1.6 : 1.1));
    else if (d < 2.5) e.stop();
    BRAIN.idleLook(e); return;
  }
  // follow someone holding favourite food
  const held = p && p.held();
  if (held && def.food && def.food.includes(held.name) && !def.timid && e.distTo(p) < 9 && !p.spectator) { if (e.distTo(p) > 2.2) BRAIN.chase(e, p, def.speed * 0.9); else e.stop(); e.lookAt(p.x, p.y + 1.5, p.z); return; }
  // mating
  if (e.loveT > 0) {
    const mate = e.mgr.nearest(e.x, e.y, e.z, 10, o => o !== e && o.type === e.type && o.loveT > 0 && !o.baby && !o.dead);
    if (mate) {
      BRAIN.chase(e, mate, def.speed * 0.8);
      if (e.distTo(mate) < 1.5 + e.hw * 2 && e.id < mate.id) {
        const baby = e.mgr.spawn(e.type, (e.x + mate.x) / 2, e.y + 0.1, (e.z + mate.z) / 2, { baby: true });
        baby.growT = 20 * 240; baby.persistent = true; e.persistent = mate.persistent = true;
        e.loveT = mate.loveT = 0; e.breedCool = mate.breedCool = 20 * 180;
        g.fx.hearts(e, 10); g.sound('breed', e); g.player && g.player.gainXp(3); g.emit('breed', { type: e.type });
      }
    }
    if (e.age % 12 === 0) g.fx.hearts(e, 1);
    return;
  }
  // wary species keep their distance
  if (def.timid && p && !p.spectator && e.distTo(p) < (p.sneaking ? 3.5 : def.timid)) { BRAIN.flee(e, p, def.speed * 1.7, 12); return; }
  // predators hunt
  if (def.hunts && !e.baby && !e.tamed) {
    if (e.prey && (e.prey.dead || e.prey.removed)) e.prey = null;
    if (!e.prey && e.age % 40 === 0 && e.rng() < 0.12) e.prey = e.mgr.nearest(e.x, e.y, e.z, 12, o => def.hunts.includes(o.type) && !o.persistentPen);
    if (e.prey) { BRAIN.chase(e, e.prey, def.speed * 1.45); BRAIN.melee(e, e.prey, def.dmg || 2, 1.1, 30); return; }
  }
  // herds drift together
  if (def.herd && !a.path && e.rng() < 0.012) {
    let cx = 0, cz = 0, n = 0;
    for (const o of e.mgr.near(e.x, e.y, e.z, 16, o => o.type === e.type && o !== e)) { cx += o.x; cz += o.z; n++; }
    if (n && Math.hypot(cx / n - e.x, cz / n - e.z) > 5) { const q = BRAIN.randomPoint(e, cx / n, cz / n, 3); if (q) { e.goTo(q.x, q.y, q.z, def.speed * 0.55); return; } }
  }
  // grazing: lower the head, and sheep eat grass to regrow wool
  if (def.grazes) {
    if (a.graze > 0) { a.graze--; e.anim.graze = Math.min(1, (e.anim.graze || 0) + 0.15); e.stop(); if (a.graze === 8) { const w = e.mgr.world, x = Math.floor(e.x), y = Math.floor(e.y - 0.2), z = Math.floor(e.z); if (e.sheared) { e.sheared = false; e.recolor = woolRecolor(e); if (w.id(x, y, z) === PH.ID.grass_block && !g.world.film) w.set(x, y, z, PH.ID.dirt); } } return; }
    e.anim.graze = Math.max(0, (e.anim.graze || 0) - 0.12);
    if (e.rng() < (e.sheared ? 0.012 : 0.004)) { a.graze = 40 + e.rng.int(40); return; }
  }
  BRAIN.wander(e, 9, 0.01);
  BRAIN.idleLook(e);
}
function rideControl(e) {
  const input = e.input, r = e.rider; if (!input || !r) return;
  if (!e.tamed) { // an untamed horse bucks until it accepts a rider
    e.anim.rear = Math.max(0, Math.sin(e.age * 0.25)) * 0.8; e.stop();
    if (e.age % 20 === 0) { e.temper = (e.temper || 0) + 1 + e.rng.int(3); if (e.temper > 7 + e.rng.int(5)) { e.tamed = true; e.persistent = true; e.anim.rear = 0; e.mgr.game.fx.hearts(e, 12); e.mgr.game.toast('The horse accepts you. A saddle lets you steer.', 'good'); e.mgr.game.emit('tame', { type: e.type }); } else if (e.rng() < 0.3) { r.dismount(); e.mgr.game.fx.puff(e.x, e.y + 1, e.z, [0.7, 0.6, 0.5], 8); } }
    return;
  }
  e.anim.rear = 0;
  if (!e.saddled) { BRAIN.wander(e, 7, 0.02); return; }
  const f = (input.f ? 1 : 0) - (input.b ? 0.45 : 0), s = (input.r ? 1 : 0) - (input.l ? 1 : 0);
  e.yaw += Math.atan2(Math.sin(r.yaw + Math.PI - e.yaw), Math.cos(r.yaw + Math.PI - e.yaw)) * 0.3;
  const sp = e.def.rideSpeed * (input.sprint ? 1.25 : 1);
  if (f || s) { const dx = Math.sin(e.yaw), dz = Math.cos(e.yaw); e.ai.path = [[e.x + (dx * f - dz * s * 0.5) * 3, e.y, e.z + (dz * f + dx * s * 0.5) * 3]]; e.ai.pi = 0; e.ai.speed = sp * Math.abs(f || 0.5); e.ai.stuck = 0; } else e.stop();
  if (input.jump && e.onGround) { e.vy = 11; e.onGround = false; }
}
const woolRecolor = (e) => { const dye = PH.DYES.find(d => d[0] === (e.wool || 'white')); const c = e.wool && e.wool !== 'white' ? dye[1] : '#ece7da'; if (e.sheared) { const skin = { a: C3('#d8b8a8'), b: C3('#c8a898'), pat: PAT.skin, flags: 0 }; return { wool: skin, body: skin }; } const m = { a: C3(c), b: C3(PH.shade(c, -0.14)), pat: PAT.wool, flags: BF.fur }; return { wool: m, body: m }; };

// interactions shared by animals
function animalInteract(p, s) {
  const e = this, g = e.mgr.game, def = e.def, name = s && s.name, use = () => { if (!p.creative) p.inv.take(p.sel, 1); };
  if (e.dead) return false;
  if (name === 'lead' && def.leashable !== false && !e.leashed) { e.leashed = true; e.persistent = true; use(); g.sound('equip', e); return true; }
  if (e.leashed && !name) { e.leashed = false; g.dropItem(mkStack('lead'), e.x, e.y + 1, e.z); return true; }
  if (e.type === 'sheep') {
    if (name === 'shears' && !e.sheared && !e.baby) { e.sheared = true; e.recolor = woolRecolor(e); const n = 1 + e.rng.int(3); g.dropItem(mkStack((e.wool || 'white') + '_wool', n), e.x, e.y + 1, e.z); p.wearSlot(p.sel); g.sound('shear', e); g.emit('shear', {}); return true; }
    if (s && ITEMS[name].dye && e.wool !== ITEMS[name].dye) { e.wool = ITEMS[name].dye; e.recolor = woolRecolor(e); use(); g.fx.sparkle(e.x, e.y + 0.9, e.z, e.recolor.wool.a); return true; }
  }
  if (e.type === 'cow' && name === 'bucket' && !e.baby) { use(); p.give(mkStack('milk_bucket')); g.sound('milk', e); g.emit('milk', {}); return true; }
  if (def.tameItem && !e.tamed && def.tameItem.includes(name)) {
    use(); e.persistent = true;
    if (e.rng() < 0.4) { e.tamed = true; e.sitting = false; e.ai.target = null; e.angry = 0; g.fx.hearts(e, 10); g.sound('tame', e); g.toast('The ' + def.name.toLowerCase() + ' is now your companion', 'good'); g.emit('tame', { type: e.type }); if (e.type === 'wolf' || e.type === 'cat') { e.maxHp = 20; e.hp = 20; e.recolor = {}; } } else g.fx.smoke(e.x, e.y + e.h, e.z, 5);
    return true;
  }
  if (e.tamed && def.pet && name && def.food && def.food.includes(name) && e.hp < e.maxHp) { use(); e.hp = Math.min(e.maxHp, e.hp + 6); g.fx.hearts(e, 3); return true; }
  if (name && def.food && def.food.includes(name) && def.breeds && !e.baby && !(e.loveT > 0) && !(e.breedCool > 0)) { use(); e.loveT = 600; e.persistent = true; g.fx.hearts(e, 6); g.sound('eat', e); return true; }
  if (e.baby && name && def.food && def.food.includes(name)) { use(); e.growT -= 600; g.fx.sparkle(e.x, e.y + 0.6, e.z, [0.6, 1, 0.5], 6); return true; }
  if (def.rideable && !e.baby) {
    if (name === 'saddle' && e.tamed && !e.saddled) { e.saddled = true; use(); g.sound('equip', e); g.emit('saddle', {}); return true; }
    if (!e.rider && !p.sneaking) { p.mount(e); g.emit('ride', { type: e.type }); return true; }
  }
  if (e.tamed && def.pet) { e.sitting = !e.sitting; e.stop(); g.toast(def.name + (e.sitting ? ' sits and waits' : ' follows you')); return true; }
  return false;
}
function animalHurt(e, source, cause) {
  const g = e.mgr.game;
  if (e.def.neutral && source && source !== e) { e.angry = 600; e.ai.target = source; for (const o of e.mgr.near(e.x, e.y, e.z, 14, o => o.type === e.type && !o.tamed)) { o.angry = 600; o.ai.target = source; } }
  else { e.panic = 70; e.threat = source && source.x !== undefined ? source : g.player; }
  if (source === g.player && !e.def.hostile) g.petTarget = e;
}
function neutralAI(e) {
  const a = e.ai;
  if (e.angry > 0 && !e.tamed) { e.angry--; const t = a.target; if (t && !t.dead && !t.creative && e.distTo(t) < 24) { BRAIN.chase(e, t, e.def.speed * 1.45); BRAIN.melee(e, t, e.def.dmg, e.def.reach || 1.4, 26); e.lookAt(t.x, t.y + 1, t.z); return; } e.angry = 0; }
  // bears defend their cubs
  if (e.def.guardsYoung && !e.baby && e.age % 20 === 0) { const p = e.mgr.game.player; if (p && !p.creative && e.distTo(p) < 6 && e.mgr.nearest(e.x, e.y, e.z, 8, o => o.type === e.type && o.baby)) { e.angry = 300; a.target = p; } }
  animalAI(e);
}

function flyerAI(e) {
  const g = e.mgr.game, a = e.ai, def = e.def, w = e.mgr.world;
  if (e.sitting) { e.flying = false; e.stop(); BRAIN.idleLook(e); return; }
  if (e.tamed && def.pet) { const p = g.player, d = e.distTo(p); e.flying = true; if (d > 3.5) { e.ai.path = [[p.x + Math.sin(e.age * 0.05) * 1.6, p.y + 2, p.z + Math.cos(e.age * 0.05) * 1.6]]; e.ai.pi = 0; e.ai.speed = def.speed * 1.6; } return; }
  if (e.angry > 0 && a.target && !a.target.dead) { e.angry--; e.ai.path = [[a.target.x, a.target.y + 1, a.target.z]]; e.ai.pi = 0; e.ai.speed = def.speed * 1.5; if (e.distTo(a.target) < 1.4 && e.ai.cool <= 0) { if (a.target.damage(1, 'mob', e) && a.target.addEffect) a.target.addEffect('poison', 4); e.ai.cool = 40; e.angry = 0; } return; }
  const night = g.isNight();
  const asleep = def.nocturnal ? !night : def.diurnal && night;
  if (asleep && e.onGround) { e.flying = false; e.stop(); return; }
  if (!a.path || e.rng() < 0.012) {
    let tx = e.x + e.rng.range(-7, 7), tz = e.z + e.rng.range(-7, 7), ty;
    const home = e.home;
    if (home && Math.hypot(e.x - home.x, e.z - home.z) > (e.homeRange || 18)) { tx = home.x + e.rng.range(-4, 4); tz = home.z + e.rng.range(-4, 4); }
    const gy = w.topY(Math.floor(tx), Math.floor(tz), false) + 1;
    ty = gy + (def.lowFlyer ? e.rng.range(0.2, 2.2) : e.rng.range(1, 5.5));
    if (w.dim !== 0 || w.skyLight(Math.floor(e.x), Math.floor(e.y), Math.floor(e.z)) < 8) ty = e.y + e.rng.range(-2, 2);
    // perch now and then
    if (def.perches && e.rng() < 0.18) ty = gy;
    a.path = [[tx, ty, tz]]; a.pi = 0; a.speed = def.speed * e.rng.range(0.5, 1);
  }
  e.flying = !(def.perches && e.onGround && e.rng() < 0.97);
  if (def.glows && !night && w.skyLight(Math.floor(e.x), Math.floor(e.y), Math.floor(e.z)) > 12 && e.rng() < 0.01 && !e.persistent) e.removed = true;
}
function swimAI(e) {
  const g = e.mgr.game, a = e.ai, def = e.def;
  if (!e.inWater) { e.flying = false; if (e.onGround && e.rng() < 0.2) { e.vy = 3 + e.rng() * 2; e.vx = e.rng.range(-1, 1); e.vz = e.rng.range(-1, 1); } return; }
  if (e.panic > 0) e.panic--;
  const p = g.player;
  if (def.schools && !e.panic && e.age % 6 === 0) {
    let cx = 0, cy = 0, cz = 0, n = 0;
    for (const o of e.mgr.near(e.x, e.y, e.z, 7, o => o.type === e.type && o !== e && o.inWater)) { cx += o.x; cy += o.y; cz += o.z; n++; }
    if (n && Math.hypot(cx / n - e.x, cz / n - e.z) > 1.6) { a.path = [[cx / n + e.rng.range(-1.5, 1.5), cy / n + e.rng.range(-0.6, 0.6), cz / n + e.rng.range(-1.5, 1.5)]]; a.pi = 0; a.speed = def.speed * 0.8; return; }
  }
  if (def.playful && p && p.riding && p.riding.type === 'boat' && e.distTo(p) < 20) { a.path = [[p.x + Math.sin(e.age * 0.07 + e.id) * 4, p.y - 0.6, p.z + Math.cos(e.age * 0.07 + e.id) * 4]]; a.pi = 0; a.speed = 8; }
  if (def.playful && e.rng() < 0.006 && PHYS.fluidAt(e.mgr.world, e.x, e.y + 1.6, e.z) === 0) { e.vy = 9.5; e.inWater = false; g.splash(e.x, e.y + 1, e.z); return; }
  if (p && e.distTo(p) < 2.6 && p.inWater && !def.playful) e.panic = 20;
  if (!a.path || e.rng() < 0.02 || (e.panic > 0 && e.rng() < 0.15)) {
    const q = BRAIN.randomPoint(e, e.x, e.z, e.panic ? 9 : 6, { water: true });
    if (q) { a.path = [[q.x, q.y, q.z]]; a.pi = 0; a.speed = def.speed * (e.panic ? 2 : 0.6); }
  }
}
function hopAI(e) {
  const p = e.mgr.game.player;
  if (e.type === 'frog' && e.age % 30 === 0) { const fly = e.mgr.nearest(e.x, e.y, e.z, 3, o => o.type === 'firefly' || o.type === 'butterfly'); if (fly && e.rng() < 0.4) { e.mgr.game.fx.beam([e.x, e.y + 0.3, e.z], [fly.x, fly.y + 0.1, fly.z], [1, 0.45, 0.55], 5); fly.removed = true; e.anim.attack = 1; } }
  animalAI(e);
  if (e.onGround && e.ai.path && e.rng() < 0.25) { e.vy = e.type === 'frog' ? 6 : 4.8; e.onGround = false; }
}

// ---- hostile behaviours: each creature fights its own way ----------------------------------------
const HOSTILE = {
  // stalks quietly, flees bright light, melts in the sun
  gloamling(e) {
    if (BRAIN.sunlight(e, 4)) return;
    const w = e.mgr.world, light = w.blockLight(Math.floor(e.x), Math.floor(e.y + 1), Math.floor(e.z));
    if (light >= 11 && !e.raid) { BRAIN.flee(e, e.mgr.game.player, e.def.speed * 1.5, 9); if (e.age % 8 === 0) e.mgr.game.fx.smoke(e.x, e.y + 1, e.z, 2, true); return; }
    const cat = e.age % 12 === 0 ? e.mgr.nearest(e.x, e.y, e.z, 7, o => o.type === 'cat') : null;
    if (cat) { e.shy = 40; e.shyOf = cat; } if (e.shy > 0) { e.shy--; BRAIN.flee(e, e.shyOf, e.def.speed * 1.4, 8); return; }
    const t = BRAIN.acquire(e, 22, true);
    if (!t) { BRAIN.wander(e); BRAIN.idleLook(e); return; }
    const d = e.distTo(t);
    e.lookAt(t.x, t.y + 1.5, t.z, 0.3);
    if (!BRAIN.melee(e, t, 4, 1.35)) BRAIN.chase(e, t, d > 7 ? e.def.speed * 0.55 : e.def.speed * 1.25);
  },
  // archer: keeps its distance, strafes, draws visibly before loosing
  rattlebones(e) {
    if (BRAIN.sunlight(e, 2)) return;
    const t = BRAIN.acquire(e, 24, true);
    if (!t) { e.anim.aim = 0; BRAIN.wander(e); return; }
    const d = e.distTo(t), see = BRAIN.canSee(e, t, 26);
    e.lookAt(t.x, t.y + 1.2, t.z, 0.4);
    if (!see || d > 15) { e.anim.aim = 0; e.ai.draw = 0; BRAIN.chase(e, t, e.def.speed); return; }
    e.turnToward(t.x, t.z, 0.4);
    if (d < 5) BRAIN.flee(e, t, e.def.speed, 6); else if (e.age % 30 === 0) { const side = e.rng() < 0.5 ? 1 : -1, ang = Math.atan2(t.x - e.x, t.z - e.z) + side * 1.57; e.goTo(e.x + Math.sin(ang) * 3, e.y, e.z + Math.cos(ang) * 3, e.def.speed * 0.6); }
    if (e.ai.cool <= 0) {
      e.anim.aim = 1; e.ai.draw = (e.ai.draw || 0) + 1;
      if (e.ai.draw === 4) e.mgr.game.sound('bow_draw', e);
      if (e.ai.draw > 22) { shootAt(e, t, 'arrow', 24, 3.4, 1.35); e.ai.draw = 0; e.ai.cool = 34 + e.rng.int(20); e.anim.aim = 0; e.mgr.game.sound('bow', e); }
    }
  },
  delve_centipede(e) {
    const t = BRAIN.acquire(e, 16);
    if (!t) { BRAIN.wander(e, 7, 0.03, e.def.speed * 0.5); return; }
    // skitters in bursts and weaves from side to side
    if (!BRAIN.melee(e, t, 3, 1.5, 28)) { if (e.age % 8 === 0) { const side = Math.sin(e.age * 0.12) * 2.4, ang = Math.atan2(t.x - e.x, t.z - e.z); const d = e.distTo(t); e.goTo(t.x + (d > 4 ? Math.cos(ang) * side : 0), t.y, t.z - (d > 4 ? Math.sin(ang) * side : 0), e.def.speed * ((e.age % 60) < 40 ? 1.4 : 0.5)); } }
  },
  // puffs clouds of sleep spores when anything comes close
  sporecap(e) {
    const t = BRAIN.acquire(e, 14);
    if (!t) { BRAIN.wander(e, 5, 0.008, e.def.speed * 0.6); return; }
    const d = e.distTo(t);
    if (e.ai.wind > 0) { e.ai.wind--; e.anim.attack = 1; if (e.ai.wind % 4 === 0) e.mgr.game.fx.spores(e.x, e.y + 1, e.z, 8); if (e.ai.wind === 0) { e.mgr.game.fx.spores(e.x, e.y + 0.9, e.z, 60); e.mgr.game.sound('spore_burst', e); if (e.distTo(t) < 4 && t.addEffect) { t.addEffect('sleep', 4); t.addEffect('slowness', 5); t.damage(1, 'mob', e); } e.ai.cool = 90; } return; }
    if (d < 3.4 && e.ai.cool <= 0) { e.ai.wind = 22; e.stop(); return; }
    if (e.ai.cool > 40 && d < 7) BRAIN.flee(e, t, e.def.speed, 6); else BRAIN.chase(e, t, e.def.speed);
  },
  // slow and heavy; flings mud that slows you
  bog_shambler(e) {
    const t = BRAIN.acquire(e, 18, true);
    if (!t) { BRAIN.wander(e, 5, 0.007); return; }
    const d = e.distTo(t); e.lookAt(t.x, t.y + 1, t.z);
    if (BRAIN.melee(e, t, 5, 1.6, 32)) return;
    if (d > 5 && d < 13 && e.ai.cool <= 0 && BRAIN.canSee(e, t, 16)) { e.anim.attack = 1; e.turnToward(t.x, t.z, 1); shootAt(e, t, 'spit', 15, 2, 0.9); e.ai.cool = 64; e.mgr.game.sound('spit', e); }
    else BRAIN.chase(e, t, e.def.speed);
  },
  // waits buried with only the sting showing, then strikes
  dune_scorpion(e) {
    const g = e.mgr.game, p = g.player, under = e.mgr.world.id(Math.floor(e.x), Math.floor(e.y - 0.2), Math.floor(e.z));
    const sandy = under === PH.ID.sand || under === PH.ID.red_sand || under === PH.ID.ash_block;
    if (e.buried) { e.stop(); if (p && !p.creative && e.distTo(p) < 3.2 || e.hurtT > 0) { e.buried = false; e.vy = 5; e.ai.target = p; e.ai.memory = 120; g.sound('burrow', e); g.fx.dust(e.x, e.y + 0.2, e.z, under || PH.ID.sand, 20); e.ai.cool = 0; } return; }
    const t = BRAIN.acquire(e, 11);
    if (!t) { if (sandy && e.rng() < 0.02) { e.buried = true; g.fx.dust(e.x, e.y + 0.1, e.z, under, 12); } else BRAIN.wander(e); return; }
    if (!BRAIN.melee(e, t, 3, 1.45, 30)) BRAIN.chase(e, t, e.def.speed * 1.2);
  },
  // hovers and throws frost shards in a volley
  frost_revenant(e) {
    if (BRAIN.sunlight(e, 1)) return;
    e.flying = true;
    const t = BRAIN.acquire(e, 22, true), w = e.mgr.world;
    const gy = w.topY(Math.floor(e.x), Math.floor(e.z), true) + 1;
    if (!t) { if (!e.ai.path || e.rng() < 0.01) { e.ai.path = [[e.x + e.rng.range(-6, 6), Math.abs(e.y - gy) < 6 ? gy + 0.4 : e.y, e.z + e.rng.range(-6, 6)]]; e.ai.pi = 0; e.ai.speed = e.def.speed * 0.4; } return; }
    const d = e.distTo(t); e.lookAt(t.x, t.y + 1.2, t.z); e.turnToward(t.x, t.z, 0.3);
    const ang = Math.atan2(e.x - t.x, e.z - t.z) + 0.04, keep = 7;
    e.ai.path = [[t.x + Math.sin(ang) * keep, t.y + 1.6, t.z + Math.cos(ang) * keep]]; e.ai.pi = 0; e.ai.speed = e.def.speed;
    if (e.ai.cool <= 0 && d < 16 && BRAIN.canSee(e, t, 18)) { e.ai.volley = 3; e.ai.cool = 70; }
    if (e.ai.volley > 0 && e.age % 5 === 0) { e.ai.volley--; e.anim.attack = 1; shootAt(e, t, 'frost', 17, 2.6, 0.4); e.mgr.game.sound('frost_cast', e); }
  },
  // lurks in deep water and drags swimmers down
  kelp_wraith(e) {
    const g = e.mgr.game, t = BRAIN.acquire(e, 16);
    if (!e.inWater) { if (e.age % 20 === 0) e.damage(1, null, 'dry'); }
    if (!t) { swimAI(e); return; }
    const d = e.distTo(t); e.lookAt(t.x, t.y + 1, t.z); e.turnToward(t.x, t.z, 0.3);
    e.ai.path = [[t.x, t.y - 0.2, t.z]]; e.ai.pi = 0; e.ai.speed = e.def.speed;
    if (d < 1.8 && t.inWater) { t.vy -= 0.65; if (e.ai.cool <= 0) { t.damage(2, 'mob', e); e.anim.attack = 1; e.ai.cool = 26; g.sound('mob_attack', e, { species: e.type }); } }
    else if (d < 6 && t.inWater) { t.vx += (e.x - t.x) / d * 0.14; t.vz += (e.z - t.z) / d * 0.14; if (e.age % 6 === 0) g.fx.bubbles(t.x, t.y + 0.5, t.z, 2); }
  },
  // pack hunter: circles, then lunges
  ash_hound(e) {
    const t = BRAIN.acquire(e, 24);
    if (!t) { BRAIN.wander(e, 9, 0.02); return; }
    for (const o of e.mgr.near(e.x, e.y, e.z, 14, o => o.type === 'ash_hound' && !o.ai.target)) { o.ai.target = t; o.ai.memory = 120; }
    const d = e.distTo(t); e.lookAt(t.x, t.y + 1, t.z);
    if (BRAIN.melee(e, t, 4, 1.35, 22)) return;
    if (d > 3.6 && d < 7 && e.onGround && e.ai.cool <= 0 && e.rng() < 0.09) { const k = 1 / d; e.vx = (t.x - e.x) * k * 10; e.vz = (t.z - e.z) * k * 10; e.vy = 6.4; e.knocked = 8; e.anim.attack = 1; e.mgr.game.sound('mob_attack', e, { species: e.type }); e.ai.cool = 26; return; }
    const slot = (e.id % 6) * 1.047 + e.age * 0.015;
    if (d < 7 && (e.age + e.id * 17) % 80 < 36) BRAIN.chase(e, { x: t.x + Math.sin(slot) * 4, y: t.y, z: t.z + Math.cos(slot) * 4 }, e.def.speed);
    else BRAIN.chase(e, t, e.def.speed * 1.2);
  },
  magma_wisp(e) {
    e.flying = true;
    const t = BRAIN.acquire(e, 30);
    if (e.age % 5 === 0) e.mgr.game.fx.flame(e.x + e.rng.range(-0.3, 0.3), e.y + 0.3, e.z + e.rng.range(-0.3, 0.3), 0.14);
    if (!t) { if (!e.ai.path || e.rng() < 0.015) { e.ai.path = [[e.x + e.rng.range(-8, 8), e.y + e.rng.range(-3, 3), e.z + e.rng.range(-8, 8)]]; e.ai.pi = 0; e.ai.speed = e.def.speed * 0.5; } return; }
    const d = e.distTo(t); e.lookAt(t.x, t.y + 1, t.z); e.turnToward(t.x, t.z, 0.3);
    if (d > 14 || e.rng() < 0.02) { e.ai.path = [[t.x + e.rng.range(-8, 8), t.y + e.rng.range(2.5, 5), t.z + e.rng.range(-8, 8)]]; e.ai.pi = 0; e.ai.speed = e.def.speed; }
    if (e.ai.cool <= 0 && d < 22 && BRAIN.canSee(e, t, 26)) { e.ai.charge = 18; e.ai.cool = 80; e.mgr.game.sound('charge', e); }
    if (e.ai.charge > 0) { e.ai.charge--; e.anim.attack = 1; e.mgr.game.fx.flame(e.x, e.y + 0.6, e.z, 0.3); if (e.ai.charge === 0) { shootAt(e, t, 'fireball', 15, 4, 0); e.mgr.game.sound('fireball', e); } }
  },
  // frozen while watched; steps closer whenever you look away
  pale_watcher(e) {
    const t = BRAIN.acquire(e, 28);
    if (!t) { BRAIN.wander(e, 6, 0.006, e.def.speed * 0.35); BRAIN.idleLook(e); return; }
    const d = e.distTo(t);
    let watched = false;
    if (t.lookDir) { const dir = t.lookDir(), [ex, ey, ez] = t.eyePos(); const vx = e.x - ex, vy = e.y + e.h * 0.8 - ey, vz = e.z - ez, l = Math.hypot(vx, vy, vz); watched = (dir[0] * vx + dir[1] * vy + dir[2] * vz) / l > 0.83 && PHYS.sees(e.mgr.world, { x: ex, y: ey, z: ez }, { x: e.x, y: e.y + e.h * 0.8, z: e.z }); }
    e.lookAt(t.x, t.y + 1.5, t.z, 0.5);
    if (watched && d > 2.5) { e.stop(); e.vx = 0; e.vz = 0; e.anim.speed = 0; e.frozen = true; return; }
    e.frozen = false;
    if (!BRAIN.melee(e, t, 6, 1.7, 36)) BRAIN.chase(e, t, e.def.speed * 2.1);
    if (d > 14 && e.rng() < 0.014) { const q = BRAIN.randomPoint(e, t.x - Math.sin(t.yaw + Math.PI) * 6, t.z - Math.cos(t.yaw + Math.PI) * 6, 3); if (q) { e.mgr.game.fx.rune(e.x, e.y, e.z, [0.6, 0.5, 1], 14); e.x = e.px = q.x; e.y = e.py = q.y; e.z = e.pz = q.z; e.stop(); e.mgr.game.sound('blink', e); } }
  },
  gloam_raider(e) {
    const t = BRAIN.acquire(e, e.raid ? 48 : 22, true);
    if (!t) { if (e.raid && e.goal) { if (!e.ai.path) e.goTo(e.goal.x, e.goal.y, e.goal.z, e.def.speed); } else BRAIN.wander(e, 6, 0.012); return; }
    e.lookAt(t.x, t.y + 1.2, t.z);
    if (!BRAIN.melee(e, t, 5, 1.55, 24)) BRAIN.chase(e, t, e.def.speed * 1.12);
  },
  gloam_archer(e) {
    const t = BRAIN.acquire(e, e.raid ? 48 : 22, true);
    if (!t) { if (e.raid && e.goal) { if (!e.ai.path) e.goTo(e.goal.x, e.goal.y, e.goal.z, e.def.speed); } else BRAIN.wander(e, 6, 0.012); return; }
    const d = e.distTo(t), see = BRAIN.canSee(e, t, 28);
    e.lookAt(t.x, t.y + 1.2, t.z, 0.4);
    if (!see || d > 16) { e.anim.aim = 0; BRAIN.chase(e, t, e.def.speed); return; }
    e.turnToward(t.x, t.z, 0.4); if (d < 6) BRAIN.flee(e, t, e.def.speed, 7); else e.stop();
    e.anim.aim = 1; if (e.ai.cool <= 0) { shootAt(e, t, 'bolt', 30, 4, 0.6); e.ai.cool = 56 + e.rng.int(24); e.mgr.game.sound('crossbow', e); }
  },
  // clings to the cave roof and drops on whatever walks beneath
  ceiling_lurker(e) {
    const g = e.mgr.game, w = e.mgr.world, p = g.player;
    if (e.clinging) {
      e.noPhysics = true; e.vx = e.vy = e.vz = 0; e.upside = true;
      if (!PH.T_SOLID[w.id(Math.floor(e.x), Math.floor(e.y + e.h + 0.15), Math.floor(e.z))] || e.hurtT > 0 || (p && !p.creative && Math.hypot(p.x - e.x, p.z - e.z) < 2.2 && p.y < e.y && e.y - p.y < 12)) { e.clinging = false; e.noPhysics = false; e.upside = false; g.sound('shriek', e); e.ai.target = p; e.ai.memory = 200; e.dropping = true; }
      return;
    }
    if (e.dropping) { if (e.onGround) { e.dropping = false; } else { if (p && Math.abs(p.x - e.x) < 1 && Math.abs(p.z - e.z) < 1 && e.y - p.y < 2) { p.damage(5, 'mob', e); e.dropping = false; } return; } }
    const t = BRAIN.acquire(e, 14);
    if (!t) { // climb back up to the roof
      if (e.rng() < 0.01) { for (let k = 1; k < 7; k++) if (PH.T_SOLID[w.id(Math.floor(e.x), Math.floor(e.y) + k, Math.floor(e.z))]) { e.y = e.py = Math.floor(e.y) + k - e.h - 0.02; e.clinging = true; break; } else if (k > 5) break; }
      BRAIN.wander(e); return; }
    if (!BRAIN.melee(e, t, 4, 1.4, 24)) { BRAIN.chase(e, t, e.def.speed * 1.25); if (e.onGround && e.distTo(t) < 5 && e.rng() < 0.04) { e.vy = 7.5; const d = e.distTo(t) || 1; e.vx = (t.x - e.x) / d * 6; e.vz = (t.z - e.z) / d * 6; e.knocked = 6; } }
  },
  // a swarm: darts erratically in a group, and torchlight drives it off
  skreel(e) {
    e.flying = true;
    if (BRAIN.sunlight(e, 2)) return;
    const w = e.mgr.world, light = w.blockLight(Math.floor(e.x), Math.floor(e.y), Math.floor(e.z));
    if (light >= 11) { e.ai.path = [[e.x + e.rng.range(-6, 6), e.y + e.rng.range(1, 4), e.z + e.rng.range(-6, 6)]]; e.ai.pi = 0; e.ai.speed = e.def.speed * 1.3; return; }
    const t = BRAIN.acquire(e, 16);
    if (e.age % 5 === 0 || !e.ai.path) {
      let tx = e.x + e.rng.range(-3, 3), ty = e.y + e.rng.range(-1.5, 1.5), tz = e.z + e.rng.range(-3, 3);
      if (t) { const swoop = (e.age + e.id * 13) % 70 < 26; tx = t.x + (swoop ? 0 : e.rng.range(-3.5, 3.5)); ty = t.y + (swoop ? 1.2 : e.rng.range(2, 4)); tz = t.z + (swoop ? 0 : e.rng.range(-3.5, 3.5)); }
      e.ai.path = [[tx, ty, tz]]; e.ai.pi = 0; e.ai.speed = e.def.speed;
    }
    if (t && e.distTo({ x: t.x, y: t.y + 1.1, z: t.z }) < 1.1 && e.ai.cool <= 0) { t.damage(2, 'mob', e); e.ai.cool = 32; e.anim.attack = 1; }
  },
  thornling(e) {
    const t = BRAIN.acquire(e, 20, true);
    if (!t) { BRAIN.wander(e, 5, 0.02); return; }
    e.lookAt(t.x, t.y + 1, t.z);
    if (!BRAIN.melee(e, t, 2, 1.05, 18)) { BRAIN.chase(e, t, e.def.speed * 1.2); if (e.onGround && e.distTo(t) < 3.5 && e.rng() < 0.05) e.vy = 6.5; }
  },
  // sits motionless as a boulder until disturbed
  husk_crab(e) {
    const p = e.mgr.game.player;
    if (e.buried) { e.stop(); if ((p && !p.creative && e.distTo(p) < 2.1) || e.hurtT > 0) { e.buried = false; e.ai.target = p; e.ai.memory = 160; e.mgr.game.sound('burrow', e); } return; }
    const t = BRAIN.acquire(e, e.ai.target ? 12 : 3);
    if (!t) { if (e.rng() < 0.012) { e.buried = true; e.stop(); } else BRAIN.wander(e, 4, 0.015); return; }
    if (!BRAIN.melee(e, t, 3, 1.4, 22)) BRAIN.chase(e, t, e.def.speed);
  },
};
function shootAt(e, t, kind, speed, dmg, arc) {
  const sx = e.x + Math.sin(e.yaw) * (e.hw + 0.2), sy = e.y + e.h * 0.72, sz = e.z + Math.cos(e.yaw) * (e.hw + 0.2);
  const tx = t.x, ty = t.y + (t.h || 1.8) * 0.62, tz = t.z;
  const d = Math.hypot(tx - sx, tz - sz), time = d / speed, g = PROJECTILES[kind].g;
  const pr = e.mgr.spawn('projectile', sx, sy, sz, { kind, damage: dmg });
  const spread = 0.35;
  pr.vx = (tx - sx) / time + e.rng.range(-spread, spread); pr.vz = (tz - sz) / time + e.rng.range(-spread, spread);
  pr.vy = (ty - sy) / time + 0.5 * g * time; pr.owner = e; pr.pickup = false;
  e.anim.attack = 1;
  return pr;
}

// ---- definitions -----------------------------------------------------------------------------------
function animal(type, name, o) {
  SPECIES[type] = Object.assign({ name, rig: type, w: 0.9, h: 1.2, hp: 10, speed: 2, ai: animalAI, animal: true, onHurt: animalHurt, init: initAnimal, save: saveAnimal, drops: [], xp: 2 }, o);
}
function initAnimal(e) {
  e.interact = animalInteract; e.home = { x: e.x, y: e.y, z: e.z }; e.homeRange = 20;
  const d = e.data;
  for (const k of ['tamed', 'saddled', 'sheared', 'wool', 'sitting', 'temper', 'growT', 'breedCool', 'leashed', 'home']) if (d[k] !== undefined) e[k] = d[k];
  if (e.baby && !e.growT) e.growT = 20 * 200;
  if (e.type === 'sheep') { if (!e.wool) { const r = e.rng(); e.wool = r < 0.8 ? 'white' : r < 0.87 ? 'lightgray' : r < 0.93 ? 'gray' : r < 0.97 ? 'brown' : r < 0.99 ? 'black' : 'pink'; } e.recolor = woolRecolor(e); }
  if (e.type === 'fish') { const sets = [['#e88a28', '#f8e0a0'], ['#3a8ac8', '#c8e8f8'], ['#c83a68', '#f8c0d0'], ['#8aa828', '#e0f0a0'], ['#e8d028', '#201808'], ['#7a58c8', '#d0c0f8']]; const [a, b] = sets[e.rng.int(sets.length)]; e.recolor = { body: { a: C3(a), b: C3(b), pat: PAT.scales, flags: 0 }, fin: { a: C3(PH.shade(a, -0.2)), b: C3(b), pat: PAT.stripes, flags: 0 } }; e.scale = 0.8 + e.rng() * 0.5; }
  if (e.type === 'butterfly') { const sets = [['#f28a1c', '#141018'], ['#38a8f0', '#0c1838'], ['#f4f0e0', '#383028'], ['#c850d8', '#200c28'], ['#f0e038', '#383008']]; const [a, b] = sets[e.rng.int(sets.length)]; e.recolor = { wing: { a: C3(a), b: C3(b), pat: PAT.spots, flags: 0 } }; }
  if (e.type === 'parrot') { const sets = [['#d8281c', '#1c68d8'], ['#20a850', '#e8c818'], ['#1c78e0', '#f0e020'], ['#d85ac0', '#58d0c8']]; const [a, b] = sets[e.rng.int(sets.length)]; e.recolor = { body: { a: C3(a), b: C3(PH.shade(a, -0.2)), pat: PAT.feather, flags: 0 }, wing: { a: C3(b), b: C3(a), pat: PAT.feather, flags: 0 } }; }
}
function saveAnimal(e) { const out = {}; for (const k of ['tamed', 'saddled', 'sheared', 'wool', 'sitting', 'temper', 'growT', 'breedCool', 'leashed']) if (e[k]) out[k] = e[k]; out.home = e.home; out.persistent = e.persistent; return out; }
const hidePart = (e, p, name, show) => { if (!show) p[name] = { hide: true }; };

animal('sheep', 'Sheep', { w: 0.85, h: 1.2, hp: 8, speed: 2.2, food: ['grain'], breeds: true, grazes: true, herd: true, drops: [['raw_mutton', 1, 2]], voice: 'sheep' });
animal('cow', 'Cow', { w: 0.95, h: 1.4, hp: 10, speed: 1.9, food: ['grain'], breeds: true, grazes: true, herd: true, drops: [['raw_beef', 1, 3], ['leather', 0, 2]], voice: 'cow' });
animal('pig', 'Pig', { w: 0.8, h: 0.95, hp: 10, speed: 2.1, food: ['carrot', 'potato', 'beet'], breeds: true, grazes: true, herd: true, drops: [['raw_pork', 1, 3]], voice: 'pig' });
animal('chicken', 'Chicken', { w: 0.45, h: 0.75, hp: 4, speed: 1.8, food: ['seeds', 'beet_seeds', 'melon_seeds', 'pumpkin_seeds'], breeds: true, grazes: true, noFall: true, gravity: 1, drops: [['raw_chicken', 1, 1], ['feather', 0, 2]], voice: 'chicken', pose: (e) => { if (!e.onGround && e.vy < -2.5) e.vy = -2.5; if (e.data && !e.mgr.world.film) { e.eggT = (e.eggT || 6000 + (e.id % 11) * 500) - 1; if (e.eggT <= 0) { e.eggT = 7000 + (e.id % 13) * 500; e.mgr.game.dropItem(mkStack('egg'), e.x, e.y + 0.3, e.z); } } } });
animal('goat', 'Goat', { w: 0.7, h: 1.25, hp: 12, speed: 2.4, food: ['grain'], breeds: true, grazes: true, herd: true, noFall: true, drops: [['raw_mutton', 1, 2], ['leather', 0, 1]], voice: 'goat', ai: (e) => { animalAI(e); if (e.onGround && e.ai.path && e.rng() < 0.01) e.vy = 11; } });
animal('horse', 'Horse', { w: 1.0, h: 1.65, hp: 22, speed: 3, rideSpeed: 10.5, rideable: true, food: ['golden_carrot', 'apple', 'grain'], breeds: true, grazes: true, herd: true, seat: 1.12, drops: [['leather', 0, 2]], voice: 'horse', pose: (e, p) => { hidePart(e, p, 'saddle', e.saddled); } });
animal('rabbit', 'Hare', { w: 0.45, h: 0.55, hp: 4, speed: 3.2, timid: 7, food: ['carrot', 'golden_carrot'], breeds: true, ai: hopAI, drops: [['raw_rabbit', 0, 1], ['rabbit_foot', 0, 1], ['leather', 0, 1]], voice: 'rabbit' });
animal('deer', 'Deer', { w: 0.75, h: 1.5, hp: 10, speed: 3.1, timid: 10, food: ['apple', 'berries'], breeds: true, grazes: true, herd: true, drops: [['raw_venison', 1, 2], ['leather', 0, 2]], voice: 'deer', pose: (e, p) => { hidePart(e, p, 'antlers', !e.baby && e.id % 2 === 0); } });
animal('bear', 'Bear', { w: 1.15, h: 1.4, hp: 30, speed: 2.2, neutral: true, dmg: 6, reach: 1.7, guardsYoung: true, food: ['raw_fish', 'honey_bottle'], breeds: true, hunts: ['fish'], ai: neutralAI, drops: [['leather', 1, 3], ['raw_fish', 0, 2]], voice: 'bear' });
animal('fox', 'Fox', { w: 0.6, h: 0.7, hp: 8, speed: 3.2, timid: 6, hunts: ['chicken', 'rabbit'], dmg: 3, food: ['berries'], tameItem: ['berries'], pet: true, breeds: true, drops: [], voice: 'fox' });
animal('wolf', 'Wolf', { w: 0.65, h: 0.95, hp: 12, speed: 3.1, neutral: true, dmg: 4, reach: 1.3, food: ['raw_mutton', 'raw_beef', 'raw_pork', 'raw_venison', 'cooked_beef', 'cooked_mutton'], tameItem: ['bone', 'rattle_bone'], pet: true, fights: true, breeds: true, herd: true, hunts: ['sheep', 'rabbit'], ai: neutralAI, drops: [], voice: 'wolf', pose: (e, p) => { hidePart(e, p, 'collar', e.tamed); if (e.angry > 0) p.tail = { rx: 0.5 }; } });
animal('cat', 'Cat', { w: 0.45, h: 0.6, hp: 10, speed: 2.8, timid: 4, food: ['raw_fish', 'cooked_fish'], tameItem: ['raw_fish', 'cooked_fish'], pet: true, noFall: true, breeds: true, drops: [['string', 0, 2]], voice: 'cat', ai: (e) => { if (!e.tamed && e.mgr.game.player && e.mgr.game.player.held() && /fish/.test(e.mgr.game.player.held().name)) e.def = Object.assign({}, SPECIES.cat, { timid: 0 }); animalAI(e); }, pose: (e, p) => { hidePart(e, p, 'collar', e.tamed); } });
animal('turtle', 'Turtle', { w: 0.8, h: 0.5, hp: 20, speed: 0.8, swims: false, amphibious: true, armor: 0.4, sinks: true, food: ['seagrass', 'kelp'], breeds: true, drops: [['turtle_scute', 0, 1]], voice: 'turtle' });
animal('frog', 'Frog', { w: 0.45, h: 0.4, hp: 6, speed: 1.6, amphibious: true, food: ['spore_sac', 'snowball'], breeds: true, ai: hopAI, drops: [], voice: 'frog' });
animal('bee', 'Bee', { w: 0.35, h: 0.35, hp: 6, speed: 2.2, flies: true, ai: flyerAI, diurnal: true, lowFlyer: true, noFall: true, drops: [], voice: 'bee', leashable: false, onHurt: (e, s) => { for (const o of e.mgr.near(e.x, e.y, e.z, 10, o => o.type === 'bee')) { o.angry = 200; o.ai.target = s && s.x !== undefined ? s : null; } } });
animal('butterfly', 'Butterfly', { w: 0.35, h: 0.25, hp: 1, speed: 1.3, flies: true, ai: flyerAI, diurnal: true, lowFlyer: true, noFall: true, noCollide: true, drops: [], leashable: false });
animal('firefly', 'Firefly', { w: 0.2, h: 0.2, hp: 1, speed: 0.8, flies: true, ai: flyerAI, glows: true, lowFlyer: true, noFall: true, noCollide: true, drops: [], leashable: false, noTarget: true });
animal('fish', 'Fish', { w: 0.35, h: 0.3, hp: 3, speed: 2.2, swims: true, schools: true, ai: swimAI, drops: [['raw_fish', 1, 1], ['bone_meal', 0, 1]], leashable: false });
animal('squid', 'Squid', { w: 0.8, h: 0.9, hp: 10, speed: 1.4, swims: true, ai: swimAI, drops: [['ink_sac', 1, 3]], leashable: false, onHurt: (e) => { e.panic = 60; e.mgr.game.fx.puff(e.x, e.y + 0.4, e.z, [0.04, 0.04, 0.09], 26); } });
animal('dolphin', 'Dolphin', { w: 0.9, h: 0.65, hp: 12, speed: 4.2, swims: true, amphibious: true, playful: true, schools: true, ai: swimAI, drops: [['raw_fish', 0, 2]], voice: 'dolphin', leashable: false });
animal('parrot', 'Parrot', { w: 0.4, h: 0.65, hp: 6, speed: 2.8, flies: true, perches: true, diurnal: true, ai: flyerAI, noFall: true, pet: true, tameItem: ['seeds', 'melon_seeds', 'pumpkin_seeds', 'beet_seeds'], food: ['seeds'], drops: [['feather', 1, 2]], voice: 'parrot' });
animal('owl', 'Owl', { w: 0.5, h: 0.75, hp: 6, speed: 2.6, flies: true, perches: true, nocturnal: true, ai: flyerAI, noFall: true, drops: [['owl_feather', 1, 2]], voice: 'owl' });

function hostile(type, name, o) {
  SPECIES[type] = Object.assign({ name, rig: type, w: 0.65, h: 1.85, hp: 16, speed: 2.6, ai: HOSTILE[type], hostile: true, faction: 'gloam', drops: [], xp: 6, opensDoors: false, voice: type, init: (e) => { e.home = null; if (e.data.raid) { e.raid = true; e.goal = e.data.goal; } if (e.data.persistent) e.home = { x: e.x, y: e.y, z: e.z }; if (e.def.spawnBuried && e.rng() < 0.75) e.buried = true; if (e.def.spawnCling) { for (let k = 1; k < 12; k++) if (PH.T_SOLID[e.mgr.world.id(Math.floor(e.x), Math.floor(e.y) + k, Math.floor(e.z))]) { e.y = e.py = Math.floor(e.y) + k - e.h - 0.02; e.clinging = true; break; } } } }, o);
}
hostile('gloamling', 'Gloamling', { w: 0.6, h: 1.55, hp: 14, speed: 2.9, drops: [['gloam_essence', 0, 1]], puff: '#2a1c4a', undead: true });
hostile('rattlebones', 'Rattlebones', { hp: 14, speed: 2.4, drops: [['rattle_bone', 0, 2], ['arrow', 0, 3]], undead: true });
hostile('delve_centipede', 'Delve Centipede', { w: 0.9, h: 0.55, hp: 16, speed: 3.4, drops: [['chitin', 1, 2], ['venom_gland', 0, 1]], stride: 5, hitPad: 0.35, onHit: (e, t) => t.addEffect && t.addEffect('poison', 5) });
hostile('sporecap', 'Sporecap', { w: 0.8, h: 1.35, hp: 18, speed: 1.4, drops: [['spore_sac', 1, 2], ['brown_mushroom', 0, 2]], puff: '#b060d8', immune: ['sleep'] });
hostile('bog_shambler', 'Bog Shambler', { w: 1.1, h: 1.8, hp: 28, speed: 1.35, armor: 0.2, drops: [['bog_moss', 1, 3], ['tree_resin', 0, 2]], amphibious: true, undead: true });
hostile('dune_scorpion', 'Dune Scorpion', { w: 0.95, h: 0.6, hp: 16, speed: 2.8, armor: 0.25, spawnBuried: true, drops: [['chitin', 0, 2], ['venom_gland', 1, 1]], onHit: (e, t) => t.addEffect && t.addEffect('poison', 6), immune: ['cactus'] });
hostile('frost_revenant', 'Frost Revenant', { w: 0.75, h: 2.0, hp: 20, speed: 2.4, flies: true, noFall: true, drops: [['frost_core', 0, 1], ['snowball', 1, 4]], immune: ['dry'], undead: true });
hostile('kelp_wraith', 'Kelp Wraith', { w: 0.7, h: 1.7, hp: 18, speed: 2.5, swims: true, drops: [['kelp_fiber', 1, 4], ['shell', 0, 1]], undead: true });
hostile('ash_hound', 'Ash Hound', { w: 0.7, h: 0.95, hp: 18, speed: 3.6, faction: 'cinder', drops: [['ash_fang', 0, 2], ['coal', 0, 1]], immune: ['fire', 'lava', 'burning'], onHit: (e, t) => { if (t.fire !== undefined && e.rng() < 0.35) t.fire = 60; } });
hostile('magma_wisp', 'Magma Wisp', { w: 0.65, h: 1.0, hp: 14, speed: 3, flies: true, noFall: true, faction: 'cinder', drops: [['wisp_ash', 1, 2]], immune: ['fire', 'lava', 'burning'] });
hostile('pale_watcher', 'Pale Watcher', { w: 0.7, h: 2.9, hp: 36, speed: 2.4, faction: 'pale', drops: [['void_silk', 1, 2], ['quartz', 0, 2]] });
hostile('gloam_raider', 'Gloam Raider', { hp: 20, speed: 2.7, drops: [['raider_token', 0, 1], ['amber', 0, 2]], opensDoors: true });
hostile('gloam_archer', 'Gloam Crossbower', { hp: 18, speed: 2.5, drops: [['raider_token', 0, 1], ['bolt', 1, 4], ['amber', 0, 2]], opensDoors: true });
hostile('ceiling_lurker', 'Ceiling Lurker', { w: 0.8, h: 0.7, hp: 16, speed: 3, spawnCling: true, noFall: true, drops: [['string', 1, 3], ['chitin', 0, 1]], pose: (e, p) => { if (e.upside) p.body = { rz: Math.PI, y: -0.18 }; } });
hostile('skreel', 'Skreel', { w: 0.45, h: 0.45, hp: 6, speed: 5, flies: true, noFall: true, drops: [['leather', 0, 1]], xp: 2 });
hostile('thornling', 'Thornling', { w: 0.45, h: 0.85, hp: 9, speed: 3.1, faction: 'bramble', drops: [['stick', 0, 2]], puff: '#6a8a2a', xp: 2 });
hostile('husk_crab', 'Husk Crab', { w: 0.8, h: 0.75, hp: 20, speed: 2.1, armor: 0.35, amphibious: true, sinks: true, spawnBuried: true, drops: [['shell', 1, 2], ['raw_fish', 0, 1]] });

// ---- spawning by light, biome and time of day ------------------------------------------------------
const SPAWN_TABLE = {
  night: [['gloamling', 28], ['rattlebones', 22], ['gloam_raider', 3], ['thornling', 0]],
  cave: [['delve_centipede', 18], ['gloamling', 16], ['rattlebones', 18], ['ceiling_lurker', 16], ['skreel', 16], ['sporecap', 4]],
  biome: { gloamwood: [['sporecap', 24], ['thornling', 14]], mangrove_swamp: [['bog_shambler', 40]], desert: [['dune_scorpion', 45]], badlands: [['dune_scorpion', 35]], snowy_tundra: [['frost_revenant', 30]], ice_fields: [['frost_revenant', 40]], alpine_peaks: [['frost_revenant', 22]], beach: [['husk_crab', 40]], jungle: [['delve_centipede', 14]] },
  water: [['kelp_wraith', 1]],
  cinder: [['ash_hound', 42], ['magma_wisp', 30], ['rattlebones', 10]],
  pale: [['pale_watcher', 1]],
};
const FAUNA = {
  plains: [['sheep', 20], ['cow', 20], ['pig', 12], ['chicken', 16], ['horse', 10], ['rabbit', 8], ['butterfly', 8], ['bee', 6]],
  flower_meadow: [['sheep', 12], ['rabbit', 14], ['butterfly', 30], ['bee', 24], ['horse', 8], ['cow', 8]],
  oak_forest: [['pig', 16], ['chicken', 12], ['deer', 18], ['fox', 8], ['wolf', 8], ['owl', 10], ['rabbit', 10], ['butterfly', 6]],
  birch_forest: [['deer', 22], ['rabbit', 18], ['fox', 10], ['owl', 8], ['pig', 10], ['bee', 10]],
  gloamwood: [['owl', 24], ['fox', 8], ['wolf', 14], ['pig', 8], ['frog', 8]],
  redwood_taiga: [['deer', 20], ['bear', 14], ['wolf', 18], ['fox', 14], ['owl', 10]],
  snowy_tundra: [['rabbit', 26], ['wolf', 18], ['bear', 10], ['fox', 14], ['sheep', 8], ['goat', 8]],
  ice_fields: [['rabbit', 20], ['bear', 12], ['fox', 12]],
  alpine_peaks: [['goat', 50], ['rabbit', 12], ['sheep', 12]],
  desert: [['rabbit', 30]], badlands: [['rabbit', 16], ['goat', 8]],
  savanna: [['horse', 28], ['cow', 14], ['sheep', 12], ['chicken', 8], ['goat', 8], ['deer', 10]],
  jungle: [['parrot', 30], ['cat', 12], ['pig', 12], ['chicken', 16], ['frog', 12], ['butterfly', 16], ['bee', 6]],
  mangrove_swamp: [['frog', 40], ['parrot', 6], ['turtle', 8]],
  cherry_hills: [['sheep', 14], ['rabbit', 18], ['bee', 26], ['butterfly', 22], ['pig', 10], ['deer', 10], ['cat', 6]],
  warm_ocean: [['fish', 50], ['dolphin', 8], ['turtle', 14], ['squid', 8]],
  cold_ocean: [['fish', 28], ['squid', 18], ['dolphin', 6]], deep_ocean: [['fish', 18], ['squid', 30], ['dolphin', 8]],
  beach: [['turtle', 20], ['chicken', 4]], river: [['fish', 30], ['frog', 14], ['squid', 6]],
};
const weighted = (list, rng) => { let t = 0; for (const [, w] of list) t += w; if (!t) return null; let x = rng() * t; for (const [k, w] of list) if ((x -= w) < 0) return k; return null; };

class Spawner {
  constructor(game) { this.game = game; this.seeded = new Set(); }
  reset() { this.seeded.clear(); }
  tick() {
    const g = this.game, st = g.state, p = g.player, w = g.world;
    if (!p || w.film || g.rules.noSpawn) return;
    if (st.ticks % 10 === 0) this.populate();
    if (st.ticks % 25 === 0 && st.difficulty !== 'peaceful') for (let k = 0; k < 5; k++) this.hostileTry();
    if (st.ticks % 220 === 7) this.fauna();
    if (st.ticks % 40 === 3) this.ambient();
  }
  // give every freshly explored chunk its starting wildlife, once, from the world seed
  populate() {
    const g = this.game, w = g.world, p = g.player;
    if (w.dim !== 0) return;
    const pcx = Math.floor(p.x) >> 4, pcz = Math.floor(p.z) >> 4;
    let budget = 3;
    for (let r = 0; r <= 6 && budget > 0; r++) for (let dz = -r; dz <= r && budget > 0; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const cx = pcx + dx, cz = pcz + dz, key = cx + ',' + cz;
      if (this.seeded.has(key)) continue;
      const c = w.chunk(cx, cz); if (!c || !c.blocks || !c.meshVer) continue;
      this.seeded.add(key); budget--;
      const rng = PH.rng(PH.hashI(g.state.seed ^ 0xfa07a, cx, 0, cz));
      if (rng() > 0.13) continue;
      const bx = cx * 16 + 3 + rng.int(10), bz = cz * 16 + 3 + rng.int(10), biome = PH.BIOMES[w.biomeAt(bx, bz)].name, list = FAUNA[biome];
      if (!list) continue;
      const type = weighted(list, rng); if (!type) continue;
      this.group(type, bx, bz, rng, true);
    }
  }
  group(type, bx, bz, rng, persistent) {
    const w = this.game.world, def = SPECIES[type], n = type === 'fish' ? 4 + rng.int(5) : type === 'bear' || type === 'owl' ? 1 + rng.int(2) : 2 + rng.int(3);
    for (let i = 0; i < n; i++) {
      const x = bx + rng.int(7) - 3, z = bz + rng.int(7) - 3;
      let y;
      if (def.swims) { const top = w.topY(x, z, true); y = top + 1 + rng.int(Math.max(1, 62 - top)); if (w.id(x, y, z) !== PH.ID.water) continue; }
      else { y = w.topY(x, z, true) + 1; if (w.id(x, y - 1, z) === PH.ID.water || PH.BLOCKS[w.id(x, y - 1, z)].snd === 'leaves' && !def.flies) continue; if (type !== 'frog' && type !== 'turtle' && w.id(x, y, z) === PH.ID.water) continue; }
      const e = this.game.entities.spawn(type, x + 0.5, y + (def.flies ? 1 : 0.05), z + 0.5, { persistent: persistent && !def.swims, baby: i > 1 && rng() < 0.15 && def.breeds });
      if (!e) continue;
    }
  }
  fauna() {
    const g = this.game, w = g.world, p = g.player; if (w.dim !== 0) return;
    if (g.entities.count(e => e.def.animal && !e.def.swims && e.distTo(p) < 80) > 26 && g.entities.count(e => e.def.swims && e.distTo(p) < 60) > 12) return;
    const a = g.rng() * 6.283, d = 30 + g.rng() * 40, x = Math.floor(p.x + Math.cos(a) * d), z = Math.floor(p.z + Math.sin(a) * d);
    if (!w.isLoaded(x, z)) return;
    const list = FAUNA[PH.BIOMES[w.biomeAt(x, z)].name]; if (!list) return;
    const type = weighted(list, g.rng); if (type) this.group(type, x, z, g.rng, false);
  }
  // butterflies by day, fireflies at dusk
  ambient() {
    const g = this.game, w = g.world, p = g.player; if (w.dim !== 0 || g.weather.level > 0.4) return;
    const t = g.state.dayTime, dusk = t > 0.46 && t < 0.72;
    const type = dusk ? 'firefly' : t < 0.42 ? 'butterfly' : null; if (!type) return;
    if (g.entities.count(e => e.type === type) >= (dusk ? 22 : 7)) return;
    for (let k = 0; k < (dusk ? 3 : 1); k++) {
      const x = Math.floor(p.x + g.rng() * 40 - 20), z = Math.floor(p.z + g.rng() * 40 - 20), y = w.topY(x, z, false) + 1;
      const b = PH.BIOMES[w.biomeAt(x, z)];
      if (b.precip === 2 || /ocean|desert|badlands/.test(b.name) || Math.abs(y - p.y) > 20) continue;
      g.entities.spawn(type, x + 0.5, y + 0.8, z + 0.5, {});
    }
  }
  hostileTry() {
    const g = this.game, w = g.world, p = g.player;
    const cap = g.state.difficulty === 'hard' ? 22 : g.state.difficulty === 'easy' ? 10 : 16;
    if (g.entities.count(e => e.def.hostile && !e.def.boss && !e.persistent) >= cap) return;
    const a = g.rng() * 6.283, d = 22 + g.rng() * 34;
    const x = Math.floor(p.x + Math.cos(a) * d), z = Math.floor(p.z + Math.sin(a) * d);
    if (!w.isLoaded(x, z)) return;
    const top = w.topY(x, z, false);
    // pick a floor anywhere in this column, favouring the player's height
    const ys = [];
    const lo = Math.max(-62, Math.floor(p.y) - 24), hi = Math.min(250, Math.max(Math.floor(p.y) + 20, w.dim === 0 ? top + 1 : 0));
    for (let y = lo; y <= hi; y++) if (PH.T_OPAQUE[w.id(x, y - 1, z)] && !w.solidAt(x, y, z) && !w.solidAt(x, y + 1, z)) ys.push(y);
    const wy = w.dim === 0 && w.id(x, 55, z) === PH.ID.water && g.rng() < 0.3 ? 50 + g.rng.int(8) : null;
    if (wy !== null && w.id(x, wy, z) === PH.ID.water && w.id(x, wy + 2, z) === PH.ID.water && w.id(x, wy + 4, z) === PH.ID.water) { if (g.isNight() && g.entities.count(e => e.type === 'kelp_wraith') < 3 && g.rng() < 0.3) g.entities.spawn('kelp_wraith', x + 0.5, wy, z + 0.5, {}); return; }
    if (!ys.length) return;
    const y = ys[g.rng.int(ys.length)];
    if (Math.hypot(x - p.x, y - p.y, z - p.z) < 20 || w.id(x, y, z) === PH.ID.water || w.id(x, y, z) === PH.ID.lava) return;
    const blockL = w.blockLight(x, y, z), sky = w.skyLight(x, y, z);
    let type = null;
    if (w.dim === 1) { if (blockL <= 11) type = weighted(SPAWN_TABLE.cinder, g.rng); }
    else if (w.dim === 2) { if (g.rng() < 0.22 && g.entities.count(e => e.type === 'pale_watcher') < 4 && Math.hypot(x, z) > 20) type = 'pale_watcher'; }
    else {
      const eff = Math.max(blockL, g.isNight() ? Math.round(sky * 0.28) : sky);
      if (eff > 6) return;
      const biome = PH.BIOMES[w.biomeAt(x, z)].name;
      if (sky < 6) type = weighted(SPAWN_TABLE.cave, g.rng);
      else if (g.isNight() || sky < 9) { const extra = SPAWN_TABLE.biome[biome]; type = extra && g.rng() < 0.55 ? weighted(extra, g.rng) : weighted(SPAWN_TABLE.night, g.rng); }
      else if (biome === 'gloamwood' && blockL < 4 && sky < 12) type = weighted(SPAWN_TABLE.biome.gloamwood, g.rng);
    }
    if (!type) return;
    if (!PATH.node(w, x, y, z, Math.ceil(SPECIES[type].h - 0.05), false, false)) return;
    const n = type === 'skreel' ? 3 + g.rng.int(3) : type === 'ash_hound' ? 2 + g.rng.int(2) : 1;
    for (let i = 0; i < n; i++) g.entities.spawn(type, x + 0.5 + (i ? g.rng() - 0.5 : 0), y + 0.02, z + 0.5 + (i ? g.rng() - 0.5 : 0), {});
  }
  // monster nests produce their creature while somebody is close and the nest is dark
  nest(t) {
    const g = this.game, w = g.world, p = g.player;
    if (!p || p.creative && !g.rules.nestsInCreative || g.state.difficulty === 'peaceful') return;
    if (w.id(t.x, t.y, t.z) !== PH.ID.monster_nest) return;
    if (Math.hypot(p.x - t.x, p.y - t.y, p.z - t.z) > 16) return;
    if (g.state.ticks % 6 === 0) g.fx.flame(t.x + g.rng(), t.y + g.rng(), t.z + g.rng(), 0.1);
    t.cool = (t.cool === undefined ? 40 : t.cool) - 1;
    if (t.cool > 0) return;
    t.cool = 200 + g.rng.int(220);
    const type = (t.data && t.data.mob) || t.mob || 'rattlebones';
    if (g.entities.near(t.x, t.y, t.z, 12, e => e.type === type).length >= 5) return;
    let made = 0;
    for (let k = 0; k < 14 && made < 2; k++) {
      const x = t.x + g.rng.int(9) - 4, z = t.z + g.rng.int(9) - 4;
      for (let y = t.y + 1; y >= t.y - 2; y--) if (PH.T_OPAQUE[w.id(x, y - 1, z)] && !w.solidAt(x, y, z) && !w.solidAt(x, y + 1, z)) { g.entities.spawn(type, x + 0.5, y, z + 0.5, {}); g.fx.smoke(x + 0.5, y + 0.6, z + 0.5, 10, true); made++; break; }
    }
  }
}
