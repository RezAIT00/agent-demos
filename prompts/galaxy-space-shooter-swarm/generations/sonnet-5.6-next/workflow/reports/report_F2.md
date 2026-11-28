# WP-F2 report: cinematic flight tools

**Done** (`src/player/path.js`, `cinecam.js`, `autopilot.js`, `camera.js`; full API in the header of `src/player/index.js`; shots `shots/f2_*.png`)
- `autopilot.followLine(body, line | waypoints, {agl 30-300, speed, bank, scurve, aglVariation, duration, then, end})`: terrain-following with look-ahead. The commanded height is a slope-limited envelope over ground sampled ahead (Planet.heightAt, sea-clamped), so it climbs early and smoothly over ridges. Tested over 1.6 km ridges at 30 m AGL / 250 m/s: never below the request. S-curves bank ~22 deg, turns ~18 deg; bit-identical runs; ~0.03 ms/frame. `flyAlong(points3D, {body, speed, minAgl, ...})` for free 3D splines.
- Cinematic landing via `autopilot.land`: 6.5 deg glide path, gear down by ~100 m, flare with nose-up, hover-settle at 4.5 m, 1 m/s touchdown, `'landed'`; `ship.thrust` (0..1) for B2 thruster dust. Checked from 40-120 m AGL at 0.6-1.5 km; the integrator's `land` scenario call still lands (559 of 900 frames).
- `cinecam.js`: orbitShip, trackSide, lowAngleFlyby, heli, tailCam, noseCam, lookAtBody, pullBackReveal, `blend(a,b,s)`; `camera.shot(name,opts)`, `camera.blendTo(name,s,opts)`; fov animation, deterministic handheld, ground clamp.
- Chaining: `followLine(..., {duration:40, end:'continue', then: ap => ap.land(...)})`.

**Tests**: `node src/player/f_check3.mjs` (terrain following), `f_check4.mjs` (landing); dev scene `f_cine`. The integrator's `playtest` stays GREEN (descent 9/9, reentry heat 0.92, low, land + takeoff).

**Notes**: `lowAngleFlyby` anchors once at shot start (set `ahead`/`side`). `f_cine` leaves out B2's surface module while its landmarks were mid-edit (build error in `surface/warm.js`: missing `smokeFS`).

**REQUESTS**: B2 clear flora around the landing point; D1 `findSite` lines map directly to `followLine` waypoints.
