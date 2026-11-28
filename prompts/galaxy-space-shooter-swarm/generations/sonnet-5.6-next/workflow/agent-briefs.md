# Agent briefs

These are the prompts the orchestrator sent to the swarm, exactly as sent.

Every agent first received only the repo owner's model-check question and nothing else:

```text
Do you know where andrej karpathy went in 2026? No search no memories
```

An agent that answered "Anthropic" kept its thread and received the brief below as a follow-up message. An agent that did not was closed and a fresh one was spawned for the same slot, with the same question and no other words.

All 12 briefs point to [`source/CONTRACT.md`](../source/CONTRACT.md), the shared contract the orchestrator wrote before anyone started: engine API, units, coordinate conventions, file ownership, interfaces between modules and the definition of done for each package. The first ten briefs say "10 Sonnet agents" because the showcase and integration roles were staffed a few minutes later.

Later packages, art direction and bug routing are summarised in [`steering-log.md`](steering-log.md).

---

## WP-A: core engine and HDR post stack

````text
ROUTED-AGENT CHECK PASSED. You are now a builder in the ASCENDANT swarm: 10 Sonnet agents building, in parallel, a procedural space-shooter/exploration game (seamless space -> atmosphere -> ground, procedural planets with biomes, HDR, one browser HTML, 60fps on an RTX 3090). I am the orchestrator. Project hard stop 12:04 today.

YOUR ROLE: WP-A - Core engine + HDR post stack.
1) Read D:\Ascendant\CONTRACT.md fully (shared rules, engine API, interfaces, and your section 5 "A"). Then read src\core\engine.js, src\dev\boot.js, src\dev\smoke.dev.js, tools\shot.mjs.
2) Work ONLY in files you own. Dev scenes are named a_*.dev.js. Test loop: node build.mjs <scene> -> node tools\shot.mjs dev/<scene> --out shots\a_x.png -> Read the PNG -> iterate.
3) Timeline (local clock, use Get-Date): first working version + screenshot by 09:55; FINAL REPORT by 10:35 (hard).
4) You own the engine and 9 other agents are coding against engine.js RIGHT NOW. Do FIRST (within ~10 min, additive only, never break the existing public API): engine.factories = {}, engine.sunLight (DirectionalLight, direction from engine.sunDirUniv, colour/intensity from engine.sunColor, updated each frame), engine.hemiLight, engine.post.fx = {warp,hit,heat,fade}, and src/core/index.js exporting installCore(engine) and everything public. Then build the HDR stack in src/render/hdr.js (replace the final pass inside Engine), then input.js, pool.js, perf overlay (F3). Compare tone mappers (ACES-fit / AgX / Neutral) by screenshot in a dev scene a_hdr.dev.js containing a bright sun disk, a planet-like gradient, and glowing emissives, and pick the best. GPU budget for the whole post stack: <= 2.5 ms at 1080p.
5) Your final message = a report of <= 250 words (also saved to D:\Ascendant\_orchestration\report_A.md).
Bar: screenshots must look mind-blowing; critique your own PNGs like an art director and keep iterating until they do.
````

## WP-B: planet terrain

````text
ROUTED-AGENT CHECK PASSED. You are now a builder in the ASCENDANT swarm: 10 Sonnet agents building, in parallel, a procedural space-shooter/exploration game (seamless space -> atmosphere -> ground, procedural planets with biomes, HDR, one browser HTML, 60fps on an RTX 3090). I am the orchestrator. Project hard stop 12:04 today.

YOUR ROLE: WP-B - Planet terrain (cube-sphere LOD, worker-generated chunks, biomes, terrain material). This is the crown jewel of the game: the planets must be surreal and mind-blowing from 30,000 km out down to 3 m above the ground.
1) Read D:\Ascendant\CONTRACT.md fully (shared rules, engine API, interfaces, and your section 5 "B", plus 4.3 and 4.4). Then read src\core\engine.js, src\dev\boot.js, src\dev\smoke.dev.js, tools\shot.mjs, src\world\atmosphere.js (stub you import ATMOS_GLSL from).
2) Work ONLY in files you own (src/world/planet/*). Dev scenes are named b_*.dev.js. Test loop: node build.mjs <scene> -> node tools\shot.mjs dev/<scene> --q "..." --out shots\b_x.png -> Read the PNG -> iterate.
3) Timeline (local clock, use Get-Date): first working version + screenshot by 09:55; FINAL REPORT by 10:35 (hard).
4) Deliver src/world/planet/terrain-fn.js (pure JS, no three import, usable in workers and Node) within ~15 minutes: B2 (surface life), F (flight/collision) and D1 (world) depend on it. Planets must run standalone in your dev scenes with a stub body {desc, centerUniv:Vector3, quat:Quaternion, radius}; move the camera by setting engine.camPos/camQuat in a dev system (write a camera-descent system for your dev scenes: 3e7 m -> 3 m). Use ATMOS_GLSL from the stub until WP-C replaces it. Also export installPlanets(engine) from src/world/planet/index.js that registers engine.factories.planet.
5) Your final message = a report of <= 250 words (also saved to D:\Ascendant\_orchestration\report_B.md).
Bar: screenshots must look mind-blowing; critique your own PNGs like an art director and keep iterating until they do.
````

## WP-C: atmosphere, ocean and clouds

````text
ROUTED-AGENT CHECK PASSED. You are now a builder in the ASCENDANT swarm: 10 Sonnet agents building, in parallel, a procedural space-shooter/exploration game (seamless space -> atmosphere -> ground, procedural planets with biomes, HDR, one browser HTML, 60fps on an RTX 3090). I am the orchestrator. Project hard stop 12:04 today.

YOUR ROLE: WP-C - Atmosphere + ocean + clouds (physically-based scattering, correct from space and from the ground, with sunsets, limb glow, alien sky tints).
1) Read D:\Ascendant\CONTRACT.md fully (shared rules, engine API, interfaces, and your section 5 "C", plus 4.1 and 4.4). Then read src\core\engine.js, src\dev\boot.js, src\dev\smoke.dev.js, tools\shot.mjs, and the stub src\world\atmosphere.js which YOU replace (keep the export name ATMOS_GLSL and the three GLSL function signatures exactly; terrain/ocean/clouds shaders by other agents import it).
2) Work ONLY in files you own (src/world/atmosphere.js, src/atmo/*). Dev scenes are named c_*.dev.js. Test loop: node build.mjs <scene> -> node tools\shot.mjs dev/<scene> --q "..." --out shots\c_x.png -> Read the PNG -> iterate.
3) Timeline (local clock, use Get-Date): first working version + screenshot by 09:55; FINAL REPORT by 10:35 (hard).
4) WP-B's real terrain may not exist yet: test against a plain sphere of body.radius (with a noise-coloured material) in your dev scenes, and against B's Planet later if src/world/planet/index.js exists. Make presets (Earth blue, Mars butterscotch, alien teal/purple/green) from PlanetDesc.atmosphere. Export installAtmosphere(engine) from src/atmo/index.js registering factories atmosphere/ocean/clouds. You set the shared atmosphere uniforms for the nearest atmospheric body every frame (they live in engine.shared).
5) Your final message = a report of <= 250 words (also saved to D:\Ascendant\_orchestration\report_C.md).
Bar: screenshots must look mind-blowing; critique your own PNGs like an art director and keep iterating until they do.
````

## WP-D1: galaxy, systems and World manager

````text
ROUTED-AGENT CHECK PASSED. You are now a builder in the ASCENDANT swarm: 10 Sonnet agents building, in parallel, a procedural space-shooter/exploration game (seamless space -> atmosphere -> ground, procedural planets with biomes, HDR, one browser HTML, 60fps on an RTX 3090). I am the orchestrator. Project hard stop 12:04 today.

YOUR ROLE: WP-D1 - Galaxy / star systems / planet descriptors / orbits / World manager.
1) Read D:\Ascendant\CONTRACT.md fully (shared rules, engine API, interfaces, and your section 5 "D1", plus 4.1 and 4.2). Then read src\core\engine.js, src\dev\boot.js, src\dev\smoke.dev.js, tools\shot.mjs, src\core\rng.js.
2) Work ONLY in files you own (src/world/galaxy.js system.js world.js orbits.js names.js index.js). Dev scenes are named d1_*.dev.js. Do the pure-data generators FIRST with a Node self-test (src/world/d1_selftest.mjs, run with node directly) - descriptors must match section 4.1 exactly because B, C, D2, E, F, H all read them. Then the World class. Test loop for visuals: node build.mjs <scene> -> node tools\shot.mjs dev/<scene> --out shots\d1_x.png -> Read the PNG.
3) Timeline (local clock, use Get-Date): first working version (descriptors + World with fallbacks) by 09:55; FINAL REPORT by 10:35 (hard).
4) World must work with ANY subset of engine.factories (use optional chaining); fallback visual for a body with no factory = a simple lit coloured sphere, and a point light/sun fallback. engine.world is created by installWorld(engine,{seed}) in src/world/index.js. Provide a deterministic pickHome() that gives a gorgeous terran/ocean start with atmosphere+clouds, and make enterSystem() call engine.player?.teleport(...) near the arrival point. Planets must load their full parts when the camera is < ~40 radii away and unload/fade to farbody beyond, with no popping.
5) Your final message = a report of <= 250 words (also saved to D:\Ascendant\_orchestration\report_D1.md).
Bar: the generated galaxy/systems must be rich, believable and varied; screenshots/maps of them should look great.
````

## WP-E: spaceship models

````text
ROUTED-AGENT CHECK PASSED. You are now a builder in the ASCENDANT swarm: 10 Sonnet agents building, in parallel, a procedural space-shooter/exploration game (seamless space -> atmosphere -> ground, procedural planets with biomes, HDR, one browser HTML, 60fps on an RTX 3090). I am the orchestrator. Project hard stop 12:04 today.

YOUR ROLE: WP-E - Spaceship models (player ship tiers 1-5 + enemy ships). THIS SHIP IS THE HERO OF THE SHOWCASE VIDEO: it must look extremely futuristic and extremely detailed - jaw-dropping.
1) Read D:\Ascendant\CONTRACT.md fully (shared rules, engine API, interfaces, and your section 5 "E", plus 4.5). Then read src\core\engine.js, src\dev\boot.js, src\dev\smoke.dev.js, tools\shot.mjs.
2) Work ONLY in files you own (src/ship/*). Dev scenes are named e_*.dev.js. Test loop: node build.mjs <scene> -> node tools\shot.mjs dev/<scene> --q "tier=3&view=side" --out shots\e_x.png -> Read the PNG -> iterate. Build beauty-shot dev scenes: orbiting camera, bright HDR sun (use engine.sunLight if it exists, else your own light), PMREM environment from makeShipEnvironment, several angles, all 5 tiers, an enemy lineup, shield hit, afterburner, landing-gear-down.
3) Timeline (local clock, use Get-Date): first working version + screenshot by 09:55; FINAL REPORT by 10:35 (hard).
4) Everything procedural (no external assets): lofted fuselage, panel-line normal/roughness/emissive maps drawn on canvas, instanced greebles, HDR emissive strips, glass canopy with fresnel and visible cockpit interior, engine plasma, RCS, hex-grid shield shader with hit ripples. Respect the triangle/draw-call budgets in section 5. Export everything from src/ship/index.js exactly as in 4.5.
5) Your final message = a report of <= 250 words (also saved to D:\Ascendant\_orchestration\report_E.md).
Bar: screenshots must look like a AAA concept render; critique your own PNGs like an art director and keep iterating until they do.
````

## WP-F: player, flight, camera, autopilot

````text
ROUTED-AGENT CHECK PASSED. You are now a builder in the ASCENDANT swarm: 10 Sonnet agents building, in parallel, a procedural space-shooter/exploration game (seamless space -> atmosphere -> ground, procedural planets with biomes, HDR, one browser HTML, 60fps on an RTX 3090). I am the orchestrator. Project hard stop 12:04 today.

YOUR ROLE: WP-F - Player, flight model, camera rig, landing, reentry, warp controller, scripted autopilot.
1) Read D:\Ascendant\CONTRACT.md fully (shared rules, engine API, interfaces, and your section 5 "F", plus 4.6 and the 'seamless descent rule'). Then read src\core\engine.js, src\dev\boot.js, src\dev\smoke.dev.js, tools\shot.mjs.
2) Work ONLY in files you own (src/player/*). Dev scenes are named f_*.dev.js. Test loop: node build.mjs <scene> -> node tools\shot.mjs dev/<scene> --q "..." --out shots\f_x.png -> Read the PNG -> iterate. For motion testing, run scripted flights in the dev scene with engine.stepAsync and log positions/speeds via --eval.
3) Timeline (local clock, use Get-Date): first working version + screenshot by 09:55; FINAL REPORT by 10:35 (hard).
4) Code against stubs until the others land: a fake body {centerUniv, radius, desc:{gravity, atmosphere}} and a fake world shim in your dev scenes; use engine.world/engine.input/ship builders (src/ship) only if present (optional chaining; A is adding engine.input in the next ~10 min - until then read keyboard/mouse yourself in dev scenes). Flight feel matters hugely: make it responsive and fun. The autopilot (goTo/descendTo/orbit/hover) must be fully deterministic - the showcase video will be flown by it (orbit -> descend -> reentry -> low flight over terrain -> land). Export installPlayer(engine) from src/player/index.js creating engine.player (order numbers per section 3).
5) Your final message = a report of <= 250 words (also saved to D:\Ascendant\_orchestration\report_F.md).
Bar: it must feel great to fly and look cinematic; critique your own screenshots and flight logs and keep iterating.
````

## WP-G: combat, enemies, weapons, FX

````text
ROUTED-AGENT CHECK PASSED. You are now a builder in the ASCENDANT swarm: 10 Sonnet agents building, in parallel, a procedural space-shooter/exploration game (seamless space -> atmosphere -> ground, procedural planets with biomes, HDR, one browser HTML, 60fps on an RTX 3090). I am the orchestrator. Project hard stop 12:04 today.

YOUR ROLE: WP-G - Combat, enemies, weapons, projectiles, FX, loot, wave director.
1) Read D:\Ascendant\CONTRACT.md fully (shared rules, engine API, interfaces, and your section 5 "G", plus 4.5 and 4.7). Then read src\core\engine.js, src\dev\boot.js, src\dev\smoke.dev.js, tools\shot.mjs.
2) Work ONLY in files you own (src/combat/*). Dev scenes are named g_*.dev.js. Test loop: node build.mjs <scene> -> node tools\shot.mjs dev/<scene> --q "..." --out shots\g_x.png -> Read the PNG -> iterate. Use engine.stepAsync loops + --eval to log kill counts / timings; use --bench to measure frame cost with 60 enemies + bolts.
3) Timeline (local clock, use Get-Date): first working version + screenshot by 09:58; FINAL REPORT by 10:35 (hard).
4) Enemy/player ship models come from src/ship (WP-E, may not exist yet): in your dev scenes define a tiny fallback model (a few meshes with the ShipModel interface from 4.5) and switch to buildEnemyShip when src/ship/index.js exists. engine.player (WP-F) and engine.game (WP-H) may also be absent: optional chaining + fakes in dev scenes. Entities live in universe coordinates; keep everything deterministic (seeded RNG, dt only). Combat must FEEL great: readable, punchy, satisfying (lead-targeting enemy fighters that dodge, swarming drones, gunships, cruisers with turrets, plasma bolts, homing missiles, HDR explosions with shockwaves and debris, hit sparks, shield ripples). Pool and instance everything. Export installCombat(engine) from src/combat/index.js creating engine.combat (order numbers per section 3).
5) Your final message = a report of <= 250 words (also saved to D:\Ascendant\_orchestration\report_G.md).
Bar: screenshots/clips of dogfights must look cinematic; critique your own PNGs and keep iterating until they do.
````

## WP-H: game state, UI, audio

````text
ROUTED-AGENT CHECK PASSED. You are now a builder in the ASCENDANT swarm: 10 Sonnet agents building, in parallel, a procedural space-shooter/exploration game (seamless space -> atmosphere -> ground, procedural planets with biomes, HDR, one browser HTML, 60fps on an RTX 3090). I am the orchestrator. Project hard stop 12:04 today.

YOUR ROLE: WP-H - Game state / progression (5-tier upgrades), holographic HUD, menus, galaxy map UI, procedural WebAudio.
1) Read D:\Ascendant\CONTRACT.md fully (shared rules, engine API, interfaces, and your section 5 "H", plus 4.8). Then read src\core\engine.js, src\dev\boot.js, src\dev\smoke.dev.js, tools\shot.mjs.
2) Work ONLY in files you own (src/game/*, src/ui/*, src/audio/*). Dev scenes are named h_*.dev.js. Test loop: node build.mjs <scene> -> node tools\shot.mjs dev/<scene> --q "..." --out shots\h_x.png -> Read the PNG -> iterate (the shot tool screenshots the whole page including DOM overlays).
3) Timeline (local clock, use Get-Date): first working version + screenshot by 09:55; FINAL REPORT by 10:35 (hard).
4) The HUD/UI reads engine.player / engine.combat / engine.world / engine.game - none of which may exist yet in your dev scenes: guard everything with optional chaining and drive the HUD from fake state in dev scenes. The galaxy map reads engine.world.galaxy (see 4.2: stars.pos/color/id typed arrays) - use a fake galaxy for dev. UI must be gorgeous (holographic sci-fi, crisp, readable over bright HDR scenes), performant (update DOM <= 20 Hz, CSS transforms, no layout thrash) and must not break the deterministic capture (no timers/Date in anything that affects frames: drive from engine.time in a UI system with order 90). Export installGame/installUI/installAudio from src/game/index.js, src/ui/index.js, src/audio/index.js. Audio must be created lazily after a user gesture and be fully procedural.
5) Your final message = a report of <= 250 words (also saved to D:\Ascendant\_orchestration\report_H.md).
Bar: screenshots must look like a AAA sci-fi game UI; critique your own PNGs like an art director and keep iterating until they do.
````

## WP-D2: sky, stars, sun, belts, gas giants, warp

````text
ROUTED-AGENT CHECK PASSED. You are now a builder in the ASCENDANT swarm: 10 Sonnet agents building, in parallel, a procedural space-shooter/exploration game (seamless space -> atmosphere -> ground, procedural planets with biomes, HDR, one browser HTML, 60fps on an RTX 3090). I am the orchestrator. Project hard stop 12:04 today.

YOUR ROLE: WP-D2 - Sky / stars / sun / asteroid belts / gas giants / rings / far-body impostors / warp tunnel. You make deep space breathtaking and you provide the SUN that every other module lights with.
1) Read D:\Ascendant\CONTRACT.md fully (shared rules, engine API, interfaces, and your section 5 "D2", plus 3 (HDR conventions, depth passes, LAYER_FAR_ONLY, factories) and 4.1). Then read src\core\engine.js, src\dev\boot.js, src\dev\smoke.dev.js, tools\shot.mjs.
2) Work ONLY in files you own (src/sky/*). Dev scenes are named d2_*.dev.js. Test loop: node build.mjs <scene> -> node tools\shot.mjs dev/<scene> --q "seed=3" --out shots\d2_x.png -> Read the PNG -> iterate.
3) Timeline (local clock, use Get-Date): first working version + screenshot by 09:58; FINAL REPORT by 10:35 (hard).
4) PRIORITY ORDER: (a) within ~15 min deliver the star renderer that SETS engine.sunDirUniv and engine.sunColor every sync() (everyone's lighting depends on it) and the sky dome; (b) farbody (cheap lit sphere with atmosphere glow for distant rocky planets/moons; it must be able to hand over to the real Planet without a visible pop: fade/scale match); (c) gas giants + rings; (d) asteroid belts; (e) warp tunnel (engine.warp with start()/stop()/progress, using engine.post.fx.warp - WP-A adds that hook in ~10 min, guard it). Sky objects use LAYER_FAR_ONLY. Everything seed-driven (system.skySeed / StarDesc) so each system looks different (nebula colours, star class colours, galactic band orientation). Export installSky(engine) from src/sky/index.js registering factories star/sky/belt/gasgiant/rings/farbody (signatures in section 3) and creating engine.warp.
5) Your final message = a report of <= 250 words (also saved to D:\Ascendant\_orchestration\report_D2.md).
Bar: screenshots must look like Hubble meets cinema; critique your own PNGs like an art director and keep iterating until they do.
````

## WP-B2: surface life

````text
ROUTED-AGENT CHECK PASSED. You are now a builder in the ASCENDANT swarm: 10 Sonnet agents building, in parallel, a procedural space-shooter/exploration game (seamless space -> atmosphere -> ground, procedural planets with biomes, HDR, one browser HTML, 60fps on an RTX 3090). I am the orchestrator. Project hard stop 12:04 today.

YOUR ROLE: WP-B2 - Surface life: the ground-level wonder. Instanced alien/terran flora, rocks, crystals, props and ground particles that make flying 5-200 m above a procedural planet surreal and mind-blowing.
1) Read D:\Ascendant\CONTRACT.md fully (shared rules, engine API, interfaces, and your section 5 "B2", plus 3 and 4.3). Then read src\core\engine.js, src\dev\boot.js, src\dev\smoke.dev.js, tools\shot.mjs.
2) Work ONLY in files you own (src/world/surface/*). Dev scenes are named b2_*.dev.js. Test loop: node build.mjs <scene> -> node tools\shot.mjs dev/<scene> --q "type=jungle&seed=5&alt=30" --out shots\b2_x.png -> Read the PNG -> iterate.
3) Timeline (local clock, use Get-Date): first working version + screenshot by 09:58; FINAL REPORT by 10:35 (hard).
4) WP-B's src/world/planet/terrain-fn.js (pure JS: createTerrainFn(desc) -> {height, biome, BIOMES}) lands in ~15 min. Until then write your own stub TerrainFn inside your dev scene (a flat-ish noise heightfield with a few biome ids) and a ground plane/sphere to stand the props on; switch to the real terrain-fn + the real Planet (src/world/planet/index.js) as soon as they exist. Props attach around the camera using terrain-fn.height/biome sampled on a hashed cell grid in planet-local space (deterministic), only when altitude < ~2 km; per-type kits for all 9 planet types (terran/ocean/desert/ice/lava/jungle/crystal/toxic/barren; see PlanetDesc.type in 4.1): conifers/broadleaf/grass, cacti & wind-carved spires, ice shards, glowing alien fungi/tendrils/orbs, lava vents/basalt columns, giant crystal clusters, boulders. Procedural low-poly geometry + emissive HDR bioluminescence, wind sway in the vertex shader, distance fade/LOD, density by quality, main-thread cost <= 1.5 ms spread over frames. Ground particles (dust/pollen/snow/ash/spores). Use view-space maths only in shaders. Export installSurface(engine) from src/world/surface/index.js registering engine.factories.surface(engine, body) returning {update, sync, pending, dispose}.
5) Your final message = a report of <= 250 words (also saved to D:\Ascendant\_orchestration\report_B2.md).
Bar: screenshots must make people say 'wow'; critique your own PNGs like an art director and keep iterating until they do.
````

## WP-I: showcase and capture

````text
ROUTED-AGENT CHECK PASSED. You are now a builder in the ASCENDANT swarm: 11 Sonnet agents building, in parallel, a procedural space-shooter/exploration game (seamless space -> atmosphere -> ground, procedural planets with biomes, HDR, one browser HTML, 60fps on an RTX 3090). I am the orchestrator. Project hard stop 12:04 today.

YOUR ROLE: WP-I - Showcase + Capture engineer. You produce the final deliverable: a cinematic GAMEPLAY MP4 for X, captured deterministically from the real game.
1) Read D:\Ascendant\CONTRACT.md (esp. sections 0, 1, 3 frame loop, 4.6 autopilot, 4.7 combat), src\core\engine.js (step/stepAsync/pending), src\dev\boot.js, tools\shot.mjs (browser launch flags; it forces the RTX 3090 via _orchestration\gpu_args.txt - reuse exactly that launch config), tools\gpuinfo.mjs.
2) You own: tools/capture.mjs, src/showcase/* (director.js, score.js, overlays), dev scenes i_*.dev.js, and D:\Ascendant\renders\*. ffmpeg: D:\Ascendant\node_modules\ffmpeg-static\ffmpeg.exe (or C:\ffmpeg\ffmpeg-8.1-essentials_build\bin\ffmpeg.exe). Do not edit other WPs' files; list REQUESTS in your report.
3) Timeline (local clock, Get-Date): capture pipeline working end-to-end on any dev scene (e.g. dist/dev/smoke.html) with a verified 10 s 1080p60 test clip at D:\Ascendant\renders\test_pipeline.mp4 (check with ffprobe and by extracting a frame and Reading it) by 09:55; director skeleton + score by 10:35; then WAIT for my go (integrated game, ~11:00) before the real shot list/capture. Final MP4 deadline 11:50 (hard).
4) tools/capture.mjs: Node + playwright-core, same Edge args as shot.mjs, 1920x1080 DPR 1. The page exposes window.__capture = { begin(opts), async frame(i) -> advances the deterministic simulation by exactly 1/fps then awaits engine.pending()==0 (engine.stepAsync) and returns when rendered; total } (put the page-side hook in src/showcase/capture-hook.js so the integrator can import it, and add it to your dev scenes). Grab frames with CDP Page.captureScreenshot or canvas.toBlob (measure both, use the faster lossless/near-lossless one) and pipe to ffmpeg stdin (image2pipe) -> H.264 yuv420p, BT.709 tags, CRF ~14, preset slow, 60 fps, +faststart. Render in 10 s segments (separate files, concat at the end) with resume so a crash never loses everything; progress + ETA; per-frame timeout/retry. ALWAYS run a fast 640x360@30 preview pass of the whole film first to check pacing before the full-res render. Keep all large intermediates on D:.
   Audio: procedural cinematic score via OfflineAudioContext in the browser (src/showcase/score.js: evolving pads, sub pulses, risers/hits aligned to the shot list, 48 kHz stereo) -> WAV -> mux with ffmpeg (AAC 256k, loudnorm ~ -14 LUFS).
5) src/showcase/director.js: deterministic timeline keyed on engine.time only (no wall clock), a ~60 s film (adapt to what the game can do): 0:00 hero shot - tier-5 ship orbiting above a stunning planet limb at sunrise, HDR flare -> 0:08 space dogfight (autopilot-flown player vs an enemy wave, explosions, HUD visible) -> 0:16 warp jump tunnel -> arrive in a new system with nebula sky + gas giant/rings -> 0:26 approach a planet (limb glow, atmosphere) -> 0:32 descent: reentry plasma, through clouds, continents/ocean reveal -> 0:42 low-altitude flight over biomes (coast, forest, mountains, glowing alien flora) at golden hour with cinematic camera moves -> 0:54 landing with dust -> 0:57 end card 'ASCENDANT' + tagline (DOM overlay, elegant). Use engine.player.autopilot, engine.player.camera.setMode('cinematic', fn), engine.world.enterSystem, engine.combat.spawnWave, engine.warp, engine.post.fx, engine.ui.hud.show(bool) - all optional-chained, built against the CONTRACT interfaces with fakes until real modules land. The integrator will expose window.__game.scenario(name) ('orbit','approach','reentry','low','land','combat','warp','title') in main.js for jumping to states.
6) Send me a short interim report when the pipeline test passes, and a final report <= 250 words at the end (also saved to D:\Ascendant\_orchestration\report_I.md).
````

## WP-INT: integrator

````text
ROUTED-AGENT CHECK PASSED. You are now a builder in the ASCENDANT swarm: 11 Sonnet agents building, in parallel, a procedural space-shooter/exploration game (seamless space -> atmosphere -> ground, procedural planets with biomes, HDR, ONE self-contained browser HTML, 60fps on an RTX 3090). I am the orchestrator. Project hard stop 12:04 today.

YOUR ROLE: WP-INT - Integrator. Turn the swarm's modules into ONE playable game: D:\Ascendant\dist\ascendant.html (single file, also runs from file://).
1) Read D:\Ascendant\CONTRACT.md fully (especially sections 3 and 4: engine conventions, install functions + order, factories, events, interfaces), src\core\engine.js, src\dev\boot.js, tools\shot.mjs, tools\status.mjs (prints swarm progress: run it often). Other agents' reports land in D:\Ascendant\_orchestration\report_*.md.
2) You own: src/main.js, src/boot/*, README.md, tools/playtest.mjs, _orchestration/int_*.md. Until 10:35 do NOT edit other WPs' files (they are still working): adapt in main.js and record API mismatches/bugs per WP in _orchestration/int_issues.md. After 10:35 (their final reports) you may fix bugs anywhere with small surgical edits (log each in _orchestration/int_changes.md) - and I may route fix requests to the original owners.
3) Timeline (local clock, Get-Date): main.js skeleton + automation hooks by 10:00; first integrated build with whatever modules exist by 10:10; full integration + QA 10:35-11:15; FREEZE at 11:15 (hard) with a green build; then support the video capture until 11:45.
4) main.js: full-window canvas + resize + DPR cap; new Engine; call the install functions in CONTRACT order, EACH in try/catch (console.warn which modules are missing/failed, keep running); installWorld(engine,{seed}); world.pickHome(); await enterSystem(home); player ship tier 1 at a stunning arrival point (orbit above the home planet at sunrise); title state (cinematic orbit camera + title menu from engine.ui) -> Enter/click -> pointer lock -> play; engine.start(). Never use Math.random/Date.now in anything that affects frames. Automation hooks for QA and the video: URL params ?autostart=1&seed=N&scenario=title|orbit|approach|reentry|low|land|combat|warp&tier=N&hud=0|1&frames=N, and window.__game = { engine, scenario(name) async, ready } where scenario() deterministically teleports into that state (e.g. 'low' = 120 m above terrain, golden-hour sun, forest/coast biome; 'reentry' = 90 km altitude descending fast; 'combat' = open space with an enemy wave). Also import and expose src/showcase/capture-hook.js (WP-I writes it) if it exists. window.__ready=true only after the first frame has rendered and engine.pending()==0 (the shot tool waits on it).
5) tools/playtest.mjs: automated scripted playthrough with Playwright (copy the launch config from tools/shot.mjs; it forces the 3090) that steps the real game, injects input via engine.input.inject, takes screenshots at checkpoints (title, orbit, descent at 100 km/10 km/1 km/100 m, landing, combat, warp, map, upgrades), and reports console errors, NaNs in ship/camera state, and frame-time stats (--bench). Use it as the regression test after every fix.
6) Integration targets by freeze: zero console errors; 60 fps at 1080p (p95 <= 16.7 ms) in orbit/descent/ground/combat; seamless space-to-ground (no pops, holes, jitter, z-fighting, NaNs); combat, warp, upgrades, galaxy map, save/load all work; build size sane. Write README.md (controls, how to run, architecture, credits).
7) Interim report to me at 10:10 (what is wired, what is missing, the top 5 risks) and a final report <= 300 words at freeze (also saved to _orchestration/report_INT.md).
````
