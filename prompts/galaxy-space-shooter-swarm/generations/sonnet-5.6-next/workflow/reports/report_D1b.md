# WP-D1b report + hand-over

**D1b done** (additive; `node src/world/d1_selftest.mjs` ALL OK; scene `d1_cine`).
1. `world.postcards` / `pickShowcase(kind)` / `enterShowcase(kind)` (frames planet+moon for ringed, binary-feel): all 10 kinds from a 320-system scored search (~40 ms).
2. `setSunElevation`, `setTimeOfDay`, `sunElevationAt`: exact (6.00°, 12.00° verified); frozen at timeScale 0.
3. `findSite(body,{kind,seed,flightKm})` (9 kinds, ~60 ms, flight line 20–60 km) + `sitePose` for `player.teleport`.
4. Stations: `SystemDesc.stations` (38%; home "Elysia Gate"), `world.stations` (Body kind `station`, not in `world.bodies`), `nearestStation`, `factories.station` or lit fallback, `body:approach` <20 km.

**Hand-over (B's request):** planet/atmosphere/ocean/clouds now created at 80R (2.9 s lead at the 0.35×altitude cruise cap); the farbody is held opaque (`setFade(1)`) until the planet is idle ≥3 frames, then D2's own fade. Verified by a real-time cruise descent from 100 Mm: `shots/d1_handover_00…13_*.png` (+ `_sheet.png`), no hole or flash. Also fixed a full-screen flash on every mid-step part creation (`engine.step` snapshots its system list; World now syncs fresh parts).

**REQUESTS:** D2 — when the farbody turns invisible (α<0.003, ≈0.88×fadeEnd) the planet steps brighter with glow for one frame (mean 0.7 / max 62 luma; `shots/d1_pop138_sheet.png`): scale every term by α. A — sync systems added mid-step. B/C — `compileAsync` races dispose. F — use `nearestStation`.

World cost ≈0.01 ms/frame.
