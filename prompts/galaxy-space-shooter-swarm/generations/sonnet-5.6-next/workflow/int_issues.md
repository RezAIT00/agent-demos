# WP-INT issues log (API mismatches / bugs per WP). Newest at the bottom of each section. Until 10:35 I do not edit other WPs' files.

## WP-H (game/ui/audio)
- **H-1 boot-time save clobbers/creates a save** (`src/game/index.js` installGame): `engine.on('system:entered', visit)` calls `g.save()` even when `g.started === false`.
  A brand-new player sees "Continue / SAVED CAMPAIGN" on the title; a returning player's real save is OVERWRITTEN with default state before they click Continue.
  Integrator workaround (main.js): `engine.game.save` is wrapped to no-op until `game.started`. Proper fix: `if (... && g.started) g.save()` in `visit`.
- **H-2 `Hud.setClass` crash** (`src/ui/hud.js:74`): `this.k[k].classList` with k='barHull' threw `Cannot read properties of undefined (reading 'classList')` from `Hud.tick` when the HUD was first ticked (09:33 build). Isolated by main.js fault isolation; re-check after H's next push.
- **H-3 audio missing**: `src/audio/index.js` does not exist yet (09:38) -> `engine.audio` undefined; main.js tolerates it.
- Contract note: `engine.ui.paused` (getter) is honoured by the integrator (dt=0 while any menu except 'title' is open). `ui:menu {name}` event is used to track the open menu. Title buttons emit `game:start` -> main.js enters play.

## WP-B2 (surface)
- `src/world/surface/index.js` missing at 09:38 (installSurface not available) - main.js tolerates it.

## WP-F (player)
- (none yet)

## WP-E (ship)
- At 09:38 the player model on screen is `src/player/placeholder-ship.js` (F's placeholder), not E's `buildPlayerShip` - check F wires `ship/index.js` once E exports it.

## WP-D1 / D2 / B / C / G / A
- (none yet)

## Integrator-side decisions (FYI for everyone)
- Every WP is loaded through `src/boot/modules.js` with `import()` inside try/catch; a missing/broken WP only disables itself.
- `engine.addSystem`, `engine.emit`, `engine.step`, `engine.render` are wrapped (src/boot/fault.js): an exception in any system/listener is logged ONCE (console.error + window.__errors) and the frame continues. QA still fails on it, so fix the root cause, don't rely on the isolation.
- `node src/boot/devbuild.mjs` = tolerant integration build (stubs missing/syntax-broken files, prints them). Official freeze build stays `node build.mjs game` and must be strict-green.

## --- findings 09:50 (playtest, 1280x720, seed 7 home = system 858 / planet 4 'Elysia') ---
### WP-F (player/flight/camera)
- **F-1 autopilot.descendTo target semantics**: calling `descendTo(body, lat, lon, 0)` with the point directly BELOW the ship (D~0) goes straight to phase 'low' and creeps down at 35 m/s (7.4e6 m altitude never reached the ground in 9000 frames). With a target 3000 km ahead and NO `speed` cap the ship accelerates to ~750 km/s, flies past, arrives above the target at ~1.9e6 m and still creeps at 35 m/s (vz clamp `-0.85*vh-30` is not reached: altitude barely changes while D shrinks). From <=120 km altitude with a target 250 km ahead + `{speed:3000}` it works (playtest `descent` reaches 100 m). WP-I's descent shot must use that recipe, or F should make the plunge profile independent of start altitude (clamp planned flight-path angle / limit horizontal speed to the sink rate). Repro: `__game.scenario('approach'); const t=__game.targetAhead(3e6); engine.player.autopilot.descendTo(t.body,t.lat,t.lon,0,{})`.
- **F-2 cruise->atmo handoff**: manual cruise dive (`inject({cruise:1})` once, then `thrustFwd:1`) obeys the 0.35*alt cap down to 96 km (37 km/s), switches to 'atmo' at ~85 km with 17 km/s, then the ship BOUNCES back up to 101 km, mode flips to 'combat' and speed is clamped to 420 m/s (took 5000 frames to come back down). Expected: smooth atmospheric entry + heat, speed bleeding off with density.
- **F-3 chase camera too tight**: with E's detailed ship the hull + shield bubble fill ~55% of the screen height in chase view (descent/land shots), the ground ahead is hidden. Suggest camera distance >= 2.2x ship length, height ~0.6x length, look-at 0.5x length ahead of the ship; keep FOV 60 (or 55).
- **F-4 shield bubble always visible**: the hex shield dome is drawn permanently in chase view (setShield(1) each frame?). Should be ~0 when idle and pulse only on `hitShield` / low-shield.
- **F-5 scenario start mode**: after `player.teleport` far from any body the ship is in 'combat' mode (vMax ~420 m/s); the player must press the cruise key to travel. Fine, but `teleport` into a high-orbit pose could pick 'cruise' automatically (QA/scenario convenience; not required).
- reentry scenario (90 km, 5.2 km/s prograde): `post.fx.heat` stays 0 at 3.6 km/s / 88 km altitude - check the heat model thresholds (the whole point of the reentry shot is the plasma shell).
### WP-G (combat)
- combat scenario: 6 enemies spawned 2.2 km ahead, player fires for 360 frames: 0 kills, 0 loot, 1 hit taken. Bolts may be out of range / not leading; check `fire1` via `engine.input.inject({fire1:1})` + auto-aim.
### WP-H (more)
- **H-4**: `menus.js relock()` calls `engine.input.requestLock?.()` but A's method is `engine.input.requestPointerLock()` -> silent no-op, the pointer is never re-locked after Launch/Resume (integrator re-locks on `ui:menu`/`game:start` as a workaround).
### Perf (1080p, forced GPU sync, playtest --bench, 09:40 build)
- orbit 5.3 ms avg / p95 7.4 | approach 4.8 / 7.0 | reentry 5.5 / 8.0 | combat 3.0 / 5.7 | **low-altitude 'low' 17.2 / 24.6 (1712 draws, 4.3M tris, CPU 15 ms)** | **land 15.8 / 24.2 (1805 draws)**.
  -> ground-level terrain (B) + surface (B2) is the 60 fps risk #1: budget was <=450 draws / <=3 ms CPU for terrain.

## --- 10:02 ---
- **B-1 (BLOCKER if it persists) terrain fragment shader does not compile**: console `[error] THREE.WebGLProgram: Shader Error 0 - VALIDATE_STATUS false ... ERROR: 0:351: 'snowM' : undeclared identifier` (material.js fragment, line `float soil = ... * (1.0 - snowM);` is above the declaration of `snowM`). Every terrain chunk then fails `useProgram` (hundreds of `INVALID_OPERATION: useProgram: program not valid` warnings) => no terrain. Visible in every scenario with a planet at 10:01 (title/orbit/low). Probably a transient mid-edit; B please re-run `b_planet` + `node tools/playtest.mjs --quick` before reporting.
- **C/B?**: earlier build logged `warning X3595: gradient instruction used in a loop with varying iteration` (D3D) from some fragment shader - harmless but means a texture/derivative call inside a dynamic loop (atmosphere/clouds?).
- H fixed H-1 (noSave in automation, save only after `started`) at ~09:58 - verified: playtest `save` (Launch -> save -> reload -> Continue) passes end to end. H-2 (HUD crash) no longer reproduces.
- Real-time (rAF) 1080p in headless Chrome: title orbit 53 fps (ema 18.6 ms), low flight 49.8 fps - slower than the forced-sync bench (7 ms / 13 ms): look for GC pauses / per-frame allocations (use `?prof=1` and `__game.profile(120)`), and worker/main-thread contention.

## --- 10:16 ---
- **Shader compile is the big boot cost** (headless Chrome / ANGLE D3D11 on the 3090): the first frame at a planet surface took **16.6 s** (planet parts + terrain/surface/ocean/cloud programs compiled synchronously on first draw). With A's `engine.prewarm()` (parallel compile, called by main.js right after `enterSystem`) + my warm-up tour (drawing the low-altitude / reentry / FX / warp states once behind the loading card) the whole boot is ~15 s and the first dive has NO hitch (bench after teleport to 'low': max frame 16-18 ms instead of 98-128 ms). B/C: the terrain / ocean / cloud / atmosphere fragment shaders are what make it slow (D3D FXC unrolls loops; there was also `X3595 gradient instruction used in a loop with varying iteration`). Simplifying loops or splitting programs would cut load time directly.
- **three r170 compileAsync race** (uncaught page error `Cannot read properties of undefined (reading 'isReady')` from `checkMaterialsReady`): B's `Planet._prewarm()` calls `compileAsync` and the planet part can be disposed (material disposed) before the compile finishes. Worked around in src/boot/fault.js with a null-safe `renderer.compileAsync`; B may still want to not dispose a material while its compile is pending.
- GPU attribution at 120 m altitude: CPU is cheap (total ~3.5 ms; H's UI 0.4 ms is the largest system) - the 13 ms @1080p is GPU. Scene has 3.1 M triangles in 338 terrain chunk meshes (9.2 k tris / chunk, 65x65-class grid), but the renderer reports 9.8 M tris/frame: every big chunk's bounding sphere intersects all three depth-pass frusta, so it is vertex-processed up to 3x. Cheap win for B/A: give far chunks `layers.set(LAYER_FAR_ONLY)` / split chunks that straddle the 4e2 and 4e5 pass boundaries, and drop the grid to 33x33 for chunks beyond ~2 km.
- A's `FrameGovernor` (core/governor.js, dynamic render scale in `Engine.start()`) is used; my own governor was removed. It is inert in deterministic / capture mode.
- WP-I `tools/capture.mjs ascendant --preview --limit 120` runs end-to-end against the real game (9 shots listed by the director); `?capture=1` implemented in main.js.

## --- 10:27 ---
- **INT fixed (latent since 09:30): title orbit teleported the ship into the planet centre** on its first frame (`orbitState` read `f.R` before `planetFrame()` filled it -> r = altitude only). Harmless while F had no crash logic; after F's final the player was destroyed at boot, H's death overlay swallowed Enter, and the real-time `save` phase failed. Fixed + `player:hit/destroyed` now log context (alt, speed, mode) to the console.
- **F semantics adopted**: `ship.vel` is relative to the reference body; `teleport(pos, quat, UNIVERSE vel, {cruise})` converts. All integrator code now passes velocities only through teleport (scenarios, warm-up tour, title) and the approach scenario starts in cruise.
- **H2 (in flight)**: `src/audio/index.js` imports `./offline.js` which does not exist yet -> in the tolerant build `audio` is stubbed (`engine.audio` missing). Re-check once H2 lands (strict build would fail on it).
- compileAsync race: neutralised in src/boot/fault.js (null-safe + skips destroyed programs) - owners can leave their prewarm code as is; still true that disposing a material that is compiling wastes the compile.
- Bench @1080p after B/B2/C pushes (10:25): low 7.2 ms avg (was 13.2), land 5.8 (was 14.0): the ground-level GPU cost risk is retired for now (181 draws, 1.6M tris); max-frame hitches: dogfight 33.8 ms, reentry 19.4 ms.

## --- FINAL STATE (11:35, freeze) ---
Release: release/ASCENDANT.html (strict build, 1697 KB, sha256 dd8f4b35b6d55a25) = dist/ascendant.html = dist/ascendant_final.html; film build (i_build.mjs --min) payload IDENTICAL.
Regression #2 (strict, 1080p, seed 7, --bench): 24/24 GREEN. Regression #3 on the release copy: see _orchestration/int_final_regression3.txt / report_INT.md.
OPEN (none blocks the release):
- Cold start 15-20 s (23 s first ever): terrain / ocean / cloud / atmosphere programs compile for several seconds on ANGLE-D3D11 (the first terrain frame alone was ~5 s). Lever: specialise the terrain program per planet type, drop unrolled loops (B / C).
- F: boosted blind flight at ~100 m AGL ends in a ridge crash (manual assist has no predictive ground avoidance; autopilot.followLine does).
- Headless real-time fps floor (~52, p50 18.6 ms) is the harness; forced-sync GPU numbers are the real budget (all states p95 <= 9.8 ms at 1080p).
- three.js `compileAsync` 'isReady' race is neutralised in src/boot/fault.js (renderer-level), owners may still dispose materials mid-compile (wasted compile only).
CLOSED during integration: title orbit teleported the ship into the planet; F's body-relative ship.vel; H boot-time save; H relock name; B terrain shader compile error; station placed on the night side (scan of M0 + World._kin in the station scenario); approach/descent/land scenario recipes for F's autopilot; always-on launch prompt in the loading card.
