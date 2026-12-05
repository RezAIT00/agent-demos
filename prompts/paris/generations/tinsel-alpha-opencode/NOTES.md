# Paris 1888 — Eiffel Tower under construction (demo-paris)

## Deliverables
- `paris.html` — single self-contained three.js page (only external dep: three@0.170.0 via jsdelivr import map). Plays live when opened; `window.renderAt(t)` poses and renders exactly one deterministic frame for time `t` in seconds (0–14), with no wall-clock dependence.
- `paris.mp4` — 1280×720, 30 fps, 420 frames, exactly 14.0 s, H.264 High, yuv420p, CRF 16, faststart, no audio.
- `stills/` — 4 PNGs extracted from the finished MP4 (0.2 s, 4.7 s, 9.3 s, 13.6 s).

## What was built
A floating voxel diorama island (superellipse footprint, 16 layered rock strata rings tapering to a tip, gentle bob) in late-afternoon light:

- **Tower (hero)** — fully parametric lattice from a width profile: paired curved leg chords, ring beams and real X-bracing on every face, base arches, finished first platform (deck, railing, kiosk), half-built second platform (south+east deck only, loose planks), top section as sparse skeleton. Wooden scaffold towers at the legs plus face scaffolds. Three creeper cranes on the structure plus a ground derrick, slewing girders on chains with pendulum swing.
- **Island** — curved Seine (voxel water, stone quays, drifting foam flecks) across the front, arched stone bridge with balustrade/lamps and crossing horse-drawn carriages; Champ de Mars dirt yard with girder stacks, laid-out ironwork, wooden sheds, crates/barrels/dirt piles, construction hoarding, and a steam engine with spinning flywheel, moving piston rod and smoking chimney.
- **Haussmann ring** — ~25 buildings with cream walls, stepped slate mansard roofs, chimneys, dormers, window grids on all faces; boulevard tree rows, quay lamps, market stalls on the south bank.
- **Life (318 instanced people, ~3 voxels tall)** — 70 hammering riveters on decks/beams/scaffolds (arm + hammer animation phase-locked to ballistic spark bursts at 24 sites, with glow sprites, flickering point lights and HDR-bloom), workers walking beams/legs, yard walkers and plank porters, onlooker crowds in top hats/dresses/parasols, quay and bridge strollers. Three horse carts loop the yard on an arc-length-parameterised rounded-rectangle path; three carriages cross the bridge; a paddle riverboat with rotating wheels, wake foam and funnel smoke works the west reach of the Seine; 24 pigeons circle the tower with flapping wings.
- **Camera/look** — slow ~25° orbit (26°→51°) with gentle push-in (176→152 units) at low elevation so the rock cone reads; warm SW sun, soft PCF shadows, hemisphere + bounce fills, warm haze fog, gradient sky dome with below-horizon blend, voxel clouds, ACES tone mapping, MSAA composer with UnrealBloom (threshold 2.3 in HDR so only sparks/lamps bloom).

## Techniques
- Everything animated is a pure function of `t`: seeded RNG at build time only, ping-pong/smoothed paths, numeric-derivative headings, cyclic particle ages (smoke puffs, sparks, wake, foam). `renderAt` disables the live RAF loop and renders one composer frame.
- Static geometry is batched into three `InstancedMesh`es (rounded-voxel matte, iron beams, emissive lamps); people are 13 instanced part meshes (legs/torso/head/arms/skirt/hats/parasols/hammers/planks) updated per frame; soft shadows from a single 2048px sun shadow map.
- GPU verified before capture: `WEBGL_debug_renderer_info` → ANGLE (NVIDIA GeForce RTX 5090, D3D11), not SwiftShader.

## Exact render command
Local tooling in this folder (`capture.mjs`, playwright-core installed via `npm install playwright-core`, machine Edge):

```
node capture.mjs full
```

This serves the folder on http://127.0.0.1:44917, launches Edge headless at 2560×1440 (2× supersample, `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`), calls `window.renderAt(i/30)` for i=0..419, screenshots each PNG and pipes them into:

```
ffmpeg -y -f image2pipe -vcodec png -framerate 30 -i pipe:0 -vf scale=1280:720:flags=lanczos -r 30 -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 16 -preset medium -movflags +faststart paris.mp4
```

Still-frame iteration used the same harness: `node capture.mjs stills 1280 720 <outDir> <t1,t2,...>`. Final capture took ~51 s for 420 frames.

## Build time
~18 minutes wall clock (01:38–01:57 local, including iteration stills, critique/fix rounds, full render and QA frame review).
