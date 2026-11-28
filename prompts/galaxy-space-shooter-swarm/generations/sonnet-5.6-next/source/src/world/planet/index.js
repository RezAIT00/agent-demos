// ASCENDANT WP-B public entry. installPlanets(engine) registers engine.factories.planet(engine, body) -> Planet (a ready-to-add system).
import { Planet } from './planet.js';
export { Planet };
export { SkyIslands } from './skyislands.js';
export { createTerrainFn, BIOMES, BIOME } from './terrain-fn.js';

export function installPlanets(engine) {
  engine.factories = engine.factories || {};
  engine.factories.planet = (eng, body) => new Planet(eng || engine, body);
  return engine;
}
