# src/combat (WP-G)

`installCombat(engine, opts?)` → `engine.combat`, system order 30 (update: AI/projectiles/collisions/loot/director; sync: models + one HDR sprite draw + one debris draw).
opts: `seed`, `director` (default true), `pollInput` (default true: reads `engine.input` fire1 / fire2 / target), `enemyBubble` (faint permanent shield bubble, default false), `buildEnemyShip` (override E's builder).

## Contract (CONTRACT.md §4.7)
`entities:Set<Entity>` · `spawnWave({center,count,kinds,difficulty})` · `fire(owner|'player'|engine.player, 'primary'|'secondary')` · `damage(entity,amount,{source,point,dir})` ·
`nearestHostile(pos,maxDist)` · `fx.{explosion(pos,radiusM,color?), sparks(pos,dir,n), muzzle(pos,dir), shieldHit(entity,dir)}` · `setLoadout(ids)` · `clear()`

## Extras
`target`, `lock`, `ammo.{missiles,missilesMax}`, `projectileSpeed` (HUD lead marker), `loadout`, `kills`, `enemyCount`, `assist` (gimbal strength 0..1), `spawnEnemy(kind,pos,difficulty,vel)`, `spawnPickup(pos,vel,kind,amount)`, `pickTarget(pos,dir,cone,maxDist)`, `cycleTarget()`, `spriteHooks[]` (extra immediate sprites), `stats.{shots,hits,collected,dmgTaken}`.
Kinds: `drone | fighter | gunship | cruiser` (`KINDS`). Weapons: primary `plasma | pulse | lance`, secondary `missile | swarm` (`WEAPONS`). Player guns are **gimballed**: any hostile within ~30° (fading out by ~37°) is lead-aimed automatically; missiles seek inside ~35°.

## Demo pilot (showcase)
`engine.combat.demoPilot.enable({ seed, standoff=420, boost, fire2, autoSpawn=true, difficulty=0.4, waveCount=6, protect=true, energy=true })` / `.disable()` / `.status()`.
Flies the player by injecting `engine.input` each frame (pitch/yaw/rollL/rollR/thrustFwd/boost/brake/strafe/up/down/fire1/fire2): picks the best hostile (kind-weighted, seeded jitter), lead pursuit with bank-and-pull turns, ~420 m standoff, jinks when lined up on, break-offs, missile salvos, planet/star avoidance, seeded wave respawn. Deterministic (Rng(seed) + dt). `protect` keeps hull ≥ 40% / shield recovering so the demo never dies.

## Events emitted
`enemy:spawned {entity}` · `enemy:destroyed {entity, loot:[{kind,amount}], source}` · `loot {kind,amount}` (on pickup) · `weapon:fire {owner:'player'|Entity, group:'primary'|'secondary', pos}` · `combat:hit {entity,amount,shield,kill}` · `combat:wave {count,kinds,difficulty,center}` · `combat:beam {entity}` · `combat:loadout`.
Listens: `warp:start`, `landed` (→ `clear()`), `player:destroyed` (→ death blast).
Calls (all optional): `player.damage(amount, dirLocal)`, `player.camera.shake(a)`, `engine.game.mods()` (damage, fireRate, magnet), `engine.audio.play(name,{pos,gain})` for `laser, laser_enemy, missile, shield_down, alarm, explosion`.

## Wave director
Spawns danger-scaled waves (`world.system.desc.danger`) only when `player.ship.mode==='combat'` AND (no `window.__game` OR `__game.state==='play'` and not automation). `combat.director.force=true` overrides (demos/dev), `.enabled=false` disables, `.dangerOverride` fixes the danger.
Enemy models are pooled per kind (never disposed on death: avoids three.js `compileAsync` racing a disposed material).

## Dev scenes
`node build.mjs g_arena g_dogfight g_real` then e.g. `node tools/shot.mjs dev/g_arena --q "shot=hero&frames=60&freeze=1&kill=50&cam=chase" --out shots/g_x.png`
(`shot=duel|boom|cap|swarm|missile|horde|hero`, `ships=fallback`, `prof=1`, `n=60`). `g_dogfight`: scripted ace pilot vs a wave (`kinds= count= diff= cam= dir=1 danger=`).
`g_real`: the real game + demo pilot + missions: `--q "autostart=1&seed=7&scenario=combat&hud=1&dseed=3&mframes=760"`.

## Tuning knobs (WP-G3 balance pass) - `engine.combat.tune`
`{ credit: 2.25, creditDanger: 1.8, resource: 1, resourceDanger: 1, hp: 1, damage: 1.15 }` (also `installCombat(engine, {tune})`). Kill credits = base x `credit` x (1 + `creditDanger` x system danger); resource drop chance x `resource` x (1 + `resourceDanger` x danger); `hp`/`damage` scale enemies. Mission knobs: `engine.missions.tune = { reward: 2.25, scan: 1.5, mine: 1 }`.
Sweep without rebuilding: `node tools/soak.mjs --mode balance --sim-minutes 4 --tune '{"combat":{"credit":2},"missions":{"reward":2}}'`. Results + rationale: `_orchestration/g3_findings.md`.

## Demo pilot additions
`enable({ autoSpawn:true })` now spawns a visible fight immediately (3-6 drones/fighters at 800-1200 m + a gunship at 1300-1600 m); `cruiser:true` adds the 260 m ship 4.5-6.5 km out; `demoPilot.spawnWave(first)` can be called any time; with the sky clear the pilot sweeps up pickups. The director/film code may also call `combat.spawnWave({center,count,kinds:['cruiser'],difficulty})` directly.

## Death throes
Every kill is `dead` immediately (loot, events), but the model lives on: drone 0.28 s, fighter 0.45 s, gunship 1.2 s, cruiser 3.4 s, calling `model.setDying(t)` (WP-E) each frame, then the blast. Pooled models are reset with `setDamage(0)`.
