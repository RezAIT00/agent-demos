# LITHOS — a world cut from stone

An ultra-realistic, photoreal-HDR voxel sandbox in a single HTML file (`blockworld.html`, three.js r170 via import map, everything else generated in code). The world is a true 1 m voxel grid. Every block can be mined and placed, and chunks stream and remesh live in Web Workers. The realism comes from procedural PBR materials, physically based lighting, atmosphere, volumetrics and post-processing layered on top of that grid.

## What is in it

**World (Web Workers, seeded, endless 16×16×256 chunks)**
- Layered noise terrain: continentalness, erosion and ridged mountains with 3D overhang noise, scree and talus at cliff bases, snow caps above a noisy snowline, river valleys carved down to sea level (with flow direction baked for the water shader), lakes, oceans and beaches. The beaches have a wet-sand band at the waterline and river-gravel beds. Strata bands (granite, slate, limestone, basalt at depth; sandstone and ochre in the mesas) show in every cliff face.
- 11 biomes with dithered transitions: Broadleaf Forest, Blossom Grove, Meadow, Snow Taiga, Alpine Peaks, Desert (dunes), Ochre Mesas (terraced), Mire Swamp, Beach, Ocean, Coral Shallows and River.
- Caves: spaghetti tunnels, cheese caverns and ravines. Lava fills everything below y=11. Five ores sit at different depths (coal, hematite, malachite, gold, skystone), and caves hold glowing lumen crystals and bioluminescent glowcaps.
- Five tree species with distinct silhouettes (Broadoak with branches and root flare, Paperbirch, Dawnblossom, Frostpine whorls, Mirewillow with hanging strands), plus saguaro cacti, boulders, fallen logs, and 14 plant blocks: grasses, ferns, five flowers, reeds, scrub, berry shrubs, mushrooms, lily pads, seagrass and pebbles.
- About 75 block types, including transparent ones (glass, ice, water, leaves), emissive ones (lava, torch, brass lantern, crystals, lit furnace, glowcaps) and functional ones: workbench, furnace with a glowing mouth and soot, strongbox with a hinged animated lid, a door that swings, and a ladder.

**Gameplay**
- First-person controller with pointer lock. Walk, sprint (Ctrl or double-tap W), crouch with an edge guard, jump, swim, climb ladders, and creative flight. AABB collision with 1-block auto step-up.
- Camera feel: head bob, camera inertia, sprint FOV kick and a landing dip.
- Viewmodel: a forearm with sleeve, cuff and hand holding the real item mesh (forged tool heads on wood-grain handles, a torch with a live flame, held blocks). It sways, swings and lowers to switch items, and is lit by the scene (CSM shadows, voxel torchlight).
- Mining uses hardness, tool type and tool tier, with a procedural crack and chip overlay. Lit debris cubes bounce and settle, dust puffs rise, block placement makes a thunk, and dropped items are small 3D objects that bob and get picked up.
- Hotbar and inventory. Crafting uses a 2×2 grid in the inventory and a 3×3 grid at the workbench, with 40+ shaped recipes: planks, sticks, four tool tiers × four tools, torches, furnace, strongbox, doors, ladders, lanterns, bricks, metal blocks and more. The furnace smelts with fuel and visible fire. Strongboxes store items. Item icons are rendered from the real 3D models.
- Survival mode has vitality, satiety, air, and fall, drowning, lava/fire and starvation damage, with death and respawn. Creative mode has flight, instant breaking and a searchable palette.
- Day/night cycle and a weather state machine (clear, cloudy, rain or snow, thunderstorm).
- Passive animals with procedural animation: Glade Stag (gait, grazing, ear flicks, tail), Hare (hopping) and flocking birds (boids). Original hostile night creatures: the **Hollow**, a gaunt bark-stone figure with ember fissures that raises its arms and flares its eyes before swiping, and the **Skitter**, a six-legged chitin crawler that rears and hisses before it leaps. Both use obstacle-probing pathing, deal knockback and flash when hit, and dissolve when they die.
- Fully synthesized WebAudio:
  - Footsteps per material (grass, gravel, stone, sand, snow, wood, water); mining, breaking and placing.
  - Ambience: wind that rises with altitude and storms, birdsong by day, crickets at night, rivers and surf, rain, thunder delayed by distance, cave drips, and fire crackle near torches and furnaces.
  - Spatial effects: HRTF panning, convolution reverb that crossfades to a long cave impulse underground, and a low-pass muffle underwater.
- Title screen over a live 3D scene, pause menu, settings (preset Low/Medium/High/Ultra, render distance, shadow quality, FOV, sensitivity, volume), an F3 debug overlay (FPS, frame time, draw calls, triangles, coordinates, biome, light, chunks), and save/load of world edits, player, inventories, containers and time to localStorage (auto-save every 60 s).

## Key rendering techniques
- **Procedural PBR material arrays.** Three 2D texture arrays are baked on the GPU at startup: albedo+height (sRGB), normal+AO+roughness, and metal+emissive+sparkle+tint-mask. That's 76 layers at 256² on High or 512² on Ultra, with full mipmaps and anisotropic filtering. Every material is written in GLSL: granite with mineral grain, sparse fractures and lichen; layered slate and sandstone; soil with clods, roots and pebbles; blade-stroke turf; rippled sand with grain sparkle; furrowed or plated bark; planks with grain, gaps and nail holes; ores with metallic glints, malachite banding and gold veins; ice with internal cracks; straw-course thatch; leaf-cluster atlases; and more.
- **Anti-tiling.** Per-block random rotation/flip for isotropic materials, flip-only for directional ones such as planks and bricks, and world-continuous mapping with a second rotated scale sample for soils and sand. On top of that come world-space macro variation, moss on shaded north faces and cave ceilings, snow on tops at altitude and in cold biomes, wetness near water, and rain puddles.
- **Parallax occlusion mapping** with self-shadowing toward the sun, clamped inside each block face so silhouettes stay cubic. **Bevelled edges in the shader:** per-face convex-edge masks from the mesher round the normals and add edge wear, while coplanar joints get grooves and AO.
- **Foliage.** Leaf blocks are clusters of alpha-tested leaf cards with canopy-oriented normals and backlit translucency. They use hashed alpha that TAA resolves, which stands in for alpha-to-coverage, plus a coverage-preserving distance boost. Dense geometric grass blades (up to 46 per block) are placed within the foliage radius and fade with distance. Grass, flowers, ferns, reeds and seagrass sway in a shared gusting wind field, and leaf cards flutter.
- **HDR pipeline.** Depth/normal prepass, then half-resolution GTAO, then a forward HDR (RGBA16F) pass, then the physically based sky and volumetric clouds behind it, then water and transparents, then screen-space reflections on wet surfaces, then raymarched volumetric fog. After that come TAA (YCoCg variance clipping, Catmull-Rom history), CAS sharpening, eye-adapting auto exposure (a log-luminance mip chain with asymmetric adaptation), a 13-tap physically scaled bloom chain, AgX tone mapping with a punchy look, and per-time-of-day grading.
- **Sky.** Hillaire-style atmosphere: transmittance LUT, multiple-scattering LUT and a per-frame sky-view LUT. The sun disc has limb darkening, and the moon disc is phase-lit by the sun. The night sky has procedural stars and a galaxy band. A CPU mirror of the same atmosphere supplies sun colour and correctly integrated sky irradiance to the shaders, with no GPU readback.
- **Volumetric clouds.** Raymarched over an earth-curved slab using a baked 96³ Perlin-Worley shape texture and a 32³ Worley detail texture. A texture-driven weather map places cumulus by day and storm towers in bad weather. Lighting uses dual-lobe phase, powder and multi-scatter octaves, and lightning lights the clouds from inside. Cloud shadows fall on the terrain.
- **Shadows.** Four stable texel-snapped cascades in a depth atlas (2048² per cascade on High, 3072² on Ultra), with blocker-search PCSS soft filtering, normal-offset bias and cascade dithering.
- **Light.** Voxel light propagation runs in the workers: sky light and **RGB** block light, BFS over a 3×3-chunk region, so caves are truly dark and torches colour walls warm. Smooth per-vertex light and per-vertex AO come from the mesher, plus a ground-albedo bounce term (warm under sandy overhangs). Up to 16 flickering shadowless point lights are budgeted from the nearest torches, lanterns, furnaces, lava and crystals.
- **Volumetric fog and light shafts.** Raymarched against the shadow cascades, giving god rays through canopies and cave mouths. A 64³ voxel light volume around the camera makes cave air dark and lava haze glow. Height fog and aerial perspective use the sky LUT, so distant mountains turn blue and soft.
- **Far horizon.** A smooth heightfield LOD (4 m and 8 m cells) extends the horizon to about 1.8 km on High and 2.6 km on Ultra beyond the voxel render distance, and an infinite far-ocean plane is shaded with Fresnel sky reflection and sun glint.
- **Water.** Gerstner waves (vertex plus per-pixel), two-phase flow mapping that follows each river's baked current, rain ripple rings, and a baked detail normal map. Reflections use a world-space SSR march with sky fallback, and refraction uses depth-based absorption (turquoise shallows to deep blue). Shore foam, caustics on submerged blocks, an underwater medium with colour shift, and muffled audio complete it.
- **Lava** is shaded as drifting dark crust plates with incandescent veins and hot spots, and it lights its surroundings through the voxel light and point lights.
- **Weather.** GPU rain streaks occluded by a roof heightmap, splash crowns, snowfall in cold biomes, wetness that darkens surfaces and lowers roughness, puddles that become mirrors, and forked procedural lightning that lights the world and the clouds, followed by thunder.
- **Cinematic camera.** Supersampling and motion blur come from deterministic sub-frame accumulation. A subtle sun lens flare, chromatic aberration, vignette and film grain are used in the cinematic only.

## Controls
| Key | Action |
|---|---|
| Mouse | look (click to capture the pointer) |
| W A S D | move |
| Space | jump / swim up (creative: double-tap toggles flight, then rise) |
| Shift | crouch (does not fall off edges) / descend when flying |
| Ctrl or double-tap W | sprint |
| Left mouse | mine / attack |
| Right mouse | place block / use (workbench, furnace, strongbox, door) / eat |
| 1–9, mouse wheel | select hotbar slot |
| E | inventory and crafting (creative: searchable palette) |
| Q (Ctrl+Q) | drop one item (drop the stack) |
| F | toggle flight (creative) |
| T | skip time forward 3 hours |
| F3 | debug overlay |
| Esc | pause menu (settings, save, survival/creative toggle) |

URL options: `?demo=1` cinematic (exposes `window.renderAt(t)`), `?demo=1&play=1` real-time preview, `?autostart=survival|creative`, `?noui=1`.

## Cinematic and video
`blockworld.html?demo=1` loads seed 20261202 on the Ultra preset and stages a small village and a lava-and-crystal cavern as deterministic world edits. It then exposes `window.renderAt(t)`, which poses camera, sun, clouds, weather, water, wind, foliage, creatures, particles and lightning as a pure function of `t`. Each output frame averages K jittered sub-frames spread over a 180° shutter, with temporal history disabled and exposure metered from the frame itself. Re-rendering a frame is byte-identical; this was checked with `tools/determinism.mjs`, which renders frames out of order and compares hashes.

Shots (30.0 s, fades through black at the cuts):
- 0–5 s: sunrise over the ocean from a coastal mountain (sun glitter, volumetric clouds lit from below).
- 5–10 s: a slow glide through a forest-edge meadow (dappled light, waving grass, grazing stags).
- 10–16 s: into a mossy cave mouth and down a torch-lit tunnel to a lava-and-crystal cavern, with scripted eye adaptation.
- 16–20 s: golden hour over desert dunes and ochre mesas (backlit god rays).
- 20–25 s: a thunderstorm over the village (forked lightning, rain streaks and splashes, a rain-soaked reflective plaza).
- 25–30 s: a crane up over the lantern-lit village into the starry night sky and galaxy band.

Camera paths are checked automatically for clipping by sampling the solid voxels around the camera every 0.1 s. Through the cave, a small sphere of air is carved along the path as part of the staging edits.

Render command (headless Chromium on the NVIDIA GPU via EGL, 3840×2160 supersampled, 6 sub-frames per frame, downsampled in linear light to 1920×1080, raw RGBA piped to ffmpeg):
```
node tools/capture.mjs blockworld.mp4 60 30 3840 2160 6
# browser: chromium --headless=new --use-gl=angle --use-angle=gl-egl --ignore-gpu-blocklist --enable-gpu
#          env __EGL_VENDOR_LIBRARY_FILENAMES=/usr/share/glvnd/egl_vendor.d/10_nvidia.json  (WEBGL_debug_renderer_info: NVIDIA GeForce RTX 5060 Ti)
# ffmpeg -f rawvideo -pix_fmt rgba -s 1920x1080 -r 60 -i - -vf vflip -c:v libx264 -preset slow -crf 16 -profile:v high -pix_fmt yuv420p -movflags +faststart -an blockworld.mp4
```
Source modules live in `src/` and `node build.mjs` concatenates them into the single `blockworld.html`. The worker source is embedded as a string and started from a Blob URL. `tools/` holds the capture, determinism, screenshot and play-test scripts.

## Performance (RTX 5060 Ti, headless Chromium measurements)
- High preset at 1920×1080 in a dense broadleaf forest (577 chunks loaded, render distance 12): about 76 fps in the live loop (vsync-capped harness) and 7.1 ms per frame measured with `gl.finish()`. That's about 3,300 draw calls per frame including the 4 shadow cascades and prepass.
- Chunk generation takes about 9 ms per chunk and meshing plus light 15–25 ms, all in 6–8 Web Workers. A remesh after an edit takes one worker round trip.
- Film capture averaged about 0.5 s per output frame at 3840×2160 with 6 sub-frames.

## Build time
About 2 h 45 min wall-clock (09:18 to about 12:03 local), including three full 1800-frame renders of 15–18 min each.

Final video (ffprobe): 1920×1080, 60/1 fps, 1800 frames, 30.000 s, H.264 High, yuv420p, about 80.2 MB (21.4 Mbit/s), no audio.
