# WP-INT change log: edits OUTSIDE my own files (allowed after 10:35, machine clock)
(none) - every workaround lives in files I own (src/main.js, src/boot/*, tools/playtest.mjs, README.md, _orchestration/int_*):
- three.js `renderer.compileAsync` 'isReady' race -> null-safe replacement installed by src/boot/fault.js (no edit to B / B2 / C / A prewarm code)
- H's boot-time save / relock issues -> worked around in main.js, then fixed by H itself
- F's body-relative `ship.vel` -> scenarios / title / warm-up tour only pass velocity through `player.teleport(pos, quat, universeVel, {cruise})`
- D1b station phase (frozen world leaves the home station on the night side) -> the `station` scenario scans `station.desc.orbit.M0` + `World._kin()` at runtime (no file edits)

11:06 WP-C4 (handover luma flicker at ~8-16R): src/atmo/clouds.js - cloud gl_FragDepth now carries a range-proportional margin (min(1.2% of distance, 400 km); uCloudDepthMode=0 restores legacy) - at planetary range terrain LOD swaps moved the surface by km relative to the 4.5 km cloud deck, so the deck failed the depth test for single frames (luma dips -20..-40 at 11.4R/9.7R/8R/7.1R). New dev harness src/atmo/c_handover.dev.js (D2 method + no=/ndt=/cbias=/cfix= bisect knobs). No B files touched.
