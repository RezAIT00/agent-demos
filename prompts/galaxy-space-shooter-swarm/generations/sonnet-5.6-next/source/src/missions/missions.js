// WP-G2 missions: engine.missions = { current:[{text,progress,goal,done,...}], scanner, miner, ... }. Three rotating objectives per system
// (kill / scan / mine / land / collect) with danger-scaled goals and rewards.  Deterministic: seeded by the system seed + rotation index, dt only.
// Events out: 'mission:progress' {mission,progress,goal}, 'mission:complete' {mission,reward}, plus the scanner's 'discovery' and the miner's 'mining:fracture'.
// Rewards are paid through 'loot' {kind,amount,source:'mission'} (WP-H GameState credits them).  Events in: enemy:destroyed, discovery, loot, landed, system:entered.
import { Rng, hash32 } from '../core/rng.js';
import { Scanner } from './scanner.js';
import { Miner } from './mining.js';

const TYPES = ['kill', 'scan', 'mine', 'land', 'collect'];
const REPLACE_DELAY = 5;

export class Missions {
  constructor(engine, opts = {}) {
    this.engine = engine; this.order = 56;                              // after D2's belt (54) so fractured rocks can be hidden before the belt syncs
    this.current = []; this.time = 0; this.sysId = undefined; this.rot = 0; this.dangerOverride = opts.danger ?? null; this.tune = { reward: 2.25, scan: 1.5, mine: 1, ...(opts.tune || {}) }; this.completed = 0; this.suppressSecondary = false;
    this.scanner = new Scanner(this); this.miner = new Miner(this);
    const on = (n, f) => engine.on(n, f);
    this._offs = [
      on('enemy:destroyed', () => this.bump('kill', 1)),
      on('discovery', () => this.bump('scan', 1)),
      on('loot', (e) => { if (!e || e.source === 'mission' || e.source === 'discovery') return; if (e.kind === 'ore') this.bump('mine', e.amount ?? 1); else if (e.kind === 'credits') this.bump('collect', e.amount ?? 1); }),
      on('landed', () => this.bump('land', 1)),
      on('system:entered', () => this.regenerate()),
    ];
  }
  // ---- helpers ----------------------------------------------------------------------------------------------------------------------------
  act(name) { const i = this.engine.input; return i ? (i.get ? i.get(name) : i.actions && i.actions[name]) || 0 : 0; }
  /** false on the title screen / while paused or in a menu (integrated game only; dev scenes without window.__game are always "playing") */
  playing() { const g = typeof window !== 'undefined' ? window.__game : null; return !g || (g.state === 'play' && !g.paused && !g.menu); }
  sysDesc() { const w = this.engine.world; return (w && w.system && w.system.desc) || null; }
  danger() { const d = this.sysDesc(); return this.dangerOverride ?? (d && d.danger != null ? d.danger : 0.3); }
  seed() { const d = this.sysDesc(); return d ? (d.seed ?? d.id ?? 1) : 1; }
  _ctx() {
    const w = this.engine.world, bodies = (w && w.bodies) || [];
    return { rocky: bodies.filter((b) => b.kind === 'planet' && b.desc && b.desc.type !== 'gas').length, belts: ((w && w.belts) || []).length, scannable: this.scanner.remaining() };
  }
  _available(t, c) { return t === 'scan' ? c.scannable > 0 : t === 'mine' ? c.belts > 0 : t === 'land' ? c.rocky > 0 : true; }

  /** build one objective for a slot (types are unique among active objectives) */
  _make(slot) {
    const rng = new Rng(hash32(this.seed(), 'objective', this.rot++, slot)), c = this._ctx(), dg = this.danger(), mul = 1 + 1.6 * dg;
    const used = new Set(this.current.filter(Boolean).map((o) => o.type));
    const pool = TYPES.filter((t) => !used.has(t) && this._available(t, c)), type = pool.length ? pool[rng.int(0, pool.length - 1)] : 'kill';
    let goal = 1, text = '', credits = 0, res = null;
    if (type === 'kill') { goal = 3 + Math.round(dg * 8) + rng.int(0, 2); text = `Destroy ${goal} hostiles`; credits = 11 * goal * mul; res = ['salvage', Math.max(1, Math.floor(goal / 3))]; }
    else if (type === 'scan') { goal = Math.max(1, Math.min(c.scannable, 1 + Math.round(dg * 2) + rng.int(0, 1))); text = goal > 1 ? `Scan ${goal} new bodies` : 'Scan a new body'; credits = 70 * goal * mul; res = ['data', goal]; }
    else if (type === 'mine') { goal = 6 + Math.round(dg * 10) + rng.int(0, 4); text = `Mine ${goal} ore from asteroids`; credits = 13 * goal * mul; res = ['crystal', 1 + Math.floor(goal / 10)]; }
    else if (type === 'land') { text = 'Land on a planet'; credits = 160 * mul; res = ['data', 2]; }
    else { goal = Math.round((80 + dg * 220) / 10) * 10; text = `Collect ${goal} credits`; credits = goal * 0.35 * mul; res = null; }
    return { id: `${this.sysId}:${this.rot}:${slot}`, type, text, progress: 0, goal, done: false, doneAt: 0, slot, reward: { credits: Math.round(credits * this.tune.reward), kind: res && res[0], amount: res ? Math.max(1, Math.round(res[1] * this.tune.reward)) : 0 } };
  }
  regenerate() {
    const d = this.sysDesc(); this.sysId = d ? d.id : 'none'; this.rot = 0; this.current = [];
    for (let i = 0; i < 3; i++) this.current.push(this._make(i));
    this.engine.emit('mission:new', { missions: this.current });
  }
  bump(type, n) {
    for (const o of this.current) {
      if (o.type !== type || o.done) continue;
      o.progress = Math.min(o.goal, o.progress + n);
      this.engine.emit('mission:progress', { mission: o, progress: o.progress, goal: o.goal });
      if (o.progress >= o.goal) this._complete(o);
    }
  }
  _complete(o) {
    const e = this.engine, r = o.reward; o.done = true; o.doneAt = this.time; this.completed++;
    if (r.credits > 0) e.emit('loot', { kind: 'credits', amount: r.credits, source: 'mission' });
    if (r.kind && r.amount > 0) e.emit('loot', { kind: r.kind, amount: r.amount, source: 'mission' });
    e.emit('mission:complete', { mission: o, reward: r });
    const ui = e.ui; if (ui && ui.toast) { try { ui.toast(`+${r.credits} CR${r.kind ? `  +${r.amount} ${r.kind.toUpperCase()}` : ''}`, { kind: 'good', sub: 'MISSION REWARD' }); } catch (_) { /* optional */ } }
  }

  // ---- system hooks -----------------------------------------------------------------------------------------------------------------------
  update(dt) {
    if (!(dt > 0)) return;
    this.time += dt;
    const d = this.sysDesc(), id = d ? d.id : 'none';
    if (id !== this.sysId) this.regenerate();
    for (let i = 0; i < this.current.length; i++) {                      // rotate: a finished objective is replaced after a short delay
      const o = this.current[i];
      if (o.done && this.time - o.doneAt > REPLACE_DELAY) { this.current[i] = this._make(i); this.engine.emit('mission:new', { missions: this.current }); }
    }
    this.scanner.update(dt); this.miner.update(dt);
    this.suppressSecondary = this.miner.canMine;                          // combat: no missiles while the mining laser is on a rock
  }
  dispose() { for (const f of this._offs) f && f(); this.scanner.dispose(); }
}
