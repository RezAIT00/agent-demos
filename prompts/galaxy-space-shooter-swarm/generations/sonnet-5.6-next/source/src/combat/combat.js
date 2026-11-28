// WP-G Combat core: entities, AI (drone swarms / lead-targeting fighters / gunships / cruisers), pooled projectiles, swept capsule collisions through a
// spatial hash, shields/hull, loot, wave director.  Deterministic: seeded Rng + dt only.  Contract: CONTRACT.md §4.7.
import * as THREE from 'three';
import { Rng, hash32 } from '../core/rng.js';
import { FX, T } from './fx.js';
import { makeEnemyModel } from './ships.js';
import { DemoPilot } from './demopilot.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;

// ------------------------------------------------------------------ definitions ---------------------------------------------------------------
export const KINDS = {
  drone:   { radius: 5.5, length: 8,   hp: 24,   shield: 0,    speed: 330, accel: 420, turn: 3.8,  range: 820,  explode: 9,   dying: 0.28,   loot: { credits: [4, 12],     ore: 0.20, salvage: 0.12, crystal: 0.05, data: 0.02 } },
  fighter: { radius: 8.5, length: 16,  hp: 90,   shield: 70,   speed: 440, accel: 300, turn: 2.6,  range: 1200, explode: 18,  dying: 0.45,   loot: { credits: [14, 34],    ore: 0.35, salvage: 0.30, crystal: 0.30, data: 0.08 } },
  gunship: { radius: 13,  length: 40,  hp: 340,  shield: 200,  speed: 190, accel: 90,  turn: 0.85, range: 1700, explode: 46,  dying: 1.2, loot: { credits: [90, 170],   ore: 0.85, salvage: 0.85, crystal: 0.75, data: 0.50 } },
  cruiser: { radius: 46,  length: 260, hp: 4200, shield: 2600, speed: 38,  accel: 9,   turn: 0.09, range: 2600, explode: 135, dying: 3.4, loot: { credits: [650, 1100], ore: 1, salvage: 1, crystal: 1, data: 1 } },
};
/** player weapons (selected with setLoadout) */
export const WEAPONS = {
  plasma:  { group: 'primary',   name: 'Plasma Cannon',  speed: 1800, life: 1.5, dmg: 18, len: 17, width: 0.9, rate: 11,  cost: 3.0,  color: [0.55, 1.8, 5.0], spread: 0.0025, muzzle: 2.6 },
  pulse:   { group: 'primary',   name: 'Pulse Repeater', speed: 1900, life: 1.3, dmg: 8,  len: 12, width: 0.7, rate: 19,  cost: 1.8,  color: [0.5, 3.4, 2.2],  spread: 0.006,  muzzle: 2.0 },
  lance:   { group: 'primary',   name: 'Rail Lance',     speed: 3400, life: 1.1, dmg: 75, len: 70, width: 1.4, rate: 2.2, cost: 16,   color: [3.2, 1.7, 6.0],  spread: 0.0,    muzzle: 4.0 },
  missile: { group: 'secondary', name: 'Seeker Missile', dmg: 120, splash: 70, radius: 46, speed0: 140, speedMax: 720, accel: 330, turn: 3.4, life: 7, rate: 1.6,  color: [4.0, 1.5, 0.5], count: 1 },
  swarm:   { group: 'secondary', name: 'Swarm Pods',     dmg: 42,  splash: 30, radius: 30, speed0: 160, speedMax: 650, accel: 380, turn: 4.4, life: 6, rate: 0.55, color: [4.0, 2.0, 0.6], count: 3 },
};
const EW = {
  droneBolt:   { speed: 760, life: 2.4, dmg: 3.2, len: 9,  width: 0.55, color: [4.8, 0.55, 0.22] },
  fighterBolt: { speed: 980, life: 2.2, dmg: 6.5, len: 13, width: 0.7,  color: [5.0, 0.70, 0.25] },
  heavy:       { speed: 560, life: 3.4, dmg: 19,  len: 22, width: 2.1,  color: [5.5, 1.90, 0.35], heavy: true },
  turret:      { speed: 1050, life: 2.6, dmg: 8,  len: 15, width: 0.85, color: [5.2, 0.90, 0.30] },
  missile:     { dmg: 25, splash: 20, radius: 34, speed0: 120, speedMax: 520, accel: 240, turn: 2.0, life: 8, color: [4.5, 0.9, 0.4] },
};
const P_BOLT = 0, P_HEAVY = 1, P_MISSILE = 2;
const MAX_PROJ = 700;
const CREDIT_COL = [4.0, 2.7, 0.5], LOOT_COL = { credits: [4.0, 2.7, 0.5], ore: [3.4, 1.5, 0.5], crystal: [0.6, 2.6, 4.5], salvage: [2.6, 2.6, 3.0], data: [0.6, 3.6, 1.4] };

// ------------------------------------------------------------------ helpers ---------------------------------------------------------------------
let _s = 0, _t = 0;
/** squared distance between segments P1Q1 and P2Q2 (Ericson); closest params left in _s,_t */
function segSegDist2(p1x, p1y, p1z, q1x, q1y, q1z, p2x, p2y, p2z, q2x, q2y, q2z) {
  const d1x = q1x - p1x, d1y = q1y - p1y, d1z = q1z - p1z, d2x = q2x - p2x, d2y = q2y - p2y, d2z = q2z - p2z, rx = p1x - p2x, ry = p1y - p2y, rz = p1z - p2z;
  const a = d1x * d1x + d1y * d1y + d1z * d1z, e = d2x * d2x + d2y * d2y + d2z * d2z, f = d2x * rx + d2y * ry + d2z * rz;
  let s, t; const EPS = 1e-9;
  if (a <= EPS && e <= EPS) { s = 0; t = 0; }
  else if (a <= EPS) { s = 0; t = clamp(f / e, 0, 1); }
  else {
    const c = d1x * rx + d1y * ry + d1z * rz;
    if (e <= EPS) { t = 0; s = clamp(-c / a, 0, 1); }
    else {
      const b = d1x * d2x + d1y * d2y + d1z * d2z, den = a * e - b * b;
      s = den > EPS ? clamp((b * f - c * e) / den, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
    }
  }
  _s = s; _t = t;
  const cx = rx + d1x * s - d2x * t, cy = ry + d1y * s - d2y * t, cz = rz + d1z * s - d2z * t;
  return cx * cx + cy * cy + cz * cz;
}
/** lead-targeting direction (unit) from shooter to target for a projectile of `speed` that inherits shooter velocity. returns time of flight */
function leadDir(out, sp, sv, tp, tv, speed) {
  const rx = tp.x - sp.x, ry = tp.y - sp.y, rz = tp.z - sp.z, vx = tv.x - sv.x, vy = tv.y - sv.y, vz = tv.z - sv.z;
  const a = vx * vx + vy * vy + vz * vz - speed * speed, b = 2 * (rx * vx + ry * vy + rz * vz), c = rx * rx + ry * ry + rz * rz;
  let t;
  if (Math.abs(a) < 1e-6) t = b < 0 ? -c / b : 0;
  else {
    const disc = b * b - 4 * a * c;
    if (disc < 0) t = 0;
    else { const sq = Math.sqrt(disc), t1 = (-b - sq) / (2 * a), t2 = (-b + sq) / (2 * a); t = t1 > 0 && t2 > 0 ? Math.min(t1, t2) : Math.max(t1, t2); }
  }
  if (!(t > 0) || t > 8) t = Math.sqrt(c) / speed;
  out.set(rx + vx * t, ry + vy * t, rz + vz * t);
  const l = out.length() || 1; out.multiplyScalar(1 / l);
  return t;
}

/** uniform hash grid (entities inserted into every cell their bound overlaps) */
class Grid {
  constructor(cell) { this.inv = 1 / cell; this.map = new Map(); this.pool = []; this.stamp = 0; }
  clear() { for (const a of this.map.values()) { a.length = 0; this.pool.push(a); } this.map.clear(); }
  insert(e, r) {
    const c = this.inv, x0 = Math.floor((e.pos.x - r) * c), x1 = Math.floor((e.pos.x + r) * c), y0 = Math.floor((e.pos.y - r) * c), y1 = Math.floor((e.pos.y + r) * c), z0 = Math.floor((e.pos.z - r) * c), z1 = Math.floor((e.pos.z + r) * c);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const k = ((x & 1023) << 20) | ((y & 1023) << 10) | (z & 1023);
      let a = this.map.get(k); if (!a) { a = this.pool.pop() || []; this.map.set(k, a); } a.push(e);
    }
  }
  query(x0, y0, z0, x1, y1, z1, out) {
    out.length = 0; const c = this.inv, st = ++this.stamp;
    const ix0 = Math.floor(x0 * c), ix1 = Math.floor(x1 * c), iy0 = Math.floor(y0 * c), iy1 = Math.floor(y1 * c), iz0 = Math.floor(z0 * c), iz1 = Math.floor(z1 * c);
    for (let x = ix0; x <= ix1; x++) for (let y = iy0; y <= iy1; y++) for (let z = iz0; z <= iz1; z++) {
      const a = this.map.get(((x & 1023) << 20) | ((y & 1023) << 10) | (z & 1023)); if (!a) continue;
      for (let i = 0; i < a.length; i++) { const e = a[i]; if (e._qs !== st) { e._qs = st; out.push(e); } }
    }
    return out;
  }
}

class Proj {
  constructor() {
    this.pos = new V3(); this.prev = new V3(); this.vel = new V3();
    this.kind = 0; this.team = 0; this.owner = null; this.target = null;
    this.life = 0; this.dmg = 0; this.len = 10; this.width = 1; this.cr = 1; this.cg = 1; this.cb = 1; this.hitR = 0.5;
    this.speed = 0; this.speedMax = 0; this.accel = 0; this.turn = 0; this.splash = 0; this.radius = 0; this.trailT = 0; this.reacq = 0; this.age = 0; this.seed = 0;
    this.dud = false; this.tint = [1, 1, 1];
  }
}

export class Entity {
  constructor(id, team, kind) {
    this.id = id; this.team = team; this.kind = kind;
    this.pos = new V3(); this.vel = new V3(); this.quat = new Q4(); this.qv = new Q4(); this.fwd = new V3(0, 0, -1);
    this.radius = 8; this.halfLen = 0; this.hp = 1; this.hpMax = 1; this.shield = 0; this.shieldMax = 0; this.model = null; this.dead = false; this.def = null;
    this.skill = 0.5; this.rng = null; this.scale = 1; this.len = 10; this.lodDist = 1000; this.state = 0; this.stateT = 0; this.fireCd = 1; this.burst = 0; this.burstCd = 0; this.barrel = 0; this.age = 0;
    this.dodgeT = 0; this.dodgeCd = 0; this.dodge = new V3(); this.bank = 0; this.breakDir = new V3(0, 0, -1); this.orbitDir = 1; this.standoff = 700; this.phase = 0;
    this.lastHit = -99; this.hurt = 0; this.missileCd = 8; this.beamCd = 14; this.hangarCd = 18; this.turrets = null; this.guns = null; this.beam = null;
    this.spin = new V3(); this._qs = 0; this._shieldShown = -1; this._dmgShown = -1; this.speedMax = 1; this.accel = 1; this.turnRate = 1;
  }
}

// scratch (module level; never held across calls)
const _rel = new V3(), _toP = new V3(), _lead = new V3(), _face = new V3(), _p1 = new V3(), _p2 = new V3(), _t1 = new V3(), _t2 = new V3(), _t3 = new V3(), _aim = new V3(), _hp = new V3();
const _up = new V3(), _wup = new V3(0, 1, 0), _zero = new V3(), _m = new THREE.Matrix4(), _qa = new Q4(), _qb = new Q4(), _imp = new V3(), _nrm = new V3(), _fwdV = new V3(0, 0, -1), _dn = new V3(), _sp = new V3();
const _cand = [];

export class Combat {
  constructor(engine, opts = {}) {
    this.engine = engine; this.order = 30;
    this.seed = opts.seed ?? 20260;
    this.rng = new Rng(hash32('combat', this.seed));
    this.fx = new FX(engine, { seed: hash32('combat-fx', this.seed) });
    this.entities = new Set(); this.enemies = []; this.dyingList = [];
    this.live = []; this.free = []; this.pickups = []; this.freePick = []; this.beams = []; this.timers = []; this.spriteHooks = []; this.demoPilot = new DemoPilot(this); this.modelPool = {};
    /** economy / difficulty knobs. credit/resource scale the kill drops (x (1 + *Danger * system danger)); hp/damage scale enemies. */
    this.tune = { credit: 2.25, creditDanger: 1.8, resource: 1, resourceDanger: 1.0, hp: 1, damage: 1.15, ...(opts.tune || {}) };
    this.grid = new Grid(220);
    this.time = 0; this.nEnemyMissiles = 0; this.nextId = 1; this.kills = 0; this.wave = 0; this.maxEnemies = 48;
    this.target = null; this.lock = 0; this.assist = 1.0; this.playerFiringT = 0; this._tgtPrev = false;
    this.loadout = { primary: 'plasma', secondary: 'missile' };
    this.enemyBubble = opts.enemyBubble ?? false;                       // faint permanent shield bubble on shielded enemies (off = ripples on hits only)
    this.projectileSpeed = 1800;                                       // HUD lead indicator reads this
    this.cd = { primary: 0, secondary: 0 };
    this.ammo = { missiles: 8, missilesMax: 8, regen: 0 };
    this.pollInput = opts.pollInput ?? true;
    this.stats = { shots: 0, hits: 0, collected: {}, dmgTaken: {} };
    this.director = { enabled: opts.director ?? true, force: false, timer: 25, wave: 0, maxAlive: 30, dangerOverride: null };   // force: run even in automation/title (dev scenes, scenarios)
    this._barrel = 0; this._mBarrel = 0;
    this._buildGrid = this._buildGrid.bind(this);
    // the player as a combat participant (positions are live references to engine.player.ship)
    const self = this, eng = engine;
    this.player = {
      id: 0, team: 'player', kind: 'player', valid: false, dead: false, pos: new V3(), vel: new V3(), quat: new Q4(), fwd: new V3(0, 0, -1), model: null, radius: 8, halfLen: 0,
      get hp() { return eng.player?.stats?.hull ?? 100; }, get hpMax() { return eng.player?.stats?.hullMax ?? 100; },
      get shield() { return eng.player?.stats?.shield ?? 0; }, get shieldMax() { return eng.player?.stats?.shieldMax ?? 0; },
    };
    this._offs = [engine.on('warp:start', () => this.clear()), engine.on('landed', () => this.clear()),
      engine.on('player:destroyed', (e) => this._playerDeath(e))];
  }

  // =========================================================================================== public API
  /** spawn a group of enemies around `center` (Vector3, universe) facing the player */
  spawnWave({ center, count = 4, kinds = ['fighter'], difficulty = 0.4 } = {}) {
    const out = [], c = center || this._defaultCenter(1400);
    const P = this.player, rng = this.rng, golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count && this.enemies.length < this.maxEnemies; i++) {
      const kind = kinds[i % kinds.length], e = this._spawn(kind, difficulty);
      const spread = 70 + 26 * count + e.def.radius * 2.2;
      const y = count > 1 ? 1 - (i / (count - 1)) * 2 : 0, rr = Math.sqrt(Math.max(0, 1 - y * y)), th = i * golden;
      const k = (count > 1 ? 0.35 + 0.65 * rng.next() : 0) * spread;
      e.pos.set(c.x + Math.cos(th) * rr * k, c.y + y * k * 0.7, c.z + Math.sin(th) * rr * k);
      if (P.valid) _toP.copy(P.pos).sub(e.pos).normalize(); else _toP.set(0, 0, -1);
      this._orient(e, _toP);
      e.vel.copy(_toP).multiplyScalar(e.def.speed * 0.45);
      this._spawnFlash(e);
      out.push(e);
    }
    this.wave++;
    this.engine.emit('combat:wave', { count: out.length, kinds, difficulty, center: c });
    return out;
  }
  /** fire a weapon group. owner: 'player' | engine.player | Entity. returns true if something was fired */
  fire(owner, group = 'primary') {
    if (owner && owner.team === 'enemy' && owner.def) return this._enemyFire(owner, group);
    return group === 'secondary' ? this._playerSecondary() : this._playerPrimary();
  }
  /** apply damage. entity may be an enemy Entity or the player proxy. opts: { source, point(Vector3 univ), dir(unit, centre->impact), color } */
  damage(entity, amount, opts = {}) {
    if (!entity || entity.dead || amount <= 0) return;
    const eng = this.engine;
    if (entity === this.player || entity.team === 'player') {
      const pl = eng.player; if (!pl || !pl.damage) return;
      _nrm.set(0, 0, 1);
      if (opts.point) { _nrm.copy(opts.point).sub(this.player.pos).normalize().applyQuaternion(_qa.copy(this.player.quat).invert()); }
      else if (opts.dir) _nrm.copy(opts.dir).applyQuaternion(_qa.copy(this.player.quat).invert());
      const hadShield = this.player.shield > 0;
      const src = opts.source && opts.source.kind ? opts.source.kind + (opts.beam ? '-beam' : '') : 'other';
      this.stats.dmgTaken[src] = (this.stats.dmgTaken[src] || 0) + amount;
      pl.damage(amount, _nrm);
      if (opts.point) {
        _dn.copy(opts.point).sub(this.player.pos).normalize();
        if (hadShield) this.fx.shieldFlash(this.player, _dn, Math.min(2, amount / 12));
        else this.fx.impact(opts.point, _dn, 2.4, null);
      }
      return;
    }
    entity.lastHit = this.time; entity.hurt = Math.min(1, entity.hurt + 0.35);
    let rem = amount, absorbed = 0;
    if (entity.shield > 0) { absorbed = Math.min(entity.shield, rem); entity.shield -= absorbed; rem -= absorbed; }
    const pt = opts.point || entity.pos;
    const dies = entity.hp - rem <= 0;
    if (opts.point && !dies) {
      if (opts.dir) _dn.copy(opts.dir); else _dn.copy(opts.point).sub(entity.pos).normalize();
      if (absorbed > 0) {
        this.fx.shieldHit(entity, _dn, Math.min(2.2, absorbed / 14));
        if (entity.shield <= 0 && entity.shieldMax > 0) { this.fx.emit(T.RING, pt.x, pt.y, pt.z, 0, 0, 0, 0.4, entity.radius * 0.4, entity.radius * 1.5, 0.4, 1.3, 3.2, 0.9, 1.2); this.fx.sparks(pt, _dn, 14, { r: 1.2, g: 3, b: 6, speed: 160, spread: 1.2 }); this._sfx('shield_down', pt, 0.8, 0.15); }
      }
      if (rem > 0) this.fx.impact(pt, _dn, 1.6 + Math.min(3, rem / 18), opts.color);
    }
    if (rem > 0) entity.hp -= rem;
    this.stats.hits++;
    if (opts.source === 'player' || opts.source === this.player || opts.byPlayer) this.engine.emit('combat:hit', { entity, amount, shield: absorbed > 0, kill: entity.hp <= 0 });
    if (entity.hp <= 0) this.kill(entity, opts.source);
  }
  /** nearest living hostile to `pos` within maxDist */
  nearestHostile(pos, maxDist = Infinity) {
    let best = null, bd = maxDist * maxDist;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i]; if (e.dead) continue;
      const dx = e.pos.x - pos.x, dy = e.pos.y - pos.y, dz = e.pos.z - pos.z, d = dx * dx + dy * dy + dz * dz;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  /** best hostile inside a cone (half-angle `cone` rad) around unit `dir` from `pos` */
  pickTarget(pos, dir, cone = 0.35, maxDist = 4500, exclude = null) {
    let best = null, bs = 1e9; const cc = Math.cos(cone);
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i]; if (e.dead || e === exclude) continue;
      _t1.copy(e.pos).sub(pos); const d = _t1.length(); if (d > maxDist || d < 1) continue;
      const cs = _t1.dot(dir) / d; if (cs < cc) continue;
      const sc = (1 - cs) * 40 + d * 0.0006 - e.radius * 0.0004; if (sc < bs) { bs = sc; best = e; }
    }
    return best;
  }
  cycleTarget() {
    const P = this.player; if (!P.valid || !this.enemies.length) { this.target = null; return null; }
    const list = this.enemies.filter((e) => !e.dead).sort((a, b) => a.pos.distanceToSquared(P.pos) - b.pos.distanceToSquared(P.pos));
    if (!list.length) { this.target = null; return null; }
    const i = list.indexOf(this.target); this.target = list[(i + 1) % list.length]; this.lock = 0; return this.target;
  }
  /** choose weapons by id, e.g. ['pulse','swarm'] */
  setLoadout(ids = []) {
    for (const id of ids) { const w = WEAPONS[id]; if (w) this.loadout[w.group] = id; }
    this.projectileSpeed = (WEAPONS[this.loadout.primary] || WEAPONS.plasma).speed;
    this.engine.emit('combat:loadout', { ...this.loadout });
  }
  /** remove every enemy, projectile, pickup and particle */
  clear() {
    for (const e of this.enemies) this._dispose(e);
    for (const d of this.dyingList) this._dispose(d.e);
    this.enemies.length = 0; this.dyingList.length = 0; this.entities.clear();
    for (const p of this.live) this.free.push(p); this.live.length = 0; this.nEnemyMissiles = 0;
    for (const k of this.pickups) this.freePick.push(k); this.pickups.length = 0;
    this.beams.length = 0; this.timers.length = 0; this.target = null; this.lock = 0; this.director.wave = 0;
    this.fx.clear();
  }
  get enemyCount() { return this.enemies.length; }
  /** drop a collectable at a universe position (kind: credits|ore|crystal|salvage|data). Magnet/collect/'loot' event handled by the pickup system. */
  spawnPickup(pos, vel, kind, amount, life = 70) {
    const k = this.freePick.pop() || { pos: new V3(), vel: new V3() };
    k.pos.copy(pos); if (vel) k.vel.copy(vel); else k.vel.set(0, 0, 0);
    k.kind = kind; k.amount = amount; k.age = 0; k.life = life; k.seed = this.rng.next(); this.pickups.push(k); return k;
  }

  // =========================================================================================== system hooks
  update(dt, engine) {
    this._bindPlayer();
    if (!(dt > 0)) return;
    this.time += dt;
    const P = this.player;
    this.cd.primary -= dt; this.cd.secondary -= dt; this.playerFiringT -= dt;
    { const md = this._mods(); this._modMagnet = md && md.magnet ? md.magnet : 1; }
    if (this.ammo.missiles < this.ammo.missilesMax && (this.ammo.regen += dt) > 7) { this.ammo.regen = 0; this.ammo.missiles++; }
    if (this.pollInput) this._pollInput();
    for (let i = 0; i < this.enemies.length; i++) { const e = this.enemies[i]; if (!e.dead) this._aiEnemy(e, dt); }
    this._buildGrid();
    this._updateTarget(dt);
    this._updateProjectiles(dt);
    this._updateBeams(dt);
    this._updateTimers(dt);
    this._updateDying(dt);
    this._updatePickups(dt);
    this._updateDirector(dt);
    this.fx.update(dt);
    for (let i = this.enemies.length - 1; i >= 0; i--) if (this.enemies[i].dead) { this.enemies[i] = this.enemies[this.enemies.length - 1]; this.enemies.pop(); }
  }

  sync(engine) {
    const fx = this.fx, o = engine.origin, dt = engine.dt;
    fx.beginFrame(engine);
    const place = (e) => {
      const m = e.model; if (!m) return;
      const lx = e.pos.x - o.x, ly = e.pos.y - o.y, lz = e.pos.z - o.z, dd = Math.sqrt(lx * lx + ly * ly + lz * lz);
      const show = dd < e.lodDist;
      m.group.visible = show;
      if (!show) {                                                      // distance LOD: no model, just a hot contact glow (also keeps far hostiles readable)
        fx.push(T.SOFT, e.pos.x, e.pos.y, e.pos.z, e.pos.x, e.pos.y, e.pos.z, e.radius * 1.1, 3.4, 0.8, 0.3, 0.9, 0, 0, 0, 0);
        return;
      }
      m.group.position.set(lx, ly, lz);
      m.group.quaternion.copy(e.qv);
      if (m.setThrottle) m.setThrottle(clamp(e.vel.length() / (e.speedMax || 1), 0.15, 1));
      if (m.setShield && e.shieldMax > 0) { const s = e.shield > 0 && this.enemyBubble ? 0.3 + 0.25 * e.shield / e.shieldMax : 0; if (Math.abs(s - e._shieldShown) > 0.01) { m.setShield(s); e._shieldShown = s; } }
      if (m.setDamage) { const d = 1 - clamp(e.hp / e.hpMax, 0, 1); if (Math.abs(d - e._dmgShown) > 0.02) { m.setDamage(d); e._dmgShown = d; } }
      if (m.update) m.update(dt, engine);
      if (m.fallback && m.engines) {                                   // visible engine glows for the built-in fallback models
        const thr = 0.55 + 0.45 * clamp(e.vel.length() / (e.speedMax || 1), 0, 1);
        for (let k = 0; k < m.engines.length; k++) {
          const en = m.engines[k]; _hp.copy(en.pos).applyQuaternion(e.qv).add(e.pos);
          const flick = 0.9 + 0.1 * Math.sin(this.time * 47 + k * 2.1 + e.id);
          fx.push(T.SOFT, _hp.x, _hp.y, _hp.z, _hp.x, _hp.y, _hp.z, en.size * (0.9 + 0.5 * thr) * flick, 2.4, 0.8, 0.35, 1.4 * thr, 0, 0, 0, 0);
        }
      }
    };
    for (let i = 0; i < this.enemies.length; i++) place(this.enemies[i]);
    for (let i = 0; i < this.dyingList.length; i++) place(this.dyingList[i].e);
    // projectiles
    for (let i = 0; i < this.live.length; i++) {
      const p = this.live[i];
      if (p.kind === P_MISSILE) {
        const sp = p.vel.length() || 1, ix = p.vel.x / sp, iy = p.vel.y / sp, iz = p.vel.z / sp;
        fx.push(T.BOLT, p.pos.x - ix * 34, p.pos.y - iy * 34, p.pos.z - iz * 34, p.pos.x, p.pos.y, p.pos.z, 0.85, 3.2, 1.5, 0.7, 0.9, 0, 0, 0, 0);       // glow tube
        fx.push(T.BOLT, p.pos.x - ix * 7, p.pos.y - iy * 7, p.pos.z - iz * 7, p.pos.x, p.pos.y, p.pos.z, 0.6, 3.5, 3.0, 2.6, 1.0, 0, 0, 0, 0);       // body
        fx.push(T.SOFT, p.pos.x - ix * 4.2, p.pos.y - iy * 4.2, p.pos.z - iz * 4.2, p.pos.x - ix * 4.2, p.pos.y - iy * 4.2, p.pos.z - iz * 4.2, 3.0 + 0.4 * Math.sin(this.time * 90 + p.seed), p.cr, p.cg, p.cb, 1.2, 0, 0, 0, 0); // flame
      } else {
        const sp = p.vel.length() || 1, k = p.len / sp;
        fx.push(T.BOLT, p.pos.x - p.vel.x * k, p.pos.y - p.vel.y * k, p.pos.z - p.vel.z * k, p.pos.x, p.pos.y, p.pos.z, p.width, p.cr, p.cg, p.cb, 1.0, 0, 0, 0, 0);
      }
    }
    // pickups
    for (let i = 0; i < this.pickups.length; i++) {
      const k = this.pickups[i], c = LOOT_COL[k.kind] || CREDIT_COL, fade = k.age < 0.25 ? k.age * 4 : (k.life - k.age < 3 ? Math.max(0, (k.life - k.age) / 3) * (0.6 + 0.4 * Math.sin(this.time * 18)) : 1);
      fx.push(T.PICKUP, k.pos.x, k.pos.y, k.pos.z, k.pos.x, k.pos.y, k.pos.z, 2.1 + Math.min(1.3, Math.sqrt(k.amount) * 0.09), c[0], c[1], c[2], 0.9 * fade, 0, k.seed, 0, this.time * 2.4 + k.seed * 6);
    }
    // beams
    for (let i = 0; i < this.beams.length; i++) this._drawBeam(this.beams[i]);
    for (let i = 0; i < this.spriteHooks.length; i++) this.spriteHooks[i](fx, engine);
    fx.endFrame();
  }
  pending() { return 0; }
  dispose() {
    this.clear(); for (const f of this._offs) f && f(); this.fx.dispose();
    for (const k in this.modelPool) for (const m of this.modelPool[k]) { try { if (m.dispose) m.dispose(); } catch (_) { /* optional */ } }
    this.modelPool = {};
  }

  /** the player's ship blows up (F only flips it to 'dead' and spins the wreck): main blast + delayed secondaries around the hull */
  _playerDeath(e) {
    const p = (e && e.pos) || this.player.pos, rng = this.rng, R = Math.max(10, this.player.radius * 2.2);
    this.fx.explosion(p, R * 1.6, [1, 0.8, 0.75]);
    this._sfx('explosion', p, 1.0, 0.1);
    for (let i = 0; i < 5; i++) {
      this.timers.push({ t: 0.12 + i * rng.range(0.12, 0.3), type: 'boom', x: p.x + rng.range(-1, 1) * R * 0.9, y: p.y + rng.range(-1, 1) * R * 0.5, z: p.z + rng.range(-1, 1) * R * 0.9, size: R * rng.range(0.55, 1.1) });
    }
  }

  // =========================================================================================== internals: player binding / input / weapons
  _bindPlayer() {
    const pl = this.engine.player, P = this.player;
    if (pl && pl.ship) {
      P.valid = true; P.pos = pl.ship.pos; P.vel = pl.ship.vel; P.quat = pl.ship.quat; P.model = pl.model || null;
      P.dead = pl.ship.mode === 'dead'; P.mode = pl.ship.mode; P.fwd.set(0, 0, -1).applyQuaternion(P.quat);
      P.radius = Math.max(6, (P.model && P.model.radius ? P.model.radius : 14) * 0.55);
    } else P.valid = false;
  }
  _act(name) {
    const inp = this.engine.input; if (!inp) return 0;
    if (typeof inp.get === 'function') return +inp.get(name) || 0;
    if (typeof inp.value === 'function') return +inp.value(name) || 0;
    if (inp.actions) return +inp.actions[name] || 0;
    if (inp.state) return +inp.state[name] || 0;
    return 0;
  }
  _pollInput() {
    const P = this.player; if (!P.valid || P.dead) return;
    const m = P.mode; if (m === 'warp' || m === 'landed' || m === 'dead' || m === 'cruise') return;
    if (this._act('fire1') > 0.5) this._playerPrimary();
    const ms = this.engine.missions;
    if (this._act('fire2') > 0.5 && !(ms && ms.suppressSecondary)) this._playerSecondary();
    const inp = this.engine.input;
    if (inp && inp.pressed ? inp.pressed('target') : (this._act('target') > 0.5 && !this._tgtPrev)) this.cycleTarget();
    this._tgtPrev = this._act('target') > 0.5;
  }
  _mods() { const g = this.engine.game; return (g && g.mods && g.mods()) || null; }
  /** optional sound hook -> engine.audio.play(name, { pos, gain }); throttled per name so rapid fire never floods the mixer */
  _sfx(name, pos, gain = 1, minGap = 0.05) {
    const au = this.engine.audio; if (!au || !au.play) return;
    const t = this._sfxT || (this._sfxT = {}); if (this.time - (t[name] ?? -9) < minGap) return; t[name] = this.time;
    try { au.play(name, { pos, gain }); } catch (_) { /* audio is optional */ }
  }
  _muzzle(P, type, idx) {
    const hps = P.model && P.model.hardpoints, out = _hp;
    if (hps && hps.length) {
      const list = hps.filter((h) => h.type === type);
      if (list.length) { const h = list[idx % list.length]; out.copy(h.pos); }
      else out.set(type === 'gun' ? (idx % 2 ? -4 : 4) : (idx % 2 ? -7 : 7), -0.6, -8);
    } else out.set(type === 'gun' ? (idx % 2 ? -4 : 4) : (idx % 2 ? -7 : 7), -0.6, -8);
    return out.applyQuaternion(P.quat).add(P.pos);
  }
  _playerPrimary() {
    const P = this.player, w = WEAPONS[this.loadout.primary] || WEAPONS.plasma;
    if (!P.valid || P.dead || this.cd.primary > 0) return false;
    const stats = this.engine.player.stats, mods = this._mods(), cost = w.cost;
    if (stats && stats.energy < cost) return false;
    if (stats) stats.energy -= cost;
    this.cd.primary = 1 / (w.rate * (mods && mods.fireRate ? mods.fireRate : 1));
    this.playerFiringT = 0.35;
    // convergence / gentle aim assist (lead-targeting the locked or best-aligned hostile)
    P.fwd.set(0, 0, -1).applyQuaternion(P.quat);
    const mz = this._muzzle(P, 'gun', this._barrel++);
    const mx = mz.x, my = mz.y, mz2 = mz.z;
    let tgt = this.target && !this.target.dead ? this.target : null;
    if (tgt) { _t1.copy(tgt.pos).sub(P.pos); if (_t1.length() > 3200 || _t1.normalize().dot(P.fwd) < 0.78) tgt = null; }
    if (!tgt) tgt = this.pickTarget(P.pos, P.fwd, 0.66, 2800);
    let gim = 0;
    if (tgt) {
      leadDir(_lead, _hp.set(mx, my, mz2), P.vel, tgt.pos, tgt.vel, w.speed);
      const ang = Math.acos(clamp(_lead.dot(P.fwd), -1, 1));
      gim = this.assist * (1 - clamp((ang - 0.52) / 0.12, 0, 1));          // gimballed guns: 1 inside ~30 deg, 0 beyond ~37 deg
    }
    if (gim > 0) _aim.copy(P.fwd).lerp(_lead, gim).normalize();
    else _aim.copy(P.fwd).multiplyScalar(800).add(P.pos).sub(_hp.set(mx, my, mz2)).normalize();
    if (w.spread) { const r = this.rng; _aim.x += r.gauss() * w.spread; _aim.y += r.gauss() * w.spread; _aim.z += r.gauss() * w.spread; _aim.normalize(); }
    const dm = mods && mods.damage ? mods.damage : 1;
    const p = this._spawnProj(0, P_BOLT, w, mx, my, mz2, _aim.x, _aim.y, _aim.z, P.vel, 'player', dm);
    this.stats.shots++;
    this.engine.emit('weapon:fire', { owner: 'player', group: 'primary', pos: P.pos });
    this.fx.muzzle(_hp.set(mx, my, mz2), _aim, w.muzzle, w.color);
    this._sfx('laser', P.pos, 0.55, 0.035);
    return !!p;
  }
  _playerSecondary() {
    const P = this.player, w = WEAPONS[this.loadout.secondary] || WEAPONS.missile;
    if (!P.valid || P.dead || this.cd.secondary > 0 || this.ammo.missiles <= 0) return false;
    this.cd.secondary = 1 / w.rate; const n = Math.min(w.count, this.ammo.missiles); this.ammo.missiles -= n;
    P.fwd.set(0, 0, -1).applyQuaternion(P.quat);
    let tgt = this.target && !this.target.dead ? this.target : this.pickTarget(P.pos, P.fwd, 0.6, 4000);
    const dm = (this._mods() || {}).damage || 1;
    for (let i = 0; i < n; i++) {
      const mz = this._muzzle(P, 'missile', this._mBarrel++);
      _aim.copy(P.fwd); if (n > 1) { _aim.x += this.rng.range(-0.06, 0.06); _aim.y += this.rng.range(-0.06, 0.06); _aim.z += this.rng.range(-0.06, 0.06); _aim.normalize(); }
      const p = this._spawnMissile(0, w, mz.x, mz.y, mz.z, _aim, P.vel, tgt, 'player', dm); if (p) p.speed = w.speed0;
      this.fx.muzzle(mz, _aim, 3.2, [3, 1.4, 0.5]);
    }
    this._sfx('missile', P.pos, 0.8, 0.12);
    this.engine.emit('weapon:fire', { owner: 'player', group: 'secondary', pos: P.pos });
    return true;
  }
  _spawnProj(team, kind, w, ox, oy, oz, dx, dy, dz, iv, owner, dmgMul = 1) {
    const p = this.free.pop() || (this.live.length < MAX_PROJ ? new Proj() : null); if (!p) return null;
    p.pos.set(ox, oy, oz); p.prev.set(ox, oy, oz);
    p.vel.set(dx * w.speed + iv.x, dy * w.speed + iv.y, dz * w.speed + iv.z);
    p.kind = w.heavy ? P_HEAVY : kind; p.team = team; p.owner = owner; p.target = null; p.life = w.life; p.dmg = w.dmg * dmgMul * (team === 1 ? this.tune.damage : 1); p.len = w.len; p.width = w.width;
    p.cr = w.color[0]; p.cg = w.color[1]; p.cb = w.color[2]; p.hitR = w.heavy ? 2.2 : (team === 0 ? 2.0 : 0.8); p.splash = 0; p.radius = 0; p.trailT = 0; p.age = 0; p.seed = this.rng.next(); p.dud = false;
    const mx = Math.max(p.cr, p.cg, p.cb); p.tint[0] = 0.3 + 0.7 * p.cr / mx; p.tint[1] = 0.3 + 0.7 * p.cg / mx; p.tint[2] = 0.3 + 0.7 * p.cb / mx;
    this.live.push(p); return p;
  }
  _spawnMissile(team, w, ox, oy, oz, dir, iv, target, owner, dmgMul = 1) {
    const p = this.free.pop() || (this.live.length < MAX_PROJ ? new Proj() : null); if (!p) return null;
    p.pos.set(ox, oy, oz); p.prev.set(ox, oy, oz);
    p.speed = w.speed0; p.speedMax = w.speedMax; p.accel = w.accel; p.turn = w.turn;
    p.vel.set(dir.x * w.speed0 + iv.x * 0.6, dir.y * w.speed0 + iv.y * 0.6, dir.z * w.speed0 + iv.z * 0.6);
    if (team === 1) this.nEnemyMissiles++;
    p.kind = P_MISSILE; p.team = team; p.owner = owner; p.target = target; p.life = w.life; p.dmg = w.dmg * dmgMul * (team === 1 ? this.tune.damage : 1); p.splash = w.splash * dmgMul * (team === 1 ? this.tune.damage : 1); p.radius = w.radius;
    p.len = 6; p.width = 0.7; p.cr = w.color[0]; p.cg = w.color[1]; p.cb = w.color[2]; p.hitR = 2.2; p.trailT = 0; p.reacq = 0.3; p.age = 0; p.seed = this.rng.next() * 6.28; p.dud = false;
    p.tint[0] = 1; p.tint[1] = 0.7; p.tint[2] = 0.45;
    this.live.push(p); return p;
  }

  // =========================================================================================== targeting
  _updateTarget(dt) {
    const P = this.player; if (!P.valid) { this.target = null; return; }
    if (this.target && this.target.dead) { this.target = null; this.lock = 0; }
    _t2.copy(P.fwd);
    if (this.target) {
      _t1.copy(this.target.pos).sub(P.pos); const d = _t1.length();
      if (d > 6000 || _t1.dot(_t2) / d < 0.35) { this.target = null; this.lock = 0; }
      else { const cs = _t1.dot(_t2) / d; this.lock = clamp(this.lock + (cs > 0.99 ? 1.6 : -2.5) * dt, 0, 1); }
    }
    if (!this.target) { this.target = this.pickTarget(P.pos, _t2, 0.7, 4800); this.lock = 0; }
  }

  // =========================================================================================== enemies: spawn / orient / kill
  _defaultCenter(dist) {
    const P = this.player; const c = new V3();
    if (P.valid) { P.fwd.set(0, 0, -1).applyQuaternion(P.quat); c.copy(P.pos).addScaledVector(P.fwd, dist); } else c.set(0, 0, -dist);
    return c;
  }
  _spawn(kind, difficulty = 0.4) {
    const def = KINDS[kind] || KINDS.fighter; kind = KINDS[kind] ? kind : 'fighter';
    const e = new Entity(this.nextId++, 'enemy', kind);
    e.def = def; e.skill = clamp(difficulty, 0, 1); e.rng = new Rng(hash32(this.seed, 'ai', e.id)); e.phase = e.rng.range(0, 6.28);
    const mul = 1 + 0.6 * e.skill;
    e.hpMax = e.hp = def.hp * mul * this.tune.hp; e.shieldMax = e.shield = def.shield * mul * this.tune.hp;
    e.speedMax = def.speed * (0.85 + 0.3 * e.skill); e.accel = def.accel; e.turnRate = def.turn * (0.85 + 0.3 * e.skill);
    const pool = this.modelPool[kind]; e.model = (pool && pool.pop()) || makeEnemyModel(kind, hash32(this.seed, e.id));
    e.model.group.visible = true;
    // fit the model to the class size: trust the model when it is within a plausible range, otherwise scale it (placeholder / mismatched models)
    const L0 = e.model.length || def.length, ratio = L0 / def.length;
    const sc = (ratio < 0.6 || ratio > 1.7) ? clamp(def.length / L0, 0.1, 15) : 1;
    e.scale = sc; e.model.group.scale.setScalar(sc);
    e.len = L0 * sc; e.radius = def.radius * e.len / def.length; e.halfLen = Math.max(0, e.len * 0.5 - e.radius); e.lodDist = 110 * e.radius;
    e.orbitDir = e.rng.chance(0.5) ? 1 : -1; e.standoff = e.rng.range(520, 900); e.fireCd = e.rng.range(0.5, 2.5); e.dodgeCd = e.rng.range(0, 2); e.missileCd = e.rng.range(5, 10);
    e.beamCd = e.rng.range(10, 18); e.hangarCd = e.rng.range(12, 20); e.stateT = e.rng.range(3, 6);
    const hp = e.model.hardpoints || [];
    e.guns = hp.filter((h) => !h.type || h.type === 'gun').map((h) => h.pos.clone().multiplyScalar(sc));
    if (!e.guns.length) e.guns = [new V3(0.12 * e.len, 0, -0.5 * e.len), new V3(-0.12 * e.len, 0, -0.5 * e.len)];
    if (kind === 'cruiser') {                                          // 8 turrets: use the model's gun hardpoints when it has enough, else lay them out along the hull
      let list = e.guns.slice(0, 8);
      if (list.length < 6) { list = []; const L = e.len; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) list.push(new V3(s * 0.12 * L, 0.06 * L, (-0.22 + i * 0.13) * L)); }
      e.turrets = list.map((p) => ({ pos: p, cd: e.rng.range(0.2, 2.5) }));
    }
    this.engine.scene.add(e.model.group);
    this.entities.add(e); this.enemies.push(e);
    this.engine.emit('enemy:spawned', { entity: e });
    return e;
  }
  _danger() { const d = this.director.dangerOverride; if (d != null) return d; const w = this.engine.world, s = w && w.system && w.system.desc; return s && s.danger != null ? s.danger : 0.3; }
  /** public helper for dev scenes / scripted scenarios */
  spawnEnemy(kind, pos, difficulty = 0.4, vel) {
    const e = this._spawn(kind, difficulty); e.pos.copy(pos); if (vel) e.vel.copy(vel);
    if (this.player.valid) { _toP.copy(this.player.pos).sub(e.pos).normalize(); this._orient(e, _toP); }
    return e;
  }
  _orient(e, dir) {
    _up.set(0, 1, 0); if (Math.abs(dir.y) > 0.98) _up.set(1, 0, 0);
    _m.lookAt(_zero, dir, _up); e.quat.setFromRotationMatrix(_m); e.qv.copy(e.quat); e.fwd.copy(dir);
  }
  _spawnFlash(e) {
    const p = e.pos, R = e.radius;
    this.fx.emit(T.GLINT, p.x, p.y, p.z, 0, 0, 0, 0.6, R * 3, R * 7, 0.7, 1.5, 4, 2.0, 1.6, 0, 0, 0);
    this.fx.emit(T.RING, p.x, p.y, p.z, 0, 0, 0, 0.7, R * 0.5, R * 4, 0.5, 1.3, 3.5, 1.5, 1.2);
  }
  kill(e, source) {
    if (e.dead) return;
    e.dead = true; this.entities.delete(e); this.kills++;
    const def = e.def, rng = this.rng, big = def.dying > 0;
    // loot
    const loot = [];
    const L = def.loot, dg = this._danger(), T = this.tune, rs = T.resource * (1 + T.resourceDanger * dg);
    const cr = Math.round(rng.range(L.credits[0], L.credits[1]) * (1 + 0.5 * e.skill) * T.credit * (1 + T.creditDanger * dg));
    const pieces = cr > 300 ? 5 : cr > 80 ? 3 : cr > 20 ? 2 : 1;
    for (let i = 0; i < pieces; i++) loot.push({ kind: 'credits', amount: Math.max(1, Math.round(cr / pieces)) });
    if (rng.chance(Math.min(1, (L.ore || 0) * rs))) loot.push({ kind: 'ore', amount: Math.max(1, Math.round(rng.int(1, 3 + Math.round(def.hp / 150)) * Math.sqrt(rs))) });
    if (rng.chance(Math.min(1, (L.salvage || 0) * rs))) loot.push({ kind: 'salvage', amount: Math.max(1, Math.round(rng.int(1, 2 + Math.round(def.hp / 200)) * Math.sqrt(rs))) });
    if (rng.chance(Math.min(1, (L.crystal || 0) * rs))) loot.push({ kind: 'crystal', amount: Math.max(1, Math.round(rng.int(1, 2) * Math.sqrt(rs))) });
    if (rng.chance(Math.min(1, (L.data || 0) * rs))) loot.push({ kind: 'data', amount: 1 });
    for (const l of loot) this._dropLoot(e, l);
    this.engine.emit('enemy:destroyed', { entity: e, loot, source });
    if (this.target === e) this.target = null;
    if (big) {                                                           // death throes: rolling explosions then a final blast
      const small = def.dying < 1;
      this.dyingList.push({ e, t: 0, dur: def.dying, next: 0, small });
      e.spin.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).multiplyScalar(small ? 5 : 0.25 / (1 + e.radius * 0.02));
      if (small) { this.fx.sparks(e.pos, _dn.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).normalize(), 12, { speed: 90, spread: 1.6 }); this.fx.emit(T.SOFT, e.pos.x, e.pos.y, e.pos.z, 0, 0, 0, 0.12, e.radius * 0.8, e.radius * 1.8, 5, 3.2, 1.6, 0.9, 1.0); }
      else this.fx.explosion(e.pos, def.explode * 0.45);
    } else {
      this.fx.explosion(e.pos, def.explode);
      this._dispose(e);
    }
  }
  _dispose(e) {
    const m = e.model; if (!m) return; e.model = null;
    m.group.removeFromParent(); m.group.visible = true; m.group.scale.setScalar(1);
    const pool = this.modelPool[e.kind] || (this.modelPool[e.kind] = []);
    if (pool.length < 10) { try { if (m.setShield) m.setShield(0); if (m.setDamage) m.setDamage(0); } catch (_) { /* optional */ } pool.push(m); }
    else this.timers.push({ t: 8, type: 'dispose', m });                   // overflow: dispose late, never while an async shader compile may still reference it
  }
  _remove(e) { // silent removal (leash / clear)
    e.dead = true; this.entities.delete(e); if (this.target === e) this.target = null; this._dispose(e);
  }
  _updateDying(dt) {
    for (let i = this.dyingList.length - 1; i >= 0; i--) {
      const d = this.dyingList[i], e = d.e, rng = this.rng;
      d.t += dt;
      e.pos.addScaledVector(e.vel, dt); e.vel.multiplyScalar(Math.exp(-0.25 * dt));
      _qa.set(e.spin.x * dt * 0.5, e.spin.y * dt * 0.5, e.spin.z * dt * 0.5, 1).normalize(); e.quat.multiply(_qa); e.qv.copy(e.quat);
      if (e.model && e.model.setDying) e.model.setDying(clamp(d.t / d.dur, 0, 1));          // WP-E: lights/engines flicker out, white-hot cracks, vents + sparks
      d.next -= dt;
      if (!d.small && d.next <= 0 && d.t < d.dur) {
        d.next = rng.range(0.08, 0.2);
        _hp.set(rng.range(-1, 1) * e.radius * 0.8, rng.range(-1, 1) * e.radius * 0.5, rng.range(-1, 1) * (e.radius + e.halfLen)).applyQuaternion(e.qv).add(e.pos);
        this.fx.explosion(_hp, e.def.explode * rng.range(0.10, 0.28));
      }
      if (d.t >= d.dur) {
        this.fx.explosion(e.pos, e.def.explode);
        if (e.kind === 'cruiser') { this.fx.emit(T.RING, e.pos.x, e.pos.y, e.pos.z, 0, 0, 0, 1.6, 40, 480, 3.0, 2.2, 1.6, 0.7, 1.2); this.fx.emit(T.GLINT, e.pos.x, e.pos.y, e.pos.z, 0, 0, 0, 0.8, 90, 520, 4, 2.6, 1.6, 0.9, 1.5, 0, 0, 0); }
        this._dispose(e); this.dyingList.splice(i, 1);
      }
    }
  }

  // =========================================================================================== loot
  _dropLoot(e, l) {
    const k = this.freePick.pop() || { pos: new V3(), vel: new V3() };
    const rng = this.rng; const a = rng.range(0, 6.283), z = rng.range(-1, 1), s = Math.sqrt(1 - z * z), sp = rng.range(14, 46);
    k.pos.copy(e.pos); k.vel.set(Math.cos(a) * s * sp, z * sp, Math.sin(a) * s * sp).addScaledVector(e.vel, 0.4);
    k.kind = l.kind; k.amount = l.amount; k.age = 0; k.life = 55; k.seed = rng.next(); this.pickups.push(k);
  }
  _updatePickups(dt) {
    const P = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const k = this.pickups[i]; k.age += dt;
      let gone = k.age > k.life;
      k.vel.multiplyScalar(Math.exp(-0.9 * dt));
      if (P.valid && !P.dead) {
        _t1.copy(P.pos).sub(k.pos); const d = _t1.length();
        const mag = (450 + P.vel.length() * 0.3) * (this._modMagnet || 1);
        if (d < mag && k.age > 0.5) { const pull = (1 - d / mag); k.vel.addScaledVector(_t1.multiplyScalar(1 / (d || 1)), (260 * pull * pull + 40) * dt * 4); }
        if (d < P.radius + 9 && k.age > 0.35) {
          gone = true; this.stats.collected[k.kind] = (this.stats.collected[k.kind] || 0) + k.amount;
          this.engine.emit('loot', { kind: k.kind, amount: k.amount });
          const c = LOOT_COL[k.kind] || CREDIT_COL; this.fx.emit(T.RING, k.pos.x, k.pos.y, k.pos.z, 0, 0, 0, 0.3, 1.5, 7, c[0], c[1], c[2], 1.2, 1.3);
          this.fx.emit(T.GLINT, k.pos.x, k.pos.y, k.pos.z, 0, 0, 0, 0.25, 2, 6, c[0], c[1], c[2], 1.4, 1.6, 0, 0, 0);
        }
      }
      k.pos.addScaledVector(k.vel, dt);
      if (gone) { this.pickups[i] = this.pickups[this.pickups.length - 1]; this.pickups.pop(); this.freePick.push(k); }
    }
  }

  // =========================================================================================== enemy AI
  _move(e, face, speed, dt, ex, ey, ez) {
    // orientation: rotate toward `face` with a turn-rate limit, keeping the current up as reference (no flips)
    e.fwd.set(0, 0, -1).applyQuaternion(e.quat);
    _up.set(0, 1, 0).applyQuaternion(e.quat);
    if (Math.abs(face.dot(_up)) > 0.995) _up.set(1, 0, 0).applyQuaternion(e.quat);
    _m.lookAt(_zero, face, _up); _qb.setFromRotationMatrix(_m);
    e.quat.rotateTowards(_qb, e.turnRate * dt);
    e.fwd.set(0, 0, -1).applyQuaternion(e.quat);
    // banking (visual only): roll into the turn
    _t1.crossVectors(e.fwd, face); const side = _t1.dot(_up.set(0, 1, 0).applyQuaternion(e.quat));
    const bankT = clamp(-side * 2.6, -1, 1) * 0.9 + (e.dodgeT > 0 ? Math.sign(e.dodge.x || 1) * 1.1 : 0);
    e.bank += (bankT - e.bank) * Math.min(1, 5 * dt);
    _qa.setFromAxisAngle(_fwdV, e.bank); e.qv.copy(e.quat).multiply(_qa);
    // velocity
    let dvx = e.fwd.x * speed + ex - e.vel.x, dvy = e.fwd.y * speed + ey - e.vel.y, dvz = e.fwd.z * speed + ez - e.vel.z;
    if (e.dodgeT > 0) { e.dodgeT -= dt; const k = Math.sin(clamp(e.dodgeT / 0.7, 0, 1) * Math.PI); dvx += e.dodge.x * k; dvy += e.dodge.y * k; dvz += e.dodge.z * k; }
    const dl = Math.hypot(dvx, dvy, dvz), ma = e.accel * dt * (e.dodgeT > 0 ? 1.8 : 1);
    if (dl > ma) { const s = ma / dl; dvx *= s; dvy *= s; dvz *= s; }
    e.vel.x += dvx; e.vel.y += dvy; e.vel.z += dvz;
    e.pos.addScaledVector(e.vel, dt);
  }
  _tryDodge(e, dt, dist) {
    e.dodgeCd -= dt;
    if (e.dodgeCd > 0 || this.playerFiringT <= 0 || dist > 1500) return;
    const P = this.player; _t2.copy(e.pos).sub(P.pos).normalize();
    if (_t2.dot(P.fwd) < 0.9945) return;                               // player not aiming at me (~6 deg)
    e.dodgeCd = e.rng.range(1.1, 2.3);
    if (!e.rng.chance(0.2 + 0.7 * e.skill)) return;
    _t1.crossVectors(P.fwd, _wup); if (_t1.lengthSq() < 1e-4) _t1.set(1, 0, 0); _t1.normalize();
    _t3.crossVectors(P.fwd, _t1);
    const a = e.rng.range(0, 6.283); e.dodge.copy(_t1).multiplyScalar(Math.cos(a)).addScaledVector(_t3, Math.sin(a)).multiplyScalar(e.rng.range(130, 230));
    e.dodgeT = e.rng.range(0.5, 0.8);
  }
  _gunWorld(e, idx, out) { const g = e.guns[idx % e.guns.length]; return out.copy(g).applyQuaternion(e.qv).add(e.pos); }
  _enemyShot(e, ew, aim, gunIdx) {
    this._gunWorld(e, gunIdx, _hp);
    const ang = lerp(0.055, 0.009, e.skill), r = e.rng;
    _aim.copy(aim); _aim.x += r.gauss() * ang; _aim.y += r.gauss() * ang; _aim.z += r.gauss() * ang; _aim.normalize();
    const p = this._spawnProj(1, P_BOLT, ew, _hp.x, _hp.y, _hp.z, _aim.x, _aim.y, _aim.z, e.vel, e, 0.62 + 0.45 * e.skill);
    this.fx.muzzle(_hp, _aim, ew.heavy ? 4.2 : 1.7, ew._mc || (ew._mc = ew.color.map((c) => c * 0.35)));
    if (_hp.distanceToSquared(this.player.pos) < 2.25e6) this._sfx('laser_enemy', _hp, ew.heavy ? 0.9 : 0.4, 0.07);
    this.engine.emit('weapon:fire', { owner: e, group: ew.heavy ? 'secondary' : 'primary', pos: e.pos });
    return p;
  }
  /** burst-fire gating shared by drones/fighters/gunships */
  _gun(e, dt, dist, cosA, ew, cone, minD, maxD, burstN, gap, cdMin, cdMax) {
    e.burstCd -= dt; e.fireCd -= dt;
    if (e.burst <= 0) { if (e.fireCd <= 0 && cosA > cone && dist < maxD && dist > minD) { e.burst = burstN; e.burstCd = 0; } else return; }
    if (e.burstCd <= 0) {
      this._enemyShot(e, ew, _lead, e.barrel++);
      e.burst--; e.burstCd = gap;
      if (e.burst <= 0) e.fireCd = e.rng.range(cdMin, cdMax) * (1.5 - e.skill);
    }
  }
  _enemyFire(e, group) { // public contract: owner = enemy entity
    if (!this.player.valid) return false;
    _lead.copy(e.fwd); return !!this._enemyShot(e, group === 'secondary' ? EW.heavy : (e.kind === 'drone' ? EW.droneBolt : EW.fighterBolt), _lead, e.barrel++);
  }
  _aiEnemy(e, dt) {
    e.age += dt; e.hurt = Math.max(0, e.hurt - dt * 0.8);
    if (e.shieldMax > 0 && e.shield < e.shieldMax && this.time - e.lastHit > 4.0) e.shield = Math.min(e.shieldMax, e.shield + e.shieldMax * 0.09 * dt);
    const P = this.player;
    if (!P.valid || P.dead || (P.mode === 'landed' || P.mode === 'warp')) { e.fwd.set(0, 0, -1).applyQuaternion(e.quat); this._move(e, e.fwd, e.speedMax * 0.3, dt, 0, 0, 0); return; }
    _rel.copy(P.pos).sub(e.pos); const dist = _rel.length() || 1; _toP.copy(_rel).multiplyScalar(1 / dist);
    if (dist > 9500) { this._remove(e); return; }
    switch (e.kind) {
      case 'drone': this._aiDrone(e, dt, dist); break;
      case 'fighter': this._aiFighter(e, dt, dist); break;
      case 'gunship': this._aiGunship(e, dt, dist); break;
      default: this._aiCruiser(e, dt, dist);
    }
  }
  _aiDrone(e, dt, dist) {
    const P = this.player, t = this.time; e.stateT -= dt;
    leadDir(_lead, e.pos, e.vel, P.pos, P.vel, EW.droneBolt.speed);
    let speed = e.speedMax;
    if (e.state === 0) {
      _p1.crossVectors(_lead, _wup); if (_p1.lengthSq() < 1e-4) _p1.set(1, 0, 0); _p1.normalize(); _p2.crossVectors(_lead, _p1);
      const w1 = 0.34 * Math.sin(t * 2.3 + e.phase), w2 = 0.34 * Math.cos(t * 1.7 + e.phase * 1.3);
      _face.copy(_lead).addScaledVector(_p1, w1 * Math.min(1, dist / 260)).addScaledVector(_p2, w2 * Math.min(1, dist / 260));
      if (dist < 150 || e.hurt > 0.7) {
        e.state = 1; e.stateT = e.rng.range(1.3, 2.6);
        _p1.crossVectors(_toP, _wup).normalize(); if (!isFinite(_p1.x)) _p1.set(1, 0, 0); _p2.crossVectors(_toP, _p1);
        const a = e.rng.range(0, 6.283); e.breakDir.copy(_toP).multiplyScalar(-0.45).addScaledVector(_p1, Math.cos(a)).addScaledVector(_p2, Math.sin(a)).normalize();
      }
    } else {
      _face.copy(e.breakDir); speed *= 1.1;
      if (e.stateT < 0) { e.state = 0; e.stateT = e.rng.range(3, 6); }
    }
    // separation from neighbours (swarm spacing)
    const x = e.pos.x, y = e.pos.y, z = e.pos.z; this.grid.query(x - 60, y - 60, z - 60, x + 60, y + 60, z + 60, _cand);
    _t1.set(0, 0, 0);
    for (let i = 0; i < _cand.length; i++) { const o = _cand[i]; if (o === e || o.dead) continue; _t2.copy(e.pos).sub(o.pos); const d = _t2.length(); if (d < 55 && d > 0.01) _t1.addScaledVector(_t2, (55 - d) / (55 * d)); }
    _face.addScaledVector(_t1, 1.6).normalize();
    this._tryDodge(e, dt, dist);
    this._move(e, _face, speed, dt, 0, 0, 0);
    if (e.state === 0) this._gun(e, dt, dist, e.fwd.dot(_lead), EW.droneBolt, 0.985, 60, 820, 3, 0.11, 1.0, 2.0);
  }
  _aiFighter(e, dt, dist) {
    const P = this.player, ew = EW.fighterBolt; e.stateT -= dt;
    leadDir(_lead, e.pos, e.vel, P.pos, P.vel, ew.speed);
    let speed = e.speedMax;
    if (e.state === 0) {                                               // ATTACK: lead pursuit, match speed when close to stay on the tail
      const near = clamp((dist - 150) / 450, 0, 1);
      speed = lerp(Math.max(160, P.vel.length() * 0.95), e.speedMax, near);
      _face.copy(_lead);
      if (dist < 120 || (e.stateT < 0 && dist < 380) || e.hurt > 0.9) {
        e.state = 1; e.stateT = e.rng.range(1.7, 3.0);
        _p1.crossVectors(_toP, _wup); if (_p1.lengthSq() < 1e-4) _p1.set(1, 0, 0); _p1.normalize(); _p2.crossVectors(_toP, _p1);
        const a = e.rng.range(0, 6.283); e.breakDir.copy(_toP).multiplyScalar(-0.35).addScaledVector(_p1, Math.cos(a) * 0.9).addScaledVector(_p2, Math.sin(a) * 0.9).normalize();
      }
    } else {                                                           // BREAK: peel away, then come back around
      _face.copy(e.breakDir); speed = e.speedMax * 1.05;
      if (e.stateT < 0) { e.state = 0; e.stateT = e.rng.range(5, 9); }
    }
    this._tryDodge(e, dt, dist);
    this._move(e, _face, speed, dt, 0, 0, 0);
    if (e.state === 0) this._gun(e, dt, dist, e.fwd.dot(_lead), ew, 0.9965, 90, ew.speed * 1.4, 6, 0.1, 0.8, 1.7);
  }
  _aiGunship(e, dt, dist) {
    const P = this.player, ew = EW.heavy;
    leadDir(_lead, e.pos, e.vel, P.pos, P.vel, ew.speed);
    // circle the player at a standoff range (strafing), always keeping guns on target
    _p1.crossVectors(_toP, _wup); if (_p1.lengthSq() < 1e-4) _p1.set(1, 0, 0); _p1.normalize().multiplyScalar(e.orbitDir);
    const rad = clamp((dist - e.standoff) * 0.9, -e.speedMax, e.speedMax);
    _t1.copy(_toP).multiplyScalar(rad).addScaledVector(_p1, e.speedMax * 0.6);
    this._tryDodge(e, dt, dist * 2);
    this._move(e, _lead, 0, dt, _t1.x, _t1.y, _t1.z);
    const cosA = e.fwd.dot(_lead);
    this._gun(e, dt, dist, cosA, ew, 0.992, 150, ew.speed * 3.2, 2, 0.35, 1.3, 2.4);
    e.missileCd -= dt;
    if (e.missileCd <= 0 && dist > 250 && dist < 1500 && cosA > 0.75) {
      e.missileCd = e.rng.range(8, 13);
      for (let i = 0; i < 2; i++) this.timers.push({ t: 0.0 + i * 0.35, type: 'emissile', e, side: i ? -1 : 1 });
    }
  }
  _aiCruiser(e, dt, dist) {
    const P = this.player;
    // present the broadside while circling at standoff; turrets fire independently of the hull heading
    _p1.crossVectors(_toP, _wup); if (_p1.lengthSq() < 1e-4) _p1.set(1, 0, 0); _p1.normalize().multiplyScalar(e.orbitDir);
    const rad = clamp((dist - 1500) * 0.05, -e.speedMax, e.speedMax);
    _t1.copy(_toP).multiplyScalar(rad).addScaledVector(_p1, e.speedMax * 0.5);
    _face.copy(_p1).addScaledVector(_toP, 0.35).normalize();
    this._move(e, _face, 0, dt, _t1.x, _t1.y, _t1.z);
    // turrets
    if (dist < EW.turret.speed * 2.6) {
      for (let i = 0; i < e.turrets.length; i++) {
        const tu = e.turrets[i]; tu.cd -= dt; if (tu.cd > 0) continue;
        tu.cd = e.rng.range(0.45, 1.3) * (1.7 - e.skill);
        _hp.copy(tu.pos).applyQuaternion(e.qv).add(e.pos);
        leadDir(_lead, _hp, e.vel, P.pos, P.vel, EW.turret.speed);
        const ang = lerp(0.05, 0.01, e.skill), r = e.rng;
        _aim.copy(_lead); _aim.x += r.gauss() * ang; _aim.y += r.gauss() * ang; _aim.z += r.gauss() * ang; _aim.normalize();
        this._spawnProj(1, P_BOLT, EW.turret, _hp.x, _hp.y, _hp.z, _aim.x, _aim.y, _aim.z, e.vel, e, 0.62 + 0.45 * e.skill);
        this.fx.muzzle(_hp, _aim, 3.0, [1.6, 0.3, 0.12]);
        this.engine.emit('weapon:fire', { owner: e, group: 'primary', pos: _hp });
      }
    }
    // heavy ion beam (telegraphed, dodgeable)
    e.beamCd -= dt;
    if (!e.beam && e.beamCd <= 0 && dist < 2400 && dist > 400) {
      e.beamCd = e.rng.range(16, 24) * (1.4 - 0.6 * e.skill);
      const b = { owner: e, state: 0, t: 0, dir: new V3().copy(_toP), muz: new V3() }; e.beam = b; this.beams.push(b);
    }
    // hangar: launch drones
    e.hangarCd -= dt;
    if (e.hangarCd <= 0) {
      e.hangarCd = e.rng.range(16, 24);
      let alive = 0; for (const o of this.enemies) if (o.kind === 'drone' && !o.dead) alive++;
      if (alive < 7 && this.enemies.length < this.maxEnemies) for (let i = 0; i < 2; i++) {
        const d = this._spawn('drone', e.skill);
        d.pos.copy(e.pos).addScaledVector(e.fwd, e.halfLen + e.radius * 0.7).addScaledVector(_p1, (i ? -1 : 1) * 24); d.vel.copy(e.vel).addScaledVector(e.fwd, 160);
        this._orient(d, _toP); this._spawnFlash(d);
      }
    }
  }

  // =========================================================================================== beams
  _beamMuzzle(b, out) { const e = b.owner; return out.set(0, e.radius * 0.1, -(e.halfLen + e.radius * 0.95)).applyQuaternion(e.qv).add(e.pos); }
  _updateBeams(dt) {
    const P = this.player;
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i], e = b.owner;
      if (e.dead || !P.valid) { e.beam = null; this.beams.splice(i, 1); continue; }
      b.t += dt; this._beamMuzzle(b, b.muz);
      if (b.state === 0) {                                           // charge: track the player, lock for the last 0.7 s
        if (b.t < 1.9) { leadDir(_lead, b.muz, e.vel, P.pos, P.vel, 6000); const d = clamp(b.dir.angleTo(_lead), 0, 3); const k = d > 1e-4 ? Math.min(1, (0.55 * dt) / d) : 1; b.dir.lerp(_lead, k).normalize(); }
        if (b.t >= 2.6) { b.state = 1; b.t = 0; this.engine.emit('combat:beam', { entity: e }); this._sfx('alarm', b.muz, 1, 0.5); }
      } else if (b.state === 1) {                                    // fire
        // damage: distance from the player to the beam segment
        const L = 3600; _t1.copy(b.dir).multiplyScalar(L).add(b.muz);
        const d2 = segSegDist2(b.muz.x, b.muz.y, b.muz.z, _t1.x, _t1.y, _t1.z, P.pos.x, P.pos.y, P.pos.z, P.pos.x, P.pos.y, P.pos.z);
        const hit = d2 < (P.radius + 3.5) * (P.radius + 3.5); b.hit = hit;
        if (hit) { _imp.copy(b.dir).multiplyScalar(_s * L).add(b.muz); b.end = b.end || new V3(); b.end.copy(_imp); this.damage(P, 170 * dt * (0.8 + 0.5 * e.skill) * this.tune.damage, { point: _imp, source: e, beam: true }); if (this.rng.chance(0.5)) this.fx.sparks(_imp, b.dir, 3, { r: 6, g: 2.6, b: 1, speed: 160 }); }
        if (b.t >= 0.9) { b.state = 2; b.t = 0; }
      } else if (b.t >= 0.25) { e.beam = null; this.beams.splice(i, 1); }
    }
  }
  _drawBeam(b) {
    const fx = this.fx, m = b.muz, d = b.dir, L = 3600;
    const ex = m.x + d.x * L, ey = m.y + d.y * L, ez = m.z + d.z * L;
    if (b.state === 0) {
      const u = clamp(b.t / 2.6, 0, 1), pulse = 0.6 + 0.4 * Math.sin(b.t * (8 + u * 40));
      fx.push(T.SOFT, m.x, m.y, m.z, ex, ey, ez, 0.35 + 0.5 * u, 5, 0.5, 0.3, (0.12 + 0.5 * u * u) * pulse, 0, 0, 0, 0);
      fx.push(T.SOFT, m.x, m.y, m.z, m.x, m.y, m.z, 4 + 26 * u, 6, 1.0, 0.4, 0.5 + 1.2 * u, 0, 0, 0, 0);
      fx.push(T.GLINT, m.x, m.y, m.z, m.x, m.y, m.z, 14 + 60 * u, 5, 1.6, 0.8, 0.6 * u, 0, 0, 0, 0);
    } else if (b.state === 1) {
      const env = Math.min(1, b.t * 12) * (1 - Math.max(0, (b.t - 0.7) / 0.2));
      fx.push(T.SOFT, m.x, m.y, m.z, ex, ey, ez, 5.0 * env + 0.5, 7, 1.7, 0.7, 1.5, 0, 0, 0, 0);
      fx.push(T.SOFT, m.x, m.y, m.z, ex, ey, ez, 14 * env, 2.2, 0.5, 0.3, 0.6, 0, 0, 0, 0);
      fx.push(T.GLINT, m.x, m.y, m.z, m.x, m.y, m.z, 60 * env, 7, 3, 1.6, 1.4, 0, 0, 0, 0);
      if (b.hit && b.end) fx.push(T.SOFT, b.end.x, b.end.y, b.end.z, b.end.x, b.end.y, b.end.z, 24 * env, 8, 3, 1.2, 1.4, 0, 0, 0, 0);
    } else {
      const env = clamp(1 - b.t / 0.25, 0, 1);
      fx.push(T.SOFT, m.x, m.y, m.z, ex, ey, ez, 2.0 * env, 6, 1.3, 0.6, 1.0, 0, 0, 0, 0);
    }
  }

  // =========================================================================================== projectiles
  _buildGrid() {
    const g = this.grid; g.clear();
    for (let i = 0; i < this.enemies.length; i++) { const e = this.enemies[i]; if (e.dead) continue; e.fwd.set(0, 0, -1).applyQuaternion(e.quat); g.insert(e, e.radius + e.halfLen + 6); }
  }
  _updateProjectiles(dt) {
    const P = this.player, live = this.live;
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i];
      p.life -= dt; p.age += dt; p.prev.copy(p.pos);
      if (p.kind === P_MISSILE) this._guide(p, dt);
      p.pos.x += p.vel.x * dt; p.pos.y += p.vel.y * dt; p.pos.z += p.vel.z * dt;
      if (p.kind === P_MISSILE) this._trail(p, dt);
      let done = false;
      if (p.life <= 0) { done = true; if (p.kind === P_MISSILE && !p.dud) this._detonate(p, p.pos); }
      else if (p.team === 0) done = this._hitEnemies(p);
      else done = this._hitPlayer(p, P);
      if (done) { if (p.kind === P_MISSILE && p.team === 1) this.nEnemyMissiles--; live[i] = live[live.length - 1]; live.pop(); this.free.push(p); }
    }
  }
  _hitEnemies(p) {
    const ax = p.prev.x, ay = p.prev.y, az = p.prev.z, bx = p.pos.x, by = p.pos.y, bz = p.pos.z, pad = p.hitR + 2;
    this.grid.query(Math.min(ax, bx) - pad, Math.min(ay, by) - pad, Math.min(az, bz) - pad, Math.max(ax, bx) + pad, Math.max(ay, by) + pad, Math.max(az, bz) + pad, _cand);
    const segLen = Math.hypot(bx - ax, by - ay, bz - az) || 1e-6;
    let best = null, bt = 1e30, bd2 = 0;
    for (let i = 0; i < _cand.length; i++) {
      const e = _cand[i]; if (e.dead) continue;
      const hx = e.fwd.x * e.halfLen, hy = e.fwd.y * e.halfLen, hz = e.fwd.z * e.halfLen;
      const d2 = segSegDist2(ax, ay, az, bx, by, bz, e.pos.x - hx, e.pos.y - hy, e.pos.z - hz, e.pos.x + hx, e.pos.y + hy, e.pos.z + hz);
      const R = e.radius + p.hitR;
      if (d2 <= R * R) { const along = Math.max(0, _s * segLen - Math.sqrt(R * R - d2)); if (along < bt) { bt = along; best = e; bd2 = d2; } }
    }
    // enemy missiles can be shot down
    let mHit = null, mt = bt;
    if (this.nEnemyMissiles > 0 && (!p.kind || p.kind === P_BOLT)) {
      const live = this.live;
      for (let i = 0; i < live.length; i++) {
        const m = live[i]; if (m.kind !== P_MISSILE || m.team !== 1) continue;
        const d2 = segSegDist2(ax, ay, az, bx, by, bz, m.pos.x, m.pos.y, m.pos.z, m.pos.x, m.pos.y, m.pos.z);
        if (d2 < 16) { const along = _s * segLen; if (along < mt) { mt = along; mHit = m; } }
      }
    }
    if (mHit) { _imp.copy(mHit.pos); mHit.life = -1; mHit.dud = true; this.fx.explosion(_imp, 12); this.fx.sparks(_imp, _dn.copy(mHit.vel).normalize(), 10, { speed: 120 }); return true; }
    if (!best) return false;
    const k = bt / segLen; _imp.set(ax + (bx - ax) * k, ay + (by - ay) * k, az + (bz - az) * k);
    if (p.kind === P_MISSILE) { p.dud = true; this._detonate(p, _imp, false, best); return true; }
    _nrm.copy(_imp).sub(best.pos).normalize();
    this.damage(best, p.dmg, { source: 'player', byPlayer: true, point: _imp, dir: _nrm, color: p.tint });
    return true;
  }
  _hitPlayer(p, P) {
    if (!P.valid || P.dead) return false;
    if (p.kind === P_MISSILE) {
      _t1.copy(P.pos).sub(p.pos); if (_t1.length() < P.radius + 11) { this._detonate(p, p.pos, false, P); return true; }
      return false;
    }
    const d2 = segSegDist2(p.prev.x, p.prev.y, p.prev.z, p.pos.x, p.pos.y, p.pos.z, P.pos.x, P.pos.y, P.pos.z, P.pos.x, P.pos.y, P.pos.z);
    const R = P.radius + p.hitR;
    if (d2 > R * R) return false;
    const segLen = Math.hypot(p.pos.x - p.prev.x, p.pos.y - p.prev.y, p.pos.z - p.prev.z) || 1e-6;
    const along = Math.max(0, _s * segLen - Math.sqrt(R * R - d2)), k = along / segLen;
    _imp.set(p.prev.x + (p.pos.x - p.prev.x) * k, p.prev.y + (p.pos.y - p.prev.y) * k, p.prev.z + (p.pos.z - p.prev.z) * k);
    this.damage(P, p.dmg, { source: p.owner, point: _imp });
    return true;
  }
  _guide(p, dt) {
    p.speed = Math.min(p.speedMax, p.speed + p.accel * dt);
    if (p.target && p.target.dead) p.target = null;
    p.reacq -= dt;
    if (!p.target && p.team === 0 && p.reacq <= 0) { p.reacq = 0.25; _t1.copy(p.vel).normalize(); p.target = this.pickTarget(p.pos, _t1, 0.5, 3500); }
    _t1.copy(p.vel); const sp = _t1.length() || 1; _t1.multiplyScalar(1 / sp);
    if (p.target && p.age > 0.18) {
      const tp = p.target.pos, tv = p.target.vel;
      _t2.copy(tp).sub(p.pos); const d = _t2.length();
      _t2.addScaledVector(tv, clamp(d / Math.max(200, p.speed), 0, 1.4) * 0.8);       // lead the target
      _t2.normalize();
      const ang = Math.acos(clamp(_t1.dot(_t2), -1, 1)), k = ang > 1e-5 ? Math.min(1, (p.turn * dt) / ang) : 1;
      _t1.lerp(_t2, k).normalize();
    }
    p.vel.copy(_t1).multiplyScalar(p.speed);
  }
  /** continuous exhaust trail: puffs interpolated along this frame's path so there are no gaps at any speed */
  _trail(p, dt) {
    const sp = p.vel.length() || 1, ix = p.vel.x / sp, iy = p.vel.y / sp, iz = p.vel.z / sp;
    p.trailT -= dt;
    for (let n = 0; p.trailT <= 0 && n < 14; n++) {
      const over = -p.trailT;
      this.fx.emit(T.SOFT, p.pos.x - p.vel.x * over - ix * 4.6, p.pos.y - p.vel.y * over - iy * 4.6, p.pos.z - p.vel.z * over - iz * 4.6, 0, 0, 0, 0.9, 2.0, 0.5,
        p.cr * 0.4, p.cg * 0.3, p.cb * 0.28, 0.7, 1.5, 0.3);
      p.trailT += 0.005;
    }
  }
  /** missile detonation with area damage. `direct` = entity hit directly (gets full damage) */
  _detonate(p, at, silent, direct) {
    const R = p.radius || 30;
    _sp.copy(at);                                                        // `at` may alias a scratch vector that damage() paths touch
    this.fx.explosion(_sp, 9 + R * 0.38);
    if (p.dmg <= 0 && p.splash <= 0) return;
    if (p.team === 0) {
      const list = this.enemies;
      for (let i = 0; i < list.length; i++) {
        const e = list[i]; if (e.dead) continue;
        const d = Math.max(0, e.pos.distanceTo(_sp) - e.radius);
        if (e === direct) this.damage(e, p.dmg, { source: 'player', byPlayer: true, point: _t2.copy(_sp), color: p.tint });
        else if (d < R) this.damage(e, p.splash * (1 - d / R), { source: 'player', byPlayer: true, point: _t2.copy(_sp).sub(e.pos).normalize().multiplyScalar(e.radius).add(e.pos), color: p.tint });
      }
    } else {
      const P = this.player; if (!P.valid) return;
      const d = Math.max(0, P.pos.distanceTo(_sp) - P.radius);
      if (d < R) this.damage(P, direct === P ? p.dmg : p.splash * (1 - d / R), { point: _t2.copy(_sp), source: p.owner });
    }
  }

  // =========================================================================================== timers & director
  _updateTimers(dt) {
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const m = this.timers[i]; m.t -= dt; if (m.t > 0) continue;
      this.timers.splice(i, 1);
      if (m.type === 'dispose') { try { if (m.m.dispose) m.m.dispose(); } catch (_) { /* optional */ } continue; }
      if (m.type === 'boom') { _hp.set(m.x, m.y, m.z); this.fx.explosion(_hp, m.size); continue; }
      if (m.type === 'emissile' && !m.e.dead && this.player.valid) {
        const e = m.e; this._gunWorld(e, m.side > 0 ? 0 : 1, _hp); _t1.copy(e.fwd);
        _t1.x += m.side * 0.25; _t1.normalize();
        this._spawnMissile(1, EW.missile, _hp.x, _hp.y, _hp.z, _t1, e.vel, this.player, e, 0.62 + 0.4 * e.skill);
        this.fx.muzzle(_hp, _t1, 4.5, [2.5, 0.8, 0.3]); this._sfx('missile', _hp, 0.8, 0.2); this.engine.emit('weapon:fire', { owner: e, group: 'secondary', pos: e.pos });
      }
    }
  }
  _updateDirector(dt) {
    const d = this.director, P = this.player; if (!d.enabled || !P.valid || P.dead) return;
    if (P.mode !== 'combat') return;
    const g = typeof window !== 'undefined' ? window.__game : null;        // integrated game: only while actually playing, never in QA/capture runs
    if (g && !d.force && !(g.state === 'play' && !(g.params && g.params.automation))) return;
    const sys = this.engine.world && this.engine.world.system, danger = d.dangerOverride ?? (sys && sys.desc ? sys.desc.danger : 0.4);
    if (danger < 0.04) return;
    const alive = this.enemies.length;
    d.timer -= dt * (alive === 0 ? 1.8 : alive < 4 ? 1 : 0.2);
    if (d.timer > 0 || alive >= d.maxAlive) return;
    const rng = this.rng, diff = clamp(danger * 0.75 + Math.min(0.2, d.wave * 0.04) + rng.range(-0.05, 0.1), 0, 1);   // escalation is capped: system danger stays the main driver
    d.wave++; d.timer = rng.range(34, 70) * (1.25 - danger * 0.5);
    let kinds, count = Math.min(14, Math.round(3 + diff * 6 + Math.min(3, d.wave * 0.3)));
    if (diff < 0.3) kinds = ['drone', 'drone', 'drone', 'fighter'];
    else if (diff < 0.45) { kinds = ['fighter', 'drone', 'fighter', 'drone', 'gunship']; count = Math.min(count, 7); }
    else if (diff < 0.70) { kinds = ['gunship', 'fighter', 'drone', 'fighter', 'drone']; count = Math.min(count, 8); }
    else { kinds = ['fighter', 'gunship', 'drone', 'gunship', 'fighter']; count = Math.min(count, 8); if (diff >= 0.82 && d.wave % 4 === 0) this.spawnWave({ center: this._waveCenter(2200), count: 1, kinds: ['cruiser'], difficulty: diff }); }
    this.spawnWave({ center: this._waveCenter(1500), count, kinds, difficulty: diff });
  }
  _waveCenter(dist) {
    const P = this.player, rng = this.rng; P.fwd.set(0, 0, -1).applyQuaternion(P.quat);
    const a = rng.range(-1, 1) * 0.9, b = rng.range(-0.4, 0.4); _p1.crossVectors(P.fwd, _wup).normalize(); _p2.crossVectors(_p1, P.fwd);
    return new V3().copy(P.pos).addScaledVector(P.fwd, dist * Math.cos(a)).addScaledVector(_p1, dist * Math.sin(a)).addScaledVector(_p2, dist * b);
  }
}
