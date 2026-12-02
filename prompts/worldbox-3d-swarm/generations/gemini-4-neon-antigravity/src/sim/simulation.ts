import {
  createDefaultKingdomModifiers,
  KINGDOM_PRESETS,
  KINGDOM_TRAIT_MAP,
  MAX_UNITS,
  RACES,
  TILE_STYLES,
} from '../config';
import { eventBus } from '../events';
import {
  ActiveProjectile,
  Building,
  CreatureKind,
  DiplomacyRelation,
  EngineStats,
  HistoryEvent,
  ISimulation,
  IWorldGrid,
  Kingdom,
  KingdomModifiers,
  KingdomTraitId,
  PropId,
  RaceId,
  SoundEvent,
  TileId,
  Unit,
  UnitTrait,
  VfxEvent,
  Village,
  WorldAge,
} from '../types';
import {
  ArmySquad,
  clamp,
  distSq2D,
  isRace,
  isTreeProp,
  markDemigodChampion,
  RallyTarget,
  recomputeKingdomCitizens,
  recomputeUnitStats,
  SECONDS_PER_YEAR,
  SimContext,
  toTileCoord,
  UnitSpatialGrid,
} from './context';
import { generateUnitName } from './names';
import {
  createArmySquad,
  createKingdomSystemState,
  declareWarInKingdoms,
  KingdomSystemState,
  makePeaceInKingdoms,
  setRelationInKingdoms,
  updateKingdoms,
} from './kingdoms';
import {
  createUnit,
  createUnitSystemState,
  grantUnitXp,
  UnitSystemState,
  updateUnits,
} from './units';
import {
  clearTreesInRadius,
  createVillageSystemState,
  tryFoundVillage,
  updateVillages,
  VillageSystemState,
} from './villages';

const WORLD_AGES: readonly WorldAge[] = [
  'Age of Hope',
  'Age of Sun',
  'Age of Wonders',
  'Age of Ice',
  'Age of Tears',
];

const RACE_ORDER: readonly RaceId[] = ['human', 'elf', 'orc', 'dwarf'];

const MAX_HISTORY = 120;

const ORTHO: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export class Simulation implements ISimulation, SimContext {
  year = 1;
  month = 1;
  age: WorldAge = 'Age of Hope';
  units = new Map<number, Unit>();
  buildings = new Map<number, Building>();
  villages = new Map<number, Village>();
  kingdoms = new Map<number, Kingdom>();
  history: HistoryEvent[] = [];
  projectiles: ActiveProjectile[] = [];

  world!: IWorldGrid;
  spatial = new UnitSpatialGrid(8);
  rallyTargets = new Map<number, RallyTarget>();
  squads = new Map<number, ArmySquad>();

  private hasWorld = false;
  private idCounter = 1;
  private historyIdCounter = 1;
  private yearAccumulator = 0;
  private ageIndex = 0;
  private nextAgeYear = 20;
  private envTimer = 0;
  private activeFireCount = 0;
  private zombieOutbreakCooldown = 0;

  private kingdomState: KingdomSystemState = createKingdomSystemState();
  private villageState: VillageSystemState = createVillageSystemState();
  private unitState: UnitSystemState = createUnitSystemState();

  private soundCooldowns = new Map<SoundEvent, number>();
  private clockMs = 0;
  private hitVfxThisStep = 0;
  private clashVfxThisStep = 0;
  private slashVfxThisStep = 0;
  private dustVfxThisStep = 0;
  private chipVfxThisStep = 0;
  private speedTrailVfxThisStep = 0;

  constructor(world?: IWorldGrid) {
    if (world) {
      this.reset(world);
    }
  }

  nextId(): number {
    return this.idCounter++;
  }

  reset(world: IWorldGrid, worldName?: string): void {
    this.world = world;
    this.hasWorld = true;

    this.year = 1;
    this.month = 1;
    this.age = 'Age of Hope';
    this.ageIndex = 0;
    this.nextAgeYear = 20;
    this.yearAccumulator = 0;
    this.envTimer = 0;
    this.activeFireCount = 0;
    this.zombieOutbreakCooldown = 0;

    this.units.clear();
    this.buildings.clear();
    this.villages.clear();
    this.kingdoms.clear();
    this.history = [];
    this.projectiles = [];
    this.rallyTargets.clear();
    this.squads.clear();
    this.soundCooldowns.clear();

    this.idCounter = 1;
    this.historyIdCounter = 1;
    this.kingdomState = createKingdomSystemState();
    this.villageState = createVillageSystemState();
    this.unitState = createUnitSystemState();

    const label = worldName ? `The realm of ${worldName}` : 'A new world';
    this.addHistory('world', `${label} dawned in the ${this.age}.`, world.width * 0.5, world.height * 0.5, '#38bdf8');
  }

  update(dt: number): void {
    if (!this.hasWorld || dt <= 0) return;

    const clampedDt = Math.min(dt, 0.35);
    const steps = clampedDt > 0.05 ? Math.min(6, Math.ceil(clampedDt / 0.05)) : 1;
    const stepDt = clampedDt / steps;

    for (let s = 0; s < steps; s++) {
      this.stepSimulation(stepDt);
    }
  }

  private stepSimulation(dt: number): void {
    this.clockMs += dt * 1000;
    this.hitVfxThisStep = 0;
    this.clashVfxThisStep = 0;
    this.slashVfxThisStep = 0;
    this.dustVfxThisStep = 0;
    this.chipVfxThisStep = 0;
    this.speedTrailVfxThisStep = 0;
    if (this.zombieOutbreakCooldown > 0) {
      this.zombieOutbreakCooldown = Math.max(0, this.zombieOutbreakCooldown - dt);
    }

    // 1. Advance calendar (~8s per year at 1x speed)
    this.yearAccumulator += dt;
    while (this.yearAccumulator >= SECONDS_PER_YEAR) {
      this.yearAccumulator -= SECONDS_PER_YEAR;
      this.year++;
      this.evaluateWorldAge();
    }
    this.month = Math.min(12, Math.floor((this.yearAccumulator / SECONDS_PER_YEAR) * 12) + 1);

    // 2. Rebuild spatial hash grid in O(N)
    this.spatial.rebuild(this.world.width, this.world.height, this.units);

    // 3. Update active sim projectiles (arrows & dragon fireballs)
    this.updateProjectiles(dt);

    // 4. Update units, villages/buildings, kingdoms/diplomacy
    updateUnits(this, this.unitState, this.kingdomState, dt);
    updateVillages(this, this.villageState, dt);
    updateKingdoms(this, this.kingdomState, dt);

    // 5. Throttled environmental tick (fire spread, lava, radiation, regrowth)
    this.envTimer -= dt;
    if (this.envTimer <= 0) {
      this.envTimer = 0.25;
      this.updateEnvironment(0.25);
    }

    // 6. Sweep dead units & buildings so maps remain lean and accurate
    this.sweepDeadEntities();
  }

  private sweepDeadEntities(): void {
    for (const [id, u] of this.units) {
      if (!u.alive) {
        this.units.delete(id);
        this.unitState.traitSignatures.delete(id);
        this.unitState.burnTimers.delete(id);
      }
    }
    for (const [id, b] of this.buildings) {
      if (!b.alive) {
        this.buildings.delete(id);
      }
    }
  }

  private evaluateWorldAge(): void {
    const activeWars = this.countActiveWars();
    let chaosMonsters = 0;
    for (const u of this.units.values()) {
      if (u.alive && (u.kind === 'dragon' || u.kind === 'demon')) chaosMonsters++;
    }

    const chaosCondition = activeWars >= 2 || this.activeFireCount >= 35 || chaosMonsters >= 2;
    if (chaosCondition && this.age !== 'Age of Chaos') {
      this.age = 'Age of Chaos';
      this.addHistory('world', 'The skies darkened — the Age of Chaos has begun!', undefined, undefined, '#f97316');
      return;
    }

    if (this.year >= this.nextAgeYear || (this.age === 'Age of Chaos' && !chaosCondition && this.year % 4 === 0)) {
      this.ageIndex = (this.ageIndex + 1) % WORLD_AGES.length;
      this.age = WORLD_AGES[this.ageIndex];
      this.nextAgeYear = this.year + 20;
      this.addHistory('world', `A new era dawned: the ${this.age}.`, undefined, undefined, '#38bdf8');
    }
  }

  private updateProjectiles(dt: number): void {
    let writeIdx = 0;
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (!p.alive) continue;

      p.progress += dt / Math.max(0.05, p.duration);
      const t = Math.min(1, p.progress);
      p.x = p.sx + (p.tx - p.sx) * t;
      p.z = p.sz + (p.tz - p.sz) * t;
      p.y = p.sy + (p.ty - p.sy) * t + Math.sin(t * Math.PI) * p.arcHeight;

      if (p.progress >= 1) {
        p.alive = false;
        this.resolveProjectileImpact(p);
      } else {
        this.projectiles[writeIdx++] = p;
      }
    }
    this.projectiles.length = writeIdx;
  }

  private resolveProjectileImpact(p: ActiveProjectile): void {
    const wp = this.world.gridToWorld(p.tx, p.tz);

    if (p.kind === 'arrow') {
      const srcKingdom = p.sourceKingdomId ? this.kingdoms.get(p.sourceKingdomId) : undefined;
      const isPyroArrow = Boolean(srcKingdom?.traits.has('pyro_forged'));
      const hitRadius = Math.max(1.35, p.radius);
      const victim = this.spatial.findNearest(p.tx, p.tz, hitRadius, (u) => {
        if (u.id === p.sourceUnitId) return false;
        if (p.sourceKingdomId && u.kingdomId === p.sourceKingdomId && !u.traits.has('madness')) {
          return false;
        }
        return true;
      });

      if (victim) {
        const dmg = Math.max(2, p.damage - victim.defense * 0.35);
        this.damageUnit(victim.id, dmg, p.sourceUnitId);
        if (isPyroArrow && victim.alive) {
          const vk = victim.kingdomId > 0 ? this.kingdoms.get(victim.kingdomId) : undefined;
          const fireproof =
            victim.kind === 'demon' ||
            victim.kind === 'dragon' ||
            Boolean(vk && (vk.traits.has('pyro_forged') || vk.traits.has('god_ascended')));
          if (!fireproof) {
            victim.traits.add('burning');
            this.unitState.burnTimers.set(victim.id, 5.0);
          }
          const gx = toTileCoord(victim.x, this.world.width);
          const gz = toTileCoord(victim.z, this.world.height);
          if (this.world.inBounds(gx, gz) && !this.world.isWater(gx, gz)) {
            this.world.setFire(gx, gz, Math.max(this.world.fire[this.world.index(gx, gz)], 0.6));
          }
        }
        this.emitVfx({
          kind: 'hit',
          wx: wp.x,
          wy: victim.y + 0.5,
          wz: wp.z,
          color: isPyroArrow ? '#ff6b1a' : '#fde68a',
        });
      } else {
        const b = this.getBuildingAt(Math.round(p.tx), Math.round(p.tz));
        if (b && b.alive && (!p.sourceKingdomId || b.kingdomId !== p.sourceKingdomId)) {
          this.damageBuilding(b.id, p.damage * 0.5);
          if (isPyroArrow) b.onFire = true;
        }
      }
      return;
    }

    if (p.kind === 'fireball') {
      const r = Math.max(2.0, p.radius);
      const victims = this.spatial.queryRadius(p.tx, p.tz, r);
      for (let i = 0; i < victims.length; i++) {
        const v = victims[i];
        if (v.id === p.sourceUnitId || v.kind === 'dragon' || v.kind === 'demon') continue;
        const d = Math.sqrt(distSq2D(p.tx, p.tz, v.x, v.z));
        const falloff = clamp(1 - d / (r + 0.5), 0.35, 1);
        this.damageUnit(v.id, p.damage * falloff, p.sourceUnitId);
        if (v.alive) {
          v.traits.add('burning');
          this.unitState.burnTimers.set(v.id, 5.5);
        }
      }

      const bList = this.getBuildingsInRadius(p.tx, p.tz, r);
      for (let i = 0; i < bList.length; i++) {
        bList[i].onFire = true;
        this.damageBuilding(bList[i].id, p.damage * 0.85);
      }

      // Ignite terrain tiles in blast radius
      const cx = Math.round(p.tx);
      const cz = Math.round(p.tz);
      const rCeil = Math.ceil(r);
      for (let dz = -rCeil; dz <= rCeil; dz++) {
        for (let dx = -rCeil; dx <= rCeil; dx++) {
          if (dx * dx + dz * dz > r * r) continue;
          const gx = cx + dx;
          const gz = cz + dz;
          if (!this.world.inBounds(gx, gz) || this.world.isWater(gx, gz)) continue;
          const idx = this.world.index(gx, gz);
          if (this.world.tileTypes[idx] !== TileId.Ice && this.world.tileTypes[idx] !== TileId.Snow) {
            this.world.setFire(gx, gz, Math.max(this.world.fire[idx], 0.85));
          }
        }
      }

      this.emitVfx({ kind: 'fire_burst', wx: wp.x, wy: p.ty, wz: wp.z, radius: r });
      this.emitSound('explosion');
      return;
    }

    // Fallback explosion handling if meteor/bomb/nuke ever lives in sim.projectiles
    const r = Math.max(2.5, p.radius);
    const victims = this.spatial.queryRadius(p.tx, p.tz, r);
    for (let i = 0; i < victims.length; i++) {
      this.damageUnit(victims[i].id, p.damage, p.sourceUnitId);
    }
    const bList = this.getBuildingsInRadius(p.tx, p.tz, r);
    for (let i = 0; i < bList.length; i++) {
      this.damageBuilding(bList[i].id, p.damage);
    }
    this.emitVfx({
      kind: 'explosion',
      wx: wp.x,
      wy: p.ty,
      wz: wp.z,
      radius: r,
      color: p.color,
      isNuke: p.kind === 'nuke',
    });
  }

  private updateEnvironment(dt: number): void {
    const world = this.world;
    const w = world.width;
    const h = world.height;
    const fire = world.fire;
    const rad = world.radiation;
    const tiles = world.tileTypes;
    const props = world.props;
    const propHp = world.propHealth;

    let fires = 0;
    const newIgnitions: { gx: number; gz: number }[] = [];

    for (let z = 0; z < h; z++) {
      const row = z * w;
      for (let x = 0; x < w; x++) {
        const idx = row + x;
        const tile = tiles[idx] as TileId;
        const f = fire[idx];

        if (f > 0.01) {
          if (
            tile === TileId.DeepWater ||
            tile === TileId.ShallowWater ||
            tile === TileId.Ice ||
            tile === TileId.Snow
          ) {
            world.setFire(x, z, 0);
          } else {
            fires++;
            let nextF = f - dt * 0.095;
            const prop = props[idx] as PropId;

            // Burn trees, wheat, bushes
            if (isTreeProp(prop) || prop === PropId.Wheat || prop === PropId.Bush) {
              const hp = propHp[idx] - Math.ceil(36 * dt);
              if (hp <= 0) {
                world.setProp(x, z, PropId.None, 0);
                if (tile !== TileId.Lava) {
                  world.setTile(x, z, TileId.Ash);
                }
                nextF = Math.min(1, nextF + 0.16);
              } else {
                propHp[idx] = hp;
              }
            } else if (TILE_STYLES[tile].flammable && nextF < 0.28 && Math.random() < 0.14) {
              world.setTile(x, z, TileId.Ash);
            }

            // Ignite buildings standing in fire
            const bId = world.buildingId[idx];
            if (bId > 0) {
              const b = this.buildings.get(bId);
              if (b && b.alive) b.onFire = true;
            }

            // Spread fire to adjacent flammable tiles/props/buildings
            if (f > 0.25 && Math.random() < f * 0.42 * dt) {
              const d = ORTHO[Math.floor(Math.random() * 4)];
              const nx = x + d[0];
              const nz = z + d[1];
              if (world.inBounds(nx, nz)) {
                const nIdx = world.index(nx, nz);
                if (fire[nIdx] < 0.12) {
                  const nTile = tiles[nIdx] as TileId;
                  const nProp = props[nIdx] as PropId;
                  const flammable =
                    TILE_STYLES[nTile].flammable ||
                    isTreeProp(nProp) ||
                    nProp === PropId.Wheat ||
                    world.buildingId[nIdx] > 0;
                  if (flammable && nTile !== TileId.Ash) {
                    newIgnitions.push({ gx: nx, gz: nz });
                  }
                }
              }
            }

            world.setFire(x, z, nextF > 0.025 ? nextF : 0);
          }
        }

        // Lava occasionally ignites adjacent grass/forest
        if (tile === TileId.Lava && Math.random() < 0.08 * dt) {
          const d = ORTHO[Math.floor(Math.random() * 4)];
          const nx = x + d[0];
          const nz = z + d[1];
          if (world.inBounds(nx, nz)) {
            const nIdx = world.index(nx, nz);
            const nTile = tiles[nIdx] as TileId;
            if (TILE_STYLES[nTile].flammable && fire[nIdx] < 0.2) {
              newIgnitions.push({ gx: nx, gz: nz });
            }
          }
        }

        // Slow radiation decay
        const r = rad[idx];
        if (r > 0.005) {
          const nextR = r - dt * 0.018;
          world.setRadiation(x, z, nextR > 0.005 ? nextR : 0);
        }
      }
    }

    for (let i = 0; i < newIgnitions.length; i++) {
      const p = newIgnitions[i];
      world.setFire(p.gx, p.gz, 0.7);
    }
    this.activeFireCount = fires;

    // Sample random fertile tiles for organic forest regrowth & ash healing
    const samples = 26;
    for (let s = 0; s < samples; s++) {
      const x = Math.floor(Math.random() * w);
      const z = Math.floor(Math.random() * h);
      const idx = world.index(x, z);
      if (fire[idx] > 0.01 || rad[idx] > 0.02 || world.buildingId[idx] > 0) continue;

      const tile = tiles[idx] as TileId;

      // Ash slowly recovers to fertile Grass when adjacent to living grass/forest
      if (tile === TileId.Ash) {
        let fertileAdj = false;
        for (let d = 0; d < 4; d++) {
          const nx = x + ORTHO[d][0];
          const nz = z + ORTHO[d][1];
          if (!world.inBounds(nx, nz)) continue;
          const nt = tiles[world.index(nx, nz)] as TileId;
          if (nt === TileId.Grass || nt === TileId.Forest || nt === TileId.Enchanted) {
            fertileAdj = true;
            break;
          }
        }
        if (fertileAdj && Math.random() < 0.06) {
          world.setTile(x, z, TileId.Grass);
        }
        continue;
      }

      // Sapling regrowth on fertile unbuilt tiles adjacent to existing trees (never choking village streets/plazas)
      if (
        (tile === TileId.Forest || tile === TileId.Grass || tile === TileId.Enchanted) &&
        props[idx] === PropId.None &&
        Math.random() < 0.055
      ) {
        let nearbyTrees = 0;
        let nearTownFeature = false;
        let sampleTree: PropId = PropId.None;
        for (let dz = -1; dz <= 1; dz++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dz === 0) continue;
            const nx = x + dx;
            const nz = z + dz;
            if (!world.inBounds(nx, nz)) continue;
            const nIdx = world.index(nx, nz);
            if (world.buildingId[nIdx] > 0) {
              nearTownFeature = true;
              break;
            }
            const np = props[nIdx] as PropId;
            if (np === PropId.Road) {
              nearTownFeature = true;
              break;
            }
            if (isTreeProp(np)) {
              nearbyTrees++;
              sampleTree = np;
            }
          }
          if (nearTownFeature) break;
        }
        if (!nearTownFeature && nearbyTrees >= 1 && nearbyTrees <= 3 && sampleTree !== PropId.None) {
          const grown =
            tile === TileId.Enchanted ? PropId.TreeEnchanted : sampleTree;
          world.setProp(x, z, grown);
        }
      }
    }
  }

  spawnUnit(
    kind: CreatureKind,
    gx: number,
    gz: number,
    kingdomId = 0,
    villageId = 0,
  ): Unit | null {
    if (!this.hasWorld) return null;
    return createUnit(this, this.unitState, kind, gx, gz, kingdomId, villageId);
  }

  damageUnit(unitId: number, amount: number, attackerId?: number): void {
    const unit = this.units.get(unitId);
    if (!unit || !unit.alive || amount <= 0) return;

    unit.hp -= amount;
    unit.hitFlash = 1.0;

    // Auto-retaliation if attacked while not actively targeting another unit
    if (
      attackerId !== undefined &&
      attackerId !== unitId &&
      unit.alive &&
      unit.kind !== 'sheep' &&
      unit.targetUnitId === null
    ) {
      const attacker = this.units.get(attackerId);
      if (attacker && attacker.alive) {
        unit.targetUnitId = attackerId;
        unit.state = 'fighting';
      }
    }

    if (unit.hp <= 0) {
      this.killUnit(unitId, attackerId);
    }
  }

  killUnit(unitId: number, killerId?: number): void {
    const unit = this.units.get(unitId);
    if (!unit || !unit.alive) return;

    unit.hp = 0;
    unit.alive = false;

    // Emit dramatic fallen warrior VFX on battle deaths
    if (
      this.hasWorld &&
      (killerId !== undefined ||
        unit.role === 'soldier' ||
        unit.role === 'archer' ||
        unit.role === 'king' ||
        unit.role === 'leader' ||
        unit.isStandardBearer)
    ) {
      const wp = this.world.gridToWorld(unit.x, unit.z);
      this.emitVfx({
        kind: 'fallen',
        wx: wp.x,
        wy: unit.y + 0.08,
        wz: wp.z,
        color: this.getKingdomColor(unit.kingdomId, unit.kind),
      });
    }

    const killer = killerId !== undefined ? this.units.get(killerId) : undefined;
    if (killer && killer.alive && killer.id !== unit.id) {
      killer.kills++;
      const xpReward =
        unit.kind === 'dragon'
          ? 240
          : unit.kind === 'demon'
            ? 85
            : unit.role === 'king'
              ? 65
              : unit.isCivilized
                ? 24
                : 15;
      grantUnitXp(this, killer, xpReward);

      if (killer.kingdomId > 0) {
        const kKingdom = this.kingdoms.get(killer.kingdomId);
        if (kKingdom && kKingdom.alive) {
          kKingdom.totalKills++;
        }
        // Orc raiding plunder bonus!
        if (killer.kind === 'orc' && killer.villageId > 0) {
          const kv = this.villages.get(killer.villageId);
          if (kv && kv.alive) {
            kv.gold = Math.min(500, kv.gold + 5);
            kv.food = Math.min(350, kv.food + 3);
          }
        }
      }

      if (unit.kind === 'dragon') {
        killer.traits.add('veteran');
        killer.traits.add('blessed');
        recomputeUnitStats(killer, killer.kingdomId > 0 ? this.kingdoms.get(killer.kingdomId) : undefined);
        this.addHistory(
          'hero',
          `${killer.name} slayed the dragon ${unit.name}!`,
          unit.x,
          unit.z,
          '#facc15',
        );
      } else if (unit.role === 'king' && unit.kingdomId > 0) {
        const vk = this.kingdoms.get(unit.kingdomId);
        if (vk && vk.alive) {
          this.addHistory(
            'war',
            `King ${unit.name} of ${vk.name} was slain by ${killer.name}!`,
            unit.x,
            unit.z,
            '#ef4444',
          );
        }
      }
    }

    // Infected civilized citizens rise as Zombies upon death!
    if (
      unit.isCivilized &&
      unit.traits.has('infected') &&
      this.units.size < MAX_UNITS - 5
    ) {
      const z = createUnit(this, this.unitState, 'zombie', unit.x, unit.z, 0, 0);
      if (z) {
        const wp = this.world.gridToWorld(unit.x, unit.z);
        this.emitVfx({ kind: 'sparkle', wx: wp.x, wy: wp.y + 0.6, wz: wp.z, color: '#84cc16', count: 8 });
        if (this.zombieOutbreakCooldown <= 0) {
          this.zombieOutbreakCooldown = 35;
          this.addHistory('disaster', `A zombie plague broke out near ${unit.name}'s fall!`, unit.x, unit.z, '#84cc16');
        }
      }
    }
  }

  damageBuilding(buildingId: number, amount: number): void {
    const b = this.buildings.get(buildingId);
    if (!b || !b.alive || amount <= 0) return;
    b.hp -= amount;
    if (b.hp <= 0) {
      this.destroyBuilding(buildingId);
    }
  }

  destroyBuilding(buildingId: number): void {
    const b = this.buildings.get(buildingId);
    if (!b || !b.alive) return;

    b.hp = 0;
    b.alive = false;

    if (this.hasWorld && this.world.inBounds(b.gx, b.gz)) {
      const idx = this.world.index(b.gx, b.gz);
      if (this.world.buildingId[idx] === b.id) {
        this.world.setBuilding(b.gx, b.gz, 0);
      }
      const wp = this.world.gridToWorld(b.gx, b.gz);
      this.emitVfx({ kind: 'smoke', wx: wp.x, wy: wp.y + 0.5, wz: wp.z, count: 6 });
    }

    const v = this.villages.get(b.villageId);
    if (v) {
      v.buildingIds = v.buildingIds.filter((id) => id !== buildingId);
    }
  }

  declareWar(kingdomA: number, kingdomB: number, reason?: string): boolean {
    return declareWarInKingdoms(this, this.kingdomState, kingdomA, kingdomB, reason);
  }

  makePeace(kingdomA: number, kingdomB: number, reason?: string): boolean {
    return makePeaceInKingdoms(this, this.kingdomState, kingdomA, kingdomB, reason);
  }

  setRelation(kingdomA: number, kingdomB: number, relation: DiplomacyRelation): void {
    setRelationInKingdoms(this, this.kingdomState, kingdomA, kingdomB, relation);
  }

  addHistory(
    category: HistoryEvent['category'],
    text: string,
    gx?: number,
    gz?: number,
    color?: string,
  ): void {
    const ev: HistoryEvent = {
      id: this.historyIdCounter++,
      year: this.year,
      category,
      text,
      gx,
      gz,
      color,
    };
    this.history.push(ev);
    if (this.history.length > MAX_HISTORY) {
      this.history.shift();
    }
    eventBus.emit('history', ev);
  }

  emitVfx(ev: VfxEvent): void {
    if (ev.kind === 'hit' || ev.kind === 'smoke') {
      if (this.hitVfxThisStep >= 6) return;
      this.hitVfxThisStep++;
    } else if (ev.kind === 'clash') {
      if (this.clashVfxThisStep >= 6) return;
      this.clashVfxThisStep++;
    } else if (ev.kind === 'slash') {
      if (this.slashVfxThisStep >= 6) return;
      this.slashVfxThisStep++;
    } else if (ev.kind === 'dust') {
      if (this.dustVfxThisStep >= 5) return;
      this.dustVfxThisStep++;
    } else if (ev.kind === 'wood_chips') {
      if (this.chipVfxThisStep >= 4) return;
      this.chipVfxThisStep++;
    } else if (ev.kind === 'speed_trail') {
      if (this.speedTrailVfxThisStep >= 8) return;
      this.speedTrailVfxThisStep++;
    }
    eventBus.emit('vfx', ev);
  }

  emitSound(ev: SoundEvent): void {
    const minInterval = ev === 'sword' || ev === 'arrow' ? 140 : ev === 'fire' ? 180 : 90;
    const last = this.soundCooldowns.get(ev) ?? -1e9;
    if (this.clockMs - last < minInterval) return;
    this.soundCooldowns.set(ev, this.clockMs);
    eventBus.emit('sound', ev);
  }

  spawnProjectile(
    proj: Omit<ActiveProjectile, 'id' | 'x' | 'y' | 'z' | 'progress' | 'alive'>,
  ): void {
    if (this.projectiles.length >= 260) return;
    this.projectiles.push({
      ...proj,
      id: this.nextId(),
      x: proj.sx,
      y: proj.sy,
      z: proj.sz,
      progress: 0,
      alive: true,
    });
  }

  isHostile(a: Unit, b: Unit): boolean {
    if (a.id === b.id || !a.alive || !b.alive) return false;
    if (a.traits.has('madness') || b.traits.has('madness')) return true;

    const aMonster = a.role === 'monster';
    const bMonster = b.role === 'monster';
    if (aMonster || bMonster) {
      if (a.kind === b.kind) return false;
      if (
        (a.kind === 'zombie' && b.kind === 'skeleton') ||
        (a.kind === 'skeleton' && b.kind === 'zombie')
      ) {
        return false;
      }
      return true;
    }

    if (a.kind === 'wolf' && b.kind !== 'wolf') return true;
    if (b.kind === 'wolf' && a.kind !== 'wolf') return true;

    if (a.isCivilized && b.isCivilized) {
      if (a.kingdomId > 0 && b.kingdomId > 0 && a.kingdomId !== b.kingdomId) {
        const kA = this.kingdoms.get(a.kingdomId);
        if (kA && kA.alive && kA.relations[b.kingdomId] === 'war') {
          return true;
        }
      }
    }

    return false;
  }

  isHostileToKingdom(unit: Unit, kingdomId: number): boolean {
    if (!unit.alive) return false;
    if (unit.traits.has('madness')) return true;
    if (unit.role === 'monster' || unit.kind === 'wolf') return true;
    if (unit.isCivilized && unit.kingdomId > 0 && unit.kingdomId !== kingdomId) {
      const k = this.kingdoms.get(kingdomId);
      if (k && k.alive && k.relations[unit.kingdomId] === 'war') return true;
    }
    return false;
  }

  getKingdomTech(kingdomId: number): number {
    if (kingdomId <= 0) return 1;
    return this.kingdoms.get(kingdomId)?.techLevel ?? 1;
  }

  getKingdomColor(kingdomId: number, fallbackRace?: CreatureKind): string {
    if (kingdomId > 0) {
      const k = this.kingdoms.get(kingdomId);
      if (k) return k.color;
    }
    if (fallbackRace && isRace(fallbackRace)) {
      return `#${RACES[fallbackRace].accentColor.toString(16).padStart(6, '0')}`;
    }
    return '#e2e8f0';
  }

  getUnitsInRadius(gx: number, gz: number, radius: number): Unit[] {
    if (!this.hasWorld) return [];
    // If spatial grid hasn't been populated yet (e.g. immediately after spawning before first update), fall back cleanly
    if (this.units.size > 0) {
      const r2 = radius * radius;
      const spatialResult = this.spatial.queryRadius(gx, gz, radius);
      if (spatialResult.length > 0) return spatialResult;
      const out: Unit[] = [];
      for (const u of this.units.values()) {
        if (!u.alive) continue;
        if (distSq2D(gx, gz, u.x, u.z) <= r2) out.push(u);
      }
      return out;
    }
    return [];
  }

  getBuildingsInRadius(gx: number, gz: number, radius: number): Building[] {
    const r2 = radius * radius;
    const out: Building[] = [];
    for (const b of this.buildings.values()) {
      if (!b.alive) continue;
      if (distSq2D(gx, gz, b.gx, b.gz) <= r2) out.push(b);
    }
    return out;
  }

  getNearestUnit(gx: number, gz: number, maxDist: number): Unit | null {
    if (!this.hasWorld || this.units.size === 0) return null;
    const found = this.spatial.findNearest(gx, gz, maxDist);
    if (found) return found;

    // Fallback in case queried right after spawn before first update()
    let best: Unit | null = null;
    let bestD2 = maxDist * maxDist;
    for (const u of this.units.values()) {
      if (!u.alive) continue;
      const d2 = distSq2D(gx, gz, u.x, u.z);
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = u;
      }
    }
    return best;
  }

  getBuildingAt(gx: number, gz: number): Building | null {
    if (!this.hasWorld) return null;
    const ix = Math.round(gx);
    const iz = Math.round(gz);
    if (!this.world.inBounds(ix, iz)) return null;
    const bId = this.world.buildingId[this.world.index(ix, iz)];
    if (bId <= 0) return null;
    const b = this.buildings.get(bId);
    return b && b.alive ? b : null;
  }

  getKingdomAt(gx: number, gz: number): Kingdom | null {
    if (!this.hasWorld) return null;
    const ix = Math.round(gx);
    const iz = Math.round(gz);
    if (!this.world.inBounds(ix, iz)) return null;
    const kId = this.world.ownerKingdomId[this.world.index(ix, iz)];
    if (kId <= 0) return null;
    const k = this.kingdoms.get(kId);
    return k && k.alive ? k : null;
  }

  getVillageAt(gx: number, gz: number): Village | null {
    if (!this.hasWorld) return null;
    const ix = Math.round(gx);
    const iz = Math.round(gz);
    if (!this.world.inBounds(ix, iz)) return null;
    const vId = this.world.ownerVillageId[this.world.index(ix, iz)];
    if (vId <= 0) return null;
    const v = this.villages.get(vId);
    return v && v.alive ? v : null;
  }

  seedStartingCivilizations(count = 4): void {
    if (!this.hasWorld) return;
    const world = this.world;
    const w = world.width;
    const h = world.height;

    interface CandidateSpot {
      gx: number;
      gz: number;
      tile: TileId;
      landScore: number;
      resourceScore: number;
    }

    const candidates: CandidateSpot[] = [];
    const margin = Math.max(3, Math.floor(Math.min(w, h) * 0.06));
    const stride = w >= 96 ? 2 : 1;

    for (let z = margin; z < h - margin; z += stride) {
      for (let x = margin; x < w - margin; x += stride) {
        if (!world.isBuildable(x, z)) continue;
        const idx = world.index(x, z);
        const tile = world.tileTypes[idx] as TileId;
        if (tile === TileId.Lava || tile === TileId.Ash || world.fire[idx] > 0.05) continue;

        let buildableNear = 0;
        let resourceNear = 0;
        for (let dz = -2; dz <= 2; dz++) {
          for (let dx = -2; dx <= 2; dx++) {
            const nx = x + dx;
            const nz = z + dz;
            if (!world.inBounds(nx, nz)) continue;
            if (world.isBuildable(nx, nz)) buildableNear++;
            const prop = world.props[world.index(nx, nz)] as PropId;
            if (isTreeProp(prop) || prop === PropId.Rock || prop === PropId.OreIron || prop === PropId.OreGold) {
              resourceNear++;
            }
          }
        }
        if (buildableNear < 10) continue;

        candidates.push({
          gx: x,
          gz: z,
          tile,
          landScore: buildableNear,
          resourceScore: Math.min(8, resourceNear),
        });
      }
    }

    // Relax threshold for sparse archipelagos if very few sites qualified
    if (candidates.length < count * 2) {
      for (let z = 2; z < h - 2; z += 2) {
        for (let x = 2; x < w - 2; x += 2) {
          if (!world.isBuildable(x, z)) continue;
          const tile = world.tileTypes[world.index(x, z)] as TileId;
          if (tile === TileId.Lava || tile === TileId.Ash) continue;
          candidates.push({ gx: x, gz: z, tile, landScore: 8, resourceScore: 2 });
        }
      }
    }

    const chosenSpots: { gx: number; gz: number }[] = [];

    for (let i = 0; i < count; i++) {
      const race = RACE_ORDER[i % RACE_ORDER.length];
      const prefBiomes = RACES[race].preferredBiomes;

      let best: CandidateSpot | null = null;
      let bestScore = -Infinity;

      // Gradually relax spacing if map is tight
      for (const sepFactor of [0.35, 0.25, 0.16, 0.08]) {
        const minSep = Math.max(8, w * sepFactor);
        const minSep2 = minSep * minSep;

        for (let c = 0; c < candidates.length; c++) {
          const spot = candidates[c];
          let minD2 = Infinity;
          let tooClose = false;
          for (let k = 0; k < chosenSpots.length; k++) {
            const d2 = distSq2D(spot.gx, spot.gz, chosenSpots[k].gx, chosenSpots[k].gz);
            if (d2 < minSep2) {
              tooClose = true;
              break;
            }
            if (d2 < minD2) minD2 = d2;
          }
          if (tooClose) continue;

          const biomeIdx = prefBiomes.indexOf(spot.tile);
          const biomeBonus = biomeIdx === 0 ? 18 : biomeIdx > 0 ? 11 : 0;
          const spreadBonus = chosenSpots.length > 0 ? Math.min(18, Math.sqrt(minD2) * 0.45) : 0;
          const score = spot.landScore * 1.1 + spot.resourceScore * 1.4 + biomeBonus + spreadBonus + Math.random() * 4;

          if (score > bestScore) {
            bestScore = score;
            best = spot;
          }
        }
        if (best) break;
      }

      if (!best) continue;
      chosenSpots.push({ gx: best.gx, gz: best.gz });

      // Spawn pioneer leader & immediately found their capital village + kingdom!
      const founder = this.spawnUnit(race, best.gx, best.gz);
      if (!founder) continue;
      const village = tryFoundVillage(this, this.kingdomState, founder, true);

      const starterRoles: Unit['role'][] = ['builder', 'farmer', 'woodcutter', 'miner', 'soldier'];
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2 + Math.random() * 0.4;
        const dist = 1.1 + Math.random() * 1.2;
        const settler = this.spawnUnit(
          race,
          best.gx + Math.cos(a) * dist,
          best.gz + Math.sin(a) * dist,
          village ? village.kingdomId : 0,
          village ? village.id : 0,
        );
        if (settler) {
          const role =
            starterRoles[p] === 'soldier' && race === 'elf' ? 'archer' : starterRoles[p];
          settler.role = role;
          recomputeUnitStats(settler, 1);
          settler.hp = settler.maxHp;
        }
      }
    }

    // Spawn ~12 peaceful sheep in 3 small meadow flocks away from town centers
    let flocksPlaced = 0;
    for (let attempt = 0; attempt < 90 && flocksPlaced < 3; attempt++) {
      const gx = 3 + Math.floor(Math.random() * Math.max(1, w - 6));
      const gz = 3 + Math.floor(Math.random() * Math.max(1, h - 6));
      if (!world.isWalkable(gx, gz)) continue;
      const tile = world.tileTypes[world.index(gx, gz)] as TileId;
      if (tile !== TileId.Grass && tile !== TileId.Savanna && tile !== TileId.Forest) continue;

      let nearTown = false;
      for (const s of chosenSpots) {
        if (distSq2D(gx, gz, s.gx, s.gz) < 81) {
          nearTown = true;
          break;
        }
      }
      if (nearTown) continue;

      for (let m = 0; m < 4; m++) {
        this.spawnUnit('sheep', gx + (Math.random() - 0.5) * 2.5, gz + (Math.random() - 0.5) * 2.5);
      }
      flocksPlaced++;
    }

    // Spawn ~4 wild wolves in remote forests/hills
    let wolvesPlaced = 0;
    for (let attempt = 0; attempt < 120 && wolvesPlaced < 4; attempt++) {
      const gx = 3 + Math.floor(Math.random() * Math.max(1, w - 6));
      const gz = 3 + Math.floor(Math.random() * Math.max(1, h - 6));
      if (!world.isWalkable(gx, gz)) continue;
      const tile = world.tileTypes[world.index(gx, gz)] as TileId;
      if (tile !== TileId.Forest && tile !== TileId.Hills && tile !== TileId.Snow && tile !== TileId.Grass) {
        continue;
      }

      let nearTown = false;
      for (const s of chosenSpots) {
        if (distSq2D(gx, gz, s.gx, s.gz) < 144) {
          nearTown = true;
          break;
        }
      }
      if (nearTown) continue;

      this.spawnUnit('wolf', gx, gz);
      wolvesPlaced++;
    }

    // Populate spatial index right away so immediate inspect/radius queries work on frame 1
    this.spatial.rebuild(w, h, this.units);
  }

  findActiveBattle(): { gx: number; gz: number; intensity: number } | null {
    if (!this.hasWorld) return null;

    interface BattleSignal {
      x: number;
      z: number;
      weight: number;
      faction: number;
    }

    const signals: BattleSignal[] = [];

    for (const u of this.units.values()) {
      if (!u.alive || u.state === 'grabbed') continue;
      const swinging = (u.swingTimer ?? 0) > 0.12;
      const inSquad = (u.squadId ?? 0) > 0;
      const isFighting = u.state === 'fighting' || u.targetUnitId !== null;
      const isMarching = u.state === 'marching' && (inSquad || u.role === 'soldier' || u.role === 'archer');

      if (!isFighting && !isMarching) continue;

      let weight = isFighting ? 3.2 : 1.15;
      if (swinging && isFighting) weight += 1.6;
      if (u.isStandardBearer) weight += 2.0;
      if (u.role === 'king') weight += 1.5;
      if (u.kind === 'dragon' || u.kind === 'demon') weight += 2.5;

      const faction = u.isCivilized ? u.kingdomId : -10 - (u.kind === 'dragon' ? 1 : 2);
      signals.push({ x: u.x, z: u.z, weight, faction });
    }

    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (!p.alive) continue;
      if (p.kind === 'arrow' || p.kind === 'fireball') {
        signals.push({ x: p.x, z: p.z, weight: 1.5, faction: p.sourceKingdomId ?? -1 });
      }
    }

    if (signals.length === 0) return null;

    const clusterR2 = 11 * 11;
    let bestScore = 0;
    let bestGx = 0;
    let bestGz = 0;

    for (let i = 0; i < signals.length; i++) {
      const s = signals[i];
      let totalWeight = 0;
      let sumX = 0;
      let sumZ = 0;
      const factions = new Set<number>();

      for (let j = 0; j < signals.length; j++) {
        const o = signals[j];
        if (distSq2D(s.x, s.z, o.x, o.z) <= clusterR2) {
          totalWeight += o.weight;
          sumX += o.x * o.weight;
          sumZ += o.z * o.weight;
          factions.add(o.faction);
        }
      }

      // Strongly favor active multi-faction clashes over solo marching
      const clashMultiplier = factions.size >= 2 ? 1.85 : 1.0;
      const score = totalWeight * clashMultiplier;
      if (score > bestScore) {
        bestScore = score;
        bestGx = sumX / totalWeight;
        bestGz = sumZ / totalWeight;
      }
    }

    if (bestScore < 1.8) return null;
    return {
      gx: clamp(bestGx, 1, this.world.width - 2),
      gz: clamp(bestGz, 1, this.world.height - 2),
      intensity: Math.round(bestScore * 10) / 10,
    };
  }

  sparkEpicWar(): { gx: number; gz: number; kingdomA: number; kingdomB: number } | null {
    if (!this.hasWorld) return null;
    const world = this.world;

    const getAliveRanked = (): Kingdom[] =>
      Array.from(this.kingdoms.values())
        .filter((k) => k.alive)
        .sort(
          (a, b) =>
            b.population +
            b.armySize * 2 +
            b.villageIds.length * 4 -
            (a.population + a.armySize * 2 + a.villageIds.length * 4),
        );

    let ranked = getAliveRanked();
    if (ranked.length < 2) {
      this.seedStartingCivilizations(2);
      ranked = getAliveRanked();
      if (ranked.length < 2) return null;
    }

    const kA = ranked[0];
    const kB = ranked[1];

    // Declare war (or sound war horn if already warring)
    const newlyDeclared = this.declareWar(kA.id, kB.id, 'the Clash of Crowns');
    if (!newlyDeclared) {
      this.emitSound('war');
    }

    const getAnchor = (k: Kingdom): { x: number; z: number; villageId: number } => {
      const cap = k.capitalVillageId ? this.villages.get(k.capitalVillageId) : undefined;
      if (cap && cap.alive) return { x: cap.centerX, z: cap.centerZ, villageId: cap.id };
      for (const vid of k.villageIds) {
        const v = this.villages.get(vid);
        if (v && v.alive) return { x: v.centerX, z: v.centerZ, villageId: v.id };
      }
      return { x: world.width * 0.5, z: world.height * 0.5, villageId: 0 };
    };

    const aPos = getAnchor(kA);
    const bPos = getAnchor(kB);

    const scoreArenaSpot = (cx: number, cz: number, dirX: number, dirZ: number): number => {
      const ix = Math.round(cx);
      const iz = Math.round(cz);
      if (ix < 6 || ix >= world.width - 6 || iz < 6 || iz >= world.height - 6) return -1e9;
      if (!world.isWalkable(ix, iz) || world.tileTypes[world.index(ix, iz)] === TileId.Lava) {
        return -1e9;
      }

      // Check walkability across a wide battlefield footprint + prefer open grassy valleys!
      let walkable = 0;
      let openMeadow = 0;
      let treesInArena = 0;
      let elevMin = Infinity;
      let elevMax = -Infinity;
      for (let dz = -5; dz <= 5; dz++) {
        for (let dx = -5; dx <= 5; dx++) {
          const tx = ix + dx;
          const tz = iz + dz;
          if (!world.inBounds(tx, tz)) continue;
          const idx = world.index(tx, tz);
          const tile = world.tileTypes[idx] as TileId;
          if (world.isWalkable(tx, tz) && tile !== TileId.Lava) {
            walkable++;
            const prop = world.props[idx] as PropId;
            if (isTreeProp(prop)) {
              treesInArena++;
            } else if (
              (tile === TileId.Grass || tile === TileId.Savanna || tile === TileId.Sand) &&
              world.buildingId[idx] <= 0
            ) {
              openMeadow++;
            }
            const e = world.elevation[idx];
            if (e < elevMin) elevMin = e;
            if (e > elevMax) elevMax = e;
          }
        }
      }
      if (walkable < 42) return -1e9;

      // Ensure both staging centers (4.5 tiles apart from center) are dry walkable land
      const saX = Math.round(cx - dirX * 4.5);
      const saZ = Math.round(cz - dirZ * 4.5);
      const sbX = Math.round(cx + dirX * 4.5);
      const sbZ = Math.round(cz + dirZ * 4.5);
      if (!world.inBounds(saX, saZ) || !world.isWalkable(saX, saZ)) return -1e9;
      if (!world.inBounds(sbX, sbZ) || !world.isWalkable(sbX, sbZ)) return -1e9;

      const flatnessBonus = Math.max(0, 14 - (elevMax - elevMin) * 3.5);
      return walkable * 1.1 + openMeadow * 1.5 - treesInArena * 1.3 + flatnessBonus;
    };

    const rawDx = bPos.x - aPos.x;
    const rawDz = bPos.z - aPos.z;
    const rawDist = Math.hypot(rawDx, rawDz) || 1;
    const dirX = rawDx / rawDist;
    const dirZ = rawDz / rawDist;
    const perpX = -dirZ;
    const perpZ = dirX;

    let bestMidX = (aPos.x + bPos.x) * 0.5;
    let bestMidZ = (aPos.z + bPos.z) * 0.5;
    let bestArenaScore = -1e9;

    // 1. Search along frontier midpoint between capitals
    const tSteps = [0.5, 0.44, 0.56, 0.36, 0.64, 0.28, 0.72];
    const latSteps = [0, -4, 4, -8, 8, -13, 13];
    for (const t of tSteps) {
      for (const lat of latSteps) {
        const cx = aPos.x + rawDx * t + perpX * lat;
        const cz = aPos.z + rawDz * t + perpZ * lat;
        const sc = scoreArenaSpot(cx, cz, dirX, dirZ) - Math.abs(t - 0.5) * 18 - Math.abs(lat) * 0.6;
        if (sc > bestArenaScore) {
          bestArenaScore = sc;
          bestMidX = cx;
          bestMidZ = cz;
        }
      }
    }

    // 2. Fallback scan across map if deep ocean separates capitals (e.g. Archipelago)
    if (bestArenaScore < 0) {
      for (let gz = 8; gz < world.height - 8; gz += 4) {
        for (let gx = 8; gx < world.width - 8; gx += 4) {
          const sc =
            scoreArenaSpot(gx, gz, dirX, dirZ) -
            Math.hypot(gx - aPos.x, gz - aPos.z) * 0.15;
          if (sc > bestArenaScore) {
            bestArenaScore = sc;
            bestMidX = gx;
            bestMidZ = gz;
          }
        }
      }
    }

    // 3. Last-resort fallback on tiny fragmented islands: anchor right outside capital A
    if (bestArenaScore < 0) {
      bestMidX = aPos.x;
      bestMidZ = aPos.z;
    }

    bestMidX = clamp(Math.round(bestMidX), 6, world.width - 7);
    bestMidZ = clamp(Math.round(bestMidZ), 6, world.height - 7);

    // Clear trees across an 8-tile open arena so both armies clash in a wide sunlit meadow framed by trees!
    clearTreesInRadius(this, bestMidX, bestMidZ, 8.0);

    // Ensure room under MAX_UNITS for a full 26-soldier epic vanguard clash
    const needed = 26;
    if (this.units.size + needed > MAX_UNITS) {
      let toTrim = this.units.size + needed - MAX_UNITS;
      for (const u of this.units.values()) {
        if (toTrim <= 0) break;
        if (u.alive && !u.isCivilized && u.kind === 'sheep') {
          u.alive = false;
          this.units.delete(u.id);
          toTrim--;
        }
      }
    }

    const musterVanguard = (
      kingdom: Kingdom,
      villageId: number,
      sideSign: -1 | 1,
      enemyCenterX: number,
      enemyCenterZ: number,
    ): Unit[] => {
      const fX = dirX * -sideSign; // Facing toward the opposing warband
      const fZ = dirZ * -sideSign;
      const rX = -fZ;
      const rZ = fX;
      const baseX = bestMidX + dirX * sideSign * 4.4;
      const baseZ = bestMidZ + dirZ * sideSign * 4.4;
      const faceAngle = Math.atan2(fX, fZ);
      const warband: Unit[] = [];

      const spawnWarrior = (
        role: 'soldier' | 'archer',
        forwardOff: number,
        lateralOff: number,
        isBearer: boolean,
      ): void => {
        const sx = clamp(baseX + fX * forwardOff + rX * lateralOff, 1.5, world.width - 2.5);
        const sz = clamp(baseZ + fZ * forwardOff + rZ * lateralOff, 1.5, world.height - 2.5);
        const u = this.spawnUnit(kingdom.race, sx, sz, kingdom.id, villageId);
        if (!u) return;
        u.role = role;
        u.level = isBearer ? 3 : 2;
        u.isStandardBearer = isBearer;
        if (isBearer) u.traits.add('veteran');
        recomputeUnitStats(u, kingdom);
        u.hp = u.maxHp;
        u.facing = faceAngle;
        u.state = 'marching';
        u.targetX = enemyCenterX;
        u.targetZ = enemyCenterZ;
        u.actionTimer = 0.05;
        warband.push(u);
      };

      // 1 Standard Bearer Commander front-and-center!
      spawnWarrior('soldier', 0.6, 0, true);

      // 8 Frontline Knights / Warriors in a crisp 2-row phalanx!
      const frontSlots: [number, number][] = [
        [0.8, -1.2], [0.8, 1.2], [0.5, -2.4], [0.5, 2.4],
        [-0.4, -0.7], [-0.4, 0.7], [-0.6, -1.9], [-0.6, 1.9],
      ];
      for (const [fo, lo] of frontSlots) {
        spawnWarrior('soldier', fo, lo, false);
      }

      // 4 Archers in a disciplined back rank ready to unleash arcing arrow volleys!
      const archerSlots: [number, number][] = [
        [-2.4, -1.8], [-2.4, -0.6], [-2.4, 0.6], [-2.4, 1.8],
      ];
      for (const [fo, lo] of archerSlots) {
        spawnWarrior('archer', fo, lo, false);
      }

      if (warband.length > 0) {
        createArmySquad(
          this,
          kingdom.id,
          warband,
          baseX,
          baseZ,
          enemyCenterX,
          enemyCenterZ,
          null,
          true,
        );
        const wp = world.gridToWorld(baseX, baseZ);
        this.emitVfx({ kind: 'sparkle', wx: wp.x, wy: wp.y + 1.2, wz: wp.z, color: kingdom.color, count: 14 });
        this.emitVfx({ kind: 'dust', wx: wp.x, wy: wp.y + 0.15, wz: wp.z, count: 8 });
      }
      return warband;
    };

    const centerAX = bestMidX - dirX * 4.4;
    const centerAZ = bestMidZ - dirZ * 4.4;
    const centerBX = bestMidX + dirX * 4.4;
    const centerBZ = bestMidZ + dirZ * 4.4;

    musterVanguard(kA, aPos.villageId, -1, centerBX, centerBZ);
    musterVanguard(kB, bPos.villageId, 1, centerAX, centerAZ);

    // Direct any existing warbands of kA and kB straight into the epic battleground too
    for (const sq of this.squads.values()) {
      if (sq.kingdomId === kA.id || sq.kingdomId === kB.id) {
        sq.state = 'marching';
        sq.musterTimer = 0;
        sq.targetX = bestMidX;
        sq.targetZ = bestMidZ;
      }
    }

    this.addHistory(
      'war',
      `Epic Battle! ${kA.name} and ${kB.name} clashed with banners raised!`,
      bestMidX,
      bestMidZ,
      '#ef4444',
    );
    this.emitSound('war');
    this.spatial.rebuild(world.width, world.height, this.units);

    return {
      gx: bestMidX,
      gz: bestMidZ,
      kingdomA: kA.id,
      kingdomB: kB.id,
    };
  }

  private getKingdomAnchorCoords(kingdom: Kingdom): { gx: number; gz: number; villageId: number } {
    const cap = kingdom.capitalVillageId ? this.villages.get(kingdom.capitalVillageId) : undefined;
    if (cap && cap.alive) return { gx: cap.centerX, gz: cap.centerZ, villageId: cap.id };
    for (const vid of kingdom.villageIds) {
      const v = this.villages.get(vid);
      if (v && v.alive) return { gx: v.centerX, gz: v.centerZ, villageId: v.id };
    }
    if (kingdom.kingId !== null) {
      const king = this.units.get(kingdom.kingId);
      if (king && king.alive) return { gx: king.x, gz: king.z, villageId: king.villageId };
    }
    return { gx: this.world.width * 0.5, gz: this.world.height * 0.5, villageId: 0 };
  }

  toggleKingdomTrait(kingdomId: number, trait: KingdomTraitId): void {
    if (!this.hasWorld) return;
    const kingdom = this.kingdoms.get(kingdomId);
    if (!kingdom || !kingdom.alive) return;

    const enabling = !kingdom.traits.has(trait);
    if (enabling) {
      kingdom.traits.add(trait);
    } else {
      kingdom.traits.delete(trait);
    }

    // Immediate cleansing for divine/immortal/fireproof blessings
    if (enabling) {
      if (trait === 'immortal' || trait === 'god_ascended') {
        for (const u of this.units.values()) {
          if (u.alive && u.kingdomId === kingdom.id) u.traits.delete('infected');
        }
      }
      if (trait === 'pyro_forged' || trait === 'god_ascended') {
        for (const u of this.units.values()) {
          if (u.alive && u.kingdomId === kingdom.id) {
            u.traits.delete('burning');
            this.unitState.burnTimers.delete(u.id);
          }
        }
      }
    }

    recomputeKingdomCitizens(this, kingdom);

    const anchor = this.getKingdomAnchorCoords(kingdom);
    const wp = this.world.gridToWorld(anchor.gx, anchor.gz);
    const traitDef = KINGDOM_TRAIT_MAP[trait];
    this.emitVfx({
      kind: 'sparkle',
      wx: wp.x,
      wy: wp.y + 1.3,
      wz: wp.z,
      color: traitDef?.color ?? kingdom.color,
      count: trait === 'god_ascended' ? 24 : 14,
    });
    this.emitSound('bless');

    if (enabling && trait === 'god_ascended') {
      this.addHistory(
        'kingdom',
        `${kingdom.name} ascended into a God-Like Society!`,
        anchor.gx,
        anchor.gz,
        '#fde047',
      );
    }
  }

  updateKingdomModifiers(kingdomId: number, partial: Partial<KingdomModifiers>): void {
    if (!this.hasWorld) return;
    const kingdom = this.kingdoms.get(kingdomId);
    if (!kingdom || !kingdom.alive) return;

    const m = kingdom.modifiers;
    if (partial.intelligence !== undefined && Number.isFinite(partial.intelligence)) {
      m.intelligence = Math.round(clamp(partial.intelligence, 0.25, 10.0) * 100) / 100;
    }
    if (partial.speed !== undefined && Number.isFinite(partial.speed)) {
      m.speed = Math.round(clamp(partial.speed, 0.25, 5.0) * 100) / 100;
    }
    if (partial.strength !== undefined && Number.isFinite(partial.strength)) {
      m.strength = Math.round(clamp(partial.strength, 0.25, 10.0) * 100) / 100;
    }
    if (partial.vitality !== undefined && Number.isFinite(partial.vitality)) {
      m.vitality = Math.round(clamp(partial.vitality, 0.25, 10.0) * 100) / 100;
    }
    if (partial.size !== undefined && Number.isFinite(partial.size)) {
      m.size = Math.round(clamp(partial.size, 0.6, 2.5) * 100) / 100;
    }
    if (partial.growth !== undefined && Number.isFinite(partial.growth)) {
      m.growth = Math.round(clamp(partial.growth, 0.25, 8.0) * 100) / 100;
    }
    if (partial.aggression !== undefined && Number.isFinite(partial.aggression)) {
      m.aggression = Math.round(clamp(partial.aggression, 0.0, 3.0) * 100) / 100;
    }

    recomputeKingdomCitizens(this, kingdom);
  }

  applyKingdomPreset(kingdomId: number, presetId: string): void {
    if (!this.hasWorld) return;
    const kingdom = this.kingdoms.get(kingdomId);
    if (!kingdom || !kingdom.alive) return;

    const preset = KINGDOM_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;

    kingdom.traits = new Set<KingdomTraitId>(preset.traits);
    const merged = { ...createDefaultKingdomModifiers(), ...preset.modifiers };
    kingdom.modifiers = {
      intelligence: Math.round(clamp(merged.intelligence, 0.25, 10.0) * 100) / 100,
      speed: Math.round(clamp(merged.speed, 0.25, 5.0) * 100) / 100,
      strength: Math.round(clamp(merged.strength, 0.25, 10.0) * 100) / 100,
      vitality: Math.round(clamp(merged.vitality, 0.25, 10.0) * 100) / 100,
      size: Math.round(clamp(merged.size, 0.6, 2.5) * 100) / 100,
      growth: Math.round(clamp(merged.growth, 0.25, 8.0) * 100) / 100,
      aggression: Math.round(clamp(merged.aggression, 0.0, 3.0) * 100) / 100,
    };

    if (presetId === 'god_society' && kingdom.techLevel < 12) {
      kingdom.techLevel = 12;
    } else if (presetId === 'scholars' && kingdom.techLevel < 15) {
      kingdom.techLevel = 15;
    } else if (presetId === 'reset' && kingdom.techLevel > 10) {
      kingdom.techLevel = 10;
    }

    recomputeKingdomCitizens(this, kingdom);

    if (presetId !== 'reset') {
      for (const u of this.units.values()) {
        if (!u.alive || u.kingdomId !== kingdom.id) continue;
        u.hp = u.maxHp;
        if (kingdom.traits.has('immortal') || kingdom.traits.has('god_ascended')) {
          u.traits.delete('infected');
        }
        if (kingdom.traits.has('pyro_forged') || kingdom.traits.has('god_ascended')) {
          u.traits.delete('burning');
          this.unitState.burnTimers.delete(u.id);
        }
      }
    }

    const anchor = this.getKingdomAnchorCoords(kingdom);
    const wp = this.world.gridToWorld(anchor.gx, anchor.gz);
    this.emitVfx({
      kind: 'sparkle',
      wx: wp.x,
      wy: wp.y + 1.5,
      wz: wp.z,
      color: preset.color,
      count: presetId === 'reset' ? 10 : 26,
    });
    this.emitSound(presetId === 'reset' ? 'click' : 'bless');

    const msg =
      presetId === 'reset'
        ? `${kingdom.name} returned to mortal ways.`
        : `${kingdom.name} ascended with the ${preset.name} doctrine!`;
    this.addHistory('kingdom', msg, anchor.gx, anchor.gz, preset.color);
  }

  customizeKingdomIdentity(kingdomId: number, name?: string, color?: string): void {
    if (!this.hasWorld) return;
    const kingdom = this.kingdoms.get(kingdomId);
    if (!kingdom || !kingdom.alive) return;

    if (name !== undefined) {
      const trimmed = name.trim().slice(0, 36);
      if (trimmed.length > 0) {
        kingdom.name = trimmed;
      }
    }
    if (color !== undefined) {
      const trimmedColor = color.trim();
      if (trimmedColor.length > 0 && trimmedColor !== kingdom.color) {
        kingdom.color = trimmedColor;
        this.world.bordersDirty = true;
      }
    }
  }

  boostKingdom(kingdomId: number, action: 'citizens' | 'tech' | 'heal' | 'champion'): void {
    if (!this.hasWorld) return;
    const kingdom = this.kingdoms.get(kingdomId);
    if (!kingdom || !kingdom.alive) return;

    const anchor = this.getKingdomAnchorCoords(kingdom);
    const wp = this.world.gridToWorld(anchor.gx, anchor.gz);

    if (action === 'citizens') {
      // Trim a few wild sheep if at MAX_UNITS so divine population boost always succeeds
      if (this.units.size + 10 > MAX_UNITS) {
        let trim = this.units.size + 10 - MAX_UNITS;
        for (const u of this.units.values()) {
          if (trim <= 0) break;
          if (u.alive && !u.isCivilized && u.kind === 'sheep') {
            u.alive = false;
            this.units.delete(u.id);
            trim--;
          }
        }
      }

      let spawned = 0;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + Math.random() * 0.35;
        const r = 1.2 + Math.random() * 2.8;
        const u = this.spawnUnit(
          kingdom.race,
          anchor.gx + Math.cos(a) * r,
          anchor.gz + Math.sin(a) * r,
          kingdom.id,
          anchor.villageId,
        );
        if (u) {
          recomputeUnitStats(u, kingdom);
          u.hp = u.maxHp;
          spawned++;
        }
      }
      if (spawned > 0) {
        kingdom.population += spawned;
        const v = anchor.villageId > 0 ? this.villages.get(anchor.villageId) : undefined;
        if (v && v.alive) v.population += spawned;
      }
      this.emitVfx({ kind: 'sparkle', wx: wp.x, wy: wp.y + 1.2, wz: wp.z, color: kingdom.color, count: 20 });
      this.emitSound('spawn');
      this.spatial.rebuild(this.world.width, this.world.height, this.units);
      return;
    }

    if (action === 'tech') {
      const nextTech = Math.min(50, kingdom.techLevel + 5);
      kingdom.techLevel = nextTech;
      recomputeKingdomCitizens(this, kingdom);
      this.emitVfx({ kind: 'sparkle', wx: wp.x, wy: wp.y + 1.6, wz: wp.z, color: '#38bdf8', count: 22 });
      this.emitSound('bless');
      this.addHistory(
        'kingdom',
        `${kingdom.name} surged to Tech Lv ${kingdom.techLevel}!`,
        anchor.gx,
        anchor.gz,
        '#38bdf8',
      );
      return;
    }

    if (action === 'heal') {
      for (const u of this.units.values()) {
        if (!u.alive || u.kingdomId !== kingdom.id) continue;
        u.hp = u.maxHp;
        u.traits.delete('infected');
        u.traits.delete('burning');
        u.traits.delete('madness');
        this.unitState.burnTimers.delete(u.id);
      }
      for (const b of this.buildings.values()) {
        if (!b.alive || b.kingdomId !== kingdom.id) continue;
        b.hp = b.maxHp;
        b.onFire = false;
      }
      this.emitVfx({ kind: 'sparkle', wx: wp.x, wy: wp.y + 1.4, wz: wp.z, color: '#facc15', count: 22 });
      this.emitSound('bless');
      return;
    }

    // action === 'champion': Spawn a towering named Demigod Champion!
    if (this.units.size >= MAX_UNITS) {
      for (const u of this.units.values()) {
        if (u.alive && !u.isCivilized && u.kind === 'sheep') {
          u.alive = false;
          this.units.delete(u.id);
          break;
        }
      }
    }

    const champ = this.spawnUnit(
      kingdom.race,
      anchor.gx + (Math.random() - 0.5) * 2.0,
      anchor.gz + (Math.random() - 0.5) * 2.0,
      kingdom.id,
      anchor.villageId,
    );
    if (!champ) return;

    champ.name = `${generateUnitName(kingdom.race, true)} the Ascended`;
    champ.role = 'soldier';
    champ.level = Math.max(10, Math.min(25, kingdom.techLevel + 6));
    champ.isStandardBearer = true;
    champ.traits.add('blessed');
    champ.traits.add('veteran');
    champ.traits.add('giant');
    champ.traits.add('strong');
    champ.traits.add('immortal');
    markDemigodChampion(champ);
    recomputeUnitStats(champ, kingdom);
    champ.hp = champ.maxHp;

    const cwp = this.world.gridToWorld(champ.x, champ.z);
    this.emitVfx({ kind: 'sparkle', wx: cwp.x, wy: cwp.y + 1.6, wz: cwp.z, color: '#fde047', count: 28 });
    this.emitSound('kingdom');
    this.addHistory(
      'hero',
      `Demigod Champion ${champ.name} arose for ${kingdom.name}!`,
      champ.x,
      champ.z,
      '#fde047',
    );
    this.spatial.rebuild(this.world.width, this.world.height, this.units);
  }

  toggleUnitTrait(unitId: number, trait: UnitTrait): void {
    const unit = this.units.get(unitId);
    if (!unit || !unit.alive) return;

    const enabling = !unit.traits.has(trait);
    if (enabling) {
      unit.traits.add(trait);
      if (trait === 'blessed') {
        unit.traits.delete('infected');
        unit.traits.delete('burning');
        this.unitState.burnTimers.delete(unit.id);
      }
      if (trait === 'immortal') {
        unit.traits.delete('infected');
      }
    } else {
      unit.traits.delete(trait);
    }

    const kingdom = unit.kingdomId > 0 ? this.kingdoms.get(unit.kingdomId) : undefined;
    recomputeUnitStats(unit, kingdom);
    if (enabling && trait === 'blessed') {
      unit.hp = unit.maxHp;
    }

    if (this.hasWorld) {
      const wp = this.world.gridToWorld(unit.x, unit.z);
      this.emitVfx({
        kind: 'sparkle',
        wx: wp.x,
        wy: unit.y + 0.9 * unit.scale,
        wz: wp.z,
        color: trait === 'madness' ? '#d946ef' : trait === 'pyromaniac' ? '#ef4444' : '#facc15',
        count: 10,
      });
      this.emitSound('bless');
    }
  }

  private countActiveWars(): number {
    let wars = 0;
    for (const k of this.kingdoms.values()) {
      if (!k.alive) continue;
      for (const [otherIdStr, rel] of Object.entries(k.relations)) {
        const otherId = Number(otherIdStr);
        if (rel === 'war' && k.id < otherId) {
          const other = this.kingdoms.get(otherId);
          if (other && other.alive) wars++;
        }
      }
    }
    return wars;
  }

  getStats(worldName: string, paused: boolean, speed: number, fps: number): EngineStats {
    const unitCountsByRace: Record<RaceId, number> = {
      human: 0,
      elf: 0,
      orc: 0,
      dwarf: 0,
    };
    let totalPopulation = 0;
    let monsterCount = 0;
    let wildlifeCount = 0;

    for (const u of this.units.values()) {
      if (!u.alive) continue;
      if (u.isCivilized) {
        unitCountsByRace[u.kind as RaceId]++;
        totalPopulation++;
      } else if (u.kind === 'sheep' || u.kind === 'wolf') {
        wildlifeCount++;
      } else {
        monsterCount++;
      }
    }

    let totalBuildings = 0;
    for (const b of this.buildings.values()) {
      if (b.alive) totalBuildings++;
    }

    let totalKingdoms = 0;
    for (const k of this.kingdoms.values()) {
      if (k.alive) totalKingdoms++;
    }

    return {
      worldName,
      year: this.year,
      month: this.month,
      age: this.age,
      paused,
      speed,
      totalPopulation,
      totalBuildings,
      totalKingdoms,
      activeWars: this.countActiveWars(),
      activeFires: this.activeFireCount,
      fps,
      unitCountsByRace,
      monsterCount,
      wildlifeCount,
    };
  }
}
