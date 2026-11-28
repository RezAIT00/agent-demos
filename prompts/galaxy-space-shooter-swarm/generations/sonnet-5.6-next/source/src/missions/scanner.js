// WP-G2 scanner: hold 'interact' within ~20 radii of an unscanned planet/moon (or inside an asteroid belt) -> progress ring -> 'discovery' event
// + data & credits through the 'loot' event (WP-H's GameState listens to it).  Dev-friendly: everything is optional-chained.
const SCAN_TIME = 3.0, RANGE_RADII = 20, BELT_RANGE = 2500;
const keyOf = (b) => String(b.id || (b.desc && (b.desc.id || b.desc.name)) || 'body');
const nameOf = (b) => String((b.desc && b.desc.name) || b.name || (b.kind === 'belt' ? 'Asteroid belt' : 'Unknown body'));

export class Scanner {
  constructor(m) {
    this.m = m; this.engine = m.engine; this.progress = 0; this.target = null; this.scanned = new Set(); this._tid = null; this._pickT = 0; this._flashT = 0; this._flash = null; this._c = {};
    this._load(); this._buildUI();
  }
  _persist() { const g = typeof window !== 'undefined' ? window.__game : null; return !!(g && !(g.params && g.params.automation)); } // only real play persists (QA stays deterministic)
  _load() { if (!this._persist()) return; try { for (const id of JSON.parse(localStorage.getItem('asc.scanned.v1') || '[]')) this.scanned.add(id); } catch (_) { /* optional */ } }
  _save() { if (!this._persist()) return; try { localStorage.setItem('asc.scanned.v1', JSON.stringify([...this.scanned].slice(-400))); } catch (_) { /* optional */ } }

  /** nearest unscanned scannable thing within range, or null */
  _pick(P) {
    const w = this.engine.world; let best = null, bs = 1;
    for (const b of (w && w.bodies) || []) {
      if ((b.kind !== 'planet' && b.kind !== 'moon') || !b.centerUniv) continue;
      const id = keyOf(b); if (this.scanned.has(id)) continue;
      const alt = b.centerUniv.distanceTo(P.pos) - b.radius, range = b.radius * RANGE_RADII;
      if (alt < range && alt / range < bs) { bs = alt / range; best = { id, kind: b.kind, body: b, name: nameOf(b), type: b.desc && b.desc.type, dist: alt }; }
    }
    for (const bt of (w && w.belts) || []) {
      const id = keyOf(bt), belt = bt.parts && bt.parts.belt; if (this.scanned.has(id) || !belt || !belt.nearby) continue;
      const rocks = belt.nearby(P.pos, BELT_RANGE); if (!rocks.length) continue;
      let d = 1e18; for (const r of rocks) d = Math.min(d, r.pos.distanceTo(P.pos));
      if (d / (BELT_RANGE * 2) < bs) { bs = d / (BELT_RANGE * 2); best = { id, kind: 'belt', body: bt, name: nameOf(bt), type: 'belt', dist: d }; }
    }
    return best;
  }
  /** how many unscanned scannables exist in this system (for objective generation) */
  remaining() {
    const w = this.engine.world; let n = 0;
    for (const b of (w && w.bodies) || []) if ((b.kind === 'planet' || b.kind === 'moon') && !this.scanned.has(keyOf(b))) n++;
    for (const b of (w && w.belts) || []) if (!this.scanned.has(keyOf(b))) n++;
    return n;
  }
  update(dt) {
    const P = this.engine.player && this.engine.player.ship;
    if (!P || P.mode === 'warp' || P.mode === 'dead' || !this.m.playing()) { this.target = null; this.progress = 0; this._flashT = 0; this._ui(dt); return; }
    this._pickT -= dt;
    if (this._pickT <= 0) { this._pickT = 0.25; this.target = this._pick(P); }
    if (this.target && this.target.id !== this._tid) { this._tid = this.target.id; this.progress = 0; }
    if (this.target && this.m.act('interact') > 0.5) { this.progress = Math.min(1, this.progress + dt / SCAN_TIME); if (this.progress >= 1) this._complete(); }
    else this.progress = this.target ? Math.max(0, this.progress - dt * 0.9) : 0;
    this._ui(dt);
  }
  _complete() {
    const t = this.target, e = this.engine, danger = this.m.danger(), mul = 1 + 1.2 * danger;
    let cr = t.kind === 'planet' ? 90 : t.kind === 'moon' ? 55 : 45, data = t.kind === 'planet' ? 2 : 1;
    if (/terran|ocean|jungle|crystal/.test(t.type || '')) data += 1;
    if (t.type === 'gas') cr += 40;
    cr = Math.round(cr * mul * this.m.tune.scan); data = Math.max(1, Math.round((data + (danger > 0.6 ? 1 : 0)) * this.m.tune.scan));
    this.scanned.add(t.id); this._save();
    e.emit('loot', { kind: 'credits', amount: cr, source: 'discovery' });
    e.emit('loot', { kind: 'data', amount: data, source: 'discovery' });
    e.emit('discovery', { body: t.body, kind: t.kind, name: t.name, credits: cr, data });
    this._flash = { name: t.name, cr, data }; this._flashT = 4; this.progress = 0; this.target = null; this._tid = null; this._pickT = 0;
  }

  // ---- DOM ring (cheap: writes only on change) ------------------------------------------------------------------------------------------
  _buildUI() {
    if (typeof document === 'undefined') return;
    const el = document.createElement('div'); el.id = 'asc-scan';
    el.style.cssText = "position:fixed;left:50%;bottom:23%;transform:translateX(-50%);pointer-events:none;z-index:45;display:none;text-align:center;font:600 12px 'Segoe UI',system-ui,sans-serif;letter-spacing:.14em;color:#8eeaff;text-shadow:0 0 10px rgba(0,200,255,.75)";
    el.innerHTML = '<svg width="88" height="88" viewBox="0 0 88 88"><circle cx="44" cy="44" r="36" fill="none" stroke="rgba(130,225,255,.18)" stroke-width="4"/><circle class="arc" cx="44" cy="44" r="36" fill="none" stroke="#8eeaff" stroke-width="4" stroke-linecap="round" stroke-dasharray="226.2" stroke-dashoffset="226.2" transform="rotate(-90 44 44)" style="filter:drop-shadow(0 0 6px #35d0ff)"/></svg><div class="l" style="margin-top:2px"></div><div class="s" style="opacity:.75;font-size:10px;margin-top:3px"></div>';
    document.body.appendChild(el);
    this.ui = { el, arc: el.querySelector('.arc'), l: el.querySelector('.l'), s: el.querySelector('.s') };
  }
  _ui(dt) {
    const u = this.ui; if (!u) return; this._flashT = Math.max(0, this._flashT - dt);
    let show = false, l = '', s = '', p = 0, col = '#8eeaff';
    if (this._flashT > 0 && this._flash) { show = true; p = 1; col = '#9dffb0'; l = 'DISCOVERY'; s = `${this._flash.name.toUpperCase()}  +${this._flash.data} DATA  +${this._flash.cr} CR`; }
    else if (this.target) {
      const k = this.engine.input && this.engine.input.bindings && this.engine.input.bindings.interact, key = k && k[0] ? String(k[0]).replace(/^Key/, '') : 'F';
      show = true; p = this.progress; l = p > 0.01 ? 'SCANNING' : `HOLD [${key}] TO SCAN`; s = this.target.name.toUpperCase();
    }
    const ui = this.engine.ui;                                            // vanish with the rest of the UI: HUD hidden (show(false) / layout 'off') or cinematic mode
    if (ui && (ui.cinematic || (ui.hud && (ui.hud.active === false || ui.hud.visible === false)))) show = false;
    const c = this._c, off = Math.round((1 - p) * 226.2 * 2) / 2;
    if (c.show !== show) { c.show = show; u.el.style.display = show ? 'block' : 'none'; }
    if (!show) return;
    if (c.off !== off) { c.off = off; u.arc.style.strokeDashoffset = off; }
    if (c.col !== col) { c.col = col; u.arc.style.stroke = col; u.el.style.color = col; }
    if (c.l !== l) { c.l = l; u.l.textContent = l; }
    if (c.s !== s) { c.s = s; u.s.textContent = s; }
  }
  dispose() { if (this.ui) this.ui.el.remove(); this.ui = null; }
}
