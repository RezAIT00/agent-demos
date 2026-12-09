Create a single self-contained HTML file using three.js that renders "Kaleidoscope": a 40-second vertical film that begins inside a kaleidoscope, whose jewel-coloured mandala turns out to be made of real, living miniature places, then dives into one of them and comes out of the tube in a child's hands at a fair.

**The story.**
- A full-frame mandala of jewel colours, turning: crimson, gold, emerald, turquoise and violet, in twelve-fold symmetry.
- The tube turns and the pieces tumble, and the pattern blooms into a new one. Then you notice movement inside it: waves breaking, a tram gliding, tulips swaying, lava glowing, all repeated twelve times.
- The camera moves down the tube toward the object chamber. The pieces are real places, each a few millimetres across: a sliver of coral reef, a striped tulip field with a windmill, a lava flow meeting the sea, a neon street, a waterfall gorge, a blossom-covered hill, a turquoise hot lake, a desert with a caravan.
- The camera dives into the tulip field and lands at full scale. Above it, the sky is the kaleidoscope's mirrors, reflecting the field again and again.
- It rises through that mirrored sky and out through the frosted end of the tube, into golden afternoon light. The kaleidoscope is in a child's hands at a fair, with a carousel turning behind.

Make it as mind-blowing as is physically possible: extremely detailed and extremely photorealistic. And make it honest, following "The law" below.

## No text

The owner wants no text on screen at all.
- **The film and the live page** have no captions, titles, credits, labels, numbers, counters, timestamps, logos or watermarks.
- **Nothing in the world has writing:** no signs, posters, packaging, labels, number plates or screens with words. No invented scripts either: at phone size they still read as text.
- **The live page** uses icons only: a play triangle, a thin loading ring, and unlabelled controls.
- Check every still at full size for anything that reads as text, and fix it.

## The hook: the first five seconds decide everything

This film will be posted on X, where people decide in a second whether to stop scrolling. The owner's best posts opened on their most spectacular image, in full colour, with something happening at once. The weak ones opened dark, slow, plain, or with words to read. So these are hard requirements:

- **Frame 0 is the thumbnail.** X shows it before anyone presses play, so it must be one of the three best images in the whole film.
  - The hero fills most of the frame, sharp, vivid and already in motion.
  - No fade from black, no title card, no slow establishing shot, no empty sky, and no dark or murky frame.
- **Something happens by 1.0 s,** as the film plan below describes. Never open on stillness.
- **The idea is clear by 5.0 s** to a stranger with the sound off and no words.
- **Then it gets even better.** The climax tops the hook, and there are no slow stretches: something new and beautiful arrives at least every 3 seconds.
- **Colour.** Vivid, saturated and many-hued, like a top macro or nature photograph on a bright day. Never sepia, brown-grey, washed out, murky or monochrome. Prove it:
  - For every 6th frame of the finished video, convert to HSV and count the 30° hue bins that hold at least 3% of the pixels with saturation ≥ 0.35 and value ≥ 0.25.
  - Every sampled frame in the first 5 s needs at least 5 such bins and a mean value (brightness) of at least 0.32.
  - Every sampled frame after that needs at least 3 bins and a mean value of at least 0.28.
  - Save the per-frame results as `hook/colour.json` and a plot as `hook/colour.png`, and fix every second that fails.
- **The phone test.** Save frame 0 and the frame at 2.0 s, scaled down to 432×540, as `hook/phone_0s.png` and `hook/phone_2s.png`. Look at them at that size. If they are not instantly striking and readable, redesign the opening.
- **Vertical.** The film is 4:5 (1080×1350) so it fills a phone screen in the feed. Compose every shot for it: keep the hero in the upper two-thirds, and nothing important in the bottom 12%, where X lays its controls.
- **Photosensitivity.** No full-frame white flash, and nothing large flashing more than three times per second. Every brightness change is smooth. Save a plot of mean frame luminance over the whole film as `hook/luma.png`, and check it.

## The law

1. **The mirrors are exact.** The kaleidoscope has two first-surface mirrors meeting at 30° along the tube, which makes a twelve-fold mandala (dihedral symmetry of order 12).
   - Render it by real reflection. For each pixel, trace the ray down the tube and reflect it off the mirrors until it reaches the object chamber. For flat mirrors this is equivalent to folding the direction into the fundamental wedge, so count the reflections as you fold.
   - Each reflection loses light: first-surface aluminium reflects about 90% at these angles, so a segment seen through *k* reflections is darkened by about 0.9ᵏ. Real kaleidoscopes show exactly this gentle darkening toward the outer segments; show it too.
   - Prove the symmetry in `mirrors/`: each segment must match its mirror image pixel for pixel, apart from the honest darkening.
2. **The pieces tumble by physics.** The object chamber is a short, clear cylinder at the end of the tube, with a frosted end-window letting in daylight, holding about 15–25 pieces. As the tube turns, the pieces tumble under gravity and roll against each other and the walls, as in a real kaleidoscope. Simulate it, seeded and deterministic; the patterns change because the physics moves the pieces.
3. **The pieces are real places, alive.** Each is a living miniature place a few millimetres across, cut out like a gem, with its own light and weather: the reef's water moves and its fish swim, the tulips sway in wind, the lava glows and steams where it meets the sea, the neon street's tram moves, and the waterfall falls.
   - The people and animals in them are at about 1:1,000 scale. The places are invented but true to real places of their kind.

## The pieces and their minutiae

Zooming in must always pay off. Test it by stopping a few millimetres from any piece: nothing should look empty, blurry or generic.
- **The coral reef:** branching corals, anemones, a turtle and schools of fish, with caustics.
- **The tulip field:** stripes of red, yellow, pink and purple, a windmill, a canal with boats, and cyclists on a dyke.
- **The lava flow:** glowing orange rivers, black crust, and steam where it reaches a blue sea.
- **The neon street:** wet asphalt reflecting coloured neon (shapes only, no words), a tram, umbrellas and food stalls.
- **The waterfall gorge:** mist, a rainbow, ferns and a rope bridge.
- **The blossom hill:** pink cherry trees, a small pagoda and petals blowing.
- **The hot lake:** turquoise water steaming among orange and white mineral terraces.
- **The desert:** golden dunes and a camel caravan at dusk.
- **Plain pieces too:** a few true glass beads and coloured shards, as in a real kaleidoscope, so the places are a discovery.

## The fair

- A sunny fair in the golden late afternoon: a carousel with painted horses and warm bulbs, striped tents, balloons, a candy-floss stall, bunting, and a Ferris wheel in the distance.
- **The child** is seen from behind, or in soft focus, holding up a brass-and-wood kaleidoscope. Show their hands in sharp focus only if they look completely real.
- No writing anywhere: stalls and signs use pictures only.

## The look

- **Inside the tube,** the mirrors show faint real imperfections (a few dust specks and soft edges where the mirrors meet), and the frosted end-window gives soft daylight.
- **The places** must look like real macro photographs of real places, impossibly small.

- **It must look like real footage from a real camera,** not a game, a CG demo or an illustration:
  - physically based materials everywhere, with measured or published optical values where they exist
  - a clear key light, a sky or environment generated in code for image-based light, soft shadows with contact shadows, and bounce light
  - a real lens: depth of field with real bokeh, computed from focal length, aperture and focus distance, plus subtle vignetting and chromatic aberration
  - deterministic motion blur from sub-frame accumulation, AgX or ACES tone mapping, fine film grain, and clean antialiasing (render at 1.5× or higher and downscale)
- **Never:** low-poly, flat-shaded, cel-shaded, toon, voxel or plastic looks, visible texture tiling, or identical copies. Vary every instance.

## The film, second by second

One continuous camera move with no cuts, 1080×1350 at 60 fps, exactly 40.000 s. Times are targets, ±0.5 s.

1. **The hook (0.0–3.0 s).** Frame 0: the full-frame mandala in jewel colours, already turning. By 1.0 s the tube turns, the pieces tumble and the mandala blooms into a new pattern. Movement inside it is visible at once: waves, a tram and swaying tulips, repeated twelve times.
2. **Down the tube (3.0–8.0 s).** The camera moves toward the object chamber as the segments grow. The pieces become clearly readable as places.
3. **The chamber (8.0–16.0 s).** The camera passes the mirrors and enters the chamber. The pieces are seen directly now, tumbling slowly around the lens in the frosted daylight: the reef, the lava, the neon street. The camera picks the tulip field and dives in.
4. **The tulip field (16.0–24.0 s).** Landing at full scale among the stripes of tulips, along the canal, past the windmill and the cyclists. Above, the sky is the mirrors, reflecting the field again and again.
5. **Out of the tube (24.0–32.0 s).** The camera rises into that mirrored sky, out through the chamber and the frosted window into golden daylight, and turns. The kaleidoscope is in a child's hands at the fair.
6. **The fair (32.0–40.0 s).** The camera pulls back to the carousel, the balloons and the golden light. The child lifts the kaleidoscope to their eye again, and the last frame returns into the mandala, so the film loops into frame 0.

## Sound

All synthesised in code and deterministic: seeded noise only, no samples, no speech and no text-to-speech.
- **The music:** an original waltz in 3/4, at about 132 bpm (44 bars a minute), in G major, for music box, harp, celesta, warm strings and a soft accordion. It is a carousel tune of its own, not a known melody.
- **Mirror music:** like the mandala, the melody answers itself in canon and in mirror inversion, so the music has the kaleidoscope's symmetry.
- **The places:** each adds its own soft sound in passing: waves for the reef, wind and a windmill's creak for the tulips, a low warm rumble for the lava, and a tram's gentle bell (low-passed).
- **The fair:** a soft, distant murmur of people with no words, the carousel's organ joining the waltz.

## The sound must be pleasant

People will hear this on phones and earbuds, often loud. Nobody can listen during the build, so design for a pleasant sound on purpose, and prove it with measurements.

- **Musical and warm.** Use consonant harmony, gentle voice leading and a melody worth humming. Every effect sits in the music's key or is unpitched.
  - No dissonant clusters, detuned beating, sirens, alarms, horror drones or "sci-fi" bleeps.
- **Soft edges.**
  - Every sound has an attack and a release of at least a few milliseconds, so nothing clicks unintentionally.
  - Long sounds fade in and out, and transients are rounded.
  - Bright oscillators are low-passed. No raw square or sawtooth waves.
- **Nothing piercing.**
  - No steady tone above 2 kHz that lasts longer than half a second.
  - No resonant peaks in the harsh 2–5 kHz band, and no hiss bed. Water, wind and air noises are low-passed and quiet.
  - The top end stays airy and quiet.
- **A balanced low end.**
  - The bass supports the mix and never booms.
  - Keep sub energy below 60 Hz for the big moments, and high-pass everything else.
  - An earlier build in this series was criticised for a bass-heavy mix and steady high tones. Do not repeat either.
- **Space.**
  - A gentle stereo field and tasteful reverb.
  - Nothing hard-panned for long, and the mix must work in mono.
- **Dynamics.**
  - Quiet moments are quiet and big moments are full.
  - No jump of more than about 8 dB in short-term loudness, except a designed hit.
- **Mastering.** −14 LUFS integrated (±1), true peak at or below −1 dBTP, no clipping and no DC offset.
- **Prove it.** Save the following in `audio_report/` and summarise them in NOTES.md:
  - A spectrogram PNG of the whole soundtrack. Inspect it for horizontal lines (steady tones), bright bands at 2–5 kHz, energy above 12 kHz and unintended clicks, and fix every one you find.
  - Measurements from ffmpeg's `ebur128=peak=true` and `astats`.
  - A short-term loudness plot.
  - The level in each octave band (63 Hz to 16 kHz), checked against a gentle, pink-noise-like slope.

## The live page

- **Opening.** Opened normally, the page shows one soft play icon and no words. A click plays the film in real time with sound, in a 4:5 frame centred in the window.
- **Explore mode.** When the film ends, or on `E`, it switches to explore mode:
  - Drag to turn the tube: the pieces tumble and the mandala changes.
  - Use the wheel to look further into the object chamber, and click a piece to dive into it.
  - `M` cycles the mirror arrangements: two mirrors at 30°, 45° and 60°, and three mirrors in an equilateral triangle.
  - `T` replays the film and Space pauses.
- **Performance.**
  - At least 40 fps at 1080×1350 on this PC's GPU (an RTX 3090); name the GPU in NOTES.md. Scale explore mode's resolution dynamically if needed.
  - The page is ready within 20 seconds, with a thin loading ring as its only indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

1. **`kaleidoscope.html`** is the single self-contained file.
   - **Dependencies.** The only external one is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map.
     - Measured data tables may be embedded.
     - Every model, texture and sound is generated in code, with no downloaded models, images, HDRIs, fonts or audio.
   - Opened normally, the page is the live experience described above.
   - **With `?render=1`** it shows no UI and exposes three things:
     - `window.ready`, a promise that resolves when everything is built.
     - `window.renderAt(t)`, with time in seconds from 0 to 40. It poses the whole film and the camera at time `t` and renders exactly one frame, independent of the wall clock or previously rendered frames. The same `t` must give the same image.
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo (Float32 arrays or a WAV ArrayBuffer). It is rendered offline and deterministically.
2. **`kaleidoscope.mp4`** is rendered from that same file.
   - **Format:** 1080×1350 (4:5 vertical), 60 fps, exactly 40.000 s (2400 frames).
   - **Video:** H.264 High, yuv420p, BT.709, CRF 16 or lower, `-movflags +faststart`.
   - **Audio:** AAC-LC, 48 kHz stereo, 320 kb/s, taken from `renderAudio()` and exactly as long as the video.
   - **Capture:**
     - Capture frames at `t = frame / 60` by driving the machine's Edge with locally installed `playwright-core`. Call `renderAt` for each frame and pipe the frames into ffmpeg.
     - Never screen-record in real time.
     - Make the capture resumable in chunks.
   - Verify that WebGL runs on the real GPU with `WEBGL_debug_renderer_info`.
   - Render at 1.5× resolution (1620×2025) or higher and downscale for crisp edges.
   - Verify the output with `ffprobe`.
3. **`mirrors/`** holds:
   - `mirrors.md`: the mirror geometry, the folding method, the reflection counts and the per-bounce reflectance used
   - `symmetry.png` and a pixel-difference check showing that every segment of the mandala matches its mirror image, darkened only by the extra reflections
   - the tumbling simulation's notes and parameters
4. **`hook/`** holds `colour.json`, `colour.png`, `luma.png`, `phone_0s.png` and `phone_2s.png`, as described in "The hook".
5. **`audio_report/`** is the sound proof described above.
6. **`stills/`** holds 10–14 PNG frames extracted from the finished video, including:
   - frame 0, the mandala as the pieces tumble, and the moment the pieces read as real places
   - inside the object chamber with the pieces tumbling, the dive into the tulip piece
   - the tulip fields at full scale with the mirrored sky, coming out of the tube, the kaleidoscope in the child's hands
   - the fair at golden hour, and the final frame
7. **`NOTES.md`** records:
   - what you built, the law and its sources, with links
   - the hook measurements
   - the live-page controls, the exact render commands and the total build time

Inspect renders throughout the build and critique them harshly. Check each of these:
- Would a stranger scrolling X with the sound off stop on frame 0? Is the idea clear by 5 s, and does it keep getting better?
- Is every second vivid and many-coloured, with `hook/colour.json` to prove it?
- Does it look like real footage of an impossible subject, and not like a game or a CG demo?
- Is there any text anywhere, even a stray number? Check every still at full size.
- Is the symmetry exact, with deeper reflections honestly darker?
- Do the pieces look like real living places, with moving water, people and wind, and not like textures?
- Does the reveal read: are we clearly inside a child's kaleidoscope at a fair?
- Wherever the camera stops, is there something worth seeing?
- Is the music beautiful, and is the sound clean and pleasant, with the `audio_report/` to show it?

Fix z-fighting, popping, flickering, clipping, aliasing and motion discontinuities. Verify that rendering the same time twice gives the same image. Review the encoded video frame by frame every second, and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `kaleidoscope.html` and `kaleidoscope.mp4`
- the `ffprobe` resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the hook results: the fewest hue bins and the lowest brightness, in the first 5 s and overall
- the mirror arrangement, the reflectance per bounce, and the symmetry check result
- the live-page controls
- a 3–5 line summary
