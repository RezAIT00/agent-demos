# Solstice Hollow — Infinite HDR Block World

## Overview
A single self-contained three.js (`0.187.0` via jsdelivr import map) HTML page rendering a deterministic 14-second, 1920x1080, 30 fps HDR sunrise cinematic over an original infinite 1-metre-cube block world, followed in live playback by endless terrain-following flight (plus `?free=1` WASD/mouse free-fly mode).

## Deliverables
- `blockworld-hdr.html` — self-contained Three.js scene (`window.renderAt(t)`, live infinite flight after `t = 14 s`, `?free=1` free-fly camera)
- `blockworld-hdr.mp4` — 1920x1080, 30 fps, exactly 420 frames (14.000 s), H.264 High, `yuv420p`, CRF 16, `-movflags +faststart`, no audio
- `stills/` — 4 supersampled PNG frames captured directly during the MP4 render (`still_00_sunrise_river.png`, `still_01_village_bridge.png`, `still_02_waterfall_cave.png`, `still_03_endless_world.png`)
- `_capture/capture.mjs` — headless Chromium GPU capture harness piping `3840x2160` PNG frames straight into `ffmpeg`

## Key Techniques
- **Seamless Valley-to-Infinite Chunk World**: Deterministic `16x16` chunks seeded from `SEED = 20261218` with padded `18x18` neighbor sampling and `3x3` neighbor tree queries so chunk borders have zero seams, zero clipped trees, and continuous ambient occlusion. The hand-built sunrise valley (winding river, waterfall plunge pool, arched stone bridge, 6 cottages, terraced crop fields, west cavern with glowing ore & lava fall, flanking snow-capped mountains) smoothstep-blends into layered fBM/ridged procedural terrain with rolling hills, rivers, lakes, cliffs, natural cliffside lava slits, snow summits, and deterministic procedural villages.
- **Horizon LOD Streaming**: Full 1 m bevelled block chunks (`FULL_R = 9`, `GRASS_R = 4` for 3D grass blades/wildflowers/grain stalks) surrounded by 2-block-stepped heightfield LOD voxel shells (`LOD_R = 26`, ~416 m radius) blended cleanly into dual-color sunrise height fog. Synchronous build for `window.renderAt(t)`; budgeted streaming + eviction (`UNLOAD_FULL`, `UNLOAD_LOD`) keeps memory bounded in live infinite flight.
- **Procedural PBR `DataArrayTexture` (25 layers, 128x128)**: Tileable Voronoi/fBM albedo, Sobel normal, and packed ORM+emissive arrays (stone strata, mossy cobble, basalt, loam dirt, turf/lip grass, sparkling snow, river gravel, grooved bark, cedar planks, dark slate shingles, perforated translucent leaves, tilled crop soil/grain, sapphire/ruby/gold glowing crystal ores, wrought-iron lantern, flagstone pavers, dark beams, warm interior glow).
- **Realism & Material Detail**: Per-face neighbor-occlusion **convex edge bevel normal bending** (only protruding outer corners bevel, flat walls stay seamless), 4-corner smooth voxel crevice AO, porous wet-stone darkening + low roughness near water/waterfall, animated dual-layer underwater caustics on riverbeds, wind-swaying backlit 3D grass tufts & translucent leaves, rotated multi-octave fBM water with screen-space refraction (opaque `HalfFloat` color + `DepthTexture` blit), Beer-Lambert depth absorption, Fresnel sky reflections, tight sunrise glitter trail, domain-warped organic waterfall curtain, animated molten lava shader + heat shimmer planes, and reflective/refractive glass-block windows over recessed warm interiors.
- **HDR Sky, Lighting & Post-Processing**: Physically based Rayleigh + Mie sunrise sky dome baking live `PMREM` IBL reflections, 4096x4096 texel-snapped `PCFShadowMap`, cool cerulean vs warm earth hemisphere bounce + opposite sky fill (no crushed blacks), pooled local point lights for lava, ores, and lanterns, screen-space depth-occluded volumetric god rays, `UnrealBloomPass` (`threshold=1.75, strength=0.22, radius=0.40`), subtle depth-of-field on the opening shot, anamorphic lens flare + ghost rings, contrast/vibrance grading, film grain, and `AgXToneMapping` (`exposure=0.80`).
- **Original Living World & Particles**: Articulated blocky villagers (strolling paths + fishing villager on bridge with bobbing rod & line), grazing *Fleecehorn Striders* on the east meadow, soaring blocky *river-swifts*, swimming *sun-carp* visible beneath the refracted river, plus deterministic waterfall spray plumes, chimney smoke, fireflies, rising lava embers, and drifting autumn/emerald leaves.

## Exact Render Command
```powershell
Set-Location '<this folder>'
node _capture/capture.mjs --render
```
Internally launches headless Chromium (`chromium-1193`) with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --enable-unsafe-webgpu --disable-gpu-sandbox --no-sandbox` at `3840x2160` (2x supersampled) on `ANGLE (NVIDIA, NVIDIA GeForce RTX 5090 (0x00002B85) Direct3D11 vs_5_0 ps_5_0, D3D11)` and pipes 420 frames (`t = i / 30`) into:
```text
ffmpeg -y -f image2pipe -vcodec png -framerate 30 -i pipe:0 -vf scale=1920:1080:flags=lanczos -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 16 -preset slow -r 30 -movflags +faststart -an blockworld-hdr.mp4
```

## Render Time & Verification
- Total 420-frame supersampled (`3840x2160` -> `1920x1080`) render time: **530.2 s** (~8 min 50 s), zero console errors/warnings.
- Determinism verified across jumped timestamps (`t = 2.5 s` before/after seeking to `11.0 s`): **bit-identical PNG**.
- Camera clearance audit across all 420 frames: `minClear = 3.1 m` (`t = 0.0 s` over river water).
- Output stats (`ffprobe`): `h264 High`, `yuv420p`, `1920x1080`, `30/1 fps`, `420 frames`, `14.000000 s`, `36,974,932 bps`, `64,712,011 bytes` (`61.71 MB`), 1 stream (no audio).
