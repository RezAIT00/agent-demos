// Items, block properties for play, recipes. OWNER: agent C.
import { B, NAME } from '../world/blocks.js';

// ---- gameplay properties per block name: h = seconds by hand, tool = best tool, tier = tool tier needed for a drop, s = sound family
const P = {};
const def = (names, o) => { for (const n of names.split(' ')) P[n] = o; };
def('turf forest_floor autumn_turf', { h: 0.9, tool: 'spade', s: 'grass', drop: 'dirt' });
def('snowy_turf', { h: 0.9, tool: 'spade', s: 'snow', drop: 'dirt' });
def('dirt mud', { h: 0.8, tool: 'spade', s: 'dirt' });
def('sand red_sand', { h: 0.75, tool: 'spade', s: 'sand' });
def('gravel river_stones', { h: 0.95, tool: 'spade', s: 'gravel' });
def('clay', { h: 1.0, tool: 'spade', s: 'dirt', drop: 'clay' });
def('snow', { h: 0.4, tool: 'spade', s: 'snow' });
def('limestone', { h: 4.2, tool: 'pick', tier: 1, s: 'stone' }); def('stone mossy_stone', { h: 4.6, tool: 'pick', tier: 1, s: 'stone', drop: 'cobble' });
def('granite basalt', { h: 6.2, tool: 'pick', tier: 1, s: 'stone' });
def('red_sandstone banded_sandstone chalk', { h: 3.0, tool: 'pick', tier: 1, s: 'stone' });
def('cobble stone_brick clay_brick', { h: 4.8, tool: 'pick', tier: 1, s: 'stone' });
def('coal_ore', { h: 5, tool: 'pick', tier: 1, s: 'stone', drop: 'coal', n: [1, 3] });
def('quartz', { h: 6, tool: 'pick', tier: 2, s: 'glass' });
def('copper_ore', { h: 6.5, tool: 'pick', tier: 2, s: 'stone', drop: 'raw_copper', n: [1, 2] });
def('iron_ore', { h: 7.5, tool: 'pick', tier: 2, s: 'stone', drop: 'raw_iron', n: [1, 2] });
def('lumen_ore', { h: 9, tool: 'pick', tier: 3, s: 'glass', drop: 'lumen_shard', n: [2, 4] });
def('ice', { h: 1.0, tool: 'pick', s: 'glass', drop: null });
def('glass', { h: 0.6, tool: 'pick', s: 'glass' });
def('oak_log birch_log pine_log', { h: 3.0, tool: 'axe', s: 'wood' });
def('oak_planks birch_planks pine_planks', { h: 2.2, tool: 'axe', s: 'wood' });
def('oak_leaves birch_leaves pine_leaves maple_leaves', { h: 0.35, tool: 'blade', s: 'leaves', drop: 'fibre', chance: 0.55, noCollide: false });
def('thatch', { h: 0.7, tool: 'blade', s: 'grass' });
def('lamp', { h: 0.8, tool: 'pick', s: 'glass', light: [1.0, 0.72, 0.42] });
def('torch', { h: 0.08, s: 'wood', shape: 'none', light: [1.0, 0.52, 0.2] });
def('lantern', { h: 0.3, s: 'metal', shape: 'lantern', light: [1.0, 0.62, 0.3] });
def('workbench', { h: 2.4, tool: 'axe', s: 'wood' });
def('furnace furnace_lit', { h: 4.6, tool: 'pick', tier: 1, s: 'stone', drop: 'furnace' });
def('chest', { h: 2.4, tool: 'axe', s: 'wood', shape: 'chest' });
def('iron_block copper_block', { h: 8, tool: 'pick', tier: 2, s: 'metal' });
def('bedroll', { h: 0.4, s: 'cloth', shape: 'bedroll' });
def('berry_bush', { h: 0.3, tool: 'blade', s: 'leaves', shape: 'none', drop: 'berries', n: [2, 4] });
def('mushroom', { h: 0.05, s: 'grass', shape: 'none' });
def('bedrock', { h: Infinity, s: 'stone', drop: null });
for (const n in B) if (n.startsWith('door_')) P[n] = { h: 1.8, tool: 'axe', s: 'wood', shape: 'door', drop: 'door' };
def('air', { h: 0, shape: 'none', none: true }); def('water waterfall', { h: Infinity, shape: 'none', fluid: 'water' }); def('lava', { h: Infinity, shape: 'none', fluid: 'lava' });
export const PROPS = []; for (const n in B) PROPS[B[n]] = P[n] || { h: 2, s: 'stone' };
export const propsOf = id => PROPS[id] || PROPS[B.stone];

// collision boxes in block space [x0,y0,z0,x1,y1,z1]
const FULL = [[0, 0, 0, 1, 1, 1]], NONE = [], T = 0.13;
const SHAPES = { none: NONE, chest: [[0.06, 0, 0.12, 0.94, 0.74, 0.88]], lantern: [[0.3, 0, 0.3, 0.7, 0.5, 0.7]], bedroll: [[0.05, 0, 0.0, 0.95, 0.16, 1]] };
const PICK = { torch: [[0.36, 0, 0.36, 0.64, 0.72, 0.64]], berry_bush: [[0.1, 0, 0.1, 0.9, 0.85, 0.9]], mushroom: [[0.25, 0, 0.25, 0.75, 0.35, 0.75]] };
// door_x = the wall runs along X (closed leaf spans x, thin in z); open = leaf turned 90 degrees on its hinge at x=0
function doorBox(name) { const x = name.startsWith('door_x'), open = name.includes('open'); const alongX = x !== open; return alongX ? [[0, 0, 0, 1, 1, T]] : [[0, 0, 0, T, 1, 1]]; }
const COL = [], PCK = [];
for (const n in B) { const id = B[n], p = PROPS[id]; COL[id] = p.shape === 'door' ? doorBox(n) : p.shape ? SHAPES[p.shape] : FULL; PCK[id] = PICK[n] || COL[id]; }
export const collisionBoxes = id => COL[id] || FULL;
export const pickBoxes = id => PCK[id] || FULL;
export const isDoor = id => id >= B.door_x_closed_lo && id <= B.door_z_open_hi;

// ---- items
export const ITEMS = {};
const add = (id, name, o = {}) => { ITEMS[id] = { id, name, max: 64, ...o }; };
const NICE = { turf: 'Turf', forest_floor: 'Forest floor', dirt: 'Earth', stone: 'Fieldstone', mossy_stone: 'Mossy stone', limestone: 'Limestone', granite: 'Granite', red_sandstone: 'Red sandstone', banded_sandstone: 'Banded sandstone', red_sand: 'Red sand', sand: 'Sand', gravel: 'Gravel', river_stones: 'River stones', clay: 'Clay', snow: 'Packed snow', snowy_turf: 'Frosted turf', ice: 'Ice', oak_log: 'Oak trunk', birch_log: 'Birch trunk', pine_log: 'Pine trunk', oak_leaves: 'Oak foliage', birch_leaves: 'Birch foliage', pine_leaves: 'Pine foliage', maple_leaves: 'Maple foliage', oak_planks: 'Oak boards', birch_planks: 'Birch boards', pine_planks: 'Pine boards', cobble: 'Rubble', stone_brick: 'Dressed stone', clay_brick: 'Clay brick', glass: 'Glass', coal_ore: 'Coal seam', copper_ore: 'Copper vein', iron_ore: 'Iron vein', lumen_ore: 'Lumen vein', quartz: 'Quartz', lamp: 'Glow lamp', torch: 'Pitch torch', lantern: 'Lantern', workbench: 'Workbench', furnace: 'Kiln', chest: 'Storage chest', autumn_turf: 'Autumn turf', basalt: 'Basalt', chalk: 'Chalk', thatch: 'Thatch', iron_block: 'Iron plate', copper_block: 'Copper plate', bedroll: 'Bedroll', mud: 'Mud', mushroom: 'Field mushroom' };
for (const n in NICE) add(n, NICE[n], { block: B[n], cat: /leaves|turf|floor|dirt|stone$|granite|sand|gravel|clay$|snow|ice|log|ore|quartz|basalt|chalk|mud|river/.test(n) && !/brick|planks/.test(n) ? 'earth' : 'build' });
ITEMS.mushroom = { ...ITEMS.mushroom, food: { hunger: 9, health: 0 }, cat: 'food' };
add('door', 'Timber door', { block: B.door_x_closed_lo, cat: 'build', max: 16 });
add('haft', 'Ash haft', { cat: 'part' }); add('fibre', 'Plant fibre', { cat: 'part' }); add('cord', 'Twisted cord', { cat: 'part' });
add('coal', 'Coal', { cat: 'part', fuel: 8 }); add('raw_copper', 'Copper ore', { cat: 'part' }); add('raw_iron', 'Iron ore', { cat: 'part' });
add('copper_bar', 'Copper ingot', { cat: 'part' }); add('iron_bar', 'Iron ingot', { cat: 'part' }); add('lumen_shard', 'Lumen shard', { cat: 'part' });
add('hide', 'Shaggy hide', { cat: 'part' }); add('feather', 'Flight feather', { cat: 'part' }); add('tallow', 'Tallow', { cat: 'part', fuel: 3 });
add('berries', 'Bog berries', { cat: 'food', food: { hunger: 8, health: 1 } });
add('roast_mushroom', 'Roasted mushroom', { cat: 'food', food: { hunger: 20, health: 2 } });
add('raw_meat', 'Raw venison', { cat: 'food', food: { hunger: 10, health: -4 } });
add('cooked_meat', 'Seared venison', { cat: 'food', food: { hunger: 42, health: 5 } });
add('raw_fowl', 'Raw fowl', { cat: 'food', food: { hunger: 7, health: -3 } });
add('cooked_fowl', 'Roast fowl', { cat: 'food', food: { hunger: 30, health: 4 } });
add('poultice', 'Herb poultice', { cat: 'food', max: 16, food: { hunger: 0, health: 35 } });
export const TIERS = ['wood', 'stone', 'copper', 'iron']; const TN = { wood: 'Wooden', stone: 'Flint', copper: 'Copper', iron: 'Iron' }, SPEED = [2.2, 3.6, 5.2, 7.5], DUR = [60, 140, 260, 520];
const KN = { axe: 'axe', pick: 'pick', spade: 'spade', blade: 'blade' }, DMG = { axe: 7, pick: 5, spade: 4, blade: 9 };
TIERS.forEach((t, i) => { for (const k in KN) add(`${t}_${k}`, `${TN[t]} ${KN[k]}`, { cat: 'tool', max: 1, tool: k, tier: i + 1, speed: SPEED[i], dur: DUR[i], dmg: DMG[k] * (1 + i * 0.45), material: t }); });
for (const l of ['oak_log', 'birch_log', 'pine_log']) ITEMS[l].fuel = 3; for (const l of ['oak_planks', 'birch_planks', 'pine_planks']) ITEMS[l].fuel = 1.5; ITEMS.haft.fuel = 0.5; ITEMS.thatch.fuel = 1;

// ---- recipes. need: [item or 'group:..', n]
export const GROUPS = { boards: { name: 'Any boards', items: ['oak_planks', 'birch_planks', 'pine_planks'] }, logs: { name: 'Any trunk', items: ['oak_log', 'birch_log', 'pine_log'] }, stones: { name: 'Any rubble or stone', items: ['cobble', 'stone', 'limestone', 'granite', 'basalt'] }, meltsand: { name: 'Any sand', items: ['sand', 'red_sand'] } };
const R = []; const rec = (out, n, need, at = 'hand') => R.push({ out, n, need, at });
rec('oak_planks', 4, [['oak_log', 1]]); rec('birch_planks', 4, [['birch_log', 1]]); rec('pine_planks', 4, [['pine_log', 1]]);
rec('haft', 4, [['@boards', 2]]); rec('cord', 1, [['fibre', 3]]);
rec('torch', 4, [['haft', 1], ['coal', 1]]); rec('torch', 3, [['haft', 1], ['fibre', 2]]);
rec('workbench', 1, [['@boards', 4], ['haft', 2]]); rec('poultice', 1, [['berries', 3], ['fibre', 2]]);
rec('wood_axe', 1, [['@boards', 3], ['haft', 1]]); rec('wood_pick', 1, [['@boards', 3], ['haft', 1]]); rec('wood_spade', 1, [['@boards', 2], ['haft', 1]]); rec('wood_blade', 1, [['@boards', 2], ['haft', 1]]);
for (const [t, m] of [['stone', '@stones'], ['copper', 'copper_bar'], ['iron', 'iron_bar']]) for (const [k, n] of [['axe', 3], ['pick', 3], ['spade', 2], ['blade', 2]]) rec(`${t}_${k}`, 1, t === 'stone' ? [[m, n], ['haft', 1], ['cord', 1]] : [[m, n], ['haft', 1]], 'workbench');
rec('furnace', 1, [['@stones', 8]], 'workbench'); rec('chest', 1, [['@boards', 8]], 'workbench'); rec('door', 1, [['@boards', 6]], 'workbench');
rec('bedroll', 1, [['hide', 2], ['cord', 2]], 'workbench'); rec('bedroll', 1, [['thatch', 3], ['cord', 3]], 'workbench'); rec('thatch', 2, [['fibre', 6]], 'workbench');
rec('lantern', 1, [['copper_bar', 2], ['glass', 1], ['torch', 1]], 'workbench'); rec('lamp', 2, [['glass', 2], ['lumen_shard', 2]], 'workbench');
rec('stone_brick', 4, [['stone', 4]], 'workbench'); rec('copper_block', 1, [['copper_bar', 6]], 'workbench'); rec('iron_block', 1, [['iron_bar', 6]], 'workbench');
export const RECIPES = R;
// smelting: seconds per item
export const SMELT = { raw_copper: ['copper_bar', 7], raw_iron: ['iron_bar', 9], sand: ['glass', 6], red_sand: ['glass', 6], clay: ['clay_brick', 6], cobble: ['stone', 6], raw_meat: ['cooked_meat', 6], raw_fowl: ['cooked_fowl', 5], mushroom: ['roast_mushroom', 4], oak_log: ['coal', 7], birch_log: ['coal', 7], pine_log: ['coal', 7] };
export const itemForBlock = id => { const n = NAME[id]; if (!n) return null; if (n.startsWith('door_')) return 'door'; if (n === 'furnace_lit') return 'furnace'; return ITEMS[n] ? n : null; };
export function dropFor(id, tool) { // -> [[item, n]]
  const p = propsOf(id), t = tool && ITEMS[tool]; const out = []; if (p.drop === null || p.fluid) return out;
  if (p.tier && !(t && t.tool === p.tool && t.tier >= p.tier)) return out;
  const n = p.n ? p.n[0] + Math.floor(Math.random() * (p.n[1] - p.n[0] + 1)) : 1; const it = p.drop || itemForBlock(id);
  if (it && (p.chance === undefined || Math.random() < p.chance)) out.push([it, n]);
  const nm = NAME[id]; if (/turf|forest_floor/.test(nm) && Math.random() < 0.3) out.push(['fibre', 1]);
  if (nm === 'gravel' && Math.random() < 0.1) out.push(['coal', 1]); return out;
}
export function mineTime(id, tool) { const p = propsOf(id), t = tool && ITEMS[tool]; if (p.h === Infinity) return Infinity; let k = 1; if (t && t.tool === p.tool) k = t.speed; else if (p.tier) k = 0.55; else if (t && t.tool === 'blade' && p.s === 'leaves') k = 3; return p.h / k; }
