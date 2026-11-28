// WP-F2 cinematic camera library.  Every factory returns a function  fn(rig, dt, engine)  for  player.camera.setMode('cinematic', fn)
// (or  player.camera.shot('orbitShip', opts)  /  player.camera.blendTo('trackSide', 2.5, opts) ).
// Deterministic: only uses rig.t / dt (no wall clock, no Math.random).  Positions are universe doubles, offsets are metres relative to the ship in a
// HORIZON basis (f = ship forward flattened onto the local horizon, u = planet up (ship up in deep space), r = f x u), so shots stay level over terrain.
// Common options for every shot:
//   fov:   number | {from,to,duration,delay,ease} | (t,rig)=>deg          field of view, animated over shot time
//   smooth: look-at smoothing rate in 1/s (0 = rigid)                       handheld: {amp:0.25 (deg), freq:1.0 (Hz), seed:1}  deterministic hand-held shake
//   units:  distances are metres unless a value is given as {L: n} (ship lengths).   groundClamp:false disables the keep-above-ground clamp.
import * as THREE from 'three';
import { clamp, damp, smooth } from './player.js';
import { mulberry32 } from '../core/rng.js';
import { dogfight } from './dogfightcam.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const TAU = Math.PI * 2;
const _m = new THREE.Matrix4(), _zero = new V3(), _qe = new THREE.Euler(), _qs = new Q4();
const _f = new V3(), _r = new V3(), _u = new V3(), _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3();

export const EASE = {
  smooth: (x) => x * x * (3 - 2 * x), linear: (x) => x, in: (x) => x * x, out: (x) => 1 - (1 - x) * (1 - x),
  inOut: (x) => (x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x)), cubic: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
};
const easeFn = (e) => (typeof e === 'function' ? e : EASE[e] || EASE.smooth);
const lerp = (a, b, t) => a + (b - a) * t;
const shipLen = (rig) => (rig.p.model && rig.p.model.length) || 26;
const num = (v, L, d) => (v === undefined || v === null ? d : (typeof v === 'object' && v.L !== undefined ? v.L * L : v));

/** horizon basis around the ship: f = forward on the horizon, u = up, r = right (f x u). Uses the velocity direction when the ship is moving (steadier than the nose). */
function basis(rig, f, r, u, useVel) {
  const s = rig.p.ship;
  const near = s.nearest && s.nearest.body.kind !== 'star' && s.nearest.altitude < 6e5;
  if (near) u.copy(s.up); else u.set(0, 1, 0).applyQuaternion(s.quat);
  if (useVel && s.speed > 8) f.copy(s.vel).normalize(); else f.set(0, 0, -1).applyQuaternion(s.quat);
  f.addScaledVector(u, -f.dot(u));
  if (f.lengthSq() < 1e-6) { f.set(0, 0, -1).applyQuaternion(s.quat).addScaledVector(u, -u.dot(_e.set(0, 0, -1).applyQuaternion(s.quat))); if (f.lengthSq() < 1e-6) f.set(1, 0, 0); }
  f.normalize(); r.crossVectors(f, u).normalize();
}

function fovAt(spec, tt, rig, dflt) {
  if (spec === undefined || spec === null) return dflt;
  if (typeof spec === 'number') return spec;
  if (typeof spec === 'function') return spec(tt, rig);
  const d = spec.duration || 4, k = clamp((tt - (spec.delay || 0)) / d, 0, 1);
  return lerp(spec.from, spec.to, easeFn(spec.ease)(k));
}

function handheld(rig, spec, tt, ph) {
  if (!spec) return;
  const a = (spec.amp === undefined ? 0.25 : spec.amp) * 0.0174533, fr = (spec.freq === undefined ? 1 : spec.freq) * TAU;
  const w = (i, k) => Math.sin(fr * tt * k + ph[i]);
  _qe.set(a * (0.6 * w(0, 0.71) + 0.4 * w(1, 1.73)), a * (0.6 * w(2, 0.83) + 0.4 * w(3, 1.51)), a * 0.45 * (0.7 * w(4, 0.59) + 0.3 * w(5, 1.9)), 'YXZ');
  rig.quat.multiply(_qs.setFromEuler(_qe));
  _a.set(w(1, 0.9), w(3, 1.1), w(5, 0.7)).multiplyScalar(a * 1.2).applyQuaternion(rig.quat);
  rig.pos.add(_a);
}

/** Build a shot function.  tick(rig, st, tt, dt) must set rig.pos and call aim(). */
function makeShot(opts, tick, dfov) {
  const rnd = mulberry32(((opts.handheld && opts.handheld.seed) || 1) >>> 0);
  const st = { t0: null, q: new Q4(), has: false, ph: [rnd() * TAU, rnd() * TAU, rnd() * TAU, rnd() * TAU, rnd() * TAU, rnd() * TAU], off: new V3(), init: false };
  const fn = function (rig, dt, engine) {
    if (st.t0 === null) st.t0 = rig.t;
    const tt = rig.t - st.t0;
    tick(rig, st, tt, dt, engine);
    if (opts.groundClamp !== false && rig.clampToGround) rig.clampToGround(rig.pos, opts.minAlt === undefined ? 2.2 : opts.minAlt);
    rig.fov = fovAt(opts.fov, tt, rig, dfov !== undefined ? dfov : rig.fov);
    handheld(rig, opts.handheld, tt, st.ph);
  };
  fn.reset = () => { st.t0 = null; st.has = false; st.init = false; };
  fn.shotState = st;
  return fn;
}

/** Aim the camera from eye to target with `up`; smoothing rate `k` (1/s, 0 = rigid). */
function aim(rig, st, eye, target, up, dt, k) {
  _d.copy(target).sub(eye);
  if (_d.lengthSq() < 1e-12) return;
  _m.lookAt(_zero, _d, up);
  _qs.setFromRotationMatrix(_m);
  if (!st.has || !(k > 0)) st.q.copy(_qs); else st.q.slerp(_qs, damp(k, dt));
  st.has = true;
  rig.quat.copy(st.q);
}

// ---------------------------------------------------------------------------------------------------------------------------------------------
/** Circle the ship.  {radius=3.4L, height=0.55L, rate=0.22 rad/s, start=0.9 rad (0 = behind, + = right), aimAhead=0.12L, fov=45, smooth=8} */
export function orbitShip(o = {}) {
  return makeShot(o, (rig, st, tt, dt) => {
    const s = rig.p.ship, L = shipLen(rig);
    basis(rig, _f, _r, _u, false);
    const R = num(o.radius, L, 3.4 * L), H = num(o.height, L, 0.55 * L), az = (o.start === undefined ? 0.9 : o.start) + (o.rate === undefined ? 0.22 : o.rate) * tt;
    _a.copy(_f).multiplyScalar(-Math.cos(az) * R).addScaledVector(_r, Math.sin(az) * R).addScaledVector(_u, H);
    rig.pos.copy(s.pos).add(_a);
    _b.copy(s.pos).addScaledVector(_f, num(o.aimAhead, L, 0.12 * L)).addScaledVector(_u, 0.05 * L);
    aim(rig, st, rig.pos, _b, _u, dt, o.smooth === undefined ? 8 : o.smooth);
  }, 45);
}

/** Run alongside the ship.  {distance=3.2L, height=0.2L, side=+1 (right) | -1, lead=0 (camera ahead of the ship), aimAhead=0.25L, follow=3, drift=0 (m, slow in/out), fov=50, smooth=5} */
export function trackSide(o = {}) {
  return makeShot(o, (rig, st, tt, dt) => {
    const s = rig.p.ship, L = shipLen(rig);
    basis(rig, _f, _r, _u, true);
    const side = o.side === undefined ? 1 : o.side, dist = num(o.distance, L, 3.2 * L) + (o.drift || 0) * Math.sin(tt * 0.35);
    _c.set(num(o.lead, L, 0), side * dist, num(o.height, L, 0.2 * L));                  // (f, r, u) components
    if (!st.init) { st.off.copy(_c); st.init = true; } else st.off.lerp(_c, damp(o.follow === undefined ? 3 : o.follow, dt));
    rig.pos.copy(s.pos).addScaledVector(_f, st.off.x).addScaledVector(_r, st.off.y).addScaledVector(_u, st.off.z);
    _b.copy(s.pos).addScaledVector(_f, num(o.aimAhead, L, 0.25 * L));
    aim(rig, st, rig.pos, _b, _u, dt, o.smooth === undefined ? 5 : o.smooth);
  }, 50);
}

/** Camera near the ground / sea, the ship flies past.  {ahead (m, default speed*4s), side=45 m (+ right), agl=3 m, fovFar=30, fovNear=62, smooth=9, aimAhead=0.1L} */
export function lowAngleFlyby(o = {}) {
  return makeShot({ ...o, fov: undefined }, (rig, st, tt, dt) => {
    const s = rig.p.ship, L = shipLen(rig);
    if (!st.init) {
      basis(rig, _f, _r, _u, true);
      const ahead = o.ahead !== undefined ? o.ahead : clamp(s.speed * 4, 150, 900), side = o.side === undefined ? 45 : o.side;
      _a.copy(s.pos).addScaledVector(_f, ahead).addScaledVector(_r, side);
      const g = rig.groundAt(_a);
      if (g) _a.addScaledVector(g.up, -g.altitude + (o.agl === undefined ? 3 : o.agl));
      st.body = g ? g.body : null; st.anchorU = _a.clone();
      if (st.body) st.anchorL = _a.clone().sub(st.body.centerUniv).applyQuaternion(_qs.copy(st.body.quat).invert());
      st.init = true;
    }
    if (st.body) rig.pos.copy(st.anchorL).applyQuaternion(st.body.quat).add(st.body.centerUniv);
    else { st.anchorU.add(rig.p.carry); rig.pos.copy(st.anchorU); }
    basis(rig, _f, _r, _u, true);
    _b.copy(s.pos).addScaledVector(_f, num(o.aimAhead, L, 0.1 * L));
    aim(rig, st, rig.pos, _b, _u, dt, o.smooth === undefined ? 9 : o.smooth);
    const dist = rig.pos.distanceTo(s.pos);
    rig.fov = lerp(o.fovFar === undefined ? 30 : o.fovFar, o.fovNear === undefined ? 62 : o.fovNear, smooth(320, 35, dist));
  });
}

/** High chase.  {distance=4.2L, height=2.0L, lag=1.4 s, drift=0.03 rad/s, aimAhead=0.3L, fov=42, smooth=3} */
export function heli(o = {}) {
  return makeShot(o, (rig, st, tt, dt) => {
    const s = rig.p.ship, L = shipLen(rig);
    basis(rig, _f, _r, _u, true);
    const az = (o.drift === undefined ? 0.03 : o.drift) * tt + (o.start || 0);
    _c.set(-Math.cos(az) * num(o.distance, L, 4.2 * L), Math.sin(az) * num(o.distance, L, 4.2 * L), num(o.height, L, 2.0 * L));
    if (!st.init) { st.off.copy(_c); st.init = true; } else st.off.lerp(_c, damp(1 / Math.max(o.lag === undefined ? 1.4 : o.lag, 0.05), dt));
    rig.pos.copy(s.pos).addScaledVector(_f, st.off.x).addScaledVector(_r, st.off.y).addScaledVector(_u, st.off.z);
    _b.copy(s.pos).addScaledVector(_f, num(o.aimAhead, L, 0.3 * L));
    aim(rig, st, rig.pos, _b, _u, dt, o.smooth === undefined ? 3 : o.smooth);
  }, 42);
}

/** Tight camera right behind the ship, rolling with it.  {distance=1.15L, height=0.22L, fov=68, follow=14, smooth=12} */
export function tailCam(o = {}) {
  return makeShot(o, (rig, st, tt, dt) => {
    const s = rig.p.ship, L = shipLen(rig);
    _c.set(0, num(o.height, L, 0.22 * L), num(o.distance, L, 1.15 * L));            // ship-local (x right, y up, z back)
    if (!st.init) { st.off.copy(_c); st.init = true; } else st.off.lerp(_c, damp(o.follow === undefined ? 14 : o.follow, dt));
    rig.pos.copy(s.pos).add(_a.copy(st.off).applyQuaternion(s.quat));
    _b.set(0, 0.04 * L, -2 * L).applyQuaternion(s.quat).add(s.pos);
    _u.set(0, 1, 0).applyQuaternion(s.quat);
    aim(rig, st, rig.pos, _b, _u, dt, o.smooth === undefined ? 12 : o.smooth);
    if (o.fov === undefined) rig.fov = 68;
  });
}

/** Camera on the nose looking forward.  {forward=0.48L, up=0.02L, fov=78, smooth=0 (rigid, rolls with the ship)} */
export function noseCam(o = {}) {
  return makeShot(o, (rig, st, tt, dt) => {
    const s = rig.p.ship, L = shipLen(rig);
    rig.pos.copy(s.pos).add(_a.set(0, num(o.up, L, 0.02 * L), -num(o.forward, L, 0.48 * L)).applyQuaternion(s.quat));
    _b.set(0, 0, -1000).applyQuaternion(s.quat).add(rig.pos);
    _u.set(0, 1, 0).applyQuaternion(s.quat);
    aim(rig, st, rig.pos, _b, _u, dt, o.smooth === undefined ? 0 : o.smooth);
    if (o.fov === undefined) rig.fov = 78;
  });
}

/** Camera trails the ship at an offset and looks at a body (planet/moon/star) with the ship in the foreground.
 *  {body: Body | 'nearest' | 'star', back=2.6L, right=1.2L, up=0.5L, shipWeight=0.25, follow=2.5, fov=50, smooth=4} */
export function lookAtBody(o = {}) {
  return makeShot(o, (rig, st, tt, dt) => {
    const s = rig.p.ship, L = shipLen(rig), w = rig.p.world;
    let body = o.body;
    if (body === 'nearest' || body === undefined) body = s.nearest && s.nearest.body;
    else if (body === 'star' && w && w.bodies) body = w.bodies.find((b) => b.kind === 'star');
    basis(rig, _f, _r, _u, false);
    _c.set(-num(o.back, L, 2.6 * L), num(o.right, L, 1.2 * L), num(o.up, L, 0.5 * L));
    if (!st.init) { st.off.copy(_c); st.init = true; } else st.off.lerp(_c, damp(o.follow === undefined ? 2.5 : o.follow, dt));
    rig.pos.copy(s.pos).addScaledVector(_f, st.off.x).addScaledVector(_r, st.off.y).addScaledVector(_u, st.off.z);
    if (body) {
      _b.copy(body.centerUniv).sub(rig.pos); const dist = _b.length(); _b.normalize();
      // low over the planet itself the 'body' is under us: blend from the forward horizon (low) to the body direction (high / far)
      const k = body.kind === 'star' ? 1 : smooth(0.15 * body.radius, 2.0 * body.radius, dist - body.radius);
      _b.multiplyScalar(k).addScaledVector(_f, 1 - k).normalize();
      _e.copy(s.pos).sub(rig.pos).normalize();
      const sw = o.shipWeight === undefined ? 0.25 : o.shipWeight;
      _b.multiplyScalar(1 - sw).addScaledVector(_e, sw).normalize().multiplyScalar(1e4).add(rig.pos);
    } else _b.copy(s.pos);
    aim(rig, st, rig.pos, _b, _u, dt, o.smooth === undefined ? 4 : o.smooth);
  }, 50);
}

/** Start tight on the ship and pull back to a wide reveal.
 *  {from:{back:0.3L,up:0.18L,right:0,fov:70}, to:{back:5L,up:1.2L,right:1.0L,fov:42}, duration=6 s, ease='smooth', aimAhead=0.2L, smooth=6} */
export function pullBackReveal(o = {}) {
  return makeShot({ ...o, fov: undefined }, (rig, st, tt, dt) => {
    const s = rig.p.ship, L = shipLen(rig);
    const A = { back: 0.3 * L, up: 0.18 * L, right: 0, fov: 70, ...(o.from || {}) }, B = { back: 5 * L, up: 1.2 * L, right: 1.0 * L, fov: 42, ...(o.to || {}) };
    const k = easeFn(o.ease)(clamp(tt / (o.duration || 6), 0, 1)), g = (a, b) => lerp(num(a, L, 0), num(b, L, 0), k);
    basis(rig, _f, _r, _u, false);
    rig.pos.copy(s.pos).addScaledVector(_f, -g(A.back, B.back)).addScaledVector(_r, g(A.right, B.right)).addScaledVector(_u, g(A.up, B.up));
    _b.copy(s.pos).addScaledVector(_f, num(o.aimAhead, L, 0.2 * L));
    aim(rig, st, rig.pos, _b, _u, dt, o.smooth === undefined ? 6 : o.smooth);
    rig.fov = lerp(A.fov, B.fov, k);
  });
}

/** Cross-fade between two camera functions over `duration` seconds: blend(a, b, 2.5, {ease:'smooth'}).  Works with any shot (and the built-ins below). */
export function blend(a, b, duration = 2, o = {}) {
  let t0 = null, ra = null, rb = null;
  const ease = easeFn(o.ease);
  const fn = function (rig, dt, engine) {
    if (t0 === null) { t0 = rig.t; ra = Object.create(rig); rb = Object.create(rig); for (const r of [ra, rb]) { r.pos = new V3(); r.quat = new Q4(); } }
    const k = clamp((rig.t - t0) / Math.max(duration, 1e-3), 0, 1);
    ra.pos.copy(rig.pos); ra.quat.copy(rig.quat); ra.fov = rig.fov; rb.pos.copy(rig.pos); rb.quat.copy(rig.quat); rb.fov = rig.fov;
    if (k < 1) a(ra, dt, engine);
    b(rb, dt, engine);
    if (k >= 1) { rig.pos.copy(rb.pos); rig.quat.copy(rb.quat); rig.fov = rb.fov; return; }
    const w = ease(k);
    rig.pos.copy(ra.pos).lerp(rb.pos, w); rig.quat.copy(ra.quat).slerp(rb.quat, w); rig.fov = lerp(ra.fov, rb.fov, w);
  };
  fn.reset = () => { t0 = null; if (a.reset) a.reset(); if (b.reset) b.reset(); };
  return fn;
}

// built-in camera modes as shot functions (so they can be blended from / to)
export const chase = () => (rig, dt) => rig._chase(dt, false);
export const cockpit = () => (rig, dt) => rig._cockpit(dt);
export const orbitMode = () => (rig, dt) => rig._orbit(dt);
export function builtinShot(mode) { return mode === 'cockpit' ? cockpit() : mode === 'orbit' ? orbitMode() : chase(); }

export { dogfight };
export const cine = { orbitShip, trackSide, lowAngleFlyby, heli, tailCam, noseCam, lookAtBody, pullBackReveal, blend, dogfight, chase, cockpit, orbitMode, EASE };
export default cine;
