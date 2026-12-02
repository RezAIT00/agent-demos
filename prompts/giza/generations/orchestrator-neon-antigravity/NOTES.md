# Giza 2560 BC — Floating Voxel Diorama Notes

## Overview

`giza.html` is a self-contained Three.js (`0.172.0` via jsDelivr import map, zero external textures, models, HDRIs, or fonts) WebGL diorama depicting the Giza plateau around 2560 BC during the construction of the Great Pyramid of Khufu. Opening the HTML file plays a 14-second looping scene live; `window.renderAt(t)` renders any timestamp `t` (seconds) deterministically with zero dependence on wall-clock time.

## What Was Built

- **Floating Stratified Island**: Authoritative `getIslandProfile(x, z)` heightmap and surface-culled `RoundedBoxGeometry` instancing producing pale Giza limestone beds over golden sandstone, dark Nile-mud strata, tapering underside rock spikes, and detached floating shards.
- **The Great Pyramid (Hero)**: Constructed block-by-block across 15 full courses plus a partial 16th laying course on the flat top working platform (`~2/3` built, missing summit clearly visible):
  - Courses 1–8: polished white Tura limestone casing catching raking morning sunlight with subtle HDR bloom.
  - Courses 9–13: rougher undressed casing stones with staggered timber scaffolding bays for stone dressers.
  - Courses 14–16 & top platform: exposed yellow-grey core blocks with uneven joints.
  - Stepped mudbrick-and-rubble supply ramp with transverse timber sleepers climbing the South face, plus a glinting gilded capstone (pyramidion) resting on a ceremonial sledge at the ramp foot.
- **Khufu's Complex, Quarry & Riverbank**: Three Queens' Pyramids at progressive stages of completion, Western and Eastern mastaba tomb rows, a pitched stone causeway descending to the twin-pylon Valley Temple at the harbor, a stepped limestone quarry with half-freed blocks attached at their bases and tool-sharpening fires, a mud-brick workers' village with smoking bakery ovens and beer vats, domed granaries, timber-fenced cattle pens, irrigated emmer wheat fields, date-palm groves, and dense shoreline papyrus reed clumps.
- **Flooded Nile & Broad Rim Waterfall**: Custom animated green-brown Nile water shader across the main river channel, stone-lined harbor basin, and inland canal, pouring over the southern rim via a frothy crest bridge, animated falling sheet, plunging water droplets, and soft procedural radial-texture mist clouds.
- **Animated Life (Active from Frame 1)**: Hundreds of articulated voxel workers (~3–4 voxels tall) via shared `InstancedMesh` pools: 4 ascending ramp hauling gangs with taut pulling ropes, water pourers splashing water ahead of sledge runners, and rhythm clappers; lever teams rocking Course 16 blocks with dust puffs; stone dressers and quarrymen swinging chisels and dolerite balls with flying stone chips; overseers with staffs, scribes with papyrus, water carriers with shoulder jars, pack donkeys, yoked ox teams dragging sledges from the canal, cargo barges unloading white Tura limestone and a pink Aswan granite beam onto timber rollers, fishing reed boats, ibises/egrets wading in reeds, crocodiles sliding off the riverbank with expanding splash wakes, and soaring kites circling the pyramid.

## Key Techniques

- **Deterministic Simulation**: Overrode `Math.random` with a fixed-seed `mulberry32(25600401)` PRNG and computed every animated transform, particle trajectory, and shader uniform (`uTime = t`) as pure functions of `t`. Verified bit-identical frame output (`Buffer.compare === 0`) across `renderAt(5.0)` → `renderAt(11.0)` → `renderAt(5.0)`.
- **Rendering & Post-Processing Pipeline**: `WebGLRenderer` with `PCFSoftShadowMap` (`4096×4096` eastern sun shadow map), procedural sky dome + matching `PMREMGenerator` environment IBL, and `EffectComposer` running `RenderPass` → `GTAOPass` (patched `overrideVisibility` to exclude transparent water, haze, smoke, mist, and sky) → `UnrealBloomPass` → `OutputPass` (`ACESFilmicToneMapping`, `SRGBColorSpace`).
- **2× Supersampled Capture**: Rendered at `2560×1440` (`deviceScaleFactor: 1`, `samples: 0`) in headless Chromium via `playwright-core` on hardware D3D11 WebGL and piped lossless PNG frames directly into `ffmpeg` for Lanczos downscaling to `1280×720`.

## Exact Render Environment & Command

- **Browser / GPU**: Chromium (`chromium-1234`) with `--headless=new --use-gl=angle --use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --force_high_performance_gpu`
- **WebGL Renderer (`WEBGL_debug_renderer_info`)**: `ANGLE (NVIDIA, NVIDIA GeForce RTX 3090 (0x00002204) Direct3D11 vs_5_0 ps_5_0, D3D11)`
- **Capture Script Command**:
  ```powershell
  node capture.mjs --render
  ```
- **Underlying FFmpeg Command invoked by `capture.mjs`**:
  ```bash
  ffmpeg -y -f image2pipe -vcodec png -framerate 30 -i pipe:0 \
    -vf "scale=1280:720:flags=lanczos" \
    -c:v libx264 -profile:v high -level 4.1 -pix_fmt yuv420p \
    -crf 16 -preset slow -movflags +faststart -an giza.mp4
  ```
- **Render Duration**: `125.78s` for all 420 frames (`~3.34 fps` effective capture + encode at 2560×1440 supersampling).
- **Output Verification (`ffprobe`)**: `1280x720`, `30/1` fps, `420` frames, `14.000000` s, H.264 High (`yuv420p`), no audio, `15,937,699` bytes.
