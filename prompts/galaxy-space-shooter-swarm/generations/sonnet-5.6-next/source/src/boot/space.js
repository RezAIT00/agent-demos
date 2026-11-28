// Integrator-side geometry helpers: planet frames, sun-relative placement, terrain probing, scenario poses.
// All positions are UNIVERSE doubles (THREE.Vector3). Nothing here runs per frame except MotionTracker.update.
import * as THREE from 'three';

export const deg = (d) => (d * Math.PI) / 180;
const TAU = Math.PI * 2;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const finite3 = (v) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);

/** Quaternion for a ship-like frame: forward = -Z, up = +Y, right = +X. */
export function quatFromFwdUp(fwd, up, out = new THREE.Quaternion()) {
  const f = new THREE.Vector3().copy(fwd).normalize();
  const u = new THREE.Vector3().copy(up);
  u.addScaledVector(f, -u.dot(f));
  if (u.lengthSq() < 1e-12) { u.set(0, 1, 0); u.addScaledVector(f, -u.dot(f)); if (u.lengthSq() < 1e-12) { u.set(1, 0, 0); u.addScaledVector(f, -u.dot(f)); } }
  u.normalize();
  const x = new THREE.Vector3().crossVectors(f, u).normalize();
  _m4.makeBasis(x, u, f.clone().negate());
  return out.setFromRotationMatrix(_m4);
}

export const findStar = (world) => (world && world.bodies ? world.bodies.find((b) => b.kind === 'star') : null) || null;
export const planetBodies = (world) => (world && world.bodies ? world.bodies.filter((b) => b.kind === 'planet') : []);
export function findHomeBody(world, home) {
  const pd = world && world.system && world.system.desc && world.system.desc.planets ? world.system.desc.planets[home.planetIndex] : null;
  const bodies = (world && world.bodies) || [];
  return (pd && bodies.find((b) => b.desc === pd || (b.desc && b.desc.id === pd.id))) || planetBodies(world)[home.planetIndex] || planetBodies(world)[0] || null;
}

/** Unit vector from posUniv toward the star. */
export function sunDir(world, posUniv, out = new THREE.Vector3()) {
  if (world && typeof world.sunDirAt === 'function') {
    try {
      const r = world.sunDirAt(posUniv, out);
      if (r && r !== out) out.copy(r);
      if (finite3(out) && out.lengthSq() > 0.25) return out.normalize();
    } catch (_) { /* fall through */ }
  }
  const star = findStar(world);
  if (star) { out.copy(star.centerUniv).sub(posUniv); if (out.lengthSq() > 0) return out.normalize(); }
  return out.set(0, 0, -1);
}

/** Tracks the real angular velocity of a body from its quaternion (so we never guess spin sign / time scale). Runs as a system (order 11). */
export class MotionTracker {
  constructor() { this.body = null; this.prev = new THREE.Quaternion(); this.has = false; this.omega = new THREE.Vector3(); this.order = 11; }
  setBody(b) { this.body = b; this.has = false; this.omega.set(0, 0, 0); }
  update(dt) {
    const b = this.body;
    if (!b || !b.quat) return;
    if (this.has && dt > 1e-6) {
      _q.copy(this.prev).invert();
      _q2.copy(b.quat).multiply(_q);                  // dq = q_now * q_prev^-1  (world-space rotation)
      if (_q2.w < 0) { _q2.x = -_q2.x; _q2.y = -_q2.y; _q2.z = -_q2.z; _q2.w = -_q2.w; }
      const s = Math.sqrt(_q2.x * _q2.x + _q2.y * _q2.y + _q2.z * _q2.z);
      if (s > 1e-15) { const ang = 2 * Math.atan2(s, _q2.w); this.omega.set(_q2.x, _q2.y, _q2.z).multiplyScalar(ang / dt / s); }
      else this.omega.set(0, 0, 0);
    }
    this.prev.copy(b.quat); this.has = true;
  }
}

/** Velocity of a point rigidly attached to the body: body.velUniv + omega x r. */
export function surfaceVelocity(body, tracker, posUniv, out = new THREE.Vector3(), world = null) {
  if (world && typeof world.surfaceVelocityAt === 'function') { // D1: honours world.timeScale
    try { world.surfaceVelocityAt(posUniv, out, body); if (finite3(out)) return out; } catch (_) { /* fall through to the tracker */ }
  }
  const w = _a.set(0, 0, 0);
  if (tracker && tracker.has && tracker.body === body && finite3(tracker.omega)) w.copy(tracker.omega);
  else { const P = body.desc && body.desc.rotationPeriod; if (P && Number.isFinite(P)) w.set(0, 1, 0).applyQuaternion(body.quat).multiplyScalar(TAU / P); }
  _b.copy(posUniv).sub(body.centerUniv);
  out.crossVectors(w, _b);
  if (body.velUniv && finite3(body.velUniv)) out.add(body.velUniv);
  return out;
}

/** Pure terrain queries for a body (uses the loaded Planet when present, else createTerrainFn from terrain-fn.js). */
export class TerrainProbe {
  constructor(mods, body) {
    this.body = body; this.desc = body.desc || {};
    this.R = this.desc.radius || body.radius;
    this.sea = this.desc.terrain && this.desc.terrain.seaLevel != null ? this.desc.terrain.seaLevel : null;
    this.fn = null; this._qInv = new THREE.Quaternion();
    try { if (mods && mods.terrainFn && mods.terrainFn.createTerrainFn) this.fn = mods.terrainFn.createTerrainFn(this.desc); } catch (e) { console.warn('[ascendant] createTerrainFn failed: ' + (e && e.message)); }
    this.biomeNames = new Map();
    if (this.fn && this.fn.BIOMES) for (const b of this.fn.BIOMES) this.biomeNames.set(b.id, String(b.name || b.id).toLowerCase());
  }
  get available() { return !!(this.fn || (this.body.parts && this.body.parts.planet && this.body.parts.planet.heightAt)); }
  localDir(nUniv, out = new THREE.Vector3()) { this._qInv.copy(this.body.quat).invert(); return out.copy(nUniv).applyQuaternion(this._qInv); }
  /** height (m above desc.radius) at a unit direction in the planet-local frame */
  height(nl) {
    const planet = this.body.parts && this.body.parts.planet;
    if (planet && typeof planet.heightAt === 'function') { try { const h = planet.heightAt(nl); if (Number.isFinite(h)) return h; } catch (_) { /* use fn */ } }
    if (this.fn) { const h = this.fn.height(nl.x, nl.y, nl.z); if (Number.isFinite(h)) return h; }
    return 0;
  }
  biome(nl, h) { if (!this.fn || !this.fn.biome) return null; try { return this.fn.biome(nl.x, nl.y, nl.z, h); } catch (_) { return null; } }
  biomeName(b) { return b ? this.biomeNames.get(b.id) || String(b.name || b.id).toLowerCase() : ''; }
  /** radius (from planet center) of the visible/walkable surface along a universe unit direction: max(terrain, sea) */
  groundRadius(nUniv) { const nl = this.localDir(nUniv, _c); const h = this.height(nl); return this.R + Math.max(h, this.sea != null ? this.sea : -1e30); }
}

// ---- poses ------------------------------------------------------------------------------------------------------------------------
/** Frame around a planet: sun direction s, north N, orbit-plane basis (s, w) tilted by `tilt` so shots are not dead equatorial.
 *  `f` can be a preallocated object (zero-alloc per-frame use by the title orbit). */
export function planetFrame(world, body, tilt = deg(16), f = null) {
  f = f || { s: new THREE.Vector3(), N: new THREE.Vector3(), p: new THREE.Vector3(), w: new THREE.Vector3(), center: null, R: 0 };
  const { s, N, p, w } = f;
  sunDir(world, body.centerUniv, s);
  N.set(0, 1, 0).applyQuaternion(body.quat);
  p.copy(N).addScaledVector(s, -N.dot(s));
  if (p.lengthSq() < 1e-8) { p.set(0, 1, 0).addScaledVector(s, -s.y); if (p.lengthSq() < 1e-8) p.set(1, 0, 0).addScaledVector(s, -s.x); }
  p.normalize();                                   // north, perpendicular to the sun direction
  _a.crossVectors(N, s);
  if (_a.lengthSq() < 1e-8) _a.crossVectors(p, s);
  _a.normalize();                                  // "dusk side" tangent, perpendicular to s
  w.copy(_a).multiplyScalar(Math.cos(tilt)).addScaledVector(p, Math.sin(tilt)).normalize();
  f.center = body.centerUniv; f.R = (body.desc && body.desc.radius) || body.radius;
  return f;
}
/** unit vector at angle theta from the sub-solar point, towards w */
export const dirAt = (f, theta, out = new THREE.Vector3()) => out.copy(f.s).multiplyScalar(Math.cos(theta)).addScaledVector(f.w, Math.sin(theta));
/** unit tangent of the "towards the sun" direction at angle theta */
export const sunwardTangent = (f, theta, out = new THREE.Vector3()) => out.copy(f.s).multiplyScalar(Math.sin(theta)).addScaledVector(f.w, -Math.cos(theta));
export function circularSpeed(desc, r) { const g = (desc && desc.gravity) || 9.8, R = (desc && desc.radius) || r; return Math.sqrt((g * R * R) / Math.max(r, R)); }

export const ORBIT_ALT_FRAC = 0.085; // ~290 km over a 3400 km world: horizon dip ~22 deg, so limb + rising star share one 60 deg frame
/** Stunning arrival: low orbit over the dawn terminator, flying sunward. */
export function orbitPose(ctx, o = {}) {
  const { world, home } = ctx, body = home.body;
  const f = planetFrame(world, body, o.tilt != null ? o.tilt : deg(16));
  const theta = o.theta != null ? o.theta : deg(93);              // just past the terminator: warm dawn light on the clouds, the star a few degrees above the limb
  const alt = o.alt != null ? o.alt : (o.altFrac != null ? o.altFrac : ORBIT_ALT_FRAC) * f.R;
  const r = f.R + alt;
  const n = dirAt(f, theta), t = sunwardTangent(f, theta);
  const pos = body.centerUniv.clone().addScaledVector(n, r);
  const speed = o.speed != null ? o.speed : circularSpeed(body.desc, r);
  const vel = (body.velUniv ? body.velUniv.clone() : new THREE.Vector3()).addScaledVector(t, speed);
  const pitch = o.pitch != null ? o.pitch : deg(-9);              // nose slightly down: the limb sits in the lower third, the sunrise above it
  const fwd = t.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(n, Math.sin(pitch));
  return { pos, vel, quat: quatFromFwdUp(fwd, n), n, t, f, r, speed, name: o.name || 'orbit' };
}

/** Planet ahead, a few radii out, gibbous phase, closing at cruise speed. */
export function approachPose(ctx, o = {}) {
  const { world, home } = ctx, body = home.body;
  const f = planetFrame(world, body, deg(14));
  const theta = o.theta != null ? o.theta : deg(58);
  const d = o.alt != null ? f.R + o.alt : (o.distRadii != null ? o.distRadii : 2.8) * f.R;
  const n = dirAt(f, theta);
  const pos = body.centerUniv.clone().addScaledVector(n, d);
  const fwd0 = n.clone().multiplyScalar(-1).addScaledVector(f.p, 0.22).normalize();
  const up = f.p.clone();
  const right0 = new THREE.Vector3().crossVectors(fwd0, up).normalize();
  const yaw = o.yaw != null ? o.yaw : deg(24);                      // look past the planet: it sits in the left third, the ship in the clear
  const fwd = fwd0.clone().multiplyScalar(Math.cos(yaw)).addScaledVector(right0, Math.sin(yaw)).normalize();
  const speed = o.speed != null ? o.speed : 1500;
  const vel = (body.velUniv ? body.velUniv.clone() : new THREE.Vector3()).addScaledVector(fwd, speed);
  return { pos, vel, quat: quatFromFwdUp(fwd, up), n, f, r: d, speed, name: 'approach' };
}

/** Horizontal heading at direction n, rotated psi from the toward-sun azimuth. */
function headingAt(f, n, psi) {
  const toSun = f.s.clone().addScaledVector(n, -f.s.dot(n));
  if (toSun.lengthSq() < 1e-10) toSun.copy(f.w);
  toSun.normalize();
  const side = new THREE.Vector3().crossVectors(n, toSun).normalize();
  return toSun.multiplyScalar(Math.cos(psi)).addScaledVector(side, Math.sin(psi)).normalize();
}

/** Re-entry: ~90 km up on the sunlit side, steep and fast. */
export function reentryPose(ctx, o = {}) {
  const { world, home, probe, tracker } = ctx, body = home.body;
  const f = planetFrame(world, body, deg(10));
  const n = dirAt(f, o.theta != null ? o.theta : deg(52));
  const alt = o.alt != null ? o.alt : 90e3;
  const gr = probe.groundRadius(n);
  const pos = body.centerUniv.clone().addScaledVector(n, gr + alt);
  const heading = headingAt(f, n, o.psi != null ? o.psi : deg(75));
  const gamma = deg(o.gamma != null ? o.gamma : 9);
  const vdir = heading.clone().multiplyScalar(Math.cos(gamma)).addScaledVector(n, -Math.sin(gamma)).normalize();
  const speed = o.speed != null ? o.speed : 5200;
  const vel = surfaceVelocity(body, tracker, pos, new THREE.Vector3(), world).addScaledVector(vdir, speed);
  // nose slightly above the velocity vector (angle of attack) - heat shield first
  const aoa = deg(14), side = new THREE.Vector3().crossVectors(vdir, n).normalize();
  const fwd = vdir.clone().applyAxisAngle(side, aoa);
  return { pos, vel, quat: quatFromFwdUp(fwd, n), n, f, r: gr + alt, speed, name: 'reentry' };
}

/** Score candidate ground spots on the circle where the sun stands `sunEl` above the horizon: coast + forest, gentle slope. */
export function findGoldenSpot(ctx, o = {}) {
  const { world, home, probe } = ctx, body = home.body;
  const f = planetFrame(world, body, 0);
  const theta = Math.PI / 2 - deg(o.sunEl != null ? o.sunEl : 9);
  const N = o.samples || 360;
  const u = f.w.clone(), v = new THREE.Vector3().crossVectors(f.s, u).normalize();
  let best = null;
  const nl = new THREE.Vector3(), tmp = new THREE.Vector3(), nn = new THREE.Vector3();
  const sea = probe.sea;
  const hAt = (n) => { probe.localDir(n, nl); return probe.height(nl); };
  for (let k = 0; k < N; k++) {
    const a = (k / N) * TAU;
    const n = f.s.clone().multiplyScalar(Math.cos(theta)).addScaledVector(u, Math.sin(theta) * Math.cos(a)).addScaledVector(v, Math.sin(theta) * Math.sin(a)).normalize();
    probe.localDir(n, nl);
    const h = probe.height(nl);
    const b = probe.biome(nl, h);
    const bn = probe.biomeName(b);
    let score = 0;
    const land = sea == null ? true : h > sea + 1.5;
    if (!land) score -= 6;
    if (sea != null) { const d = h - sea; if (d > 2 && d < 150) score += 3 - d / 60; if (d > 1500) score -= 2; } else if (h > 2500) score -= 2;
    if (o.prefer && o.prefer.test(bn)) score += 3.5;
    if (o.avoid && o.avoid.test(bn)) score -= 6;
    if (/forest|jungle|taiga|wood|grove|boreal|rain/.test(bn)) score += o.prefer ? 0 : 3;
    else if (/grass|meadow|savanna|plain|steppe|shrub/.test(bn)) score += 1.2;
    else if (/snow|ice|glacier|desert|barren|rock/.test(bn)) score -= 1;
    // coast: land + water within ~2.2 km, and local relief
    let wet = 0, dry = 0, relief = 0;
    const R = f.R;
    for (let j = 0; j < 6; j++) {
      const aa = (j / 6) * TAU, rr = 2200 / R;
      tmp.copy(n).addScaledVector(u, Math.cos(aa) * rr).addScaledVector(v, Math.sin(aa) * rr).normalize();
      const h2 = hAt(tmp);
      if (sea != null && h2 <= sea + 0.5) wet++; else dry++;
      relief = Math.max(relief, Math.abs(h2 - h));
    }
    if (sea != null && wet > 0 && dry > 0) score += 2.5;
    if (relief > 900) score -= 2; else if (relief > 220 && relief < 700) score += 0.6;
    if (o.flat) { for (let j = 0; j < 4; j++) { const aa = (j / 4) * TAU, rr = 90 / R; nn.copy(n).addScaledVector(u, Math.cos(aa) * rr).addScaledVector(v, Math.sin(aa) * rr).normalize(); if (Math.abs(hAt(nn) - h) > 3) score -= 3; } }
    if (!best || score > best.score) best = { score, n, h, biome: bn, a };
  }
  return best;
}

/** 120 m above terrain at golden hour, flying across the coast with the sun forward-left. */
export function lowPose(ctx, o = {}) {
  const { world, home, probe, tracker } = ctx, body = home.body;
  const spot = findGoldenSpot(ctx, { sunEl: o.sunEl != null ? o.sunEl : 9, flat: !!o.flat, prefer: o.prefer, avoid: o.avoid });
  const f = planetFrame(world, body, 0);
  const n = spot.n;
  const alt = o.alt != null ? o.alt : 120;
  const gr = probe.groundRadius(n);
  const pos = body.centerUniv.clone().addScaledVector(n, gr + alt);
  const heading = headingAt(f, n, o.psi != null ? o.psi : deg(52));
  const speed = o.speed != null ? o.speed : 65;
  const vel = surfaceVelocity(body, tracker, pos, new THREE.Vector3(), world).addScaledVector(heading, speed);
  return { pos, vel, quat: quatFromFwdUp(heading, n), n, f, r: gr + alt, speed, spot, heading, name: o.name || 'low' };
}

/** Combat: open space on the sunlit side, a few radii out, flying tangentially with the planet below. */
export function combatPose(ctx, o = {}) {
  const { world, home } = ctx, body = home.body;
  const f = planetFrame(world, body, deg(20));
  const theta = deg(42), d = (o.distRadii != null ? o.distRadii : 2.6) * f.R;
  const n = dirAt(f, theta);
  const pos = body.centerUniv.clone().addScaledVector(n, d);
  const t = sunwardTangent(f, theta).multiplyScalar(-1);       // away from the sun => sun behind the shoulder, enemies lit
  const vel = (body.velUniv ? body.velUniv.clone() : new THREE.Vector3()).addScaledVector(t, 250);
  return { pos, vel, quat: quatFromFwdUp(t, n), n, t, f, r: d, speed: 250, name: 'combat' };
}

/** F's autopilot.descendTo/land target convention: planet-local lat (north +) / lon (0 = +Z, +90deg = +X). Returns the point  ahead of the ship's nadir, along its heading. */
export function groundTargetAhead(ctx, arcMeters) {
  const body = ctx.home.body, ship = ctx.engine.player.ship, R = (body.desc && body.desc.radius) || body.radius;
  const rhat = new THREE.Vector3().copy(ship.pos).sub(body.centerUniv).normalize();
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(ship.quat);
  fwd.addScaledVector(rhat, -fwd.dot(rhat));
  if (fwd.lengthSq() < 1e-8) fwd.crossVectors(rhat, new THREE.Vector3(0, 1, 0));
  fwd.normalize();
  const a = arcMeters / R;
  const dir = rhat.multiplyScalar(Math.cos(a)).addScaledVector(fwd, Math.sin(a));
  const nl = dir.applyQuaternion(new THREE.Quaternion().copy(body.quat).invert());
  return { lat: Math.asin(Math.max(-1, Math.min(1, nl.y))), lon: Math.atan2(nl.x, nl.z), body };
}

/** An orbital station (D1b world.stations[i], ~6 km across) seen from the side with the planet below and the star low: ship co-moving, aimed at the station centre. */
export function stationPose(ctx, o = {}) {
  const { world, home } = ctx;
  const st = o.station || (world && world.stations && world.stations[o.index || 0]);
  if (!st) throw new Error('no orbital station in this system');
  const planet = st.parent || home.body;
  const S = st.centerUniv, R = st.radius || (st.desc && st.desc.radius) || 1000;
  const u = new THREE.Vector3().copy(S).sub(planet.centerUniv).normalize();               // radial up at the station
  const sun = sunDir(world, S, new THREE.Vector3());
  const t = sun.clone().addScaledVector(u, -sun.dot(u));
  if (t.lengthSq() < 1e-8) t.set(1, 0, 0).addScaledVector(u, -u.x);
  t.normalize();                                                                          // sunward tangent
  const w = new THREE.Vector3().crossVectors(u, t).normalize();
  const d = o.dist != null ? o.dist : Math.max(900, 5 * R);                 // ~2.5 km for the 495 m ring station
  const az = o.az != null ? o.az : deg(165), el = o.el != null ? o.el : deg(10);   // behind the station looking sunward, a little above it: lit planet below, star upper-left
  const dir = t.clone().multiplyScalar(Math.cos(az)).addScaledVector(w, Math.sin(az)).multiplyScalar(Math.cos(el)).addScaledVector(u, Math.sin(el)).normalize();
  const pos = S.clone().addScaledVector(dir, d);
  const fwd = S.clone().sub(pos).normalize();
  const vel = st.velUniv ? st.velUniv.clone() : new THREE.Vector3();
  return { pos, vel, quat: quatFromFwdUp(fwd, u), u, t, r: d, name: 'station', station: st };
}
