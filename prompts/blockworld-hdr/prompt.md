Build a single self-contained three.js HTML page that renders a 14-second cinematic (1920x1080, 30fps, deterministic: expose window.renderAt(t) so every frame can be captured).

Scene: a block world, the kind of landscape a block-sandbox game is made of, where every single thing is built from 1-metre cubes, rendered so realistically that it looks almost like a photograph. Super HDR: blinding low sun, deep shadows full of bounced light, glowing ore and lava, wet stone, real water. The look of the most extreme photoreal shader packs, pushed further. Everything is already moving on frame 1.

Keep it original: invent your own blocks, creatures and world. No names, characters, textures, creatures or UI from any existing game.

The world (one continuous valley, sunrise):
- terraced block hills and cliffs of stone, dirt and grass blocks, with block trees (trunks and leaf blocks) on the slopes and a mountain with a snow-capped block summit behind
- a river of block water winding down the valley, a tall waterfall pouring off a cliff into a pool with spray and mist, and the water flowing and rippling in real time
- a cliff face cut open into a cave: veins of glowing ore (deep blue, red and gold) set into the stone, a lava fall pouring down the back wall into a lava pool that lights the whole cave orange
- a small village of block houses on the riverbank: timber and stone walls, glass-block windows glowing warm, smoke from chimneys, a block bridge over the river, lanterns, fields of crops in neat block rows
- morning fog lying in the valley and slowly burning off, fireflies still drifting near the water from the night

Materials (this is where the realism comes from; every block is a cube, but it must not look like a flat-textured cube):
- physically based materials on every block, with procedural albedo, normal, roughness and height detail generated in code: stone with cracks and mineral flecks, grass blocks with real tufts of grass blades sticking up out of the top face and swaying, dirt with pebbles, bark with deep grooves, leaf blocks with translucent leaves that glow when backlit
- bevelled edges on every block, catching thin highlights
- wet surfaces near the waterfall and river, darker and glossy with reflections
- water with Fresnel reflection, refraction of the riverbed, caustics dancing on the stones underneath, foam where it falls
- emissive ore and lava that actually light their surroundings, with heat shimmer above the lava
- glass blocks that reflect and refract, with the warm interior light spilling out

Lighting and look:
- low golden sunrise, the sun just above the mountain, a physically based sky with atmospheric scattering, long shadows across the valley
- volumetric light: god rays streaming through the tree canopy and the fog, shafts of light into the cave mouth
- soft shadows with contact shadows, ambient occlusion in every block crevice, bounced light so the shadows are coloured, not black
- HDR rendering in a floating-point pipeline with AgX or ACES tone mapping, strong but controlled bloom on the sun, lava, ore and windows, subtle lens flare, depth of field on the close shots, light film grain
- render supersampled (2x) so block edges and grass blades are crisp, with no shimmering

Life (original creatures, all built from blocks):
- a few blocky villagers walking between the houses, one fishing from the bridge
- a small herd of invented blocky animals grazing in a meadow, birds flying past the waterfall, fish visible in the river
- leaves drifting down, embers floating up from the lava, spray drifting off the waterfall

Camera:
- one continuous cinematic move with motion from frame 1: open low over the river at sunrise with the waterfall and the sun behind it (frame 0 must already be the most stunning image), glide past the village, swing into the cave mouth to reveal the ore veins and the lava fall, then rise out and up into a wide shot of the whole valley in the morning light
- smooth easing, never clipping through blocks

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, art, sound, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it, even to fetch a web page. Use your own tools.

1. `blockworld-hdr.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs or fonts: everything is generated in code. Opened normally it plays the cinematic live. `window.renderAt(t)` (t in seconds) poses everything for time t and renders exactly one frame, with no dependence on wall-clock time, so re-rendering a frame gives the identical image.
2. `blockworld-hdr.mp4`: rendered from that same file. 1920x1080, 30 fps, exactly 14.0 s (420 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame.
   - Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
   - Render supersampled (e.g. 2x) and downscale for crisp edges. Verify with ffprobe.
3. `stills/`: 3-4 PNG frames from the video.
4. `NOTES.md`: what you built, key techniques, the exact render command, how long it took.

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build and critique them harshly. Does it read instantly as a block world, every shape a cube, and yet look almost like a real photograph? Do the stone, grass, bark, water and glass look like real materials rather than flat textures? Does the light feel HDR: a blinding sun, glowing lava and ore that light the cave walls, god rays, coloured shadows, no crushed blacks and no blown-out mush? Is frame 0 stunning on its own? Are the water, waterfall, lava, fog, creatures and camera all visibly moving? Any flat lighting, z-fighting, holes, aliasing, shimmering grass, floating blocks or dead, static areas? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s, end).

Final reply: absolute paths to `blockworld-hdr.html` and `blockworld-hdr.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), and a 3-5 line summary.
