// WP-G2 public entry:  import { installMissions } from '../missions/index.js';  installMissions(engine);   // creates engine.missions (system order 56)
//   engine.missions.current = [{ text, progress, goal, done, type, reward }]   (WP-H's HUD renders it)
//   scanner: hold 'interact' near an unscanned planet / moon / asteroid belt -> 'discovery' {body, kind} + 'loot' data/credits
//   mining:  aim at a rock and hold 'fire2' -> beam -> ore/crystal pickups (needs engine.combat for pickups + FX; falls back to direct 'loot')
//   objectives: 3 rotating per system; events 'mission:progress', 'mission:complete', 'mission:new'
import { Missions } from './missions.js';
export { Missions } from './missions.js';
export { Scanner } from './scanner.js';
export { Miner } from './mining.js';

/** Idempotent. Install AFTER installCombat (mining uses its pickups / FX) and after the world. Safe if world/player/game/combat/input are absent. */
export function installMissions(engine, opts = {}) {
  if (engine.missions) return engine.missions;
  const m = new Missions(engine, opts);
  engine.missions = m;
  engine.addSystem(m, 56);
  return m;
}
