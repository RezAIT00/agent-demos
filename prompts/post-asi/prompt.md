Create a single self-contained HTML file using three.js that renders an ultra-detailed voxel diorama of a POST-ASI CIVILIZATION on a vast floating island in the sky: the world a few decades after artificial superintelligence arrived and everything went right. Hopeful, abundant, awe-inspiring, solarpunk meets far-future sci-fi. Never dystopian, grimy or militarized. Super high detail, cinematic quality, saturated colors.

ISLAND (much larger than a normal diorama)
A huge, continent-like floating island, roughly 2.5x the footprint of a typical diorama island: an elongated, irregular crescent/kidney shape (not an oval, not a circle) with a wavy organic coastline, bays and headlands. It must read as a whole small world with distinct districts, not a single town.
Thick cliff sides with layered rock strata (basalt grey, rust, tan and dark brown bands), threaded with thin glowing cyan fiber veins like mineral seams. Here and there a fossilized old-world server rack or circuit board is embedded in a stratum like an archaeological layer. Mossy ledges, hanging roots, flowering vines (white, violet, gold) dripping off the rim.
Jagged underside tapering into stalactite-like rock spikes, with a few huge clear-white levitation crystals set into it, softly pulsing, visibly holding the island up.
Terrain zones: a snow-capped mountain ridge with a glacier along the back, a central plateau, rolling meadows and forest, a wide river delta, and a white sand beach with turquoise shallows on the front coast.
A river starts at the glacier, winds across the whole island in turquoise-blue water with light waves, splits into a delta, and pours off two edges as big waterfalls with mist at the bottom. Add 3-4 smaller waterfalls off the rim, plus ONE waterfall that flows upward: water lifting off the rim in a slow spiral and rising into a cloud.
8 small floating islets drift around it, each with a tiny prop: a humanoid robot pruning a bonsai; a woolly mammoth calf with its keeper; a person painting at an easel while a small drone holds the palette; a golden chandelier-like quantum computer under a glass bell; a transparent bubble house with a hammock; a library tree with books on its branches; a meditation pavilion beside a koi pond; and one with its own mini waterfall and a rainbow.

LANDMARKS (invented, but each must be instantly readable from the wide shot; no generic boxes or filler apartment blocks)
The Steward (the hero, the ASI itself): a colossal ring standing on edge, a torus of white ceramic segments with gold seams, hovering above the central plateau and slowly rotating. A calm, pulsing sphere of white-gold light floats at its center, and slender beams of light run from it down to each district. It is the visual centerpiece, clearly dominates the island, and its top is never cropped.
Space elevator: a thin, perfectly straight tether rising from a white anchor platform on a headland, straight up and out of the top of the frame, with capsule-shaped climber pods gliding up and down it.
Arcology trees: 5-7 skyscraper-sized towers shaped like giant trees: white curving trunks branching into platforms covered in gardens, hanging plants and small waterfalls between levels, warm windows, balconies with people.
Fusion temple: a glowing magenta-violet plasma torus (a tokamak) inside a transparent glass dome at the center of a stone plaza.
Self-building district: a construction site where a swarm of drones and gantry arms assembles a new arcology block by block, voxels streaming in from a fabricator dome and clicking into place. The work never pauses, and it still loops seamlessly.
Rewilded valley: a de-extinction reserve with a herd of woolly mammoths, a few dodos, elk, wildflower meadows and huge redwood-like trees.
Mass driver: a long, gently curving launch rail along one edge of the island that angles up off the rim and fires small white capsules into the sky at a steady rhythm, each leaving a bright light trail.
Museum of the Before Times: a glass dome preserving a single grey 2020s data center (flat roof crowded with air-conditioning units, chain-link fence, a small parking lot), ringed by tiny visitors peering in. Small and funny, but it must still read.
Agora: an open-air amphitheater with a concert in progress (tiny people dancing), a giant chessboard in a park, and an open-air library.
Solar petals: fields of flower-shaped solar collectors that open and track the sun.
Terraced vertical farms on the mountain flank, tended by small harvester robots.

TRANSPORT & LIFE
A white glass maglev train glides on a levitating track (no pylons, held up by glowing nodes) that loops around the whole island.
Hundreds of tiny people living abundant lives: strolling, picnicking, swimming at the beach, dancing at the amphitheater, painting, playing chess, gliding in personal wingsuits and small bubble pods. Humanoid robots working alongside them (gardening, carrying, serving). Steady streams of delivery drones between districts. Sailboats and small electric ferries on the river and in the bay. A large white cargo airship and a few small personal aircraft in the sky. Birds and butterflies.
A drone swarm in the sky that slowly morphs between shapes (a heart, a spiral, a ring).
3 cloud gardens (small floating gardens hanging under white balloons) drifting around the island; small white voxel clouds.

SKY
A planet-encircling orbital ring arcs faintly across the sky with a sunlit space station on it, and a pale moon is visible.

LIGHTING & RENDER
Golden hour: warm low sun with long soft shadows, sky grading from deep blue overhead to peach and gold at the horizon, the orbital ring catching the light, light atmospheric haze, bright saturated colors, bloom on every emissive (the Steward's core and beams, fusion plasma, fiber veins, levitation crystals, maglev nodes, mass-driver trails), ACES tone mapping, ambient occlusion, high-quality antialiasing. The glow is an accent: the scene stays bright and readable, never dark or murky.

CAMERA & ANIMATION
16-second loop at 30 fps, 16:9, with motion from the very first frame.
Smooth slow orbit around the island (about 40 degrees) with a very light push-in toward the Steward. Wide shot, no close-ups: the whole island is always in frame, including the top of the Steward and the base of the space elevator (only the tether itself may leave the top of the frame).
Everything animated: the Steward rotating and its core pulsing, beams shimmering, maglev looping, climber pods moving, capsules launching, drones streaming, the self-building arcology growing, mammoths walking, crowds moving and dancing, boats sailing, waterfalls flowing (and the upward one rising), solar petals tracking, airship and cloud gardens drifting, drone swarm morphing, birds, islets gently bobbing.

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

1. `post-asi.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs or fonts: everything is generated in code. Opened normally it plays the loop live. With `?render=1` it exposes `window.renderAt(t)` (t in seconds) that poses everything for time t and renders exactly one frame, with no dependence on wall-clock time, so re-rendering a frame gives the identical image. t=16 must match t=0 so the loop is seamless.
2. `post-asi.mp4`: rendered from that same file. 1920x1080, 30 fps, exactly 16.0 s (480 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame.
   - Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
   - Render supersampled (e.g. 2x) and downscale for crisp edges. Verify with ffprobe.
3. `stills/`: 3-4 PNG frames from the video.
4. `NOTES.md`: what you built, key techniques, the exact render command, how long it took.

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build and critique them harshly. Does it read at a glance as a hopeful post-ASI world on an island far bigger than a normal diorama? Is the Steward unmistakably the centerpiece, and is every landmark readable from the wide shot? Any flat lighting, z-fighting, holes, aliasing, floating objects or dead, static areas? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~4 s, end, plus the loop seam).

Final reply: absolute paths to `post-asi.html` and `post-asi.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), and a 3-5 line summary.
