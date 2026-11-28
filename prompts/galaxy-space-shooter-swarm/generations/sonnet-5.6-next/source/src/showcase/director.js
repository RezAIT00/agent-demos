// ASCENDANT showcase DIRECTOR (WP-I): a deterministic ~60 s film flown by the real game. Keyed ONLY on film time (frame index / fps) - no wall clock,
// no Math.random. capture-hook.js calls  director.start(engine, opts)  once and  await director.beforeFrame(i, st)  before every frame (shot setups may be
// async: teleports, streaming pre-roll). Cameras are cinematic callbacks for the player's CameraRig ('cinematic' mode, system order 40).
//
// Everything is optional-chained: a missing module only degrades that shot (see D.log). Built against CONTRACT 4.2/4.6/4.7 + src/boot/space.js poses.
import * as THREE from 'three';
import * as SP from '../boot/space.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sat = (x) => clamp(x, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const deg = (d) => (d * Math.PI) / 180;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- film structure -----------------------------------------------------------------------------------------------------------------------------
export const FILM_SECONDS = 60;
const WARP_AT = 14.6; // warpctl.js stage times are set in D.start (spool 1.8 + jump 2.8 + arrive 1.4 = 6.0 s, + up to 3 frames of stage rounding) -> normal space again at WARP_AT + 6.0
export const SHOT_LIST = [
  { id: 'hero', t0: 0, t1: 8 },
  { id: 'combat', t0: 8, t1: WARP_AT },
  { id: 'warp', t0: WARP_AT, t1: WARP_AT + 6.4 },
  { id: 'arrive', t0: WARP_AT + 6.4, t1: 26.4 },
  { id: 'approach', t0: 26.4, t1: 32 },
  { id: 'descent', t0: 32, t1: 39.5 },
  { id: 'low', t0: 39.5, t1: 43.5 },
  { id: 'low2', t0: 43.5, t1: 47 },
  { id: 'low3', t0: 47, t1: 50.5 },
  { id: 'low4', t0: 50.5, t1: 54 },
  { id: 'land', t0: 54, t1: 57 },
  { id: 'title', t0: 57, t1: 60 },
];
const HUD_SHOTS = new Set(['combat', 'descent']);
// WP-D1c film picks (_orchestration/film_picks.md) for seed 7's home world Elysia (system 858, flat planet 4): lat/lon deg, heading deg, line length km, sun elevation deg
const PICKS = {
  plunge: { lat: 3.4781, lon: -59.3696, hd: 120, km: 40, sun: 7 },      // D1 coast: sun disc dead ahead, glitter path on the sea
  low2: { lat: -3.2485, lon: 158.3001, hd: 90, km: 40, sun: 7 },       // D4 jungle plain, sky islands
  low3: { lat: 22.7887, lon: 120.7651, hd: 150, km: 40, sun: 7 },      // D5 snow plateau, sun beam
  low4: { lat: 7.3926, lon: 113.5263, hd: 30, km: 40, sun: 8 },        // D3 turquoise lagoons
  land: { lat: 27.4301, lon: 135.1179, hd: 90, km: 2, sun: 12 },       // E1 meadow, ridge backdrop
};

// ---- scratch ------------------------------------------------------------------------------------------------------------------------------------
const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _zero = new V3(), _m = new THREE.Matrix4(), _q = new Q4(), AZ = new V3(0, 0, 1);
const B = { f: new V3(), u: new V3(), r: new V3() };   // flight basis scratch
const CB = { f: new V3(), u: new V3(), r: new V3() };  // custom basis scratch (arrive)

/** Flight frame of the ship: f = direction of flight (or nose), u = local up (planet radial), r = f x u (= ship +X when level). */
function flightBasis(ship, out = B) {
  out.f.set(0, 0, -1).applyQuaternion(ship.quat); // the NOSE (ship.vel is a universe velocity: it includes the planet's own motion)
  if (ship.up && ship.up.lengthSq() > 0.5) out.u.copy(ship.up); else out.u.set(0, 1, 0).applyQuaternion(ship.quat);
  out.u.addScaledVector(out.f, -out.u.dot(out.f));
  if (out.u.lengthSq() < 1e-6) { out.u.set(0, 1, 0).applyQuaternion(ship.quat); out.u.addScaledVector(out.f, -out.u.dot(out.f)); }
  out.u.normalize();
  out.r.crossVectors(out.f, out.u);
  return out;
}
/** camera at anchor + r*o0 + u*o1 + f*o2 (units of ship length l; f>0 = ahead), aiming at anchor + r*o3 + u*o4 + f*o5, fov o6 */
function placeK(rig, anchor, bs, o, l, roll = 0) {
  rig.pos.copy(anchor).addScaledVector(bs.r, o[0] * l).addScaledVector(bs.u, o[1] * l).addScaledVector(bs.f, o[2] * l);
  _a.copy(anchor).addScaledVector(bs.r, o[3] * l).addScaledVector(bs.u, o[4] * l).addScaledVector(bs.f, o[5] * l).sub(rig.pos);
  _m.lookAt(_zero, _a, bs.u);
  rig.quat.setFromRotationMatrix(_m);
  if (roll) rig.quat.multiply(_q.setFromAxisAngle(AZ, roll));
  rig.fov = o[6];
}
/** orbit camera round `anchor`: o = [az, el, dist(L), shiftR, shiftU, fov] (see SHOT comment). aimAt (optional) replaces the anchor as the look target. */
function orbitCam(rig, anchor, bs, o, l, aimAt = null) {
  const az = deg(o[0]), el = deg(o[1]), d = o[2] * l, ce = Math.cos(el);
  rig.pos.copy(anchor).addScaledVector(bs.r, Math.sin(az) * ce * d).addScaledVector(bs.f, Math.cos(az) * ce * d).addScaledVector(bs.u, Math.sin(el) * d);
  const tgt = aimAt || anchor;
  _a.copy(tgt).sub(rig.pos); const dist = _a.length() || 1; _a.divideScalar(dist);
  _q.identity(); const cr = _b.crossVectors(_a, bs.u).normalize();                      // camera right
  _a.copy(tgt).addScaledVector(cr, o[3] * dist).addScaledVector(bs.u, o[4] * dist).sub(rig.pos); // shifted aim: the target lands left/below the centre
  _m.lookAt(_zero, _a, bs.u);
  rig.quat.setFromRotationMatrix(_m);
  rig.fov = o[5];
}
/** piecewise key interpolation: k = [[t, v0, v1, ...], ...] (t ascending), smoothstep between keys -> out */
function keys(k, t, out) {
  if (t <= k[0][0]) { for (let i = 1; i < k[0].length; i++) out[i - 1] = k[0][i]; return out; }
  for (let s = 0; s < k.length - 1; s++) {
    if (t <= k[s + 1][0]) { const e = sstep(k[s][0], k[s + 1][0], t); for (let i = 1; i < k[s].length; i++) out[i - 1] = lerp(k[s][i], k[s + 1][i], e); return out; }
  }
  const L = k[k.length - 1]; for (let i = 1; i < L.length; i++) out[i - 1] = L[i];
  return out;
}

export function createDirector(engine, game) {
  game = game || (typeof window !== 'undefined' ? window.__game : null) || {};
  const E = engine;
  const D = {
    duration: FILM_SECONDS, shots: SHOT_LIST.map((s) => ({ ...s })), log: [], fps: 60, SP,
    ft: 0, idx: -1, T0: 0, frame: 0, started: false, plan: null, target: null, ctxCache: new Map(), punch: 0, out: [0, 0, 0, 0, 0, 0, 0], hudOn: null,
    habBody: null, habCtx: null, arriveBody: null, spot: null, descentScale: 3.0, approachScale: 1.0, approachCap: 2.5e5, approachDist: 1.7, plungeKm: 300, plungeAlt: 420e3, sunElev: 11, fix: { pos: new V3(), have: false }, cut: null, descLL: null, sf: new V3(0, 0, -1), heroDistM: 1900, heroAz: 58, station: null, site: null, _sa: { altitude: 0, groundAlt: 0, seaAlt: null, normal: new V3(0, 1, 0), up: new V3(0, 1, 0), biome: 0, onWater: false },
  };
  const P = () => E.player, W = () => E.world;
  const note = (m) => { D.log.push(m); if (D.log.length < 80) console.warn('[showcase] ' + m); };
  const safe = (label, fn) => { try { return fn(); } catch (e) { note(`${label}: ${(e && e.message) || e}`); return undefined; } };
  const safeAsync = async (label, fn) => { try { return await fn(); } catch (e) { note(`${label}: ${(e && e.message) || e}`); return undefined; } };

  // ---- helpers ------------------------------------------------------------------------------------------------------------------------------
  const settleWait = async () => { let g = 0; while (E.pending() > 0 && g++ < 3000) { await sleep(2); E.step(0, false); } };
  /** n zero-dt steps (streaming / LOD converge, no sim time passes), the last `render` of them also render (auto-exposure converges, nothing is captured) */
  D.preroll = async (n, render = 0) => { for (let k = 0; k < n; k++) { E.step(0, false); await settleWait(); if (k >= n - render) E.render(); } };
  D.ctxFor = (body) => {
    let c = D.ctxCache.get(body);
    if (!c) { c = { world: W(), home: { body }, probe: new SP.TerrainProbe(game.mods || {}, body), tracker: game.ctx ? game.ctx.tracker : null }; D.ctxCache.set(body, c); }
    return c;
  };
  D.tp = (pose) => {
    const p = P(); if (!p) return;
    p.teleport(pose.pos, pose.quat, pose.vel);
    p.ship.pos.copy(pose.pos); p.ship.vel.copy(pose.vel); p.ship.quat.copy(pose.quat); if (p.ship.angVel) p.ship.angVel.set(0, 0, 0);
  };
  D.hud = (on, mode = 'minimal') => { const key = on ? mode : 'off'; if (D.hudOn === key) return; D.hudOn = key; safe('hud', () => { const h = E.ui && E.ui.hud; if (!h) return; if (on && h.setMode) h.setMode(mode, false); if (h.show) h.show(!!on); }); };
  D.camMode = () => safe('camera', () => P().camera.setMode('cinematic', (rig, dt, e) => D.camStep(rig, dt, e)));
  D.bodies = () => (W() && W().bodies) || [];
  D.homeBody = () => (game.ctx && game.ctx.home && game.ctx.home.body) || D.bodies().find((b) => b.kind === 'planet') || null;
  D.latLon = (ctx, nUniv) => { const nl = ctx.probe.localDir(nUniv, new V3()); return { lat: Math.asin(clamp(nl.y, -1, 1)), lon: Math.atan2(nl.x, nl.z) }; };
  D.clearGround = (pos, minAlt) => {
    const w = W(); if (!w || !w.nearestBody) return;
    const nb = w.nearestBody(pos); if (!nb) return;
    const part = nb.body.parts && nb.body.parts.planet;
    if (part && part.surfaceAt) { const s = part.surfaceAt(pos, D._sa); if (s && Number.isFinite(s.altitude) && s.altitude < minAlt) pos.addScaledVector(s.normal, minAlt - s.altitude); }
  };
  const Lsh = () => { const m = P() && P().model; return (m && m.length) || 36; };

  // ---- plan: warp destination = a system with a ringed gas giant AND a lush world (deterministic scan of the neighbourhood) ------------------------
  D.makePlan = () => {
    const w = W(), g = w && w.galaxy, here = w && w.system && w.system.desc;
    const plan = { systemId: null, gasIdx: -1, habIdx: -1 };
    safe('plan', () => {
      const ids = (g.near && here ? g.near(here.posLy, 60) : []) || [];
      let best = null;
      for (let n = 0; n < Math.min(ids.length, 220); n++) {
        const id = ids[n]; if (id === here.id) continue;
        const d = g.system(id); let sc = 0, gas = -1, ringed = false, hab = -1, hs = -1;
        d.planets.forEach((pl, i) => {
          if (pl.kind !== 'planet') return;
          if (pl.type === 'gas') { if (pl.rings && !ringed) { gas = i; ringed = true; } else if (gas < 0) gas = i; }
          if (['terran', 'ocean', 'jungle'].includes(pl.type) && pl.atmosphere && pl.clouds && pl.ocean) { const s = 4 + ((pl.climate && pl.climate.life) || 0); if (s > hs) { hs = s; hab = i; } }
        });
        if (hab < 0) continue;
        sc = hs + (ringed ? 3 : gas >= 0 ? 1 : 0) + (['F', 'G', 'K'].includes(d.star.cls) ? 1 : 0);
        if (!best || sc > best.sc) best = { sc, id, gas, hab };
        if (best.sc >= 9) break;
      }
      if (best) { plan.systemId = best.id; plan.gasIdx = best.gas; plan.habIdx = best.hab; }
      const dd = g.system && g.system(3166); // D1c pick B1 'KOI 73621': ringed jovian Sirunon + ocean moon
      if (dd && dd.planets) { const gi = dd.planets.findIndex((q) => q.type === 'gas' && q.rings); if (gi >= 0) { plan.systemId = 3166; plan.gasIdx = gi; } }
      else if (here && g) plan.systemId = (here.id + 1) % g.count;
    });
    D.plan = plan; return plan;
  };

  // gas giant + lush world of the CURRENT system (plan indices only valid if the warp really happened; otherwise scan what is here)
  D.pickBodies = () => {
    const w = W(), here = w && w.system && w.system.desc, bodies = D.bodies(), pl = D.plan;
    let gas = null, hab = null;
    if (pl && here && here.id === pl.systemId) { gas = pl.gasIdx >= 0 ? bodies.find((b) => b.index === pl.gasIdx) : null; hab = pl.habIdx >= 0 ? bodies.find((b) => b.index === pl.habIdx) : null; }
    if (!gas) gas = bodies.find((b) => b.kind === 'planet' && b.desc.type === 'gas' && b.desc.rings) || bodies.find((b) => b.kind === 'planet' && b.desc.type === 'gas') || null;
    if (!hab) hab = bodies.find((b) => b.kind === 'planet' && ['terran', 'ocean', 'jungle'].includes(b.desc.type) && b.desc.atmosphere && b.desc.clouds) || D.homeBody();
    return { gas, hab };
  };

  // ---- shots --------------------------------------------------------------------------------------------------------------------------------
  // Ship-relative cameras are orbitCam keys  [t, az, el, dist(L), shiftR, shiftU, fov]:
  //   az  = degrees round the ship, measured from its flight direction (0 = ahead of it looking back, 90 = its right side, 180 = directly behind)
  //   el  = degrees above the local horizon plane      dist = camera distance in ship lengths (tier 5 = 40 m)
  //   shiftR/U = fraction of the distance the AIM point is pushed right/up, i.e. the ship sits LEFT/BELOW the frame centre (rule of thirds)
  // low-altitude montage camera idioms (see lowCut below)
  const CAMS = {
    // from ahead and BELOW, the ship passing overhead against the sky, camera swinging round
    under(rig, u) { const s = P().ship; orbitCam(rig, s.pos, flightBasis(s), keys([[0, 24, -7, 2.9, 0.06, -0.05, 46], [4, 72, 0, 2.3, 0.1, -0.02, 40]], u, D.out), Lsh()); },
    // forward chase skimming the canopy: low, close, wide
    canopy(rig, u) { const s = P().ship; orbitCam(rig, s.pos, flightBasis(s), keys([[0, 182, 2, 1.55, 0.06, 0.0, 56], [3.5, 166, 5, 2.1, 0.1, 0.0, 50]], u, D.out), Lsh()); },
    // static ground camera: the ship flies past, the lens zooms in as it recedes
    flyby(rig, u, k, cfg) {
      const s = P().ship, b = flightBasis(s);
      if (!D.fix.have) { D.fix.pos.copy(s.pos).addScaledVector(b.f, cfg.ahead || 330).addScaledVector(b.r, cfg.side || 55).addScaledVector(b.u, -Math.max(0, (cfg.agl || 120) - 30)); D.fix.have = true; } // (camera 30 m above the ground: clear of the flora)
      rig.pos.copy(D.fix.pos);
      _a.copy(s.pos).addScaledVector(b.u, 3).sub(rig.pos); _m.lookAt(_zero, _a, b.u); rig.quat.setFromRotationMatrix(_m);
      rig.fov = lerp(60, 24, sstep(0.0, 1.0, k));
    },
    // helicopter sweep: high behind-right, ship in the lower third, the valley opening up
    heli(rig, u) { const s = P().ship; orbitCam(rig, s.pos, flightBasis(s), keys([[0, 132, 25, 4.4, 0.0, 0.12, 42], [3.5, 94, 31, 5.4, 0.0, 0.14, 36]], u, D.out), Lsh()); },
  };
  // one cut of the low-altitude montage: a different place on the world (D1b findSite + setSunElevation = golden hour), the ship flying a terrain-following line (F followLine)
  const lowCut = (cfg) => ({
    async setup() {
      const p = P(), hab = D.habBody; if (!p || !hab) return;
      const w = W(), c = D.habCtx, D2R = Math.PI / 180, ap = p.autopilot;
      game.timeScale = 1; D.cut = cfg; D.fix.have = false;
      if (E.spaceDust) E.spaceDust.amount = 1;
      let site = null;
      if (cfg.pick && D.picks && w.siteAt) { const K = PICKS[cfg.pick]; site = safe('siteAt ' + cfg.pick, () => w.siteAt(hab, K.lat, K.lon, K.hd, K.km)) || null; }
      if (!site && cfg.kind) {
        site = safe('findSite ' + cfg.kind, () => w.findSite(hab, { kind: cfg.kind, flightKm: 6, seed: cfg.seed || 0 })) || null;
        if (!site && cfg.fallback) site = safe('findSite ' + cfg.fallback, () => w.findSite(hab, { kind: cfg.fallback, flightKm: 6, seed: cfg.seed || 0 })) || null;
      }
      if (site) { // (curated pick or finder result): golden hour there, then teleport onto its flight line
        safe('setSunElevation', () => w.setSunElevation(hab, site.latDeg, site.lonDeg, cfg.sun || 8));
        const pose = safe('sitePose', () => w.sitePose(hab, site, { alt: cfg.agl + 25, pitch: -0.03, yawDeg: cfg.yaw || 0 }));
        if (pose) { pose.vel.copy(_a.set(0, 0, -1).applyQuaternion(pose.quat)).multiplyScalar(cfg.speed * 0.8); D.tp(pose); }
      }
      const here = new V3().copy(p.ship.pos).sub(hab.centerUniv).normalize(), l0 = D.latLon(c, here);
      const fl = (site && site.flight) || (D.site && D.site.flight);
      let l1;
      if (fl && fl.end) l1 = { lat: fl.end.latDeg * D2R, lon: fl.end.lonDeg * D2R };
      else { // along the current heading, 8 km
        const f = new V3(0, 0, -1).applyQuaternion(p.ship.quat); f.addScaledVector(here, -f.dot(here)).normalize();
        const a = 8000 / hab.radius; l1 = D.latLon(c, here.clone().multiplyScalar(Math.cos(a)).addScaledVector(f, Math.sin(a)).normalize());
      }
      if (ap.followLine) safe('followLine', () => ap.followLine(hab, { lat0: l0.lat, lon0: l0.lon, lat1: l1.lat, lon1: l1.lon }, { agl: cfg.agl, speed: cfg.speed, bank: 0.9, scurve: { amp: cfg.s || 100, wavelength: 1600, phase: 0 }, end: 'continue' }));
      else safe('descendTo', () => ap.descendTo(hab, l1.lat, l1.lon, cfg.agl, { speed: cfg.speed }));
      D.camMode();
      await D.preroll(cfg.pre || 56, 8);
    },
    update() { P().ship.throttle = 0.6; },
    cam(rig, u, k) { CAMS[cfg.cam](rig, u, k, cfg); D.clearGround(rig.pos, cfg.camMin || 3); },
  });

  const SHOT = {
    // -------- hero: tier-5 ship flying up to the ring station, planet below, star low (dawn-terminator orbit when the system has no station)
    hero: {
      async setup() {
        const p = P(), body = D.homeBody(); if (!p || !body) return note('hero: no player/home body');
        const c = D.ctxFor(body), w = W();
        p.setTier(5);
        const st = w && w.stations && w.stations[0];
        let pose = st && SP.stationPose ? safe('stationPose', () => SP.stationPose(c, { station: st, dist: D.heroDistM, az: deg(D.heroAz), el: deg(-4) })) : null;
        let aim;
        if (pose) { D.station = st; aim = st.centerUniv.clone(); }
        else {
          pose = SP.orbitPose(c, { theta: deg(80), altFrac: 0.1, pitch: deg(-5) }); D.station = null;
          aim = pose.pos.clone().addScaledVector(pose.t, 300000);
        }
        D.tp(pose);
        // (autopilot.orbit() is avoided: WP-F's _orbit passes its scratch vector _a as the up hint into _look(), which overwrites it -> the ship rolls 90 deg.)
        // A straight goTo departs from the circular orbit by only ~250 m in 8 s - invisible - and keeps the ship upright with the nose on the velocity.
        safe('hero autopilot', () => p.autopilot.goTo(aim, { speed: D.station ? 85 : pose.speed }));
        D.camMode();
        await D.preroll(48, 10);
      },
      update() { P().ship.throttle = 0.55; },
      cam(rig, u) {
        const s = P().ship;
        orbitCam(rig, s.pos, flightBasis(s), keys([[0, 180, 12, 2.6, 0.0, 0.05, 36], [3, 150, 15, 2.2, 0.12, 0.02, 38], [6, 118, 17, 2.0, 0.15, 0.0, 40], [8, 85, 18, 2.0, 0.15, 0.0, 42]], u, D.out), Lsh());
      },
    },
    // -------- combat: WP-G demoPilot dogfight, a cruiser behind the wave, three camera idioms (chase / wing / enemy-side), HUD minimal
    combat: {
      async setup() {
        const p = P(), c = E.combat, body = D.homeBody(); if (!p || !body) return note('combat: no player/home body');
        const pose = SP.combatPose(D.ctxFor(body), { distRadii: 2.4 });
        D.tp(pose);
        const fwd = new V3(0, 0, -1).applyQuaternion(pose.quat);
        const center = pose.pos.clone().addScaledVector(fwd, 460);
        safe('combat wave', () => { if (c.clear) c.clear(); c.spawnWave({ center, count: 9, kinds: ['drone', 'fighter', 'drone', 'fighter', 'gunship', 'drone', 'fighter', 'drone', 'fighter'], difficulty: 0.5 }); });
        safe('cruiser', () => { if (c.spawnEnemy) c.spawnEnemy('cruiser', pose.pos.clone().addScaledVector(fwd, 1700).addScaledVector(pose.n, 260), 0.5, fwd.clone().multiplyScalar(-25)); });
        D.demo = !!(c && c.demoPilot && c.demoPilot.enable);
        if (D.demo) {
          safe('autopilot release', () => p.autopilot.release());
          safe('demoPilot', () => c.demoPilot.enable({ seed: 7, standoff: 240, boost: true, fire2: true, autoSpawn: true, difficulty: 0.5, waveCount: 9, protect: true, energy: true }));
        } else safe('combat autopilot', () => p.autopilot.goTo(center, { speed: 420 }));
        D.target = null; D.sf.set(0, 0, -1).applyQuaternion(pose.quat);
        // WP-F3's automatic dogfight cinematographer (chase / wing / enemy POV / fly-through / establishing / kill cuts, deterministic); my own 3-cut camera is the fallback
        D.dfCam = !!(p.camera && p.camera.shot);
        if (D.dfCam) safe('dogfight cam', () => p.camera.shot('dogfight', { seed: 7, cutEvery: [1.9, 3.2], slowmo: 0.35, slowDur: 0.45, minKillGap: 1.4, killDur: 1.5 }));
        if (!D.dfCam || p.camera.mode !== 'cinematic') { D.dfCam = false; D.camMode(); }
        await D.preroll(70, 6);
      },
      update() {
        const p = P(), s = p.ship, c = E.combat; if (!c) return;
        p.stats.shield = p.stats.shieldMax; p.stats.hull = p.stats.hullMax; p.stats.energy = p.stats.energyMax; if (!D.demo) s.throttle = 0.8;
        if (!D.target || D.target.dead || (D.frame % 40) === 0) {
          D.target = c.nearestHostile(s.pos, 9000) || null;
          if (D.target && !D.demo) safe('goTo', () => p.autopilot.goTo(_b.copy(D.target.pos).addScaledVector(D.target.vel || _zero, 0.7), { speed: 460 }));
        }
        if (D.target && !D.demo) {
          _c.copy(D.target.pos).sub(s.pos); const dist = _c.length(); _d.set(0, 0, -1).applyQuaternion(s.quat);
          if (dist < 2600 && _c.dot(_d) / dist > 0.97) safe('fire', () => c.fire(p, 'primary'));
          if (dist < 1400 && (D.frame % 90) === 45) safe('fire2', () => c.fire(p, 'secondary'));
        }
      },
      cam(rig, u) {
        const s = P().ship, t = D.target, l = Lsh(), alive = t && !t.dead, b = CB;
        CB.f.copy(D.sf); CB.u.copy(s.up && s.up.lengthSq() > 0.5 ? s.up : _b.set(0, 1, 0)); CB.u.addScaledVector(CB.f, -CB.u.dot(CB.f)).normalize(); CB.r.crossVectors(CB.f, CB.u);
        let mid = null;
        if (alive) mid = _c.copy(s.pos).addScaledVector(_d.copy(t.pos).sub(s.pos), 0.5);
        if (u < 2.3 || !alive) { // chase: behind-right, looking at the action
          const o = keys([[0, 206, 16, 3.5, 0.1, -0.02, 44], [2.3, 188, 18, 3.3, 0.12, -0.02, 46]], u, D.out);
          o[5] -= 6 * D.punch;
          orbitCam(rig, s.pos, b, o, l, mid);
        } else if (u < 4.5) { // wing cam: hugging the right wing, looking along the nose at the enemy
          const o = keys([[2.3, 72, 5, 1.5, 0.0, 0.0, 54], [4.5, 108, 8, 1.7, 0.0, 0.0, 58]], u, D.out);
          o[5] -= 8 * D.punch;
          const aim = alive ? _a.copy(s.pos).addScaledVector(_d.copy(t.pos).sub(s.pos), 0.7) : _a.copy(s.pos).addScaledVector(b.f, 6 * l);
          orbitCam(rig, s.pos, b, o, l, aim);
        } else if (_d.copy(s.pos).sub(t.pos).length() < 800) { // enemy-side: right beside the hostile, watching the player close in
          const dd = Math.max(1, _d.copy(s.pos).sub(t.pos).length()); _d.divideScalar(dd);
          rig.pos.copy(t.pos).addScaledVector(_d, 80).addScaledVector(b.r, 26).addScaledVector(b.u, 14);
          _a.copy(s.pos).sub(rig.pos); _m.lookAt(_zero, _a, b.u); rig.quat.setFromRotationMatrix(_m);
          rig.fov = lerp(44, 34, sstep(4.5, 6.6, u)) - 8 * D.punch;
        } else { // too far for the enemy-side shot: low chase from the other flank
          orbitCam(rig, s.pos, b, keys([[4.5, 150, 10, 2.2, 0.12, -0.02, 46], [6.6, 128, 12, 2.0, 0.12, -0.02, 44]], u, D.out), l, mid);
        }
      },
    },
    // -------- warp: spool + tunnel + arrival (warpctl.js owns the timing; 'warp:request' fires at the shot start; NO fade-to-black: the tunnel hides the system swap)
    warp: {
      async setup() {
        const plan = D.plan || D.makePlan(), p = P(); if (!p) return;
        safe('demoPilot off', () => E.combat && E.combat.demoPilot && E.combat.demoPilot.disable && E.combat.demoPilot.disable());
        D.demo = false;
        safe('combat clear', () => E.combat && E.combat.clear && E.combat.clear());
        safe('autopilot release', () => p.autopilot.release());
        D.camMode();
        E.emit('warp:request', { systemId: plan.systemId });
        if (!(p.warpCtl && p.warpCtl.active)) note('warp: request not accepted (ship mode ' + p.ship.mode + ')');
      },
      update() { },
      cam(rig, u) {
        const s = P().ship;
        orbitCam(rig, s.pos, flightBasis(s), keys([[0, 196, 10, 2.5, 0.12, 0, 62], [1.8, 184, 9, 2.8, 0.05, 0, 70], [4.6, 180, 8, 3.8, 0, 0, 92], [6.4, 176, 12, 3.2, 0, 0, 70]], u, D.out), Lsh());
      },
    },
    // -------- arrive: new system - ringed gas giant + nebula sky
    arrive: {
      async setup() {
        const p = P(); if (!p) return;
        const gas = D.pickBodies().gas;
        D.arriveBody = gas;
        if (!gas) { note('arrive: no gas giant in this system - staying at the arrival point'); D.camMode(); return; }
        const sun = SP.findStar(W());
        const sunDir = new V3().copy(sun ? sun.centerUniv : _zero).sub(gas.centerUniv).normalize();
        const N = new V3(0, 1, 0).applyQuaternion(gas.quat).normalize();
        const h = sunDir.clone().addScaledVector(N, -sunDir.dot(N)).normalize();
        const side = new V3().crossVectors(N, h).normalize();
        const R = gas.radius, az = deg(58), el = deg(17), dist = 2.9 * R;
        const dir = h.clone().multiplyScalar(Math.cos(az)).addScaledVector(side, Math.sin(az)).multiplyScalar(Math.cos(el)).addScaledVector(N, Math.sin(el)).normalize();
        const pos = gas.centerUniv.clone().addScaledVector(dir, dist);
        const fwd = dir.clone().multiplyScalar(-1).addScaledVector(side, 0.07).normalize();
        D.tp({ pos, quat: SP.quatFromFwdUp(fwd, N), vel: fwd.clone().multiplyScalar(90) });
        safe('arrive goTo', () => p.autopilot.goTo(gas.centerUniv.clone().addScaledVector(dir, 1.6 * R), { speed: 160 }));
        D.camMode();
        await D.preroll(60, 10);
      },
      update() { P().ship.throttle = 0.35; },
      cam(rig, u) {
        const s = P().ship, b = flightBasis(s), g = D.arriveBody;
        CB.f.copy(g ? _c.copy(g.centerUniv).sub(s.pos).normalize() : b.f);
        CB.u.copy(b.u).addScaledVector(CB.f, -b.u.dot(CB.f)).normalize(); CB.r.crossVectors(CB.f, CB.u);
        orbitCam(rig, s.pos, CB, keys([[0, 166, 14, 2.4, 0.22, -0.02, 40], [5.4, 144, 17, 3.0, 0.2, -0.02, 46]], u, D.out), Lsh());
      },
    },
    // -------- approach: the world rises ahead, near the terminator (sunrise limb glow); slow pull-in, no dust streaks
    approach: {
      async setup() {
        const p = P(); if (!p) return;
        const w = W(), D2R = Math.PI / 180, home = game.home || (game.ctx && game.ctx.home) || null;
        const picks = !!(home && home.systemId === 858 && home.planetIndex === 4 && w.siteAt); // film_picks.md is for seed 7's home world
        // the warp took us to the ringed-giant system; the film's world (sky islands, aurora, settlements, curated sites) is home Elysia: a montage cut back
        if (picks && w.system && w.system.desc && w.system.desc.id !== home.systemId) await safeAsync('return home', () => w.enterSystem(home.systemId, { arrive: 'planet:' + home.planetIndex }));
        const hab = picks ? (D.bodies().find((b) => b.kind === 'planet' && b.index === home.planetIndex) || D.pickBodies().hab) : D.pickBodies().hab;
        D.habBody = hab; D.picks = picks; if (!hab) return note('approach: no habitable body');
        const c = D.ctxFor(hab); D.habCtx = c;
        // D1c pick D1 (coast, sun glitter dead ahead) or, without picks, D1b's coast finder; the planet is turned so the sun is at golden hour there
        const K = PICKS.plunge;
        D.site = (picks && safe('siteAt', () => w.siteAt(hab, K.lat, K.lon, K.hd, K.km))) || safe('findSite', () => (w.findSite ? w.findSite(hab, { kind: 'coast', flightKm: 8 }) : null)) || null;
        if (D.site) safe('setSunElevation', () => w.setSunElevation(hab, D.site.latDeg, D.site.lonDeg, picks ? K.sun : D.sunElev));        D.tp(SP.approachPose(c, { distRadii: D.approachDist, theta: deg(78), speed: 1500 }));
        game.timeScale = D.approachScale; // the integrator's engine.step wrapper multiplies dt by this (film time is the frame index, so it is unaffected)
        if (E.spaceDust) E.spaceDust.amount = 0; // D2 speed streaks: they read as a warp leftover over the planet
        let ll;
        if (D.site && Number.isFinite(D.site.latDeg)) ll = { lat: D.site.latDeg * D2R, lon: D.site.lonDeg * D2R }; // the coast point itself
        else { D.spot = SP.findGoldenSpot(c, { sunEl: 9 }); ll = D.latLon(c, D.spot.n); }
        D.descLL = ll;
        safe('approach descend', () => p.autopilot.descendTo(hab, ll.lat, ll.lon, 160, { speed: D.approachCap }));
        D.camMode();
        await D.preroll(70, 10);
      },
      update() { P().ship.throttle = 0.7; },
      cam(rig, u) {
        const s = P().ship;
        const hab = D.habBody, l = Lsh();
        // basis = (toward the planet, planet north): the camera sits on the far side of the ship and looks THROUGH it at the world, so the ship is silhouetted against the planet
        if (hab) { CB.f.copy(hab.centerUniv).sub(s.pos).normalize(); _a.set(0, 1, 0).applyQuaternion(hab.quat); CB.u.copy(_a).addScaledVector(CB.f, -_a.dot(CB.f)); if (CB.u.lengthSq() < 1e-6) CB.u.set(1, 0, 0); CB.u.normalize(); CB.r.crossVectors(CB.f, CB.u); }
        else { const b = flightBasis(s); CB.f.copy(b.f); CB.u.copy(b.u); CB.r.copy(b.r); }
        orbitCam(rig, s.pos, CB, keys([[0, 192, 9, 2.8, 0.2, 0.02, 40], [5.6, 156, 12, 2.4, 0.2, 0.0, 44]], u, D.out), l);      },
    },
    // -------- descent: re-entry plasma -> clouds -> continents/ocean reveal (autopilot descent, uncapped, time-scaled)
    descent: {
      async setup() {
        const p = P(), hab = D.habBody; if (!p || !hab) return;
        game.timeScale = D.descentScale;
        if (E.spaceDust) E.spaceDust.amount = 0.5;
        // hard cut to a prepared plunge: 420 km up, 300 km before the target on its sunward side, flying down at it (the autopilot's own glide from the approach altitude is too slow to schedule)
        const nT = D.site && D.site.dir ? new V3(D.site.dir[0], D.site.dir[1], D.site.dir[2]).applyQuaternion(hab.quat).normalize() : (D.spot ? D.spot.n.clone() : null);
        if (nT) {
          const sun = SP.sunDir(W(), hab.centerUniv, new V3());
          const tg = sun.clone().addScaledVector(nT, -sun.dot(nT)); if (tg.lengthSq() < 1e-8) tg.set(1, 0, 0).addScaledVector(nT, -nT.x); tg.normalize();
          const ang = (D.plungeKm * 1000) / hab.radius, sgn = D.picks ? -1 : 1, nS = nT.clone().multiplyScalar(Math.cos(ang)).addScaledVector(tg, sgn * Math.sin(ang)).normalize();
          const pos = hab.centerUniv.clone().addScaledVector(nS, hab.radius + D.plungeAlt);
          const vdir = hab.centerUniv.clone().addScaledVector(nT, hab.radius + 200).sub(pos).normalize();
          D.tp({ pos, quat: SP.quatFromFwdUp(vdir, nS), vel: vdir.clone().multiplyScalar(6000) });
        }
        if (D.descLL) safe('descend (uncapped)', () => p.autopilot.descendTo(hab, D.descLL.lat, D.descLL.lon, 160, { speed: Infinity, gamma: 0.7 }));
        D.camMode();
        await D.preroll(40, 8);
      },
      update() { P().ship.throttle = 0.65; },
      cam(rig, u) {
        const s = P().ship;
        orbitCam(rig, s.pos, flightBasis(s), keys([[0, 184, 12, 2.2, 0.04, 0.0, 40], [3, 160, 9, 2.1, 0.08, -0.01, 44], [5.5, 125, 7, 2.4, 0.1, -0.02, 48], [7.5, 95, 7, 3.0, 0.1, -0.02, 46]], u, D.out), Lsh());
        D.clearGround(rig.pos, 4);
      },
    },
    // -------- low-altitude montage (4 cuts, ~3.5 s each): under-fly-by over the coast / canopy skim / mountain fly-by / heli reveal
    low: lowCut({ kind: null, cam: 'under', agl: 140, speed: 200, camMin: 6, pre: 30 }),
    low2: lowCut({ pick: 'low2', kind: 'jungle', fallback: 'forest', cam: 'canopy', agl: 65, speed: 235, sun: 8, camMin: 8, s: 70 }),
    low3: lowCut({ pick: 'low3', kind: 'mountains', fallback: 'canyon', cam: 'flyby', agl: 150, speed: 205, sun: 7, ahead: 270, side: 55, camMin: 3 }),
    low4: lowCut({ pick: 'low4', kind: 'coast', seed: 2, cam: 'heli', agl: 190, speed: 150, sun: 8, yaw: 25, camMin: 20 }),
    // -------- land: gear down, dust - a static ground camera (the planet is frozen: timeScale 0) watching the ship settle
    land: {
      async setup() {
        const p = P(), hab = D.habBody; if (!p || !hab) return;
        const c = D.habCtx, w = W(), K = PICKS.land, D2R = Math.PI / 180;
        let pose = null, ls = null, n, hd;
        // D1c pick E1: open meadow with a ridge backdrop (sun 12 deg); without picks the integrator's flat-spot finder
        if (D.picks && w.siteAt) {
          ls = safe('siteAt land', () => w.siteAt(hab, K.lat, K.lon, K.hd, K.km));
          if (ls) { safe('setSunElevation', () => w.setSunElevation(hab, ls.latDeg, ls.lonDeg, K.sun)); pose = safe('sitePose land', () => w.sitePose(hab, ls, { alt: 20, pitch: -0.02 })); }
        }
        if (pose) { n = pose.pos.clone().sub(hab.centerUniv).normalize(); hd = new V3(0, 0, -1).applyQuaternion(pose.quat); }
        else { pose = SP.lowPose(c, { alt: 18, speed: 0, flat: true, name: 'land', sunEl: 12 }); n = pose.n.clone(); hd = pose.heading.clone(); ls = null; }
        pose.vel.set(0, 0, 0);
        game.timeScale = 1;
        D.tp(pose);
        safe('gear', () => { p.ship.gearDown = true; p.gearWanted = true; if (p.model && p.model.setGear) p.model.setGear(1); });
        const ll = ls ? { lat: ls.latDeg * D2R, lon: ls.lonDeg * D2R } : D.latLon(c, n);
        safe('land autopilot', () => p.autopilot.descendTo(hab, ll.lat, ll.lon, 0, { speed: 12, land: true }));
        hd.addScaledVector(n, -hd.dot(n)).normalize();
        D.landCam = { base: pose.pos.clone().addScaledVector(n, -20), n, hd, side: new V3().crossVectors(hd, n).normalize() };
        D.camMode();
        await D.preroll(70, 8);
      },      update() { },
      cam(rig, u, k) {
        const s = P().ship, c = D.landCam; if (!c) return;
        rig.pos.copy(c.base).addScaledVector(c.n, 1.7).addScaledVector(c.side, lerp(92, 80, k)).addScaledVector(c.hd, lerp(-54, -44, k));
        D.clearGround(rig.pos, 1.7);
        _a.copy(s.pos).addScaledVector(c.n, 2.5).sub(rig.pos); _m.lookAt(_zero, _a, c.n); rig.quat.setFromRotationMatrix(_m);
        rig.fov = lerp(36, 31, k);
      },
    },
    // -------- title card (camera pulls back slowly from the landed ship; the DOM end card does the rest)
    title: {
      async setup() { D.camMode(); },
      update() { },
      cam(rig, u) {
        const s = P().ship;
        orbitCam(rig, s.pos, flightBasis(s), keys([[0, 150, 9, 3.0, 0.0, 0.1, 34], [3, 126, 12, 3.5, 0.0, 0.12, 30]], u, D.out), Lsh());
        D.clearGround(rig.pos, 14);
      },
    },
  };

  // ---- camera dispatcher (called by the CameraRig in 'cinematic' mode, order 40) ------------------------------------------------------------------
  D.camStep = (rig) => {
    const sh = D.shots[D.idx]; if (!sh) return;
    const def = SHOT[sh.id]; if (!def || !def.cam) return;
    rig.hideShip = false;
    safe('cam ' + sh.id, () => def.cam(rig, D.ft - sh.t0, sat((D.ft - sh.t0) / (sh.t1 - sh.t0))));
  };

  // ---- systems ------------------------------------------------------------------------------------------------------------------------------
  const sysControl = {
    order: 25, name: 'showcase.control',
    update(dt) {
      if (!D.started || D.idx < 0 || !(dt > 0)) return; // dt = 0 steps are streaming re-steps: no scripted control, no counters
      D.frame++;
      D.punch = Math.max(0, D.punch - dt * 2.8);
      const sh = D.shots[D.idx], def = SHOT[sh.id];
      if (sh.id === 'combat' && P()) { const s = P().ship, sp = s.vel.length(); if (sp > 5) _a.copy(s.vel).multiplyScalar(1 / sp); else _a.set(0, 0, -1).applyQuaternion(s.quat); D.sf.lerp(_a, 1 - Math.exp(-dt / 0.55)).normalize(); }
      if (def && def.update && P()) safe('update ' + sh.id, () => def.update(D.ft, D.ft - sh.t0));
    },
  };
  const sysFx = {
    order: 45, name: 'showcase.fx',
    update(dt) {
      if (!D.started) return;
      const fx = E.post && E.post.fx; if (!fx) return;
      if (dt > 0) fx.hit = (fx.hit || 0) * Math.exp(-dt * 2.2); // player.damage() only RAISES fx.hit and nothing decays it -> permanent red wash
      const ft = D.ft, warping = P() && P().warpCtl && P().warpCtl.active;
      let f = 1 - sstep(0, 1.3, ft);                                   // fade up from black
      if (ft > 57) f = Math.max(f, 0.46 * sstep(57, 58.4, ft));        // dim the world behind the end card
      f = Math.max(f, sstep(60 - 12 / D.fps, 60, ft));                 // last 12 frames to black
      fx.fade = f; // (warpctl.js would fade to black under the system swap: the film wants the white-hot tunnel instead - the radial streaks hide the swap)
    },
  };
  if (E.on) E.on('enemy:destroyed', () => { D.punch = 1; safe('shake', () => P().camera.shake(0.45)); });

  // ---- DOM overlays: end card + captions (all driven by film time, no CSS transitions) ----------------------------------------------------------------
  let ov = null;
  const makeOverlay = () => {
    if (ov || typeof document === 'undefined') return;
    const st = document.createElement('style');
    st.textContent = `.wpi-ov{position:fixed;inset:0;pointer-events:none;z-index:60;font-family:'Segoe UI Variable Display','Segoe UI','Helvetica Neue',Arial,sans-serif;color:#eef5ff;opacity:1}
.wpi-wm{position:absolute;left:0;right:0;top:36%;text-align:center;font-weight:200;font-size:7.1vw;line-height:1;text-shadow:0 0 .5vw rgba(150,205,255,.55),0 0 2.4vw rgba(90,150,255,.45);opacity:0}
.wpi-ln{position:absolute;left:50%;top:50.5%;height:1px;width:0;transform:translateX(-50%);background:linear-gradient(90deg,transparent,rgba(200,230,255,.95),transparent);opacity:0}
.wpi-tg{position:absolute;left:0;right:0;top:53.4%;text-align:center;font-weight:300;font-size:1.32vw;color:#c4dcf8;text-transform:uppercase;opacity:0}
.wpi-sb{position:absolute;left:0;right:0;top:57.4%;text-align:center;font-weight:300;font-size:.95vw;letter-spacing:.34em;padding-left:.34em;color:#8fb0d8;text-transform:uppercase;opacity:0}
.wpi-cp{position:absolute;left:3.4vw;top:5.2vh;font-weight:300;opacity:0}
.wpi-cp b{display:block;font-weight:200;font-size:1.9vw;letter-spacing:.32em;text-transform:uppercase;text-shadow:0 0 .6vw rgba(120,180,255,.5)}
.wpi-cp i{display:block;font-style:normal;font-weight:300;font-size:.95vw;letter-spacing:.3em;color:#a9c4e6;margin-top:.5vw;text-transform:uppercase}`;
    ov = document.createElement('div'); ov.className = 'wpi-ov';
    ov.innerHTML = '<div class="wpi-wm">ASCENDANT</div><div class="wpi-ln"></div><div class="wpi-tg">From the void to the ground</div><div class="wpi-sb">One galaxy &middot; no loading screens &middot; one browser tab</div><div class="wpi-cp"><b></b><i></i></div>';
    document.head.appendChild(st); document.body.appendChild(ov);
    ov.wm = ov.querySelector('.wpi-wm'); ov.ln = ov.querySelector('.wpi-ln'); ov.tg = ov.querySelector('.wpi-tg'); ov.sb = ov.querySelector('.wpi-sb'); ov.cp = ov.querySelector('.wpi-cp');
    ov.cpT = ov.cp.querySelector('b'); ov.cpS = ov.cp.querySelector('i'); ov.cpK = -1;
  };
  const captions = [ // [t0, t1, line1(), line2()]
    [23.4, 26.8, () => { const d = W() && W().system && W().system.desc; return d ? d.name : ''; }, () => { const d = W() && W().system && W().system.desc; return d ? `${d.star.cls}-class star \u00b7 ${d.planets.length} worlds` : ''; }],
    [27.4, 31.6, () => (D.habBody && D.habBody.desc ? D.habBody.desc.name : ''), () => { const d = D.habBody && D.habBody.desc; return d ? `${d.type} world \u00b7 ${Math.round(d.radius / 1000)} km radius` : ''; }],
  ];
  const sysOverlay = {
    order: 95, name: 'showcase.overlay',
    sync() {
      if (!D.started) return;
      makeOverlay(); if (!ov) return;
      const ft = D.ft;
      const a = sstep(57.35, 58.5, ft), e = 1 - Math.pow(1 - sat((ft - 57.35) / 3.0), 3), ls = (0.62 - 0.17 * e).toFixed(4) + 'em';
      ov.wm.style.opacity = a.toFixed(3); ov.wm.style.letterSpacing = ls; ov.wm.style.paddingLeft = ls; ov.wm.style.filter = `blur(${(10 * (1 - a)).toFixed(2)}px)`;
      ov.ln.style.width = (34 * sstep(58.2, 59.1, ft)).toFixed(2) + 'vw'; ov.ln.style.opacity = sstep(58.2, 58.6, ft).toFixed(3);
      ov.tg.style.opacity = sstep(58.6, 59.4, ft).toFixed(3); ov.tg.style.letterSpacing = '.6em'; ov.tg.style.paddingLeft = '.6em';
      ov.sb.style.opacity = (0.9 * sstep(59.0, 59.7, ft)).toFixed(3);
      let shown = false;
      for (let i = 0; i < captions.length; i++) {
        const [t0, t1, l1, l2] = captions[i];
        if (ft >= t0 && ft <= t1) {
          ov.cp.style.opacity = (sstep(t0, t0 + 0.6, ft) * (1 - sstep(t1 - 0.6, t1, ft))).toFixed(3);
          if (ov.cpK !== i) { ov.cpT.textContent = l1(); ov.cpS.textContent = l2(); ov.cpK = i; }
          shown = true;
        }
      }
      if (!shown) ov.cp.style.opacity = '0';
      ov.style.opacity = (1 - sstep(60 - 12 / D.fps, 60, ft)).toFixed(3);
    },
  };

  // ---- shot switching -----------------------------------------------------------------------------------------------------------------------
  const idxAt = (ft) => { let k = 0; for (let i = 0; i < D.shots.length; i++) if (ft + 1e-6 >= D.shots[i].t0) k = i; return k; };

  /** called by capture-hook BEFORE advancing to frame i (async: shot setups may teleport / stream terrain). Film time = i / fps, exactly. */
  D.beforeFrame = async (i, st) => {
    D.fps = (st && st.fps) || D.fps;
    const ft = i / D.fps, k = idxAt(ft);
    D.ft = ft;
    if (k !== D.idx) {
      D.idx = k;
      const sh = D.shots[k], def = SHOT[sh.id];
      D.hud(HUD_SHOTS.has(sh.id));
      if (def && def.setup) await safeAsync('setup ' + sh.id, () => def.setup());
      D.ft = ft;
    }
  };

  D.start = async (engine, o = {}) => {
    D.fps = o.fps || 60; D.T0 = E.time; D.idx = -1; D.frame = 0; D.started = true; D.target = null; D.hudOn = null; D.punch = 0; D.ft = 0;
    if (E.game && Number.isFinite(E.game.warpBaseLy)) E.game.warpBaseLy = Math.max(E.game.warpBaseLy, 200); // warpctl.js now gates jumps by range (WP-H): the showcase pilot owns the jump-range upgrades
    if (P() && P().warpCtl && P().warpCtl.T) Object.assign(P().warpCtl.T, { spool: 1.8, jump: 2.8, arrive: 1.4 }); // shorter warp (public stage times)
    if (typeof document !== 'undefined' && !document.getElementById('wpi-style')) { const st = document.createElement('style'); st.id = 'wpi-style'; st.textContent = '#asc-scan{display:none!important}'; document.head.appendChild(st); } // WP-G2 scanner prompt
    safe('setLook film', () => { if (E.setLook) E.setLook('film'); }); // WP-A cinematic grade: bloom / contrast / grain / split toning / halation
    D.plan = null; D.makePlan();
    if (!E.__showcaseSystems) { E.__showcaseSystems = true; E.addSystem(sysControl); E.addSystem(sysFx); E.addSystem(sysOverlay); }
    safe('init player', () => { const p = P(); if (p && p.inject) p.inject(null); });
  };

  if (typeof window !== 'undefined') window.__showcase = D;
  return D;
}
