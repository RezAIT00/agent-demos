Create a single self-contained HTML file using three.js that renders "The Zipper": a 40-second vertical film in which the sky over Manhattan is unzipped, and behind it is another world, which has a zipper of its own. World after world comes open, until the last zipper turns out to be on the jacket of the child who pulled the first one. The film loops forever.

**The story.**
- **Frame 0.** Golden hour on a Manhattan rooftop. A small child in a bright yellow puffer jacket and red knitted mittens, seen from behind, reaches up and pinches something in the sky. It is the pull of a brass zipper two kilometres long, running down the sky above the skyline. The child's hand moves down, and the sky comes open. Behind it blazes a sunlit coral ocean.
- **The fall through.** We fly between the teeth into the ocean. There, an octopus is hauling on a zipper in the sea floor. Behind that is a desert, then a neon city in the rain, then a jungle, then a frozen lake under the aurora, each opened by something different.
- **The twist.** The ice comes open, we fly out through it, and we are coming out of a yellow puffer jacket. The child looks down, surprised, zips it shut, and then notices the little pull dangling in the sky.

## What this must be

This film will be posted on X by its owner, to an audience that has seen the best AI demos there are. It must make a stranger stop scrolling, watch it three times and ask how it was made. Make it as mind-blowing and as beautiful as is physically possible: extremely detailed, extremely photoreal, and made with obvious care.

Earlier builds in this series were rejected for looking like "stylized 3D", a game or a CG demo: block buildings with repeated windows, mannequin people, flat untextured ground, visible copies, popcorn clouds, murky colour. Every one of those is a failure here. The bar: any frame, paused at full size, could pass for a still from a feature film.

**Refine relentlessly.** There is no time limit, and speed earns nothing. The version you deliver is the one that gets posted.
- Block out the whole film early as a fast, low-resolution preview. Judge the motion, the framing and the loop there, then raise every shot to full quality.
- After the first complete render, do at least four full critique-and-improve passes over the whole film. In each one, look at a frame from every second at full size and at phone size, list the three weakest shots and the three things that most give it away as CG, fix them in the scene itself, and render again. Low-resolution previews are fine between passes.
- Continue after the fourth pass for as long as you can still find a way to make it look better. If you would describe the result as "stylized", it is not finished.

## The team

You are the lead. You may start up to two subagents, so the whole team is three agents at most. They may not start any of their own.
- **You own** the engine, the camera, the shared systems, the integration, the final render and the quality of the whole film.
- **First, write `TEAM.md`:** the module interface, units, axes, seeds, colour plan, performance budget, shared materials and who owns which files. Get a working harness with placeholders running before anyone builds on it.
- Give each subagent a precise brief that quotes the bar in this document. Each works only in its own files and judges its work on rendered stills, wide and close.
- Review everything they return on rendered frames. Send weak work back with blunt, specific notes. Before you finish, have each of them critique the parts they did not build, harshly and with fresh eyes.
- **Suggested split:** you take the zipper and cloth system, Manhattan, the child and the camera. One subagent takes the coral ocean, the desert and the neon city. The other takes the jungle, the frozen lake and the sound.

## No text

No captions, titles, labels, numbers, logos or watermarks in the film or on the live page, and no writing anywhere in the world: no signs, number plates, boat names, posters, or screens with words. No invented scripts either: at phone size they still read as text. The live page uses icons only. Check every still at full size. In Manhattan and the neon city, signs are shapes of light and colour only: abstract strokes, borders and simple pictures.

## The hook: the first five seconds decide everything

The owner's best posts opened on their most spectacular image, in full colour, with something happening at once. The weak ones opened dark, slow or plain. So these are hard requirements:
- **Frame 0 is the thumbnail,** and must be one of the three best images in the film. Sharp, vivid, already moving. No fade, no title, no empty sky, no murk.
- **Then it keeps getting better:** something new and beautiful at least every 3 seconds, and the climax tops the opening.
- **Colour.** Vivid and many-hued at every second. Prove it:
  - For every 6th frame of the finished video, decoded from the MP4, convert to HSV and count the 30° hue bins holding at least 3% of the pixels with saturation ≥ 0.35 and value ≥ 0.25.
  - Every sampled frame in the first 5 s needs at least 4 such bins and a mean value of at least 0.30. Every later frame needs at least 3 bins and a mean value of at least 0.25.
  - Save `hook/colour.json` and a plot as `hook/colour.png`. Fix failing seconds in the scene's own design, never by tinting or grading toward the metric.
- **The phone test.** Save frame 0 and the 2.0 s frame at 432×540 as `hook/phone_0s.png` and `hook/phone_2s.png`. If they are not instantly striking at that size, redesign the opening.
- **Vertical.** 1080×1350 (4:5). Keep the hero in the upper two-thirds and nothing important in the bottom 12%, where X lays its controls.
- **Photosensitivity.** No full-frame flash, nothing large flashing more than three times a second, and every brightness change smooth. Save a plot of mean frame luminance as `hook/luma.png` and check it for one-frame steps.
- **For this film:** by 1.0 s the slider has dropped and the sky is gaping open, with blue ocean light pouring onto the towers. By 5.0 s a stranger with the sound off understands that the sky was a zipped-up sheet and that we are flying through it.

## The law

The worlds are impossible. The zippers are not.

1. **Every zipper works.** Model a real zipper: two tapes, interlocking teeth set alternately on each side, and a slider whose two upper channels meet in one lower channel around a dividing wedge. Teeth part exactly at the wedge as it passes, one by one, and never pass through each other. Show one close enough to see this happening.
2. **The worlds are cloth where they open.** Sky, sea floor, dune, street, waterfall and ice each become a heavy sheet at the zipper. It has thickness, a woven tape, a line of stitching, and a lining. Solve it as cloth with weight and stiffness: it sags, folds and swings as it comes loose. Whatever is on the sheet goes with it, so clouds crease, coral tilts and sand slides off the fold.
3. **Each world is really behind the last one.** The next world is real geometry in the same space, seen through the opening with true parallax. No cut, crossfade, portal texture or hidden swap. The camera goes through the gap between the teeth.
4. **Light comes through.** The next world's light falls on this one through the opening, with the right shape and colour: rippling blue caustics on skyscrapers, desert gold on the reef, neon on the dunes, green on wet streets, aurora on the leaves.
5. **Things fall through.** What would spill, spills, under real gravity: sea water over the rooftops, sand into the neon rain, rain into the jungle, petals and leaves onto the ice. Water and sand break up as they fall, as they really would.
6. **True size.** Work in metres. The sky zipper is about 2 km long, its teeth about 12 m, its slider about 120 m. Each later zipper has its own stated size, down to the jacket's 5 mm teeth.

Record each zipper's dimensions, tooth pitch and opening speed, the cloth settings, and a check that no teeth intersect, in `law/zippers.md`. Save a close-up still of teeth parting for each one.

## The six zippers

Something different pulls each one. Each is made of its own world's material, and each opening runs in a different direction, so no two feel the same.

1. **Manhattan, golden hour. The child pulls down the sky.** Aged brass teeth, vertical. Real Manhattan character: stepped towers, setbacks, water tanks, fire escapes, glass catching the sun, yellow cabs and tiny people stopping in the streets below, pigeons bursting off a ledge. The sky sags into huge soft folds and its clouds crease. Sea water pours over the edge as falls that turn to mist among the towers.
2. **The coral ocean, bright morning. An octopus drags the pull along the sea floor.** Mother-of-pearl teeth set in white sand. Reef in every colour, clouds of orange and violet fish, a turtle, a manta ray passing overhead. The octopus is the star: all eight arms around the pull, hauling, its skin flashing through colours with the effort.
3. **The desert, sunset. A hot-air balloon tows the pull along the crest of a dune.** Sun-bleached bone teeth. Rose and gold dunes under a violet sky, a camel caravan, a striped balloon on a taut rope. The dune peels open, and sand runs down both sides in sheets.
4. **The neon city, night rain. An elevated train is coupled to the pull and runs down the middle of the avenue.** Chrome teeth with lights in them. Wet streets like mirrors, umbrellas, steam, stacked neon in pictures and shapes. The street splits behind the train, and the buildings on either side lean gently back with it.
5. **The jungle, misty noon. Forty scarlet macaws fly up with a vine tied to the pull.** Carved jade teeth, up the middle of a great waterfall. The falls part like a curtain, with emerald walls, orchids, butterflies and a full arc of rainbow in the spray.
6. **The frozen lake, under the aurora. A team of sled dogs races across the ice with the pull.** Teeth of clear blue ice. Snow peaks, green and magenta curtains of light mirrored in the lake, trapped bubbles in the ice. As the ice peels back, what shows beneath is a quilted, softly lit lining.

Choose real reference for every world (real places, real species), and list it in `law/worlds.md`.

## The child

Seen mostly from behind or the side, hood up, about seven years old. Do it properly: real proportions and weight, a puffer jacket with quilted panels, seams and creases that squash and shine, knitted mittens with visible stitches and stray fibres, a scarf moving in the wind. Any glimpse of the face is brief, soft and natural. They move like a child: up on tiptoe to reach, a small stagger as the sky gives way. In frame 0 the mitten and the giant slider line up exactly from the camera's position, and the hand and slider move down together.

## The look

- **Physically based throughout:** measured or published optical values where they exist, image-based light from a sky generated in code, soft shadows with contact shadows, ambient occlusion, bounce light and aerial perspective.
- **Detail at every distance,** from the widest view to the closest pass. Every instance differs. Use GPU instancing, levels of detail with smooth transitions, and culling. Only what the camera sees needs full detail.
- **A real lens:** depth of field from a real focal length and aperture, light motion blur from sub-frame accumulation, slight vignetting, AgX or ACES tone mapping, fine grain, and clean antialiasing (render at 1.5× or higher and downscale).
- **Scale must read as true.** Haze, slow mass, tiny familiar things beside huge ones. Never tilt-shift blur that turns the world into a model.
- **Never:** low-poly, flat-shaded, toon, voxel or plastic looks, visible tiling, popcorn clouds, cone trees, box buildings, billboards that turn with the camera, identical copies, or blurry stand-ins for detail.
- **Cloth is the star of this film,** so spend the most on it: weave, thickness, fuzz at the edges, stitched tape, soft shadows in the folds, light glowing through where it is thin.

## The film, second by second

One continuous camera move with no cuts, fades or dissolves, 1080×1350 at 60 fps, exactly 40.000 s. Times are targets, ±0.5 s.
1. **0–6 s, Manhattan.** Frame 0 as above. The zip runs, the sky falls open, the sea pours. The camera lifts off the roof, races up past the towers and flies between the brass teeth.
2. **6–12 s, the coral ocean.** Down along the reef with the octopus as it hauls. The floor opens below us and the sea drops away into golden air.
3. **12–17.5 s, the desert.** Out under the balloon, along the dune crest as it unzips.
4. **17.5–23 s, the neon city.** Down through falling sand into the rain, level with the train, sparks and reflections, then into the opening street.
5. **23–28.5 s, the jungle.** Rain becomes mist. Up the waterfall with the macaws as it parts.
6. **28.5–34 s, the frozen lake.** Low over the ice beside the dogs, under the whole burning sky. The ice peels open, and warm light comes up.
7. **34–40 s, the jacket.** We fly out between small metal teeth, past quilted yellow fabric the size of hills, and keep pulling back: it is the child's jacket, on the rooftop in Manhattan at golden hour, under a whole and perfect sky. The child zips up. A tiny glint swings in the sky. They look up, rise on tiptoe and reach, and we are at frame 0.

`renderAt(40)` matches `renderAt(0)`, with matching motion. Record the mean pixel difference.

## Sound

- **The music:** one playful, wondrous theme with real momentum. Each world re-dresses it: strings and a soft jazz brush kit, harp and marimba, oud-like pluck and frame drum, warm electric piano and bass, wooden flutes and hand percussion, celesta and choir. It comes home to a single music-box line for the jacket, which is also the first bar.
- **The zips** are the signature sound. Each is a fast run of small soft clicks, one for each tooth parting, pitched to run up or down the scale of the music, with the weight of its material: deep brass, pearl, bone, chrome, jade, ice. Giant zips are low and slow, and the jacket's is the small, familiar sound everyone knows.
- **Each world's own voice:** distant city, water, wind over sand, rain, birds, the creak of ice.

**It must be pleasant.** All of it is synthesised in code, deterministic and seeded: no samples, no speech and no text-to-speech. Nobody can listen during the build, so design for it and measure it.
- Consonant, warm harmony and a melody worth humming. Every effect sits in the music's key or is unpitched. No dissonant clusters, sirens, alarms, horror drones or sci-fi bleeps.
- Attacks and releases of at least a few milliseconds, and no raw square or sawtooth waves.
- No steady tone above 2 kHz longer than half a second, no resonant peaks in the 2–5 kHz band, no hiss bed. An earlier build was criticised for a bass-heavy mix and steady high tones. Do not repeat either.
- The bass supports and never booms. A gentle stereo field that works in mono. No jump of more than about 8 dB in short-term loudness, except a designed hit.
- −14 LUFS integrated (±1), true peak at or below −1 dBTP, no clipping and no DC offset. The soundtrack joins its own start without a click.
- Prove it in `audio_report/`: a spectrogram PNG that you inspect and fix, ffmpeg's `ebur128=peak=true` and `astats` output, and a short-term loudness plot.

## The live page

- **Opening.** The page shows one soft play icon and no words. A click plays the film in real time with sound, in a 4:5 frame centred in the window, looping without a seam.
- **Explore mode** (when you press `E`): you hold the zipper. Drag the pull of any world's zipper to open and close it, with the cloth, the light and the spill responding live. Let go and it stays. Scroll to fly through the opening into the next world, and scroll back to return. Right-drag looks around.
- `T` replays the film, Space pauses and `M` mutes.
- **Performance:** at least 40 fps at 1080×1350 on this PC's GPU (name it in NOTES.md), scaling the live resolution if needed, and ready within 20 seconds with a thin loading ring as the only indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

1. **`the-zipper.html`** is the single self-contained file.
   - The only external dependency is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map. Measured data tables may be embedded. Every model, texture and sound is generated in code: no downloaded models, images, HDRIs, fonts or audio.
   - Opened normally, it is the live page described above.
   - **With `?render=1`** it shows no UI and exposes:
     - `window.ready`, a promise that resolves when everything is built
     - `window.renderAt(t)`, with t in seconds from 0 to 40, which poses the whole film and camera at time t and renders exactly one frame, independent of the wall clock and of previously rendered frames, so the same t always gives the same image. Anything simulated is baked or solved so that this holds.
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo, rendered offline and deterministically
2. **`the-zipper.mp4`** is rendered from that same file.
   - **Format:** 1080×1350, 60 fps, exactly 40.000 s (2400 frames).
   - **Video:** H.264 High, yuv420p, BT.709 (tag the primaries, transfer and matrix), CRF 16 or lower, `-movflags +faststart`.
   - **Audio:** AAC-LC, 48 kHz stereo, 320 kb/s, from `renderAudio()`, exactly as long as the video.
   - **Capture** frames at `t = frame / 60` with locally installed `playwright-core` driving the machine's Edge or Chrome, calling `renderAt` for each frame and piping the frames into ffmpeg, resumable in chunks. Never screen-record in real time.
   - Check that WebGL runs on the real GPU (`WEBGL_debug_renderer_info`). Render at 1.5× (1620×2025) or higher and downscale. Verify with ffprobe.
3. **`law/`** holds the proof described in "The law".
4. **`hook/`** holds `colour.json`, `colour.png`, `luma.png`, `phone_0s.png` and `phone_2s.png`.
5. **`audio_report/`** is the sound proof described above.
6. **`stills/`** holds 12–16 PNG frames extracted from the finished video, including frame 0, every major beat, at least four close details, and the last frame beside frame 0.
7. **`contact_sheet.jpg`:** one frame per second, 40 frames.
8. **`TEAM.md`:** the interface, and what each agent built.
9. **`NOTES.md`:** what you built, the law and its sources with links, the hook and loudness measurements, every critique-and-improve pass (what you found and what you changed), the live-page controls, the exact render commands and the total build time.

Inspect renders throughout the build and critique them harshly:
- Would a stranger scrolling X stop on frame 0? Do they see at once that a child is unzipping the sky?
- Do the zippers look and work like real zippers, with no teeth passing through each other?
- Does the sky really feel like heavy cloth, and not a texture sliding apart?
- Does light from each next world fall on this one?
- Is every world as rich as the first, and is every opening a different kind of surprise?
- Does the jacket read instantly, and make people want to watch it again?
- Is there text anywhere? Is every second vivid, with `hook/colour.json` to prove it? Is the sound pleasant, with `audio_report/` to show it?
- Pause anywhere: could it pass for a still from a feature film? What gives it away? Fix that.
- Does the last frame match frame 0, in picture, motion and sound?

Fix z-fighting, popping, flicker, aliasing and motion discontinuities. Verify that the same time renders the same image twice. Review the encoded video at every second, and watch it through at full speed and twice round the loop.

In your final reply, provide:
- the absolute paths to `the-zipper.html` and `the-zipper.mp4`
- the ffprobe resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the hook results: the fewest hue bins and the lowest brightness, in the first 5 s and overall
- the loop check: the mean pixel difference between the last frame and frame 0
- what each agent built
- how many critique-and-improve passes you made, and the biggest change in each
- the live-page controls
- a 3–5 line summary, including honestly what still falls short
