# POST-ASI: a voxel diorama of a civilisation a few decades after ASI

One self-contained three.js file (`post-asi.html`, three **0.187.0** pinned through an import map on jsdelivr) plus a deterministic 16 s / 30 fps / 1920x1080 MP4 rendered from that same file. Nothing is downloaded: every mesh, shader, sky, cloud, crowd and texture-free material is generated in code.

## What is in it
- **The island**: a ~330 x 145 unit crescent (spine curve + variable radius + blobs/bites + noise), a dense 360x190x210 voxel grid meshed with face culling and per-vertex ambient occlusion. Layered strata (basalt, rust, tan, brown) with glowing cyan fibre veins, 13 embedded fossil server racks / circuit boards, mossy ledges, hanging roots, flowering vines, a tapering underside of stalactite spikes and 10 pulsing levitation crystals. Snow ridge + glacier, central plateau, meadows/forest, a river from the glacier that winds down, splits into a 3-way delta and drops off two edges (80-unit falls with mist), a white-sand beach + turquoise lagoon with 3 spill-over falls, one upward spiral waterfall rising into a cloud, plus the small arcology falls and the islet fall.
- **Landmarks**: The Steward (voxel ceramic/gold torus, spinning segments, pulsing core, gimbal rings, shimmering beams to every district), space elevator + climber pods, 5 arcology trees + 1 self-building one, fusion temple (magenta plasma tokamak under a glass dome), self-building district (~2k voxels stream in from the fabricator dome, gantry cranes, drones), rewilded valley (mammoths, dodos, elk), mass driver (accelerating capsules, light trails, pulsing coils, cable-stayed tip), Museum of the Before Times (2020s data centre, AC units, chain-link, parking lot, visitors), Agora (amphitheatre, light show, LED screen, giant animated chessboard, open-air library), solar petals (instanced petals that open/track the sun), terraced farms with harvester robots and greenhouses.
- **Life**: ~600 tiny people and ~70 robots (instanced, per-instance tint masks), maglev on a levitating glowing-node track (two trains), sailboats/ferries, delivery drone streams, cargo airship, personal VTOLs, wingsuiters, bubble pods, birds, butterflies, a 640-drone swarm morphing ring -> heart -> spiral, 3 balloon cloud gardens, 8 bobbing islets (bonsai robot, mammoth calf, painter + drone, quantum chandelier under a bell, bubble house + hammock, library tree, koi pavilion, waterfall + rainbow), voxel clouds, orbital ring + sunlit station + moon, sea of clouds below.

## Key techniques
- **Voxel mesher** (`src/00_core.js`): dense `Uint32` grids (RGB + glow level + glass bit + tint slot), culled faces, vertex-baked voxel **ambient occlusion**, per-voxel brightness jitter, separate glass geometry. Emissive voxels feed an HDR `glow` attribute patched into `MeshStandardMaterial`.
- **Lighting**: warm low directional sun (8192 px shadow map in render mode), PMREM sky environment, soft fill from below; ACES filmic tone mapping; HDR half-float render targets with 4x MSAA **rendered at 2x (3840x2160) and downsampled** with a 4x4 filter in the final grade pass (also saturation, vignette, dither). Unreal bloom on every emissive (threshold above sunlit white).
- **Sky** is a second scene rendered with a pitch-biased camera so the horizon, moon, orbital ring and station sit in frame while the orbit camera looks down at the island; cloud sea is procedural in the sky shader.
- **Determinism**: every animation is a pure function of `t` with period 16 s (integer cycles only: laps, spins, shader phases, hash tables wrapped with `mod`), no wall clock, no `Math.random`. `window.renderAt(t)` (with `?render=1`) poses and renders exactly one frame; repeated calls are bit-identical, and t=16 differs from t=0 by at most 3/255 on <1 % of pixels (float noise). The one-way "40 degree orbit" is a sine swing (+-20 degrees) so the loop closes; it moves from frame 0. The self-building arcology grows for ~12 s and is recycled back into the fabricator dome in the last ~3 s (the seam sits mid-growth, so it never pauses).
- Sources live in `src/*.js` and are concatenated by `build.mjs` into `post-asi.html`.

## Render command
```
npm install            # three@0.187.0 + playwright-core (local copy of three is only used to serve the pinned CDN URLs offline)
node build.mjs         # src/*.js -> post-asi.html
node tools/render.mjs 2 post-asi.mp4 0 480
```
`tools/render.mjs` drives the machine's Chrome (`--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`, verifies the GPU renderer is not SwiftShader: RTX 4070 Ti via ANGLE/D3D11), calls `renderAt(i/30)` for i = 0..479 (supersample 2x), pipes PNGs to ffmpeg: `libx264 -profile:v high -preset slow -crf 16 -pix_fmt yuv420p -colorspace bt709 -movflags +faststart -an`. Opening `post-asi.html` normally plays the loop live.

## Output
1920x1080, 30 fps, 480 frames, 16.000 s, H.264 High, yuv420p, ~29 MB. `stills/` has four frames pulled from the MP4 (t = 0, 4, 8, 12 s).

## Timing
Whole task (design, ~3 k dense lines of generator code, iterative renders and fixes) took roughly 1 h 05 min wall clock; the final 480-frame render takes about 1 min on the GPU.

## Known compromises
Ambient occlusion is baked per vertex (no screen-space AO). People are ~14 px tall in the wide shot. The arcology-under-construction recycles rather than growing forever so that the loop is exact.
