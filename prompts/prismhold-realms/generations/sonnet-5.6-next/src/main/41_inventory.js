// ---------------------------------------------------------------------------------------------
// INVENTORY, STACK RULES, CONTAINERS (chest, furnace, kiln, alchemy), LOOT TABLES.
// ---------------------------------------------------------------------------------------------
const mkStack = (name, n = 1, extra) => { if (!ITEMS[name]) throw new Error('no item ' + name); const s = { name, n }; const d = ITEMS[name]; const max = maxDurability(d); if (max) s.dur = max; if (extra) Object.assign(s, extra); return s; };
function maxDurability(d) { return d.tool ? d.tool.durability : d.armor ? d.armor.durability : d.durability || 0; }
const cloneStack = (s) => s ? JSON.parse(JSON.stringify(s)) : null;
const sameKind = (a, b) => a && b && a.name === b.name && !maxDurability(ITEMS[a.name]) && JSON.stringify(a.ench || null) === JSON.stringify(b.ench || null) && JSON.stringify(a.data || null) === JSON.stringify(b.data || null);

class Inventory {
  constructor(size) { this.slots = new Array(size).fill(null); this.version = 0; }
  get(i) { return this.slots[i]; }
  set(i, s) { this.slots[i] = s && s.n > 0 ? s : null; this.version++; }
  // add a stack, merging first; returns how many did not fit
  add(stack, from = 0, to = this.slots.length) {
    const max = ITEMS[stack.name].stack;
    let left = stack.n;
    for (let i = from; i < to && left > 0; i++) { const s = this.slots[i]; if (sameKind(s, stack) && s.n < max) { const k = Math.min(left, max - s.n); s.n += k; left -= k; } }
    for (let i = from; i < to && left > 0; i++) if (!this.slots[i]) { const k = Math.min(left, max); this.slots[i] = Object.assign(cloneStack(stack), { n: k }); left -= k; }
    this.version++;
    return left;
  }
  count(name) { let n = 0; for (const s of this.slots) if (s && CRAFT.tagMatch(name, s.name)) n += s.n; return n; }
  remove(name, n) {
    for (let i = this.slots.length - 1; i >= 0 && n > 0; i--) {
      const s = this.slots[i]; if (!s || !CRAFT.tagMatch(name, s.name)) continue;
      const k = Math.min(n, s.n); s.n -= k; n -= k; if (s.n <= 0) this.slots[i] = null;
    }
    this.version++;
    return n === 0;
  }
  take(i, n = 1) { const s = this.slots[i]; if (!s) return null; const k = Math.min(n, s.n); const out = Object.assign(cloneStack(s), { n: k }); s.n -= k; if (s.n <= 0) this.slots[i] = null; this.version++; return out; }
  isEmpty() { return this.slots.every(s => !s); }
  clear() { this.slots.fill(null); this.version++; }
  save() { return this.slots.map(cloneStack); }
  load(arr) { for (let i = 0; i < this.slots.length; i++) this.slots[i] = arr && arr[i] && ITEMS[arr[i].name] ? cloneStack(arr[i]) : null; this.version++; return this; }
}

// click behaviour shared by every inventory screen
const SLOTS = {
  left(inv, i, cursor, accept) {
    const s = inv.get(i);
    if (!cursor.s) { if (s) { cursor.s = s; inv.set(i, null); } return; }
    if (accept && !accept(cursor.s)) { if (s && sameKind(s, cursor.s)) { const k = Math.min(s.n, ITEMS[s.name].stack - cursor.s.n); cursor.s.n += k; s.n -= k; inv.set(i, s); } return; }
    if (!s) { inv.set(i, cursor.s); cursor.s = null; return; }
    if (sameKind(s, cursor.s)) { const k = Math.min(cursor.s.n, ITEMS[s.name].stack - s.n); s.n += k; cursor.s.n -= k; if (cursor.s.n <= 0) cursor.s = null; inv.set(i, s); return; }
    inv.set(i, cursor.s); cursor.s = s;
  },
  right(inv, i, cursor, accept) {
    const s = inv.get(i);
    if (!cursor.s) { if (s) { const k = Math.ceil(s.n / 2); cursor.s = Object.assign(cloneStack(s), { n: k }); s.n -= k; inv.set(i, s); } return; }
    if (accept && !accept(cursor.s)) return;
    if (!s) { inv.set(i, Object.assign(cloneStack(cursor.s), { n: 1 })); cursor.s.n--; }
    else if (sameKind(s, cursor.s) && s.n < ITEMS[s.name].stack) { s.n++; cursor.s.n--; inv.set(i, s); }
    else if (!sameKind(s, cursor.s)) { inv.set(i, cursor.s); cursor.s = s; return; }
    if (cursor.s && cursor.s.n <= 0) cursor.s = null;
  },
  // move a whole stack into the first accepting range
  shift(inv, i, targets) {
    let s = inv.get(i); if (!s) return;
    for (const t of targets) {
      if (!s) break;
      if (t.accept && !t.accept(s)) continue;
      const left = t.inv.add(s, t.from, t.to);
      if (left < s.n) { if (left === 0) { inv.set(i, null); s = null; } else { s.n = left; inv.set(i, s); } }
    }
  },
};

// ---- furnace and kiln ----------------------------------------------------------------------------
const COOK_TICKS = 200;
const FURNACE = {
  create() { return { type: 'furnace', inv: [null, null, null], burn: 0, burnMax: 0, cook: 0, xp: 0 }; },
  canSmelt(t, kiln) {
    const inp = t.inv[0]; if (!inp) return null;
    const r = SMELT[inp.name]; if (!r || (kiln && !r.kiln)) return null;
    const out = t.inv[2];
    if (out && (out.name !== r.out || out.n >= ITEMS[r.out].stack)) return null;
    return r;
  },
  tick(t, kiln) {
    const r = this.canSmelt(t, kiln);
    let wasLit = t.burn > 0;
    if (t.burn > 0) t.burn--;
    if (t.burn <= 0 && r) {
      const fuel = t.inv[1], d = fuel && ITEMS[fuel.name];
      if (d && d.burn) {
        t.burn = t.burnMax = Math.round(d.burn * 20 * (kiln ? 0.6 : 1));
        fuel.n--; if (fuel.n <= 0) t.inv[1] = d.fluid === 'lava' ? mkStack('bucket') : null;
      }
    }
    if (t.burn > 0 && r) {
      t.cook += kiln ? 2 : 1;
      if (t.cook >= COOK_TICKS) {
        t.cook = 0;
        t.inv[0].n--; if (t.inv[0].n <= 0) t.inv[0] = null;
        if (t.inv[2]) t.inv[2].n++; else t.inv[2] = mkStack(r.out, 1);
        t.xp += r.xp;
      }
    } else t.cook = Math.max(0, t.cook - 2);
    return { lit: t.burn > 0, changed: wasLit !== (t.burn > 0) };
  },
};

// ---- alchemy stand ---------------------------------------------------------------------------------
const ALCHEMY = {
  create() { return { type: 'alchemy', inv: [null, null, null, null, null], progress: 0, fuel: 0 }; }, // 0-2 bottles, 3 ingredient, 4 fuel
  result(bottle, ing) { return bottle && ing ? BREWS[bottle.name + '+' + ing.name] || null : null; },
  tick(t) {
    const ing = t.inv[3];
    const any = ing && [0, 1, 2].some(i => this.result(t.inv[i], ing));
    if (!any) { t.progress = 0; return false; }
    if (t.fuel <= 0) { const f = t.inv[4]; if (f && (f.name === 'ember_crystal' || f.name === 'coal' || f.name === 'charcoal' || f.name === 'blast_powder')) { t.fuel = f.name === 'ember_crystal' ? 12 : 4; f.n--; if (f.n <= 0) t.inv[4] = null; } else return false; }
    t.progress++;
    if (t.progress >= 240) {
      t.progress = 0; t.fuel--;
      for (let i = 0; i < 3; i++) { const r = this.result(t.inv[i], ing); if (r) t.inv[i] = mkStack(r, 1); }
      ing.n--; if (ing.n <= 0) t.inv[3] = null;
      return true;
    }
    return false;
  },
};

// ---- inscriptions: Prismhold's rune system -----------------------------------------------------------
const RUNES = {
  keen: { name: 'Keen Edge', max: 4, applies: (d) => d.tool && (d.tool.type === 'sword' || d.tool.type === 'axe') || /spear/.test(d.name), desc: 'bites deeper' },
  delving: { name: 'Delving', max: 4, applies: (d) => d.tool && d.tool.type !== 'sword', desc: 'works faster' },
  bounty: { name: 'Bounty', max: 3, applies: (d) => d.tool && (d.tool.type === 'pick' || d.tool.type === 'sword' || d.tool.type === 'shovel'), desc: 'yields more' },
  everlast: { name: 'Everlast', max: 3, applies: (d) => maxDurability(d) > 0, desc: 'wears slowly' },
  kindle: { name: 'Kindling', max: 2, applies: (d) => d.tool && d.tool.type === 'sword' || d.use === 'bow', desc: 'sets foes alight' },
  warding: { name: 'Warding', max: 4, applies: (d) => !!d.armor, desc: 'turns blows aside' },
  emberward: { name: 'Emberward', max: 3, applies: (d) => !!d.armor, desc: 'shrugs off fire' },
  featherfall: { name: 'Featherstep', max: 3, applies: (d) => d.armor && d.armor.slot === 3, desc: 'softens landings' },
  tidebreath: { name: 'Tidebreath', max: 3, applies: (d) => d.armor && d.armor.slot === 0, desc: 'holds the breath' },
  swiftdraw: { name: 'Swiftdraw', max: 3, applies: (d) => d.use === 'bow' || d.use === 'crossbow', desc: 'draws quickly' },
  trueflight: { name: 'Trueflight', max: 3, applies: (d) => d.use === 'bow' || d.use === 'crossbow', desc: 'arrows strike harder' },
};
const INSCRIBE = {
  // three offers, determined by the item and the table's seed so they stay put until used
  offers(stack, seed) {
    if (!stack) return [];
    const d = ITEMS[stack.name];
    const names = Object.keys(RUNES).filter(k => RUNES[k].applies(d) && (!stack.ench || (stack.ench[k] || 0) < RUNES[k].max));
    if (!names.length) return [];
    const r = PH.rng(seed ^ PH.hashStr(stack.name + JSON.stringify(stack.ench || {})));
    const pool = r.shuffle(names.slice());
    return [1, 2, 3].map((tier, i) => {
      const rune = pool[i % pool.length], cur = stack.ench && stack.ench[rune] || 0;
      const level = Math.min(RUNES[rune].max, Math.max(cur + 1, tier === 3 ? 2 + r.int(2) : tier === 2 ? 1 + r.int(2) : 1));
      return { rune, level, levels: tier * 3, cost: tier, tier };
    });
  },
  apply(stack, offer) { stack.ench = Object.assign({}, stack.ench || {}); stack.ench[offer.rune] = offer.level; },
};
const ANVIL = {
  // repair two of the same item, merge their runes; or repair with the item's own material
  combine(a, b) {
    if (!a || !b) return null;
    const d = ITEMS[a.name], max = maxDurability(d);
    if (!max) return null;
    const out = cloneStack(a);
    let cost = 1;
    if (a.name === b.name) {
      out.dur = Math.min(max, a.dur + b.dur + Math.floor(max * 0.12));
      if (b.ench) { out.ench = Object.assign({}, a.ench || {}); for (const k in b.ench) { const have = out.ench[k] || 0; out.ench[k] = Math.min(RUNES[k].max, have === b.ench[k] ? have + 1 : Math.max(have, b.ench[k])); cost += 2; } }
      return { out, cost, used: 1 };
    }
    const rec = RECIPES.find(r => r.out === a.name && r.key && r.key.M);
    if (rec && CRAFT.tagMatch(rec.key.M, b.name) && a.dur < max) {
      const units = Math.min(b.n, Math.ceil((max - a.dur) / (max * 0.34)));
      out.dur = Math.min(max, a.dur + units * Math.ceil(max * 0.34));
      return { out, cost: units, used: units };
    }
    return null;
  },
};

// ---- loot ---------------------------------------------------------------------------------------
const LOOT = {
  village: [['bread', 1, 4, 8], ['apple', 1, 4, 6], ['amber', 1, 4, 5], ['seeds', 2, 8, 5], ['iron_ingot', 1, 3, 2], ['torch', 4, 12, 4], ['oak_sapling', 1, 3, 3]],
  smithy: [['iron_ingot', 1, 5, 6], ['copper_ingot', 2, 6, 5], ['iron_pickaxe', 1, 1, 2], ['iron_sword', 1, 1, 2], ['iron_helmet', 1, 1, 1], ['coal', 3, 10, 6], ['amber', 2, 6, 3], ['saddle', 1, 1, 1]],
  mine: [['rail', 4, 16, 6], ['coal', 2, 12, 7], ['iron_ingot', 1, 4, 4], ['gold_ingot', 1, 3, 2], ['bread', 1, 3, 4], ['torch', 4, 16, 6], ['powered_rail', 2, 6, 2], ['sparkdust', 2, 8, 3], ['minecart', 1, 1, 2], ['sapphire', 1, 2, 1], ['powder_keg', 1, 2, 1]],
  temple: [['gold_ingot', 2, 6, 5], ['sapphire', 1, 3, 3], ['ruby', 1, 2, 2], ['amber', 2, 8, 5], ['bone', 2, 6, 4], ['golden_carrot', 1, 3, 2], ['saddle', 1, 1, 2], ['rabbit_foot', 1, 2, 2]],
  jungle: [['amber', 3, 8, 5], ['gold_ingot', 1, 5, 4], ['ruby', 1, 2, 2], ['sparkdust', 4, 10, 3], ['bow', 1, 1, 2], ['arrow', 6, 18, 4], ['melon_seeds', 2, 5, 3], ['bamboo', 4, 10, 2]],
  ship: [['paper', 2, 8, 4], ['blank_map', 1, 1, 2], ['compass', 1, 1, 2], ['iron_ingot', 1, 4, 4], ['gold_ingot', 1, 3, 3], ['rope', 2, 6, 4], ['bread', 1, 3, 3], ['turtle_scute', 1, 3, 2], ['writable_book', 1, 1, 1], ['amber', 2, 5, 3]],
  ocean: [['shell', 2, 6, 6], ['quartz', 2, 7, 4], ['tide_lamp', 1, 2, 2], ['sapphire', 1, 2, 2], ['raw_fish', 2, 5, 4], ['turtle_scute', 1, 2, 2], ['amber', 2, 6, 3]],
  nest: [['bone', 2, 6, 6], ['string', 2, 6, 5], ['bread', 1, 3, 3], ['iron_ingot', 1, 3, 3], ['amber', 1, 4, 3], ['sparkdust', 2, 6, 2], ['iron_spear', 1, 2, 1], ['saddle', 1, 1, 1]],
  raider: [['amber', 4, 12, 6], ['arrow', 4, 16, 5], ['crossbow', 1, 1, 3], ['bolt', 4, 10, 4], ['iron_ingot', 2, 6, 4], ['raider_token', 1, 3, 4], ['cooked_pork', 2, 5, 3]],
  hut: [['spore_sac', 1, 4, 4], ['glass_bottle', 2, 5, 5], ['bog_moss', 2, 6, 5], ['gloam_essence', 1, 2, 2], ['glow_berries', 2, 6, 3], ['sugar', 2, 6, 3], ['potion_healing', 1, 1, 2], ['alchemy_stand', 1, 1, 1]],
  shrine: [['amber', 2, 6, 5], ['quartz', 2, 8, 4], ['book', 1, 3, 4], ['potion_healing', 1, 1, 2], ['silver_ingot', 1, 3, 2], ['blank_map', 1, 1, 2]],
  citadel: [['embersteel_ingot', 1, 3, 3], ['ember_crystal', 2, 6, 4], ['gold_ingot', 2, 8, 5], ['ruby', 1, 4, 3], ['wisp_ash', 1, 4, 3], ['potion_fire_resistance', 1, 1, 2], ['quartz', 4, 12, 4]],
  archive: [['book', 2, 6, 6], ['quartz', 3, 9, 4], ['silver_ingot', 1, 4, 3], ['amber', 4, 12, 4], ['writable_book', 1, 1, 2], ['sapphire', 1, 3, 3], ['potion_night_vision', 1, 1, 2], ['golden_carrot', 1, 4, 2]],
  pale: [['prismite_shard', 1, 3, 3], ['void_silk', 2, 6, 5], ['quartz', 4, 12, 4], ['potion_slow_falling', 1, 2, 3], ['sapphire', 2, 5, 3], ['amber', 6, 16, 3]],
  fishing: [['raw_fish', 1, 1, 62], ['kelp_fiber', 1, 2, 12], ['shell', 1, 1, 8], ['bone', 1, 1, 5], ['string', 1, 2, 4], ['saddle', 1, 1, 1], ['bow', 1, 1, 1], ['amber', 1, 3, 3], ['turtle_scute', 1, 1, 2], ['writable_book', 1, 1, 1], ['tidepearl', 0, 0, 0]],
};
LOOT.roll = function (table, rng, rolls) {
  const t = LOOT[table] || LOOT.village;
  const total = t.reduce((a, e) => a + e[3], 0);
  const out = [];
  for (let k = 0; k < rolls; k++) {
    let x = rng() * total;
    for (const [name, lo, hi, w] of t) { if ((x -= w) < 0) { const n = lo + rng.int(hi - lo + 1); if (n > 0) out.push(mkStack(name, Math.min(n, ITEMS[name].stack))); break; } }
  }
  return out;
};
// fill a chest inventory from a loot table, scattered over its slots
LOOT.fill = function (slots, table, seed) {
  const r = PH.rng(seed);
  const items = LOOT.roll(table, r, 5 + r.int(5));
  for (const s of items) { for (let tries = 0; tries < 12; tries++) { const i = r.int(slots.length); if (!slots[i]) { slots[i] = s; break; } } }
  return slots;
};
