# WP-B3 report (sky islands) - done

**Done**: [skyislands.js](D:/Ascendant/src/world/planet/skyislands.js), hooked into `Planet` (auto-on for jungle | terran life>0.5 | crystal life>0.2).
- Hashed lattice cells: ~40 islands in view (110-500 m wide, 150-900 m above ground, only over lush biomes). 5 procedural templates: rock teardrop with glowing veins, hanging roots with glowing tips, crystal spikes, lush top with faceted glowing trees and crystals.
- Waterfall ribbons fall into mist. Deterministic bob/rotation. Dusk bioluminescence boost. Dithered distance fade. Sun and aerial perspective via ATMOS_GLSL.
- Dev scene `b_islands` (golden-hour defaults; type/alt/sunEl/sunAz/qual params). Shots: `shots/b_isl_sheet.png`, `b_isl_h*.png`.

**API**: `planet.skyIslands.list(posUniv, radius)` -> `[{id, centerUniv, radius, altitude, ground, hasFall, glow, size}]` (deterministic, ignores bobbing); `.setQuality` (24/40/48 islands), `.enabled`, `.stats`. Switches: `engine.forceSkyIslands = true`, `?islands=0`.

**Perf** (1080p): CPU ~0.17 ms, about +12 draws, +0.4M tris. In-game `low` A/B: ~+0.3 ms frame, ~+0.6 ms CPU. Cell evaluation budgeted (14/frame), shaders pre-warmed async: no hitch. Churn: 0 leaks.

**Status**: `build game` green. Quick playtest: `low` FAILS identically with islands off (flight probe speed 0->602, alt 49-143 m): another WP, probably F.

**Known issues / REQUESTS**
- No collision: F can use `list()` for sphere checks.
- No cast shadows on the ground.
- Trees are low-poly; B2 kits not reused.
- Film: best at sunEl 4-12, sun low behind the camera or its disk in frame.
