import {
  BuildingType,
  CreatureKind,
  KingdomModifiers,
  KingdomPresetDef,
  KingdomTraitDef,
  KingdomTraitId,
  PowerCategory,
  PowerDefinition,
  PowerId,
  RaceId,
  TileId,
  UnitTrait,
  WorldPreset,
} from './types';

export const CHUNK_SIZE = 16;
export const WATER_LEVEL = 4.0;
export const MAX_ELEVATION = 16.0;
export const ELEVATION_STEP_Y = 0.78;
export const BASE_SKIRT_Y = -3.2;
export const MAX_UNITS = 750;
export const MAX_BUILDINGS = 450;

export function elevationToWorldY(elevation: number): number {
  const quantized = Math.round(elevation * 2) / 2;
  return quantized * ELEVATION_STEP_Y;
}

export function waterWorldY(): number {
  return WATER_LEVEL * ELEVATION_STEP_Y - 0.08;
}

export interface TileStyle {
  name: string;
  topColor: number;
  sideColor: number;
  walkable: boolean;
  buildable: boolean;
  water: boolean;
  flammable: boolean;
  emissive?: number;
}

export const TILE_STYLES: Record<TileId, TileStyle> = {
  [TileId.DeepWater]: {
    name: 'Deep Ocean',
    topColor: 0x164e7a,
    sideColor: 0x0f3759,
    walkable: false,
    buildable: false,
    water: true,
    flammable: false,
  },
  [TileId.ShallowWater]: {
    name: 'Shallow Sea',
    topColor: 0x2a88b5,
    sideColor: 0x1c658a,
    walkable: false,
    buildable: false,
    water: true,
    flammable: false,
  },
  [TileId.Sand]: {
    name: 'Beach Sand',
    topColor: 0xead498,
    sideColor: 0xcab072,
    walkable: true,
    buildable: true,
    water: false,
    flammable: false,
  },
  [TileId.Grass]: {
    name: 'Grassland',
    topColor: 0x67b84c,
    sideColor: 0x7c5c3e,
    walkable: true,
    buildable: true,
    water: false,
    flammable: true,
  },
  [TileId.Forest]: {
    name: 'Woodland',
    topColor: 0x45923d,
    sideColor: 0x6b4f35,
    walkable: true,
    buildable: true,
    water: false,
    flammable: true,
  },
  [TileId.Enchanted]: {
    name: 'Enchanted Glade',
    topColor: 0x3ed5a8,
    sideColor: 0x4c7a7c,
    walkable: true,
    buildable: true,
    water: false,
    flammable: false,
  },
  [TileId.Savanna]: {
    name: 'Savanna',
    topColor: 0xb9b84a,
    sideColor: 0x8a6d3f,
    walkable: true,
    buildable: true,
    water: false,
    flammable: true,
  },
  [TileId.Swamp]: {
    name: 'Swamp',
    topColor: 0x4e6d47,
    sideColor: 0x474534,
    walkable: true,
    buildable: false,
    water: false,
    flammable: true,
  },
  [TileId.Snow]: {
    name: 'Snowfield',
    topColor: 0xeaf4fa,
    sideColor: 0x9aaec2,
    walkable: true,
    buildable: true,
    water: false,
    flammable: false,
  },
  [TileId.Ice]: {
    name: 'Frozen Sea',
    topColor: 0x9ed8f0,
    sideColor: 0x6ba8c7,
    walkable: true,
    buildable: false,
    water: false,
    flammable: false,
  },
  [TileId.Hills]: {
    name: 'Stone Hills',
    topColor: 0x8d9299,
    sideColor: 0x6a6e75,
    walkable: true,
    buildable: true,
    water: false,
    flammable: false,
  },
  [TileId.Mountain]: {
    name: 'High Mountain',
    topColor: 0x6a6f78,
    sideColor: 0x4d5159,
    walkable: false,
    buildable: false,
    water: false,
    flammable: false,
  },
  [TileId.SnowPeak]: {
    name: 'Snowy Peak',
    topColor: 0xf4f8fc,
    sideColor: 0x717884,
    walkable: false,
    buildable: false,
    water: false,
    flammable: false,
  },
  [TileId.Lava]: {
    name: 'Molten Lava',
    topColor: 0xff5a1f,
    sideColor: 0x8f220d,
    walkable: false,
    buildable: false,
    water: false,
    flammable: false,
    emissive: 0xff4400,
  },
  [TileId.Ash]: {
    name: 'Scorched Ash',
    topColor: 0x3b383a,
    sideColor: 0x262426,
    walkable: true,
    buildable: false,
    water: false,
    flammable: false,
  },
};

export interface RaceConfig {
  id: RaceId;
  label: string;
  plural: string;
  baseHp: number;
  baseAttack: number;
  baseDefense: number;
  baseSpeed: number;
  maxAge: number;
  aggression: number;
  skinColor: number;
  accentColor: number;
  roofColor: number;
  wallColor: number;
  preferredBiomes: TileId[];
  palette: string[];
}

export const RACES: Record<RaceId, RaceConfig> = {
  human: {
    id: 'human',
    label: 'Human',
    plural: 'Humans',
    baseHp: 100,
    baseAttack: 14,
    baseDefense: 5,
    baseSpeed: 2.3,
    maxAge: 75,
    aggression: 0.45,
    skinColor: 0xf0c29e,
    accentColor: 0x3b82f6,
    roofColor: 0xb93b32,
    wallColor: 0xe6dcc8,
    preferredBiomes: [TileId.Grass, TileId.Savanna, TileId.Sand],
    palette: ['#3b82f6', '#2563eb', '#0ea5e9', '#6366f1', '#ec4899'],
  },
  elf: {
    id: 'elf',
    label: 'Elf',
    plural: 'Elves',
    baseHp: 90,
    baseAttack: 16,
    baseDefense: 4,
    baseSpeed: 2.85,
    maxAge: 180,
    aggression: 0.3,
    skinColor: 0xf7dfc4,
    accentColor: 0x10b981,
    roofColor: 0x2d8a68,
    wallColor: 0xf1ebd9,
    preferredBiomes: [TileId.Forest, TileId.Enchanted, TileId.Grass],
    palette: ['#10b981', '#14b8a6', '#22c55e', '#84cc16', '#06b6d4'],
  },
  orc: {
    id: 'orc',
    label: 'Orc',
    plural: 'Orcs',
    baseHp: 145,
    baseAttack: 22,
    baseDefense: 6,
    baseSpeed: 2.15,
    maxAge: 58,
    aggression: 0.85,
    skinColor: 0x699b44,
    accentColor: 0xef4444,
    roofColor: 0x6e3a28,
    wallColor: 0x7f6c5a,
    preferredBiomes: [TileId.Savanna, TileId.Grass, TileId.Swamp, TileId.Hills],
    palette: ['#ef4444', '#dc2626', '#f97316', '#b91c1c', '#e11d48'],
  },
  dwarf: {
    id: 'dwarf',
    label: 'Dwarf',
    plural: 'Dwarves',
    baseHp: 130,
    baseAttack: 18,
    baseDefense: 10,
    baseSpeed: 1.9,
    maxAge: 135,
    aggression: 0.4,
    skinColor: 0xe8b594,
    accentColor: 0xf59e0b,
    roofColor: 0x4b5563,
    wallColor: 0xb6bcc4,
    preferredBiomes: [TileId.Hills, TileId.Snow, TileId.Grass],
    palette: ['#f59e0b', '#d97706', '#eab308', '#a855f7', '#fb923c'],
  },
};

export interface CreatureStats {
  label: string;
  baseHp: number;
  baseAttack: number;
  baseDefense: number;
  baseSpeed: number;
  maxAge: number;
  hostile: boolean;
  flying?: boolean;
  scale: number;
  bodyColor: number;
}

export const CREATURE_STATS: Record<Exclude<CreatureKind, RaceId>, CreatureStats> = {
  sheep: {
    label: 'Sheep',
    baseHp: 40,
    baseAttack: 2,
    baseDefense: 1,
    baseSpeed: 1.6,
    maxAge: 28,
    hostile: false,
    scale: 0.72,
    bodyColor: 0xf5f5f2,
  },
  wolf: {
    label: 'Wolf',
    baseHp: 85,
    baseAttack: 16,
    baseDefense: 3,
    baseSpeed: 3.1,
    maxAge: 24,
    hostile: true,
    scale: 0.85,
    bodyColor: 0x6b7280,
  },
  dragon: {
    label: 'Dragon',
    baseHp: 850,
    baseAttack: 52,
    baseDefense: 18,
    baseSpeed: 4.6,
    maxAge: 999,
    hostile: true,
    flying: true,
    scale: 2.35,
    bodyColor: 0xc2251d,
  },
  zombie: {
    label: 'Zombie',
    baseHp: 95,
    baseAttack: 15,
    baseDefense: 2,
    baseSpeed: 1.55,
    maxAge: 120,
    hostile: true,
    scale: 0.96,
    bodyColor: 0x5c8046,
  },
  skeleton: {
    label: 'Skeleton',
    baseHp: 75,
    baseAttack: 14,
    baseDefense: 2,
    baseSpeed: 2.0,
    maxAge: 140,
    hostile: true,
    scale: 0.94,
    bodyColor: 0xe5e2d5,
  },
  demon: {
    label: 'Demon',
    baseHp: 210,
    baseAttack: 30,
    baseDefense: 9,
    baseSpeed: 2.5,
    maxAge: 200,
    hostile: true,
    scale: 1.22,
    bodyColor: 0x991b1b,
  },
};

export interface BuildingConfig {
  type: BuildingType;
  label: string;
  maxHp: number;
  woodCost: number;
  stoneCost: number;
  popCapacity: number;
}

export const BUILDING_CONFIGS: Record<BuildingType, BuildingConfig> = {
  camp: { type: 'camp', label: 'Campfire', maxHp: 120, woodCost: 0, stoneCost: 0, popCapacity: 4 },
  house: { type: 'house', label: 'House', maxHp: 180, woodCost: 14, stoneCost: 4, popCapacity: 5 },
  hall: { type: 'hall', label: 'Town Hall', maxHp: 420, woodCost: 30, stoneCost: 18, popCapacity: 8 },
  farm: { type: 'farm', label: 'Wheat Farm', maxHp: 90, woodCost: 8, stoneCost: 0, popCapacity: 1 },
  barracks: { type: 'barracks', label: 'Barracks', maxHp: 320, woodCost: 24, stoneCost: 16, popCapacity: 6 },
  tower: { type: 'tower', label: 'Watchtower', maxHp: 280, woodCost: 16, stoneCost: 18, popCapacity: 2 },
  castle: { type: 'castle', label: 'Citadel', maxHp: 700, woodCost: 55, stoneCost: 45, popCapacity: 14 },
  dock: { type: 'dock', label: 'Harbor Dock', maxHp: 200, woodCost: 20, stoneCost: 6, popCapacity: 2 },
};

export const POWER_CATEGORIES: { id: PowerCategory; label: string; color: string }[] = [
  { id: 'world', label: 'World', color: '#22c55e' },
  { id: 'civs', label: 'Civs', color: '#3b82f6' },
  { id: 'nature', label: 'Nature', color: '#06b6d4' },
  { id: 'destroy', label: 'Destroy', color: '#ef4444' },
  { id: 'kingdoms', label: 'Powers', color: '#f59e0b' },
];

export const POWERS: PowerDefinition[] = [
  // World
  { id: 'raise', name: 'Raise Land', category: 'world', description: 'Lift terrain upward into hills and peaks', hotkey: '1', continuous: true, usesBrush: true, accentColor: '#84cc16' },
  { id: 'lower', name: 'Lower Land', category: 'world', description: 'Carve valleys and ocean basins', hotkey: '2', continuous: true, usesBrush: true, accentColor: '#0ea5e9' },
  { id: 'flatten', name: 'Flatten', category: 'world', description: 'Level terrain to the center tile height', continuous: true, usesBrush: true, accentColor: '#a3a3a3' },
  { id: 'vortex', name: 'Vortex', category: 'world', description: 'Swirl and roughen natural coastlines', continuous: true, usesBrush: true, accentColor: '#a855f7' },
  { id: 'soil', name: 'Grass Soil', category: 'world', description: 'Paint fertile green grassland', continuous: true, usesBrush: true, accentColor: '#4ade80' },
  { id: 'sand', name: 'Beach Sand', category: 'world', description: 'Paint golden beaches and dunes', continuous: true, usesBrush: true, accentColor: '#facc15' },
  { id: 'forest', name: 'Forest Seeds', category: 'world', description: 'Grow lush 3D trees and woodland', hotkey: '3', continuous: true, usesBrush: true, accentColor: '#16a34a' },
  { id: 'enchanted', name: 'Enchanted', category: 'world', description: 'Spread glowing mystical teal biome', continuous: true, usesBrush: true, accentColor: '#2dd4bf' },
  { id: 'snow', name: 'Snow Biome', category: 'world', description: 'Blanket terrain in alpine snow', continuous: true, usesBrush: true, accentColor: '#e0f2fe' },
  { id: 'lava', name: 'Volcanic Lava', category: 'world', description: 'Pour molten magma that scorches all', continuous: true, usesBrush: true, accentColor: '#f97316' },

  // Civs & Creatures
  { id: 'spawn_human', name: 'Human', category: 'civs', description: 'Spawn balanced medieval settlers', hotkey: '4', continuous: false, usesBrush: true, accentColor: '#3b82f6' },
  { id: 'spawn_elf', name: 'Elf', category: 'civs', description: 'Spawn agile forest archers & builders', hotkey: '5', continuous: false, usesBrush: true, accentColor: '#10b981' },
  { id: 'spawn_orc', name: 'Orc', category: 'civs', description: 'Spawn fierce tribal raiders', hotkey: '6', continuous: false, usesBrush: true, accentColor: '#ef4444' },
  { id: 'spawn_dwarf', name: 'Dwarf', category: 'civs', description: 'Spawn armored mountain smiths', hotkey: '7', continuous: false, usesBrush: true, accentColor: '#f59e0b' },
  { id: 'spawn_sheep', name: 'Sheep', category: 'civs', description: 'Spawn peaceful grazing livestock', continuous: false, usesBrush: true, accentColor: '#f8fafc' },
  { id: 'spawn_wolf', name: 'Wolf', category: 'civs', description: 'Spawn wild hunting pack wolves', continuous: false, usesBrush: true, accentColor: '#94a3b8' },
  { id: 'spawn_dragon', name: 'Dragon', category: 'civs', description: 'Summon a flying fire-breathing dragon!', continuous: false, usesBrush: false, accentColor: '#dc2626' },
  { id: 'spawn_zombie', name: 'Zombie', category: 'civs', description: 'Unleash infectious undead', continuous: false, usesBrush: true, accentColor: '#65a30d' },

  // Nature & Weather
  { id: 'rain', name: 'Rain Cloud', category: 'nature', description: 'Summon a 3D rain cloud that heals & puts out fire', continuous: false, usesBrush: false, accentColor: '#38bdf8' },
  { id: 'fire', name: 'Wildfire', category: 'nature', description: 'Ignite spreading flames across forests & towns', continuous: true, usesBrush: true, accentColor: '#fb923c' },
  { id: 'lightning', name: 'Lightning', category: 'nature', description: 'Strike the earth with a thunderous 3D bolt', hotkey: '8', continuous: false, usesBrush: false, accentColor: '#fde047' },
  { id: 'tornado', name: 'Tornado', category: 'nature', description: 'Spawn a roaring funnel tearing terrain & tossing units', continuous: false, usesBrush: false, accentColor: '#cbd5e1' },
  { id: 'earthquake', name: 'Earthquake', category: 'nature', description: 'Crack a jagged tectonic fault across the map', continuous: false, usesBrush: false, accentColor: '#a16207' },
  { id: 'freeze', name: 'Blizzard', category: 'nature', description: 'Freeze oceans to ice and frostbite terrain', continuous: true, usesBrush: true, accentColor: '#7dd3fc' },

  // Destruction
  { id: 'bomb', name: 'TNT Bomb', category: 'destroy', description: 'Drop an explosive charge blasting a crater', continuous: false, usesBrush: false, accentColor: '#f43f5e' },
  { id: 'meteor', name: 'Meteor', category: 'destroy', description: 'Call down a blazing 3D asteroid from the heavens', hotkey: '9', continuous: false, usesBrush: false, accentColor: '#ea580c' },
  { id: 'nuke', name: 'Tsar Bomba', category: 'destroy', description: 'Thermonuclear blast with towering 3D mushroom cloud', hotkey: '0', continuous: false, usesBrush: false, accentColor: '#dc2626' },
  { id: 'acid', name: 'Plague Acid', category: 'destroy', description: 'Corrode terrain and infect nearby life', continuous: true, usesBrush: true, accentColor: '#a3e635' },
  { id: 'eraser', name: 'Life Eraser', category: 'destroy', description: 'Vaporize creatures & ruins within brush', continuous: true, usesBrush: true, accentColor: '#c084fc' },

  // Kingdoms & God Hand
  { id: 'inspect', name: 'Inspect', category: 'kingdoms', description: 'Click any unit, village, or kingdom to inspect & follow', hotkey: 'I', continuous: false, usesBrush: false, accentColor: '#38bdf8' },
  { id: 'magnet', name: 'Magnet', category: 'kingdoms', description: 'Hold to lift units into a floating orb & drop them anywhere', hotkey: 'M', continuous: true, usesBrush: true, accentColor: '#ec4899' },
  { id: 'blessing', name: 'Blessing', category: 'kingdoms', description: 'Heal & empower units into glowing golden heroes', continuous: true, usesBrush: true, accentColor: '#facc15' },
  { id: 'madness', name: 'Madness', category: 'kingdoms', description: 'Drive units berserk to fight friend and foe alike', continuous: true, usesBrush: true, accentColor: '#c026d3' },
  { id: 'spite', name: 'Spite (War)', category: 'kingdoms', description: 'Click a kingdom to ignite war with its neighbors', continuous: false, usesBrush: false, accentColor: '#ef4444' },
  { id: 'friendship', name: 'Peace Dove', category: 'kingdoms', description: 'Click a kingdom to broker immediate peace', continuous: false, usesBrush: false, accentColor: '#34d399' },
];

export const POWER_MAP: Record<PowerId, PowerDefinition> = Object.fromEntries(
  POWERS.map((p) => [p.id, p]),
) as Record<PowerId, PowerDefinition>;

export const WORLD_PRESETS: { id: WorldPreset; name: string; description: string }[] = [
  { id: 'continents', name: 'Continents', description: 'Two sweeping landmasses with bays, peaks & forests' },
  { id: 'archipelago', name: 'Archipelago', description: 'Clustered sunlit islands separated by turquoise straits' },
  { id: 'twin_realms', name: 'Twin Realms', description: 'Symmetric rival islands joined by a central land bridge' },
  { id: 'ring_atoll', name: 'Ring Atoll', description: 'Circular volcanic caldera cradling an inland sea' },
  { id: 'sandbox', name: 'Flat Sandbox', description: 'Broad lush plateau ready for custom god-sculpting' },
];

export const BRUSH_SIZES = [1, 3, 6, 10] as const;

export const SPEED_OPTIONS = [1, 2, 5, 10] as const;

export const DEFAULT_KINGDOM_MODIFIERS: Readonly<KingdomModifiers> = {
  intelligence: 1.0,
  speed: 1.0,
  strength: 1.0,
  vitality: 1.0,
  size: 1.0,
  growth: 1.0,
  aggression: 1.0,
};

export function createDefaultKingdomModifiers(): KingdomModifiers {
  return { ...DEFAULT_KINGDOM_MODIFIERS };
}

export const KINGDOM_TRAITS: KingdomTraitDef[] = [
  {
    id: 'ultra_smart',
    name: 'Ultra Smart',
    shortName: 'Ultra Smart',
    description: '3.5× tech speed, unlocks Ascended Tech up to Lv 50, rapid city building & +40% archer range',
    color: '#38bdf8',
    icon: '🧠',
  },
  {
    id: 'ultra_fast',
    name: 'Ultra Fast',
    shortName: 'Ultra Fast',
    description: '2.4× movement speed, 2.2× strike/fire rate, lightning-quick armies with cyan speed trails',
    color: '#22d3ee',
    icon: '⚡',
  },
  {
    id: 'titan_strength',
    name: 'Titanic Strength',
    shortName: 'Titanic',
    description: '3.0× attack damage, 2.5× max HP, devastating knockback blows against armies & castles',
    color: '#f97316',
    icon: '💪',
  },
  {
    id: 'giants',
    name: 'Race of Giants',
    shortName: 'Giants',
    description: 'Towering 1.65× 3D stature, +120% HP & +60% attack — looms over normal soldiers in Street View',
    color: '#a855f7',
    icon: '🗿',
  },
  {
    id: 'immortal',
    name: 'Immortal Bloodline',
    shortName: 'Immortal',
    description: 'Never dies of old age, rapid HP regeneration, immune to plague & radiation',
    color: '#facc15',
    icon: '∞',
  },
  {
    id: 'hyper_fertile',
    name: 'Hyper-Fertile',
    shortName: 'Hyper-Fertile',
    description: '3.5× birth rate & huge housing capacity — rapidly swarms the world with megacities',
    color: '#4ade80',
    icon: '🌱',
  },
  {
    id: 'pyro_forged',
    name: 'Flame-Forged',
    shortName: 'Flame-Forged',
    description: 'Fireproof warriors wielding blazing blades that ignite enemies & enemy towns on hit',
    color: '#ef4444',
    icon: '🔥',
  },
  {
    id: 'golden_age',
    name: 'Infinite Wealth',
    shortName: 'Infinite Wealth',
    description: 'Overflowing timber, stone, food & gold — towns explode into castles, barracks & towers',
    color: '#eab308',
    icon: '👑',
  },
  {
    id: 'warlords',
    name: 'Born Warlords',
    shortName: 'Warlords',
    description: '70% military draft, giant 20-warrior regiments, rapid veteran XP & relentless conquest',
    color: '#dc2626',
    icon: '⚔️',
  },
  {
    id: 'arcane_shields',
    name: 'Arcane Aegis',
    shortName: 'Arcane Aegis',
    description: '+25 armor defense & glowing arcane barrier rings that shrug off arrows & dragon fire',
    color: '#818cf8',
    icon: '🛡️',
  },
  {
    id: 'pacifist',
    name: 'Utopian Harmony',
    shortName: 'Pacifist',
    description: 'Peaceful golden utopia that avoids starting wars, heals allies & farms abundantly',
    color: '#34d399',
    icon: '🕊️',
  },
  {
    id: 'god_ascended',
    name: 'God-Ascended',
    shortName: 'God-Ascended',
    description: 'Divine golden aura, 4× HP, 3.5× ATK, 2× speed, 4× tech, heroic 1.35× stature & fire/plague immunity',
    color: '#fde047',
    icon: '✨',
  },
];

export const KINGDOM_TRAIT_MAP: Record<KingdomTraitId, KingdomTraitDef> = Object.fromEntries(
  KINGDOM_TRAITS.map((t) => [t.id, t]),
) as Record<KingdomTraitId, KingdomTraitDef>;

export const KINGDOM_PRESETS: KingdomPresetDef[] = [
  {
    id: 'god_society',
    name: 'God-Like Society',
    description: 'Radiant golden demigods — Ultra Smart, Ultra Fast, Immortal, Arcane Aegis & towering power',
    color: '#fde047',
    traits: ['god_ascended', 'ultra_smart', 'ultra_fast', 'immortal', 'arcane_shields', 'golden_age'],
    modifiers: { intelligence: 5.0, speed: 2.5, strength: 4.5, vitality: 5.0, size: 1.45, growth: 3.5, aggression: 1.2 },
  },
  {
    id: 'titans',
    name: 'Colossal Titans',
    description: '2.2× towering armored giants smashing whole armies with earth-shaking blows',
    color: '#a855f7',
    traits: ['giants', 'titan_strength', 'immortal', 'warlords'],
    modifiers: { intelligence: 1.2, speed: 1.1, strength: 6.0, vitality: 6.5, size: 2.2, growth: 1.5, aggression: 2.0 },
  },
  {
    id: 'speedsters',
    name: 'Hyper-Speed Swarm',
    description: 'Blindingly fast blitz legions with cyan speed trails and explosive population growth',
    color: '#22d3ee',
    traits: ['ultra_fast', 'hyper_fertile', 'warlords'],
    modifiers: { intelligence: 1.8, speed: 4.0, strength: 1.6, vitality: 1.4, size: 0.92, growth: 5.5, aggression: 2.2 },
  },
  {
    id: 'scholars',
    name: 'Ascended Scholars',
    description: '8× Intelligence utopian technocrats racing to Ascended Tech Lv 30+ gleaming citadels',
    color: '#38bdf8',
    traits: ['ultra_smart', 'golden_age', 'arcane_shields', 'pacifist', 'immortal'],
    modifiers: { intelligence: 8.0, speed: 1.5, strength: 2.0, vitality: 3.0, size: 1.1, growth: 3.0, aggression: 0.2 },
  },
  {
    id: 'inferno_warlords',
    name: 'Inferno Warlords',
    description: 'Fireproof berserkers wielding flaming weapons that scorch kingdoms to ash',
    color: '#ef4444',
    traits: ['pyro_forged', 'warlords', 'titan_strength', 'ultra_fast'],
    modifiers: { intelligence: 1.2, speed: 2.2, strength: 4.5, vitality: 3.5, size: 1.35, growth: 2.5, aggression: 3.0 },
  },
  {
    id: 'reset',
    name: 'Mortal Reset',
    description: 'Remove all divine traits and reset every slider back to 1.0× mortal baseline',
    color: '#94a3b8',
    traits: [],
    modifiers: { ...DEFAULT_KINGDOM_MODIFIERS },
  },
];

export const KINGDOM_COLOR_SWATCHES: string[] = [
  '#3b82f6',
  '#06b6d4',
  '#10b981',
  '#84cc16',
  '#eab308',
  '#f97316',
  '#ef4444',
  '#ec4899',
  '#a855f7',
  '#f8fafc',
];

export const EDITABLE_UNIT_TRAITS: { id: UnitTrait; label: string; color: string }[] = [
  { id: 'blessed', label: 'Blessed', color: '#facc15' },
  { id: 'giant', label: 'Giant', color: '#a855f7' },
  { id: 'fast', label: 'Ultra Fast', color: '#22d3ee' },
  { id: 'strong', label: 'Strong', color: '#f97316' },
  { id: 'tough', label: 'Tough', color: '#94a3b8' },
  { id: 'wise', label: 'Ultra Smart', color: '#38bdf8' },
  { id: 'immortal', label: 'Immortal', color: '#fde047' },
  { id: 'pyromaniac', label: 'Pyromaniac', color: '#ef4444' },
  { id: 'veteran', label: 'Veteran', color: '#10b981' },
  { id: 'madness', label: 'Madness', color: '#d946ef' },
];

