// ===================== ui: menus, HUD, inventory/crafting/furnace/chest, icons =====================
const ICONS = {};
function renderIcons(renderer) {
  const S = 96; const rt = new THREE.WebGLRenderTarget(S, S, { type: THREE.UnsignedByteType }); const sc = new THREE.Scene();
  const mats = entityMaterials(); mats.main.uniforms.uFixedLight.value = 1;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 10); const buf = new Uint8Array(S * S * 4);
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const cx = cv.getContext('2d'); const img = cx.createImageData(S, S);
  const ids = []; for (let i = 1; i < ITEMS.length; i++) if (ITEMS[i] && (i >= 256 || isBlockItem(i))) ids.push(i);
  for (const id of ids) {
    const geo = cachedItemGeo(id); const m = new THREE.Mesh(geo, mats.main); sc.add(m);
    const d = ITEMS[id]; const block = id < 256 && BLOCKS[id].render !== 'plant' && BLOCKS[id].render !== 'torch' && BLOCKS[id].render !== 'crystal' && BLOCKS[id].render !== 'fungus';
    if (block) { cam.position.set(2.2, 1.8, 2.2); m.rotation.set(0, 0, 0); }
    else if (d.kind === 'tool') { cam.position.set(0, 0, 2.6); m.rotation.set(0, 0.3, -0.78); }
    else { geo.computeBoundingSphere(); const r = geo.boundingSphere.radius; cam.position.set(0, r * 1.2, r * 3.6); m.rotation.set(0.2, 0.5, 0); m.position.copy(geo.boundingSphere.center).multiplyScalar(-1); }
    cam.lookAt(0, 0, 0); if (block) cam.position.multiplyScalar(1.05);
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, S, S, buf);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const si = ((S - 1 - y) * S + x) * 4, di = (y * S + x) * 4; for (let c = 0; c < 3; c++) img.data[di + c] = Math.min(255, Math.pow(buf[si + c] / 255, 1 / 2.2) * 255 * 1.0); img.data[di + 3] = buf[si + 3]; }
    cx.putImageData(img, 0, 0); ICONS[id] = cv.toDataURL(); sc.remove(m); m.position.set(0, 0, 0);
  }
  renderer.setRenderTarget(null); rt.dispose();
}
class UI {
  constructor() {
    this.mode = 'title'; this.root = $('#ui'); this.cursor = null; this.container = null;
    this.hud = el('div', { id: 'hud', class: 'layer hidden' }, this.root);
    el('div', { id: 'cross' }, this.hud);
    this.stats = el('div', { id: 'stats' }, this.hud);
    this.hpEl = el('div', { class: 'meter hp' }, this.stats, '<label>VITALITY</label>' + '<i></i>'.repeat(10));
    this.airEl = el('div', { class: 'meter air' }, this.stats, '<label>AIR</label>' + '<i></i>'.repeat(10));
    this.foodEl = el('div', { class: 'meter food' }, this.stats, '<label>SATIETY</label>' + '<i></i>'.repeat(10));
    this.hotbar = el('div', { id: 'hotbar' }, this.hud);
    this.itemName = el('div', { id: 'itemname' }, this.hud);
    this.toastEl = el('div', { id: 'toast' }, this.hud);
    this.debugEl = el('div', { id: 'debug', class: 'hidden' }, this.hud);
    this.dmg = el('div', { id: 'dmg' }, this.hud);
    this.hint = el('div', { id: 'hint' }, this.hud, 'WASD move · Space jump · Shift crouch · Ctrl sprint · E inventory · F fly (creative) · F3 debug · Esc pause');
    this.cursorEl = el('div', { id: 'cursorItem', class: 'hidden' }, document.body);
    this.tip = el('div', { id: 'tip', class: 'hidden' }, document.body);
    document.addEventListener('mousemove', e => { this.cursorEl.style.left = e.clientX + 'px'; this.cursorEl.style.top = e.clientY + 'px'; this.tip.style.left = (e.clientX + 14) + 'px'; this.tip.style.top = (e.clientY + 14) + 'px'; });
    this.slotEls = []; for (let i = 0; i < 9; i++) this.slotEls.push(el('div', { class: 'slot' }, this.hotbar));
    this.buildTitle(); this.buildPause(); this.buildSettings(); this.buildDeath(); this.buildInv();
  }
  iconHTML(s) { if (!s) return ''; const d = ITEMS[s.id]; let h = `<img src="${ICONS[s.id] || ''}">`; if (s.n > 1) h += `<span class="n">${s.n}</span>`; if (d && d.dur && s.dur !== undefined && s.dur < d.dur) h += `<span class="dur"><i style="width:${(s.dur / d.dur * 100).toFixed(0)}%;background:${s.dur / d.dur > 0.5 ? '#8fd16a' : s.dur / d.dur > 0.2 ? '#e8c35a' : '#e8604a'}"></i></span>`; return h; }
  refreshHotbar() {
    const p = G.player; if (!p) return;
    for (let i = 0; i < 9; i++) { const e = this.slotEls[i]; e.className = 'slot' + (i === p.sel ? ' sel' : ''); const html = this.iconHTML(p.inv.slots[i]); if (e._h !== html) { e.innerHTML = html; e._h = html; } }
    if (this.mode === 'inv' || this.mode === 'container') this.refreshInv();
  }
  showItemName() { const s = G.player.held(); this.itemName.textContent = s ? itemLabel(s.id) : ''; this.itemName.style.opacity = 1; clearTimeout(this._nt); this._nt = setTimeout(() => this.itemName.style.opacity = 0, 1600); }
  toast(t, ms = 2500) { this.toastEl.textContent = t; this.toastEl.style.opacity = 1; clearTimeout(this._tt); this._tt = setTimeout(() => this.toastEl.style.opacity = 0, ms); }
  flashDamage() { this.dmg.style.opacity = 1; setTimeout(() => this.dmg.style.opacity = 0, 180); }
  updateHUD() {
    const p = G.player; const surv = G.mode === 'survival';
    this.stats.style.display = surv ? 'flex' : 'none';
    const m = (elm, v, max) => { const is = elm.querySelectorAll('i'); is.forEach((x, i) => x.classList.toggle('on', i < Math.ceil(v / max * 10))); };
    m(this.hpEl, p.hp, 20); m(this.foodEl, p.food, 20); m(this.airEl, p.air, 10); this.airEl.style.visibility = p.air < 10 ? 'visible' : 'hidden';
  }
  // ---------- screens ----------
  buildTitle() {
    const t = this.title = el('div', { id: 'title', class: 'layer' }, this.root);
    t.innerHTML = `<h1>${GAME_NAME}</h1><div class="tag">a world cut from stone</div>
      <div class="menu">
        <button class="btn" data-a="play">Enter the World <span class="k">↵</span></button>
        <button class="btn" data-a="continue">Continue Saved World</button>
        <button class="btn" data-a="settings">Settings</button>
        <button class="btn" data-a="cinematic">Watch Cinematic</button>
      </div>
      <div class="row">Mode <span class="seg" id="modeSeg"><button data-m="survival" class="on">Survival</button><button data-m="creative">Creative</button></span>
        &nbsp; Seed <input id="seedIn" value="${SETTINGS.seed}"></div>
      <div class="foot">Procedural materials · physically based sky · volumetric clouds · voxel global light · everything generated in code</div>`;
    t.querySelectorAll('#modeSeg button').forEach(b => b.onclick = () => { t.querySelectorAll('#modeSeg button').forEach(x => x.classList.remove('on')); b.classList.add('on'); this.pickMode = b.dataset.m; });
    this.pickMode = 'survival';
    t.querySelector('[data-a=play]').onclick = () => GAME.start(this.pickMode, false, +$('#seedIn').value || SETTINGS.seed);
    t.querySelector('[data-a=continue]').onclick = () => GAME.start(null, true);
    t.querySelector('[data-a=settings]').onclick = () => this.openSettings('title');
    t.querySelector('[data-a=cinematic]').onclick = () => { location.hash = 'cinematic'; location.reload(); };
    if (!STORE.get('lithos.save.v1')) t.querySelector('[data-a=continue]').style.display = 'none';
  }
  buildPause() {
    const p = this.pause = el('div', { class: 'layer modal hidden' }, this.root);
    p.innerHTML = `<div class="panel"><h2>PAUSED</h2><div class="menu">
      <button class="btn" data-a="resume">Resume <span class="k">Esc</span></button>
      <button class="btn" data-a="save">Save World</button>
      <button class="btn" data-a="settings">Settings</button>
      <button class="btn" data-a="mode">Toggle Survival / Creative</button>
      <button class="btn" data-a="quit">Save & Quit to Title</button></div></div>`;
    p.querySelector('[data-a=resume]').onclick = () => this.setMode('play');
    p.querySelector('[data-a=save]').onclick = () => { GAME.save(); this.toast('World saved'); };
    p.querySelector('[data-a=settings]').onclick = () => this.openSettings('pause');
    p.querySelector('[data-a=mode]').onclick = () => { G.mode = G.mode === 'survival' ? 'creative' : 'survival'; G.player.flying = false; this.toast(G.mode === 'creative' ? 'Creative mode' : 'Survival mode'); this.setMode('play'); };
    p.querySelector('[data-a=quit]').onclick = () => { GAME.save(); location.reload(); };
  }
  buildSettings() {
    const s = this.settings = el('div', { class: 'layer modal hidden' }, this.root);
    const row = (label, id, min, max, step, val, fmt) => `<div class="set"><span>${label}</span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"><span class="v" id="${id}v">${fmt(val)}</span></div>`;
    s.innerHTML = `<div class="panel" style="min-width:520px"><h2>SETTINGS</h2>
      <div class="set"><span>Graphics preset</span><span class="seg" id="presetSeg">${['low', 'medium', 'high', 'ultra'].map(p => `<button data-p="${p}" class="${SETTINGS.preset === p ? 'on' : ''}">${p[0].toUpperCase() + p.slice(1)}</button>`).join('')}</span><span></span></div>
      ${row('Render distance', 'sRd', 4, 24, 1, QUALITY.renderDist, v => v + ' ch')}
      ${row('Shadow quality', 'sSh', 0, 3, 1, [1024, 1536, 2048, 3072].indexOf(QUALITY.shadowRes) < 0 ? 2 : [1024, 1536, 2048, 3072].indexOf(QUALITY.shadowRes), v => ['Low', 'Medium', 'High', 'Ultra'][v])}
      ${row('Field of view', 'sFov', 55, 110, 1, SETTINGS.fov, v => v + '°')}
      ${row('Mouse sensitivity', 'sSens', 0.2, 3, 0.05, SETTINGS.sens, v => (+v).toFixed(2))}
      ${row('Master volume', 'sVol', 0, 1, 0.01, SETTINGS.volume, v => Math.round(v * 100) + '%')}
      <div class="menu" style="margin-top:16px"><button class="btn" data-a="back">Done</button></div></div>`;
    s.querySelectorAll('#presetSeg button').forEach(b => b.onclick = () => { s.querySelectorAll('#presetSeg button').forEach(x => x.classList.remove('on')); b.classList.add('on'); SETTINGS.preset = b.dataset.p; SETTINGS.renderDist = null; SETTINGS.shadowQ = null; this.applySettings(true); });
    const bind = (id, fn, fmt) => { const i = s.querySelector('#' + id); i.oninput = () => { s.querySelector('#' + id + 'v').textContent = fmt(i.value); fn(+i.value); }; };
    bind('sRd', v => { SETTINGS.renderDist = v; this.applySettings(); }, v => v + ' ch');
    bind('sSh', v => { SETTINGS.shadowQ = [1024, 1536, 2048, 3072][v]; this.applySettings(); }, v => ['Low', 'Medium', 'High', 'Ultra'][v]);
    bind('sFov', v => { SETTINGS.fov = v; saveSettings(); }, v => v + '°');
    bind('sSens', v => { SETTINGS.sens = v; saveSettings(); }, v => (+v).toFixed(2));
    bind('sVol', v => { SETTINGS.volume = v; saveSettings(); }, v => Math.round(v * 100) + '%');
    s.querySelector('[data-a=back]').onclick = () => { s.classList.add('hidden'); if (this.settingsFrom === 'pause') this.pause.classList.remove('hidden'); else this.title.classList.remove('hidden'); };
  }
  applySettings(presetChanged) {
    saveSettings(); const oldTex = QUALITY.texRes; QUALITY = Q();
    const s = this.settings; s.querySelector('#sRd').value = QUALITY.renderDist; s.querySelector('#sRdv').textContent = QUALITY.renderDist + ' ch';
    RENDER_.buildShadow(); RENDER_.targets = null; RENDER_.W = 0; RENDER_.resize(); U.uPom.value = QUALITY.pom;
    if (oldTex !== QUALITY.texRes) this.toast('Texture resolution changes apply after reload');
    for (const c of G.world.chunks.values()) if (c.state === 'meshed') c.foliage = !c.foliage; // force foliage refresh
  }
  openSettings(from) { this.settingsFrom = from; this.pause.classList.add('hidden'); this.title.classList.add('hidden'); this.settings.classList.remove('hidden'); }
  buildDeath() { const d = this.death = el('div', { id: 'death', class: 'layer hidden' }, this.root); d.innerHTML = `<h2>YOU FELL</h2><div class="tag" id="deathCause" style="color:var(--dim);margin-bottom:30px;letter-spacing:.2em"></div><button class="btn" data-a="respawn">Rise Again</button>`; d.querySelector('[data-a=respawn]').onclick = () => { G.player.respawn(); this.setMode('play'); }; }
  showDeath(cause) { const msg = { fall: 'the ground came up too fast', drown: 'the water took you', fire: 'burned', creature: 'taken by the night', starve: 'starved', void: 'lost to the deep' }[cause] || ''; this.death.querySelector('#deathCause').textContent = msg; this.setMode('death'); }
  // ---------- inventory / containers ----------
  buildInv() {
    const w = this.invWrap = el('div', { id: 'inv', class: 'layer hidden' }, this.root);
    w.addEventListener('mousedown', e => { if (e.target === w) this.setMode('play'); });
    this.invPanel = el('div', { class: 'panel' }, w);
    this.craft = new Array(9).fill(null);
  }
  slotDiv(parent, get, set, opts = {}) {
    const d = el('div', { class: 'slot' }, parent); d._get = get; d._set = set; d._opts = opts;
    d.addEventListener('mousedown', e => { e.preventDefault(); this.clickSlot(d, e.button, e.shiftKey); });
    d.addEventListener('mouseenter', () => { const s = get(); if (s) { this.tip.textContent = itemLabel(s.id); this.tip.classList.remove('hidden'); } });
    d.addEventListener('mouseleave', () => this.tip.classList.add('hidden'));
    d.addEventListener('contextmenu', e => e.preventDefault());
    this.slotList.push(d); return d;
  }
  clickSlot(d, btn, shift) {
    G.audio && G.audio.click();
    const s = d._get(), o = d._opts;
    if (o.output) { // crafting / furnace output
      if (!s) return;
      if (o.craft) { if (shift) { let guard = 0; while (this.craftResult() && guard++ < 64) { const r = this.craftResult(); if (G.player.inv.add(r.out, r.n) > 0) break; this.consumeCraft(); } } else { if (this.cursor && (this.cursor.id !== s.id || this.cursor.n + s.n > maxStack(s.id))) return; this.cursor = this.cursor ? { id: s.id, n: this.cursor.n + s.n } : { id: s.id, n: s.n, dur: ITEMS[s.id].dur }; this.consumeCraft(); } }
      else { if (this.cursor && this.cursor.id !== s.id) return; this.cursor = this.cursor ? { id: s.id, n: this.cursor.n + s.n } : { ...s }; d._set(null); }
      this.refreshInv(); return;
    }
    if (o.palette) { const id = o.palette; if (shift) G.player.inv.add(id, maxStack(id)); else this.cursor = { id, n: maxStack(id), dur: ITEMS[id].dur }; this.refreshInv(); return; }
    if (shift && s && o.quick) { const left = o.quick(s); d._set(left > 0 ? { ...s, n: left } : null); this.refreshInv(); return; }
    const c = this.cursor;
    if (btn === 2) { // right: place one / take half
      if (c) { if (!s) { d._set({ id: c.id, n: 1, dur: c.dur }); c.n--; } else if (s.id === c.id && s.n < maxStack(s.id)) { s.n++; c.n--; d._set(s); } if (c.n <= 0) this.cursor = null; }
      else if (s) { const h = Math.ceil(s.n / 2); this.cursor = { id: s.id, n: h, dur: s.dur }; s.n -= h; d._set(s.n > 0 ? s : null); }
    } else {
      if (c && s && c.id === s.id && maxStack(s.id) > 1) { const k = Math.min(c.n, maxStack(s.id) - s.n); s.n += k; c.n -= k; d._set(s); if (c.n <= 0) this.cursor = null; }
      else { d._set(c); this.cursor = s; }
    }
    this.refreshInv();
  }
  craftResult() { const w = this.craftW; const grid = []; for (let i = 0; i < w * w; i++) grid.push(this.craft[i] ? this.craft[i].id : 0); const r = matchRecipe(grid, w); return r ? { out: r.out, n: r.n } : null; }
  consumeCraft() { for (let i = 0; i < this.craftW * this.craftW; i++) if (this.craft[i]) { this.craft[i].n--; if (this.craft[i].n <= 0) this.craft[i] = null; } }
  openInventory() { this.container = null; this.craftW = 2; this.setMode('inv'); }
  openCrafting(w) { this.container = { type: 'bench' }; this.craftW = 3; this.setMode('container'); }
  openFurnace(x, y, z) { const k = x + ',' + y + ',' + z; if (!G.furnaces[k]) G.furnaces[k] = { x, y, z, in: null, fuel: null, out: null, burn: 0, burnMax: 1, cook: 0 }; this.container = { type: 'furnace', f: G.furnaces[k] }; this.setMode('container'); }
  openChest(x, y, z) { const k = x + ',' + y + ',' + z; if (!G.chests[k]) G.chests[k] = new Array(27).fill(null); this.container = { type: 'chest', inv: G.chests[k], x, y, z }; BLOCK_ENT.interactChest(x, y, z, true); G.audio && G.audio.door(1); this.setMode('container'); }
  refreshInv() {
    const P = this.invPanel; P.innerHTML = ''; this.slotList = []; const inv = G.player.inv; const creative = G.mode === 'creative';
    const invSlots = (parent) => { const g = el('div', { class: 'grid', style: 'grid-template-columns:repeat(9,58px)' }, parent);
      const quick = (i) => (s) => { if (this.container && this.container.type === 'chest') { return this.addTo(this.container.inv, s); } if (this.container && this.container.type === 'furnace') { const f = this.container.f; if (FUEL[s.id] && !SMELT[s.id]) { if (!f.fuel) { f.fuel = { ...s }; return 0; } if (f.fuel.id === s.id) { const k = Math.min(s.n, 64 - f.fuel.n); f.fuel.n += k; return s.n - k; } return s.n; } if (!f.in) { f.in = { ...s }; return 0; } if (f.in.id === s.id) { const k = Math.min(s.n, 64 - f.in.n); f.in.n += k; return s.n - k; } return s.n; }
        // move between hotbar and main inventory
        const range = i < 9 ? [9, 36] : [0, 9]; let n = s.n; for (let j = range[0]; j < range[1] && n > 0; j++) { const t = inv.slots[j]; if (t && t.id === s.id && t.n < maxStack(s.id)) { const k = Math.min(n, maxStack(s.id) - t.n); t.n += k; n -= k; } } for (let j = range[0]; j < range[1] && n > 0; j++) if (!inv.slots[j]) { inv.slots[j] = { ...s, n }; n = 0; } return n; };
      for (let i = 9; i < 36; i++) this.slotDiv(g, () => inv.slots[i], v => inv.slots[i] = v, { quick: quick(i) });
      const hb = el('div', { class: 'grid', style: 'grid-template-columns:repeat(9,58px);margin-top:12px' }, parent);
      for (let i = 0; i < 9; i++) this.slotDiv(hb, () => inv.slots[i], v => inv.slots[i] = v, { quick: quick(i) }); };
    const left = el('div', {}, P);
    if (creative && !this.container) {
      el('h3', {}, left, 'Palette');
      const search = el('input', { id: 'search', placeholder: 'Search blocks & items…' }, left); search.value = this.searchQ || '';
      const pal = el('div', { id: 'palette' }, left); const g = el('div', { class: 'grid', style: 'grid-template-columns:repeat(9,58px)' }, pal);
      const fill = () => { g.innerHTML = ''; const q = (search.value || '').toLowerCase(); this.searchQ = search.value;
        for (let id = 1; id < ITEMS.length; id++) { if (!ITEMS[id] || !(id >= 256 || isBlockItem(id))) continue; if (q && !itemLabel(id).toLowerCase().includes(q)) continue; const d = this.slotDiv(g, () => ({ id, n: 1 }), () => {}, { palette: id }); d.innerHTML = this.iconHTML({ id, n: 1 }); } };
      search.oninput = fill; search.addEventListener('keydown', e => e.stopPropagation()); fill(); setTimeout(() => search.focus(), 0);
      el('h3', { style: 'margin-top:14px' }, left, 'Hotbar');
      const hb = el('div', { class: 'grid', style: 'grid-template-columns:repeat(9,58px)' }, left); for (let i = 0; i < 9; i++) this.slotDiv(hb, () => inv.slots[i], v => inv.slots[i] = v, {});
    } else {
      const top = el('div', { style: 'display:flex;gap:24px;align-items:flex-start;margin-bottom:16px' }, left);
      const ct = this.container;
      if (!ct || ct.type === 'bench') {
        const w = this.craftW; const cbox = el('div', {}, top); el('h3', {}, cbox, w === 3 ? 'Workbench' : 'Crafting');
        const row = el('div', { style: 'display:flex;align-items:center' }, cbox);
        const g = el('div', { class: 'grid', style: `grid-template-columns:repeat(${w},58px)` }, row);
        for (let i = 0; i < w * w; i++) this.slotDiv(g, () => this.craft[i], v => this.craft[i] = v, {});
        el('div', { class: 'craftArrow' }, row, '→');
        const res = this.craftResult(); this.slotDiv(row, () => res ? { id: res.out, n: res.n } : null, () => {}, { output: true, craft: true });
      } else if (ct.type === 'furnace') {
        const f = ct.f; const fb = el('div', {}, top); el('h3', {}, fb, 'Furnace');
        const row = el('div', { style: 'display:flex;align-items:center;gap:14px' }, fb); const col = el('div', {}, row);
        this.slotDiv(col, () => f.in, v => f.in = v, {}); this.furnFlame = el('div', { class: 'flame' }, col, '<i></i>'); this.slotDiv(col, () => f.fuel, v => f.fuel = v, {});
        el('div', {}, row, '<div class="prog"><i></i></div>'); this.furnProg = row.querySelector('.prog i');
        this.slotDiv(row, () => f.out, v => f.out = v, { output: true });
      } else if (ct.type === 'chest') {
        const cb = el('div', {}, top); el('h3', {}, cb, 'Strongbox'); const g = el('div', { class: 'grid', style: 'grid-template-columns:repeat(9,58px)' }, cb);
        for (let i = 0; i < 27; i++) this.slotDiv(g, () => ct.inv[i], v => ct.inv[i] = v, { quick: s => G.player.inv.add(s.id, s.n, s.dur) });
      }
      el('h3', {}, left, 'Inventory'); invSlots(left);
    }
    for (const d of this.slotList) if (!d._opts.palette) d.innerHTML = this.iconHTML(d._get());
    this.cursorEl.innerHTML = this.cursor ? this.iconHTML(this.cursor).replace('class="n"', 'class="n"') : ''; this.cursorEl.classList.toggle('hidden', !this.cursor);
    this.refreshHotbarOnly();
  }
  addTo(arr, s) { let n = s.n; for (let j = 0; j < arr.length && n > 0; j++) { const t = arr[j]; if (t && t.id === s.id && t.n < maxStack(s.id)) { const k = Math.min(n, maxStack(s.id) - t.n); t.n += k; n -= k; } } for (let j = 0; j < arr.length && n > 0; j++) if (!arr[j]) { arr[j] = { ...s, n }; n = 0; } return n; }
  refreshHotbarOnly() { const p = G.player; for (let i = 0; i < 9; i++) { const e = this.slotEls[i]; e.className = 'slot' + (i === p.sel ? ' sel' : ''); const html = this.iconHTML(p.inv.slots[i]); if (e._h !== html) { e.innerHTML = html; e._h = html; } } }
  closeContainers() {
    // return crafting grid & cursor items to the inventory
    for (let i = 0; i < 9; i++) if (this.craft[i]) { const left = G.player.inv.add(this.craft[i].id, this.craft[i].n); if (left) G.ents.drop(this.craft[i].id, left, G.player.pos.clone().add(V3(0, 1.4, 0))); this.craft[i] = null; }
    if (this.cursor) { const left = G.player.inv.add(this.cursor.id, this.cursor.n, this.cursor.dur); if (left) G.ents.drop(this.cursor.id, left, G.player.pos.clone().add(V3(0, 1.4, 0))); this.cursor = null; }
    if (this.container && this.container.type === 'chest') { BLOCK_ENT.interactChest(this.container.x, this.container.y, this.container.z, false); G.audio && G.audio.door(0); }
    this.container = null; this.cursorEl.classList.add('hidden'); this.tip.classList.add('hidden');
  }
  setMode(m) {
    const prev = this.mode; if (prev === 'inv' || prev === 'container') this.closeContainers();
    this.mode = m;
    this.title.classList.toggle('hidden', m !== 'title'); this.pause.classList.toggle('hidden', m !== 'pause'); this.settings.classList.add('hidden');
    this.death.classList.toggle('hidden', m !== 'death'); this.invWrap.classList.toggle('hidden', !(m === 'inv' || m === 'container'));
    this.hud.classList.toggle('hidden', m === 'title' || DEMO);
    if (m === 'inv' || m === 'container') this.refreshInv();
    if (m === 'play') GAME.lock(); else if (document.pointerLockElement) document.exitPointerLock();
    G.paused = m === 'pause' || m === 'title' || m === 'death';
  }
  updateDebug(fps, ms) {
    if (this.debugEl.classList.contains('hidden')) return;
    const p = G.player, c = RENDER_.camera.position; const info = RENDER_.r.info; const b = G.world.getChunk(Math.floor(c.x / 16), Math.floor(c.z / 16)); const bi = b && b.biome ? BIOME_NAMES[b.biome[(Math.floor(c.z) & 15) * 16 + (Math.floor(c.x) & 15)]] : '-';
    const l = G.world.getLight(Math.floor(c.x), Math.floor(c.y), Math.floor(c.z));
    this.debugEl.textContent = `${GAME_NAME}  ${SETTINGS.preset.toUpperCase()}  ${RENDER_.W}x${RENDER_.H}\nFPS ${fps.toFixed(0)}   frame ${ms.toFixed(2)} ms\ndraw calls ${G.lastCalls}   tris ${(G.lastTris / 1e6).toFixed(2)}M\nXYZ ${c.x.toFixed(1)} ${c.y.toFixed(1)} ${c.z.toFixed(1)}\nchunk ${Math.floor(c.x / 16)}, ${Math.floor(c.z / 16)}   loaded ${G.world.chunks.size}   pending ${G.world.pending()}\nbiome ${bi}   light sky ${l[0]} block ${l[1]},${l[2]},${l[3]}\ntime ${(ENV.time * 24).toFixed(1)}h   rain ${ENV.rain.toFixed(2)} storm ${ENV.storm.toFixed(2)}\nentities ${G.ents.list.length}  drops ${G.ents.drops.length}  lights ${U.uNumLights.value}\nmode ${G.mode}${p.flying ? ' (flying)' : ''}`;
  }
  tickFurnaceUI() { if (this.mode !== 'container' || !this.container || this.container.type !== 'furnace') return; const f = this.container.f; if (this.furnProg) this.furnProg.style.width = (f.cook * 100).toFixed(0) + '%'; if (this.furnFlame) this.furnFlame.querySelector('i').style.height = (f.burn / f.burnMax * 100).toFixed(0) + '%'; if (f._dirty) { f._dirty = false; this.refreshInv(); } }
}
