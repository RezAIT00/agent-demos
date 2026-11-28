// WP-G public entry point.
//   import { installCombat } from '../combat/index.js';   installCombat(engine);   // creates engine.combat (system order 30)
// Optional: installCombat(engine, { buildEnemyShip, seed, director:true|false, pollInput:true|false })  - pass WP-E's buildEnemyShip to use real enemy models.
import { Combat } from './combat.js';
import { setEnemyBuilder } from './ships.js';

export { Combat, Entity, KINDS, WEAPONS } from './combat.js';
export { FX, T } from './fx.js';
export { makeEnemyModel, setEnemyBuilder, buildFallbackPlayer } from './ships.js';

/** Idempotent. Cheap. Safe when engine.player / engine.world / engine.game / engine.input are absent. */
export function installCombat(engine, opts = {}) {
  if (engine.combat) return engine.combat;
  if (opts.buildEnemyShip) setEnemyBuilder(opts.buildEnemyShip);
  const combat = new Combat(engine, opts);
  engine.combat = combat;
  engine.addSystem(combat, 30);
  return combat;
}
