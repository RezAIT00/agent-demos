# WP-C report (10:18) — atmosphere / ocean / clouds: done, integrated

**Done.** Physically based single-scatter sky (Rayleigh + Mie + ozone, LUT sun transmittance, multi-scatter fill): limb glow, terminator, sunsets, alien tints (presets earth/mars/teal/violet/toxic/amber/ice). D2's star is tinted red at sunsets; daylight washes out stars (`engine.skyInfo.dim`); `engine.hemiLight` is atmosphere-driven; `engine._atmo.sunTint` published. Ocean: analytic sea sphere, GGX glint, fresnel sky reflection, waves, whitecaps, per-pass depth partition + gl_FragDepth, fades in only once terrain has loaded. Clouds: 10-step lit volumetric shell, self-shadow, fly-through fog, aerial perspective.

**API.** `installAtmosphere(engine)` (src/atmo/index.js) registers factories atmosphere/ocean/clouds (null for gas giants / absent parts). `ATMOS_GLSL` signatures unchanged (+ `asc_skyRadiance`, `asc_viewTransmittance`). Optional `CLOUD_GLSL` → `asc_cloudShadow(viewPos)`. Shared uniforms `uAtmo*`/`uCloud*` live in `engine.shared`.

**Your items.** Ocean-over-land: not reproducible. In d1_full at 900 m the pixels are identical with the ocean mesh hidden (the turquoise is B's palette); coasts in c_full/c_planet are correct; readiness latch added. Ocean colours now drive the orbital look (shots/c_ocean_colors_sheet.png). X3595 gone (textureLod everywhere). Descent sheet was stale; 09:59 frames show ocean/terrain. Cost at 1080p ≈ +1–2.5 ms (GPU shared, noisy).

**Known issues.** No underwater view; no shore-depth tint; cloud shadows only on my ocean; dusk needs auto-exposure; first cloud layer ≈150 ms (pre-warmed), atmosphere ≈50 ms.

**REQUESTS.** B: prepend `CLOUD_GLSL`, multiply sun by `asc_cloudShadow(vViewPos)`. A: multiply `sunLight.color` by `engine._atmo.sunTint`.

Shots: shots/c_hero_*.png, c_sweep_sheet.png, c_descent_sheet.png, c_cloud_flythrough_sheet.png.
