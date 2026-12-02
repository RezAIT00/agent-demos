import { CREATURE_STATS, RACES } from '../config';
import {
  ActiveProjectile,
  Building,
  CreatureKind,
  DiplomacyRelation,
  HistoryEvent,
  IWorldGrid,
  Kingdom,
  PropId,
  RaceId,
  SoundEvent,
  Unit,
  VfxEvent,
  Village,
  WorldAge,
} from '../types';

export const SECONDS_PER_YEAR = 8.0;

export function isRace(kind: CreatureKind): kind is RaceId {
  return kind === 'human' || kind === 'elf' || kind === 'orc' || kind === 'dwarf';
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function distSq2D(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx;
  const dz = az - bz;
  return dx * dx + dz * dz;
}

export function isTreeProp(prop: PropId): boolean {
  return (
    prop === PropId.TreeOak ||
    prop === PropId.TreePine ||
    prop === PropId.TreePalm ||
    prop === PropId.TreeEnchanted
  );
}

export function isMineableProp(prop: PropId): boolean {
  return prop === PropId.Rock || prop === PropId.OreIron || prop === PropId.OreGold;
}

export function toTileCoord(val: number, maxExclusive: number): number {
  const g = Math.floor(val + 0.5);
  return g < 0 ? 0 : g >= maxExclusive ? maxExclusive - 1 : g;
}

const DEMIGOD_CHAMPIONS = new WeakSet<Unit>();

export function markDemigodChampion(unit: Unit): void {
  DEMIGOD_CHAMPIONS.add(unit);
}

export function getUnitSpeedRate(unit: Unit, kingdom?: Kingdom): number {
  let rate = 1.0;
  if (unit.traits.has('fast')) rate *= 1.35;
  if (unit.traits.has('blessed')) rate *= 1.15;
  if (unit.isCivilized && kingdom) {
    rate *= clamp(kingdom.modifiers.speed, 0.4, 5.0);
    if (kingdom.traits.has('ultra_fast')) rate *= 1.85;
    if (kingdom.traits.has('god_ascended')) rate *= 1.5;
  }
  return clamp(rate, 0.4, 3.2);
}

/**
 * Recomputes a unit's derived stats (maxHp, attack, defense, speed, scale)
 * from base race/creature config, level, role, kingdom tech level (up to Lv 50),
 * kingdom traits, kingdom live stat modifiers, and individual unit traits.
 */
export function recomputeUnitStats(unit: Unit, kingdomOrTech?: Kingdom | number): void {
  let baseHp: number;
  let baseAtk: number;
  let baseDef: number;
  let baseSpd: number;
  let baseScale = 1.0;

  if (isRace(unit.kind)) {
    const r = RACES[unit.kind];
    baseHp = r.baseHp;
    baseAtk = r.baseAttack;
    baseDef = r.baseDefense;
    baseSpd = r.baseSpeed;
    if (unit.kind === 'orc') baseScale = 1.08;
    else if (unit.kind === 'dwarf') baseScale = 0.92;
    else if (unit.kind === 'elf') baseScale = 0.98;
  } else {
    const c = CREATURE_STATS[unit.kind];
    baseHp = c.baseHp;
    baseAtk = c.baseAttack;
    baseDef = c.baseDefense;
    baseSpd = c.baseSpeed;
    baseScale = c.scale;
  }

  const kingdom = typeof kingdomOrTech === 'object' ? kingdomOrTech : undefined;
  const techLevel =
    typeof kingdomOrTech === 'number'
      ? kingdomOrTech
      : kingdom
        ? kingdom.techLevel
        : 1;

  const lvlBonus = Math.max(0, unit.level - 1);
  let hp = baseHp + lvlBonus * (unit.isCivilized ? 18 : 22);
  let atk = baseAtk + lvlBonus * 3.5;
  let def = baseDef + lvlBonus * 1.5;
  let spd = baseSpd;
  let scale = baseScale;

  // Role bonuses
  if (unit.role === 'soldier') {
    hp *= 1.25;
    atk *= 1.3;
    def += 3;
    scale *= 1.05;
  } else if (unit.role === 'archer') {
    hp *= 1.05;
    atk *= 1.22;
    spd *= 1.08;
  } else if (unit.role === 'king') {
    hp *= 1.65;
    atk *= 1.45;
    def += 5;
    scale *= 1.14;
  } else if (unit.role === 'leader') {
    hp *= 1.35;
    atk *= 1.25;
    def += 3;
    scale *= 1.08;
  }

  // Tech bonuses for civilized troops (supports Ascended Tech tiers up to Lv 50!)
  if (unit.isCivilized && techLevel > 1) {
    const t = Math.min(50, techLevel) - 1;
    hp *= 1 + t * 0.045;
    atk *= 1 + t * 0.055;
    def += t * 0.7;
  }

  // Kingdom-wide V3 Traits & Live Stat Modifiers
  if (unit.isCivilized && kingdom) {
    const m = kingdom.modifiers;
    const kt = kingdom.traits;

    hp *= m.vitality;
    atk *= m.strength;
    spd *= m.speed;
    scale *= m.size;
    if (m.intelligence > 1) {
      def = def * (1 + (m.intelligence - 1) * 0.1) + (m.intelligence - 1) * 0.75;
    }

    if (kt.has('titan_strength')) {
      hp *= 2.5;
      atk *= 3.0;
      def += 6;
    }
    if (kt.has('giants')) {
      hp *= 2.2;
      atk *= 1.6;
      scale *= 1.55;
    }
    if (kt.has('god_ascended')) {
      hp *= 4.0;
      atk *= 3.5;
      def += 14;
      spd *= 2.0;
      scale *= 1.25;
    }
    if (kt.has('ultra_fast')) {
      spd *= 2.4;
    }
    if (kt.has('arcane_shields')) {
      def += 25;
    }
    if (kt.has('ultra_smart')) {
      def += 6;
    }
    if (kt.has('pyro_forged')) {
      atk *= 1.2;
    }
    if (kt.has('warlords')) {
      hp *= 1.15;
      atk *= 1.25;
    }
  }

  // Individual Unit Traits
  if (unit.traits.has('blessed')) {
    hp *= 1.5;
    atk *= 1.45;
    def += 5;
    spd *= 1.18;
    scale *= 1.14;
  }
  if (unit.traits.has('giant')) {
    hp *= 1.45;
    atk *= 1.25;
    spd *= 0.92;
    scale *= 1.28;
  }
  if (unit.traits.has('fast')) {
    spd *= 1.45;
  }
  if (unit.traits.has('strong')) {
    atk *= 1.35;
  }
  if (unit.traits.has('tough')) {
    hp *= 1.35;
    def += 5;
  }
  if (unit.traits.has('veteran')) {
    hp *= 1.22;
    atk *= 1.28;
    def += 3;
  }
  if (unit.traits.has('wise')) {
    def += 3;
  }
  if (unit.traits.has('madness')) {
    atk *= 1.25;
    spd *= 1.15;
  }
  if (unit.traits.has('infected')) {
    spd *= 0.88;
  }

  // Demigod Champions retain their legendary stature & power across slider/trait updates
  if (DEMIGOD_CHAMPIONS.has(unit)) {
    hp *= 1.8;
    atk *= 1.65;
    def += 12;
    scale = Math.max(scale * 1.15, 1.85);
  }

  const prevMax = unit.maxHp > 0 ? unit.maxHp : hp;
  const newMax = Math.max(10, Math.round(hp));
  unit.maxHp = newMax;
  if (newMax > prevMax) {
    unit.hp = Math.min(newMax, unit.hp + (newMax - prevMax));
  } else if (prevMax > 0) {
    const ratio = clamp(unit.hp / prevMax, 0, 1);
    unit.hp = Math.max(1, Math.min(newMax, Math.round(newMax * ratio)));
  } else {
    unit.hp = newMax;
  }

  unit.attack = Math.round(Math.max(1, atk) * 10) / 10;
  unit.defense = Math.round(Math.max(0, def) * 10) / 10;
  unit.speed = Math.round(clamp(spd, 0.45, 11.5) * 100) / 100;
  unit.scale = Math.round(clamp(scale, 0.55, 2.8) * 100) / 100;
}

export function recomputeKingdomCitizens(ctx: SimContext, kingdom: Kingdom): void {
  for (const u of ctx.units.values()) {
    if (!u.alive || !u.isCivilized || u.kingdomId !== kingdom.id) continue;
    recomputeUnitStats(u, kingdom);
  }
}

export interface RallyTarget {
  targetVillageId: number;
  gx: number;
  gz: number;
}

export interface ArmySquad {
  id: number;
  kingdomId: number;
  standardBearerId: number;
  memberIds: number[];
  state: 'mustering' | 'marching' | 'engaging';
  musterX: number;
  musterZ: number;
  musterTimer: number;
  targetX: number;
  targetZ: number;
  targetVillageId: number | null;
}

/**
 * Reusable spatial hash grid for O(1) unit neighborhood queries.
 */
export class UnitSpatialGrid {
  private readonly cellSize: number;
  private cols = 0;
  private rows = 0;
  private buckets: Unit[][] = [];

  constructor(cellSize = 8) {
    this.cellSize = cellSize;
  }

  rebuild(worldWidth: number, worldHeight: number, units: Map<number, Unit>): void {
    const cols = Math.max(1, Math.ceil(worldWidth / this.cellSize));
    const rows = Math.max(1, Math.ceil(worldHeight / this.cellSize));
    const total = cols * rows;

    if (cols !== this.cols || rows !== this.rows || this.buckets.length !== total) {
      this.cols = cols;
      this.rows = rows;
      this.buckets = new Array(total);
      for (let i = 0; i < total; i++) {
        this.buckets[i] = [];
      }
    } else {
      for (let i = 0; i < total; i++) {
        this.buckets[i].length = 0;
      }
    }

    const inv = 1 / this.cellSize;
    for (const u of units.values()) {
      if (!u.alive) continue;
      let cx = Math.floor(u.x * inv);
      let cz = Math.floor(u.z * inv);
      if (cx < 0) cx = 0;
      else if (cx >= cols) cx = cols - 1;
      if (cz < 0) cz = 0;
      else if (cz >= rows) cz = rows - 1;
      this.buckets[cz * cols + cx].push(u);
    }
  }

  queryRadius(gx: number, gz: number, radius: number, out?: Unit[]): Unit[] {
    const result = out ?? [];
    result.length = 0;
    if (this.cols === 0 || this.rows === 0) return result;

    const inv = 1 / this.cellSize;
    const minCx = Math.max(0, Math.floor((gx - radius) * inv));
    const maxCx = Math.min(this.cols - 1, Math.floor((gx + radius) * inv));
    const minCz = Math.max(0, Math.floor((gz - radius) * inv));
    const maxCz = Math.min(this.rows - 1, Math.floor((gz + radius) * inv));
    const r2 = radius * radius;

    for (let cz = minCz; cz <= maxCz; cz++) {
      const rowOffset = cz * this.cols;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.buckets[rowOffset + cx];
        for (let i = 0; i < bucket.length; i++) {
          const u = bucket[i];
          if (!u.alive) continue;
          const dx = u.x - gx;
          const dz = u.z - gz;
          if (dx * dx + dz * dz <= r2) {
            result.push(u);
          }
        }
      }
    }
    return result;
  }

  findNearest(
    gx: number,
    gz: number,
    maxDist: number,
    predicate?: (u: Unit) => boolean,
  ): Unit | null {
    if (this.cols === 0 || this.rows === 0) return null;

    const inv = 1 / this.cellSize;
    const minCx = Math.max(0, Math.floor((gx - maxDist) * inv));
    const maxCx = Math.min(this.cols - 1, Math.floor((gx + maxDist) * inv));
    const minCz = Math.max(0, Math.floor((gz - maxDist) * inv));
    const maxCz = Math.min(this.rows - 1, Math.floor((gz + maxDist) * inv));

    let best: Unit | null = null;
    let bestD2 = maxDist * maxDist;

    for (let cz = minCz; cz <= maxCz; cz++) {
      const rowOffset = cz * this.cols;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.buckets[rowOffset + cx];
        for (let i = 0; i < bucket.length; i++) {
          const u = bucket[i];
          if (!u.alive) continue;
          if (predicate && !predicate(u)) continue;
          const dx = u.x - gx;
          const dz = u.z - gz;
          const d2 = dx * dx + dz * dz;
          if (d2 <= bestD2) {
            bestD2 = d2;
            best = u;
          }
        }
      }
    }
    return best;
  }
}

export interface SimContext {
  world: IWorldGrid;
  year: number;
  month: number;
  age: WorldAge;
  units: Map<number, Unit>;
  buildings: Map<number, Building>;
  villages: Map<number, Village>;
  kingdoms: Map<number, Kingdom>;
  projectiles: ActiveProjectile[];
  spatial: UnitSpatialGrid;
  rallyTargets: Map<number, RallyTarget>;
  squads: Map<number, ArmySquad>;

  nextId(): number;
  spawnUnit(
    kind: CreatureKind,
    gx: number,
    gz: number,
    kingdomId?: number,
    villageId?: number,
  ): Unit | null;
  damageUnit(unitId: number, amount: number, attackerId?: number): void;
  killUnit(unitId: number, killerId?: number): void;
  damageBuilding(buildingId: number, amount: number): void;
  destroyBuilding(buildingId: number): void;
  declareWar(kingdomA: number, kingdomB: number, reason?: string): boolean;
  makePeace(kingdomA: number, kingdomB: number, reason?: string): boolean;
  setRelation(kingdomA: number, kingdomB: number, relation: DiplomacyRelation): void;
  addHistory(
    category: HistoryEvent['category'],
    text: string,
    gx?: number,
    gz?: number,
    color?: string,
  ): void;
  emitVfx(ev: VfxEvent): void;
  emitSound(ev: SoundEvent): void;
  spawnProjectile(proj: Omit<ActiveProjectile, 'id' | 'x' | 'y' | 'z' | 'progress' | 'alive'>): void;
  isHostile(a: Unit, b: Unit): boolean;
  isHostileToKingdom(unit: Unit, kingdomId: number): boolean;
  getKingdomTech(kingdomId: number): number;
  getKingdomColor(kingdomId: number, fallbackRace?: CreatureKind): string;
}
