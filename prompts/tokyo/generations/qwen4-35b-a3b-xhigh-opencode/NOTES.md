# Tokyo floating island — build notes

## What was built
A single self-contained HTML file (`tokyo.html`, ~57 KB of code) using three.js **0.160.0** (core + `examples/jsm` postprocessing addons) loaded via an import map from jsdelivr. Everything is generated in code: no downloaded models, textures, HDRIs or fonts. All surface detail comes from code-built geometry (polar-grid terrain, layered strata skirts, lathe/lattice/cone primitives) and small canvas-generated textures (tower lattices, billboards, vending machines, water, waterfall streaks, sky gradient).

Scene contents:
- Irregular oval floating island (noise-modulated coastline), layered rock strata cliffs, mossy outcrops, hanging flowering vines, stalactite underside.
- Sumida-style river across the island with animated waves, pouring off both edges as waterfalls with mist, plus 3 smaller rim waterfalls.
- Snow-capped Mount Fuji backdrop; 6 bobbing floating islets (torii gate, stone lantern, koi pond + red arched bridge, glowing vending machine, bonsai pine, tea house with mini waterfall).
- Landmarks: Skytree (lattice shaft, two ring decks, antenna), Tokyo Tower (red/white lattice, two decks, splayed legs), Sensō-ji (Kaminarimon with swaying giant lantern, 5-story pagoda, curved-roof main hall), Shibuya scramble (zebra + diagonal stripes, billboard buildings, 6 s light cycle with diagonal crowds and crossing cars), Imperial Palace (tiered keep on stone walls, moat, Nijubashi), Rainbow Bridge (white suspension), Meiji Shrine giant torii + dense forest, elevated Shinkansen loop with a 4-car train doing exactly one lap per loop.
- Life: ring road with taxis/buses crossing two stone arch bridges, cyclists, ping-pong walkers (some with umbrellas), yakatabune boats with lanterns, circling cranes, wrapped-fall cherry petals, 3 hot-air balloons, voxel clouds, koinobori streamers, zen gardens, koi ponds, stone lanterns, vending machines, ~300 tiny people.
- Sunny late-morning key light with soft shadows, hemisphere fill, deep-blue gradient sky dome, subtle UnrealBloom, ACES tone mapping.

## Key techniques
- **Deterministic animation**: every moving thing is a pure function of `t` with periods that divide 12 s (integer cycle counts per loop), so `renderAt(t)` poses the whole scene and `t=12` matches `t=0` exactly (verified byte-identical screenshots).
- **Capture**: `playwright`-style frame stepping with `puppeteer-core` driving Edge/Chrome on the real GPU (`--use-angle=d3d11`, verified via `WEBGL_debug_renderer_info` = NVIDIA RTX 5090, not SwiftShader). Rendered at 2160×2160 (2× supersample), screenshotted per frame and piped as a PNG stream into ffmpeg, downscaled with Lanczos to 1080×1080.
- **Seamless loop**: camera does a 50° ping-pong orbit (cosine easing) with a slight mid-loop zoom-in; all wraps (petal fall, water scroll, train lap) use integer cycles per 12 s.

## Render command
```
node render.js
```
which spawns:
```
ffmpeg -y -f image2pipe -framerate 30 -i pipe:0 -vf scale=1080:1080:flags=lanczos -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 18 -movflags +faststart -an tokyo.mp4
```

## Timing
- Started 2026-12-03 21:09:48, finished ~21:37 local → **~27 minutes** total wall clock (scene build + iteration + 2 full renders).
- Each full 360-frame capture+encode: ~61 s (2160×2160 supersampled frames piped straight into ffmpeg on an RTX 5090).