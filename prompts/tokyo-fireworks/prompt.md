# Task: Tokyo on fireworks night, a voxel island in the sky

Create a single self-contained HTML file using three.js that renders an ultra-detailed, cinematic voxel diorama of **Tokyo on the night of its great summer fireworks festival over the Sumida River**, on a floating island in the sky. Then render it to a seamlessly looping video with sound.

This will be posted on X as a public showcase. People decide in the first second. It has to look like the most beautiful miniature of Tokyo anyone has ever built, on the best night of its year.

## Your folder

Work ONLY inside `{{FOLDER}}` (create it if missing). Apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, art, sound, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it. Use your own tools.

## The one idea

**The fireworks are the lights.** Every shell that bursts really lights the city under it: roofs, faces, water and smoke flash red, then gold, then blue, and the shadows swing round with each burst. The river is a second sky. When a huge gold willow hangs over the Skytree, the whole island glows gold, and when it fades the lanterns and neon take over again. If the fireworks look like stickers on a sky behind a city that doesn't react, the piece has failed.

## The island

- An irregular oval floating island with a wavy, organic coastline. Thick cliffs of layered rock strata (volcanic grey, rust, tan, brown), mossy outcrops, hanging roots, vines, and small warm lamps along the rim. A jagged underside tapering into rock spikes, catching colour from the bursts.
- The Sumida River runs right across the island as the centre of the composition, wide enough to be a real mirror, and pours off both ends as waterfalls that glow with whatever is in the sky.
- Mount Fuji stands small at the far end, a clean snow-capped silhouette against the last band of sunset.
- Five small islets drift around it, each a tiny festival scene: a red torii gate with stone lanterns, a goldfish-scooping stall, a tea house with a curved roof and paper lanterns, a glowing vending machine beside a bench, and a taiko drum tower with a drummer.

## The landmarks, as they really look at night

Look up real night photographs before you model, and get shape, proportion and lighting right. A person from Tokyo should name every one at a glance.

- **Tokyo Skytree**, the tallest thing on the island (634 m; keep it clearly taller than Tokyo Tower at 333 m). White lattice that changes from a triangular base to a round shaft, two observation decks, slender antenna. Lit in its real pale blue and violet schemes, with light running round the decks.
- **Asahi Beer Hall and its golden flame**, on the river beside the Skytree: the black building with the big gold sculpture on its roof.
- **Sensō-ji, Asakusa**: the Kaminarimon gate with its giant red lantern swaying gently, the shopping street of stalls behind it, the five-storey pagoda, and the main hall with its sweeping roofs, all floodlit warm red and gold.
- **Azumabashi**, the red bridge at Asakusa, packed with people looking up.
- **Tokyo Tower**, red-orange and white lattice, glowing in its famous warm orange light.
- **Shibuya Crossing**, with its zebra stripes, curved corner building and huge bright screens. Crowds cross from every corner when the lights change, then the cars go. The screens play moving abstract colour and shapes.
- **Rainbow Bridge**, a white suspension bridge with lit cables, downstream. This is where the fire waterfall hangs (below).
- **The Imperial Palace keep and moat**, white walls and grey tiered roofs on high stone walls, with the double bridge.
- **The Shinkansen**, white with a blue stripe and bright windows, gliding on an elevated track around the island.

Any Japanese lettering must be real, correct and appropriate. If you can't guarantee that, use simple graphic shapes instead.

## The fireworks

Use the real Japanese shells, each with its own recognisable shape and physics. Sparks slow down with air drag, fall with gravity, change colour as they burn, and flicker out.

- **Kiku (chrysanthemum):** a perfect sphere of long trails, changing colour at the tips.
- **Botan (peony):** a clean sphere of bright points without trails.
- **Yanagi (willow) and kamuro (crown):** enormous gold domes whose trails droop slowly almost down to the water.
- **Senrin (thousand flowers):** one shell that breaks, a beat later, into dozens of small bursts in many colours.
- **Rising comets** fired in fans from barges on the river.
- **The Niagara:** a curtain of silver-gold fire pouring from the whole length of the Rainbow Bridge into the river. This is the climax.

Every shell climbs from a real barge on the river with a visible rising trail. The smoke stays, drifts with the wind, and lights up in the colour of the next burst. Everything is voxels: sparks are tiny glowing cubes, and the bursts still read as perfect round flowers.

Compose the show like a designer. Keep a rhythm of big single shells, quick clusters and one short breath, building to the Niagara with gold crowns filling the sky over it. Keep the bursts beside and behind the Skytree so its silhouette always stays clear.

## Life

- Hundreds of tiny people in colourful yukata lining both riverbanks and the bridges, sitting on blue picnic sheets, holding fans and glowing phones, pointing up. Children on shoulders. Many of them turn and flinch with the big bursts.
- Rows of festival stalls with striped awnings, steam and strings of red and white paper lanterns.
- A crowd of wooden yakatabune boats on the river, strung with red lanterns, rocking on the water.
- Cars and taxis with real headlight and taillight glow, small buses, trains, a few drifting sky lanterns, and wind in the trees.

Nothing on the island is static, and nothing is an empty patch of grass. Look closely anywhere and there is a small story.

## Light and colour

- **It is night, but it is never dark.** The sky is deep sapphire overhead, turning violet, then magenta and a last band of orange behind Mount Fuji. No black sky and no muddy black areas on the island. Every frame is full of rich, varied colour.
- Every light source throws its own coloured light on what is around it: lantern pools on the paving, neon washing the crossing, orange under Tokyo Tower.
- Proper water: reflections of the city and the bursts, stretched and broken by small waves.
- Soft shadows, ambient occlusion, filmic tone mapping, and controlled bloom. Burst centres keep their colour and never turn into white blobs.

## Camera and timing

- **A 16-second seamless loop, 60 fps, vertical 4:5.** One slow, smooth orbit of about 40 degrees and back, with a gentle rise and push-in, returning exactly to the starting pose and speed.
- The whole island always stays in frame, sitting in the lower part of the picture, with the fireworks filling the sky above it. Use the tall frame.
- **Frame 0 is the thumbnail.** It must be one of the three best frames of the film: a giant burst already open over the river, its reflection below it, the whole city lit by it. No fade-in and no empty sky.
- Something new and beautiful happens at least every 2 seconds. The Niagara falls at about 10 to 14 seconds.
- Shells still burning at the end of the loop carry on across the seam into the start.

## Sound

Synthesise it in code: the thump of each launch, the whistle of the climb, the deep boom and crackle of each burst arriving a moment after its light, crowd gasps and cheers, a distant taiko rhythm and water. Every sound belongs to something visible, at the right time. It should feel big and warm, never harsh or clipped, and loop without a click.

## Delivery

1. `tokyo-fireworks.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsDelivr or unpkg through an import map. No downloaded models, textures, HDRIs, fonts or audio: everything is generated in code.
   - Opened normally, it plays the loop live and smoothly, lets the viewer orbit and zoom, and **clicking the sky launches a firework there**. Sound starts on the first click or key press. The only interface is small icons.
   - With `?render=1` it exposes `window.renderAt(t)` (t in seconds), which poses everything for time t and renders exactly one frame, independent of wall-clock time and of any frame rendered before it. `renderAt(16)` must match `renderAt(0)`.
2. `tokyo-fireworks.mp4`: rendered from that same file. 1080×1350, 60 fps, exactly 16.0 s (960 frames), H.264 High, yuv420p, CRF 17 or lower, `-movflags +faststart`, AAC 48 kHz stereo sound at 192 kbps or more. No titles, captions, watermarks or interface in the picture.
   - Capture frame by frame through `renderAt`, with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Edge or Chrome, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Render supersampled (2×) and downscale for crisp edges.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
3. `stills/`: 4 PNG frames from the finished video, including frame 0 and the Niagara.
4. `NOTES.md`: what you built, the key techniques, the real-world facts you used, the exact render command, and how long it took.

**Shared machine.** Another build is using this PC's GPU at the same time. Keep any single GPU submission well under one second (Windows resets the driver at two), stay under about 12 GB of video memory, and render the film in resumable chunks so a crash costs minutes. Use your own browser profile folder, and only ever close processes you started.

## Quality bar

Look at your renders (open the PNGs with your image-reading tool) again and again while you build, at full size and at phone size, and critique them harshly:
- Is every landmark instantly recognisable, with its true shape and night colours?
- Does each burst visibly light the roofs, the crowd, the river and the smoke, in its own colour?
- Would frame 0 stop you scrolling?
- Are the reflections convincing? Is any area dark, empty, flat or dead?
- Any aliasing, flicker, z-fighting, holes, floating objects, blown-out bloom or popping sparks?

Fix what you find and render again. Before you call it done, review frames from the finished MP4 (the start, every 2 seconds, the end, and the loop seam), and check the soundtrack's levels and timing against the picture.

## Final reply

Give the absolute paths to `tokyo-fireworks.html` and `tokyo-fireworks.mp4`, the ffprobe stats (resolution, fps, frame count, duration, audio, file size), and a 3 to 5 line summary.
