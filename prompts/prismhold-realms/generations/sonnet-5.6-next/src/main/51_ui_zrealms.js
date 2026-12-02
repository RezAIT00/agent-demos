// ---------------------------------------------------------------------------------------------
// REALM UI: the arrival card (drawn in the new Realm's own UI style), the skin wipe when the
// player crosses a border, and the Realm Atlas map (M).
// ---------------------------------------------------------------------------------------------
Object.assign(UI, {
  realmCard(info, lens) {
    if (!this.hud) return;
    if (!this.rcard) this.rcard = h('div', 'realmcard', this.hud);
    const c = this.rcard; c.className = 'realmcard rc-' + lens.id;
    c.innerHTML = '';
    h('div', 'rc-kicker', c, info.deep ? 'DESCENDING INTO' : 'ENTERING');
    h('div', 'rc-title', c, info.name);
    h('div', 'rc-sub', c, lens.name + ' · ' + lens.tagline);
    h('i', 'rc-deco', c);
    void c.offsetWidth; c.classList.add('show');
    clearTimeout(this.rcT); this.rcT = setTimeout(() => c.classList.remove('show'), 4200);
  },
  // a quick prismatic wipe across the interface when its style changes
  skinWipe() {
    if (!this.root) return;
    if (!this.wipe) this.wipe = h('div', 'skinwipe', this.root);
    const w = this.wipe; w.classList.remove('go'); void w.offsetWidth; w.classList.add('go');
  },
});

SCREENS.atlas = (scr, ui) => {
  const g = ui.game, w = g.world, p = g.player;
  const panel = SCREEN_KIT.panel(scr, 'Realm Atlas', 'wide atlas');
  const sub = h('div', 'sub atlas-sub', panel);
  const cv = h('canvas', 'atlas-cv', panel); cv.width = 960; cv.height = 540;
  const leg = h('div', 'atlas-legend', panel);
  const bar = h('div', 'row', panel);
  let px = scr.data && scr.data.px || 5;
  const seen = new Set(Object.values(g.state.realmsSeen || {}).map(r => r.lens));
  const dimBase = w.dim * 134217728;
  const draw = () => {
    const c = cv.getContext('2d'), W = cv.width, H = cv.height;
    const tx0 = Math.floor(p.x / 32), tz0 = Math.floor(p.z / 32), cols = Math.ceil(W / px), rows = Math.ceil(H / px);
    const img = c.createImageData(W, H), d = img.data;
    const bgA = [22, 24, 38];
    for (let i = 0; i < W * H; i++) { d[i * 4] = bgA[0]; d[i * 4 + 1] = bgA[1]; d[i * 4 + 2] = bgA[2]; d[i * 4 + 3] = 255; }
    const set = g.atlasSet, groups = new Map();
    const tileAt = (ix, iz) => { const tx = tx0 - (cols >> 1) + ix, tz = tz0 - (rows >> 1) + iz; if (!set.has(dimBase + (tx + 4096) * 8192 + (tz + 4096))) return null; return g.atlasTile(tx, tz); };
    for (let iz = 0; iz < rows; iz++) for (let ix = 0; ix < cols; ix++) {
      const t = tileAt(ix, iz); if (!t) { if (((ix + iz) & 1) === 0) for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) { const X = ix * px + x, Y = iz * px + y; if (X < W && Y < H) { const o = (Y * W + X) * 4; d[o] += 4; d[o + 1] += 4; d[o + 2] += 6; } } continue; }
      const col = PH.hexRGB(PH.LENS_COLORS[t.lens]), land = t.h > 62, sh = land ? 0.74 + Math.min(0.36, Math.max(0, (t.h - 63) / 240)) : 0.5 + Math.max(0, (t.h - 20) / 130) * 0.2;
      const r = tileAt(ix + 1, iz), b = tileAt(ix, iz + 1), l = tileAt(ix - 1, iz), u = tileAt(ix, iz - 1);
      for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
        const X = ix * px + x, Y = iz * px + y; if (X >= W || Y >= H) continue;
        let k = sh; if (r && r.id !== t.id && x >= px - 1) k = 0.28; if (b && b.id !== t.id && y >= px - 1) k = 0.28; if (l && l.id !== t.id && x < 1) k = 0.28; if (u && u.id !== t.id && y < 1) k = 0.28;
        const o = (Y * W + X) * 4; d[o] = col[0] * k; d[o + 1] = col[1] * k; d[o + 2] = col[2] * k;
      }
      let gr = groups.get(t.id); if (!gr) groups.set(t.id, gr = { name: t.name, lens: t.lens, x: 0, z: 0, n: 0 }); gr.x += ix; gr.z += iz; gr.n++;
    }
    c.putImageData(img, 0, 0);
    // names, in the game's own drawn alphabet
    let named = 0;
    for (const gr of groups.values()) {
      if (gr.n < Math.max(4, 90 / px)) continue; named++;
      const x = gr.x / gr.n * px, y = gr.z / gr.n * px;
      FONTS.draw(c, gr.name, x, y + 4, 13, { align: 'center', color: '#101018', weight: 4.2 });
      FONTS.draw(c, gr.name, x, y + 4, 13, { align: 'center', color: '#ffffff', weight: 1.6 });
    }
    // spawn and the player
    const mark = (x, z) => [((x / 32) - tx0) * px + (cols >> 1) * px, ((z / 32) - tz0) * px + (rows >> 1) * px];
    const sp = g.worldSpawn; if (sp && sp.dim === w.dim) { const [sx, sy] = mark(sp.x, sp.z); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.moveTo(sx, sy - 9); c.lineTo(sx + 8, sy); c.lineTo(sx + 5, sy); c.lineTo(sx + 5, sy + 7); c.lineTo(sx - 5, sy + 7); c.lineTo(sx - 5, sy); c.lineTo(sx - 8, sy); c.closePath(); c.fill(); c.stroke(); }
    const [qx, qy] = mark(p.x, p.z);
    c.save(); c.translate(qx, qy); c.rotate(-p.yaw); c.fillStyle = '#ffec3a'; c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 8); c.lineTo(0, 4); c.lineTo(-7, 8); c.closePath(); c.fill(); c.stroke(); c.restore();
    scr.named = named; scr.groups = groups.size;
    const here = g.realmState;
    sub.textContent = (here && here.name ? 'You are in ' + here.name + ' (' + LENSES[here.lens].name + '). ' : '') + 'Realms found: ' + Object.keys(g.state.realmsSeen || {}).length + ' · Lenses met: ' + seen.size + ' of 12 · Scale 1 px = ' + (32 / px).toFixed(1) + ' blocks';
  };
  draw();
  leg.innerHTML = '';
  LENSES.forEach((l, i) => { const e = h('span', 'lg' + (seen.has(i) ? ' met' : ''), leg); const sw = h('i', '', e); sw.style.background = PH.LENS_COLORS[i]; h('b', '', e, l.name); });
  SCREEN_KIT.button(bar, 'Zoom in', () => { px = Math.min(12, px + 1); draw(); });
  SCREEN_KIT.button(bar, 'Zoom out', () => { px = Math.max(2, px - 1); draw(); });
  SCREEN_KIT.button(bar, 'Close', () => ui.close());
  scr.redraw = draw; scr.rebuild = () => ui.open('atlas', { px });
};
