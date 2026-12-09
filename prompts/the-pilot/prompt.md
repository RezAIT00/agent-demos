Create a single self-contained HTML file using three.js that renders "The Pilot": a 40-second vertical film that pulls out from a 10-metre mech to reveal that it is the pilot of a 200-metre mech, which is the pilot of a 4-kilometre mech, which is the pilot of an 80-kilometre mech, which is the pilot of a 1,600-kilometre mech standing on a planet. And the giant's pilot is the first little mech. It loops forever.

**The story.**
- **Frame 0.** A 10 m mech's glowing eye fills the frame, its iris adjusting, as sparks rain around it from a welder above. It sits in a pilot's cradle with its hands on two control yokes.
- **It is a pilot.** The camera pulls back through a curved canopy: the 10 m mech sits in a cockpit in the head of a 200 m mech.
- **Which is a pilot.** The 200 m mech sits in its own cradle, in a cockpit hall in the head of a 4 km mech. That one sits in the head of an 80 km mech, and that one in the head of a 1,600 km mech. Each cockpit is a bigger, stranger world: the 80 km mech's has clouds under its ceiling, and the 1,600 km mech's has its own weather.
- **The giant.** The camera leaves the last canopy into space. The 1,600 km mech is standing on a planet, its ankles wrapped in clouds and its head in space, its shadow falling across continents.
- **The loop.** The camera dives back into the giant's head, into its cockpit, to find its pilot: the little 10 m mech from frame 0. The last frame matches frame 0.

Make it as mind-blowing as is physically possible: extremely detailed and extremely photorealistic, like real photographs of impossible machines. Every tier must be bigger and more detailed than the last. And make it honest, following "The law" below.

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
  - Every sampled frame in the first 5 s needs at least 4 such bins and a mean value (brightness) of at least 0.28.
  - Every sampled frame after that needs at least 3 bins and a mean value of at least 0.12.
  - Save the per-frame results as `hook/colour.json` and a plot as `hook/colour.png`, and fix every second that fails.
- **The phone test.** Save frame 0 and the frame at 2.0 s, scaled down to 432×540, as `hook/phone_0s.png` and `hook/phone_2s.png`. Look at them at that size. If they are not instantly striking and readable, redesign the opening.
- **Vertical.** The film is 4:5 (1080×1350) so it fills a phone screen in the feed. Compose every shot for it: keep the hero in the upper two-thirds, and nothing important in the bottom 12%, where X lays its controls.
- **Photosensitivity.** No full-frame white flash, and nothing large flashing more than three times per second. Every brightness change is smooth. Save a plot of mean frame luminance over the whole film as `hook/luma.png`, and check it.

## The law

1. **The ladder: each mech is 20× bigger than the one before, and is piloted by it.**
   - **The 10 m mech.** Its cockpit holds no person: it is the pilot.
   - **The 200 m mech.** Its cockpit, in its head, is about 20 m across, and the 10 m mech sits in it.
   - **The 4 km mech.** Its cockpit hall is about 400 m across.
   - **The 80 km mech.** Its cockpit hall is about 8 km across, tall enough for clouds to form under its ceiling as the air cools with height (6.5 °C per km).
   - **The 1,600 km mech.** Its cockpit is about 160 km across, with its own weather: cloud decks, a thunderstorm and a thin, darkening sky toward its ceiling.
   - **The loop.** The 1,600 km mech's pilot is the 10 m mech. That is the one impossible thing, and it is shown, never explained.
2. **Each mech copies its pilot.** Every mech moves as its pilot moves its controls, scaled up and slowed down. A gesture by the 10 m mech ripples up the chain, each bigger copy following later and slower.
3. **Froude scaling.** Motion under gravity scales with the square root of size, so each tier moves √20 ≈ 4.5× more slowly than the one below.
   - A gesture that takes the 10 m mech 1 s takes the 200 m mech 4.5 s, the 4 km mech 20 s, the 80 km mech 90 s and the 1,600 km mech about 400 s.
   - So the bigger mechs move with crushing slowness. Debris falling from the 4 km mech takes over 20 s to reach its feet.
   - Huge things cross the frame slowly, and small things can be quick.
4. **Square–cube honesty.** Strength grows with area and weight with volume, so bigger mechs are stockier: thicker legs and joints, broader feet, shorter spans between supports, like an elephant beside a gazelle. No real material could build the bigger ones; say so in NOTES.md.
5. **The real atmosphere.**
   - The sky's colour comes from Rayleigh scattering at the right altitude: deep blue near the ground, darkening with height, black above about 100 km, with the thin blue limb of the atmosphere seen from space.
   - Clouds sit at their real heights (1–12 km), so the 1,600 km mech's ankles are wrapped in weather, and the whole atmosphere comes no higher than its shins.
   - Aerial perspective is computed from real air density, so the haze of the big cockpit halls and the planet's limb is right.
6. **Real size reads as real size.** Depth of field, motion speed and haze are computed from each object's true size and distance. A 4 km mech filmed from 6 km away is in deep focus from head to foot; shallow focus on a huge object is what makes it look like a model. Do not do it.
7. **One continuous camera move.** There are no cuts, cross-dissolves or fades. Give each tier its own scene in its own units with a floating origin, and hand each tier over to the next through a canopy, a glare or a surface that fills the frame, so no switch is ever visible.
8. **The loop.** The last frame matches frame 0: the same pose, light, sparks and eye. The music joins its own start too, so the film loops seamlessly on X.

## The mechs

Every mech is an original design. None may resemble a robot from a film, series, game or comic: no V-shaped head fins, no horned purple heads, no car-transforming robots, no jaeger-style boxers, no super-robot chest emblems.
- **Built like real heavy machinery:** hydraulic rams, cable carriers, slewing bearings, sheet-steel armour with welded seams, ceramic tiles on the biggest ones, crane booms, turbine housings and track-like joint covers.
- **Worked hard:** weathering, oil streaks, scorch marks, replaced panels, chipped paint and dust.
- **Colour:** each tier has its own vivid livery with no letters, numbers or insignia: signal orange and teal for the 10 m mech, cobalt blue and yellow for the 200 m, jade green and white for the 4 km, crimson and gold for the 80 km, and pearl white with violet and gold for the 1,600 km mech.
- **The cockpits:** a cradle shaped for the smaller mech, two great control yokes, umbilical cables, maintenance gantries and welding arms, and holographic instrument glows in coloured light, made of abstract shapes and never text.
- **Canopies:** each cockpit looks forward through a huge curved canopy with a dichroic coating that glints gold, violet and teal. The canopies all face the same way, so from inside the smallest cockpit you look out through every nested canopy to daylight beyond.

## The minutiae

Zooming in must always pay off, and each tier is more detailed than the last.
- **The 10 m mech, the most detailed machine ever rendered.** Its eye has a lens with iris blades and a glowing sensor behind them. Its hands have articulated fingers with hydraulic tendons. Thousands of bolts, hoses, cable bundles, heat-scarred plates and warning stripes without words. Steam vents from its joints.
- **The 200 m mech's cockpit.** Welding arms throwing sparks, maintenance drones, cable trays, coolant pipes frosted with ice, and status lights blinking no faster than once a second.
- **The 4 km mech's cockpit:** a hall the size of a cathedral, with gantry cranes, trains of service vehicles on its floor, coolant waterfalls and shafts of coloured light through the canopy.
- **The 80 km mech's cockpit:** a landscape inside a head, with the 4 km mech seated in its cradle like a mountain, clouds condensing under the ceiling, rain falling on the cradle and rivers of coolant.
- **The 1,600 km mech's cockpit:** a world inside a head, with cloud decks, a thunderstorm with lightning, the 80 km mech seated in its cradle like a mountain range, and the thin, darkening sky toward the ceiling.
- **The giant on the planet:**
  - **The planet:** an Earth-sized world with turquoise seas, ochre deserts and green continents, white weather systems, and city lights on its night side.
  - **The giant:** clouds swirling around its ankles, storms breaking on its shins, the blue limb of the atmosphere at its knees, auroras glowing around its thighs, its body and head sunlit in space, and its shadow stretching across a continent.
  - **Its motion:** at its Froude-scaled pace, so slowly that only falling debris and the turning clouds show it moving.

## The look

- **Real photography of impossible machines,** at every scale: hard sunlight, real bounce light inside the cockpits, dust in the shafts of light, real glare and restrained, physically based lens flares.
- **Frame 0 is vivid and many-coloured:** the orange mech, its cyan eye, golden sparks, violet and teal canopy glints, and blue daylight beyond.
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
   - Frame 0: the 10 m mech's eye fills the upper two-thirds of the frame, its iris adjusting, with sparks raining around it from a welding arm above.
   - By 1 s its iris snaps into focus and its hands grip the yokes. The camera pulls back past its face and shoulders: it is seated in a cradle in a cockpit, with umbilicals plugged into its back.
   - By 4 s the camera passes out through the canopy, and the 200 m mech's head and face come into view around the cockpit.
2. **The 200 m mech (5.0–11.0 s).**
   - The pull back continues down the 200 m mech's body. The 10 m mech raises a hand, and the 200 m mech raises its hand too, 4.5× more slowly.
   - By 10 s we see the 200 m mech is seated in a cradle of its own, in a cockpit hall: it, too, is a pilot.
3. **The 4 km and 80 km mechs (11.0–22.0 s).**
   - Out through the next canopy: the 4 km mech's head, then the cathedral-sized cockpit it sits in, shafts of coloured light falling through the canopy.
   - Out again: the 80 km mech, its head a landscape, with clouds forming under the ceiling of the cockpit where it sits.
4. **The 1,600 km mech (22.0–30.0 s).**
   - Out through a canopy into a cockpit with its own weather: cloud decks and a lightning storm, the 80 km mech sitting in its cradle like a mountain range.
   - The camera passes out through the last canopy into space and pulls back: the 1,600 km mech is standing on a planet, its ankles in the clouds, its head sunlit in space, its shadow across a continent.
   - Debris falls from its raised hand, falling for minutes in real time, so it drifts.
5. **The pilot (30.0–37.5 s).**
   - The camera swings up to its head and pushes in through its canopy, through its weather and cloud decks, toward the cradle at the centre, to find its pilot.
   - In the cradle sits the little 10 m mech, with its hands on the yokes.
6. **The loop (37.5–40.0 s).**
   - The camera settles in front of the 10 m mech's face and eye, as sparks begin to rain, exactly as at frame 0. The last frame matches frame 0.

## Sound

All synthesised in code and deterministic: seeded noise only, no samples, no speech and no text-to-speech.
- **The music:** an original, epic theme in E minor rising to G major, at about 90 bpm, built as a canon: one motif enters on top of itself at a slower and slower tempo with each tier, like the gestures rippling up the chain.
  - **The 10 m mech:** a taut ostinato on low strings and piano.
  - **Each bigger tier** adds a deeper, slower voice: horns, then low brass, then a wordless choir of synthesised vowel pads, then the full orchestra for the giant on the planet.
- **Machinery:** soft, musical, pitched mechanical sounds in the key, such as the hiss of hydraulics and deep, resonant clanks, and the crackle of sparks low-passed and quiet. Nothing screeching.
- **The twist:** the music turns hushed and mysterious as the camera dives back into the giant's head, then rises into the opening ostinato, so the soundtrack loops seamlessly into its own start.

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
  - Drag to orbit and use the wheel to zoom continuously through all five tiers, from the 10 m mech's eye to the whole planet and back.
  - Click a mech to sit behind it in its cockpit, looking out through every nested canopy.
  - `G` makes the 10 m mech raise its hand, and the gesture ripples up the chain, slower and slower at each tier.
  - `T` replays the film and Space pauses.
- **Performance.**
  - At least 40 fps at 1080×1350 on this PC's GPU (an RTX 3090); name the GPU in NOTES.md. Scale explore mode's resolution dynamically if needed.
  - The page is ready within 20 seconds, with a thin loading ring as its only indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

1. **`the-pilot.html`** is the single self-contained file.
   - **Dependencies.** The only external one is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map.
     - Measured data tables may be embedded.
     - Every model, texture and sound is generated in code, with no downloaded models, images, HDRIs, fonts or audio.
   - Opened normally, the page is the live experience described above.
   - **With `?render=1`** it shows no UI and exposes three things:
     - `window.ready`, a promise that resolves when everything is built.
     - `window.renderAt(t)`, with time in seconds from 0 to 40. It poses the whole film and the camera at time `t` and renders exactly one frame, independent of the wall clock or previously rendered frames. The same `t` must give the same image.
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo (Float32 arrays or a WAV ArrayBuffer). It is rendered offline and deterministically.
2. **`the-pilot.mp4`** is rendered from that same file.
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
   - `ladder.md`: every mech's height, mass estimate, cockpit size, leg proportions and livery, and the camera's distance, focal length and focus at each tier
   - `motion.md`: the Froude scaling of every tier's motion (time ∝ √length), each mech's gesture timing, and the delay and slowing as a gesture passes up the chain, with the formulas
   - `sky.md`: the atmosphere by altitude (pressure, sky colour from Rayleigh scattering, cloud heights, the mesosphere and the edge of space), the weather inside the largest cockpits, and the planet's figures, with sources, plus which things are exaggerated
4. **`hook/`** holds `colour.json`, `colour.png`, `luma.png`, `phone_0s.png` and `phone_2s.png`, as described in "The hook".
5. **`audio_report/`** is the sound proof described above.
6. **`stills/`** holds 10–14 PNG frames extracted from the finished video, including:
   - frame 0, and the 10 m mech's hands on its controls in the rain of sparks
   - the 200 m mech seated in its cradle, and the vast cockpit hall around it
   - the 4 km mech in a cockpit as big as a cathedral of light, and the nested canopies
   - the 80 km cockpit with clouds forming under its ceiling, and the 1,600 km cockpit with weather inside
   - the planet-sized mech standing on the planet, its shadow across continents, and the last frame beside frame 0
7. **`NOTES.md`** records:
   - what you built, the law and its sources, with links
   - the hook measurements
   - the live-page controls, the exact render commands and the total build time

Inspect renders throughout the build and critique them harshly. Check each of these:
- Would a stranger scrolling X with the sound off stop on frame 0? Is the idea clear by 5 s, and does it keep getting better?
- Is every second vivid and many-coloured, with `hook/colour.json` to prove it?
- Does it look like real footage of an impossible subject, and not like a game or a CG demo?
- Is there any text anywhere, even a stray number? Check every still at full size.
- Does each mech look like real, colossal machinery photographed at its true size, and not like a toy, a model or a game asset? Is the depth of field right for its size?
- Does every tier move at its Froude-scaled speed, so the bigger mechs move with crushing slowness?
- Is the sky at every altitude right: blue near the ground, clouds at the right heights, black above the atmosphere, with the thin blue limb?
- Does any mech resemble a robot from a film, series, game or comic? If so, redesign it.
- Does the last frame match frame 0, so the film and its music loop seamlessly?
- Wherever the camera stops, is there something worth seeing?
- Is the music beautiful, and is the sound clean and pleasant, with the `audio_report/` to show it?

Fix z-fighting, popping, flickering, clipping, aliasing and motion discontinuities. Verify that rendering the same time twice gives the same image. Review the encoded video frame by frame every second, and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `the-pilot.html` and `the-pilot.mp4`
- the `ffprobe` resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the hook results: the fewest hue bins and the lowest brightness, in the first 5 s and overall
- the ladder (each mech's height, cockpit size and livery) and the time-scaling factor between tiers
- the loop check: the mean pixel difference between the last frame and frame 0, and how the soundtrack joins its own start
- the live-page controls
- a 3–5 line summary
