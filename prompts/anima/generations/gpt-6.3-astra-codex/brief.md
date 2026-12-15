Create a single self-contained HTML file using three.js that renders "Anima": a 40-second vertical film about a town that lives inside a cello while it is played. Inside every cello, a slim spruce pillar called the sound post stands between the top and the back, and in Italian it is called the anima, the soul. Here, the cello's hollow body is a cathedral 750 m long and 120 m high. Its spruce ceiling glows amber with stage light, two f-holes blaze in it like skylights, and the sound post rises through the middle like a column, with a town of terraces, lanterns and walkways around it. Above the skylights, four strings as thick as tree trunks blur into shimmering lenses of light with every note.

**The story.**
- **Frame 0.** From a lantern-lit terrace inside the cello, looking up: an f-hole skylight blazing with gold and magenta stage light, the C string's vibrating blur spanning across it like a shimmering bridge, shafts of light pouring down through trembling dust onto the town, and the sound post soaring to the amber ceiling.
- **The breath.** On the low notes, the air in the body breathes in and out of the f-holes, and the dust dances in the shafts.
- **The town.** Terraces climbing the flamed maple of the back, walkways along the linings, a market at the foot of the soul and lantern bridges between the corner blocks.
- **The melody.** A slow, singing melody: the strings above change, the light changes colour with the stage lights, and the ceiling trembles.
- **The reveal.** Rising out through an f-hole, past the bridge and the bow, to a cellist on a dark stage in coloured light.
- **The return.** The camera dives back in through the f-hole and lands on frame 0. The film loops.

## What this must be

This film will be posted on X by its owner, to an audience that has seen the best AI demos there are. It must make a stranger stop scrolling, watch it three times and ask how it was made. Make it as mind-blowing as is physically possible: fully 3D, extremely detailed, extremely photoreal, and made with obvious, loving craft. It must sound as beautiful as it looks, because the instrument is the subject. And make it honest, following "The law" below.

- **Fully 3D, always.** Build a real three.js scene in real 3D space: true geometry with depth and volume, real perspective and parallax as the camera moves through it, physically based lighting with real shadows, and a camera that flies through the world rather than past a picture of it. Never a 2D canvas, flat layered cut-outs, billboard sprites standing in for objects, painted backdrops, or a post-process filter pretending to be depth.
- **Not cheap.** Earlier builds in this series were rejected because they looked like "stylized procedural 3D", a toy, a game or a CG demo: plain boxes for buildings, doll-like people with smooth faces and repeated gestures, plastic-looking materials, flat untextured ground, visibly repeated copies, tilt-shift blur that turned full-size worlds into models, and murky or washed-out colour. Every one of those is a failure here. The bar: any frame, paused at full size, could pass for a still from a feature film or the finest macro photography, and at phone size it is instantly striking.
- **Refine relentlessly.** There is no time limit, and speed earns nothing. The last ten builds in this series each stopped after one to two hours with every check passing, and every one still looked like CG. The checks are the floor, not the goal.
  - Block out the whole film early as a fast low-resolution preview, then raise every shot to full quality.
  - After the first complete render, do at least six full critique-and-improve passes over the whole film. In each pass, look at frames from every second at full size and at phone size, write down the three weakest shots and the three things that most give it away as CG, fix them in the scene itself, and render again. Low-resolution previews are fine between passes.
  - Judge against reality. Before the first pass, write down in NOTES.md what a real macro photograph of the instrument looks like: its materials, highlights, reflections, imperfections, dust and wear. In every pass, compare frame 0 and the closest shots against that description.
  - Keep going after the sixth pass for as long as you can still find a way to make it look or sound better. If you would describe your result as "stylized", "game-like" or "toy-like", it is not finished.

## No text

No captions, titles, labels, numbers, logos or watermarks in the film or on the live page, and no writing in the world: no signs, banners, posters, packaging, sheet music, book spines or screens with words, and no invented scripts, which still read as text at phone size. The live page uses icons only. Check every still at full size for anything that reads as text, and fix it.

## The hook: the first five seconds decide everything

The owner's best posts opened on their most spectacular image, in full colour, with something happening at once. The weak ones opened dark, slow, plain, or with words to read. So these are hard requirements:
- **Frame 0 is the thumbnail.** X shows it before anyone presses play, so it must be one of the three best images in the film: the hero fills most of the frame, sharp, vivid and already moving, and the instrument is recognisable, so a stranger can tell what object this world lives on from frame 0 alone. No fade from black, title card, slow establishing shot, empty sky or murky frame.
- **Something happens by 1.0 s,** and **the idea is clear by 5.0 s** to a stranger with the sound off, as the film plan below describes.
- **Then it keeps getting better:** something new and beautiful at least every 3 seconds, and the climax tops the opening.
- **Colour.** Vivid and many-hued at every second. Prove it:
  - For every 6th frame of the finished video, convert to HSV and count the 30° hue bins that hold at least 3% of the pixels with saturation ≥ 0.35 and value ≥ 0.25.
  - Every sampled frame in the first 5 s needs at least 4 such bins and a mean value of at least 0.30.
  - Every later frame needs at least 3 bins and a mean value of at least 0.25.
  - Save the results as `hook/colour.json` and a plot as `hook/colour.png`, and fix every second that fails in the scene's own design, never by tinting, grading toward the metric or false colour. A failing second is a bug: never leave one unfixed or explain it away.
- **The phone test.** Save frame 0 and the 2.0 s frame at 432×540 as `hook/phone_0s.png` and `hook/phone_2s.png`. If they are not instantly striking at that size, redesign the opening.
- **Vertical.** 1080×1350 (4:5). Keep the hero in the upper two-thirds and nothing important in the bottom 12%, where X lays its controls.
- **Photosensitivity.** No full-frame white flash, nothing large flashing more than three times per second, and every brightness change smooth. Save a plot of mean frame luminance as `hook/luma.png` and check it.

## Extremely detailed, and shown

The world is the reason to watch. Build it for real, and put the camera among it.
- **Detail at every distance.** From the widest view down to a single window: every building is real modelled geometry with roofs, windows, doors, balconies and trim; every street has life and clutter; up close, every material shows texture, wear and age.
- **Living.** People are articulated figures with real proportions, varied clothing and hair, walking, working, carrying, talking and reacting to the music. Boats, carts, birds, smoke, lanterns, flags and laundry move.
- **People as a documentary sees them.** In every earlier build the people were the first thing that gave the film away as CG: smooth doll faces, plastic skin and stiff, repeated gestures. Show them the way street and aerial documentaries do: at a middle distance, in motion, in groups, often backlit or half in shadow, busy with real work, with cloth that moves and hair that catches the light. Never hold the camera on a face, and never let one face fill more than about 5% of the frame's height. When people do come close, they need real skin (subsurface scattering, varied tone), real cloth with folds and weight, and gestures that differ from person to person.
- **Variety, not copies.** Buildings, people and props are generated procedurally from seeds with real variation in shape, size, colour and age, so no two are visibly identical. No visible tiling anywhere. Use GPU instancing and levels of detail; only what the camera sees needs full detail.
- **No stand-ins.** No noise, speckle, coloured blocks or textures standing in for buildings, people or crowds. If a crop at full size shows mush where a thing should be, build the thing.
- **Sharp.** The subject of every shot is in crisp focus, and motion blur stays light enough that detail still reads, except on the vibrating parts of the instrument, which blur as a real camera would see them.
- **Shown.** At least 15 seconds of the film are close among the life, where individual people read as people, with clothes, gestures and what they are doing.
- **Proof.** Save at least four full-resolution crops from the closest passes, where individual people and their work are clearly visible, as `stills/detail_*.png`, and count the buildings and people in `cello/town.md`.

## The law

1. **A real cello.** Model a real full-size cello with cited dimensions:
   - a body about 755 mm long, with upper and lower bouts about 340 and 440 mm wide and ribs about 120 mm high
   - a spruce top and a flamed maple back, each about 4–5 mm thick, arched as real plates are
   - f-holes about 105 mm long, a bass bar about 600 mm long under the top, and a sound post about 11 mm thick standing just behind the treble foot of the bridge
   - the corner blocks, end blocks, linings and centre-seam cleats of a real instrument
   Inside, the wood is bare and shows the maker's tool marks; outside, it is varnished. Record it in `cello/anatomy.md`.
2. **Real strings.** Four strings, tuned C2, G2, D3 and A3, on a 690 mm vibrating length, with cited tensions and diameters. Every pitch follows Mersenne's law, f = (1/2L)√(T/μ), with the length set by where the cellist's finger stops the string. Record every note's stopped length in `score.json` and the strings in `cello/strings.md`.
3. **Helmholtz motion.** A bowed string moves in Helmholtz motion: a sharp corner travels round a lens-shaped envelope once per period, while the string alternately sticks to the bow and slips (cite Helmholtz and a modern review, such as Woodhouse's). At the frame rate the string shows as that bright, lens-shaped envelope, its width set by the bow's speed and position (cite how), changing as the playing changes.
4. **The body.** The bridge rocks, the sound post carries its motion into the back, the plates vibrate in their measured modes, and the air in the body breathes in and out of the f-holes at the cello's Helmholtz air resonance, A0, near 100 Hz (cite your value). Dust in the light shafts shows that breathing as real dust would, as fine blurred streaks, strongest on notes near A0.
5. **The scale.** The world is built at 1:1,000.
   - The body is a hall 755 m long and about 120 m high.
   - The f-holes are skylights about 105 m long and 8 m wide, in a ceiling 4–5 m thick.
   - The sound post is a pillar 11 m thick, and the bass bar is a 600 m beam along the ceiling.
   - The strings are cables 1–2 m thick spanning 690 m, about 80 m above the skylights.
   - The bow's hair is a ribbon about 11 m wide.
   - A person 1.7 m tall is 1.7 mm.
   - Everything is true to that scale.
6. **Gravity.** The cello stands on its endpin and leans back toward the player at a real angle. So inside, down points toward the lower end block and the back, and the town is built on the lower bout and terraced up the back.
7. **Real light.** Light enters the body only as it really would: through the f-holes, and as the faint glow that real spruce of this thickness lets through (cite a measurement, or state your assumption). Outside is a real concert stage rig whose colours change slowly through the piece.
8. **The one impossible thing.** The people, at this size, and their town inside the cello, which never changes its sound. Everything else is real.

Never present a prescribed or assumed value as simulated or measured. Wherever you use a formula, a table or a keyframe instead of a simulation, say so plainly in NOTES.md.

## The music

The world is the instrument, and the film is its performance.
- **Every note is seen.** Each note the instrument plays is caused by an event in the scene: the bow drawing that string while the cellist's finger stops it at the right length. One function of time drives the event, everything it visibly causes and the sound, so they can never drift apart, and every note starts on the frame of its event. When the camera cannot see the event, it still happens in the scene at that moment.
- **Original.** Compose an original piece. It must not be, quote or closely resemble any existing song, hymn, carol, classical piece, folk tune, film theme or famous melody. A stranger should be able to hum it after one listen. State its key, tempo and form in NOTES.md.
- **Real time.** The music is heard exactly as it is performed, so the film's clock runs at real time throughout: the scale is in space only, never in time. Anything that moves faster than a frame, such as a ringing string, glass or plate, is shown as a real camera with a 1/120 s shutter would record it, as a blurred envelope or a standing pattern, and is never slowed down to be visible.
- **It loops.** The last bar leads back into the first, so the soundtrack and the picture loop together without a seam.
- **Prove it.** Export `score.json`, listing every note's time, pitch, frequency and loudness, the part of the instrument that plays it and the event that causes it. Detect the onsets in the finished soundtrack, plot them against the score's events as `score_vs_events.png`, and make every onset land within one frame of its event.

## The world

- **The hall.** Overhead, bare spruce with straight grain glowing amber, the bass bar's long beam and the maker's cleats along the centre joint. The ribs are 120 m walls of flamed maple, and the back is a sweeping hillside of tiger-striped maple. The corner blocks are cliffs, the linings are ledges, and a bead of old glue squeeze-out hangs like a frozen amber waterfall. The sound post stands in the middle: the soul.
- **The town.** Terraces and stairways up the back, lantern-lit houses of thin timber and paper, walkways along the linings, rope bridges between the corner blocks, and a market around the foot of the sound post, which the people treat as a temple.
- **The people** live with the music. They tie down their lanterns before the low notes, gather at the foot of the soul to listen, climb the linings to watch the strings through the skylights, and sweep up the dust that falls.
- **The skylights.** Through the f-holes: the four strings, the feet of the bridge, the bow's hair ribbon sliding across a string, and the stage lights beyond.

## The look

- **Real architectural photography of the inside of a real cello, inhabited, and real concert photography outside it.**
- Wherever the film shows a world smaller than ours, shoot it at the scale of its people, like aerial and street cinematography of a full-size place: depth of field computed for that citizen-scale camera, so the world reads as full size. Never tilt-shift blur, toy-like saturation or shallow focus that turns it into a model. Only when the camera reaches human scale does the lens become a real macro lens, with depth of field from its true focal length, aperture and focus distance.
- **Physically based throughout:** measured or published optical values where they exist, a clear key light, image-based light from an environment generated in code, soft shadows with contact shadows, ambient occlusion, bounce light and atmosphere.
- **The musician.** Film the human player at the reveal the way a cinematographer films a musician: shallow depth of field, partly out of frame, lit from the side or behind. Skin needs subsurface scattering, pores, creases, fine hairs and nails with real structure; a smooth, evenly coloured CG hand filling the frame is a failure. Wherever a fingertip or hand appears at the world's scale, it is a landscape: ridges, pores, creases and a film of moisture, at their true size.
- Deterministic motion blur from sub-frame accumulation, AgX or ACES tone mapping, fine film grain, and clean antialiasing (render at 1.5× or higher and downscale).
- **Never:** low-poly, flat-shaded, toon, voxel or plastic looks, visible tiling, identical copies, or blurry stand-ins for detail.

## The film, second by second

One continuous camera move with no cuts, fades or dissolves, 1080×1350 at 60 fps, exactly 40.000 s. Times are targets, ±0.5 s.
1. **The soul (0.0–5.0 s).** Frame 0 as above. By 1.0 s a low note begins: the string above blurs wider, the dust in the shafts dances, and the lanterns sway. The camera rises past the terraces toward the sound post.
2. **The town (5.0–13.0 s).** The camera spirals around the sound post past the market, along a lining walkway and over a corner block, with people at work, as the stage light shifts from gold to magenta.
3. **The skylight (13.0–21.0 s).** As the melody climbs, the camera rises toward an f-hole. Through the slot: the strings, and the bow's hair sliding across one of them inside its shimmering envelope, the stopping finger far off along the string.
4. **The breath (21.0–28.0 s).** The deepest notes. The air pumps through the f-holes, the dust streams, and the ceiling trembles. The camera glides along the bass bar to the far end of the hall and turns back.
5. **The reveal (28.0–35.0 s).** Out through the f-hole, past the bridge and the strings with the bow crossing them, pulling back to the cellist on a dark stage in coloured light, with the dark seats of the hall beyond.
6. **The return (35.0–40.0 s).** The camera dives back in through the f-hole and lands exactly on the composition of frame 0. The last frame matches frame 0.

## Sound

All synthesized in code, deterministic and seeded: no samples, no speech and no text-to-speech.
- **The cello.** Synthesize it physically: a bowed-string model with Helmholtz motion (for example a digital waveguide string driven by a friction bow, after McIntyre, Schumacher and Woodhouse; cite what you use), passed through a body response built from the cello's measured modes, with natural vibrato, smooth bow changes and soft bow noise. It must sound like a fine cello played well, warm and singing, never buzzy, nasal or synthetic.
- **The music.** An original, slow, singing piece for solo cello in a major key at about 66 bpm, with a few double stops for harmony.
- **Perspective.** Inside the body the cello is a vast, warm, enveloping sound that breathes with the air resonance. As the camera leaves through the f-hole, it becomes a cello on a concert stage in the hall's reverb. Pitch and timing never change, only the perspective. The cello reaches down to 65 Hz, so keep the body's boom controlled.
- At the end the soundtrack returns to its first bar so it loops seamlessly.

## The sound must be pleasant

Nobody can listen during the build, so design for a pleasant sound on purpose, and measure it.
- **Musical and warm:** consonant harmony and a melody worth humming; every effect sits in the music's key or is unpitched. No dissonant clusters, detuned beating, sirens, alarms, horror drones or sci-fi bleeps.
- **Soft edges:** attacks and releases of at least a few milliseconds, long sounds that fade in and out, and no raw square or sawtooth waves.
- **Nothing piercing:** no steady tone above 2 kHz lasting longer than half a second, no resonant peaks in the 2–5 kHz band, and no hiss bed.
- **A balanced low end:** the bass supports and never booms; sub energy below 60 Hz only for the biggest moments; high-pass everything else. An earlier build in this series was criticised for a bass-heavy mix and steady high tones. Do not repeat either.
- **Space:** a gentle stereo field and tasteful reverb that work in mono, and no jump of more than about 8 dB in short-term loudness except a designed hit.
- **It sounds like the real instrument,** played by a fine musician: if a musician would hear it as synthetic, it is not finished. Listen-test it the only way you can: inspect its spectrum and envelopes against published measurements of the real instrument, and fix what differs.
- **Mastering:** −14 LUFS integrated (±1), true peak at or below −1 dBTP, no clipping and no DC offset. Measure with ffmpeg's `ebur128=peak=true` and `astats`.
- **Prove it** in `audio_report/`: a spectrogram PNG of the whole soundtrack (inspect it for steady tones, bright 2–5 kHz bands, energy above 12 kHz and clicks, and fix each one), the ebur128 and astats output, and a short-term loudness plot.

## The live page

- **Opening.** Opened normally, the page shows one soft play icon and no words. A click plays the film in real time with sound, in a 4:5 frame centred in the window.
- **Explore mode** (when the film ends, or on `E`): drag to orbit and use the wheel to zoom continuously from the widest view down to the smallest life in it; holding Shift and dragging across a string seen through an f-hole bows it, `Up` and `Down` slide the stopping finger along that string so its pitch changes by Mersenne's law, and clicking a terrace follows its people; `T` replays the film and Space pauses.
- **Performance:** at least 40 fps at 1080×1350 on this PC's GPU, an NVIDIA GeForce RTX 4070 Ti (name it in NOTES.md), scaling explore mode's resolution if needed, and ready within 20 seconds with a thin loading ring as the only indicator. Compile every shader before the loading ring hides, so playback never stalls.

## Delivery

Work only inside `C:\Users\sukhl\demos\anima\2026-12-14-astra-6.3-xhigh` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, art, sound, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it, even to fetch a web page. Use your own tools.

**This PC is shared.** Four other builds run on it at the same time, on one RTX 4070 Ti, and the PC has crashed before when renders overlapped. Heavy work takes turns through one machine-wide queue:
- Wrap every command that opens a browser with WebGL (screenshots, test renders, live-page checks, the final capture) and every ffmpeg video encode:
  `node C:/Users/sukhl/agent-skills/skills/gpu-turns/turn.mjs --name anima -- <command>`
- Don't wrap light work: editing code, a plain local HTTP server, `ffprobe`, extracting frames from an existing video, audio-only work, or muxes that copy the video stream.
- Keep each turn under about 15 minutes: render the final video in resumable chunks of a few hundred frames, one wrapped command per chunk. Each wrapped command launches its own browser and closes it before it exits. Cap ffmpeg at `-threads 8`.
- Waiting is normal. Give wrapped commands timeouts long enough to include the wait, and never kill a waiting wrapper to retry, because it loses its place. Never kill processes you did not start.
- Disk space is limited. Delete chunk files, frame dumps and test renders once they have served their purpose, and keep the finished folder under about 1 GB.

1. **`anima.html`** is the single self-contained file.
   - The only external dependency is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map. Measured data tables may be embedded. Every model, texture and sound is generated in code: no downloaded models, images, HDRIs, fonts or audio.
   - Opened normally, it is the live page described above.
   - **With `?render=1`** it shows no UI and exposes:
     - `window.ready`, a promise that resolves when everything is built
     - `window.renderAt(t)`, with t in seconds from 0 to 40, which poses the whole film and camera at time t and renders exactly one frame, independent of the wall clock and of previously rendered frames, so the same t always gives the same image
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo (Float32 arrays or a WAV ArrayBuffer), rendered offline and deterministically
2. **`anima.mp4`** is rendered from that same file.
   - **Format:** 1080×1350, 60 fps, exactly 40.000 s (2400 frames).
   - **Video:** H.264 High, yuv420p, BT.709 (tagged in the stream), CRF 16 or lower, `-movflags +faststart`.
   - **Audio:** AAC-LC, 48 kHz stereo, 320 kb/s, from `renderAudio()`, exactly as long as the video.
   - **Capture** frames at `t = frame / 60` with locally installed `playwright-core` driving the machine's Edge or Chrome, calling `renderAt` for each frame and piping the frames into ffmpeg, resumable in chunks. Never screen-record in real time.
   - Check that WebGL runs on the RTX 4070 Ti (`WEBGL_debug_renderer_info` must not report SwiftShader or an integrated GPU). Render at 1.5× (1620×2025) or higher and downscale. Verify with ffprobe.
3. **`cello/`** holds:
   - `anatomy.md`: every dimension, wood and part, with sources
   - `strings.md`: each string's tension, diameter, mass per unit length and open frequency, and the stopped lengths used
   - `body.md`: A0 and the body modes used, with sources
   - `light.md`: the stage cues and the light through the wood
   - `town.md`: counts of buildings and people
4. **`score.json`** and **`score_vs_events.png`**, as described in "The music".
5. **`hook/`** holds `colour.json`, `colour.png`, `luma.png`, `phone_0s.png` and `phone_2s.png`.
6. **`audio_report/`** is the sound proof described above.
7. **`stills/`** holds 10–14 PNG frames extracted from the finished video: frame 0, the dust in the shafts, the market at the foot of the soul, the lining walkway, the f-hole with the bow and the string's envelope, the breath on the deepest note, the bass bar, the reveal, and the last frame beside frame 0, plus the `detail_*.png` crops.
8. **`NOTES.md`** records what you built, the law and its sources with links, the composition, the hook and loudness measurements, every critique-and-improve pass (what you found and what you changed), the live-page controls, the exact render commands and the total build time.

Inspect renders throughout the build and critique them harshly:
- Would a stranger scrolling X stop on frame 0, recognise the instrument, and understand the idea by 5 s with the sound off? Does it keep getting better?
- Is it unmistakably 3D, with real depth, parallax and light, and never flat cards or a filter?
- Pause anywhere: is the frame packed with sharp, distinct, living detail, with nothing smeared, tiled, repeated, boxy or standing in for detail? Do people read as real people, never dolls?
- Does it look like real footage of an impossible subject, and not like a game, a toy or a CG demo?
- Does it sound like a real instrument played beautifully, and does every note you hear have its event on screen or in the scene?
- Does the inside look like the real inside of a cello, bare spruce and maple with real grain and figure, glue lines, tool marks, the bass bar, linings and blocks, never a generic wood texture?
- Are the strings' envelopes the right shape and width for the bowing, and does the dust breathe at the f-holes on the low notes?
- Does the cello sound like a real fine cello?
- Does the last frame match frame 0?
- Is there text anywhere? Is every second vivid, with `hook/colour.json` to prove it? Is the sound pleasant, with `audio_report/` to show it?

Fix z-fighting, popping, flicker, aliasing and motion discontinuities. Verify that the same time renders the same image twice. Review the encoded video at every second and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `anima.html` and `anima.mp4`
- the ffprobe resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the hook results: the fewest hue bins and the lowest brightness, in the first 5 s and overall
- the cello in one line: the string tensions, the range played and the A0 frequency used
- the counts of buildings and people
- the score check: the number of notes, the key and tempo, and the largest offset between a heard onset and its event, in frames
- the loop check: the mean pixel difference between the last frame and frame 0, and how the soundtrack joins its own start
- how many critique-and-improve passes you made, and the biggest change in each
- the live-page controls
- a 3–5 line summary, including honestly what still falls short
