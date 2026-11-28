// Deterministic teleport scenarios for QA, screenshots and the video capture:  window.__game.scenario('low')
//   title | orbit | approach | reentry | low | land | combat | warp
// Every scenario: leaves the title (or enters it), teleports the ship to a computed pose (sun-relative, terrain-aware), then steps `settle`
// frames at the fixed dt (engine.stepAsync waits for async terrain/texture jobs) so the returned state is fully streamed in.
import * as THREE from 'three';
import { orbitPose, approachPose, reentryPose, lowPose, combatPose, stationPose, groundTargetAhead, sunDir, deg } from './space.js';

export const SCENARIOS = ['title', 'orbit', 'approach', 'reentry', 'low', 'land', 'combat', 'warp', 'station', 'dogfight', 'site'];

export function createScenarios(game) {
  const engine = game.engine;
  const ctx = game.ctx;
  const dtFixed = () => game.params.dt || 1 / 60;
  const settle = async (n, dt = dtFixed()) => { for (let i = 0; i < n; i++) await engine.stepAsync(dt); };
  const player = () => engine.player;

  function teleport(pose, o = {}) {
    const p = player();
    if (!p) throw new Error('no player module (engine.player missing)');
    if (o.tier && p.tier !== o.tier) { try { p.setTier && p.setTier(o.tier); } catch (e) { console.warn('[ascendant] setTier failed: ' + e.message); } }   // F rebuilds the model: only when it changes
    p.teleport(pose.pos, pose.quat, pose.vel, o.cruise || pose.cruise ? { cruise: true } : undefined);   // F: vel is the UNIVERSE velocity; ship.vel is body-relative
    try { engine.pipeline && engine.pipeline.snap && engine.pipeline.snap(3); } catch (_) { /* A: jump eye adaptation after a hard cut */ }
    return pose;
  }
  const enterPlay = () => game.enterPlay({ immediate: true });
  const alt = (o) => (o.alt != null ? o.alt : game.params.alt);
  const sunel = (o) => (o.sunel != null ? o.sunel : game.params.sunel);

  const S = {
    async title(o) {
      game.enterTitle(o);
      await settle(o.settle != null ? o.settle : 30);
    },
    async orbit(o) {
      enterPlay();
      const pose = teleport(orbitPose(ctx, { alt: alt(o) != null ? alt(o) : undefined, theta: o.theta != null ? o.theta : (game.params.theta != null ? deg(game.params.theta) : undefined), pitch: o.pitch }), o);
      await settle(o.settle != null ? o.settle : 60);
      return { r: pose.r };
    },
    async approach(o) {
      enterPlay();
      teleport(Object.assign(approachPose(ctx, { alt: alt(o) != null ? alt(o) : undefined, distRadii: o.distRadii, yaw: o.yaw != null ? o.yaw : (game.params.yaw != null ? deg(game.params.yaw) : undefined), speed: o.speed }), { cruise: true }), o);   // far from the planet: start in cruise (F-5)
      await settle(o.settle != null ? o.settle : 60);
    },
    async reentry(o) {
      enterPlay();
      teleport(reentryPose(ctx, { alt: alt(o) != null ? alt(o) : undefined }), o);
      await settle(o.settle != null ? o.settle : 60);
    },
    async low(o) {
      enterPlay();
      const pose = teleport(lowPose(ctx, { alt: alt(o) != null ? alt(o) : undefined, sunEl: sunel(o) != null ? sunel(o) : undefined }), o);
      await settle(o.settle != null ? o.settle : 90);
      return { spot: pose.spot && { biome: pose.spot.biome, h: Math.round(pose.spot.h), score: +pose.spot.score.toFixed(2) } };
    },
    async land(o) {
      enterPlay();
      const pose = teleport(lowPose(ctx, { alt: alt(o) != null ? alt(o) : 45, speed: 0, flat: true, name: 'land', sunEl: sunel(o) != null ? sunel(o) : 12, prefer: /grass|meadow|savanna|plain|beach|steppe|sand/, avoid: /forest|jungle|taiga|wood|grove|boreal|rain|mountain|snow|ice/ }), o);
      const p = player();
      try { if (p.ship) p.ship.gearDown = true; if (p.model && p.model.setGear) p.model.setGear(1); } catch (_) { /* optional */ }
      await settle(o.settle != null ? o.settle : 60);
      // let physics / autopilot bring it down (bounded)
      const ap = p.autopilot;
      if (ap && (ap.land || ap.descendTo) && !o.noAutopilot) {
        try {
          const t = groundTargetAhead(ctx, o.run != null ? o.run : 220);   // F: a vertical dive onto the target cannot self-land - give it a glide slope
          if (ap.land) ap.land(ctx.home.body, t.lat, t.lon, { speed: 12 }); else ap.descendTo(ctx.home.body, t.lat, t.lon, 0, { speed: 12 });
        } catch (e) { console.warn('[ascendant] autopilot.descendTo failed: ' + e.message); }
      }
      for (let i = 0; i < (o.maxFrames || 2400); i++) { await engine.stepAsync(dtFixed()); if (p.ship && p.ship.mode === 'landed') break; }
      try { ap && ap.release && ap.release(); } catch (_) { /* optional */ }
      await settle(20);
      return { mode: p.ship && p.ship.mode };
    },
    async combat(o) {
      enterPlay();
      const pose = teleport(combatPose(ctx), o);
      await settle(20);
      const c = engine.combat;
      if (c && c.spawnWave) {
        const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(pose.quat);
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(pose.quat);
        const center = pose.pos.clone().addScaledVector(fwd, 800).addScaledVector(right, 120);   // close enough that the silhouettes read
        c.spawnWave({ center, count: o.count || 6, kinds: o.kinds || ['drone', 'drone', 'fighter', 'fighter', 'gunship'], difficulty: o.difficulty != null ? o.difficulty : 0.4 });
      } else console.warn('[ascendant] combat scenario: engine.combat.spawnWave missing');
      await settle(o.settle != null ? o.settle : 120);
    },
    /** D1b: findSite + exact sun elevation (setSunElevation turns the planet under the ship, so call it BEFORE placing) + sitePose.  ?site=coast|forest|jungle|mountains|desert|snow|canyon|plains|lowland-near-ocean */
    async site(o) {
      const w = engine.world;
      if (!w || !w.findSite || !w.sitePose || !w.setSunElevation) throw new Error('world.findSite / sitePose / setSunElevation missing (WP-D1b)');
      enterPlay();
      const body = ctx.home.body, kind = o.kind || game.params.site || 'coast';
      const site = w.findSite(body, { kind, seed: o.seed || 0, flightKm: o.flightKm });
      const sunEl = o.sunel != null ? o.sunel : (game.params.sunel != null ? game.params.sunel : 7);
      const sun = w.setSunElevation(body, site.latDeg, site.lonDeg, sunEl, { evening: !!o.evening });
      ctx.tracker.setBody(body);                                  // the ground just turned: drop the one-frame angular-velocity spike
      const pose = w.sitePose(body, site, { alt: o.alt != null ? o.alt : (game.params.alt != null ? game.params.alt : 150), pitch: o.pitch, yawDeg: o.yawDeg });
      pose.vel.addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(pose.quat), o.speed != null ? o.speed : 70);
      teleport(pose, o);
      await settle(o.settle != null ? o.settle : 90);
      return { kind, biome: site.biome, lat: +site.latDeg.toFixed(2), lon: +site.lonDeg.toFixed(2), score: site.score, sun };
    },
    /** A huge orbital station beside the home planet at sunrise (D1b world.stations[0]; D2's factories.station supplies the real model). */
    async station(o) {
      enterPlay();
      const w = engine.world;
      if (!w || !w.stations || !w.stations.length) throw new Error('no orbital station in this system');
      const st = w.stations[o.index || 0];
      // Put the station at the terminator ("sunrise"): the frozen world leaves it wherever its mean anomaly M0 happens to be (the night side for the home station).
      // Scan M0 and let the world recompute positions (engine.step(0) -> World.update -> _kin) until the station sits ~84 deg from the sub-solar point of its planet.
      const orb = st.desc && st.desc.orbit;
      if (orb && typeof orb.M0 === 'number' && o.keepPhase !== true) {
        const planet = st.parent || ctx.home.body, target = deg(o.phase != null ? o.phase : 84), tmpS = new THREE.Vector3(), tmpU = new THREE.Vector3();
        const kin = () => { if (typeof w._kin === 'function') w._kin(); else engine.step(0, false); };   // World._kin recomputes every body / station from the elements at the current sim time
        let best = { err: 1e9, M0: orb.M0 };
        for (let k = 0; k < 120; k++) {
          orb.M0 = (k / 120) * Math.PI * 2;
          kin();
          tmpU.copy(st.centerUniv).sub(planet.centerUniv).normalize();
          sunDir(w, planet.centerUniv, tmpS);
          const err = Math.abs(Math.acos(Math.max(-1, Math.min(1, tmpU.dot(tmpS)))) - target);
          if (err < best.err) best = { err, M0: orb.M0 };
        }
        orb.M0 = best.M0; kin();
      }
      const P = game.params;   // tuning from the URL: alt = distance (m), theta = azimuth from the sunward tangent (deg), yaw = elevation (deg)
      const pose = teleport(stationPose(ctx, { station: st, dist: o.dist != null ? o.dist : (P.alt != null ? P.alt : undefined), az: o.az != null ? o.az : (P.theta != null ? deg(P.theta) : undefined), el: o.el != null ? o.el : (P.yaw != null ? deg(P.yaw) : undefined) }), o);
      await settle(o.settle != null ? o.settle : 90);
      const real = !!(st.parts && st.parts.station), fb = !!st._fb;
      return { station: st.desc && (st.desc.name || st.desc.kind), radius: Math.round(st.radius), dist: Math.round(pose.r), model: real ? 'factory' : (fb ? 'fallback' : 'none') };
    },
    /** Combat with WP-G's demoPilot flying the player ship (deterministic: Rng(seed) + dt only). */
    async dogfight(o) {
      enterPlay();
      const pose = teleport(combatPose(ctx), o);
      await settle(20);
      const c = engine.combat;
      if (!c || !c.demoPilot) throw new Error('engine.combat.demoPilot missing (WP-G)');
      {   // enemies exist from frame 0 and are close enough to read: a wave 600-900 m ahead (o.cruiser: add a 260 m cruiser 1.6 km out for the film)
        const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(pose.quat), right = new THREE.Vector3(1, 0, 0).applyQuaternion(pose.quat);
        const centre = pose.pos.clone().addScaledVector(fwd, 750).addScaledVector(right, 80);
        if (c.spawnWave) c.spawnWave({ center: centre, count: o.count || 6, kinds: o.kinds || ['drone', 'drone', 'fighter', 'fighter', 'fighter', 'gunship'], difficulty: o.difficulty != null ? o.difficulty : 0.45 });
        if (o.cruiser && c.spawnWave) c.spawnWave({ center: pose.pos.clone().addScaledVector(fwd, 1600).addScaledVector(right, -220), count: 1, kinds: ['cruiser'], difficulty: 0.5 });
      }
      c.demoPilot.enable({ seed: o.seed != null ? o.seed : 3, autoSpawn: true, difficulty: o.difficulty != null ? o.difficulty : 0.45, protect: true, boost: true, fire2: true });
      if (o.cine && engine.player.camera && engine.player.camera.shot) { try { engine.player.camera.shot('dogfight', { seed: o.seed != null ? o.seed : 5 }); } catch (e) { console.warn('[ascendant] dogfight cinecam failed: ' + e.message); } }   // WP-F3 automatic cinematographer (film)
      await settle(o.settle != null ? o.settle : 360);
      return { kills: c.kills, entities: c.entities ? c.entities.size : -1, demo: true };
    },
    async warp(o) {
      enterPlay();
      teleport(orbitPose(ctx, { altFrac: 0.9 }), o);
      await settle(30);
      const w = engine.world, g = w && w.galaxy;
      let target = null;
      if (g && g.near && w.system) {
        const here = w.system.desc, ids = g.near(here.posLy, 30) || [];
        target = ids.find((id) => id !== here.id);
        if (target == null && g.count > 1) target = (here.id + 1) % g.count;
      }
      if (target == null) { console.warn('[ascendant] warp scenario: no target system'); return; }
      engine.emit('warp:request', { systemId: target });
      const frames = o.settle != null ? o.settle : 150;
      for (let i = 0; i < frames; i++) await engine.stepAsync(dtFixed());
      return { target };
    },
  };

  return {
    names: SCENARIOS,
    async run(name, o = {}) {
      const fn = S[name];
      if (!fn) throw new Error(`unknown scenario '${name}' (known: ${SCENARIOS.join(', ')})`);
      const wasRunning = !!engine._raf;
      if (wasRunning) engine.stop();
      const saved = { paused: game.paused };
      game.paused = false;
      try {
        game.lastScenario = name;
        const extra = await fn(o);
        return { ok: true, name, extra: extra || null, snapshot: game.snapshot() };
      } finally {
        game.paused = saved.paused;
        if (wasRunning) engine.start();
      }
    },
  };
}
