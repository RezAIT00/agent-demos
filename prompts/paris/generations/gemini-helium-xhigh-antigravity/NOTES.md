# Paris, 1888 — Floating Voxel Diorama

Self-contained procedural Three.js (`three@0.187.0`) scene and 14-second supersampled animation of Paris in late 1888 with the Eiffel Tower mid-construction.

## Deliverables
- `paris.html` — single self-contained HTML file (only external dependency: `three@0.187.0` core + `examples/jsm` addons via jsdelivr import map). No external textures, models, HDRIs, or fonts. Live playback opens smoothly in a browser; `window.renderAt(t)` poses and renders deterministically for time `t` (seconds) with zero wall-clock dependence.
- `paris.mp4` — 1280×720, 30 fps, 420 frames, 14.000 s, H.264 High, `yuv420p`, CRF 16, `lanczos` downscale from 2560×1440 (2× supersampling), `-movflags +faststart`, no audio, no UI/text overlay (`6,395,586` bytes / `6.10 MiB`).
- `stills/` — 4 PNG frames extracted directly from `paris.mp4`: `mp4_00_0s.png`, `mp4_06_0s.png`, `mp4_09_0s.png`, `mp4_14_0s.png`.
- `_tools/capture.mjs` — local headless Chromium capture script driving `window.renderAt(t)` and piping raw RGBA frames directly into `ffmpeg`.

## What Was Built
- **Floating island & geology**: Rounded organic voxel chunk with stratified soil, Parisian limestone, chalk seam, marl, sandstone, and dark slate underside rock layers, dangling moss/roots, 7 gently bobbing satellite rock islets, and translucent cross-sectioned Seine water slabs spilling droplets off the east cut edge.
- **Seine & Pont d'Iéna**: Curving S-bend river with custom linear-space GLSL shader (rippled normals, golden-hour Fresnel sky reflection, flow streaks, pier foam, animated V-shaped boat wake), stone ashlar quay walls, mooring bollards, lower cargo unloading dock, quay wooden derrick crane, moored girder barge, and a 3-arch limestone bridge with beveled voussoir rings, barrel vaults, cutwaters, parapets, and glowing gas lamps.
- **Champ de Mars work yard**: Packed ochre dirt with curved wheel-rut tracks, 3 timber construction sheds (including an open glowing blacksmith forge), 5 stacks of dark iron girders on wooden cribbing, perimeter timber fence, coal pile, crates, saw-horses, an east portable steam winch, and a main horizontal cast-iron boiler steam engine with brass bands, glowing firebox, rotating spoked flywheel, reciprocating piston rod, and a stepped masonry brick smokestack with soot shading and iron tension bands.
- **Haussmann Paris**: 12 multi-bay cream Lutetian stone Haussmann blocks wrapping the west, north (with a central tree-lined vista gap behind the tower), and east sides, featuring blue-slate standing-seam Mansard zinc roofs, dormer *lucarnes*, wrought-iron balconies, striped café awnings, corner zinc cupolas, terracotta chimney pots, cobblestone boulevards, a Morris column, a riverside kiosk, low box hedges, and multi-voxel chestnut trees.
- **The Eiffel Tower (late 1888 hero)**: Dark reddish-brown Venetian-iron see-through lattice built strictly from beveled square-prism beams (zero solid blocks for latticework), with 4 masonry pier pedestals, real X-bracing with slight normal offsets and riveted gusset plates to eliminate z-fighting, lower and mid decorative spandrel arches, inclined wooden scaffolding towers under all 4 legs, a finished hollow-centered 1st platform with decorative lattice frieze, timber walkways, railings, work shack, and fluttering French Tricolore banner, a half-built 2nd level (finished SW side vs bare exposed floor I-beams and temporary catwalks on NE side), and an asymmetric jagged upper skeleton peaking at `y ≈ 66.6` with missing diagonals.
- **Life (~330 articulated voxel figures + vehicles + atmosphere)**: 4 X-braced creeper/derrick cranes with spreader hook blocks swinging hoisted girders on twin chains; 10 active riveting teams with swinging hammers, HDR glowing orange spark bursts under gravity, and soft steam puffs; beam walkers and yard laborers; crowds of 1880s onlookers in top hats (with brims), bowler hats, bustled dresses with tapered bodices, and tilted parasols; 4 horse-drawn iron flatbed carts trotting around the yard loop; 5 horse-drawn carriages crossing Pont d'Iéna and boulevards; a smoking steam riverboat sailing cleanly under the center bridge arch; 38 pigeons circling 3 altitude bands; drifting voxel clouds.

## Key Technical Choices
- **Custom face-culled AO voxel mesher**: Emits only exposed faces across 3 material buckets (`matte`, `zinc`, `windowGlass`), computes exact 3-neighbor corner AO with anisotropy-free quad diagonal flipping, and injects fragment-shader tangent-space bevel normals + subtle seam darkening via `onBeforeCompile` for crisp rounded-voxel highlights with zero cracks.
- **Non-distorted beveled beam geometry**: Procedural chamfered octagonal-square prism along `Y` instanced for iron lattice, X-braces, timber scaffolding, chains, and cranes so long thin beams keep sharp sun glints without stretched bevels.
- **Lighting & post-processing**: Warm late-afternoon directional sun (`4096×4096` `PCFShadowMap`), cool blue-lavender fill light, warm underside bounce light, procedural sky dome + `PMREMGenerator` environment map, light exponential haze, 4× MSAA `HalfFloat` `EffectComposer` with `UnrealBloomPass` (threshold `1.18` so only HDR sparks/firebox softly bloom) and `OutputPass` (`ACESFilmicToneMapping`).
- **Pure determinism**: Seeded PRNG (`mulberry32`) at build time only; all animation phases, particles, wakes, cranes, carts, boat, crowds, and camera derive strictly from `t` (verified exact pixel match for repeated `window.renderAt(7.0)` calls).

## Render Command
```powershell
node <this folder>\_tools\capture.mjs --render
```
Inside `_tools/capture.mjs`, Playwright Chromium launches on the real GPU (`--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`), verifies `WEBGL_debug_renderer_info` reports `NVIDIA GeForce RTX 5090` (not SwiftShader), renders 420 frames at `2560×1440` through `window.renderAt(t)`, reads RGBA pixels via WebGL2 `readPixels`, and pipes them to `ffmpeg` with:
```text
-f rawvideo -pix_fmt rgba -s 2560x1440 -r 30 -i pipe:0 -vf vflip,scale=1280:720:flags=lanczos -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 16 -preset slow -movflags +faststart -an paris.mp4
```

## Verification (`ffprobe`) & Timing
- Resolution: `1280x720`, FPS: `30/1`, Frames: `420`, Duration: `14.000000 s`
- Codec/Profile/Pixel Format: `h264`, `High`, `yuv420p`, no audio stream, `faststart` moov atom at front
- File size: `6,395,586` bytes (`6.10 MiB`), average bitrate `3650.81 kb/s`
- Render time (420 supersampled frames + x264 slow encode): `251.0 s` (~4m 11s)
- Total session build time (scaffolding, 3 visual QA passes, final render & verification): ~11 minutes (`09:46:17` – `09:57:20`)
