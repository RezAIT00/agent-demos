# WP-E report - ship models (10:15)

**Done.** `src/ship/*`: 5 procedural player tiers, 4 enemies, hull-hugging hex shield, HDR plasma/RCS, animated gear, damage, nav lights, PMREM env. Dev scenes `e_ship`, `e_lineup`. Shots: `shots/e_hero_t1..t5`, `e_rear_chase_*`, `e_afterburner`, `e_shield_hit*`, `e_gear_down`, `e_cockpit_closeup`, `e_underbelly`, `e_enemy_*`, `e_lineup_*`.

**Design (per art direction).** T1/T2 sleek. T3 prong-pincer nose, scythe wings, canted blades. T4 hammerhead lifting body, glass reactor spine. T5 manta flagship: asymmetric floating lances + energy tethers, ring segments, magenta core, gold trim. No cannons/pitot/vertical fins from T3. Glowing conduits on every hull; rear deck has heat vents, engine bay, HDR plasma. Enemies: drone 8 m, fighter 16, gunship 40, cruiser 260 (8 guns).

**API** = contract 4.5. Extras: `setManeuver()`, `setCockpitView()`, `warmShipAssets()`, `configureShips({textureSize})`. `engines[].dir` = exhaust (+Z). **Shield:** never drawn unless hit; `hitShield(dirLocal)` ripples the inflated hull shell at the nearest hull point for 0.6 s; `setShield(0)` ignores hits; default 1. `chaseOffset` = (0, 0.5L, 2L). `update()` self-creates the env map, follows `engine.sunDirUniv`.

**Perf.** Player 35k (T1) to 59k tris (T5), 8-12 draws in flight (+shell on hit, +3 gear). Enemies 1.4-7k tris, 4 draws. Worst case ≤4.2 ms/frame; first build ≈350 ms. Zero console errors.

**Known issues.** Cockpit/pilot are stylised capsule shapes. Plumes are long at full boost: keep the chase camera ≥1.2L behind.

**REQUESTS.** WP-A: sun shadows following the player (meshes already cast/receive; ortho ±1.15×radius, 2048, bias −0.0004, normalBias 0.03, shadow map once per frame). Integrator: `warmShipAssets()` on the loading screen.

## Addendum (in-situ pass, 10:33)
**Perf patch (WP-A finding):** no array-valued uniforms left in ship shaders — plasma uses six persistent `Vector4` (`uJ0..5`, `jetK()` in GLSL), shield uses six `Vector4` hits + a `Vector4`/`Vector2` for strengths; `update()` uses indexed loops and preallocated buffers (no destructuring/for-of/temp arrays). Verified: dev shots (shield hit, boost plume, RCS) are **pixel-identical** before/after (mean diff 0).
**In-situ polish** (shots `shots/e_insitu_*.png`; driver `_orchestration/_insitu.mjs` + `_views3.json`): livery zones (pearl hue jitter, indigo/teal/bronze bands, painted nacelle/wing stripes), clear-coat 0.85 / roughness 0.07, bare-metal edge wear + chips, rim light 0.85, planet-bounce fill from the nearest body, brighter HDR accents and thinner ring energy bands, 3-layer plume (halo / mid / white-hot core, shock diamonds), **T4/T5 stabilisers fold back at rest and unfold on boost**, rounded cockpit with pilot, visor, consoles, hologram arcs.
**Budget:** T5 59k tris, 12 draws in flight (+3 gear, +1 shield shell); T1 35k / 11.

## Addendum WP-E3 (enemies in situ, 10:47)
Shots: `shots/e_enemy_insitu_{swarm,fighters,gunship,cruiser,cruiser_close,damage,dying_cruiser}.png` (real game, frozen fleet, nebula background; driver `_orchestration/_enemy_insitu.mjs` + `_enemy_views2.json`), plus refreshed dev shots `e_enemy_*`, `e_enemy_cruiser_dying`, `e_lineup_enemies`.
**Readability:** steady HDR glows (drone eye + blade-tip lamps, cannon muzzles, cockpit, bridge, bow-prong lamps), bigger red strobes, brighter strips/plumes (x2.7 / x1.9), hostile rim 1.0, glossier hull, dorsal accent lines. **Cruiser (13.9k tris):** ~700 windows, antenna forest with blinking tips, 8 turrets with muzzle glow, hangar panels, hull blink lights, radiator/sponson blades, bow prongs. Others: drone 1.7k, fighter 4.8k, gunship 6.6k; 4 draws each.
**Damage hooks (no new draws):** `setDamage(d)` = scorch + glowing cracks (size-relative) >0.3, sparks >0.25, venting jets >0.3, hull flash on every increase. **`model.setDying(t)` (0..1, call each frame before the blast):** lights/engines flicker out, cracks white-hot, all vents and sparks fire. `setDamage(0)` also clears dying (pool reuse). Player ship has vents/sparks too.
