**WP-A report - FINAL (10:23)**

**Earlier deliverables unchanged** (HDR stack on by default, AgX-Punchy, FXAA, bloom, auto-exposure, input/pool/perf, `installCore`; post ~0.5-0.9 ms GPU in-game).

**New since 09:59**
* **Tone/flare:** hue-stable highlights verified with D2's REAL star shader (M/G/A/O, r 0.25-18 deg): no green. The green disc was my old ghost (fixed 09:49); added a hue-locked path to white above exposed 12. Ghost rings and streak tail now scale with the star's apparent size (`engine.skyInfo`); a star flooding the frame lowers exposure (disk detail appears).
* **`a_full.dev.js`**: real modules + E's ship, scenarios orbit/low/noon/night/approach/reentry/warp/space (`shots/a_full_*`). Tuned contrast 0.19 / sat 1.09, warp+heat trims; dusk now adapts harder (gamma 0.72, readable at sun -2..-6 deg); `engine._atmo.sunTint` applied to `sunLight`; ship sun-shadows via `engine.shadowFocus` or `player.model` (2048, +-1.15R; renders clean, subtle).
* **Perf lead** (`_orchestration/perf_findings.md`): real-time "50 fps" is the harness floor (trivial scene p50 19.0 ms; game 18.4; CPU 70-80% idle; GPU 2-3.5 ms/frame). Real garbage: array-valued uniforms (D2 `uStorm`, E `uJet/uHit*`), `terrain-fn.js` boxed doubles on the main thread (49% at ground), HUD `rgba()`, `fx.js endFrame`. Added `engine.prewarm(scene)`, `engine.governor` (standby if the game's own exists), per-pass GPU timers on F3.

**REQUESTS:** owners apply the 6 patches in perf_findings.md; I: call `await engine.prewarm()` after loading; B: drop `post.enabled=false`; F: `pipeline.snap()` after teleport; H: `input.enabled=false` in menus.
