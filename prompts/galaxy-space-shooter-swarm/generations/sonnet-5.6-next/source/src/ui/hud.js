// WP-H holographic HUD. DOM panels update at <= 20 Hz (text/transform only, cached); the canvas layer (reticle, brackets, radar,
// compass, horizon ladder) is redrawn every frame purely from engine state + engine.time (deterministic, no Date/timers).
import * as THREE from 'three';
import { ICON } from './icons.js';
import { clamp, sat, fmtInt, fmtDist, fmtSpeed, distStr, pad3, TAU } from './util.js';

const FONT = 'Bahnschrift,"Segoe UI Variable Display","Segoe UI",system-ui,sans-serif';
const CYAN = '99,230,255', RED = '255,77,98', AMB = '255,182,74', GRN = '121,255,181', VIO = '182,156,255', WHITE = '230,248,255';
// WP-A perf patch: colour strings are cached per (colour, alpha quantised to 1/100). The HUD builds ~60 of these per frame (radar sweep, rings, ticks...), each a fresh
// string = the biggest per-frame garbage source in the UI (perf_findings.md #3). Alpha error <= 0.5% (invisible); NaN -> 0.
const _rgbaCache = Object.create(null);
const rgba = (c, a) => {
  const arr = _rgbaCache[c] || (_rgbaCache[c] = new Array(101));
  const i = a <= 0 ? 0 : a >= 1 ? 100 : (a * 100 + 0.5) | 0;
  return arr[i] || (arr[i] = `rgba(${c},${i / 100})`);
};
const MODE_NAME = { combat: 'COMBAT', cruise: 'CRUISE', atmo: 'ATMOSPHERIC', landed: 'LANDED', warp: 'WARP', dead: 'OFFLINE' };
const ROM = ['I', 'II', 'III', 'IV', 'V'];
const TIER_NAMES = ['SCOUT', 'INTERCEPTOR', 'CORVETTE', 'VANGUARD', 'ASCENDANT'];

const HTML = `
<div id="asc-hud">
  <div class="pn glass p-sys"><div class="tag"><i></i>SYSTEM</div>
    <div class="sys-name" data-k="sysName">—</div>
    <div class="sys-meta"><span class="star" data-k="sysStar">—</span><span>THREAT</span><span class="pips" data-k="danger"><i></i><i></i><i></i><i></i><i></i></span></div>
    <div class="hr"></div>
    <div class="kv"><span>NEAREST</span><b data-k="navName">—</b></div>
    <div class="kv"><span>RANGE</span><b data-k="navDist">—</b></div>
    <div class="kv"><span>HOSTILES</span><b data-k="hostiles">0</b></div>
    <div class="kv"><span>KILLS</span><b data-k="kills">0</b></div><span class="micro">NAV // 07</span></div>
  <div class="pn glass p-mis hidden" data-k="mis"><div class="tag"><i></i>OBJECTIVES</div><div data-k="misList"></div><span class="micro">MSN // 01</span></div>
  <div class="pn glass p-wallet"><div class="tag"><i></i>MANIFEST</div>
    <div class="cr">${ICON.coin}<b data-k="credits">0</b><small>CR</small></div>
    <div class="res">
      <div class="r ore">${ICON.ore}<b data-k="ore">0</b><small>ORE</small></div><div class="r crystal">${ICON.crystal}<b data-k="crystal">0</b><small>CRYSTAL</small></div>
      <div class="r salvage">${ICON.salvage}<b data-k="salvage">0</b><small>SALVAGE</small></div><div class="r data">${ICON.data}<b data-k="data">0</b><small>DATA</small></div></div><span class="micro">CARGO // 02</span></div>
  <div class="pn glass p-status"><div class="tag"><i></i>VESSEL<em data-k="tier">MK-I SCOUT</em></div>
    <div class="bar shield"><label>SHIELD</label><div class="trk"><div class="fill" data-f="shield"></div></div><b data-k="shieldV">0</b></div>
    <div class="bar hull" data-k="barHull"><label>HULL</label><div class="trk"><div class="fill" data-f="hull"></div></div><b data-k="hullV">0</b></div>
    <div class="bar energy"><label>ENERGY</label><div class="trk"><div class="fill" data-f="energy"></div></div><b data-k="energyV">0</b></div>
    <div class="bar warp"><label>WARP</label><div class="trk"><div class="fill" data-f="warp"></div></div><b data-k="warpV">0</b></div>
    <div class="chips"><span data-k="chipMode">—</span><span data-k="chipAssist">FLIGHT ASSIST</span><span data-k="chipGear">GEAR UP</span></div><span class="micro">VSL // 03</span></div>
  <div class="pn glass p-flight"><div class="tag"><i></i>FLIGHT<em data-k="modeTag">—</em></div>
    <div class="spd"><b data-k="speed">0</b><small data-k="speedU">M/S</small></div>
    <div class="thr" data-k="thrRow"><label>THR</label><div class="trk"><div class="fill" data-f="thr"></div></div><b data-k="thrV">0%</b></div>
    <div class="kv"><span>ALTITUDE</span><b data-k="alt">—</b></div>
    <div class="kv"><span>V.SPEED</span><b data-k="vs">—</b></div>
    <div class="kv"><span>GRAVITY</span><b data-k="grav">—</b></div>
    <div class="hr"></div>
    <div class="kv"><span>ARMS</span><b data-k="arms">—</b></div>
    <div class="kv"><span>MISSILES</span><b><span class="msl" data-k="msl"></span></b></div><span class="micro">FLT // 09</span></div>
  <!-- minimal HUD (H / settings): only bars + speed/alt remain next to the reticle; the four big panels above are hidden -->
  <div class="pn min min-bars">
    <div class="mb shield"><label>SHD</label><div class="trk"><div class="fill" data-f="mshield"></div></div><b data-k="mshieldV">0</b></div>
    <div class="mb hull" data-k="mbarHull"><label>HUL</label><div class="trk"><div class="fill" data-f="mhull"></div></div><b data-k="mhullV">0</b></div>
    <div class="mb energy"><label>NRG</label><div class="trk"><div class="fill" data-f="menergy"></div></div><b data-k="menergyV">0</b></div></div>
  <div class="pn min min-flight"><div class="ms"><b data-k="mspeed">0</b><small data-k="mspeedU">M/S</small></div><div class="ma"><span>ALT</span><b data-k="malt">—</b></div></div>
  <div class="pn glass p-help hidden" data-k="help"><div class="tag"><i></i>CONTROLS<em>F1</em></div><div class="hkg">
    <div class="hk"><b><kbd>W</kbd><kbd>S</kbd></b><span>THRUST</span></div><div class="hk"><b><kbd>A</kbd><kbd>D</kbd></b><span>STRAFE</span></div>
    <div class="hk"><b><kbd>MOUSE</kbd></b><span>AIM</span></div><div class="hk"><b><kbd>Q</kbd><kbd>E</kbd></b><span>ROLL</span></div>
    <div class="hk"><b><kbd>SHIFT</kbd></b><span>BOOST</span></div><div class="hk"><b><kbd>LMB</kbd><kbd>RMB</kbd></b><span>FIRE</span></div>
    <div class="hk"><b><kbd>T</kbd></b><span>TARGET</span></div><div class="hk"><b><kbd>V</kbd><kbd>G</kbd></b><span>CRUISE·GEAR</span></div>
    <div class="hk"><b><kbd>M</kbd><kbd>U</kbd></b><span>MAP·UPGRADE</span></div><div class="hk"><b><kbd>H</kbd></b><span>HUD MODE</span></div></div></div>
  <div class="modechip" data-k="modeChip"></div>
  <div class="warn hidden" data-k="warn"><span class="chev">❮❮❮</span><span data-k="warnT"></span><span class="chev">❯❯❯</span></div>
  <div class="toasts" data-k="toasts"></div>
</div>`;

// scratch (no per-frame allocations)
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _iq = new THREE.Quaternion(), _sq = new THREE.Quaternion();
const _up = new THREE.Vector3(), _north = new THREE.Vector3(), _east = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3();
const P = { x: 0, y: 0, z: 0, vx: 0, vy: 0, front: false };

export class Hud {
  constructor(engine, root) {
    this.engine = engine; this.root = root; this.visible = true;
    root.insertAdjacentHTML('beforeend', '<canvas id="asc-hudc"></canvas>' + HTML);
    this.canvas = root.querySelector('#asc-hudc'); this.ctx = this.canvas.getContext('2d');
    this.el = root.querySelector('#asc-hud');
    this.k = {}; this.f = {};
    for (const e of this.el.querySelectorAll('[data-k]')) this.k[e.dataset.k] = e;
    for (const e of this.el.querySelectorAll('[data-f]')) this.f[e.dataset.f] = e;
    this.cache = {}; this.fcache = {};
    this.W = 1600; this.H = 900; this.s = 1; this.dpr = 1;
    this.S = { hull: 0, hullMax: 1, shield: 0, shieldMax: 1, energy: 0, energyMax: 1, warp: 0, speed: 0, thr: 0, boost: false, mode: '—', gear: false, alt: NaN, vs: NaN, grav: NaN,
      target: null, hostiles: 0, nearHostile: Infinity, range: 5000, heat: 0, near: null, hasNear: false, lockT: 0 };
    this.toasts = []; this.warnKey = ''; this.lockSmooth = 0;
    this.pips = [...this.k.danger.children];
    this.kill = -9; this.hurt = -9; this.hit = -9; this.hitSh = false;
    engine.on('enemy:destroyed', () => { this.kill = engine.time; });
    engine.on('player:hit', () => { this.hurt = engine.time; });
    engine.on('combat:hit', (e) => { this.hit = engine.time; this.hitSh = !!(e && e.shield); });
    this.help = null;
    engine.on('game:start', (e) => { if (!(e && e.continue)) this.showHelp(true, 16); else this.showHelp(true, 9); });
    // layout mode: 'full' (default) | 'minimal' (reticle + speed/alt + bars; no big panels / compass / radar / ladder) | 'off'
    this.mode = 'full'; this._susp = false;
    const m0 = engine.game && engine.game.settings && engine.game.settings.hud;
    this.setMode(m0 === 'minimal' || m0 === 'off' ? m0 : 'full', false);
  }
  /** true while the HUD should be drawn (master flag from show() and the layout mode is not 'off') */
  get active() { return this.visible && this.mode !== 'off'; }
  _applyVis() {
    const on = this.active;
    this.el.style.display = on && !this._susp ? '' : 'none';
    this.k.toasts.style.display = on ? '' : 'none';
    if (!on) this.clearCanvas();
  }
  clearCanvas() { const c = this.ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.canvas.width, this.canvas.height); }
  /** show(false) hides the HUD completely: panels, canvas layer (reticle, ladder, radar...), toasts and the control hints */
  show(b) { this.visible = !!b; this._applyVis(); }
  setMode(m, persist = true) {
    if (m !== 'full' && m !== 'minimal' && m !== 'off') m = 'full';
    this.mode = m; this.el.classList.toggle('minimal', m === 'minimal'); this._applyVis();
    const g = this.engine.game; if (g && g.settings) { g.settings.hud = m; if (persist) g.saveSettings(); }
    return m;
  }
  /** H key: full <-> minimal ('off' goes back to full) */
  toggleMode() { return this.setMode(this.mode === 'full' ? 'minimal' : 'full'); }
  resize(W, H, s, dpr) {
    this.W = W; this.H = H; this.s = s; this.dpr = dpr;
    const cw = Math.round(W * s * dpr), ch = Math.round(H * s * dpr);
    if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; }
  }
  setText(k, v) { if (this.cache[k] !== v) { this.cache[k] = v; this.k[k].textContent = v; } }
  setFill(k, f) { f = Math.round(sat(f) * 200) / 200; if (this.fcache[k] !== f) { this.fcache[k] = f; this.f[k].style.transform = `scaleX(${f})`; } }
  setCls(k, cls) { const key = 'c_' + k; if (this.cache[key] !== cls) { this.cache[key] = cls; this.k[k].className = cls; } }
  setClass(k, cls, on) { const key = k + cls; if (this.cache[key] !== on) { this.cache[key] = on; this.k[k].classList.toggle(cls, on); } }

  toast(text, o = {}) {
    const el = document.createElement('div');
    el.className = 'toast t-' + (o.kind || 'info');
    el.innerHTML = o.sub ? `${text}<small>${o.sub}</small>` : text;
    this.k.toasts.appendChild(el);
    this.toasts.push({ el, born: this.engine.time, ttl: o.ttl ?? 3.6 });
    if (this.toasts.length > 5) { const t = this.toasts.shift(); t.el.remove(); }
  }

  // ------------------------------------------------------------------------------------------------------------------
  /** read engine state into this.S (called at 20 Hz, and from draw() for the few values that need it) */
  readState() {
    const e = this.engine, S = this.S, p = e.player, sh = p?.ship, st = p?.stats, g = e.game, m = g?.mods?.();
    S.has = !!(sh && st);
    S.hull = st?.hull ?? 0; S.hullMax = st?.hullMax || 1; S.shield = st?.shield ?? 0; S.shieldMax = st?.shieldMax || 1;
    S.energy = st?.energy ?? 0; S.energyMax = st?.energyMax || 1; S.warp = st?.warpCharge ?? 0;
    S.speed = sh ? (sh.speed ?? sh.vel?.length?.() ?? 0) : 0;
    S.thr = sh?.throttle ?? 0; S.boost = !!sh?.boosting; S.mode = sh?.mode ?? '—'; S.gear = !!sh?.gearDown;
    S.heat = e.post?.fx?.heat ?? 0;
    S.range = 3500 * (m?.scanRange ?? 1);
    const near = sh?.nearest || null; S.near = near;
    S.alt = near ? near.altitude : NaN;
    // vertical speed + gravity
    S.vs = NaN; S.grav = NaN;
    if (near?.body?.centerUniv && sh?.vel && sh?.pos) {
      _up.copy(sh.pos).sub(near.body.centerUniv); const L = _up.length(); if (L > 1) { _up.multiplyScalar(1 / L); S.vs = sh.vel.dot(_up); }
      const gv = e.world?.gravityAt?.(sh.pos, _v); if (gv) S.grav = gv.length();
    }
    // hostiles + lock target (nearest hostile within a forward cone)
    let best = null, bestScore = Infinity, count = 0, nearest = Infinity;
    const ents = e.combat?.entities;
    if (ents && sh?.pos) {
      _f.set(0, 0, -1).applyQuaternion(sh.quat || _sq);
      for (const en of ents) {
        if (en.dead || en.team === 'player') continue;
        count++;
        _v.copy(en.pos).sub(sh.pos); const d = _v.length(); if (d < nearest) nearest = d;
        if (en.team !== 'enemy') continue;
        const cos = d > 0 ? _v.dot(_f) / d : 0;
        const score = d * (1.6 - cos);
        if (cos > 0.8 && score < bestScore) { bestScore = score; best = en; }
      }
    }
    const pt = p?.target ?? e.combat?.target ?? null;
    S.target = pt && !pt.dead ? pt : best;
    S.hostiles = count; S.nearHostile = nearest;
  }

  /** 20 Hz DOM update */
  tick(t) {
    const e = this.engine, S = this.S, g = e.game; this.readState(); this.tickHelp(t);
    const sys = e.world?.system?.desc;
    this.setText('sysName', (sys?.name ?? 'DEEP SPACE').toUpperCase());
    this.setText('sysStar', sys?.star ? `${sys.star.cls}-CLASS` : '—');
    const dl = Math.round(sat(sys?.danger ?? 0) * 5);
    if (this.cache.dg !== dl) { this.cache.dg = dl; this.pips.forEach((p, i) => p.classList.toggle('on', i < dl)); this.k.danger.className = 'pips d' + dl; }
    const nb = S.near?.body, nd = nb?.desc;
    this.setText('navName', nd ? nd.name.toUpperCase() : '—');
    this.setText('navDist', S.near ? distStr(S.near.dist) : '—');
    this.setText('hostiles', S.hostiles ? `${S.hostiles}  ·  ${distStr(S.nearHostile)}` : 'NONE');
    this.setText('kills', String(e.combat?.kills ?? g?.kills ?? 0));
    // weapons: primary loadout + missile rack (combat.ammo = { missiles, missilesMax })
    const cb = e.combat, am = cb?.ammo;
    this.setText('arms', cb?.loadout ? String(cb.loadout.primary || '—').toUpperCase() : '—');
    const mm = am ? Math.min(12, Math.max(0, am.missilesMax | 0)) : 0, mc = am ? Math.max(0, am.missiles | 0) : 0;
    if (this.cache.mslN !== mm) { this.cache.mslN = mm; this.cache.mslC = -1; this.k.msl.innerHTML = '<i></i>'.repeat(mm); this.mslPips = [...this.k.msl.children]; }
    if (this.cache.mslC !== mc) { this.cache.mslC = mc; for (let i = 0; i < mm; i++) this.mslPips[i].classList.toggle('on', i < mc); }
    this.tickMissions(t);
    if (g) {
      this.setText('credits', fmtInt(g.credits));
      for (const r of ['ore', 'crystal', 'salvage', 'data']) this.setText(r, fmtInt(g.resources[r] || 0));
      this.setText('tier', `MK-${ROM[g.tier - 1] || 'I'} ${TIER_NAMES[g.tier - 1] || ''}`);
    }
    // bars
    const hullF = S.hull / S.hullMax, shF = S.shield / S.shieldMax, enF = S.energy / S.energyMax;
    this.setFill('shield', shF); this.setFill('hull', hullF); this.setFill('energy', enF); this.setFill('warp', S.warp); this.setFill('thr', S.thr);
    this.setText('shieldV', fmtInt(S.shield)); this.setText('hullV', fmtInt(S.hull)); this.setText('energyV', fmtInt(S.energy)); this.setText('warpV', Math.round(S.warp * 100) + '%');
    this.setClass('barHull', 'low', hullF < 0.3);
    // minimal layout (same data; its elements are display:none in the full layout)
    this.setFill('mshield', shF); this.setFill('mhull', hullF); this.setFill('menergy', enF);
    this.setText('mshieldV', fmtInt(S.shield)); this.setText('mhullV', fmtInt(S.hull)); this.setText('menergyV', fmtInt(S.energy)); this.setClass('mbarHull', 'low', hullF < 0.3);
    // flight
    const sp = fmtSpeed(S.speed); this.setText('speed', sp.v); this.setText('speedU', sp.u); this.setText('mspeed', sp.v); this.setText('mspeedU', sp.u);
    this.setText('thrV', Math.round(S.thr * 100) + '%');
    this.setClass('thrRow', 'boost', S.boost);
    if (isFinite(S.alt)) { const d = fmtDist(S.alt); this.setText('alt', `${d.v} ${d.u}`); this.setText('malt', `${d.v} ${d.u}`); } else { this.setText('alt', '—'); this.setText('malt', '—'); }
    if (isFinite(S.vs)) { const d = fmtSpeed(S.vs); this.setText('vs', `${S.vs < 0 ? '−' : '+'}${d.v} ${d.u}`); } else this.setText('vs', '—');
    this.setText('grav', isFinite(S.grav) ? S.grav.toFixed(2) + ' M/S²' : '—');
    const mode = MODE_NAME[S.mode] || String(S.mode).toUpperCase();
    this.setText('modeTag', mode); this.setText('chipMode', S.mode === 'atmo' ? 'ATMO' : mode);
    this.setText('modeChip', S.boost ? 'AFTERBURNER' : S.mode === 'warp' ? 'FOLDED SPACE' : '');
    this.setText('chipGear', S.gear ? 'GEAR DOWN' : 'GEAR UP');
    this.setCls('chipGear', S.gear ? 'amber' : ''); this.setCls('chipMode', 'on'); this.setCls('chipAssist', e.player?.ship?.assist === false ? '' : 'on');
    // warnings
    let w = null;
    if (!S.has) w = null;                                   // no player ship (menus / boot): no warnings
    else if (S.mode === 'dead') w = ['SIGNAL LOST', 'red'];
    else if (S.hull / S.hullMax < 0.25) w = ['HULL CRITICAL', 'red'];
    else if (S.heat > 0.25) w = ['ATMOSPHERIC ENTRY', 'amber'];
    else if (isFinite(S.alt) && S.alt < 400 && S.vs < -60 && S.mode !== 'landed') w = ['PULL UP', 'red'];
    else if (S.shieldMax > 1 && S.shield <= 0.5) w = ['SHIELDS DOWN', 'amber'];
    else if (S.mode === 'warp') w = ['WARP DRIVE ENGAGED', 'cyan'];
    else if (S.warp > 0.02 && S.warp < 0.999) w = [`WARP SPOOLING  ${Math.round(S.warp * 100)}%`, 'cyan'];
    else if (S.energy / S.energyMax < 0.12) w = ['LOW ENERGY', 'amber'];
    const wk = w ? w[0] + w[1] : '';
    const wEl = this.k.warn;
    if (w) {
      if (this.warnKey !== wk) { this.warnKey = wk; this.setText('warnT', w[0]); wEl.className = 'warn w-' + w[1]; }
      wEl.classList.toggle('off', w[1] === 'red' && ((t * 3) | 0) % 2 === 1);
    } else if (this.warnKey) { this.warnKey = ''; wEl.className = 'warn hidden'; }
  }
  /** objective tracker slot: engine.missions.current = [{ text, progress, goal, done? }] (max 3 shown) */
  tickMissions(t) {
    const cur = this.engine.missions?.current, list = Array.isArray(cur) ? cur.slice(0, 3) : [], panel = this.k.mis, host = this.k.misList;
    if (!list.length) { if (this.cache.misOn) { this.cache.misOn = false; panel.classList.add('hidden'); } return; }
    if (!this.cache.misOn) { this.cache.misOn = true; panel.classList.remove('hidden'); }
    this.mrows = this.mrows || [];
    while (this.mrows.length < list.length) {
      const el = document.createElement('div'); el.className = 'mr'; el.innerHTML = '<div class="mt"><span></span><b></b></div><div class="trk"><div class="fill"></div></div>';
      host.appendChild(el); this.mrows.push({ el, t: el.firstChild.firstChild, n: el.firstChild.lastChild, f: el.lastChild.firstChild, c: {} });
    }
    for (let i = 0; i < this.mrows.length; i++) {
      const r = this.mrows[i], m = list[i];
      if (!m) { if (!r.c.hid) { r.c.hid = true; r.el.style.display = 'none'; } continue; }
      if (r.c.hid) { r.c.hid = false; r.el.style.display = ''; }
      const goal = +m.goal > 0 ? +m.goal : 0, prog = +m.progress || 0, done = !!m.done || (goal > 0 && prog >= goal), txt = String(m.text ?? '');
      if (r.c.txt !== txt) { r.c.txt = txt; r.t.textContent = txt; }
      const n = goal ? `${done ? '✓ ' : ''}${Math.min(Math.round(prog), goal)}/${goal}` : (done ? '✓' : '');
      if (r.c.n !== n) { r.c.n = n; r.n.textContent = n; }
      const fr = goal ? Math.round(sat(prog / goal) * 200) / 200 : (done ? 1 : 0);
      if (r.c.fr !== fr) { r.c.fr = fr; r.f.style.transform = `scaleX(${fr})`; r.f.parentElement.style.display = goal ? '' : 'none'; }
      if (r.c.done !== done) { r.c.done = done; r.el.classList.toggle('done', done); if (done && r.c.seen) this.toast('Objective complete', { kind: 'good', sub: txt.toUpperCase() }); }
      r.c.seen = true;
    }
  }
  clearToasts() { for (const t of this.toasts) t.el.remove(); this.toasts.length = 0; }
  /** control hints card (shown for `dur` engine-seconds after the campaign starts; H toggles) */
  showHelp(on = true, dur = 14) { this.help = on ? { t0: this.engine.time, dur } : null; if (!on) this.k.help.classList.add('hidden'); }
  tickHelp(t) {
    const h = this.help, el = this.k.help; if (!h) return;
    const age = t - h.t0;
    if (age > h.dur || age < -1) { this.help = null; el.classList.add('hidden'); return; }
    el.classList.remove('hidden'); el.style.opacity = Math.min(sat(age / 0.6), sat((h.dur - age) / 1.2)).toFixed(2);
  }
  /** toasts live above menus; ticked at 20 Hz by the UI regardless of the HUD state */
  updateToasts(t) {
    for (let i = this.toasts.length - 1; i >= 0; i--) {
      const T = this.toasts[i], age = t - T.born;
      if (age > T.ttl || age < -1) { T.el.remove(); this.toasts.splice(i, 1); continue; }
      const a = Math.min(sat(age / 0.25), sat((T.ttl - age) / 0.5));
      T.el.style.opacity = a.toFixed(2); T.el.style.transform = `translateX(${((1 - sat(age / 0.25)) * -40).toFixed(1)}px)`;
    }
  }
  /** menus hide the HUD panels (canvas is cleared by the UI) */
  suspend(b) { this._susp = !!b; this._applyVis(); }

  // ------------------------------------------------------------------------------------------------------------------
  /** world position (univ) -> virtual screen px. Returns false when behind the camera (P still has direction in vx,vy). */
  project(pos) {
    const e = this.engine, cp = e.camPos;
    _v.set(pos.x - cp.x, pos.y - cp.y, pos.z - cp.z).applyQuaternion(_iq);
    const z = -_v.z; P.vx = _v.x; P.vy = _v.y; P.z = z;
    if (z <= 0.01) { P.front = false; return false; }
    P.x = this.W * 0.5 + (_v.x / (z * this._th * this._asp)) * this.W * 0.5;
    P.y = this.H * 0.5 - (_v.y / (z * this._th)) * this.H * 0.5;
    P.front = true; return true;
  }

  draw(t) {
    const c = this.ctx, e = this.engine, S = this.S, W = this.W, H = this.H;
    c.setTransform(this.dpr * this.s, 0, 0, this.dpr * this.s, 0, 0);
    c.clearRect(0, 0, W, H);
    if (!this.active) return;
    this._th = Math.tan((e.fov || 60) * Math.PI / 360); this._asp = W / H;
    _iq.copy(e.camQuat).invert();
    const sh = e.player?.ship, full = this.mode === 'full';
    // local horizon basis (up/north/east) at the ship
    this.basis(e, sh);
    if (full) { this.drawFrame(c, t); this.drawLadder(c, t, sh); this.drawCompass(c, t, sh); }
    this.drawTargets(c, t, sh);
    this.drawReticle(c, t, sh);
    if (full) this.drawRadar(c, t, sh);
  }

  basis(e, sh) {
    this._hasBody = false;
    const near = sh?.nearest, b = near?.body;
    if (b?.centerUniv && sh?.pos && near.dist < (b.radius || 1e6) * 40) {
      _up.copy(sh.pos).sub(b.centerUniv).normalize();
      _north.set(0, 1, 0); if (b.quat) _north.applyQuaternion(b.quat);
      _north.addScaledVector(_up, -_north.dot(_up)); if (_north.lengthSq() < 1e-6) _north.set(0, 0, -1);
      _north.normalize(); _east.crossVectors(_north, _up).normalize();
      this._hasBody = true;
    } else { _up.set(0, 1, 0); _north.set(0, 0, -1); _east.set(1, 0, 0); }
  }
  bearing(dir) { return ((Math.atan2(dir.dot(_east), dir.dot(_north)) * 180 / Math.PI) + 360) % 360; }

  // ---------------- cockpit frame: thin connector lines tying the panels to the compass / radar -----------------------
  drawFrame(c, t) {
    const W = this.W, H = this.H, cx = W / 2;
    const link = (x0, x1, y, dir) => {
      const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(dir > 0 ? 0 : 1, rgba(CYAN, 0.55)); g.addColorStop(dir > 0 ? 1 : 0, rgba(CYAN, 0.04));
      c.strokeStyle = g; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
      c.fillStyle = rgba(CYAN, 0.9); c.shadowColor = rgba(CYAN, 1); c.shadowBlur = 6; const s = 2.6, x = x0;
      c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s, y); c.lineTo(x, y + s); c.lineTo(x - s, y); c.closePath(); c.fill(); c.shadowBlur = 0;
      c.strokeStyle = rgba(CYAN, 0.3); c.beginPath(); for (let i = 1; i < 9; i++) { const xx = x0 + dir * i * 14; c.moveTo(xx, y - 2); c.lineTo(xx, y + 2); } c.stroke();
    };
    link(344, cx - 300, 36, 1); link(W - 350, cx + 300, 36, -1);
    link(380, cx - 190, H - 64, 1); link(W - 380, cx + 190, H - 64, -1);
  }

  // ---------------- compass tape -------------------------------------------------------------------------------------
  drawCompass(c, t, sh) {
    const W = this.W, cx = W / 2, y = 30, half = 250, ppd = 4.6;
    if (sh?.quat) _f.set(0, 0, -1).applyQuaternion(sh.quat); else _f.set(0, 0, -1).applyQuaternion(this.engine.camQuat);
    const hd = this.bearing(_f);
    c.save();
    // tape backing
    const g = c.createLinearGradient(cx - half, 0, cx + half, 0);
    g.addColorStop(0, 'rgba(2,10,20,0)'); g.addColorStop(0.5, 'rgba(2,10,20,.6)'); g.addColorStop(1, 'rgba(2,10,20,0)');
    c.fillStyle = g; c.fillRect(cx - half, y - 20, half * 2, 76);
    const g2 = c.createLinearGradient(cx - half, 0, cx + half, 0);
    g2.addColorStop(0, rgba(CYAN, 0)); g2.addColorStop(0.5, rgba(CYAN, 0.10)); g2.addColorStop(1, rgba(CYAN, 0));
    c.fillStyle = g2; c.fillRect(cx - half, y - 14, half * 2, 34);
    c.beginPath(); c.rect(cx - half, y - 20, half * 2, 70); c.clip();
    c.font = `600 11px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.lineWidth = 1;
    const a0 = Math.floor((hd - half / ppd) / 5) * 5;
    for (let a = a0; a <= hd + half / ppd + 5; a += 5) {
      const x = cx + (a - hd) * ppd, fade = 1 - Math.pow(Math.min(1, Math.abs(a - hd) / (half / ppd)), 2.2);
      const aa = ((a % 360) + 360) % 360, major = aa % 15 === 0, card = aa % 45 === 0;
      c.strokeStyle = rgba(card ? WHITE : CYAN, (card ? 1 : major ? 0.9 : 0.55) * fade); c.lineWidth = card ? 1.8 : major ? 1.4 : 1;
      c.beginPath(); c.moveTo(x, y + 4); c.lineTo(x, y + 4 + (card ? 12 : major ? 9 : 5)); c.stroke();
      if (aa % 30 === 0 || aa % 45 === 0) {
        let lab = aa % 90 === 0 ? 'NESW'[aa / 90] : aa % 45 === 0 ? ['NE', 'SE', 'SW', 'NW'][((aa - 45) / 90) | 0] : pad3(aa / 10 | 0).slice(1);
        c.fillStyle = rgba(aa % 90 === 0 ? WHITE : CYAN, (aa % 90 === 0 ? 1 : 0.75) * fade);
        c.font = aa % 90 === 0 ? `700 14px ${FONT}` : `600 10.5px ${FONT}`;
        c.fillText(lab, x, y - 1);
      }
    }
    c.restore();
    // bearing markers (target / nearest body)
    const S = this.S;
    const mk = (dir, col, kind) => {
      let d = ((this.bearing(dir) - hd + 540) % 360) - 180; d = clamp(d, -half / ppd + 2, half / ppd - 2);
      const x = cx + d * ppd; c.fillStyle = rgba(col, 0.95); c.strokeStyle = rgba(col, 0.95); c.lineWidth = 1.3;
      c.beginPath();
      if (kind === 0) { c.moveTo(x - 5, y + 26); c.lineTo(x + 5, y + 26); c.lineTo(x, y + 18); c.closePath(); c.fill(); }
      else { c.moveTo(x, y + 18); c.lineTo(x + 5, y + 23); c.lineTo(x, y + 28); c.lineTo(x - 5, y + 23); c.closePath(); c.stroke(); }
    };
    if (S.target?.pos && sh?.pos) { _w.copy(S.target.pos).sub(sh.pos).normalize(); mk(_w, RED, 0); }
    if (S.near?.body?.centerUniv && sh?.pos) { _w.copy(S.near.body.centerUniv).sub(sh.pos).normalize(); mk(_w, CYAN, 1); }
    // center caret + heading readout
    c.fillStyle = rgba(WHITE, 1); c.shadowColor = rgba(CYAN, 1); c.shadowBlur = 10;
    c.beginPath(); c.moveTo(cx - 6, y - 17); c.lineTo(cx + 6, y - 17); c.lineTo(cx, y - 7); c.closePath(); c.fill();
    c.shadowBlur = 0;
    c.fillStyle = rgba(WHITE, 1); c.font = `600 15px ${FONT}`; c.textAlign = 'center';
    c.fillText(pad3(Math.round(hd) % 360) + '°', cx, y + 46);
    c.strokeStyle = rgba(CYAN, 0.35); c.lineWidth = 1;
    c.beginPath(); c.moveTo(cx - half, y + 20); c.lineTo(cx - 40, y + 20); c.moveTo(cx + 40, y + 20); c.lineTo(cx + half, y + 20); c.stroke();
  }

  // ---------------- artificial horizon / pitch ladder ----------------------------------------------------------------
  drawLadder(c, t, sh) {
    if (!sh?.quat || !this._hasBody) return;
    const near = sh.nearest, alt = near.altitude;
    const a = sat((3e5 - alt) / 2e5); if (a < 0.02) return;
    _f.set(0, 0, -1).applyQuaternion(sh.quat); _r.set(1, 0, 0).applyQuaternion(sh.quat); _u.set(0, 1, 0).applyQuaternion(sh.quat);
    const pitch = Math.asin(clamp(_f.dot(_up), -1, 1)), roll = Math.atan2(_r.dot(_up), _u.dot(_up));
    const W = this.W, H = this.H, cx = W / 2, cy = H / 2, k = (H / 2) / this._th;
    c.save(); c.translate(cx, cy);
    c.beginPath(); c.arc(0, 0, 268, 0, TAU); c.clip();
    c.rotate(roll);
    c.font = `600 10.5px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let d = -60; d <= 60; d += 10) {
      const el = d * Math.PI / 180, y = -Math.tan(clamp(el - pitch, -1.45, 1.45)) * k; if (Math.abs(y) > 260) continue;
      // nothing is drawn inside r < 142 px of the screen centre (the reticle + its SHD/HUL read-outs own that disc): every ladder segment starts at x = +-142
      const hz = d === 0, w = hz ? 244 : 198, gap = 142, fa = a * (1 - Math.abs(y) / 340);
      c.beginPath();
      c.moveTo(-w, y); c.lineTo(-gap, y); c.moveTo(gap, y); c.lineTo(w, y);
      if (!hz) { const s = d > 0 ? 6 : -6; c.moveTo(-w, y); c.lineTo(-w, y + s); c.moveTo(w, y); c.lineTo(w, y + s); }
      c.strokeStyle = `rgba(0,10,22,${0.4 * fa})`; c.lineWidth = (hz ? 1.8 : 1.4) + 2.6; c.stroke();            // dark underlay for contrast over bright skies
      c.strokeStyle = rgba(hz ? WHITE : CYAN, (hz ? 0.95 : 0.8) * fa); c.lineWidth = hz ? 1.8 : 1.4; c.stroke();
      if (!hz) { c.fillStyle = rgba(WHITE, 0.9 * fa); c.shadowColor = 'rgba(0,8,16,.9)'; c.shadowBlur = 4; c.fillText(Math.abs(d), -w - 15, y); c.fillText(Math.abs(d), w + 15, y); c.shadowBlur = 0; }
    }
    c.restore();
  }

  // ---------------- reticle, flight-path marker, status arcs ---------------------------------------------------------
  drawReticle(c, t, sh) {
    const W = this.W, H = this.H, cx = W / 2, cy = H / 2, S = this.S;
    // lock progress comes from combat.lock (0..1, builds while the target is on the boresight); without it a target counts as locked
    const lk = this.engine.combat?.lock, lockT = !S.target ? 0 : lk == null ? 1 : lk >= 0.99 ? 1 : 0.35 + 0.1 * sat(lk);
    this.lockSmooth += (lockT - this.lockSmooth) * 0.25;
    const L = this.lockSmooth, acquiring = S.target && lk != null && lk < 0.99, col = L > 0.6 ? RED : acquiring ? AMB : CYAN;
    const shF = sat(S.shield / S.shieldMax), huF = sat(S.hull / S.hullMax), enF = sat(S.energy / S.energyMax);
    c.save(); c.translate(cx, cy);
    // status arcs: shield (left), hull (right), energy (bottom)
    const arc = (r, a0, a1, f, col2, ccw) => {
      c.lineWidth = 3.5; c.lineCap = 'butt'; c.setLineDash([3.2, 2.2]);
      c.strokeStyle = rgba(col2, 0.16); c.beginPath(); c.arc(0, 0, r, a0, a1, ccw); c.stroke();
      if (f > 0.001) { const s = (a1 - a0) * f; c.strokeStyle = rgba(col2, 0.95); c.shadowColor = rgba(col2, 1); c.shadowBlur = 7; c.beginPath(); c.arc(0, 0, r, a0, a0 + s, ccw); c.stroke(); c.shadowBlur = 0; }
      c.setLineDash([]);
    };
    const R = 88, d2r = Math.PI / 180;
    const dg = c.createRadialGradient(0, 0, 40, 0, 0, 118); dg.addColorStop(0, 'rgba(2,10,20,.0)'); dg.addColorStop(0.7, 'rgba(2,10,20,.17)'); dg.addColorStop(1, 'rgba(2,10,20,0)');
    c.fillStyle = dg; c.beginPath(); c.arc(0, 0, 120, 0, TAU); c.fill();
    arc(R, 134 * d2r, 226 * d2r, shF, CYAN, false);
    arc(R, 46 * d2r, -46 * d2r, huF, huF < 0.3 ? RED : AMB, true);
    // energy (bottom): track 62..118 deg, filled from the left end
    c.lineWidth = 3.5; c.setLineDash([3.2, 2.2]); c.strokeStyle = rgba(GRN, 0.16); c.beginPath(); c.arc(0, 0, R, 62 * d2r, 118 * d2r, false); c.stroke();
    if (enF > 0.001) { c.strokeStyle = rgba(GRN, 0.95); c.shadowColor = rgba(GRN, 1); c.shadowBlur = 7; c.beginPath(); c.arc(0, 0, R, 118 * d2r, 118 * d2r - (56 * d2r) * enF, true); c.stroke(); c.shadowBlur = 0; }
    c.setLineDash([]);
    // arc end ticks + labels
    c.font = `700 9.5px ${FONT}`; c.fillStyle = rgba(CYAN, 0.95); c.textAlign = 'right'; c.fillText('SHD', -R - 10, -2);
    c.font = `600 12px ${FONT}`; c.fillStyle = rgba(WHITE, 0.95); c.fillText(Math.round(S.shield), -R - 10, 12);
    c.font = `700 9.5px ${FONT}`; c.fillStyle = rgba(huF < 0.3 ? RED : AMB, 0.95); c.textAlign = 'left'; c.fillText('HUL', R + 10, -2);
    c.font = `600 12px ${FONT}`; c.fillStyle = rgba(WHITE, 0.95); c.fillText(Math.round(S.hull), R + 10, 12);
    // core reticle
    c.lineWidth = 1.6; c.strokeStyle = rgba(col, 0.95); c.shadowColor = rgba(col, 1); c.shadowBlur = 8;
    const rot = L > 0.6 ? t * 0.9 : 0;
    c.save(); c.rotate(rot);
    for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(0, 0, 25, i * Math.PI / 2 + 0.28, (i + 1) * Math.PI / 2 - 0.28); c.stroke(); }
    c.restore();
    c.beginPath(); c.moveTo(-40, 0); c.lineTo(-30, 0); c.moveTo(40, 0); c.lineTo(30, 0); c.moveTo(0, -40); c.lineTo(0, -30); c.moveTo(0, 40); c.lineTo(0, 30); c.stroke();
    c.fillStyle = rgba(col, 1); c.beginPath(); c.arc(0, 0, 1.9, 0, TAU); c.fill();
    c.shadowBlur = 0;
    if (L > 0.6) { c.fillStyle = rgba(RED, 0.95); c.font = `700 10px ${FONT}`; c.textAlign = 'center'; c.fillText('LOCK', 0, 56); }
    else if (acquiring) {
      c.strokeStyle = rgba(AMB, 0.95); c.lineWidth = 2.4; c.beginPath(); c.arc(0, 0, 32, -Math.PI / 2, -Math.PI / 2 + TAU * sat(lk), false); c.stroke();
      c.fillStyle = rgba(AMB, 0.95); c.font = `700 10px ${FONT}`; c.textAlign = 'center'; c.fillText('ACQUIRING', 0, 56);
    }
    // hit confirm (diagonal ticks: white = hull, cyan = shield)
    const hta = t - this.hit;
    if (hta >= 0 && hta < 0.18) { const a2 = 1 - hta / 0.18, cc = this.hitSh ? CYAN : WHITE; c.strokeStyle = rgba(cc, a2); c.lineWidth = 2; c.beginPath(); for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(sx * 9, sy * 9); c.lineTo(sx * 17, sy * 17); } c.stroke(); }
    // kill confirm (expanding red X) and incoming-damage ticks
    const ka = t - this.kill;
    if (ka >= 0 && ka < 0.5) { const p = ka / 0.5, r0 = 16 + p * 26, r1 = r0 + 15; c.strokeStyle = rgba(RED, 1 - p); c.lineWidth = 2.4; c.shadowColor = rgba(RED, 1); c.shadowBlur = 8; c.beginPath(); for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(sx * r0, sy * r0); c.lineTo(sx * r1, sy * r1); } c.stroke(); c.shadowBlur = 0; }
    const ha = t - this.hurt;
    if (ha >= 0 && ha < 0.35) { const a = 1 - ha / 0.35; c.strokeStyle = rgba(RED, a); c.lineWidth = 4; c.setLineDash([]); for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(0, 0, R + 14, i * Math.PI / 2 + 0.35, i * Math.PI / 2 + 1.2); c.stroke(); } }
    c.restore();
    // flight path marker
    if (sh?.vel && S.speed > 6) {
      _w.copy(sh.vel).normalize().multiplyScalar(1e6).add(this.engine.camPos);
      if (this.project(_w) && Math.abs(P.x - cx) < W * 0.48 && Math.abs(P.y - cy) < H * 0.46) {
        c.save(); c.translate(P.x, P.y); c.strokeStyle = rgba(GRN, 0.95); c.lineWidth = 1.6; c.shadowColor = rgba(GRN, 1); c.shadowBlur = 7;
        c.beginPath(); c.arc(0, 0, 8, 0, TAU); c.moveTo(-8, 0); c.lineTo(-19, 0); c.moveTo(8, 0); c.lineTo(19, 0); c.moveTo(0, -8); c.lineTo(0, -15); c.stroke(); c.restore();
      }
    }
  }

  // ---------------- target brackets, lead indicator, off-screen arrows ---------------------------------------------
  drawTargets(c, t, sh) {
    const e = this.engine, S = this.S, ents = e.combat?.entities; if (!ents || !sh?.pos) return;
    const W = this.W, H = this.H, cx = W / 2, cy = H / 2; let n = 0;
    c.font = `600 10.5px ${FONT}`;
    for (const en of ents) {
      if (en.dead || en.team === 'player' || n++ > 40) continue;
      const hostile = en.team === 'enemy', col = hostile ? RED : en.team === 'neutral' ? AMB : CYAN;
      const front = this.project(en.pos);
      const dist = Math.hypot(en.pos.x - sh.pos.x, en.pos.y - sh.pos.y, en.pos.z - sh.pos.z);
      const locked = en === S.target;
      if (!front) {
        if (locked) this.edgeArrow(c, col, dist, t);
        continue;
      }
      const onscreen = P.x > -20 && P.x < W + 20 && P.y > -20 && P.y < H + 20;
      if (!onscreen) { if (locked) this.edgeArrow(c, col, dist, t); continue; }
      const rpx = clamp(((en.radius || 10) / P.z) / this._th * (H / 2), 7, 90);
      if (locked) {
        const r = rpx + 8, L = Math.max(9, r * 0.38), pulse = 0.75 + 0.25 * Math.sin(t * 7);
        c.save(); c.translate(P.x, P.y); c.strokeStyle = rgba(col, pulse); c.lineWidth = 2; c.shadowColor = rgba(col, 1); c.shadowBlur = 9;
        c.beginPath();
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(sx * r, sy * (r - L)); c.lineTo(sx * r, sy * r); c.lineTo(sx * (r - L), sy * r); }
        c.stroke(); c.shadowBlur = 0;
        c.beginPath(); c.moveTo(0, -r - 5); c.lineTo(0, -r - 11); c.moveTo(0, r + 5); c.lineTo(0, r + 11); c.moveTo(-r - 5, 0); c.lineTo(-r - 11, 0); c.moveTo(r + 5, 0); c.lineTo(r + 11, 0); c.lineWidth = 1.2; c.stroke();
        // label + bars
        c.textAlign = 'left'; c.fillStyle = rgba(col, 1); c.font = `700 11.5px ${FONT}`;
        c.fillText((en.kind || 'CONTACT').toUpperCase(), r + 12, -r + 8);
        c.font = `600 10.5px ${FONT}`; c.fillStyle = rgba(WHITE, 0.9); c.fillText(distStr(dist), r + 12, -r + 22);
        const bar = (y, f, cc) => { c.fillStyle = rgba(cc, 0.18); c.fillRect(r + 12, y, 74, 4); c.fillStyle = rgba(cc, 0.95); c.fillRect(r + 12, y, 74 * sat(f), 4); };
        if (en.shieldMax > 0) bar(-r + 28, en.shield / en.shieldMax, CYAN);
        bar(-r + (en.shieldMax > 0 ? 36 : 28), en.hp / (en.hpMax || 1), hostile ? RED : AMB);
        c.restore();
        // lead indicator (assumes 1800 m/s bolts)
        if (en.vel && sh.vel) {
          const T = dist / (e.combat?.projectileSpeed || 1800);
          _w.copy(en.vel).sub(sh.vel).multiplyScalar(T).add(en.pos);
          if (this.project(_w)) {
            c.save(); c.strokeStyle = rgba(AMB, 0.95); c.lineWidth = 1.5; c.shadowColor = rgba(AMB, 1); c.shadowBlur = 7;
            c.beginPath(); c.arc(P.x, P.y, 7, 0, TAU); c.moveTo(P.x - 12, P.y); c.lineTo(P.x - 7, P.y); c.moveTo(P.x + 7, P.y); c.lineTo(P.x + 12, P.y); c.moveTo(P.x, P.y - 12); c.lineTo(P.x, P.y - 7); c.moveTo(P.x, P.y + 7); c.lineTo(P.x, P.y + 12); c.stroke(); c.restore();
          }
        }
      } else {
        const s = clamp(rpx * 0.45, 5, 9);
        c.save(); c.translate(P.x, P.y); c.strokeStyle = rgba(col, 0.9); c.lineWidth = 1.5; c.shadowColor = rgba(col, 1); c.shadowBlur = 5;
        c.beginPath(); c.moveTo(0, -s); c.lineTo(s, 0); c.lineTo(0, s); c.lineTo(-s, 0); c.closePath(); c.stroke(); c.shadowBlur = 0;
        // range text only on the closest contacts (dense formations stay readable)
        if (dist < 3500 && dist <= S.nearHostile * 1.25) { c.fillStyle = rgba(col, 0.85); c.textAlign = 'center'; c.fillText(distStr(dist), 0, s + 14); }
        c.restore();
      }
    }
  }
  edgeArrow(c, col, dist, t) {
    const W = this.W, H = this.H, a = Math.atan2(-P.vy, P.vx), rx = W * 0.5 - 70, ry = H * 0.5 - 70;
    const ex = W / 2 + Math.cos(a) * rx, ey = H / 2 + Math.sin(a) * ry;
    c.save(); c.translate(ex, ey); c.rotate(a); c.fillStyle = rgba(col, 0.55 + 0.4 * Math.sin(t * 8)); c.shadowColor = rgba(col, 1); c.shadowBlur = 10;
    c.beginPath(); c.moveTo(14, 0); c.lineTo(-8, -10); c.lineTo(-3, 0); c.lineTo(-8, 10); c.closePath(); c.fill(); c.restore();
    c.fillStyle = rgba(col, 0.9); c.font = `600 10.5px ${FONT}`; c.textAlign = 'center'; c.fillText(distStr(dist), ex - Math.cos(a) * 34, ey - Math.sin(a) * 26 + 4);
  }

  // ---------------- 3D holographic radar ----------------------------------------------------------------------------
  drawRadar(c, t, sh) {
    const W = this.W, H = this.H, S = this.S, cx = W / 2, cy = H - 88, rx = 116, ry = 43, hs = 50;   // bottom edge of the screen: stays clear of the centre / chase-cam ship
    // platform glow
    c.save(); c.translate(cx, cy); c.scale(1, ry / rx);
    const g0 = c.createRadialGradient(0, 0, 0, 0, 0, rx + 26);
    g0.addColorStop(0, 'rgba(2,12,24,.62)'); g0.addColorStop(0.8, 'rgba(2,12,24,.55)'); g0.addColorStop(1, 'rgba(2,12,24,0)');
    c.fillStyle = g0; c.beginPath(); c.arc(0, 0, rx + 26, 0, TAU); c.fill();
    const g = c.createRadialGradient(0, 0, 6, 0, 0, rx + 10);
    g.addColorStop(0, rgba(CYAN, 0.22)); g.addColorStop(0.7, rgba(CYAN, 0.08)); g.addColorStop(1, rgba(CYAN, 0.0));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx + 10, 0, TAU); c.fill();
    // forward wedge
    c.fillStyle = rgba(CYAN, 0.09); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, rx, -Math.PI / 2 - 0.75, -Math.PI / 2 + 0.75); c.closePath(); c.fill();
    // sweep
    for (let i = 0; i < 14; i++) {
      const a = t * 1.5 - i * 0.07; c.fillStyle = rgba(CYAN, 0.22 * (1 - i / 14) * (1 - i / 14));
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, rx, a - 0.075, a); c.closePath(); c.fill();
    }
    // rings
    c.lineWidth = 1.2 * (rx / ry) * 0.5;
    for (let i = 1; i <= 3; i++) { c.strokeStyle = rgba(CYAN, i === 3 ? 0.8 : 0.3); c.lineWidth = i === 3 ? 2.2 : 1.1; c.beginPath(); c.arc(0, 0, rx * i / 3, 0, TAU); c.stroke(); }
    c.strokeStyle = rgba(CYAN, 0.2); c.lineWidth = 1;
    c.beginPath(); for (let a = 0; a < 4; a++) { c.moveTo(0, 0); c.lineTo(Math.cos(a * Math.PI / 2) * rx, Math.sin(a * Math.PI / 2) * rx); } c.stroke();
    c.strokeStyle = rgba(CYAN, 0.55); c.lineWidth = 1.3; c.beginPath();
    for (let a = 0; a < 72; a++) { const an = a * Math.PI / 36, l = a % 6 === 0 ? 9 : 4; c.moveTo(Math.cos(an) * rx, Math.sin(an) * rx); c.lineTo(Math.cos(an) * (rx - l), Math.sin(an) * (rx - l)); }
    c.stroke();
    c.restore();
    // contacts
    const ents = this.engine.combat?.entities;
    if (ents && sh?.pos) {
      _sq.copy(sh.quat || _iq).invert(); let n = 0;
      for (const en of ents) {
        if (en.dead || en.team === 'player' || n++ > 60) continue;
        _v.copy(en.pos).sub(sh.pos).applyQuaternion(_sq);
        let x = _v.x / S.range, z = _v.z / S.range, y = _v.y / S.range;
        const d2 = Math.hypot(x, z), out = d2 > 1; if (out) { x /= d2; z /= d2; y /= d2 * 1.5; }
        y = clamp(y, -1, 1);
        const sx = cx + x * rx, sy = cy + z * ry, ty = sy - y * hs;
        const hostile = en.team === 'enemy', col = hostile ? RED : en.team === 'neutral' ? AMB : CYAN, locked = en === S.target;
        c.strokeStyle = rgba(col, out ? 0.25 : 0.55); c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx, ty); c.stroke();
        c.fillStyle = rgba(col, out ? 0.4 : 0.95); c.shadowColor = rgba(col, 1); c.shadowBlur = out ? 0 : 6;
        const s = locked ? 4.2 : 3;
        c.beginPath(); c.moveTo(sx, ty - s); c.lineTo(sx + s, ty); c.lineTo(sx, ty + s); c.lineTo(sx - s, ty); c.closePath(); c.fill(); c.shadowBlur = 0;
        if (locked) { c.strokeStyle = rgba(col, 0.9); c.lineWidth = 1; c.strokeRect(sx - 7, ty - 7, 14, 14); }
        c.fillStyle = rgba(col, 0.55); c.fillRect(sx - 2, sy - 0.5, 4, 1);
      }
    }
    // own ship
    c.fillStyle = rgba(WHITE, 1); c.shadowColor = rgba(CYAN, 1); c.shadowBlur = 8;
    c.beginPath(); c.moveTo(cx, cy - 9); c.lineTo(cx + 6, cy + 5); c.lineTo(cx, cy + 2); c.lineTo(cx - 6, cy + 5); c.closePath(); c.fill(); c.shadowBlur = 0;
    // caption
    c.font = `700 10.5px ${FONT}`; c.textAlign = 'center'; c.fillStyle = rgba(WHITE, 0.95); c.shadowColor = 'rgba(0,0,0,.9)'; c.shadowBlur = 4;
    c.fillText(`SCAN  ·  ${distStr(S.range)}`, cx, cy + ry + 23); c.shadowBlur = 0;
    c.strokeStyle = rgba(CYAN, 0.35); c.lineWidth = 1; c.beginPath(); c.moveTo(cx - rx - 14, cy + ry + 18); c.lineTo(cx - 70, cy + ry + 18); c.moveTo(cx + 70, cy + ry + 18); c.lineTo(cx + rx + 14, cy + ry + 18); c.stroke();
  }
}
