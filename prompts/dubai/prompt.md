Create a single self-contained HTML file using three.js that renders an ultra-detailed voxel diorama of DUBAI on a floating island in the sky. Super high detail, cinematic quality, saturated colors.

ISLAND
Irregular oval floating island (not a perfect circle), wavy organic coastline.
Thick cliff sides with layered rock strata (sandstone gold, ochre, rust, pale cream and dark brown bands), wind-carved ledges, a few date palms clinging to the rim, sand trickling off the edges in thin golden streams.
Jagged underside tapering into stalactite-like rock spikes.
Dubai Creek runs across the whole island in turquoise water with light waves, and pours off both edges as waterfalls with mist at the bottom. One side of the island is a sweep of rippled golden desert dunes; the coast on the other side is a white sand beach with turquoise shallows.
6 small floating islets around it, each with a tiny prop: a camel resting by a palm, a falcon on a perch, a small mosque dome with one minaret, a Bedouin tent with a campfire, an oasis pool ringed with palms, a sand-coloured wind tower. One islet has its own mini waterfall.
Off one edge, Palm Jumeirah floats as a separate flat islet in its exact palm-tree shape (trunk, fronds, crescent breakwater), with tiny villas and blue water between the fronds.

LANDMARKS (instantly recognizable, the main focus; no generic houses or apartment blocks)
Burj Khalifa: the tallest thing by far, a silver-blue glass needle with its Y-shaped stepped setbacks spiralling up to a thin spire; it must clearly dominate the skyline.
Burj Al Arab: white sail-shaped hotel on its own small island, linked by a curved causeway, with the helipad disc near the top.
Museum of the Future: silver torus (ring) shape with a hollow centre, on a green mound.
Dubai Frame: a giant gold rectangular picture frame standing upright.
Cayan Tower: a tower twisted 90 degrees from bottom to top.
Emirates Towers: two angular triangular-topped silver towers side by side.
Dubai Fountain: a lake at the foot of the Burj Khalifa with water jets rising and swaying in a choreographed pattern.
Dubai Metro: a driverless metro train with a rounded nose gliding on an elevated track that loops around the island.

DESERT, CREEK & LIFE
Everything else is palm-lined boulevards, green park lawns with fountains, a souk with colourful awnings, wind-tower houses in the old quarter by the creek, dune bashing tracks in the sand.
Hundreds of tiny walking people (some in white kanduras and black abayas, tourists with hats), supercars and white taxis driving the boulevards, wooden abra boats ferrying people across the creek, dhows with tan sails, a camel caravan walking the dunes, 4x4s kicking up sand on the dunes, jet skis and a yacht off the beach, a seaplane, falcons and gulls flying.
3 hot-air balloons in red, gold and white drifting around the island; small white voxel clouds.

LIGHTING & RENDER
Golden hour: warm low sun with long soft shadows, sky grading from deep blue to warm peach at the horizon, glass towers catching sun glints, bright saturated colors, light desert haze, subtle bloom, ACES tone mapping, ambient occlusion, high-quality antialiasing.

CAMERA & ANIMATION
12-second loop at 30 fps, with motion from the very first frame.
Smooth slow orbit around the island (about 50°) with a very light zoom-in. No close-ups, the whole island always in frame including the top of the Burj Khalifa.
Everything animated: metro looping, fountain jets dancing, abras crossing, dhows sailing, camel caravan walking, 4x4s on the dunes, cars, people, birds, waterfalls, sand streams, balloons, islets gently bobbing.

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

1. `dubai.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs or fonts: everything is generated in code. Opened normally it plays the loop live. With `?render=1` it exposes `window.renderAt(t)` (t in seconds) that poses everything for time t and renders exactly one frame, with no dependence on wall-clock time, so re-rendering a frame gives the identical image. t=12 must match t=0 so the loop is seamless.
2. `dubai.mp4`: rendered from that same file. 1080x1080, 30 fps, exactly 12.0 s (360 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame.
   - Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
   - Render supersampled (e.g. 2x) and downscale for crisp edges. Verify with ffprobe.
3. `stills/`: 3-4 PNG frames from the video.
4. `NOTES.md`: what you built, key techniques, the exact render command, how long it took.

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build and critique them harshly. Is every landmark instantly recognizable, and does the Burj Khalifa clearly dominate without being cropped? Any flat lighting, z-fighting, holes, aliasing, floating objects or dead, static areas? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s, end, plus the loop seam).

Final reply: absolute paths to `dubai.html` and `dubai.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), and a 3-5 line summary.
