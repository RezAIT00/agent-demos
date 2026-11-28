// D2 entry: installSky(engine) registers the factories star/sky/belt/gasgiant/rings/farbody and creates engine.warp.
import { skyInfo } from './state.js';
import { StarSystem } from './star.js';
import { SkyDome } from './sky.js';
import { FarBody } from './farbody.js';
import { GasGiant } from './gasgiant.js';
import { Rings } from './rings.js';
import { AsteroidBelt } from './belt.js';
import { WarpTunnel } from './warp.js';
import { SpaceDust } from './dust.js';
import { buildStation, Station } from './station.js';

export { SkyDome, StarSystem, FarBody, GasGiant, Rings, AsteroidBelt, WarpTunnel, SpaceDust, buildStation, Station };
export { skyInfo, irradianceAt, sunDirAt } from './state.js';

export function installSky(engine) {
  engine.factories = engine.factories || {};
  skyInfo(engine);
  const F = engine.factories;
  F.star = (e, body) => new StarSystem(e, body);
  F.sky = (e, systemDesc) => new SkyDome(e, systemDesc);
  F.farbody = (e, body) => new FarBody(e, body);
  F.gasgiant = (e, body) => new GasGiant(e, body);
  F.rings = (e, body) => new Rings(e, body);
  F.belt = (e, body) => new AsteroidBelt(e, body);
  F.station = (e, body) => {                                  // body.desc = { seed, kind: 'ring'|'spire'|'derelict' }; body.centerUniv / body.quat place it
    const d = (body && body.desc) || body || {};
    const s = buildStation(d.seed != null ? d.seed : 1, { kind: d.kind }).attach(e);
    if (d.radius) s.setScale(d.radius / s.nominalRadius);                   // desc.radius (m) = the station's ring radius / spire width: model is built at 1.6 km
    s.bodyRef = body && body.centerUniv ? body : null;
    if (body && body.centerUniv) s.centerUniv.copy(body.centerUniv);
    if (body && body.quat) s.quat.copy(body.quat);
    return s;
  };
  if (!engine.warp) engine.warp = new WarpTunnel(engine);
  if (!engine.spaceDust) engine.spaceDust = new SpaceDust(engine);
  return engine;
}
