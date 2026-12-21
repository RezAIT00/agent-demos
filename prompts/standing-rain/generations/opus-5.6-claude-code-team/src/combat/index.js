import { makePlayer } from './player.js';
import { makeWeapons } from './weapons.js';
import { makeEnemies } from './enemies.js';
export async function create(ctx) {
  const player = makePlayer(ctx); ctx.player = player;
  const enemies = makeEnemies(ctx, player); ctx.enemies = enemies;
  const weapons = makeWeapons(ctx, player); ctx.weapons = weapons;
  return { player, weapons, enemies };
}
