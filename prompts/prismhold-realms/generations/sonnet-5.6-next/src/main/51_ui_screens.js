// ---------------------------------------------------------------------------------------------
// SCREENS: inventory and crafting, containers, trading, writing, maps, menus and settings.
// ---------------------------------------------------------------------------------------------
const proxyInv = (arr) => { const p = Object.create(Inventory.prototype); p.slots = arr; p.version = 0; return p; };

const SCREEN_KIT = {
  panel(scr, title, cls) {
    const wrap = h('div', 'backdrop', scr.el);
    const p = h('div', 'panel ' + (cls || ''), wrap);
    if (title) { const t = h('div', 'panel-title', p); h('span', '', t, title); }
    return p;
  },
  button(parent, text, fn, cls) { const b = h('button', 'btn ' + (cls || ''), parent, text); b.addEventListener('click', (e) => { e.stopPropagation(); G.sound('ui_click', null); fn(e); }); return b; },
  // an interactive slot bound to inv[i]
  slot(scr, ui, parent, inv, i, opts = {}) {
    const view = ui.makeSlotView(parent);
    if (opts.cls) view.el.classList.add(opts.cls);
    const p = ui.game.player;
    const paint = () => ui.paintSlot(view, opts.virtual ? opts.virtual() : inv.get(i));
    scr.painters.push(paint);
    view.el.addEventListener('mouseenter', () => { const s = opts.virtual ? opts.virtual() : inv.get(i); if (s && !p.cursor.s) ui.showTip(ui.describe(s)); else if (!s && opts.hint) ui.showTip(opts.hint); if (scr.drag && p.cursor.s && !opts.virtual) scr.drag.add({ inv, i, opts }); });
    view.el.addEventListener('mouseleave', () => ui.showTip(null));
    view.el.addEventListener('contextmenu', (e) => e.preventDefault());
    view.el.addEventListener('mousedown', (e) => {
      e.preventDefault(); e.stopPropagation(); ui.showTip(null);
      if (opts.onClick) { opts.onClick(e); scr.changed(); return; }
      if (e.shiftKey && opts.shift) { SLOTS.shift(inv, i, opts.shift()); ui.game.sound('ui_move', null); scr.changed(); return; }
      if (p.cursor.s) { scr.drag = new Set([{ inv, i, opts }]); scr.dragButton = e.button; return; }
      if (e.button === 2) SLOTS.right(inv, i, p.cursor, opts.accept); else SLOTS.left(inv, i, p.cursor, opts.accept);
      ui.game.sound('ui_move', null); scr.changed();
    });
    view.el.addEventListener('dblclick', () => { const c = p.cursor.s; if (!c) return; const max = ITEMS[c.name].stack; for (let k = 0; k < p.inv.slots.length && c.n < max; k++) { const s = p.inv.get(k); if (s && sameKind(s, c)) { const n = Math.min(s.n, max - c.n); c.n += n; s.n -= n; p.inv.set(k, s); } } scr.changed(); });
    return view;
  },
  setup(scr, ui) {
    scr.painters = [];
    const p = ui.game.player;
    scr.changed = () => { if (scr.onChange) scr.onChange(); scr.painters.forEach(f => f()); };
    const up = () => {
      const drag = scr.drag; if (!drag) return; scr.drag = null;
      const list = [...drag], seen = [];
      for (const d of list) if (!seen.some(s => s.inv === d.inv && s.i === d.i)) seen.push(d);
      const c = p.cursor.s; if (!c) return;
      if (seen.length === 1) { const d = seen[0]; if (scr.dragButton === 2) SLOTS.right(d.inv, d.i, p.cursor, d.opts.accept); else SLOTS.left(d.inv, d.i, p.cursor, d.opts.accept); }
      else {
        // dragging spreads the held stack: evenly with the left button, one each with the right
        const each = scr.dragButton === 2 ? 1 : Math.max(1, Math.floor(c.n / seen.length));
        for (const d of seen) { if (!p.cursor.s) break; const s = d.inv.get(d.i); if ((s && !sameKind(s, c)) || (d.opts.accept && !d.opts.accept(c))) continue; const room = ITEMS[c.name].stack - (s ? s.n : 0), n = Math.min(each, room, c.n); if (n <= 0) continue; if (s) { s.n += n; d.inv.set(d.i, s); } else d.inv.set(d.i, Object.assign(cloneStack(c), { n })); c.n -= n; if (c.n <= 0) p.cursor.s = null; }
      }
      ui.game.sound('ui_move', null); scr.changed();
    };
    window.addEventListener('mouseup', up);
    const prev = scr.onClose;
    scr.onClose = () => { window.removeEventListener('mouseup', up); if (prev) prev(); if (scr.cleanup) scr.cleanup(); };
    scr.update = () => { scr.painters.forEach(f => f()); if (scr.onUpdate) scr.onUpdate(); };
  },
  playerGrid(scr, ui, parent, shiftTargets) {
    const p = ui.game.player;
    const box = h('div', 'inv-block', parent);
    const grid = h('div', 'grid g9', box);
    const toOther = (i) => () => shiftTargets ? shiftTargets(i) : (i < 9 ? [{ inv: p.inv, from: 9, to: 36 }] : [{ inv: p.inv, from: 0, to: 9 }]);
    for (let i = 9; i < 36; i++) this.slot(scr, ui, grid, p.inv, i, { shift: toOther(i) });
    const hot = h('div', 'grid g9 hotrow', box);
    for (let i = 0; i < 9; i++) this.slot(scr, ui, hot, p.inv, i, { shift: toOther(i) });
    return box;
  },
  craftArea(scr, ui, parent, w) {
    const p = ui.game.player, grid = new Inventory(w * w);
    const area = h('div', 'craft-area', parent);
    const gridEl = h('div', 'grid g' + w, area);
    let result = null;
    const compute = () => { result = CRAFT.match(grid.slots.map(s => s ? s.name : null), w); };
    for (let i = 0; i < w * w; i++) this.slot(scr, ui, gridEl, grid, i, { shift: () => [{ inv: p.inv, from: 9, to: 36 }, { inv: p.inv, from: 0, to: 9 }] });
    h('div', 'arrow', area, '→');
    const craftOnce = () => {
      for (let i = 0; i < grid.slots.length; i++) { const s = grid.slots[i]; if (!s) continue; const d = ITEMS[s.name]; s.n--; if (s.n <= 0) grid.slots[i] = d.fluid || d.name === 'milk_bucket' ? mkStack('bucket') : null; }
    };
    const made = (name, n) => { p.stats.crafted += n; ui.game.sound('craft', null); ui.game.emit('craft', { item: name, n }); };
    this.slot(scr, ui, area, null, 0, { cls: 'result', virtual: () => result ? { name: result.out, n: result.n, dur: maxDurability(ITEMS[result.out]) || undefined } : null,
      onClick: (e) => {
        compute(); if (!result) return;
        const out = result.out, n = result.n;
        if (e.shiftKey) { let guard = 64, total = 0; while (result && result.out === out && guard-- > 0) { const s = mkStack(out, n); const test = Object.assign(new Inventory(p.inv.slots.length), {}); test.slots = p.inv.slots.map(cloneStack); if (test.add(cloneStack(s), 0, 36) > 0) break; p.inv.add(s, 0, 36); total += n; craftOnce(); compute(); } if (total) made(out, total); return; }
        const c = p.cursor.s, s = mkStack(out, n);
        if (c && (!sameKind(c, s) || c.n + n > ITEMS[out].stack)) return;
        if (c) c.n += n; else p.cursor.s = s;
        craftOnce(); made(out, n);
      } });
    const prevChange = scr.onChange; scr.onChange = () => { if (prevChange) prevChange(); compute(); };
    const prevClean = scr.cleanup; scr.cleanup = () => { if (prevClean) prevClean(); for (const s of grid.slots) if (s) { const left = p.inv.add(s, 0, 36); if (left) p.dropStack(Object.assign(cloneStack(s), { n: left })); } grid.clear(); };
    return { grid, w, compute, get result() { return result; } };
  },
  // searchable recipe book that fills the crafting grid from the inventory
  recipeBook(scr, ui, parent, craft) {
    const p = ui.game.player;
    const box = h('div', 'recipe-book', parent);
    const search = h('input', 'search', box); search.placeholder = 'Search ' + RECIPES.length + ' recipes…'; search.type = 'text';
    const toggle = h('label', 'only', box); const only = h('input', '', toggle); only.type = 'checkbox'; toggle.appendChild(document.createTextNode(' craftable now'));
    const list = h('div', 'recipe-list', box);
    const info = h('div', 'recipe-info', box, 'Pick a recipe to lay it out');
    const haveFor = (r) => {
      const pool = new Map();
      for (const s of [...p.inv.slots.slice(0, 36), ...craft.grid.slots]) if (s) pool.set(s.name, (pool.get(s.name) || 0) + s.n);
      for (const [want, n] of CRAFT.ingredients(r)) {
        let need = n;
        for (const [name, c] of pool) { if (!CRAFT.tagMatch(want, name)) continue; const k = Math.min(c, need); pool.set(name, c - k); need -= k; if (!need) break; }
        if (need) return false;
      }
      return true;
    };
    const fill = (r) => {
      for (let i = 0; i < craft.grid.slots.length; i++) { const s = craft.grid.slots[i]; if (s) { p.inv.add(s, 0, 36); craft.grid.slots[i] = null; } }
      const w = craft.w;
      const cells = [];
      if (r.pat) r.pat.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== ' ') cells.push([y * w + x, r.key[ch]]); }));
      else r.in.forEach((want, i) => cells.push([i, want]));
      for (const [at, want] of cells) {
        const k = p.inv.slots.findIndex((s, i) => i < 36 && s && CRAFT.tagMatch(want, s.name));
        if (k < 0) continue;
        craft.grid.slots[at] = p.inv.take(k, 1);
      }
      scr.changed();
    };
    const nice = (n) => n[0] === '#' ? 'any ' + { planks: 'planks', logs: 'log', wool: 'wool', stonemat: 'cobble', coals: 'coal', flowers: 'flower', mushrooms: 'mushroom' }[n.slice(1)] : ITEMS[n].label;
    const render = () => {
      list.innerHTML = '';
      const q = search.value.trim().toLowerCase();
      let shown = 0;
      const sorted = RECIPES.map(r => [r, haveFor(r)]).filter(([r, ok]) => (!only.checked || ok) && (!q || ITEMS[r.out].label.toLowerCase().includes(q) || r.out.includes(q))).sort((a, b) => b[1] - a[1]);
      for (const [r, ok] of sorted) {
        if (shown++ > 140) break;
        const fits = CRAFT.size(r) <= craft.w;
        const cell = h('div', 'recipe' + (ok && fits ? ' can' : '') + (fits ? '' : ' big'), list);
        ICONS.element(r.out, 40, ui.style, cell);
        const tip = '<b>' + ITEMS[r.out].label + (r.n > 1 ? ' ×' + r.n : '') + '</b><br><small>' + CRAFT.ingredients(r).map(([n, c]) => c + ' ' + nice(n)).join(', ') + (fits ? '' : '<br>Needs a crafting table') + '</small>';
        cell.addEventListener('mouseenter', () => ui.showTip(tip)); cell.addEventListener('mouseleave', () => ui.showTip(null));
        cell.addEventListener('mousedown', (e) => { e.preventDefault(); info.textContent = ITEMS[r.out].label + ': ' + CRAFT.ingredients(r).map(([n, c]) => c + ' × ' + nice(n)).join(', ') + (fits ? '' : ' — needs a crafting table'); if (fits) fill(r); });
      }
    };
    search.addEventListener('input', render); only.addEventListener('change', render);
    render();
    scr.refreshBook = render;
    return box;
  },
};

SCREENS.inventory = (scr, ui) => {
  const p = ui.game.player;
  if (p.creative) return SCREENS.creative(scr, ui);
  SCREEN_KIT.setup(scr, ui);
  const panel = SCREEN_KIT.panel(scr, 'Satchel', 'wide');
  const cols = h('div', 'cols', panel);
  const left = h('div', 'col', cols);
  const top = h('div', 'row', left);
  const armor = h('div', 'armor-col', top);
  const names = ['Helmet', 'Chestplate', 'Leggings', 'Boots'];
  for (let i = 0; i < 4; i++) SCREEN_KIT.slot(scr, ui, armor, p.inv, 36 + i, { hint: names[i], accept: (s) => ITEMS[s.name].armor && ITEMS[s.name].armor.slot === i, shift: () => [{ inv: p.inv, from: 9, to: 36 }] });
  SCREEN_KIT.slot(scr, ui, armor, p.inv, 40, { cls: 'off', hint: 'Off hand' });
  const craftWrap = h('div', 'craft-wrap', top);
  h('div', 'sub', craftWrap, 'Hand crafting');
  const craft = SCREEN_KIT.craftArea(scr, ui, craftWrap, 2);
  SCREEN_KIT.playerGrid(scr, ui, left, (i) => { const s = p.inv.get(i), d = s && ITEMS[s.name]; const list = []; if (d && d.armor) list.push({ inv: p.inv, from: 36 + d.armor.slot, to: 37 + d.armor.slot }); list.push(i < 9 ? { inv: p.inv, from: 9, to: 36 } : { inv: p.inv, from: 0, to: 9 }); return list; });
  SCREEN_KIT.recipeBook(scr, ui, cols, craft);
  scr.changed();
};
SCREENS.crafting = (scr, ui) => {
  SCREEN_KIT.setup(scr, ui);
  const panel = SCREEN_KIT.panel(scr, 'Crafting Table', 'wide');
  const cols = h('div', 'cols', panel), left = h('div', 'col', cols);
  const craft = SCREEN_KIT.craftArea(scr, ui, left, 3);
  SCREEN_KIT.playerGrid(scr, ui, left);
  SCREEN_KIT.recipeBook(scr, ui, cols, craft);
  scr.changed();
};
SCREENS.creative = (scr, ui) => {
  SCREEN_KIT.setup(scr, ui);
  const p = ui.game.player;
  const panel = SCREEN_KIT.panel(scr, 'Everything', 'wide');
  const bar = h('div', 'row tabs', panel);
  const search = h('input', 'search', bar); search.placeholder = 'Search items…'; search.type = 'text';
  let cat = 'all';
  const cats = ['all', 'building', 'nature', 'colour', 'utility', 'engineering', 'tool', 'food', 'brew', 'material', 'creatures'];
  const list = h('div', 'creative-list', panel);
  const render = () => {
    list.innerHTML = '';
    const q = search.value.trim().toLowerCase();
    if (cat === 'creatures') {
      for (const k in SPECIES) { const d = SPECIES[k]; if (!d.rig || d.boss || (q && !d.name.toLowerCase().includes(q))) continue; SCREEN_KIT.button(list, d.name, () => { const dir = p.lookDir(); ui.game.entities.spawn(k, p.x + dir[0] * 4, p.y + 1, p.z + dir[2] * 4, { persistent: true }); }, 'creature ' + (d.hostile ? 'bad' : '')); }
      return;
    }
    for (const name of ITEM_ORDER) {
      const d = ITEMS[name];
      if (cat !== 'all' && d.cat !== cat) continue;
      if (q && !d.label.toLowerCase().includes(q) && !name.includes(q)) continue;
      const cell = h('div', 'slot', list); ICONS.element(name, 64, ui.style, cell);
      cell.addEventListener('mouseenter', () => ui.showTip('<b>' + d.label + '</b>')); cell.addEventListener('mouseleave', () => ui.showTip(null));
      cell.addEventListener('contextmenu', (e) => e.preventDefault());
      cell.addEventListener('mousedown', (e) => { e.preventDefault(); const n = e.button === 2 ? 1 : d.stack; if (e.shiftKey) p.inv.add(mkStack(name, n), 0, 36); else p.cursor.s = p.cursor.s && p.cursor.s.name === name ? Object.assign(p.cursor.s, { n: Math.min(d.stack, p.cursor.s.n + 1) }) : mkStack(name, n); scr.changed(); });
    }
  };
  for (const c of cats) { const b = SCREEN_KIT.button(bar, c, () => { cat = c; bar.querySelectorAll('.btn').forEach(x => x.classList.toggle('on', x === b)); render(); }, 'tab' + (c === cat ? ' on' : '')); }
  search.addEventListener('input', render);
  const bottom = h('div', 'row', panel);
  const hot = h('div', 'grid g9 hotrow', bottom);
  for (let i = 0; i < 9; i++) SCREEN_KIT.slot(scr, ui, hot, p.inv, i, {});
  SCREEN_KIT.button(bottom, '✕ Destroy held', () => { p.cursor.s = null; });
  render(); scr.changed();
};
SCREENS.chest = (scr, ui) => {
  SCREEN_KIT.setup(scr, ui);
  const p = ui.game.player, tile = scr.data.tile, inv = proxyInv(tile.inv);
  const panel = SCREEN_KIT.panel(scr, scr.data.name || 'Chest');
  const grid = h('div', 'grid g9', panel);
  for (let i = 0; i < tile.inv.length; i++) SCREEN_KIT.slot(scr, ui, grid, inv, i, { shift: () => [{ inv: p.inv, from: 0, to: 36 }] });
  h('div', 'sub', panel, 'Satchel');
  SCREEN_KIT.playerGrid(scr, ui, panel, () => [{ inv, from: 0, to: tile.inv.length }]);
  scr.onChange = () => { if (tile.x !== undefined) { const c = ui.game.world.chunkAt(tile.x, tile.z); if (c) c.modified = true; } ui.game.emit('chest_changed', { tile }); };
  scr.cleanup = () => ui.game.sound('chest_close', null);
  scr.changed();
};
const progressBar = (parent, cls) => { const b = h('div', 'pbar ' + cls, parent), f = h('i', '', b); return (v) => { f.style.setProperty('--v', PH.clamp(v, 0, 1)); }; };
SCREENS.furnace = (scr, ui) => {
  SCREEN_KIT.setup(scr, ui);
  const p = ui.game.player, t = scr.data.tile, inv = proxyInv(t.inv), kiln = scr.data.kiln;
  const panel = SCREEN_KIT.panel(scr, kiln ? 'Kiln' : 'Furnace');
  const area = h('div', 'furnace-area', panel);
  const colA = h('div', 'col', area);
  SCREEN_KIT.slot(scr, ui, colA, inv, 0, { hint: 'To smelt', shift: () => [{ inv: p.inv, from: 0, to: 36 }] });
  const flame = progressBar(colA, 'flame');
  SCREEN_KIT.slot(scr, ui, colA, inv, 1, { hint: 'Fuel', accept: (s) => !!ITEMS[s.name].burn, shift: () => [{ inv: p.inv, from: 0, to: 36 }] });
  const arrow = progressBar(area, 'cook');
  SCREEN_KIT.slot(scr, ui, area, inv, 2, { cls: 'result', accept: () => false, onClick: (e) => { const s = inv.get(2); if (!s) return; if (e.shiftKey) { const left = p.inv.add(s, 0, 36); inv.set(2, left ? Object.assign(s, { n: left }) : null); } else if (!p.cursor.s) { p.cursor.s = s; inv.set(2, null); } else if (sameKind(p.cursor.s, s) && p.cursor.s.n + s.n <= ITEMS[s.name].stack) { p.cursor.s.n += s.n; inv.set(2, null); } else return; if (t.xp >= 1) { p.gainXp(Math.floor(t.xp)); t.xp %= 1; } ui.game.emit('smelt_take', { item: s.name }); } });
  const note = h('div', 'sub', panel, kiln ? 'A kiln fires ores, sand and clay twice as fast.' : 'Smelts anything that can be smelted or cooked.');
  SCREEN_KIT.playerGrid(scr, ui, panel, (i) => { const s = p.inv.get(i); const list = []; if (s && SMELT[s.name] && (!kiln || SMELT[s.name].kiln)) list.push({ inv, from: 0, to: 1 }); if (s && ITEMS[s.name].burn) list.push({ inv, from: 1, to: 2 }); list.push(i < 9 ? { inv: p.inv, from: 9, to: 36 } : { inv: p.inv, from: 0, to: 9 }); return list; });
  scr.onUpdate = () => { flame(t.burnMax ? t.burn / t.burnMax : 0); arrow(t.cook / COOK_TICKS); };
  scr.changed();
};
SCREENS.alchemy = (scr, ui) => {
  SCREEN_KIT.setup(scr, ui);
  const p = ui.game.player, t = scr.data.tile, inv = proxyInv(t.inv);
  const panel = SCREEN_KIT.panel(scr, 'Alchemy Stand');
  const area = h('div', 'alchemy-area', panel);
  const topRow = h('div', 'row', area);
  const fc = h('div', 'col', topRow); h('div', 'sub', fc, 'Fire'); SCREEN_KIT.slot(scr, ui, fc, inv, 4, { hint: 'Fuel: coal, charcoal, ember crystal or blast powder', shift: () => [{ inv: p.inv, from: 0, to: 36 }] });
  const ic = h('div', 'col', topRow); h('div', 'sub', ic, 'Ingredient'); SCREEN_KIT.slot(scr, ui, ic, inv, 3, { hint: 'Ingredient', shift: () => [{ inv: p.inv, from: 0, to: 36 }] });
  const prog = progressBar(area, 'cook');
  const bottles = h('div', 'row', area);
  for (let i = 0; i < 3; i++) SCREEN_KIT.slot(scr, ui, bottles, inv, i, { hint: 'Bottle', accept: (s) => /potion|bottle|tonic/.test(s.name), shift: () => [{ inv: p.inv, from: 0, to: 36 }] });
  const guide = h('div', 'brew-guide', panel);
  guide.innerHTML = '<b>First:</b> water bottle + grain, bog moss or spore sac → tonic base. <b>Then</b> add: ' + POTIONS.map(([n, l, , ing]) => '<span>' + ITEMS[ing].label + ' → ' + l + '</span>').join(' ') + ' <span>Water + sugar → Swiftness</span>';
  SCREEN_KIT.playerGrid(scr, ui, panel, (i) => { const s = p.inv.get(i); const list = []; if (s && /water_bottle|tonic_base/.test(s.name)) list.push({ inv, from: 0, to: 3 }); else if (s && Object.keys(BREWS).some(k => k.endsWith('+' + s.name))) list.push({ inv, from: 3, to: 4 }); else if (s && /coal|ember_crystal|blast_powder/.test(s.name)) list.push({ inv, from: 4, to: 5 }); list.push(i < 9 ? { inv: p.inv, from: 9, to: 36 } : { inv: p.inv, from: 0, to: 9 }); return list; });
  scr.onUpdate = () => prog(t.progress / 240);
  scr.changed();
};
SCREENS.anvil = (scr, ui) => {
  SCREEN_KIT.setup(scr, ui);
  const p = ui.game.player, inv = new Inventory(2);
  const panel = SCREEN_KIT.panel(scr, 'Anvil');
  h('div', 'sub', panel, 'Repair a tool with its own material, or join two alike to merge their runes.');
  const area = h('div', 'furnace-area', panel);
  SCREEN_KIT.slot(scr, ui, area, inv, 0, { hint: 'Item to repair', shift: () => [{ inv: p.inv, from: 0, to: 36 }] });
  h('div', 'arrow', area, '+');
  SCREEN_KIT.slot(scr, ui, area, inv, 1, { hint: 'Second item or material', shift: () => [{ inv: p.inv, from: 0, to: 36 }] });
  h('div', 'arrow', area, '→');
  let res = null;
  SCREEN_KIT.slot(scr, ui, area, null, 0, { cls: 'result', virtual: () => res && res.out, onClick: () => { if (!res || p.cursor.s) return; if (!p.creative && p.level < res.cost) { ui.game.toast('You need ' + res.cost + ' levels', 'warn'); return; } if (!p.creative) p.level -= res.cost; p.cursor.s = res.out; const b = inv.get(1); b.n -= res.used; inv.set(1, b); inv.set(0, null); res = null; ui.game.sound('anvil', null); ui.game.emit('anvil', {}); } });
  const cost = h('div', 'cost', panel);
  SCREEN_KIT.playerGrid(scr, ui, panel, () => [{ inv, from: 0, to: 2 }]);
  scr.onChange = () => { res = ANVIL.combine(inv.get(0), inv.get(1)); cost.textContent = res ? 'Cost: ' + res.cost + ' level' + (res.cost > 1 ? 's' : '') + ' (you have ' + p.level + ')' : ''; };
  scr.cleanup = () => { for (const s of inv.slots) if (s) p.give(s); };
  scr.changed();
};
// each rune is a little constellation drawn from its name
function drawRune(canvas, key, color) {
  const g = canvas.getContext('2d'), w = canvas.width, r = PH.rng(PH.hashStr('rune:' + key));
  g.clearRect(0, 0, w, w); g.strokeStyle = color; g.lineWidth = w * 0.065; g.lineCap = 'round'; g.shadowColor = color; g.shadowBlur = w * 0.15;
  const pt = () => [w * (0.22 + 0.28 * r.int(3)), w * (0.16 + 0.17 * r.int(5))];
  g.beginPath(); g.moveTo(w * 0.5, w * 0.14); g.lineTo(w * 0.5, w * 0.86); g.stroke();
  let last = pt();
  for (let i = 0; i < 4; i++) { const next = pt(); g.beginPath(); g.moveTo(...last); if (r() < 0.3) g.quadraticCurveTo(w * r(), w * r(), ...next); else g.lineTo(...next); g.stroke(); last = r() < 0.35 ? pt() : next; }
  g.beginPath(); g.arc(...pt(), w * 0.04, 0, 6.28); g.stroke();
}
SCREENS.inscribe = (scr, ui) => {
  SCREEN_KIT.setup(scr, ui);
  const p = ui.game.player, inv = new Inventory(2);
  const panel = SCREEN_KIT.panel(scr, 'Inscribing Table');
  h('div', 'sub', panel, 'Set a tool or armour piece and some quartz. Choose a rune to carve; deeper runes cost more experience.');
  const area = h('div', 'inscribe-area', panel);
  const col = h('div', 'col', area);
  SCREEN_KIT.slot(scr, ui, col, inv, 0, { hint: 'Item to inscribe', shift: () => [{ inv: p.inv, from: 0, to: 36 }] });
  SCREEN_KIT.slot(scr, ui, col, inv, 1, { hint: 'Quartz', accept: (s) => s.name === 'quartz', shift: () => [{ inv: p.inv, from: 0, to: 36 }] });
  const offersEl = h('div', 'offers', area);
  let lastKey = '', seed = scr.data.seed;
  const render = () => {
    const item = inv.get(0), q = inv.get(1), key = JSON.stringify(item) + '|' + (q ? q.n : 0) + '|' + p.level + '|' + seed;
    if (key === lastKey) return; lastKey = key;
    offersEl.innerHTML = '';
    const offers = INSCRIBE.offers(item, seed);
    if (!offers.length) { h('div', 'sub', offersEl, item ? 'No rune will take to that.' : 'Waiting for an item…'); return; }
    for (const o of offers) {
      const ok = p.creative || (p.level >= o.levels && q && q.n >= o.cost);
      const b = h('div', 'offer' + (ok ? ' can' : ''), offersEl);
      const c = h('canvas', 'rune', b); c.width = c.height = 64; drawRune(c, o.rune, ok ? '#7af8e8' : '#778');
      const t = h('div', '', b); h('b', '', t, RUNES[o.rune].name + ' ' + ['I', 'II', 'III', 'IV'][o.level - 1]); h('small', '', t, RUNES[o.rune].desc + ' · needs level ' + o.levels + ', spends ' + o.cost + ' + ' + o.cost + ' quartz');
      b.addEventListener('mousedown', () => { if (!ok) return; const it = inv.get(0); INSCRIBE.apply(it, o); inv.set(0, it); if (!p.creative) { p.level -= o.cost; const qs = inv.get(1); qs.n -= o.cost; inv.set(1, qs); } seed = PH.hash32(seed + 1); ui.game.sound('inscribe', null); ui.game.emit('inscribe', { rune: o.rune }); scr.changed(); });
    }
  };
  SCREEN_KIT.playerGrid(scr, ui, panel, (i) => { const s = p.inv.get(i); return [s && s.name === 'quartz' ? { inv, from: 1, to: 2 } : { inv, from: 0, to: 1 }]; });
  scr.onChange = render; scr.onUpdate = render;
  scr.cleanup = () => { for (const s of inv.slots) if (s) p.give(s); };
  scr.changed();
};
SCREENS.trade = (scr, ui) => {
  SCREEN_KIT.setup(scr, ui);
  const p = ui.game.player, v = scr.data.villager, g = ui.game;
  const panel = SCREEN_KIT.panel(scr, v.displayName(), 'trade');
  const head = h('div', 'sub', panel);
  const list = h('div', 'trade-list', panel);
  const render = () => {
    head.textContent = v.levelName() + ' · reputation ' + g.villages.reputationText(v.village) + ' · you carry ' + p.inv.count('amber') + ' amber';
    list.innerHTML = '';
    for (const o of v.offers) {
      const price = g.villages.price(v, o);
      const have = p.inv.count(price.give) >= price.n && (!o.give2 || p.inv.count(o.give2[0]) >= o.give2[1]);
      const left = o.max - o.uses;
      const row = h('div', 'trade-row' + (have && left > 0 ? ' can' : ''), list);
      const side = (name, n) => { const c = h('div', 'slot mini', row); ICONS.element(name, 64, ui.style, c); if (n > 1) h('span', 'count', c, n); c.addEventListener('mouseenter', () => ui.showTip('<b>' + ITEMS[name].label + '</b>')); c.addEventListener('mouseleave', () => ui.showTip(null)); };
      side(price.give, price.n); if (o.give2) side(o.give2[0], o.give2[1]);
      h('div', 'arrow', row, '→');
      side(o.get[0], o.get[1]);
      h('div', 'trade-name', row, ITEMS[o.get[0]].label + (left <= 0 ? ' (sold out until tomorrow)' : ''));
      row.addEventListener('mousedown', (e) => { e.preventDefault(); let n = e.shiftKey ? 8 : 1; while (n-- > 0 && g.villages.trade(v, o, p)); render(); scr.changed(); });
    }
  };
  h('div', 'sub', panel, v.hint());
  SCREEN_KIT.playerGrid(scr, ui, panel);
  render(); scr.changed();
};
SCREENS.sign = (scr, ui) => {
  const panel = SCREEN_KIT.panel(scr, 'Sign'), tile = scr.data.tile;
  const ta = h('textarea', 'sign-edit', panel); ta.rows = 4; ta.maxLength = 90; ta.value = tile.text || ''; ta.placeholder = 'Carve your words…';
  SCREEN_KIT.button(panel, 'Done', () => ui.close());
  setTimeout(() => ta.focus(), 30);
  scr.onClose = () => { tile.text = ta.value; const c = ui.game.world.chunkAt(tile.x, tile.z); if (c) c.modified = true; ui.game.emit('write_sign', {}); };
};
SCREENS.book = (scr, ui) => {
  const panel = SCREEN_KIT.panel(scr, 'Journal'), s = scr.data.stack;
  const data = s.data || (s.data = { title: 'Untitled', pages: [''] });
  let page = 0;
  const title = h('input', 'book-title', panel); title.value = data.title; title.maxLength = 32;
  const ta = h('textarea', 'book-page', panel); ta.rows = 10; ta.maxLength = 700; ta.value = data.pages[0];
  const nav = h('div', 'row', panel);
  const label = h('span', 'sub', nav);
  const show = () => { ta.value = data.pages[page] || ''; label.textContent = 'Page ' + (page + 1) + ' of ' + data.pages.length; };
  const keep = () => { data.pages[page] = ta.value; data.title = title.value; };
  SCREEN_KIT.button(nav, '←', () => { keep(); page = Math.max(0, page - 1); show(); });
  SCREEN_KIT.button(nav, '→', () => { keep(); page++; if (page >= data.pages.length) { if (data.pages.length < 20) data.pages.push(''); else page--; } show(); });
  SCREEN_KIT.button(nav, 'Done', () => ui.close());
  show();
  scr.onClose = () => { keep(); ui.game.player.inv.version++; ui.game.emit('write_book', {}); };
};
SCREENS.tablet = (scr, ui) => { const panel = SCREEN_KIT.panel(scr, scr.data.title || 'Tablet', 'tablet'); h('p', 'lore', panel, scr.data.text); SCREEN_KIT.button(panel, 'Close', () => ui.close()); };
SCREENS.notice = (scr, ui) => { const panel = SCREEN_KIT.panel(scr, 'Notice Board', 'tablet'); const n = scr.data.text || { title: 'Notices', lines: [] }; h('h3', '', panel, n.title); for (const l of n.lines) h('p', 'lore', panel, l); SCREEN_KIT.button(panel, 'Close', () => ui.close()); };
SCREENS.map = (scr, ui) => {
  const panel = SCREEN_KIT.panel(scr, 'Chart', 'mapscr'), g = ui.game, d = scr.data.data;
  const cv = h('canvas', 'mapcanvas', panel); cv.width = cv.height = 384;
  const x2 = cv.getContext('2d');
  const info = h('div', 'sub', panel);
  const draw = () => {
    const w = g.world, N = 128, step = 3, img = x2.createImageData(N, N);
    if (d.dim !== w.dim) { info.textContent = 'This chart shows another realm.'; return; }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = d.cx + (i - N / 2) * step, z = d.cz + (j - N / 2) * step, o = (j * N + i) * 4;
      let col = [216, 200, 160];
      const c = w.chunkAt(x, z);
      if (w.dim === 0) {
        let height, name, id = 0;
        if (c && c.blocks) { height = w.topY(x, z); id = w.id(x, height, z); } else { const k = w.gen.column2D(x, z); height = Math.max(63, k.ih); name = PH.BIOMES[k.biome].name; }
        if (id) { const B = PH.BLOCKS[id]; if (id === PH.ID.water) col = [64, 112, 196]; else { const s = PH.SPECS[PH.faceLayer(id, 2)]; col = PH.hexRGB(s.pal[1]); if (B.tint) { const t = B.tint === 1 ? PH.TINT_GRASS[w.biomeAt(x, z)] : PH.TINT_FOLIAGE[w.biomeAt(x, z)]; col = col.map((v, q) => v * t[q] / 200); } } }
        else col = /ocean|river/.test(name) ? [72, 116, 188] : /desert|beach/.test(name) ? [214, 192, 130] : /snow|ice|alpine/.test(name) ? [222, 228, 234] : /badlands/.test(name) ? [184, 104, 56] : /swamp/.test(name) ? [94, 112, 70] : [120, 156, 76];
        const north = c && c.blocks ? w.topY(x, z - step) : Math.max(63, w.gen.column2D(x, z - step).ih);
        const sh = 1 + PH.clamp((height - north) * 0.07, -0.25, 0.25);
        col = col.map(v => v * sh);
      } else if (c && c.blocks) { const top = w.dim === 1 ? (() => { for (let y = 90; y > 20; y--) if (w.id(x, y, z) && !w.id(x, y + 1, z)) return w.id(x, y, z); return PH.ID.lava; })() : w.id(x, w.topY(x, z), z); col = top ? PH.hexRGB(PH.SPECS[PH.faceLayer(top, 2)].pal[1]) : [20, 14, 40]; }
      const grain = (PH.hashF(3, i, j, 0) - 0.5) * 10;
      img.data[o] = col[0] * 0.86 + 30 + grain; img.data[o + 1] = col[1] * 0.86 + 24 + grain; img.data[o + 2] = col[2] * 0.82 + 16 + grain; img.data[o + 3] = 255;
    }
    const tmp = document.createElement('canvas'); tmp.width = tmp.height = N; tmp.getContext('2d').putImageData(img, 0, 0);
    x2.imageSmoothingEnabled = false; x2.drawImage(tmp, 0, 0, 384, 384);
    const toMap = (x, z) => [192 + (x - d.cx), 192 + (z - d.cz)];
    const mark = (x, z, label, color) => { const [mx, my] = toMap(x, z); if (mx < 6 || my < 6 || mx > 378 || my > 378) return; x2.fillStyle = color; x2.beginPath(); x2.arc(mx, my, 5, 0, 6.3); x2.fill(); x2.strokeStyle = '#000'; x2.stroke(); FONTS.draw(x2, label, mx + 8, my + 4, 11, { color: '#201408', weight: 1.6 }); };
    if (g.villages) for (const v of g.villages.list) if (w.dim === 0) mark(v.x, v.z, v.name, '#e8b030');
    const sp = g.player.spawn || g.worldSpawn; if (sp && w.dim === (sp.dim || 0)) mark(sp.x, sp.z, 'home', '#4ac0f0');
    const [px, py] = toMap(g.player.x, g.player.z);
    x2.save(); x2.translate(PH.clamp(px, 8, 376), PH.clamp(py, 8, 376)); x2.rotate(-g.player.yaw); x2.fillStyle = '#d82818'; x2.beginPath(); x2.moveTo(0, -9); x2.lineTo(6, 7); x2.lineTo(0, 3); x2.lineTo(-6, 7); x2.closePath(); x2.fill(); x2.restore();
    FONTS.draw(x2, 'N', 192, 22, 16, { color: '#7a1c10', align: 'center', weight: 2.6 });
    info.textContent = 'Centred on ' + d.cx + ', ' + d.cz + ' · ' + (N * step) + ' blocks across';
  };
  SCREEN_KIT.button(panel, 'Close', () => ui.close());
  draw(); let t = 0; scr.update = (dt) => { t += dt; if (t > 1) { t = 0; draw(); } };
};

// ---- menus ---------------------------------------------------------------------------------------
SCREENS.pause = (scr, ui) => {
  const panel = SCREEN_KIT.panel(scr, 'Paused', 'menu'), g = ui.game;
  SCREEN_KIT.button(panel, 'Back to the world', () => ui.close(), 'big');
  SCREEN_KIT.button(panel, 'Milestones', () => ui.open('milestones'), 'big');
  SCREEN_KIT.button(panel, 'Settings', () => ui.open('settings', { back: 'pause' }), 'big');
  SCREEN_KIT.button(panel, 'Controls', () => ui.open('controls', { back: 'pause' }), 'big');
  SCREEN_KIT.button(panel, 'Save and return to title', () => { ui.close(true); g.quitToTitle(); }, 'big');
  h('div', 'sub', panel, 'World "' + g.worldMeta.name + '" · seed ' + g.state.seed + ' · ' + g.state.mode + ' · ' + g.state.difficulty);
};
SCREENS.settings = (scr, ui) => {
  const g = ui.game, S = g.settings;
  const panel = SCREEN_KIT.panel(scr, 'Settings', 'settings');
  const grid = h('div', 'settings-grid', panel);
  const row = (label) => { h('label', '', grid, label); return h('div', 'ctl', grid); };
  const slider = (label, key, min, max, step, fmt, apply) => { const c = row(label); const s = h('input', '', c); s.type = 'range'; s.min = min; s.max = max; s.step = step; s.value = S[key]; s.dataset.key = key; const out = h('span', '', c, fmt(S[key])); s.addEventListener('input', () => { S[key] = +s.value; out.textContent = fmt(S[key]); if (apply) apply(); g.saveSettings(); }); };
  const select = (label, key, opts, apply) => { const c = row(label); const s = h('select', '', c); s.dataset.key = key; for (const [v, t] of opts) { const o = h('option', '', s, t); o.value = v; } s.value = S[key]; s.addEventListener('change', () => { S[key] = s.value; g.saveSettings(); if (apply) apply(); }); };
  const check = (label, key, apply) => { const c = row(label); const s = h('input', '', c); s.type = 'checkbox'; s.checked = !!S[key]; s.dataset.key = key; s.addEventListener('change', () => { S[key] = s.checked; g.saveSettings(); if (apply) apply(); }); };
  slider('Render distance', 'renderDistance', 4, 20, 1, v => v + ' chunks', () => g.applySettings());
  slider('Field of view', 'fov', 50, 110, 1, v => v + '°');
  slider('Mouse sensitivity', 'sensitivity', 0.2, 3, 0.05, v => v.toFixed(2) + '×');
  check('Invert mouse Y', 'invertY');
  select('Quality preset', 'quality', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']], () => { g.applyPreset(S.quality); ui.open('settings', scr.data); });
  check('Unify the world in one Lens', 'unify', () => { g.setUnify(S.unify); ui.open('settings', scr.data); });
  select('Lens (when unified)', 'lens', LENSES.map(l => [l.id, l.name]), () => { if (S.unify) g.switchLens(S.lens); });
  select('Lens transition (when unified)', 'transition', [['sweep', 'Prism Sweep'], ['flip', 'Block Flip'], ['instant', 'Instant']]);
  slider('Border shimmer', 'shimmer', 0, 1, 0.05, v => Math.round(v * 100) + '%');
  slider('Music volume', 'musicVol', 0, 1, 0.02, v => Math.round(v * 100) + '%', () => g.applySettings());
  slider('Ambient volume', 'ambientVol', 0, 1, 0.02, v => Math.round(v * 100) + '%', () => g.applySettings());
  slider('Effects volume', 'sfxVol', 0, 1, 0.02, v => Math.round(v * 100) + '%', () => g.applySettings());
  check('View bobbing', 'bobbing');
  const bar = h('div', 'row', panel);
  SCREEN_KIT.button(bar, 'Full screen', () => g.toggleFullscreen());
  SCREEN_KIT.button(bar, 'Controls', () => ui.open('controls', { back: 'settings', prev: scr.data.back }));
  SCREEN_KIT.button(bar, 'Done', () => scr.data.back ? ui.open(scr.data.back) : ui.close());
};
SCREENS.controls = (scr, ui) => {
  const g = ui.game;
  const panel = SCREEN_KIT.panel(scr, 'Controls', 'settings');
  const grid = h('div', 'keys-grid', panel);
  const nice = (c) => c.replace(/^Key/, '').replace(/^Digit/, '').replace('Left', ' L').replace('Right', ' R').replace('Bracket L', '[').replace('Bracket R', ']');
  let waiting = null;
  const render = () => {
    grid.innerHTML = '';
    for (const [action, label] of KEY_ACTIONS) {
      h('label', '', grid, label);
      const b = SCREEN_KIT.button(grid, waiting === action ? 'Press a key…' : nice(g.keys[action]), () => { waiting = action; render(); }, 'key');
      b.dataset.action = action;
    }
  };
  const handler = (e) => { if (!waiting) return; e.preventDefault(); e.stopPropagation(); if (e.code !== 'Escape') { g.keys[waiting] = e.code; g.saveSettings(); } waiting = null; render(); };
  window.addEventListener('keydown', handler, true);
  scr.onClose = () => window.removeEventListener('keydown', handler, true);
  h('div', 'sub', panel, 'Mouse: left button mines and attacks, right button uses and places, the wheel moves along the hotbar. Digits 1–9, 0, - and = choose a Lens.');
  const bar = h('div', 'row', panel);
  SCREEN_KIT.button(bar, 'Restore defaults', () => { Object.assign(g.keys, DEFAULT_KEYS); g.saveSettings(); render(); });
  SCREEN_KIT.button(bar, 'Done', () => scr.data.back ? ui.open(scr.data.back, { back: scr.data.prev }) : ui.close());
  render();
};
function drawLogo(canvas, t) {
  const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  g.clearRect(0, 0, W, H);
  const grad = g.createLinearGradient(W * 0.08, 0, W * 0.92, 0);
  ['#ff6a8a', '#ffb84a', '#f4f06a', '#6af09a', '#5ac8ff', '#a87aff'].forEach((c, i) => grad.addColorStop(i / 5, c));
  const size = H * 0.5, y = H * 0.74;
  FONTS.draw(g, 'PRISMHOLD', W / 2 + 4, y + 6, size, { align: 'center', color: 'rgba(0,0,0,.55)', weight: size * 0.2, tracking: 2.2, cap: 'square' });
  FONTS.draw(g, 'PRISMHOLD', W / 2, y, size, { align: 'center', color: '#0c0e1c', weight: size * 0.23, tracking: 2.2, cap: 'square' });
  FONTS.draw(g, 'PRISMHOLD', W / 2, y, size, { align: 'center', color: grad, weight: size * 0.13, tracking: 2.2, cap: 'square' });
  FONTS.draw(g, 'PRISMHOLD', W / 2 - size * 0.015, y - size * 0.03, size, { align: 'center', color: 'rgba(255,255,255,.55)', weight: size * 0.025, tracking: 2.2, cap: 'square' });
}
SCREENS.title = (scr, ui) => {
  const g = ui.game;
  const wrap = h('div', 'title-wrap', scr.el);
  const logo = h('canvas', 'logo', wrap); logo.width = 1000; logo.height = 220; drawLogo(logo, 0);
  h('div', 'tagline', wrap, 'One world. Many ways of seeing it.');
  const menu = h('div', 'title-menu', wrap);
  SCREEN_KIT.button(menu, 'New World', () => ui.open('newworld'), 'big');
  SCREEN_KIT.button(menu, 'Load World', () => ui.open('load'), 'big');
  SCREEN_KIT.button(menu, 'Settings', () => ui.open('settings', { back: 'title' }), 'big');
  SCREEN_KIT.button(menu, 'Credits', () => ui.open('about'), 'big');
  h('div', 'title-foot', wrap, 'Every texture, creature, sound and letter is made by code as you play.');
};
SCREENS.about = (scr, ui) => {
  const panel = SCREEN_KIT.panel(scr, 'About Prismhold', 'tablet');
  for (const l of ['An original voxel survival sandbox in a single HTML file.', 'Rendering uses three.js. Everything else — terrain, textures, creatures, shaders, fonts, music, sound and interface — is generated by code while you play.', 'Twelve Lenses restyle the whole world live: ' + LENSES.map(l => l.name).join(', ') + '.']) h('p', 'lore', panel, l);
  SCREEN_KIT.button(panel, 'Back', () => ui.open('title'));
};
SCREENS.newworld = (scr, ui) => {
  const g = ui.game;
  const panel = SCREEN_KIT.panel(scr, 'New World', 'menu');
  const grid = h('div', 'settings-grid', panel);
  const row = (label) => { h('label', '', grid, label); return h('div', 'ctl', grid); };
  const name = h('input', 'nw-name', row('Name')); name.value = 'New World'; name.maxLength = 32;
  const seed = h('input', 'nw-seed', row('Seed')); seed.placeholder = 'blank for a random one';
  const sel = (label, cls, opts, def) => { const s = h('select', cls, row(label)); for (const [v, t] of opts) { const o = h('option', '', s, t); o.value = v; } s.value = def; return s; };
  const mode = sel('Mode', 'nw-mode', [['survival', 'Survival'], ['hardcore', 'Hardcore (one life)'], ['creative', 'Creative'], ['spectator', 'Spectator (photo mode)']], 'survival');
  const diff = sel('Difficulty', 'nw-diff', [['peaceful', 'Peaceful'], ['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], 'normal');
  SCREEN_KIT.button(panel, 'Create World', () => {
    const text = seed.value.trim();
    const num = text === '' ? (Date.now() % 2147483647) >>> 0 : /^-?\d+$/.test(text) ? (Number(text) >>> 0) : PH.hashStr(text);
    ui.close(true);
    g.createWorld({ name: name.value.trim() || 'New World', seed: num, mode: mode.value, difficulty: diff.value });
  }, 'big primary');
  SCREEN_KIT.button(panel, 'Back', () => ui.open('title'));
};
SCREENS.load = (scr, ui) => {
  const g = ui.game;
  const panel = SCREEN_KIT.panel(scr, 'Load World', 'menu');
  const list = h('div', 'world-list', panel, 'Looking for saved worlds…');
  const render = async () => {
    const worlds = await g.saves.list();
    list.innerHTML = '';
    if (!worlds.length) h('div', 'sub', list, 'No saved worlds yet.');
    for (const m of worlds) {
      const row = h('div', 'world-row', list);
      const info = h('div', '', row); h('b', '', info, m.name); h('small', '', info, m.mode + ' · day ' + (m.day + 1) + ' · seed ' + m.seed + (m.dead ? ' · ended' : '') + ' · ' + new Date(m.saved).toLocaleString());
      SCREEN_KIT.button(row, 'Play', () => { ui.close(true); g.loadWorld(m.id); });
      let armed = false; const del = SCREEN_KIT.button(row, 'Delete', async () => { if (!armed) { armed = true; del.textContent = 'Really delete?'; return; } await g.saves.remove(m.id); render(); }, 'danger');
    }
  };
  render();
  SCREEN_KIT.button(panel, 'Back', () => ui.open('title'));
};
SCREENS.death = (scr, ui) => {
  const g = ui.game, hard = g.state.mode === 'hardcore';
  const panel = SCREEN_KIT.panel(scr, hard ? 'Your story ends here' : 'You fell', 'menu death');
  const causes = { fall: 'The ground was further than it looked.', drown: 'The water kept you.', lava: 'The molten rock took you.', fire: 'You burned.', burning: 'You burned.', starve: 'Hunger won.', mob: 'Something in the dark was quicker.', arrow: 'An arrow found you.', explosion: 'You were too close to the blast.', cactus: 'You leaned on a cactus.', thorns: 'The thorns closed.', boss: 'The guardian prevailed.', void: 'You fell out of the world.', lightning: 'The storm chose you.', suffocate: 'The stone closed around you.', crush: 'Something heavy fell on you.' };
  h('p', 'lore', panel, causes[g.player.lastDamage] || 'The world will remember.');
  h('div', 'sub', panel, 'Level ' + g.player.level + ' · ' + g.player.stats.mined + ' blocks mined · ' + g.player.stats.kills + ' foes felled');
  if (!hard) SCREEN_KIT.button(panel, 'Wake again', () => { ui.close(); g.player.respawn(); }, 'big primary');
  else SCREEN_KIT.button(panel, 'Wander as a spirit', () => { ui.close(); g.player.dead = false; g.player.hp = 20; g.setMode('spectator'); }, 'big');
  SCREEN_KIT.button(panel, 'Return to title', () => { ui.close(true); g.quitToTitle(); }, 'big');
};
SCREENS.milestones = (scr, ui) => {
  const g = ui.game;
  const panel = SCREEN_KIT.panel(scr, 'Milestones', 'milestones');
  h('div', 'sub', panel, g.progress.summary());
  const goal = g.progress.goalText();
  if (goal) { const n = h('div', 'next-goal', panel); n.innerHTML = '<b>Next:</b> ' + goal; }
  const holder = h('div', 'tree', panel);
  holder.innerHTML = g.progress.svg();
  holder.querySelectorAll('[data-m]').forEach((el) => { const m = g.progress.byId[el.dataset.m]; el.addEventListener('mouseenter', () => ui.showTip('<b>' + m.name + '</b><br><small>' + m.desc + (g.progress.done[m.id] ? '<br>✓ reached' : '') + '</small>')); el.addEventListener('mouseleave', () => ui.showTip(null)); });
  SCREEN_KIT.button(panel, 'Close', () => ui.close());
};
SCREENS.lenswheel = (scr, ui) => {
  const g = ui.game;
  const wrap = h('div', 'wheel-wrap', scr.el);
  const label = h('div', 'wheel-label', wrap, 'Choose a Lens');
  const items = [];
  const n = LENSES.length;
  scr.hover = LENSES.indexOf(g.lens);
  LENSES.forEach((lens, i) => {
    const a = -Math.PI / 2 + i / n * Math.PI * 2;
    const it = h('div', 'wheel-item' + (lens === g.lens ? ' current' : ''), wrap);
    it.style.left = 'calc(50% + ' + (Math.cos(a) * 36).toFixed(2) + 'vmin)';
    it.style.top = 'calc(50% + ' + (Math.sin(a) * 36).toFixed(2) + 'vmin)';
    const c = h('canvas', '', it); c.width = 256; c.height = 144;
    const cx = c.getContext('2d');
    const gr = cx.createLinearGradient(0, 0, 256, 144); (lens.swatch || ['#333', '#777', '#bbb']).forEach((col, k, a2) => gr.addColorStop(k / (a2.length - 1), col)); cx.fillStyle = gr; cx.fillRect(0, 0, 256, 144);
    h('span', '', it, (i + 1) + ' ' + lens.name);
    it.addEventListener('mouseenter', () => { scr.hover = i; label.textContent = lens.name + ' — ' + lens.tagline; items.forEach((e, k) => e.classList.toggle('hover', k === i)); });
    it.addEventListener('mousedown', () => { scr.hover = i; ui.close(); g.switchLens(lens.id); });
    items.push(it);
  });
  // thumbnails of the current view through every prepared Lens, rendered a few per frame
  const queue = LENSES.map((l, i) => i);
  scr.update = () => {
    for (let k = 0; k < 2 && queue.length; k++) {
      const i = queue.shift(), lens = LENSES[i];
      if (!lens.ready) { lens.prepare().catch(() => { }); queue.push(i); continue; }
      const thumb = g.renderThumbnail(lens, 256, 144);
      if (thumb) items[i].querySelector('canvas').getContext('2d').drawImage(thumb, 0, 0, 256, 144);
    }
  };
  scr.commit = () => { const lens = LENSES[scr.hover]; ui.close(); if (lens && lens !== g.lens) g.switchLens(lens.id); };
};
