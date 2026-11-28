# WP-C4 report (11:07) — the ~8.4R luma step during the approach

**Cause found and fixed — it was my cloud deck.** Bisected with a copy of D2's harness (`src/atmo/c_handover.dev.js`, same 160 px planet-crop luma method, plus `no=` / `ndt=` / `cbias=` / `cfix=` knobs):
- The "step" is a family of single-frame luma dips (−20…−40) at the same frames in every variant: 15.7R, 14.2R, 11.4R, 9.7R, 8.0R, 7.1R (the 8.4R one is the 8.0–8.4R dip).
- Disabling depth-test on the **clouds only** removed all of them; ocean only did not; draw calls and triangle counts were identical on dip frames.
- A depth margin of just 200 km toward the camera also removed them. At planetary range, B's terrain LOD swaps move the surface by km relative to the 4.5 km-high cloud deck, so for single frames the deck lost the depth test over large areas.
- **Fix** (`src/atmo/clouds.js`, 1 line): the cloud `gl_FragDepth` carries a range-proportional margin, `min(1.2% of distance, 400 km)`; metres only up close. `uCloudDepthMode = 0` restores the old behaviour.

**Verification.** Max single-frame step between 7.2R and 20R: **34 → 7 luma** (A's auto-exposure on; 5 with exposure frozen). D2's own unchanged harness now reports 7.3 (their last: 16.4). Plot: `shots/c4_handover_luma_before_after.png` (red = before, blue = after). The slow rise 10R → 7R is geometric (the planet disc fills the 160 px crop by ~7.7R), not a step.

**Other switches checked** (all smooth or constant): atmosphere uniforms, ocean ready latch (already on at frame 0), cloud fade (26R → 12R), aurora fade (30R → 14R), orbitHaze, city lights (night only). B's files untouched this time. Logged in `int_changes.md`. No console errors in `game` / `d1_full`.
