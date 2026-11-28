// ASCENDANT WP-B2 public entry. installSurface(engine) registers engine.factories.surface(engine, body) -> SurfaceSystem
// (a ready-to-add system { order, update, sync, pending, dispose }) and pre-compiles the surface shaders in the background.
// Cheap to call; safe if other modules are absent.
import { SurfaceSystem } from './surface.js';
import { warmup } from './warm.js';
export { SurfaceSystem, warmup };

export function installSurface(engine, opts) {
  engine.factories = engine.factories || {};
  engine.factories.surface = (eng, body) => new SurfaceSystem(eng || engine, body, opts || {});
  if (!(opts && opts.warmup === false)) { try { warmup(engine, opts || {}); } catch (e) { console.warn('[surface] warm-up skipped:', e && e.message); } }
  return engine;
}
