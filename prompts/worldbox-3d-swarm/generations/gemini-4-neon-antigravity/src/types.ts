export const enum TileId {
  DeepWater = 0,
  ShallowWater = 1,
  Sand = 2,
  Grass = 3,
  Forest = 4,
  Enchanted = 5,
  Savanna = 6,
  Swamp = 7,
  Snow = 8,
  Ice = 9,
  Hills = 10,
  Mountain = 11,
  SnowPeak = 12,
  Lava = 13,
  Ash = 14,
}

export const enum PropId {
  None = 0,
  TreeOak = 1,
  TreePine = 2,
  TreePalm = 3,
  TreeEnchanted = 4,
  Rock = 5,
  OreIron = 6,
  OreGold = 7,
  Bush = 8,
  Wheat = 9,
  Ruins = 10,
  Road = 11,
}

export type RaceId = 'human' | 'elf' | 'orc' | 'dwarf';
export type CreatureKind = RaceId | 'sheep' | 'wolf' | 'dragon' | 'zombie' | 'skeleton' | 'demon';

export type UnitRole =
  | 'villager'
  | 'builder'
  | 'farmer'
  | 'miner'
  | 'woodcutter'
  | 'soldier'
  | 'archer'
  | 'king'
  | 'leader'
  | 'wildlife'
  | 'monster';

export type UnitTrait =
  | 'blessed'
  | 'giant'
  | 'fast'
  | 'strong'
  | 'tough'
  | 'pyromaniac'
  | 'madness'
  | 'infected'
  | 'veteran'
  | 'wise'
  | 'immortal'
  | 'burning';

export type UnitState =
  | 'idle'
  | 'wandering'
  | 'gathering'
  | 'building'
  | 'farming'
  | 'marching'
  | 'fighting'
  | 'fleeing'
  | 'flying'
  | 'grabbed';

export type BuildingType = 'camp' | 'house' | 'hall' | 'farm' | 'barracks' | 'tower' | 'castle' | 'dock';

export type DiplomacyRelation = 'peace' | 'alliance' | 'war';

export type KingdomTraitId =
  | 'ultra_smart'
  | 'ultra_fast'
  | 'titan_strength'
  | 'giants'
  | 'immortal'
  | 'hyper_fertile'
  | 'pyro_forged'
  | 'golden_age'
  | 'warlords'
  | 'arcane_shields'
  | 'pacifist'
  | 'god_ascended';

export interface KingdomModifiers {
  intelligence: number; // 0.25 .. 10
  speed: number;        // 0.25 .. 5
  strength: number;     // 0.25 .. 10
  vitality: number;     // 0.25 .. 10
  size: number;         // 0.6  .. 2.5
  growth: number;       // 0.25 .. 8
  aggression: number;   // 0.0  .. 3
}

export interface KingdomTraitDef {
  id: KingdomTraitId;
  name: string;
  shortName: string;
  description: string;
  color: string;
  icon: string;
}

export interface KingdomPresetDef {
  id: string;
  name: string;
  description: string;
  color: string;
  traits: KingdomTraitId[];
  modifiers: Partial<KingdomModifiers>;
}

export type PowerCategory = 'world' | 'civs' | 'nature' | 'destroy' | 'kingdoms';

export type PowerId =
  | 'raise'
  | 'lower'
  | 'flatten'
  | 'vortex'
  | 'soil'
  | 'sand'
  | 'forest'
  | 'enchanted'
  | 'snow'
  | 'lava'
  | 'spawn_human'
  | 'spawn_elf'
  | 'spawn_orc'
  | 'spawn_dwarf'
  | 'spawn_sheep'
  | 'spawn_wolf'
  | 'spawn_dragon'
  | 'spawn_zombie'
  | 'rain'
  | 'fire'
  | 'lightning'
  | 'tornado'
  | 'earthquake'
  | 'freeze'
  | 'bomb'
  | 'meteor'
  | 'nuke'
  | 'acid'
  | 'eraser'
  | 'inspect'
  | 'blessing'
  | 'madness'
  | 'spite'
  | 'friendship'
  | 'magnet';

export type BrushShape = 'circle' | 'square' | 'scatter';

export interface BrushConfig {
  size: number;
  shape: BrushShape;
}

export type WorldPreset = 'archipelago' | 'continents' | 'ring_atoll' | 'twin_realms' | 'sandbox';
export type WorldSizeOption = 64 | 96 | 128;

export interface WorldGenOptions {
  preset: WorldPreset;
  size: WorldSizeOption;
  seed: number;
  autoPopulate: boolean;
  name?: string;
}

export type TimeOfDayMode = 'cycle' | 'day' | 'sunset' | 'night';

export type WorldAge =
  | 'Age of Hope'
  | 'Age of Sun'
  | 'Age of Wonders'
  | 'Age of Tears'
  | 'Age of Chaos'
  | 'Age of Ice';

export interface IWorldGrid {
  readonly width: number;
  readonly height: number;
  readonly chunkSize: number;
  readonly tileTypes: Uint8Array;
  readonly elevation: Float32Array;
  readonly moisture: Float32Array;
  readonly temperature: Float32Array;
  readonly props: Uint8Array;
  readonly propHealth: Uint8Array;
  readonly ownerVillageId: Int32Array;
  readonly ownerKingdomId: Int32Array;
  readonly buildingId: Int32Array;
  readonly fire: Float32Array;
  readonly radiation: Float32Array;
  readonly dirtyChunks: Set<number>;
  propsDirty: boolean;
  bordersDirty: boolean;

  inBounds(gx: number, gz: number): boolean;
  index(gx: number, gz: number): number;
  gridToWorld(gx: number, gz: number): { x: number; y: number; z: number };
  worldToGrid(wx: number, wz: number): { gx: number; gz: number };
  getSurfaceY(gx: number, gz: number): number;
  getInterpolatedY(gx: number, gz: number): number;
  isWater(gx: number, gz: number): boolean;
  isWalkable(gx: number, gz: number): boolean;
  isBuildable(gx: number, gz: number): boolean;
  setTile(gx: number, gz: number, type: TileId, elevation?: number): void;
  modifyElevation(gx: number, gz: number, delta: number): void;
  setProp(gx: number, gz: number, prop: PropId, health?: number): void;
  setOwner(gx: number, gz: number, villageId: number, kingdomId: number): void;
  setBuilding(gx: number, gz: number, bId: number): void;
  setFire(gx: number, gz: number, intensity: number): void;
  setRadiation(gx: number, gz: number, intensity: number): void;
  markDirty(gx: number, gz: number): void;
  markAllDirty(): void;
  getChunkCoords(chunkIdx: number): { cx: number; cz: number };
  getChunkCountX(): number;
  getChunkCountZ(): number;
}

export interface Unit {
  id: number;
  name: string;
  kind: CreatureKind;
  isCivilized: boolean;
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  vy: number;
  facing: number;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  speed: number;
  level: number;
  xp: number;
  kills: number;
  age: number;
  maxAge: number;
  hunger: number;
  role: UnitRole;
  state: UnitState;
  traits: Set<UnitTrait>;
  kingdomId: number;
  villageId: number;
  targetX: number | null;
  targetZ: number | null;
  targetUnitId: number | null;
  targetBuildingId: number | null;
  attackCooldown: number;
  actionTimer: number;
  animPhase: number;
  hitFlash: number;
  swingTimer?: number;
  isStandardBearer?: boolean;
  squadId?: number;
  scale: number;
  carryingWood: number;
  carryingStone: number;
  carryingFood: number;
  alive: boolean;
}

export interface Building {
  id: number;
  type: BuildingType;
  race: RaceId;
  gx: number;
  gz: number;
  level: number;
  villageId: number;
  kingdomId: number;
  hp: number;
  maxHp: number;
  buildProgress: number;
  onFire: boolean;
  rotation: number;
  alive: boolean;
}

export interface Village {
  id: number;
  name: string;
  race: RaceId;
  kingdomId: number;
  isCapital: boolean;
  centerX: number;
  centerZ: number;
  leaderId: number | null;
  wood: number;
  stone: number;
  food: number;
  gold: number;
  ore: number;
  population: number;
  soldiers: number;
  tileCount: number;
  buildingIds: number[];
  foundedYear: number;
  alive: boolean;
}

export interface Kingdom {
  id: number;
  name: string;
  motto: string;
  race: RaceId;
  color: string;
  secondaryColor: string;
  bannerIcon: number;
  kingId: number | null;
  capitalVillageId: number | null;
  villageIds: number[];
  population: number;
  armySize: number;
  territoryTiles: number;
  techLevel: number;
  foundedYear: number;
  totalKills: number;
  relations: Record<number, DiplomacyRelation>;
  traits: Set<KingdomTraitId>;
  modifiers: KingdomModifiers;
  alive: boolean;
}

export interface ActiveWeather {
  id: number;
  kind: 'rain_cloud' | 'tornado';
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  ttl: number;
  maxTtl: number;
}

export interface ActiveProjectile {
  id: number;
  kind: 'arrow' | 'fireball' | 'meteor' | 'bomb' | 'nuke';
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  tx: number;
  ty: number;
  tz: number;
  color: string;
  sourceUnitId?: number;
  sourceKingdomId?: number;
  damage: number;
  radius: number;
  progress: number;
  duration: number;
  arcHeight: number;
  alive: boolean;
}

export type VfxEvent =
  | { kind: 'explosion'; wx: number; wy: number; wz: number; radius: number; color?: string; isNuke?: boolean }
  | { kind: 'lightning'; wx: number; wy: number; wz: number }
  | { kind: 'sparkle'; wx: number; wy: number; wz: number; color: string; count?: number }
  | { kind: 'hit'; wx: number; wy: number; wz: number; color: string }
  | { kind: 'splash'; wx: number; wy: number; wz: number; count?: number }
  | { kind: 'fire_burst'; wx: number; wy: number; wz: number; radius: number }
  | { kind: 'earthquake'; wx: number; wy: number; wz: number; radius: number }
  | { kind: 'smoke'; wx: number; wy: number; wz: number; count?: number }
  | { kind: 'clash'; wx: number; wy: number; wz: number; color?: string }
  | { kind: 'slash'; wx: number; wy: number; wz: number; facing: number; color: string }
  | { kind: 'dust'; wx: number; wy: number; wz: number; count?: number }
  | { kind: 'wood_chips'; wx: number; wy: number; wz: number }
  | { kind: 'fallen'; wx: number; wy: number; wz: number; color: string }
  | { kind: 'speed_trail'; wx: number; wy: number; wz: number; color?: string }
  | { kind: 'camera_shake'; intensity: number; duration: number };

export type SoundEvent =
  | 'sculpt'
  | 'water'
  | 'spawn'
  | 'thunder'
  | 'explosion'
  | 'nuke'
  | 'meteor'
  | 'fire'
  | 'rain'
  | 'bless'
  | 'war'
  | 'kingdom'
  | 'sword'
  | 'arrow'
  | 'click'
  | 'magnet'
  | 'earthquake';

export interface HistoryEvent {
  id: number;
  year: number;
  category: 'kingdom' | 'war' | 'peace' | 'disaster' | 'hero' | 'world';
  text: string;
  gx?: number;
  gz?: number;
  color?: string;
}

export type SelectionTarget =
  | { kind: 'unit'; id: number }
  | { kind: 'village'; id: number }
  | { kind: 'kingdom'; id: number }
  | null;

export interface RenderSettings {
  showBorders: boolean;
  showLabels: boolean;
  showShadows: boolean;
  timeMode: TimeOfDayMode;
  timeOfDay: number;
}

export interface PowerDefinition {
  id: PowerId;
  name: string;
  category: PowerCategory;
  description: string;
  hotkey?: string;
  continuous: boolean;
  usesBrush: boolean;
  accentColor: string;
}

export interface EngineStats {
  worldName: string;
  year: number;
  month: number;
  age: WorldAge;
  paused: boolean;
  speed: number;
  totalPopulation: number;
  totalBuildings: number;
  totalKingdoms: number;
  activeWars: number;
  activeFires: number;
  fps: number;
  unitCountsByRace: Record<RaceId, number>;
  monsterCount: number;
  wildlifeCount: number;
}

export interface ISimulation {
  year: number;
  month: number;
  age: WorldAge;
  units: Map<number, Unit>;
  buildings: Map<number, Building>;
  villages: Map<number, Village>;
  kingdoms: Map<number, Kingdom>;
  history: HistoryEvent[];
  projectiles: ActiveProjectile[];

  reset(world: IWorldGrid, worldName?: string): void;
  update(dt: number): void;
  spawnUnit(kind: CreatureKind, gx: number, gz: number, kingdomId?: number, villageId?: number): Unit | null;
  damageUnit(unitId: number, amount: number, attackerId?: number): void;
  killUnit(unitId: number, killerId?: number): void;
  damageBuilding(buildingId: number, amount: number): void;
  destroyBuilding(buildingId: number): void;
  declareWar(kingdomA: number, kingdomB: number, reason?: string): boolean;
  makePeace(kingdomA: number, kingdomB: number, reason?: string): boolean;
  setRelation(kingdomA: number, kingdomB: number, relation: DiplomacyRelation): void;
  addHistory(category: HistoryEvent['category'], text: string, gx?: number, gz?: number, color?: string): void;
  getUnitsInRadius(gx: number, gz: number, radius: number): Unit[];
  getBuildingsInRadius(gx: number, gz: number, radius: number): Building[];
  getNearestUnit(gx: number, gz: number, maxDist: number): Unit | null;
  getBuildingAt(gx: number, gz: number): Building | null;
  getKingdomAt(gx: number, gz: number): Kingdom | null;
  getVillageAt(gx: number, gz: number): Village | null;
  seedStartingCivilizations(count?: number): void;
  findActiveBattle?(): { gx: number; gz: number; intensity: number } | null;
  sparkEpicWar?(): { gx: number; gz: number; kingdomA: number; kingdomB: number } | null;
  toggleKingdomTrait?(kingdomId: number, trait: KingdomTraitId): void;
  updateKingdomModifiers?(kingdomId: number, partial: Partial<KingdomModifiers>): void;
  applyKingdomPreset?(kingdomId: number, presetId: string): void;
  customizeKingdomIdentity?(kingdomId: number, name?: string, color?: string): void;
  boostKingdom?(kingdomId: number, action: 'citizens' | 'tech' | 'heal' | 'champion'): void;
  toggleUnitTrait?(unitId: number, trait: UnitTrait): void;
  getStats(worldName: string, paused: boolean, speed: number, fps: number): EngineStats;
}

export interface EngineController {
  getWorld(): IWorldGrid;
  getSim(): ISimulation;
  getStats(): EngineStats;
  getActivePower(): PowerId;
  setActivePower(power: PowerId): void;
  getBrush(): BrushConfig;
  setBrushSize(size: number): void;
  setBrushShape(shape: BrushShape): void;
  isPaused(): boolean;
  setPaused(paused: boolean): void;
  togglePause(): void;
  getSpeed(): number;
  setSpeed(speed: number): void;
  getSelection(): SelectionTarget;
  setSelection(target: SelectionTarget): void;
  getFollowedUnitId(): number | null;
  followUnit(unitId: number | null): void;
  focusOn(gx: number, gz: number, zoom?: number): void;
  focusBattle(): boolean;
  enterStreetView(): void;
  sparkEpicWar(): void;
  resetCamera(): void;
  getRenderSettings(): RenderSettings;
  updateRenderSettings(partial: Partial<RenderSettings>): void;
  isMuted(): boolean;
  toggleMute(): void;
  generateWorld(options: WorldGenOptions): void;
  triggerWar(kA: number, kB: number): void;
  triggerPeace(kA: number, kB: number): void;
  smiteUnit(unitId: number): void;
  blessUnit(unitId: number): void;
  toggleUnitTrait(unitId: number, trait: UnitTrait): void;
  toggleKingdomTrait(kingdomId: number, trait: KingdomTraitId): void;
  updateKingdomModifiers(kingdomId: number, partial: Partial<KingdomModifiers>): void;
  applyKingdomPreset(kingdomId: number, presetId: string): void;
  customizeKingdomIdentity(kingdomId: number, name?: string, color?: string): void;
  boostKingdom(kingdomId: number, action: 'citizens' | 'tech' | 'heal' | 'champion'): void;
}
