# WP-G Combat/FX — DONE (src/combat/*)

**API** `installCombat(engine, {seed, director, pollInput, enemyBubble, buildEnemyShip})` → `engine.combat` (order 30). All of §4.7 as specified. Extras: `target/lock/ammo/projectileSpeed/kills/assist`, `spawnEnemy`, `spawnPickup`, `spriteHooks`, `demoPilot`; events `enemy:spawned`, `enemy:destroyed{entity,loot[]}`, `loot{kind,amount}`, `weapon:fire{owner,group,pos}`, `combat:hit|wave|beam`. Combat polls `engine.input` (fire1/fire2/target) and calls `player.damage(amount,dirLocal)`; audio hooks `laser, laser_enemy, missile, shield_down, alarm, explosion`.

**Built** drone swarms, lead-targeting/dodging fighters, strafing gunships, cruisers (8 turrets, telegraphed beam, hangar, death throes); plasma/pulse/lance + seeker/swarm missiles; swept-capsule hits via spatial hash; loot + magnet; danger-scaled director (play state only; `director.force` for demos); player-death blast. FX: one instanced HDR sprite draw + one debris draw, tuned under A's flare threshold. E's models used (size-fitted, LOD, **pooled**: never disposed on death).

**Integrator issue fixed** (fire-only, stationary ship never aimed): player guns are now gimballed (lead-aim within ±30°), wider lock, fatter bolts. Fire-only 360 frames: 1 kill, lock set.

**Demo pilot** `engine.combat.demoPilot.enable({seed, standoff, boost, fire2, autoSpawn, difficulty, protect})` injects `engine.input` each frame (lead pursuit, bank-and-pull, jinks, break-offs, missiles, planet avoidance, seeded waves). Real game: wave of 6 cleared in ~28 s, 76% accuracy, 0 deaths, two runs identical.

**Perf** 59 enemies + 130 bolts: 0.5 ms CPU.

**Known** no enemy/planet collision. **REQUESTS** E: class-sized enemy models (drone 8 m … cruiser 260 m).
