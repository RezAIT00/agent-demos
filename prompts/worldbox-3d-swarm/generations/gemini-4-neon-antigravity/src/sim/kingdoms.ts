import { createDefaultKingdomModifiers, RACES } from '../config';
import { DiplomacyRelation, Kingdom, KingdomTraitId, RaceId, Unit, Village } from '../types';
import {
  ArmySquad,
  clamp,
  distSq2D,
  recomputeKingdomCitizens,
  recomputeUnitStats,
  SimContext,
} from './context';
import { generateKingdomMotto, generateKingdomName } from './names';

const FALLBACK_COLORS = [
  '#3b82f6', '#10b981', '#ef4444', '#f59e0b',
  '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16',
  '#f97316', '#14b8a6', '#6366f1', '#eab308',
  '#e11d48', '#22c55e', '#0ea5e9', '#a855f7',
];

const SECONDARY_BY_RACE: Record<RaceId, string[]> = {
  human: ['#fef3c7', '#e0f2fe', '#fde68a', '#f8fafc'],
  elf: ['#d1fae5', '#fef9c3', '#ecfdf5', '#cffafe'],
  orc: ['#1f2937', '#fef08a', '#fca5a5', '#374151'],
  dwarf: ['#fef3c7', '#e2e8f0', '#fde047', '#cbd5e1'],
};

const WAR_REASONS = [
  'border dispute',
  'ancient rivalry',
  'imperial ambition',
  'clash of crowns',
  'territorial expansion',
] as const;

const ORC_WAR_REASONS = [
  'raiding bloodlust',
  'plunder & glory',
  'warchief challenge',
  'iron & ash',
] as const;

const PEACE_REASONS = [
  'diplomatic accord',
  'war exhaustion',
  'royal treaty',
  'mutual truce',
] as const;

export interface KingdomSystemState {
  diplomacyTimer: number;
  statsTimer: number;
  squadTimer: number;
  warStartYears: Map<string, number>;
  techProgress: Map<number, number>;
  bannerCounter: number;
}

export function createKingdomSystemState(): KingdomSystemState {
  return {
    diplomacyTimer: 2.0,
    statsTimer: 0,
    squadTimer: 0.6,
    warStartYears: new Map(),
    techProgress: new Map(),
    bannerCounter: 0,
  };
}

export function createArmySquad(
  ctx: SimContext,
  kingdomId: number,
  members: Unit[],
  musterX: number,
  musterZ: number,
  targetX: number,
  targetZ: number,
  targetVillageId: number | null,
  immediateMarch = false,
): ArmySquad | null {
  const valid = members.filter((u) => u.alive && u.kingdomId === kingdomId);
  if (valid.length === 0) return null;

  // Elect highest-level melee soldier (or pre-flagged bearer) as Standard Bearer
  let bearer = valid.find((u) => u.isStandardBearer) ?? valid[0];
  if (!bearer.isStandardBearer) {
    let bestScore = -1;
    for (const u of valid) {
      const score = (u.role === 'soldier' ? 100 : 0) + u.level * 10 + u.kills * 3;
      if (score > bestScore) {
        bestScore = score;
        bearer = u;
      }
    }
  }

  const squadId = ctx.nextId();
  const memberIds: number[] = [];
  for (const u of valid) {
    u.squadId = squadId;
    u.isStandardBearer = u.id === bearer.id;
    memberIds.push(u.id);
  }

  const squad: ArmySquad = {
    id: squadId,
    kingdomId,
    standardBearerId: bearer.id,
    memberIds,
    state: immediateMarch ? 'marching' : 'mustering',
    musterX: clamp(musterX, 1, ctx.world.width - 2),
    musterZ: clamp(musterZ, 1, ctx.world.height - 2),
    musterTimer: immediateMarch ? 0 : 2.6 + Math.random() * 1.1,
    targetX: clamp(targetX, 1, ctx.world.width - 2),
    targetZ: clamp(targetZ, 1, ctx.world.height - 2),
    targetVillageId,
  };

  ctx.squads.set(squadId, squad);
  return squad;
}

export function disbandKingdomSquads(ctx: SimContext, kingdomId: number): void {
  for (const [sqId, sq] of ctx.squads) {
    if (sq.kingdomId !== kingdomId) continue;
    for (const uid of sq.memberIds) {
      const u = ctx.units.get(uid);
      if (u) {
        u.squadId = 0;
        u.isStandardBearer = false;
      }
    }
    ctx.squads.delete(sqId);
  }
}

function warPairKey(a: number, b: number): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

export function pickKingdomBanner(
  race: RaceId,
  kingdoms: Map<number, Kingdom>,
  state: KingdomSystemState,
): { color: string; secondaryColor: string; bannerIcon: number } {
  const used = new Set<string>();
  for (const k of kingdoms.values()) {
    if (k.alive) used.add(k.color.toLowerCase());
  }

  let color: string | null = null;
  for (const c of RACES[race].palette) {
    if (!used.has(c.toLowerCase())) {
      color = c;
      break;
    }
  }
  if (!color) {
    for (const c of FALLBACK_COLORS) {
      if (!used.has(c.toLowerCase())) {
        color = c;
        break;
      }
    }
  }
  if (!color) {
    const palette = RACES[race].palette;
    color = palette[state.bannerCounter % palette.length];
  }

  const secList = SECONDARY_BY_RACE[race];
  const secondaryColor = secList[state.bannerCounter % secList.length];
  const bannerIcon = state.bannerCounter % 8;
  state.bannerCounter++;

  return { color, secondaryColor, bannerIcon };
}

export function createKingdom(
  ctx: SimContext,
  state: KingdomSystemState,
  race: RaceId,
  founder: Unit,
  capitalVillage: Village,
): Kingdom {
  const existingNames = new Set<string>();
  for (const k of ctx.kingdoms.values()) {
    if (k.alive) existingNames.add(k.name);
  }

  const id = ctx.nextId();
  const { color, secondaryColor, bannerIcon } = pickKingdomBanner(race, ctx.kingdoms, state);
  const name = generateKingdomName(race, existingNames);
  const motto = generateKingdomMotto(race);

  const relations: Record<number, DiplomacyRelation> = {};
  for (const other of ctx.kingdoms.values()) {
    if (!other.alive) continue;
    relations[other.id] = 'peace';
    other.relations[id] = 'peace';
  }

  const kingdom: Kingdom = {
    id,
    name,
    motto,
    race,
    color,
    secondaryColor,
    bannerIcon,
    kingId: founder.id,
    capitalVillageId: capitalVillage.id,
    villageIds: [capitalVillage.id],
    population: 1,
    armySize: 1,
    territoryTiles: capitalVillage.tileCount,
    techLevel: 1,
    foundedYear: ctx.year,
    totalKills: 0,
    relations,
    traits: new Set<KingdomTraitId>(),
    modifiers: createDefaultKingdomModifiers(),
    alive: true,
  };

  ctx.kingdoms.set(id, kingdom);
  state.techProgress.set(id, 0);

  capitalVillage.kingdomId = id;
  capitalVillage.isCapital = true;
  capitalVillage.leaderId = founder.id;

  founder.kingdomId = id;
  founder.villageId = capitalVillage.id;
  founder.role = 'king';
  recomputeUnitStats(founder, kingdom);
  founder.hp = founder.maxHp;

  const wp = ctx.world.gridToWorld(capitalVillage.centerX, capitalVillage.centerZ);
  ctx.emitVfx({ kind: 'sparkle', wx: wp.x, wy: wp.y + 1.0, wz: wp.z, color, count: 14 });
  ctx.emitSound('kingdom');
  ctx.addHistory(
    'kingdom',
    `${kingdom.name} was founded at ${capitalVillage.name}!`,
    capitalVillage.centerX,
    capitalVillage.centerZ,
    color,
  );

  return kingdom;
}

export function ensureKingdomKing(ctx: SimContext, kingdom: Kingdom): void {
  if (!kingdom.alive) return;

  if (kingdom.kingId !== null) {
    const currentKing = ctx.units.get(kingdom.kingId);
    if (currentKing && currentKing.alive && currentKing.kingdomId === kingdom.id) {
      if (currentKing.role !== 'king') {
        currentKing.role = 'king';
        recomputeUnitStats(currentKing, kingdom);
      }
      return;
    }
  }

  // Find highest-level / most accomplished alive citizen in this kingdom
  let best: Unit | null = null;
  let bestScore = -1;

  for (const u of ctx.units.values()) {
    if (!u.alive || !u.isCivilized || u.kingdomId !== kingdom.id) continue;
    if (u.traits.has('madness')) continue;
    const score =
      u.level * 20 +
      u.kills * 5 +
      (u.role === 'leader' ? 15 : 0) +
      (u.role === 'soldier' || u.role === 'archer' ? 6 : 0) +
      (u.traits.has('blessed') ? 14 : 0) +
      (u.traits.has('wise') ? 10 : 0) +
      (u.traits.has('veteran') ? 8 : 0) +
      u.xp * 0.05;
    if (score > bestScore) {
      bestScore = score;
      best = u;
    }
  }

  if (best) {
    const hadKingBefore = kingdom.kingId !== null;
    kingdom.kingId = best.id;
    best.role = 'king';
    recomputeUnitStats(best, kingdom);
    best.hp = Math.min(best.maxHp, best.hp + best.maxHp * 0.3);

    const wp = ctx.world.gridToWorld(best.x, best.z);
    ctx.emitVfx({ kind: 'sparkle', wx: wp.x, wy: wp.y + 1.0, wz: wp.z, color: '#facc15', count: 8 });

    if (hadKingBefore && kingdom.population >= 6) {
      ctx.addHistory(
        'kingdom',
        `${best.name} was crowned ruler of ${kingdom.name}.`,
        best.x,
        best.z,
        kingdom.color,
      );
    }
  } else {
    kingdom.kingId = null;
  }
}

export function declareWarInKingdoms(
  ctx: SimContext,
  state: KingdomSystemState,
  kAId: number,
  kBId: number,
  reason?: string,
): boolean {
  if (kAId === kBId) return false;
  const kA = ctx.kingdoms.get(kAId);
  const kB = ctx.kingdoms.get(kBId);
  if (!kA || !kB || !kA.alive || !kB.alive) return false;
  if (kA.relations[kBId] === 'war') return false;

  kA.relations[kBId] = 'war';
  kB.relations[kAId] = 'war';
  state.warStartYears.set(warPairKey(kAId, kBId), ctx.year);

  const capA = kA.capitalVillageId ? ctx.villages.get(kA.capitalVillageId) : undefined;
  const gx = capA?.centerX;
  const gz = capA?.centerZ;

  const reasonText = reason ? ` over ${reason}` : '';
  ctx.addHistory('war', `${kA.name} declared war on ${kB.name}${reasonText}!`, gx, gz, '#ef4444');
  ctx.emitSound('war');

  updateRallyTargetForKingdom(ctx, kA);
  updateRallyTargetForKingdom(ctx, kB);
  return true;
}

export function makePeaceInKingdoms(
  ctx: SimContext,
  state: KingdomSystemState,
  kAId: number,
  kBId: number,
  reason?: string,
): boolean {
  if (kAId === kBId) return false;
  const kA = ctx.kingdoms.get(kAId);
  const kB = ctx.kingdoms.get(kBId);
  if (!kA || !kB || !kA.alive || !kB.alive) return false;
  if (kA.relations[kBId] !== 'war') return false;

  kA.relations[kBId] = 'peace';
  kB.relations[kAId] = 'peace';
  state.warStartYears.delete(warPairKey(kAId, kBId));

  const capA = kA.capitalVillageId ? ctx.villages.get(kA.capitalVillageId) : undefined;
  const reasonText = reason ? ` (${reason})` : '';
  ctx.addHistory(
    'peace',
    `${kA.name} and ${kB.name} signed a peace treaty${reasonText}.`,
    capA?.centerX,
    capA?.centerZ,
    '#34d399',
  );

  updateRallyTargetForKingdom(ctx, kA);
  updateRallyTargetForKingdom(ctx, kB);

  if (!isKingdomAtWar(ctx, kA)) disbandKingdomSquads(ctx, kAId);
  if (!isKingdomAtWar(ctx, kB)) disbandKingdomSquads(ctx, kBId);

  // Recall marching soldiers who no longer have an enemy target
  for (const u of ctx.units.values()) {
    if (!u.alive) continue;
    if ((u.kingdomId === kAId || u.kingdomId === kBId) && u.state === 'marching') {
      const k = ctx.kingdoms.get(u.kingdomId);
      if (k && !isKingdomAtWar(ctx, k)) {
        u.state = 'idle';
        u.targetX = null;
        u.targetZ = null;
        u.targetUnitId = null;
        u.targetBuildingId = null;
      }
    }
  }

  return true;
}

export function setRelationInKingdoms(
  ctx: SimContext,
  state: KingdomSystemState,
  kAId: number,
  kBId: number,
  relation: DiplomacyRelation,
): void {
  if (kAId === kBId) return;
  const kA = ctx.kingdoms.get(kAId);
  const kB = ctx.kingdoms.get(kBId);
  if (!kA || !kB || !kA.alive || !kB.alive) return;

  const prev = kA.relations[kBId] ?? 'peace';
  if (prev === relation) return;

  if (relation === 'war') {
    declareWarInKingdoms(ctx, state, kAId, kBId);
    return;
  }
  if (relation === 'peace') {
    if (prev === 'war') {
      makePeaceInKingdoms(ctx, state, kAId, kBId);
    } else {
      kA.relations[kBId] = 'peace';
      kB.relations[kAId] = 'peace';
    }
    return;
  }

  // Alliance
  if (prev === 'war') {
    state.warStartYears.delete(warPairKey(kAId, kBId));
  }
  kA.relations[kBId] = 'alliance';
  kB.relations[kAId] = 'alliance';
  updateRallyTargetForKingdom(ctx, kA);
  updateRallyTargetForKingdom(ctx, kB);
}

export function isKingdomAtWar(ctx: SimContext, kingdom: Kingdom): boolean {
  for (const [otherIdStr, rel] of Object.entries(kingdom.relations)) {
    if (rel !== 'war') continue;
    const other = ctx.kingdoms.get(Number(otherIdStr));
    if (other && other.alive) return true;
  }
  return false;
}

export function countKingdomWars(ctx: SimContext, kingdom: Kingdom): number {
  let count = 0;
  for (const [otherIdStr, rel] of Object.entries(kingdom.relations)) {
    if (rel !== 'war') continue;
    const other = ctx.kingdoms.get(Number(otherIdStr));
    if (other && other.alive) count++;
  }
  return count;
}

export function updateRallyTargetForKingdom(ctx: SimContext, kingdom: Kingdom): void {
  if (!kingdom.alive) {
    ctx.rallyTargets.delete(kingdom.id);
    return;
  }

  let originX = ctx.world.width * 0.5;
  let originZ = ctx.world.height * 0.5;
  const cap = kingdom.capitalVillageId ? ctx.villages.get(kingdom.capitalVillageId) : undefined;
  if (cap && cap.alive) {
    originX = cap.centerX;
    originZ = cap.centerZ;
  } else if (kingdom.villageIds.length > 0) {
    const firstV = ctx.villages.get(kingdom.villageIds[0]);
    if (firstV && firstV.alive) {
      originX = firstV.centerX;
      originZ = firstV.centerZ;
    }
  }

  let bestVillage: Village | null = null;
  let bestD2 = Infinity;

  for (const v of ctx.villages.values()) {
    if (!v.alive || v.kingdomId === kingdom.id) continue;
    if (kingdom.relations[v.kingdomId] !== 'war') continue;
    const d2 = distSq2D(originX, originZ, v.centerX, v.centerZ);
    if (d2 < bestD2) {
      bestD2 = d2;
      bestVillage = v;
    }
  }

  if (bestVillage) {
    ctx.rallyTargets.set(kingdom.id, {
      targetVillageId: bestVillage.id,
      gx: bestVillage.centerX,
      gz: bestVillage.centerZ,
    });
  } else {
    ctx.rallyTargets.delete(kingdom.id);
  }
}

function minKingdomDistance(ctx: SimContext, kA: Kingdom, kB: Kingdom): number {
  let bestD2 = Infinity;
  for (const vidA of kA.villageIds) {
    const vA = ctx.villages.get(vidA);
    if (!vA || !vA.alive) continue;
    for (const vidB of kB.villageIds) {
      const vB = ctx.villages.get(vidB);
      if (!vB || !vB.alive) continue;
      const d2 = distSq2D(vA.centerX, vA.centerZ, vB.centerX, vB.centerZ);
      if (d2 < bestD2) bestD2 = d2;
    }
  }
  return Math.sqrt(bestD2);
}

export function updateKingdoms(
  ctx: SimContext,
  state: KingdomSystemState,
  dt: number,
): void {
  state.statsTimer -= dt;
  state.diplomacyTimer -= dt;
  state.squadTimer -= dt;

  // Update active army squads & muster new marching warbands (~1.5Hz)
  if (state.squadTimer <= 0) {
    state.squadTimer = 0.65;
    updateArmySquads(ctx, 0.65);
  }

  // Refresh aggregate stats, capitals, kings, tech & rallies (~2.5Hz)
  if (state.statsTimer <= 0) {
    state.statsTimer = 0.4;

    // Reset per-kingdom accumulators
    const popCounts = new Map<number, number>();
    const armyCounts = new Map<number, number>();

    for (const u of ctx.units.values()) {
      if (!u.alive || !u.isCivilized || u.kingdomId <= 0) continue;
      popCounts.set(u.kingdomId, (popCounts.get(u.kingdomId) ?? 0) + 1);
      if (u.role === 'soldier' || u.role === 'archer' || u.role === 'king' || u.role === 'leader') {
        armyCounts.set(u.kingdomId, (armyCounts.get(u.kingdomId) ?? 0) + 1);
      }
    }

    for (const k of ctx.kingdoms.values()) {
      if (!k.alive) continue;

      // Prune dead / transferred villages
      let territory = 0;
      let validCap = false;
      let largestVillage: Village | null = null;
      const aliveVids: number[] = [];

      for (const vid of k.villageIds) {
        const v = ctx.villages.get(vid);
        if (!v || !v.alive || v.kingdomId !== k.id) continue;
        aliveVids.push(vid);
        territory += v.tileCount;
        if (vid === k.capitalVillageId) validCap = true;
        if (!largestVillage || v.population > largestVillage.population) {
          largestVillage = v;
        }
      }
      k.villageIds = aliveVids;
      k.population = popCounts.get(k.id) ?? 0;
      k.armySize = armyCounts.get(k.id) ?? 0;
      k.territoryTiles = territory;

      // Kingdom collapse check
      if (k.villageIds.length === 0 && k.population === 0) {
        k.alive = false;
        k.kingId = null;
        k.capitalVillageId = null;
        ctx.rallyTargets.delete(k.id);
        disbandKingdomSquads(ctx, k.id);

        for (const other of ctx.kingdoms.values()) {
          if (other.alive) {
            delete other.relations[k.id];
          }
        }
        ctx.addHistory('kingdom', `${k.name} has fallen into history.`, undefined, undefined, '#94a3b8');
        continue;
      }

      // Relocate capital if lost
      if (!validCap && largestVillage) {
        k.capitalVillageId = largestVillage.id;
        largestVillage.isCapital = true;
      }

      // King succession
      ensureKingdomKing(ctx, k);

      // Tech progression (Lv 1..10 mortal; unlocks Ascended Tech up to Lv 50 with ultra_smart / god_ascended / high intelligence!)
      const maxTech =
        k.traits.has('ultra_smart') ||
        k.traits.has('god_ascended') ||
        k.modifiers.intelligence > 1.5
          ? 50
          : 10;
      if (k.techLevel < maxTech) {
        const raceBonus = k.race === 'dwarf' ? 1.3 : k.race === 'elf' ? 1.18 : k.race === 'orc' ? 0.85 : 1.05;
        const king = k.kingId ? ctx.units.get(k.kingId) : undefined;
        const wiseBonus = king && king.traits.has('wise') ? 1.35 : 1.0;
        const traitBonus =
          (k.traits.has('ultra_smart') ? 3.5 : 1.0) *
          (k.traits.has('god_ascended') ? 4.0 : 1.0) *
          (k.traits.has('golden_age') ? 1.45 : 1.0);
        const intelMult = clamp(k.modifiers.intelligence, 0.25, 10.0);
        const gain =
          (0.4 + k.population * 0.05 + k.villageIds.length * 0.28) *
          raceBonus *
          wiseBonus *
          traitBonus *
          intelMult;
        let cur = (state.techProgress.get(k.id) ?? 0) + gain;
        let leveled = false;

        while (k.techLevel < maxTech) {
          const needed = 18 * k.techLevel * (1 + Math.min(12, k.techLevel) * 0.16);
          if (cur < needed) break;
          cur -= needed;
          k.techLevel++;
          leveled = true;
          if (
            k.techLevel === 3 ||
            k.techLevel === 6 ||
            k.techLevel === 10 ||
            k.techLevel === 15 ||
            k.techLevel === 20 ||
            k.techLevel === 30 ||
            k.techLevel === 40 ||
            k.techLevel === 50
          ) {
            const cap = k.capitalVillageId ? ctx.villages.get(k.capitalVillageId) : undefined;
            const tierLabel = k.techLevel >= 12 ? `Ascended Tech Lv ${k.techLevel}` : `Tech Tier ${k.techLevel}`;
            ctx.addHistory(
              'kingdom',
              `${k.name} unlocked ${tierLabel}!`,
              cap?.centerX,
              cap?.centerZ,
              k.color,
            );
          }
        }
        state.techProgress.set(k.id, cur);
        if (leveled) {
          recomputeKingdomCitizens(ctx, k);
        }
      }

      // Update military rally target
      updateRallyTargetForKingdom(ctx, k);
    }
  }

  // Organic Diplomacy Tick (~every 4.5s)
  if (state.diplomacyTimer <= 0) {
    state.diplomacyTimer = 4.2 + Math.random() * 1.6;

    const aliveKingdoms: Kingdom[] = [];
    for (const k of ctx.kingdoms.values()) {
      if (k.alive && k.villageIds.length > 0) aliveKingdoms.push(k);
    }
    if (aliveKingdoms.length < 2) return;

    const ageWarMult =
      ctx.age === 'Age of Chaos'
        ? 2.2
        : ctx.age === 'Age of Tears'
          ? 1.4
          : ctx.age === 'Age of Hope'
            ? 0.6
            : 1.0;

    for (let i = 0; i < aliveKingdoms.length; i++) {
      const kA = aliveKingdoms[i];
      for (let j = i + 1; j < aliveKingdoms.length; j++) {
        const kB = aliveKingdoms[j];
        const rel = kA.relations[kB.id] ?? 'peace';

        if (rel === 'war') {
          const started = state.warStartYears.get(warPairKey(kA.id, kB.id)) ?? ctx.year;
          const warDuration = ctx.year - started;
          const exhausted = kA.armySize <= 1 || kB.armySize <= 1 || kA.population <= 4 || kB.population <= 4;
          const pacifistPull = kA.traits.has('pacifist') || kB.traits.has('pacifist') ? 0.2 : 0;
          const warlordResist = kA.traits.has('warlords') || kB.traits.has('warlords') ? 0.45 : 1.0;
          const peaceChance =
            ((exhausted ? 0.22 : 0) +
              pacifistPull +
              (warDuration >= 4 ? Math.min(0.28, (warDuration - 3) * 0.045) : 0)) *
            warlordResist;

          if (peaceChance > 0 && Math.random() < peaceChance) {
            const reason = exhausted
              ? 'war exhaustion'
              : PEACE_REASONS[Math.floor(Math.random() * PEACE_REASONS.length)];
            makePeaceInKingdoms(ctx, state, kA.id, kB.id, reason);
          }
          continue;
        }

        // Potential alliance formation
        if (rel === 'peace' && ctx.year >= 3) {
          let sharedEnemy = false;
          for (const other of aliveKingdoms) {
            if (other.id === kA.id || other.id === kB.id) continue;
            if (kA.relations[other.id] === 'war' && kB.relations[other.id] === 'war') {
              sharedEnemy = true;
              break;
            }
          }
          const avgAgg = (RACES[kA.race].aggression + RACES[kB.race].aggression) * 0.5;
          const sameRaceBonus = kA.race === kB.race ? 0.04 : 0;
          const pacifistBoost = kA.traits.has('pacifist') || kB.traits.has('pacifist') ? 2.4 : 1.0;
          const allyChance = (sharedEnemy ? 0.18 : 0.012 + sameRaceBonus) * (1.1 - avgAgg) * pacifistBoost;
          if (Math.random() < allyChance) {
            setRelationInKingdoms(ctx, state, kA.id, kB.id, 'alliance');
            const capA = kA.capitalVillageId ? ctx.villages.get(kA.capitalVillageId) : undefined;
            ctx.addHistory(
              'peace',
              `${kA.name} and ${kB.name} forged a grand alliance!`,
              capA?.centerX,
              capA?.centerZ,
              '#38bdf8',
            );
            continue;
          }
        }

        // Potential organic war declaration
        if (ctx.year < 3) continue; // Grace period on fresh worlds
        const effAggA = kA.traits.has('pacifist')
          ? 0
          : RACES[kA.race].aggression * kA.modifiers.aggression * (kA.traits.has('warlords') ? 2.2 : 1.0);
        const effAggB = kB.traits.has('pacifist')
          ? 0
          : RACES[kB.race].aggression * kB.modifiers.aggression * (kB.traits.has('warlords') ? 2.2 : 1.0);
        const aggressor = effAggA >= effAggB ? kA : kB;
        const defender = aggressor === kA ? kB : kA;
        const aggressorAgg = Math.max(effAggA, effAggB);

        if (aggressorAgg <= 0.02 || aggressor.traits.has('pacifist')) continue;

        if (aggressor.population < 8 || aggressor.armySize < 2 || defender.population < 5) {
          continue;
        }
        const maxWars = aggressor.traits.has('warlords') ? 3 : 2;
        if (countKingdomWars(ctx, aggressor) >= maxWars) continue;

        const dist = minKingdomDistance(ctx, kA, kB);
        const borderFriction = dist < 24 ? 2.2 : dist < 38 ? 1.35 : 0.75;
        const raceRivalry = kA.race !== kB.race ? 1.35 : 0.6;
        const allianceDamp = rel === 'alliance' ? 0.12 : 1.0;
        const orcBoost = aggressor.race === 'orc' ? 1.65 : 1.0;

        const warProb =
          0.036 *
          aggressorAgg *
          borderFriction *
          raceRivalry *
          allianceDamp *
          orcBoost *
          ageWarMult;

        if (Math.random() < warProb) {
          const bank = aggressor.race === 'orc' ? ORC_WAR_REASONS : WAR_REASONS;
          const reason = dist < 24 && Math.random() < 0.5
            ? 'border friction'
            : bank[Math.floor(Math.random() * bank.length)];
          declareWarInKingdoms(ctx, state, aggressor.id, defender.id, reason);
        }
      }
    }
  }
}

function updateArmySquads(ctx: SimContext, dt: number): void {
  // 1. Maintain existing squads: prune fallen, promote new Standard Bearer, steer toward rival squads/villages
  for (const [sqId, sq] of ctx.squads) {
    const k = ctx.kingdoms.get(sq.kingdomId);
    if (!k || !k.alive || !isKingdomAtWar(ctx, k)) {
      for (const uid of sq.memberIds) {
        const u = ctx.units.get(uid);
        if (u) {
          u.squadId = 0;
          u.isStandardBearer = false;
        }
      }
      ctx.squads.delete(sqId);
      continue;
    }

    const aliveMembers: Unit[] = [];
    for (const uid of sq.memberIds) {
      const u = ctx.units.get(uid);
      if (
        !u ||
        !u.alive ||
        u.kingdomId !== sq.kingdomId ||
        u.traits.has('madness') ||
        (u.role !== 'soldier' && u.role !== 'archer')
      ) {
        if (u && u.squadId === sqId) {
          u.squadId = 0;
          u.isStandardBearer = false;
        }
        continue;
      }
      u.squadId = sqId;
      aliveMembers.push(u);
    }

    if (aliveMembers.length === 0) {
      ctx.squads.delete(sqId);
      continue;
    }
    sq.memberIds = aliveMembers.map((u) => u.id);

    // Ensure an alive Standard Bearer carries the warband banner
    let bearer = aliveMembers.find((u) => u.id === sq.standardBearerId);
    if (!bearer) {
      bearer = aliveMembers[0];
      let bestScore = -1;
      for (const u of aliveMembers) {
        const sc = (u.role === 'soldier' ? 100 : 0) + u.level * 10 + u.hp * 0.1;
        if (sc > bestScore) {
          bestScore = sc;
          bearer = u;
        }
      }
      sq.standardBearerId = bearer.id;
    }
    for (const u of aliveMembers) {
      u.isStandardBearer = u.id === bearer.id;
    }

    // Mustering -> Marching transition
    if (sq.state === 'mustering') {
      sq.musterTimer -= dt;
      let gathered = 0;
      for (const u of aliveMembers) {
        if (distSq2D(u.x, u.z, sq.musterX, sq.musterZ) <= 5.5 * 5.5) gathered++;
      }
      if (sq.musterTimer <= 0 || (gathered >= 5 && gathered >= aliveMembers.length * 0.7)) {
        sq.state = 'marching';
      }
    }

    // Refresh tactical objective: intercept nearby rival warbands for open-field clashes, else enemy village!
    if (sq.state !== 'mustering') {
      let rivalTarget: { x: number; z: number } | null = null;
      let bestRivalD2 = 28 * 28;

      for (const otherSq of ctx.squads.values()) {
        if (otherSq.id === sq.id || otherSq.kingdomId === sq.kingdomId) continue;
        if (k.relations[otherSq.kingdomId] !== 'war') continue;
        const otherBearer = ctx.units.get(otherSq.standardBearerId);
        if (!otherBearer || !otherBearer.alive) continue;
        const d2 = distSq2D(bearer.x, bearer.z, otherBearer.x, otherBearer.z);
        if (d2 < bestRivalD2) {
          bestRivalD2 = d2;
          rivalTarget = { x: otherBearer.x, z: otherBearer.z };
        }
      }

      if (rivalTarget) {
        sq.targetX = rivalTarget.x;
        sq.targetZ = rivalTarget.z;
        sq.state = bestRivalD2 < 12 * 12 ? 'engaging' : 'marching';
      } else {
        const rally = ctx.rallyTargets.get(sq.kingdomId);
        if (rally) {
          sq.targetVillageId = rally.targetVillageId;
          sq.targetX = rally.gx;
          sq.targetZ = rally.gz;
          sq.state =
            distSq2D(bearer.x, bearer.z, rally.gx, rally.gz) < 11 * 11
              ? 'engaging'
              : 'marching';
        }
      }
    }
  }

  // 2. Group unassigned wartime soldiers & archers into cohesive 5–12 warrior warbands
  const unassignedByKingdom = new Map<number, Unit[]>();
  for (const u of ctx.units.values()) {
    if (!u.alive || !u.isCivilized || u.kingdomId <= 0) continue;
    if (u.role !== 'soldier' && u.role !== 'archer') continue;
    if (u.traits.has('madness') || u.state === 'grabbed') continue;
    if (u.squadId && ctx.squads.has(u.squadId)) continue;

    const k = ctx.kingdoms.get(u.kingdomId);
    if (!k || !k.alive || !isKingdomAtWar(ctx, k)) {
      u.squadId = 0;
      u.isStandardBearer = false;
      continue;
    }

    let list = unassignedByKingdom.get(u.kingdomId);
    if (!list) {
      list = [];
      unassignedByKingdom.set(u.kingdomId, list);
    }
    list.push(u);
  }

  for (const [kId, pool] of unassignedByKingdom) {
    const rally = ctx.rallyTargets.get(kId);
    const kingdom = ctx.kingdoms.get(kId);
    if (!rally || !kingdom) continue;

    const maxSquadSize =
      kingdom.traits.has('warlords') || kingdom.modifiers.aggression >= 2.0 ? 20 : 12;

    // First reinforce any mustering squad up to maxSquadSize
    for (const sq of ctx.squads.values()) {
      if (sq.kingdomId !== kId || sq.state !== 'mustering') continue;
      while (sq.memberIds.length < maxSquadSize && pool.length > 0) {
        const u = pool.pop()!;
        u.squadId = sq.id;
        u.isStandardBearer = false;
        sq.memberIds.push(u.id);
      }
    }

    // Form fresh warbands of 5..12 warriors (or up to 20 for Warlords!)
    while (pool.length >= 5 || (pool.length >= 3 && countKingdomSquads(ctx, kId) === 0)) {
      const preferred = maxSquadSize > 12 ? 16 : 9;
      const batchSize = Math.min(maxSquadSize, Math.max(5, Math.min(pool.length, preferred)));
      const batch = pool.splice(0, batchSize);

      // Compute muster anchor slightly toward enemy from batch centroid
      let avgX = 0;
      let avgZ = 0;
      for (const u of batch) {
        avgX += u.x;
        avgZ += u.z;
      }
      avgX /= batch.length;
      avgZ /= batch.length;
      const dx = rally.gx - avgX;
      const dz = rally.gz - avgZ;
      const len = Math.hypot(dx, dz) || 1;
      const musterX = clamp(avgX + (dx / len) * 3.5, 2, ctx.world.width - 3);
      const musterZ = clamp(avgZ + (dz / len) * 3.5, 2, ctx.world.height - 3);

      createArmySquad(
        ctx,
        kId,
        batch,
        musterX,
        musterZ,
        rally.gx,
        rally.gz,
        rally.targetVillageId,
        false,
      );
    }
  }
}

function countKingdomSquads(ctx: SimContext, kingdomId: number): number {
  let c = 0;
  for (const sq of ctx.squads.values()) {
    if (sq.kingdomId === kingdomId) c++;
  }
  return c;
}
