# Walt Disney World — Floating Voxel Diorama

## What Was Built

A single self-contained Three.js HTML file ([disney-world.html](disney-world.html)) that procedurally generates and animates an ultra-detailed golden-hour voxel diorama of **Walt Disney World (Orlando, Florida)** floating in the sky, along with a deterministic 2× supersampled 12-second looping MP4 render ([disney-world.mp4](disney-world.mp4)) and extracted video stills ([stills/](stills/)).

### Floating Island & Water Network
- **Irregular organic oval island** with a wavy multi-harmonic coastline, thick layered Florida rock strata cliffs (dark peat bands, warm tan sand, saturated orange sandy clay, cream limestone), mossy protruding rock ledges, hanging gnarled roots, grey Spanish moss, cliff-edge arching palms, and cascading pink bougainvillea clusters.
- **Sculpted jagged stalactite underside** tapering down into layered rock spires underneath the entire island.
- **Turquoise Seven Seas Lagoon** in front of Cinderella Castle with a sandy palm-covered island in its center, joined by a curving channel to **Bay Lake**, plus **World Showcase Lagoon**, **Castle Moat**, and **Rivers of America** with a wooded inner isle.
- **Waterfalls & Mist**: Two wide main waterfalls pouring off the south-southwest edge of Seven Seas Lagoon and the front-east edge of Bay Lake, plus four smaller rim waterfalls around the island, all rendered with translucent aqua waterfall curtains, hundreds of falling foam/turquoise voxel droplets, and rising billowing mist clouds.
- **Six gently bobbing floating islets** framing the main island:
  1. Striped **Carousel** with rotating red-and-white canopy, glowing lights, and bobbing painted horses.
  2. **Spinning Teacup Ride** with counter-rotating pastel teacups, teapot centerpiece, and lantern poles.
  3. **Balloon-Vendor Cart** with a striped canopy and a huge bouquet of 26 colorful balloons on strings.
  4. **Pink Flamingo Pond** with wading hot-pink flamingos, tropical foliage, and its own animated **mini waterfall**.
  5. **White Lighthouse on a Sandbar** with a red-trimmed tower, keeper's cottage, and rotating warm volumetric beacon.
  6. **Striped Lifeguard Tower** on a little sandy palm beach with a turquoise tidepool.

### Recognizable Landmarks (Zero Characters, Mascots, Logos, or Signage)
- **Cinderella Castle (center hero)**: 0.5-voxel high-detail gothic keep with battered lower stone fortress walls, arched gateway with gold filigree medallion, paved stone courtyard & moat bridge, 15 slender asymmetric turrets with deep royal-blue conical tiled roofs and gold finials, one towering central spire, and warm glowing lancet windows.
- **Main Street, U.S.A.**: Red-brick Main Street Train Station with arched entryways, teal hip roof, and cupola spire leading down a straight brick boulevard flanked by 12 colorful Victorian storefronts (pastel rose, mint, buttercream, sky blue, coral, lavender, crimson brick) with striped awnings, glowing display windows, corner cupolas, and iron gas lamps into the circular Castle Hub plaza.
- **Spaceship Earth & World Showcase**: Gleaming brushed-silver 3D geodesic sphere (subdivided icosahedron with 320 protruding triangular pyramid facets and dark geometric seams) raised on 6 angled legs beside World Showcase Lagoon ringed by 4 pavilions: a **Red Japanese Pagoda**, a **Stepped Stone Pyramid**, a **Moorish Arch & Minaret**, and a **Half-Timbered European Village**.
- **Tree of Life & Savanna**: 0.5-voxel gnarled baobab trunk with high-relief carved animal shapes in the bark (elephant with curved trunk & tusks, lion with radiating mane, spreading eagle/owl wings, rhino & antlers) crowned by a sprawling clustered emerald-to-sunlit-lime canopy, surrounded by golden savanna, flat-topped acacia trees, watering hole, and gently animated giraffes and elephants.
- **Space Mountain**: Gracefully flared white ribbed conical dome with 12 protruding structural ribs, glowing cyan accent rings, lantern crown, and 12 pointed perimeter spires.
- **Big Thunder Mountain**: Layered red-orange, burnt-sienna, and ochre Monument-Valley-style desert rock spires with carved tunnels, wooden trestle bridges, water tower, cacti, and a racing runaway mine train.
- **Hollywood Tower Hotel**: Tall weathered tan-and-rose Pueblo Deco stepped tower with terracotta roofs, bronze belfry dome, jagged charred lightning scar, and an open central drop-ride shaft with a glowing elevator cabin rising, pausing, plunging, and bouncing.
- **Contemporary Resort & Monorail**: Iconic concrete-and-glass A-frame hotel with recessed balcony bays, glowing interior concourse mural, and an open central atrium through which elevated monorail beams carry 3 articulated white monorail trains (red, teal, and gold stripes) looping around the entire island.

### Parks, Life, Lighting & Seamless 12s Animation
- Lush Florida palms, live oaks draped in Spanish moss, water's-edge cypress trees, clipped topiaries, and vivid flower beds; 350+ walking voxel guests (many holding colorful balloons, some pushing strollers); 4 vibrant parade floats circling Main Street and the Castle Hub; a red steam train with puffing steam circling the castle park through the Train Station; a white paddle-wheel riverboat with spinning stern wheel and smoking stacks on Rivers of America; 2 double-deck ferries and 5 motorboats trailing V-shaped foam wakes; 16 candy-colored Skyliner gondola cabins gliding on cables; 18 flapping egrets and pelicans; 3 red, white, and blue hot-air balloons; 16 drifting voxel clouds; and an 8-burst repeating chrysanthemum voxel fireworks sequence above Cinderella Castle.
- **Golden-hour lighting & postprocessing**: Custom gradient sky dome grading from luminous peach and rose-pink at the horizon to deep twilight cobalt blue overhead, procedural PMREM environment map, low warm directional sunlight with 4096×4096 `PCFSoftShadowMap` shadows, cool twilight indigo fill & rim lighting, subtle `UnrealBloomPass`, and `ACESFilmicToneMapping` via `OutputPass`.

---

## Key Technical Highlights

1. **Dual-Resolution Culled Voxel Mesher (`VoxelGrid`)**:
   - Main island terrain, layered Florida strata, cliffs, stalactites, Big Thunder Mountain, foliage, and pathways run on a `293 × 189 × 245` integer voxel grid (`scale = 1.0`).
   - Hero architectural landmarks (Cinderella Castle, Main Street & Train Station, Spaceship Earth, Tree of Life, Space Mountain, Hollywood Tower Hotel, Contemporary Resort, World Showcase pavilions) and animated models are built in dedicated `0.42–0.58` sub-voxel grids for museum-grade detail while preserving a 100% unified voxel aesthetic.
   - Total procedural build & meshing time on startup: **~0.9 seconds**.
2. **Two-Scale Baked 3D Vertex Ambient Occlusion + Anti-Aliased Micro-Bevel**:
   - Every exposed voxel quad computes Minecraft/MagicaVoxel-style 8-neighbor per-vertex AO with anisotropic quad diagonal flipping **plus** 5-tap macro cavity occlusion (2–3 voxels outward) for rich overhang and recess depth.
   - A custom `onBeforeCompile` fragment hook applies subtle per-voxel edge bevel shading attenuated by `fwidth(vVoxUv)` so close blocks feel crisply tactile while distant edges remain completely shimmer-free.
3. **Zero-Z-Fighting Custom Shimmering Water Shader**:
   - Water surfaces are generated from the exact basin mask with per-vertex depth attributes, rendering turquoise shallow-to-deep color transitions, animated shoreline foam, Fresnel sunset reflection, and golden sun specular glints cleanly above sculpted seabed voxels.
4. **100% Deterministic Periodic Simulation (`?render=1` + `window.renderAt(t)`)**:
   - Every RNG is seeded (`mulberry32` + integer spatial hashes) with zero `Math.random()` or wall-clock dependencies.
   - All orbital angles, spline loops, water waves, waterfall cascades, smoke puffs, drop-tower cycles, fireworks bursts, and the 50° sinusoidal camera orbit + gentle zoom-in are strict periodic functions of `t mod 12.0`.
   - Verified via WebGL `readPixels` comparison of `renderAt(0)` vs `renderAt(12)`: `maxDiff = 1/255` across `2 / 1,166,400` pixels (99.9998% bit-identical).

---

## Exact Render Command & Verification

### Dependencies & Hardware
- Three.js pinned at `0.175.0` via jsDelivr import map (`three` + `EffectComposer`, `RenderPass`, `UnrealBloomPass`, `OutputPass`).
- Deterministic frame capture via local `playwright-core` driving Chrome headless on real GPU:
  `ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Ti (0x00002782) Direct3D11 vs_5_0 ps_5_0, D3D11)` with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`.
- Rendered at **2× supersampling (2160×2160, 4× MSAA HalfFloatType EffectComposer)** and piped frame-by-frame as PNG into `ffmpeg` with Lanczos downscaling to 1080×1080.

### Render Command
```powershell
node render.mjs --video --scale=2
```
Underlying `ffmpeg` encoding pipeline invoked by `render.mjs`:
```bash
ffmpeg -y -f image2pipe -vcodec png -framerate 30 -i pipe:0 \
  -vf scale=1080:1080:flags=lanczos \
  -c:v libx264 -profile:v high -level:v 4.2 -pix_fmt yuv420p \
  -crf 16 -preset slow -movflags +faststart -an disney-world.mp4
```

### Render Time & `ffprobe` Verification
- **Total render & encode duration**: **125.3 seconds** (~3.02 fps at 2160×2160 4× MSAA on RTX 4070 Ti).
- **Resolution**: `1080x1080` (progressive)
- **Frame rate**: `30/1` (30 fps)
- **Frame count**: `360` frames
- **Duration**: `12.000000` seconds
- **Codec / Profile / Pixel Format**: H.264 (`avc1`), High Profile Level 4.2, `yuv420p`, no audio stream, `+faststart` (`moov` atom at start)
- **File size**: `15,763,540` bytes (~15.03 MiB)
