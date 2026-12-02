import { BUILDING_CONFIGS, MAX_BUILDINGS, MAX_UNITS, RACES } from '../config';
import { Building, BuildingType, PropId, TileId, Unit, Village } from '../types';
import { clamp, distSq2D, isRace, isTreeProp, recomputeUnitStats, SimContext, toTileCoord } from './context';
import { createKingdom, isKingdomAtWar, KingdomSystemState } from './kingdoms';
import { generateVillageName } from './names';

const ORTHO_DIRS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export interface VillageSystemState {
  economyTimer: number;
  buildTimer: number;
  expandTimer: number;
  towerTimer: number;
  captureTimer: number;
  captureProgress: Map<number, { attackerKingdomId: number; progress: number }>;
}

export function createVillageSystemState(): VillageSystemState {
  return {
    economyTimer: 0.6,
    buildTimer: 1.0,
    expandTimer: 1.8,
    towerTimer: 0.5,
    captureTimer: 0.5,
    captureProgress: new Map(),
  };
}

export function getVillagePopCapacity(ctx: SimContext, village: Village): number {
  let cap = 4; // Base campfire shelter
  for (const bId of village.buildingIds) {
    const b = ctx.buildings.get(bId);
    if (!b || !b.alive) continue;
    if (b.buildProgress >= 0.5) {
      cap += BUILDING_CONFIGS[b.type].popCapacity;
    }
  }
  const kingdom = ctx.kingdoms.get(village.kingdomId);
  if (kingdom) {
    let mult = 1.0;
    if (kingdom.traits.has('hyper_fertile')) mult *= 2.1;
    if (kingdom.traits.has('golden_age')) mult *= 1.25;
    if (kingdom.modifiers.growth > 1) {
      mult *= 1 + (kingdom.modifiers.growth - 1) * 0.35;
    } else if (kingdom.modifiers.growth < 1) {
      mult *= Math.max(0.6, kingdom.modifiers.growth);
    }
    cap = Math.round(cap * clamp(mult, 0.6, 3.0));
  }
  return cap;
}

export function clearTreesInRadius(
  ctx: SimContext,
  cx: number,
  cz: number,
  radius: number,
): number {
  const world = ctx.world;
  const ix = Math.round(cx);
  const iz = Math.round(cz);
  const rCeil = Math.ceil(radius);
  const r2 = radius * radius;
  let cleared = 0;

  for (let dz = -rCeil; dz <= rCeil; dz++) {
    const tz = iz + dz;
    if (tz < 0 || tz >= world.height) continue;
    for (let dx = -rCeil; dx <= rCeil; dx++) {
      if (dx * dx + dz * dz > r2) continue;
      const tx = ix + dx;
      if (tx < 0 || tx >= world.width) continue;
      const idx = world.index(tx, tz);
      if (isTreeProp(world.props[idx] as PropId)) {
        world.setProp(tx, tz, PropId.None, 0);
        cleared++;
      }
    }
  }

  if (cleared > 0) {
    world.propsDirty = true;
  }
  return cleared;
}

export function canLayRoadAt(ctx: SimContext, gx: number, gz: number): boolean {
  const world = ctx.world;
  if (!world.inBounds(gx, gz)) return false;
  if (!world.isWalkable(gx, gz) || world.isWater(gx, gz)) return false;
  const idx = world.index(gx, gz);
  if (world.buildingId[idx] > 0) return false;
  const tile = world.tileTypes[idx] as TileId;
  if (tile === TileId.Lava || tile === TileId.Ice || tile === TileId.Swamp) return false;
  const prop = world.props[idx] as PropId;
  return prop === PropId.None || prop === PropId.Bush || prop === PropId.Road;
}

export function layCobblestoneRoad(
  ctx: SimContext,
  startX: number,
  startZ: number,
  endX: number,
  endZ: number,
): void {
  const world = ctx.world;
  let cx = Math.round(startX);
  let cz = Math.round(startZ);
  const tx = Math.round(endX);
  const tz = Math.round(endZ);

  const maxSteps = Math.min(28, Math.abs(tx - cx) + Math.abs(tz - cz) + 4);
  // Alternate X-first vs Z-first cleanly so streets form a picturesque medieval grid
  let preferX = ((tx + tz) & 1) === 0;

  for (let step = 0; step < maxSteps; step++) {
    if (cx === tx && cz === tz) break;

    const dx = tx - cx;
    const dz = tz - cz;
    const stepX = dx === 0 ? 0 : dx > 0 ? 1 : -1;
    const stepZ = dz === 0 ? 0 : dz > 0 ? 1 : -1;

    let nx = cx;
    let nz = cz;

    const canX = stepX !== 0 && world.inBounds(cx + stepX, cz) && world.isWalkable(cx + stepX, cz);
    const canZ = stepZ !== 0 && world.inBounds(cx, cz + stepZ) && world.isWalkable(cx, cz + stepZ);

    if (canX && canZ) {
      // Reuse existing road tiles when possible to form tidy intersections
      const xIsRoad = world.props[world.index(cx + stepX, cz)] === PropId.Road;
      const zIsRoad = world.props[world.index(cx, cz + stepZ)] === PropId.Road;
      if (xIsRoad && !zIsRoad) {
        nx = cx + stepX;
      } else if (zIsRoad && !xIsRoad) {
        nz = cz + stepZ;
      } else if (preferX) {
        nx = cx + stepX;
      } else {
        nz = cz + stepZ;
      }
    } else if (canX) {
      nx = cx + stepX;
    } else if (canZ) {
      nz = cz + stepZ;
    } else {
      break;
    }

    cx = nx;
    cz = nz;
    if (cx === tx && cz === tz) break;

    if (canLayRoadAt(ctx, cx, cz)) {
      const idx = world.index(cx, cz);
      if (world.props[idx] !== PropId.Road) {
        world.setProp(cx, cz, PropId.Road, 100);
      }
      clearTreesInRadius(ctx, cx, cz, 2.0);
    }

    if (step % 3 === 2) preferX = !preferX;
  }
}

export function plantWheatAroundFarm(ctx: SimContext, gx: number, gz: number): void {
  const world = ctx.world;
  let planted = 0;
  for (let dz = -2; dz <= 2 && planted < 6; dz++) {
    for (let dx = -2; dx <= 2 && planted < 6; dx++) {
      if (dx === 0 && dz === 0) continue;
      if (dx * dx + dz * dz > 5) continue;
      const tx = gx + dx;
      const tz = gz + dz;
      if (!world.inBounds(tx, tz)) continue;
      const idx = world.index(tx, tz);
      if (world.buildingId[idx] > 0) continue;
      if (world.fire[idx] > 0.05) continue;
      const tile = world.tileTypes[idx] as TileId;
      if (
        tile !== TileId.Grass &&
        tile !== TileId.Savanna &&
        tile !== TileId.Forest &&
        tile !== TileId.Enchanted
      ) {
        continue;
      }
      const existingProp = world.props[idx] as PropId;
      if (existingProp === PropId.Wheat) {
        planted++;
        continue;
      }
      if (existingProp === PropId.None || existingProp === PropId.Bush) {
        world.setProp(tx, tz, PropId.Wheat);
        planted++;
      }
    }
  }
}

export function createBuilding(
  ctx: SimContext,
  village: Village,
  type: BuildingType,
  gx: number,
  gz: number,
  instant = false,
  rotation?: number,
): Building | null {
  if (ctx.buildings.size >= MAX_BUILDINGS) return null;
  const world = ctx.world;
  if (!world.inBounds(gx, gz)) return null;

  const idx = world.index(gx, gz);
  if (world.buildingId[idx] > 0) return null;
  if (type !== 'dock' && !world.isBuildable(gx, gz)) return null;
  if (world.fire[idx] > 0.1 || world.tileTypes[idx] === TileId.Lava) return null;

  const cfg = BUILDING_CONFIGS[type];
  const tech = ctx.getKingdomTech(village.kingdomId);
  const maxHp = Math.round(cfg.maxHp * (1 + (tech - 1) * 0.08));
  const id = ctx.nextId();

  const building: Building = {
    id,
    type,
    race: village.race,
    gx,
    gz,
    level: 1,
    villageId: village.id,
    kingdomId: village.kingdomId,
    hp: instant ? maxHp : Math.max(25, Math.round(maxHp * 0.25)),
    maxHp,
    buildProgress: instant ? 1 : 0.1,
    onFire: false,
    rotation: rotation ?? Math.floor(Math.random() * 4) * (Math.PI * 0.5),
    alive: true,
  };

  // Clear existing prop on the building footprint & open a sunlit clearing around the building
  if (world.props[idx] !== PropId.None) {
    world.setProp(gx, gz, PropId.None, 0);
  }
  clearTreesInRadius(ctx, gx, gz, 2.0);
  world.setBuilding(gx, gz, id);
  if (world.ownerVillageId[idx] <= 0) {
    world.setOwner(gx, gz, village.id, village.kingdomId);
    village.tileCount++;
  }

  ctx.buildings.set(id, building);
  village.buildingIds.push(id);

  if (type === 'farm') {
    plantWheatAroundFarm(ctx, gx, gz);
  }

  // Connect new structures to the Town Hall / village center with cobblestone roads
  if (type !== 'camp') {
    let hubX = village.centerX;
    let hubZ = village.centerZ;
    for (const bId of village.buildingIds) {
      const existing = ctx.buildings.get(bId);
      if (existing && existing.alive && existing.type === 'hall') {
        hubX = existing.gx;
        hubZ = existing.gz;
        break;
      }
    }
    layCobblestoneRoad(ctx, hubX, hubZ, gx, gz);
  }

  return building;
}

export function claimInitialTerritory(ctx: SimContext, village: Village, radius = 4.4): void {
  const world = ctx.world;
  const cx = Math.round(village.centerX);
  const cz = Math.round(village.centerZ);
  const rCeil = Math.ceil(radius);
  const r2 = radius * radius;
  let claimed = 0;

  for (let dz = -rCeil; dz <= rCeil; dz++) {
    for (let dx = -rCeil; dx <= rCeil; dx++) {
      const d2 = dx * dx + dz * dz;
      if (d2 > r2) continue;
      const tx = cx + dx;
      const tz = cz + dz;
      if (!world.inBounds(tx, tz)) continue;
      const idx = world.index(tx, tz);
      if (world.ownerVillageId[idx] > 0) continue;
      const tile = world.tileTypes[idx] as TileId;
      if (tile === TileId.DeepWater || tile === TileId.Lava) continue;
      // Allow shallow coastal edge only close in; prefer walkable tiles
      if (!world.isWalkable(tx, tz) && d2 > 6) continue;
      world.setOwner(tx, tz, village.id, village.kingdomId);
      claimed++;
    }
  }
  village.tileCount += claimed;
}

export function expandTerritory(ctx: SimContext, village: Village, maxTilesToAdd: number): void {
  const world = ctx.world;
  const maxRadius = Math.min(15, 5.2 + Math.sqrt(Math.max(1, village.population)) * 1.45);
  const targetTiles = Math.round(Math.PI * maxRadius * maxRadius * 0.72);
  if (village.tileCount >= targetTiles) return;

  const cx = Math.round(village.centerX);
  const cz = Math.round(village.centerZ);
  const rCeil = Math.ceil(maxRadius);
  const maxR2 = maxRadius * maxRadius;
  const prefBiomes = RACES[village.race].preferredBiomes;

  const candidates: { gx: number; gz: number; score: number }[] = [];

  for (let dz = -rCeil; dz <= rCeil; dz++) {
    const tz = cz + dz;
    if (tz < 0 || tz >= world.height) continue;
    for (let dx = -rCeil; dx <= rCeil; dx++) {
      const tx = cx + dx;
      if (tx < 0 || tx >= world.width) continue;
      const d2 = dx * dx + dz * dz;
      if (d2 > maxR2) continue;

      const idx = world.index(tx, tz);
      if (world.ownerVillageId[idx] > 0) continue;
      const tile = world.tileTypes[idx] as TileId;
      if (tile === TileId.DeepWater || tile === TileId.ShallowWater || tile === TileId.Lava) {
        continue;
      }
      if (!world.isWalkable(tx, tz)) continue;

      // Must touch existing village territory orthogonally
      let touches = false;
      for (let d = 0; d < 4; d++) {
        const nx = tx + ORTHO_DIRS[d][0];
        const nz = tz + ORTHO_DIRS[d][1];
        if (world.inBounds(nx, nz) && world.ownerVillageId[world.index(nx, nz)] === village.id) {
          touches = true;
          break;
        }
      }
      if (!touches) continue;

      const buildBonus = world.isBuildable(tx, tz) ? 2.0 : 0;
      const biomeBonus = prefBiomes.includes(tile) ? 1.2 : 0;
      // Deterministic organic jitter so borders look naturally rounded/organic
      const jitter = (((tx * 73856093) ^ (tz * 19349663)) & 255) / 255 * 2.5;
      const score = -Math.sqrt(d2) + buildBonus + biomeBonus + jitter;
      candidates.push({ gx: tx, gz: tz, score });
    }
  }

  if (candidates.length === 0) return;
  candidates.sort((a, b) => b.score - a.score);

  const count = Math.min(maxTilesToAdd, candidates.length);
  for (let i = 0; i < count; i++) {
    const c = candidates[i];
    world.setOwner(c.gx, c.gz, village.id, village.kingdomId);
    village.tileCount++;
  }
}

export function tryFoundVillage(
  ctx: SimContext,
  kingdomState: KingdomSystemState,
  settler: Unit,
  ignoreMinDist = false,
): Village | null {
  if (!isRace(settler.kind)) return null;
  const world = ctx.world;
  const gx = toTileCoord(settler.x, world.width);
  const gz = toTileCoord(settler.z, world.height);

  if (!world.inBounds(gx, gz) || !world.isBuildable(gx, gz)) return null;
  const idx = world.index(gx, gz);
  if (world.buildingId[idx] > 0 || world.fire[idx] > 0.1) return null;
  if (world.ownerKingdomId[idx] > 0 && world.ownerKingdomId[idx] !== settler.kingdomId) {
    return null;
  }

  // Enforce comfortable spacing between settlements
  const minDist = ignoreMinDist ? 6 : Math.max(10, Math.min(16, Math.floor(world.width * 0.16)));
  const minD2 = minDist * minDist;
  for (const v of ctx.villages.values()) {
    if (!v.alive) continue;
    if (distSq2D(gx, gz, v.centerX, v.centerZ) < minD2) {
      return null;
    }
  }

  // Ensure sufficient buildable land around founding site
  let walkableNearby = 0;
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      const tx = gx + dx;
      const tz = gz + dz;
      if (world.inBounds(tx, tz) && world.isBuildable(tx, tz)) walkableNearby++;
    }
  }
  if (walkableNearby < 6) return null;

  const existingNames = new Set<string>();
  for (const v of ctx.villages.values()) {
    if (v.alive) existingNames.add(v.name);
  }

  const villageId = ctx.nextId();
  const village: Village = {
    id: villageId,
    name: generateVillageName(settler.kind, existingNames),
    race: settler.kind,
    kingdomId: 0,
    isCapital: false,
    centerX: gx,
    centerZ: gz,
    leaderId: settler.id,
    wood: 26,
    stone: 14,
    food: 22,
    gold: 6,
    ore: 2,
    population: 1,
    soldiers: 0,
    tileCount: 0,
    buildingIds: [],
    foundedYear: ctx.year,
    alive: true,
  };

  ctx.villages.set(villageId, village);

  const existingKingdom =
    settler.kingdomId > 0 ? ctx.kingdoms.get(settler.kingdomId) : undefined;
  if (existingKingdom && existingKingdom.alive && existingKingdom.race === settler.kind) {
    village.kingdomId = existingKingdom.id;
    existingKingdom.villageIds.push(villageId);
    settler.villageId = villageId;
    if (settler.role === 'villager') {
      settler.role = 'leader';
      recomputeUnitStats(settler, existingKingdom);
    }
    ctx.addHistory(
      'kingdom',
      `${existingKingdom.name} settled a new town, ${village.name}.`,
      gx,
      gz,
      existingKingdom.color,
    );
  } else {
    createKingdom(ctx, kingdomState, settler.kind, settler, village);
  }

  claimInitialTerritory(ctx, village, 4.4);
  clearTreesInRadius(ctx, gx, gz, 4.5);
  createBuilding(ctx, village, 'camp', gx, gz, true);

  // Lay a welcoming cobblestone village square cross around the campfire
  for (let d = 0; d < ORTHO_DIRS.length; d++) {
    const rx = gx + ORTHO_DIRS[d][0];
    const rz = gz + ORTHO_DIRS[d][1];
    if (canLayRoadAt(ctx, rx, rz)) {
      world.setProp(rx, rz, PropId.Road, 100);
    }
  }

  // Recruit nearby homeless same-race pioneers into this village
  const nearby = ctx.spatial.queryRadius(gx, gz, 13);
  for (let i = 0; i < nearby.length; i++) {
    const u = nearby[i];
    if (!u.alive || u.kind !== village.race) continue;
    const uVillage = u.villageId > 0 ? ctx.villages.get(u.villageId) : undefined;
    if (uVillage && uVillage.alive) continue;
    u.villageId = village.id;
    u.kingdomId = village.kingdomId;
  }

  return village;
}

function findBuildingSpot(
  ctx: SimContext,
  village: Village,
  type: BuildingType,
): { gx: number; gz: number; rotation?: number } | null {
  const world = ctx.world;
  const cx = Math.round(village.centerX);
  const cz = Math.round(village.centerZ);

  // Special coastal placement for Docks
  if (type === 'dock') {
    let bestDock: { gx: number; gz: number; rotation: number; score: number } | null = null;
    for (let dz = -13; dz <= 13; dz++) {
      const tz = cz + dz;
      if (tz < 1 || tz >= world.height - 1) continue;
      for (let dx = -13; dx <= 13; dx++) {
        const tx = cx + dx;
        if (tx < 1 || tx >= world.width - 1) continue;
        const idx = world.index(tx, tz);
        if (world.ownerVillageId[idx] !== village.id) continue;
        if (world.buildingId[idx] > 0 || !world.isWalkable(tx, tz)) continue;

        let waterDirX = 0;
        let waterDirZ = 0;
        let hasWater = false;
        for (let d = 0; d < 4; d++) {
          const nx = tx + ORTHO_DIRS[d][0];
          const nz = tz + ORTHO_DIRS[d][1];
          if (world.inBounds(nx, nz) && world.isWater(nx, nz)) {
            waterDirX = ORTHO_DIRS[d][0];
            waterDirZ = ORTHO_DIRS[d][1];
            hasWater = true;
            break;
          }
        }
        if (!hasWater) continue;

        // Keep away from other docks
        let tooClose = false;
        for (const bId of village.buildingIds) {
          const b = ctx.buildings.get(bId);
          if (b && b.alive && b.type === 'dock' && distSq2D(tx, tz, b.gx, b.gz) < 36) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        const score = -Math.sqrt(dx * dx + dz * dz) + Math.random() * 1.5;
        if (!bestDock || score > bestDock.score) {
          bestDock = {
            gx: tx,
            gz: tz,
            rotation: Math.atan2(waterDirX, waterDirZ),
            score,
          };
        }
      }
    }
    return bestDock ? { gx: bestDock.gx, gz: bestDock.gz, rotation: bestDock.rotation } : null;
  }

  // General town buildings
  const radius = type === 'tower' ? 11 : type === 'hall' || type === 'castle' ? 6 : 10;
  let bestSpot: { gx: number; gz: number; score: number } | null = null;

  for (let attempt = 0; attempt < 42; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const minR = type === 'tower' ? 4.2 : 1.4;
    const r = minR + Math.random() * Math.max(1, radius - minR);
    const tx = Math.round(cx + Math.cos(angle) * r);
    const tz = Math.round(cz + Math.sin(angle) * r);
    if (!world.inBounds(tx, tz)) continue;

    const idx = world.index(tx, tz);
    if (world.ownerVillageId[idx] !== village.id) continue;
    if (world.buildingId[idx] > 0 || !world.isBuildable(tx, tz)) continue;
    if (world.fire[idx] > 0.05) continue;

    // Check spacing from existing village buildings for charming town streets
    let minSpacingD2 = Infinity;
    let sameTypeClose = false;
    for (const bId of village.buildingIds) {
      const b = ctx.buildings.get(bId);
      if (!b || !b.alive) continue;
      const d2 = distSq2D(tx, tz, b.gx, b.gz);
      if (d2 < minSpacingD2) minSpacingD2 = d2;
      if (type === 'tower' && b.type === 'tower' && d2 < 25) {
        sameTypeClose = true;
      }
    }
    if (sameTypeClose) continue;
    const reqGap2 = type === 'castle' || type === 'hall' ? 4.0 : 2.25;
    if (minSpacingD2 < reqGap2) continue;

    let score = 0;
    const distCenter = Math.sqrt(distSq2D(tx, tz, cx, cz));
    if (type === 'hall' || type === 'castle') {
      score = -distCenter * 1.4;
    } else if (type === 'tower') {
      score = distCenter * 0.9;
    } else if (type === 'farm') {
      // Bonus for adjacent open fertile ground for wheat
      let fertileAdj = 0;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ax = tx + dx;
          const az = tz + dz;
          if (!world.inBounds(ax, az)) continue;
          const aIdx = world.index(ax, az);
          const t = world.tileTypes[aIdx] as TileId;
          if (
            (t === TileId.Grass || t === TileId.Savanna || t === TileId.Enchanted) &&
            world.buildingId[aIdx] <= 0
          ) {
            fertileAdj++;
          }
        }
      }
      score = fertileAdj * 1.5 - Math.abs(distCenter - 4.8);
    } else {
      score = -Math.abs(distCenter - 3.6);
    }

    if (world.props[idx] === PropId.None) score += 1.4;
    else if (world.props[idx] === PropId.Road) score -= 1.8;

    if (!bestSpot || score > bestSpot.score) {
      bestSpot = { gx: tx, gz: tz, score };
    }
  }

  return bestSpot ? { gx: bestSpot.gx, gz: bestSpot.gz } : null;
}

function planVillageConstruction(ctx: SimContext, village: Village): void {
  if (ctx.buildings.size >= MAX_BUILDINGS) return;

  const counts: Record<BuildingType, number> = {
    camp: 0,
    house: 0,
    hall: 0,
    farm: 0,
    barracks: 0,
    tower: 0,
    castle: 0,
    dock: 0,
  };
  let underConstruction = 0;
  let popCap = 4;

  for (const bId of village.buildingIds) {
    const b = ctx.buildings.get(bId);
    if (!b || !b.alive) continue;
    counts[b.type]++;
    if (b.buildProgress < 1) underConstruction++;
    else popCap += BUILDING_CONFIGS[b.type].popCapacity;
  }

  // Allow up to 2 simultaneous construction projects per village (up to 4 for ascended / golden-age / high-growth societies!)
  const kingdom = ctx.kingdoms.get(village.kingdomId);
  const maxConcurrent =
    kingdom &&
    (kingdom.traits.has('golden_age') ||
      kingdom.traits.has('ultra_smart') ||
      kingdom.traits.has('god_ascended') ||
      kingdom.modifiers.growth >= 2.5)
      ? 4
      : 2;
  if (underConstruction >= maxConcurrent) return;

  const canAfford = (type: BuildingType): boolean => {
    const cfg = BUILDING_CONFIGS[type];
    return village.wood >= cfg.woodCost && village.stone >= cfg.stoneCost;
  };

  let desired: BuildingType | null = null;

  const desiredHouses = Math.min(12, Math.max(2, Math.floor(village.population / 4) + 1));
  const desiredFarms = Math.min(3, Math.max(1, Math.floor(village.population / 10)));

  if (counts.camp === 0 && counts.hall === 0) {
    desired = 'camp';
  } else if (counts.farm === 0 && canAfford('farm')) {
    desired = 'farm';
  } else if (counts.house < 2 && canAfford('house')) {
    desired = 'house';
  } else if (counts.hall === 0 && village.population >= 5 && canAfford('hall')) {
    desired = 'hall';
  } else if ((village.population >= popCap - 2 || counts.house < desiredHouses) && counts.house < 12 && canAfford('house')) {
    desired = 'house';
  } else if (counts.farm < desiredFarms && canAfford('farm')) {
    desired = 'farm';
  } else if (counts.barracks === 0 && counts.hall >= 1 && village.population >= 7 && canAfford('barracks')) {
    desired = 'barracks';
  } else if (counts.dock === 0 && village.population >= 6 && canAfford('dock')) {
    const dockSpot = findBuildingSpot(ctx, village, 'dock');
    if (dockSpot) {
      const cfg = BUILDING_CONFIGS.dock;
      village.wood -= cfg.woodCost;
      village.stone -= cfg.stoneCost;
      createBuilding(ctx, village, 'dock', dockSpot.gx, dockSpot.gz, false, dockSpot.rotation);
      return;
    }
  }

  if (!desired) {
    if (
      counts.tower < Math.min(3, Math.floor(village.population / 8)) &&
      counts.hall >= 1 &&
      canAfford('tower')
    ) {
      desired = 'tower';
    } else if (
      counts.castle === 0 &&
      counts.hall >= 1 &&
      village.population >= (village.isCapital ? 12 : 17) &&
      canAfford('castle')
    ) {
      desired = 'castle';
    } else if (
      counts.barracks < 2 &&
      counts.castle >= 1 &&
      village.population >= 18 &&
      canAfford('barracks')
    ) {
      desired = 'barracks';
    }
  }

  if (!desired) return;
  const spot = findBuildingSpot(ctx, village, desired);
  if (!spot) return;

  const cfg = BUILDING_CONFIGS[desired];
  village.wood = Math.max(0, village.wood - cfg.woodCost);
  village.stone = Math.max(0, village.stone - cfg.stoneCost);
  createBuilding(ctx, village, desired, spot.gx, spot.gz, false, spot.rotation);
}

function balanceVillageRoles(ctx: SimContext, village: Village, residents: Unit[]): void {
  const kingdom = ctx.kingdoms.get(village.kingdomId);
  const atWar = kingdom ? isKingdomAtWar(ctx, kingdom) : false;
  const tech = kingdom ? kingdom.techLevel : 1;

  // Ensure village has a leader
  let hasLeader = false;
  if (village.leaderId !== null) {
    const cur = ctx.units.get(village.leaderId);
    if (cur && cur.alive && cur.villageId === village.id) {
      hasLeader = true;
    }
  }
  if (!hasLeader && residents.length > 0) {
    let best: Unit | null = null;
    for (const u of residents) {
      if (u.role === 'king') {
        best = u;
        break;
      }
      if (!best || u.level > best.level) best = u;
    }
    if (best) {
      village.leaderId = best.id;
      if (best.role !== 'king') {
        best.role = 'leader';
        recomputeUnitStats(best, kingdom ?? tech);
      }
    }
  }

  // Check if village has a barracks (allows slightly larger/earlier army)
  let hasBarracks = false;
  for (const bId of village.buildingIds) {
    const b = ctx.buildings.get(bId);
    if (b && b.alive && b.type === 'barracks' && b.buildProgress >= 0.8) {
      hasBarracks = true;
      break;
    }
  }

  const baseMilRatio =
    village.race === 'orc'
      ? 0.36
      : village.race === 'dwarf'
        ? 0.28
        : village.race === 'elf'
          ? 0.28
          : 0.26;
  const isWarlord = Boolean(kingdom?.traits.has('warlords'));
  const isPacifist = Boolean(kingdom?.traits.has('pacifist'));
  const aggMod = kingdom ? kingdom.modifiers.aggression : 1.0;

  let targetMilRatio = baseMilRatio + (atWar ? 0.2 : 0) + (hasBarracks ? 0.06 : 0);
  if (isWarlord) {
    targetMilRatio = Math.max(targetMilRatio + 0.22, 0.7);
  } else if (isPacifist) {
    targetMilRatio = atWar ? 0.28 : 0.14;
  } else if (aggMod !== 1.0) {
    targetMilRatio += (aggMod - 1.0) * 0.14;
  }
  targetMilRatio = clamp(targetMilRatio, 0.08, 0.72);

  const targetMil = Math.max(village.population >= 4 ? (atWar || isWarlord ? 2 : 1) : 0, Math.round(residents.length * targetMilRatio));
  const archerShare =
    village.race === 'elf'
      ? 0.56
      : village.race === 'human'
        ? 0.36
        : village.race === 'dwarf'
          ? 0.28
          : 0.22;

  let currentMil = 0;
  let builders = 0;
  let farmers = 0;
  let woodcutters = 0;
  let miners = 0;

  for (const u of residents) {
    if (u.role === 'soldier' || u.role === 'archer') currentMil++;
    else if (u.role === 'builder') builders++;
    else if (u.role === 'farmer') farmers++;
    else if (u.role === 'woodcutter') woodcutters++;
    else if (u.role === 'miner') miners++;
  }

  for (const u of residents) {
    if (u.role === 'king' || u.role === 'leader') continue;

    // Draft plain villagers (or excess workers during war / warlord society) into military
    if (currentMil < targetMil && (u.role === 'villager' || ((atWar || isWarlord) && u.state !== 'building'))) {
      u.role = Math.random() < archerShare ? 'archer' : 'soldier';
      recomputeUnitStats(u, kingdom ?? tech);
      currentMil++;
      continue;
    }

    if (u.role !== 'villager') continue;

    if (builders < Math.max(1, Math.floor(residents.length * 0.16))) {
      u.role = 'builder';
      builders++;
    } else if (farmers < Math.max(1, Math.floor(residents.length * 0.24))) {
      u.role = 'farmer';
      farmers++;
    } else if (miners < Math.max(1, Math.floor(residents.length * (village.race === 'dwarf' ? 0.32 : 0.18)))) {
      u.role = 'miner';
      miners++;
    } else if (woodcutters < Math.max(1, Math.floor(residents.length * 0.24))) {
      u.role = 'woodcutter';
      woodcutters++;
    }
  }
}

function transferVillageTerritory(
  ctx: SimContext,
  village: Village,
  newKingdomId: number,
): void {
  const world = ctx.world;
  const cx = Math.round(village.centerX);
  const cz = Math.round(village.centerZ);
  const minX = Math.max(0, cx - 20);
  const maxX = Math.min(world.width - 1, cx + 20);
  const minZ = Math.max(0, cz - 20);
  const maxZ = Math.min(world.height - 1, cz + 20);

  let count = 0;
  for (let z = minZ; z <= maxZ; z++) {
    for (let x = minX; x <= maxX; x++) {
      const idx = world.index(x, z);
      if (world.ownerVillageId[idx] === village.id) {
        world.setOwner(x, z, village.id, newKingdomId);
        count++;
      }
    }
  }
  village.tileCount = count;
}

function clearVillageTerritory(ctx: SimContext, village: Village): void {
  const world = ctx.world;
  const cx = Math.round(village.centerX);
  const cz = Math.round(village.centerZ);
  const minX = Math.max(0, cx - 22);
  const maxX = Math.min(world.width - 1, cx + 22);
  const minZ = Math.max(0, cz - 22);
  const maxZ = Math.min(world.height - 1, cz + 22);

  for (let z = minZ; z <= maxZ; z++) {
    for (let x = minX; x <= maxX; x++) {
      const idx = world.index(x, z);
      if (world.ownerVillageId[idx] === village.id) {
        world.setOwner(x, z, 0, 0);
      }
    }
  }
  village.tileCount = 0;
}

function captureVillage(ctx: SimContext, village: Village, attackerKingdomId: number): void {
  const oldKingdom = ctx.kingdoms.get(village.kingdomId);
  const newKingdom = ctx.kingdoms.get(attackerKingdomId);
  if (!newKingdom || !newKingdom.alive) return;

  if (oldKingdom) {
    oldKingdom.villageIds = oldKingdom.villageIds.filter((id) => id !== village.id);
    if (oldKingdom.capitalVillageId === village.id) {
      oldKingdom.capitalVillageId = null;
    }
  }

  village.kingdomId = newKingdom.id;
  village.isCapital = false;
  village.leaderId = null;
  if (!newKingdom.villageIds.includes(village.id)) {
    newKingdom.villageIds.push(village.id);
  }

  transferVillageTerritory(ctx, village, newKingdom.id);

  for (const bId of village.buildingIds) {
    const b = ctx.buildings.get(bId);
    if (b && b.alive) {
      b.kingdomId = newKingdom.id;
    }
  }

  // Assimilate remaining non-king citizens of the captured village
  for (const u of ctx.units.values()) {
    if (!u.alive || u.villageId !== village.id) continue;
    if (u.role === 'king') {
      // Deposed king becomes stateless or joins another village of old kingdom
      u.villageId = 0;
      continue;
    }
    u.kingdomId = newKingdom.id;
    if (u.role === 'soldier' || u.role === 'archer' || u.role === 'leader') {
      u.role = 'villager';
      u.squadId = 0;
      u.isStandardBearer = false;
      recomputeUnitStats(u, newKingdom);
    }
    u.targetUnitId = null;
    u.targetBuildingId = null;
    u.state = 'idle';
  }

  const wp = ctx.world.gridToWorld(village.centerX, village.centerZ);
  ctx.emitVfx({ kind: 'sparkle', wx: wp.x, wy: wp.y + 1.4, wz: wp.z, color: newKingdom.color, count: 16 });
  ctx.emitSound('war');
  ctx.addHistory(
    'war',
    `${village.name} was captured by ${newKingdom.name}!`,
    village.centerX,
    village.centerZ,
    newKingdom.color,
  );
}

export function updateVillages(
  ctx: SimContext,
  state: VillageSystemState,
  dt: number,
): void {
  // 1. Update burning / under-construction buildings every frame
  for (const b of ctx.buildings.values()) {
    if (!b.alive) continue;
    const idx = ctx.world.index(b.gx, b.gz);
    const tileFire = ctx.world.fire[idx];
    const tile = ctx.world.tileTypes[idx] as TileId;

    // Building submerged in water or lava collapses quickly
    if (tile === TileId.DeepWater || (tile === TileId.ShallowWater && b.type !== 'dock')) {
      ctx.damageBuilding(b.id, 40 * dt);
      continue;
    }
    if (tile === TileId.Lava) {
      b.onFire = true;
      ctx.damageBuilding(b.id, 55 * dt);
      continue;
    }

    if (tileFire > 0.15) {
      b.onFire = true;
    } else if (b.onFire && tileFire <= 0.01 && Math.random() < dt * 0.25) {
      b.onFire = false;
    }

    if (b.onFire) {
      ctx.damageBuilding(b.id, 10 * dt);
      if (tileFire < 0.4) {
        ctx.world.setFire(b.gx, b.gz, Math.max(tileFire, 0.5));
      }
    } else if (b.buildProgress < 1) {
      // Baseline construction trickle boosted by intelligence, growth, golden_age & ultra_smart
      const bk = ctx.kingdoms.get(b.kingdomId);
      const buildBoost = bk
        ? clamp(
            (bk.traits.has('ultra_smart') ? 2.2 : 1.0) *
              (bk.traits.has('god_ascended') ? 2.0 : 1.0) *
              (bk.traits.has('golden_age') ? 1.6 : 1.0) *
              Math.sqrt(clamp(bk.modifiers.growth, 0.25, 8.0)) *
              (1 + Math.max(0, bk.techLevel - 1) * 0.04),
            0.4,
            6.5,
          )
        : 1.0;
      b.buildProgress = Math.min(1, b.buildProgress + dt * 0.045 * buildBoost);
      b.hp = Math.min(b.maxHp, b.hp + b.maxHp * dt * 0.045 * buildBoost);
    }
  }

  state.economyTimer -= dt;
  state.buildTimer -= dt;
  state.expandTimer -= dt;
  state.towerTimer -= dt;
  state.captureTimer -= dt;

  // 2. Economy, population counts, role balancing & births (~0.8Hz)
  if (state.economyTimer <= 0) {
    state.economyTimer = 1.25;

    const residentsByVillage = new Map<number, Unit[]>();
    for (const u of ctx.units.values()) {
      if (!u.alive || !u.isCivilized || u.villageId <= 0) continue;
      let list = residentsByVillage.get(u.villageId);
      if (!list) {
        list = [];
        residentsByVillage.set(u.villageId, list);
      }
      list.push(u);
    }

    for (const village of ctx.villages.values()) {
      if (!village.alive) continue;

      // Prune destroyed buildings
      const aliveBIds: number[] = [];
      let farmCount = 0;
      let hasHall = false;
      for (const bId of village.buildingIds) {
        const b = ctx.buildings.get(bId);
        if (!b || !b.alive) continue;
        aliveBIds.push(bId);
        if (b.type === 'farm' && b.buildProgress >= 0.8) {
          farmCount++;
          if (Math.random() < 0.22) plantWheatAroundFarm(ctx, b.gx, b.gz);
        }
        if (b.type === 'hall' || b.type === 'castle') hasHall = true;
      }
      village.buildingIds = aliveBIds;

      const residents = residentsByVillage.get(village.id) ?? [];
      village.population = residents.length;
      let soldierCount = 0;
      for (const u of residents) {
        if (u.role === 'soldier' || u.role === 'archer' || u.role === 'king' || u.role === 'leader') {
          soldierCount++;
        }
      }
      village.soldiers = soldierCount;

      // Village completely wiped out -> abandon territory
      if (village.population === 0 && village.buildingIds.length === 0) {
        village.alive = false;
        clearVillageTerritory(ctx, village);
        state.captureProgress.delete(village.id);
        continue;
      }

      if (village.population === 0) continue;

      // Resource production & upkeep (amplified by golden_age, hyper_fertile, pacifist & growth slider!)
      const k = ctx.kingdoms.get(village.kingdomId);
      const dwarfMult = village.race === 'dwarf' ? 1.4 : 1.0;
      const elfMult = village.race === 'elf' ? 1.2 : 1.0;
      const growthMod = k ? clamp(k.modifiers.growth, 0.25, 8.0) : 1.0;
      const goldenAge = Boolean(k?.traits.has('golden_age'));
      const hyperFertile = Boolean(k?.traits.has('hyper_fertile'));
      const pacifist = Boolean(k?.traits.has('pacifist'));
      const resCap = goldenAge ? 999 : 350;

      const foodProduced =
        (1.6 + farmCount * 3.4 + residents.length * 0.22) *
        elfMult *
        (pacifist ? 1.4 : 1.0) *
        (0.6 + growthMod * 0.4);
      const foodConsumed = residents.length * 0.14;
      village.food = clamp(
        village.food + foodProduced - foodConsumed + (goldenAge ? 24 : 0),
        0,
        resCap,
      );
      village.wood = Math.min(
        resCap,
        village.wood + (1.1 + residents.length * 0.14) * elfMult * (0.6 + growthMod * 0.4) + (goldenAge ? 26 : 0),
      );
      village.stone = Math.min(
        resCap,
        village.stone + (0.65 + residents.length * 0.09) * dwarfMult * (0.6 + growthMod * 0.4) + (goldenAge ? 20 : 0),
      );
      village.gold = Math.min(
        goldenAge ? 999 : 500,
        village.gold + (0.25 + (hasHall ? 0.5 : 0) + residents.length * 0.05) * dwarfMult + (goldenAge ? 25 : 0),
      );
      if (goldenAge) {
        village.ore = Math.min(500, village.ore + 6);
      }

      // Pacifist utopian aura passively heals nearby village citizens!
      if (pacifist) {
        for (let i = 0; i < residents.length; i++) {
          const r = residents[i];
          if (r.alive && r.hp < r.maxHp) {
            r.hp = Math.min(r.maxHp, r.hp + r.maxHp * 0.055);
          }
        }
      }

      // Role balancing
      balanceVillageRoles(ctx, village, residents);

      // Population growth / births (boosted by hyper_fertile & growth slider!)
      const popCap = getVillagePopCapacity(ctx, village);
      const softCap = Math.min(
        130,
        Math.round(46 * (hyperFertile ? 2.1 : 1.0) * Math.max(1, 0.7 + growthMod * 0.3)),
      );
      const birthRateMult = (hyperFertile ? 3.5 : 1.0) * growthMod;
      const maxBirthsThisTick = birthRateMult >= 4.0 ? 3 : birthRateMult >= 2.0 ? 2 : 1;

      for (let bAttempt = 0; bAttempt < maxBirthsThisTick; bAttempt++) {
        if (
          village.food < 14 ||
          village.population >= popCap ||
          village.population >= softCap ||
          ctx.units.size >= MAX_UNITS - 20
        ) {
          break;
        }
        const baseBirthChance = village.population < 8 ? 0.65 : village.population < 20 ? 0.42 : 0.24;
        const birthChance = Math.min(0.95, baseBirthChance * birthRateMult);
        if (Math.random() < birthChance) {
          village.food -= 10;
          const angle = Math.random() * Math.PI * 2;
          const dist = 0.8 + Math.random() * 2.2;
          const sx = village.centerX + Math.cos(angle) * dist;
          const sz = village.centerZ + Math.sin(angle) * dist;
          const child = ctx.spawnUnit(village.race, sx, sz, village.kingdomId, village.id);
          if (child) {
            village.population++;
          }
        }
      }
    }
  }

  // 3. Construction planning (~every 2.2s)
  if (state.buildTimer <= 0) {
    state.buildTimer = 2.2;
    for (const village of ctx.villages.values()) {
      if (!village.alive || village.population === 0) continue;
      planVillageConstruction(ctx, village);
    }
  }

  // 4. Organic Territory Expansion (~every 2.8s)
  if (state.expandTimer <= 0) {
    state.expandTimer = 2.8;
    for (const village of ctx.villages.values()) {
      if (!village.alive || village.population === 0) continue;
      expandTerritory(ctx, village, village.population >= 10 ? 5 : 3);
    }
  }

  // 5. Watchtower & Castle Defensive Volley (~every 1.4s)
  if (state.towerTimer <= 0) {
    state.towerTimer = 1.4;
    for (const b of ctx.buildings.values()) {
      if (!b.alive || b.buildProgress < 0.9 || b.onFire) continue;
      if (b.type !== 'tower' && b.type !== 'castle') continue;

      const bk = ctx.kingdoms.get(b.kingdomId);
      const rangeBoost = bk && (bk.traits.has('ultra_smart') || bk.modifiers.intelligence >= 3) ? 1.35 : 1.0;
      const range = (b.type === 'castle' ? 13.5 : 10.5) * rangeBoost;
      const target = ctx.spatial.findNearest(b.gx, b.gz, range, (u) => {
        return ctx.isHostileToKingdom(u, b.kingdomId);
      });
      if (!target) continue;

      const dist = Math.sqrt(distSq2D(b.gx, b.gz, target.x, target.z));
      const startY = ctx.world.getSurfaceY(b.gx, b.gz) + (b.type === 'castle' ? 2.8 : 2.3);
      const dmgMult = bk ? clamp(bk.modifiers.strength, 0.5, 4.0) : 1.0;
      ctx.spawnProjectile({
        kind: 'arrow',
        sx: b.gx,
        sy: startY,
        sz: b.gz,
        tx: target.x,
        ty: target.y + 0.45,
        tz: target.z,
        color: bk?.traits.has('pyro_forged') ? '#ff6b1a' : '#fde68a',
        sourceKingdomId: b.kingdomId,
        damage: (b.type === 'castle' ? 26 : 18) * dmgMult,
        radius: 1.4,
        duration: Math.max(0.22, Math.min(0.85, dist / 14)),
        arcHeight: Math.max(0.8, Math.min(2.6, dist * 0.18)),
      });
      ctx.emitSound('arrow');
    }
  }

  // 6. Village Capture Check (~every 0.6s)
  if (state.captureTimer <= 0) {
    state.captureTimer = 0.6;
    const nearbyBuf: Unit[] = [];

    for (const village of ctx.villages.values()) {
      if (!village.alive) continue;
      const defKingdom = ctx.kingdoms.get(village.kingdomId);
      if (!defKingdom || !defKingdom.alive) continue;

      ctx.spatial.queryRadius(village.centerX, village.centerZ, 8.5, nearbyBuf);

      let defenders = 0;
      const attackersByKingdom = new Map<number, number>();

      for (let i = 0; i < nearbyBuf.length; i++) {
        const u = nearbyBuf[i];
        if (!u.alive || !u.isCivilized) continue;
        if (u.kingdomId === village.kingdomId) {
          if (
            u.role === 'soldier' ||
            u.role === 'archer' ||
            u.role === 'king' ||
            u.role === 'leader' ||
            u.kind === 'orc'
          ) {
            defenders++;
          }
        } else if (u.kingdomId > 0 && defKingdom.relations[u.kingdomId] === 'war') {
          attackersByKingdom.set(u.kingdomId, (attackersByKingdom.get(u.kingdomId) ?? 0) + 1);
        }
      }

      let topAttackerId = 0;
      let topAttackerCount = 0;
      for (const [kId, cnt] of attackersByKingdom.entries()) {
        if (cnt > topAttackerCount) {
          topAttackerCount = cnt;
          topAttackerId = kId;
        }
      }

      const canCapture =
        topAttackerId > 0 &&
        ((defenders === 0 && topAttackerCount >= 2) || (village.population === 0 && topAttackerCount >= 1));

      if (canCapture) {
        const prev = state.captureProgress.get(village.id);
        const progress =
          prev && prev.attackerKingdomId === topAttackerId
            ? prev.progress + 0.22 * Math.min(2.2, topAttackerCount * 0.5)
            : 0.22;
        if (progress >= 1.0) {
          state.captureProgress.delete(village.id);
          captureVillage(ctx, village, topAttackerId);
        } else {
          state.captureProgress.set(village.id, { attackerKingdomId: topAttackerId, progress });
        }
      } else {
        const prev = state.captureProgress.get(village.id);
        if (prev) {
          prev.progress -= 0.2;
          if (prev.progress <= 0) state.captureProgress.delete(village.id);
        }
      }
    }
  }
}
