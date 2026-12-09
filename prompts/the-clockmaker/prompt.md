Create a single self-contained HTML file using three.js that renders "The Clockmaker": a 40-second vertical film that pulls out from the escapement of a watch through a chain of ever-larger machines driven by its ticking, a clock tower, a clockwork city, a clockwork planet and a brass orrery of the solar system, until the orrery turns out to be the watch's own balance wheel.

**The story.**
- **Frame 0.** A macro of a fine watch movement: the balance wheel swings, the pallet fork snaps, the escape wheel ticks eight times a second, with ruby jewels, blued screws and gold wheels gleaming.
- **Bigger.** The camera follows the gear train out of the watch. Its slowest wheel drives the movement of a glass-walled clock tower, its pendulum swinging high above a town.
- **Bigger.** The tower's slowest wheel drives a clockwork city: rings of streets turning past each other, bridges swinging, canal locks filling, trams pulled by gears.
- **Bigger.** The city sits on a clockwork planet, its oceans of blue enamel, its continents on gear rings, turning once a day on ruby bearings at its poles.
- **Bigger.** The planet is one of the gemstone worlds of a brass orrery, every planet orbiting the Sun at its real period.
- **The twist.** The camera pulls back from the orrery and it is rocking, back and forth, four times a second. It is the balance wheel of the watch. The last frame matches frame 0.

Make it as mind-blowing as is physically possible: extremely detailed and extremely photorealistic, like the finest macro photography of haute horlogerie and of real machinery. Every tier must be bigger and more detailed than the last. And make it honest, following "The law" below.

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
  - Every sampled frame in the first 5 s needs at least 4 such bins and a mean value (brightness) of at least 0.30.
  - Every sampled frame after that needs at least 3 bins and a mean value of at least 0.13.
  - Save the per-frame results as `hook/colour.json` and a plot as `hook/colour.png`, and fix every second that fails.
- **The phone test.** Save frame 0 and the frame at 2.0 s, scaled down to 432×540, as `hook/phone_0s.png` and `hook/phone_2s.png`. Look at them at that size. If they are not instantly striking and readable, redesign the opening.
- **Vertical.** The film is 4:5 (1080×1350) so it fills a phone screen in the feed. Compose every shot for it: keep the hero in the upper two-thirds, and nothing important in the bottom 12%, where X lays its controls.
- **Photosensitivity.** No full-frame white flash, and nothing large flashing more than three times per second. Every brightness change is smooth. Save a plot of mean frame luminance over the whole film as `hook/luma.png`, and check it.

## The law

1. **A real watch.** The movement is a real Swiss lever escapement at 28,800 vibrations per hour.
   - The balance wheel, about 10 mm across, swings at 4 Hz with an amplitude of about 280°, its Breguet hairspring breathing in and out.
   - The pallet fork's ruby pallet stones lock and release the 20-tooth escape wheel, which advances in a jerk eight times a second.
   - The train runs from the escape wheel through the fourth wheel (once a minute), the third wheel and the centre wheel (once an hour) to the barrel with its mainspring.
2. **One unbroken gear train.** Each tier's slowest wheel meshes with a wheel of the next, bigger machine, so a single chain of real gears runs from the balance wheel to the orrery.
   - Every gear has a real tooth profile (cycloidal for the watch and the clocks, involute for the heavy machinery) and real tooth counts.
   - Every wheel turns at exactly the speed its ratio demands. The ratios multiply from 4 Hz down to one turn of the clockwork planet per day, and the orrery's planets orbit at their real periods: Earth once a year, Jupiter once in 11.86 years, and so on.
   - Choose tooth counts as real orrery-makers do, and record each orbital ratio's error in `horology/train.md`.
3. **Each tier has its own real regulator.**
   - The clock tower has a 4 m pendulum with a 2 s beat and a gravity escapement.
   - The city's master clock has a pendulum about 100 m long, swinging with a 20 s period (T = 2π√(L/g)).
   - The rest of the train follows from these.
4. **Time that always reads.** Bigger tiers turn more slowly, so time runs faster as the camera pulls out, so that motion is always visible.
   - Real time for the watch and the tower, then faster for the city (gears turning, shadows moving), faster still for the planet (one turn about every 20–30 s of film), and fastest for the orrery (Earth's year in a few seconds).
   - **No flicker:** nothing large flashes or strobes, and a day never takes less than 15 s of film.
   - **The twist returns to real time:** the planets of the orrery stop, and the whole orrery swings back and forth at 4 Hz, as a balance wheel does.
   - Record the factor at every second in `horology/time.md`.
5. **Real light and real lenses.** The watch is shot like real macro photography, with a shallow depth of field that is real at that scale. The bigger machines are filmed with depth of field computed from their true size, so they never look like models.
6. **One continuous camera move.** There are no cuts, cross-dissolves or fades. The camera travels along the gear train from tier to tier, and each handover happens where a gear, a polished surface or glare fills the frame, so no switch is ever visible.
7. **The loop.** At frame 0, a close look at the balance wheel shows a tiny solar system held between its spokes. The film ends exactly on frame 0, and the music joins its own start, so it loops seamlessly on X.

## The machines

- **The watch:** rhodium-plated bridges with Côtes de Genève stripes, perlage on the main plate, mirror-polished bevelled edges, gold chatons and train wheels, ruby jewels with oil sinks, heat-blued screws with their real thin-film blue (about 290 °C), the balance with its timing screws, and the mainspring visible through the barrel.
- **The clock tower:** a slender, original campanile of copper, glass and stone, with an exposed skeleton movement behind glass, a huge gravity escapement, the pendulum swinging in the light, bells in the open belfry, and a dial with batons only, never numerals. It must not resemble a famous clock tower.
- **The clockwork city:** concentric rings of streets on bearings turning at different rates, bridges that swing open on schedule, canal locks filling and emptying, trams pulled along by cables and gears, waterwheels, and buildings of brass, copper and enamel tile with verdigris roofs. Tiny people live in it.
- **The clockwork planet:** continents of gold and copper plates riding on gear rings, oceans of blue guilloché enamel, meridian rings, weather of steam clouds, and great rubies as the bearings at its poles.
- **The orrery:** brass armillary rings and arms, with planets of real gemstones: hematite for Mercury, pearl for Venus, lapis lazuli and malachite for Earth with a moonstone Moon, carnelian for Mars, banded agate for Jupiter, smoky quartz with gold rings for Saturn, aquamarine for Uranus and sapphire for Neptune. The Sun is a glowing citrine.

## The minutiae

Zooming in must always pay off, and each tier is more detailed than the last.
- **The watch, the most beautiful movement ever rendered:** tool marks in the finishing, tiny dust specks on the polish, the oil meniscus in each jewel, the hairspring's coils catching light, the escape wheel's club teeth, the impulse jewel kicking the pallet fork, and the mainspring's coils.
- **The tower:** pinions, cams and levers, a bell-hammer lifting, pigeons, weather vanes and copper turning green.
- **The city:** every street turning, every bridge's gear rack, the locks' gates, the trams, the windows glowing as dusk falls in time-lapse, and people crossing between rings.
- **The planet:** the joints between continent plates, gear teeth along the coastlines, the guilloché patterns of the oceans, and the ruby bearings glowing in the sun.
- **The orrery:** each gemstone's real inclusions and banding, the finely turned, unmarked rings, the moons turning on their own arms, and the hairspring visible beneath it all as the camera pulls back.

## The look

- **Macro photography of haute horlogerie** for the watch: dark velvet surroundings with crisp highlights, coloured jewels and blue steel, and a shallow, creamy depth of field.
- **The bigger machines** in warm sunlight under a deep blue sky, then the orrery against a softly lit deep blue space.
- **Colour at every second:** red rubies, cobalt-blue screws, gold, verdigris turquoise, blue enamel, and the gemstone planets.
- **Performance:** detail this dense needs instancing and procedural detail generated on the GPU. Only what the camera can see at each tier needs to exist.

- **It must look like real footage from a real camera,** not a game, a CG demo or an illustration:
  - physically based materials everywhere, with measured or published optical values where they exist
  - a clear key light, a sky or environment generated in code for image-based light, soft shadows with contact shadows, and bounce light
  - a real lens: depth of field with real bokeh, computed from focal length, aperture and focus distance, plus subtle vignetting and chromatic aberration
  - deterministic motion blur from sub-frame accumulation, AgX or ACES tone mapping, fine film grain, and clean antialiasing (render at 1.5× or higher and downscale)
- **Never:** low-poly, flat-shaded, cel-shaded, toon, voxel or plastic looks, visible texture tiling, or identical copies. Vary every instance.

## The film, second by second

One continuous camera move with no cuts, 1080×1350 at 60 fps, exactly 40.000 s. Times are targets, ±0.5 s.

1. **The hook (0.0–5.0 s).**
   - Frame 0: the balance wheel and the escapement fill the upper two-thirds of the frame, with ruby pallets, blued screws and gold wheels gleaming.
   - It is ticking from the very first frame, eight times a second.
   - The camera glides along the train, past the fourth wheel and the centre wheel, as a gear's teeth fill the frame.
2. **The clock tower (5.0–11.0 s).**
   - The gear's teeth mesh with a far bigger wheel, and the camera pulls back through the clock tower's movement as the pendulum swings past.
   - It rises out through the glass to the belfry, the town below and the sky.
3. **The clockwork city (11.0–18.0 s).**
   - The tower's slowest wheel drives a giant gear beneath the town. Pulling back, the whole city turns: rings of streets, swinging bridges and filling locks, as time speeds up and the shadows move.
4. **The clockwork planet (18.0–25.0 s).**
   - The city is a speck on a continent of gold plates. The camera rises into space: the clockwork planet turns on its ruby poles, its enamel oceans glinting.
5. **The orrery (25.0–33.0 s).**
   - The planet's arm leads to the Sun. Pulling back: the whole orrery, every gemstone world orbiting at its real period, Earth circling once every few seconds.
6. **The twist (33.0–40.0 s).**
   - Time returns to real time and the planets stop. The camera pulls back further, and the whole orrery begins to rock back and forth, four times a second: its outer ring is the rim of a balance wheel, its hairspring breathing beneath it.
   - The pallet fork and the escape wheel come into view, and the camera settles on exactly the composition of frame 0. The last frame matches frame 0.

## Sound

All synthesised in code and deterministic: seeded noise only, no samples, no speech and no text-to-speech.
- **The music:** an original theme in C major at 120 bpm, so the watch's 8 ticks a second fall exactly on sixteenth notes, built from mechanical precision into grandeur.
  - **The watch:** the tick itself is a soft, tuned click on the beat, with a music-box melody and pizzicato strings.
  - **The tower:** a warm bell in the key on the pendulum's beat, and a string section.
  - **The city:** marimba and woodwinds in interlocking patterns, like gears.
  - **The planet and the orrery:** full orchestra, with a slow, majestic melody over the still-ticking pulse.
- **The twist:** the music falls back to the music box and the soft ticks, landing on the downbeat of the opening bar, so the soundtrack loops seamlessly into its own start.
- **Mechanisms:** soft, tuned mechanical sounds only, never grinding or squealing.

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
  - Drag to orbit and use the wheel to zoom continuously through the whole train, from the ruby pallets to the orrery and back to the watch.
  - Click any wheel to follow its motion; it lights faintly along the chain to show what it drives.
  - `Up` and `Down` speed up or slow down time, and the whole chain stays locked together, exactly in ratio.
  - `T` replays the film and Space pauses.
- **Performance.**
  - At least 40 fps at 1080×1350 on this PC's GPU (an RTX 3090); name the GPU in NOTES.md. Scale explore mode's resolution dynamically if needed.
  - The page is ready within 20 seconds, with a thin loading ring as its only indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

1. **`the-clockmaker.html`** is the single self-contained file.
   - **Dependencies.** The only external one is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map.
     - Measured data tables may be embedded.
     - Every model, texture and sound is generated in code, with no downloaded models, images, HDRIs, fonts or audio.
   - Opened normally, the page is the live experience described above.
   - **With `?render=1`** it shows no UI and exposes three things:
     - `window.ready`, a promise that resolves when everything is built.
     - `window.renderAt(t)`, with time in seconds from 0 to 40. It poses the whole film and the camera at time `t` and renders exactly one frame, independent of the wall clock or previously rendered frames. The same `t` must give the same image.
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo (Float32 arrays or a WAV ArrayBuffer). It is rendered offline and deterministically.
2. **`the-clockmaker.mp4`** is rendered from that same file.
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
3. **`horology/`** holds:
   - `train.md`: every gear in the chain from the balance wheel to the orrery, with its tooth count, pinion, ratio and angular speed, proving that the speeds multiply exactly from 4 Hz down to the planets' real orbital periods, and the error of each orbital ratio
   - `watch.md`: the movement's real specification (beat rate, balance diameter and amplitude, escapement geometry, jewels, finishing techniques and the temperature of the blued screws), with sources
   - `time.md`: the time-lapse factor at every second of the film, and why it changes, with the rule that keeps everything flicker-free
4. **`hook/`** holds `colour.json`, `colour.png`, `luma.png`, `phone_0s.png` and `phone_2s.png`, as described in "The hook".
5. **`audio_report/`** is the sound proof described above.
6. **`stills/`** holds 10–14 PNG frames extracted from the finished video, including:
   - frame 0, and the escapement with the pallet fork and ruby pallets mid-tick
   - the clock tower's movement and its pendulum, with the sky beyond
   - the clockwork city's turning rings, bridges and locks
   - the clockwork planet with its enamel oceans and ruby poles, and the orrery's gemstone planets
   - the orrery rocking back and forth as the balance wheel, and the last frame beside frame 0
7. **`NOTES.md`** records:
   - what you built, the law and its sources, with links
   - the hook measurements
   - the live-page controls, the exact render commands and the total build time

Inspect renders throughout the build and critique them harshly. Check each of these:
- Would a stranger scrolling X with the sound off stop on frame 0? Is the idea clear by 5 s, and does it keep getting better?
- Is every second vivid and many-coloured, with `hook/colour.json` to prove it?
- Does it look like real footage of an impossible subject, and not like a game or a CG demo?
- Is there any text anywhere, even a stray number? Check every still at full size.
- Does the watch look like the finest real haute horlogerie movement photographed with a macro lens, with real finishing, jewels and blued steel?
- Does every gear mesh correctly with the next, with real tooth profiles, and does every wheel turn at the speed its ratio demands?
- Is the escapement real: does the balance swing at 4 Hz with a real amplitude, and does the pallet fork lock and unlock the escape wheel correctly?
- Is the twist readable without words: the solar system rocking back and forth four times a second, because it is the balance wheel?
- Does the last frame match frame 0, so the film and its music loop seamlessly?
- Wherever the camera stops, is there something worth seeing?
- Is the music beautiful, and is the sound clean and pleasant, with the `audio_report/` to show it?

Fix z-fighting, popping, flickering, clipping, aliasing and motion discontinuities. Verify that rendering the same time twice gives the same image. Review the encoded video frame by frame every second, and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `the-clockmaker.html` and `the-clockmaker.mp4`
- the `ffprobe` resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the hook results: the fewest hue bins and the lowest brightness, in the first 5 s and overall
- the gear train's total ratio from 4 Hz to one Earth year, and the largest orbital-period error in the orrery
- the loop check: the mean pixel difference between the last frame and frame 0, and how the soundtrack joins its own start
- the live-page controls
- a 3–5 line summary
