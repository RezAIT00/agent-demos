// WP-C entry point: installAtmosphere(engine) registers the atmosphere / ocean / clouds factories + the shared-uniform manager.
//   factories (called by World with optional chaining):  engine.factories.atmosphere(engine, body) / ocean(engine, body) / clouds(engine, body)
//   each returns a system { order, update, sync, pending, dispose } (null when the body has no such part, or is a gas giant)
//   shared uniforms for ATMOS_GLSL / CLOUD_GLSL consumers live in engine.shared (nearest atmospheric body / cloud layer, updated every frame)
//   extras: engine._atmo.sunTint (THREE.Vector3: RGB loss of starlight at the camera; multiply engine.sunLight.color by it for red sunsets on ships)
//           engine.hemiLight is driven by the sky ambient while inside an atmosphere (WP-A's auto mode hands over automatically)
import { AtmosphereSystem, ensureAtmoShared, makeSharedManager } from './sky.js';
import { Ocean } from './ocean.js';
import { CloudLayer } from './clouds.js';
import { getCloudNoise } from './noise3d.js';
export { AtmosphereSystem, Ocean, CloudLayer };
export { ATMOS_GLSL, ATMOS_PRESETS } from '../world/atmosphere.js';
export { CLOUD_GLSL } from './cloudglsl.js';

const solid = (b) => b && b.desc && b.desc.type !== 'gas';

export function installAtmosphere(engine) {
  engine.factories = engine.factories || {};
  ensureAtmoShared(engine);
  if (!engine._atmoManager) engine._atmoManager = engine.addSystem(makeSharedManager(engine));
  engine.factories.atmosphere = (eng, body) => (solid(body) && body.desc.atmosphere ? new AtmosphereSystem(eng, body) : null);
  engine.factories.ocean = (eng, body) => (solid(body) && body.desc.ocean ? new Ocean(eng, body) : null);
  engine.factories.clouds = (eng, body) => (solid(body) && body.desc.clouds ? new CloudLayer(eng, body) : null);
  // build the 64^3 cloud noise volume (~150 ms, deterministic) in idle time instead of during the first planet approach
  if (typeof setTimeout === 'function') setTimeout(() => { try { getCloudNoise(); } catch (e) { /* built lazily later */ } }, 30);
  return engine;
}
