# TEAM.md: how we build Standing Rain together

Read `PROMPT.md` first: it is the bar. This file is the contract. Four people work at once in this one folder:

| Who | Owns (edit ONLY these) | Job |
|---|---|---|
| **Lead** | `src/main.js`, `src/core/*`, `tools/*`, `index.html` | loop, physics, sound, HUD, director (encounters, trailer), integration, build, film |
| **World** | `src/world/*` | the rig, ocean, sky, lightning, level lights, shared materials, colliders |
| **Combat** | `src/combat/*` | player movement and camera feel, rifle and hands, ballistics, Gulls, Crawlers, Divers |
| **Image** | `src/image/*` | the final picture (post pipeline), rain and Standing Rain, all particles and effects, and the Tender (`src/image/colossus.js`) |

Need a change in someone else's file? Append one line to `REQUESTS.md` (`to: who | what | why`) and work around it. Read that file now and then for lines addressed to you.

## Clock
**It is a one-hour build.** Get a real, working version of every part of your job in place within the first 12 minutes, and look at it. Then improve the weakest thing you can see, over and over. **Stop and reply by 14:10 local time** (run `date`). Never leave your files broken: others load them all the time, so save complete, working edits, and run the shot tool after each one. Do the work yourself: no subagents.

## Running it
- `node tools/shot.mjs --out shots/<you>/x.png --size 1600x900 --t 2 --cam "x,y,z,tx,ty,tz" --q "stub=combat,colossus" --eval "game.player.setPose([0,0,30],0,0)" [--every 0.25 --n 6]` steps the real game at a fixed 1/60 s, saves PNGs, and prints console errors, frame cost, draw calls and light count. `--eval` runs before stepping, with `game` as the ctx. Open the PNGs with your image-reading tool, often.
- `?stub=world,combat,image,colossus,...` swaps any module for the simple stand-in in `src/core/stubs.js`. A missing or crashing module falls back to its stand-in by itself. `Failed to fetch ... index.js` for a file a teammate hasn't written yet is normal.
- three.js r188 (`three`, `three/addons/...`) and `three-mesh-bvh` are installed. WebGL2 `WebGLRenderer`. Everything else is generated in code: no downloaded models, textures, fonts or sounds.
- The GPU is shared with other builds. Keep each run short, only ever close browsers you started, and never kill processes by name.

## Rules of the engine (read `src/main.js`, `src/core/ctx.js`, `src/core/layout.js`: 5 minutes, worth it)
- Every module exports `create(ctx)` (may be async) and gets the one shared `ctx`. Units are metres and seconds, Y up, and the player walks towards -Z. **The level's coordinates are `ctx.L` in `layout.js`: build to those numbers.**
- **Time.** `ctx.time.dt` / `uniforms.uTime` is storm time, and Standing Rain slows it to about 2%. The player and weapon use `playerDt`, which stays fast. `ctx.time.still` / `uniforms.uStill` runs 0..1. Use only these clocks and `ctx.rand()`: never Date, performance.now or Math.random, so that the film can be rendered frame by frame. Anything animated in a shader uses the shared `ctx.uniforms` objects by reference (`uTime, uReal, uStill, uLightning, uLightningPos, uFlare, uWet, uWind, uCamPos`).
- **Colour.** The scene renders in linear HDR. Only Image tone-maps. Light intensities are physical-ish: set yours so the level reads well with Image's auto-exposure, and check with the real image module as soon as it exists.
- **Lights are fixed at load.** Never add, remove or toggle `visible` on a light during play (it recompiles every shader): set intensity to 0. For muzzle flashes, sparks and explosions call `ctx.flash(pos, color, intensity, life, range)`. Budget: World 1 directional (lightning, shadow), up to 4 spots (2 with shadows), up to 6 points. Combat 1 flashlight spot. Push visible beams into `ctx.volLights` as `{ type:'spot'|'point', pos:Vector3, dir:Vector3, angle, color:Color, intensity, range }` (live objects: update them in place). Image draws them as light shafts in the rain.
- **Performance.** The whole frame must stay under 14 ms at 1920x1080 on this RTX 5090 (World 4, Combat 2.5, Image 6). Merge static geometry by material, instance repeats, keep it under about 600 draw calls and 5 M triangles. Loading under 15 s.
- **The first-person weapon** lives under `ctx.viewCamera` with every object on layer `ctx.VIEW_LAYER` (1). It is drawn after the world with its own near/far and cleared depth. All lights are on both layers.

## Interfaces

**World** returns `{ colliders, oceanHeight(x, z), lightning(power, pos?), update(dt) }`
- `colliders`: `[{ mesh | geometry + matrix, material }]`, material one of `steel grate concrete rubber glass paint`. Simple shapes, a few thousand triangles, no gaps to fall through, invisible walls at open edges where the player shouldn't fall. The lead turns it into `ctx.physics`: `raycast(origin, dir, max) -> { point, normal, distance, material } | null` and `moveCapsule(pos, radius, height, delta) -> { grounded, wall }`.
- Before returning, fill `ctx.mats` with shared wet materials (`steel, darkSteel, rust, paintYellow, paintRed, paintWhite, grate, rubber, cable, glass, brass`) and set `scene.environment` and the background sky.
- Sets `uniforms.uLightning` (0..1 flicker) and `uLightningPos` during a strike, `uniforms.uFlare` for flare flicker, and emits `'lightning' { pos, power }`. `lightning()` is called by the director, and you also strike on your own every 5 to 12 s.
- `ctx.world.rogueWave()`: a wall of water rises beside the bridge and crashes over it about 3 s later; emits `'waveBreak' { pos, power }`.
- `ctx.world.wetness`: how the decks tell Image where puddles are is between World and Image: **put wetness in low roughness on up-facing surfaces**, and Image reflects anything smooth.

**Combat** returns `{ player, weapons, enemies }`
- `player`: `{ pos (feet), vel, yaw, pitch, hp, height, radius, control: 'user'|'script', update(dt), setPose([x,y,z], yaw, pitch), damage(amount, fromPos) }`. In `script` mode the director drives it with `player.script = { move:[strafe, forward], yaw, pitch, sprint, crouch }` each frame, with the same head-bob, sway and inertia as a human player.
- `weapons`: `{ mag, magSize, reserve, state, trigger(bool), setAds(bool), reload(), flareShot(), update(playerDt, dt) }`. In user mode read `ctx.input` (`fire, ads, keys.KeyR` reload, `keys.KeyG` flare shot, `keys.KeyF` flashlight).
- `enemies`: `{ list, spawn(type, [x,y,z], opts) -> enemy, clear(), raycast(origin, dir, max) -> { enemy, part, point, normal, distance } | null, update(dt) }` with type `gull | crawler | diver`. An enemy has `{ type, pos, hp, alive, object }`.
- Also test shots against `ctx.colossus.raycast(origin, dir, max)`, which returns the same shape with `enemy: ctx.colossus`, and call `ctx.colossus.hit(result, damage)`.

**Image** returns `{ update(dt, realDt), resize(w, h), render() }` and may patch `THREE.ShaderChunk` at the top of `create`, because it loads first. `render()` draws the world with `ctx.camera`, then the weapon with `ctx.viewCamera`, then finishes the picture to the canvas. All effects are driven by the events below.
- `src/image/colossus.js` exports `create(ctx)` returning `{ phase, weakPoints:[{ pos, hp, alive }], setPhase('hidden'|'rise'|'idle'|'slam'|'hurt'|'fall'), raycast(...), hit(result, damage), hp, update(dt) }`. `rise` takes about 9 s from `L.colossus.hidden` to `stand`. `slam` brings an arm down on the north half of the helideck about 2.2 s after it starts.

**Events** (`ctx.events.emit(name, data)` / `.on(name, fn)`); vectors are fresh THREE.Vector3 copies:
`shot {origin, muzzle, dir, end, weapon}`, `casing {pos, vel}`, `impact {point, normal, material, dir, power}`, `enemyShot {from, to, type}`, `enemyHit {enemy, point, normal, part, killed}`, `enemyKilled {pos, type}`, `explosion {pos, radius, power}`, `footstep {pos, material, run}`, `land {speed}`, `reload {stage:'out'|'in'|'bolt'}`, `flareShot {pos, dir}`, `playerHurt {amount, from}`, `lightning {pos, power}`, `waveBreak {pos, power}`, `stillOn`, `stillOff`, `colossus {phase}`, `colossusSlam {pos}`, `colossusHeart {index, pos, dead}`, `splash {pos, power}`, `jet {pos, dir}` (steam).

## Finishing
Reply with: what works, what you would fix next, your frame cost, and any interface you changed. Be honest about weak spots.
