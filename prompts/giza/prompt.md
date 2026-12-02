Build a single self-contained three.js HTML page that renders a 14-second animation (1280x720, 30fps, deterministic: expose window.renderAt(t) so every frame can be captured).

Scene: a floating voxel diorama island - Giza, around 2560 BC, the Great Pyramid of Khufu under construction. Everything is already moving on frame 1.

Island:
- a floating slab of the Giza plateau: pale limestone bedrock in thick layered beds over golden sandstone and dark Nile-mud bands on the underside, tapering into jagged rock spikes
- the Nile in flood across the front, green-brown water with a stone-lined harbor basin and a canal cut in toward the plateau, spilling off the rim as a broad waterfall with mist
- the riverbank: date-palm groves, papyrus reeds, green fields of emmer wheat, and a mud-brick workers' town with bakeries and breweries (smoke curling from bread ovens), granaries and cattle pens
- the quarry just south of the pyramid: a stepped pit cut into the bedrock, with blocks being split free along cut channels and half-freed blocks still attached at their base
- Khufu's complex: three small queens' pyramids at different stages, rows of flat-topped mastaba tombs, and a causeway running down from the pyramid to a valley temple at the harbor

The Great Pyramid (the hero):
- about two-thirds built, with a flat working platform at the top where the next course is being laid, so the missing summit is obvious
- the lower courses faced in brilliant polished white Tura limestone casing that catches the sun; higher up the casing stones are still rough, and yellow-grey core blocks show at the edges of the working face
- individual blocks visible in every course, never a smooth texture: slightly uneven joints and courses of varying height
- a massive mudbrick-and-rubble supply ramp climbing one face, with a track of timber sleepers laid across it for the sledges
- the gilded capstone (pyramidion) waiting on a sledge at the foot of the ramp, glinting
- dust puffs where blocks are levered into place, chips flying from copper chisels, smoke from the fires where tools are re-sharpened

Life (hundreds of tiny voxel people, ~3 voxels tall):
- gangs of hauling crews dragging blocks on wooden sledges up the ramp with long ropes, a man at the front of each sledge pouring water on the sand ahead of it, and a man clapping out the rhythm so the gang pulls in time
- lever teams rocking blocks into position on the top platform, stone dressers smoothing the casing, quarrymen pounding with dolerite balls and copper chisels
- overseers with staffs, scribes tallying blocks on papyrus, water carriers with jars on their shoulders, donkeys with packs, ox teams dragging sledges up from the harbor
- cargo barges with square linen sails and long steering oars unloading white Tura limestone and a huge pink Aswan granite beam at the harbor, small reed boats fishing, ibises and egrets in the reeds, a crocodile sliding off the bank, kites (the birds) circling the pyramid

Camera and look:
- wide view of the whole island, slow orbit (~25 degrees) with a gentle push-in toward the pyramid's working platform
- early morning: a low warm sun from the east raking across the casing so it glows white-gold, long blue shadows across the plateau, haze over the river, dust in the air, rounded voxels, soft shadows, ambient occlusion, ACES tone mapping, soft bloom on the sunlit casing and the gilded capstone

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

1. `giza.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs or fonts: everything is generated in code. Opened normally it plays the animation live. `window.renderAt(t)` (t in seconds) poses everything for time t and renders exactly one frame, with no dependence on wall-clock time, so re-rendering a frame gives the identical image.
2. `giza.mp4`: rendered from that same file. 1280x720, 30 fps, exactly 14.0 s (420 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame.
   - Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
   - Render supersampled (e.g. 2x) and downscale for crisp edges. Verify with ffprobe.
3. `stills/`: 3-4 PNG frames from the video.
4. `NOTES.md`: what you built, key techniques, the exact render command, how long it took.

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build and critique them harshly. Does the hero read as the Great Pyramid mid-construction, with distinct block courses, white casing below, rough stone above and a clearly missing summit? Are the hauling gangs and sledges visibly moving up the ramp? Any flat lighting, z-fighting, holes, aliasing, floating objects or dead, static areas? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s, end).

Final reply: absolute paths to `giza.html` and `giza.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), and a 3-5 line summary.
