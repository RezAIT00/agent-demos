# WP-F final report: player / flight / camera / autopilot / warp

**Done** (real stack; `playtest` GREEN: descent 9/9 marks to 100 m, reentry heat 0.92 at 87 km / 5.2 km/s, low, land + takeoff; shots `shots/f_*.png`, `shots/pt_f2/`)
- 6-DOF flight (assist on/off, throttle/boost/brake), modes combat/cruise/atmo/landed/warp/dead, gravity/drag, ground assist, gear, touchdown/crash/takeoff, damage/respawn.
- Seamless descent: cruise cap `0.35*alt` tapering to 3.5 km/s at the entry altitude (>=100 km), no bounce (F-2); plasma shell + embers + `post.fx.heat` from the entry altitude at >=3 km/s.
- Autopilot `goTo/orbit/descendTo/land/takeoff/hover/release`: bit-identical runs; `descendTo` works from any start altitude (F-1); orbit to landed ~45 s.
- Moving planets: ship rides the reference body; 0.000 m drift at `timeScale` 0/1/40.
- Camera per F-3 (2.2 L back, 0.6 L up, FOV 58), cockpit, orbit, cinematic callback; shield hidden unless hit (F-4); warp controller + optional `game.warpRangeLy()` gate; `teleport(...,{cruise:true})` (F-5). CPU 0.26 ms/frame.

**API**: `ship.vel` is relative to the reference body; `player.carry`; docs in `src/player/index.js`.

**Known issues**: a vertical dive onto the ground cannot self-land; landing-site picker cannot see flora.

**REQUESTS**: B2: clear flora ~30 m around a landing (`'landed'` event). A/B/B2: guard `renderer.compileAsync` (`'isReady'` pageerror). scenarios.js: set velocity via `teleport()`, not `ship.vel` (body-relative).

Tests: `node src/player/f_check.mjs`, `f_check2.mjs`, `f_sim.mjs`.
