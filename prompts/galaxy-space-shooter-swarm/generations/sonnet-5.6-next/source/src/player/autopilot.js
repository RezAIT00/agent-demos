// WP-F scripted autopilot: goTo / orbit / descendTo / land / takeoff / hover / release. Fully deterministic (no randomness, only dt).
// It does not fly the ship through its thrusters: it writes a *guidance target* (desired velocity + attitude) into player.guide and the flight
// model tracks it with critically-smooth relaxation. Result: perfectly repeatable, smooth, cinematic paths (the showcase video is flown with this).
// Descent follows the "seamless descent rule": speed cap = clamp(altitude * 0.35, 40, vmax) - so a descent from orbit takes ~20-60 s at any scale.
import * as THREE from 'three';
import { clamp, sat, smooth, damp, TUNE } from './player.js';
import { SurfacePath, Spline3, envelope } from './path.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const _m = new THREE.Matrix4(), _z = new V3();
const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3(), _r = new V3(), _upH = new V3();
const _q1 = new Q4(), _q2 = new Q4(), _qi = new Q4();
const AX = new V3(1, 0, 0), AZ = new V3(0, 0, 1);
const _u1 = new V3(), _u2 = new V3(), _u3 = new V3(), _u4 = new V3(), _u5 = new V3();
const TAU = Math.PI * 2;

/** planet-local unit direction for latitude / longitude (radians): +Y = north pole, lon 0 = +Z, lon +90deg = +X */
export function latLonDir(lat, lon, out) { const cl = Math.cos(lat); return out.set(cl * Math.sin(lon), Math.sin(lat), cl * Math.cos(lon)); }

export class Autopilot {
  constructor(player) {
    this.p = player; this.task = null; this.t = 0; this.last = null;
    this.fwd = new V3(0, 0, -1); this.prevH = new V3(0, 0, -1); this.bank = 0; this.aoa = 0;
    this.info = { kind: 'idle', done: false, dist: 0, alt: 0, phase: '' };
  }
  get active() { return !!this.task; }
  status() { return this.info; }

  // ---- public API -------------------------------------------------------------------------------------------------------------
  release() {
    const p = this.p, s = p.ship;
    if (this.task) this.task = null;
    p.guide.active = false; p.guide.hasQ = false; p.guide.takeoff = false;
    const vF = s.mode === 'atmo' ? p._atmoVmax() : TUNE.combat.vMax * p.mods.speed;
    s.throttle = clamp(s.speed / Math.max(vF, 1), 0, 1);
    this.info = { kind: 'idle', done: false, dist: 0, alt: 0, phase: '' };
  }
  hover() { this._begin({ kind: 'hover' }); }
  goTo(posUniv, opts = {}) { this._begin({ kind: 'goto', pos: posUniv.clone ? posUniv.clone() : new V3(...posUniv), speed: opts.speed || 300, tol: opts.tolerance || 4, hold: opts.hold !== false }); }
  orbit(body, alt, rate, opts = {}) {
    const p = this.p, s = p.ship, k = { kind: 'orbit', body, alt, phi: 0, e1: new V3(), e2: new V3(), r: body.radius + alt, rate: 0 };
    _a.copy(s.pos).sub(body.centerUniv); k.e1.copy(_a).normalize();
    _b.set(0, 0, -1).applyQuaternion(s.quat);
    if (opts.normal) { _c.copy(opts.normal).normalize(); k.e2.crossVectors(_c, k.e1).normalize(); }
    else {
      _c.copy(_b).addScaledVector(k.e1, -_b.dot(k.e1));
      if (_c.lengthSq() < 1e-4) _c.crossVectors(k.e1, _z.set(0, 1, 0));
      if (_c.lengthSq() < 1e-4) _c.crossVectors(k.e1, _z.set(1, 0, 0));
      k.e2.copy(_c).normalize();
    }
    if (rate == null) { const g0 = (body.desc && body.desc.gravity) || 9; rate = Math.sqrt(g0 * body.radius * body.radius / k.r) / k.r; }
    k.rate = rate; this._begin(k);
  }
  /** Descend from wherever we are to latitude/longitude (radians) on `body`, ending `alt` metres above the terrain there (alt <= 0.5 or opts.land: touch down).
   *  Profile: coast high & fast -> plunge at flight-path angle `gamma` (speed follows the seamless-descent rule 0.35*alt) -> flare -> low terrain-following flight at
   *  `lowAlt`/`lowSpeed` for `lowDist` metres -> terminal approach/landing.  opts: { speed (max m/s), gamma (rad, default 0.45), lowAlt, lowSpeed, lowDist, flare, hold }. */
  descendTo(body, lat, lon, alt = 0, opts = {}) {
    const land = opts.land === true || alt <= 0.5;
    const k = {
      kind: 'descend', body, lat, lon, alt, land, speed: opts.speed || Infinity, gamma: opts.gamma || 0.45,
      lowAlt: opts.lowAlt != null ? opts.lowAlt : (land ? 170 : 0), /* height above the target point in low flight (non-landing: the target altitude itself) */ lowSpeed: opts.lowSpeed || 170, lowDist: opts.lowDist != null ? opts.lowDist : (land ? 2200 : 0), flare: opts.flare || 3500,
      started: false, h0: 0, env: 0, dirL: latLonDir(lat, lon, new V3()), hold: opts.hold !== false, phase: 'coast', gearAlt: opts.gearAlt || 100,
    };
    this._begin(k);
  }
  land(body, lat, lon, opts = {}) { this.descendTo(body, lat, lon, 0, { ...opts, land: true }); }
  /** Terrain-following flight along a line / waypoint list at `agl` metres above the ground (30-300 m). Deterministic. The commanded height is a slope-limited
   *  look-ahead envelope over ground heights sampled ahead on the path, so the ship climbs EARLY and smoothly over ridges and never clips terrain.
   *  spec: {lat0,lon0,lat1,lon1} | {waypoints:[{lat,lon}|[lat,lon]]} | [waypoints]  (radians).
   *  opts: { agl=120, speed=160, bank=1, lookAhead (m), scurve:true|{amp,wavelength,phase}, aglVariation:{amp,wavelength}, climb=0.5, descent=0.3 (rad), aLat=28 (m/s^2),
   *          start:'here'|'line' ('here' joins the line smoothly from the ship), end:'hover'|'continue'|'release',
   *          duration (s: fly the line in ~this time), then: (autopilot)=>{...} (called when the line is finished: chain land()/another line) }.  Emits 'autopilot:done' {kind:'follow'}. */
  followLine(body, spec, opts = {}) {
    const p = this.p, s = p.ship;
    const wps = Array.isArray(spec) ? spec : (spec.waypoints || [{ lat: spec.lat0, lon: spec.lon0 }, { lat: spec.lat1, lon: spec.lon1 }]);
    const ctrl = wps.map((w) => (w.isVector3 ? w.clone().normalize() : Array.isArray(w) ? latLonDir(w[0], w[1], new V3()) : latLonDir(w.lat, w.lon, new V3())));
    const speed = opts.speed || 160, agl = opts.agl != null ? opts.agl : 120, R = body.radius;
    if (opts.start !== 'line') {
      _qi.copy(body.quat).invert();
      const dShip = new V3().copy(s.pos).sub(body.centerUniv).applyQuaternion(_qi).normalize();
      if (Math.acos(clamp(dShip.dot(ctrl[0]), -1, 1)) * R > 120) {
        const pre = [dShip];
        if (s.vel.length() > 30) { _b.copy(s.vel).applyQuaternion(_qi).normalize(); pre.push(dShip.clone().addScaledVector(_b, Math.min(speed * 2.5, 600) / R).normalize()); }
        ctrl.unshift(...pre);
      }
    }
    const sc = opts.scurve === true ? { amp: 180, wavelength: 2400, phase: 0 } : (opts.scurve || null);
    const lookAhead = opts.lookAhead || Math.max(speed * 7, 900), av = opts.aglVariation || null;
    const path = new SurfacePath(body, ctrl, { scurve: sc, tail: opts.end === 'continue' ? lookAhead + 800 : 0 });
    const aglAt = av ? (sv) => agl + av.amp * Math.sin(TAU * sv / av.wavelength) : () => agl;
    const spd = opts.duration ? Math.max(path.endS / opts.duration, 5) : speed;                  // opts.duration: fly the line in exactly ~this many seconds
    const k = {
      kind: 'follow', body, path, speed: spd, agl, bank: opts.bank != null ? opts.bank : 1, lookAhead, aLat: opts.aLat || 28, end: opts.end || 'hover', then: opts.then || null,
      minAgl: Math.max(6, 0.35 * agl), si: 0, s: 0, v: Math.max(s.speed, 20), phase: 'follow',
      envP: { v: spd, lookAhead, back: 150, tanUp: Math.tan(opts.climb || 0.5), tanDown: Math.tan(opts.descent || 0.3), margin: 4 + 0.05 * agl, aglAt },
    };
    this._begin(k);
    const g = p.guide; g.tau = 0.55; g.rotK = 2.8; g.rateMax = 1.7;
    return path;
  }
  /** Fly a smooth spline through 3D points. points: Vector3|[x,y,z] in universe metres (or planet-local metres if opts.body is given: rotates with the planet).
   *  opts: { speed=200, bank=1, aLat=30, minAgl=0 (pull up if closer to the ground), start:'here'|'line', end:'hover'|'continue'|'release', closed:false, body } */
  flyAlong(points, opts = {}) {
    const p = this.p, s = p.ship, b = opts.body || null;
    const pts = points.map((q) => (q.isVector3 ? q.clone() : new V3(q[0], q[1], q[2])));
    if (opts.start !== 'line') {
      const here = new V3().copy(s.pos); if (b) here.sub(b.centerUniv).applyQuaternion(_qi.copy(b.quat).invert());
      if (here.distanceTo(pts[0]) > 20) pts.unshift(here);
    }
    const spl = new Spline3(pts, { closed: !!opts.closed });
    const k = { kind: 'along', spl, body: b, speed: opts.duration ? Math.max(spl.total / opts.duration, 2) : (opts.speed || 200), then: opts.then || null, bank: opts.bank != null ? opts.bank : 1, aLat: opts.aLat || 30, minAgl: opts.minAgl || 0, end: opts.end || 'hover', si: 0, s: 0, v: Math.max(s.speed, 20), phase: 'along', up: opts.up ? new V3(...(opts.up.toArray ? opts.up.toArray() : opts.up)).normalize() : new V3(0, 1, 0) };
    this._begin(k);
    const g = p.guide; g.tau = 0.6; g.rotK = 2.6; g.rateMax = 1.6;
    return spl;
  }
  takeoff(alt = 400) { const p = this.p; p.guide.takeoff = true; this._begin({ kind: 'takeoff', alt, started: false }); }

  _begin(k) {
    k.t = 0; this.task = k; this.p.guide.active = true; this.p.guide.hasQ = false; this.p.guide.tau = 0.9; this.p.guide.rotK = 2.2; this.p.guide.rateMax = 1.2;
    this.prevH.set(0, 0, -1).applyQuaternion(this.p.ship.quat); this.bank = 0; this.aoa = 0;
    this.fwd.copy(this.prevH);
    this.info = { kind: k.kind, done: false, dist: 0, alt: 0, phase: k.phase || '' };
  }

  // ---- per-frame ------------------------------------------------------------------------------------------------------------
  update(dt) {
    const k = this.task;
    if (!k) return;
    const p = this.p, s = p.ship;
    if (s.mode === 'dead') { this.release(); return; }
    k.t += dt;
    p.guide.thrustHint = null;
    switch (k.kind) {
      case 'follow': this._follow(dt, k); break;
      case 'along': this._along(dt, k); break;
      case 'hover': this._hover(); break;
      case 'goto': this._goto(dt, k); break;
      case 'orbit': this._orbit(dt, k); break;
      case 'descend': this._descend(dt, k); break;
      case 'takeoff': this._takeoff(dt, k); break;
    }
  }

  _done(k) {
    if (this.info.done) return;
    this.info.done = true; this.p.engine.emit('autopilot:done', { kind: k.kind });
    if (k.then) { const f = k.then; k.then = null; f(this); }                       // opts.then: chain the next manoeuvre (it may replace this.task)
  }

  /** orientation target: forward dir, up hint, optional bank (+ = roll right) and angle of attack (+ = nose up) */
  _look(fwd, upHint, dt, bankGain, aoaTarget) {
    const p = this.p, g = p.guide;
    if (fwd.lengthSq() < 1e-12) return;
    upHint = _upH.copy(upHint);                                // own copy: callers pass module scratch vectors (e.g. _a in _orbit) that this function overwrites below
    // bank from the heading change rate about the up axis
    _a.crossVectors(this.prevH, fwd);
    const psiDot = dt > 0 ? _a.dot(upHint) / dt : 0;           // + = turning left
    const bankT = clamp(-psiDot * bankGain, -0.65, 0.65);
    this.bank += (bankT - this.bank) * damp(2.0, dt);
    this.aoa += (aoaTarget - this.aoa) * damp(1.5, dt);
    this.prevH.copy(fwd);
    _m.lookAt(_z.set(0, 0, 0), fwd, upHint);
    g.qd.setFromRotationMatrix(_m);
    if (Math.abs(this.aoa) > 1e-4) g.qd.multiply(_q1.setFromAxisAngle(AX, this.aoa));
    if (Math.abs(this.bank) > 1e-4) g.qd.multiply(_q2.setFromAxisAngle(AZ, -this.bank));
    g.hasQ = true;
  }

  _hover() {
    const g = this.p.guide;
    g.vd.set(0, 0, 0); g.hasQ = false; g.tau = 0.8;
    this.info.kind = 'hover';
  }

  _goto(dt, k) {
    const p = this.p, s = p.ship, g = p.guide;
    _a.copy(k.pos).sub(s.pos);
    const d = _a.length();
    this.info.dist = d;
    const v = Math.min(k.speed, 0.8 * d + 0.0);
    if (d > 1e-3) g.vd.copy(_a).multiplyScalar(v / d); else g.vd.set(0, 0, 0);
    g.tau = clamp(0.6 + 200 / Math.max(k.speed, 50), 0.6, 2.2);
    if (d > Math.max(25, k.speed * 0.15)) { _b.copy(_a).multiplyScalar(1 / d); this.fwd.copy(_b); }
    _c.copy(s.up); if (Math.abs(_c.dot(this.fwd)) > 0.98) _c.set(0, 1, 0).applyQuaternion(s.quat);
    this._look(this.fwd, _c, dt, 1.6, 0);
    if (d < k.tol && s.speed < 2) { g.vd.set(0, 0, 0); if (!k.hold) { this.task = null; g.active = false; } this._done(k); }
  }

  _orbit(dt, k) {
    const p = this.p, s = p.ship, g = p.guide, b = k.body;
    k.phi += k.rate * dt;
    const c = Math.cos(k.phi), sn = Math.sin(k.phi);
    _a.copy(k.e1).multiplyScalar(c).addScaledVector(k.e2, sn);                   // radial unit
    _b.copy(k.e1).multiplyScalar(-sn).addScaledVector(k.e2, c);                   // prograde unit
    const vo = k.rate * k.r;
    _c.copy(b.centerUniv).addScaledVector(_a, k.r).sub(s.pos);                    // position error (to the point on the orbit)
    const err = _c.length(), lim = 0.4 * vo + 60;
    if (err > lim) _c.multiplyScalar(lim / err);
    g.vd.copy(_b).multiplyScalar(vo).addScaledVector(_c, 1.1);
    g.tau = 0.7;
    this.info.dist = err; this.info.alt = k.r - b.radius;
    this.fwd.copy(g.vd).normalize();
    this._look(this.fwd, _a, dt, 1.2, 0);                                          // belly toward the planet
  }

  /** Deterministic landing-site pick: flattest, dry spot within ~0.5 km of the requested lat/lon (needs planet.surfaceAt). Moves k.dirL. */
  _pickSite(k) {
    k.sited = true;
    const b = k.body, planet = b.parts && b.parts.planet;
    if (!planet || !planet.surfaceAt || !planet.heightAt) return;
    const out = this._so || (this._so = { normal: new V3(), up: new V3() });
    const R = b.radius, t1 = new V3(), t2 = new V3(), c = new V3(), pos = new V3(), up0 = new V3(0, 1, 0);
    t1.crossVectors(k.dirL, Math.abs(k.dirL.y) < 0.95 ? up0 : _z.set(1, 0, 0)).normalize(); t2.crossVectors(k.dirL, t1);
    let best = null, bs = 1e9;
    for (let ring = 0; ring <= 12; ring++) {
      const n = ring ? 12 : 1;
      for (let a = 0; a < n; a++) {
        const ang = (a / n) * Math.PI * 2, rad = ring * 40 / R;
        c.copy(k.dirL).addScaledVector(t1, Math.cos(ang) * rad).addScaledVector(t2, Math.sin(ang) * rad).normalize();
        const h = planet.heightAt(c);
        pos.copy(c).multiplyScalar(R + h + 3).applyQuaternion(b.quat).add(b.centerUniv);
        const r = planet.surfaceAt(pos, out);
        const slope = Math.acos(clamp(out.normal.dot(out.up), -1, 1));
        const score = slope + (r.onWater ? 5 : 0) + ring * 0.02;
        if (ring === 0 && !r.onWater && slope < 0.15) return;          // the requested spot is already fine: do not move the target
        if (score < bs) { bs = score; best = c.clone(); }
      }
    }
    if (best) k.dirL.copy(best);
  }

  _fwdTangent(rhat, out) {
    const s = this.p.ship;
    out.set(0, 0, -1).applyQuaternion(s.quat); out.addScaledVector(rhat, -out.dot(rhat));
    if (out.lengthSq() < 1e-6) out.crossVectors(rhat, _z.set(0, 1, 0));
    return out.normalize();
  }

  _descend(dt, k) {
    const p = this.p, s = p.ship, g = p.guide, b = k.body, planet = b.parts && b.parts.planet;
    // ---- target point ----
    const dirU = _a.copy(k.dirL).applyQuaternion(b.quat);                        // universe unit dir of the target
    const gh = planet && planet.heightAt ? planet.heightAt(k.dirL) : 0;
    const aimAlt = k.land ? p._bottom() - 0.6 : k.alt;                            // ship-origin height above terrain at the target
    const Rt = b.radius + gh + aimAlt;
    // ---- geometry ----
    _b.copy(s.pos).sub(b.centerUniv);
    const rl = _b.length(), rhat = _b.multiplyScalar(1 / rl);
    const cosA = clamp(rhat.dot(dirU), -1, 1);
    const D = Math.acos(cosA) * Rt;                                                // arc distance to the target
    const hAbove = rl - Rt;                                                        // height above the target-altitude sphere
    _c.copy(dirU).addScaledVector(rhat, -cosA);
    const hl = _c.length();
    if (hl < 1e-7 || D < 12) this._fwdTangent(rhat, _c); else _c.multiplyScalar(1 / hl);   // horizontal heading unit (toward the target); frozen when almost there
    const hG = Math.max(isFinite(s.groundAlt) ? s.groundAlt : hAbove, 0);
    if (k.land && !k.sited && D < 12000 && planet && planet.surfaceAt) this._pickSite(k);
    if (k.land && hG - p._bottom() < k.gearAlt) p.gearWanted = true;
    if (!k.started) {
      k.started = true; k.h0 = Math.max(hAbove, 1); k.env = s.speed;
      // plunge angle: the requested gamma, steeper if the target is too close for it (straight glide to the low-flight entry point), capped at ~65 deg
      const need = Math.atan2(Math.max(k.h0 - k.lowAlt, 0), Math.max(D - k.lowDist - k.flare * 0.5, 800));
      k.gEff = Math.min(1.15, Math.max(k.gamma, need));
    }
    this.info.dist = D; this.info.alt = hG;
    // ---- altitude profile (above the target sphere): flat while far, then slope tan(gamma) with a quadratic flare into the low-flight altitude ----
    const tanG = Math.tan(k.gEff), W = k.flare, x = Math.max(D - k.lowDist, 0);
    const sx = x >= W ? (x - W * 0.5) * tanG : x * x * tanG / (2 * W);
    const dsdx = x >= W ? tanG : tanG * x / W;
    const prof = k.lowAlt + sx;
    let hd = Math.min(k.h0, prof), slope = prof < k.h0 ? dsdx : 0;
    // ---- phase ----
    let ph = hd >= k.h0 - 1 ? 'coast' : (x >= W ? 'plunge' : 'low');
    if (k.land && hG < 450 && D < 1100) ph = 'terminal';
    else if (!k.land && D < 30 + 0.25 * hG && Math.abs(hAbove - 0) < 20 + 0.2 * hG) ph = 'hold';
    k.phase = ph; this.info.phase = ph;
    // ---- speed: seamless-descent cap with a gentle ramp from the entry speed ----
    const floor = (ph === 'plunge' || ph === 'low') ? k.lowSpeed : (ph === 'terminal' ? 20 : 25);
    let vcap = Math.min(k.speed, Math.max(TUNE.cruise.capK * hG, floor));
    if (vcap > k.env) k.env += (vcap - k.env) * damp(0.45, dt); else k.env = vcap;
    vcap = Math.min(vcap, k.env);
    let vh, vz, pmax = 0.9;
    g.tau = 0.5;
    if (ph === 'terminal') {
      // Cinematic landing: distance-based glidepath that ends in a hover over the spot -> gear down by ~100 m -> flare (round-out, nose up) -> settle -> soft touchdown
      const hc = Math.max(hG - p._bottom(), 0);                                   // clearance of the gear above the ground
      const vApp = Math.min(k.lowSpeed, k.speed, 15 + 60 * smooth(5, 80, hc));     // fast and high, slower and lower (then the 0.3*D run-out brings it to a stop)
      vh = Math.min(vApp, 0.3 * D);                                               // exponential run-out: stops over the spot (no speed floor, no hunting)
      const hcDes = 4.5 + 0.115 * Math.max(D - 20, 0);                            // 6.5 degree glide path ending 4.5 m above the touchdown point
      let vzT = clamp((hcDes - hc) * 0.8 - (D > 20 ? vh * 0.115 : 0), -25, D > 60 ? 0.3 : 3);   // below the glide path: level off and wait (never climb away)
      if (hc < 9) {                                                               // hover-settle over the spot, then 0.8 m/s down
        if (k.hoverAt === undefined) k.hoverAt = k.t;
        if ((D < 4 && s.speed < 3) || k.t - k.hoverAt > 6) k.settleT = (k.settleT || 0) + dt;
        if ((k.settleT || 0) > 0.8) vzT = -1.0;
      }
      vz = Math.max(vzT, -Math.min(0.35 * hG + 1.2, Math.max(k.speed, 2.5)));
      p.gearWanted = true; g.tau = 0.6; pmax = 0.12;
      g.thrustHint = 0.4 + 0.3 * smooth(80, 8, hc) + 0.03 * Math.sin(k.t * 9);   // engines/RCS glow harder as it settles (WP-B2 dust keys off ship.thrust)
      k.aoaFlare = 0.15 * smooth(30, 12, hc) * sat(vh / 5);
      if (s.mode === 'landed') { this._done(k); this.task = null; g.active = false; return; }
    } else if (ph === 'hold') {
      vh = 0.8 * D; vz = clamp(-hAbove * 0.8, -20, 20); g.tau = 0.8; pmax = 0.1;
      this._done(k);
      if (!k.hold) { this.task = null; g.active = false; return; }
    } else {
      vh = Math.min(vcap, 6 + 0.28 * D);
      if (planet && planet.heightAt && D > 300) {                                   // terrain following: stay above the ground ahead
        const aa = clamp(vh * 3.0, 200, 80000) / rl;
        _d.copy(rhat).multiplyScalar(Math.cos(aa)).addScaledVector(_c, Math.sin(aa));
        _qi.copy(b.quat).invert(); _e.copy(_d).applyQuaternion(_qi);
        const gAhead = planet.heightAt(_e);
        hd = Math.max(hd, b.radius + gAhead + 25 + 0.55 * (k.land ? k.lowAlt : Math.max(k.alt, 40)) - Rt);
      }
      vz = (hd - hAbove) * 0.7 - vh * slope;
      vz = clamp(vz, -Math.max((tanG * 1.2 + 0.1) * vh + 30, 0.8 * vcap), 0.4 * vh + 30);
    }
    g.vd.copy(_c).multiplyScalar(vh).addScaledVector(rhat, vz);
    // ---- attitude: nose along the (pitch-limited) flight path, belly into the flow when heating, level at the end ----
    const pitch = ph === 'terminal' ? clamp(Math.atan2(vz, Math.max(vh, 8)), -0.12, 0.2) : clamp(Math.atan2(vz, Math.max(vh, 1e-3)), -pmax, 0.35);
    _d.copy(_c).multiplyScalar(Math.cos(pitch)).addScaledVector(rhat, Math.sin(pitch));
    this.fwd.lerp(_d, damp(3, dt)).normalize();
    const aoaT = (ph === 'plunge' || ph === 'coast') ? 0.20 * s.heat : (ph === 'terminal' ? (k.aoaFlare || 0) : 0);
    this._look(this.fwd, rhat, dt, D < 40 ? 0 : 1.4, aoaT);                       // no banking right at the target
    this.info.vh = vh; this.info.vz = vz;
  }

  _follow(dt, k) {
    const p = this.p, s = p.ship, g = p.guide, b = k.body, path = k.path, R = b.radius;
    _qi.copy(b.quat).invert();
    _b.copy(s.pos).sub(b.centerUniv); const rl = _b.length();
    _u1.copy(_b).multiplyScalar(1 / rl);                                          // radial (universe)
    _u2.copy(_u1).applyQuaternion(_qi);                                           // ship direction, planet-local
    const Dr = path.dirs, kMax = Math.min(path.n - 1, k.si + Math.ceil((k.v * dt * 3 + 150) / path.ds));
    let best = k.si, bd = -2;
    for (let j = Math.max(0, k.si - 8); j <= kMax; j++) { const d = _u2.x * Dr[j * 3] + _u2.y * Dr[j * 3 + 1] + _u2.z * Dr[j * 3 + 2]; if (d > bd) { bd = d; best = j; } }
    if (best > k.si) k.si = best;
    k.s = path.s[k.si];
    // speed: lateral-acceleration limit from the curvature ahead, smoothed
    const lead = Math.max(30, k.v * 0.9), kap = path.curvatureAt(k.s + lead);
    const vT = Math.max(Math.min(k.speed, kap > 1e-6 ? Math.sqrt(k.aLat / kap) : 1e9), 12);
    k.v += (vT - k.v) * damp(1.0, dt);
    // horizontal: path tangent at the lead point + cross-track pull toward the path point at the ship's progress
    path.tangentAt(k.s + lead, _u3).applyQuaternion(b.quat);
    _u3.addScaledVector(_u1, -_u3.dot(_u1)).normalize();
    path.dirAt(k.s, _u4); _u4.sub(_u2).multiplyScalar(rl).applyQuaternion(b.quat);
    _u4.addScaledVector(_u1, -_u4.dot(_u1));
    const ct = _u4.length(), ctMax = 0.4 * k.v; if (ct > ctMax) _u4.multiplyScalar(ctMax / ct);
    g.vd.copy(_u3).multiplyScalar(k.v).addScaledVector(_u4, 0.8);
    // vertical: slope-limited look-ahead envelope (early climbs, never clips)
    const ep = k.envP; ep.v = k.v;
    const sH = k.s + Math.max(20, k.v * 0.6);
    const H = envelope(path, sH, ep), dHds = (envelope(path, sH + 20, ep) - H) / 20;
    let vz = (R + H - rl) * 1.1 + dHds * k.v;
    vz = clamp(vz, -Math.max(25, 0.35 * k.v), Math.max(40, 0.6 * k.v + 20));
    if (s.groundAlt < k.minAgl) vz += (k.minAgl - s.groundAlt) * 3;                // emergency pull-up
    g.vd.addScaledVector(_u1, vz);
    const pitch = clamp(Math.atan2(vz, Math.max(k.v, 1e-3)), -0.5, 0.5);
    _d.copy(_u3).multiplyScalar(Math.cos(pitch)).addScaledVector(_u1, Math.sin(pitch));
    this.fwd.lerp(_d, damp(4, dt)).normalize();
    this._look(this.fwd, _u1, dt, 1.8 * k.bank, 0);
    g.thrustHint = 0.45 + 0.4 * sat(k.v / 250);
    const inf = this.info; inf.progress = k.s / Math.max(path.endS, 1); inf.alt = s.groundAlt; inf.speed = k.v; inf.dist = Math.max(path.endS - k.s, 0); inf.phase = 'follow';
    if (!inf.done && k.s >= path.endS - Math.max(6, k.v * 0.15)) { this._done(k); if (this.task !== k) return; }
    if (k.s >= (k.end === 'continue' ? path.total - 10 : path.endS - Math.max(6, k.v * 0.15))) {
      if (k.end === 'release') this.release(); else this.task = { kind: 'hover', t: 0 };
    }
  }

  _along(dt, k) {
    const p = this.p, s = p.ship, g = p.guide, b = k.body, spl = k.spl;
    if (b) { _qi.copy(b.quat).invert(); _u1.copy(s.pos).sub(b.centerUniv).applyQuaternion(_qi); } else _u1.copy(s.pos);
    const kMax = Math.min(spl.n - 1, k.si + Math.ceil((k.v * dt * 3 + 100) / spl.ds));
    let best = k.si, bd = Infinity;
    for (let j = Math.max(0, k.si - 6); j <= kMax; j++) { const d = spl.pts[j].distanceToSquared(_u1); if (d < bd) { bd = d; best = j; } }
    if (best > k.si) k.si = best;
    k.s = spl.s[k.si];
    const lead = Math.max(25, k.v * 0.9), kap = spl.curvatureAt(k.s + lead);
    const vT = Math.max(Math.min(k.speed, kap > 1e-7 ? Math.sqrt(k.aLat / kap) : 1e9), 10);
    k.v += (vT - k.v) * damp(1.0, dt);
    spl.tangentAt(k.s + lead, _u3); spl.at(k.s, _u4); _u4.sub(_u1);              // cross-track (path frame)
    if (b) { _u3.applyQuaternion(b.quat); _u4.applyQuaternion(b.quat); }
    const ct = _u4.length(), ctMax = 0.4 * k.v; if (ct > ctMax) _u4.multiplyScalar(ctMax / ct);
    g.vd.copy(_u3).multiplyScalar(k.v).addScaledVector(_u4, 0.8);
    const near = s.nearest && s.nearest.body.kind !== 'star' && s.nearest.altitude < 5e5;
    if (k.minAgl > 0 && s.groundAlt < k.minAgl) g.vd.addScaledVector(s.up, (k.minAgl - s.groundAlt) * 3);
    _d.copy(g.vd); if (_d.lengthSq() > 1) _d.normalize(); else _d.copy(this.fwd);
    this.fwd.lerp(_d, damp(4, dt)).normalize();
    if (near) _u5.copy(s.up); else _u5.copy(k.up);                                // stable horizon reference (planet up, else opts.up / +Y): no roll creep
    if (Math.abs(_u5.dot(this.fwd)) > 0.98) _u5.set(1, 0, 0);
    this._look(this.fwd, _u5, dt, 1.8 * k.bank, 0);
    g.thrustHint = 0.45 + 0.4 * sat(k.v / 250);
    const inf = this.info; inf.progress = k.s / Math.max(spl.total, 1); inf.speed = k.v; inf.dist = Math.max(spl.total - k.s, 0); inf.phase = 'along';
    if (k.s >= spl.total - Math.max(5, k.v * 0.12)) {
      if (!inf.done) { this._done(k); if (this.task !== k) return; }
      if (k.end === 'release') this.release(); else if (k.end !== 'continue') this.task = { kind: 'hover', t: 0 };
    }
  }

  _takeoff(dt, k) {
    const p = this.p, s = p.ship, g = p.guide, near = s.nearest;
    if (!k.started) { k.started = true; k.base = s.groundAlt; }
    const up = s.up;
    const h = s.groundAlt;
    const vz = clamp((k.alt - h) * 0.6, 2, 70) * smooth(0, 6, h - (k.base || 0) + 3);
    g.vd.copy(up).multiplyScalar(Math.max(vz, h < 8 ? 8 : 0)); g.tau = 0.8;
    g.takeoff = h < 12;
    if (s.mode === 'atmo' && h > 40) { this.fwd.set(0, 0, -1).applyQuaternion(s.quat); this.fwd.addScaledVector(up, -this.fwd.dot(up)); if (this.fwd.lengthSq() < 1e-6) this.fwd.set(1, 0, 0); this.fwd.normalize(); this._look(this.fwd, up, dt, 1, 0); }
    if (h >= k.alt - 5) { this._done(k); this.task = { kind: 'hover', t: 0 }; }
  }
}
