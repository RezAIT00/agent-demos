// WP-F warp controller: listens to 'warp:request {systemId}' -> spool -> hyperspace tunnel (engine.warp, WP-D2) -> world.enterSystem (WP-D1) -> arrive.
// Time-based (dt) so it is deterministic. pending() reports an in-flight enterSystem so capture/stepAsync waits for it.
import * as THREE from 'three';
import { clamp, sat, smooth, damp } from './player.js';

const _f = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, -1);

export class WarpController {
  constructor(player) {
    this.p = player; this.engine = player.engine;
    this.active = false; this.stage = 'idle'; this.t = 0; this.systemId = null; this.opts = null;
    this.busy = 0; this.speed = 0; this.failed = null;
    this.T = { spool: 2.4, jump: 3.2, arrive: 1.6 };
    this.off = this.engine.on('warp:request', (e) => this.request(e && e.systemId, e));
  }
  dispose() { if (this.off) this.off(); }
  pending() { return this.busy; }

  request(systemId, opts) {
    const p = this.p, s = p.ship;
    if (this.active || systemId == null) return false;
    if (s.mode === 'dead' || s.mode === 'landed' || (s.mode === 'atmo' && s.altitude < 5e4)) { this.engine.emit('warp:denied', { systemId, reason: s.mode }); return false; }
    const g = this.engine.game, wd = this.engine.world;
    if (g && typeof g.warpRangeLy === 'function' && wd && wd.galaxy && wd.system) {            // optional range gate (WP-H)
      try {
        const range = g.warpRangeLy(), a = wd.system.desc.posLy, b = wd.galaxy.system(systemId).posLy, d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        if (range > 0 && d > range + 1e-6) { this.engine.emit('warp:denied', { systemId, reason: 'range', distLy: d, rangeLy: range }); return false; }
      } catch (e) { /* gate is optional */ }
    }
    this.active = true; this.stage = 'spool'; this.t = 0; this.systemId = systemId; this.opts = opts || {}; this.failed = null; this.entered = false;
    this.speed = Math.max(s.speed, 200);
    if (p.autopilot && p.autopilot.active) p.autopilot.release();
    p.cruiseWanted = false;
    s.mode = 'warp'; p.modeTime = 0;
    this.engine.emit('warp:start', { systemId });
    return true;
  }

  /** Returns true when the controller owns this frame (ship mode 'warp'). */
  update(dt) {
    if (!this.active) return false;
    const p = this.p, s = p.ship, eng = this.engine, fx = eng.post && eng.post.fx, T = this.T, st = p.stats;
    this.t += dt;
    if (s.mode !== 'warp') s.mode = 'warp';
    _f.copy(_z).applyQuaternion(s.quat);
    switch (this.stage) {
      case 'spool': {
        const u = sat(this.t / T.spool);
        this.speed += (3000 * u * u + 400) * dt * 6;
        st.warpCharge = u;
        if (fx) fx.warp = 0.55 * smooth(0.25, 1, u);
        if (p.camera) p.camera.shake(0.02 + 0.05 * u);
        if (this.t >= T.spool) { this.stage = 'jump'; this.t = 0; if (eng.warp && eng.warp.start) eng.warp.start(); }
        break;
      }
      case 'jump': {
        const u = sat(this.t / 0.7);
        if (!this.entered) this.speed = Math.min(this.speed * (1 + 4 * dt), 3e8);
        if (fx) fx.warp = 0.55 + 0.45 * u;
        // fade to black over the last 0.6 s, switch systems under the fade (enterSystem teleports the ship), then hold position there
        if (fx && this.t > T.jump - 0.6) fx.fade = Math.min(1, (this.t - (T.jump - 0.6)) / 0.45);
        if (!this.entered && this.t >= T.jump - 0.12) { this.entered = true; this._startJump(); this.speed = 0; }
        if (this.entered && this.busy === 0 && this.t >= T.jump) { this.stage = 'arrive'; this.t = 0; this._arrive(); }
        break;
      }
      case 'arrive': {
        const u = sat(this.t / T.arrive);
        if (fx) { fx.warp = 1 - smooth(0, 1, u); fx.fade = 1 - smooth(0, 0.35, u); }
        this.speed += (400 - this.speed) * damp(3.0, dt);
        st.warpCharge = 1 - u;
        if (this.t >= T.arrive) { this._finish(); return false; }
        break;
      }
    }
    s.vel.copy(_f).multiplyScalar(this.speed);
    s.pos.addScaledVector(s.vel, dt);
    s.speed = s.vel.length(); s.angVel.set(0, 0, 0);
    return true;
  }

  _startJump() {
    const eng = this.engine, w = eng.world;
    if (w && w.enterSystem) {
      this.busy++;
      Promise.resolve(w.enterSystem(this.systemId, { arrive: 'outer' })).then(() => { this.busy--; }, (e) => { this.busy--; this.failed = e; console.warn('[warp] enterSystem failed', e); });
    }
  }
  _arrive() {
    const eng = this.engine, s = this.p.ship;
    if (this.p.camera) this.p.camera.snap();
    s.mode = 'warp'; this.speed = 600;
    eng.emit('warp:arrived', { systemId: this.systemId });
  }
  _finish() {
    const eng = this.engine, p = this.p, s = p.ship, fx = eng.post && eng.post.fx;
    if (eng.warp && eng.warp.stop) eng.warp.stop();
    if (fx) { fx.warp = 0; fx.fade = 0; }
    this.active = false; this.stage = 'idle'; p.stats.warpCharge = 0;
    s.vel.copy(_f.copy(_z).applyQuaternion(s.quat)).multiplyScalar(300);
    s.throttle = 0.7; s.mode = 'combat'; p.modeTime = 0;
    p._env(); p._updateRef(); p._pickMode(true);
  }
}
