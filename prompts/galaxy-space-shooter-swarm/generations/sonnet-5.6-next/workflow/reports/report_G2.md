# WP-G2 Missions — DONE (src/missions/*, 376 lines)

`installMissions(engine)` → `engine.missions` (order 56, optional-chained against world/player/game/combat/input). **Needs wiring in main.js/modules.js** (not my files): `['missions',['installMissions'],null,'Charting objectives']` after combat. Verified in the real game via dev entries `g2_real` / `g_real` (H's HUD slot already renders `engine.missions.current`).

- **Scanner**: hold `interact` (F) within 20 radii of an unscanned planet/moon, or inside an asteroid belt → 3 s ring (DOM) → `discovery {body,kind}` + `loot` data/credits (danger-scaled). Persists scanned ids in real play only.
- **Mining**: aim at a D2 rock (`belt.nearby`) + hold `fire2` → beam, hot-spot, fracture (dust/debris/sparks), ore + crystal pickups via new `combat.spawnPickup` (magnet, `loot`). Fractured rock hidden by zeroing `belt.rad[]` after belt update. No missiles while aiming at a rock (`missions.suppressSecondary`).
- **Objectives**: 3 rotating per system (kill/scan/mine/land/collect), seeded by system seed + rotation, goals and rewards scale with `danger` (17 ore → 539 CR at 0.9 vs 9 → 136 CR at 0.1). Events `mission:progress|complete|new`; rewards paid as `loot {source:'mission'}`.

Shots: `shots/g2_scan_*.png`, `g2_mine_*.png`, `g2_obj_*.png`, `g_hero_real_hud.png`.

**REQUESTS** INT: wire installMissions. D2: expose `belt.hide(id)`/`belt.mined` (I zero `belt.rad[]`). H: nothing. **Observed (not mine):** intermittent `TypeError …reading 'isReady'` (three `checkMaterialsReady`) in `scenario=orbit` with no enemies: a material disposed during `compileAsync`.
