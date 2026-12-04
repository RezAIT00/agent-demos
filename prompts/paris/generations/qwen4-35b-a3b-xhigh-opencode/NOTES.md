# Paris 1888 — the Eiffel Tower rising (voxel diorama)

Single-file three.js scene (`paris.html`), rendered deterministically to `paris.mp4`
(1280x720, 30 fps, 420 frames / 14.0 s, H.264 High, yuv420p, CRF 17, faststart).

## What is in the scene
- Floating voxel island: superellipse crust of ~900 instanced tiles (zone-tinted:
  dirt work yard, stone quays, grass, paving), 13 layers of stepped rock underneath
  plus a few detached floating chunks.
- The Seine: animated vertex-displaced water ribbon following a Catmull-Rom curve,
  clipped to the island footprint, stone quays + coping + end caps, sun glints,
  an arched 3-opening stone bridge with spandrel walls, two steam riverboats.
- The tower: pure beam-instancing — four curved lattice legs (power-curve profile),
  X-braced faces, finished first platform with skirt lattice + parapet + the four
  decorative arches, HALF-BUILT second level (partial deck, protruding girders),
  top section as a bare skeleton. ~2600 thin instanced beams in one draw call.
- Three creeper cranes (platform 1, platform 2, summit) with slewing jibs, trolleys,
  chains and swinging girder loads.
- ~200 voxel people: rivet crews with swinging hammers + spark bursts, walkers on
  platforms/girders/yard, onlooker crowds with top hats and parasols on the quays,
  bridge and front bank; horse-drawn carts circling the yard; carriages crossing the
  bridge; 26 pigeons circling the tower with flapping wings.
- Atmosphere: procedural gradient sky with drifting fbm clouds and sun disc,
  PMREM environment generated from that sky, warm low sun with soft shadows,
  hemisphere + cool fill, light fog haze, ACES tone mapping, UnrealBloom on sparks
  / coals / sun, SSAO pass.

## Key techniques
- Everything is a pure function of `t`: `window.renderAt(t)` poses all
  InstancedMesh matrices (dummy Object3D compose) and renders one frame — no
  wall-clock state, so re-rendering a frame is pixel-identical.
- All repeated geometry goes through `Batch`/`DynBatch` instancing wrappers:
  one InstancedMesh per material family, per-instance colors via `instanceColor`.
- Rounded voxel look from `RoundedBoxGeometry(1,1,1,2,0.07)` shared by every box.
- Deterministic placement from a seeded mulberry32 PRNG (fixed seed 18881889).
- Capture: playwright-core drives local Edge with `--use-angle=d3d11` (verified
  ANGLE/NVIDIA RTX 5090, not SwiftShader), viewport 2560x1440 (2x supersampled),
  each frame drawn to an offscreen 1280x720 canvas and piped to ffmpeg as PNGs.

## Render command
```
node build.js                     # concatenate src/*.js into paris.html
node server.js 47311              # local static server
node capture.js                   # 420 deterministic frames -> frames/
encode.cmd                        # ffmpeg -framerate 30 -i frames/f_%04d.png \
                                  #   -c:v libx264 -profile:v high -pix_fmt yuv420p \
                                  #   -crf 17 -preset slow -movflags +faststart -an paris.mp4
```

## Timing
- 420-frame deterministic capture pass: 11.3 s wall clock (~37 fps incl. PNG
  transfer and disk write) on RTX 5090 via ANGLE/D3D11.
- ffmpeg encode (CRF 17, preset slow): ~20 s.
- Whole build including iterative still-frame review: ~35 min.