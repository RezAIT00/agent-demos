# Paris 1888 - floating voxel diorama (three.js)

Model: Claude Sonnet 5.5. Folder: `<this folder>`

## Deliverables
- `paris.html` - single self-contained page (only dependency: three.js 0.170.0 + `examples/jsm` addons through an import map on jsDelivr). Everything else (geometry, colours, sky, people, particles) is generated in code. Opened normally it plays the 14 s animation live in a loop; `window.renderAt(t)` poses everything for time `t` (seconds) and renders exactly one frame.
- `paris.mp4` - 1280x720, 30 fps, 420 frames = 14.0 s, H.264 High, yuv420p, CRF 15, faststart, no audio. Rendered from the same HTML, frame by frame, 2x supersampled and Lanczos-downscaled.
- `stills/` - four PNG frames taken from the finished MP4.
- `src/`, `build.mjs`, `capture.mjs` - sources, the concatenation build that produces `paris.html`, and the capture script.

## What is in the scene
- Floating island with a layered rock underside (banded strata, ivy and grass lip, stalactites), Seine in an S-curve across the front with stone quays, an elliptical three-arch stone bridge (arches face the camera), two waterfalls where the river leaves the island, a riverboat with smoking funnel, paddle wheels, passengers and a foam wake.
- Champ de Mars work yard: dirt yard, girder stacks, timber sheds, lumber piles, mounds, a steam engine with flywheel and smoking chimney, ring-road for horse carts, rope fence.
- Rows of Haussmann buildings (cream walls, windows, balconies, zinc mansard roofs, dormers, chimneys with smoke), boulevards with tiny trees and lamps, a park with fountain and flower beds.
- The tower: curved exponential-profile legs built from thin voxel beams with real X-bracing, arches with lattice spandrels, finished first platform (planked deck, cream gallery), second platform half built (west half planked, east half bare joists, east face unbraced), top section a sparse skeleton with a mast and tricolore. Timber scaffolding towers under the legs, hung staging with riveting teams, 10 cranes (deck cranes lifting girders from the yard through the central opening, creeper cranes on the shaft, ground derricks loading carts).
- Life: 513 voxel people (riveting teams with swinging hammers, heaters at glowing forges, workers balancing along beams, carriers, wheelbarrows, diggers, promenade crowds with top hats, bonnets, parasols and children, strollers, boat passengers), horse-drawn ore carts on the ring road, carriages crossing the bridge, 20 pigeons circling, drifting voxel clouds.

## Key techniques
- Static world: dense voxel grids (1-unit grid for terrain/buildings, 0.5-unit grid for the tower) extracted to instanced meshes of rounded (bevelled) voxels with baked directional ambient occlusion per voxel. About 177k static instances.
- Tower lattice: 3D line voxeliser (thick lines between exponential-curve post positions), per-panel X-bracing with deterministic "not yet built" gaps rising with height.
- Animated parts: one instanced pool of boxes rebuilt each frame from rig functions (people, horses, carts, cranes, boat, birds, steam, sparks). Everything is a pure function of `t` (hash-based particle emission, periodic crane state machines, sinusoidal ping-pong walkers), so `renderAt(t)` is deterministic: the same frame rendered in two separate browser sessions is byte-identical (md5 checked).
- Look: ACES tone mapping, warm directional sun with 8192 PCF-soft shadow map (capture) and PCF soft shadows, hemisphere + cool fill light, exponential haze, screen-space sky gradient with a warm glow, HDR spark emissives (values far above 1) picked up by UnrealBloom with a high threshold, 4x MSAA on the HDR target plus 2x supersampling.
- Camera: 25 degree orbit (-15 to +10 degrees) with a gentle push-in and slight drop in elevation.

## How to render
```
npm install            # playwright-core + three (local copy used only to serve the pinned CDN URLs offline)
node build.mjs         # concatenates src/*.js into paris.html
SS=2 node capture.mjs video paris.mp4
```
`capture.mjs` launches the installed Microsoft Edge headed with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`, serves `paris.html` on a random 4xxxx port, intercepts the pinned jsDelivr three.js URLs to the local `node_modules/three@0.170.0` copy, calls `window.renderAt(i/30)` for i = 0..419, screenshots the 2560x1440 canvas and pipes PNGs into ffmpeg (`scale=1280:720:flags=lanczos`, libx264 high profile, crf 15, preset slow, yuv420p, `-movflags +faststart`, no audio). The GPU reported by `WEBGL_debug_renderer_info` was `ANGLE (NVIDIA, NVIDIA GeForce RTX 5090 ... Direct3D11)` (no SwiftShader).
Extra: `node capture.mjs stills 0,7,13.9` writes PNGs into `work/`; env `CAM="x,y,z,tx,ty,tz,fov"` overrides the camera for close-up inspection.

## Timing
Build started 08:48:02, finished 09:33 (about 45 minutes of wall-clock, including design, ~25 look-and-fix iterations on rendered PNGs, and verification). The final 420-frame render itself took 144 s (about 0.34 s per frame at 2560x1440 on the RTX 5090) plus ffmpeg encoding in the same pipe.

Verification (ffprobe): h264 High, yuv420p, 1280x720, 30/1 fps, 420 frames counted, duration 14.000000 s, 13.6 MB, no audio stream. Frames re-rendered in separate browser sessions are byte-identical (md5).
