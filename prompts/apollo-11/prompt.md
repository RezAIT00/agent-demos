Build a single self-contained three.js HTML page that renders a 14-second animation (1280x720, 30fps, deterministic: expose window.renderAt(t) so every frame can be captured).

Scene: a floating voxel diorama island - Cape Kennedy, Florida, 16 July 1969, 9:32 in the morning: Apollo 11's Saturn V lifting off from Launch Complex 39A. Everything is already moving on frame 1: the engines are already lit.

Timeline:
- 0-3 s: all five engines at full thrust, the rocket still held down, fire and steam erupting out of both sides of the flame trench
- ~3 s: the hold-down arms release and the last swing arms swing away from the rocket
- 3-14 s: the rocket rises slowly past the tower, then faster, until by the end it is high above the island on a long blinding flame with a towering column of smoke below it

Island:
- floating chunk with a layered rock underside (sand, coquina and limestone strata), Atlantic surf breaking on a white beach with dunes along the front edge, scrubland, palmettos and marsh channels behind
- Pad 39A: an octagonal concrete pad on a raised mound, the flame trench cut through it with the flame deflector, the grey mobile launcher platform carrying the red open-lattice umbilical tower with its hammerhead crane and nine swing arms, water deluge nozzles, the big white spherical fuel tanks at the edge of the pad, a gravel crawlerway running inland
- inland: the enormous grey-white Vehicle Assembly Building with tall vertical doors and a giant American flag on its side, the low Launch Control Center with its slanted firing-room windows, the parked crawler-transporter, the press site grandstand
- around the edges: causeways and beaches packed bumper to bumper with spectators' cars, boats bobbing offshore

The Saturn V (the hero):
- correct proportions: a very tall, slim white three-stage rocket, the wide first stage with its black roll-pattern bands, four fins and engine fairings at the base, the second and third stages stepping up through black and white interstages, the instrument ring, the cone-shaped Apollo spacecraft and the thin red launch escape tower on top
- the exhaust: five engines merging into one blinding white-orange flame, a vast billowing cloud of fire, smoke and steam pouring sideways out of the flame trench and rolling across the pad, lit orange from inside; chunks of ice falling off the frosted stages; heat shimmer; the flame lengthening as the rocket climbs

Life (hundreds of tiny voxel people, ~3 voxels tall):
- spectators on the beaches, causeways and press grandstand pointing, cheering and holding cameras; cars and campers parked everywhere
- flocks of birds bursting up out of the marsh, a helicopter circling, boats leaving wakes, waves rolling onto the beach, water deluge spraying, flags rippling in the wind

Camera and look:
- wide view of the whole island, slow orbit (~25 degrees) that tilts up and pulls back to follow the rocket as it climbs, keeping both the rocket and the island in frame
- bright clear Florida morning, deep blue sky with a few cumulus clouds, the engine flame lighting the smoke and the pad orange, soft shadows, ambient occlusion, light haze, rounded voxels, ACES tone mapping, strong bloom on the flame

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

1. `apollo.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs or fonts: everything is generated in code. Opened normally it plays the animation live. `window.renderAt(t)` (t in seconds) poses everything for time t and renders exactly one frame, with no dependence on wall-clock time, so re-rendering a frame gives the identical image.
2. `apollo.mp4`: rendered from that same file. 1280x720, 30 fps, exactly 14.0 s (420 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame.
   - Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
   - Render supersampled (e.g. 2x) and downscale for crisp edges. Verify with ffprobe.
3. `stills/`: 3-4 PNG frames from the video.
4. `NOTES.md`: what you built, key techniques, the exact render command, how long it took.

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build and critique them harshly. Does the hero read instantly as a Saturn V lifting off: tall white three-stage rocket with black roll-pattern bands and the escape tower on top, beside the red umbilical tower, riding a huge flame over billowing clouds of smoke and steam? Does the launch feel enormous and powerful, and does the island read as Cape Kennedy in 1969? Any flat lighting, z-fighting, holes, aliasing, floating objects or dead, static areas? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s, end).

Final reply: absolute paths to `apollo.html` and `apollo.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), and a 3-5 line summary.
