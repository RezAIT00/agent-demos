# Walt Disney World — Floating Voxel Diorama

## Overview

`disney-world.html` is a single, self-contained Three.js (`0.187.0` pinned via jsdelivr import map) procedural WebGL2 voxel diorama of **Walt Disney World (Orlando, Florida)** perched on an irregular oval floating island at golden hour. Zero external textures, models, HDRIs, or fonts are loaded; every voxel, landmark, water surface, shader, environment map, and animation is synthesized procedurally in code.

### What Was Built

- **Floating Island & Waterways**: Irregular organic oval coastline (`176 × 64 × 144` voxel terrain grid) with layered Florida rock strata (cream limestone, orange sandy clay, tan sandstone, dark peat bands, mossy outcrops), jagged stalactite underside spikes, hanging gnarled roots, draped grey Spanish moss, leaning palm fronds, and cascading clustered pink bougainvillea along the rim. Turquoise **Seven Seas Lagoon** (with palm-covered Discovery Island & ferry dock) joins **Bay Lake** via a curving channel, feeding **two wide cascading waterfalls** with sunlit mist clouds, plus **four smaller rim waterfalls** fed by Rivers of America, World Showcase Lagoon, the Savanna creek, and Fantasyland brook.
- **Six Bobbing Floating Islets**:
  1. Pink flamingo pond with animated flamingos and its own mini waterfall + mist (front-left)
  2. White-and-red lighthouse on a sandbar with a rotating golden beacon cone (front-right)
  3. Red-and-white striped lifeguard tower on a little palm beach with umbrellas (mid-right)
  4. Victorian carousel with red-and-white striped canopy, glowing rim bulbs, and 8 bobbing horses (mid-left)
  5. Spinning teacup ride with pastel lantern garland, oversized teapot, and doubly-spinning colorful teacups (back-left)
  6. Vintage striped balloon-vendor cart tethered to a swaying bouquet of 30 glossy colorful balloons (back-right)
- **Nine Iconic Landmarks** (architecture-only, no characters, mascots, logos, or text signage):
  1. **Cinderella Castle** (center hero, 0.35-unit voxel grid): cream/white & blush-rose stone masonry, moat with arched stone bridge, Gothic archway, clock face, 18+ slender turrets with deep royal-blue conical roofs, gold trim and finials, fluttering pennants, and warm glowing windows.
  2. **Main Street, U.S.A. & Train Station**: red-brick Victorian train station with clock turret, mansard roof, and brick entry arches leading down a brick avenue flanked by colorful Victorian storefronts, striped awnings, ornate white trim, and glowing gas lamps to the flower-ringed Castle Hub.
  3. **Spaceship Earth**: silver geodesic sphere built from 3,840 raised 3-facet Alucobond triangular pyramids on 6 splayed legs above a glowing fountain plaza, beside **World Showcase Lagoon** ringed by a 5-tier red pagoda (with Torii gate), stepped Maya stone pyramid, Moroccan Moorish arch & minaret, and German half-timbered village.
  4. **Tree of Life & Savanna**: sculpted flared baobab trunk with embossed bas-relief animal silhouettes carved directly into the bark (elephant with tusks, lion mane, soaring bird, antlered deer) under a vast multi-layered emerald voxel canopy dome, surrounded by a golden savanna with umbrella acacias, spotted giraffes, and tusked elephants.
  5. **Space Mountain**: stepped white conical dome with 24 sweeping radial flying-buttress ribs, central spire, and a perimeter ring of 18 thin pointed white spires.
  6. **Big Thunder Mountain**: stratified Monument Valley red-orange desert rock spires with carved rock tunnels, wooden mining headframe, water tower, timber trestles, and a fast runaway mine train.
  7. **Hollywood Tower Hotel**: asymmetric weathered tan-and-dusty-rose Pueblo Deco tower with Spanish clay-tile domes, charred jagged lightning scar, and an open vertical drop shaft with an animated glowing drop-ride elevator plunging and rising.
  8. **Contemporary Resort**: tall slanted concrete A-frame with terraced glowing balconies, rooftop lounge, and a cavernous open central atrium aligned directly to the monorail guideway.
  9. **Monorail**: elevated curved concrete guideway beam looping around the entire island and slicing straight through the Contemporary Resort atrium, carrying three articulated white monorail trains with red, teal-blue, and gold stripes.
- **Parks, Transit & Living Details**: tall coconut palms, multi-clustered live oaks draped in Spanish moss, water-edge bald cypresses, clipped topiaries, vivid red/yellow/purple flower beds, winding walkways, 360 animated park guests (many holding colorful balloons or pushing strollers), 5 rolling Main Street parade floats, a red steam locomotive + passenger cars circling the railroad with rising steam puffs, a white multi-deck paddle-wheel riverboat with twin smoking stacks on Rivers of America, 2 ferryboats + 5 motorboats with animated V-wakes, 2 Disney Skyliner gondola cableway lines, 16 flapping egrets & pelicans, 3 drifting red/white/blue hot-air balloons, peach-lit white voxel clouds, and a repeating 8-shell golden-hour fireworks display bursting above Cinderella Castle.

## Key Technical Techniques

- **Culled-Face Voxel Mesher with Baked Per-Vertex Corner AO**: `VoxelGrid` emits only exposed faces across matte, metallic, and emissive material buckets, computing classic 4-neighbor corner ambient occlusion per vertex with quad-diagonal flipping to eliminate interpolation anisotropy. Colors are converted via `THREE.Color.setHex()` into linear space before writing vertex buffers to preserve saturated hues under ACES Filmic tone mapping.
- **Procedural Golden-Hour Atmosphere & Lighting**: Custom GLSL sky dome shader grades from luminous golden-peach and coral-pink behind the island horizon up into twilight violet and deep starry cobalt sapphire above the fireworks; a procedural `PMREMGenerator` environment map is baked directly from this sky dome for authentic reflections on Spaceship Earth's metallic facets and castle gold finials. A low 15° golden sun (`4096×4096` `PCFSoftShadowMap`) pairs with cool twilight fill, warm horizon under-bounce, and local warm practical point lights.
- **Post-Processing & Antialiasing**: 4× MSAA `HalfFloatType` `EffectComposer` running `RenderPass` → `UnrealBloomPass` (high threshold `0.86`, subtle strength `0.34`) → `OutputPass` (ACES Filmic tone mapping).
- **Deterministic 12.0s Seamless Loop**: Seeded Mulberry32 PRNG for world generation; `updateScene(t)` is a pure periodic function of `p = ((t % 12) + 12) % 12 / 12` with integer loop frequencies for every animated system. Camera sweeps a smooth 50° sinusoidal arc (`±25°` centered on Cinderella Castle) with active velocity from frame 0 and gentle zoom-in. Verified byte-for-byte identical PNG output at `t = 0.0` and `t = 12.0`.

## Visual Iteration & Fixes Made

During multi-angle and landmark close-up inspections, the following refinements were made before final capture:
1. Adjusted sky shader vertical horizon offset to align with the 27.5° downward diorama pitch so the full peach/pink-to-deep-blue sunset gradient sits directly behind the island and fireworks.
2. Replaced gridded sine-cosine water shimmer (which produced circular dots) with 4-wave directional interference ripples.
3. Clamped cliff-rim vegetation placement strictly inside terrain bounds and switched hanging bougainvillea to organic multi-puff cascades, removing edge floaters.
4. Upgraded fireworks to `AdditiveBlending` multi-bead radial comet trails with jewel-toned HDR colors and replaced blocky sky star rectangles with smooth pinpoint stars.
5. Lowered and nudged the waterfront monorail arc forward so Main Street Train Station and Main Street U.S.A. remain unobstructed, balanced `castleGlowLight` to eliminate gable hotspots, and tuned islet/cloud framing so zero elements clip across the 50° orbit.

## Render Command & Timing

Captured deterministically frame-by-frame via headless Microsoft Edge (`playwright-core`) on real hardware Direct3D11 WebGL2 (`ANGLE (AMD, AMD Radeon(TM) Graphics (0x000013C0) Direct3D11 vs_5_0 ps_5_0, D3D11)` — verified non-SwiftShader) at **2× supersampled 2160×2160**, piped as lossless PNG frames directly into FFmpeg with Lanczos downscaling to 1080×1080:

```powershell
node render.mjs video
```

Underlying FFmpeg pipeline executed by `render.mjs`:

```bash
ffmpeg -y -f image2pipe -vcodec png -framerate 30 -i - \
  -vf scale=1080:1080:flags=lanczos \
  -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 16 -preset slow \
  -movflags +faststart -an disney-world.mp4
```

- **Total render & encode wall time**: `112.8 s` (~0.31 s/frame at 2160×2160 + Lanczos downscale & libx264 slow encode)
- **Output verification (`ffprobe`)**: `1080×1080`, `30 fps`, `360 frames`, `12.000000 s`, H.264 High (`yuv420p`), no audio, `12,737,168 bytes` (`12.15 MB`, `8.49 Mbps`).
- **Stills**: Extracted directly from `disney-world.mp4` into `stills/` at `0.0s`, `3.0s`, `6.0s`, and `9.0s`.
