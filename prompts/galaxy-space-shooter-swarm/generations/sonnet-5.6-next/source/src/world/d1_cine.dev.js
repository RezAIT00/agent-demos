// D1b dev scene (REAL factories): postcards / pickShowcase, setSunElevation / setTimeOfDay, findSite + sitePose, orbital stations.
// params: show=<kind: home|ringed|lava|ice|jungle|crystal|desert|redDwarf|blueGiant|binary-feel> (default home)
//         site=<coast|forest|jungle|mountains|desert|snow|canyon|plains|lowland-near-ocean> sseed=<n> sun=<elev deg> evening=1 alt=<m> pitch=<rad>   -> low flight pose at the found site in that light
//         station=1 [sd=<radii from station, default 4>]  -> view the system's orbital station          hours=<0..24> lon=<deg> (setTimeOfDay at the arrival longitude)
//         list=1 -> only print the postcards      exp=<exposure>
import { boot } from '../dev/boot.js';
import { installSky } from '../sky/index.js';
import { installPlanets } from './planet/index.js';
import { installAtmosphere } from '../atmo/index.js';
import { installSurface } from './surface/index.js';
import { installWorld } from './index.js';
import * as THREE from 'three';

boot(async (engine, p) => {
  installSky(engine); installPlanets(engine); installAtmosphere(engine); installSurface(engine);
  const world = installWorld(engine, { seed: +(p.seed || 1337) });
  let approached = 0; engine.on('body:approach', (e) => { if (e.body.kind === 'station') { approached++; console.log('[d1b] body:approach (station) ' + e.body.desc.name); } });
  let t0 = performance.now();
  const pcs = world.postcards;
  console.log(`[d1b] postcards (${(performance.now() - t0).toFixed(0)} ms):\n  ` + pcs.map((c) => `${c.kind.padEnd(11)} sys ${c.systemId} planet ${c.planetIndex}${c.moonIndex != null ? ' moon ' + c.moonIndex : ''} | ${c.why}`).join('\n  '));
  if (p.list) return;
  if (p.exp) engine.post.exposure = +p.exp;
  if (p.stlod) { // station LOD / approach test with a stand-in factory (D2's station.js may not exist yet)
    let made = 0, gone = 0;
    engine.factories.station = (e, body) => { made++; return { order: 60, update() {}, sync() {}, dispose() { gone++; } }; };
    const pk = world.pickShowcase('home'); await world.enterSystem(pk.systemId, { arrive: 'outer' });
    const sb = world.stations[0], out = [];
    const hop = (km) => { const dir = new THREE.Vector3(0, 0, 1); engine.camPos.copy(sb.centerUniv).addScaledVector(dir, km * 1000); world.update(0, engine); const ns = world.nearestStation(engine.camPos); out.push(`${km} km -> state ${sb.state}, parts ${Object.keys(sb.parts).join('+') || '-'}, made ${made} gone ${gone}, approach events ${approached}, dist ${(ns.dist / 1000).toFixed(1)} km`); };
    for (const km of [800, 300, 100, 30, 15, 25, 35, 12, 450, 800]) hop(km);
    console.log('[d1b] station LOD/approach:\n  ' + out.join('\n  '));
    return;
  }
  const pick = world.pickShowcase(p.show || 'home');
  console.log('[d1b] pickShowcase ->', JSON.stringify(pick));
  const arr = p.frame ? await world.enterShowcase(p.show || 'home', p.span ? { span: +p.span } : {}) : await world.enterSystem(pick.systemId, { arrive: 'planet:' + pick.planetIndex });
  const body = world.bodies[1 + pick.planetIndex];
  const sd = world.system.desc;
  console.log(`[d1b] in ${sd.name}: ${body.desc.name} (${body.desc.type}) stations=${world.stations.map((s) => s.desc.name + ' [' + s.desc.kind + ']').join(', ') || 'none'}`);

  if (p.station) {
    const sb = world.stations[0];
    if (!sb) { console.log('[d1b] this system has no station'); return; }
    const sun = world.sunDirAt(sb.centerUniv, new THREE.Vector3()), d = (+p.sd || 4) * sb.radius;
    const off = sun.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.9).add(new THREE.Vector3(0, 0.25, 0)).normalize();
    const pos = sb.centerUniv.clone().addScaledVector(off, d), m = new THREE.Matrix4().lookAt(pos, sb.centerUniv, new THREE.Vector3(0, 1, 0)), q = new THREE.Quaternion().setFromRotationMatrix(m);
    if (engine.player && engine.player.teleport) engine.player.teleport(pos, q, sb.velUniv); else { engine.camPos.copy(pos); engine.camQuat.copy(q); }
    world._viewer.copy(pos);
    world.update(0, engine);
    const ns = world.nearestStation(pos);
    console.log(`[d1b] nearestStation: ${ns.body.desc.name} dist ${ns.dist.toFixed(0)} m; parts=${Object.keys(ns.body.parts).join('+') || 'fallback'} fb=${!!ns.body._fb}; host ${ns.body.parent.desc.name} alt ${(ns.body.centerUniv.distanceTo(ns.body.parent.centerUniv) - ns.body.parent.radius) / 1e3 | 0} km`);
    console.log(`[d1b] station approach events so far: ${approached}`);
    return;
  }

  if (p.site || p.sun != null || p.hours != null) {
    const kind = p.site || 'coast', spec = { kind, seed: +(p.sseed || 0) };
    t0 = performance.now(); const site = world.findSite(body, spec); const dt = performance.now() - t0;
    console.log(`[d1b] findSite(${kind}, seed ${spec.seed}) ${dt.toFixed(0)} ms -> ${JSON.stringify({ lat: site.latDeg, lon: site.lonDeg, alt: site.altitude, biome: site.biome, score: site.score, relief: site.relief, note: site.note })}\n       flight ${JSON.stringify(site.flight)}`);
    if (p.hours != null) { const r = world.setTimeOfDay(body, +p.hours, site.lonDeg, { latDeg: site.latDeg }); console.log('[d1b] setTimeOfDay ->', JSON.stringify(r)); }
    else if (p.sun != null) { const r = world.setSunElevation(body, site.latDeg, site.lonDeg, +p.sun, { evening: !!p.evening }); console.log('[d1b] setSunElevation ->', JSON.stringify(r)); }
    // elevation sweep sanity (hours 0..24 at the site longitude, equator)
    const hrs = [6, 9, 12, 15, 18].map((h) => { world.setTimeOfDay(body, h, site.lonDeg, { latDeg: 0 }); return h + 'h:' + world.sunElevationAt(body, 0, site.lonDeg).toFixed(1); }).join('  ');
    console.log('[d1b] equator sun elevation vs local time: ' + hrs);
    if (p.hours != null) world.setTimeOfDay(body, +p.hours, site.lonDeg, { latDeg: site.latDeg }); else if (p.sun != null) world.setSunElevation(body, site.latDeg, site.lonDeg, +p.sun, { evening: !!p.evening });
    const pose = world.sitePose(body, site, { alt: +(p.alt || 250), pitch: p.pitch != null ? +p.pitch : -0.04 });
    if (engine.player && engine.player.teleport) engine.player.teleport(pose.pos, pose.quat, pose.vel); else { engine.camPos.copy(pose.pos); engine.camQuat.copy(pose.quat); }
    world._viewer.copy(pose.pos);
    console.log(`[d1b] sun elevation at the site now: ${world.sunElevationAt(body, site.latDeg, site.lonDeg).toFixed(2)} deg; surface alt check -> ${(() => { const pl = body.parts.planet; if (pl && pl.surfaceAt) { const s = pl.surfaceAt(pose.pos, {}); return s.altitude.toFixed(1) + ' m above ground, biome ' + s.biome + ', onWater ' + s.onWater; } return 'planet part not loaded'; })()}`);
  }
  window.__world = world;
});
