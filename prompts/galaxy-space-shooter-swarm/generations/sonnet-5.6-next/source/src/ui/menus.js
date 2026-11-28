// WP-H menus: title / pause / upgrades / settings (+ hosts the galaxy map). Event-delegated DOM, rendered on open (never per frame).
import { ICON } from './icons.js';
import { UPGRADES, ROMAN, TIER_NAMES, RES_KEYS, SETTING_DEFS, SETTING_TABS, SETTING_BY_KEY, segValue, sliderValue } from '../game/index.js';
import { GalaxyMap } from './galaxymap.js';
import { fmtInt, TAU, keyLabel } from './util.js';

const split = (s) => { const i = s.indexOf(' '); return [s.slice(0, i), s.slice(i + 1)]; };
function bigstat(u, lvl, max) {
  const cur = lvl ? split(u.fmt(lvl)) : ['—', split(u.fmt(1))[1]], nxt = max ? null : split(u.fmt(lvl + 1));
  return `<div class="bigstat"><b>${cur[0]}</b><span>${cur[1]}</span>${nxt ? `<em>▸ ${nxt[0]}</em>` : ''}</div>`;
}
function tierList(u, lvl, lock) {
  let s = '<div class="tl">';
  for (let i = 0; i < 5; i++) s += `<div class="r ${i < lvl ? 'on' : i === lvl && !lock ? 'nx' : ''}"><b>${ROMAN[i]}</b><span>${u.names[i]}</span><i>${u.fmt(i + 1).split(' ')[0]}</i></div>`;
  return s + '</div>';
}
const RES_LABEL = { credits: 'CR', ore: 'ORE', crystal: 'CRYSTAL', salvage: 'SALVAGE', data: 'DATA' };
const RES_ICON = { credits: ICON.coin, ore: ICON.ore, crystal: ICON.crystal, salvage: ICON.salvage, data: ICON.data };

const TITLE = (hasSave) => `
<div class="vig"></div>
<svg class="ring" viewBox="0 0 400 400" style="position:absolute;left:50%;top:50%;width:880px;height:880px;margin:-440px 0 0 -440px;opacity:.55">
  <g fill="none" stroke="#63e6ff"><circle cx="200" cy="200" r="196" stroke-width=".6" opacity=".5"/><circle cx="200" cy="200" r="188" stroke-width="3" stroke-dasharray="1 8.2" opacity=".55"/>
  <circle cx="200" cy="200" r="150" stroke-width=".5" opacity=".35"/><path d="M200 4v14M200 382v14M4 200h14M382 200h14" stroke-width="1.5"/></g></svg>
<svg class="ring2" viewBox="0 0 400 400" style="position:absolute;left:50%;top:50%;width:700px;height:700px;margin:-350px 0 0 -350px;opacity:.5">
  <g fill="none" stroke="#63e6ff"><circle cx="200" cy="200" r="190" stroke-width="1" stroke-dasharray="60 30 6 30" opacity=".5"/><circle cx="200" cy="200" r="176" stroke-width=".6" opacity=".4"/></g></svg>
<div class="center">
  <div class="wordmark">ASCENDANT</div>
  <div class="wm-rule"><i></i><b></b><i></i></div>
  <div class="tagline">FROM THE VOID TO THE GROUND</div>
  <div class="mlist">
    ${hasSave ? '<div class="btn gold" data-act="continue"><span>Continue<small>SAVED CAMPAIGN</small></span></div><div class="btn" data-act="start"><span>New game</span></div>'
              : '<div class="btn gold" data-act="start"><span>Launch<small>NEW CAMPAIGN</small></span></div>'}
    <div class="btn" data-act="map"><span>Galaxy map</span></div>
    <div class="btn" data-act="settings"><span>Settings</span></div>
  </div>
</div>
<div class="foot"><span>BUILD 0.1 &nbsp;·&nbsp; WEBGL2 &nbsp;·&nbsp; HDR PIPELINE</span><span class="keys"><span><kbd>↑↓</kbd>SELECT</span><span><kbd>ENTER</kbd>CONFIRM</span></span></div>`;

const PAUSE = `
<div class="vig heavy"></div>
<div class="panel glass pause-p">
  <div class="h1"><small>SYSTEMS HOLD</small>PAUSED</div>
  <div class="mlist" style="width:100%;margin-top:30px">
    <div class="btn gold hot" data-act="resume"><span>Resume</span></div>
    <div class="btn" data-act="upgrades"><span>Upgrades<small>U</small></span></div>
    <div class="btn" data-act="map"><span>Galaxy map<small>M</small></span></div>
    <div class="btn" data-act="settings"><span>Settings</span></div>
    <div class="btn" data-act="controls"><span>Controls</span></div>
    <div class="btn" data-act="quit"><span>Exit to title</span></div>
  </div>
</div>
<div class="foot"><span></span><span class="keys"><span><kbd>ESC</kbd>RESUME</span></span></div>`;

const SETTINGS = `<div class="vig heavy"></div><div class="panel glass set-p" data-r="setp"></div>`;   // filled by renderSettings() (tabs: video / audio / input / gameplay / controls)

// ---- CONTROLS page data (bindings are read LIVE from engine.input.bindings; this table only supplies labels + grouping) ------------------------
const CONTROL_COLS = [
  [{ name: 'FLIGHT', rows: [['thrustFwd', 'Thrust forward'], ['thrustBack', 'Thrust back'], ['strafeL', 'Strafe left'], ['strafeR', 'Strafe right'], ['up', 'Climb'], ['down', 'Descend'], ['rollL', 'Roll left'], ['rollR', 'Roll right'],
    ['pitchUp', 'Pitch up'], ['pitchDown', 'Pitch down'], ['yawLeft', 'Yaw left'], ['yawRight', 'Yaw right'], ['boost', 'Afterburner'], ['brake', 'Brake'], ['assist', 'Flight assist'], ['cruise', 'Cruise drive'], ['gear', 'Landing gear'], ['interact', 'Interact']] }],
  [{ name: 'COMBAT', rows: [['fire1', 'Primary weapon'], ['fire2', 'Missiles'], ['target', 'Cycle target']] },
   { name: 'NAVIGATION', rows: [['map', 'Galaxy map'], ['warp', 'Warp drive'], ['upgrades', 'Upgrades']] },
   { name: 'INTERFACE', rows: [['pause', 'Pause / back'], ['camera', 'Camera view'], ['=', 'HUD layout', ['H']], ['=', 'Quick help card', ['F1']]] },
   { name: 'MOUSE', rows: [['=', 'Pitch / yaw', ['MOVE']], ['=', 'Lock pointer', ['CLICK']], ['=', 'Release pointer', ['ESC']]] }],
];
const PAD_ACTIONS = { 0: 'boost', 1: 'brake', 2: 'target', 3: 'interact', 4: 'rollL', 5: 'rollR', 6: 'fire2', 7: 'fire1', 8: 'map', 9: 'pause', 10: 'cruise', 11: 'camera', 12: 'up', 13: 'down', 14: 'assist', 15: 'gear' };   // mirrors core/input.js PAD_BUTTONS (standard mapping)
const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', 'MENU', 'L3', 'R3', 'D-UP', 'D-DOWN', 'D-LEFT', 'D-RIGHT'];
const ACTION_LABEL = Object.fromEntries(CONTROL_COLS.flat().flatMap((g) => g.rows).filter((r) => r[0] !== '=').map((r) => [r[0], r[1]]));
const esc = (s) => String(s).replace(/[&<>]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'));

const UPGRADES_HTML = `
<div class="vig heavy"></div>
<div class="up-top"><div class="h1"><small>SHIP SYSTEMS</small>UPGRADES</div><div class="wallet-row" data-r="wallet"></div></div>
<div class="pn glass frame-p" data-r="frame"></div>
<div class="grid" data-r="grid"></div>
<div class="up-foot"><div class="keys"><span><kbd>ESC</kbd>RESUME</span><span><kbd>U</kbd>CLOSE</span><span><kbd>M</kbd>GALAXY MAP</span></div><div class="btn sm" data-act="resume" style="width:200px"><span>Resume</span></div></div>`;

export class Menus {
  constructor(engine, ui, root) {
    this.engine = engine; this.ui = ui; this.root = root; this.from = 'title'; this.hot = 0; this._lastHover = null; this.t = 0; this.stack = []; this.setTab = 'video'; this.srow = 0; this._setBuilt = null;
    this.m = {};
    const mk = (name, html) => { const d = document.createElement('div'); d.className = 'menu'; d.dataset.m = name; if (html) d.innerHTML = html; root.appendChild(d); this.m[name] = d; return d; };
    mk('title', TITLE(false)); mk('pause', PAUSE); mk('settings', SETTINGS); mk('upgrades', UPGRADES_HTML);
    const mapEl = mk('map', ''); this.map = new GalaxyMap(engine, ui, mapEl);
    this.wallet = this.m.upgrades.querySelector('[data-r=wallet]'); this.frameEl = this.m.upgrades.querySelector('[data-r=frame]'); this.grid = this.m.upgrades.querySelector('[data-r=grid]');
    this.ring = this.m.title.querySelector('.ring'); this.ring2 = this.m.title.querySelector('.ring2');
    // death overlay (not a menu: the sim keeps running so the respawn countdown works)
    this.death = document.createElement('div'); this.death.className = 'death';
    this.death.innerHTML = '<div class="dvig"></div><div class="dc"><div class="ds">SIGNAL LOST</div><div class="dt">VESSEL DESTROYED</div><div class="dr"></div><div class="dh"></div></div>';
    root.appendChild(this.death); this.dead = null; this.dh = this.death.querySelector('.dh');
    this.death.addEventListener('click', () => { if (this.dead && this.engine.time - this.dead.t0 > 1.0) this.respawn(); });
    engine.on('player:destroyed', () => this.onDeath());
    engine.on('player:respawn', () => this.endDeath());
    root.addEventListener('click', (e) => this.onClick(e));
    root.addEventListener('input', (e) => this.onInput(e));
    root.addEventListener('pointerover', (e) => {
      const b = e.target.closest && e.target.closest('.btn'); if (b && b !== this._lastHover) { this._lastHover = b; engine.audio?.play?.('ui_hover'); }
      const r = this.ui.menu === 'settings' && e.target.closest && e.target.closest('.srow[data-row]');       // hovering a row selects it (same highlight as the keyboard cursor)
      if (r) { const i = this.setRows().indexOf(r); if (i >= 0 && i !== this.srow) { this.srow = i; this.hotRows(); } }
    });
  }
  resize() { this.map.resize(); }
  get game() { return this.engine.game; }

  // ---- death / respawn ----------------------------------------------------------------------------------------------
  onDeath() {
    if (this.ui.menu && this.ui.menu !== 'title') this.show(null);
    this.dead = { t0: this.engine.time }; this.death.classList.add('open'); this.ui.hud.suspend(true); this.dh.textContent = '';
    this.death.children[0].style.opacity = 0; this.death.children[1].style.opacity = 0;
  }
  endDeath() { if (!this.dead) return; this.dead = null; this.death.classList.remove('open'); this.ui.hud.suspend(!!this.ui.menu); }
  respawn() {
    if (!this.dead) return;
    try { this.engine.player?.respawn?.(); } catch (e) { /* F owns respawn */ }
    this.engine.audio?.play?.('ui_open'); this.endDeath(); this.ui.toast('Re-launch complete', { kind: 'good', sub: 'SYSTEMS ONLINE' });
  }
  /** called every frame by the UI: fade-in, prompt, auto re-launch (all engine.time based) */
  tickDeath(t) {
    const d = this.dead; if (!d) return;
    const age = t - d.t0, mode = this.engine.player?.ship?.mode;
    if (age > 0.6 && mode && mode !== 'dead') { this.endDeath(); return; }       // someone else already respawned the ship
    const a = Math.min(1, Math.max(0, age / 0.9)); this.death.children[0].style.opacity = a.toFixed(2); this.death.children[1].style.opacity = Math.min(1, Math.max(0, (age - 0.35) / 0.7)).toFixed(2);
    if (age > 1.4) { const left = Math.max(0, Math.ceil(5.5 - age)); const s = `PRESS ENTER TO RE-LAUNCH  ·  AUTO IN ${left}`; if (this.dh.textContent !== s) this.dh.textContent = s; }
    if (age >= 5.5) this.respawn();
  }

  /** open `name` on top of the current menu (Esc / Back returns to it) */
  open(name) {
    if (name === 'controls') { this.setTab = 'controls'; name = 'settings'; this.srow = 0; }            // the controls page is the last settings tab
    const cur = this.ui.menu; if (cur && cur !== name) this.stack.push(cur); this.show(name);
  }
  /** go back one level; leaving the last menu resumes the game */
  closeMenu() { const p = this.stack.pop(); this.show(p ?? null); if (!this.ui.menu) this.relock(); }

  show(name) {
    if (name === 'controls') { this.setTab = 'controls'; name = 'settings'; this.srow = 0; }          // the controls page is the last tab of the settings menu
    const ui = this.ui, prev = ui.menu; if (name === prev) { if (name === 'settings') this.renderSettings(); return; }
    if (name === null || name === 'title') this.stack.length = 0;
    if (name === 'title') { this.m.title.innerHTML = TITLE(this.game?.hasSave?.()); ui.hud.clearToasts(); this.ring = this.m.title.querySelector('.ring'); this.ring2 = this.m.title.querySelector('.ring2'); }
    for (const k in this.m) this.m[k].classList.toggle('open', k === name);
    ui.menu = name; this.engine.paused = ui.paused; ui.hud.suspend(!!name);
    if (name) { try { document.exitPointerLock?.(); } catch (e) { /* ignore */ } }
    if (name === 'upgrades') this.renderUpgrades();
    if (name === 'settings') { this.from = prev === 'pause' ? 'pause' : 'title'; this._setBuilt = null; this.renderSettings(); }
    if (name === 'map') this.map.open();
    if (prev === 'map') this.map.close();
    this.hot = 0; this.updateHot();
    this.engine.audio?.play?.(name ? 'ui_open' : 'ui_close');
    this.engine.emit('ui:menu', { name, prev });
  }
  list() { const m = this.m[this.ui.menu]; return m ? [...m.querySelectorAll('.mlist .btn:not(.dis)')] : []; }
  updateHot() { const l = this.list(); l.forEach((b, i) => b.classList.toggle('hot', i === this.hot)); }
  frame(t) {
    this.t = t; const m = this.ui.menu;
    if (m === 'title') { this.ring.style.transform = `rotate(${(t * 1.6).toFixed(2)}deg)`; this.ring2.style.transform = `rotate(${(-t * 2.6).toFixed(2)}deg)`; }
    else if (m === 'upgrades') this.drawBlueprint(t);
    else if (m === 'map') this.map.frame(t);
    else if (m === 'settings' && this.setTab === 'controls') this.tickPad(t);
  }

  // ---- input -------------------------------------------------------------------------------------------------------------
  onKey(ev) {
    const ui = this.ui, menu = ui.menu, k = ev.code;
    if (!ui.shortcuts || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    if (ui.cinematic) return;                                   // video mode: the UI must not react to anything
    if (k === 'KeyH' && !menu && !this.dead) { const h = ui.hud; const m = h.toggleMode(); ui.toast('HUD · ' + m.toUpperCase(), { ttl: 1.3 }); this.engine.audio?.play?.('ui_click'); ev.preventDefault(); return; }
    if (k === 'F1' && !menu && !this.dead) { const h = ui.hud; h.showHelp(!h.help, 14); ev.preventDefault(); return; }
    if (this.dead) { if ((k === 'Enter' || k === 'NumpadEnter' || k === 'Space') && this.engine.time - this.dead.t0 > 1.0) { this.respawn(); ev.preventDefault(); ev.stopPropagation(); } return; }
    if (menu === 'map' && this.map.onKey(ev)) return;
    const eat = () => { ev.preventDefault(); ev.stopPropagation(); };
    if (k === 'Escape' || k === 'KeyP') {
      if (menu === 'title') return;
      if (menu === 'pause') { this.act('resume'); return eat(); }
      if (menu) { this.act('back'); return eat(); }
      if (this.game?.started !== false) { this.show('pause'); return eat(); }
    } else if (k === 'KeyM' && (!menu || menu === 'map' || menu === 'pause' || menu === 'upgrades')) { if (menu === 'map') this.closeMenu(); else this.open('map'); return eat(); }
    else if (k === 'KeyU' && (!menu || menu === 'upgrades' || menu === 'pause' || menu === 'map')) { if (menu === 'upgrades') this.closeMenu(); else this.open('upgrades'); return eat(); }
    if (menu === 'settings') {                                   // keyboard-navigable: rows, values, pages
      const rows = this.setRows(), n = Math.max(1, rows.length), au = this.engine.audio;
      if (k === 'ArrowDown' || k === 'KeyS') { this.srow = (this.srow + 1) % n; this.hotRows(); au?.play?.('ui_hover'); return eat(); }
      if (k === 'ArrowUp' || k === 'KeyW') { this.srow = (this.srow + n - 1) % n; this.hotRows(); au?.play?.('ui_hover'); return eat(); }
      const cur = rows[this.srow], isBack = !cur || cur.dataset.row === 'back';                // on the Back row (and on the controls page) left / right flip the page
      if (k === 'ArrowLeft' || k === 'KeyA') { if (isBack) this.switchTab(-1); else this.adjustRow(cur, -1, ev.shiftKey); return eat(); }
      if (k === 'ArrowRight' || k === 'KeyD') { if (isBack) this.switchTab(1); else this.adjustRow(cur, 1, ev.shiftKey); return eat(); }
      if (k === 'Tab') { this.switchTab(ev.shiftKey ? -1 : 1); return eat(); }
      if (k === 'KeyE' || k === 'PageDown' || k === 'BracketRight') { this.switchTab(1); return eat(); }
      if (k === 'KeyQ' || k === 'PageUp' || k === 'BracketLeft') { this.switchTab(-1); return eat(); }
      if (k === 'Enter' || k === 'Space') { if (isBack) this.act('back'); else if (cur.querySelector('.seg')) this.adjustRow(cur, 1, false); return eat(); }
      return;
    }
    if (menu === 'title' || menu === 'pause') {
      const l = this.list();
      if (k === 'ArrowDown' || k === 'KeyS') { this.hot = (this.hot + 1) % l.length; this.updateHot(); this.engine.audio?.play?.('ui_hover'); eat(); }
      else if (k === 'ArrowUp' || k === 'KeyW') { this.hot = (this.hot + l.length - 1) % l.length; this.updateHot(); this.engine.audio?.play?.('ui_hover'); eat(); }
      else if (k === 'Enter' || k === 'Space') { l[this.hot]?.click(); eat(); }
    }
  }
  onClick(e) {
    const a = e.target.closest && e.target.closest('[data-act]');
    if (a) { this.act(a.dataset.act, a); return; }
    const tab = e.target.closest && e.target.closest('[data-tab]');
    if (tab) { this.setTab = tab.dataset.tab; this.srow = 0; this.engine.audio?.play?.('ui_click'); this.renderSettings(); return; }
    const seg = e.target.closest && e.target.closest('[data-seg] span');
    if (seg) { const key = seg.parentElement.dataset.seg; this.setSetting(key, seg.dataset.v); this.srow = Math.max(0, this.setRows().findIndex((r) => r.dataset.row === key)); this.renderSettings(); }
  }
  onInput(e) {
    const s = e.target.dataset && e.target.dataset.s; if (!s) return;
    this.sliderChanged(e.target);
  }
  act(name, el) {
    const e = this.engine, g = this.game, au = e.audio;
    if (name !== 'buy') au?.play?.(name === 'resume' || name === 'back' || name === 'close' ? 'ui_back' : 'ui_click');
    switch (name) {
      case 'start': g?.reset?.(); if (g) { g.started = true; this.markHere(); g.save(); } e.emit('game:start', { continue: false }); this.show(null); this.relock(); break;
      case 'continue': g?.load?.(); if (g) { g.started = true; this.markHere(); } e.emit('game:start', { continue: true }); this.show(null); this.relock(); break;
      case 'resume': case 'close': this.show(null); this.relock(); break;
      case 'upgrades': case 'map': case 'settings': case 'controls': this.open(name); break;
      case 'back': this.closeMenu(); break;
      case 'jump': this.map.jump(); break;
      case 'quit': g?.save?.(); e.emit('game:quit'); this.show('title'); break;
      case 'buy': { const id = el?.dataset.id; if (g?.buy(id)) this.renderUpgrades(); else this.ui.toast('Insufficient resources', { kind: 'warn', ttl: 1.8 }); break; }
      default: break;
    }
  }
  markHere() { const id = this.engine.world?.system?.desc?.id; if (id != null) this.game?.markVisited?.(id); }
  relock() {
    try {
      const inp = this.engine.input;
      if (inp?.requestPointerLock) inp.requestPointerLock(); else if (inp?.requestLock) inp.requestLock(); else this.engine.canvas?.requestPointerLock?.();
    } catch (e) { /* needs a user gesture / not available */ }
  }
  // ---- settings: tabs (video / audio / input / gameplay / controls), rows generated from SETTING_DEFS (game/settings.js) ----------------------------
  /** stores + persists + applies live (GameState.setSetting -> engine.settingsApi) */
  setSetting(k, v) { const g = this.game; if (g && g.setSetting) return g.setSetting(k, v); }
  setRows() { return [...this.m.settings.querySelectorAll('.srow[data-row]')]; }
  hotRows() {
    const rows = this.setRows(); if (!rows.length) return;
    this.srow = Math.max(0, Math.min(rows.length - 1, this.srow | 0));
    rows.forEach((r, i) => { const on = i === this.srow; r.classList.toggle('hot', on); const b = r.querySelector('.btn'); if (b) b.classList.toggle('hot', on); });
  }
  switchTab(dir) {
    const i = Math.max(0, SETTING_TABS.findIndex((t) => t.id === this.setTab)), n = SETTING_TABS.length;
    this.setTab = SETTING_TABS[(i + dir + n) % n].id; this.srow = 0; this.engine.audio?.play?.('ui_click'); this.renderSettings();
  }
  rowHTML(d, S) {
    const v = S[d.key] ?? d.def;
    if (d.type === 'slider') {
      const dv = sliderValue(d.key, v), p = ((dv - d.min) / (d.max - d.min) * 100).toFixed(1);
      return `<div class="srow" data-row="${d.key}"><label>${d.label}</label><div class="sl"><input type="range" min="${d.min}" max="${d.max}" step="${d.step}" value="${dv}" data-s="${d.key}" style="--p:${p}%"></div><b>${dv}${d.unit}</b></div>`;
    }
    const cur = segValue(d.key, v);
    return `<div class="srow" data-row="${d.key}"><label>${d.label}</label><div class="seg" data-seg="${d.key}">${d.options.map(([val, lab]) => `<span data-v="${val}"${val === cur ? ' class="on"' : ''}>${lab}</span>`).join('')}</div></div>`;
  }
  /** refresh one row from the stored value (no re-render: keeps an active slider drag alive) */
  paintRow(row) {
    const key = row && row.dataset.row, d = SETTING_BY_KEY[key]; if (!d) return;
    const S = this.game?.settings || {}, v = S[key] ?? d.def;
    if (d.type === 'slider') {
      const inp = row.querySelector('input'), dv = sliderValue(key, v);
      if (+inp.value !== dv) inp.value = dv;
      inp.style.setProperty('--p', ((dv - d.min) / (d.max - d.min) * 100).toFixed(1) + '%'); row.querySelector('b').textContent = dv + d.unit;
    } else { const cur = segValue(key, v); for (const sp of row.querySelectorAll('.seg span')) sp.classList.toggle('on', sp.dataset.v === cur); }
    const ms = this.m.settings.querySelector('[data-row=mouseSens]'); if (ms) ms.classList.toggle('dim', (S.mouseFlight ?? true) === false);
  }
  sliderChanged(inp) {
    const row = inp.closest('.srow'); if (!row) return;
    this.setSetting(inp.dataset.s, inp.value); this.paintRow(row);
    const i = this.setRows().indexOf(row); if (i >= 0 && i !== this.srow) { this.srow = i; this.hotRows(); }
  }
  /** keyboard / click adjust of one row: slider +-step (Shift = x4), segmented control cycles (wraps) */
  adjustRow(row, dir, big) {
    const key = row && row.dataset.row, d = SETTING_BY_KEY[key]; if (!d) return;
    const S = this.game?.settings || {}, au = this.engine.audio;
    if (d.type === 'slider') {
      const cur = sliderValue(key, S[key] ?? d.def), nv = Math.min(d.max, Math.max(d.min, Math.round((cur + dir * d.step * (big ? 4 : 1)) / d.step) * d.step));
      if (nv === cur) return; this.setSetting(key, nv); au?.play?.('ui_hover');
    } else {
      const cur = segValue(key, S[key] ?? d.def), n = d.options.length, i = Math.max(0, d.options.findIndex((o) => o[0] === cur));
      this.setSetting(key, d.options[(i + dir + n) % n][0]); au?.play?.('ui_click');
    }
    this.paintRow(row);
  }
  controlsHTML() {
    const inp = this.engine.input, B = (inp && inp.bindings) || {}, known = new Set();
    const caps = (codes) => (codes && codes.length ? codes.map((c) => `<kbd>${esc(keyLabel(c))}</kbd>`).join('<i>/</i>') : '<kbd class="none">UNBOUND</kbd>');
    const row = (r) => { if (r[0] !== '=') known.add(r[0]); return `<div class="cr"><span>${r[1]}</span><span class="ck">${r[0] === '=' ? r[2].map((c) => `<kbd>${c}</kbd>`).join('<i>/</i>') : caps(B[r[0]])}</span></div>`; };
    const grp = (name, rows) => `<div class="cg"><div class="tag"><i></i>${name}</div>${rows}</div>`;
    let cols = CONTROL_COLS.map((col) => `<div class="ccol">${col.map((g) => grp(g.name, g.rows.map(row).join(''))).join('')}</div>`);
    const extra = Object.keys(B).filter((a) => !known.has(a));                      // any action the input system gained later still shows up
    if (extra.length) cols[1] = cols[1].replace(/<\/div>$/, grp('OTHER', extra.map((a) => `<div class="cr"><span>${esc(a.replace(/([A-Z])/g, ' $1'))}</span><span class="ck">${caps(B[a])}</span></div>`).join('')) + '</div>');
    const padOn = !!(inp && inp.pad && inp.pad.connected);
    let pad = `<div class="cg"><div class="tag"><i></i>GAMEPAD<em data-r="padstat">${padOn ? 'CONNECTED' : 'NOT DETECTED'}</em></div>`;
    pad += `<div class="cr"><span>Thrust / strafe</span><span class="ck"><kbd class="pad">L-STICK</kbd></span></div><div class="cr"><span>Pitch / yaw</span><span class="ck"><kbd class="pad">R-STICK</kbd></span></div>`;
    for (let i = 0; i < 16; i++) pad += `<div class="cr"><span>${ACTION_LABEL[PAD_ACTIONS[i]] || PAD_ACTIONS[i]}</span><span class="ck"><kbd class="pad">${PAD_NAMES[i]}</kbd></span></div>`;
    pad += '</div>';                                                                     // closes the .cg opened above
    return cols.join('') + `<div class="ccol">${pad}</div>`;
  }
  renderSettings() {
    const el = this.m.settings.querySelector('[data-r=setp]'); if (!el) return;
    const S = this.game?.settings || {}, tab = SETTING_TABS.some((t) => t.id === this.setTab) ? this.setTab : 'video', ctl = tab === 'controls';
    this.setTab = tab; el.classList.toggle('wide', ctl);
    let h = `<div class="h1"><small>${this.from === 'pause' ? 'SYSTEMS HOLD' : 'SHIP COMPUTER'}</small>SETTINGS</div>`;
    h += '<div class="tabs"><kbd>Q</kbd>' + SETTING_TABS.map((t) => `<span class="tab${t.id === tab ? ' on' : ''}" data-tab="${t.id}">${t.label}</span>`).join('') + '<kbd>E</kbd></div>';
    h += `<div class="set-body${ctl ? ' ctl' : ''}">` + (ctl ? this.controlsHTML() : SETTING_DEFS.filter((d) => d.tab === tab).map((d) => this.rowHTML(d, S)).join('')) + '</div>';
    h += '<div class="set-foot"><div class="srow back" data-row="back"><div class="btn sm" data-act="back" style="width:200px"><span>Back</span></div></div>' +
      '<div class="keys"><span><kbd>↑↓</kbd>SELECT</span><span><kbd>←→</kbd>ADJUST</span><span><kbd>Q</kbd><kbd>E</kbd>PAGE</span><span><kbd>ESC</kbd>BACK</span></div></div>';
    el.innerHTML = h; this.hotRows();
    const ms = el.querySelector('[data-row=mouseSens]'); if (ms) ms.classList.toggle('dim', (S.mouseFlight ?? true) === false);
  }
  /** live gamepad status on the controls page (engine.time based, 4 Hz) */
  tickPad(t) {
    const q = Math.floor(t * 4); if (q === this._padQ) return; this._padQ = q;
    const el = this.m.settings.querySelector('[data-r=padstat]'); if (!el) return;
    const s = this.engine.input?.pad?.connected ? 'CONNECTED' : 'NOT DETECTED'; if (el.textContent !== s) el.textContent = s;
  }

  // ---- upgrades ----------------------------------------------------------------------------------------------------------
  costChips(cost) {
    const g = this.game; if (!cost) return '';
    let s = `<span class="${g.credits >= cost.credits ? '' : 'no'}">${ICON.coin}${fmtInt(cost.credits)}</span>`;
    for (const k in cost.resources || {}) s += `<span class="${(g.resources[k] | 0) >= cost.resources[k] ? '' : 'no'}">${RES_ICON[k]}${cost.resources[k]} ${RES_LABEL[k]}</span>`;
    return s;
  }
  renderUpgrades() {
    const g = this.game; if (!g) return;
    let w = `<span class="c">${ICON.coin}${fmtInt(g.credits)}</span>`;
    for (const k of RES_KEYS) w += `<span class="${k}">${RES_ICON[k]}${fmtInt(g.resources[k] || 0)}</span>`;
    this.wallet.innerHTML = w;
    // frame panel
    const mods = g.mods(), tier = g.tier, fr = g.def('frame'), fl = g.level('frame'), fcost = g.nextCost('frame'), flock = g.lockReason('frame');
    const stat = (n, v) => `<div class="kv"><span>${n}</span><b>${v >= 1 ? '+' : ''}${Math.round((v - 1) * 100)}%</b></div>`;
    let ladder = '';
    for (let i = 0; i < 5; i++) ladder += `<div class="t ${i + 1 < tier ? 'done' : i + 1 === tier ? 'cur' : ''}"><b>${ROMAN[i]}</b>${TIER_NAMES[i].toUpperCase()}</div>`;
    this.frameEl.innerHTML = `<div class="tag"><i></i>SHIP FRAME</div>
      <div class="shipview"><canvas width="520" height="260"></canvas></div>
      <div class="tier-name">MK-${ROMAN[tier - 1]}</div><div class="tier-sub">${TIER_NAMES[tier - 1].toUpperCase()} CLASS</div>
      <div class="ladder">${ladder}</div>
      <div class="stats">${stat('HULL', mods.hull)}${stat('SHIELD', mods.shield)}${stat('SPEED', mods.speed)}${stat('DAMAGE', mods.damage)}${stat('WARP RANGE', mods.warpRange)}${stat('SCANNER', mods.scanRange)}</div>
      ${fl >= fr.maxLevel ? '<div class="maxtag" style="margin-top:12px">FRAME AT MAXIMUM</div>'
        : `<div class="cost" style="margin-top:12px">${this.costChips(fcost)}</div>${flock ? `<div class="locktag">${ICON.lock.replace('class="ic"', 'class="ic" style="vertical-align:-3px;margin-right:6px"')}${flock}</div>`
        : `<div class="btn gold sm" data-act="buy" data-id="frame" style="text-align:center"><span style="justify-content:center">Ascend to ${TIER_NAMES[tier].toUpperCase()}</span></div>`}`}`;
    this.bp = this.frameEl.querySelector('canvas'); this.bpc = this.bp.getContext('2d');
    // cards
    let html = '';
    for (const u of UPGRADES) {
      if (u.id === 'frame') continue;
      const lvl = g.level(u.id), max = lvl >= u.maxLevel, lock = g.lockReason(u.id), cost = g.nextCost(u.id), aff = !lock && g.affordable(cost);
      let pips = ''; for (let i = 0; i < 5; i++) pips += `<i class="${i < lvl ? 'on' : i === lvl && !lock ? 'nx' : ''}"></i>`;
      const sub = lvl ? `MK-${ROMAN[lvl - 1]} · ${u.names[lvl - 1]}` : 'NOT INSTALLED';
      html += `<div class="card glass ${max ? 'max' : lock ? 'locked' : ''}">
        <div class="wm">${ICON[u.icon]}</div>
        <div class="hd">${ICON[u.icon]}<div style="min-width:0"><div class="nm">${u.name}</div><div class="sub">${sub}</div></div></div>
        ${bigstat(u, lvl, max)}
        <p>${u.desc}</p>${tierList(u, lvl, lock)}
        ${max ? '<div class="maxtag">FULLY UPGRADED</div>' : lock ? `<div class="cost">${this.costChips(cost)}</div><div class="locktag">${lock}</div>`
          : `<div class="cost">${this.costChips(cost)}</div><div class="btn ${aff ? '' : 'dis'} sm" data-act="buy" data-id="${u.id}"><span>Install ${u.names[lvl].split(' ')[0] ? 'MK-' + ROMAN[lvl] : ''}</span></div>`}
      </div>`;
    }
    this.grid.innerHTML = html;
  }
  /** holographic ship blueprint that gains parts with each tier (drawn from engine time) */
  drawBlueprint(t) {
    const c = this.bpc, cv = this.bp; if (!c || !cv.isConnected) return;
    const W = cv.width, H = cv.height, tier = this.game?.tier || 1;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
    c.translate(W / 2, H / 2 + 6); const sc = 1.55 + tier * 0.05; c.scale(sc, sc);
    c.lineJoin = 'round';
    // hex-grid hint
    c.strokeStyle = 'rgba(99,230,255,.07)'; c.lineWidth = 0.6;
    for (let i = -6; i <= 6; i++) { c.beginPath(); c.moveTo(i * 24, -100); c.lineTo(i * 24, 100); c.stroke(); c.beginPath(); c.moveTo(-170, i * 16); c.lineTo(170, i * 16); c.stroke(); }
    const path = (pts, close = true) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); if (close) c.closePath(); };
    const mirror = (pts) => pts.map((p) => [-p[0], p[1]]);
    const draw = (pts, alpha = 1, fill = 0.10) => {
      for (const P of [pts, mirror(pts)]) { path(P); c.fillStyle = `rgba(99,230,255,${fill * alpha})`; c.fill(); c.strokeStyle = `rgba(150,240,255,${0.95 * alpha})`; c.lineWidth = 1.1; c.stroke(); }
    };
    c.save(); c.shadowColor = 'rgba(99,230,255,.9)'; c.shadowBlur = 8;
    const fus = [[0, -66], [5, -44], [8, -14], [9, 22], [6, 44], [0, 52]];
    draw(fus.concat([]), 1, 0.16);
    const wing = tier >= 4 ? [[8, -4], [58, 34], [54, 46], [30, 40], [8, 32]] : tier >= 2 ? [[8, -4], [46, 30], [42, 42], [8, 30]] : [[8, -2], [38, 30], [34, 40], [8, 28]];
    draw(wing, 1, 0.12);
    if (tier >= 2) draw([[7, -34], [24, -20], [8, -17]], 1, 0.12);
    if (tier >= 3) { draw([[16, 22], [24, 22], [25, 52], [15, 52]], 1, 0.22); draw([[34, 26], [40, 26], [41, 48], [33, 48]], 0.8, 0.2); }
    if (tier >= 4) draw([[54, 42], [70, 62], [50, 54]], 1, 0.18);
    // engine glow
    c.shadowBlur = 14; c.fillStyle = 'rgba(255,190,100,.85)';
    for (const x of tier >= 3 ? [-20, 20] : [0]) { c.beginPath(); c.arc(x, 53, 2.6, 0, TAU); c.fill(); }
    if (tier >= 5) {
      c.strokeStyle = 'rgba(182,156,255,.9)'; c.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) { const a = t * 0.4 + i * TAU / 4; c.beginPath(); c.arc(0, 0, 80, a, a + 0.9); c.stroke(); }
      c.strokeStyle = 'rgba(99,230,255,.5)'; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, 86, 0, TAU); c.setLineDash([2, 5]); c.stroke(); c.setLineDash([]);
    }
    c.restore();
    // scan line
    const y = ((t * 40) % 150) - 75, g = c.createLinearGradient(0, y - 10, 0, y + 2);
    g.addColorStop(0, 'rgba(99,230,255,0)'); g.addColorStop(1, 'rgba(99,230,255,.28)'); c.fillStyle = g; c.fillRect(-170, y - 10, 340, 12);
    c.strokeStyle = 'rgba(180,250,255,.7)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-170, y + 2); c.lineTo(170, y + 2); c.stroke();
  }
}
