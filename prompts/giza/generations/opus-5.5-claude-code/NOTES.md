# Giza, c. 2560 BC: the Great Pyramid under construction

A floating voxel-diorama island of the Giza plateau at dawn, built procedurally in one self-contained three.js page, plus a deterministic 14 s capture.

| File | What it is |
|---|---|
| `giza.html` | The whole scene, about 2,100 lines. The only external dependency is three.js **0.170.0** (core plus `examples/jsm`), loaded from jsDelivr through an import map. There are no models, textures, HDRIs or fonts. |
| `giza.mp4` | 1280x720, 30 fps, 420 frames, exactly 14.000 s. H.264 High, yuv420p, CRF 16, `+faststart`, no audio. 28.7 MB. |
| `stills/` | Four PNG frames extracted from the MP4, at 0.5 s, 4.5 s, 9.0 s and 13.9 s. |
| `render/render.mjs` | The deterministic capture driver: playwright-core driving Edge, with frames piped to ffmpeg. |

Open `giza.html` normally and it plays the 14 s animation live, looping and letterboxed to 16:9. `window.renderAt(t)` poses everything for time `t` (in seconds) and renders exactly one frame. There is no wall-clock dependence.

## What's in the scene

**Island**
- A superellipse slab, in river-aligned (u,w) voxel coordinates, made of about 98k exposed voxels.
- Strata from top to bottom:
  - pale limestone beds with darker partings
  - golden sandstone
  - dark Nile-mud bands
  - deep rock tapering into jagged spikes
- The sand surface is mottled, with pale outcrops and gravel patches.

**Nile in flood**
- Green-brown water with flow streaks and wave normals.
- A stone-lined harbour basin, and a canal cut toward the valley temple.
- The river spills over the front rim as a two-layer animated waterfall curtain, with lip spray, mist and haze sheets over the river.

**Riverbank**
- 96 date palms in groves, papyrus, and emmer fields (green, ripening and flooded plots).
- A mud-brick workers' town built from a block plan:
  - houses
  - bakeries with bread-oven domes, glowing mouths and smoke
  - breweries, granaries and a cattle pen

**Quarry** (south of the pyramid)
- A stepped pit cut into the bedrock, with a channel grid.
- Half-freed blocks still attached at the base.
- A sledge ramp out of the pit.
- About 26 quarrymen pounding with dolerite balls or cutting with copper chisel and mallet, with dust puffs and flying chips.
- A lever team rocking a block free, a tool-sharpening fire, an overseer and a scribe.

**Khufu's complex**
- Three queens' pyramids at different stages: one complete, one at 60% with lower casing, and one just begun.
- 54 battered mastabas in rows.
- A causeway down to a valley temple with granite pillars at the harbour, and a mortuary temple.
- Work yards:
  - block stacks with masons
  - linen awnings with seated scribes and overseers
  - chip heaps and water jars

**The Great Pyramid**
- Built course by course: 25 courses of varying height, each made of individual blocks of random length.
- Three zones from bottom to top:
  - polished white Tura casing in mitred wedge blocks
  - rough, stepped, undressed casing with lifting bosses
  - recessed yellow-grey core blocks at the working edge, with some blocks missing
- The flat working platform has an L-shaped partly laid next course, so the missing summit is obvious.
- The joints are drawn in the shader, so they stay crisp and anti-aliased at any distance.
- The supply ramp climbs the east face. It has mud-brick side walls, buttress piers, a rubble deck, curbs and a track of timber sleepers.
- The gilded pyramidion sits on a sledge at the ramp foot, guarded and tallied, with a sun glint.

**Life** (344 voxel people per frame, each about 3 voxels tall)
- 9 sledge gangs hauling blocks up the ramp in rhythm. Each gang has two long ropes, a water-pourer at the sledge nose (with droplets) and a clapper on the block.
- Lever teams rocking blocks into place on the platform (with dust puffs), stone dressers on the casing (with chips), mortar carriers, an overseer and a surveyor, and a tool fire with sparks and smoke.
- Water carriers, overseers with staffs, scribes, donkeys, ox teams dragging sledges up from the harbour, and road walkers.
- Barges with square linen sails and steering oars:
  - one unloading Tura limestone down a chute
  - one carrying a pink Aswan granite beam, which a gang hauls off on a sledge
  - one sailing and one rowed
- Reed fishing boats, ibises and egrets, a crocodile sliding off the bank, and kites circling the pyramid.

**Camera and look**
- A slow 25° orbit (azimuth 27° to 52°) with a push-in from 345 to 212 units toward the working platform.
- Low east sun (azimuth 75°, elevation 15.5°) casting long shadows from a single 8192x4096 PCF shadow map.
- A dawn sky dome over a cloud sea, also baked to a PMREM environment.
- GTAO ambient occlusion, plus baked per-voxel AO.
- ACES tone mapping and soft bloom on the sunlit casing, the capstone and the fires.
- Chamfered ("rounded") voxels.

## Key techniques

- **Two coordinate frames.** The terrain grid lives in a frame rotated 40° to follow the river, so the banks, front cliff and waterfall lip are straight lines rather than staircases. Buildings use world or (u,w) frames as needed.
- **Chamfered voxels.** Only exposed voxels are drawn, as a single `InstancedMesh` of a 44-triangle chamfered cube. Each instance carries its colour, with strata and baked AO.
- **Masonry without textures.** `BlockGeo` merges every pyramid, ramp, temple and mastaba into one mesh. Each vertex carries face-local block coordinates and a mode. A patched `MeshStandardMaterial` then draws anti-aliased block joints using `fwidth`, plus brick bonds, rubble and per-block tint and roughness. Polished casing gets low roughness and reads as glowing white.
- **Everything dynamic is one draw.** People, sledges, ropes, boats, animals and palms are rebuilt each frame into one `InstancedMesh` of about 70k slots, using a small matrix stack (`push/T/RX/RY/pop/box`). Emissive bits go into a second instanced mesh, and particles are four `Points` systems.
- **Pure function of t.** All motion is closed-form in `t`:
  - Particles use `age = fract(t/life + i/N)`.
  - Dust and chip bursts are derived from the time of the last hammer or lever impact.
  - Sledges move along arc-length paths.
  - Every random choice comes from seeded `mulberry32` or hash functions.

## Determinism

`renderAt(t)` gives bit-identical frames, in the same page and across fresh page loads. Tracking this down turned up three hidden sources of nondeterminism, all now fixed:

1. **GTAOPass's denoise noise texture.** It is built with `new SimplexNoise()`, which seeds from `Math.random`, so it changed on every page load. `Math.random` is now replaced with a seeded PRNG only while the pass is constructed.
2. **Bloom blending into an MSAA render target.** three.js invalidates the multisampled renderbuffer after each resolve, so bloom's additive blend into it read undefined data. Post-processing now runs on a non-MSAA chain, and the scene is rendered by a custom pass (`MSRenderPass`).
3. **MSAA itself on this GPU.** MSAA resolves were not bit-reproducible here, with sporadic 1-LSB pixels. Capture therefore renders without MSAA at **3x supersampling** (3840x2160), then reads the pixels back and applies an exact 3x3 box filter in JavaScript to reach 1280x720. Live playback keeps 4x MSAA.

How this was verified:
- `node render.mjs check` reports DETERMINISTIC (t=5, then t=9, then t=5 again; 0 differing bytes).
- Three separate browser processes gave the same frame hash.
- Two independent full video renders gave byte-identical MP4s (md5 `17fc08c2e0a9168c6821a2d384371f1b`).

## Render command

Run from `render/`. It needs `npm i playwright-core`, Microsoft Edge and ffmpeg on PATH:

```
node render.mjs video            # -> ../giza.mp4
node render.mjs stills 0,7,13.9  # preview PNGs
node render.mjs check            # GPU string + determinism check
```

What `render.mjs video` does:
- Serves the folder on a random port in the 40000–48999 range.
- Launches headless Edge with `--use-angle=d3d11 --force_high_performance_gpu --enable-gpu --ignore-gpu-blocklist`. It refuses to run if `WEBGL_debug_renderer_info` reports SwiftShader or a software renderer. Here it reported `ANGLE (NVIDIA, NVIDIA GeForce RTX 3090 Direct3D11)`.
- Opens `giza.html?capture&w=3840&h=2160`.
- For each frame `i` in 0…419, calls `renderAt(i/30)` and `grabFrame('raw')`, then pipes the raw RGBA into:

```
ffmpeg -f rawvideo -pix_fmt rgba -s 1280x720 -r 30 -i - -frames:v 420 -c:v libx264 -profile:v high \
       -preset slow -crf 16 -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
       -movflags +faststart -an giza.mp4
```

The full render takes about 42 s (roughly 95 ms per frame at 3840x2160, including readback).

The page also accepts debug URL flags: `noao`, `nobloom`, `nopart`, `nomsaa` and `bt=<bloom threshold>`.

## ffprobe

`h264 (High)`, 1280x720, yuv420p, 30/1 fps, 420 frames, duration 14.000000 s, 28,670,026 bytes. There is one video stream and no audio. `moov` comes before `mdat` (faststart).

## Time

Started 2026-12-02 15:20:55 -0600 and finished at about 16:23 -0600, so roughly **1 h 02 min** in total. That covers building the scene, iterating on renders, fixing determinism and the final capture.
