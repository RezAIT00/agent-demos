// ASCENDANT - WP-H  Game state / progression.   engine.game = GameState  (CONTRACT 4.8)
// 5 ship tiers (frame) x 8 systems x 5 levels. Level cap per system = min(5, tier + 1)  -> the ship frame gates the tech.
import { DEFAULT_SETTINGS, installSettings, parseSetting } from './settings.js';

export const TIER_NAMES = ['Scout', 'Interceptor', 'Corvette', 'Vanguard', 'Ascendant'];
export const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
export const RES_KEYS = ['ore', 'crystal', 'salvage', 'data'];
export const RES_NAMES = { credits: 'Credits', ore: 'Ore', crystal: 'Crystal', salvage: 'Salvage', data: 'Data' };
const SAVE_KEY = 'ascendant.save.v1';
const SET_KEY = 'ascendant.settings.v1';
const ALIAS = { credit: 'credits', cr: 'credits', money: 'credits', metal: 'ore', scrap: 'salvage', crystals: 'crystal', intel: 'data' };

// ship-frame bonus on top of the upgrades. NOTE: player.js already applies its own tierScale (1..1.38) to speed/hull/shield, so speed gets no
// tier factor here and hull/shield stay moderate (no double counting).
const TIER_MUL = {
  hull: [1, 1.25, 1.55, 1.9, 2.4], shield: [1, 1.25, 1.55, 1.9, 2.4], speed: [1, 1, 1, 1, 1],
  damage: [1, 1.1, 1.25, 1.45, 1.7], energy: [1, 1.15, 1.3, 1.5, 1.75], scanRange: [1, 1.1, 1.25, 1.45, 1.7],
};
const r10 = (x) => Math.round(x / 10) * 10;
/** cost builder: credits = base * grow^level ; resources = a + b*level */
const mk = (base, grow, res) => (l) => {
  const o = { credits: r10(base * Math.pow(grow, l)) };
  if (res) { const r = {}; for (const k in res) r[k] = Math.round(res[k][0] + res[k][1] * l); o.resources = r; }
  return o;
};
const pc = (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`;

/** UPGRADES: cost(level)->price of the NEXT level (level = current level, 0-based). apply(stats, level) accumulates additive deltas into `stats`. */
export const UPGRADES = [
  { id: 'hull', cat: 'defense', icon: 'hull', name: 'Hull Plating', maxLevel: 5, desc: 'Layered ablative armour lattice. Raises maximum hull integrity.',
    names: ['Ceramic Weave', 'Nano-Lattice', 'Adaptive Plate', 'Graphene Mesh', 'Singularity Weave'],
    cost: mk(300, 2.1, { ore: [6, 8] }), fmt: (l) => pc(0.3 * l) + ' HULL', apply: (m, l) => { m.hull += 0.3 * l; } },
  { id: 'shield', cat: 'defense', icon: 'shield', name: 'Shield Matrix', maxLevel: 5, desc: 'Hex-lattice deflector emitters. More capacity, faster recharge.',
    names: ['Basic Emitter', 'Phase Lattice', 'Resonant Array', 'Tessellated Field', 'Event Horizon'],
    cost: mk(340, 2.1, { crystal: [4, 6] }), fmt: (l) => pc(0.32 * l) + ' SHIELD', apply: (m, l) => { m.shield += 0.32 * l; m.shieldRegen += 0.2 * l; } },
  { id: 'engines', cat: 'flight', icon: 'engines', name: 'Plasma Drive', maxLevel: 5, desc: 'Magnetised plasma thrusters. Higher top speed, boost and agility.',
    names: ['Ion Boosters', 'Arc Thrusters', 'Fusion Torches', 'Antimatter Cells', 'Gravity Sail'],
    cost: mk(360, 2.1, { ore: [4, 5], salvage: [3, 4] }), fmt: (l) => pc(0.1 * l) + ' SPEED', apply: (m, l) => { m.speed += 0.1 * l; m.boost += 0.14 * l; m.turn += 0.05 * l; } },
  { id: 'weapons', cat: 'combat', icon: 'weapons', name: 'Pulse Cannons', maxLevel: 5, desc: 'Plasma pulse cannons and missile racks. More damage and fire rate.',
    names: ['Pulse Cannons', 'Twin Lances', 'Plasma Repeaters', 'Photon Lances', 'Nova Projectors'],
    cost: mk(380, 2.1, { ore: [4, 5], crystal: [3, 4] }), fmt: (l) => pc(0.22 * l) + ' DAMAGE', apply: (m, l) => { m.damage += 0.22 * l; m.fireRate += 0.06 * l; } },
  { id: 'warp', cat: 'navigation', icon: 'warp', name: 'Warp Core', maxLevel: 5, desc: 'Folded-space drive. Extends the jump range on the galaxy map.',
    names: ['Alcubierre Mk1', 'Tachyon Coil', 'Singularity Loop', 'Fold Resonator', 'Tesseract Core'],
    cost: mk(420, 2.15, { data: [4, 5], crystal: [2, 3] }), fmt: (l) => pc(0.4 * l) + ' JUMP RANGE', apply: (m, l) => { m.warpRange += 0.4 * l; } },
  { id: 'scanner', cat: 'navigation', icon: 'scanner', name: 'Sensor Array', maxLevel: 5, desc: 'Deep-field scanners. Larger radar range and target tracking.',
    names: ['Passive Array', 'Phased Radar', 'Lidar Swarm', 'Quantum Imager', 'Omniscient Eye'],
    cost: mk(260, 2.0, { data: [3, 4] }), fmt: (l) => pc(0.45 * l) + ' SCAN RANGE', apply: (m, l) => { m.scanRange += 0.45 * l; } },
  { id: 'cargo', cat: 'utility', icon: 'cargo', name: 'Cargo Holds', maxLevel: 5, desc: 'Expanded holds and tractor collectors. More loot capacity and magnet range.',
    names: ['Cargo Pods', 'Tractor Grid', 'Compression Bay', 'Void Pockets', 'Pocket Dimension'],
    cost: mk(240, 2.0, { salvage: [4, 5] }), fmt: (l) => pc(0.5 * l) + ' CARGO', apply: (m, l) => { m.cargo += 0.5 * l; m.magnet += 0.35 * l; } },
  { id: 'reactor', cat: 'utility', icon: 'reactor', name: 'Fusion Reactor', maxLevel: 5, desc: 'Core power plant. Bigger energy reserve and faster regeneration.',
    names: ['Tokamak Cell', 'Stellarator', 'Antiproton Ring', 'Zero-Point Tap', 'Dyson Seed'],
    cost: mk(320, 2.1, { crystal: [3, 4], salvage: [2, 3] }), fmt: (l) => pc(0.22 * l) + ' ENERGY', apply: (m, l) => { m.energy += 0.22 * l; m.energyRegen += 0.18 * l; } },
  { id: 'frame', cat: 'frame', icon: 'frame', name: 'Ship Frame', maxLevel: 4, desc: 'Advance to the next hull class: larger, tougher, and unlocks higher system levels.',
    names: ['Interceptor', 'Corvette', 'Vanguard', 'Ascendant'],
    cost: (l) => ({ credits: [2500, 9000, 26000, 70000][l] || 1e9, resources: { ore: [12, 30, 60, 100][l], crystal: [8, 22, 48, 90][l], salvage: [8, 20, 40, 70][l], data: [4, 10, 22, 40][l] } }),     // data was the limiter at tiers 2/4/5 (G's balance sim, g3_findings.md)
    fmt: (l) => 'TIER ' + ROMAN[l], apply: () => {} },
];
const BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

// settings schema + live appliers live in ./settings.js (WP-H3): hud 'full' | 'minimal' | 'off', quality, resScale, fov, fx, volumes, mouse, camera, shake, tips ...
export { SETTING_DEFS, SETTING_TABS, SETTING_BY_KEY, parseSetting, segValue, sliderValue } from './settings.js';

export class GameState {
  constructor(engine) {
    this.engine = engine;
    this.UPGRADES = UPGRADES;
    this.TIER_NAMES = TIER_NAMES;
    this.started = false;
    // automation / capture runs (?fresh=1, ?frames=, ?scenario=, ?autostart=1, ?capture) never read or write saves -> reproducible title + state
    this.noSave = false;
    try { const q = new URLSearchParams(location.search); this.noSave = q.get('fresh') === '1' || q.has('frames') || q.has('scenario') || q.get('autostart') === '1' || q.has('capture'); } catch (e) { /* no location */ }
    this.warpBaseLy = 14;     // set by the galaxy map from local star density
    this._v = 0; this._mods = null; this._modsV = -1;
    this.settings = { ...DEFAULT_SETTINGS };
    this.reset();
    this.loadSettings();
  }
  reset() {
    this.credits = 0; this.resources = { ore: 0, crystal: 0, salvage: 0, data: 0 };
    this.tier = 1; this.upgrades = {}; this.visited = new Set(); this.kills = 0; this._v++;
  }
  // ---- queries -----------------------------------------------------------------------------------------------------
  def(id) { return BY_ID[id]; }
  level(id) { return id === 'frame' ? this.tier - 1 : (this.upgrades[id] | 0); }
  levelCap() { return Math.min(5, this.tier + 1); }
  totalLevels() { let n = 0; for (const u of UPGRADES) if (u.id !== 'frame') n += this.level(u.id); return n; }
  /** cost of the next level (null at max) */
  nextCost(id) { const u = BY_ID[id]; return u && this.level(id) < u.maxLevel ? u.cost(this.level(id)) : null; }
  /** '' if the next level may be bought (wallet ignored), else a short reason */
  lockReason(id) {
    const u = BY_ID[id]; if (!u) return 'UNKNOWN';
    const l = this.level(id);
    if (l >= u.maxLevel) return 'MAX LEVEL';
    if (id === 'frame') { const need = (l + 1) * 3; return this.totalLevels() >= need ? '' : `NEEDS ${need} SYSTEM LEVELS`; }
    if (l >= this.levelCap()) return 'NEEDS FRAME TIER ' + ROMAN[Math.min(4, l)];
    return '';
  }
  affordable(cost) {
    if (!cost) return false;
    if (this.credits < cost.credits) return false;
    if (cost.resources) for (const k in cost.resources) if ((this.resources[k] | 0) < cost.resources[k]) return false;
    return true;
  }
  canAfford(id) { return !this.lockReason(id) && this.affordable(this.nextCost(id)); }
  buy(id) {
    if (!this.canAfford(id)) { this.engine.audio?.play?.('deny'); return false; }
    const c = this.nextCost(id);
    this.credits -= c.credits;
    if (c.resources) for (const k in c.resources) this.resources[k] -= c.resources[k];
    if (id === 'frame') { this.tier = Math.min(5, this.tier + 1); } else this.upgrades[id] = this.level(id) + 1;
    this._v++;
    const level = this.level(id);
    if (id === 'frame') { try { this.engine.player?.setTier?.(this.tier); } catch (e) { /* player may not support it yet */ } }
    this.engine.emit('upgrade:purchased', { id, level, tier: this.tier });
    this.engine.audio?.play?.('upgrade');
    this.save();
    return true;
  }
  /** aggregated multipliers consumed by player/combat/ui (1.0 = baseline) */
  mods() {
    if (this._mods && this._modsV === this._v) return this._mods;
    const m = { tier: this.tier, hull: 1, shield: 1, shieldRegen: 1, speed: 1, boost: 1, turn: 1, damage: 1, fireRate: 1, warpRange: 1, scanRange: 1, cargo: 1, magnet: 1, energy: 1, energyRegen: 1 };
    for (const u of UPGRADES) { const l = this.level(u.id); if (l > 0 && u.id !== 'frame') u.apply(m, l); }
    const t = this.tier - 1;
    for (const k in TIER_MUL) m[k] *= TIER_MUL[k][t];
    m.shieldRegen *= TIER_MUL.shield[t]; m.energyRegen *= TIER_MUL.energy[t];
    this._modsV = this._v;
    return (this._mods = m);
  }
  warpRangeLy() { return this.warpBaseLy * this.mods().warpRange; }
  // ---- economy -----------------------------------------------------------------------------------------------------
  add(kind, amount = 1) {
    kind = ALIAS[kind] || kind;
    amount = +amount || 0;
    if (kind === 'credits') this.credits += Math.round(amount);
    else if (kind in this.resources) this.resources[kind] += Math.round(amount);
    else return false;
    return true;      // wallet changes do not invalidate mods() (only tier / upgrades do)
  }
  markVisited(id) { if (id != null && !this.visited.has(id)) { this.visited.add(id); return true; } return false; }
  /** dev/showcase helper */
  grant(o = {}) { for (const k in o) this.add(k, o[k]); }
  // ---- persistence ---------------------------------------------------------------------------------------------------
  hasSave() { if (this.noSave) return false; try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
  /** persists progress. Refuses before the campaign has started (title screen) so a boot-time event can never clobber a real save. */
  save(force) {
    if ((!this.started && !force) || this.noSave) return false;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, credits: this.credits, resources: this.resources, tier: this.tier, upgrades: this.upgrades, visited: [...this.visited], kills: this.kills }));
      return true;
    } catch (e) { return false; }
  }
  load() {
    if (this.noSave) return false;
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (!s) return false;
      this.credits = s.credits | 0; this.resources = { ore: 0, crystal: 0, salvage: 0, data: 0, ...(s.resources || {}) };
      this.tier = Math.min(5, Math.max(1, s.tier | 0 || 1)); this.upgrades = s.upgrades || {}; this.visited = new Set(s.visited || []); this.kills = s.kills | 0;
      this._v++;
      try { this.engine.player?.setTier?.(this.tier); } catch (e) { /* ignore */ }
      return true;
    } catch (e) { return false; }
  }
  loadSettings() {
    if (this.noSave) return;
    try {
      const s = JSON.parse(localStorage.getItem(SET_KEY) || 'null');
      if (s) {
        if (typeof s.hud === 'boolean') s.hud = s.hud ? 'full' : 'off';                 // v1 saved HUD on/off as a boolean
        if (s.hud !== 'full' && s.hud !== 'minimal' && s.hud !== 'off') s.hud = 'full';
        Object.assign(this.settings, s);
      }
    } catch (e) { /* ignore */ }
  }
  /** change one setting: store, persist, apply live (engine.settingsApi) and announce ('settings:changed'). `value` may be the raw UI value. */
  setSetting(key, value, raw = true) {
    const v = raw ? parseSetting(key, value) : value;
    this.settings[key] = v; this.saveSettings();
    try { this.engine.settingsApi && this.engine.settingsApi.apply(key); } catch (e) { /* a bad applier must never break the menu */ }
    this.engine.emit('settings:changed', { key, value: v });
    return v;
  }
  saveSettings() { if (this.noSave) return; try { localStorage.setItem(SET_KEY, JSON.stringify(this.settings)); } catch (e) { /* ignore */ } }
  deleteSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } }
}

export function installGame(engine) {
  if (engine.game) return engine.game;
  const g = new GameState(engine);
  engine.game = g;
  engine.on('loot', (e) => { if (e) g.add(e.kind, e.amount ?? 1); });
  engine.on('enemy:destroyed', () => { g.kills++; });
  const visit = (e) => { const id = e && (e.systemId ?? e.id); if (id != null && g.markVisited(id) && g.started) g.save(); };
  engine.on('system:entered', visit);
  engine.on('warp:arrived', visit);
  engine.on('landed', () => { if (g.started) g.save(); });
  if (typeof window !== 'undefined') window.addEventListener('beforeunload', () => { if (g.started) g.save(); });
  installSettings(engine);
  return g;
}
