// WP-F: the player ship - 6-DOF flight model, modes (combat/cruise/atmo/landed/warp/dead), gravity/drag/reentry heat, ground contact & landing.
// Pure maths on THREE vectors (no DOM) so it can also be exercised from Node. Deterministic: only uses dt / engine.time.
// Ship-local frame: forward = -Z, up = +Y, right = +X.  angVel is in SHIP-LOCAL rad/s: x = pitch(+ nose up), y = yaw(+ nose left), z = roll(+ left wing down... i.e. CCW seen from behind).
import * as THREE from 'three';
import { makeFakeWorld } from './fake-world.js';
import { buildPlaceholderShip } from './placeholder-ship.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

/** Every number the flight feel depends on. Meters / seconds. */
export const TUNE = {
  hMax: 1 / 120,
  throttleUp: 0.75, throttleDown: 1.1,
  combat: { vMax: 420, boostMul: 2.2, vStrafe: 170, vLift: 170, aFwd: 240, aBoost: 600, aLat: 180, aBrake: 480, kv: 3.6, vBack: 0.3 },
  rot: { pitch: 1.25, yaw: 0.95, roll: 2.3, tau: 0.12, cruiseK: 0.35, pitchSign: 1, yawSign: 1, rollSign: 1 },
  cruise: { vMax: 2.0e8, a0: 700, k: 0.9, capK: 0.35, vMin: 40 },
  atmo: { enterAlt: 8.0e4, exitAlt: 1.0e5, v0: 650, vCap: 3500, aFwd: 250, aBoost: 540, aLat: 180, vStrafe: 150, vLift: 130, Cd: 5.2e-4, bankMax: 0.62, bankK: 3.2, levelK: 2.2 },
  energy: { boostDrain: 24, regen: 15, regenDelay: 1.0 },
  shield: { regen: 9, delay: 3.5 },
  land: { maxImpact: 9, maxSlide: 30, maxTilt: 0.7, gearDeployAlt: 140, gearDeploySpeed: 110, gearRate: 0.6 }, // gearRate matches WP-E's ShipModel animation (0.6/s)
  soi: 40, // reference-body sphere of influence, in body radii
  heat: { q0: 3e8, q1: 3e9 },
};

const AVOID_T = [0.4, 0.8, 1.3, 1.9, 2.6, 3.3];   // look-ahead horizons (s) of the assist terrain avoidance
const ACTION_NAMES = ['thrustFwd', 'thrustBack', 'strafeL', 'strafeR', 'up', 'down', 'rollL', 'rollR', 'pitch', 'yaw', 'boost', 'brake', 'gear', 'assist', 'cruise', 'camera', 'interact'];

/** Read one action value from engine.input regardless of which accessor shape WP-A ended up with. */
export function readAction(inp, name) {
  if (!inp) return 0;
  let v;
  if (typeof inp.get === 'function') v = inp.get(name);
  else if (typeof inp.value === 'function') v = inp.value(name);
  else if (typeof inp.axis === 'function') v = inp.axis(name);
  else if (inp.actions && name in inp.actions) v = inp.actions[name];
  else if (inp.state && name in inp.state) v = inp.state[name];
  else v = inp[name];
  return v === true ? 1 : +v || 0;
}

// scratch (no per-frame allocation)
const _qi = new Q4(), _dq = new Q4(), _qa = new Q4(), _qb = new Q4();
const _vl = new V3(), _al = new V3(), _w = new V3(), _f = new V3(), _r = new V3(), _u = new V3(), _a = new V3(), _b = new V3(), _n = new V3();
const _m4 = new THREE.Matrix4(), _ax = new V3(0, 1, 0), _Z = new V3(0, 0, -1), _X = new V3(1, 0, 0), _Y = new V3(0, 1, 0);

export class Player {
  constructor(engine, opts = {}) {
    this.engine = engine;
    this.opts = opts;
    this.buildPlayerShip = opts.buildPlayerShip || null;
    this.tier = opts.tier || 1;
    this.time = 0;
    this.ship = {
      pos: new V3(), vel: new V3(), quat: new Q4(), angVel: new V3(), mode: 'combat',
      throttle: 0, boosting: false, gearDown: false, speed: 0, altitude: Infinity, nearest: null,
      // extras (HUD / other WPs)
      assist: true, gear: 0, heat: 0, density: 0, groundAlt: Infinity, vertSpeed: 0, gForce: 0, up: new V3(0, 1, 0), g: new V3(), body: null,
    };
    this.stats = { hull: 100, hullMax: 100, shield: 100, shieldMax: 100, energy: 100, energyMax: 100, warpCharge: 0 };
    this.mods = { speed: 1, agility: 1, shield: 1, hull: 1, energy: 1 };
    this.model = null;
    this.ctl = { fwd: 0, back: 0, reverse: 0, strafe: 0, lift: 0, pitch: 0, yaw: 0, roll: 0, boost: false, brake: false };
    this.override = {};            // scripted action values (persist until cleared) - also what engine.input.inject() maps to when A has no inject
    this.prevAct = {};
    this.carry = new V3();         // displacement applied this frame because the reference body moved (other WPs may add it to their entities)
    this.ref = null; this.refCenter = new V3(); this.refQuat = new Q4();
    this.cruiseWanted = false;
    this.gearWanted = false;
    this.attach = null;            // when landed: { body, localPos, localQuat }
    this.fake = makeFakeWorld([]);
    this.ground = { altitude: 0, groundAlt: 0, seaAlt: null, normal: new V3(0, 1, 0), up: new V3(0, 1, 0), biome: 0, onWater: false };
    this.guide = { active: false, vd: new V3(), qd: new Q4(), tau: 0.9, rotK: 2.2, rateMax: 1.4, hasQ: false };
    this.spawn = { pos: new V3(), quat: new Q4() };
    this.shieldDelay = 0; this.energyDelay = 0; this.hitTimer = 0; this.landedAt = -1e9; this.modeTime = 0;
    this._lastModsT = -1e9; this.events = [];
    this.impact = 0;              // last contact impact speed (HUD/audio)
    this._crashT = -1e9; this._avoidA = 0;
    this._gp = { altitude: 0, groundAlt: 0, seaAlt: null, normal: new V3(0, 1, 0), up: new V3(0, 1, 0), biome: 0, onWater: false };
    this.camera = null; this.autopilot = null; this.warpCtl = null; // assigned by installPlayer
    this.setTier(this.tier, true);
  }

  get world() { return this.engine.world || this.fake; }

  // ---- public API (contract 4.6) --------------------------------------------------------------------------------------------
  setTier(n, silent) {
    this.tier = clamp(Math.round(n), 1, 5);
    const old = this.model;
    const build = this.buildPlayerShip || (this.engine.shipBuilders && this.engine.shipBuilders.buildPlayerShip);
    let m = null;
    if (build) { try { m = build({ tier: this.tier, seed: 1 }); } catch (e) { console.warn('[player] ship builder failed, using placeholder:', e && e.message); } }
    this.model = m || buildPlaceholderShip({ tier: this.tier });
    if (old) { old.group.removeFromParent(); if (old.dispose) old.dispose(); }
    this.engine.scene.add(this.model.group);
    this._gearApplied = null; this._thrApplied = -1; this._boostApplied = null; this._shApplied = -1; this._cockApplied = null;
    if (this.model.setGear) this.model.setGear(this.ship.gear > 0.5 ? 1 : 0);
    this.tierScale = [1, 1.07, 1.15, 1.25, 1.38][this.tier - 1];
    if (!silent) this.engine.emit && this.engine.emit('player:tier', { tier: this.tier });
  }

  /** opts.cruise = true: start in cruise mode (e.g. a teleport into a high-orbit / approach pose). */
  teleport(pos, quat, vel, opts) {
    const s = this.ship, stt = this.stats; this._avoidA = 0;
    const hfx = this.engine.post && this.engine.post.fx; if (hfx) hfx.hit = 0;                // no leftover red wash after a jump / respawn
    if (s.mode === 'dead' || stt.hull <= 0) {                                   // scenarios / film jumps never start dead
      stt.hull = stt.hullMax; stt.shield = stt.shieldMax; stt.energy = stt.energyMax; this.shieldDelay = 0; s.heat = 0; s.mode = 'combat'; this._crashT = -1e9;
      if (this.model && this.model.setDamage) this.model.setDamage(0);
      this.engine.emit('player:revived', {});
    }
    if (opts && opts.cruise) this.cruiseWanted = true;
    s.pos.copy(pos);
    if (quat) s.quat.copy(quat);
    if (vel) s.vel.copy(vel); else s.vel.set(0, 0, 0);
    s.angVel.set(0, 0, 0);
    if (s.mode === 'landed' || s.mode === 'warp') s.mode = 'combat';
    this.attach = null; this.ref = null; this.carry.set(0, 0, 0);
    this.spawn.pos.copy(s.pos); this.spawn.quat.copy(s.quat);
    this._env(); this._updateRef(); this._env(); this._pickMode(true); // _updateRef converts the (universe) velocity into the reference-body frame
    this.hist = null;
    if (this.camera) this.camera.snap();
  }

  damage(amount, dirLocal) {
    const s = this.ship, st = this.stats;
    if (s.mode === 'dead' || !(amount > 0)) return;
    const absorbed = Math.min(st.shield, amount);
    st.shield -= absorbed;
    const hullHit = amount - absorbed;
    st.hull -= hullHit;
    this.shieldDelay = TUNE.shield.delay;
    if (absorbed > 0 && this.model && this.model.hitShield) this.model.hitShield(dirLocal || _Z, Math.min(1, absorbed / 30));
    const fx = this.engine.post && this.engine.post.fx;
    if (fx) fx.hit = Math.max(fx.hit, Math.min(1, 0.3 + hullHit / 40));
    if (this.camera) this.camera.shake(Math.min(1.2, 0.25 + amount / 60));
    this.engine.emit('player:hit', { amount });
    if (st.hull <= 0) { st.hull = 0; this._destroy(); }
  }

  respawn() {
    const s = this.ship, st = this.stats;
    st.hull = st.hullMax; st.shield = st.shieldMax; st.energy = st.energyMax;
    s.mode = 'combat'; s.vel.set(0, 0, 0); s.angVel.set(0, 0, 0); s.throttle = 0; this.attach = null;
    s.pos.copy(this.spawn.pos); s.quat.copy(this.spawn.quat);
    if (this.model && this.model.setDamage) this.model.setDamage(0);
    const hfx = this.engine.post && this.engine.post.fx; if (hfx) hfx.hit = 0;
    this.ref = null; this._env(); this._updateRef(); s.vel.set(0, 0, 0); this._pickMode(true);   // at rest relative to the body
    if (this.camera) this.camera.snap();
  }

  /** Scripted control: player.inject({thrustFwd:1, yaw:-0.3}) - same names as engine.input actions. Persistent until set to 0 / cleared. */
  inject(obj) { if (obj === null) { this.override = {}; return; } for (const k in obj) { if (obj[k] === null || obj[k] === undefined) delete this.override[k]; else this.override[k] = obj[k]; } }

  snapshot() {
    const s = this.ship;
    return { t: +this.engine.time.toFixed(2), mode: s.mode, pos: s.pos.toArray(), speed: +s.speed.toFixed(2), alt: +(s.altitude).toFixed(1), gAlt: +(s.groundAlt).toFixed(1), vs: +s.vertSpeed.toFixed(2),
      thr: +s.throttle.toFixed(2), heat: +s.heat.toFixed(2), rho: +s.density.toFixed(4), gear: +s.gear.toFixed(2), hull: +this.stats.hull.toFixed(1), g: +s.gForce.toFixed(2) };
  }

  // ---- system hooks ---------------------------------------------------------------------------------------------------------
  update(dt, engine) {
    this.time += dt;
    if (!(dt > 0)) { this._env(); return; }
    const pfx = this.engine.post && this.engine.post.fx;                  // red hit wash: only damage() raises it, so it must decay here (exp(-3 t), 0 below 0.005)
    if (pfx && pfx.hit > 0) { pfx.hit *= Math.exp(-dt * 3.0); if (pfx.hit < 0.005) pfx.hit = 0; }
    this._refreshMods();
    this._readControls(dt);
    const s = this.ship;
    if (s.mode !== 'landed' && s.mode !== 'warp') this._applyCarry();      // ride with the reference body BEFORE measuring altitude / ground
    this._env();
    this._updateRef();
    if (this.warpCtl && this.warpCtl.update(dt)) { this._post(dt); return; }
    if (s.mode === 'landed') { if (this.autopilot) this.autopilot.update(dt); this._stepLanded(dt); this._post(dt); return; }
    this._pickMode(false);
    this._groundAvoid(dt);
    if (this.autopilot) this.autopilot.update(dt);
    const n = Math.max(1, Math.ceil(dt / TUNE.hMax - 1e-6)), h = dt / n;
    _a.copy(s.vel);
    for (let i = 0; i < n; i++) this._substep(h);
    s.gForce = _a.sub(s.vel).length() / dt / 9.81; // coarse: |dv|/dt in g (includes gravity trim)
    this._post(dt);
  }

  sync(engine) {
    const m = this.model; if (!m) return;
    engine.rel(this.ship.pos, m.group.position);
    m.group.quaternion.copy(this.ship.quat);
    m.group.visible = !(this.camera && this.camera.hideShip);
  }

  // ---- input ----------------------------------------------------------------------------------------------------------------
  _get(n) { const ov = this.override; return n in ov ? ov[n] : readAction(this.engine.input, n); }
  _edge(n) { const v = this._get(n), was = this.prevAct[n] || 0; this.prevAct[n] = v; return v > 0.5 && was <= 0.5; }

  _readControls(dt) {
    const c = this.ctl, s = this.ship, R = TUNE.rot;
    c.fwd = clamp(this._get('thrustFwd'), 0, 1); c.back = clamp(this._get('thrustBack'), 0, 1);
    c.strafe = clamp(this._get('strafeR') - this._get('strafeL'), -1, 1);
    c.lift = clamp(this._get('up') - this._get('down'), -1, 1);
    c.roll = clamp(this._get('rollR') - this._get('rollL'), -1, 1) * R.rollSign;
    c.pitch = clamp(this._get('pitch'), -1, 1) * R.pitchSign;
    c.yaw = clamp(this._get('yaw'), -1, 1) * R.yawSign;
    c.brake = this._get('brake') > 0.5;
    const wantBoost = this._get('boost') > 0.5;
    if (this._edge('gear')) this.gearWanted = !this.gearWanted;
    if (this._edge('assist')) s.assist = !s.assist;
    if (this._edge('cruise')) this.cruiseWanted = !this.cruiseWanted;
    if (this._edge('camera') && this.camera) this.camera.cycle();
    this._edge('interact');
    // throttle is persistent (set-and-forget); brake kills it; reverse thrust only once throttle is at zero
    if (s.mode !== 'warp') {
      if (c.brake) s.throttle = Math.max(0, s.throttle - 2.6 * dt);
      else s.throttle = clamp(s.throttle + (c.fwd * TUNE.throttleUp - c.back * TUNE.throttleDown) * dt, 0, 1);
    }
    c.reverse = (s.throttle <= 0.001 && c.back > 0.2 && !c.brake) ? c.back : 0;
    // boost: needs energy; the model's afterburner
    const canBoost = this.stats.energy > 4 && s.mode !== 'cruise' && s.mode !== 'landed' && s.mode !== 'dead';
    s.boosting = wantBoost && canBoost && (c.fwd > 0 || s.throttle > 0.05 || this.guide.active);
    c.boost = s.boosting;
  }

  _refreshMods() {
    if (this.engine.time - this._lastModsT < 0.5) return;
    this._lastModsT = this.engine.time;
    const g = this.engine.game, m = g && g.mods ? g.mods() : null, M = this.mods, ts = this.tierScale || 1;
    M.speed = ts * ((m && m.speed) || 1); M.agility = 1 + (ts - 1) * 0.6; M.shield = (m && m.shield) || 1; M.hull = (m && m.hull) || 1; M.energy = (m && m.energy) || 1;
    const st = this.stats;
    const hm = 100 * ts * M.hull, sm = 100 * ts * M.shield, em = 100 * M.energy;
    if (st.hullMax !== hm) { st.hull *= hm / st.hullMax; st.hullMax = hm; }
    if (st.shieldMax !== sm) { st.shield *= sm / st.shieldMax; st.shieldMax = sm; }
    if (st.energyMax !== em) { st.energy *= em / st.energyMax; st.energyMax = em; }
  }

  // ---- environment ----------------------------------------------------------------------------------------------------------
  _env() {
    const s = this.ship, w = this.world;
    const near = w.nearestBody ? w.nearestBody(s.pos) : null;
    s.nearest = near || null;
    s.altitude = near ? near.altitude : Infinity;
    s.body = near ? near.body : null;
    // refine with the true terrain when close and the planet part can answer (D1's nearestBody may only know the sphere)
    if (near && near.altitude < 4e4 && w._fake) {
      const g = this._groundAt(near.body, this.ground);
      s.altitude = near.altitude = g.altitude;
    }
    s.groundAlt = s.altitude;
    if (w.gravityAt) w.gravityAt(s.pos, s.g); else s.g.set(0, 0, 0);
    s.gMag = s.g.length();
    if (near) {
      _u.copy(s.pos).sub(near.body.centerUniv).normalize(); s.up.copy(_u);
    } else if (s.gMag > 1e-6) s.up.copy(s.g).multiplyScalar(-1 / s.gMag);
    const atm = w.atmosphereAt ? w.atmosphereAt(s.pos) : null;
    s.density = atm ? atm.density : 0;
    s.speed = s.vel.length();
    s.vertSpeed = s.vel.dot(s.up);
  }

  /** (1) BEFORE _env(): move the ship with its reference body. Translation always; rotation (co-rotation with the surface / air, so ship velocity is
   *  relative to the ground) fades in below the atmosphere. Exact for any D1 timeScale (uses the body's real pose deltas, axis-angle form so tiny spins count). */
  _applyCarry() {
    const s = this.ship, ref = this.ref;
    if (!ref) { this.carry.set(0, 0, 0); return; }
    this.carry.copy(ref.centerUniv).sub(this.refCenter);
    s.pos.add(this.carry);
    if (ref.kind !== 'star') {
      const atm = ref.desc && ref.desc.atmosphere, H = (atm && atm.height) || 4e4;
      const w = smooth(H, H * 0.3, s.altitude);                      // previous frame's altitude (Infinity -> 0 -> no rotation carry in space)
      if (w > 0) {
        _qi.copy(this.refQuat).invert();
        _dq.copy(ref.quat).multiply(_qi);                              // world-space rotation of the body since last frame
        const sh = Math.sqrt(_dq.x * _dq.x + _dq.y * _dq.y + _dq.z * _dq.z);
        if (sh > 1e-13) {
          _ax.set(_dq.x / sh, _dq.y / sh, _dq.z / sh);
          _qa.setFromAxisAngle(_ax, 2 * Math.atan2(sh, _dq.w) * w);
          _a.copy(s.pos).sub(ref.centerUniv).applyQuaternion(_qa);
          s.pos.copy(ref.centerUniv).add(_a);
          s.vel.applyQuaternion(_qa);
          s.quat.premultiply(_qa);
        }
      }
    }
    this.refCenter.copy(ref.centerUniv); this.refQuat.copy(ref.quat);
  }

  /** (2) AFTER _env(): choose the reference body (nearest inside 40 radii, a star inside 6) and convert the velocity frame when it changes. */
  _updateRef() {
    const s = this.ship, near = s.nearest, T = TUNE;
    let ref = null;
    if (near && near.body) {
      const lim = near.body.kind === 'star' ? 6 : T.soi;
      if (near.dist < near.body.radius * lim) ref = near.body;
    }
    if (ref === this.ref) return;
    if (this.ref && this.ref.velUniv) s.vel.add(this.ref.velUniv);
    if (ref && ref.velUniv) s.vel.sub(ref.velUniv);
    this.ref = ref;
    this.carry.set(0, 0, 0);
    if (ref) { this.refCenter.copy(ref.centerUniv); this.refQuat.copy(ref.quat); this.engine.emit('body:approach', { body: ref }); }
  }

  _pickMode(force) {
    const s = this.ship, T = TUNE, near = s.nearest;
    if (s.mode === 'warp' || s.mode === 'dead' || s.mode === 'landed') return;
    const alt = near ? near.altitude : Infinity;
    const planetary = near && near.body.kind !== 'star';
    const enterAlt = planetary ? this._entryAlt(near.body) : T.atmo.enterAlt, exitAlt = Math.max(T.atmo.exitAlt, enterAlt * 1.25);   // planetary flight starts at the (game-scale) top of the atmosphere
    let m = s.mode;
    if (m === 'atmo') { if (alt > exitAlt || !planetary) m = 'combat'; }
    else if (planetary && alt < enterAlt) m = 'atmo';
    else if (m === 'cruise' && !this.cruiseWanted) m = 'combat';
    else if (m === 'combat' && this.cruiseWanted && !this.guide.active) m = 'cruise';
    if (m === 'atmo') this.cruiseWanted = false;
    if (m !== s.mode) this._setMode(m);
  }

  _setMode(m) {
    const s = this.ship, old = s.mode;
    s.mode = m; this.modeTime = 0;
    if (m === 'cruise') s.throttle = 1;
    if (m === 'atmo' && old === 'cruise') s.throttle = clamp(s.speed / this._atmoVmax(), 0.15, 1);
    if (old === 'cruise' && m === 'combat') s.throttle = clamp(s.speed / TUNE.combat.vMax / (this.mods.speed || 1), 0, 1);
    this.engine.emit('player:mode', { mode: m, from: old });
  }

  /** Game-scale 'top of the atmosphere' used for planetary-flight mode, plasma onset and the cruise-cap taper: >= 100 km for any planet with an atmosphere
   *  (real atmospheres here are only ~50-140 km tall, but the entry experience should start high), 80 km for airless bodies. */
  _entryAlt(body) {
    const atm = body && body.desc && body.desc.atmosphere;
    return atm ? Math.max(1.0e5, 1.2 * (atm.height || 0)) : TUNE.atmo.enterAlt;
  }

  _atmoVmax() {
    const A = TUNE.atmo, rho = Math.max(this.ship.density, 0.02);
    return clamp(A.v0 / Math.sqrt(rho), A.v0, A.vCap) * this.mods.speed;
  }

  _cruiseCap() {
    const C = TUNE.cruise, near = this.ship.nearest;
    let cap = C.vMax;
    if (near) {
      const alt = Math.max(near.altitude, 0), rule = Math.max(C.vMin, alt * C.capK);           // seamless descent rule (contract 4.6): clamp(alt*0.35, 40, vmax)
      const atm = near.body && near.body.desc && near.body.desc.atmosphere;
      if (atm) {                                                                                  // atmospheric body: taper to ~3.5 km/s at the top of the atmosphere so entry is survivable
        const Ha = this._entryAlt(near.body), f = smooth(Ha, 2.2 * Ha, alt);
        cap = Math.min(cap, rule * f + Math.min(rule, 3500) * (1 - f));
      } else cap = Math.min(cap, rule);
    }
    return cap;
  }

  // ---- integration ----------------------------------------------------------------------------------------------------------
  _substep(h) {
    const s = this.ship, g = this.guide;
    if (s.mode === 'landed') return;                      // touched down earlier in this frame's substeps
    if (s.mode === 'dead') { this._stepDead(h); return; }
    const guided = g.active && s.mode !== 'cruise';
    if (guided) this._guideStep(h); else {
      this._rotate(h);
      if (s.mode === 'cruise') this._stepCruise(h); else this._stepThrust(h);
    }
    s.pos.addScaledVector(s.vel, h);
    if (s.nearest && s.nearest.altitude < 6000 + s.speed * 0.5) this._collide(h);
  }

  _rotate(h) {
    const s = this.ship, c = this.ctl, R = TUNE.rot;
    let k = this.mods.agility;
    if (s.mode === 'cruise') k *= R.cruiseK;
    else if (s.mode === 'atmo') k *= 1 / (1 + Math.pow(s.speed / 900, 2) * 0.55);
    const pr = R.pitch * k, yr = R.yaw * k, rr = R.roll * k;
    let rollIn = c.roll;
    _w.set(c.pitch * pr, -c.yaw * yr, -rollIn * rr);
    if (s.mode === 'atmo' && s.assist) {
      // level turns: yaw about the local vertical (not the banked ship axis), so banking never drops the nose
      _r.copy(s.up).applyQuaternion(_qi.copy(s.quat).invert());
      _w.x = c.pitch * pr - c.yaw * yr * _r.x; _w.y = -c.yaw * yr * _r.y;
    }
    if (s.mode === 'atmo' && s.assist && Math.abs(rollIn) < 0.05) {
      // coordinated turns + auto-level: roll toward a bank angle proportional to yaw input, relative to the local horizon
      _r.set(1, 0, 0).applyQuaternion(s.quat);
      const phi = Math.asin(clamp(_r.dot(s.up), -1, 1));            // + when the right wing is up
      const phiD = -c.yaw * TUNE.atmo.bankMax;
      _w.z = clamp(TUNE.atmo.bankK * (phiD - phi), -rr, rr);
    }
    if (this._avoidA > 0 && s.mode === 'atmo' && s.assist) _w.x += Math.min(1, this._avoidA / 120) * pr * 0.8;   // nose up with the pull-up
    if (s.assist) {
      const a = damp(1 / TUNE.rot.tau, h);
      s.angVel.x += (_w.x - s.angVel.x) * a; s.angVel.y += (_w.y - s.angVel.y) * a; s.angVel.z += (_w.z - s.angVel.z) * a;
    } else {
      // Newtonian: inputs apply angular acceleration, nothing damps it (small drag so it is not unflyable)
      const ac = 5.0;
      s.angVel.x = clamp(s.angVel.x + c.pitch * ac * h, -pr * 1.6, pr * 1.6);
      s.angVel.y = clamp(s.angVel.y - c.yaw * ac * h, -yr * 1.6, yr * 1.6);
      s.angVel.z = clamp(s.angVel.z - rollIn * ac * h, -rr * 1.6, rr * 1.6);
      s.angVel.multiplyScalar(1 - 0.06 * h);
      if (c.brake) s.angVel.multiplyScalar(1 - 3.0 * h);
    }
    _dq.set(s.angVel.x * h * 0.5, s.angVel.y * h * 0.5, s.angVel.z * h * 0.5, 1).normalize();
    s.quat.multiply(_dq).normalize();
  }

  _stepThrust(h) {
    const s = this.ship, c = this.ctl, T = TUNE, atmo = s.mode === 'atmo';
    const P = atmo ? T.atmo : T.combat, ms = this.mods.speed;
    const vF = atmo ? this._atmoVmax() * (s.boosting ? 1.5 : 1) : T.combat.vMax * ms * (s.boosting ? T.combat.boostMul : 1);
    const aF = (s.boosting ? P.aBoost : P.aFwd) * ms, aL = P.aLat * ms, aB = (atmo ? T.combat.aBrake : P.aBrake) * ms;
    const vS = (atmo ? P.vStrafe : P.vStrafe) * ms, vL_ = (atmo ? P.vLift : P.vLift) * ms;
    _qi.copy(s.quat).invert();
    _vl.copy(s.vel).applyQuaternion(_qi);
    const thr = s.boosting ? 1 : s.throttle;
    const coast = atmo && s.speed > vF * 1.3 && s.groundAlt > 1500;       // hypersonic entry: no thruster authority, atmospheric drag bleeds the speed off
    if (coast) _al.set(0, 0, 0);
    else if (s.assist) {
      let tz = -thr * vF + c.reverse * vF * T.combat.vBack, tx = c.strafe * vS, ty = c.lift * vL_;
      if (c.brake) tx = ty = tz = 0;
      const kv = T.combat.kv;
      _al.set(clamp((tx - _vl.x) * kv, -aL, aL), clamp((ty - _vl.y) * kv, -aL, aL), clamp((tz - _vl.z) * kv, -aF, aB));
    } else {
      _al.set(c.strafe * aL, c.lift * aL, -(c.fwd - c.back) * aF);
      if (c.brake) { const sp = _vl.length(); if (sp > 0.5) _al.addScaledVector(_vl, -Math.min(aB, sp / h * 0.2) / sp); }
    }
    _al.applyQuaternion(s.quat);
    s.vel.addScaledVector(_al, h);
    if (!s.assist) s.vel.addScaledVector(s.g, h);              // assist = antigravity trim; off = real gravity
    else if (atmo && s.nearest && s.groundAlt < 800) {
      // ground-proximity protection (assist only, last 800 m): the allowed sink rate shrinks toward the ground (3.5 m/s at touchdown)
      const vs = s.vel.dot(s.up), vsMin = -(0.42 * Math.max(s.groundAlt, 0) + 3.5);
      if (vs < vsMin) s.vel.addScaledVector(s.up, vsMin - vs);                 // hard clamp: overrides the pilot's descent command
    }
    if (atmo && s.assist && this._avoidA > 0) s.vel.addScaledVector(s.up, this._avoidA * h);      // terrain look-ahead: climb before the ridge
    if (atmo && s.density > 1e-5) {
      const sp = s.vel.length();
      s.vel.multiplyScalar(1 / (1 + T.atmo.Cd * s.density * sp * h));  // quadratic drag (implicit -> stable)
    } else if (s.speed > T.combat.vMax * ms * T.combat.boostMul * 1.3 && !atmo) {
      s.vel.multiplyScalar(Math.exp(-3.5 * h));                  // overspeed damper (cruise exit, teleports)
    }
    s.speed = s.vel.length();
    // flight-assist keeps the nose from tumbling when thrusting off-axis: nothing else needed
  }

  _stepCruise(h) {
    const s = this.ship, C = TUNE.cruise;
    _f.copy(_Z).applyQuaternion(s.quat);
    let sp = s.vel.dot(_f);
    const cap = this._cruiseCap();
    const target = this.ctl.brake ? 0 : s.throttle * cap;
    if (sp < target) sp = Math.min(target, sp + Math.max(C.a0, C.k * sp) * h);
    else sp += (target - sp) * Math.min(1, 3.5 * h);
    // forward component is set directly (exponential spool-up); sideways drift is bled off so the ship flies where it points
    _a.copy(s.vel).addScaledVector(_f, -s.vel.dot(_f)).multiplyScalar(Math.exp(-6 * h));
    s.vel.copy(_f).multiplyScalar(sp).add(_a);
    s.speed = s.vel.length();
  }

  _stepDead(h) {
    const s = this.ship;
    s.vel.addScaledVector(s.g, h);
    s.vel.multiplyScalar(1 - 0.12 * h);
    _dq.set(s.angVel.x * h * 0.5, s.angVel.y * h * 0.5, s.angVel.z * h * 0.5, 1).normalize();
    s.quat.multiply(_dq).normalize();
    s.pos.addScaledVector(s.vel, h);
    if (s.nearest && s.nearest.altitude < 3000) this._collide(h);
  }

  /** Scripted tracking (autopilot): velocity and orientation relax to the targets the autopilot wrote into this.guide. */
  _guideStep(h) {
    const s = this.ship, g = this.guide;
    s.vel.lerp(g.vd, damp(1 / g.tau, h));
    if (g.hasQ) {
      _qa.copy(s.quat);
      const dot = Math.abs(s.quat.dot(g.qd));
      const ang = 2 * Math.acos(Math.min(1, dot));
      const step = Math.min(ang * damp(g.rotK, h), g.rateMax * h);
      if (ang > 1e-7) s.quat.rotateTowards(g.qd, step);
      // report resulting angular velocity (local) for the camera/ship model
      _qi.copy(_qa).invert().multiply(s.quat);
      const sg = _qi.w < 0 ? -1 : 1, sw = Math.sqrt(_qi.x * _qi.x + _qi.y * _qi.y + _qi.z * _qi.z);
      if (sw > 1e-9) { const a = 2 * Math.atan2(sw, Math.abs(_qi.w)) / h; s.angVel.set(sg * _qi.x / sw * a, sg * _qi.y / sw * a, sg * _qi.z / sw * a); } else s.angVel.set(0, 0, 0);
    }
    s.speed = s.vel.length();
  }

  // ---- contact --------------------------------------------------------------------------------------------------------------
  _groundAt(body, out, pos) {
    const part = body.parts && body.parts.planet, P = pos || this.ship.pos;
    if (part && typeof part.surfaceAt === 'function') {
      const r = part.surfaceAt(P, out);
      if (r && r.normal) return r;
    }
    _a.copy(P).sub(body.centerUniv); const d = _a.length(); _a.multiplyScalar(1 / d);
    out.altitude = out.groundAlt = d - body.radius; out.seaAlt = null; out.normal.copy(_a); out.up.copy(_a); out.biome = 0; out.onWater = false;
    return out;
  }

  /** Assist-only terrain look-ahead (manual flight in atmo mode): samples the ground along the straight-line flight path and stores the pull-up acceleration
   *  (m/s^2) needed to keep a safe clearance, so the ship starts climbing BEFORE the ridge (boosted skimming at 400-900 m/s no longer hits it). */
  _groundAvoid(dt) {
    const s = this.ship; let target = 0;
    if (s.assist && s.mode === 'atmo' && !this.guide.active && s.nearest && s.speed >= 80 && s.groundAlt <= 500 + s.speed * 1.5) {
      const body = s.nearest.body, sp = s.speed, margin = 18 + 0.05 * sp;          // wanted clearance grows with speed (48 m at 600 m/s)
      let aReq = 0;
      for (let i = 0; i < AVOID_T.length; i++) {                                    // far horizons give a gentle, early pull; near ones a firm one
        const t = AVOID_T[i];
        _b.copy(s.pos).addScaledVector(s.vel, t);
        const g = this._groundAt(body, this._gp, _b);
        const deficit = margin - g.altitude;
        if (deficit > 0) aReq = Math.max(aReq, 2 * deficit / (t * t));
      }
      const c = this.ctl, nd = Math.max(0, -c.pitch, -c.lift);                     // the player deliberately pushes the nose down / descends: only gentle help
      target = Math.min(aReq, 170) * (1 - 0.8 * nd);
    }
    const k = 1 - Math.exp(-dt * (target > this._avoidA ? 9 : 3.5));               // smooth blend: quick but not jerky attack, slower release
    this._avoidA += (target - this._avoidA) * k;
    if (target === 0 && this._avoidA < 0.5) this._avoidA = 0;
  }

  _bottom() {
    const m = this.model, g = this.ship.gear;
    const hull = m ? m.radius * 0.16 : 2, gear = m ? m.gearHeight : 3.5;
    return hull + (gear - hull) * g;
  }

  _collide(h) {
    const s = this.ship, near = s.nearest, T = TUNE.land;
    const gnd = this._groundAt(near.body, this.ground);
    const clear = gnd.altitude - this._bottom();
    s.groundAlt = gnd.altitude;
    if (clear > 0) return;
    // penetration: push out along the surface normal
    const n = gnd.normal;
    s.pos.addScaledVector(n, -clear);
    const vn = s.vel.dot(n);
    if (s.mode === 'dead') { if (vn < 0) { s.vel.addScaledVector(n, -vn * 1.2); s.vel.multiplyScalar(0.9); s.angVel.multiplyScalar(0.8); } return; }
    const impact = Math.max(0, -vn);
    _u.set(0, 1, 0).applyQuaternion(s.quat);
    const tilt = Math.acos(clamp(_u.dot(gnd.up), -1, 1));           // ship up vs the local horizon (what the pilot controls)
    const slope = Math.acos(clamp(n.dot(gnd.up), -1, 1));           // ground slope: only a near-vertical wall refuses a landing
    _a.copy(s.vel).addScaledVector(n, -vn);                // tangential velocity
    const slide = _a.length();
    this.impact = impact;
    const soft = s.gear > 0.75 && impact < T.maxImpact && slide < T.maxSlide && tilt < T.maxTilt && slope < 1.35;
    if (soft && (impact > 0.05 || slide < 8)) { this._touchdown(near.body, gnd); return; }
    if (vn >= 0) return;
    // crash / skid: glancing contacts are forgiven (bounce, shield absorbs first); only a very fast AND head-on impact can kill
    const sp = Math.hypot(slide, impact), headOn = sp > 1 ? impact / sp : 0, st = this.stats;
    const grace = this.engine.time - this._crashT < 0.6 ? 0.15 : 1;
    let dmg = (Math.max(0, impact - 12) * 0.9 + (s.gear < 0.4 ? Math.max(0, impact - 8) * 0.3 : 0)) * grace;
    if (!(impact > 170 && headOn > 0.8)) dmg = Math.min(dmg, 0.45 * st.hullMax);
    s.vel.copy(_a).multiplyScalar(Math.exp(-0.9 * h)).addScaledVector(n, impact * 0.3);
    if (slide > 80) this._crashDamage(0.012 * (slide - 80) * h, true);                // belly skid at very high speed only
    if (impact > 3) {
      s.angVel.x += (tilt > 0.3 ? 0.8 : 0.15) * Math.min(impact / 30, 1); s.angVel.z += 0.5 * Math.min(impact / 30, 1);
      if (this.camera) this.camera.shake(Math.min(1.5, impact / 40));
    }
    if (dmg > 0.5) { this._crashT = this.engine.time; this.damage(dmg, _Z); }
  }

  _crashDamage(dmg, quiet) { // hull damage that skips the shield
    const st = this.stats;
    st.hull -= dmg;
    if (!quiet) {
      this.engine.emit('player:hit', { amount: dmg });
      const fx = this.engine.post && this.engine.post.fx; if (fx) fx.hit = Math.max(fx.hit, Math.min(1, 0.4 + dmg / 40));
    }
    if (st.hull <= 0) { st.hull = 0; this._destroy(); }
  }

  _touchdown(body, gnd) {
    const s = this.ship;
    s.mode = 'landed'; this.modeTime = 0; this.landedAt = this.engine.time;
    s.vel.set(0, 0, 0); s.angVel.set(0, 0, 0); s.throttle = 0; s.boosting = false;
    // settle: the ship eases (~1 s) onto a half-way blend of the local horizon and the ground normal, keeping its heading
    _n.copy(gnd.up).addScaledVector(gnd.normal, 0.5).normalize();
    _f.set(0, 0, -1).applyQuaternion(s.quat); _f.addScaledVector(_n, -_f.dot(_n));
    if (_f.lengthSq() < 1e-6) _f.set(1, 0, 0).applyQuaternion(s.quat).addScaledVector(_n, -_n.dot(_f.set(1, 0, 0).applyQuaternion(s.quat)));
    _f.normalize(); _r.crossVectors(_f, _n).normalize();
    _qb.setFromRotationMatrix(_m4.makeBasis(_r, _n, _a.copy(_f).multiplyScalar(-1)));   // aligned pose (world)
    // plant the hull on the ground exactly
    s.pos.addScaledVector(gnd.normal, -(gnd.altitude - this._bottom()));
    this._attachNow(body, _qb);
    this.engine.emit('landed', { body });
  }

  _attachNow(body, alignedWorldQuat) {
    const s = this.ship;
    _qi.copy(body.quat).invert();
    this.attach = { body, localPos: s.pos.clone().sub(body.centerUniv).applyQuaternion(_qi), fromQuat: _qi.clone().multiply(s.quat), toQuat: alignedWorldQuat ? _qi.clone().multiply(alignedWorldQuat) : _qi.clone().multiply(s.quat), t: 0, cur: new Q4() };
    this.attach.cur.copy(this.attach.fromQuat);
  }

  _stepLanded(dt) {
    const s = this.ship, a = this.attach, c = this.ctl;
    if (!a) { s.mode = 'atmo'; return; }
    const b = a.body;
    s.pos.copy(a.localPos).applyQuaternion(b.quat).add(b.centerUniv);
    if (a.t < 1) { a.t = Math.min(1, a.t + dt / 1.0); const k = a.t * a.t * (3 - 2 * a.t); a.cur.copy(a.fromQuat).slerp(a.toQuat, k); }
    s.quat.copy(b.quat).multiply(a.cur);
    s.vel.set(0, 0, 0); s.speed = 0; s.angVel.set(0, 0, 0);
    s.nearest = this.world.nearestBody ? this.world.nearestBody(s.pos) : null;
    s.altitude = this._groundAltNow(b);
    // let a scripted/guided takeoff or the player lift off
    const wantUp = c.lift > 0.2 || c.fwd > 0.4 || (this.guide.active && this.guide.takeoff);
    if (wantUp && this.engine.time - this.landedAt > 0.5) this._takeoff(b);
  }

  _groundAltNow(b) { const g = this._groundAt(b, this.ground); this.ship.groundAlt = g.altitude; return g.altitude; }

  _takeoff(body) {
    const s = this.ship;
    s.mode = 'atmo'; this.modeTime = 0; this.attach = null;
    const g = this._groundAt(body, this.ground);
    s.vel.copy(g.normal).multiplyScalar(5);
    s.pos.addScaledVector(g.normal, 0.3);
    this.gearWanted = true;
    this.ref = body; this.refCenter.copy(body.centerUniv); this.refQuat.copy(body.quat);
    this.engine.emit('takeoff', { body });
  }

  _destroy() {
    const s = this.ship;
    if (s.mode === 'dead') return;
    s.mode = 'dead'; s.boosting = false; s.throttle = 0;
    s.angVel.set(0.7, 0.4, 1.1);
    if (this.model && this.model.setDamage) this.model.setDamage(1);
    if (this.autopilot) this.autopilot.release();
    this.engine.emit('player:destroyed', { pos: s.pos, ship: this });
  }

  // ---- bookkeeping ----------------------------------------------------------------------------------------------------------
  _post(dt) {
    const s = this.ship, st = this.stats, T = TUNE, eng = this.engine, fx = eng.post && eng.post.fx;
    this.modeTime += dt;
    s.speed = s.vel.length();
    // energy / shield
    if (s.boosting) { st.energy = Math.max(0, st.energy - T.energy.boostDrain * dt); this.energyDelay = T.energy.regenDelay; }
    else if (this.energyDelay > 0) this.energyDelay -= dt;
    else st.energy = Math.min(st.energyMax, st.energy + T.energy.regen * dt);
    if (this.shieldDelay > 0) this.shieldDelay -= dt; else if (s.mode !== 'dead') st.shield = Math.min(st.shieldMax, st.shield + T.shield.regen * dt);
    if (st.energy <= 0.01) s.boosting = false;
    // landing gear: manual toggle + auto deploy near the ground / retract when climbing out
    if (s.mode === 'landed') this.gearWanted = true;
    else if (s.mode === 'atmo' && s.groundAlt < T.land.gearDeployAlt && s.speed < T.land.gearDeploySpeed) this.gearWanted = true;
    else if (s.mode === 'atmo' && this.gearWanted && s.groundAlt > 90 && s.speed > 80 && this.engine.time - this.landedAt > 3 && !this.guide.active) this.gearWanted = false;
    else if (s.mode !== 'atmo' && s.mode !== 'landed') this.gearWanted = false;
    s.gearDown = this.gearWanted;
    const gt = this.gearWanted ? 1 : 0;
    s.gear += clamp(gt - s.gear, -T.land.gearRate * dt, T.land.gearRate * dt);
    // reentry heat
    const q = s.density * s.speed * s.speed * s.speed;
    let heatT = 0;
    if (s.mode !== 'landed' && s.mode !== 'dead') {
      heatT = smooth(T.heat.q0, T.heat.q1, q);
      const nb = s.nearest && s.nearest.body, atmB = nb && nb.desc && nb.desc.atmosphere;
      if (atmB && s.nearest) {
        const onset = this._entryAlt(nb), depth = smooth(0, 1, (onset - s.nearest.altitude) / (0.15 * onset));  // 0 at the entry altitude -> 1 at 85% of it (>= ~3 km/s: plasma)
        heatT = Math.max(heatT, smooth(1500, 4500, s.speed) * depth);
      }
    }
    if (this.forceHeat != null) heatT = this.forceHeat;
    s.heat += (heatT - s.heat) * damp(heatT > s.heat ? 3.0 : 1.2, dt);
    if (fx) {
      fx.heat = s.heat;
      if (!(this.warpCtl && this.warpCtl.active)) {
        const cr = s.mode === 'cruise' ? 0.25 * smooth(2e3, 2e6, s.speed) : 0;
        fx.warp += (cr - fx.warp) * damp(2.5, dt);
      }
    }
    if (this.hitTimer > 0) this.hitTimer -= dt;
    // model
    const m = this.model;
    if (m) {
      let thr = s.mode === 'dead' || s.mode === 'landed' ? 0 : (s.mode === 'cruise' ? 1 : Math.max(s.throttle, Math.min(1, (this.ctl.fwd + Math.abs(this.ctl.strafe) * 0.4 + Math.abs(this.ctl.lift) * 0.4))));
      if (this.guide.active && this.guide.thrustHint != null && s.mode !== 'landed' && s.mode !== 'dead') thr = Math.max(thr, Math.min(1, this.guide.thrustHint));
      s.thrust = thr;                                           // effective engine output 0..1 (other WPs: thruster dust, audio)
      if (Math.abs(thr - this._thrApplied) > 0.004 && m.setThrottle) { m.setThrottle(thr); this._thrApplied = thr; }
      if (this._boostApplied !== s.boosting && m.setBoost) { m.setBoost(s.boosting); this._boostApplied = s.boosting; }
      if (this._gearApplied !== gt && m.setGear) { m.setGear(gt); this._gearApplied = gt; }      // E animates toward the target at the same 0.6/s
      // shield bubble: only visible for 2.5 s after a hit (E animates the ripples) or as a flickering warning when low; always-on would hide the ship
      const frac = st.shield / Math.max(st.shieldMax, 1);
      const shv = this.shieldShow || this.shieldDelay > T.shield.delay - 2.5 ? frac : (frac < 0.28 ? frac : 0);
      if (Math.abs(shv - (this._shApplied || 0)) > 0.01 && m.setShield) { m.setShield(shv); this._shApplied = shv; }
      if (m.update) m.update(dt, eng);
    }
  }
}
