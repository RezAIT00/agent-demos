// ===================== shared: world constants, texture layers, blocks =====================
const CHUNK = 16, WORLD_H = 256, SEA = 62, CH_VOL = CHUNK * CHUNK * WORLD_H;
const IDX = (x, y, z) => (y * CHUNK + z) * CHUNK + x;

// ---- texture array layers (procedural materials). Order matters: GLSL generator uses these indices.
const TEX_NAMES = [
  'stone', 'slate', 'limestone', 'basalt', 'bedrock', 'cobble', 'mossy_cobble', 'stone_bricks', 'clay_bricks',
  'dirt', 'grass_top', 'grass_side', 'sand', 'wet_sand', 'gravel', 'sandstone_side', 'sandstone_top', 'ochre_side', 'ochre_top',
  'snow', 'snow_side', 'ice', 'clay', 'mud', 'litter_top', 'litter_side', 'moss',
  'oak_bark', 'oak_top', 'birch_bark', 'birch_top', 'pine_bark', 'pine_top', 'blossom_bark', 'blossom_top', 'willow_bark', 'willow_top',
  'oak_planks', 'birch_planks', 'pine_planks',
  'oak_leaves', 'birch_leaves', 'pine_leaves', 'blossom_leaves', 'willow_leaves',
  'coal_ore', 'iron_ore', 'copper_ore', 'gold_ore', 'gem_ore', 'crystal',
  'glass', 'lamp', 'iron_block', 'copper_block', 'gold_block', 'obsidian',
  'bench_top', 'bench_side', 'furnace_front', 'furnace_lit', 'furnace_side', 'furnace_top',
  'chest_side', 'chest_top', 'door', 'ladder', 'cactus_side', 'cactus_top',
  'coral_brain', 'coral_tube', 'coral_fan', 'lava', 'scree', 'torch', 'packed_ice', 'thatch', 'wool',
];
const TX = {}; TEX_NAMES.forEach((n, i) => TX[n] = i);
const NUM_LAYERS = TEX_NAMES.length;

// Per-layer material flags: mode 0 = per-block random transform (1 m tiles), 1 = world continuous 2 m
// pom = parallax depth (m), groove = joint strength, bevel = convex edge rounding
const MATP = {};
function mp(names, o) { for (const n of names.split(' ')) MATP[n] = Object.assign({ mode: 0, pom: 0, groove: 0.3, bevel: 1, moss: 0, sss: 0 }, MATP[n] || {}, o); }
mp(TEX_NAMES.join(' '), {});
mp('stone slate limestone basalt bedrock scree', { pom: 0.05, groove: 0.25, moss: 1 });
mp('cobble mossy_cobble', { pom: 0.07, groove: 0.6, moss: 1 });
mp('stone_bricks clay_bricks', { pom: 0.05, groove: 0.8, moss: 0.6 });
mp('dirt mud clay litter_side grass_side snow_side', { mode: 1, groove: 0.04, bevel: 0.5, pom: 0.025 });
mp('grass_top litter_top moss', { mode: 1, groove: 0.0, bevel: 0.35, pom: 0.02 });
mp('sand wet_sand snow', { mode: 1, groove: 0.0, bevel: 0.3, pom: 0.012, sss: 0.4 });
mp('gravel', { mode: 1, groove: 0.05, pom: 0.05, bevel: 0.5 });
mp('sandstone_side ochre_side', { mode: 1, pom: 0.04, groove: 0.12 });
mp('sandstone_top ochre_top', { pom: 0.02, groove: 0.2 });
mp('oak_bark birch_bark pine_bark blossom_bark willow_bark', { pom: 0.06, groove: 0.1, moss: 0.7 });
mp('oak_planks birch_planks pine_planks', { pom: 0.015, groove: 0.7 });
mp('coal_ore iron_ore copper_ore gold_ore gem_ore', { pom: 0.04, groove: 0.25, moss: 0.5 });
mp('ice packed_ice', { groove: 0.15, bevel: 0.6, sss: 0.6 });
mp('oak_leaves birch_leaves pine_leaves blossom_leaves willow_leaves', { sss: 1 });
mp('thatch', { pom: 0.03, groove: 0.2, mode: 2 });
mp('oak_planks birch_planks pine_planks stone_bricks clay_bricks door ladder bench_top bench_side furnace_front furnace_lit furnace_side furnace_top chest_side chest_top lamp iron_block copper_block gold_block cactus_side', { mode: 2 });
mp('oak_bark birch_bark pine_bark blossom_bark willow_bark sandstone_side ochre_side', { mode: 1 });

// ---- blocks
const BLOCKS = []; const B = {};
// render: none cube glass water lava leaves plant torch ladder door chest cactus crystal fungus lily coral seagrass lamp
function defBlock(name, o) {
  const id = BLOCKS.length;
  const d = Object.assign({
    id, name, label: o.label || name.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
    solid: true, opaque: true, render: 'cube', tex: null, emit: null, atten: 0, hardness: 1, tool: null, tier: 0,
    drop: null, cat: 'Building', fall: false, replaceable: false, item: true, sound: 'stone', climb: false,
  }, o);
  if (typeof d.tex === 'string') d.tex = [d.tex, d.tex, d.tex, d.tex, d.tex, d.tex];
  else if (d.tex && !Array.isArray(d.tex)) { const t = d.tex; d.tex = [t.side, t.side, t.top, t.bottom || t.top, t.side, t.side]; if (t.front) d.front = t.front; }
  if (d.tex) d.texL = d.tex.map(n => { if (TX[n] === undefined) throw new Error('tex ' + n); return TX[n]; });
  if (d.front) d.frontL = TX[d.front];
  BLOCKS.push(d); B[name] = id; return id;
}
defBlock('air', { solid: false, opaque: false, render: 'none', item: false, replaceable: true });
defBlock('bedrock', { tex: 'bedrock', hardness: -1, label: 'Abyssal Bedrock', cat: 'Natural' });
defBlock('stone', { tex: 'stone', hardness: 1.5, tool: 'pick', drop: 'cobble', label: 'Granite', cat: 'Natural' });
defBlock('slate', { tex: 'slate', hardness: 1.8, tool: 'pick', label: 'Slate', cat: 'Natural' });
defBlock('limestone', { tex: 'limestone', hardness: 1.3, tool: 'pick', label: 'Limestone', cat: 'Natural' });
defBlock('basalt', { tex: 'basalt', hardness: 2.2, tool: 'pick', label: 'Basalt', cat: 'Natural' });
defBlock('cobble', { tex: 'cobble', hardness: 2, tool: 'pick', label: 'Cobblestone' });
defBlock('mossy_cobble', { tex: 'mossy_cobble', hardness: 2, tool: 'pick', label: 'Mossy Cobblestone' });
defBlock('stone_bricks', { tex: 'stone_bricks', hardness: 1.8, tool: 'pick', label: 'Dressed Stone' });
defBlock('clay_bricks', { tex: 'clay_bricks', hardness: 2, tool: 'pick', label: 'Fired Bricks' });
defBlock('dirt', { tex: 'dirt', hardness: 0.5, tool: 'shovel', sound: 'gravel', label: 'Soil', cat: 'Natural' });
defBlock('grass', { tex: { top: 'grass_top', side: 'grass_side', bottom: 'dirt' }, hardness: 0.6, tool: 'shovel', drop: 'dirt', sound: 'grass', label: 'Turf', cat: 'Natural', tint: 1 });
defBlock('sand', { tex: 'sand', hardness: 0.5, tool: 'shovel', sound: 'sand', label: 'Sand', cat: 'Natural', fall: true });
defBlock('wet_sand', { tex: 'wet_sand', hardness: 0.6, tool: 'shovel', sound: 'sand', label: 'Wet Sand', cat: 'Natural' });
defBlock('gravel', { tex: 'gravel', hardness: 0.6, tool: 'shovel', sound: 'gravel', label: 'River Gravel', cat: 'Natural', fall: true });
defBlock('scree', { tex: 'scree', hardness: 0.8, tool: 'shovel', sound: 'gravel', label: 'Scree', cat: 'Natural' });
defBlock('sandstone', { tex: { top: 'sandstone_top', side: 'sandstone_side' }, hardness: 0.9, tool: 'pick', label: 'Sandstone', cat: 'Natural' });
defBlock('ochre', { tex: { top: 'ochre_top', side: 'ochre_side' }, hardness: 1.0, tool: 'pick', label: 'Ochre Sandstone', cat: 'Natural' });
defBlock('snow', { tex: { top: 'snow', side: 'snow_side', bottom: 'dirt' }, hardness: 0.4, tool: 'shovel', sound: 'snow', label: 'Snowy Turf', cat: 'Natural', drop: 'dirt' });
defBlock('snow_block', { tex: 'snow', hardness: 0.3, tool: 'shovel', sound: 'snow', label: 'Packed Snow', cat: 'Natural' });
defBlock('ice', { tex: 'ice', render: 'glass', opaque: false, hardness: 0.5, tool: 'pick', sound: 'glass', label: 'Ice', cat: 'Natural', atten: 1 });
defBlock('packed_ice', { tex: 'packed_ice', hardness: 0.6, tool: 'pick', sound: 'glass', label: 'Glacier Ice', cat: 'Natural' });
defBlock('clay', { tex: 'clay', hardness: 0.6, tool: 'shovel', sound: 'gravel', label: 'Clay', cat: 'Natural' });
defBlock('mud', { tex: 'mud', hardness: 0.5, tool: 'shovel', sound: 'gravel', label: 'Mud', cat: 'Natural' });
defBlock('litter', { tex: { top: 'litter_top', side: 'litter_side', bottom: 'dirt' }, hardness: 0.6, tool: 'shovel', drop: 'dirt', sound: 'grass', label: 'Needle Litter', cat: 'Natural' });
defBlock('moss', { tex: 'moss', hardness: 0.2, tool: 'shovel', sound: 'grass', label: 'Moss', cat: 'Natural', tint: 1 });
defBlock('water', { tex: null, render: 'water', solid: false, opaque: false, hardness: -1, item: false, replaceable: true, atten: 1, sound: 'water' });
defBlock('lava', { tex: 'lava', render: 'lava', solid: false, opaque: false, hardness: -1, item: false, replaceable: true, emit: [15, 9, 3] });
const LOGS = ['oak', 'birch', 'pine', 'blossom', 'willow'];
const LOGLABEL = { oak: 'Broadoak', birch: 'Paperbirch', pine: 'Frostpine', blossom: 'Dawnblossom', willow: 'Mirewillow' };
for (const s of LOGS) defBlock(s + '_log', { tex: { top: s + '_top', side: s + '_bark' }, hardness: 1.5, tool: 'axe', sound: 'wood', label: LOGLABEL[s] + ' Log', cat: 'Natural', axis: 1 });
for (const s of ['oak', 'birch', 'pine']) defBlock(s + '_planks', { tex: s + '_planks', hardness: 1.2, tool: 'axe', sound: 'wood', label: LOGLABEL[s] + ' Planks' });
for (const s of LOGS) defBlock(s + '_leaves', { tex: s + '_leaves', render: 'leaves', opaque: false, hardness: 0.25, sound: 'grass', label: LOGLABEL[s] + ' Leaves', cat: 'Natural', atten: 1, tint: s === 'blossom' ? 0 : 1 });
defBlock('coal_ore', { tex: 'coal_ore', hardness: 2.5, tool: 'pick', drop: 'coal', label: 'Coal Seam', cat: 'Natural' });
defBlock('iron_ore', { tex: 'iron_ore', hardness: 3, tool: 'pick', tier: 1, drop: 'raw_iron', label: 'Hematite Ore', cat: 'Natural' });
defBlock('copper_ore', { tex: 'copper_ore', hardness: 2.8, tool: 'pick', tier: 1, drop: 'raw_copper', label: 'Malachite Ore', cat: 'Natural' });
defBlock('gold_ore', { tex: 'gold_ore', hardness: 3.2, tool: 'pick', tier: 2, drop: 'raw_gold', label: 'Gold Vein', cat: 'Natural' });
defBlock('gem_ore', { tex: 'gem_ore', hardness: 4, tool: 'pick', tier: 2, drop: 'skygem', label: 'Skystone Ore', cat: 'Natural' });
defBlock('crystal', { tex: 'crystal', render: 'crystal', solid: false, opaque: false, hardness: 1, tool: 'pick', sound: 'glass', emit: [6, 4, 12], label: 'Lumen Crystal', cat: 'Light' });
defBlock('glow_fungus', { tex: 'moss', render: 'fungus', solid: false, opaque: false, hardness: 0.1, sound: 'grass', emit: [2, 11, 10], label: 'Glowcap Fungus', cat: 'Plants', replaceable: true });
defBlock('glass', { tex: 'glass', render: 'glass', opaque: false, hardness: 0.4, sound: 'glass', label: 'Glass', drop: null });
defBlock('lamp', { tex: 'lamp', hardness: 0.8, sound: 'glass', emit: [15, 13, 9], label: 'Brass Lantern Block', cat: 'Light' });
defBlock('torch', { tex: 'torch', render: 'torch', solid: false, opaque: false, hardness: 0.05, sound: 'wood', emit: [15, 13, 9], label: 'Torch', cat: 'Light' });
defBlock('iron_block', { tex: 'iron_block', hardness: 4, tool: 'pick', tier: 1, sound: 'metal', label: 'Iron Plate Block' });
defBlock('copper_block', { tex: 'copper_block', hardness: 3.5, tool: 'pick', tier: 1, sound: 'metal', label: 'Weathered Copper' });
defBlock('gold_block', { tex: 'gold_block', hardness: 3.5, tool: 'pick', tier: 2, sound: 'metal', label: 'Gold Block' });
defBlock('obsidian', { tex: 'obsidian', hardness: 12, tool: 'pick', tier: 3, label: 'Volcanic Glass', cat: 'Natural' });
defBlock('bench', { tex: { top: 'bench_top', side: 'bench_side', bottom: 'oak_planks' }, hardness: 1.5, tool: 'axe', sound: 'wood', label: 'Workbench', cat: 'Functional' });
defBlock('furnace', { tex: { top: 'furnace_top', side: 'furnace_side', front: 'furnace_front' }, hardness: 2.5, tool: 'pick', label: 'Stone Furnace', cat: 'Functional', facing: 1 });
defBlock('furnace_lit', { tex: { top: 'furnace_top', side: 'furnace_side', front: 'furnace_lit' }, hardness: 2.5, tool: 'pick', drop: 'furnace', emit: [14, 8, 3], label: 'Lit Furnace', cat: 'Functional', facing: 1, item: false });
defBlock('chest', { tex: 'chest_side', render: 'chest', opaque: false, hardness: 1.8, tool: 'axe', sound: 'wood', label: 'Strongbox', cat: 'Functional', facing: 1 });
defBlock('door', { tex: 'door', render: 'door', opaque: false, hardness: 2, tool: 'axe', sound: 'wood', label: 'Plank Door', cat: 'Functional', facing: 1 });
defBlock('ladder', { tex: 'ladder', render: 'ladder', solid: false, opaque: false, hardness: 0.4, tool: 'axe', sound: 'wood', label: 'Ladder', cat: 'Functional', climb: true, facing: 1 });
defBlock('cactus', { tex: { top: 'cactus_top', side: 'cactus_side' }, render: 'cactus', opaque: false, hardness: 0.4, sound: 'grass', label: 'Saguaro Cactus', cat: 'Plants' });
defBlock('coral_brain', { tex: 'coral_brain', hardness: 0.6, tool: 'pick', label: 'Brain Coral', cat: 'Natural' });
defBlock('coral_tube', { tex: 'coral_tube', hardness: 0.6, tool: 'pick', label: 'Tube Coral', cat: 'Natural' });
defBlock('coral_fan', { tex: 'coral_fan', hardness: 0.6, tool: 'pick', label: 'Fan Coral', cat: 'Natural' });
defBlock('thatch', { tex: 'thatch', hardness: 0.5, sound: 'grass', label: 'Thatch' });
defBlock('wool', { tex: 'wool', hardness: 0.6, sound: 'grass', label: 'Felt Block' });
// plants (rendered as detailed geometry in the foliage pass)
const PLANT = { solid: false, opaque: false, render: 'plant', hardness: 0, sound: 'grass', cat: 'Plants', replaceable: true, tex: 'grass_top' };
defBlock('tall_grass', Object.assign({}, PLANT, { label: 'Tall Grass', plant: 0 }));
defBlock('fern', Object.assign({}, PLANT, { label: 'Fern', plant: 1 }));
defBlock('flower_yellow', Object.assign({}, PLANT, { label: 'Sunpetal', plant: 2 }));
defBlock('flower_blue', Object.assign({}, PLANT, { label: 'Skybell', plant: 3 }));
defBlock('flower_red', Object.assign({}, PLANT, { label: 'Emberbloom', plant: 4 }));
defBlock('flower_white', Object.assign({}, PLANT, { label: 'Frostlace', plant: 5 }));
defBlock('flower_violet', Object.assign({}, PLANT, { label: 'Duskheather', plant: 6 }));
defBlock('reeds', Object.assign({}, PLANT, { label: 'Cattail Reeds', plant: 7 }));
defBlock('dead_bush', Object.assign({}, PLANT, { label: 'Dry Scrub', plant: 8 }));
defBlock('bush', Object.assign({}, PLANT, { label: 'Berry Shrub', plant: 9, drop: 'berries' }));
defBlock('mushroom', Object.assign({}, PLANT, { label: 'Woodcap Mushroom', plant: 10 }));
defBlock('lily', Object.assign({}, PLANT, { render: 'plant', label: 'Lily Pad', plant: 11 }));
defBlock('seagrass', Object.assign({}, PLANT, { label: 'Seagrass', plant: 12, item: false }));
defBlock('pebbles', Object.assign({}, PLANT, { label: 'Pebbles', plant: 13, sound: 'gravel', drop: 'flint' }));
defBlock('door_top', { tex: 'door', render: 'door', opaque: false, hardness: 2, tool: 'axe', sound: 'wood', item: false, drop: 'door', facing: 1 });

const SOLID = new Uint8Array(256), OPAQUE = new Uint8Array(256), RENDER = new Uint8Array(256), ATTEN = new Uint8Array(256);
const EMIT = new Uint8Array(256 * 3);
const RT = { none: 0, cube: 1, glass: 2, water: 3, lava: 4, leaves: 5, plant: 6, torch: 7, ladder: 8, door: 9, chest: 10, cactus: 11, crystal: 12, fungus: 13 };
for (const b of BLOCKS) {
  SOLID[b.id] = b.solid ? 1 : 0; OPAQUE[b.id] = b.opaque ? 1 : 0; RENDER[b.id] = RT[b.render]; ATTEN[b.id] = b.atten;
  if (b.emit) { EMIT[b.id * 3] = b.emit[0]; EMIT[b.id * 3 + 1] = b.emit[1]; EMIT[b.id * 3 + 2] = b.emit[2]; }
}
// sky light attenuation for opaque handled by OPAQUE. Water attenuates 1 extra, leaves 1 extra.
// Biomes
const BIOME = { OCEAN: 0, BEACH: 1, MEADOW: 2, FOREST: 3, GROVE: 4, DESERT: 5, TAIGA: 6, SWAMP: 7, ALPINE: 8, MESA: 9, REEF: 10, RIVER: 11 };
const BIOME_NAMES = ['Ocean', 'Beach', 'Meadow', 'Broadleaf Forest', 'Blossom Grove', 'Desert', 'Snow Taiga', 'Mire Swamp', 'Alpine Peaks', 'Ochre Mesas', 'Coral Shallows', 'River'];
// foliage tint per biome (linear-ish sRGB 0-255)
const BIOME_TINT = [ // Ocean Beach Meadow Forest Grove Desert Taiga Swamp Alpine Mesa Reef River
  [82, 118, 58], [118, 132, 70], [104, 126, 52], [74, 104, 42], [100, 130, 64], [150, 140, 80], [78, 98, 70], [82, 92, 48], [100, 112, 72], [140, 124, 70], [82, 118, 58], [84, 120, 56],
];
