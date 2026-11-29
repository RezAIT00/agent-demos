# Leviathan Engine — Opus 5.5 (Claude Code)

> This is the agent's final report, copied as written, with the output folder path replaced by `{{FOLDER}}`. The agent did not write a separate notes file. The agent saved its stills in the folder root, and they are in `stills/` in this repo. The MP4 here is a two-pass re-encode at about 22 Mbit/s (84.4 MB). The agent's own CRF 16 render, which the report below describes, is over GitHub's 100 MB limit.

The 30-second film is rendered: 1,800 frames at 1080p60 on the NVIDIA GPU, which took 4.3 minutes. ffprobe confirms every spec in the brief. I watched the stills and a contact sheet of the film, and checked frame-to-frame brightness across all 1,800 frames. The only sudden jumps are the intended lightning flashes and the hard cut to black at 28.75 s.

**Files** (all in `{{FOLDER}}\`)
- `index.html` – the single page, three@0.160.0 loaded through an import map
- `render.mjs` – the Playwright renderer that pipes frames into ffmpeg
- `leviathan-engine.mp4`
- `poster.png` (eye hero frame at 28.6 s), `still_03s.png`, `still_12s.png`, `still_18s.png`, `still_24s.png`
- Source is in `src\`. `build.mjs` joins it into `index.html`, and `snap.mjs` renders single test stills.

**ffprobe**
- h264, High profile, level 4.2, yuv420p, BT.709
- 1920x1080, 60/1 fps
- 1,800 frames (1,800 counted on decode), duration 30.000000 s
- Video only, faststart (index moved to the front), about 32.8 Mb/s
- 123,038,624 bytes (117.3 MB)

**Render:** 258 s total for 1,800 frames, about 25 s of that loading the scene. GPU: `ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Ti (0x00002782) Direct3D11 vs_5_0 ps_5_0, D3D11)`. `render.mjs` refuses to render if it detects SwiftShader or another software renderer.

**Shots**
- **0–4 s:** fades up from black on a macro gear tooth with engraving, oil sheen and dust motes, then rack-focuses to the next gear.
- **4–9 s:** pulls back through the meshing gear train, pistons and escapement, then out through the stained-glass porthole, which glows from the dusty chamber behind it.
- **9–15 s:** reveals the whole whale over the cloud sea at golden hour. A murmuration of 2,000 brass birds bursts past the lens at about 12.8 s and wheels around the head.
- **15–21 s:** the storm wall. Six lightning strikes hit the dorsal antenna, blue arcs crawl the hull, panel seams light up like veins, clouds flash from inside and rain streaks across the lens.
- **21–26 s:** the rib-cage plates hinge open in a wave over the glowing city, and lantern drones (5,000 in the code) rise and spread out.
- **26–28.75 s:** the camera arcs to the face; the ringed eye's iris dilates, then locks on the camera with a lens flare.
- **28.75–30 s:** hard cut to black and the "LEVIATHAN ENGINE" title.

**Fixed in this last pass**
- **Rain:** it never actually drew before, because every streak was being culled. It now shows, toned down.
- **Lighting pop at 9.5 s:** a camera-ray precision bug washed frames before the camera's near-plane change at 9.5 s in grey haze. That also changed the interior look, so I reduced the gallery dust to match.
- **Porthole gap:** a black hole around the porthole flange is now covered by a riveted plate ring.
- **Cloud holes:** flat-looking gaps in the cloud sea now open onto a darker cloud layer below.
- **Birds:** they now fly through the camera's path and have proper feathered wings instead of flat triangles.
- **Storm glow:** the blue vein glow fades out before the hull opens.

**Compromises and known weak spots**
- **Hull and silhouette:** the plating still reads a little like tiles from a distance, and the whale's outline is closer to a torpedo than a real whale.
- **Orrery heart:** it is small and hard to pick out inside the city's glow.
- **3 s still:** it lands mid rack focus, so it is mostly soft.
- **Flock in the storm:** from that distance it is just a small brass smudge.
- **Rain:** it is a screen-space streak effect, not simulated rain. The camera moves about 870 m/s in the storm shots, so the streaks reshuffle every frame.
- **Departures from the post-processing list in the brief:**
  - The god rays come from the raymarched haze using a shadow map, not a screen-space god-ray pass.
  - Depth of field uses my own thin-lens blur.
  - Anti-aliasing is FXAA, not SMAA.
- **Renderer setup:**
  - For speed, `render.mjs` serves the pinned three@0.160.0 files from the local npm copy. `index.html` itself loads three from the CDN.
  - A harmless D3D shader warning (X4713) appears in the log.
- **Leftover debug options:** `index.html` still contains debug URL options (`dbg`, `cam`, `focus`, `exp`). They do nothing unless added to the URL.
