// WP-A global look check: the REAL modules (installSky / installPlanets / installAtmosphere / installSurface / installWorld) + WP-E's ship, driven by the
// integrator's pose helpers, so exposure / grade / bloom / flares / fx can be tuned on the actual game content.
//   node build.mjs a_full && node tools/shot.mjs dev/a_full --w 1920 --h 1080 --q "s=orbit" --out shots/a_full_orbit.png
// params: s = orbit (sunrise over the limb) | low (daylight surface, golden hour) | noon (low, sun high) | night (night side from orbit) | approach | reentry (+heat fx)
//             | warp (+warp fx) | space (deep space, planet far away)        seed  alt  theta(deg)  sunel(deg)  ship=0|1..5  fx=heat:0.8,warp:0.6  q=ultra|high|medium  tm  ev  frames
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { installCore } from './index.js';
import { installSky } from '../sky/index.js';
import { installPlanets } from '../world/planet/index.js';
import { installAtmosphere } from '../atmo/index.js';
import { installWorld } from '../world/index.js';
import { buildPlayerShip, makeShipEnvironment } from '../ship/index.js';
import * as terrainFn from '../world/planet/terrain-fn.js';
import { siteAt } from '../world/sites.js';
import { MotionTracker, TerrainProbe, findHomeBody, orbitPose, approachPose, reentryPose, lowPose, deg } from '../boot/space.js';

boot(async (engine, p) => {
  installCore(engine);
  installSky(engine); installPlanets(engine); installAtmosphere(engine);
  try { const m = await import('../world/surface/index.js'); (m.installSurface || m.install)(engine); } catch (e) { console.log('[a_full] surface unavailable: ' + String(e.message).split('\n')[0]); }
  if (p.q) engine.setQuality(p.q); else engine.setQuality('ultra');
  if (p.tm) engine.post.tonemap = p.tm;
  if (p.look) engine.setLook(p.look);
  if (p.ev) engine.post.ev = +p.ev;
  if (p.bloom) engine.post.bloom.strength = +p.bloom;

  const world = installWorld(engine, { seed: +(p.seed || 1337) });
  const home = world.pickHome();
  if (p.hisat != null) engine.post.highlightSat = +p.hisat;   // A/B of highlight saturation preservation (0 = off)
  if (p.hicap != null) engine.post.highlightCap = +p.hicap;   // A/B of the highlight cap (1000 = off)
  if (p.sparse != null) engine.post.sparseLit = +p.sparse;   // A/B of the sparse-bright-feature exposure rule (0 = old behaviour)
  { const pd = world.galaxy.system(home.systemId).planets[home.planetIndex]; if (pd && pd.atmosphere && p.aurora !== '0' && (p.s === 'pole' || p.aurora === '1')) pd.atmosphere.aurora = true; if (pd && ((p.s === 'pole' && p.colony !== '0') || p.colony === '1')) pd.colony = true; }   // pole scenario: aurora + night-side city lights forced on
  await world.enterSystem(home.systemId, { arrive: `planet:${home.planetIndex}` });
  const body = findHomeBody(world, home);
  const ctx = { engine, world, home: { ...home, body }, probe: new TerrainProbe({ terrainFn }, body), tracker: new MotionTracker() };
  ctx.tracker.setBody(body);
  engine.addSystem(ctx.tracker);

  const s = p.s || 'orbit';
  const alt = p.alt != null ? +p.alt : undefined, theta = p.theta != null ? deg(+p.theta) : undefined, sunEl = p.sunel != null ? +p.sunel : undefined;
  let pose;
  switch (s) {
    case 'low': pose = lowPose(ctx, { alt, sunEl: sunEl != null ? sunEl : 9 }); break;
    case 'noon': pose = lowPose(ctx, { alt: alt != null ? alt : 260, sunEl: sunEl != null ? sunEl : 62 }); break;
    case 'night': pose = orbitPose(ctx, { alt, theta: theta != null ? theta : deg(168) }); break;
    case 'pole': {   // polar twilight/night with aurora curtains + city lights: world.setSunElevation(body, lat, lon, -6) then sitePose (like the game's 'site' scenario)
      const Tf = (body.parts.planet && body.parts.planet.terrain) || terrainFn.createTerrainFn(body.desc);
      const site = siteAt(body.desc, p.lat != null ? +p.lat : 68, p.lon != null ? +p.lon : 30, p.yaw != null ? +p.yaw : 0, 40, Tf);   // explicit lat/lon (consistent site for setSunElevation + sitePose)
      if (world.setSunElevation) world.setSunElevation(body, site.latDeg, site.lonDeg, sunEl != null ? sunEl : -6, { evening: false });
      ctx.tracker.setBody(body);
      pose = world.sitePose(body, site, { alt: alt != null ? alt : 600, pitch: p.spitch != null ? +p.spitch : undefined, yawDeg: p.yaw != null ? +p.yaw : undefined });
      break;
    }
    case 'approach': pose = approachPose(ctx, { alt }); break;
    case 'reentry': pose = reentryPose(ctx, { alt }); break;
    case 'space': pose = approachPose(ctx, { distRadii: 9 }); break;
    case 'warp': case 'orbit': default: pose = orbitPose(ctx, { alt, theta }); break;
  }

  // ---- ship (E) in a chase framing: the camera sits behind/above it, looking where the ship looks --------------------------------------------------
  const tier = p.ship != null ? +p.ship : 3;
  let model = null;
  if (tier > 0) {
    try {
      engine.scene.environment = makeShipEnvironment(engine.renderer);
      model = buildPlayerShip({ tier, seed: 7 });
      engine.scene.add(model.group);
      if (model.setThrottle) model.setThrottle(s === 'warp' || s === 'reentry' ? 0.9 : 0.55);
      if (model.setLights) model.setLights(true);
    } catch (e) { console.log('[a_full] ship unavailable: ' + String(e.message).split('\n')[0]); model = null; }
  }
  const off = (model && model.chaseOffset ? model.chaseOffset.clone() : new THREE.Vector3(0, 5, 22)).multiplyScalar(+(p.cd || 2.6));
  off.y += +(p.cy || 0);
  const shipPos = pose.pos.clone();
  const camPos = shipPos.clone().add(off.clone().applyQuaternion(pose.quat));
  const camQuat = pose.quat.clone();
  if (p.pitch) camQuat.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), deg(+p.pitch)));   // + looks up
  engine.fov = +(p.fov || 58);
  engine.addSystem({
    order: 40,
    update() { engine.camPos.copy(camPos); engine.camQuat.copy(camQuat); },
  });
  engine.addSystem({
    order: 95,
    update(dt) { if (model && model.update) model.update(dt, engine); },
    sync() { if (model) { engine.rel(shipPos, model.group.position); model.group.quaternion.copy(pose.quat); } },
  });
  engine.camPos.copy(camPos); engine.camQuat.copy(camQuat);

  // ---- fx hooks for the look check ------------------------------------------------------------------------------------------------------------------
  if (s === 'reentry') engine.post.fx.heat = 0.7;
  if (s === 'warp') { if (engine.warp && engine.warp.set) engine.warp.set(+(p.wp || 0.8)); else engine.post.fx.warp = 0.7; }   // D2's real tunnel (it drives post.fx.warp itself)
  if (p.fx) for (const kv of p.fx.split(',')) { const [k, v] = kv.split(':'); engine.post.fx[k] = +v; }
  if (model && p.shadow !== '0') engine.shadowFocus = model;   // sun shadows follow the ship (WP-A); shadow=0 turns them off for A/B
  window.__full = { world, pose, ctx, model };
  console.log(`[a_full] scenario=${s} alt=${Math.round(pose.r - (home.body ? 0 : 0))} factories=${Object.keys(engine.factories).join(',')} body=${body && body.desc && body.desc.name} type=${body && body.desc && body.desc.type}`);
});
