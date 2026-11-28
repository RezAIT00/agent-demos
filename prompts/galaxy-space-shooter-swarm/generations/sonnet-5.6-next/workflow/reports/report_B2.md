# WP-B2 Surface life - final report (10:19)

**Done.** `src/world/surface/*`: `installSurface(engine, opts?)` -> `engine.factories.surface(engine, body)` -> `SurfaceSystem {order 62, update, sync, pending, dispose, setDensity}` (API as §4; opts: density, workers, shadows, particles, warmup, atmos). Verified through D1's World (f_world) and `playtest --quick`: GREEN.
- Deterministic cube-sphere hashed cells, 3 rings (48 / 270 / 1300 m), tile cache, tiles generated in 2 Web Workers (`tilegen.js` + terrain-fn, main-thread fallback), nearest-first, `pending()` gated; instance buffers interleaved, camera-relative anchor.
- 9 kits / 18 procedural species (conifer/broadleaf variants + emergent giants, palms, cacti, hoodoos, ice/crystal clusters with iridescence + glitter, fungi, glow stalks, alien trees, basalt, vents, dead trees...). Biome-id gating, forest-scale colour patches, per-instance hue/tone, vertex AO, wind sway, translucency, sun-directional ground shadows, glow halos, pollen/fireflies, snow, embers, spores, ground mist.
- Shaders pre-compiled at install (`warm.js`); per-depth-pass vertex culling; R0/R1 on near-only layer 4 (set on `engine.passes[2]`).
- **Perf** (surface only): +26..59 draws, 0.8-1.2M tris, CPU 0.03 ms idle / <=0.4 ms at 600 m/s, GPU ~1-2 ms. Playtest low 12.5 ms (was 17.2; 210 draws / 1.9M tris total), land 10.6 ms. Quality: ultra 1.0 / high 0.75 / medium 0.5.
- Shots: `shots/b2_hero_<type>.png`, `shots/b2_sheet.png` (ultra density).

**Known issues.** Canopies still faceted below ~60 m (budget trade-off). Playtest `bench` marks `low` SLOW (12.5 ms) - mostly terrain/atmosphere. First render spike is others' shaders. Lava ground is blown out under amber atmosphere (B/C).

**REQUESTS.** B: `biome()` should also return `h` (saves one sample per cell). INT: keep `installSurface` after `installAtmosphere`.
