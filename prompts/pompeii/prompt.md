Build a single self-contained three.js HTML page that renders a 14-second animation (1280x720, 30fps, deterministic: expose window.renderAt(t) so every frame can be captured).

Scene: a floating voxel diorama island - Pompeii, AD 79, the day Vesuvius erupts. The eruption is already under way on frame 1: the ash column is climbing, pumice is falling and the town is in motion.

Island:
- a floating chunk of the Bay of Naples coast: the walled town of Pompeii on its low hill in the middle, the coast and harbour close by on one side, and Vesuvius rising behind it with its slopes still green with vineyards and villas lower down
- layered underside of grey-brown volcanic rock and pale tuff bands, tapering into jagged rock spikes, with the sea pouring off the rim as a waterfall with mist
- the bay on the front edge: deep blue water turning grey under the falling ash, fishing boats and merchant ships at the harbour

Pompeii (dense, every building a real Roman type, no generic boxes):
- the Forum: a long open plaza ringed by colonnades, with the Temple of Jupiter at its north end and Vesuvius framed directly behind it
- the amphitheatre at the edge of town, an oval of stone seating rings
- the Large Theatre in its curved bowl, the bath complexes with their domed rooms
- the town walls with their gates and towers
- straight paved streets with raised stepping stones and deep cart ruts, lined with shops and thermopolia (street-food counters with big jars set into them)
- atrium houses with red-tiled roofs, open courtyards with an impluvium pool, painted walls in Pompeian red, ochre and black, peristyle gardens with fountains and statues
- a bakery with its hourglass-shaped lava-stone millstones, a fullery, vineyards and orchards just outside the walls

The eruption (the hero):
- a towering column of ash and pumice blasting out of the summit, spreading at the top like a giant umbrella pine, exactly as Pliny the Younger described it from across the bay, lit from inside by flickering lightning
- pumice raining down on the town, light and frothy, piling up in the streets, on the roofs and in the courtyards, so the town visibly fills up over the 14 seconds
- roofs starting to sag and crack under the weight of the pumice
- the sun dimming as the ash cloud spreads across the sky, the light turning from gold to a dusky orange-brown and finally to a dark copper twilight in the middle of the day
- small earthquake tremors shaking dust off the walls and toppling a column or two

Life (hundreds of tiny voxel people, ~3 voxels tall):
- crowds streaming out through the town gates and down to the harbour, people holding cushions and tiles over their heads against the falling pumice, families carrying bundles and lamps
- carts and mules jammed in the streets, a horse rearing, merchants loading boats, boats pushing off into a rough sea
- a fleet of Roman warships with banks of oars rowing across the bay toward the coast from the direction of Misenum
- dogs running, birds fleeing in flocks, smoke rising from abandoned bakery ovens

Keep it dramatic but not gory: no bodies, no victims shown.

Camera and look:
- wide view of the whole island, slow orbit (~25 degrees) with a gentle push-in toward the Forum with the erupting Vesuvius behind it, never cropping the top of the ash column
- the light changes over the 14 seconds from hazy golden afternoon to dark copper twilight as the cloud spreads, with warm firelight from lamps and ovens glowing more and more as it darkens
- volumetric haze and falling particles, soft shadows, ambient occlusion, rounded voxels, ACES tone mapping, bloom on the lightning, lamps and the glowing vent, never murky: the scene stays readable to the end

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, art, sound, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it, even to fetch a web page. Use your own tools.

1. `pompeii.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs or fonts: everything is generated in code. Opened normally it plays the animation live. `window.renderAt(t)` (t in seconds) poses everything for time t and renders exactly one frame, with no dependence on wall-clock time, so re-rendering a frame gives the identical image.
2. `pompeii.mp4`: rendered from that same file. 1280x720, 30 fps, exactly 14.0 s (420 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame.
   - Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
   - Render supersampled (e.g. 2x) and downscale for crisp edges. Verify with ffprobe.
3. `stills/`: 3-4 PNG frames from the video.
4. `NOTES.md`: what you built, key techniques, the exact render command, how long it took.

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build and critique them harshly. Does it read instantly as Pompeii with Vesuvius erupting behind the Forum, and does the ash column have the umbrella-pine shape? Does the town visibly fill with pumice and the light visibly darken over the 14 seconds, while staying readable? Are the crowds, carts, boats, warships and falling pumice all moving? Any flat lighting, murky frames, z-fighting, holes, aliasing, floating objects or dead, static areas? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s, end).

Final reply: absolute paths to `pompeii.html` and `pompeii.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), and a 3-5 line summary.
