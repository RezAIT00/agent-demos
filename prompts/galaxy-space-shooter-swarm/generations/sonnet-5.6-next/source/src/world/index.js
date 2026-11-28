// WP-D1 index.js - installWorld(engine, {seed}) (CONTRACT section 3). Cheap to call; safe if other modules are absent.
import { World } from './world.js';

export function installWorld(engine, { seed = 1337, count = 6000 } = {}) {
  if (!engine.factories) engine.factories = {};
  const world = new World(engine, { seed, count });
  engine.world = world;
  engine.addSystem(world, 10);
  return world;
}

export { World } from './world.js';
export { createGalaxy, Galaxy, GALAXY_RADIUS_LY } from './galaxy.js';
export { generateSystem, CLS, CLS_TAB, kelvinToRGB } from './system.js';
export { orbitState, solveKepler, orbitalPeriod, hillRadius, circularSpeed, MU_SUN } from './orbits.js';
export { findSite, SITE_KINDS, dirFromLatLon, latLonDeg } from './sites.js';
export { buildPostcards, SHOWCASE_KINDS } from './postcards.js';
export { romanize, syllableName } from './names.js';
