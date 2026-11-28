// WP-F camera rig (system order 40): chase (spring + speed FOV + shake), cockpit, orbit, cinematic callback.
// Writes engine.camPos / engine.camQuat / engine.fov. dt = 0 is safe (pose is recomputed, springs do not advance).
import * as THREE from 'three';
import { clamp, damp, smooth, sat, TUNE } from './player.js';
import { cine, builtinShot, blend as blendShots } from './cinecam.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const _m = new THREE.Matrix4(), _zero = new V3(), _a = new V3(), _b = new V3(), _c = new V3(), _up = new V3(), _fw = new V3();
const _qT = new Q4(), _qs = new Q4(), _qe = new THREE.Euler();
const DEF_CHASE = new V3(0, 5.2, 17.5);

export class CameraRig {
  constructor(player) {
    this.p = player; this.engine = player.engine;
    this.mode = 'chase'; this.fn = null; this.cycleList = ['chase', 'cockpit', 'orbit'];
    this.pos = new V3(); this.quat = new Q4(); this.fov = 62;
    this.q = new Q4();           // lagging chase frame
    this.off = new V3();         // smoothed chase offset (chase-frame local)
    this.shakeAmp = 0; this.t = 0; this.snapNext = true;
    this.hideShip = false; this.baseFov = 58;
    this.slowmo = 1;             // film-time scale requested by the dogfight director (0.25..1); the capture hook may scale its per-frame dt by it
    this.director = null;        // live state of the running dogfight director { shot, t, cuts, kills, blend }
    this.orbit = { yaw: 0.55, pitch: 0.22, dist: 0, spin: 0.12 };
    this.chaseExtra = new V3();  // scripts may add to the chase offset
    this.chaseBack = 2.2;        // chase camera distance behind the ship, in SHIP LENGTHS (integrator spec F-3: >= 2.2)
    this.chaseUp = 0.6;          // height above the ship, in ship lengths
    this.aimAhead = 0.5;         // look-at point ahead of the ship, in ship lengths
    this._cg = { altitude: 0, groundAlt: 0, seaAlt: null, normal: new V3(0, 1, 0), up: new V3(0, 1, 0), biome: 0, onWater: false };
  }

  /** Start a library shot:  camera.shot('orbitShip', {radius:90, rate:0.3})  (names: see cinecam.js).  Pass a function to use your own. */
  shot(nameOrFn, opts) { this.setMode('cinematic', typeof nameOrFn === 'function' ? nameOrFn : cine[nameOrFn](opts || {})); }
  /** Cross-fade from the current camera (built-in mode or running shot) into a library shot / function over `seconds`. */
  blendTo(nameOrFn, seconds = 2, opts) {
    const next = typeof nameOrFn === 'function' ? nameOrFn : cine[nameOrFn](opts || {});
    const cur = this.mode === 'cinematic' && this.fn ? this.fn : builtinShot(this.mode);
    this.setMode('cinematic', blendShots(cur, next, seconds, opts && opts.blend));
  }
  /** Altitude of a universe position above the ground/sea of the nearest planet: { altitude, up (univ), normal, body } or null. */
  groundAt(pos) {
    const w = this.p.world, near = w && w.nearestBody ? w.nearestBody(pos) : null;
    if (!near || !near.body) return null;
    const b = near.body, part = b.parts && b.parts.planet, o = this._gg || (this._gg = { altitude: 0, up: new V3(), normal: new V3(), body: null });
    if (part && part.surfaceAt) { const r = part.surfaceAt(pos, this._cg); o.altitude = r.altitude; o.up.copy(r.up); o.normal.copy(r.normal); }
    else { _a.copy(pos).sub(b.centerUniv); const d = _a.length(); o.altitude = d - b.radius; o.up.copy(_a).multiplyScalar(1 / d); o.normal.copy(o.up); }
    o.body = b;
    return o;
  }
  /** Push `pos` up so it is at least minAlt above the ground (in place). */
  clampToGround(pos, minAlt = 2.2) {
    const s = this.p.ship; if (!s.nearest || s.nearest.altitude > 4e4) return pos;
    const g = this.groundAt(pos);
    if (g && g.altitude < minAlt) pos.addScaledVector(g.normal, minAlt - g.altitude);
    return pos;
  }

  setMode(name, fn) {
    if (this.fn && this.fn !== fn && this.fn.dispose) this.fn.dispose();          // e.g. the dogfight director unsubscribes from combat events
    if (!fn || fn !== this.fn) { this.slowmo = 1; this.director = null; }
    this.mode = name; this.fn = fn || null; this.hideShip = false;
  }
  cycle() { const i = this.cycleList.indexOf(this.mode); this.setMode(this.cycleList[(i + 1) % this.cycleList.length]); }
  shake(a) { this.shakeAmp = Math.min(2, this.shakeAmp + a); }
  snap() { this.snapNext = true; }

  /** Point the camera at a universe position (cinematic helper). */
  lookAt(targetUniv, up) {
    _a.copy(targetUniv).sub(this.pos);
    if (_a.lengthSq() < 1e-12) return;
    _m.lookAt(_zero, _a, up || _up.set(0, 1, 0)); // Matrix4.lookAt(eye, target): resulting -Z axis points at target
    this.quat.setFromRotationMatrix(_m);
  }

  update(dt, engine) {
    const p = this.p, s = p.ship, m = p.model;
    if (dt > 0) this.t += dt;
    const first = this.snapNext;
    this.snapNext = false;
    if (first) { this.q.copy(s.quat); this.off.copy((m && m.chaseOffset) || DEF_CHASE); }
    const cockpit = this.mode === 'cockpit';
    if (m && m.setCockpitView && p._cockApplied !== cockpit) { m.setCockpitView(cockpit); p._cockApplied = cockpit; } // hide the canopy glass in first person
    if (this.mode === 'cinematic' && this.fn) this.fn(this, dt, engine);
    else if (cockpit) this._cockpit(dt);
    else if (this.mode === 'orbit') this._orbit(dt);
    else this._chase(dt, first);
    // continuous rumble: boost, reentry heat, hard braking in atmosphere
    const rumble = (s.boosting ? 0.10 : 0) + s.heat * 0.34 + (s.mode === 'atmo' ? 0.05 * sat(s.speed / 900) * sat(s.density * 3) : 0);
    if (dt > 0) this.shakeAmp *= Math.exp(-dt * 3.2);
    const a = this.shakeAmp + rumble;
    this._applyShake(a);
    // FOV
    if (this.mode !== 'cinematic') {
      const vN = sat(s.speed / (TUNE.combat.vMax * 1.15));
      let ft = this.baseFov + 11 * vN + (s.boosting ? 6 : 0) + s.heat * 5;
      if (s.mode === 'cruise') ft += 24 * smooth(2e3, 3e6, s.speed);
      if (s.mode === 'warp') ft += 30;
      if (this.mode === 'cockpit') ft += 12;
      this.fov = first ? ft : this.fov + (ft - this.fov) * damp(2.4, dt);
    }
    engine.camPos.copy(this.pos);
    engine.camQuat.copy(this.quat);
    engine.fov = this.fov;
  }

  _applyShake(a) {
    if (!(a > 1e-4)) return;
    const t = this.t;
    const sx = Math.sin(t * 37.1 + 1.3) + 0.6 * Math.sin(t * 61.7 + 4.1);
    const sy = Math.sin(t * 43.3 + 2.2) + 0.6 * Math.sin(t * 71.9 + 0.4);
    const sz = Math.sin(t * 29.1 + 5.5) + 0.5 * Math.sin(t * 53.3 + 1.1);
    _qe.set(sx * a * 0.0075, sy * a * 0.0075, sz * a * 0.0045, 'YXZ');
    _qs.setFromEuler(_qe);
    this.quat.multiply(_qs);
    _a.set(sy * a * 0.035, sx * a * 0.035, 0).applyQuaternion(this.quat);
    this.pos.add(_a);
  }

  _chase(dt, first) {
    const p = this.p, s = p.ship, m = p.model;
    // target orientation: ship orientation, with part of the roll removed against the local horizon (keeps the view readable in atmosphere)
    _qT.copy(s.quat);
    const near = s.nearest;
    if (near && near.body.kind !== 'star' && s.mode !== 'landed') {
      const w = 0.55 * smooth(2.5e5, 7e4, near.altitude);
      if (w > 1e-3) {
        _fw.set(0, 0, -1).applyQuaternion(s.quat);
        _b.copy(s.up).addScaledVector(_fw, -s.up.dot(_fw));
        if (_b.lengthSq() > 1e-4) {
          _b.normalize();
          _c.set(0, 1, 0).applyQuaternion(s.quat);
          _up.copy(_c).cross(_b);
          const ang = Math.atan2(_up.dot(_fw), _c.dot(_b));
          _qs.setFromAxisAngle(_fw, ang * w);
          _qT.premultiply(_qs);
        }
      }
    }
    const speedN = sat(s.speed / 450);
    const stiff = (s.mode === 'cruise' ? 4.5 : 7.0) + 2.5 * speedN;
    if (!first) this.q.slerp(_qT, damp(stiff, dt)); else this.q.copy(_qT);
    const len = (m && m.length) || 26;
    // offset (ship-local-ish, rotated by the lagging frame): pulls back with speed/boost
    const base = (m && m.chaseOffset) || DEF_CHASE;
    _a.set(0, len * this.chaseUp, len * this.chaseBack).add(this.chaseExtra);
    const lift = s.mode === 'landed' ? smooth(0.3, 2.5, p.modeTime) : 0;   // landed: rise into a 3/4 hero view (clear of trees / rocks)
    _a.y += len * 0.30 * lift; _a.z += len * 0.55 * lift;
    _a.z += len * (0.10 * speedN + (s.boosting ? 0.16 : 0) + (s.mode === 'cruise' ? 0.45 * smooth(1e3, 1e6, s.speed) : 0));
    _a.y += len * 0.05 * s.heat;
    if (first) this.off.copy(_a); else this.off.lerp(_a, damp(3.0, dt));
    _a.copy(this.off);
    _b.copy(this.off).applyQuaternion(this.q);
    this.pos.copy(s.pos).add(_b);
    // aim: a point ahead of the ship so the ship sits in the lower third of the frame
    const aimUp = len * 0.12, aimFwd = len * this.aimAhead;
    _c.set(0, aimUp, -aimFwd).applyQuaternion(this.q).add(s.pos).sub(this.pos); // vector camera -> aim point
    _up.set(0, 1, 0).applyQuaternion(this.q);
    _m.lookAt(_zero, _c, _up);
    this.quat.setFromRotationMatrix(_m);
    this._clearGround();
  }

  _clearGround() {
    const p = this.p, s = p.ship, near = s.nearest;
    if (!near || s.groundAlt > 160) return;
    const part = near.body.parts && near.body.parts.planet;
    let alt, nrm;
    if (part && part.surfaceAt) { const r = part.surfaceAt(this.pos, this._cg); alt = r.altitude; nrm = r.normal; }
    else { _a.copy(this.pos).sub(near.body.centerUniv); const d = _a.length(); alt = d - near.body.radius; nrm = _a.multiplyScalar(1 / d); }
    if (alt < 2.2) this.pos.addScaledVector(nrm, 2.2 - alt);
  }

  _cockpit(dt) {
    const p = this.p, s = p.ship, m = p.model;
    const eye = (m && m.cockpitEye) || _a.set(0, 1.4, -4);
    _b.copy(eye).applyQuaternion(s.quat);
    this.pos.copy(s.pos).add(_b);
    this.quat.copy(s.quat);
  }

  _orbit(dt) {
    const p = this.p, s = p.ship, m = p.model, o = this.orbit;
    const len = (m && m.length) || 26;
    if (dt > 0) o.yaw += o.spin * dt;
    const d = (o.dist || len * 2.1);
    const cp = Math.cos(o.pitch), sp = Math.sin(o.pitch);
    _a.set(Math.sin(o.yaw) * cp, sp, Math.cos(o.yaw) * cp).multiplyScalar(d).applyQuaternion(s.quat);
    this.pos.copy(s.pos).add(_a);
    _c.copy(s.pos).sub(this.pos);
    _up.set(0, 1, 0).applyQuaternion(s.quat);
    _m.lookAt(_zero, _c, _up);
    this.quat.setFromRotationMatrix(_m);
  }
}
