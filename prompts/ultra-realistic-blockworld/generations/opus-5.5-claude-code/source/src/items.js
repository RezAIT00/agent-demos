// ===================== items, tools, recipes, smelting =====================
const ITEMS = []; const I = {};
for (const b of BLOCKS) ITEMS[b.id] = { id: b.id, name: b.name, label: b.label, kind: 'block', block: b.id, stack: 64 };
let _iid = 256;
function defItem(name, o) { const id = _iid++; ITEMS[id] = Object.assign({ id, name, label: o.label || name, kind: 'material', stack: 64 }, o); I[name] = id; return id; }
defItem('stick', { label: 'Stick', model: 'stick' });
defItem('coal', { label: 'Coal Lump', model: 'lump', color: [0.03, 0.03, 0.035], fuel: 8 });
defItem('charcoal', { label: 'Charcoal', model: 'lump', color: [0.05, 0.045, 0.04], fuel: 8 });
defItem('raw_iron', { label: 'Raw Hematite', model: 'ore', color: [0.45, 0.25, 0.18] });
defItem('raw_copper', { label: 'Raw Malachite', model: 'ore', color: [0.2, 0.5, 0.35] });
defItem('raw_gold', { label: 'Raw Gold', model: 'ore', color: [0.9, 0.7, 0.3] });
defItem('iron_ingot', { label: 'Iron Ingot', model: 'ingot', color: [0.6, 0.6, 0.62], metal: 1 });
defItem('copper_ingot', { label: 'Copper Ingot', model: 'ingot', color: [0.85, 0.48, 0.3], metal: 1 });
defItem('gold_ingot', { label: 'Gold Ingot', model: 'ingot', color: [1.0, 0.78, 0.38], metal: 1 });
defItem('skygem', { label: 'Skygem', model: 'gem', color: [0.3, 0.6, 1.0] });
defItem('flint', { label: 'Flint', model: 'shard', color: [0.15, 0.15, 0.16] });
defItem('berries', { label: 'Wild Berries', model: 'berries', color: [0.5, 0.05, 0.12], food: 2 });
defItem('apple', { label: 'Crabapple', model: 'apple', color: [0.75, 0.2, 0.1], food: 4 });
defItem('venison', { label: 'Raw Venison', model: 'meat', color: [0.6, 0.15, 0.12], food: 2 });
defItem('cooked_venison', { label: 'Roast Venison', model: 'meat', color: [0.42, 0.22, 0.1], food: 8 });
defItem('hide', { label: 'Hide', model: 'hide', color: [0.5, 0.36, 0.24] });
defItem('feather', { label: 'Feather', model: 'feather', color: [0.85, 0.83, 0.8] });
const TIERS = [{ n: 'wood', label: 'Wooden', speed: 2, dur: 60, dmg: 1, mat: 'oak_planks', head: [0.62, 0.47, 0.3] }, { n: 'stone', label: 'Stone', speed: 4, dur: 132, dmg: 2, mat: 'cobble', head: [0.42, 0.42, 0.41] },
  { n: 'iron', label: 'Iron', speed: 6.5, dur: 250, dmg: 3, mat: 'iron_ingot', head: [0.66, 0.66, 0.68] }, { n: 'gem', label: 'Skygem', speed: 9, dur: 1560, dmg: 4, mat: 'skygem', head: [0.35, 0.65, 1.0] }];
const TOOLS = ['pick', 'axe', 'shovel', 'sword'];
const TOOL_LABEL = { pick: 'Pickaxe', axe: 'Axe', shovel: 'Spade', sword: 'Blade' };
TIERS.forEach((t, ti) => TOOLS.forEach(tl => defItem(t.n + '_' + tl, { label: t.label + ' ' + TOOL_LABEL[tl], kind: 'tool', tool: tl, tier: ti, speed: t.speed, dur: t.dur, dmg: (tl === 'sword' ? 4 : tl === 'axe' ? 3 : 1) + t.dmg, stack: 1, model: 'tool', head: t.head })));
function itemDef(id) { return ITEMS[id]; }
function itemLabel(id) { const d = ITEMS[id]; return d ? d.label : '?'; }
function isBlockItem(id) { return id > 0 && id < 256 && BLOCKS[id] && BLOCKS[id].item !== false; }
function maxStack(id) { return ITEMS[id] ? ITEMS[id].stack : 64; }

// ---- crafting: shaped recipes (patterns trimmed, mirrored allowed). keys map char -> item id or array of ids
const RECIPES = [];
function R_(pattern, keys, out, n = 1) { RECIPES.push({ pattern, keys, out, n }); }
const PLANK_OF = { oak_log: 'oak_planks', willow_log: 'oak_planks', blossom_log: 'oak_planks', birch_log: 'birch_planks', pine_log: 'pine_planks' };
for (const l in PLANK_OF) R_(['L'], { L: B[l] }, B[PLANK_OF[l]], 4);
const PLANKS = [B.oak_planks, B.birch_planks, B.pine_planks];
const LOGS_ALL = LOGS.map(s => B[s + '_log']);
R_(['P', 'P'], { P: PLANKS }, I.stick, 4);
R_(['PP', 'PP'], { P: PLANKS }, B.bench, 1);
R_(['C', 'S'], { C: [I.coal, I.charcoal], S: I.stick }, B.torch, 4);
R_(['CCC', 'C C', 'CCC'], { C: B.cobble }, B.furnace, 1);
R_(['PPP', 'P P', 'PPP'], { P: PLANKS }, B.chest, 1);
R_(['PP', 'PP', 'PP'], { P: PLANKS }, B.door, 3);
R_(['S S', 'SSS', 'S S'], { S: I.stick }, B.ladder, 3);
R_(['GGG', 'GTG', 'GGG'], { G: B.glass, T: B.torch }, B.lamp, 2);
R_(['SS', 'SS'], { S: B.stone }, B.stone_bricks, 4);
R_(['III', 'III', 'III'], { I: I.iron_ingot }, B.iron_block, 1);
R_(['III', 'III', 'III'], { I: I.copper_ingot }, B.copper_block, 1);
R_(['III', 'III', 'III'], { I: I.gold_ingot }, B.gold_block, 1);
R_(['RR', 'RR'], { R: B.reeds }, B.thatch, 2);
R_(['HH', 'HH'], { H: I.hide }, B.wool, 1);
R_(['CM'], { C: B.cobble, M: B.moss }, B.mossy_cobble, 1);
R_(['SS', 'SS'], { S: B.sand }, B.sandstone, 1);
R_(['SS', 'SS'], { S: B.snow_block }, B.packed_ice, 1);
TIERS.forEach(t => {
  const M = t.n === 'wood' ? PLANKS : t.n === 'stone' ? [B.cobble, B.slate, B.basalt] : t.n === 'iron' ? I.iron_ingot : I.skygem;
  R_(['MMM', ' S ', ' S '], { M, S: I.stick }, I[t.n + '_pick']);
  R_(['MM', 'MS', ' S'], { M, S: I.stick }, I[t.n + '_axe']);
  R_(['M', 'S', 'S'], { M, S: I.stick }, I[t.n + '_shovel']);
  R_(['M', 'M', 'S'], { M, S: I.stick }, I[t.n + '_sword']);
});
function matchRecipe(grid, w) { // grid: array of item ids (0 empty), w = width (2 or 3)
  const h = grid.length / w; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (grid[y * w + x]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  if (x1 < 0) return null;
  const gw = x1 - x0 + 1, gh = y1 - y0 + 1;
  for (const r of RECIPES) {
    const ph = r.pattern.length, pw = r.pattern[0].length; if (pw !== gw || ph !== gh) continue;
    for (const mirror of [false, true]) {
      let ok = true;
      for (let y = 0; y < gh && ok; y++) for (let x = 0; x < gw && ok; x++) {
        const ch = r.pattern[y][mirror ? pw - 1 - x : x]; const g = grid[(y0 + y) * w + x0 + x];
        if (ch === ' ') { if (g) ok = false; } else { const k = r.keys[ch]; if (Array.isArray(k) ? !k.includes(g) : k !== g) ok = false; }
      }
      if (ok) return r;
    }
  }
  return null;
}
const SMELT = {};
SMELT[I.raw_iron] = I.iron_ingot; SMELT[I.raw_copper] = I.copper_ingot; SMELT[I.raw_gold] = I.gold_ingot; SMELT[B.sand] = B.glass; SMELT[B.cobble] = B.stone;
SMELT[B.clay] = B.clay_bricks; SMELT[I.venison] = I.cooked_venison; SMELT[B.wet_sand] = B.glass; for (const l of LOGS_ALL) SMELT[l] = I.charcoal; SMELT[B.ice] = B.water;
const FUEL = {}; FUEL[I.coal] = 8; FUEL[I.charcoal] = 8; for (const p of PLANKS) FUEL[p] = 1.5; for (const l of LOGS_ALL) FUEL[l] = 1.5; FUEL[I.stick] = 0.5; FUEL[B.bench] = 1.5; FUEL[B.ladder] = 1; FUEL[B.chest] = 1.5;
// drops
function blockDrop(id, tool) {
  const b = BLOCKS[id]; if (!b) return null;
  if (id === B.glass || id === B.ice) return null;
  if (b.tool === 'pick' && b.hardness >= 1 && (!tool || tool.tool !== 'pick')) return null; // needs a pickaxe
  if (b.tier && (!tool || tool.tool !== 'pick' || tool.tier < b.tier)) return null;
  if (b.render === 'leaves') { const r = Math.random(); if (id === B.oak_leaves && r < 0.06) return I.apple; if (r < 0.05) return I.stick; return null; }
  if (id === B.tall_grass || id === B.fern) return Math.random() < 0.08 ? I.berries : null;
  if (id === B.bush) return I.berries;
  if (id === B.pebbles) return I.flint;
  if (id === B.seagrass) return null;
  const d = b.drop; if (d === null && b.drop !== undefined && d === null && (b.name === 'glass')) return null;
  if (typeof d === 'string') return I[d] !== undefined ? I[d] : B[d];
  if (id === B.furnace_lit) return B.furnace;
  if (id === B.door_top) return B.door;
  return id;
}
function mineTime(id, tool, creative) {
  const b = BLOCKS[id]; if (!b || b.hardness < 0) return Infinity; if (creative) return 0.05;
  let t = b.hardness * 1.5;
  const right = tool && b.tool && tool.tool === b.tool;
  if (right) t /= tool.speed; else if (b.tool === 'pick' && b.hardness >= 1) t *= 3.3;
  if (tool && tool.tool === 'sword' && b.render === 'leaves') t /= 3;
  return Math.max(0.05, t);
}
