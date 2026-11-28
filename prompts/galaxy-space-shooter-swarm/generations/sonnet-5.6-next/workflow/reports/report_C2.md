# WP-C2 report (10:35) — coast + sky-light quality

**Done.**
1. **Coast pipeline** (`src/atmo/coast.js`): `asc_waterTint` (spectral absorption: turquoise shallows → deep blue by depth, driven by desc.ocean color/deep/clarity) and `asc_shoreFoam` (swash bands + wet-sand residue). Integrated into B's `material.js`/`frag.js` (logged in int_changes.md): terrain tints submerged ground, paints shoreline foam, and gets cloud shadows (`asc_cloudShadow`). The Ocean shell is nearly clear whenever a Planet exists (shared `uWaterP`) and only adds reflection / glint / waves / whitecaps. Before/after: `shots/c2_coast_before_after_crop.png`, `c2_coast_sheet.png`; integrated lagoon: `c2_final_game_b1.png`.
2. **B's request**: orbit nadir haze reduced (`orbitHaze` 0.6; limb glow untouched): `c2_orbit_haze_before_after.png` (420 km / 3000 km).
3. **Sky light**: golden-hour aerosol boost, warm sun-side / cool anti-solar ambient, sun tinted by transmittance, crepuscular rays (cloud-gap-lit haze through an `asc_sunShadow` hook; `desc.atmosphere.shafts` = contrast): `c2_rays_before_after.png`, `c2_warmcool_before_after.png`.

**Perf / health.** Ray pass cost within noise; no console warnings or errors; `game`, `d1_full`, `c_full` build clean.

**Known issues.** Shallow-band width follows B's steep bathymetry; rays are subtle with sparse clouds (need a broken deck near the sun); dusk foregrounds need auto-exposure; no underwater view.

**REQUESTS.** Scenario `low`: sun elevation 7–10° reads far better than 2–3°. WP-A: an occlusion mask would allow true screen-space shafts.
