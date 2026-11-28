# ASCENDANT — SHARED CONTRACT (read fully before writing code)

## 0. The game
A browser game (three.js r170, WebGL2, shipped as ONE self-contained HTML). You pilot an extremely detailed, extremely futuristic
spaceship through procedurally generated star systems of a procedural galaxy. **Seamless scale**: from deep space, to a planet from orbit,
through atmospheric entry, down to flying/landing a few meters above real procedural terrain with biomes — no loading screens, no cuts.
Space-shooter combat (enemy waves, loot), upgrades that make the ship and its tech "more and more advanced" (5 ship tiers), a galaxy map and
warp jumps. Rendering is **HDR** (half-float linear pipeline, bloom, auto-exposure, filmic tone mapping). Target: 60 fps @1920x1080 on an RTX 3090.
A cinematic MP4 showcase (for X) will be captured from the real game by deterministic stepping — so everything must be deterministic.

**Quality bar: surreal, mind-blowing, art-directed.** Judge your work by screenshots (Read the PNG!), like an art director. No programmer-art.
Think Space Engine / Elite Dangerous / No Man's Sky / cinematic sci-fi. Alien palettes, glowing HDR highlights, volumetric light, scale.

## 1. Rules (everyone)
1. **Clock.** Project hard stop 12:04 local. Your own deadlines are in your work order. Get a *working* first version + screenshot EARLY (≈25 min),
   then iterate on quality. A working simple version beats a broken ambitious one. Report on time even if unfinished.
2. **Ownership.** Edit ONLY the files you own (table §2) and your own dev scenes. Never edit another WP's files, `package.json`, `build.mjs`, `tools/`, this file.
   Need something changed elsewhere? List it under REQUESTS in your final report. (Only WP-A may modify `src/core/engine.js`; keep its public API stable.)
3. **Never block on another WP.** Code against this contract. Missing dependency? use the stub that exists, or write a minimal private fallback in your own files.
4. **Mandatory test loop** (Windows, PowerShell, cwd `D:\Ascendant`):
   `node build.mjs <scene>` → `node tools/shot.mjs dev/<scene> --q "seed=7&alt=1000" --out shots/<wp>_<name>.png` → Read the PNG → critique → iterate.
   `--bench 120` prints avg/p95 frame ms. Zero console/page errors allowed. Dev scene = `src/**/<wp>_<name>.dev.js` using `boot()` from `src/dev/boot.js`
   (see `src/dev/smoke.dev.js`). Dev scene names MUST start with your WP key in lowercase (`b_planet.dev.js`) so builds never collide.
   The shot tool runs Edge headless on the RTX 3090. Run at most ONE browser at a time yourself; never kill processes you didn't start.
5. **No** `npm install`, no new dependencies, no network, no external assets. Imports allowed: `three` (r170), `three/examples/jsm/*`, your own code. Everything procedural
   (canvas/noise textures, geometry code, WebAudio synthesis).
6. **Determinism.** No `Math.random()` (use `src/core/rng.js`), no `Date.now()/performance.now()` in simulation or visuals — use `dt` and `engine.time`.
7. **Efficiency.** Instancing, shared geometry/material, pooling, zero per-frame allocations in hot paths (reuse Vector3s), ≤ 4 real lights, no full-screen shader loops > 32 iters.
   Whole-game budget at 1080p/3090: CPU ≤ 6 ms, GPU ≤ 10 ms per frame. Your share is in §5.
8. **Final report** (≤ 250 words) as your last message AND saved to `D:\Ascendant\_orchestration\report_<WP>.md`: done / actual public API (if different from §4) /
   known issues / REQUESTS. Screenshots go in `D:\Ascendant\shots\` prefixed `<wp>_`.
9. Shaders: write GLSL in JS template strings. Use **view-space / camera-relative maths only** (never world-space positions in shaders → float precision breaks).
   Custom ShaderMaterials: merge `...engine.shared` into `uniforms`, prepend `SHARED_GLSL` (from `src/core/engine.js`) if you use uTime/uSunDirView/uSunColor.

## 2. Layout & ownership  (all paths under D:\Ascendant\src)
| WP | owner of |
|----|----------|
| A  | `core/*` (engine.js, input.js, pool.js…), `render/hdr.js` + other post/`render/post/*` |
| B  | `world/planet/*` (Planet, terrain-fn.js, terrain.worker.js, chunks, material, biomes, index.js) |
| B2 | `world/surface/*` (flora/rocks/props/ground particles, index.js) |
| C  | `world/atmosphere.js` (replaces stub), `atmo/*` (ocean.js, clouds.js, index.js) |
| D1 | `world/galaxy.js system.js world.js orbits.js names.js index.js` |
| D2 | `sky/*` (sky.js, star.js, belt.js, gasgiant.js, rings.js, farbody.js, warp.js, index.js) |
| E  | `ship/*` |
| F  | `player/*` |
| G  | `combat/*` |
| H  | `game/*`, `ui/*`, `audio/*` |
| I (later) | `showcase/*`, `tools/capture.mjs` |
| Integrator (later) | `main.js` |

## 3. Engine conventions (src/core/engine.js — READ IT; it is small)
* **Units**: meters, seconds, kg, radians. Right-handed. Ship-local frame: forward = −Z, up = +Y, right = +X. Planet-local frame: +Y = north pole; `planet.quat` maps planet-local → universe.
* **Universe vs local.** All gameplay positions ("univ") are double-precision `THREE.Vector3` (JS numbers are doubles) in meters. The three.js scene is
  **camera-relative**: `mesh.position = univ − engine.origin` → use `engine.rel(univ, out)` inside `sync()`. Camera is always at local (0,0,0); `engine.camPos/camQuat/fov` (univ) are the real pose.
  Planet chunks/geometry: vertices local to their own center (small floats); parent transform in doubles. Never put large numbers into float32 attributes/uniforms.
* **Frame**: `engine.step(dt)`: every system `update(dt, engine)` (sim; may be dt=0) → camera pose final (`engine.origin = camPos`) → every system `sync(engine)` (place meshes, set uniforms) → render.
  System order numbers (lower first): input/time 0–9 (A) · world/orbits 10 (D1) · player flight 20 (F) · combat 30 (G) · camera rig 40 (F, writes `engine.camPos/camQuat/fov`) ·
  rendering systems (planet, atmo, surface, sky, fx) 50–80 · UI 90 (H).
* **Async work** (workers, texture bakes): implement `pending()` → number of outstanding jobs; capture waits for 0. Never rely on wall-clock timing for visuals.
* **Depth**: 3 depth passes (far 3e5–3e14, mid 4e2–4e5, near 0.1–6e2), rendered far→near, depth cleared between. Ordinary objects need NO configuration: each pass camera frustum-culls by
  distance, so keep `geometry.boundingSphere` correct and never set `frustumCulled=false`. Sky-like things: `obj.layers.set(LAYER_FAR_ONLY)` (far pass only, may skip culling).
  Don't use MSAA targets (multi-pass); anti-aliasing is a post effect (A).
* **HDR conventions**: scene-referred linear. A white Lambert surface facing the star at the home orbit reads ≈ `uSunColor` (~3.0). Star disks: radiance 2e3–1e4 (bloom does the rest).
  Glowing details (engines, lights, lava, bioluminescence): emissive 4–60. Never clamp colors to 1 in your own shaders. Exposure is auto (A).
* **Lighting**: WP-A adds `engine.sunLight` (DirectionalLight, direction = `engine.sunDirUniv`, color/intensity from `engine.sunColor`) and `engine.hemiLight` (sky/ground ambient), updated each frame.
  three.js materials (ship, props) are lit by those. Custom shaders use `uSunDirView`/`uSunColor` + `ATMOS_GLSL` helpers. In a dev scene use `engine.sunLight` if it exists, else create your own.
* **Events** (`engine.on/emit`): `warp:request {systemId}`, `warp:start`, `warp:arrived {systemId}`, `landed {body}`, `takeoff`, `player:destroyed`, `player:hit {amount}`,
  `enemy:destroyed {entity, loot}`, `loot {kind, amount}`, `upgrade:purchased {id, level}`, `system:entered {systemId}`, `body:approach {body}`.
* **Post fx hooks** (WP-A implements, others write): `engine.post.fx = { warp:0..1, hit:0..1, heat:0..1, fade:0..1 }` (radial warp streak+chromatic / red hit vignette / reentry heat haze / fade-to-black).
* **Factories**: `engine.factories = {}` (A creates). Modules register creators in their `install*` fn; D1's World calls them with optional chaining so any subset works:
  `planet(engine, body)`, `atmosphere(engine, body)`, `ocean(engine, body)`, `clouds(engine, body)`, `surface(engine, body)`, `farbody(engine, body)`, `gasgiant(engine, body)`, `rings(engine, body)`, `star(engine, body)`, `belt(engine, body)`, `sky(engine, systemDesc)`.
  Each returns an object `{ order?, update?, sync?, pending?, dispose }` that World adds to the engine as a system (and disposes when the body is unloaded).
* **Install functions** (called by main.js in this order): `installCore(engine)` (A) · `installSky(engine)` (D2) · `installPlanets(engine)` (B) · `installAtmosphere(engine)` (C) · `installSurface(engine)` (B2) ·
  `installWorld(engine,{seed})` (D1) · `installPlayer(engine)` (F) · `installCombat(engine)` (G) · `installGame(engine)`, `installAudio(engine)`, `installUI(engine)` (H). Ship builders (E) are plain imports.
  Each lives in `src/<dir>/index.js` and must be cheap to call and safe if other modules are absent.

## 4. Interfaces between WPs (names are binding; extra fields allowed)
### 4.1 Descriptors (D1 produces; pure JSON-safe data, deterministic from seeds)
```
SystemDesc { id:number, seed:uint32, name, posLy:[x,y,z], danger:0..1, star:StarDesc, planets:PlanetDesc[] (moons have orbit.parent=planet id), belts:[{inner,outer,count,seed}], skySeed }
StarDesc   { cls:'O'|'B'|'A'|'F'|'G'|'K'|'M', temperature:K, radius:m (6e7..2.5e8), luminosity:rel, color:[r,g,b] linear-ish, power:HDR scalar scale for uSunColor at refDist, refDist:m }
PlanetDesc { id:string, name, seed:uint32, kind:'planet'|'moon', type:'terran'|'ocean'|'desert'|'ice'|'lava'|'jungle'|'crystal'|'toxic'|'barren'|'gas',
  radius:m (rocky 8e5..4e6; gas 2e7..7e7), gravity:m/s², rotationPeriod:s, axialTilt:rad,
  orbit:{parent:null|id, a:m (4e9..8e10 around star; 5e6..4e7 for moons), e, inc, node, peri, M0, period:s},
  terrain:{ amplitude:m (3e3..1.4e4 high), seaLevel:m|null (height above base radius), roughness:0..1, continents:0..1 },
  climate:{ temp:0..1, humidity:0..1, ice:0..1, volcanism:0..1, life:0..1 },
  atmosphere:null|{ height:m, pressure:0..2, rayleigh:[r,g,b] (1/m, Earth≈[5.8e-6,13.5e-6,33.1e-6]), mie:1/m, mieG, scaleH:{r:m,m:m}, tint:[r,g,b] },
  clouds:null|{ coverage:0..1, altitude:m, thickness:m, color:[r,g,b], speed },
  ocean:null|{ color:[r,g,b], deep:[r,g,b], clarity:0..1, foam:0..1 },
  rings:null|{ inner:m, outer:m, tilt:rad, color:[r,g,b], opacity:0..1, seed }, palette?:[[r,g,b]...] }
```
### 4.2 World (D1) → `engine.world`
```
world.galaxy: Galaxy { seed, count, stars: { pos:Float32Array(3n) (ly), color:Float32Array(3n), id:Uint32Array }, system(id)->SystemDesc, near(posLy, radiusLy)->ids[], nameOf(id) }
world.system: SystemRuntime|null { desc, bodies:Body[] }     world.bodies: Body[]  (star + planets + moons of current system)
Body { id, kind:'star'|'planet'|'moon', desc, centerUniv:Vector3, velUniv:Vector3, quat:Quaternion, radius:number, parts:{ planet?, atmosphere?, ocean?, clouds?, surface?, farbody?, gasgiant?, rings? } }
await world.enterSystem(id, { arrive:'outer'|'planet:<index>'|'star', altitude?:m })   // builds runtime, emits 'system:entered', calls engine.player.teleport near arrival
world.nearestBody(posUniv) -> { body, dist, altitude } | null        // altitude above sea level/terrain: uses body.parts.planet.surfaceAt when loaded, else radius
world.gravityAt(posUniv, out:Vector3) -> out (m/s²)     world.atmosphereAt(posUniv) -> { density:0..1, body }     world.sunDirAt(posUniv, out)
world.pickHome() -> { systemId, planetIndex }            // a gorgeous start: terran/ocean planet with atmosphere, clouds, oceans
```
Bodies far from the camera use a cheap `farbody` (D2) + `gasgiant`; as the camera approaches (< ~40 radii) the full `planet/atmosphere/ocean/clouds/surface` parts are created, and the farbody fades/disposes — seamlessly (no pop).
### 4.3 Planet (B) — `src/world/planet/index.js`
```
class Planet { constructor(engine, body)  // body.desc is PlanetDesc
  group:THREE.Group; terrain:TerrainFn
  update(dt, engine)   // LOD select from camera position in planet-local frame (engine.camPos - body.centerUniv, rotated by body.quat^-1)
  sync(engine)         // group.position = engine.rel(body.centerUniv); group.quaternion = body.quat
  pending():number ; dispose()
  heightAt(dirLocalUnit:Vector3):number          // meters ABOVE desc.radius (terrain, ignoring sea)  — same function the workers use
  surfaceAt(posUniv:Vector3, out={}) -> { altitude (above max(terrain,sea)), groundAlt (above terrain), seaAlt|null, normal:Vector3 (univ), up:Vector3 (univ), biome:int, onWater:boolean }
}
// src/world/planet/terrain-fn.js — PURE JS (no three import; usable in workers & Node):
export function createTerrainFn(desc) -> { height(x,y,z) /*unit dir -> m above radius*/, biome(x,y,z,h)->{id,temp,hum,slope?}, BIOMES:[{id,name,color:[r,g,b],emissive?}] }
```
B must deliver `terrain-fn.js` FIRST (≈15 min): B2, F, D1 depend on it.
### 4.4 Atmosphere GLSL (C) — exported from `src/world/atmosphere.js`: `ATMOS_GLSL` string providing (see stub; keep signatures)
`vec3 asc_aerial(vec3 color, vec3 viewPos)`, `vec3 asc_sunTransmittance(vec3 viewPos)`, `vec3 asc_skyAmbient(vec3 viewPos, vec3 normalView)`.
C also sets the shared atmosphere uniforms for the nearest atmospheric body every frame (C owns their names; they live in `engine.shared`, which terrain/ocean/clouds shaders spread into `uniforms`). Classes (constructed by factories): `AtmosphereSystem`, `Ocean`, `CloudLayer`.
### 4.5 Ship (E) — `src/ship/index.js`
```
buildPlayerShip({ tier:1..5, seed, livery? }) -> ShipModel ; buildEnemyShip(kind:'drone'|'fighter'|'gunship'|'cruiser', seed) -> ShipModel ; makeShipEnvironment(renderer) -> THREE.Texture (PMREM for scene.environment)
ShipModel { group:THREE.Group (≈ meters; player tier1 ≈ 26 m long, tier5 ≈ 40 m), length, radius, hardpoints:[{pos:Vector3,dir:Vector3,type:'gun'|'missile'}], engines:[{pos,dir,size}],
  cockpitEye:Vector3, chaseOffset:Vector3 (camera offset behind/above), gearHeight:number,
  setThrottle(0..1), setBoost(bool), setGear(0..1), setShield(0..1), hitShield(dirLocal:Vector3, strength), setDamage(0..1), setLights(bool), update(dt, engine), dispose() }
```
### 4.6 Player/flight (F) → `engine.player`
```
player.ship = { pos:Vector3(univ), vel:Vector3(univ m/s), quat:Quaternion (ship→univ), angVel:Vector3, mode:'combat'|'cruise'|'atmo'|'landed'|'warp'|'dead', throttle, boosting, gearDown, speed, altitude, nearest:{body,dist,altitude}|null }
player.stats = { hull,hullMax, shield,shieldMax, energy,energyMax, warpCharge }          player.model:ShipModel      player.camera:{ mode, setMode(name, fn?), shake(a) }
player.teleport(posUniv, quat?, velUniv?) · player.damage(amount, dirLocal?) · player.respawn() · player.setTier(n)
player.autopilot = { goTo(posUniv,{speed}), descendTo(body, lat, lon, alt, {speed}), orbit(body, alt, rate), hover(), release() }   // deterministic scripted control for the showcase
Input comes from `engine.input` (A): actions thrustFwd thrustBack strafeL strafeR up down rollL rollR pitch yaw boost brake fire1 fire2 target gear map upgrades pause assist cruise warp interact camera;
`engine.input.inject({action:value})` lets scripts drive the ship.
```
Seamless descent rule (F): in cruise near a body, speed cap = clamp(altitude × 0.35, 40, vmax) so approach is smooth from 1e9 m to the ground; auto-switch cruise→atmo below ~80 km; gravity from `world.gravityAt`; atmosphere drag from `world.atmosphereAt`.
### 4.7 Combat (G) → `engine.combat`
```
Entity { id, team:'player'|'enemy'|'neutral', kind, pos:Vector3(univ), vel:Vector3, quat, radius, hp,hpMax, shield,shieldMax, model:ShipModel|null, dead }
combat.entities:Set<Entity>; combat.spawnWave({center:Vector3, count, kinds:string[], difficulty:0..1}); combat.fire(ownerEntityOrPlayer, group:'primary'|'secondary');
combat.damage(entity, amount, {source, point}); combat.nearestHostile(pos, maxDist)->Entity|null; combat.fx:{ explosion(posUniv,size,color?), sparks(posUniv,dirUniv,n), muzzle(posUniv,dirUniv), shieldHit(entity,dirUniv) };
combat.setLoadout(ids:string[]) ; combat.clear()
```
### 4.8 Game/UI/Audio (H)
```
engine.game = GameState { credits, resources:{ore,crystal,salvage,data}, tier:1..5, upgrades:{id:level}, visited:Set<number>, kills,
  UPGRADES:[{id,name,desc,maxLevel,cost(level)->{credits,resources?},requires?,apply(stats)}], canAfford(id), buy(id)->bool, mods() -> {speed,shield,hull,damage,warpRange,energy,...}, save(), load() }
engine.ui = { showMenu('title'|'pause'|'upgrades'|'map'|null), hud:{show(bool)}, toast(text) } ; GalaxyMap uses engine.world.galaxy and emits 'warp:request'
engine.audio = { init() /*after user gesture*/, play(name,opts), setEngine(throttle,speed), setMusic(mood:'space'|'atmo'|'combat'|'calm'), setMuted(bool) }
```

## 5. Work packages — what "done" means
**A · Core/HDR** — Keep engine API stable. Deliver FIRST (≤10 min): `engine.factories={}`, `engine.sunLight`, `engine.hemiLight`, `engine.post.fx`, `installCore`. Then `render/hdr.js`: physically-based dual-filter **bloom**
 (energy conserving, strength≈0.05–0.25), **auto-exposure** (eye adaptation, ~0.6 s; works from deep space to bright snow), filmic **tone mapping** (compare ACES-fit / AgX / Neutral by screenshot, pick the best, keep highlights hue-stable),
 subtle color grade, vignette, edge chromatic aberration, film grain, dither, **FXAA/SMAA-class AA**, lens-flare/ghosts + anamorphic streak for very bright sources, optional god-rays; fx hooks (warp/hit/heat/fade); quality presets (`engine.setQuality('ultra'|'high'|'medium')`).
 `input.js` (keyboard+mouse+pointer-lock+gamepad action map, `inject()`), `pool.js`, perf overlay (F3). Budget GPU ≤ 2.5 ms @1080p. Dev scenes `a_*.dev.js` (e.g. HDR test with bright emissives + gradient + sun disk).
**B · Planet terrain** — cube-sphere quadtree LOD, 33×33 chunk grids + skirts, worker pool (`terrain.worker.js?worker`), deterministic. Split on screen-space error; keep parent until its 4 children are ready (never holes/popping); horizon+frustum culling;
 camera from 3e7 m (whole planet) to 2 m above ground, continuous, no precision jitter. Terrain: continents/ocean basins/mountain ranges/ridged peaks/canyons/craters per type, up to ~14 octaves so ground detail is crisp; per-vertex temp/humidity/slope/height → fragment shader biome palette
 (≥8 biomes per terran planet: ocean floor, beach, grassland, forest, jungle, savanna/desert, rock, tundra, snow, ice, volcanic…) with macro/meso/micro detail, slope rock, snowline, wet shore, lava/crystal/bioluminescent emissives on alien types; 9 archetypes (`type`) that look unmistakably different.
 Lighting via `uSunDirView/uSunColor` + `ATMOS_GLSL`. Budget: ≤ 450 draws, ≤ 3 ms CPU, workers do the heavy lifting, ≤ 4 chunk uploads/frame. Deliver `terrain-fn.js` first. Dev scenes `b_*.dev.js` (planet from space, from orbit, at 100 m, at 3 m; all types; `--bench`).
**B2 · Surface life** — instanced flora/rocks/crystals/props placed deterministically by hashed cells around the camera when altitude < ~2 km, using `planet.terrain` (height/biome), per-biome kits (conifers/broadleaf/grass, cacti/spires/dunes rocks, ice shards, glowing alien fungi/tendrils/orbs, lava vents/basalt, crystal clusters, boulders),
 procedural geometry (low-poly + normal/emissive tricks), wind sway in vertex shader, HDR bioluminescence, distance LOD/fade, density by quality. Ground particles (dust/pollen/snow/ash/spores). Main-thread budget ≤ 1.5 ms (spread over frames). Dev scenes `b2_*.dev.js`.
**C · Atmosphere/Ocean/Clouds** — Physically-based single-scattering atmosphere (Rayleigh+Mie+ozone-ish), LUT-accelerated, correct from space (limb glow, terminator, sunset) and inside (sky gradient, sun glow, horizon haze) with continuous transition; alien tints from desc; `ATMOS_GLSL` per §4.4;
 ocean with sun glint, fresnel sky reflection, depth absorption, shoreline foam, animated waves near camera; layered volumetric-looking clouds (≤12 raymarch steps, lit, shadowed, fly-through fog), optional cloud shadows. Budget GPU ≤ 2 ms. Dev scenes `c_*.dev.js` (a stub terrain sphere is fine for testing).
**D1 · Galaxy/World** — pure-data generators (seeded, Node-testable): galaxy (~6000 stars in a spiral, names, classes, danger), systems & planets per §4.1 (type by temperature/frost line, believable sizes, atmospheres/oceans/clouds/rings/moons, climate), Kepler orbits (time scale), `World` per §4.2 incl. lazy part creation via `engine.factories` with graceful fallbacks, `pickHome()`.
 `names.js`. Provide `world.galaxy.stars` typed arrays for the map. Dev scene `d1_*.dev.js` using simple colored spheres if factories are missing.
**D2 · Sky/Stars/Belts/Gas giants/Warp** — procedural background (HDR starfield with magnitude/colour distribution, Milky-Way band with dust lanes, per-system nebulae, distant galaxies), star renderer (limb-darkened disk, granulation, corona, flare hook; **sets `engine.sunDirUniv` and `engine.sunColor`** from star power & distance), asteroid belts (instanced rocks, LOD,
 `belt.nearby(pos,r)`), gas giants (banded flow shader, storms, limb scatter), rings (shadowed/translucent), `farbody` (cheap lit sphere with atmosphere glow for distant rocky planets/moons), `engine.warp` hyperspace tunnel (`start()/stop()/progress`, uses `engine.post.fx.warp`). Dev scenes `d2_*.dev.js`.
**E · Ships** — see §4.5. Player ship must look **extremely futuristic and extremely detailed**: lofted fuselage, wings/nacelles/intakes, panelled hull with procedural normal/roughness/emissive maps, instanced greeble detail, HDR emissive light strips, glass canopy with fresnel + visible cockpit, animated landing gear, engine plasma (additive, HDR), RCS puffs, hex-grid shield shader with hit ripples,
 weapon hardpoints, blinking nav lights. 5 tiers: tier1 sleek scout → tier5 'ascendant' (larger, more complex, floating energy ring segments). Enemies: drone (swarm), fighter, gunship, cruiser — same design language, readable silhouettes (hostile = red/orange accents).
 Budget: player ≤ 60k tris, ≤ 14 draws; enemies ≤ 6k tris, instancing-friendly. `makeShipEnvironment` gives PMREM for metals. Dev scenes `e_*.dev.js` with beauty shots from several angles.
**F · Player/Flight/Camera** — see §4.6. 6-DOF flight with flight-assist, thrust/boost/brake, rotation rates tuned for fun; modes combat/cruise/atmo/landed/warp; seamless descent rule; gravity, drag, reentry plasma shell + `post.fx.heat`, ground collision via `planet.surfaceAt`, landing gear logic, touchdown/takeoff, crash damage;
 camera rig (chase w/ spring + speed FOV, cockpit, orbit, cinematic callback mode; shake); warp controller (`warp:request` → spool → `engine.warp` → `world.enterSystem` → arrive); scripted `autopilot`. Must work with stub world/planet (fallback: spherical body with `radius`). Dev scenes `f_*.dev.js`.
**G · Combat/FX** — see §4.7. Pooled, instanced projectiles (plasma bolts, beams, homing missiles), spatial-hash collisions, shields/hull, enemy AI (drone swarms, fighters with lead-targeting & evasion, gunships, cruisers with turrets), wave director scaled by `system.danger`, loot drops (credits/ore/salvage), HDR FX (explosion fireball+shockwave+debris, sparks, muzzle flash, shield ripple, trails) as instanced billboards/points. CPU ≤ 2 ms @ 60 enemies+bolts. Dev scenes `g_*.dev.js`.
**H · Game/UI/Audio** — see §4.8. Holographic sci-fi HUD (speed, altitude, throttle, shield/hull/energy, target brackets+reticle, radar, compass/horizon, warnings, mode readout) as DOM/CSS or 2D canvas (update ≤ 20 Hz, no layout thrash), title/pause/upgrade/settings menus, galaxy map (3D starfield view with route/selection, `warp:request`), 5-tier upgrade tree
 (hull, shield, engines, weapons, warp range, scanner, cargo; ship tier unlocks), save/load (try/catch localStorage), procedural WebAudio (engine rumble by throttle, lasers, explosions, warp whoosh, reentry roar, UI blips, adaptive ambient music). Dev scenes `h_*.dev.js`.
**I · Showcase/Capture (later)** and **Integrator (later)** get their own briefs.
