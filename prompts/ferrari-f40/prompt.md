# Task: a photorealistic Ferrari F40, built entirely in code

Build the best 3D car you can in code: a **Ferrari F40**, modelled and shaded completely procedurally, standing on a flooded salt flat that mirrors the whole sky at sunset. One HTML file, plus a film rendered from it.

**The test:** someone scrolling past should believe this is footage of a real car. When they learn that every curve, thread and droplet is code, with no downloaded model and no texture files, they should not quite believe it.

## Your folder

Work ONLY inside `{{FOLDER}}` (create it if missing). Apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, modelling, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it. Use your own tools.

## The car

It is the real F40, not a generic supercar. Study photographs, blueprints and specifications first (front, side, rear, top, engine bay, cockpit), and write down what makes it an F40 before you model anything. Use references for study only: nothing downloaded goes into the file.

Model it to scale in metres. Published figures, which you should confirm: length 4.358 m, width 1.970 m, height 1.124 m, wheelbase 2.450 m, front and rear track 1.594 m and 1.606 m, tyres 245/40 ZR17 front and 335/35 ZR17 rear.

**Body.** Low, wedge-shaped nose with a thin front spoiler. Pop-up headlamps that really open, with the fixed lights behind clear covers below them. NACA ducts exactly where the real car has them. The straight, dark body crease running round the car. Short cabin set forward, wide rear haunches, vented flanks. The huge fixed rear wing growing out of the bodywork in one piece. The slatted clear engine cover with the V8 visible through it. The open mesh rear panel, four round tail lamps, and the three central exhaust pipes. Slim mirrors, exposed fasteners, the real shut lines.

**Surfaces.** This is where code-built cars fail, so spend most of your modelling time here. The panels must be true, taut, continuous surfaces with controlled curvature and crisp, small-radius edges. No lumps, dents, melted transitions, faceting or stretched normals. Shut lines are real gaps with depth and rolled edges, never drawn lines. Wheel arches are clean arcs with a proper lip, and the tyres fill them correctly.

**Wheels.** Five-spoke star wheels with a central locking nut, the wide polished rear lip, drilled brake discs and calipers behind them, and tyres with real sidewall shape, moulded detail, tread and a slight contact bulge where they carry the weight.

**Engine.** The twin-turbo V8 under the slatted cover, with intake plenums, pipes, hoses, heat shielding, tubular frame and fasteners. It has to survive a close pass.

**Cockpit.** Bare and purposeful, like the real one: woven carbon-Kevlar panels, visible bonding, cloth-trimmed racing shells in red, harness belts, the simple three-spoke wheel, round analogue instruments with legible scales, the open metal shift gate with its round-topped lever, drilled pedals, and the plain cord door pull.

**Badges.** Small, simple, stylised yellow shields are enough. Don't copy logo artwork.

## Materials

- **Rosso Corsa** as real paint: solid red under clear coat, with sharp reflections, true Fresnel, faint orange peel, and a hint of the composite weave showing through in raking light, as F40s are known for. It must stay a deep, rich red in every light, never orange, pink or plastic.
- Clear acrylic with thickness, edge glow and fine polish marks. Glass with correct tint and double reflections. Rubber, satin black, cast and machined aluminium, titanium-blue heat tint on the exhausts, woven composites, cloth, and lamp internals with real reflectors and lenses.
- **The car is clean and loved, but real:** a little dust low on the sills, fine droplets along the lower flanks, brake dust in the corners of the wheels, tiny swirl marks near the highlights. Subtle enough to feel more than see.

## The place

A vast salt flat under a centimetre of still water at sunset. The horizon is ruler-straight and the sky is doubled. The water is a near-perfect mirror that softens with distance and ripples gently out from the tyres. Close to the camera you can see the pale crust and its polygon ridges just under the surface. The sky is physically believable, with a low sun, high thin cloud and towering, softly lit cumulus far away, all generated in code.

This is the lighting rig as much as the location. The horizon line and the bright band of sky must sweep along the bodywork as the camera moves, and reveal every surface. Shape the clouds and the sun to light the car the way a great car photographer would.

## The film

**24 seconds, 1080×1350 (4:5), 60 fps, silent, no text or interface.** The light really passes from golden hour to blue dusk during the film. Slow, confident camera moves with smooth easing and believable lenses (mostly 50 to 100 mm).

| Time | Shot |
|---|---|
| 0–5 s | Low front three-quarter view in full golden light, the whole car and its reflection, camera already gliding. **Frame 0 is the thumbnail and must be one of the best images in the film.** |
| 5–10 s | Close along the flank: nose, front wheel and brake, the duct, the haunch, the horizon sliding over the paint. |
| 10–14 s | Up and over the slatted engine cover with the V8 beneath, then down past the wing to the tail as the sun touches the horizon. The four round lamps come on, red in the water. |
| 14–18 s | One continuous move through the open side window into the cockpit: gauges glowing, shift gate, woven panels, the sunset through the windscreen. |
| 18–24 s | Out again. The sky is rose, violet and deep blue with the first stars. The headlamps rise, pause and switch on, throwing beams across the water. Pull back to a wide final frame of the car alone between two skies. |

Something new and beautiful at least every 2 seconds, and strong colour throughout. No dark, empty or grey stretch.

## Rendering

The film does not need to run in real time. **Use offline-quality rendering:** many samples per frame for anti-aliasing, soft shadows, real depth of field, motion blur and proper inter-reflection. GPU path tracing in the browser is allowed and encouraged if you can get it clean, with your own code or with pinned versions of `three-mesh-bvh` and `three-gpu-pathtracer`. If you rasterise instead, you still need accurate reflections of the car in the water and in itself, contact shadows and occlusion in every gap. The finished film must have no visible noise, fireflies, shimmer, ghosting, banding or crawling edges.

You may spend up to about two hours on the final render. Work out the cost per frame early and plan for it.

## Delivery

1. `ferrari-f40.html`: one self-contained file. Allowed external dependencies are three.js (core plus `examples/jsm` addons) and the two libraries named above, from exact pinned versions on jsDelivr or unpkg through an import map. No downloaded models, textures, HDRIs or fonts. All geometry, materials, sky and light are generated in code.
   - Opened normally, it is a live real-time showroom that also looks excellent: orbit and zoom, step into the cockpit, open the headlamps and the rear engine cover, slide the time of day from golden hour to dusk, choose Rosso Corsa, yellow or black paint, and play the film. The interface is minimal and beautiful.
   - With `?render=1` it exposes `window.renderFrame(t)` (t in seconds), which poses everything for time t and renders one finished frame, independent of wall-clock time and of earlier frames.
2. `ferrari-f40.mp4`: rendered from that same file. 1080×1350, 60 fps, exactly 24.0 s (1,440 frames), H.264 High, yuv420p, CRF 16 or lower, `-movflags +faststart`.
   - Capture frame by frame through `renderFrame`, with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Edge or Chrome, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
3. `stills/`: 6 PNG frames from the film (frame 0, flank, engine, tail, cockpit, final wide).
4. `NOTES.md`: what you built, the key techniques, your reference facts, the exact render command, and how long it took.

**Shared machine.** Another build is using this PC's GPU at the same time. Keep any single GPU submission well under one second by tiling heavy passes (Windows resets the driver at two), stay under about 14 GB of video memory, and render the film in resumable chunks so a crash costs minutes. Use your own browser profile folder, and only ever close processes you started.

## Quality bar: prove the shape first

Before any beauty work, pass these checks on rendered images, opened with your image-reading tool:
1. **Silhouette.** Plain black side, front, rear and top views. Could a stranger who likes cars name it from the side view alone? Compare them with your reference measurements, and correct the proportions until they match.
2. **Clay.** The car in flat grey from eight angles. Every panel reads as designed, with nothing lumpy, missing, floating or intersecting.
3. **Stripes.** Parallel black and white stripes reflected in a mirror-like body. They must flow smoothly across each panel and from panel to panel. Any wobble or kink is a dent, so fix the surface.

Then light it, and keep looking: at full size, at phone size, and cropped in close on the nose, wheels, shut lines, lamps and cockpit. Critique it as the car's own designer and as a visual effects supervisor would. Ask of each frame, "what gives this away as CG?", fix the biggest answer, and repeat. Expect to go round many times.

Before you call it done, review frames from the finished MP4 (the start, every 2 seconds and the end), and watch for flicker between neighbouring frames.

## Final reply

Give the absolute paths to `ferrari-f40.html` and `ferrari-f40.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), a 3 to 5 line summary, and an honest list of anything that still falls short.
