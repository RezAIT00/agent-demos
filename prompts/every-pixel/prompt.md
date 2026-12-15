Create a single self-contained HTML file using three.js that renders "Every Pixel": a 40-second vertical film that dives into one pixel of its own first frame and finds a whole world inside it. Frame 0 is one beautiful image. The camera zooms into it until its pixels show as tiny squares, and every one of them is a living world whose average colour is exactly that pixel's colour. One pixel opens into its world; inside it, one of that world's pixels opens into another, five worlds deep; and the last pixel holds frame 0 itself, so the film loops forever.

**The story.**
- **Frame 0.** A child on a grassy clifftop at golden hour, flying a red kite over a harbour town and a glittering sea: sharp, vivid and already moving.
- **The grid.** The camera pushes into the kite's red sail until the pixels show as squares, and each square shimmers with its own tiny world.
- **The worlds.** One pixel opens into a world of its own colour, and five worlds follow, each very different, each alive.
- **The return.** In the fifth world, one pixel holds the child on the clifftop. The film loops.

## What this must be

This film will be posted on X by its owner, to an audience that has seen the best AI demos there are. It must make a stranger stop scrolling, watch it three times and ask how it was made. Make it as mind-blowing as is physically possible: fully 3D, extremely detailed, extremely photoreal, and made with obvious, loving craft. And make it honest, following "The law" below.

- **Fully 3D, always.** Build a real three.js scene in real 3D space: true geometry with depth and volume, real perspective and parallax as the camera moves through it, physically based lighting with real shadows, and a camera that flies through the world rather than past a picture of it. Never a 2D canvas, flat layered cut-outs, billboard sprites standing in for objects, painted backdrops, or a post-process filter pretending to be depth.
- **Not cheap.** Earlier builds in this series were rejected because they looked like "stylized procedural 3D", a toy, a game or a CG demo: plain boxes for buildings, mannequin people with tube limbs, flat untextured ground, visibly repeated copies, popcorn clouds, tilt-shift blur that turned full-size worlds into models, and murky or washed-out colour. Builds of this film were also rejected for people who read as game characters, with smooth plastic skin and the same coats and hats in every world; for faceted rocks, cardboard sails, a cartoon jungle and plaster-box buildings; for worlds that were all a lantern-lit street seen from the same height; and for small worlds of cone trees and box houses. Every one of those is a failure here. The bar: any frame, paused at full size, could pass for a still from a feature film or the finest macro photography, and at phone size it is instantly striking.
- **Refine relentlessly, in one go.** There is no time limit, and speed earns nothing. This prompt is the only message you will get: there is no second round, so the version you deliver is the one that gets posted. Earlier agents on this prompt stopped after an hour or two with work they called stylized themselves. Never stop at the first version that works.
  - Block out the whole film early as a fast low-resolution preview, then raise every shot to full quality.
  - After the first complete render, do at least four full critique-and-improve passes over the whole film. In each pass, look at frames from every second at full size and at phone size, list the three weakest shots and the three things that most give it away as CG, fix them in the scene itself, and render again. Low-resolution previews are fine between passes.
  - Keep going after the fourth pass for as long as you can still find a way to make it look better. If you would describe your result as "stylized", it is not finished.

## No text

No captions, titles, labels, numbers, logos or watermarks in the film or on the live page, and no writing in the world: no signs, banners, posters, packaging, book spines or screens with words, and no invented scripts, which still read as text at phone size. The live page uses icons only. Check every still at full size for anything that reads as text, and fix it.

## The hook: the first five seconds decide everything

The owner's best posts opened on their most spectacular image, in full colour, with something happening at once. The weak ones opened dark, slow, plain, or with words to read. So these are hard requirements:
- **Frame 0 is the thumbnail.** X shows it before anyone presses play, so it must be one of the three best images in the film and the most photoreal one: the hero fills most of the frame, sharp, vivid and already moving. No fade from black, title card, slow establishing shot, empty sky or murky frame.
- **Something happens by 1.0 s,** and **the idea is clear by 5.0 s** to a stranger with the sound off, as the film plan below describes.
- **Then it keeps getting better:** something new and beautiful at least every 3 seconds, and the climax tops the opening.
- **Colour.** Vivid and many-hued at every second. Prove it:
  - For every 6th frame of the finished video, decoded from the MP4 (4:2:0 chroma softens thin coloured detail, so a frame that passes as a PNG can fail as video), convert to HSV and count the 30° hue bins that hold at least 3% of the pixels with saturation ≥ 0.35 and value ≥ 0.25.
  - Every sampled frame in the first 5 s needs at least 4 such bins and a mean value of at least 0.30.
  - Every later frame needs at least 3 bins and a mean value of at least 0.25.
  - Save the results as `hook/colour.json` and a plot as `hook/colour.png`, and fix every second that fails in the scene's own design, never by tinting, grading toward the metric or false colour. A failing second is a bug: never leave one unfixed or explain it away.
- **The phone test.** Save frame 0 and the 2.0 s frame at 432×540 as `hook/phone_0s.png` and `hook/phone_2s.png`. If they are not instantly striking at that size, redesign the opening.
- **Vertical.** 1080×1350 (4:5). Keep the hero in the upper two-thirds and nothing important in the bottom 12%, where X lays its controls.
- **Photosensitivity.** No full-frame white flash, nothing large flashing more than three times per second, and every brightness change smooth, including where the renderer switches passes, shadows or levels of detail. Save a plot of mean frame luminance as `hook/luma.png` and check it for one-frame steps.

## Extremely detailed, and shown

The worlds are the reason to watch. Build them for real, and put the camera among them.
- **Detail at every distance.** From the widest view down to a single window: every building is real modelled geometry with roofs, windows, doors, balconies and trim; every street has life and clutter; up close, every material shows texture, wear and age.
- **Living.** People are articulated figures with real proportions, varied clothing and hair, walking, working, carrying, talking and reacting to what happens. Boats, carts, birds, smoke, lanterns, flags and laundry move.
- **People hold up at full size.** People are always the giveaway, so give them the most care: sculpted faces with eyes, lids, brows and ears; hands with jointed fingers; skin with pores, colour variation and light scattering beneath its surface, never smooth plastic; hair with strands; natural, weighted poses; and clothes with weave, layers and creases. Each world's people dress for that world, its climate, work and culture, so no two worlds share a wardrobe.
- **Real materials up close.** Rock, water, wood, cloth, paper, metal and paint each show texture, wear and their own response to light at the closest distance the camera reaches. Check the closest shots, the hands, faces, fabric and hero surfaces, at full size.
- **Variety, not copies.** Buildings, people and props are generated procedurally from seeds with real variation in shape, size, colour and age, so no two are visibly identical. No visible tiling anywhere. Use GPU instancing and levels of detail; only what the camera sees needs full detail.
- **No stand-ins.** No noise, speckle, coloured blocks or textures standing in for buildings, people or crowds. If a crop at full size shows mush where a thing should be, build the thing.
- **Sharp.** The subject of every shot is in crisp focus, and motion blur stays light enough that detail still reads.
- **Shown.** At least 20 seconds of the film are close among the life, where individual people read as people, with clothes, gestures and what they are doing.
- **Proof.** Save at least four full-resolution crops from the closest passes, where individual people and their work are clearly visible, as `stills/detail_*.png`, and count the buildings and people in `pixel/worlds.md`.

## The law

1. **The pixel law.** At the moment a pixel fills the frame, the world inside it, as rendered, averages to exactly that pixel's colour: the mean of the frame in linear light matches the parent pixel's linear colour within 1/255 per channel after encoding. Measure it at every handoff and record it in `pixel/law.md`.
   - **Prove it with ordinary renders.** Render the parent frame normally, as a PNG at 1080×1350, at the moment the zoom enters the pixel, and read the exact pixel it enters. Render the child world's full frame normally and compare its linear mean with that pixel. Use no special measurement mode, aperture or render path that the film itself does not use.
   - In `pixel/law.md`, state plainly how the construction guarantees the law, and make the build fail when any handoff misses by more than 1/255.
2. **Honest at every zoom.** At every moment of the zoom, the screen area covered by a parent pixel shows its child world, and the child world's average over that area equals the parent pixel. Build it so this is true by construction, then check it at ten random moments.
3. **Meeting the pixel honestly.** Each world meets its pixel through its own design: what it is, its time of day, its weather, and its camera exposure and white balance. Never by tinting, a colour filter or false colour over the frame.
4. **Each world is real.** Each world is a full 3D place with its own scale, light and life, chosen to suit its colour: a red pixel might hold a city of red-tiled roofs at sunset, a blue pixel an ocean of islands, a green pixel a rainforest, a gold pixel a desert at dawn.
5. **The zoom.** The zoom is exponential and continuous, about one e-fold per second, so each level takes a similar time. Each handoff happens through the pixel itself: the square grows until it is the world, with no crossfade, dissolve, blur-out or white-out.
6. **The loop.** The fifth world's chosen pixel contains frame 0, and `renderAt(40)` matches `renderAt(0)`. Record the loop's mean pixel difference.

## The world

- **Frame 0's world:** the clifftop, the child, the kite, the harbour town and the sea at golden hour, built as richly as every other world.
- **Five worlds,** each with its own colour, scale and life: for example a city of red roofs at sunset with festival crowds, a turquoise sea of islands with sailing boats, an emerald rainforest with waterfalls and canopy villages, a golden desert of dunes and caravans at dawn, and a violet night city of lanterns. Choose them so the colours and places are as varied as possible, and vary the scale and the camera too: no two worlds at the same height or with the same kind of shot (one at eye level, one an aerial flight, one a dive through a canopy, one from high above, one from a rooftop at night, for example), and no two sharing a motif, such as two lantern scenes.
- **The grid:** when pixels show as squares, each square is a tiny live render of its own world, shimmering, never a flat colour.
  - Every square near the camera holds a different world, never a few worlds reused, and the ones around each chosen pixel are built and lit as carefully as the main worlds, never cone trees and box houses.
  - Each small world meets its colour through what is in it, under its own sky and sun. A world whose sky, light, haze and water all take on the pixel's colour reads as a coloured filter.

## The look

- **Real cinematography of real places: every world as photoreal, rich and alive as the first.**
- Wherever the film shows a world smaller than ours, shoot it at the scale of its people, like aerial and street cinematography of a full-size place: depth of field computed for that citizen-scale camera, so the world reads as full size. Never tilt-shift blur, toy-like saturation or shallow focus that turns it into a model. Only when the camera reaches human scale does the lens become a real macro lens, with depth of field from its true focal length, aperture and focus distance.
- **Physically based throughout:** measured or published optical values where they exist, a clear key light, image-based light from an environment generated in code, soft shadows with contact shadows, ambient occlusion, bounce light and atmosphere.
- Deterministic motion blur from sub-frame accumulation, AgX or ACES tone mapping, fine film grain, and clean antialiasing (render at 1.5× or higher and downscale).
- **Never:** low-poly, flat-shaded, toon, voxel or plastic looks, visible tiling, identical copies, or blurry stand-ins for detail.

## The film, second by second

One continuous camera move with no cuts, fades or dissolves, 1080×1350 at 60 fps, exactly 40.000 s. Times are targets, ±0.5 s.
1. **The clifftop (0.0–3.0 s).** Frame 0 as above. By 1.0 s the kite dips and climbs in a gust, and the zoom begins.
2. **The grid (3.0–6.0 s).** The kite's sail fills the frame, and its pixels show as squares, each shimmering with a tiny world. By 5.0 s the idea is clear: every pixel is a world.
3. **Five worlds (6.0–37.0 s).** One pixel opens into its world, and the camera flies through each world for about six seconds, close among its life, before the next pixel opens. Every world is as rich, sharp and alive as the first.
4. **The return (37.0–40.0 s).** In the fifth world, the last pixel opens onto the clifftop and lands exactly on the composition of frame 0. The last frame matches frame 0.

## Sound

All synthesized in code, deterministic and seeded: no samples, no speech and no text-to-speech.
- **The music:** one original theme that modulates at every handoff, each world adding its own colour of instruments (strings, marimba, flute, choir, brass), and returns to its first bar at the loop.
- **Each world** has its own gentle ambience: surf, wind, birds, a market, rain, all low-passed and quiet.
- **The handoffs:** a soft, rising shimmer as a pixel opens, never a whoosh or a glitch noise.

## The sound must be pleasant

Nobody can listen during the build, so design for a pleasant sound on purpose, and measure it.
- **Musical and warm:** consonant harmony and a melody worth humming; every effect sits in the music's key or is unpitched. No dissonant clusters, detuned beating, sirens, alarms, horror drones or sci-fi bleeps.
- **Soft edges:** attacks and releases of at least a few milliseconds, long sounds that fade in and out, and no raw square or sawtooth waves.
- **Nothing piercing:** no steady tone above 2 kHz lasting longer than half a second, no resonant peaks in the 2–5 kHz band, and no hiss bed.
- **A balanced low end:** the bass supports and never booms; sub energy below 60 Hz only for the biggest moments; high-pass everything else. An earlier build in this series was criticised for a bass-heavy mix and steady high tones. Do not repeat either.
- **Space:** a gentle stereo field and tasteful reverb that work in mono, and no jump of more than about 8 dB in short-term loudness except a designed hit.
- **Mastering:** −14 LUFS integrated (±1), true peak at or below −1 dBTP, no clipping and no DC offset. Measure with ffmpeg's `ebur128=peak=true` and `astats`.
- **Prove it** in `audio_report/`: a spectrogram PNG of the whole soundtrack (inspect it for steady tones, bright 2–5 kHz bands, energy above 12 kHz and clicks, and fix each one), the ebur128 and astats output, and a short-term loudness plot.

## The live page

- **Opening.** Opened normally, the page shows one soft play icon and no words. A click plays the film in real time with sound, in a 4:5 frame centred in the window.
- **Explore mode** (when the film ends, or on `E`): drag to orbit and use the wheel to zoom continuously from the widest view down to the smallest life in it; clicking any pixel of the frame dives into a world generated from that pixel's colour and a seed, and `Backspace` zooms back out; `T` replays the film and Space pauses.
- **Performance:** at least 40 fps at 1080×1350 on this PC's GPU (name it in NOTES.md), scaling explore mode's resolution if needed, and ready within 20 seconds with a thin loading ring as the only indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, art, sound, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it, even to fetch a web page. Use your own tools.

1. **`every-pixel.html`** is the single self-contained file.
   - The only external dependency is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map. Measured data tables may be embedded. Every model, texture and sound is generated in code: no downloaded models, images, HDRIs, fonts or audio.
   - Opened normally, it is the live page described above.
   - **With `?render=1`** it shows no UI and exposes:
     - `window.ready`, a promise that resolves when everything is built
     - `window.renderAt(t)`, with t in seconds from 0 to 40, which poses the whole film and camera at time t and renders exactly one frame, independent of the wall clock and of previously rendered frames, so the same t always gives the same image
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo (Float32 arrays or a WAV ArrayBuffer), rendered offline and deterministically
2. **`every-pixel.mp4`** is rendered from that same file.
   - **Format:** 1080×1350, 60 fps, exactly 40.000 s (2400 frames).
   - **Video:** H.264 High, yuv420p, BT.709 (tag the primaries, transfer and matrix), CRF 16 or lower, `-movflags +faststart`.
   - **Audio:** AAC-LC, 48 kHz stereo, 320 kb/s, from `renderAudio()`, exactly as long as the video.
   - **Capture** frames at `t = frame / 60` with locally installed `playwright-core` driving the machine's Edge or Chrome, calling `renderAt` for each frame and piping the frames into ffmpeg, resumable in chunks. Never screen-record in real time.
   - Check that WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader or an integrated GPU). Render at 1.5× (1620×2025) or higher and downscale. Verify with ffprobe.
3. **`pixel/`** holds:
   - `law.md`: every handoff's parent colour, the measured mean of its world and the error, and the ten random checks
   - `worlds.md`: each world, how its design meets its colour, and its counts of buildings, people and other life
   - `zoom.md`: the zoom curve and the handoff times
4. **`hook/`** holds `colour.json`, `colour.png`, `luma.png`, `phone_0s.png` and `phone_2s.png`.
5. **`audio_report/`** is the sound proof described above.
6. **`stills/`** holds 10–14 PNG frames extracted from the finished video: frame 0, the pixel grid, each of the five worlds up close, each handoff mid-opening, and the last frame beside frame 0, plus the `detail_*.png` crops.
7. **`NOTES.md`** records what you built, the law and its sources with links, the hook and loudness measurements, every critique-and-improve pass (what you found and what you changed), the live-page controls, the exact render commands and the total build time.

Inspect renders throughout the build and critique them harshly:
- Would a stranger scrolling X stop on frame 0, and is the idea clear by 5 s with the sound off? Does it keep getting better?
- Is it unmistakably 3D, with real depth, parallax and light, and never flat cards or a filter?
- Pause anywhere: is the frame packed with sharp, distinct, living detail, with nothing smeared, tiled, repeated, boxy or standing in for detail? Do people read as people, not mannequins or game characters, at full size: faces, hands, skin and clothes? Does each world dress its people differently?
- Does it look like real footage of an impossible subject, and not like a game, a toy or a CG demo?
- Is the pixel law true at every handoff and at the random checks, proved with ordinary renders, and met by each world's own design and never by tinting?
- Is every world fully 3D, alive and as richly built as the first, never a flat colour, a texture or a picture? Are the worlds different in place, scale, viewpoint and motif? Is every grid square around a handoff its own world?
- Does every handoff happen through the pixel itself, with no crossfade or blur?
- Does the last frame match frame 0?
- Is there text anywhere? Is every second vivid, with `hook/colour.json` to prove it? Is the sound pleasant, with `audio_report/` to show it?

Fix z-fighting, popping, flicker, aliasing and motion discontinuities. Verify that the same time renders the same image twice. Review the encoded video at every second and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `every-pixel.html` and `every-pixel.mp4`
- the ffprobe resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the hook results: the fewest hue bins and the lowest brightness, in the first 5 s and overall
- the pixel law in one line: the worst error at any handoff and at the random checks
- each world in one line: what it is, its colour and how it meets it, and its counts of buildings and people
- the loop check: the mean pixel difference between the last frame and frame 0, and how the soundtrack joins its own start
- how many critique-and-improve passes you made, and the biggest change in each
- the live-page controls
- a 3–5 line summary, including honestly what still falls short
