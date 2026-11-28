// WP-E public API (contract 4.5):
//   buildPlayerShip({ tier:1..5, seed, livery? }) -> ShipModel
//   buildEnemyShip(kind:'drone'|'fighter'|'gunship'|'cruiser', seed) -> ShipModel
//   makeShipEnvironment(renderer) -> PMREM texture (assign to scene.environment; ship materials also pick it up automatically)
import { buildPlayerKit, TIER_INFO } from './player.js';
import { buildEnemyKit } from './enemies.js';
import { ShipModel } from './model.js';
import { makeShipEnvironment, getShipEnvironment } from './env.js';
import { getHullTextures, setHullTextureSize } from './textures.js';

export { makeShipEnvironment, getShipEnvironment, TIER_INFO };

const KITS = new Map();

export function buildPlayerShip({ tier = 1, seed = 1, livery } = {}) {
  tier = Math.max(1, Math.min(5, Math.round(tier)));
  const key = `p:${tier}:${seed}:${livery ? JSON.stringify(livery) : ''}`;
  let kit = KITS.get(key);
  if (!kit) { kit = buildPlayerKit(tier, seed, livery || {}); KITS.set(key, kit); }
  return new ShipModel(kit, key, {});
}

export function buildEnemyShip(kind = 'fighter', seed = 1) {
  const variant = Math.abs(seed | 0) % 4; // 4 variants per kind share geometry
  const key = `e:${kind}:${variant}`;
  let kit = KITS.get(key);
  if (!kit) { kit = buildEnemyKit(kind, variant); KITS.set(key, kit); }
  return new ShipModel(kit, key, { hostile: true, hullColor: kit.hullColor, metalColor: kit.metalColor, emissiveIntensity: 14, clearcoat: 0.55, glassTint: 0x3a0a08 });
}

/** Optional: bake the shared hull textures now (e.g. behind a loading screen) instead of on the first ship build. */
export function warmShipAssets() { getHullTextures(); }
/** Optional: { textureSize: 1024 | 2048 } - call before the first build. */
export function configureShips({ textureSize } = {}) { if (textureSize) setHullTextureSize(textureSize); }

/** Free cached CPU-side kits (rarely needed). */
export function clearShipCaches() { KITS.clear(); }
