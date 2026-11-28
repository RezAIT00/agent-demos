# WP-B report (10:22) - material.js AND frag.js are FREE for WP-C now; I won't edit them again.

**Done**
- terrain-fn.js (pure JS, API stable) + cube-sphere quadtree LOD: 65x65 chunks + skirts, 4 deterministic workers, parent kept until its 4 children are ready, horizon/frustum culling. Streaming descent 3e7 m -> 3 m: 0 holes; R 8e5-4e6 OK; dispose churn (incl. mid-compile): 0 leaks/errors; identical PNG hashes across sessions.
- 9 archetypes, 22 stable biome ids, polar/frozen-sea caps, arid belts, band-limited `aux` accents (lava fissures, crystal spires/veins, ice cracks): no aliasing at any range.
- Shader body is `frag.js` (assembled by `material.js`): biomes, slope rock, snowline, micro-detail + crevices, smooth seabed under C's Ocean (own water only when `desc.ocean` is absent).
- Dev scenes: b_planet, **b_full** (atmo+ocean+clouds+star/sky+HDR), b_descent, b_churn. Shots: `shots/b_hero_sheet.png`, `b_full_sheet.png`.

**API extras**: `biome()` now also returns `h`; `createTerrainFn().sample(x,y,z,lamMin,out)`, `seaLevel/amplitude/minHeight/maxHeight`; `Planet.setQuality`; `pending()` includes shader compile.

**Perf** (1080p, full stack): ground ~145 draws, ~1.0-1.2M tris, LOD update 0.1 ms. Playtest `low` 8.5 ms (was 17.2), 210 draws. Terrain program compiles async (~1 s); chunks wait, no mid-flight stall; material disposal deferred until compileAsync settles. `build game` + `playtest --quick` GREEN, 0 errors.

**Known issues**: compile ~1 s (specialise per type later); lava-sea plates blocky mid-range; conservative horizon cull; far relief exaggerated on purpose.

**REQUESTS**: C - nadir in-scatter from orbit is too milky, washing land colours. D1/Integrator - create planets >= 2 s before visible; keep D2's farbody until `planet.pending() == 0`.
