# Task: a visually mind-blowing HDR voxel sandbox game in ONE HTML file

Build a complete, playable first-person voxel sandbox game (explore, mine, build, craft, survive the night) as ONE self-contained HTML file with three.js. It is a public showcase posted on X: the graphics must be HDR and visually mind-blowing, the kind of shot where people ask "this runs in a browser?". It must also be a real, comprehensive game, not a tech demo with a camera.

Make it an original game: invent its name, block set, creatures, items and UI. Do not copy any existing game's name, logo, textures, characters, sounds or menus.

## Your folder
Work ONLY inside `{{FOLDER}}` (create it if missing). Apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

## Hard rules
- One file, `blockworld.html`. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs, sound files or fonts: every texture, model, sound and the sky is generated in code. Web Workers from Blob URLs are fine.
- Smooth: 60 fps at 1080p with a generous render distance on a modern GPU. Mesh chunks off the main thread or in time-sliced batches so streaming never stutters.

## World
- Seeded, effectively endless terrain streamed in 16x16 chunks (tall world, deep underground): layered noise with continents, rolling hills, cliffs, tall mountains with snow caps, rivers, lakes and oceans with beaches.
- At least 6 distinct biomes with smooth transitions (e.g. temperate forest, birch/cherry grove, desert with dunes and mesas, snowy taiga, swamp or jungle, ocean), each with its own blocks, foliage colour, trees and props.
- Caves and ravines with ore veins (several ores at different depths), underground lava and water pools, glowing crystals or mushrooms.
- Several tree species, tall grass, flowers, bushes, cacti, reeds, lily pads; drifting clouds.
- Many block types (aim for 40+), including transparent (glass, leaves, ice, water), emissive (lava, lamps, torches, crystals) and functional ones (crafting table, furnace, chest, door, ladder).

## Gameplay
- First-person controller with pointer lock: walk, sprint, crouch, jump, swim, climb ladders, creative fly toggle; solid AABB collision and step-up; head bob and FOV kick on sprint.
- Mining with hardness, break-crack overlay and debris particles; block placement; item drops that float and get picked up.
- Hotbar (9 slots, mouse wheel / number keys), full inventory screen, chests, a crafting grid with real recipes (planks, sticks, tools of several tiers, torches, glass, lamps, doors...), furnace smelting.
- Survival and creative modes: health, hunger, fall and lava damage, respawn; creative has a searchable block palette.
- Full day/night cycle. Passive animals that wander, graze and flee; hostile night creatures with pathing that chase the player; simple combat with knockback.
- Synthesized WebAudio sound: footsteps per material, mining and placing, ambient wind, birds by day, crickets by night, water, cave drips.
- Title screen, pause menu, settings (render distance, shadow quality, FOV, mouse sensitivity, graphics preset), a debug overlay with FPS and coordinates, save/load of the world edits and player to localStorage.

## Graphics: HDR and mind-blowing (this is the showcase)
- Full HDR pipeline: render into half-float targets, ACES or AgX tone mapping with automatic exposure (eye adaptation: walking out of a dark cave into daylight blooms, then settles), colour grading, bloom driven by real HDR intensities (sun, lava, lamps, crystals).
- Physically based sky with atmospheric scattering that changes from dawn to noon to sunset to night; sun and moon discs, stars and a faint galaxy band at night.
- Sun shadows with cascaded shadow maps, soft filtering, crisp up close and stable while moving. Per-vertex voxel ambient occlusion plus screen-space AO.
- Volumetric light shafts through leaves and cave openings; height fog and aerial perspective so distant mountains turn blue.
- Water: animated normals, Fresnel, screen-space or planar reflections, refraction, foam at shorelines, caustics on the bottom, underwater fog and colour shift.
- Procedural pixel-art textures (crisp 16x16 style, nearest filtering) with matching normal and roughness maps so blocks catch light; wet ore and ice look glossy, lava glows.
- Leaves and grass sway in the wind, torches and lava flicker with dynamic point lights, smooth light propagation (block light and sky light) so caves are dark and torch-lit.
- Weather: rain with streaks, splashes and wet darkened surfaces in some biomes, snow in cold ones, thunderstorms with lightning that lights the world.
- Clean anti-aliasing (TAA or SMAA), no shimmering on edges; subtle chromatic aberration, vignette and film grain only in the cinematic.

## Cinematic mode and video
- `blockworld.html?demo=1` runs a scripted cinematic flythrough of a fixed seed and exposes `window.renderAt(t)` (t in seconds) that poses camera, sun, weather, water, creatures and particles for time t and renders exactly one frame, with no dependence on wall-clock time; re-rendering a frame gives the identical image.
- The film is 30.0 s: sunrise over mountains and ocean, a low glide across a forest with light shafts, dive into a cave lit by lava and crystals with the exposure adapting, out over a desert at golden hour, a thunderstorm rolling in, ending on a night sky over a torch-lit village or build. Slow, confident camera moves with easing, no clipping.
- `blockworld.mp4`: 1920x1080, 60 fps, exactly 30.0 s (1800 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame. Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, piped into ffmpeg; never screen-record in real time. Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed. Render supersampled (e.g. 2x) and downscale. Verify with ffprobe.
- `stills/`: 4-6 PNG frames from the film plus 2 gameplay screenshots with the HUD.
- `NOTES.md`: what you built, controls, key techniques, the exact render command, how long it took.

## Quality bar
Play the game yourself through the browser (move, mine, build, craft, survive a night) and fix every bug you find. Look at your renders (open the PNGs with your image-reading tool) again and again and critique them harshly, like a graphics engineer at a AAA studio: banding, shadow acne, peter-panning, light leaks into caves, chunk seams, z-fighting on water, shimmering, flat lighting, blown-out highlights? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s, end).

## Final reply
Absolute paths to `blockworld.html` and `blockworld.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), the controls, and a 3-5 line summary.
