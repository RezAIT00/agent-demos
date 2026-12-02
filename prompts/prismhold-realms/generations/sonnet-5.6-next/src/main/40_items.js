// ---------------------------------------------------------------------------------------------
// ITEMS, TOOLS, FOOD, POTIONS, RECIPES, SMELTING AND FUEL. Small hand-written definition tables.
// ---------------------------------------------------------------------------------------------
const ITEMS = {};
const ITEM_ORDER = [];
function item(name, label, o = {}) {
  if (ITEMS[name]) { Object.assign(ITEMS[name], o); return ITEMS[name]; }
  const d = Object.assign({ name, label, stack: 64, kind: 'material', cat: 'material' }, o);
  ITEMS[name] = d; ITEM_ORDER.push(name);
  return d;
}
for (const b of PH.BLOCKS) if (!b.noItem) item(b.name, b.label, { kind: 'block', block: b.id, stack: b.maxStack, cat: b.cat });

const TIERS = [
  // name, label, speed, durability, sword damage, colour dark, colour light, craft material
  ['wood', 'Wooden', 2.2, 64, 4, '#7a5430', '#b08a54', '#planks'],
  ['stone', 'Stone', 4, 132, 5, '#5f5f66', '#9a9a9f', '#stonemat'],
  ['copper', 'Copper', 5.2, 200, 5.5, '#9c4f28', '#f0a067', 'copper_ingot'],
  ['iron', 'Iron', 6.5, 280, 6.5, '#8c9096', '#e8eaee', 'iron_ingot'],
  ['embersteel', 'Embersteel', 8.5, 940, 8.5, '#4a1410', '#ff6a2a', 'embersteel_ingot'],
  ['prismite', 'Prismite', 11, 1700, 10, '#3a8a90', '#d0fff4', 'prismite_shard']];
const TOOL_TYPES = [['sword', 'Sword', 0, ['M', 'M', 'S']], ['pickaxe', 'Pickaxe', -2.5, ['MMM', ' S ', ' S ']], ['axe', 'Axe', 0.8, ['MM', 'MS', ' S']], ['shovel', 'Shovel', -2, ['M', 'S', 'S']], ['hoe', 'Hoe', -3.5, ['MM', ' S', ' S']]];
const RECIPES = [];
const shaped = (out, n, pat, key, group) => RECIPES.push({ out, n, pat, key, group: group || 'general' });
const shapeless = (out, n, inputs, group) => RECIPES.push({ out, n, in: inputs, group: group || 'general' });

for (let t = 0; t < TIERS.length; t++) {
  const [tn, tl, speed, dur, dmg, c0, c1, mat] = TIERS[t];
  for (const [type, label, dd, pat] of TOOL_TYPES) {
    const name = tn + '_' + type;
    item(name, tl + ' ' + label, { kind: 'tool', cat: 'tool', stack: 1, tool: { type: type === 'pickaxe' ? 'pick' : type, tier: t + 1, speed, durability: dur }, damage: Math.max(1.5, dmg + dd), icon: [type, c0, c1], attackSpeed: type === 'sword' ? 0.42 : type === 'axe' ? 0.75 : 0.55 });
    shaped(name, 1, pat, { M: mat, S: 'stick' }, 'tool');
  }
}
const ARMOR_SETS = [
  ['leather', 'Leather', [1, 3, 2, 1], 90, '#6a4220', '#a8703c', 'leather'], ['copper', 'Copper', [2, 4, 3, 1], 160, '#9c4f28', '#e89058', 'copper_ingot'],
  ['iron', 'Iron', [2, 6, 5, 2], 240, '#8c9096', '#dfe2e6', 'iron_ingot'], ['gold', 'Gilded', [2, 5, 3, 2], 120, '#b8821c', '#ffe36b', 'gold_ingot'],
  ['embersteel', 'Embersteel', [3, 8, 6, 3], 520, '#4a1410', '#e8562a', 'embersteel_ingot'], ['prismite', 'Prismite', [4, 9, 7, 4], 800, '#3a8a90', '#c8fff0', 'prismite_shard']];
const ARMOR_SLOTS = [['helmet', 'Helmet', ['MMM', 'M M']], ['chestplate', 'Chestplate', ['M M', 'MMM', 'MMM']], ['leggings', 'Leggings', ['MMM', 'M M', 'M M']], ['boots', 'Boots', ['M M', 'M M']]];
for (const [an, al, pts, dur, c0, c1, mat] of ARMOR_SETS) ARMOR_SLOTS.forEach(([sn, sl, pat], i) => {
  const name = an + '_' + sn;
  item(name, al + ' ' + sl, { kind: 'armor', cat: 'tool', stack: 1, armor: { slot: i, points: pts[i], durability: dur, set: an }, icon: [sn, c0, c1] });
  shaped(name, 1, pat, { M: mat }, 'armor');
});

// ---- materials -------------------------------------------------------------------------------
const M = (name, label, icon, o = {}) => item(name, label, Object.assign({ icon }, o));
M('stick', 'Stick', ['stick', '#7a5430', '#b08a54'], { burn: 6 });
M('coal', 'Coal', ['lump', '#17171b', '#44444e'], { burn: 80 });
M('charcoal', 'Charcoal', ['lump', '#241a14', '#4a3a2c'], { burn: 80 });
for (const [n, l, c0, c1] of [['copper', 'Copper', '#9c4f28', '#f0a067'], ['tin', 'Tin', '#8a98a0', '#e2eef2'], ['iron', 'Iron', '#8c9096', '#e8eaee'], ['silver', 'Silver', '#a0aab8', '#f6faff'], ['gold', 'Gold', '#b8821c', '#ffe36b']]) {
  M('raw_' + n, 'Raw ' + l, ['rawore', c0, c1]); M(n + '_ingot', l + ' Ingot', ['ingot', c0, c1]);
}
M('bronze_ingot', 'Bronze Ingot', ['ingot', '#7a501c', '#d8a050']);
M('raw_ember', 'Raw Ember Ore', ['rawore', '#5a1408', '#ff8a2a']);
M('ember_crystal', 'Ember Crystal', ['shard', '#a82a08', '#ffb04a']);
M('embersteel_ingot', 'Embersteel Ingot', ['ingot', '#4a1410', '#ff6a2a']);
M('raw_prismite', 'Raw Prismite', ['rawore', '#2a6a70', '#a0fff0']);
M('prismite_shard', 'Prismite Shard', ['shard', '#3a9aa0', '#e0fffa']);
M('sapphire', 'Sapphire', ['gem', '#1a3a9a', '#7aa8ff']); M('ruby', 'Ruby', ['gem', '#8a0a28', '#ff6a86']);
M('amber', 'Amber', ['gem', '#b06a08', '#ffc94d']); M('quartz', 'Quartz', ['shard', '#b8aab4', '#ffffff']);
M('geode_shard', 'Geode Shard', ['shard', '#5a2ea0', '#c8a0ff']);
M('sparkdust', 'Sparkdust', ['dust', '#0e8a82', '#8cfff0'], { place: 'spark_wire' });
M('clay_ball', 'Clay Ball', ['ball', '#7a808c', '#bdc1ca']); M('brick', 'Brick', ['ingot', '#7e3e2c', '#ac6048']);
M('flint', 'Flint', ['shard', '#26262c', '#6a6a74']); M('string', 'String', ['string', '#b8bcc4', '#ffffff']);
M('feather', 'Feather', ['feather', '#b8bcc4', '#ffffff']); M('owl_feather', 'Owl Feather', ['feather', '#7a5a38', '#d8c098']);
M('leather', 'Leather', ['hide', '#6a4220', '#a8703c']); M('bone', 'Bone', ['bone', '#c8bc9c', '#f2ecd8']);
M('bone_meal', 'Bone Meal', ['dust', '#c8c4b4', '#ffffff'], { use: 'fertilise' });
M('blast_powder', 'Blast Powder', ['dust', '#3a3438', '#8a7c84']);
M('paper', 'Paper', ['paper', '#d8ccb0', '#fffaf0']); M('book', 'Book', ['book', '#7a2c24', '#e8dcbc']);
M('egg', 'Egg', ['egg', '#d8c8a8', '#fff4dc'], { stack: 16, use: 'throw' });
M('snowball', 'Snowball', ['ball', '#c9d6e6', '#ffffff'], { stack: 16, use: 'throw' });
M('rabbit_foot', 'Hare Foot', ['hide', '#8a6a48', '#c8a888']); M('turtle_scute', 'Turtle Scute', ['shell', '#2a6a3a', '#8ac86a']);
M('ink_sac', 'Ink Sac', ['ball', '#0c0c12', '#34303f']); M('tree_resin', 'Tree Resin', ['ball', '#8a5a08', '#e8a830']);
M('honeycomb', 'Honeycomb', ['comb', '#b87408', '#ffe080']); M('rope', 'Rope', ['string', '#8a6c34', '#d8bc74']);
M('shell', 'Shell', ['shell', '#c88a8a', '#ffe0d8']);
// creature drops
M('gloam_essence', 'Gloam Essence', ['wisp', '#1a1230', '#8a6ac8']); M('rattle_bone', 'Rattle Bone', ['bone', '#a89c7c', '#e8e0c8']);
M('chitin', 'Chitin', ['shell', '#4a1c10', '#a84a28']); M('spore_sac', 'Spore Sac', ['ball', '#6a2a8a', '#d890f0']);
M('bog_moss', 'Bog Moss', ['dust', '#2a4a14', '#7aa83a']); M('frost_core', 'Frost Core', ['core', '#3a78b0', '#d0f0ff']);
M('kelp_fiber', 'Kelp Fibre', ['string', '#2a5a1c', '#6aa83c']); M('ash_fang', 'Ash Fang', ['bone', '#3a3230', '#c8b8a8']);
M('wisp_ash', 'Wisp Ash', ['dust', '#a83808', '#ffd060']); M('void_silk', 'Void Silk', ['string', '#3a2a7a', '#c8b8ff']);
M('raider_token', 'Raider Token', ['mask', '#3a1c18', '#d8c898']); M('venom_gland', 'Venom Gland', ['ball', '#2a5a08', '#a8e83a']);
// boss relics
M('heartwood', 'Heartwood', ['relic', '#2a4a14', '#9cff4a'], { stack: 1, relic: 1 });
M('resonant_core', 'Resonant Core', ['core', '#3a2a6a', '#9affe8'], { stack: 1, relic: 1, place: 'keystone' });
M('tidepearl', 'Tidepearl', ['ball', '#0a6a8a', '#c0fff8'], { stack: 1, relic: 1 });
M('crown_ember', 'Crown Ember', ['relic', '#8a1c04', '#ffb040'], { stack: 1, relic: 1 });
M('heralds_horn', "Herald's Horn", ['horn', '#5a4020', '#e8d098'], { stack: 1, use: 'horn' });
M('prism_heart', 'Prism Heart', ['prism', '#ff8ac8', '#ffffff'], { stack: 1 });
item('moth_glider', 'Moth-wing Glider', { icon: ['wing', '#4a3a8a', '#e0d8ff'], stack: 1, kind: 'armor', cat: 'tool', armor: { slot: 1, points: 2, durability: 2000, set: 'glider', glider: true } });

// ---- food -------------------------------------------------------------------------------------
const food = (name, label, hunger, sat, icon, o = {}) => item(name, label, Object.assign({ kind: 'food', cat: 'food', food: { hunger, sat }, icon }, o));
food('apple', 'Apple', 4, 2.4, ['apple', '#9a1a14', '#e8483a']);
food('bread', 'Bread', 5, 6, ['bread', '#9a621c', '#e0a850']);
food('carrot', 'Carrot', 3, 3.6, ['carrot', '#c85a0c', '#ff9a34'], { plant: 'carrot_crop' });
food('golden_carrot', 'Golden Carrot', 6, 14, ['carrot', '#c8901c', '#ffe36b']);
food('potato', 'Potato', 1, 0.6, ['potato', '#9a7a48', '#d8b878'], { plant: 'potato_crop' });
food('baked_potato', 'Baked Potato', 5, 6, ['potato', '#a8641c', '#f0b04c']);
food('beet', 'Beet', 2, 2.4, ['beet', '#6a0c24', '#b82a4c']);
food('beet_soup', 'Beet Soup', 6, 7.2, ['bowl', '#7a4a20', '#b82a4c'], { stack: 1, leaves: 'bowl' });
food('berries', 'Berries', 2, 1.2, ['berry', '#7a0c20', '#e8345c'], { plant: 'berry_bush' });
food('glow_berries', 'Glow Berries', 2, 1.2, ['berry', '#b86a08', '#ffd048'], { effect: ['night_vision', 8] });
food('melon_slice', 'Melon Slice', 2, 1.2, ['slice', '#3a5c14', '#e8484a']);
food('pumpkin_pie', 'Pumpkin Pie', 8, 4.8, ['pie', '#9a5a14', '#f09a30']);
food('mushroom_stew', 'Mushroom Stew', 6, 7.2, ['bowl', '#7a4a20', '#b89a78'], { stack: 1, leaves: 'bowl' });
food('trail_mix', 'Trail Mix', 4, 8, ['dust', '#6a3a14', '#e8b85c']);
food('honey_bottle', 'Honey Bottle', 6, 1.2, ['potion', '#b87408', '#ffc030'], { stack: 16, leaves: 'glass_bottle' });
food('berry_jam', 'Berry Jam', 5, 5, ['potion', '#6a0c20', '#d82a50'], { leaves: 'glass_bottle' });
food('honey_cake', 'Honey Cake', 9, 8, ['pie', '#b8801c', '#ffd870']);
food('dried_kelp', 'Dried Kelp', 1, 0.6, ['slice', '#1c2a0c', '#3a5a1c']);
for (const [n, l, h, s, ch, cs, c0, c1] of [['mutton', 'Mutton', 2, 1.2, 6, 9.6, '#a82c3a', '#e86a6a'], ['beef', 'Beef', 3, 1.8, 8, 12.8, '#8a1c1c', '#d0483c'], ['pork', 'Pork', 3, 1.8, 8, 12.8, '#c85a6a', '#f0a0a0'], ['chicken', 'Chicken', 2, 1.2, 6, 7.2, '#c8907a', '#f4c8b0'], ['rabbit', 'Rabbit', 3, 1.8, 5, 6, '#b8685a', '#e8a090'], ['venison', 'Venison', 3, 1.8, 7, 11, '#6a1418', '#a8343c'], ['fish', 'Fish', 2, 0.4, 5, 6, '#5a7a8a', '#b0d0e0']]) {
  food('raw_' + n, 'Raw ' + l, h, s, [n === 'fish' ? 'fish' : 'meat', c0, c1]);
  food('cooked_' + n, 'Cooked ' + l, ch, cs, [n === 'fish' ? 'fish' : 'meat', '#5a2a10', '#c87a34']);
}
food('rotten_scrap', 'Spoiled Scrap', 2, 0.2, ['meat', '#3a4a1c', '#7a8a4a'], { effect: ['hunger', 12] });
M('grain', 'Grain', ['grain', '#a88a28', '#f0d060']); M('seeds', 'Grain Seeds', ['seeds', '#4a6a1c', '#9ac84a'], { plant: 'grain_crop' });
M('beet_seeds', 'Beet Seeds', ['seeds', '#5a2a2c', '#a86a58'], { plant: 'beet_crop' });
M('pumpkin_seeds', 'Pumpkin Seeds', ['seeds', '#c8b878', '#fff0c0'], { plant: 'pumpkin_stem' });
M('melon_seeds', 'Melon Seeds', ['seeds', '#2a2418', '#6a5a3a'], { plant: 'melon_stem' });
M('sugar', 'Sugar', ['dust', '#d8d8e0', '#ffffff']); M('flour', 'Flour', ['dust', '#d8c8a0', '#fff4d8']);

// ---- dyes --------------------------------------------------------------------------------------
for (const [n, c] of PH.DYES) M('dye_' + n, n.replace('light', 'light ').replace(/\b\w/g, a => a.toUpperCase()) + ' Dye', ['dust', PH.shade(c, -0.25), PH.shade(c, 0.2)], { dye: n, cat: 'colour' });

// ---- gear --------------------------------------------------------------------------------------
const gear = (name, label, icon, o) => item(name, label, Object.assign({ kind: 'gear', cat: 'tool', stack: 1, icon }, o));
gear('bow', 'Bow', ['bow', '#6a4220', '#c89458'], { use: 'bow', durability: 384 });
gear('crossbow', 'Crossbow', ['crossbow', '#5a4430', '#a8aeb8'], { use: 'crossbow', durability: 440 });
gear('wood_spear', 'Throwing Spear', ['spear', '#6a4a24', '#c8a064'], { use: 'spear', damage: 7, durability: 40, stack: 8 });
gear('iron_spear', 'Iron Spear', ['spear', '#6a4a24', '#e8eaee'], { use: 'spear', damage: 10, durability: 90, stack: 8 });
gear('shield', 'Shield', ['shield', '#6a4a24', '#b8bcc4'], { use: 'shield', durability: 336 });
gear('shears', 'Shears', ['shears', '#8c9096', '#e8eaee'], { use: 'shears', durability: 238 });
gear('fishing_rod', 'Fishing Rod', ['rod', '#6a4a24', '#d8d8e0'], { use: 'fish', durability: 64 });
gear('sparker', 'Flint Sparker', ['sparker', '#5a5a64', '#ffb040'], { use: 'ignite', durability: 64 });
item('arrow', 'Arrow', { icon: ['arrow', '#6a4a24', '#d0d4dc'], cat: 'tool' });
item('bolt', 'Crossbow Bolt', { icon: ['arrow', '#3a3a40', '#e8b040'], cat: 'tool' });
gear('bucket', 'Bucket', ['bucket', '#8c9096', '#d0d4dc'], { use: 'bucket', stack: 16 });
gear('water_bucket', 'Water Bucket', ['bucket', '#8c9096', '#3b7dc0'], { use: 'pour', fluid: 'water' });
gear('lava_bucket', 'Lava Bucket', ['bucket', '#8c9096', '#f98a12'], { use: 'pour', fluid: 'lava', burn: 1000 });
gear('milk_bucket', 'Milk Bucket', ['bucket', '#8c9096', '#f4f4ec'], { use: 'drink', clears: true });
item('bowl', 'Bowl', { icon: ['bowl', '#7a5430', '#a87c4a'] });
item('glass_bottle', 'Glass Bottle', { icon: ['bottle', '#8ab8c8', '#e8f6f8'], use: 'fill' });
gear('compass', 'Compass', ['compass', '#9a7020', '#ff5040'], { use: 'compass' });
gear('clock', 'Clock', ['clock', '#b8821c', '#4a6ac8'], { use: 'clock' });
gear('blank_map', 'Blank Map', ['map', '#a89470', '#e8dcbc'], { use: 'makemap', stack: 16 });
gear('filled_map', 'Map', ['map', '#6a8a48', '#e8dcbc'], { use: 'map' });
gear('archive_compass', 'Archive Compass', ['compass', '#3a2a6a', '#9affe8'], { use: 'archive' });
gear('lead', 'Lead', ['lead', '#8a6c34', '#d8bc74'], { use: 'lead', stack: 16 });
gear('saddle', 'Saddle', ['saddle', '#5a3418', '#a8703c'], { use: 'saddle' });
gear('writable_book', 'Book and Quill', ['book', '#3a2a5a', '#e8dcbc'], { use: 'write' });
for (const w of ['oak', 'spruce', 'birch', 'jungle', 'mangrove']) gear(w + '_boat', w[0].toUpperCase() + w.slice(1) + ' Boat', ['boat', '#5a3a18', '#b08a54'], { use: 'boat', wood: w });
gear('minecart', 'Minecart', ['cart', '#55585f', '#a0a4ac'], { use: 'cart', cart: 'minecart' });
gear('chest_cart', 'Cart with Chest', ['cart', '#55585f', '#aa7430'], { use: 'cart', cart: 'chest' });

// ---- potions -----------------------------------------------------------------------------------
const POTIONS = [
  ['healing', 'Healing', '#e8304a', 'honeycomb', 0], ['speed', 'Swiftness', '#58c8ff', 'sugar', 90], ['strength', 'Strength', '#c8282a', 'ember_crystal', 90],
  ['night_vision', 'Night Sight', '#3a3ac8', 'glow_berries', 180], ['water_breathing', 'Water Breathing', '#2ab8a8', 'turtle_scute', 180], ['fire_resistance', 'Fire Resistance', '#f08a18', 'wisp_ash', 180],
  ['invisibility', 'Invisibility', '#a8b0c0', 'gloam_essence', 90], ['leaping', 'Leaping', '#7ae83a', 'rabbit_foot', 90], ['slow_falling', 'Slow Falling', '#f4ecd0', 'owl_feather', 90]];
item('water_bottle', 'Water Bottle', { icon: ['potion', '#1d4f8c', '#5aa0e0'], stack: 3, cat: 'brew' });
item('tonic_base', 'Tonic Base', { icon: ['potion', '#4a5a2a', '#a8c85a'], stack: 3, cat: 'brew' });
for (const [n, l, c, ing, dur] of POTIONS) item('potion_' + n, 'Potion of ' + l, { kind: 'potion', cat: 'brew', stack: 3, icon: ['potion', PH.shade(c, -0.35), c], potion: { effect: n, dur }, leaves: 'glass_bottle' });
// brewing: input bottle + ingredient -> output
const BREWS = { 'water_bottle+sugar': 'potion_speed', 'water_bottle+grain': 'tonic_base', 'water_bottle+bog_moss': 'tonic_base', 'water_bottle+spore_sac': 'tonic_base' };
for (const [n, , , ing] of POTIONS) BREWS['tonic_base+' + ing] = 'potion_' + n;

// ---- fuel values (seconds) ----------------------------------------------------------------------
for (const name of ITEM_ORDER) {
  const d = ITEMS[name];
  if (/_log$|_planks$|^crafting_table$|^bookshelf$|^chest$|^barrel$|^composter$/.test(name)) d.burn = 15;
  if (/_slab$|_stairs$|_fence$|_door$|_trapdoor$|_boat$/.test(name) && !/stone|cobble|sandstone|brick|tile|basalt|pale/.test(name)) d.burn = 10;
  if (/_sapling$/.test(name)) d.burn = 5;
}
ITEMS.coal_block.burn = 800; ITEMS.hay_bale.burn = 20; ITEMS.scaffolding.burn = 5; ITEMS.ladder.burn = 10;

// ---- recipes ------------------------------------------------------------------------------------
const TAGS = {
  planks: PH.WOODS.map(w => w[0] + '_planks'), logs: PH.WOODS.map(w => w[0] + '_log'), wool: PH.DYES.map(d => d[0] + '_wool'),
  stonemat: ['cobblestone', 'cobbled_slate'], coals: ['coal', 'charcoal'], flowers: PH.FLOWERS.map(f => f[0]), mushrooms: ['brown_mushroom', 'red_mushroom', 'glowcap'],
};
for (const [w] of PH.WOODS) {
  shapeless(w + '_planks', 4, [w + '_log'], 'wood');
  shaped(w + '_door', 3, ['MM', 'MM', 'MM'], { M: w + '_planks' }, 'wood');
  shaped(w + '_trapdoor', 2, ['MMM', 'MMM'], { M: w + '_planks' }, 'wood');
}
for (const w of ['oak', 'spruce', 'birch', 'gloam', 'acacia', 'jungle', 'cherry', 'mangrove']) shaped(w + '_fence', 3, ['MSM', 'MSM'], { M: w + '_planks', S: 'stick' }, 'wood');
for (const [n, base] of PH.SHAPED) { shaped(n + '_stairs', 4, ['M  ', 'MM ', 'MMM'], { M: base }, 'building'); shaped(n + '_slab', 6, ['MMM'], { M: base }, 'building'); }
shaped('stick', 4, ['M', 'M'], { M: '#planks' }, 'wood');
shaped('crafting_table', 1, ['MM', 'MM'], { M: '#planks' }, 'utility');
shaped('furnace', 1, ['MMM', 'M M', 'MMM'], { M: '#stonemat' }, 'utility');
shaped('kiln', 1, ['BBB', 'BFB', 'BBB'], { B: 'brick', F: 'furnace' }, 'utility');
shaped('chest', 1, ['MMM', 'M M', 'MMM'], { M: '#planks' }, 'utility');
shaped('barrel', 1, ['MSM', 'M M', 'MSM'], { M: '#planks', S: 'stick' }, 'utility');
shaped('torch', 4, ['C', 'S'], { C: '#coals', S: 'stick' }, 'utility');
shaped('lantern', 1, ['III', 'ITI', 'III'], { I: 'tin_ingot', T: 'torch' }, 'utility');
shaped('ladder', 3, ['S S', 'SSS', 'S S'], { S: 'stick' }, 'utility');
shaped('scaffolding', 6, ['RSR', 'R R', 'R R'], { R: 'reeds', S: 'string' }, 'utility');
shaped('scaffolding', 4, ['SSS', 'S S', 'S S'], { S: 'stick' }, 'utility');
shaped('sign', 3, ['MMM', 'MMM', ' S '], { M: '#planks', S: 'stick' }, 'utility');
shaped('bed', 1, ['WWW', 'MMM'], { W: '#wool', M: '#planks' }, 'utility');
shaped('anvil', 1, ['BBB', ' I ', 'III'], { B: 'iron_block', I: 'iron_ingot' }, 'utility');
shaped('inscribing_table', 1, [' B ', 'QGQ', 'GGG'], { B: 'book', Q: 'quartz', G: 'glassrock' }, 'utility');
shaped('inscribing_table', 1, [' B ', 'QSQ', 'SSS'], { B: 'book', Q: 'sapphire', S: 'slate' }, 'utility');
shaped('alchemy_stand', 1, [' G ', 'CCC'], { G: 'glass_bottle', C: '#stonemat' }, 'utility');
shaped('composter', 1, ['M M', 'M M', 'MMM'], { M: '#planks' }, 'farming');
shaped('bookshelf', 1, ['MMM', 'BBB', 'MMM'], { M: '#planks', B: 'book' }, 'building');
shaped('loom', 1, ['SS', 'MM'], { S: 'string', M: '#planks' }, 'utility');
shaped('mason_bench', 1, [' I ', 'SSS'], { I: 'copper_ingot', S: 'stone' }, 'utility');
shaped('map_table', 1, ['PP', 'MM', 'MM'], { P: 'paper', M: '#planks' }, 'utility');
shaped('lectern', 1, ['MMM', ' B ', ' M '], { M: '#planks', B: 'bookshelf' }, 'utility');
shaped('sawhorse', 1, [' I ', 'MMM', 'S S'], { I: 'iron_ingot', M: '#planks', S: 'stick' }, 'utility');
shaped('shearing_post', 1, ['I', 'M', 'M'], { I: 'shears', M: '#logs' }, 'utility');
shaped('herb_rack', 1, ['SSS', 'F F', 'MMM'], { S: 'stick', F: '#flowers', M: '#planks' }, 'utility');
shaped('smith_anvil', 1, ['III', ' I ', 'III'], { I: 'copper_ingot' }, 'utility');
shaped('notice_board', 1, ['MMM', 'MPM', 'S S'], { M: '#planks', P: 'paper', S: 'stick' }, 'utility');
shaped('bell', 1, [' S ', 'BBB', 'B B'], { S: 'stick', B: 'bronze_ingot' }, 'utility');
shaped('hearth', 1, [' S ', 'LLL', 'CCC'], { S: 'sparker', L: '#logs', C: 'cobblestone' }, 'utility');
shaped('stone_bricks', 4, ['MM', 'MM'], { M: 'stone' }, 'building');
shaped('mossy_stone_bricks', 1, ['MV'], { M: 'stone_bricks', V: 'vine' }, 'building');
shapeless('mossy_cobblestone', 1, ['cobblestone', 'moss_block'], 'building');
shaped('chiseled_stone', 1, ['M', 'M'], { M: 'stone_brick_slab' }, 'building');
shaped('slate_bricks', 4, ['MM', 'MM'], { M: 'slate' }, 'building');
shaped('cut_sandstone', 4, ['MM', 'MM'], { M: 'sandstone' }, 'building');
shaped('sandstone', 1, ['MM', 'MM'], { M: 'sand' }, 'building');
shaped('red_sandstone', 1, ['MM', 'MM'], { M: 'red_sand' }, 'building');
shaped('ash_bricks', 4, ['MM', 'MM'], { M: 'ash_block' }, 'building');
shaped('basalt_bricks', 4, ['MM', 'MM'], { M: 'basalt' }, 'building');
shaped('pale_bricks', 4, ['MM', 'MM'], { M: 'pale_stone' }, 'building');
shaped('pale_pillar', 2, ['M', 'M'], { M: 'pale_bricks' }, 'building');
shaped('tide_bricks', 4, ['SQ', 'QS'], { S: 'shell', Q: 'quartz' }, 'building');
shaped('gate_frame', 2, ['BEB', 'EBE', 'BEB'], { B: 'basalt_bricks', E: 'flint' }, 'building');
shaped('thatch', 2, ['GG', 'GG'], { G: 'grain' }, 'building');
shaped('hay_bale', 1, ['GGG', 'GGG', 'GGG'], { G: 'grain' }, 'building');
shapeless('grain', 9, ['hay_bale'], 'farming');
shaped('whitewash', 4, ['SC', 'CS'], { S: 'sand', C: 'clay_ball' }, 'building');
shaped('adobe', 4, ['CS', 'SG'], { C: 'clay_ball', S: 'sand', G: 'grain' }, 'building');
shaped('roof_tiles', 4, ['BB', 'BB'], { B: 'brick' }, 'building');
shaped('slate_tiles', 4, ['SS', 'SS'], { S: 'slate_bricks' }, 'building');
shaped('clay_block', 1, ['CC', 'CC'], { C: 'clay_ball' }, 'building');
shaped('snow_block', 1, ['SS', 'SS'], { S: 'snowball' }, 'building');
shaped('snow_layer', 6, ['SSS'], { S: 'snow_block' }, 'building');
shapeless('packed_ice', 1, ['ice', 'ice'], 'building');
shaped('blue_ice', 1, ['II', 'II'], { I: 'packed_ice' }, 'building');
shaped('glass_pane', 16, ['GGG', 'GGG'], { G: 'glass' }, 'building');
shaped('coarse_dirt', 4, ['DG', 'GD'], { D: 'dirt', G: 'gravel' }, 'building');
shaped('moss_carpet', 3, ['MM'], { M: 'moss_block' }, 'building');
shaped('rope_block', 1, ['RR', 'RR'], { R: 'rope' }, 'building');
shaped('bone_block', 1, ['BBB', 'BBB', 'BBB'], { B: 'bone_meal' }, 'building');
shaped('honeycomb_block', 1, ['HH', 'HH'], { H: 'honeycomb' }, 'building');
shaped('bee_hive', 1, ['MMM', 'HHH', 'MMM'], { M: '#planks', H: 'honeycomb' }, 'farming');
for (const [m, block] of [['copper_ingot', 'copper_block'], ['tin_ingot', 'tin_block'], ['iron_ingot', 'iron_block'], ['silver_ingot', 'silver_block'], ['gold_ingot', 'gold_block'], ['bronze_ingot', 'bronze_block'], ['embersteel_ingot', 'embersteel_block'], ['prismite_shard', 'prismite_block'], ['sapphire', 'sapphire_block'], ['ruby', 'ruby_block'], ['amber', 'amber_block'], ['coal', 'coal_block']]) {
  shaped(block, 1, ['MMM', 'MMM', 'MMM'], { M: m }, 'storage'); shapeless(m, 9, [block], 'storage');
}
shaped('quartz_block', 1, ['QQ', 'QQ'], { Q: 'quartz' }, 'building');
shapeless('bronze_ingot', 4, ['copper_ingot', 'copper_ingot', 'copper_ingot', 'tin_ingot'], 'material');
shapeless('embersteel_ingot', 1, ['ember_crystal', 'iron_ingot'], 'material');
shaped('paper', 3, ['RRR'], { R: 'reeds' }, 'material');
shapeless('book', 1, ['paper', 'paper', 'paper', 'leather'], 'material');
shaped('leather', 1, ['KK', 'KK'], { K: 'kelp_fiber' }, 'material');
shaped('string', 2, ['KK'], { K: 'kelp_fiber' }, 'material');
shaped('string', 1, ['F', 'F'], { F: 'fern' }, 'material');
shaped('rope', 2, ['S', 'S', 'S'], { S: 'string' }, 'material');
shapeless('bone_meal', 3, ['bone'], 'material');
shapeless('bone_meal', 3, ['rattle_bone'], 'material');
shapeless('blast_powder', 2, ['coal', 'flint', 'sand'], 'material');
shapeless('flint', 1, ['gravel', 'gravel', 'gravel'], 'material');
shapeless('sugar', 1, ['reeds'], 'food');
shapeless('flour', 1, ['grain'], 'food');
shaped('bread', 1, ['GGG'], { G: 'grain' }, 'food');
shapeless('pumpkin_pie', 1, ['pumpkin', 'sugar', 'egg'], 'food');
shapeless('mushroom_stew', 1, ['brown_mushroom', 'red_mushroom', 'bowl'], 'food');
shapeless('beet_soup', 1, ['beet', 'beet', 'beet', 'bowl'], 'food');
shapeless('trail_mix', 2, ['berries', 'grain', 'apple'], 'food');
shapeless('berry_jam', 1, ['berries', 'berries', 'sugar', 'glass_bottle'], 'food');
shapeless('honey_cake', 1, ['honey_bottle', 'flour', 'egg'], 'food');
shaped('golden_carrot', 1, ['GGG', 'GCG', 'GGG'], { G: 'gold_ingot', C: 'carrot' }, 'food');
shaped('bowl', 4, ['M M', ' M '], { M: '#planks' }, 'material');
shapeless('pumpkin_seeds', 4, ['pumpkin'], 'farming');
shapeless('melon_seeds', 1, ['melon_slice'], 'farming');
shaped('melon', 1, ['MMM', 'MMM', 'MMM'], { M: 'melon_slice' }, 'farming');
shapeless('beet_seeds', 2, ['beet'], 'farming');
shaped('jack_lantern', 1, ['P', 'T'], { P: 'pumpkin', T: 'torch' }, 'utility');
shaped('tide_lamp', 2, ['SQS', 'QGQ', 'SQS'], { S: 'shell', Q: 'quartz', G: 'glass' }, 'utility');
shaped('shroomlight', 1, ['GG', 'GG'], { G: 'glowcap' }, 'utility');
shapeless('brown_cap', 1, ['brown_mushroom', 'brown_mushroom', 'brown_mushroom', 'brown_mushroom'], 'building');
// gear
shaped('bow', 1, [' ST', 'S T', ' ST'], { S: 'stick', T: 'string' }, 'tool');
shaped('crossbow', 1, ['SIS', 'T T', ' S '], { S: 'stick', I: 'iron_ingot', T: 'string' }, 'tool');
shaped('arrow', 4, ['F', 'S', 'E'], { F: 'flint', S: 'stick', E: 'feather' }, 'tool');
shaped('bolt', 4, ['I', 'S'], { I: 'copper_ingot', S: 'stick' }, 'tool');
shaped('wood_spear', 2, ['  F', ' S ', 'S  '], { F: 'flint', S: 'stick' }, 'tool');
shaped('iron_spear', 2, ['  I', ' S ', 'S  '], { I: 'iron_ingot', S: 'stick' }, 'tool');
shaped('shield', 1, ['MIM', 'MMM', ' M '], { M: '#planks', I: 'iron_ingot' }, 'tool');
shaped('shears', 1, [' I', 'I '], { I: 'iron_ingot' }, 'tool');
shaped('shears', 1, [' I', 'I '], { I: 'copper_ingot' }, 'tool');
shaped('fishing_rod', 1, ['  S', ' ST', 'S T'], { S: 'stick', T: 'string' }, 'tool');
shapeless('sparker', 1, ['iron_ingot', 'flint'], 'tool');
shapeless('sparker', 1, ['copper_ingot', 'flint'], 'tool');
shaped('bucket', 1, ['I I', ' I '], { I: 'iron_ingot' }, 'tool');
shaped('bucket', 1, ['T T', ' T '], { T: 'tin_ingot' }, 'tool');
shaped('glass_bottle', 3, ['G G', ' G '], { G: 'glass' }, 'brew');
shaped('compass', 1, [' I ', 'IRI', ' I '], { I: 'iron_ingot', R: 'sparkdust' }, 'tool');
shaped('compass', 1, [' T ', 'TCT', ' T '], { T: 'tin_ingot', C: 'copper_ingot' }, 'tool');
shaped('clock', 1, [' G ', 'GRG', ' G '], { G: 'gold_ingot', R: 'sparkdust' }, 'tool');
shaped('clock', 1, [' B ', 'BQB', ' B '], { B: 'bronze_ingot', Q: 'quartz' }, 'tool');
shaped('blank_map', 1, ['PPP', 'PCP', 'PPP'], { P: 'paper', C: 'compass' }, 'tool');
shapeless('writable_book', 1, ['book', 'feather', 'ink_sac'], 'tool');
shaped('lead', 2, ['RR ', 'RT ', '  R'], { R: 'string', T: 'tree_resin' }, 'tool');
shaped('saddle', 1, ['LLL', 'L L', 'I I'], { L: 'leather', I: 'iron_ingot' }, 'tool');
for (const w of ['oak', 'spruce', 'birch', 'jungle', 'mangrove']) shaped(w + '_boat', 1, ['M M', 'MMM'], { M: w + '_planks' }, 'transport');
shaped('minecart', 1, ['I I', 'III'], { I: 'iron_ingot' }, 'transport');
shapeless('chest_cart', 1, ['minecart', 'chest'], 'transport');
shaped('rail', 16, ['I I', 'ISI', 'I I'], { I: 'iron_ingot', S: 'stick' }, 'transport');
shaped('rail', 8, ['C C', 'CSC', 'C C'], { C: 'copper_ingot', S: 'stick' }, 'transport');
shaped('powered_rail', 6, ['G G', 'GSG', 'GRG'], { G: 'gold_ingot', S: 'stick', R: 'sparkdust' }, 'transport');
shaped('powered_rail', 3, ['B B', 'BSB', 'BRB'], { B: 'bronze_ingot', S: 'stick', R: 'sparkdust' }, 'transport');
// engineering
shaped('spark_torch', 1, ['R', 'S'], { R: 'sparkdust', S: 'stick' }, 'engineering');
shaped('lever', 1, ['S', 'C'], { S: 'stick', C: 'cobblestone' }, 'engineering');
shapeless('stone_button', 1, ['stone'], 'engineering');
shaped('pressure_plate', 1, ['SS'], { S: 'stone' }, 'engineering');
shaped('daylight_sensor', 1, ['GGG', 'QQQ', 'MMM'], { G: 'glass', Q: 'quartz', M: '#planks' }, 'engineering');
shaped('relay', 1, ['TRT', 'SSS'], { T: 'spark_torch', R: 'sparkdust', S: 'stone' }, 'engineering');
shaped('spark_lamp', 1, [' R ', 'RGR', ' R '], { R: 'sparkdust', G: 'glass' }, 'engineering');
shaped('piston', 1, ['MMM', 'CIC', 'CRC'], { M: '#planks', C: 'cobblestone', I: 'iron_ingot', R: 'sparkdust' }, 'engineering');
shaped('piston', 1, ['MMM', 'CBC', 'CRC'], { M: '#planks', C: 'cobblestone', B: 'bronze_ingot', R: 'sparkdust' }, 'engineering');
shapeless('sticky_piston', 1, ['piston', 'tree_resin'], 'engineering');
shapeless('sticky_piston', 1, ['piston', 'honeycomb'], 'engineering');
shaped('dispenser', 1, ['CCC', 'CBC', 'CRC'], { C: 'cobblestone', B: 'bow', R: 'sparkdust' }, 'engineering');
shaped('hopper', 1, ['I I', 'IHI', ' I '], { I: 'iron_ingot', H: 'chest' }, 'engineering');
shaped('note_block', 1, ['MMM', 'MRM', 'MMM'], { M: '#planks', R: 'sparkdust' }, 'engineering');
shaped('powder_keg', 1, ['PSP', 'SPS', 'PSP'], { P: 'blast_powder', S: 'sand' }, 'engineering');
shaped('powder_keg', 1, ['MPM', 'PPP', 'MPM'], { M: '#planks', P: 'blast_powder' }, 'engineering');
// legendary
shaped('archive_compass', 1, [' H ', 'TCE', ' A '], { H: 'heartwood', T: 'tidepearl', C: 'compass', E: 'crown_ember', A: 'amber_block' }, 'legend');
shaped('relic_socket', 1, ['PBP', 'B B', 'PBP'], { P: 'pale_bricks', B: 'basalt_bricks' }, 'legend');
shaped('prism_lantern', 1, ['SQS', 'QHQ', 'SGS'], { S: 'silver_ingot', Q: 'quartz', H: 'prism_heart', G: 'glassrock' }, 'legend');
// dyes and colours
const DYE_SOURCES = { white: ['bone_meal', 'snowdrop'], lightgray: ['whitedaisy'], black: ['ink_sac', 'inkbloom'], brown: ['goldpuff'], red: ['redwick', 'beet'], orange: ['emberlily'], yellow: ['sunpetal'], lime: ['mintsprig'], cyan: ['marshbell'], lightblue: ['cornstar'], blue: ['bluecup'], purple: ['foxspire'], magenta: ['violet'], pink: ['rosemallow'] };
for (const c in DYE_SOURCES) for (const src of DYE_SOURCES[c]) shapeless('dye_' + c, 1, [src], 'colour');
shapeless('dye_gray', 2, ['dye_black', 'dye_white'], 'colour');
shapeless('dye_lightgray', 3, ['dye_black', 'dye_white', 'dye_white'], 'colour');
shapeless('dye_orange', 2, ['dye_red', 'dye_yellow'], 'colour');
shapeless('dye_pink', 2, ['dye_red', 'dye_white'], 'colour');
shapeless('dye_purple', 2, ['dye_red', 'dye_blue'], 'colour');
shapeless('dye_lightblue', 2, ['dye_blue', 'dye_white'], 'colour');
shapeless('dye_lime', 2, ['dye_green', 'dye_white'], 'colour');
shapeless('dye_cyan', 2, ['dye_blue', 'dye_green'], 'colour');
for (const [n] of PH.DYES) {
  shapeless(n + '_wool', 1, ['#wool', 'dye_' + n], 'colour');
  shaped(n + '_terracotta', 8, ['TTT', 'TDT', 'TTT'], { T: 'terracotta', D: 'dye_' + n }, 'colour');
  shaped(n + '_glass', 8, ['GGG', 'GDG', 'GGG'], { G: 'glass', D: 'dye_' + n }, 'colour');
}
shaped('white_wool', 1, ['SS', 'SS'], { S: 'string' }, 'material');

// ---- smelting ----------------------------------------------------------------------------------
const SMELT = {};
const smelt = (input, out, xp = 0.3, kiln = false) => { SMELT[input] = { out, xp, kiln }; };
for (const n of ['copper', 'tin', 'iron', 'silver', 'gold']) smelt('raw_' + n, n + '_ingot', 0.8, true);
smelt('raw_ember', 'ember_crystal', 1.4, true); smelt('raw_prismite', 'prismite_shard', 2, true);
smelt('sand', 'glass', 0.1, true); smelt('red_sand', 'glass', 0.1, true); smelt('cobblestone', 'stone', 0.1, true); smelt('cobbled_slate', 'slate', 0.1, true);
smelt('stone_bricks', 'cracked_stone_bricks', 0.1, true); smelt('clay_ball', 'brick', 0.2, true); smelt('clay_block', 'terracotta', 0.3, true);
smelt('cactus', 'dye_green', 0.2); smelt('kelp', 'dried_kelp', 0.1); smelt('potato', 'baked_potato', 0.35);
for (const n of ['mutton', 'beef', 'pork', 'chicken', 'rabbit', 'venison', 'fish']) smelt('raw_' + n, 'cooked_' + n, 0.35);
for (const [w] of PH.WOODS) smelt(w + '_log', 'charcoal', 0.15);
smelt('quartz_ore', 'quartz', 0.6, true); smelt('amber_ore', 'amber', 0.6, true);

// ---- helpers ------------------------------------------------------------------------------------
const tagMatch = (want, name) => want[0] === '#' ? TAGS[want.slice(1)].includes(name) : want === name;
const CRAFT = {
  // grid: array of size w*w with item names or null; returns {out, n, recipe} or null
  match(grid, w) {
    let minx = w, miny = w, maxx = -1, maxy = -1, count = 0;
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if (grid[y * w + x]) { count++; minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); }
    if (!count) return null;
    const bw = maxx - minx + 1, bh = maxy - miny + 1;
    for (const r of RECIPES) {
      if (r.pat) {
        const rows = r.pat, rw = Math.max(...rows.map(s => s.length)), rh = rows.length;
        if (rw !== bw || rh !== bh) continue;
        for (const mirror of [false, true]) {
          let ok = true;
          for (let y = 0; y < rh && ok; y++) for (let x = 0; x < rw && ok; x++) {
            const ch = rows[y][mirror ? rw - 1 - x : x] || ' ';
            const have = grid[(miny + y) * w + minx + x];
            if (ch === ' ') ok = !have; else ok = !!have && tagMatch(r.key[ch], have);
          }
          if (ok) return { out: r.out, n: r.n, recipe: r };
        }
      } else {
        if (r.in.length !== count) continue;
        const need = r.in.slice();
        let ok = true;
        for (const g of grid) {
          if (!g) continue;
          // exact names are consumed before tags so a dyed wool never swallows its own dye
          let i = need.findIndex(n => n === g); if (i < 0) i = need.findIndex(n => tagMatch(n, g));
          if (i < 0) { ok = false; break; }
          need.splice(i, 1);
        }
        if (ok) return { out: r.out, n: r.n, recipe: r };
      }
    }
    return null;
  },
  // ingredient list of a recipe as [name or #tag, count]
  ingredients(r) {
    const m = new Map();
    if (r.pat) for (const row of r.pat) { for (const ch of row) if (ch !== ' ') m.set(r.key[ch], (m.get(r.key[ch]) || 0) + 1); }
    else for (const n of r.in) m.set(n, (m.get(n) || 0) + 1);
    return [...m];
  },
  size(r) { return r.pat ? Math.max(r.pat.length, ...r.pat.map(s => s.length)) : r.in.length > 4 ? 3 : 2; },
  tagMatch,
};
for (const r of RECIPES) {
  if (!ITEMS[r.out]) throw new Error('recipe for unknown item ' + r.out);
  const ing = CRAFT.ingredients(r);
  for (const [n] of ing) if (n[0] !== '#' && !ITEMS[n]) throw new Error('recipe ' + r.out + ' uses unknown item ' + n);
}
for (const k in SMELT) if (!ITEMS[k] || !ITEMS[SMELT[k].out]) throw new Error('bad smelt ' + k);

// ---- block drops ----------------------------------------------------------------------------------
function blockDrops(v, tool, rng, fortune = 0) {
  const id = v & 1023, B = PH.BLOCKS[id], st = v >> 10;
  const harvest = !B.tier || (tool && tool.tool && tool.tool.type === B.tool && tool.tool.tier >= B.tier);
  if (B.tool === 'pick' && B.tier >= 1 && !harvest) return [];
  let d = B.drop;
  if (!d) return [];
  const out = [];
  if (Array.isArray(d)) { const n = d[1] + (d[2] > d[1] ? rng.int(d[2] - d[1] + 1) : 0) + (fortune && /ore/.test(B.name) ? rng.int(fortune + 1) : 0); if (n > 0) out.push([d[0], n]); return out; }
  if (d.startsWith('leaves:')) {
    const w = d.slice(7);
    if (tool && tool.use === 'shears') return [[w + '_leaves', 1]];
    if (rng() < 0.07 + fortune * 0.02) out.push([w + '_sapling', 1]);
    if (w === 'oak' && rng() < 0.06) out.push(['apple', 1]);
    if (rng() < 0.05) out.push(['stick', 1]);
    if ((w === 'spruce' || w === 'redwood') && rng() < 0.04) out.push(['tree_resin', 1]);
    return out;
  }
  if (d.startsWith('crop:')) {
    const kind = d.slice(5), ripe = (st & 7) >= 7;
    if (kind === 'grain') { if (ripe) out.push(['grain', 1 + rng.int(2)], ['seeds', 1 + rng.int(3)]); else out.push(['seeds', 1]); }
    else if (kind === 'carrot') out.push(['carrot', ripe ? 2 + rng.int(3) : 1]);
    else if (kind === 'potato') out.push(['potato', ripe ? 2 + rng.int(3) : 1]);
    else if (kind === 'beet') { if (ripe) out.push(['beet', 1 + rng.int(2)], ['beet_seeds', 1 + rng.int(2)]); else out.push(['beet_seeds', 1]); }
    else out.push(['berries', ripe ? 2 + rng.int(2) : 1]);
    return out;
  }
  if (d === 'seeds_chance') { if (tool && tool.use === 'shears') return [[B.name, 1]]; const roll = rng(); if (roll < 0.14) out.push(['seeds', 1]); else if (roll < 0.17) out.push(['beet_seeds', 1]); return out; }
  if (B.name === 'gravel' && rng() < 0.14) return [['flint', 1]];
  if (B.name === 'redwood_log' && rng() < 0.12) out.push(['tree_resin', 1]);
  if (/_door$/.test(B.name) && (st & 16)) return [];
  if (B.name === 'bed' && (st & 8)) return [];
  if (ITEMS[d]) out.push([d, B.orient === 'slab' && (st & 2) ? 2 : 1]);
  return out;
}
// seconds needed to break a block with the held item
function breakTime(v, held, opts = {}) {
  const B = PH.BLOCKS[v & 1023];
  if (B.h < 0) return Infinity;
  const tool = held && held.tool;
  const right = tool && B.tool && tool.type === B.tool;
  const harvest = !B.tier || (right && tool.tier >= B.tier);
  let speed = right ? tool.speed : 1;
  if (held && held.use === 'shears' && (B.snd === 'leaves' || B.snd === 'wool')) speed = 6;
  if (tool && tool.type === 'sword' && (B.name === 'cobweb' || B.name === 'bramble' || B.name === 'thorns')) speed = 8;
  if (right && opts.delving) speed *= 1 + 0.35 * opts.delving;
  let t = B.h * (harvest ? 1.35 : 4.2) / speed;
  if (opts.underwater) t *= 3.5;
  if (!opts.onGround) t *= 2;
  return t < 0.06 ? 0 : t;
}
