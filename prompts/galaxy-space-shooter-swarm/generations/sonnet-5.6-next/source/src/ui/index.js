// ASCENDANT - WP-H UI root:  installUI(engine) -> engine.ui = { showMenu, menu, hud, toast, paused, map, ... }
import { CSS } from './style.js';
import { Hud } from './hud.js';
import { Menus } from './menus.js';
import { Tips } from './tips.js';
import { clamp } from './util.js';

class UI {
  constructor(engine, root) {
    this.engine = engine; this.root = root; this.menu = null; this.W = 1600; this.H = 900; this.s = 1; this.dpr = 1; this._dom = -1; this.shortcuts = true;
    this.hud = new Hud(engine, root);
    this.menus = new Menus(engine, this, root);
    this.map = this.menus.map;
    this.tips = new Tips(engine, this);
    root.appendChild(this.hud.k.toasts);   // toasts above menus
    this.resize();
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this._onKey = (ev) => this.menus.onKey(ev);
    window.addEventListener('keydown', this._onKey);
  }
  /** a menu other than the title pauses the simulation (integrator: use engine.ui.paused to zero dt) */
  get paused() { return !!this.menu && this.menu !== 'title'; }
  /** cinematic mode (video): hides EVERY UI element (HUD, toasts, menus, overlays) and the mouse cursor */
  get cinematic() { return !!this._cine; }
  set cinematic(v) {
    this._cine = !!v; this.root.style.display = this._cine ? 'none' : '';       // the root holds the HUD canvas (reticle, ladder, radar...), panels, toasts, menus and overlays
    if (this._cine) { this.hud.clearCanvas(); this._wasHud = false; }           // nothing stale can flash when it is switched off again
    try { document.documentElement.style.cursor = this._cine ? 'none' : ''; } catch (e) { /* ignore */ }
  }
  setCinematic(v) { this.cinematic = v; return this; }
  resize() {
    const vw = window.innerWidth || this.engine.width, vh = window.innerHeight || this.engine.height;
    const s = clamp(Math.min(vw / 1600, vh / 900), 0.55, 2.4);
    this.s = s; this.W = vw / s; this.H = vh / s; this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const st = this.root.style; st.width = this.W + 'px'; st.height = this.H + 'px'; st.transform = `scale(${s})`;
    this.hud.resize(this.W, this.H, s, this.dpr);
    this.menus.resize();
  }
  showMenu(name) { this.menus.show(name || null); }
  toggleMenu(name) { this.menus.show(this.menu === name ? null : name); }
  toast(text, o) { if (this.menu === 'title') return; this.hud.toast(text, o); }
  frame(e) {
    if (this._cine) return;
    const t = e.time, hudOn = this.hud.active && !this.menu && !this.menus.dead;
    const due = t - this._dom >= 0.0499 || this._dom > t;
    if (due) { this._dom = t; if (hudOn) this.hud.tick(t); this.hud.updateToasts(t); this.tips.tick(t); }
    if (hudOn) this.hud.draw(t);
    else if (this._wasHud) { const c = this.hud.ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.hud.canvas.width, this.hud.canvas.height); }
    this._wasHud = hudOn;
    if (this.menu) this.menus.frame(t);
    if (this.menus.dead) this.menus.tickDeath(t);
  }
  dispose() { window.removeEventListener('resize', this._onResize); window.removeEventListener('keydown', this._onKey); this.root.remove(); }
}

export function installUI(engine) {
  if (engine.ui) return engine.ui;
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const root = document.createElement('div'); root.id = 'asc-ui'; document.body.appendChild(root);
  const ui = new UI(engine, root);
  engine.ui = ui;
  engine.addSystem({ order: 90, sync(e) { ui.frame(e); }, dispose() { ui.dispose(); } });
  // gameplay events -> toasts
  const g = () => engine.game;
  engine.on('loot', (e) => { if (e) ui.toast(`+${e.amount ?? 1} ${String(e.kind).toUpperCase()}`, { kind: 'good', ttl: 2.2 }); });
  engine.on('upgrade:purchased', (e) => { const d = g()?.def?.(e.id); if (d) ui.toast(`${d.name} upgraded`, { kind: 'good', sub: e.id === 'frame' ? 'NEW SHIP FRAME ONLINE' : `LEVEL ${e.level}` }); });
  engine.on('system:entered', (e) => { const n = engine.world?.system?.desc?.name; if (n) ui.toast(`Entering ${n}`, { sub: 'SYSTEM SCAN COMPLETE' }); });
  engine.on('landed', (e) => ui.toast('Touchdown', { kind: 'good', sub: e?.body?.desc?.name?.toUpperCase() }));
  engine.on('warp:start', () => ui.toast('Warp drive engaged', { sub: 'FOLDING SPACE' }));
  engine.on('combat:wave', (e) => { if (e && e.count) ui.toast('Hostile wave detected', { kind: 'warn', sub: `${e.count} CONTACTS${e.difficulty != null ? ' · THREAT ' + Math.max(1, Math.round(e.difficulty * 5)) : ''}` }); });
  engine.on('warp:request', () => { if (ui.menu === 'map') ui.showMenu(null); });
  engine.on('warp:denied', (e) => ui.toast('Warp drive unavailable', { kind: 'warn', sub: e?.reason ? `CANNOT SPOOL · ${String(e.reason).toUpperCase()}` : 'CANNOT SPOOL HERE' }));
  return ui;
}
