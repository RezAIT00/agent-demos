Create a single self-contained HTML file using three.js that renders "Mogged": a 40-second vertical film in which the most detailed spaceship ever rendered is dwarfed by a far bigger one, which is dwarfed by a ship the size of a moon, which turns out to be one of millions spread across the universe, and the universe turns out to rest in the palm of a single colossal alien who controls them all.

**The story.**
- **Frame 0.** A 400 m warship fills the frame, so close we can see an astronaut on its hull and people behind its lit windows. Its drive ignites in a magenta plume over a vivid ringed planet.
- **Mogged.** A shadow falls across it. A 40 km dreadnought slides overhead, and the hero ship is a speck rising into one of its thousands of hangars.
- **Mogged again.** The dreadnought burns toward a moon that isn't a moon. It is a 4,000 km world-ship, its whole surface scaled with thousands of docked dreadnoughts.
- **Mogged by millions.** The world-ship is one of a stream leaving its star. Pulling back, millions of them glitter along every galaxy's arms and the threads of the cosmic web, across the whole observable universe.
- **The twist.** The universe is a glowing sphere resting in the palm of one colossal alien. Threads of light run from the fingertips of its other hand down into every ship. It moves one finger, and every ship in the universe turns at once.
- **The loop.** We dive back through it all to the first ship, which rolls on its thrusters exactly as it did at frame 0, so the film loops.

Make it as mind-blowing as is physically possible: extremely detailed and extremely photorealistic, like real spaceflight photography of impossible machines. Every tier must be more detailed than the last. And make it honest, following "The law" below.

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
  - Every sampled frame after that needs at least 3 bins and a mean value of at least 0.12.
  - Save the per-frame results as `hook/colour.json` and a plot as `hook/colour.png`, and fix every second that fails.
- **The phone test.** Save frame 0 and the frame at 2.0 s, scaled down to 432×540, as `hook/phone_0s.png` and `hook/phone_2s.png`. Look at them at that size. If they are not instantly striking and readable, redesign the opening.
- **Vertical.** The film is 4:5 (1080×1350) so it fills a phone screen in the feed. Compose every shot for it: keep the hero in the upper two-thirds, and nothing important in the bottom 12%, where X lays its controls.
- **Photosensitivity.** No full-frame white flash, and nothing large flashing more than three times per second. Every brightness change is smooth. Save a plot of mean frame luminance over the whole film as `hook/luma.png`, and check it.

## The law

1. **The ladder: each ship is 100× bigger than the one before, and is made of it.** The finest detail of every ship is the ship before it, so each reveal is visible rather than told.
   - **The hero ship, 400 m long.** Its finest detail is people: astronauts 1.8 m tall on EVA, hatches, handrails and lit windows with crew inside.
   - **The dreadnought, 40 km long.** Its finest detail is hero-class ships. Thousands are docked in its hangars, half-built in its shipyards and swarming around its hull.
   - **The world-ship, 4,000 km across,** a little bigger than the Moon (3,474 km). Its finest detail is dreadnoughts: its whole surface is scaled with them, docked in rows.
   - **The armada:** millions of world-ships spread across the observable universe, about 93 billion light-years across.
   - **The alien** holds the universe in its palm. It is the one thing outside the law.
2. **Real size reads as real size.** Depth of field, motion speed and light are computed from each object's true size and distance.
   - A 40 km ship filmed from 60 km away is in deep focus from end to end. Shallow focus on a huge object is exactly what makes it look like a model; earlier films in this series read as miniatures for that reason. Do not repeat it.
   - Huge things cross the frame slowly, and small things can be quick.
   - Vacuum has no haze. Only vented gas and drive plumes scatter light.
3. **Real spaceflight.**
   - **Movement:** ships move by thrust and coast. They rotate with paired attitude-thruster puffs, not with banking turns. There are no wings and no aerodynamic shapes anywhere.
   - **Spin gravity:** habitat rings spin at ω = √(g/r). A ring of 112 m radius turns about 2.8 times a minute; kilometre-wide rings turn much more slowly.
   - **Radiators:** waste heat is radiated, so radiators glow at their real temperature in blackbody colours, dull red at about 800 K and orange at about 1,200 K.
   - **Drive plumes:** each plume glows in the real emission lines of its propellant, converted from published spectra to RGB. Hydrogen's red and blue Balmer lines mix to magenta; xenon glows blue, argon violet, lithium crimson, oxygen green and sodium gold. The hero ship burns hydrogen and the dreadnought argon. Each world-ship fleet in the universe uses a different propellant, so the armada glitters in real emission colours.
   - **Roundness:** anything bigger than a few hundred kilometres is pulled round by its own gravity, so the world-ship is a sphere, and its surface is a landscape.
4. **Real light.**
   - One star is the key light, falling off with the square of distance, with hard shadows filled only by planetshine and the ships' own lights.
   - Exposure is real. When the frame holds a sunlit hull, faint stars vanish, and only the nebula, the planet and the brightest stars register.
5. **Honest exaggeration.** At galaxy and universe scale a world-ship would be invisible. Draw each one's drive as a point of light, the way a star appears, and say in NOTES.md which brightnesses are exaggerated.
6. **One continuous camera move.**
   - There are no cuts, cross-dissolves or fades. From frame 0 the camera pulls back through about 27 orders of magnitude, from a 1.8 m astronaut to the whole universe, and then dives back.
   - Give each tier its own scene in its own units with a floating origin.
   - Hand each tier over to the next where the bigger ship's detail, a hull, a plume or glare fills the frame, so no switch is ever visible.
7. **The loop.** The last frame matches frame 0: the hero ship is in the same pose, with the same light and the drive at the same phase. The music joins its own start too, so the film loops seamlessly on X.

## The ships

Every ship is an original design. None may resemble a ship from a film, series, game or comic: no wedge-shaped battleships, no saucers on struts, no cubes, no moon-sized stations with a dish, and no famous ring worlds.
- **Engineered for vacuum:** trusses, pressure hulls, shields, tanks, spin rings, radiators, antennas and docking gear.
- **Lived in:** they look as if engineers built them and crews have worked in them for decades, with repairs, wear, scorch marks and replaced panels.
- **Colour:** each ship has a livery of white ceramic with orange and teal bands, matte black heat tiles and gold foil, with no letters, numbers or insignia.

## The minutiae

Zooming in must always pay off, and each tier is more detailed than the last.
- **The hero ship (400 m), the most detailed ship ever rendered.**
  - **The hull:** thousands of panels, each with its own seams, fasteners, wear, micrometeoroid pits and slight warping. Crinkled, stitched gold and silver insulation blankets. Yellow handrails, foot restraints and tether points.
  - **The machinery:** a shielded bow and frost-covered propellant tanks. A spinning habitat ring with lit windows and people inside. Radiator panels glowing dull red. Antenna dishes tracking, sensor booms, and docking ports with alignment lights. A hangar with a shuttle and robot arms, maintenance drones, and cargo modules in a truss.
  - **Life:** astronauts on EVA with tethers and helmet lights, a welder throwing sparks, glittering vented crystals and puffing attitude thrusters.
  - **The drive:** a fusion drive with a magnetic nozzle whose coils glow, and a magenta plume with a blue-white core.
- **The dreadnought (40 km).**
  - **Its hull is a landscape:** thousands of hangar mouths, each holding a hero-class ship, and shipyards where hero-class ships hang half-built in scaffolds, lit by welding sparks.
  - **Machinery:** mass-driver rails flinging cargo pods, kilometre-wide habitat rings turning slowly, and radiator fins kilometres long glowing orange.
  - **Life:** city lights across its shadowed side, trains running along its spine, and swarms of hero-class ships like bees, each with its own running lights.
  - **Its drive:** engine bells 2 km across, glowing argon violet.
- **The world-ship (4,000 km).**
  - **The surface:** a sphere scaled with docked dreadnoughts in rows, each scale catching the sun.
  - **Features:** an equatorial hangar canyon 50 km deep with dreadnought traffic, radiator wings the size of continents glowing orange, and districts of light across its night side.
  - **Its atmosphere:** a thin glow of vented gas, with green and violet auroras where its magnetic field meets the drive plasma.
  - **Its drive:** a polar drive whose plume is longer than a planet is wide.
- **The armada.**
  - Hundreds of world-ships stream away from their star, past a colourful nebula and the ringed planet, with plumes in different emission colours.
  - The galaxy's arms glitter with millions of drives in every colour, and so does every galaxy in the cosmic web of filaments and voids.

## The alien, the one thing outside the law

- **Character:** colossal, ancient, serene and regal. It inspires awe, not horror, and it is the most detailed thing in the film.
- **Its skin** is structurally iridescent, like nacre or a jewel beetle, shifting from teal to violet to gold with the angle. It has fine wrinkles, pores, deep creases at every knuckle, and faint bioluminescent filigree along its veins, with real subsurface scattering.
- **Its hand** has six long fingers, each with an extra joint, and nails like polished obsidian with thin-film colours. The palm cups the universe, a glowing sphere of the cosmic web that lights the palm from below.
- **Control:** fine threads of light run from the fingertips of its other hand down into the sphere, branching to every ship. When it moves one finger, a ripple runs down the threads, and every ship in the universe turns at once.
- **Its face** is seen only in part: one vast eye catching the universe's light, its iris a landscape of colour, watching calmly.
- **Around it** is a luminous realm of soft violet and gold, with other universes drifting far off as out-of-focus spheres.
- It must not resemble any known character: no armoured cosmic giants, no purple titans with gauntlets, no grey aliens and no movie monsters.

## The look

- **Real spaceflight photography,** like the best photographs taken from orbit: hard sunlight, deep but detailed shadows, planetshine, real glare, and restrained, physically based lens flares.
- **The setting for frame 0:** a gas giant with vivid turquoise, amber and rose bands, whose rings cast shadows across it, a small moon, and a colourful nebula in the sky. The first five seconds must be bright and many-coloured.
- **The ships' running lights** blink no faster than once a second.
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
   - Frame 0 is a low, close shot along the hero ship's hull, which fills the frame. An astronaut on EVA is in the foreground, the ringed planet below and the nebula above.
   - By 0.5 s the drive ignites in a magenta plume, and attitude thrusters puff as the ship rolls.
   - The camera glides back along the hull, past lit windows, the spinning habitat ring and the glowing radiators.
   - From 4.0 s a vast shadow sweeps across the hull, and the underside of something enormous slides into the top of the frame.
2. **Mogged: the dreadnought (5.0–13.0 s).**
   - The camera rises with the hero ship as it climbs into one of thousands of hangar mouths in the dreadnought's belly. The hangar wall is lined with ships just like it.
   - It pulls out along the dreadnought's hull, past shipyards lit by welding sparks, swarms of ships, turning rings, glowing radiators, trains and city lights.
   - By 12 s the whole 40 km dreadnought turns in the violet light of its drive.
3. **Mogged again: the world-ship (13.0–22.0 s).**
   - The dreadnought burns toward what looks like a moon. As it closes in, the moon's surface resolves into rows of docked dreadnoughts like scales, and it slots in among thousands.
   - The camera pulls back over the world-ship's curve: the hangar canyon, the continent-sized radiators, the auroras and the lit districts of its night side.
   - At about 20 s its polar drive lights, with a plume longer than a planet is wide.
4. **Mogged by millions: the armada (22.0–30.0 s).**
   - The world-ship leaves its star in a stream of hundreds of others, past the nebula and the ringed planet.
   - The camera pulls back to the galaxy, its arms glittering with millions of drives, then to the cosmic web, every galaxy sparkling.
   - Finally the whole universe is a sphere of light.
5. **The twist (30.0–37.5 s).**
   - The sphere is resting in a colossal palm. Pulling back reveals the alien's hand, with threads of light running from the fingertips of its other hand into the sphere, and part of its face, one vast eye catching the light.
   - At about 35 s it moves one finger. A ripple runs down the threads, and every glint in the universe turns at once.
6. **The dive (37.5–40.0 s).**
   - The camera plunges back into the sphere, through the cosmic web, the galaxy, the world-ship and the dreadnought, to the hero ship.
   - The hero ship rolls on its thrusters as the camera settles on exactly the composition of frame 0. The last frame matches frame 0.

## Sound

All synthesised in code and deterministic: seeded noise only, no samples, no speech and no text-to-speech. Space is silent, so there are no engine roars. The drives are felt as soft, low swells in the music.
- **The music:** an original, majestic theme in D major at about 84 bpm that grows with every tier.
  - **The hero ship:** a pulsing ostinato on low strings and piano.
  - **The dreadnought:** warm brass pads and soft timpani join.
  - **The world-ship:** a wordless choir of synthesised vowel pads.
  - **The armada:** the full orchestra.
- **The twist:** a sudden hush to one sustained, warm chord as the hand appears, with a quiet celesta motif. The finger's movement lands on one deep, soft chord.
- **The dive:** a rising swell that lands on the downbeat of the opening bar, so the soundtrack loops seamlessly into its own start.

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
  - Drag to orbit the ship in view, and use the wheel to zoom continuously through every scale, from an astronaut's visor out to the alien's hand and back.
  - Click any ship to fly alongside it.
  - `F` makes the alien move its finger, and every ship in the universe turns at once.
  - `T` replays the film and Space pauses.
- **Performance.**
  - At least 40 fps at 1080×1350 on this PC's GPU (an RTX 3090); name the GPU in NOTES.md. Scale explore mode's resolution dynamically if needed.
  - The page is ready within 20 seconds, with a thin loading ring as its only indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

1. **`mogged.html`** is the single self-contained file.
   - **Dependencies.** The only external one is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map.
     - Measured data tables may be embedded.
     - Every model, texture and sound is generated in code, with no downloaded models, images, HDRIs, fonts or audio.
   - Opened normally, the page is the live experience described above.
   - **With `?render=1`** it shows no UI and exposes three things:
     - `window.ready`, a promise that resolves when everything is built.
     - `window.renderAt(t)`, with time in seconds from 0 to 40. It poses the whole film and the camera at time `t` and renders exactly one frame, independent of the wall clock or previously rendered frames. The same `t` must give the same image.
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo (Float32 arrays or a WAV ArrayBuffer). It is rendered offline and deterministically.
2. **`mogged.mp4`** is rendered from that same file.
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
3. **`scale/`** holds:
   - `ladder.md`: every tier's true size, its finest detail (the ship before it), a real object of similar size for comparison, and the camera's distance, focal length and focus at each tier
   - `physics.md`: the habitat rings' spin rates, the radiators' temperatures and blackbody colours, each drive's propellant and its emission lines converted to RGB, the attitude-thruster rules and the size above which a body must be round, with sources
   - `cosmos.md`: the galaxy and cosmic-web figures (sizes, void sizes, galaxy counts and the observable universe's diameter), with sources, and which brightnesses are exaggerated to stay visible
4. **`hook/`** holds `colour.json`, `colour.png`, `luma.png`, `phone_0s.png` and `phone_2s.png`, as described in "The hook".
5. **`audio_report/`** is the sound proof described above.
6. **`stills/`** holds 10–14 PNG frames extracted from the finished video, including:
   - frame 0, and an astronaut on EVA beside a lit window of the hero ship
   - the shadow falling across the hero ship, the hero ship rising into a hangar, and the dreadnought's shipyard
   - the whole dreadnought, the world-ship's scales of docked dreadnoughts, and the world-ship's drive plume
   - the stream of world-ships, the glittering galaxy and the cosmic web
   - the universe in the palm, the threads of light, the alien's eye, and the last frame beside frame 0
7. **`NOTES.md`** records:
   - what you built, the law and its sources, with links
   - the hook measurements
   - the live-page controls, the exact render commands and the total build time

Inspect renders throughout the build and critique them harshly. Check each of these:
- Would a stranger scrolling X with the sound off stop on frame 0? Is the idea clear by 5 s, and does it keep getting better?
- Is every second vivid and many-coloured, with `hook/colour.json` to prove it?
- Does it look like real footage of an impossible subject, and not like a game or a CG demo?
- Is there any text anywhere, even a stray number? Check every still at full size.
- Does each ship look like real hardware photographed at its true size, and not like a model, a toy or a game asset? Is the depth of field right for its size?
- Is each ship's finest detail really the ship before it, and does every jump in scale read without words?
- Do the ships obey real spaceflight: attitude thrusters, coasting, spin gravity, glowing radiators and honest plume colours?
- Does any ship, the alien or its hand resemble a design from a film, series, game or comic? If so, redesign it.
- Does the alien look ancient, awe-inspiring and real, and not like a cartoon, a horror creature or a person in a suit?
- Does the last frame match frame 0, so the film and its music loop seamlessly?
- Wherever the camera stops, is there something worth seeing?
- Is the music beautiful, and is the sound clean and pleasant, with the `audio_report/` to show it?

Fix z-fighting, popping, flickering, clipping, aliasing and motion discontinuities. Verify that rendering the same time twice gives the same image. Review the encoded video frame by frame every second, and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `mogged.html` and `mogged.mp4`
- the `ffprobe` resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the hook results: the fewest hue bins and the lowest brightness, in the first 5 s and overall
- the scale ladder (each tier's size and its finest detail), the hero ship's ring spin rate, and the drive emission colours used
- the loop check: the mean pixel difference between the last frame and frame 0, and how the soundtrack joins its own start
- the live-page controls
- a 3–5 line summary
