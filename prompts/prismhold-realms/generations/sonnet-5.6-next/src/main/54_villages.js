// ---------------------------------------------------------------------------------------------
// THE HEARTHFOLK. Villagers with ten professions and a full day: they wake at dawn, work at
// their own stations, meet at the hearth at midday, wander the roads, walk home at dusk and
// sleep in their own beds. Plus levelled amber trades, reputation, Hearthguards and raids.
// ---------------------------------------------------------------------------------------------
const PROFS = ['farmer', 'smith', 'mason', 'fisher', 'weaver', 'carpenter', 'shepherd', 'cartographer', 'scribe', 'herbalist'];
const PROF_STYLE = {
  farmer: { coat: '#6b8a3a', apron: '#e8dcb4', wrap: '#c8a038', label: 'Farmer' },
  smith: { coat: '#3a3a44', apron: '#4a3222', wrap: '#8a3a22', label: 'Smith' },
  mason: { coat: '#8a8a90', apron: '#c8c0a8', wrap: '#5a6a7a', label: 'Mason' },
  fisher: { coat: '#2a5a7a', apron: '#e0e8f0', wrap: '#e0b028', label: 'Fisher' },
  weaver: { coat: '#8a3a6a', apron: '#f0e0c8', wrap: '#2a8a8a', label: 'Weaver' },
  carpenter: { coat: '#8a5a2a', apron: '#d8c090', wrap: '#4a6a3a', label: 'Carpenter' },
  shepherd: { coat: '#d8d0b8', apron: '#7a5a3a', wrap: '#a83a2a', label: 'Shepherd' },
  cartographer: { coat: '#3a4a7a', apron: '#e8dcc0', wrap: '#c85a2a', label: 'Cartographer' },
  scribe: { coat: '#2a2a4a', apron: '#e0e0f0', wrap: '#8a2a3a', label: 'Scribe' },
  herbalist: { coat: '#3a6a4a', apron: '#d8e8c0', wrap: '#a85aa8', label: 'Herbalist' },
  child: { coat: '#d85a3a', apron: '#e8dcb4', wrap: '#3a8ac8', label: 'Child' },
};
const SKINS = ['#f0c8a0', '#e0a878', '#c88a58', '#a86a3c', '#7a4a2a', '#5a3420'];
const HAIRS = ['#1c1410', '#3a2414', '#6a3c1c', '#a8682c', '#d8b068', '#a8a098', '#c8421c'];
const FIRST = ['Ansel', 'Bryn', 'Calla', 'Dov', 'Edda', 'Fenn', 'Gwyn', 'Hale', 'Isolde', 'Joss', 'Kade', 'Lisbet', 'Marlo', 'Neve', 'Orrin', 'Pell', 'Quen', 'Rue', 'Sable', 'Tamsin', 'Ula', 'Vance', 'Wynn', 'Yara', 'Zeb', 'Alder', 'Briar', 'Cato', 'Dara', 'Emric', 'Flora', 'Garrick', 'Hana', 'Ivo', 'Juno', 'Kestra', 'Lorne', 'Mira', 'Nico', 'Odalys'];

const HAT_FOR = { farmer: 'hatFarmer', smith: 'hatSmith', mason: 'hatMason', fisher: 'hatFisher', weaver: 'hatWeaver', carpenter: 'hatCarpenter', shepherd: 'hatShepherd', cartographer: 'hatCartographer', scribe: 'hatScribe', herbalist: 'hatHerbalist', child: 'hatChild' };
const TOOL_FOR = { farmer: 'toolHoe', smith: 'toolHammer', mason: 'toolChisel', fisher: 'toolRod', weaver: 'toolShuttle', carpenter: 'toolSaw', shepherd: 'toolCrook', cartographer: 'toolScroll', scribe: 'toolQuill', herbalist: 'toolBasket', child: null };

// original silhouette: a long belted coat, a draped hearth-shawl, small round head, an ember brooch
RIGS.hearthfolk = biped({
  skin: ['#e0a878', '#c88a58', PAT.skin], hair: ['#3a2414', '#6a3c1c', PAT.fur], coat: ['#6b8a3a', '#3f5a22', PAT.cloth], apron: ['#e8dcb4', '#c8b88c', PAT.cloth], wrap: ['#c8a038', '#8a6a20', PAT.cloth],
  belt: ['#4a3222', '#2c1c10', PAT.cloth], boot: ['#4a3020', '#2a1a10', PAT.cloth], pants: ['#4a4038', '#2c2620', PAT.cloth], brooch: ['#ffb830', '#ff7a10', PAT.glow, BF.emissive], mouth: ['#a8504a', '#a8504a', 0],
  straw: ['#d8bc58', '#a88c30', PAT.wicker], leather: ['#6a4220', '#3a2410', PAT.cloth], metal: ['#8a929c', '#4a525c', PAT.plate, BF.metal], capA: ['#8a8a90', '#5a5a60', PAT.cloth], yellow: ['#e8c030', '#a88a18', PAT.cloth],
  scarf: ['#8a3a6a', '#5a2444', PAT.cloth], woodH: ['#8a5a2a', '#5a3a18', PAT.wood], woolH: ['#f0ece0', '#c8c0b0', PAT.wool], beret: ['#c83a2a', '#8a2418', PAT.cloth], ink: ['#2a2a4a', '#14142a', PAT.cloth], leafH: ['#4a8a2a', '#7ab038', PAT.moss],
  tool: ['#6a4a28', '#3a2810', PAT.wood], paper: ['#f0e8d0', '#c8b88c', PAT.skin],
}, [
  ['torso', null, [0, 0.98, 0], [
    [0, 0.12, 0, 0.44, 0.58, 0.26, 'coat'], [0, -0.34, 0, 0.5, 0.4, 0.3, 'coat'], [0, -0.12, 0.145, 0.34, 0.62, 0.025, 'apron'],
    [0, 0.37, 0, 0.58, 0.13, 0.34, 'wrap'], [-0.2, 0.14, 0.16, 0.12, 0.44, 0.03, 'wrap'], [0.15, 0.33, 0.176, 0.07, 0.07, 0.02, 'brooch'],
    [0, -0.1, 0, 0.46, 0.06, 0.28, 'belt'], [-0.29, -0.14, 0.02, 0.1, 0.24, 0.2, 'belt'], [0, 0.04, -0.15, 0.4, 0.5, 0.04, 'wrap']]],
  ['head', 'torso', [0, 0.46, 0.01], [
    [0, 0.17, 0, 0.34, 0.34, 0.32, 'skin'], [0, 0.34, -0.02, 0.37, 0.09, 0.35, 'hair'], [0, 0.17, -0.15, 0.37, 0.3, 0.07, 'hair'], [-0.18, 0.2, -0.04, 0.05, 0.22, 0.28, 'hair'], [0.18, 0.2, -0.04, 0.05, 0.22, 0.28, 'hair'],
    [-0.08, 0.2, 0.165, 0.06, 0.05, 0.012, 'eye'], [0.08, 0.2, 0.165, 0.06, 0.05, 0.012, 'eye'], [-0.08, 0.255, 0.168, 0.08, 0.02, 0.012, 'hair'], [0.08, 0.255, 0.168, 0.08, 0.02, 0.012, 'hair'],
    [0, 0.145, 0.18, 0.05, 0.07, 0.04, 'skin'], [0, 0.07, 0.166, 0.1, 0.02, 0.01, 'mouth']]],
  ['hatFarmer', 'head', [0, 0, 0], [[0, 0.38, 0, 0.66, 0.03, 0.66, 'straw'], [0, 0.43, 0, 0.32, 0.1, 0.32, 'straw']]],
  ['hatSmith', 'head', [0, 0, 0], [[0, 0.37, 0, 0.38, 0.08, 0.36, 'leather'], [0, 0.32, 0.17, 0.32, 0.07, 0.04, 'metal'], [-0.1, 0.32, 0.2, 0.09, 0.07, 0.02, 'metal'], [0.1, 0.32, 0.2, 0.09, 0.07, 0.02, 'metal']]],
  ['hatMason', 'head', [0, 0, 0], [[0, 0.37, 0, 0.38, 0.07, 0.38, 'capA'], [0, 0.35, 0.22, 0.3, 0.03, 0.12, 'capA']]],
  ['hatFisher', 'head', [0, 0, 0], [[0, 0.43, 0, 0.34, 0.1, 0.34, 'yellow'], [0, 0.37, 0, 0.56, 0.03, 0.56, 'yellow']]],
  ['hatWeaver', 'head', [0, 0, 0], [[0, 0.37, 0, 0.39, 0.1, 0.37, 'scarf'], [0, 0.27, -0.2, 0.12, 0.16, 0.08, 'scarf'], [0.1, 0.21, -0.22, 0.07, 0.12, 0.06, 'scarf']]],
  ['hatCarpenter', 'head', [0, 0, 0], [[0, 0.37, 0, 0.38, 0.08, 0.37, 'woodH'], [0.2, 0.22, 0.02, 0.025, 0.12, 0.025, 'tool']]],
  ['hatShepherd', 'head', [0, 0, 0], [[0, 0.41, 0, 0.4, 0.14, 0.38, 'woolH'], [-0.2, 0.24, 0.02, 0.05, 0.16, 0.2, 'woolH'], [0.2, 0.24, 0.02, 0.05, 0.16, 0.2, 'woolH']]],
  ['hatCartographer', 'head', [0, 0, 0], [[0, 0.39, 0, 0.44, 0.07, 0.4, 'beret'], [0.12, 0.45, 0, 0.14, 0.05, 0.14, 'beret'], [0.12, 0.49, 0, 0.03, 0.05, 0.03, 'beret']]],
  ['hatScribe', 'head', [0, 0, 0], [[0, 0.39, 0, 0.36, 0.06, 0.36, 'ink'], [0, 0.43, 0, 0.26, 0.05, 0.26, 'ink'], [0.2, 0.3, 0.12, 0.02, 0.14, 0.02, 'brooch']]],
  ['hatHerbalist', 'head', [0, 0, 0], [[0, 0.36, 0.18, 0.1, 0.06, 0.04, 'leafH'], [-0.16, 0.36, 0.1, 0.04, 0.1, 0.1, 'leafH'], [0.16, 0.36, 0.1, 0.04, 0.1, 0.1, 'leafH'], [0, 0.38, -0.18, 0.12, 0.08, 0.04, 'leafH'], [-0.1, 0.4, 0.14, 0.08, 0.1, 0.03, 'leafH'], [0.1, 0.4, 0.14, 0.08, 0.1, 0.03, 'leafH']]],
  ['hatChild', 'head', [0, 0, 0], [[0, 0.37, 0, 0.38, 0.09, 0.36, 'beret'], [0, 0.46, 0, 0.1, 0.1, 0.1, 'brooch']]],
  ['armL', 'torso', [0.31, 0.38, 0], [[0.02, -0.22, 0, 0.14, 0.46, 0.17, 'coat'], [0.02, -0.5, 0.01, 0.11, 0.12, 0.12, 'skin']]],
  ['armR', 'torso', [-0.31, 0.38, 0], [[-0.02, -0.22, 0, 0.14, 0.46, 0.17, 'coat'], [-0.02, -0.5, 0.01, 0.11, 0.12, 0.12, 'skin']]],
  ['toolHoe', 'armR', [-0.02, -0.52, 0.06], [[0, 0, 0.24, 0.04, 0.04, 0.62, 'tool'], [0, 0, 0.55, 0.18, 0.025, 0.07, 'metal']]],
  ['toolHammer', 'armR', [-0.02, -0.52, 0.06], [[0, 0, 0.1, 0.04, 0.04, 0.3, 'tool'], [0, 0, 0.27, 0.16, 0.1, 0.1, 'metal']]],
  ['toolChisel', 'armR', [-0.02, -0.52, 0.06], [[0, 0, 0.1, 0.03, 0.03, 0.24, 'metal'], [0, 0.0, 0.0, 0.05, 0.05, 0.1, 'tool']]],
  ['toolRod', 'armR', [-0.02, -0.52, 0.06], [[0, 0, 0.4, 0.025, 0.025, 0.9, 'tool'], [0, 0.0, 0.88, 0.01, 0.01, 0.08, 'paper']]],
  ['toolShuttle', 'armR', [-0.02, -0.52, 0.06], [[0, 0, 0.08, 0.05, 0.04, 0.22, 'woodH'], [0, 0, 0.0, 0.02, 0.06, 0.04, 'wrap']]],
  ['toolSaw', 'armR', [-0.02, -0.52, 0.06], [[0, 0, 0.22, 0.02, 0.13, 0.5, 'metal'], [0, 0.0, 0.0, 0.05, 0.05, 0.1, 'tool']]],
  ['toolCrook', 'armR', [-0.02, -0.52, 0.06], [[0, 0.1, 0.0, 0.04, 0.9, 0.04, 'tool'], [0, 0.56, 0.06, 0.04, 0.04, 0.16, 'tool'], [0, 0.5, 0.14, 0.04, 0.12, 0.04, 'tool']]],
  ['toolScroll', 'armR', [-0.02, -0.52, 0.06], [[0, 0, 0.1, 0.07, 0.07, 0.3, 'paper'], [0, 0, 0.1, 0.09, 0.02, 0.32, 'beret']]],
  ['toolQuill', 'armR', [-0.02, -0.52, 0.06], [[0, 0.04, 0.1, 0.02, 0.02, 0.28, 'paper'], [0, 0.04, 0.26, 0.02, 0.06, 0.1, 'ink']]],
  ['toolBasket', 'armR', [-0.02, -0.52, 0.06], [[0, -0.02, 0.1, 0.22, 0.12, 0.2, 'straw'], [0, 0.07, 0.1, 0.18, 0.04, 0.16, 'leafH']]],
  ['legL', null, [0.1, 0.6, 0], [[0, -0.27, 0, 0.17, 0.54, 0.19, 'pants'], [0, -0.52, 0.03, 0.19, 0.15, 0.25, 'boot']]],
  ['legR', null, [-0.1, 0.6, 0], [[0, -0.27, 0, 0.17, 0.54, 0.19, 'pants'], [0, -0.52, 0.03, 0.19, 0.15, 0.25, 'boot']]],
]);

// the Hearthguard: a clay body over a wicker frame with an ember at its heart
RIGS.hearthguard = biped({
  wicker: ['#b8903c', '#7a5a22', PAT.wicker], clay: ['#b2623a', '#7a3e22', PAT.block], core: ['#ffb02a', '#ff6a10', PAT.glow, BF.emissive], dark: ['#3a2418', '#1c1008', PAT.cloth],
  glaze: ['#d88a4a', '#a04a22', PAT.plate],
}, [
  ['torso', null, [0, 1.34, 0], [[0, 0.1, 0, 0.84, 0.9, 0.5, 'wicker'], [0, 0.14, 0.26, 0.62, 0.52, 0.06, 'clay'], [0, 0.16, 0.3, 0.2, 0.2, 0.04, 'core'], [-0.5, 0.5, 0, 0.3, 0.3, 0.42, 'clay'], [0.5, 0.5, 0, 0.3, 0.3, 0.42, 'clay'], [0, -0.38, 0, 0.7, 0.18, 0.46, 'clay'], [0, 0.1, -0.27, 0.6, 0.7, 0.06, 'glaze']]],
  ['head', 'torso', [0, 0.6, 0.02], [[0, 0.24, 0, 0.5, 0.5, 0.46, 'clay'], [-0.12, 0.28, 0.236, 0.14, 0.06, 0.02, 'core'], [0.12, 0.28, 0.236, 0.14, 0.06, 0.02, 'core'], [0, 0.56, 0, 0.38, 0.12, 0.34, 'wicker'], [0, 0.66, 0, 0.2, 0.1, 0.2, 'wicker'], [0, 0.12, 0.236, 0.2, 0.04, 0.02, 'dark']]],
  ['armL', 'torso', [0.64, 0.5, 0], [[0.04, -0.4, 0, 0.26, 0.8, 0.26, 'wicker'], [0.04, -0.92, 0.02, 0.38, 0.34, 0.38, 'clay']]],
  ['armR', 'torso', [-0.64, 0.5, 0], [[-0.04, -0.4, 0, 0.26, 0.8, 0.26, 'wicker'], [-0.04, -0.92, 0.02, 0.38, 0.34, 0.38, 'clay']]],
  ['legL', null, [0.23, 0.96, 0], [[0, -0.46, 0, 0.34, 0.92, 0.36, 'clay']]],
  ['legR', null, [-0.23, 0.96, 0], [[0, -0.46, 0, 0.34, 0.92, 0.36, 'clay']]],
]);

// ---- trades: amber is the coin; every profession sells a ladder of five levels ------------------
const TRADES = {
  farmer: [[['grain', 20], ['amber', 1]], [['carrot', 22], ['amber', 1]], [['potato', 26], ['amber', 1]], [['amber', 1], ['bread', 4]], [['beet', 15], ['amber', 1]], [['amber', 1], ['apple', 4]], [['amber', 3], ['pumpkin_pie', 2]], [['amber', 2], ['honey_bottle', 1]], [['amber', 2], ['berry_jam', 2]], [['amber', 8], ['golden_carrot', 3]]],
  smith: [[['coal', 15], ['amber', 1]], [['amber', 5], ['iron_pickaxe', 1]], [['iron_ingot', 4], ['amber', 1]], [['amber', 4], ['iron_axe', 1]], [['amber', 7], ['iron_chestplate', 1]], [['amber', 3], ['shield', 1]], [['amber', 9], ['iron_sword', 1]], [['amber', 5], ['iron_helmet', 1]], [['amber', 6], ['iron_leggings', 1]], [['amber', 14], ['embersteel_pickaxe', 1], ['ember_crystal', 2]]],
  mason: [[['clay_ball', 10], ['amber', 1]], [['amber', 1], ['stone_bricks', 8]], [['quartz', 4], ['amber', 1]], [['amber', 1], ['cut_sandstone', 6]], [['amber', 2], ['chiseled_stone', 4]], [['amber', 1], ['roof_tiles', 6]], [['amber', 2], ['slate_tiles', 6]], [['amber', 3], ['quartz_block', 4]], [['amber', 5], ['prismite_shard', 1]], [['amber', 6], ['tide_bricks', 8]]],
  fisher: [[['raw_fish', 10], ['amber', 1]], [['amber', 1], ['cooked_fish', 4]], [['ink_sac', 5], ['amber', 1]], [['amber', 3], ['fishing_rod', 1]], [['shell', 6], ['amber', 1]], [['amber', 6], ['potion_water_breathing', 1]], [['amber', 4], ['compass', 1]], [['amber', 2], ['water_bucket', 1]], [['amber', 5], ['oak_boat', 1]], [['kelp_fiber', 12], ['amber', 2]]],
  weaver: [[['string', 15], ['amber', 1]], [['white_wool', 8], ['amber', 1]], [['amber', 2], ['red_wool', 4]], [['amber', 2], ['blue_wool', 4]], [['amber', 3], ['leather_chestplate', 1]], [['amber', 2], ['leather_boots', 1]], [['amber', 4], ['bed', 1]], [['amber', 5], ['saddle', 1]], [['amber', 3], ['yellow_wool', 6]], [['amber', 7], ['lead', 3], ['string', 8]]],
  carpenter: [[['oak_log', 12], ['amber', 1]], [['amber', 1], ['oak_planks', 8]], [['amber', 2], ['ladder', 8]], [['amber', 3], ['chest', 2]], [['amber', 2], ['oak_door', 3]], [['amber', 4], ['oak_boat', 1]], [['amber', 5], ['bookshelf', 2]], [['stick', 32], ['amber', 1]], [['amber', 2], ['crafting_table', 2]], [['amber', 6], ['sparker', 1]]],
  shepherd: [[['white_wool', 10], ['amber', 1]], [['amber', 3], ['shears', 1]], [['raw_mutton', 10], ['amber', 1]], [['amber', 2], ['lead', 2]], [['amber', 5], ['saddle', 1]], [['leather', 8], ['amber', 1]], [['amber', 3], ['cooked_mutton', 8]], [['amber', 2], ['hay_bale', 3]], [['amber', 4], ['bow', 1]], [['amber', 6], ['crossbow', 1]]],
  cartographer: [[['paper', 24], ['amber', 1]], [['amber', 1], ['blank_map', 1]], [['amber', 4], ['compass', 1]], [['amber', 3], ['clock', 1]], [['amber', 5], ['filled_map', 1]], [['amber', 2], ['paper', 12]], [['amber', 6], ['spyglass', 1]], [['amber', 8], ['filled_map', 1], ['compass', 1]], [['amber', 10], ['archive_compass', 1]], [['amber', 4], ['glass_bottle', 6]]],
  scribe: [[['ink_sac', 4], ['amber', 1]], [['amber', 3], ['paper', 8]], [['amber', 2], ['book', 1]], [['amber', 3], ['writable_book', 1]], [['book', 4], ['amber', 2]], [['amber', 5], ['bookshelf', 1]], [['amber', 4], ['lantern', 3]], [['amber', 6], ['tonic_base', 3]], [['feather', 12], ['amber', 1]], [['amber', 9], ['filled_map', 1], ['book', 2]]],
  herbalist: [[['berries', 12], ['amber', 1]], [['amber', 3], ['potion_healing', 1]], [['glow_berries', 8], ['amber', 1]], [['amber', 3], ['potion_speed', 1]], [['spore_sac', 6], ['amber', 1]], [['amber', 4], ['potion_night_vision', 1]], [['amber', 5], ['potion_leaping', 1]], [['amber', 6], ['potion_slow_falling', 1]], [['amber', 7], ['potion_fire_resistance', 1]], [['amber', 8], ['potion_strength', 1]]],
};
// two offers per level, level 5 gets whatever is left
const LEVEL_NAMES = ['Novice', 'Apprentice', 'Journeyman', 'Expert', 'Master'];
const LEVEL_XP = [0, 3, 8, 15, 25];
function offersFor(prof, level) {
  const tbl = TRADES[prof] || [], out = [];
  const per = 2;
  for (let i = 0; i < Math.min(tbl.length, level * per); i++) {
    const t = tbl[i];
    if (!ITEMS[t[0][0]] || !ITEMS[t[1][0]]) continue;
    const o = { give: [t[0][0], t[0][1]], get: [t[1][0], t[1][1]], uses: 0, max: 6 + (i % 3) * 3, tier: Math.floor(i / per) + 1 };
    if (t[2] && ITEMS[t[2][0]]) o.give2 = [t[2][0], t[2][1]];
    out.push(o);
  }
  return out;
}

// ---- the villager --------------------------------------------------------------------------------
function dayPhase(g) {
  const t = g.state.dayTime;
  if (t < 0.012) return 'wake';
  if (t < 0.2) return 'work';
  if (t < 0.3) return 'gather';
  if (t < 0.43) return 'wander';
  if (t < 0.56) return 'home';
  return 'sleep';
}
const setDoor = (w, x, y, z, open) => {
  const v = w.get(x, y, z), id = v & 1023;
  if (PH.BLOCKS[id].orient !== 'door') return false;
  const st = v >> 10, ns = open ? (st | 8) : (st & ~8);
  if (ns === st) return false;
  w.set(x, y, z, id | (ns << 10));
  const oy = (st & 16) ? y - 1 : y + 1, o = w.get(x, oy, z);
  if ((o & 1023) === id) w.set(x, oy, z, id | ((((o >> 10) & ~8) | (ns & 8)) << 10));
  return true;
};

class Villager extends Entity {
  displayName() { return this.vname + ' the ' + (this.prof === 'child' ? 'Child' : PROF_STYLE[this.prof].label); }
  levelName() { return this.prof === 'child' ? 'Too young to trade' : LEVEL_NAMES[this.level - 1] + ' ' + PROF_STYLE[this.prof].label; }
  hint() { return this.prof === 'child' ? 'Giggles and runs off.' : (this.tradeLines || '“Amber for goods, goods for amber. Come back tomorrow: the shelves restock at dawn.”'); }
  interact(p) {
    const g = this.mgr.game;
    if (this.dead) return false;
    if (this.sleeping) { g.toast(this.vname + ' is asleep.'); g.sound('villager_hmm', this, { species: 'villager' }); return true; }
    this.ai.lookT = 60; this.ai.lookAt = p; this.anim.wave = 18;
    if (this.prof === 'child' || !this.offers.length) { g.sound('villager_hmm', this, { species: 'villager' }); g.fx.hearts(this, 3); return true; }
    if (g.villages && g.villages.reputation(this.village) <= -40) { g.toast(this.vname + ' will not trade with you.', 'bad'); g.sound('villager_no', this, { species: 'villager' }); return true; }
    g.sound('villager_yes', this, { species: 'villager' });
    g.ui && g.ui.open('trade', { villager: this });
    return true;
  }
  grantXp() {
    this.tradeCount++;
    let up = false;
    while (this.level < 5 && this.tradeCount >= LEVEL_XP[this.level]) { this.level++; up = true; }
    if (up) { const g = this.mgr.game; this.offers = this.offers.concat(offersFor(this.prof, this.level).filter(o => !this.offers.some(q => q.get[0] === o.get[0] && q.give[0] === o.give[0]))); g.fx.sparkle(this.x, this.y + 2, this.z, [1, 0.8, 0.3], 20); g.toast(this.vname + ' is now a ' + LEVEL_NAMES[this.level - 1] + '.', 'good'); g.sound('level_up', this); }
  }
}

function standAround(e, p, near = 1.2) {
  const w = e.mgr.world, sx = Math.floor(p[0]), sy = p[1], sz = Math.floor(p[2]);
  let best = null, bd = 1e9;
  for (let r = 1; r <= 2 && !best; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
    for (let dy = 1; dy >= -1; dy--) {
      const x = sx + dx, y = sy + dy, z = sz + dz;
      if (!PATH.node(w, x, y, z, 2, true, false) || !PH.T_SOLID[w.id(x, y - 1, z)]) continue;
      const d = Math.hypot(x + 0.5 - e.x, z + 0.5 - e.z); if (d < bd) { bd = d; best = [x + 0.5, y, z + 0.5]; } break;
    }
  }
  return best;
}
// choose a spot on the shore with water in front
function shoreSpot(e, c) {
  const w = e.mgr.world;
  for (let r = 3; r <= 12; r++) for (let k = 0; k < 24; k++) {
    const a = (k / 24) * 6.283 + e.id, x = Math.floor(c[0] + Math.cos(a) * r), z = Math.floor(c[2] + Math.sin(a) * r);
    const y = w.topY(x, z, true) + 1;
    if (w.id(x, y - 1, z) === PH.ID.water || !PH.T_SOLID[w.id(x, y - 1, z)]) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (w.id(x + dx * 2, y - 1, z + dz * 2) === PH.ID.water || w.id(x + dx, y - 1, z + dz) === PH.ID.water) return { stand: [x + 0.5, y, z + 0.5], look: [x + dx * 3 + 0.5, y - 1, z + dz * 3 + 0.5] };
  }
  return null;
}

const WORK_FX = {
  smith(e, g, k) { if (k === 0) { g.sound('anvil_hit', e); g.fx.sparkle(e.x + Math.sin(e.yaw) * 0.8, e.y + 1.1, e.z + Math.cos(e.yaw) * 0.8, [1, 0.7, 0.25], 6); } },
  mason(e, g, k) { if (k === 0) { g.sound('chisel', e); g.fx.puff(e.x + Math.sin(e.yaw) * 0.7, e.y + 1.0, e.z + Math.cos(e.yaw) * 0.7, [0.7, 0.7, 0.72], 4); } },
  carpenter(e, g, k) { if (k === 0) { g.sound('saw', e); g.fx.puff(e.x + Math.sin(e.yaw) * 0.7, e.y + 0.9, e.z + Math.cos(e.yaw) * 0.7, [0.78, 0.6, 0.36], 3); } },
  farmer(e, g, k) { if (k === 0) { g.sound('hoe', e); g.fx.puff(e.x + Math.sin(e.yaw) * 0.9, e.y + 0.1, e.z + Math.cos(e.yaw) * 0.9, [0.42, 0.3, 0.18], 4); } },
  herbalist(e, g, k) { if (k === 0) { g.sound('grind', e); g.fx.puff(e.x + Math.sin(e.yaw) * 0.6, e.y + 1.0, e.z + Math.cos(e.yaw) * 0.6, [0.4, 0.7, 0.3], 3); } },
  weaver(e, g, k) { if (k === 0) g.sound('loom', e); },
  scribe(e, g, k) { if (k === 0) g.sound('page', e); },
  cartographer(e, g, k) { if (k === 0) g.sound('page', e); },
  fisher(e, g, k) { },
  shepherd(e, g, k) { },
};

function villagerAI(e) {
  const g = e.mgr.game, V = g.villages, a = e.ai, w = e.mgr.world;
  const vil = V && V.of(e), p = g.player;
  // doors open for the Hearthfolk and close behind them
  e.tickDoors();
  // being hit: flee, and the village remembers who did it
  if (e.panicT > 0) {
    e.panicT--; if (e.sleeping) e.wakeUp();
    const from = e.threat && !e.threat.dead ? e.threat : null;
    if (from) BRAIN.flee(e, from, 4.3, 14); else { const h = vil ? vil.gather : null; if (h) go(e, [h[0] + 0.5, h[1], h[2] + 0.5], 4.2, 2.5); }
    return;
  }
  // danger: hostile creatures nearby
  if (e.age % 8 === e.id % 8) {
    const foe = w.film ? null : e.mgr.nearest(e.x, e.y, e.z, 11, o => o.def.hostile && !o.dead && o.def.faction !== 'bramble' && PHYS.sees(w, { x: e.x, y: e.eyeY(), z: e.z }, { x: o.x, y: o.y + o.h * 0.5, z: o.z }));
    if (foe) { e.threat = foe; e.panicT = 40; e.anim.speed = 0; g.sound('villager_alarm', e, { species: 'villager' }); if (e.sleeping) e.wakeUp(); return; }
  }
  const phase = V ? V.phaseFor(e, vil) : dayPhase(g);
  e.phase = phase;
  if (phase === 'sleep') { sleepBehaviour(e, vil, g); return; }
  if (e.sleeping) e.wakeUp();
  if (!vil) { BRAIN.wander(e, 6, 0.02); BRAIN.idleLook(e); return; }
  // greet the player
  const near = p && !p.spectator && !p.creative ? e.distTo(p) : 99;
  if (e.waveCool > 0) e.waveCool--;
  if (near < 9 && e.waveCool <= 0 && PHYS.sees(w, { x: e.x, y: e.eyeY(), z: e.z }, { x: p.x, y: p.y + 1.5, z: p.z })) { e.waveCool = 500 + e.rng.int(300); e.anim.wave = 36; a.lookT = 60; a.lookAt = p; if (e.prof !== 'child') g.sound('villager_hello', e, { species: 'villager' }); }
  const hearth = [vil.gather[0] + 0.5, vil.gather[1], vil.gather[2] + 0.5];
  if (phase === 'shelter' || phase === 'home') { goHome(e, vil, phase === 'shelter' ? 'stay' : 'home', g); BRAIN.idleLook(e); return; }
  e.anim.work = 0;
  // children play tag around the plaza
  if (e.prof === 'child') { childPlay(e, vil, hearth, g, phase); BRAIN.idleLook(e); return; }
  if (phase === 'wake') { e.anim.stretch = 1; BRAIN.wander(e, 3, 0.05, 1.4); BRAIN.idleLook(e); return; }
  if (phase === 'gather' || V.calledUntil > g.state.ticks && vil === V.calledVillage) {
    const ang = (e.id * 2.399) % 6.283, r = 3.3 + (e.id % 3) * 0.55;
    const spot = [hearth[0] + Math.cos(ang) * r, hearth[1], hearth[2] + Math.sin(ang) * r];
    if (go(e, spot, 2.1, 1.0)) {
      e.lookAt(hearth[0], hearth[1] + 0.8, hearth[2], 0.1); e.turnToward(hearth[0], hearth[2], 0.1);
      const other = e.mgr.nearest(e.x, e.y, e.z, 4.5, o => o.type === 'villager' && o !== e && !o.dead);
      if (other && e.age % 90 === e.id % 90) { e.ai.lookAt = other; e.ai.lookT = 50; e.chatT = 50; }
      if (e.chatT > 0) { e.chatT--; e.headPitch = Math.sin(e.age * 0.4) * 0.12 + 0.05; if (e.chatT % 18 === 4) g.fx.burst(1, (i, r2) => ({ x: e.x, y: e.y + e.h + 0.35, z: e.z, v: [0, 0.3, 0], g: 0, drag: 0.5, life: 0.8, size: 0.16, col: [1, 1, 0.92], a: 0.9, shape: SPR.glowdot, add: true })); if (e.chatT % 40 === 3 && e.age % 3 === 0) g.sound('villager_chat', e, { species: 'villager' }); }
    }
    BRAIN.idleLook(e); return;
  }
  if (phase === 'wander') { wanderRoads(e, vil, g); BRAIN.idleLook(e); return; }
  workBehaviour(e, vil, g);
  BRAIN.idleLook(e);
}
function go(e, p, speed, near = 1.0) {
  const d = Math.hypot(p[0] - e.x, p[2] - e.z);
  if (d < near && Math.abs(p[1] - e.y) < 1.8) { if (e.ai.path) e.stop(); return true; }
  const a = e.ai;
  if (!a.path || !a.goal || Math.hypot(a.goal.x - p[0], a.goal.z - p[2]) > 1.5 || (a.gaveUp > 0 && e.age % 40 === 0)) e.goTo(p[0], p[1], p[2], speed);
  return false;
}
function wanderRoads(e, vil, g) {
  const a = e.ai;
  if (e.idleT > 0) { e.idleT--; if (e.idleT === 0 || a.path) e.idleT = 0; return; }
  if (!e.roamGoal || go(e, e.roamGoal, 1.7, 1.2)) {
    if (e.roamGoal) { e.idleT = 60 + e.rng.int(160); e.roamGoal = null; return; }
    const n = vil.nodes[e.rng.int(vil.nodes.length)] || vil.gather;
    e.roamGoal = [n[0] + 0.5 + e.rng.range(-1, 1), n[1] + 1, n[2] + 0.5 + e.rng.range(-1, 1)];
    const q = standAround(e, e.roamGoal); if (q) e.roamGoal = q;
  }
}
function goHome(e, vil, mode, g) {
  const bed = e.bed || vil.beds[e.index % vil.beds.length];
  if (!bed) { BRAIN.wander(e, 4, 0.02); return; }
  const dest = e.bedStand || (e.bedStand = standAround(e, [bed[0] + 0.5, bed[1], bed[2] + 0.5]) || [bed[0] + 0.5, bed[1], bed[2] + 0.5]);
  if (go(e, dest, 2.4, 0.9)) { if (mode === 'stay') { e.stop(); e.ai.lookT = 0; e.headYaw *= 0.9; } }
  else if (e.ai.gaveUp > 2 && g.player && e.distTo(g.player) > 36) { e.x = e.px = dest[0]; e.y = e.py = dest[1]; e.z = e.pz = dest[2]; e.ai.gaveUp = 0; e.stop(); }
}
function sleepBehaviour(e, vil, g) {
  const bed = e.bed || (vil && vil.beds[e.index % vil.beds.length]);
  if (!bed) { e.stop(); return; }
  if (e.sleeping) { e.vx = e.vz = e.vy = 0; if (e.age % 50 === e.id % 50) g.fx.burst(1, (i, r) => ({ x: e.x, y: e.y + 0.9, z: e.z, v: [0.1, 0.4, 0], g: 0, drag: 0.4, life: 1.6, size: 0.25, col: [0.85, 0.9, 1], a: 0.9, shape: SPR.zzz, add: true })); return; }
  const bx = bed[0] + 0.5, bz = bed[2] + 0.5;
  if (Math.hypot(bx - e.x, bz - e.z) < 1.7 && Math.abs(bed[1] - e.y) < 1.6) { e.lieDown(bed); return; }
  goHome(e, vil, 'home', g);
  e.sleepWait = (e.sleepWait || 0) + 1;
  // crowded doorways can jam a household: when nobody is close enough to see, tuck them in
  if ((e.ai.gaveUp > 3 && g.player && e.distTo(g.player) > 36) || (e.sleepWait > 500 && (!g.player || e.distTo(g.player) > 12))) e.lieDown(bed);
}
function workBehaviour(e, vil, g) {
  const a = e.ai, w = e.mgr.world, prof = e.prof, st = e.station || vil.stations[prof];
  if (!st && prof !== 'farmer' && prof !== 'shepherd') { wanderRoads(e, vil, g); return; }
  let stand = e.workStand, look = e.workLook;
  if (!stand || e.workDay !== g.state.day) {
    e.workDay = g.state.day; stand = null;
    if (prof === 'fisher') { const s = shoreSpot(e, st || [vil.x, vil.y, vil.z]); if (s) { stand = s.stand; look = s.look; } }
    else if (prof === 'farmer') {
      const f = vil.farms[e.index % Math.max(1, vil.farms.length)];
      if (f) { const cx = f[0] + 1 + e.rng.int(Math.max(1, f[3] - f[0] - 1)), cz = f[2] + 1 + e.rng.int(Math.max(1, f[4] - f[2] - 1)); const s = standAround(e, [cx + 0.5, f[1] + 1, cz + 0.5]); if (s) { stand = s; look = [cx + 0.5, f[1] + 1, cz + 0.5]; } }
    }
    else if (prof === 'shepherd') { const pn = vil.pens[0]; if (pn) { const s = standAround(e, [(pn[0] + pn[3]) / 2 + 0.5, pn[1] + 1, (pn[2] + pn[4]) / 2 + 0.5]); if (s) { stand = s; look = [stand[0] + 1, stand[1], stand[2]]; } } }
    if (!stand && st) { stand = standAround(e, st) || [st[0] + 0.5, st[1], st[2] + 0.5]; look = [st[0] + 0.5, st[1] + 0.6, st[2] + 0.5]; }
    e.workStand = stand; e.workLook = look; e.workT = 0;
  }
  if (!stand) { wanderRoads(e, vil, g); return; }
  if (!go(e, stand, 2.0, 0.85)) { e.anim.work = 0; e.workWait = (e.workWait || 0) + 1; if (e.workWait > 700 && (!g.player || e.distTo(g.player) > 14)) { e.x = e.px = stand[0]; e.y = e.py = stand[1]; e.z = e.pz = stand[2]; e.stop(); e.workWait = 0; } return; }
  e.workWait = 0;
  // at the post: face the work and perform it
  e.turnToward(look[0], look[2], 0.18); e.lookAt(look[0], look[1], look[2], 0.2);
  e.anim.work = 3; e.workT++;
  const type = { fisher: 'cast', weaver: 'weave', scribe: 'read', cartographer: 'read' }[prof];
  e.anim.workType = type || 'swing'; e.anim.workRate = prof === 'smith' ? 1.9 : prof === 'carpenter' ? 2.4 : 1.4;
  const cyc = Math.floor((g.state.ticks * (e.anim.workRate || 1.6) / 20 + e.id * 0.37));
  const k = (cyc !== e.lastCyc) ? 0 : 1; if (k === 0) e.lastCyc = cyc;
  if (g.player && e.distTo(g.player) < 40) { const fn = WORK_FX[prof]; fn && fn(e, g, k); }
  if (prof === 'farmer' && k === 0 && e.workT % 4 === 0) V_harvest(e, look, g);
  if (prof === 'shepherd' && e.workT % 200 === 0) { const sh = e.mgr.nearest(e.x, e.y, e.z, 8, o => o.type === 'sheep'); if (sh) { e.ai.lookAt = sh; e.ai.lookT = 60; } }
  if (prof === 'fisher' && e.workT % 700 === 699) { g.fx.splash(look[0], look[1] + 0.5, look[2]); g.sound('splash', e); }
  // after a stretch, shift to another spot so that the day never looks frozen
  if (e.workT > 600 + (e.id % 5) * 90) { e.workDay = -1; }
}
const CROP_ITEM = { grain_crop: 'grain', carrot_crop: 'carrot', potato_crop: 'potato', beet_crop: 'beet' };
function V_harvest(e, at, g) {
  const w = e.mgr.world, x = Math.floor(at[0]), y = Math.floor(at[1]), z = Math.floor(at[2]);
  for (const dy of [0, 1]) {
    const v = w.get(x, y + dy, z), id = v & 1023, nm = PH.BLOCKS[id].name;
    if (CROP_ITEM[nm]) {
      if (((v >> 10) & 7) >= 7) { w.set(x, y + dy, z, id); g.dropItem(mkStack(CROP_ITEM[nm], 1 + e.rng.int(2)), x + 0.5, y + dy + 0.3, z + 0.5); g.fx.puff(x + 0.5, y + dy + 0.4, z + 0.5, [0.5, 0.7, 0.25], 4); }
      return;
    }
  }
}
function childPlay(e, vil, hearth, g, phase) {
  const V = g.villages, a = e.ai;
  if (phase === 'gather' || phase === 'wake') { BRAIN.wander(e, 3, 0.04, 2); return; }
  const it = V.tag.get(vil.id);
  if (!it || !it.alive) { const kids = e.mgr.near(vil.x, vil.y, vil.z, 60, o => o.type === 'villager' && o.prof === 'child' && !o.dead); if (kids.length) V.tag.set(vil.id, { id: kids[0].id, cool: 0, alive: true }); }
  const tg = V.tag.get(vil.id); if (!tg) { BRAIN.wander(e, 8, 0.03, 2.4); return; }
  tg.alive = !!e.mgr.list.find(o => o.id === tg.id && !o.dead);
  if (tg.cool > 0 && e.age % 5 === 0) tg.cool--;
  if (tg.id === e.id) {
    const prey = e.mgr.nearest(e.x, e.y, e.z, 20, o => o.type === 'villager' && o.prof === 'child' && o !== e && !o.dead);
    if (prey) { BRAIN.chase(e, prey, 3.5); if (e.distTo(prey) < 1.0 && tg.cool <= 0) { tg.id = prey.id; tg.cool = 6; g.sound('child_laugh', e, { species: 'villager' }); g.fx.hearts(prey, 2); } }
    else BRAIN.wander(e, 8, 0.05, 2.6);
  } else {
    const it2 = e.mgr.list.find(o => o.id === tg.id);
    if (it2 && e.distTo(it2) < 7) BRAIN.flee(e, it2, 3.6, 9); else BRAIN.wander(e, 7, 0.05, 2.2);
  }
}

SPECIES.villager = {
  name: 'Hearthfolk', rig: 'hearthfolk', w: 0.56, h: 1.82, hp: 20, speed: 2.1, ai: villagerAI, cls: Villager, opensDoors: true, pathNodes: 900, drops: [], xp: 0, voice: 'villager', stride: 3.2, noPuff: true, puff: '#e8dcb4',
  init(e) {
    const d = e.data;
    e.village = d.village; e.index = d.index !== undefined ? d.index : 0; e.prof = d.prof || d.profession || 'farmer'; e.bed = d.bed || null; e.station = d.station || null;
    e.level = d.level || 1; e.tradeCount = d.tradeCount || 0;
    const seed = PH.hashI(PH.hashStr(String(e.village || 'x')), e.index, 7, 13);
    const r = PH.rng(seed + 0x51);
    e.vname = d.vname || FIRST[r.int(FIRST.length)];
    e.look = d.look || { skin: r.int(SKINS.length), hair: r.int(HAIRS.length) };
    if (e.prof === 'child') e.baby = false, e.scale = 0.64, e.hw = 0.18, e.h = 1.82 * 0.64;
    e.offers = d.offers || (e.prof === 'child' ? [] : offersFor(e.prof, e.level));
    if (!d.offers && e.prof !== 'child') for (let i = 1; i < e.level; i++) { /* levels already folded into offersFor */ }
    e.opened = new Map(); e.waveCool = e.rng.int(200);
    const ps = PROF_STYLE[e.prof] || PROF_STYLE.farmer, sk = SKINS[e.look.skin], hr = HAIRS[e.look.hair];
    const m = (hex, pat) => ({ a: C3(hex), b: C3(PH.shade(hex, -0.3)), pat, flags: 0 });
    e.recolor = { coat: m(ps.coat, PAT.cloth), apron: m(ps.apron, PAT.cloth), wrap: m(ps.wrap, PAT.cloth), skin: m(sk, PAT.skin), hair: m(hr, PAT.fur) };
    e.tickDoors = tickDoors; e.wakeUp = wakeUp; e.lieDown = lieDown;
    e.home = null;
    if (d.sleeping) { e.sleeping = true; e.noPhysics = true; }
  },
  pose(e, p, t) {
    const hat = HAT_FOR[e.prof], tool = TOOL_FOR[e.prof];
    for (const k of Object.values(HAT_FOR)) if (k !== hat) p[k] = { hide: true };
    for (const k of Object.values(TOOL_FOR)) if (k && k !== tool) p[k] = { hide: true };
    if (e.phase === 'sleep' && e.sleeping) { p.head = {}; }
    if (e.anim.stretch > 0) { e.anim.stretch = Math.max(0, e.anim.stretch - 0.02); p.armR = { rx: -2.7 }; p.armL = { rx: -2.7 }; p.torso = { rx: -0.2 }; }
    if (e.panicT > 0) { p.armR = { rx: -2.4, rz: Math.sin(t * 20) * 0.4 }; p.armL = { rx: -2.4, rz: -Math.sin(t * 20) * 0.4 }; }
  },
  save(e) { return { village: e.village, index: e.index, prof: e.prof, bed: e.bed, station: e.station, level: e.level, tradeCount: e.tradeCount, offers: e.offers, vname: e.vname, look: e.look, sleeping: e.sleeping || undefined, persistent: true }; },
  onHurt(e, source, cause) {
    const g = e.mgr.game, V = g.villages;
    e.panicT = 120; if (source && source.x !== undefined) e.threat = source; if (e.sleeping) e.wakeUp();
    g.sound('villager_hurt', e, { species: 'villager' });
    if (V) V.hurtBy(e, source, cause);
  },
  onDeath(e, info) { if (e.sleeping) e.sleeping = false; },
};
function tickDoors() {
  const e = this, w = e.mgr.world;
  if (e.age % 2) return;
  const dx = Math.sin(e.yaw), dz = Math.cos(e.yaw);
  for (const reach of [0.55, 1.05]) {
    const x = Math.floor(e.x + dx * reach), z = Math.floor(e.z + dz * reach), y = Math.floor(e.y + 0.1);
    for (const yy of [y, y + 1]) if (PH.BLOCKS[w.id(x, yy, z)].orient === 'door') { const v = w.get(x, yy, z); if (!((v >> 10) & 8)) { const base = ((v >> 10) & 16) ? yy - 1 : yy; if (setDoor(w, x, base, z, true)) { e.mgr.game.sound('door_open', { x, y: base, z }, { family: PH.BLOCKS[v & 1023].snd }); } } e.opened.set(x + ',' + base_(v, yy) + ',' + z, e.age); }
  }
  if (e.opened.size) for (const [k, t] of e.opened) {
    if (e.age - t < 16) continue;
    const [x, y, z] = k.split(',').map(Number);
    if (Math.hypot(x + 0.5 - e.x, z + 0.5 - e.z) > 1.6) { if (setDoor(w, x, y, z, false)) e.mgr.game.sound('door_close', { x, y, z }, { family: 'wood' }); e.opened.delete(k); }
  }
}
const base_ = (v, yy) => ((v >> 10) & 16) ? yy - 1 : yy;
function lieDown(bed) {
  const e = this, w = e.mgr.world, v = w.get(bed[0], bed[1], bed[2]);
  const head = PH.BLOCKS[v & 1023].name === 'bed' ? (v >> 10) & 7 : 4;
  const D = PH.DIRS[head];
  e.sleeping = true; e.noPhysics = true; e.stop(); e.vx = e.vy = e.vz = 0;
  e.x = e.px = bed[0] + 0.5 - D[0] * 0.2; e.z = e.pz = bed[2] + 0.5 - D[2] * 0.2; e.y = e.py = bed[1] + 0.33;
  e.yaw = e.pyaw = Math.atan2(-D[0], -D[2]); e.headYaw = e.headPitch = 0;
  e.mgr.game.emit('villager_sleep', { e });
}
function wakeUp() {
  const e = this, w = e.mgr.world;
  if (!e.sleeping) return;
  e.sleeping = false; e.noPhysics = false;
  const bed = e.bed; if (bed) { const v = w.get(bed[0], bed[1], bed[2]); const head = PH.BLOCKS[v & 1023].name === 'bed' ? (v >> 10) & 7 : 4; const D = PH.DIRS[head]; const spot = standAround(e, [bed[0] + 0.5 - D[0] * 1.2, bed[1], bed[2] + 0.5 - D[2] * 1.2]) || [bed[0] + 0.5 + 1, bed[1], bed[2] + 0.5]; e.x = e.px = spot[0]; e.z = e.pz = spot[2]; e.y = e.py = spot[1]; }
  e.bedStand = null; e.anim.stretch = 1; e.sleepWait = 0;
}

// ---- the Hearthguard ---------------------------------------------------------------------------
function guardAI(e) {
  const g = e.mgr.game, V = g.villages, a = e.ai, p = g.player;
  const vil = V && V.byId.get(e.data.village) || V && V.nearest(e.x, e.z, 80);
  if (!e.home) e.home = vil ? { x: vil.gather[0] + 0.5, y: vil.gather[1], z: vil.gather[2] + 0.5 } : { x: e.x, y: e.y, z: e.z };
  e.homeRange = e.data.range || 26;
  // anger at the player, earned by hurting the Hearthfolk
  if (e.angry > 0) e.angry--;
  let t = null;
  if (e.age % 6 === e.id % 6 || !a.target) {
    t = e.mgr.nearest(e.x, e.y, e.z, 18, o => o.def.hostile && !o.dead && Math.hypot(o.x - e.home.x, o.z - e.home.z) < e.homeRange + 14 && o.def.faction !== 'hearth');
    if (e.angry > 0 && p && !p.creative && !p.spectator && e.distTo(p) < 22 && (!t || e.distTo(p) < e.distTo(t))) t = p;
    a.target = t;
  } else if (a.target && (a.target.dead || a.target.removed)) a.target = null;
  t = a.target;
  if (t) {
    e.lookAt(t.x, t.y + 1.2, t.z, 0.3);
    if (!BRAIN.melee(e, t, 9, 2.1, 26)) BRAIN.chase(e, t, e.def.speed * 1.6);
    return;
  }
  const dh = Math.hypot(e.x - e.home.x, e.z - e.home.z);
  if (dh > 12) { go(e, [e.home.x, e.home.y, e.home.z], e.def.speed, 4); }
  else BRAIN.wander(e, 7, 0.01, e.def.speed * 0.5);
  if (p && e.distTo(p) < 8 && e.angry <= 0) { e.lookAt(p.x, p.y + 1.5, p.z, 0.08); }
  else BRAIN.idleLook(e);
}
SPECIES.hearthguard = {
  name: 'Hearthguard', rig: 'hearthguard', w: 0.95, h: 2.4, hp: 70, speed: 2.6, armor: 0.25, heavy: true, faction: 'hearth', ai: guardAI, drops: [['clay_ball', 3, 6], ['grain', 0, 2]], deathTicks: 30, puff: '#b86a3a', xp: 0, voice: 'hearthguard', hitPad: 0.2,
  init(e) { e.home = null; e.angry = e.data.angry || 0; },
    onHit(e, t) { if (t.vy !== undefined) { t.vy = Math.max(t.vy, 9); } },
  save(e) { return { village: e.data.village, angry: e.angry, persistent: true, range: e.data.range }; },
  onHurt(e, source) { if (source && source === e.mgr.game.player) e.angry = 600; },
};

// ---- the village registry ---------------------------------------------------------------------
class Villages {
  constructor(g) {
    this.g = g; this.list = []; this.byId = new Map(); this.tag = new Map(); this.raid = null; this.calledUntil = 0; this.calledVillage = null; this.lastPhaseDay = -1; this.nightPrev = false;
    if (!g._villageHooked) { g._villageHooked = true; g.on('place', (d) => g.villages && g.villages.onPlace(d)); g.on('boss_defeated', (d) => g.villages && g.villages.onBoss(d)); }
  }
  attach(world) { this.world = world; if (world.dim !== 0) { this.active = []; } }
  register(info) {
    let v = this.byId.get(info.id);
    if (v) return v;
    v = Object.assign({ rep: 0, found: false, lastRaid: -9, lastNewcomer: -1, raids: 0 }, JSON.parse(JSON.stringify(info)));
    this.byId.set(v.id, v); this.list.push(v);
    return v;
  }
  spawnRecord(rec) {
    if (rec.type === 'village') { this.register(rec.data); return; }
    const d = rec.data || {};
    if (d.village && !this.byId.has(d.village) && d.gather) this.register({ id: d.village, name: 'a village', x: d.gather[0], y: d.gather[1], z: d.gather[2], gather: d.gather, beds: [], stations: {}, farms: [], pens: [], nodes: [], style: d.style || 'plains', stub: true });
    this.spawnVillager(rec.x, rec.y, rec.z, d.profession || d.prof, d);
  }
  restore(rec) { return this.g.entities.spawn('villager', rec.x, rec.y, rec.z, Object.assign({ persistent: true }, rec.data)); }
  spawnVillager(x, y, z, prof, data = {}) {
    prof = PROFS.includes(prof) || prof === 'child' ? prof : 'farmer';
    const near = this.nearest(x, z, 60);
    const d = Object.assign({ persistent: true, prof, village: near ? near.id : undefined, index: this.g.rng.int(8), gather: near ? near.gather : undefined }, data, { prof });
    if (near && !d.bed) { const used = new Set(this.g.entities.list.filter(o => o.type === 'villager' && o.village === near.id && !o.dead && o.bed).map(o => o.bed.join(','))); d.bed = near.beds.find(b => !used.has(b.join(','))) || near.beds[0] || null; }
    if (near && !d.station && prof !== 'child') d.station = near.stations[prof] || null;
    return this.g.entities.spawn('villager', x, y, z, d);
  }
  of(e) { return this.byId.get(e.village) || (e.village === undefined ? this.nearest(e.x, e.z, 70) : null); }
  nearest(x, z, r) { let best = null, bd = r * r; for (const v of this.list) { const d = (v.x - x) ** 2 + (v.z - z) ** 2; if (d < bd) { bd = d; best = v; } } return best; }
  // what the Hearthfolk of a village are doing right now
  phaseFor(e, vil) {
    const g = this.g, base = dayPhase(g);
    if (this.raid && vil && this.raid.vid === vil.id) return 'shelter';
    if (g.weather.storm > 0.6 && g.weather.level > 0.6 && base !== 'sleep') return 'shelter';
    return base;
  }
  reputation(id) { const v = this.byId.get(id); return v ? v.rep : 0; }
  reputationText(id) { const r = this.reputation(id); return r >= 60 ? 'Hero of the hearth' : r >= 30 ? 'Beloved' : r >= 12 ? 'Friend' : r >= 3 ? 'Welcome' : r > -6 ? 'Stranger' : r > -25 ? 'Distrusted' : r > -40 ? 'Hated' : 'Outcast'; }
  addRep(id, n) { const v = this.byId.get(id); if (v) v.rep = PH.clamp(v.rep + n, -100, 100); }
  price(vlg, o) { const r = this.reputation(vlg.village); const f = r >= 0 ? 1 - Math.min(0.35, r * 0.006) : 1 + Math.min(0.6, -r * 0.012); return { give: o.give[0], n: Math.max(1, Math.round(o.give[1] * f)) }; }
  trade(vlg, o, p) {
    const g = this.g, price = this.price(vlg, o);
    if (o.uses >= o.max) { g.sound('villager_no', vlg, { species: 'villager' }); return false; }
    const have = p.inv.count(price.give) >= price.n && (!o.give2 || p.inv.count(o.give2[0]) >= o.give2[1]);
    if (!have && !p.creative) { g.sound('villager_no', vlg, { species: 'villager' }); return false; }
    if (!p.creative) { p.inv.remove(price.give, price.n); if (o.give2) p.inv.remove(o.give2[0], o.give2[1]); }
    const out = mkStack(o.get[0], o.get[1]); p.give(out);
    o.uses++; vlg.grantXp(); this.addRep(vlg.village, 0.5);
    g.sound('villager_yes', vlg, { species: 'villager' }); g.sound('trade', null);
    g.emit('trade', { villager: vlg, item: o.get[0] });
    return true;
  }
  hurtBy(e, source, cause) {
    const g = this.g, p = g.player, vil = this.of(e);
    if (!vil) return;
    const byPlayer = source === p || (source && source.owner === p);
    if (!byPlayer) return;
    this.addRep(vil.id, e.hp <= 0 ? -25 : -4);
    for (const o of g.entities.near(e.x, e.y, e.z, 30, o => o.type === 'hearthguard')) o.angry = 600;
    for (const o of g.entities.near(e.x, e.y, e.z, 16, o => o.type === 'villager' && o !== e)) { o.panicT = 80; o.threat = p; }
    if (this.reputation(vil.id) < -25 && !(vil.warned)) { vil.warned = true; g.toast('The Hearthguard of ' + vil.name + ' turn on you!', 'bad'); }
  }
  onDeath(e, info) {
    if (e.type !== 'villager' && e.type !== 'hearthguard') return;
    const vil = this.byId.get(e.data && e.data.village) || this.nearest(e.x, e.z, 70);
    if (!vil) return;
    if (e.type === 'villager') { const byPlayer = info && (info.source === this.g.player || (info.source && info.source.owner === this.g.player)); if (byPlayer) this.addRep(vil.id, -15); if (this.raid && this.raid.vid === vil.id) this.raid.losses++; }
    // villagers that fall are replaced by newcomers over the next days
  }
  onPlace(d) {
    // a Hearthguard rises from two clay blocks, a clay crossbar and a hay-bale head
    if (d.name !== 'hay_bale' && d.name !== 'clay_block') return;
    const g = this.g, w = g.world, ID = PH.ID, id = (x, y, z) => w.id(x, y, z);
    const top = d.name === 'hay_bale' ? [d.x, d.y, d.z] : null;
    const tryAt = (hx, hy, hz) => {
      if (id(hx, hy, hz) !== ID.hay_bale) return false;
      if (id(hx, hy - 1, hz) !== ID.clay_block || id(hx, hy - 2, hz) !== ID.clay_block) return false;
      for (const [ax, az] of [[1, 0], [0, 1]]) if (id(hx + ax, hy - 1, hz + az) === ID.clay_block && id(hx - ax, hy - 1, hz - az) === ID.clay_block) {
        for (const [bx, by, bz] of [[hx, hy, hz], [hx, hy - 1, hz], [hx, hy - 2, hz], [hx + ax, hy - 1, hz + az], [hx - ax, hy - 1, hz - az]]) { w.set(bx, by, bz, 0); g.fx.puff(bx + 0.5, by + 0.5, bz + 0.5, [0.75, 0.45, 0.28], 8); }
        const e = g.entities.spawn('hearthguard', hx + 0.5, hy - 2, hz + 0.5, { persistent: true, built: true, village: (this.nearest(hx, hz, 90) || {}).id });
        e.home = { x: hx + 0.5, y: hy - 2, z: hz + 0.5 }; e.homeRange = 20;
        g.sound('golem_rise', e); g.fx.sparkle(hx + 0.5, hy - 1, hz + 0.5, [1, 0.7, 0.2], 24); g.toast('A Hearthguard wakes and takes its post.', 'good');
        g.emit('build_hearthguard', { e });
        return true;
      }
      return false;
    };
    if (top && tryAt(top[0], top[1], top[2])) return;
    // placing a clay block last completes the pattern too: look for a hay head nearby
    for (let dy = 1; dy <= 3; dy++) for (const [ax, az] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (tryAt(d.x + ax, d.y + dy, d.z + az)) return;
  }
  onBoss(d) { if (d.type === 'hollow_herald' && this.raid) this.finishRaid(true); }
  ringBell(x, y, z) {
    const g = this.g, vil = this.nearest(x, z, 70); if (!vil) return;
    if (this.raid && this.raid.vid === vil.id) { g.toast('The village rallies behind you!'); return; }
    this.calledUntil = g.state.ticks + 20 * 40; this.calledVillage = vil;
    for (const o of g.entities.near(vil.x, vil.y, vil.z, 90, o => o.type === 'villager')) { o.roamGoal = null; o.idleT = 0; }
    for (const o of g.entities.near(vil.x, vil.y, vil.z, 90, o => o.type === 'hearthguard')) o.angry = 0;
    g.toast('The Hearthfolk gather at the hearth.');
  }
  notice(x, y, z) {
    const g = this.g, vil = this.nearest(x, z, 70); if (!vil) return { title: 'Notices', lines: ['Nothing is pinned here.'] };
    const pop = g.entities.list.filter(o => o.type === 'villager' && o.village === vil.id && !o.dead).length;
    const lines = [vil.name + ', a ' + vil.style + ' settlement. ' + pop + ' Hearthfolk live here, with ' + Math.max(0, vil.beds.length - pop) + ' beds to spare.', 'Standing with the village: ' + this.reputationText(vil.id) + '.'];
    const gen = g.world.gen;
    try { const camp = gen.locate('structure', 'raider_camp', vil.x, vil.z); if (camp) lines.push('WANTED: the Gloam Host has pitched a camp near (' + Math.round(camp.x) + ', ' + Math.round(camp.z) + '). Rid us of them for a reward of amber.'); } catch (e) { /* none */ }
    const tips = ['Ring the bell at midday to call everyone to the hearth.', 'Two clay blocks, a clay crossbar and a hay bale for a head will wake a Hearthguard.', 'Trade often and the prices soften. Strike a villager and they will not forget.', 'The smith and the cartographer sell the finest goods once they have traded enough.', 'When the horn sounds at dusk, keep the lamps lit and the doors shut.'];
    lines.push(tips[vil.found ? (g.state.day % tips.length) : 0]);
    if (this.raid && this.raid.vid === vil.id) lines.unshift('THE GLOAM HOST IS UPON US! Wave ' + Math.min(this.raid.wave, 3) + ' of 3.');
    else if (g.state.day - vil.lastRaid < 3 && vil.lastRaid > 0) lines.push('The last raid was ' + Math.max(0, g.state.day - vil.lastRaid) + ' days ago. Watchers say the host is licking its wounds.');
    return { title: vil.name + ' Notice Board', lines };
  }
  // ---- raids -------------------------------------------------------------------------------------
  startRaid(vil) {
    const g = this.g;
    if (this.raid) return false;
    vil = vil || this.nearest(g.player.x, g.player.z, 400) || this.list[0];
    if (!vil) { g.toast('There is no village for the host to raid.'); return false; }
    this.raid = { vid: vil.id, wave: 0, t: 0, state: 'warning', alive: [], losses: 0, boss: null, kills: 0 };
    vil.lastRaid = g.state.day; vil.raids++;
    g.toast('The horn sounds: the Gloam Host gathers at the edge of ' + vil.name + '!', 'bad');
    g.sound('raid_horn', { x: vil.x, y: vil.y, z: vil.z });
    for (const o of g.entities.near(vil.x, vil.y, vil.z, 90, o => o.type === 'hearthguard')) o.angry = 0;
    g.state.raid = 1;
    return true;
  }
  spawnWave(vil, n) {
    const g = this.g, w = g.world, r = this.raid;
    const side = g.rng() * 6.283;
    for (let i = 0; i < n; i++) {
      const a = side + (i - n / 2) * 0.16 + g.rng() * 0.1, d = 44 + g.rng() * 8;
      const x = Math.floor(vil.x + Math.cos(a) * d), z = Math.floor(vil.z + Math.sin(a) * d);
      if (!w.isLoaded(x, z)) continue;
      const y = w.topY(x, z, true) + 1;
      if (w.id(x, y - 1, z) === PH.ID.water) continue;
      const type = i % 3 === 2 ? 'gloam_archer' : 'gloam_raider';
      const e = g.entities.spawn(type, x + 0.5, y, z + 0.5, { persistent: true, raid: true, goal: { x: vil.gather[0] + 0.5, y: vil.gather[1], z: vil.gather[2] + 0.5 } });
      if (e) r.alive.push(e);
    }
  }
  finishRaid(won) {
    const g = this.g, r = this.raid; if (!r) return;
    const vil = this.byId.get(r.vid);
    this.raid = null; g.state.raid = 0;
    if (won) {
      if (vil) { this.addRep(vil.id, 15); vil.lastRaid = g.state.day; }
      g.toast('The raid is broken! ' + (vil ? vil.name : 'The village') + ' will remember this.', 'good');
      g.sound('raid_win', null);
      g.player && g.player.gainXp(40);
      g.dropItem(mkStack('amber', 6 + g.rng.int(5)), g.player.x, g.player.y + 1, g.player.z);
      g.emit('raid_won', { village: vil });
      if (vil) for (const o of g.entities.near(vil.x, vil.y, vil.z, 60, o => o.type === 'villager')) { o.anim.wave = 60; o.waveCool = 0; }
    } else g.toast('The Gloam Host has overrun the village.', 'bad');
  }
  tick() {
    const g = this.g, st = g.state, w = g.world;
    if (!w || w.dim !== 0 || !g.player) return;
    const t = st.dayTime, ticks = st.ticks;
    // a new day: newcomers move into empty beds, merchants restock
    if (ticks % 20 === 0 && Math.floor(t * 100) === 2 && this.lastPhaseDay !== st.day) {
      this.lastPhaseDay = st.day;
      for (const e of g.entities.list) if (e.type === 'villager' && e.offers) for (const o of e.offers) o.uses = 0;
      this.newcomers();
    }
    // raid nights: some evenings the Gloam Host marches on a village the player is near
    const night = t > 0.58 && t < 0.9;
    if (night && !this.nightPrev && !this.raid && !g.rules.noRaid && st.difficulty !== 'peaceful' && st.day >= 3) {
      const vil = this.nearest(g.player.x, g.player.z, 110);
      if (vil && !vil.stub && st.day - vil.lastRaid >= 4 && g.rng() < 0.12 && g.entities.list.some(o => o.type === 'villager' && o.village === vil.id && !o.dead)) this.startRaid(vil);
    }
    this.nightPrev = night;
    if (this.raid) this.tickRaid();
  }
  tickRaid() {
    const g = this.g, r = this.raid, vil = this.byId.get(r.vid);
    if (!vil) { this.raid = null; return; }
    r.t++;
    r.alive = r.alive.filter(e => !e.removed && !e.dead);
    const people = g.entities.list.filter(o => (o.type === 'villager' || o.type === 'hearthguard') && o.village === vil.id && !o.dead).length;
    if (r.state === 'warning') { if (r.t % 160 === 1) g.sound('bell', { x: vil.x, y: vil.y, z: vil.z }); if (r.t > 20 * 12) { r.state = 'wave'; r.wave = 1; this.spawnWave(vil, 5 + (g.state.difficulty === 'hard' ? 4 : 0)); r.waveT = 0; } return; }
    if (r.state === 'wave') {
      r.waveT++;
      if (!r.alive.length && r.waveT > 40 || r.waveT > 20 * 110) {
        if (r.wave >= 3) { r.state = 'boss'; r.bossT = 0; g.toast('A horn from the dark… the Hollow Herald rides!', 'bad'); g.sound('herald_horn', { x: vil.x, y: vil.y, z: vil.z }); const a = g.rng() * 6.283, x = Math.floor(vil.x + Math.cos(a) * 46), z = Math.floor(vil.z + Math.sin(a) * 46); const y = g.world.topY(x, z, true) + 1; r.boss = g.bosses ? g.bosses.summon('hollow_herald', x + 0.5, y, z + 0.5, { raid: true, village: vil.id, goal: [vil.gather[0], vil.gather[1], vil.gather[2]] }) : null; if (!r.boss) this.finishRaid(true); }
        else { r.wave++; r.waveT = 0; g.toast('Wave ' + r.wave + ' of 3 approaches!', 'bad'); this.spawnWave(vil, 5 + r.wave * 3 + (g.state.difficulty === 'hard' ? 4 : 0)); }
      }
      if (people === 0 && r.t > 400) this.finishRaid(false);
      return;
    }
    if (r.state === 'boss') { r.bossT++; if (r.boss && (r.boss.dead || r.boss.removed)) this.finishRaid(true); else if (people === 0 && r.bossT > 400) this.finishRaid(false); }
  }
  newcomers() {
    const g = this.g, p = g.player;
    for (const vil of this.list) {
      if (vil.stub || Math.hypot(vil.x - p.x, vil.z - p.z) > 100 || vil.rep < -15 || g.state.day - vil.lastNewcomer < 2) continue;
      const here = g.entities.list.filter(o => o.type === 'villager' && o.village === vil.id && !o.dead);
      if (here.length === 0 || here.length >= vil.beds.length || here.length >= 13) continue;
      const have = new Set(here.map(o => o.prof));
      const missing = Object.keys(vil.stations).filter(k => !have.has(k));
      const prof = missing.length ? missing[g.rng.int(missing.length)] : 'child';
      const n = vil.nodes[vil.nodes.length - 1 - g.rng.int(Math.min(6, vil.nodes.length))] || [vil.x + 40, vil.y, vil.z];
      const e = this.spawnVillager(n[0] + 0.5, n[1] + 1, n[2] + 0.5, prof, { village: vil.id, gather: vil.gather, index: here.length + 20 });
      if (e) { vil.lastNewcomer = g.state.day; g.toast('A newcomer arrives in ' + vil.name + '.', 'good'); g.fx.sparkle(e.x, e.y + 1, e.z, [1, 0.9, 0.5], 12); g.emit('villager_arrive', { e }); }
    }
  }
  render(batches, alpha, time) {
    // a thin amber pillar over a village the raid is attacking
    const r = this.raid; if (!r) return;
    const vil = this.byId.get(r.vid); if (!vil) return;
    const g = this.g;
    if (g.world.dim !== 0) return;
    for (let i = 0; i < 6; i++) { const f = (time * 0.5 + i / 6) % 1; batches.glows.push(vil.gather[0] + 0.5 + Math.sin(i * 2.1 + time) * 0.4, vil.gather[1] + 3 + f * 26, vil.gather[2] + 0.5 + Math.cos(i * 1.7) * 0.4, 0.5 + f * 0.8, 1, 0.55, 0.12, 0.5 * (1 - f), SPR.glowdot, 0, 1, 1); }
  }
  save() { return { list: this.list.map(v => ({ id: v.id, rep: v.rep, found: v.found, lastRaid: v.lastRaid, lastNewcomer: v.lastNewcomer, raids: v.raids, info: v.stub ? null : { id: v.id, name: v.name, style: v.style, x: v.x, y: v.y, z: v.z, beds: v.beds, stations: v.stations, farms: v.farms, pens: v.pens, nodes: v.nodes, gather: v.gather, tower: v.tower, well: v.well, notice: v.notice, radius: v.radius, roads: v.roads } })), raid: this.raid ? { vid: this.raid.vid, wave: this.raid.wave, state: this.raid.state } : null }; }
  load(data) {
    this.list = []; this.byId.clear();
    for (const s of data.list || []) { const v = s.info ? this.register(s.info) : null; if (v) { v.rep = s.rep; v.found = s.found; v.lastRaid = s.lastRaid; v.lastNewcomer = s.lastNewcomer; v.raids = s.raids || 0; } }
    this.raid = null; this.g.state.raid = 0;
  }
}
