// D1c film-location scouting previews (REAL factories, galaxy seed 7 = the game's default).  Every mode prints the exact parameters it used.
//   mode=site    sys pl  (kind=<findSite kind> sseed=<n>  |  lat lon hd km)   sun=<deg, default 7> evening=1 alt=<AGL m, default 120> frac=<0..1 along the line> rev=1 pitch=<deg>
//   mode=orbit   sys pl  alt=<m above surface> lat lon hd pitch=<deg, default -9> sun=<deg at the sub-ship point; default = just above the limb>
//   mode=station sys pl  dist=<station radii> az=<deg> el=<deg> sun=<deg at the sub-station point>
//   mode=arrive  sys pl  [moon=<flat index> span variant]  /  arrive=outer
//   sys defaults to the home system, pl to the home planet.  exp=<exposure>
import { boot } from '../dev/boot.js';
import { installSky } from '../sky/index.js';
import { installPlanets } from './planet/index.js';
import { installAtmosphere } from '../atmo/index.js';
import { installSurface } from './surface/index.js';
import { installWorld } from './index.js';
import * as THREE from 'three';

const D2R = Math.PI / 180;
const f = (v, n = 2) => (typeof v === 'number' ? +v.toFixed(n) : v);

boot(async (engine, p) => {
  installSky(engine); installPlanets(engine); installAtmosphere(engine); installSurface(engine);
  if (engine.spaceDust) engine.spaceDust.enabled = false;
  const world = installWorld(engine, { seed: +(p.seed || 7) });
  const home = world.pickHome();
  const sys = p.sys != null ? +p.sys : home.systemId, pl = p.pl != null ? +p.pl : home.planetIndex, mode = p.mode || 'site';
  if (p.exp) engine.post.exposure = +p.exp;
  const arr = await world.enterSystem(sys, p.mode === 'arrive' ? (p.arrive === 'outer' ? { arrive: 'outer' } : { arrive: 'planet:' + pl, ...(p.moon != null ? { moon: +p.moon } : {}), ...(p.span ? { span: +p.span } : {}), ...(p.variant ? { variant: +p.variant } : {}) }) : { arrive: 'outer', place: false });
  const body = world.bodies[1 + pl], R = body.radius, info = { seed: +(p.seed || 7), systemId: sys, planetIndex: pl, planet: body.desc.name, type: body.desc.type, mode };
  let pose = null;
  const place = (pz) => { if (engine.player && engine.player.teleport) engine.player.teleport(pz.pos, pz.quat, pz.vel); else { engine.camPos.copy(pz.pos); engine.camQuat.copy(pz.quat); } world._viewer.copy(pz.pos); };
  const sunRel = (pz, nUp) => { // sun azimuth relative to the camera heading (deg, + = right) and elevation above the local horizon
    const s = world.sunDirAt(pz.pos, new THREE.Vector3()), fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(pz.quat), right = new THREE.Vector3(1, 0, 0).applyQuaternion(pz.quat);
    const sh = s.clone().addScaledVector(nUp, -s.dot(nUp)), fh = fwd.clone().addScaledVector(nUp, -fwd.dot(nUp)).normalize();
    return { sunAzRelHeadingDeg: f(Math.atan2(sh.dot(right), sh.dot(fh)) / D2R, 1), sunElDeg: f(Math.asin(Math.max(-1, Math.min(1, s.dot(nUp)))) / D2R, 2) };
  };

  if (mode === 'site') {
    let site = p.lat != null ? world.siteAt(body, +p.lat, +p.lon, +(p.hd || 0), +(p.km || 40)) : world.findSite(body, { kind: p.kind || 'coast', seed: +(p.sseed || 0), flightKm: p.km ? +p.km : undefined });
    info.site = { kind: site.kind, biome: site.biome, latDeg: site.latDeg, lonDeg: site.lonDeg, groundAltM: site.altitude, score: site.score, relief: site.relief, note: site.note };
    if (p.rev) { const e = site.flight.end; site = world.siteAt(body, e.latDeg, e.lonDeg, (site.flight.headingDeg + 180) % 360, site.flight.lengthKm); }
    if (p.frac) { // move along the line (great circle between start and end)
      const a = new THREE.Vector3(...site.dir), e = site.flight.end, ed = new THREE.Vector3(Math.cos(e.latDeg * D2R) * Math.sin(e.lonDeg * D2R), Math.sin(e.latDeg * D2R), Math.cos(e.latDeg * D2R) * Math.cos(e.lonDeg * D2R));
      const om = Math.acos(Math.min(1, a.dot(ed))), t = +p.frac, q = a.clone().multiplyScalar(Math.sin((1 - t) * om) / Math.sin(om)).addScaledVector(ed, Math.sin(t * om) / Math.sin(om)).normalize();
      site = world.siteAt(body, Math.asin(q.y) / D2R, Math.atan2(q.x, q.z) / D2R, site.flight.headingDeg, Math.max(5, site.flight.lengthKm * (1 - t)));
    }
    const sunEl = p.sun != null ? +p.sun : 7;
    info.sun = world.setSunElevation(body, site.latDeg, site.lonDeg, sunEl, { evening: !!p.evening });
    pose = world.sitePose(body, site, { alt: +(p.alt || 120), pitch: p.pitch != null ? +p.pitch * D2R : -0.04 });
    place(pose);
    const up = new THREE.Vector3(...site.dir).applyQuaternion(body.quat);
    info.start = { latDeg: f(site.latDeg, 4), lonDeg: f(site.lonDeg, 4), headingDeg: site.flight.headingDeg, lengthKm: site.flight.lengthKm, end: site.flight.end, aglM: +(p.alt || 120), groundAltM: site.altitude, biome: site.biome };
    Object.assign(info, sunRel(pose, up));
  } else if (mode === 'orbit') {
    let tlat = 0, tlon = 0;
    if (p.tgt != null) { // place the ship `dl` degrees of longitude west of the target's sub-point (target = flat body index, or st=0 for the station), heading east toward it
      const tb = p.tgt === 'st' ? world.stations[0] : world.bodies[1 + +p.tgt];
      const nl = tb.centerUniv.clone().sub(body.centerUniv).applyQuaternion(body.quat.clone().invert()).normalize();
      tlat = Math.asin(nl.y) / D2R; tlon = Math.atan2(nl.x, nl.z) / D2R; info.target = { name: tb.desc.name, subLatDeg: f(tlat, 2), subLonDeg: f(tlon, 2), distFromPlanetKm: f(tb.centerUniv.distanceTo(body.centerUniv) / 1e3, 0) };
    }
    const lat = p.lat != null ? +p.lat : tlat + +(p.dlat || 0), lon = p.lon != null ? +p.lon : tlon - +(p.dl || 0), alt = +(p.alt || 290e3), dip = Math.acos(R / (R + alt)) / D2R;
    const sunEl = p.sun != null ? +p.sun : -dip + 4;
    info.sun = world.setSunElevation(body, lat, lon, sunEl, { evening: !!p.evening });
    const site = world.siteAt(body, lat, lon, +(p.hd || 90), 40);
    pose = world.sitePose(body, site, { alt, pitch: (p.pitch != null ? +p.pitch : -9) * D2R });
    place(pose);
    info.orbit = { latDeg: lat, lonDeg: lon, altKm: f(alt / 1e3, 1), headingDeg: +(p.hd || 90), pitchDeg: p.pitch != null ? +p.pitch : -9, horizonDipDeg: f(dip, 1) };
    Object.assign(info, sunRel(pose, new THREE.Vector3(...site.dir).applyQuaternion(body.quat)));
  } else if (mode === 'orbit2') {
    // Solver: orbit `body` (pl) at `alt` so that target `tgt` (flat body index) rises `elt` deg above the horizon, the sun is `sun` deg up and `saz` deg off the heading. Spin-independent (universe geometry);
    // reported as planet-local lat/lon/heading at the natural spin so world.siteAt + sitePose reproduce it exactly.
    if (p.spin) world.setSpin(body, +p.spin);
    const tb = world.bodies[1 + +p.tgt], alt = +(p.alt || 200e3), r = R + alt, dip = Math.acos(R / r) / D2R;
    const s = world.sunDirAt(body.centerUniv, new THREE.Vector3()), tv = tb.centerUniv.clone().sub(body.centerUniv), D = tv.length();
    const wantEl = +(p.elt || 14), wantSun = +(p.sun != null ? p.sun : 4), wantAz = +(p.saz || 50);
    let best = null; const N = 6000, GA = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (2 * (i + 0.5)) / N, rr = Math.sqrt(1 - y * y), th = i * GA, u = new THREE.Vector3(Math.cos(th) * rr, y, Math.sin(th) * rr);
      const toT = tv.clone().addScaledVector(u, -r), dT = toT.length(), elT = Math.asin(toT.dot(u) / dT) / D2R, elS = Math.asin(Math.max(-1, Math.min(1, u.dot(s)))) / D2R;
      if (elT < -dip + 3) continue;
      const th2 = toT.clone().addScaledVector(u, -toT.dot(u)).normalize(), sh = s.clone().addScaledVector(u, -s.dot(u)).normalize(), right = new THREE.Vector3().crossVectors(th2, u).negate().normalize();
      const az = Math.atan2(sh.dot(right), sh.dot(th2)) / D2R;
      const score = -Math.abs(elS - wantSun) / 2 - Math.abs(elT - wantEl) / 5 - Math.abs(Math.abs(az) - wantAz) / 25;
      if (!best || score > best.score) best = { score, u, elT, elS, az, th2, dT };
    }
    const u = best.u, nl = u.clone().applyQuaternion(body.quat.clone().invert()).normalize();
    const lat = Math.asin(nl.y) / D2R, lon = Math.atan2(nl.x, nl.z) / D2R;
    const eN = new THREE.Vector3(nl.z, 0, -nl.x).normalize(), nN = new THREE.Vector3().crossVectors(nl, eN);
    const tl = best.th2.clone().applyQuaternion(body.quat.clone().invert()), hd = (Math.atan2(tl.dot(eN), tl.dot(nN)) / D2R + 360) % 360;
    const pitch = p.pitch != null ? +p.pitch : Math.round((best.elT - dip) / 2);
    const site = world.siteAt(body, lat, lon, hd, 40);
    pose = world.sitePose(body, site, { alt, pitch: pitch * D2R });
    place(pose);
    info.orbit2 = { bodyFlatIndex: pl, targetFlatIndex: +p.tgt, target: tb.desc.name, targetDistKm: f(D / 1e3, 0), targetAngRadiusDeg: f(Math.asin(Math.min(1, tb.radius / best.dT)) / D2R, 1), altKm: f(alt / 1e3, 1), latDeg: f(lat, 3), lonDeg: f(lon, 3), headingDeg: f(hd, 1), pitchDeg: pitch, horizonDipDeg: f(dip, 1), targetElDeg: f(best.elT, 1), sunElDeg: f(best.elS, 1), sunAzRelHeadingDeg: f(best.az, 1), spinDeg: +(p.spin || 0), score: f(best.score, 2) };
    Object.assign(info, sunRel(pose, u));
  } else if (mode === 'station') {
    const sb = world.stations[+(p.st || 0)];
    if (!sb) throw new Error('no station in this system');
    const host = sb.parent, nl = sb.centerUniv.clone().sub(host.centerUniv).applyQuaternion(host.quat.clone().invert()).normalize();
    const lat = Math.asin(nl.y) / D2R, lon = Math.atan2(nl.x, nl.z) / D2R;
    if (p.sun != null) info.sun = world.setSunElevation(host, lat, lon, +p.sun, { evening: !!p.evening });
    world._kin && world._kin();
    const out = sb.centerUniv.clone().sub(host.centerUniv).normalize();               // planet -> station
    const sdir = world.sunDirAt(sb.centerUniv, new THREE.Vector3());
    const side = new THREE.Vector3().crossVectors(out, sdir).normalize(), up2 = new THREE.Vector3().crossVectors(side, out).normalize();
    const az = +(p.az || 40) * D2R, el = +(p.el || 12) * D2R, d = +(p.dist || 5) * sb.radius;
    const dir = out.clone().multiplyScalar(Math.cos(az)).addScaledVector(side, Math.sin(az)).multiplyScalar(Math.cos(el)).addScaledVector(up2, Math.sin(el)).normalize(); // camera on the planet-facing-away side -> planet behind the station
    const eye = sb.centerUniv.clone().addScaledVector(dir, d), look = new THREE.Matrix4().lookAt(eye, sb.centerUniv.clone().addScaledVector(out, -sb.radius * 0.6), new THREE.Vector3(0, 1, 0));
    pose = { pos: eye, quat: new THREE.Quaternion().setFromRotationMatrix(look), vel: sb.velUniv.clone() };
    place(pose);
    info.station = { name: sb.desc.name, kind: sb.desc.kind, radiusM: sb.radius, hostAltKm: f((sb.centerUniv.distanceTo(host.centerUniv) - host.radius) / 1e3, 0), subLatDeg: f(lat, 2), subLonDeg: f(lon, 2), distRadii: +(p.dist || 5), azDeg: +(p.az || 40), elDeg: +(p.el || 12), sunElAtSubPoint: f(world.sunElevationAt(host, lat, lon), 2) };
  } else { // arrive
    pose = { pos: arr.pos, quat: arr.quat };
    info.arrive = { mode: arr.mode, distFromPlanetRadii: f(arr.pos.distanceTo(body.centerUniv) / R, 2) };
  }
  info.camera = { posFromPlanetCentre: pose.pos.clone().sub(body.centerUniv).toArray().map((v) => Math.round(v)) };
  console.log('[scout] ' + JSON.stringify(info));
  window.__info = info;
});
