import { CREATURE_STATS, MAX_UNITS, RACES } from '../config';
import {
  Building,
  CreatureKind,
  PropId,
  TileId,
  Unit,
  UnitTrait,
  Village,
} from '../types';
import {
  ArmySquad,
  clamp,
  distSq2D,
  getUnitSpeedRate,
  isMineableProp,
  isRace,
  isTreeProp,
  recomputeUnitStats,
  SECONDS_PER_YEAR,
  SimContext,
  toTileCoord,
} from './context';
import { KingdomSystemState } from './kingdoms';
import { generateUnitName } from './names';
import { tryFoundVillage } from './villages';

const GRAVITY = 22.0;
const STEER_ANGLES = [0.55, -0.55, 1.15, -1.15, 1.8, -1.8, 2.45, -2.45];

const TRAIT_BITS: Record<UnitTrait, number> = {
  blessed: 1 << 0,
  giant: 1 << 1,
  fast: 1 << 2,
  strong: 1 << 3,
  tough: 1 << 4,
  pyromaniac: 1 << 5,
  madness: 1 << 6,
  infected: 1 << 7,
  veteran: 1 << 8,
  wise: 1 << 9,
  immortal: 1 << 10,
  burning: 1 << 11,
};

function traitMask(traits: Set<UnitTrait>): number {
  let mask = 0;
  for (const t of traits) {
    mask |= TRAIT_BITS[t] ?? 0;
  }
  return mask;
}

export interface UnitSystemState {
  elapsed: number;
  traitSignatures: Map<number, number>;
  burnTimers: Map<number, number>;
  sheepBreedTimer: number;
}

export function createUnitSystemState(): UnitSystemState {
  return {
    elapsed: 0,
    traitSignatures: new Map(),
    burnTimers: new Map(),
    sheepBreedTimer: 8.0,
  };
}

export function isFlyingUnit(unit: Unit): boolean {
  return unit.kind === 'dragon';
}

function findNearestWalkable(
  ctx: SimContext,
  gx: number,
  gz: number,
  maxRadius: number,
): { gx: number; gz: number } | null {
  const world = ctx.world;
  const cx = toTileCoord(gx, world.width);
  const cz = toTileCoord(gz, world.height);
  if (world.inBounds(cx, cz) && world.isWalkable(cx, cz) && world.tileTypes[world.index(cx, cz)] !== TileId.Lava) {
    return { gx: cx, gz: cz };
  }

  for (let r = 1; r <= maxRadius; r++) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
        const tx = cx + dx;
        const tz = cz + dz;
        if (!world.inBounds(tx, tz)) continue;
        if (world.isWalkable(tx, tz) && world.tileTypes[world.index(tx, tz)] !== TileId.Lava) {
          return { gx: tx, gz: tz };
        }
      }
    }
  }
  return null;
}

export function createUnit(
  ctx: SimContext,
  unitState: UnitSystemState,
  kind: CreatureKind,
  gx: number,
  gz: number,
  kingdomId = 0,
  villageId = 0,
): Unit | null {
  if (ctx.units.size >= MAX_UNITS) return null;
  const world = ctx.world;
  const flying = kind === 'dragon';

  let sx = clamp(gx, 0.2, world.width - 1.2);
  let sz = clamp(gz, 0.2, world.height - 1.2);

  if (!flying) {
    const tileX = toTileCoord(sx, world.width);
    const tileZ = toTileCoord(sz, world.height);
    if (!world.isWalkable(tileX, tileZ) || world.tileTypes[world.index(tileX, tileZ)] === TileId.Lava) {
      const safe = findNearestWalkable(ctx, sx, sz, 4);
      if (safe) {
        sx = safe.gx + (Math.random() - 0.5) * 0.35;
        sz = safe.gz + (Math.random() - 0.5) * 0.35;
      }
    }
  }

  const civilized = isRace(kind);
  const traits = new Set<UnitTrait>();
  let maxAge: number;
  let role: Unit['role'];

  if (civilized) {
    const r = RACES[kind];
    maxAge = Math.round(r.maxAge * (0.85 + Math.random() * 0.35));
    role = 'villager';
    // Charming occasional innate traits
    const roll = Math.random();
    if (roll < 0.045) traits.add('strong');
    else if (roll < 0.09) traits.add('fast');
    else if (roll < 0.13) traits.add('tough');
    else if (roll < 0.165) traits.add('wise');
    else if (roll < 0.185) traits.add('giant');
    if (kind === 'orc' && Math.random() < 0.04) traits.add('pyromaniac');
  } else {
    const c = CREATURE_STATS[kind];
    maxAge = Math.round(c.maxAge * (0.85 + Math.random() * 0.3));
    role = kind === 'sheep' || kind === 'wolf' ? 'wildlife' : 'monster';
    if (kind === 'dragon') traits.add('immortal');
    if (kind === 'demon') {
      traits.add('pyromaniac');
      traits.add('immortal');
    }
  }

  const groundY = world.getInterpolatedY(sx, sz);
  const id = ctx.nextId();

  const unit: Unit = {
    id,
    name: generateUnitName(kind, false),
    kind,
    isCivilized: civilized,
    x: sx,
    z: sz,
    y: flying ? groundY + 7.5 : groundY,
    vx: 0,
    vz: 0,
    vy: 0,
    facing: Math.random() * Math.PI * 2,
    hp: 10,
    maxHp: 10,
    attack: 5,
    defense: 1,
    speed: 2,
    level: 1,
    xp: 0,
    kills: 0,
    age: civilized ? 14 + Math.random() * 8 : Math.random() * 3,
    maxAge,
    hunger: 0,
    role,
    state: flying ? 'flying' : 'idle',
    traits,
    kingdomId: civilized && kingdomId > 0 ? kingdomId : 0,
    villageId: civilized && villageId > 0 ? villageId : 0,
    targetX: null,
    targetZ: null,
    targetUnitId: null,
    targetBuildingId: null,
    attackCooldown: Math.random() * 0.4,
    actionTimer: Math.random() * 0.5,
    animPhase: Math.random() * Math.PI * 2,
    hitFlash: 0,
    swingTimer: 0,
    isStandardBearer: false,
    squadId: 0,
    scale: 1,
    carryingWood: 0,
    carryingStone: 0,
    carryingFood: 0,
    alive: true,
  };

  const k = unit.kingdomId > 0 ? ctx.kingdoms.get(unit.kingdomId) : undefined;
  recomputeUnitStats(unit, k);
  unit.hp = unit.maxHp;

  ctx.units.set(id, unit);
  unitState.traitSignatures.set(id, traitMask(traits));

  if (kind === 'dragon') {
    ctx.addHistory(
      'disaster',
      `A fearsome dragon, ${unit.name}, descended upon the realm!`,
      sx,
      sz,
      '#dc2626',
    );
  }

  return unit;
}

export function grantUnitXp(ctx: SimContext, unit: Unit, amount: number): void {
  if (!unit.alive) return;
  const k = unit.kingdomId > 0 ? ctx.kingdoms.get(unit.kingdomId) : undefined;
  let xpMult = unit.traits.has('wise') ? 1.5 : 1.0;
  if (unit.isCivilized && k) {
    xpMult *= clamp(k.modifiers.intelligence, 0.4, 8.0);
    if (k.traits.has('ultra_smart')) xpMult *= 2.5;
    if (k.traits.has('god_ascended')) xpMult *= 2.5;
    if (k.traits.has('warlords')) xpMult *= 1.75;
  }
  unit.xp += amount * xpMult;

  const maxLvl =
    k && (k.traits.has('ultra_smart') || k.traits.has('god_ascended') || k.traits.has('warlords'))
      ? 25
      : 15;

  let needed = 28 + unit.level * 24;
  while (unit.xp >= needed && unit.level < maxLvl) {
    unit.xp -= needed;
    unit.level++;

    if (unit.level >= 4 && !unit.traits.has('veteran')) {
      unit.traits.add('veteran');
    }

    recomputeUnitStats(unit, k);
    unit.hp = Math.min(unit.maxHp, unit.hp + unit.maxHp * 0.35);

    if (unit.isCivilized && unit.level === 6) {
      ctx.addHistory(
        'hero',
        `${unit.name} rose as a legendary champion${k ? ` of ${k.name}` : ''}!`,
        unit.x,
        unit.z,
        '#facc15',
      );
      const wp = ctx.world.gridToWorld(unit.x, unit.z);
      ctx.emitVfx({ kind: 'sparkle', wx: wp.x, wy: wp.y + 0.9, wz: wp.z, color: '#facc15', count: 10 });
    }
    needed = 28 + unit.level * 24;
  }
}

function isTileSafeForUnit(ctx: SimContext, unit: Unit, gx: number, gz: number): boolean {
  const world = ctx.world;
  if (!world.inBounds(gx, gz)) return false;
  const idx = world.index(gx, gz);
  const tile = world.tileTypes[idx] as TileId;
  if (tile === TileId.Lava) return unit.kind === 'demon';
  if (!world.isWalkable(gx, gz)) return false;
  if (world.fire[idx] > 0.35 && unit.kind !== 'demon' && !unit.traits.has('burning')) {
    return false;
  }
  return true;
}

function turnToward(current: number, target: number, maxDelta: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxDelta) return target;
  return current + Math.sign(diff) * maxDelta;
}

function moveUnitToward(
  ctx: SimContext,
  unit: Unit,
  tx: number,
  tz: number,
  dt: number,
  speedMult = 1.0,
): boolean {
  const dx = tx - unit.x;
  const dz = tz - unit.z;
  const d2 = dx * dx + dz * dz;
  if (d2 < 0.16) return true;

  const dist = Math.sqrt(d2);
  const world = ctx.world;
  const curGx = toTileCoord(unit.x, world.width);
  const curGz = toTileCoord(unit.z, world.height);
  const inWater = world.isWater(curGx, curGz);
  const effectiveSpeed = unit.speed * speedMult * (inWater ? 0.5 : 1.0);
  const step = Math.min(dist, effectiveSpeed * dt);
  const baseAngle = Math.atan2(dx, dz);

  // Try direct step first
  let chosenX = unit.x;
  let chosenZ = unit.z;
  let moved = false;

  const tryStep = (angle: number, allowWaterFallback: boolean): boolean => {
    const nx = clamp(unit.x + Math.sin(angle) * step, 0.15, world.width - 1.15);
    const nz = clamp(unit.z + Math.cos(angle) * step, 0.15, world.height - 1.15);
    const ngx = toTileCoord(nx, world.width);
    const ngz = toTileCoord(nz, world.height);
    if (isTileSafeForUnit(ctx, unit, ngx, ngz)) {
      chosenX = nx;
      chosenZ = nz;
      return true;
    }
    if (allowWaterFallback && world.inBounds(ngx, ngz) && world.tileTypes[world.index(ngx, ngz)] !== TileId.Lava) {
      chosenX = nx;
      chosenZ = nz;
      return true;
    }
    return false;
  };

  if (tryStep(baseAngle, false)) {
    moved = true;
  } else {
    // Steer around lakes, rivers, cliffs, and fire
    for (let i = 0; i < STEER_ANGLES.length; i++) {
      if (tryStep(baseAngle + STEER_ANGLES[i], false)) {
        moved = true;
        break;
      }
    }
  }

  // If unit is trapped in water/unwalkable terrain, allow swimming toward nearest dry land
  if (!moved && inWater) {
    const dry = findNearestWalkable(ctx, unit.x, unit.z, 6);
    if (dry) {
      const landAngle = Math.atan2(dry.gx - unit.x, dry.gz - unit.z);
      moved = tryStep(landAngle, true);
    } else {
      moved = tryStep(baseAngle, true);
    }
  }

  if (moved) {
    const mx = chosenX - unit.x;
    const mz = chosenZ - unit.z;
    unit.x = chosenX;
    unit.z = chosenZ;
    unit.y = world.getInterpolatedY(unit.x, unit.z);
    if (mx * mx + mz * mz > 1e-6) {
      const moveAngle = Math.atan2(mx, mz);
      unit.facing = turnToward(unit.facing, moveAngle, dt * 11);
    }
    unit.animPhase += effectiveSpeed * dt * 3.1;

    // Luminous aerodynamic speed trails behind ultra_fast / high-speed units!
    const uk = unit.kingdomId > 0 ? ctx.kingdoms.get(unit.kingdomId) : undefined;
    const isSpeedster =
      unit.traits.has('fast') ||
      Boolean(uk && (uk.traits.has('ultra_fast') || uk.modifiers.speed >= 2.2));
    if (isSpeedster && effectiveSpeed >= 3.2 && Math.random() < dt * 7.5) {
      const wp = world.gridToWorld(unit.x, unit.z);
      const trailColor = uk?.traits.has('god_ascended')
        ? '#fde047'
        : uk?.traits.has('ultra_fast')
          ? '#22d3ee'
          : ctx.getKingdomColor(unit.kingdomId, unit.kind);
      ctx.emitVfx({
        kind: 'speed_trail',
        wx: wp.x,
        wy: unit.y + 0.45 * unit.scale,
        wz: wp.z,
        color: trailColor,
      });
    }
  }

  return distSq2D(unit.x, unit.z, tx, tz) < 0.25;
}

function performMeleeAttack(ctx: SimContext, attacker: Unit, target: Unit): void {
  const atkK = attacker.kingdomId > 0 ? ctx.kingdoms.get(attacker.kingdomId) : undefined;
  const tgtK = target.kingdomId > 0 ? ctx.kingdoms.get(target.kingdomId) : undefined;
  const speedRate = getUnitSpeedRate(attacker, atkK);
  const baseCd = attacker.kind === 'wolf' ? 0.7 : attacker.kind === 'orc' ? 0.8 : 0.9;
  const rawDmg = attacker.attack - target.defense * 0.42;
  const dmg = Math.max(2, rawDmg * (0.85 + Math.random() * 0.3));
  attacker.attackCooldown = Math.max(0.24, baseCd / (1 + (speedRate - 1) * 0.65));
  attacker.facing = Math.atan2(target.x - attacker.x, target.z - attacker.z);
  attacker.swingTimer = 1.0;

  ctx.damageUnit(target.id, dmg, attacker.id);

  // Crisp melee knockback velocity impulse (titanic blow for Giants / Titan Strength!)
  const dx = target.x - attacker.x;
  const dz = target.z - attacker.z;
  const len = Math.sqrt(dx * dx + dz * dz) || 1;
  if (target.alive && target.state !== 'grabbed' && !isFlyingUnit(target)) {
    let pushSpeed = attacker.traits.has('giant') ? 5.2 : attacker.kind === 'orc' ? 3.8 : 3.0;
    if (atkK?.traits.has('titan_strength') || atkK?.traits.has('giants')) {
      pushSpeed = Math.max(pushSpeed, 6.4);
    }
    target.vx += (dx / len) * pushSpeed;
    target.vz += (dz / len) * pushSpeed;
  }

  // Zombie infection spread (immortal / god_ascended bloodlines are immune!)
  const tgtImmunePlague =
    target.traits.has('blessed') ||
    target.traits.has('immortal') ||
    Boolean(tgtK && (tgtK.traits.has('immortal') || tgtK.traits.has('god_ascended')));
  if (
    attacker.kind === 'zombie' &&
    target.alive &&
    target.isCivilized &&
    !tgtImmunePlague &&
    Math.random() < 0.55
  ) {
    target.traits.add('infected');
  }

  // Demon / Pyromaniac / Pyro-Forged fire strike!
  const isPyro =
    attacker.kind === 'demon' ||
    attacker.traits.has('pyromaniac') ||
    Boolean(atkK?.traits.has('pyro_forged'));
  const tgtFireproof =
    target.kind === 'demon' ||
    target.kind === 'dragon' ||
    Boolean(tgtK && (tgtK.traits.has('pyro_forged') || tgtK.traits.has('god_ascended')));
  if (isPyro && target.alive && !tgtFireproof && Math.random() < (atkK?.traits.has('pyro_forged') ? 0.85 : 0.45)) {
    target.traits.add('burning');
    const tgx = toTileCoord(target.x, ctx.world.width);
    const tgz = toTileCoord(target.z, ctx.world.height);
    if (!ctx.world.isWater(tgx, tgz)) {
      ctx.world.setFire(tgx, tgz, Math.max(ctx.world.fire[ctx.world.index(tgx, tgz)], 0.65));
    }
  }

  // Close-up battle VFX: metallic clash sparks + sweeping sword slash crescent!
  const midX = (attacker.x + target.x) * 0.5;
  const midZ = (attacker.z + target.z) * 0.5;
  const midWp = ctx.world.gridToWorld(midX, midZ);
  const slashColor = atkK?.traits.has('pyro_forged')
    ? '#ff6b1a'
    : atkK?.traits.has('god_ascended')
      ? '#fde047'
      : ctx.getKingdomColor(attacker.kingdomId, attacker.kind);

  ctx.emitVfx({
    kind: 'clash',
    wx: midWp.x,
    wy: (attacker.y + target.y) * 0.5 + 0.58 * attacker.scale,
    wz: midWp.z,
    color: atkK?.traits.has('pyro_forged') ? '#fb923c' : '#fef08a',
  });
  ctx.emitVfx({
    kind: 'slash',
    wx: midWp.x,
    wy: attacker.y + 0.56 * attacker.scale,
    wz: midWp.z,
    facing: attacker.facing,
    color: slashColor,
  });

  const wp = ctx.world.gridToWorld(target.x, target.z);
  ctx.emitVfx({
    kind: 'hit',
    wx: wp.x,
    wy: target.y + 0.5,
    wz: wp.z,
    color: attacker.kind === 'zombie' ? '#84cc16' : atkK?.traits.has('pyro_forged') ? '#ff6b1a' : '#f87171',
  });
  ctx.emitSound('sword');
}

function performRangedAttack(ctx: SimContext, shooter: Unit, target: Unit): void {
  const k = shooter.kingdomId > 0 ? ctx.kingdoms.get(shooter.kingdomId) : undefined;
  const speedRate = getUnitSpeedRate(shooter, k);
  const dist = Math.sqrt(distSq2D(shooter.x, shooter.z, target.x, target.z));
  const baseCd = shooter.kind === 'elf' ? 1.05 : 1.3;
  shooter.attackCooldown = Math.max(0.35, baseCd / (1 + (speedRate - 1) * 0.65));
  shooter.facing = Math.atan2(target.x - shooter.x, target.z - shooter.z);
  shooter.swingTimer = 0.75;

  const color = k?.traits.has('pyro_forged')
    ? '#ff6b1a'
    : k?.traits.has('god_ascended')
      ? '#fde047'
      : shooter.kingdomId > 0
        ? ctx.getKingdomColor(shooter.kingdomId, shooter.kind)
        : shooter.kind === 'elf'
          ? '#6ee7b7'
          : shooter.kind === 'skeleton'
            ? '#e5e7eb'
            : '#fde68a';

  ctx.spawnProjectile({
    kind: 'arrow',
    sx: shooter.x,
    sy: shooter.y + 0.68 * shooter.scale,
    sz: shooter.z,
    tx: target.x,
    ty: target.y + 0.45,
    tz: target.z,
    color,
    sourceUnitId: shooter.id,
    sourceKingdomId: shooter.kingdomId > 0 ? shooter.kingdomId : undefined,
    damage: Math.max(4, shooter.attack * 1.05),
    radius: 1.35,
    duration: clamp(dist / (13.5 * Math.min(1.6, Math.sqrt(speedRate))), 0.18, 0.85),
    arcHeight: clamp(dist * 0.22, 0.7, 2.8),
  });
  ctx.emitSound('arrow');
}

function findNearestPropInRadius(
  ctx: SimContext,
  cx: number,
  cz: number,
  radius: number,
  matcher: (prop: PropId) => boolean,
): { gx: number; gz: number } | null {
  const world = ctx.world;
  const ix = Math.round(cx);
  const iz = Math.round(cz);
  let bestX = -1;
  let bestZ = -1;
  let bestD2 = radius * radius;

  // Sample up to 36 random offsets first (super fast O(1) lookup on large forests!)
  for (let i = 0; i < 36; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 1 + Math.random() * radius;
    const tx = Math.round(ix + Math.cos(a) * r);
    const tz = Math.round(iz + Math.sin(a) * r);
    if (!world.inBounds(tx, tz)) continue;
    const idx = world.index(tx, tz);
    if (world.fire[idx] > 0.1) continue;
    if (!matcher(world.props[idx] as PropId)) continue;
    const d2 = distSq2D(cx, cz, tx, tz);
    if (d2 < bestD2) {
      bestD2 = d2;
      bestX = tx;
      bestZ = tz;
    }
  }

  return bestX >= 0 ? { gx: bestX, gz: bestZ } : null;
}

function updateDragonAI(ctx: SimContext, unit: Unit, dt: number, elapsed: number): void {
  unit.state = 'flying';
  const world = ctx.world;

  // Pick a dramatic target (village, clustered units, or roaming orbit point)
  if (unit.actionTimer <= 0 || unit.targetX === null || unit.targetZ === null) {
    unit.actionTimer = 1.6 + Math.random() * 1.4;

    const enemy = ctx.spatial.findNearest(
      unit.x,
      unit.z,
      32,
      (other) => other.id !== unit.id && other.kind !== 'dragon',
    );
    if (enemy) {
      unit.targetUnitId = enemy.id;
      unit.targetX = enemy.x;
      unit.targetZ = enemy.z;
    } else {
      // Pick an alive village to terrorize, or circle over the island
      let bestVillage: Village | null = null;
      let bestD2 = Infinity;
      for (const v of ctx.villages.values()) {
        if (!v.alive) continue;
        const d2 = distSq2D(unit.x, unit.z, v.centerX, v.centerZ);
        if (d2 < bestD2) {
          bestD2 = d2;
          bestVillage = v;
        }
      }
      if (bestVillage && Math.random() < 0.72) {
        const orbitA = elapsed * 0.55 + unit.id;
        unit.targetX = clamp(bestVillage.centerX + Math.cos(orbitA) * 7, 3, world.width - 4);
        unit.targetZ = clamp(bestVillage.centerZ + Math.sin(orbitA) * 7, 3, world.height - 4);
      } else {
        unit.targetX = 6 + Math.random() * Math.max(4, world.width - 12);
        unit.targetZ = 6 + Math.random() * Math.max(4, world.height - 12);
      }
      unit.targetUnitId = null;
    }
  }

  // Smooth winged flight toward target
  const dx = (unit.targetX ?? world.width * 0.5) - unit.x;
  const dz = (unit.targetZ ?? world.height * 0.5) - unit.z;
  const dist = Math.sqrt(dx * dx + dz * dz);
  const desiredFacing = dist > 0.5 ? Math.atan2(dx, dz) : unit.facing + dt * 0.6;
  unit.facing = turnToward(unit.facing, desiredFacing, dt * 2.4);

  const flySpeed = unit.speed;
  unit.x = clamp(unit.x + Math.sin(unit.facing) * flySpeed * dt, 1.5, world.width - 2.5);
  unit.z = clamp(unit.z + Math.cos(unit.facing) * flySpeed * dt, 1.5, world.height - 2.5);

  const groundY = world.getInterpolatedY(unit.x, unit.z);
  const desiredY = groundY + 7.2 + Math.sin(elapsed * 1.6 + unit.id) * 0.9;
  unit.y += (desiredY - unit.y) * Math.min(1, dt * 3.5);
  unit.animPhase += dt * 5.2;

  // Breathe fireballs at targets below!
  if (unit.attackCooldown <= 0) {
    let fireTx: number | null = null;
    let fireTz: number | null = null;
    let fireTy = 0;

    if (unit.targetUnitId !== null) {
      const tu = ctx.units.get(unit.targetUnitId);
      if (tu && tu.alive && distSq2D(unit.x, unit.z, tu.x, tu.z) <= 14 * 14) {
        fireTx = tu.x;
        fireTz = tu.z;
        fireTy = tu.y + 0.35;
      }
    }

    if (fireTx === null) {
      // Check for nearby buildings to torch
      for (const b of ctx.buildings.values()) {
        if (!b.alive) continue;
        const d2 = distSq2D(unit.x, unit.z, b.gx, b.gz);
        if (d2 <= 13 * 13 && d2 >= 9) {
          fireTx = b.gx;
          fireTz = b.gz;
          fireTy = world.getSurfaceY(b.gx, b.gz) + 0.6;
          break;
        }
      }
    }

    if (fireTx !== null && fireTz !== null) {
      const fDist = Math.sqrt(distSq2D(unit.x, unit.z, fireTx, fireTz));
      unit.attackCooldown = 2.0 + Math.random() * 0.9;
      ctx.spawnProjectile({
        kind: 'fireball',
        sx: unit.x,
        sy: unit.y - 0.5,
        sz: unit.z,
        tx: fireTx,
        ty: fireTy,
        tz: fireTz,
        color: '#ff6b1a',
        sourceUnitId: unit.id,
        damage: unit.attack,
        radius: 2.7,
        duration: clamp(fDist / 12, 0.32, 1.15),
        arcHeight: 0.9,
      });
      ctx.emitSound('fire');
    }
  }
}

function updateSheepAI(ctx: SimContext, unit: Unit, dt: number): void {
  if (unit.actionTimer <= 0) {
    unit.actionTimer = 0.75 + Math.random() * 0.7;

    // Flee from predators, monsters, or close fire
    const danger = ctx.spatial.findNearest(
      unit.x,
      unit.z,
      8,
      (o) =>
        o.id !== unit.id &&
        (o.kind === 'wolf' ||
          o.kind === 'zombie' ||
          o.kind === 'skeleton' ||
          o.kind === 'demon' ||
          o.kind === 'dragon' ||
          o.traits.has('madness')),
    );
    if (danger) {
      const dx = unit.x - danger.x;
      const dz = unit.z - danger.z;
      const len = Math.sqrt(dx * dx + dz * dz) || 1;
      unit.targetX = clamp(unit.x + (dx / len) * 7, 1, ctx.world.width - 2);
      unit.targetZ = clamp(unit.z + (dz / len) * 7, 1, ctx.world.height - 2);
      unit.state = 'fleeing';
    } else if (unit.state === 'fleeing' || Math.random() < 0.55) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.5 + Math.random() * 4.5;
      unit.targetX = clamp(unit.x + Math.cos(a) * r, 1, ctx.world.width - 2);
      unit.targetZ = clamp(unit.z + Math.sin(a) * r, 1, ctx.world.height - 2);
      unit.state = 'wandering';
    } else {
      unit.state = 'idle';
      unit.targetX = null;
      unit.targetZ = null;
    }
  }

  if (unit.targetX !== null && unit.targetZ !== null) {
    const mult = unit.state === 'fleeing' ? 1.35 : 0.75;
    const arrived = moveUnitToward(ctx, unit, unit.targetX, unit.targetZ, dt, mult);
    if (arrived) {
      unit.state = 'idle';
      unit.targetX = null;
      unit.targetZ = null;
    }
  }
}

function updateMonsterOrWolfAI(ctx: SimContext, unit: Unit, dt: number): void {
  const isWolf = unit.kind === 'wolf';
  const scanRange = isWolf ? 16 : 24;

  if (unit.actionTimer <= 0) {
    unit.actionTimer = 0.55 + Math.random() * 0.45;

    let prey: Unit | null = null;
    if (isWolf) {
      // Wolves prefer sheep first, then stray loners
      prey =
        ctx.spatial.findNearest(unit.x, unit.z, 17, (o) => o.kind === 'sheep') ??
        ctx.spatial.findNearest(
          unit.x,
          unit.z,
          10,
          (o) => o.id !== unit.id && o.kind !== 'wolf' && o.kind !== 'dragon',
        );
    } else if (unit.kind === 'zombie') {
      prey = ctx.spatial.findNearest(
        unit.x,
        unit.z,
        scanRange,
        (o) =>
          o.id !== unit.id &&
          o.kind !== 'zombie' &&
          o.kind !== 'skeleton' &&
          o.kind !== 'dragon',
      );
    } else {
      prey = ctx.spatial.findNearest(
        unit.x,
        unit.z,
        scanRange,
        (o) =>
          o.id !== unit.id &&
          o.kind !== unit.kind &&
          o.kind !== 'dragon',
      );
    }

    if (prey) {
      unit.targetUnitId = prey.id;
      unit.targetBuildingId = null;
      unit.state = 'fighting';
    } else {
      unit.targetUnitId = null;
      // Demons & Zombies also smash nearby buildings when no unit is close
      if (!isWolf && unit.targetBuildingId === null) {
        let bestB: Building | null = null;
        let bestD2 = 16 * 16;
        for (const b of ctx.buildings.values()) {
          if (!b.alive) continue;
          const d2 = distSq2D(unit.x, unit.z, b.gx, b.gz);
          if (d2 < bestD2) {
            bestD2 = d2;
            bestB = b;
          }
        }
        if (bestB) {
          unit.targetBuildingId = bestB.id;
          unit.state = 'fighting';
        }
      }

      if (unit.targetBuildingId === null && (unit.targetX === null || Math.random() < 0.5)) {
        const a = Math.random() * Math.PI * 2;
        const r = 3 + Math.random() * 8;
        unit.targetX = clamp(unit.x + Math.cos(a) * r, 1, ctx.world.width - 2);
        unit.targetZ = clamp(unit.z + Math.sin(a) * r, 1, ctx.world.height - 2);
        unit.state = 'wandering';
      }
    }
  }

  // Engage target unit
  if (unit.targetUnitId !== null) {
    const target = ctx.units.get(unit.targetUnitId);
    if (!target || !target.alive || target.state === 'grabbed') {
      unit.targetUnitId = null;
    } else {
      const d2 = distSq2D(unit.x, unit.z, target.x, target.z);
      if (unit.kind === 'skeleton' && d2 >= 9 && d2 <= 64) {
        unit.state = 'fighting';
        if (unit.attackCooldown <= 0) {
          performRangedAttack(ctx, unit, target);
        }
        return;
      }
      if (d2 <= 1.45 * 1.45) {
        unit.state = 'fighting';
        if (unit.attackCooldown <= 0) {
          performMeleeAttack(ctx, unit, target);
        }
        return;
      }
      moveUnitToward(ctx, unit, target.x, target.z, dt, 1.08);
      return;
    }
  }

  // Attack target building
  if (unit.targetBuildingId !== null) {
    const b = ctx.buildings.get(unit.targetBuildingId);
    if (!b || !b.alive) {
      unit.targetBuildingId = null;
    } else {
      const d2 = distSq2D(unit.x, unit.z, b.gx, b.gz);
      if (d2 <= 1.75 * 1.75) {
        unit.state = 'fighting';
        if (unit.attackCooldown <= 0) {
          unit.attackCooldown = 1.05;
          ctx.damageBuilding(b.id, unit.attack * 0.9);
          if (unit.kind === 'demon') b.onFire = true;
          const wp = ctx.world.gridToWorld(b.gx, b.gz);
          ctx.emitVfx({ kind: 'hit', wx: wp.x, wy: wp.y + 0.7, wz: wp.z, color: '#fb923c' });
          ctx.emitSound('sword');
        }
        return;
      }
      moveUnitToward(ctx, unit, b.gx, b.gz, dt, 1.0);
      return;
    }
  }

  if (unit.targetX !== null && unit.targetZ !== null) {
    const arrived = moveUnitToward(ctx, unit, unit.targetX, unit.targetZ, dt, 0.85);
    if (arrived) {
      unit.targetX = null;
      unit.targetZ = null;
      unit.state = 'idle';
    }
  }
}

function computeSquadFormationTarget(
  ctx: SimContext,
  unit: Unit,
  squad: ArmySquad,
): { gx: number; gz: number; waitPace: number } {
  const bearer = ctx.units.get(squad.standardBearerId);
  const anchorX = squad.state === 'mustering' ? squad.musterX : (bearer?.x ?? squad.musterX);
  const anchorZ = squad.state === 'mustering' ? squad.musterZ : (bearer?.z ?? squad.musterZ);

  const dx = squad.targetX - anchorX;
  const dz = squad.targetZ - anchorZ;
  const distToGoal = Math.hypot(dx, dz) || 1;
  const fx = dx / distToGoal;
  const fz = dz / distToGoal;
  const rx = -fz;
  const rz = fx;

  if (unit.id === squad.standardBearerId) {
    if (squad.state === 'mustering') {
      return { gx: squad.musterX, gz: squad.musterZ, waitPace: 1.0 };
    }
    // Slight pace check so the standard bearer doesn't outrun their own phalanx
    let avgLag = 0;
    let count = 0;
    for (let i = 0; i < squad.memberIds.length; i++) {
      const m = ctx.units.get(squad.memberIds[i]);
      if (!m || !m.alive || m.id === unit.id) continue;
      avgLag += Math.sqrt(distSq2D(unit.x, unit.z, m.x, m.z));
      count++;
    }
    const waitPace = count > 0 && avgLag / count > 5.2 ? 0.72 : 1.05;
    return { gx: squad.targetX, gz: squad.targetZ, waitPace };
  }

  // Deterministic formation rank/column slot around the Standard Bearer
  const slotIdx = Math.max(0, squad.memberIds.indexOf(unit.id));
  const isArcher = unit.role === 'archer';
  let forwardOffset: number;
  let lateralOffset: number;

  if (isArcher) {
    // Disciplined archer backline behind the standard bearer
    const col = (slotIdx % 5) - 2;
    forwardOffset = -2.4 - Math.floor(slotIdx / 5) * 1.1;
    lateralOffset = col * 1.15;
  } else {
    // Frontline shield wall / wedge flanking the standard bearer
    const row = Math.floor(slotIdx / 4);
    const col = (slotIdx % 4) - 1.5;
    forwardOffset = 1.1 - row * 1.05;
    lateralOffset = col * 1.15;
  }

  // Lead slightly toward objective when marching so the whole warband advances smoothly together
  const advanceLead = squad.state === 'mustering' ? 0 : Math.min(distToGoal, 3.2);
  const gx = clamp(
    anchorX + fx * (advanceLead + forwardOffset) + rx * lateralOffset,
    1,
    ctx.world.width - 2,
  );
  const gz = clamp(
    anchorZ + fz * (advanceLead + forwardOffset) + rz * lateralOffset,
    1,
    ctx.world.height - 2,
  );
  return { gx, gz, waitPace: 1.1 };
}

function updateCivilizedAI(
  ctx: SimContext,
  kingdomState: KingdomSystemState,
  unit: Unit,
  dt: number,
): void {
  const isMad = unit.traits.has('madness');
  const village = unit.villageId > 0 ? ctx.villages.get(unit.villageId) : undefined;
  const hasVillage = Boolean(village && village.alive);
  if (!hasVillage && unit.villageId > 0) {
    unit.villageId = 0;
  }

  const squad = unit.squadId ? ctx.squads.get(unit.squadId) : undefined;
  const isCombatRole =
    unit.role === 'soldier' ||
    unit.role === 'archer' ||
    unit.role === 'king' ||
    unit.role === 'leader' ||
    unit.kind === 'orc';

  // Periodic AI decision tick
  if (unit.actionTimer <= 0) {
    unit.actionTimer = squad ? 0.35 + Math.random() * 0.25 : 0.45 + Math.random() * 0.45;

    // 1. Madness overrides all loyalties!
    if (isMad) {
      const victim = ctx.spatial.findNearest(
        unit.x,
        unit.z,
        16,
        (o) => o.id !== unit.id && !isFlyingUnit(o),
      );
      if (victim) {
        unit.targetUnitId = victim.id;
        unit.state = 'fighting';
      } else {
        unit.targetUnitId = null;
        const a = Math.random() * Math.PI * 2;
        unit.targetX = clamp(unit.x + Math.cos(a) * 6, 1, ctx.world.width - 2);
        unit.targetZ = clamp(unit.z + Math.sin(a) * 6, 1, ctx.world.height - 2);
        unit.state = 'wandering';
      }
    } else {
      // 2. Threat / Combat scan
      const scanRange = squad ? 13 : isCombatRole ? 15 : 7;
      const enemy = ctx.spatial.findNearest(unit.x, unit.z, scanRange, (o) => {
        if (o.id === unit.id) return false;
        if (isFlyingUnit(o) && unit.role !== 'archer') return false;
        return ctx.isHostile(unit, o);
      });

      if (enemy) {
        const d2 = distSq2D(unit.x, unit.z, enemy.x, enemy.z);
        if (isCombatRole || d2 < 3.0 * 3.0) {
          unit.targetUnitId = enemy.id;
          unit.targetBuildingId = null;
          unit.state = 'fighting';
        } else {
          // Non-combatant flees toward village center (or away from danger)
          unit.targetUnitId = null;
          if (village && village.alive) {
            unit.targetX = village.centerX;
            unit.targetZ = village.centerZ;
          } else {
            const dx = unit.x - enemy.x;
            const dz = unit.z - enemy.z;
            const len = Math.sqrt(dx * dx + dz * dz) || 1;
            unit.targetX = clamp(unit.x + (dx / len) * 8, 1, ctx.world.width - 2);
            unit.targetZ = clamp(unit.z + (dz / len) * 8, 1, ctx.world.height - 2);
          }
          unit.state = 'fleeing';
        }
      } else {
        unit.targetUnitId = null;

        // 3. Squad Warband Muster & Marching (works even for vanguard units without a local village!)
        if (squad) {
          const form = computeSquadFormationTarget(ctx, unit, squad);
          const enemyVillage =
            squad.targetVillageId !== null ? ctx.villages.get(squad.targetVillageId) : undefined;

          if (
            squad.state !== 'mustering' &&
            enemyVillage &&
            enemyVillage.alive &&
            distSq2D(unit.x, unit.z, enemyVillage.centerX, enemyVillage.centerZ) <= 9.5 * 9.5
          ) {
            let targetB: Building | null = null;
            let bestD2 = 12 * 12;
            for (const bId of enemyVillage.buildingIds) {
              const b = ctx.buildings.get(bId);
              if (!b || !b.alive) continue;
              const bd2 = distSq2D(unit.x, unit.z, b.gx, b.gz);
              if (bd2 < bestD2) {
                bestD2 = bd2;
                targetB = b;
              }
            }
            if (targetB) {
              unit.targetBuildingId = targetB.id;
              unit.state = 'fighting';
            } else {
              unit.targetBuildingId = null;
              unit.targetX = form.gx;
              unit.targetZ = form.gz;
              unit.state = 'marching';
            }
          } else {
            unit.targetBuildingId = null;
            unit.targetX = form.gx;
            unit.targetZ = form.gz;
            unit.state = 'marching';
          }
        } else if (!hasVillage) {
          // 4. Homeless pioneer: join nearby same-race town or found a new village!
          let joined = false;
          for (const v of ctx.villages.values()) {
            if (!v.alive || v.race !== unit.kind) continue;
            if (v.population >= 28) continue;
            if (unit.kingdomId > 0 && v.kingdomId !== unit.kingdomId) continue;
            if (distSq2D(unit.x, unit.z, v.centerX, v.centerZ) <= 15 * 15) {
              unit.villageId = v.id;
              unit.kingdomId = v.kingdomId;
              unit.targetX = v.centerX;
              unit.targetZ = v.centerZ;
              joined = true;
              break;
            }
          }

          if (!joined) {
            const founded = tryFoundVillage(ctx, kingdomState, unit);
            if (!founded && (unit.targetX === null || Math.random() < 0.45)) {
              const a = Math.random() * Math.PI * 2;
              const r = 4 + Math.random() * 8;
              unit.targetX = clamp(unit.x + Math.cos(a) * r, 1, ctx.world.width - 2);
              unit.targetZ = clamp(unit.z + Math.sin(a) * r, 1, ctx.world.height - 2);
              unit.state = 'wandering';
            }
          }
        } else if (village) {
          // 5. Fallback solo war marching for soldiers not yet inside a squad
          const rally =
            (unit.role === 'soldier' || unit.role === 'archer') && unit.kingdomId > 0
              ? ctx.rallyTargets.get(unit.kingdomId)
              : undefined;

          if (rally) {
            const enemyVillage = ctx.villages.get(rally.targetVillageId);
            if (enemyVillage && enemyVillage.alive) {
              const distToEnemySq = distSq2D(unit.x, unit.z, enemyVillage.centerX, enemyVillage.centerZ);
              if (distToEnemySq <= 10 * 10) {
                let targetB: Building | null = null;
                let bestD2 = 12 * 12;
                for (const bId of enemyVillage.buildingIds) {
                  const b = ctx.buildings.get(bId);
                  if (!b || !b.alive) continue;
                  const bd2 = distSq2D(unit.x, unit.z, b.gx, b.gz);
                  if (bd2 < bestD2) {
                    bestD2 = bd2;
                    targetB = b;
                  }
                }
                if (targetB) {
                  unit.targetBuildingId = targetB.id;
                  unit.state = 'fighting';
                } else {
                  unit.targetBuildingId = null;
                  unit.targetX = enemyVillage.centerX + (Math.random() - 0.5) * 4;
                  unit.targetZ = enemyVillage.centerZ + (Math.random() - 0.5) * 4;
                  unit.state = 'marching';
                }
              } else {
                const spreadAngle = (unit.id * 2.39996) % (Math.PI * 2);
                const spreadR = 1.5 + (unit.id % 4) * 0.8;
                unit.targetBuildingId = null;
                unit.targetX = clamp(rally.gx + Math.cos(spreadAngle) * spreadR, 1, ctx.world.width - 2);
                unit.targetZ = clamp(rally.gz + Math.sin(spreadAngle) * spreadR, 1, ctx.world.height - 2);
                unit.state = 'marching';
              }
            }
          } else {
            unit.targetBuildingId = null;

            // 6. Return carried resources to village center
            if (unit.carryingWood > 0 || unit.carryingStone > 0 || unit.carryingFood > 0) {
              unit.targetX = village.centerX;
              unit.targetZ = village.centerZ;
              unit.state = 'gathering';
            } else if (unit.role === 'builder') {
              let workB: Building | null = null;
              for (const bId of village.buildingIds) {
                const b = ctx.buildings.get(bId);
                if (!b || !b.alive) continue;
                if (b.buildProgress < 1 || b.hp < b.maxHp * 0.9) {
                  workB = b;
                  break;
                }
              }
              if (workB) {
                unit.targetBuildingId = workB.id;
                unit.targetX = workB.gx;
                unit.targetZ = workB.gz;
                unit.state = 'building';
              } else {
                assignVillageWander(ctx, unit, village);
              }
            } else if (unit.role === 'farmer') {
              const wheat = findNearestPropInRadius(
                ctx,
                village.centerX,
                village.centerZ,
                11,
                (p) => p === PropId.Wheat || p === PropId.Bush,
              );
              if (wheat) {
                unit.targetX = wheat.gx;
                unit.targetZ = wheat.gz;
                unit.state = 'farming';
              } else {
                assignVillageWander(ctx, unit, village);
              }
            } else if (unit.role === 'woodcutter') {
              const tree = findNearestPropInRadius(
                ctx,
                village.centerX,
                village.centerZ,
                15,
                isTreeProp,
              );
              if (tree) {
                unit.targetX = tree.gx;
                unit.targetZ = tree.gz;
                unit.state = 'gathering';
              } else {
                assignVillageWander(ctx, unit, village);
              }
            } else if (unit.role === 'miner') {
              const ore = findNearestPropInRadius(
                ctx,
                village.centerX,
                village.centerZ,
                17,
                isMineableProp,
              );
              if (ore) {
                unit.targetX = ore.gx;
                unit.targetZ = ore.gz;
                unit.state = 'gathering';
              } else {
                assignVillageWander(ctx, unit, village);
              }
            } else {
              if (unit.targetX === null || Math.random() < 0.4) {
                assignVillageWander(ctx, unit, village);
              }
            }
          }
        }
      }
    }
  }

  // --- Execute active action every frame ---

  // A. Combat against target unit
  if (unit.targetUnitId !== null) {
    const target = ctx.units.get(unit.targetUnitId);
    if (!target || !target.alive || target.state === 'grabbed') {
      unit.targetUnitId = null;
      unit.state = 'idle';
      return;
    }

    const d2 = distSq2D(unit.x, unit.z, target.x, target.z);
    if (unit.role === 'archer') {
      const uk = unit.kingdomId > 0 ? ctx.kingdoms.get(unit.kingdomId) : undefined;
      const smartRangeMult =
        uk && (uk.traits.has('ultra_smart') || uk.modifiers.intelligence >= 3.0) ? 1.4 : 1.0;
      const maxRange = (unit.kind === 'elf' ? 9.4 : 8.8) * smartRangeMult;
      if (d2 <= maxRange * maxRange && d2 >= 4.2 * 4.2) {
        unit.state = 'fighting';
        unit.facing = Math.atan2(target.x - unit.x, target.z - unit.z);
        if (unit.attackCooldown <= 0) {
          performRangedAttack(ctx, unit, target);
        }
        return;
      }
      if (d2 < 4.2 * 4.2) {
        // Shoot if medium-close, kite back if enemy closes in tightly
        if (unit.attackCooldown <= 0 && d2 >= 2.0 * 2.0) {
          performRangedAttack(ctx, unit, target);
        } else if (unit.attackCooldown <= 0 && d2 <= 1.5 * 1.5) {
          performMeleeAttack(ctx, unit, target);
        } else {
          const dx = unit.x - target.x;
          const dz = unit.z - target.z;
          const len = Math.sqrt(dx * dx + dz * dz) || 1;
          moveUnitToward(
            ctx,
            unit,
            clamp(unit.x + (dx / len) * 3.5, 1, ctx.world.width - 2),
            clamp(unit.z + (dz / len) * 3.5, 1, ctx.world.height - 2),
            dt,
            0.95,
          );
        }
        return;
      }
      moveUnitToward(ctx, unit, target.x, target.z, dt, 1.05);
      return;
    }

    // Melee combatant charging into duel
    if (d2 <= 1.45 * 1.45) {
      unit.state = 'fighting';
      if (unit.attackCooldown <= 0) {
        performMeleeAttack(ctx, unit, target);
      }
      return;
    }
    moveUnitToward(ctx, unit, target.x, target.z, dt, 1.15);
    if (Math.random() < dt * 2.0) {
      const wp = ctx.world.gridToWorld(unit.x, unit.z);
      ctx.emitVfx({ kind: 'dust', wx: wp.x, wy: unit.y + 0.08, wz: wp.z, count: 2 });
    }
    return;
  }

  // B. Building or Sieging a target building
  if (unit.targetBuildingId !== null) {
    const b = ctx.buildings.get(unit.targetBuildingId);
    if (!b || !b.alive) {
      unit.targetBuildingId = null;
      unit.state = 'idle';
      return;
    }

    const isFriendlyBuilding = b.kingdomId === unit.kingdomId && unit.state === 'building';
    const d2 = distSq2D(unit.x, unit.z, b.gx, b.gz);

    if (isFriendlyBuilding) {
      if (d2 <= 1.85 * 1.85) {
        const uk = unit.kingdomId > 0 ? ctx.kingdoms.get(unit.kingdomId) : undefined;
        const speedRate = getUnitSpeedRate(unit, uk);
        const buildMult =
          speedRate *
          (uk?.traits.has('ultra_smart') ? 2.0 : 1.0) *
          (uk?.traits.has('god_ascended') ? 1.8 : 1.0) *
          (uk ? Math.sqrt(clamp(uk.modifiers.growth, 0.4, 8.0)) : 1.0);
        unit.facing = Math.atan2(b.gx - unit.x, b.gz - unit.z);
        unit.animPhase += dt * 7;
        if ((unit.swingTimer ?? 0) <= 0.12) {
          unit.swingTimer = 0.85;
        }
        const wasIncomplete = b.buildProgress < 1;
        b.buildProgress = Math.min(1, b.buildProgress + dt * 0.24 * Math.min(5.0, buildMult));
        b.hp = Math.min(b.maxHp, b.hp + b.maxHp * dt * 0.24 * Math.min(5.0, buildMult));
        if (b.onFire) b.onFire = false;
        if (wasIncomplete && b.buildProgress >= 1) {
          grantUnitXp(ctx, unit, 12);
          unit.targetBuildingId = null;
          unit.state = 'idle';
        }
        return;
      }
      moveUnitToward(ctx, unit, b.gx, b.gz, dt, 1.0);
      return;
    }

    // Sieging an enemy building
    const uk = unit.kingdomId > 0 ? ctx.kingdoms.get(unit.kingdomId) : undefined;
    const attackRange = unit.role === 'archer' ? 6.5 * (uk?.traits.has('ultra_smart') ? 1.4 : 1.0) : 1.75;
    if (d2 <= attackRange * attackRange) {
      unit.state = 'fighting';
      unit.facing = Math.atan2(b.gx - unit.x, b.gz - unit.z);
      if (unit.attackCooldown <= 0) {
        const speedRate = getUnitSpeedRate(unit, uk);
        unit.attackCooldown = Math.max(0.32, 1.05 / (1 + (speedRate - 1) * 0.65));
        unit.swingTimer = 1.0;
        ctx.damageBuilding(b.id, unit.attack * 0.85);
        if (unit.traits.has('pyromaniac') || uk?.traits.has('pyro_forged') || Math.random() < 0.12) {
          b.onFire = true;
        }
        const wp = ctx.world.gridToWorld(b.gx, b.gz);
        ctx.emitVfx({ kind: 'clash', wx: wp.x, wy: wp.y + 0.7, wz: wp.z, color: '#fef08a' });
        ctx.emitVfx({
          kind: 'slash',
          wx: wp.x,
          wy: wp.y + 0.65,
          wz: wp.z,
          facing: unit.facing,
          color: uk?.traits.has('pyro_forged') ? '#ff6b1a' : ctx.getKingdomColor(unit.kingdomId, unit.kind),
        });
        ctx.emitSound('sword');
      }
      return;
    }
    moveUnitToward(ctx, unit, b.gx, b.gz, dt, 1.0);
    return;
  }

  // C. Resource deposit, harvesting, marching, or strolling
  if (unit.targetX !== null && unit.targetZ !== null) {
    const squadPace = squad ? computeSquadFormationTarget(ctx, unit, squad).waitPace : 1.05;
    const moveMult =
      unit.state === 'fleeing'
        ? 1.25
        : unit.state === 'marching'
          ? squadPace
          : 0.9;
    const arrived = moveUnitToward(ctx, unit, unit.targetX, unit.targetZ, dt, moveMult);
    if (!arrived) {
      if (unit.state === 'marching' && Math.random() < dt * 2.2) {
        const wp = ctx.world.gridToWorld(unit.x, unit.z);
        ctx.emitVfx({ kind: 'dust', wx: wp.x, wy: unit.y + 0.08, wz: wp.z, count: 2 });
      }
      return;
    }

    // Arrived at village center with cargo? Deposit!
    if (village && village.alive && (unit.carryingWood > 0 || unit.carryingStone > 0 || unit.carryingFood > 0)) {
      village.wood = Math.min(350, village.wood + unit.carryingWood);
      village.stone = Math.min(300, village.stone + unit.carryingStone);
      village.food = Math.min(350, village.food + unit.carryingFood);
      unit.carryingWood = 0;
      unit.carryingStone = 0;
      unit.carryingFood = 0;
      grantUnitXp(ctx, unit, 5);
      unit.targetX = null;
      unit.targetZ = null;
      unit.state = 'idle';
      return;
    }

    // Arrived at a resource prop? Harvest it!
    if (unit.state === 'gathering' || unit.state === 'farming') {
      const gx = toTileCoord(unit.targetX, ctx.world.width);
      const gz = toTileCoord(unit.targetZ, ctx.world.height);
      if (ctx.world.inBounds(gx, gz)) {
        const idx = ctx.world.index(gx, gz);
        const prop = ctx.world.props[idx] as PropId;

        if (unit.state === 'farming' && (prop === PropId.Wheat || prop === PropId.Bush)) {
          unit.animPhase += dt * 6;
          if ((unit.swingTimer ?? 0) <= 0.12) unit.swingTimer = 0.75;
          unit.carryingFood += 9;
          unit.targetX = village ? village.centerX : null;
          unit.targetZ = village ? village.centerZ : null;
          return;
        }

        const uk = unit.kingdomId > 0 ? ctx.kingdoms.get(unit.kingdomId) : undefined;
        const harvestMult = getUnitSpeedRate(unit, uk) * (uk ? Math.sqrt(clamp(uk.modifiers.growth, 0.5, 8.0)) : 1.0);

        if (isTreeProp(prop)) {
          unit.animPhase += dt * 8;
          unit.facing = Math.atan2(gx - unit.x, gz - unit.z);
          if ((unit.swingTimer ?? 0) <= 0.12) {
            unit.swingTimer = 1.0;
            const twp = ctx.world.gridToWorld(gx, gz);
            ctx.emitVfx({ kind: 'wood_chips', wx: twp.x, wy: twp.y + 0.55, wz: twp.z });
          }
          const nextHp = ctx.world.propHealth[idx] - Math.ceil(18 * Math.min(4.0, harvestMult) * dt);
          if (nextHp <= 0) {
            ctx.world.setProp(gx, gz, PropId.None, 0);
            const twp = ctx.world.gridToWorld(gx, gz);
            ctx.emitVfx({ kind: 'wood_chips', wx: twp.x, wy: twp.y + 0.7, wz: twp.z });
            unit.carryingWood += Math.round(12 * (uk ? Math.min(3, Math.sqrt(uk.modifiers.growth)) : 1));
            unit.targetX = village ? village.centerX : null;
            unit.targetZ = village ? village.centerZ : null;
          } else {
            ctx.world.propHealth[idx] = nextHp;
          }
          return;
        }

        if (isMineableProp(prop)) {
          unit.animPhase += dt * 8;
          unit.facing = Math.atan2(gx - unit.x, gz - unit.z);
          if ((unit.swingTimer ?? 0) <= 0.12) {
            unit.swingTimer = 0.9;
            const mwp = ctx.world.gridToWorld(gx, gz);
            ctx.emitVfx({ kind: 'clash', wx: mwp.x, wy: mwp.y + 0.45, wz: mwp.z, color: '#cbd5e1' });
          }
          const nextHp = ctx.world.propHealth[idx] - Math.ceil(22 * Math.min(4.0, harvestMult) * dt);
          if (nextHp <= 0) {
            ctx.world.setProp(gx, gz, PropId.None, 0);
            unit.carryingStone += 10;
            if (village && village.alive) {
              if (prop === PropId.OreIron) village.ore += 6;
              if (prop === PropId.OreGold) village.gold += 14;
            }
            unit.targetX = village ? village.centerX : null;
            unit.targetZ = village ? village.centerZ : null;
          } else {
            ctx.world.propHealth[idx] = nextHp;
          }
          return;
        }
      }
    }

    // While mustering in formation, face the enemy warband
    if (squad && squad.state === 'mustering') {
      unit.facing = turnToward(
        unit.facing,
        Math.atan2(squad.targetX - unit.x, squad.targetZ - unit.z),
        dt * 8,
      );
      return;
    }

    unit.targetX = null;
    unit.targetZ = null;
    if (unit.state !== 'marching') {
      unit.state = 'idle';
    }
  }
}

function assignVillageWander(ctx: SimContext, unit: Unit, village: Village): void {
  const radius =
    unit.role === 'soldier' || unit.role === 'archer' ? 8.5 : 5.5;
  const a = Math.random() * Math.PI * 2;
  const r = 1.0 + Math.random() * radius;
  unit.targetX = clamp(village.centerX + Math.cos(a) * r, 1, ctx.world.width - 2);
  unit.targetZ = clamp(village.centerZ + Math.sin(a) * r, 1, ctx.world.height - 2);
  unit.state = 'wandering';
}

export function updateUnits(
  ctx: SimContext,
  unitState: UnitSystemState,
  kingdomState: KingdomSystemState,
  dt: number,
): void {
  unitState.elapsed += dt;
  const world = ctx.world;

  let sheepCount = 0;

  for (const unit of ctx.units.values()) {
    if (!unit.alive) continue;

    if (unit.kind === 'sheep') sheepCount++;

    // Timers
    if (unit.hitFlash > 0) unit.hitFlash = Math.max(0, unit.hitFlash - dt * 4.2);
    if ((unit.swingTimer ?? 0) > 0) {
      unit.swingTimer = Math.max(0, (unit.swingTimer ?? 0) - dt * 2.8);
    }
    if (unit.attackCooldown > 0) unit.attackCooldown = Math.max(0, unit.attackCooldown - dt);
    unit.actionTimer -= dt;

    // Sync stats if an external god power added/removed a trait (e.g. blessed/madness/infected)
    const unitKingdom = unit.kingdomId > 0 ? ctx.kingdoms.get(unit.kingdomId) : undefined;
    const curMask = traitMask(unit.traits);
    const prevMask = unitState.traitSignatures.get(unit.id);
    if (prevMask !== curMask) {
      unitState.traitSignatures.set(unit.id, curMask);
      recomputeUnitStats(unit, unitKingdom);
    }

    // Grabbed by Divine Magnet: pause AI completely until released!
    if (unit.state === 'grabbed') {
      unit.x = clamp(unit.x, 0.1, world.width - 1.1);
      unit.z = clamp(unit.z, 0.1, world.height - 1.1);
      unit.animPhase += dt * 11;
      continue;
    }

    const flying = isFlyingUnit(unit);

    // Ballistic arc & landing physics for non-flying units tossed by Magnet or Tornado!
    if (!flying) {
      const groundY = world.getInterpolatedY(unit.x, unit.z);
      if (unit.y > groundY + 0.12 || Math.abs(unit.vy) > 0.15) {
        unit.x = clamp(unit.x + unit.vx * dt, 0.15, world.width - 1.15);
        unit.z = clamp(unit.z + unit.vz * dt, 0.15, world.height - 1.15);
        unit.vx *= Math.max(0, 1 - dt * 0.45);
        unit.vz *= Math.max(0, 1 - dt * 0.45);
        unit.vy -= GRAVITY * dt;
        unit.y += unit.vy * dt;
        unit.animPhase += dt * 12;

        const newGroundY = world.getInterpolatedY(unit.x, unit.z);
        if (unit.y <= newGroundY) {
          const impactSpeed = -unit.vy;
          unit.y = newGroundY;
          unit.vx = 0;
          unit.vz = 0;
          unit.vy = 0;

          const gx = toTileCoord(unit.x, world.width);
          const gz = toTileCoord(unit.z, world.height);
          const wp = world.gridToWorld(unit.x, unit.z);

          if (world.isWater(gx, gz)) {
            ctx.emitVfx({ kind: 'splash', wx: wp.x, wy: newGroundY + 0.1, wz: wp.z, count: 8 });
            if (impactSpeed > 19) {
              ctx.damageUnit(unit.id, Math.round((impactSpeed - 17) * 3));
            }
          } else if (impactSpeed > 14.5) {
            const rawFall = Math.round((impactSpeed - 13.5) * 7.5);
            const fallDmg = impactSpeed > 21 ? rawFall : Math.min(rawFall, Math.round(unit.maxHp * 0.85));
            ctx.emitVfx({ kind: 'hit', wx: wp.x, wy: newGroundY + 0.3, wz: wp.z, color: '#e2e8f0' });
            ctx.damageUnit(unit.id, fallDmg);
          }
        }
        continue;
      } else {
        // Keep grounded neatly on changing terrain & apply crisp melee knockback slide
        if (Math.abs(unit.vx) > 0.06 || Math.abs(unit.vz) > 0.06) {
          const kx = clamp(unit.x + unit.vx * dt, 0.15, world.width - 1.15);
          const kz = clamp(unit.z + unit.vz * dt, 0.15, world.height - 1.15);
          const kgx = toTileCoord(kx, world.width);
          const kgz = toTileCoord(kz, world.height);
          if (world.inBounds(kgx, kgz) && world.isWalkable(kgx, kgz)) {
            unit.x = kx;
            unit.z = kz;
          }
          const damp = Math.exp(-9.5 * dt);
          unit.vx *= damp;
          unit.vz *= damp;
          if (Math.abs(unit.vx) < 0.06) unit.vx = 0;
          if (Math.abs(unit.vz) < 0.06) unit.vz = 0;
        } else {
          unit.vx = 0;
          unit.vz = 0;
        }
        unit.y = world.getInterpolatedY(unit.x, unit.z);
        unit.vy = 0;
      }
    }

    const isImmortal =
      unit.traits.has('immortal') ||
      Boolean(unitKingdom && (unitKingdom.traits.has('immortal') || unitKingdom.traits.has('god_ascended')));
    const isGodAscended = Boolean(unitKingdom?.traits.has('god_ascended'));
    const isFireproof =
      unit.kind === 'demon' ||
      unit.kind === 'dragon' ||
      Boolean(unitKingdom && (unitKingdom.traits.has('pyro_forged') || unitKingdom.traits.has('god_ascended')));
    const hazardMitigation = unitKingdom?.traits.has('arcane_shields') ? 0.3 : 1.0;

    // Aging & natural lifespan
    if (
      !isImmortal &&
      unit.kind !== 'dragon' &&
      unit.kind !== 'zombie' &&
      unit.kind !== 'skeleton' &&
      unit.kind !== 'demon'
    ) {
      unit.age += dt / SECONDS_PER_YEAR;
      if (unit.age >= unit.maxAge) {
        ctx.killUnit(unit.id);
        continue;
      }
    }

    // Environmental effects (fire, lava, radiation, deep water)
    const gx = toTileCoord(unit.x, world.width);
    const gz = toTileCoord(unit.z, world.height);
    const idx = world.index(gx, gz);
    const tile = world.tileTypes[idx] as TileId;

    if (!flying) {
      if (isFireproof) {
        if (unit.traits.has('burning')) {
          unit.traits.delete('burning');
          unitState.burnTimers.delete(unit.id);
        }
      } else {
        // Lava
        if (tile === TileId.Lava) {
          unit.traits.add('burning');
          unitState.burnTimers.set(unit.id, 5.0);
          ctx.damageUnit(unit.id, 38 * hazardMitigation * dt);
          if (!unit.alive) continue;
        }

        // Tile Fire
        if (world.fire[idx] > 0.12) {
          unit.traits.add('burning');
          unitState.burnTimers.set(unit.id, 4.5);
        }

        // Active burning trait
        if (unit.traits.has('burning')) {
          if (world.isWater(gx, gz)) {
            unit.traits.delete('burning');
            unitState.burnTimers.delete(unit.id);
          } else {
            const rem = (unitState.burnTimers.get(unit.id) ?? 4.0) - dt;
            ctx.damageUnit(unit.id, 8.5 * hazardMitigation * dt);
            if (!unit.alive) continue;
            if (rem <= 0) {
              unit.traits.delete('burning');
              unitState.burnTimers.delete(unit.id);
            } else {
              unitState.burnTimers.set(unit.id, rem);
            }
          }
        }
      }

      // Radiation sickness (immortal / god_ascended bloodlines are immune!)
      if (!isImmortal && world.radiation[idx] > 0.06 && unit.kind !== 'zombie' && unit.kind !== 'skeleton') {
        ctx.damageUnit(unit.id, (4.5 + world.radiation[idx] * 9) * hazardMitigation * dt);
        if (!unit.alive) continue;
      }

      // Deep water drowning if trapped far from shore
      if (tile === TileId.DeepWater && !isGodAscended) {
        ctx.damageUnit(unit.id, 4.2 * hazardMitigation * dt);
        if (!unit.alive) continue;
      }
    }

    // Zombie infection sickness (immortal / god_ascended auto-cleanse infection!)
    if (unit.traits.has('infected')) {
      if (isImmortal) {
        unit.traits.delete('infected');
      } else if (unit.isCivilized) {
        ctx.damageUnit(unit.id, 3.6 * dt);
        if (!unit.alive) continue;
        // Contagious cough to adjacent citizens
        if (Math.random() < dt * 0.28) {
          const neighbor = ctx.spatial.findNearest(
            unit.x,
            unit.z,
            1.7,
            (o) => {
              if (o.id === unit.id || !o.isCivilized) return false;
              if (o.traits.has('infected') || o.traits.has('blessed') || o.traits.has('immortal')) return false;
              const ok = o.kingdomId > 0 ? ctx.kingdoms.get(o.kingdomId) : undefined;
              if (ok && (ok.traits.has('immortal') || ok.traits.has('god_ascended'))) return false;
              return true;
            },
          );
          if (neighbor) neighbor.traits.add('infected');
        }
      }
    }

    // Continuous Immortal / God-Ascended regeneration (6–9% maxHp/s even in battle!)
    if (unit.hp < unit.maxHp && isImmortal) {
      const pct = isGodAscended ? 0.095 : 0.065;
      unit.hp = Math.min(unit.maxHp, unit.hp + unit.maxHp * pct * dt);
    } else if (
      unit.hp < unit.maxHp &&
      unit.state !== 'fighting' &&
      !unit.traits.has('burning') &&
      !unit.traits.has('infected')
    ) {
      const regen = (unit.traits.has('blessed') ? 4.5 : 1.1) * dt;
      unit.hp = Math.min(unit.maxHp, unit.hp + regen);
    }

    // Dispatch AI per creature kind
    if (unit.kind === 'dragon') {
      updateDragonAI(ctx, unit, dt, unitState.elapsed);
    } else if (unit.kind === 'sheep') {
      updateSheepAI(ctx, unit, dt);
    } else if (unit.isCivilized) {
      updateCivilizedAI(ctx, kingdomState, unit, dt);
    } else {
      updateMonsterOrWolfAI(ctx, unit, dt);
    }
  }

  // Gentle sheep wildlife replenishment so meadows stay lively
  unitState.sheepBreedTimer -= dt;
  if (unitState.sheepBreedTimer <= 0) {
    unitState.sheepBreedTimer = 14.0;
    if (sheepCount >= 2 && sheepCount < 18 && ctx.units.size < MAX_UNITS - 80) {
      for (const u of ctx.units.values()) {
        if (!u.alive || u.kind !== 'sheep') continue;
        const mate = ctx.spatial.findNearest(
          u.x,
          u.z,
          6,
          (o) => o.id !== u.id && o.kind === 'sheep',
        );
        if (mate) {
          ctx.spawnUnit('sheep', u.x + (Math.random() - 0.5) * 1.6, u.z + (Math.random() - 0.5) * 1.6);
          break;
        }
      }
    }
  }
}
