# WP-B2b Landing + Wonder - FINAL (10:57)

**Done** (`src/world/surface/*`; API unchanged: `installSurface(engine)`, keep it after `installAtmosphere`).
- **Landing:** `landed` clears flora within 32 m (smooth shrink; regrows on `takeoff`). Touchdown/takeoff bursts (shock ring, grit flecks, settling cloud). **Thruster ground-effect dust** below ~45 m with thrust/hover: radial cloud from the ground under `engine.player.ship`, per-biome palette (sand, snow, soil, ash, spray, toxic, crystal), sun forward-scatter, exhaust light pool on the ground. 1500 stateless GPU particles, CPU ~0.05 ms.
- **Landmarks** (~1 per 21-37 km2, visible to ~10 km, flora cleared, long sun-cast shadows): monolith array with HDR runes, beacon ring + 760 m light beam, crashed wreck with smoke/embers, rock arch, ruins, giant needles. `surface.nearestLandmark(posUniv, type?)` returns `{type, local, univ, dist}` for showcase/autopilot scripting.
- **Hero near ring:** within ~72 m, trees, rocks, crystals, palms, cacti, fungi, spires, glow stalks switch to lod-3 meshes (smooth boughs/canopies/boulders). Mid/far rings trimmed (240 m / 1.2 km).
- Warm-up: synchronous `renderer.compile` per timer tick, no `compileAsync` (no `isReady` pageerror).

**Perf** (playtest --bench, 1080p, clean run): low 10.0 ms / p99 13.8 / 250 draws / 1.68M tris; land 8.9 ms; all states OK, bench GREEN. Surface CPU 0.07 ms idle, 0.23 ms at 300 m/s. One-time geometry builds cost 2-12 ms per frame for ~20 frames during descent.

**Shots:** `shots/b2_lm_sheet.png`, `b2_lmx_sheet.png`, `b2_all_sheet.png`, `b2_dust_final_sheet.png`, `b2_nf_sheet.png`, `pt_b2d/land.png`.

**Dev:** `b2_surface.dev.js` params `ship=1&thr=&landed=1`, `lm=<type|any>&lmd=<m>`.

**Known:** dust is a soft haze (no soft-particle depth fade); landmark shadows are single ellipses. **REQUESTS:** none.

## Tree visual pass (11:17)
Crown-bent normals (spherical / cylindrical) kill the facets at every lod; noise-dissolved needle/leaf crown edges (fade out with distance), crown AO (dark underside, bright top), bark stripes + root darkening, per-instance width/height/lean/value variation; broken-top conifers, dead trees, fallen logs, moss rocks, taller broadleaf crowns, calmer autumn hue. No placement logic touched (a few tiny-weight variety rules appended to terran R1/R2). Shots: `shots/b2_pass2_*.png` (cmp1/cmp3/cmp4, f_sheet, j_sheet, int_low, int_land). Switch off with `installSurface(engine, {pass2:false})` (dev `pass2=0`).
