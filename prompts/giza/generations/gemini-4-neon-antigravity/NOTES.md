# Giza ~2560 BC — Great Pyramid of Khufu Under Construction

## Overview

`giza.html` is a single self-contained Three.js (`three@0.187.0` pinned via jsDelivr import map, zero external textures, models, HDRIs, or fonts) floating voxel diorama animation depicting the Giza plateau during the summer Nile inundation (~2560 BC) with the Great Pyramid of Khufu two-thirds built. Opening `giza.html` plays the 14-second loop live; calling `window.renderAt(t)` deterministically poses every object, shader, particle, and camera for time `t` (in seconds) with zero dependence on wall-clock time or `Math.random()`.

## What Was Built

- **Floating Stratified Giza Plateau Island**:
  - Single-source-of-truth height/zone sampler (`getSurfaceInfo` / `getUndersideY`) with neighbor-culled instanced rounded voxels (`RoundedBoxGeometry`).
  - Thick pale limestone upper beds over golden sandstone bands over warm dark Nile-mud/silt strata, tapering into jagged stalactite-like rock spikes with gently bobbing detached rock shards beneath the slab.
- **The Great Pyramid of Khufu (Hero)**:
  - 35×35 base built across 18 distinct uneven-height courses (~2/3 of full height) with an unmistakable 12.2×12.2 flat working platform and a partially laid active 19th course.
  - Every exterior block is an individual instanced rounded-box stone with mortar/shadow joints and organic width/height/depth variation: brilliant polished white Tura limestone casing on the lower courses, rough protruding undressed casing with recessed backing stones through the mid-upper courses, and earthy yellow-grey nummulitic core limestone blocks on the upper courses and summit.
  - Running-bond staggered mudbrick-and-rubble supply ramp climbing the South face with transverse dark cedar timber sleepers and an unobstructed **gilded capstone (pyramidion)** gleaming on a ceremonial wooden sledge at its foot.
- **Khufu's Complex, Quarry & Workers' Town**:
  - Stepped limestone quarry pit cut just south of the pyramid with dark cut channels, half-freed blocks still attached at their base, wedged/freed blocks, timber exit ramp, and 2 glowing copper-smith tool-resharpening fires with rising smoke.
  - Three small queens' pyramids (G1-a, G1-b, G1-c) at three distinct construction stages (nearly complete cased, half-built with mini-ramp, early foundation courses), rows of flat-topped battered-wall mastaba tombs (Western, Northern, and Eastern cemeteries), Mortuary Temple terrace, and a raised stone Causeway descending to the Valley Temple (with rose Aswan granite lintel and interior pillars) at the harbor.
  - Mud-brick workers' town (Heit el-Ghurab) with roof-beamed barracks, woven awnings, 5 glowing clay bread ovens & brewing vats emitting curling voxel smoke, a walled courtyard of 6 domed beehive granaries, and walled cattle pens with grazing Egyptian cattle.
- **The Nile in Flood, Harbor, Canal & Riverbank**:
  - Custom animated GLSL floodwater shader (rich green-brown Nile silt-water with morning solar glints and accelerating white foam along the rim) filling a stone-lined harbor basin, an inland canal cut toward the plateau, and spilling off the front rim as a broad cascading waterfall (custom animated ribbon sheet + tumbling voxel foam droplets + soft sunlit radial mist sprites).
  - Irrigated emmer wheat plots with bunds and water ditches, swaying date-palm groves with hanging date clusters, and swaying papyrus reeds.
- **Living World (All Deterministically Animated from Frame 1)**:
  - **~300 tiny articulated voxel people (~3 voxels tall)**: 3 well-spaced ramp hauling gangs (sledges, long taut ropes, synchronized rhythmic leaning haulers, front water-pourer tipping a clay jar onto darkened wet sand, and a rhythm clapper atop each block); 3 summit lever teams rocking blocks with billowing dust puffs; stone dressers on East scaffolding & summit edge with flying limestone chips; 24 quarrymen pounding dolerite balls and copper chisels with flying chips; overseers with staffs; scribes tallying on papyrus; streams of water carriers with shoulder jars; 12 pack donkeys with drivers; 3 yoked ox teams dragging Tura limestone and pink Aswan granite sledges up from the harbor.
  - **River Traffic & Wildlife**: 4 wooden cargo barges with square linen sails and pivoting steering oars (2 moored unloading white Tura blocks and a huge pink Aswan granite beam onto quay timber rollers, 2 sailing the flooded Nile), 6 bobbing reed fishing boats (including one inside the canal), 20 wading/pecking sacred ibises & egrets, an animated Nile crocodile sliding off the reed bank into the water with splash streaks, and 9 hierarchical swept-wing kites circling high above the pyramid.

## Key Rendering & Visual Techniques

- **Early-Morning Raking Lighting**: Low East-Northeast directional sun (~14.5° elevation, 4096×4096 `PCFSoftShadowMap`) raking across the East Tura casing for a warm white-gold glow, paired with a cool shadow-blue `HemisphereLight` (`#4c82d4` sky / `#996e42` desert bounce) producing crisp long blue shadows across the plateau.
- **Procedural Atmosphere & Reflections**: Custom early-morning gradient sky dome shader, procedural `PMREMGenerator` environment map (scaled to `environmentIntensity = 0.28` to preserve deep shadows while giving crisp specular glints on gold and polished casing), subtle golden river haze sprites, and 480 drifting sunlit airborne dust motes.
- **Post-Processing Pipeline**: Half-float 4× MSAA `EffectComposer` → `RenderPass` → `GTAOPass` (clipped to island AABB for crisp voxel-crevice ambient occlusion) → `UnrealBloomPass` (soft halo selectively catching sunlit Tura casing, gilded capstone, embers, and water speculars) → `OutputPass` (`ACESFilmicToneMapping`).
- **Determinism & GPU Verification**: Seeded `mulberry32` PRNG (including temporarily seeding `Math.random` during `GTAOPass` noise initialization) verified via SHA-256 comparison of repeated `window.renderAt(5.0)` captures (`match=true`). Hardware D3D11 WebGL verified via `WEBGL_debug_renderer_info` (`ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11)` — non-SwiftShader).

## Exact Render Command & Timings

Rendered deterministically frame-by-frame (420 frames, `t = f / 30` for `f = 0..419`) at 2× supersampling (`2560×1440`) via `playwright-core` driving headless Microsoft Edge (`--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --enable-webgl --headless=new`) over a local HTTP server on a random `4xxxx` port, piping lossless PNG frames directly into `ffmpeg`:

```powershell
Set-Location "<this folder>"
node render.mjs --video
```

Internally `render.mjs` runs `ffmpeg` with:

```text
ffmpeg -y -f image2pipe -vcodec png -r 30 -i - \
  -vf scale=1280:720:flags=lanczos \
  -c:v libx264 -profile:v high -level:v 4.1 -pix_fmt yuv420p \
  -crf 16 -preset slow -movflags +faststart -an \
  <this folder>\giza.mp4
```

- **Total 2× supersampled video render time**: `203.0 s` (~3m 23s for 420 frames at `2560×1440` + Lanczos downscale + libx264 CRF 16 slow encode).
- **Output stats (`ffprobe`)**: `1280×720`, `30 fps`, `420 frames`, `14.000000 s`, H.264 High (`avc1`, level 4.1, `yuv420p`), no audio, `10,793,144 bytes` (`10.29 MiB`).
- **Stills**: 4 PNG frames extracted directly from `giza.mp4` saved in `stills/` (`01_establishing_00s.png`, `02_nile_harbor_06s.png`, `03_ramp_town_09s.png`, `04_pyramid_summit_14s.png`).
