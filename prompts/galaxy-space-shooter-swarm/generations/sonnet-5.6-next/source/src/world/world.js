// WP-D1 world.js - the World manager (CONTRACT 4.2). Owns the current star system's runtime: bodies, orbit/rotation kinematics, lazy creation of the
// visual "parts" via engine.factories (any subset may be missing -> lit-sphere fallbacks), arrival placement, and the gameplay queries.
// Registered as an engine system with order 10 by installWorld().
//
// Extras beyond the contract (all optional for consumers):
//   world.timeScale            default 0 = frozen (planets keep their epoch pose, no drift relative to the ship). >0 animates orbits+rotation (sim seconds per real second).
//   body.angVelUniv, world.surfaceVelocityAt(pos,out)  ground/atmosphere velocity at a point (use for co-moving flight when timeScale>0)
//   world.belts: pseudo-bodies {kind:'belt', desc:{inner,outer,count,seed}, parts:{belt}}      world.lastArrival
//   body.index (index into desc.planets, -1 for the star), body.parent, body.mu, body.state ('far'|'loading'|'near')
// WP-D1b (cinematic / gameplay helpers, all additive):
//   world.postcards (getter) / pickShowcase(kind) -> {systemId, planetIndex, moonIndex, name, why}     kinds: home ringed lava ice jungle crystal desert redDwarf blueGiant binary-feel
//   setSunElevation(body, latDeg, lonDeg, elevDeg, {evening}) / setTimeOfDay(body, hours, lonDeg) / sunElevationAt(body, latDeg, lonDeg)   (rotation phase; stays frozen at timeScale 0)
//   findSite(body, {kind, seed, flightKm}) -> {latDeg, lonDeg, altitude, biome, flight:{start,end,headingDeg,...}}   sitePose(body, site, {alt, pitch}) -> {pos, quat, vel}
//   world.stations (Body kind 'station'; NOT in world.bodies) / nearestStation(pos) -> {body, dist}; factories.station?.(engine, body) or a lit fallback mesh; 'body:approach' within 20 km
//   beltsNear(pos, r).   Parts created mid-step are synced once with the final pose (engine.step snapshots its system list -> otherwise one flash frame per creation).
import * as THREE from 'three';
import { createGalaxy } from './galaxy.js';
import { orbitState } from './orbits.js';
import { Rng, hash32 } from '../core/rng.js';
import { findSite, siteAt, dirFromLatLon } from './sites.js';
import { buildPostcards, SHOWCASE_KINDS } from './postcards.js';
import { createTerrainFn } from './planet/terrain-fn.js';

const TWO_PI = Math.PI * 2;
// WP-D1b additions: world.postcards / pickShowcase(kind) · setSunElevation / setTimeOfDay / sunElevationAt · findSite(body, spec) · world.stations (Body kind 'station', NOT in world.bodies) / nearestStation(pos)
// Hand-over timing (WP-B request): the real Planet compiles shaders / generates chunks asynchronously, so it is created EARLY. D2's FarBody starts fading at 30R; at the cruise cap
// (speed = 0.35 x altitude, i.e. 35 %/s) 80R -> 30R takes ln(79/29)/0.35 = 2.9 s of lead. The farbody is held opaque (setFade(1)) until the planet has been idle for several frames.
const LOAD_RADII = 80, UNLOAD_RADII = 100, SURFACE_LOAD_ALT = 3e5, SURFACE_DROP_ALT = 8e5;
const READY_FRAMES = 3, READY_MIN_AGE = 8;
const ST_APPROACH = 2e4, ST_LOAD = 2.5e5, ST_UNLOAD = 4e5, D2R = Math.PI / 180;
const ST_SPIN = { ring: 0.03, spire: 0, derelict: 0.008 };
const wrapPi = (x) => x - TWO_PI * Math.round(x / TWO_PI);
const V = THREE.Vector3, Q = THREE.Quaternion;
const AX = new V(1, 0, 0), AY = new V(0, 1, 0);
const _a = new V(), _b = new V(), _c = new V(), _d = new V(), _qa = new Q(), _qb = new Q(), _m = new THREE.Matrix4(), _st = {};
const FULL_PARTS = ['planet', 'atmosphere', 'ocean', 'clouds'];

export class World {
  constructor(engine, { seed = 1337, count = 6000 } = {}) {
    this.engine = engine; this.seed = seed >>> 0;
    this.galaxy = createGalaxy(seed, count);
    this.order = 10;
    this.system = null; this.bodies = []; this.belts = []; this.stations = [];
    this.timeScale = 0; this.simTime = 0;
    this.lastArrival = null;
    this._fresh = []; this._tracking = false; // parts created during update() that still need their first sync()
    this.farbodyFade = null;   // optional { start, end } in planet radii overriding D2's FarBody cross-fade window (default 30 -> 16)
    this._phase = new Map();   // body id -> rotation-phase override (rad), set by setSunElevation/setTimeOfDay; survives re-entering the system
    this._tf = new Map();      // body id -> cached TerrainFn (for findSite)
    this._pc = null;           // lazily built postcards
    this.showcaseKinds = SHOWCASE_KINDS.slice();
    this._viewer = new V();
    this._entering = false;
    this._sa = {};
    this._fb = new THREE.Group(); this._fb.name = 'world-fallback';
    engine.scene.add(this._fb);
    this._sphere = new THREE.SphereGeometry(1, 96, 48);
    this._light = null; this._ambient = null;
  }

  // ---------------------------------------------------------------------------------------------------------------- public API
  pickHome() { return this.galaxy.pickHome(); }

  /** Build the runtime for system `id`, optionally place the player. opts: { arrive:'outer'|'star'|'planet:<index>', altitude?:m, distance?:radii, from?:systemId, time?:s, place?:bool } */
  async enterSystem(id, opts = {}) {
    const engine = this.engine;
    this._entering = true;
    if (opts.from == null && this.system && this.system.desc.id !== id) opts = { ...opts, from: this.system.desc.id }; // arrive from the direction we jumped from
    this._teardown();
    const desc = this.galaxy.system(id);
    this.simTime = opts.time ?? 0;
    const rt = { desc, bodies: [], belts: [], stations: [], parts: {} };
    this.system = rt; this.bodies = rt.bodies; this.belts = rt.belts; this.stations = rt.stations;

    const star = this._makeBody('star', desc.star, -1, null);
    rt.bodies.push(star);
    const byId = new Map();
    desc.planets.forEach((d, i) => {
      const parent = d.orbit.parent ? byId.get(d.orbit.parent) : star;
      const b = this._makeBody(d.kind, d, i, parent);
      byId.set(d.id, b); rt.bodies.push(b);
    });
    desc.belts.forEach((bd, i) => rt.belts.push({ id: `${desc.id}.belt${i}`, kind: 'belt', desc: bd, belt: bd, index: i, parent: star, centerUniv: star.centerUniv, velUniv: star.velUniv, quat: star.quat, radius: bd.outer, parts: {} }));
    (desc.stations || []).forEach((sd, i) => { const host = byId.get(sd.orbit.parent); if (host) rt.stations.push({ id: sd.id, kind: 'station', desc: sd, index: i, parent: host, centerUniv: new V(), velUniv: new V(), angVelUniv: new V(), quat: new Q(), radius: sd.radius, mu: 0, gravity: 0, parts: {}, state: 'far', _fb: null, _near: false, _failed: {} }); });
    this._kin();

    // persistent parts: star FIRST (it publishes engine.skyInfo / sunDirUniv / sunColor that every other D2 part reads), then sky, belts, far representations
    this._makePart(star, 'star');
    rt.parts.sky = this._make('sky', rt, desc, null);
    if (rt.parts.sky) this._register(rt.parts.sky);
    for (const bt of rt.belts) { const p = this._make('belt', bt, bt, 'belt'); if (p) { this._register(p); bt.parts.belt = p; } else this._fallbackBelt(bt); }
    for (const b of rt.bodies) this._ensureFar(b);

    const arr = this._arrival(opts);
    this.lastArrival = arr;
    if (opts.place !== false) this._place(arr);
    this._viewer.copy(arr.pos);
    this._lod();
    this._entering = false;
    engine.emit('system:entered', { systemId: id });
    return arr;
  }

  nearestBody(pos) {
    let best = null, bd = Infinity, bdist = 0;
    for (const b of this.bodies) { const d = b.centerUniv.distanceTo(pos), alt = d - b.radius; if (alt < bd) { bd = alt; best = b; bdist = d; } }
    if (!best) return null;
    let altitude = bd;
    const pl = best.parts.planet;
    if (pl && pl.surfaceAt) { try { const s = pl.surfaceAt(pos, this._sa); if (s && Number.isFinite(s.altitude)) altitude = s.altitude; } catch (e) { /* planet still warming up */ } }
    return { body: best, dist: bdist, altitude };
  }

  /** Gravity (m/s^2) of the dominant body at pos, pointing toward it. */
  gravityAt(pos, out = new V()) {
    let best = null, bg = 0;
    for (const b of this.bodies) {
      _a.copy(b.centerUniv).sub(pos);
      const r = _a.length(), R = b.radius;
      const g = r >= R ? b.mu / (r * r) : (b.mu / (R * R)) * (r / R);
      if (g > bg) { bg = g; best = b; _b.copy(_a); }
    }
    if (!best) return out.set(0, 0, 0);
    const l = _b.length();
    return l > 1e-6 ? out.copy(_b).multiplyScalar(bg / l) : out.set(0, 0, 0);
  }

  atmosphereAt(pos) {
    let best = null, bd = 0;
    for (const b of this.bodies) {
      const at = b.desc.atmosphere; if (!at) continue;
      let alt = b.centerUniv.distanceTo(pos) - b.radius;
      if (alt > at.height) continue;
      if (b.parts.planet && b.parts.planet.surfaceAt && alt < 2e5) { try { const s = b.parts.planet.surfaceAt(pos, this._sa); if (s && Number.isFinite(s.altitude)) alt = s.altitude; } catch (e) { /* ignore */ } }
      const top = Math.min(1, Math.max(0, (at.height - alt) / (0.15 * at.height))); // fade to 0 at the top of the shell
      const d = Math.min(1, at.pressure) * Math.exp(-Math.max(0, alt) / at.scaleH.r) * top;
      if (d > bd) { bd = d; best = b; }
    }
    return { density: Math.min(1, bd), body: best };
  }

  sunDirAt(pos, out = new V()) { const s = this.bodies[0]; return s ? out.copy(s.centerUniv).sub(pos).normalize() : out.set(0, 0, -1); }

  /** Velocity of the ground/air at `pos` (planet velocity + spin). Zero while timeScale == 0. */
  surfaceVelocityAt(pos, out = new V(), body = null) {
    const b = body || (this.nearestBody(pos) || {}).body;
    if (!b) return out.set(0, 0, 0);
    _a.copy(pos).sub(b.centerUniv);
    return out.copy(b.angVelUniv).cross(_a).add(b.velUniv);
  }

  findBody(id) { return this.bodies.find((b) => b.id === id) || null; }

  // ---------------------------------------------------------------------------------------------------------------- WP-D1b: stations, postcards, sites, sun control
  /** Nearest orbital station (Body kind 'station', in world.stations - deliberately NOT in world.bodies) -> { body, dist } | null. */
  nearestStation(pos) {
    let best = null, bd = Infinity;
    for (const sb of this.stations) { const d = sb.centerUniv.distanceTo(pos); if (d < bd) { bd = d; best = sb; } }
    return best ? { body: best, dist: bd } : null;
  }

  /** Curated showcase list, found by scoring real descriptors (built lazily, deterministic): [{ kind, name, systemId, planetIndex, moonIndex?, why, score }]. */
  get postcards() { if (!this._pc) this._pc = buildPostcards(this.galaxy); return this._pc.list; }
  /** kind: 'home'|'ringed'|'lava'|'ice'|'jungle'|'crystal'|'desert'|'redDwarf'|'blueGiant'|'binary-feel' -> { systemId, planetIndex, moonIndex, name, why } | null. Feed to enterSystem(systemId, { arrive: 'planet:' + planetIndex }). */
  pickShowcase(kind) {
    if (kind === 'home') { const h = this.pickHome(); const c = this.postcards.find((x) => x.kind === 'home'); return { systemId: h.systemId, planetIndex: h.planetIndex, moonIndex: null, name: c && c.name, why: c && c.why }; }
    this.postcards;
    const c = this._pc.byKind[kind];
    return c ? { systemId: c.systemId, planetIndex: c.planetIndex, moonIndex: c.moonIndex == null ? null : c.moonIndex, name: c.name, why: c.why } : null;
  }

  /** Enter a showcase system with a good default framing: arrive at the postcard's planet; for 'ringed' / 'binary-feel' the camera frames the planet AND its moon together.
   *  extra: any enterSystem option (altitude, distance, variant, ...; span = camera distance in planet-moon separations, default 1.5). -> the arrival { pos, quat, vel, body } + showcase. */
  async enterShowcase(kind, extra = {}) {
    const pk = this.pickShowcase(kind); if (!pk) throw new Error('enterShowcase: unknown kind ' + kind);
    const opts = { arrive: 'planet:' + pk.planetIndex, ...extra };
    if (pk.moonIndex != null && (kind === 'ringed' || kind === 'binary-feel') && opts.moon == null && opts.altitude == null) opts.moon = pk.moonIndex;
    const arr = await this.enterSystem(pk.systemId, opts);
    arr.showcase = pk;
    return arr;
  }

  /** Deterministic site search on a body using WP-B's terrain function (see sites.js): spec { kind:'coast'|'forest'|'jungle'|'mountains'|'desert'|'snow'|'canyon'|'plains'|'lowland-near-ocean', seed?, flightKm? }
   *  -> { latDeg, lonDeg, altitude, biome, flight:{ start, end, headingDeg, lengthKm, reliefM, crossings }, ... } (lat/lon in the planet-local convention F/autopilot use). */
  findSite(body, spec = {}) {
    if (!body || body.kind === 'star') throw new Error('findSite: needs a rocky body');
    let T = this._tf.get(body.id);
    if (!T) { const pl = body.parts && body.parts.planet; T = (pl && pl.terrain && pl.terrain.height && pl.terrain.biome) ? pl.terrain : createTerrainFn(body.desc); this._tf.set(body.id, T); }
    return findSite(body.desc, spec, T);
  }

  /** Pose { pos, quat, vel } at a site from findSite(): `alt` m above the ground (default 300), looking along the site's flight line, pitched (default -0.04 rad), co-moving with the body.
   *  Feed to engine.player.teleport(pos, quat, vel). opts: { alt, pitch, yawDeg (turn away from the flight line) }. */
  sitePose(body, site, opts = {}) {
    const alt = opts.alt ?? 300, pitch = opts.pitch ?? -0.04;
    const up = new V(site.dir[0], site.dir[1], site.dir[2]).applyQuaternion(body.quat);
    const pos = body.centerUniv.clone().addScaledVector(up, body.radius + site.altitude + alt);
    const e = dirFromLatLon(site.flight.end.latDeg * D2R, site.flight.end.lonDeg * D2R), end = new V(e[0], e[1], e[2]).applyQuaternion(body.quat);
    const dir = end.clone().sub(up); dir.addScaledVector(up, -dir.dot(up));       // tangent toward the flight line's end
    const fwd = dir.normalize();
    if (opts.yawDeg) fwd.applyAxisAngle(up, opts.yawDeg * D2R);
    const f2 = fwd.multiplyScalar(Math.cos(pitch)).addScaledVector(up, Math.sin(pitch)).normalize();
    const right = new V().crossVectors(f2, up).normalize(), up2 = new V().crossVectors(right, f2).normalize(), quat = new Q();
    _m.makeBasis(right, up2, f2.clone().negate()); quat.setFromRotationMatrix(_m);
    return { pos, quat, vel: body.velUniv.clone() };
  }

  /** A site from explicit planet-local coordinates (heading clockwise from north, flight length km) in the same shape as findSite() -> feed to sitePose(). Used by the film picks (_orchestration/film_picks.md). */
  siteAt(body, latDeg, lonDeg, headingDeg = 0, lengthKm = 40) {
    let T = this._tf.get(body.id);
    if (!T) { const pl = body.parts && body.parts.planet; T = (pl && pl.terrain && pl.terrain.height && pl.terrain.biome) ? pl.terrain : createTerrainFn(body.desc); this._tf.set(body.id, T); }
    return siteAt(body.desc, latDeg, lonDeg, headingDeg, lengthKm, T);
  }

  /** Rotate the body to a phase `deg` away from its natural (epoch) phase; persists across re-entry. Use it to choose WHICH terrain sits under an orbit pose (the sun/moon geometry is spin-independent). */
  setSpin(body, deg) { this._kin(); this._applyPhase(body, body._baseAng + deg * D2R); return { ok: true, spinDeg: deg }; }

  /** Sun elevation (deg above the horizon) at planet-local lat/lon right now. */
  sunElevationAt(body, latDeg, lonDeg) {
    const n = dirFromLatLon(latDeg * D2R, lonDeg * D2R); _a.set(n[0], n[1], n[2]).applyQuaternion(body.quat);
    const star = this.bodies[0]; _b.copy(star.centerUniv).sub(body.centerUniv).normalize();
    return Math.asin(Math.max(-1, Math.min(1, _a.dot(_b)))) / D2R;
  }
  _sunInAxisFrame(body, out) { out.copy(this.bodies[0].centerUniv).sub(body.centerUniv).normalize(); _qb.copy(body.axisQuat).invert(); return out.applyQuaternion(_qb); }
  _applyPhase(body, total) { body.spinOffset = wrapPi(total - body._baseAng); this._phase.set(body.id, body.spinOffset); this._kin(); }

  /** Set the body's rotation phase so the sun is `elevDeg` above the horizon at planet-local (latDeg, lonDeg): 6 = golden hour, 35 = day, -3 = twilight.
   *  opts.evening=true picks the setting-sun solution (default: rising sun, i.e. morning light). Stays frozen when timeScale == 0. Call it BEFORE placing the ship (the ground turns under it).
   *  -> { ok, exact, elevDeg (achieved), evening } ; exact=false when the latitude/axial tilt cannot reach that elevation (the closest phase is used). */
  setSunElevation(body, latDeg, lonDeg, elevDeg, opts = {}) {
    if (!body || body.kind === 'star' || body.kind === 'belt') return { ok: false, reason: 'not a rotating body' };
    this._kin();
    const n = dirFromLatLon(latDeg * D2R, lonDeg * D2R), m = this._sunInAxisFrame(body, _a);
    const A = m.x * n[0] + m.z * n[2], B = m.x * n[2] - m.z * n[0], T = Math.sin(elevDeg * D2R) - n[1] * m.y, C = Math.hypot(A, B);
    let a, exact = true;
    if (C < 1e-9) { a = body._baseAng + body.spinOffset; exact = false; }
    else {
      const phi = Math.atan2(B, A), q = T / C;
      if (q > 1) { a = phi; exact = false; } else if (q < -1) { a = phi + Math.PI; exact = false; }
      else { const ac = Math.acos(q); a = opts.evening ? phi + ac : phi - ac; }
    }
    this._applyPhase(body, a);
    return { ok: true, exact, elevDeg: +this.sunElevationAt(body, latDeg, lonDeg).toFixed(3), evening: !!opts.evening };
  }

  /** Set local solar time at a longitude: hours 0..24 (12 = the sun on the meridian). Returns { ok, hours, lonDeg, elevDeg } with the resulting sun elevation at (opts.latDeg ?? 0, lonDeg). */
  setTimeOfDay(body, hours, lonDeg, opts = {}) {
    if (!body || body.kind === 'star' || body.kind === 'belt') return { ok: false, reason: 'not a rotating body' };
    this._kin();
    const m = this._sunInAxisFrame(body, _a), mu = Math.atan2(m.x, m.z), H = (hours - 12) * (Math.PI / 12);
    this._applyPhase(body, mu - (lonDeg * D2R - H));
    return { ok: true, hours, lonDeg, elevDeg: +this.sunElevationAt(body, opts.latDeg || 0, lonDeg).toFixed(3) };
  }

  /** Belts (pseudo-bodies with parts.belt) whose annulus passes within `r` metres of `pos`: [{ belt, dist }] (dist = distance to the belt's mid-radius ring). Ask `belt.parts.belt.nearby(pos, r)` for the rocks. */
  beltsNear(pos, r, out = []) {
    out.length = 0;
    for (const bt of this.belts) {
      const c = bt.centerUniv, dx = pos.x - c.x, dz = pos.z - c.z, rr = Math.hypot(dx, dz), y = Math.abs(pos.y - c.y);
      const mid = 0.5 * (bt.desc.inner + bt.desc.outer), half = 0.5 * (bt.desc.outer - bt.desc.inner);
      const radial = Math.max(0, Math.abs(rr - mid) - half);
      const d = Math.hypot(radial, y);
      if (d <= r) out.push({ belt: bt, dist: d });
    }
    return out;
  }
  setTimeScale(s) { this.timeScale = s; if (!s) this._kin(); }

  pending() {
    let n = this._entering ? 1 : 0;
    for (const b of this.bodies) if (b.state === 'loading') n++;
    return n;
  }

  // ---------------------------------------------------------------------------------------------------------------- engine system hooks
  update(dt) {
    if (!this.system) return;
    if (this.timeScale) { this.simTime += dt * this.timeScale; this._kin(); }
    this._viewer.copy(this.engine.camPos);
    this._tracking = true;
    try { this._lod(false); } finally { this._tracking = false; }
  }

  sync(engine) {
    if (!this.system) return;
    if (this._fresh.length) { // parts created mid-step: give them their first sync with the FINAL pose before this frame renders (see _register)
      const f = this._fresh; this._fresh = [];
      for (const part of f) if (part.sync && this.engine.systems.includes(part)) { try { part.sync(engine); } catch (e) { console.error('[world] first sync failed', e); } }
    }
    const star = this.bodies[0];
    // Fallback sun (only when no star part drives engine.sunDirUniv / sunColor).
    if (!star.parts.star) {
      _a.copy(star.centerUniv).sub(engine.camPos);
      const d = Math.max(_a.length(), star.radius * 1.5);
      engine.sunDirUniv.copy(_a).normalize();
      const k = star.desc.power * Math.min(400, (star.desc.refDist / d) ** 2);
      engine.sunColor.set(star.desc.color[0] * k, star.desc.color[1] * k, star.desc.color[2] * k);
    }
    // Fallback light rig when the engine has none.
    if (!engine.sunLight) {
      if (!this._light) { this._light = new THREE.DirectionalLight(0xffffff, 3); this._fb.add(this._light, this._light.target); }
      this._light.position.copy(engine.sunDirUniv).multiplyScalar(10);
      const m = Math.max(engine.sunColor.x, engine.sunColor.y, engine.sunColor.z, 1e-3);
      this._light.color.setRGB(engine.sunColor.x / m, engine.sunColor.y / m, engine.sunColor.z / m);
      this._light.intensity = Math.PI * m;
    } else if (this._light) { this._fb.remove(this._light, this._light.target); this._light = null; }
    if (!engine.hemiLight && !this._ambient) { this._ambient = new THREE.AmbientLight(0x30406a, 0.35); this._fb.add(this._ambient); }
    else if (engine.hemiLight && this._ambient) { this._fb.remove(this._ambient); this._ambient = null; }

    for (const b of this.bodies) {
      const g = b._fb; if (!g) continue;
      engine.rel(b.centerUniv, g.position);
      g.quaternion.copy(b.quat);
    }
    for (const bt of this.belts) { const g = bt._fb; if (g) engine.rel(bt.centerUniv, g.position); }
    for (const sb of this.stations) { const g = sb._fb; if (g) { engine.rel(sb.centerUniv, g.position); g.quaternion.copy(sb.quat); } }
  }

  dispose() { this._teardown(); this.engine.scene.remove(this._fb); this._sphere.dispose(); }

  // ---------------------------------------------------------------------------------------------------------------- bodies & kinematics
  _makeBody(kind, desc, index, parent) {
    const d = desc, isStar = kind === 'star';
    const b = {
      id: isStar ? `${this.system.desc.id}.star` : d.id, kind, desc: d, index, parent,
      centerUniv: new V(), velUniv: new V(), angVelUniv: new V(), quat: new Q(), axisQuat: new Q(),
      radius: d.radius, mu: isStar ? d.mu : (d.mu || d.gravity * d.radius * d.radius), gravity: d.gravity,
      parts: {}, state: 'far', _fb: null, _age: 0, _ready: 0, _near: false, _failed: {},
      spinOffset: isStar ? 0 : (this._phase.get(d.id) || 0), _baseAng: 0,
    };
    if (!isStar) { _qa.setFromAxisAngle(AX, d.axialTilt); b.axisQuat.setFromAxisAngle(AY, d.tiltAzimuth || 0).multiply(_qa); }
    return b;
  }

  _kin() {
    const t = this.simTime, ts = this.timeScale;
    for (const b of this.bodies) {
      const d = b.desc;
      if (b.kind === 'star') { b.centerUniv.set(0, 0, 0); b.velUniv.set(0, 0, 0); b.quat.setFromAxisAngle(AY, d.spin * t); b.angVelUniv.set(0, d.spin * ts, 0); continue; }
      orbitState(d.orbit, t, _st);
      _a.set(_st.x, _st.y, _st.z); _b.set(_st.vx, _st.vy, _st.vz).multiplyScalar(ts);
      if (b.parent && b.parent.kind !== 'star') { _a.applyQuaternion(b.parent.axisQuat).add(b.parent.centerUniv); _b.applyQuaternion(b.parent.axisQuat).add(b.parent.velUniv); }
      b.centerUniv.copy(_a); b.velUniv.copy(_b);
      // orientation: tidally locked bodies keep local +Z toward their parent; others spin about the tilted axis
      let ang, w;
      if (d.tidallyLocked) {
        _c.copy(b.parent.centerUniv).sub(b.centerUniv); _qb.copy(b.axisQuat).invert(); _c.applyQuaternion(_qb);
        ang = Math.atan2(_c.x, _c.z); w = TWO_PI / d.orbit.period;
      } else { ang = d.spin0 + (TWO_PI / d.rotationPeriod) * t; w = TWO_PI / d.rotationPeriod; }
      b._baseAng = ang;                       // natural phase; setSunElevation/setTimeOfDay add b.spinOffset on top
      _qa.setFromAxisAngle(AY, ang + b.spinOffset);
      b.quat.copy(b.axisQuat).multiply(_qa);
      b.angVelUniv.copy(AY).applyQuaternion(b.axisQuat).multiplyScalar(w * ts);
    }
    // orbital stations: orbit their host planet (elements in the host's equatorial frame); local +Y = orbit normal; rings/derelicts spin slowly
    for (const sb of this.stations) {
      const sd = sb.desc, host = sb.parent, o = sd.orbit;
      orbitState(o, t, _st);
      _a.set(_st.x, _st.y, _st.z).applyQuaternion(host.axisQuat).add(host.centerUniv);
      _b.set(_st.vx, _st.vy, _st.vz).multiplyScalar(ts).applyQuaternion(host.axisQuat).add(host.velUniv);
      sb.centerUniv.copy(_a); sb.velUniv.copy(_b);
      const si = Math.sin(o.inc), ci = Math.cos(o.inc), sO = Math.sin(o.node), cO = Math.cos(o.node);
      _c.set(si * sO, ci, si * cO).applyQuaternion(host.axisQuat);
      _qa.setFromUnitVectors(AY, _c);
      const rate = ST_SPIN[sd.kind] || 0;
      _qb.setFromAxisAngle(AY, sd.spin0 + rate * t);
      sb.quat.copy(_qa).multiply(_qb);
      sb.angVelUniv.copy(_c).multiplyScalar(rate * ts);
    }
  }

  // ---------------------------------------------------------------------------------------------------------------- parts
  _make(name, body, arg, key) {
    const F = this.engine.factories;
    const fn = F && F[name];
    if (!fn) return null;
    const k = key || name, fl = body._failed || (body._failed = {});
    if (fl[k]) return null;
    try { return fn(this.engine, arg) || null; } catch (e) { fl[k] = true; console.error(`[world] factory '${name}' failed for ${body.id || ''}:`, e); return null; }
  }
  /** Add a part as an engine system. engine.step() snapshots its system list at the START of a step, so a part created mid-step (our _lod runs in update) would miss that frame's
   *  sync() while its meshes are already in the scene -> one frame rendered with uninitialised uniforms (a full-screen flash). So mid-step creations are queued and synced once, with the final pose, in our own sync(). */
  _register(part) { if (part.order === undefined) part.order = 60; this.engine.addSystem(part); if (this._tracking) this._fresh.push(part); return part; }
  _makePart(body, name, factoryName = name) {
    if (body.parts[name]) return body.parts[name];
    const p = this._make(factoryName, body, body, name);
    if (p) { this._register(p); body.parts[name] = p; }
    return p;
  }
  _dropPart(body, name) {
    const p = body.parts[name]; if (!p) return;
    this.engine.removeSystem(p);
    try { p.dispose && p.dispose(); } catch (e) { console.error('[world] dispose failed', name, e); }
    delete body.parts[name];
  }

  /** The cheap always-on representation: star part / gasgiant(+rings) / farbody, else a lit-sphere fallback. */
  _ensureFar(b) {
    if (b.kind === 'star') { if (!b.parts.star && !b._fb) this._fallbackStar(b); return; }
    if (b.desc.type === 'gas') { // gas giants never use farbody (rocky shader); missing pieces get our own banded sphere / ring
      const gg = this._makePart(b, 'gasgiant');
      const rr = b.desc.rings ? this._makePart(b, 'rings') : null;
      if ((!gg || (b.desc.rings && !rr)) && !b._fb) this._fallbackPlanet(b, { sphere: !gg, rings: !!b.desc.rings && !rr });
      return;
    }
    if (b.parts.farbody) return;
    const p = this._makePart(b, 'farbody');
    if (!p && !b._fb) this._fallbackPlanet(b);
    if (p && b._fb) this._dropFallback(b);
  }
  _dropFar(b) {
    this._dropPart(b, 'farbody');
    if (b._fb) this._dropFallback(b);
  }
  _createFull(b) {
    const F = this.engine.factories;
    if (!F) return false;
    const d = b.desc; let any = false;
    if (F.planet && this._makePart(b, 'planet')) any = true;
    if (d.atmosphere && F.atmosphere && this._makePart(b, 'atmosphere')) any = true;
    if (d.ocean && F.ocean && this._makePart(b, 'ocean')) any = true;
    if (d.clouds && F.clouds && this._makePart(b, 'clouds')) any = true;
    return any;
  }
  _disposeFull(b) { for (const n of ['surface', 'clouds', 'ocean', 'atmosphere', 'planet']) this._dropPart(b, n); this._holdFarbody(b, false); }
  /** Keep D2's FarBody fully opaque while the real planet is still loading (hold), then give it back to its own distance-based cross-fade (30R -> 16R). */
  _holdFarbody(b, hold) {
    const fb = b.parts.farbody; if (!fb) return;
    if (hold) { if (fb.setFade) fb.setFade(1); } else if (fb.autoFade === false) fb.autoFade = true;
    // D2's cross-fade window (radii): default 30 -> 16. Tunable per world (world.farbodyFade = {start, end}) so the farbody's own clouds can stay until C's cloud layer switches on (~13.8R).
    if (fb.fadeStart != null && this.farbodyFade) { fb.fadeStart = this.farbodyFade.start; fb.fadeEnd = this.farbodyFade.end; }
  }
  /** All full parts that exist have no outstanding jobs (works with any subset of factories). */
  _fullReady(b) {
    let any = false;
    for (const n of FULL_PARTS) { const p = b.parts[n]; if (!p) continue; any = true; if (p.pending && p.pending() > 0) return false; }
    return any;
  }

  _lod() {
    const v = this._viewer;
    for (const b of this.bodies) {
      if (b.kind === 'star') continue;
      const ratio = b.centerUniv.distanceTo(v) / b.radius;
      // approach event (rising edge with hysteresis)
      if (!b._near && ratio < 3) { b._near = true; this.engine.emit('body:approach', { body: b }); } else if (b._near && ratio > 4.5) b._near = false;
      if (b.desc.type === 'gas') continue;
      const F = this.engine.factories;
      if (b.state === 'far') {
        if (ratio < LOAD_RADII && F && (F.planet || F.atmosphere || F.ocean || F.clouds)) { if (this._createFull(b)) { b.state = 'loading'; b._age = 0; b._ready = 0; this._holdFarbody(b, true); } }
      } else if (b.state === 'loading') {
        if (ratio > UNLOAD_RADII) { this._disposeFull(b); b.state = 'far'; continue; }
        b._age++;
        if (this._fullReady(b)) b._ready++; else b._ready = 0;
        // D2's FarBody cross-fades itself (autoFade, keyed on body.parts.planet) and is hidden at alpha 0 -> keep it alive, never pop it.
        // Only OUR fallback sphere has to be swapped out once the real planet is ready.
        // (safety net: after ~10 s of updates stop waiting so world.pending() can never stay > 0 forever)
        if ((b._ready >= READY_FRAMES && b._age >= READY_MIN_AGE) || b._age > 600) { if (b._fb && b.parts.planet) this._dropFallback(b); this._holdFarbody(b, false); b.state = 'near'; }
      } else { // near
        if (ratio > UNLOAD_RADII) { this._ensureFar(b); this._disposeFull(b); b.state = 'far'; continue; }
        const alt = ratio * b.radius - b.radius;
        if (!b.parts.surface && alt < SURFACE_LOAD_ALT && F && F.surface) this._makePart(b, 'surface');
        else if (b.parts.surface && alt > SURFACE_DROP_ALT) this._dropPart(b, 'surface');
      }
    }
    // stations: 'body:approach' within 20 km (hysteresis 30 km); part (factory 'station' or a small lit fallback mesh) only within 250 km
    for (const sb of this.stations) {
      const dist = sb.centerUniv.distanceTo(v);
      if (!sb._near && dist < ST_APPROACH) { sb._near = true; this.engine.emit('body:approach', { body: sb }); } else if (sb._near && dist > ST_APPROACH * 1.5) sb._near = false;
      if (sb.state === 'far') { if (dist < ST_LOAD) { if (!this._makePart(sb, 'station')) this._fallbackStation(sb); sb.state = 'near'; } }
      else if (dist > ST_UNLOAD) { this._dropPart(sb, 'station'); if (sb._fb) this._dropFallback(sb); sb.state = 'far'; }
    }
  }

  _teardown() {
    const rt = this.system;
    if (!rt) return;
    for (const b of rt.bodies) { for (const n of Object.keys(b.parts)) this._dropPart(b, n); if (b._fb) this._dropFallback(b); }
    for (const bt of rt.belts) { for (const n of Object.keys(bt.parts)) this._dropPart(bt, n); if (bt._fb) { this._fb.remove(bt._fb); disposeTree(bt._fb); bt._fb = null; } }
    for (const sb of rt.stations) { for (const n of Object.keys(sb.parts)) this._dropPart(sb, n); if (sb._fb) this._dropFallback(sb); }
    if (rt.parts.sky) { this.engine.removeSystem(rt.parts.sky); try { rt.parts.sky.dispose && rt.parts.sky.dispose(); } catch (e) { console.error(e); } }
    this.system = null; this.bodies = []; this.belts = []; this.stations = [];
  }

  // ---------------------------------------------------------------------------------------------------------------- fallback visuals
  /** Small lit placeholder for an orbital station (used until WP-D2's factories.station exists). Unit-sized geometry scaled by desc.radius. */
  _fallbackStation(sb) {
    const d = sb.desc, g = new THREE.Group(), rr = new Rng(d.seed);
    const metal = new THREE.MeshStandardMaterial({ color: d.kind === 'derelict' ? 0x4a4440 : 0x9aa6b8, metalness: 0.85, roughness: d.kind === 'derelict' ? 0.7 : 0.35 });
    const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 4.5, 2), toneMapped: false });
    const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
    if (d.kind === 'ring') {
      add(new THREE.TorusGeometry(1, 0.07, 10, 72).rotateX(Math.PI / 2), metal);
      add(new THREE.TorusGeometry(1.0, 0.012, 6, 72).rotateX(Math.PI / 2), glow, 0, 0.075, 0);
      add(new THREE.CylinderGeometry(0.16, 0.16, 0.75, 16), metal);
      for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(1.9, 0.03, 0.03), metal, 0, 0, 0, 0, (i * Math.PI) / 3, 0);
    } else if (d.kind === 'spire') {
      add(new THREE.ConeGeometry(0.06, 2.4, 10), metal, 0, 0.2, 0);
      add(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 24), metal, 0, -0.95, 0);
      add(new THREE.TorusGeometry(0.28, 0.025, 6, 40).rotateX(Math.PI / 2), metal, 0, 0.35, 0);
      add(new THREE.SphereGeometry(0.035, 8, 6), glow, 0, 1.42, 0);
    } else { // derelict: tumbled hull pieces and a broken ring arc
      for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(rr.range(0.2, 0.6), rr.range(0.08, 0.25), rr.range(0.2, 0.7)), metal, rr.range(-0.8, 0.8), rr.range(-0.3, 0.3), rr.range(-0.8, 0.8), rr.range(0, 3), rr.range(0, 3), rr.range(0, 3));
      add(new THREE.TorusGeometry(1, 0.06, 8, 40, Math.PI * 1.15).rotateX(Math.PI / 2), metal);
    }
    g.scale.setScalar(d.radius);
    this._fb.add(g); sb._fb = g;
  }
  _fallbackStar(b) {
    const g = new THREE.Group();
    const c = b.desc.color, k = 30;
    const m = new THREE.Mesh(this._sphere, new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0] * k, c[1] * k, c[2] * k), toneMapped: false }));
    m.scale.setScalar(b.radius); g.add(m);
    this._fb.add(g); b._fb = g;
  }
  _fallbackPlanet(b, opt = { sphere: true, rings: true }) {
    const d = b.desc, g = new THREE.Group(), pal = d.palette, c = pal[0];
    let mat;
    if (opt.sphere === false) mat = null;
    else if (d.type === 'gas') {
      const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256;
      const x = cv.getContext('2d');
      for (let y = 0; y < 256; y += 1) { const k = (y / 256), band = Math.floor(k * 18 + Math.sin(k * 40) * 0.6); const col = pal[1 + ((band * 7 + (hash32(d.seed, band) % 5)) % Math.max(1, pal.length - 1))] || c; const f = 0.85 + 0.15 * Math.sin(k * 90); x.fillStyle = `rgb(${Math.min(255, Math.round(255 * Math.pow(col[0] * f, 1 / 2.2)))},${Math.min(255, Math.round(255 * Math.pow(col[1] * f, 1 / 2.2)))},${Math.min(255, Math.round(255 * Math.pow(col[2] * f, 1 / 2.2)))})`; x.fillRect(0, y, 4, 1); }
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
      mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0 });
    } else mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(c[0], c[1], c[2]), roughness: 0.95, metalness: 0 });
    if (mat) { const m = new THREE.Mesh(this._sphere, mat); m.scale.setScalar(b.radius); g.add(m); }
    if (mat && d.atmosphere && d.type !== 'gas') { // faint fresnel rim so even the fallback reads as a world with air
      const t = d.atmosphere.tint;
      const rim = new THREE.Mesh(this._sphere, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
        uniforms: { uC: { value: new THREE.Color(d.atmosphere.rayleigh[0] * 3e4 * t[0], d.atmosphere.rayleigh[1] * 3e4 * t[1], d.atmosphere.rayleigh[2] * 3e4 * t[2]) } },
        vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
        fragmentShader: 'uniform vec3 uC; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - clamp(dot(vN,vV),0.0,1.0), 3.0); gl_FragColor = vec4(uC*f*0.9, 1.0); }',
      }));
      rim.scale.setScalar(b.radius * 1.025); g.add(rim);
    }
    if (d.rings && opt.rings !== false) {
      const rg = d.rings, geo = new THREE.RingGeometry(rg.inner / rg.outer, 1, 160, 1); geo.rotateX(-Math.PI / 2);
      const rm = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(rg.color[0] * 1.6, rg.color[1] * 1.6, rg.color[2] * 1.6), side: THREE.DoubleSide, transparent: true, opacity: rg.opacity * 0.8, depthWrite: false, toneMapped: false }));
      rm.scale.setScalar(rg.outer); g.add(rm);
    }
    this._fb.add(g); b._fb = g;
  }
  _fallbackBelt(bt) {
    const rr = new Rng(bt.desc.seed), n = Math.min(bt.desc.count, 4000), pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = rr.range(0, TWO_PI), r = rr.range(bt.desc.inner, bt.desc.outer); pos[3 * i] = Math.cos(a) * r; pos[3 * i + 1] = rr.gauss() * (bt.desc.outer - bt.desc.inner) * 0.05; pos[3 * i + 2] = Math.sin(a) * r; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.computeBoundingSphere();
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: new THREE.Color(0.9, 0.8, 0.65), size: 2, sizeAttenuation: false }));
    const g = new THREE.Group(); g.add(pts); this._fb.add(g); bt._fb = g;
  }
  _dropFallback(b) { this._fb.remove(b._fb); disposeTree(b._fb, this._sphere); b._fb = null; }

  // ---------------------------------------------------------------------------------------------------------------- arrival
  _arrival(opts) {
    const rt = this.system, desc = rt.desc, rng = new Rng(hash32(desc.seed, 'arrive', opts.variant || 0));
    const star = rt.bodies[0];
    let mode = opts.arrive || 'outer';
    if (typeof mode === 'string' && mode.startsWith('planet:') && !rt.bodies[1 + parseInt(mode.slice(7), 10)]) { console.warn(`[world] enterSystem: no body '${mode}' in system ${desc.id}; arriving at the outer system instead`); mode = 'outer'; }
    const pos = new V(), vel = new V(), quat = new Q();
    let body = null;
    // direction we come from: toward the previous system in galactic space (else a pleasing oblique direction)
    const dir = new V();
    if (opts.from != null && opts.from !== desc.id) {
      const p = this.galaxy.posOf(opts.from), q = desc.posLy; dir.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      if (dir.lengthSq() < 1e-6) dir.set(1, 0.3, 0);
      dir.normalize(); dir.y = Math.max(-0.55, Math.min(0.55, dir.y)); dir.normalize();
    } else { const az = rng.range(0, TWO_PI), el = rng.range(0.18, 0.42); dir.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)); }

    if (mode === 'star') {
      pos.copy(dir).multiplyScalar(star.radius * (opts.distance || 9));
      this._look(quat, pos, star.centerUniv);
    } else if (typeof mode === 'string' && mode.startsWith('planet:')) {
      body = rt.bodies[1 + parseInt(mode.slice(7), 10)];
      const mb = opts.moon != null ? rt.bodies[1 + opts.moon] : null;
      if (opts.altitude != null) this._siteArrival(body, opts, rng, pos, quat);
      else if (mb && mb.parent === body) { // frame planet + moon together: camera perpendicular to the planet-moon axis, ~40 deg off the sun side, looking at their midpoint
        const m = _a.copy(mb.centerUniv).sub(body.centerUniv), a = m.length(); m.normalize();
        const s = new V().copy(star.centerUniv).sub(body.centerUniv).normalize();
        const sp = s.clone().addScaledVector(m, -s.dot(m)); if (sp.lengthSq() < 1e-6) sp.set(0, 1, 0).addScaledVector(m, -m.y); sp.normalize();
        const u = sp.applyAxisAngle(m, (rng.chance(0.5) ? 1 : -1) * 0.7);
        pos.copy(body.centerUniv).addScaledVector(u, a * (opts.span || 1.5));
        _b.copy(body.centerUniv).add(mb.centerUniv).multiplyScalar(0.5);
        this._look(quat, pos, _b);
      } else {
        const gas = body.desc.type === 'gas', R = body.radius;
        const s = _a.copy(star.centerUniv).sub(body.centerUniv).normalize();
        const phi = (rng.chance(0.5) ? 1 : -1) * rng.range(0.6, 1.1), el = rng.range(0.15, 0.35);
        _b.copy(s).applyAxisAngle(AY, phi); _b.y += Math.tan(el); _b.normalize();
        const dist = R * (opts.distance || (gas ? 7 : 4.8));
        pos.copy(body.centerUniv).addScaledVector(_b, dist);
        this._look(quat, pos, body.centerUniv);
      }
      vel.copy(body.velUniv);
    } else { // 'outer'
      let aMax = 6e10; for (const p of desc.planets) if (p.kind === 'planet') aMax = Math.max(aMax, p.orbit.a);
      pos.copy(dir).multiplyScalar(aMax * (opts.distance || 1.5));
      this._look(quat, pos, star.centerUniv);
    }
    return { pos, quat, vel, body, mode, systemId: desc.id };
  }

  _look(quat, eye, target) {
    _m.lookAt(eye, target, AY); quat.setFromRotationMatrix(_m); return quat;
  }

  /** Pick a gorgeous low-altitude site on `body` (sun ~10-35 deg above the horizon; prefers coast/mountains when the terrain is loaded) and aim along the light. */
  _siteArrival(body, opts, rng, pos, quat) {
    const d = body.desc, R = body.radius, alt = opts.altitude;
    if (!body.parts.planet && body.desc.type !== 'gas') { // make sure terrain exists so heightAt() is meaningful
      if (this._createFull(body)) { body.state = 'loading'; body._age = 0; body._ready = 0; this._holdFarbody(body, true); }
    }
    const planet = body.parts.planet, hAt = planet && planet.heightAt ? (v) => planet.heightAt(v) : null;
    const T = planet && planet.terrain, biomeOf = T && T.biome ? (v, h) => (T.biome(v.x, v.y, v.z, h) || {}).id : null;
    const s = new V().copy(this.bodies[0].centerUniv).sub(body.centerUniv).normalize();
    const inv = new Q().copy(body.quat).invert();
    const sea = d.terrain.seaLevel, seaH = sea == null ? -1e9 : sea;
    const VEG = new Set([3, 4, 5, 6, 7, 21]); // grassland forest taiga jungle savanna swamp (B's BIOMES ids)
    const n = new V(), loc = new V();
    const cand = [];
    const N = 900, GA = Math.PI * (3 - Math.sqrt(5)), off = rng.range(0, TWO_PI);
    for (let i = 0; i < N; i++) { // stage 1: sun-elevation filter + cheap centre-sample prefilter
      const y = 1 - (2 * (i + 0.5)) / N, rr = Math.sqrt(1 - y * y), th = i * GA + off;
      n.set(Math.cos(th) * rr, y, Math.sin(th) * rr);
      const sunEl = n.dot(s);
      if (sunEl < 0.14 || sunEl > 0.55) continue;
      loc.copy(n).applyQuaternion(inv);
      let s1 = rng.next() * 0.3 - Math.abs(sunEl - 0.3), h = 0;
      if (hAt) {
        try {
          h = hAt(loc);
          const land = h > seaH + 25;
          const bid = biomeOf ? biomeOf(loc, h) : -1;
          s1 += (land ? 1 : -6) + (VEG.has(bid) ? 1.6 : 0) + (bid === 11 || bid === 12 ? -1.2 : 0) - Math.max(0, Math.abs(loc.y) - 0.8) * 4; // no ice caps / sea / poles
        } catch (e) { s1 -= 1; }
      }
      cand.push({ n: n.clone(), loc: loc.clone(), h, s1 });
    }
    cand.sort((a, b) => b.s1 - a.s1);
    let best = null, bs = -1e9, bAz = null, bAng = 0;
    const shp = (nn) => s.clone().addScaledVector(nn, -s.dot(nn)).normalize(); // sun direction projected on the horizon plane
    const top = cand.slice(0, 56);
    for (const c of top) { // stage 2: relief / coast / side-light analysis on the best few
      let score = c.s1, az = null;
      if (hAt) {
        try {
          const e1 = new V().crossVectors(c.loc, AY); if (e1.lengthSq() < 1e-6) e1.set(1, 0, 0); e1.normalize();
          const e2 = new V().crossVectors(c.loc, e1).normalize();
          const eye = Math.max(c.h, seaH) + alt;
          let bestAng = -1, bestDir = null, water = false;
          for (const rho of [0.0012, 0.0025, 0.005]) for (let k = 0; k < 8; k++) {
            const a = (k / 8) * TWO_PI;
            _c.copy(c.loc).addScaledVector(e1, Math.cos(a) * rho).addScaledVector(e2, Math.sin(a) * rho).normalize();
            const hh = hAt(_c); if (hh < seaH) water = true;
            const ang = Math.atan2(Math.max(hh, seaH) - eye, rho * R);
            if (ang > bestAng) { bestAng = ang; bestDir = { a, rho }; }
          }
          score += Math.min(3.2, Math.max(0, bestAng) / 0.09) + (water && c.h > seaH + 25 ? 0.5 : 0); // ridge elevation angle: 0.09 rad (5 deg) = 1 point
          c.ang = bestAng;
          if (bestDir) { // world-space direction toward the ridge, side-light bonus
            const tw = new V().copy(e1).multiplyScalar(Math.cos(bestDir.a)).addScaledVector(e2, Math.sin(bestDir.a)).applyQuaternion(body.quat).normalize();
            const sh = shp(c.n); score += 0.9 * (1 - Math.abs(sh.dot(tw)));
            az = tw;
          }
        } catch (e) { /* ignore */ }
      }
      if (score > bs) { bs = score; best = c; bAz = az; bAng = c.ang || 0; }
    }
    if (!best) { best = { n: s.clone().applyAxisAngle(AX, 0.3).normalize(), h: 0, loc: null }; }
    this.lastSite = { terrainAware: !!hAt, biomeAware: !!biomeOf, candidates: cand.length, analysed: top.length, score: +bs.toFixed(2), groundH: Math.round(best.h), sea: seaH > -1e8 ? seaH : null, ridge: !!bAz, ridgeDeg: +(bAng * 57.3).toFixed(1) };
    const upv = best.n.clone();
    const ground = Math.max(best.h, seaH > -1e8 ? seaH : -1e9);
    pos.copy(body.centerUniv).addScaledVector(upv, R + (ground > -1e8 ? ground : 0) + alt);
    // forward: toward the best ridge (side-lit); else the sun direction turned 50 deg
    let fwd;
    if (bAz) fwd = bAz.clone().addScaledVector(upv, -bAz.dot(upv)).normalize();
    else { const sh = shp(upv); fwd = sh.applyAxisAngle(upv, (rng.chance(0.5) ? 1 : -1) * 0.87); }
    const pitch = opts.pitch ?? (alt < 3000 ? 0.03 : alt < 20000 ? -0.15 : -0.5);
    const f2 = fwd.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(upv, Math.sin(pitch)).normalize();
    const right = new V().crossVectors(f2, upv).normalize(), up2 = new V().crossVectors(right, f2).normalize();
    _m.makeBasis(right, up2, f2.clone().negate()); quat.setFromRotationMatrix(_m);
  }

  _place(arr) {
    const e = this.engine;
    if (e.player && e.player.teleport) e.player.teleport(arr.pos, arr.quat, arr.vel);
    else { e.camPos.copy(arr.pos); e.camQuat.copy(arr.quat); }
  }
}

function disposeTree(obj, keepGeo) {
  obj.traverse((o) => {
    if (o.geometry && o.geometry !== keepGeo) o.geometry.dispose();
    if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) { if (m.map) m.map.dispose(); m.dispose(); } }
  });
}
