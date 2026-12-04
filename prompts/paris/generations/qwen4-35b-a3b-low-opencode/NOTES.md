# Paris 1888 — floating voxel diorama (demo-paris)

Model run: qwen4-35b-a3b (low effort), 2026-12-04. Build wall-clock: ~20 min (04:24 → 04:44), of which ~80 s was frame capture + encode across three iterations.

## What was built

`paris.html` — one self-contained file. Only external dependency: three.js **0.160.0** (core + `examples/jsm` addons: EffectComposer, RenderPass, UnrealBloomPass, OutputPass, RoundedBoxGeometry) via jsdelivr import map. No models, image textures, HDRIs or fonts: every asset is generated in code (seeded mulberry32 RNG, canvas-free shader sky).

Scene contents (all pure functions of `t`):
- Floating island: ~5 000 instanced rock voxels in 8 coloured strata layers + stalactite drops + 4 small bobbing side chunks; Seine as a Catmull-Rom ribbon (450 bobbing water tiles) with stone quay walls, lamp posts, and a 3-arch voxel bridge with parapets.
- Champ de Mars: dirt-tinted ground zone, 8 stacked girder piles, 3 wooden sheds, steam engine with spinning flywheel + smoking chimney, A-frame derrick hoisting a swinging girder, crates.
- Haussmann ring: 22 cream buildings with zinc mansard roofs, chimneys; ~50 trees along boulevards and quays.
- The tower: ~700 thin instanced iron beams — four curved twin-chord legs with X-bracing, face girders, the four great arches, completed first platform (deck ring, railings, kiosks), half-built second level (partial deck, cantilever stubs, rising stub columns), skeleton-only top; two wooden scaffolding towers; two creeper cranes with chain-hung girders that slew and sway; 12 rivet-spark sites (HDR instance colours > 1 so bloom catches them) + pulsing glow points; steam puffs from 6 sources incl. the moving boat funnel.
- Life: ~220 voxel people (bodies/heads/top hats/parasols/swinging hammers) as instanced meshes — riveting teams on both platforms, scaffold crews, yard workers, bridge pedestrians, quay crowds; 2 horse carts looping the yard with spinning wheels; riverboat with crew; 2 carriages crossing the bridge arch; 14 flapping pigeons circling the tower; 9 drifting voxel clouds.
- Look: warm directional sun (PCF soft shadows), hemisphere fill, baked vertical AO gradient in every voxel's vertex colours, shader sky dome with sun disc/halo, linear fog haze, ACES tone mapping, UnrealBloom (threshold 1.0) on sparks.

## Determinism & capture

`window.renderAt(t)` poses everything from `t` and renders exactly one frame (no wall-clock, no RNG at frame time — verified: two separate browser launches produce byte-identical PNGs for the same t). `window.renderAtPNG(t)` returns a data URL. Live mode loops `t mod 14 s`; `?capture=1` fixes the canvas at 2560×1440 (2× supersample).

Capture: `playwright-core` driving Edge headless with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` (GPU confirmed: NVIDIA RTX 5090 via ANGLE/D3D11, not SwiftShader). 420 frames via `renderAtPNG`, written as PNGs, piped to ffmpeg.

Exact encode command:

```
ffmpeg -y -framerate 30 -i frames/f_%04d.png -vf "scale=1280:720:flags=lanczos" \
  -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 17 -movflags +faststart -an paris.mp4
```

Capture command: `node capture.js` (server: `node server.js 47823`). Frame capture: 26 s; encode: ~8 s.

## ffprobe (paris.mp4)

1280×720, 30/1 fps, 420 frames, 14.000 s, h264 High@L3.1, yuv420p, CRF 17, ~5.18 Mb/s, 9 064 749 bytes.

## Files

- `paris.html` — the demo (open normally to play live)
- `paris.mp4` — the render
- `stills/paris_t00.png`, `paris_t04.png`, `paris_t09.png`, `paris_t13.png` — frames from the MP4
- `capture.js`, `server.js`, `encode.cmd` — capture pipeline
- `frames/` — the 420 source PNGs (2560×1440)
