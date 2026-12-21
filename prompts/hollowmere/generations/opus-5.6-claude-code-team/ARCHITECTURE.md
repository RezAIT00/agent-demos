# ARCHITECTURE

Photoreal voxel sandbox. Raw WebGPU + WGSL, plain ES modules, no engine, no build step, no runtime dependency. Working title / game name: **Hollowmere**.

## 1. Conventions
- Right-handed, **Y up**, 1 unit = 1 metre = 1 block. Block (x,y,z) fills [x,x+1). World height 0..255, sea level 64 (water surface at y = 64.88: a water block whose upper neighbour is not water has its top at +0.88).
- **World space** = JS doubles. **Render space (RS)** = world - `F.origin` (origin.xz = multiple of 32 near the camera, origin.y = 0). All GPU positions are RS. World noise and texture coordinates = RS + `F.originWrap` (origin mod 4096).
- Yaw 0 looks toward -Z, yaw grows turning RIGHT (toward +X), pitch up is positive, radians. forward = (sin yaw * cos pitch, sin pitch, -cos yaw * cos pitch).
- **Light unit "hn" = 100 cd/m2** for radiance and 100 lux for illuminance. Noon sun ~ 1000 perpendicular, clear blue sky ~ 40-80, full moon ~ 0.004-0.008 (slightly boosted), torch luminous intensity ~ 0.6-1.2 hn*m2, lava radiance ~ 60. HDR buffers are rgba16float in hn, never pre-exposed. Exposure happens only in post (and `exposureBuf[0]`).
- Reversed-Z, infinite far plane, near 0.05: depth 0 = sky, compare 'greater'. `linearDepth(d) = near/d`.
- Colours: linear Rec.709 in shaders. Albedo of natural materials 0.02-0.9, vegetation around 0.03-0.12 (dark! greens in photos are much darker and less saturated than CG artists think), snow 0.85.
- No flat ambient anywhere. Indirect light comes from `probeDiffuse` / `probeAmbient` / `skyRadiance`.

## 2. Files and owners (nobody edits another owner's file; ask or work around)
| Path | Owner | What |
|---|---|---|
| `src/gpu/*`, `src/render/*`, `src/main.js`, `src/shots.js`, `index.html` (canvas+boot only), `server.mjs`, `tools/browser.mjs`, `tools/shoot.mjs` | lead | device, group 0, G-buffer, block drawing, shadows, GI probes, tracing, denoise, reflections, TAAU, frame loop, test hooks |
| `src/world/*`, `assets/materials/*`, `assets/plants/*`, `tools/a_*`, `test/a_*` | agent A | terrain, streaming, workers, face lists, voxel volume uploads, block info, PBR texture arrays, leaves, grass, clutter, far terrain |
| `src/sky/*`, `tools/b_*`, `test/b_*` | agent B | atmosphere, clouds, fog/volumetrics, water+glass+ice surface pass, rain/snow, env/time/weather state, exposure, bloom, DOF, tone mapping |
| `src/game/*`, `assets/audio/*`, `assets/game/*`, `Play.cmd`, `launcher/*`, `README.md`, `tools/c_*`, `test/c_*` | agent C | player, mining, items, crafting, creatures, models of special blocks, hands, HUD/menus, audio, saves, settings, launcher |
| `CREDITS.md` | lead merges | each agent writes `docs/credits_<a|b|c>.md` (asset, CC0 page URL) |

## 3. Group 0 (`src/gpu/common.wgsl.js`, `src/gpu/scene.js`)
Every scene shader = `COMMON_WGSL + (GBUF_WGSL) + own code`, pipeline layout `[scene.layout, own...]`, `pass.setBindGroup(0, scene.group)`; in the foliage shadow pass use `scene.shadowGroup`. READ `src/gpu/common.wgsl.js` and `src/gpu/frame.js`: bindings, `F` fields, helpers (`trace`, `probeDiffuse`, `probeAmbient`, `keyVisibility`, `foliageShadow`, `cloudShadow`, `blueNoise`, noise, BRDF, `viewDir`, `rsFromDepth`).
Producers hand their resources to the scene once (or when recreated): `scene.set(name, resource)` with names `voxTex voxL1 voxL2 blocks matAlbedo matNormal farHeight farColor` (A), `skyView transmittance cloudShadow skySH exposure` (B). A pass that WRITES one of these must not have group 0 bound (use own bind groups with a copy of `frameBuf`: `scene.frameBuf` is a uniform buffer you can bind as `var<uniform> F: Frame` using FRAME_WGSL).
`gpu` helper object: `src/gpu/gpu.js` (`gpu.module/buffer/storage/uniform/tex/layout/group/compute/render/genMips/timers.span(name)`).

## 4. Frame order (`src/render/renderer.js`)
1. `env.update(dt)` -> frame uniforms. `world.update(cam, dt)` (uploads, budget < 2 ms CPU per frame). `game.update(dt)`.
2. `atmo.update(enc)` LUTs, sky SH, cloud shadow map.
3. culling compute: blocks (lead), `world.foliage.cull(enc)` (A).
4. foliage shadow map, 2 cascades, 2048^2 layers: `drawer.drawShadow(pass, cascade)` for every drawer that has it (leaves, grass near, creatures, specials). Cube blocks are NOT drawn there, they are ray traced.
5. G-buffer pass (one render pass): `drawer.drawGBuffer(pass)` for blocks (lead), foliage + far terrain (A), models/creatures/debris/hands (C).
6. probe update, light tracing, denoise, reflections, resolve -> `hdr` (rgba16float, internal size). Sky pixels = `skyBackground(dir)` (lead).
7. `atmo.renderAfterOpaque(enc, T)` (B): water/glass/ice surfaces, then clouds + fog + aerial perspective, then rain/snow.
8. TAAU -> `hdrOut` (rgba16float, output size) (lead).
9. `post.render(enc, {hdr: hdrOut, depth, canvasView, outW, outH})` (B): exposure, bloom, DOF in photo mode, tone map, grade, dither.
`T` = {hdr, hdrCopy, depth (depth32float, writable), depthCopy, velocity (rg16float), gb0, gb1, gb2, w, h}. hdrCopy and depthCopy hold the opaque scene when B is called.

## 4b. How the light works (`src/render/light.js`, `taa.js`)
- **World for rays**: 512 x 256 x 512 one-metre voxels in a 3D texture that wraps around as you move, plus two coarser occupancy levels. `trace()` walks it with a 3-level DDA in compute shaders. No hardware ray tracing is needed.
- **Sun and moon**: one shadow ray per pixel per frame inside the sun's real disc, so shadows are sharp at the foot and soften with distance. Leaves and grass use a 2-cascade shadow map, tested first because it is cheaper. A short screen-space march adds contact shadows.
- **Bounce light**: four nested grids of 64^3 light probes (1, 2, 4 and 8 m apart, first-order spherical harmonics) are refreshed a slice per frame with 12 rays each. Every pixel also traces one short gather ray (half of the pixels per frame on High) and reads the probes where that ray lands. That is what makes caves dark, leaves throw green light, and red rock tint its shadows.
- **Placed lights**: torches, lanterns, kilns and glowing ore are picked at random by their share of the light and shadowed with a ray.
- **Old light must go**: stored light normally averages over 20 to 40 updates. At dusk daylight falls a millionfold in about two minutes, so the averaging speed follows the sun's height. A jump from day to night clears the probes, a teleport refreshes them three times faster for 70 frames, a changed block refreshes the probes around it.
- **Noise**: temporal accumulation (history rejected by depth, surface class and neighbourhood range), then 3 or 4 a-trous passes guided by depth, normal and variance. Colour is multiplied in afterwards, so textures stay sharp.
- **Upscaling**: the scene is drawn at 0.5 to 0.85 of the output size with a jittered camera and rebuilt at full size from history. Things that move away leave no trail because their history is thrown out when it no longer fits.
- **Photo mode** freezes the world and keeps averaging frames; the same path renders 2x and 4x pictures.

The main loop (`src/main.js`) lets at most three frames wait for the graphics card. Without this the browser can queue many frames in bursts, which adds lag between hand and picture and makes frame times uneven.

## 5. G-buffer (`src/render/gbuffer.js`)
| target | format | content |
|---|---|---|
| gb0 | rgba8unorm-srgb | albedo rgb, a = material AO |
| gb1 | rgba16float | octahedral shading normal xy, roughness (perceptual), free |
| gb2 | rgba8uint | class + geometric face index<<4, metal, translucency, log emissive |
| velocity | rg16float | uvPrev - uv, no jitter |
| depth | depth32float | reversed-Z |
Fragment entry returns `packG(surf, velocityOf(posRS, prevPosRS))`. Drawer pipelines: `gpu.render(label,{code,layouts,targets:GB.targets,depth:GB.depthState,cull})`; shadow: `{targets:null, fs:.., depth:GB.shadowState}` with vertex output `F.shadowVP0/1 * pos`. Alpha tested geometry uses `discard`.

## 6. World (A) `src/world/world.js`
```js
class World {
  constructor({ gpu, scene, seed, options })      // options: {viewDist: 240, texSize: 2048|1024}
  async init(onProgress)                          // loads textures/plants, starts workers. onProgress(0..1, label)
  update(camPos /*[x,y,z] world doubles*/, dt)    // streaming, uploads
  getBlock(x,y,z) -> id;   setBlock(x,y,z,id)     // sync. setBlock updates volume + L1/L2 at once, remeshes the touched sections the same or next frame, records the edit
  isLoaded(x,z) -> bool; loadedFraction(radius) -> 0..1
  heightAt(x,z) -> y of the highest non-air, non-leaf block + 1 (works for unloaded columns via the generator)
  biomeAt(x,z) -> {name, temperature, humidity}
  raycast(origin, dir, maxDist, {fluids:false}) -> {x,y,z,id,face:[nx,ny,nz],t,point} | null
  findSpot(kind) -> {pos:[x,y,z], yaw, pitch}     // deterministic search from the generator for: 'spawn','forest_floor','backlit_canopy','dawn_valley','canyon','lake','cave','alpine','coast','birch','waterfall'
  getLights(camPos, max) -> [{x,y,z,id}]          // emissive blocks near the camera (torch, lantern, lamp, lumen_ore, furnace_lit, exposed lava thinned out)
  getEdits()/loadEdits(obj)                       // JSON friendly, for saves
  onSection = (cx,cy,cz,{opaque:Uint32Array, fluid:Uint32Array, specials:Uint32Array}|null) => {}   // 32^3 sections, cx=floor(x/32). null = unloaded. Several listeners: world.listeners.push(fn)
  onBlockChange listeners: world.changeListeners.push((x,y,z,oldId,newId)=>{})
  drawers: [foliage, far]                         // objects with cull(enc)?, drawShadow(pass,c)?, drawGBuffer(pass)
}
```
Face word (u32): `x | y<<5 | z<<10 | face<<15 | id<<18` with x,y,z local 0..31, face 0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z, id 8 bits, bits 26..31 free. One word per visible 1x1 face (no greedy merging: the lead renders every near face as a displaced grid). `opaque` = faces of FLAG.SOLID blocks not covered by another SOLID block. `fluid` = faces of TRANSLUCENT blocks (water, ice, glass, waterfall) toward a non-solid neighbour of another id. `specials` = `x|y<<5|z<<10|id<<18` for SPECIAL blocks (torch, lantern, doors, chest, workbench?, bedroll, ...). Leaves are drawn only by A's foliage.
Voxel volume 512x256x512 r8uint, toroidal. Columns farther than viewDist are cleared to 0. `BlockInfo` struct: see common.wgsl.js (80 bytes, 256 entries).
Material arrays: `matAlbedo` (srgb, a = displacement height), `matNormal` (normal xy, roughness, AO), same size, full mips, <= 48 layers. `BlockInfo.texScale` = metres covered by one repeat (typically 2), `dispAmp` metres of relief (0.02-0.08), `bevel` edge rounding radius metres (0.02-0.07).
Far terrain: `farHeightTex` r32float array + `farColorTex` rgba8unorm array (clip levels), used by `farShadow`, `farTrace` in `far.wgsl.js`, drawn as class CLASS_FAR, 240 m .. 8 km.

## 7. Sky, water, camera (B)
```js
class Env { constructor(); timeOfDay (0..24 h); dayLength seconds (default 1200); paused; weather target; setTime(h); setWeather(name, instant)  // 'clear','fair','cloudy','overcast','rain','storm','snow','mist'
  update(dt, camPos, biome); fill(frameUniforms) }                 // sets sun*, moon*, key*, wind*, wetness, puddle, snow, rain, cloudCover, fogDensity, mist, lightning, starVis
class Atmosphere { constructor({gpu, scene}); async init(); resize(w,h); update(enc, env); renderAfterOpaque(enc, T); setSection(cx,cy,cz,fluidFacesOrNull) }
class Post { constructor({gpu, scene}); async init(); resize(outW,outH); render(enc, {...}); settings }
```
Sun path: latitude about 45, sun never at zenith; sunrise 6:00, sunset 18:00 on +X -> -X.

## 8. Game (C) `src/game/game.js`
```js
class Game { constructor({ gpu, scene, world, env, atmo, post, renderer, camera, ui: HTMLElement })
  async init(onProgress); update(dt)  // input, physics, creatures, writes camera {pos:[x,y,z] (eye, world), yaw, pitch, roll, fov (vertical, radians)}
  drawers: []                         // specials, creatures, debris, hands
  dynamicLights: [{x,y,z,color:[r,g,b],radius}]   // held torch etc., world coords, hn*m2
  setShot(shot)                       // freeze input, hide HUD unless shot.hud, place player
  onResize(w,h); quality, settings }
```
`camera` is a plain object owned by main.js. `renderer.settings` = {preset:'performance'|'high'|'ultra', renderScale, ...}; `renderer.setPreset(name)`; `renderer.photo = {on, accum, ...}`; `renderer.capture({scale}) -> Promise<Blob>`; `renderer.stats` = {fps, frameMs, gpuMs, passes:{name:ms}, faces, ...}.

## 9. Test hooks
- `tools/browser.mjs` drives headless Chrome. ALWAYS run it through `node {{GPU_QUEUE}}/turn.mjs --name <agent> -- node tools/<your script>.mjs`, under 60 s per turn.
- `tools/shoot.mjs --shots a,b --size 1920x1080 --out test/out/x` renders fixed views of the real game via `index.html?shot=<name>`; `window.__vx` = {ready, frame, setShot(name|object), world, env, game, renderer, camera, errors}.
- Shot object: `{pos:[x,y,z], yaw, pitch, time, weather, fov (deg vertical), warm (frames), hud:false, spot:'canyon' (use world.findSpot)}`.

## 10. Frame budget, measured
RTX 4070 Ti, High preset, 5120x1440 output, moving through the start valley with the whole game running. GPU timestamp queries. Written by `tools/budget.mjs` from `docs/perf.txt`, which also holds what else was using the GPU.

| pass | budget ms | measured ms |
|---|---|---|
| sky tables, cloud shadow, sky light | 0.40 | 0.41 |
| block culling | 0.10 | 0.01 |
| foliage culling | 0.20 | 0.01 |
| foliage and model shadow maps | 0.80 | 0.55 |
| G-buffer: blocks, foliage, far land, models | 3.00 | 2.40 |
| light probes | 1.50 | 2.11 |
| sun and bounce rays per pixel | 3.50 | 5.13 |
| temporal and spatial denoise | 2.00 | 0.74 |
| reflections | 0.80 | 0.08 |
| combine light and colour | 0.20 | 0.18 |
| water, glass, ice, waterfalls | 0.60 | 0.02 |
| cloud ray march | 0.40 | 0.12 |
| cloud upscale | 0.40 | 0.04 |
| fog volume | 0.60 | 0.26 |
| fog and aerial perspective | 0.10 | 0.08 |
| rain, snow, spray | 0.20 | 0.04 |
| temporal upscale to output size | 1.40 | 0.43 |
| exposure | 0.05 | 0.04 |
| bloom | 0.30 | 0.24 |
| depth of field (photo mode only) | 0.00 | 0.00 |
| tone map, sharpen, grade | 0.40 | 0.25 |
| **sum** | **16.9** | **13.1** |

Frame rates (uncapped, three runs each):

- 5120x1440 high runs 70/72/80 fps, median run 71.6 fps, 1% low 51.1 fps, p99 19.6 ms, worst 19.9 ms, over 25 ms: 0 of 423, gpu 12.5/13.7/12.9 ms, cpu 0.38 ms, internal 2730x768
- 5120x1440 performance runs 90/90/100 fps, median run 90.3 fps, 1% low 51.4 fps, p99 19.5 ms, worst 69.9 ms, over 25 ms: 2 of 537, gpu 10.0/10.4/9.9 ms, cpu 0.35 ms, internal 2202x620
- 5120x1440 ultra runs 35/36/43 fps, median run 35.6 fps, 1% low 27.2 fps, p99 36.8 ms, worst 37.3 ms, over 25 ms: 100 of 217, gpu 24.7/28.2/26.0 ms, cpu 0.49 ms, internal 3742x1052
- 2560x1440 high runs 93/97/102 fps, median run 96.6 fps, 1% low 51.4 fps, p99 19.4 ms, worst 20.8 ms, over 25 ms: 0 of 563, gpu 9.9/10.2/9.2 ms, cpu 0.55 ms, internal 1590x894
- 1920x1080 high runs 109/113/116 fps, median run 112.5 fps, 1% low 51.8 fps, p99 19.3 ms, worst 20.0 ms, over 25 ms: 0 of 644, gpu 8.2/8.8/7.4 ms, cpu 0.36 ms, internal 1334x750
- 2560x1440 performance runs 114/120/131 fps, median run 120.2 fps, 1% low 51.7 fps, p99 19.3 ms, worst 19.8 ms, over 25 ms: 0 of 688, gpu 7.3/7.7/7.5 ms, cpu 0.32 ms, internal 1282x722
- 2560x1440 ultra runs 49/49/62 fps, median run 49.3 fps, 1% low 27.6 fps, p99 36.2 ms, worst 36.8 ms, over 25 ms: 23 of 303, gpu 16.5/19.7/18.2 ms, cpu 0.40 ms, internal 2180x1226
- 1920x1080 performance runs 132/135/136 fps, median run 135.1 fps, 1% low 52.5 fps, p99 19.1 ms, worst 19.7 ms, over 25 ms: 0 of 720, gpu 6.5/7.0/5.9 ms, cpu 0.30 ms, internal 1076x604
- 1920x1080 ultra runs 63/66/69 fps, median run 65.7 fps, 1% low 51.4 fps, p99 19.5 ms, worst 19.8 ms, over 25 ms: 0 of 378, gpu 15.1/15.4/14.9 ms, cpu 0.38 ms, internal 1828x1028
- steady test 5120x1440 high, walking pace, turning: 76.4 fps, median 12.0 ms, 1% low 55.1 fps, worst 19.1 ms, over 25 ms: 0 of 534
- steady test 5120x1440 high, flying 20 m/s, new land loading: 124.8 fps, median 6.0 ms, 1% low 79.8 fps, worst 16.0 ms, over 25 ms: 0 of 999

CPU main thread target: 5 ms per frame or less, at most 2 column uploads and 2 unloads per frame, no hitch over 25 ms.

## 11. Known limits
- Ultra runs below 60 fps at 5120x1440 (36) and 2560x1440 (49) on an RTX 4070 Ti. High is the default.
- The sound was only measured (levels, peaks); nobody has listened to it.
- Trees farther than the detailed range are plain cones and domes, and distant terraces read as straight lines.
- While the camera turns and slides at once, grass about 8 to 12 m away is a little softer than the rest.
- Rain is hard to see in front of bright water or sky. Reflections of things outside the picture are simplified on water.
- A few single blocks can float on thin mountain peaks (0 to 27 per 128 m square in the seeds checked).
- Choosing viewpoints for a new seed takes 1 to 2 seconds of the loading time, up to about 6 for the alpine one.
- `tools/lint.sh` compiles every shader without a graphics card, but pipelines that use the scene layout (28 textures) are only checked in the browser.
