Benchmark build task. Carry out the task below yourself, exactly as written and at the full quality bar: don't shorten it, skip deliverables or settle for a quick version. This run is your public showcase. Record the wall-clock start time first (e.g. run `date`) so you can report the total build time at the end.

Build a single self-contained three.js HTML page: one unbroken 40-second camera journey through five glass globes nested inside one another. Each globe holds an entire living society, and somewhere inside that society sits the next globe, which holds the next society. Each world inside is more primitive than the one around it: the outermost is a civilization far beyond ours, the innermost is the Stone Age. The camera never cuts. It dives through the glass of a globe into the world inside, sweeps through it, finds the next globe hidden in that world, and dives again.

Every world is a complete, round diorama inside its own glass sphere, with its own sky, weather, time of day and color palette, and everything in it is alive and moving. Density matters: hundreds of tiny people and vehicles in every world; nothing generic, and no plain boxes standing in for buildings.

The five worlds, outermost to innermost:

1. The far future (blue hour, aurora shimmering overhead). This is the showpiece, so really display their technology:
   - districts of crystalline, organically curved towers floating on antigravity, joined by bridges of hard light; a ring habitat arching across the sky
   - a miniature star held in rotating magnetic containment rings at the city's heart, its energy pulsing out through glowing conduits into the towers
   - layered sky-lanes of hover vehicles streaming between towers, drone swarms forming shapes, a space-elevator tether rising out of sight with climbers gliding up it
   - holographic projections and flowing data streams, buildings assembling themselves out of glowing particles (matter fabrication), a teleport gate flashing as travelers arrive, robots and people in luminous clothing
   - the globe: in a grand museum plaza, the next globe floats in mid-air inside a containment field of rotating light rings, swept by scanning beams, with visitors gathered around it (they are studying their own ancestors)
2. The modern day (golden hour): glass skyscrapers with lit windows; a highway interchange with flowing traffic, headlights and taillights; a subway train; an airport with a jet taking off; a stadium; a suspension bridge over a river; wind turbines on the hills; solar roofs, construction cranes, buses and a park full of people. The globe: a huge glass sphere monument in the central park, with crowds around it and phone flashes going off.
3. The industrial age, around 1890 (hazy, soot-stained afternoon): brick factories with smoking chimneys, steam locomotives crossing a viaduct, a canal with barges, a paddle steamer on the river, gas lamps, horse carriages and the first motorcars, a zeppelin and a hot-air balloon, a clock tower. The globe: the centerpiece of a world's-fair exhibition hall built of iron and glass, held in a brass armillary frame, with crowds in top hats and bustles.
4. The medieval age (crisp, bright morning): a walled castle on a hill with towers and banners, a village of thatched cottages with smoking chimneys, a cathedral under construction with wooden treadwheel cranes, a windmill and a watermill turning, a market square with stalls, knights on horseback, farmers, sheep and strip fields. The globe: a glowing crystal orb at the top of the castle's astronomer's tower, surrounded by candles, astrolabes and scrolls.
5. The Stone Age, innermost (starry night with a huge moon): a tribe around a big campfire, hide tents, people knapping flint, drumming and dancing, hunters returning with spears, mammoths silhouetted by the river, a cave whose painted walls flicker in torchlight, mountains on the horizon. There is no globe here: the journey ends on a quiet, beautiful frame, such as a hand-print on the cave wall glowing in firelight or the campfire under the stars.

The journey (what `renderAt` plays, 40 s, no cuts):
- 0-3 s: start outside the outermost globe, which floats in a dark starry void, and approach it slowly; the glass shows reflections, and the city glows inside
- 3-10 s: dive through the glass into the far-future world, sweep through it past its technology highlights, then find the floating globe in the museum plaza and close in
- each following world gets about 7 s: roughly 1.5 s passing through the glass (refraction warp, a glint of reflection, the outer world falling away behind), roughly 4 s sweeping through the world past its highlights, and roughly 1.5 s closing in on the next globe
- about 35-40 s: arrive in the Stone Age, slow down and settle onto the final frame
- camera motion stays smooth and continuous (eased, with gentle banking): no pops and no visible scene swaps

Technical must-dos:
- the nested scales differ enormously, so do not put everything in one coordinate space, because float precision will break down (jitter, z-fighting). Give each world its own local space and re-base the camera and scene at each glass crossing, so each hand-off is seamless and invisible. The inner world must already be visible through the glass before you enter, and the outer world must still be visible through the glass around you just after you have passed through.
- render only what each frame needs (the current world, the next world inside its globe, and the previous world around a transition) so it stays fast
- deterministic: seeded PRNG only (no `Math.random`) and no wall-clock time. `renderAt(t)` gives the identical image for the same t.

Look: each world has its own lighting mood and color grade. Use ACES tone mapping, soft shadows, bloom on lights, glass with Fresnel reflection and refraction, depth of field, atmospheric haze, subtle film grain and vignette. It must look like a premium cinematic, not a tech demo.

Interactive mode (opened normally): the journey plays live; the mouse wheel and arrow keys scrub forward and back through it; drag to look around; Space pauses.

PURE CODE ONLY: every piece of geometry, every texture and every effect is generated procedurally by code at runtime. The only external dependency allowed is three.js. No image files, 3D models, HDRIs, fonts, sprites, base64 or data-URI blobs, pre-baked data tables, or assets made by any other tool or AI and pasted in. Procedural canvas or shader textures are fine. Note in `NOTES.md` how you kept it pure code.

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx). Another render may be running on this machine's GPU at the same time, so expect it to be shared.

1. `worlds.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map. Opened normally it runs live and interactive. `window.renderAt(t)` (t in seconds) poses everything for time t and renders exactly one frame, with no dependence on wall-clock time, so re-rendering a frame gives the identical image.
2. `worlds.mp4`: rendered from that same file. 1920x1080 (16:9), 60 fps, exactly 40.0 s (2400 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame.
   - Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg (ffmpeg is on PATH). Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
   - Render supersampled (e.g. 1.5-2x) and downscale for crisp edges. Verify with ffprobe.
3. `stills/`: one PNG per world plus two frames taken mid-transition through the glass.
4. `NOTES.md`: what you built, key techniques (especially the nested-scale re-basing and the transitions), how you kept it pure code, the exact render command, and how long it took.

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build, and critique them harshly. Can you tell each era apart at a glance? Does the far future feel genuinely advanced, with visible, specific technology, rather than neon-colored boxes? Is every world dense, alive and charming up close? Are the transitions seamless, with no pop, no flash of empty space and no precision jitter at deep zoom? Any flat lighting, z-fighting, holes, aliasing, floating objects or dead, static areas? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~2.5 s, and end), paying special attention to every glass crossing.

Final reply: absolute paths to `worlds.html` and `worlds.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), a 3-5 line summary, and the total build time.
