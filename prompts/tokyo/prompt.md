Create a single self-contained HTML file using three.js that renders an ultra-detailed voxel diorama of TOKYO on a floating island in the sky. Super high detail, cinematic quality, saturated colors.

ISLAND
Irregular oval floating island (not a perfect circle), wavy organic coastline.
Thick cliff sides with layered rock strata (dark volcanic grey, rust, tan, brown bands), mossy rock outcrops, hanging roots, green vines with small pink and white flowers dripping off the rim.
Jagged underside tapering into stalactite-like rock spikes.
The Sumida River runs across the whole island in turquoise-blue water with light waves, and pours off both edges as waterfalls with mist at the bottom. Add 3–4 smaller waterfalls off the rim.
A small snow-capped Mount Fuji rises at the far end of the island as a backdrop.
6 small floating islets around it, each with a tiny prop: a red torii gate, a stone lantern, a koi pond with a red arched bridge, a glowing vending machine, a bonsai pine, a little tea house with a curved roof. One islet has its own mini waterfall.

LANDMARKS (instantly recognizable, the main focus; no generic houses or apartment blocks)
Tokyo Skytree: very tall white lattice tower with two ring-shaped observation decks and a slender antenna on top.
Tokyo Tower: red-and-white lattice tower with two observation decks.
Sensō-ji Temple: Kaminarimon gate with a giant red paper lantern swaying gently, a five-story red pagoda, and the main hall with sweeping curved grey-tiled roofs.
Shibuya Crossing: a big scramble crossing with zebra stripes, bordered by a few buildings with bright billboard screens; crowds of tiny people cross diagonally from all corners when the lights change, then cars go.
Imperial Palace: white-walled keep with tiered grey roofs on high stone walls, surrounded by a moat with the Nijubashi double bridge.
Rainbow Bridge: white suspension bridge spanning the river.
Meiji Shrine: a giant wooden torii gate at the edge of a dense green forest.
Shinkansen: a white bullet train with a blue stripe gliding on an elevated track that loops around the island.

PARKS & LIFE
Everything else is lush Japanese gardens: raked zen gravel gardens with rocks, winding stone paths, koi ponds with red arched bridges, varied trees (pink cherry blossoms, red and orange maples, clipped pines, bamboo groves), stone lanterns, colorful koinobori carp streamers waving on poles, red phone-booth-style vending machines along the riverbanks.
Hundreds of tiny walking people (some with umbrellas), cyclists, black taxis and small buses driving, wooden yakatabune boats with red lanterns on the river, cranes and crows flying, pink cherry blossom petals drifting through the air.
3 hot-air balloons in red and white drifting around the island; small white voxel clouds.

LIGHTING & RENDER
Sunny late morning: warm low sun with long soft shadows, deep blue gradient sky, bright saturated colors, subtle bloom, ACES tone mapping, ambient occlusion, high-quality antialiasing.

CAMERA & ANIMATION
12-second loop at 30 fps, with motion from the very first frame.
Smooth slow orbit around the island (about 50°) with a very light zoom-in. No close-ups, the whole island always in frame.
Everything animated: bullet train looping, Shibuya crowds crossing in waves, lantern swaying, carp streamers waving, petals falling, cars, boats, people, birds, waterfalls, balloons, islets gently bobbing.

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

1. `tokyo.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs or fonts: everything is generated in code. Opened normally it plays the loop live. With `?render=1` it exposes `window.renderAt(t)` (t in seconds) that poses everything for time t and renders exactly one frame, with no dependence on wall-clock time, so re-rendering a frame gives the identical image. t=12 must match t=0 so the loop is seamless.
2. `tokyo.mp4`: rendered from that same file. 1080x1080, 30 fps, exactly 12.0 s (360 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame.
   - Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
   - Render supersampled (e.g. 2x) and downscale for crisp edges. Verify with ffprobe.
3. `stills/`: 3-4 PNG frames from the video.
4. `NOTES.md`: what you built, key techniques, the exact render command, how long it took.

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build and critique them harshly. Is every landmark instantly recognizable? Any flat lighting, z-fighting, holes, aliasing, floating objects or dead, static areas? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s, end, plus the loop seam).

Final reply: absolute paths to `tokyo.html` and `tokyo.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), and a 3-5 line summary.
