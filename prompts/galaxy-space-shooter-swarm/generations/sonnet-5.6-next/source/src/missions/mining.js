// WP-G2 mining: aim at an asteroid (D2 belt.nearby) and hold fire2 -> mining laser; the rock heats, fractures, drops ore (+ crystal) pickups through
// the combat pickup system (magnet + 'loot' events).  Fractured rocks are hidden by zeroing belt.rad[] after the belt's own update (order 54).
import * as THREE from 'three';
import { Rng, hash32 } from '../core/rng.js';
import { T } from '../combat/fx.js';

const V3 = THREE.Vector3, MINE_RANGE = 900, RATE = 45, ENERGY = 14;
const _a = new V3(), _b = new V3(), _c = new V3(), _hit = new V3(), _mz = new V3(), _n = new V3();

export class Miner {
  constructor(m) {
    this.m = m; this.engine = m.engine; this.canMine = false; this.active = false; this.found = null; this.prog = 0;
    this.rocks = new Map(); this.mined = new WeakMap(); this._t = 0; this._sparkT = 0; this.stats = { fractured: 0, ore: 0 };
    this._hooked = false;
  }
  /** the rock the player is aiming at (aim cone = angular radius + ~2.6 deg), nearest first */
  _find(P) {
    const w = this.engine.world; let best = null, bs = 1e18;
    _a.set(0, 0, -1).applyQuaternion(P.quat);
    for (const bt of (w && w.belts) || []) {
      const belt = bt.parts && bt.parts.belt; if (!belt || !belt.nearby) continue;
      const set = this.mined.get(belt);
      for (const r of belt.nearby(P.pos, MINE_RANGE)) {
        if (r.radius <= 0 || (set && set.has(r.id))) continue;
        _b.copy(r.pos).sub(P.pos); const d = _b.length(), surf = d - r.radius;
        if (d < 1 || surf > MINE_RANGE || surf < 3) continue;
        const ang = Math.acos(Math.max(-1, Math.min(1, _b.dot(_a) / d))), ar = Math.asin(Math.min(1, r.radius / d));
        if (ang < ar + 0.045 && surf < bs) { bs = surf; best = { rock: r, belt }; }
      }
    }
    return best;
  }
  _hideMined() {
    const w = this.engine.world; if (!w || !w.belts) return;
    for (const bt of w.belts) {
      const belt = bt.parts && bt.parts.belt, set = belt && this.mined.get(belt);
      if (!set || !set.size || !belt.ids || !belt.rad) continue;
      for (let i = 0; i < belt.n; i++) if (set.has(belt.ids[i])) belt.rad[i] = 0;
    }
  }
  update(dt) {
    const eng = this.engine, P = eng.player && eng.player.ship, st = eng.player && eng.player.stats;
    this._hideMined();
    if (!this._hooked) { const hc = eng.combat; if (hc && hc.spriteHooks) { hc.spriteHooks.push((fx) => this.draw(fx)); this._hooked = true; } }   // lazy: install order does not matter
    if (!P || P.mode === 'dead' || P.mode === 'warp' || P.mode === 'landed' || !this.m.playing()) { this.canMine = this.active = false; this.found = null; return; }
    this._t -= dt;
    if (this._t <= 0) {                                                  // re-aim at 10 Hz; no mining while hostiles are close (fire2 stays missiles)
      this._t = 0.1;
      const cb = eng.combat, hostile = cb && cb.nearestHostile && cb.nearestHostile(P.pos, 1200);
      this.found = hostile ? null : this._find(P); this.canMine = !!this.found;
    }
    this.active = !!(this.m.act('fire2') > 0.5 && this.found && (!st || st.energy > 2));
    if (!this.active) return;
    const f = this.found, r = f.rock, cb = eng.combat, fx = cb && cb.fx;
    let rec = this.rocks.get(r.id);
    if (!rec) { rec = { hp: 30 + 6 * Math.min(r.radius, 150), hpMax: 0 }; rec.hpMax = rec.hp; this.rocks.set(r.id, rec); }
    const mods = eng.game && eng.game.mods && eng.game.mods();
    rec.hp -= RATE * ((mods && mods.damage) || 1) * dt;
    if (st) st.energy = Math.max(0, st.energy - ENERGY * dt);
    this.prog = 1 - Math.max(0, rec.hp) / rec.hpMax;
    _n.copy(r.pos).sub(P.pos).normalize(); _hit.copy(r.pos).addScaledVector(_n, -r.radius * 0.94);
    this._sparkT -= dt;
    if (fx && this._sparkT <= 0) {
      this._sparkT = 0.05; _c.copy(_n).negate();
      fx.sparks(_hit, _c, 3, { speed: 55 + 40 * this.prog, spread: 1.1, r: 3.4, g: 1.8, b: 0.6, size: 0.8 });
      fx.emit(T.SOFT, _hit.x, _hit.y, _hit.z, _c.x * 6, _c.y * 6, _c.z * 6, 0.7, 1.2, 3.5 + 3 * this.prog, 1.2, 0.8, 0.5, 0.5, 1.6, 0.8);
    }
    if (rec.hp <= 0) this._fracture(f);
  }
  _drop(kind, amount, pos, R, rng) {
    const cb = this.engine.combat;
    if (cb && cb.spawnPickup) {
      _c.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).normalize(); _b.copy(pos).addScaledVector(_c, R * 0.5);
      cb.spawnPickup(_b, _c.multiplyScalar(rng.range(8, 28)), kind, amount);
    } else this.engine.emit('loot', { kind, amount, source: 'mining' });
  }
  _fracture(f) {
    const eng = this.engine, r = f.rock, cb = eng.combat, fx = cb && cb.fx, danger = this.m.danger();
    let set = this.mined.get(f.belt); if (!set) this.mined.set(f.belt, (set = new Set()));
    set.add(r.id); this._hideMined(); this.rocks.delete(r.id);
    const rng = new Rng(hash32(r.id, 'ore')), R = Math.min(r.radius, 90), n = Math.max(1, Math.min(8, Math.round(r.radius / 12)));
    let ore = 0;
    for (let i = 0; i < n; i++) { const amt = Math.max(1, Math.round(rng.int(1, 3) * this.m.tune.mine)); ore += amt; this._drop('ore', amt, r.pos, R, rng); }
    if (rng.chance(0.12 + 0.25 * danger + Math.min(0.2, r.radius / 400))) this._drop('crystal', 1, r.pos, R, rng);
    this.stats.fractured++; this.stats.ore += ore;
    if (fx) {
      const x = r.pos.x, y = r.pos.y, z = r.pos.z, d = [0, 0, 0];
      fx.emit(T.SOFT, x, y, z, 0, 0, 0, 0.25, R * 0.6, R * 1.8, 3.0, 2.0, 1.0, 0.8, 1.0);
      fx.emit(T.RING, x, y, z, 0, 0, 0, 0.5, R * 0.4, R * 2.6, 1.6, 1.3, 1.0, 0.6, 1.2);
      for (let i = 0; i < 10; i++) { fx._dir(d); const s = R * fx.rng.range(0.3, 1.1); fx.emit(T.SOFT, x + d[0] * R * 0.3, y + d[1] * R * 0.3, z + d[2] * R * 0.3, d[0] * s, d[1] * s, d[2] * s, 1.3, R * 0.35, R * 1.1, 1.0, 0.75, 0.5, 0.45, 1.4, 0.8); }
      for (let i = 0, k = 6 + Math.round(R / 6); i < k; i++) { fx._dir(d); const s = R * fx.rng.range(0.3, 1.6); fx.chunk(x + d[0] * R * 0.4, y + d[1] * R * 0.4, z + d[2] * R * 0.4, d[0] * s, d[1] * s, d[2] * s, R * fx.rng.range(0.06, 0.18), fx.rng.range(2.5, 5), fx.rng.range(0.1, 0.5)); }
      fx._dir(d); _c.set(d[0], d[1], d[2]); fx.sparks(r.pos, _c, 26, { speed: 90, spread: 3, r: 3.2, g: 1.8, b: 0.6 });
    }
    eng.emit('mining:fracture', { id: r.id, radius: r.radius, ore });
    this.found = null; this.active = false; this._t = 0; this.prog = 0;
  }
  /** called by combat between fx.beginFrame/endFrame: the mining laser */
  draw(fx) {
    if (!this.active || !this.found) return;
    const eng = this.engine, cb = eng.combat, P = eng.player.ship, t = eng.time, u = this.prog;
    if (cb && cb._muzzle && cb.player.valid) _mz.copy(cb._muzzle(cb.player, 'gun', 2)); else _mz.set(0, 0, -12).applyQuaternion(P.quat).add(P.pos);
    const w = 0.5 + 0.12 * Math.sin(t * 61);
    fx.push(T.SOFT, _mz.x, _mz.y, _mz.z, _hit.x, _hit.y, _hit.z, w, 0.5, 2.6, 1.5, 0.9, 0, 0, 0, 0);
    fx.push(T.SOFT, _mz.x, _mz.y, _mz.z, _mz.x, _mz.y, _mz.z, 1.8, 0.6, 2.8, 1.8, 1.1, 0, 0, 0, 0);
    fx.push(T.SOFT, _hit.x, _hit.y, _hit.z, _hit.x, _hit.y, _hit.z, 3 + 8 * u, 3.2, 1.6 + 0.6 * u, 0.5, 0.7 + 0.9 * u, 0, 0, 0, 0);
    fx.push(T.GLINT, _hit.x, _hit.y, _hit.z, _hit.x, _hit.y, _hit.z, 5 + 9 * u, 3.2, 1.8, 0.8, 0.35 + 0.6 * u, 0, 0, 0, 0);
  }
}
