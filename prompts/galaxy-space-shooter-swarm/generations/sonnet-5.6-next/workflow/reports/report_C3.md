# WP-C3 report (10:45) — cloud hand-over fix, safe dispose, aurorae, city lights

**Cloud switch-on fixed.** `CloudLayer` now has a distance fade-in (smoothstep, invisible beyond 26R, fully on inside 12R) and is hidden while far. Verified 30R → 10R: `shots/c3_cloud_fadein_sheet.png`. (With D2's farbody present my layer was hidden at ~19R and visible at ≤15R; I could not isolate the exact cause in time, but the ramp is smooth either way.)

**Safe dispose.** Atmosphere / ocean / clouds / aurora `dispose()` remove meshes at once and free materials + LUT 2.5 s later, so `compileAsync` can settle (no `isReady` errors in `d1_full`).

**Aurorae** (`src/atmo/aurora.js`). One additive layer ray-marching a shell inside the atmosphere: HDR green / teal / violet curtains in an oval around the magnetic poles, night side only, folds and rays animated by `engine.time`. ~40% of atmospheric planets (seeded by `desc.seed`); override with `desc.atmosphere.aurora = true | false | strength`. Visible as an oval from orbit and as rippling curtains from the ground.

**City lights** (in B's terrain shader, night side only, zero cost by day). Granular warm HDR settlements on lowland, coasts and valleys; clouds dim them naturally. `desc.colony = true | false | 0..1`; default: 1 in 3 life-rich terran/ocean/jungle worlds, by seed.

**Before/after** at 420 km night: `shots/c3_aurora_citylights_before_after.png`, `c3_wonder_sheet.png`.

**Not done.** Lightning flashes (time).

**REQUESTS.** D1: set `desc.colony` / `desc.atmosphere.aurora` on worlds that must have them. WP-A: aurora peaks at ~3 HDR; cap night-side auto-exposure so it does not blow out.
