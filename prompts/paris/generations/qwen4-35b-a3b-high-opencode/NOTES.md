# Paris 1888 — "The Tower Rises" (voxel diorama)

Single self-contained page: `paris.html`. The only external dependency is three.js **0.170.0**
(core + `examples/jsm` addons: RoundedBoxGeometry, EffectComposer, RenderPass, SSAOPass,
UnrealBloomPass, OutputPass) pulled from jsDelivr via an import map. No models, image files,
HDRIs or fonts — the water texture is a generated canvas, everything else is geometry.

## What's in the scene

- **Floating island**: five stepped rock layers with jittered rim blocks and hanging
  stalactites; six bobbing satellite rocks. Grass/dirt top slabs, boulevard road strips.
- **The Seine**: quadratic-Bézier curved water ribbon (generated strip geometry, animated
  canvas texture), stone quays with coping following the curve, 3-arch voxel stone bridge
  with parapets and ramps.
- **Champ de Mars work yard**: dirt patches, criss-cross girder stacks, wooden sheds with
  pyramid roofs, steam engine with spinning flywheel + smoking chimney, lawn with tree rows.
- **Haussmann ring**: ~30 cream blocks with zinc mansards, chimneys, window grids (a few lit),
  street trees; corner blocks on the far bank keep the river view open.
- **The tower (hero)**: four curved legs of thin instanced iron beams with real X-bracing on
  all four faces (see-through lattice), finished first platform with under-truss, railings and
  the four decorative arches, **half-built** second level (deck on 3 sides, dangling beam ends
  and parapet stumps on the south gap), skeleton top tied by four lattice belts, unfinished
  beam ends at the crown. Three creeper cranes (two creep along the second-level platform)
  swing jibs and hoist girders on chains; wooden scaffolding towers under two legs.
- **Life**: ~180 instanced voxel people (torsos, heads, top hats + brims, parasols, skirts) —
  riveting teams with swinging hammers and GPU spark bursts on every level, workers walking
  the first-platform ring, crowds on the quay/plaza/bridge/far bank; three horse-drawn carts
  looping the yard with spinning wheels; a smoking riverboat cruising the Seine; two
  carriages crossing the bridge; 22 pigeons circling the tower; smoke puffs from engine,
  boat funnel and hoists.
- **Camera/look**: 25° orbit with eased push-in toward the tower; warm low sun with PCF soft
  shadows, hemisphere + under-fill light, SSAO pass, UnrealBloom (sparks only, threshold 1.0),
  ACES filmic tone mapping, linear fog haze, gradient sky shader with sun glow, rounded voxels.

## Determinism

`window.renderAt(t)` poses **everything** from `t` alone (seeded mulberry32 for placement,
closed-form motion for all animators) and renders exactly one frame — no wall-clock input.
Opening the file normally runs a live `requestAnimationFrame` loop at the same 14 s period.

## Capture

`render.js` (playwright-core) drives headless Edge on the real GPU
(`--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`; verified via
`WEBGL_debug_renderer_info` = *ANGLE (NVIDIA, NVIDIA GeForce RTX 5090 … Direct3D11)*),
renders 2560×1440 (2× supersampled), screenshots PNG per frame and pipes them to ffmpeg:

```
ffmpeg -y -f image2pipe -framerate 30 -c:v png -i - \
  -vf scale=1280:720:flags=lanczos \
  -r 30 -c:v libx264 -preset medium -crf 18 \
  -profile:v high -pix_fmt yuv420p -movflags +faststart -an paris.mp4
```

420 frames (t = i/30, i = 0…419), no audio. Full capture+encode: **~57 s** on the RTX 5090.
ffprobe: 1280×720, 30/1 fps, 420 frames, 14.000 s, H.264 High, yuv420p, 5,273,676 bytes.

## Iteration notes

- Fixed `InstancedMesh` batch helper (`b.m` → `b.mesh`), color conversion in `setC`.
- Boat-funnel smoke originally cloned a static origin for 7 of 8 puffs → floating white balls;
  now all puffs share the live boat-funnel position.
- River was invisible from any camera: water sat below the quay coping and its strip normals
  faced down (backface-culled). Water raised to a flush ribbon, coping lowered, normals forced
  +Y, material DoubleSide.
- Camera solved against two constraints: whole 250-unit vertical span (rock underside → crane
  tops) in frame at start, river visible over the near quay at the end; settled at
  R 330→272, h 96→84, FOV 45.
- Spark points were 20 px white orbs; reduced to ~5 px additive orange with bloom.