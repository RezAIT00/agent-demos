Create a single self-contained HTML file using three.js that renders "Every Sky": a 40-second vertical film of one small valley copied onto the eight wedges of a disc floating in space, each wedge standing under the sky, the sunlight, the gravity and the air of a different world.

**The story.**
- **The valley.** One ordinary valley, identical in every wedge: a spring at its head, a river, a 30 m waterfall, a meadow, a lone tree, a stone bridge with a small bronze bell hanging under its arch, and a child of about eight with a ball and a kite.
- **The eight worlds,** clockwise: Titan, Mars, Earth, Venus, Io, the Moon, Triton and Enceladus. The ground's shape is the same in all eight; the sky, Sun, light, gravity, air, sound and what the river can be made of are each world's own.
- **The same moment.** At 2.5 s, all eight children throw the same ball the same way at the same instant, and eight different things happen. The camera flies around the disc and down into the wedges, and comes back to where it began, the last frame matching frame 0.

Make it as mind-blowing as is physically possible: extremely detailed and photorealistic, as if real mission cameras had landed in eight copies of one valley. And make it honest, following "The law": every strange thing in this film is real.

## No text

The owner wants no text on screen at all.
- **The film and the live page** have no captions, titles, credits, labels, numbers, counters, timestamps, logos or watermarks. No planet names appear anywhere.
- **Nothing in the world has writing:** no signs, flags, suit patches, labels or screens with words. No invented scripts either: at phone size they still read as text.
- **The live page** uses icons only: a play triangle, a thin loading ring, and unlabelled controls.
- Check every still at full size for anything that reads as text, and fix it.

## The hook: the first five seconds decide everything

This film will be posted on X, where people decide in a second whether to stop scrolling. The owner's best posts opened on their most spectacular image, in full colour, with something happening at once. The weak ones opened dark, slow, plain, or with words to read. So these are hard requirements:

- **Frame 0 is the thumbnail.** X shows it before anyone presses play, so it must be one of the three best images in the whole film.
  - Two worlds side by side across a gap: Titan's orange haze, its methane waterfall tumbling in honest slow motion and fat raindrops drifting down, beside the blue glow of a Martian sunset around a small, pale Sun under a butterscotch sky. Both sharp, vivid and already moving, with a glimpse of Earth's blue sky and green meadow far across the disc.
  - No fade from black, no title card, no slow establishing shot, no empty sky, and no dark or murky frame.
- **Something happens by 1.0 s:** the first big methane drops of the falls hit Titan's pool, throwing up slow, fat splashes.
- **The idea is clear by 5.0 s,** to a stranger with the sound off: the Martian and Titan children throw the same ball at the same moment, one soaring high and far, the other slowing at once and floating down. Same valley, different worlds.
- **Then it gets even better.** The climax on Enceladus tops the hook, and there are no slow stretches: something new and astonishing arrives at least every 3 seconds.
- **Colour.** Vivid, saturated and many-hued, from orange Titan and blue-haloed Mars to sulfur-yellow Io under banded Jupiter and white Enceladus under golden Saturn. Never sepia, brown-grey, washed out, murky or monochrome. Prove it:
  - For every 6th frame of the finished video, convert to HSV and count the 30° hue bins that hold at least 3% of the pixels with saturation ≥ 0.35 and value ≥ 0.25.
  - Every sampled frame in the first 5 s needs at least 4 such bins and a mean value (brightness) of at least 0.30.
  - Every sampled frame after that needs at least 3 bins and a mean value of at least 0.13.
  - Black skies are honest, so never frame an airless wedge alone: keep a planet, a neighbouring wedge, Io's sulfur or the tree's green in frame.
  - Save the per-frame results as `hook/colour.json` and a plot as `hook/colour.png`, and fix every second that fails.
- **The phone test.** Save frame 0 and the frame at 2.0 s, scaled down to 432×540, as `hook/phone_0s.png` and `hook/phone_2s.png`. Look at them at that size. If they are not instantly striking and readable, redesign the opening.
- **Vertical.** The film is 4:5 (1080×1350) so it fills a phone screen in the feed. Compose every shot for it: keep the hero in the upper two-thirds, and nothing important in the bottom 12%, where X lays its controls.
- **Photosensitivity.** No full-frame white flash, and nothing large flashing more than three times per second. Every brightness change is smooth, including every change of exposure between bright and dim worlds. Save a plot of mean frame luminance over the whole film as `hook/luma.png`, and check it.

## The law

1. **Real worlds.** Every wedge uses its world's published surface conditions; check each commonly cited value below, cite it and record it in `worlds/parameters.md`.
   - **Earth:** g 9.81 m/s², 1.013 bar. **The Moon:** g 1.62, no air, Earth about 1.9° across in the black sky.
   - **Mars:** g 3.71, about 6 mbar of carbon dioxide, near water's triple point (611.657 Pa, 0.01 °C), cold and dusty.
   - **Venus:** g 8.87, about 92 bar and 464 °C, the carbon dioxide so dense (about 65 kg/m³) that it is a supercritical fluid.
   - **Titan:** g 1.352, about 1.5 bar of nitrogen at about 94 K (−179 °C), air four to five times as dense as Earth's.
   - **Io:** g 1.796, no air. Jupiter fills about 19° of sky, some 37 times our full Moon's width, and never moves, since Io always faces it.
   - **Triton:** g 0.779, a trace of nitrogen (about 1.4 Pa) at about 38 K, Neptune about 8° across.
   - **Enceladus:** g 0.113, no air, Saturn about 28° across. Enceladus orbits in the ring plane, so the rings are seen almost exactly edge-on, a thin bright line slicing the planet, their shadow across its face.
2. **Real Sun.** Compute the Sun's angular size and brightness (falling with the square of the distance) for each world: 0.53° at Earth and the Moon, about 0.35° at Mars, about 0.10° at Io, about 0.056° at Enceladus and Titan, and about 0.018° at Triton, nearly a point. On Venus the Sun is never seen, only a dim glow through the cloud deck. On Titan the haze hides the Sun's disc and Saturn too (check and cite). Choose each wedge's local time of day, recorded in `parameters.md`, for beautiful, honest light.
3. **Real skies.** Compute each sky from a published scattering model or published measured sky colours and brightness, from mission images where they exist, and record the method in `worlds/sky.md`.
   - **Earth:** Rayleigh, Mie and ozone. **Titan:** a deep orange haze.
   - **Mars:** a butterscotch daytime sky from dust, and a blue glow around the Sun at sunset because the dust scatters blue light forward, as the Curiosity and Perseverance rovers photographed.
   - **Venus:** a dim amber gloom, the thick air stripping out the blue before the light reaches the ground, as the Venera 13 and 14 landers photographed.
   - **The Moon, Io, Enceladus and Triton:** black skies, with Triton's thin haze glowing faintly at the horizon and a volcano's umbrella plume on Io's. Stars appear only as a real camera exposed for sunlit ground would show them: almost none.
4. **Real light and exposure.** The worlds differ enormously in brightness: Titan's ground gets roughly a thousandth of Earth's daylight, Triton about a nine-hundredth of Earth's sunlight. The camera has one physical exposure per frame and adapts like a real camera, smoothly. Never brighten one wedge to match its neighbour: where two share the frame, choose their times of day so both fit the camera's range. Show that frame 0's Titan daylight and Martian sunset are within about two stops of each other, and record each wedge's illuminance and the exposure at every second in `worlds/sky.md`.
5. **Real liquids.** The river channel is the same in every wedge. What flows in it is honest:
   - **Earth:** water.
   - **Titan:** liquid methane and ethane under methane rain, over water-ice cobbles like those Huygens photographed. The largest raindrops are bigger than Earth's (about 9.5 mm against 6.5 mm) yet fall at only about 1.6 m/s (Lorenz 1993), and the 30 m falls take over 6 seconds to drop, in real time.
   - **Mars:** no liquid water lasts at 6 mbar. The spring's water boils and freezes at once, then sublimates, leaving a short, steaming trail of frost in a dry channel.
   - **The Moon:** the spring bursts into vacuum, boiling and freezing at once into a glittering spray of ice flying in perfect parabolas.
   - **Venus:** no liquid water at any pressure, since 464 °C is far above water's critical temperature of 374 °C: a bone-dry basalt channel and a bare cliff. The rock does not glow, being below the Draper point (about 525 °C).
   - **Io:** a glowing silicate lava flow edged with sulfur frosts in yellow, orange, red and white.
   - **Triton:** cantaloupe-textured nitrogen ice, with dark geyser plumes rising kilometres high and dragged sideways by the thin wind, as Voyager 2 saw.
   - **Enceladus:** an icy channel; in place of the falls, "tiger stripe" fractures jet vapour and ice from the hidden ocean in slow, glittering plumes that fall back as snow.
6. **One throw, eight outcomes.** Compute everything and record every flight time, range and peak height in `worlds/throw.md`.
   - **The throw** is the same everywhere: a 58 g ball 6.7 cm across, released 1.2 m up at 9 m/s and 40°, down the valley, integrated with drag where the air matters (Earth, Titan, Venus). On Earth it lands in about a second and a quarter. On Titan and Venus the dense air stops it almost at once and it floats down. On Enceladus it climbs for nearly a minute, is still flying when the film ends, and lands about 700 m away over a minute and a half after the throw.
   - **Kites:** compare the dynamic pressure each world's wind gives (½ρv²) with the kite's weight there. It flies on Earth; a breath of wind lifts it on Venus and Titan; on thin Mars it drags in the dust until a dust devil snatches it up; on airless worlds it falls like a stone, its tail falling exactly as fast, like Apollo 15's hammer and feather.
   - **Jumps:** every child has the take-off speed of a 25 cm standing jump on Earth (about 2.2 m/s). On Enceladus that hop lifts the child about 20 m and lasts nearly 40 seconds.
   - **Wings:** on Titan, dense air and low gravity make human-powered flight possible, so the Titan child straps on fabric wings and glides. Cite a source.
7. **Real people, honestly protected.** On Earth the child wears a T-shirt, barefoot in the grass. On Titan no pressure suit is needed at 1.5 bar, but the cold is deadly and there is no oxygen: a thick heated suit and a breathing mask. On Venus, a heavy cooled hard suit like a deep-sea diving suit, since 92 bar is the pressure about 900 m under the sea. Everywhere else, pressure suits, heavily shielded on Io inside Jupiter's radiation belt. The tree grows free on Earth and elsewhere stands under a clear pressurised dome with its own warmth and light: taut against vacuum, a thick sapphire hemisphere on Venus, frosted at its base on Titan and Triton.
8. **Real sound.** Sound travels only through matter, at the speed and with the losses each air gives it; cite every figure in `worlds/sound.md`. Mars is far fainter and loses its highs quickly, with two speeds of sound, about 240 m/s below about 240 Hz and about 250 m/s above (Maurice et al., Nature, 2022). Titan's dense, cold nitrogen carries sound well, and Venus's dense carbon dioxide carries it loud and far. On the Moon, Io, Enceladus and Triton nothing reaches the camera through the air: only what a suit carries by contact.
9. **Real Venus optics.** Venus's dense air bends light so strongly that the horizon appears raised and the ground looks gently bowl-shaped (Snyder 1971 on critical refraction). Compute it from a published atmospheric profile.
10. **Real time, everywhere.** Nothing is slowed or sped up: every slow fall is gravity's own doing at 1× (timeline in `worlds/time.md`).
11. **The loop.** Everything visible in the last frame matches frame 0, except each Sun's true 40-second motion, a few pixels at most; report it. The still-flying Enceladus ball is out of frame at the seam.

## The disc

- **Size.** The disc is about 2.6 km across, cut into eight equal wedges about 400 m thick, their interiors compressed like a relief model. Each valley runs about 1.1 km from near the centre to the rim, and the child, ball, kite, tree (about 12 m), bridge (a 15 m span) and falls (30 m) are true size.
- **The breathing.** Gaps of 40–100 m run between neighbours so every cut face shows. The wedges breathe slowly apart and back once over the 40 s, so the loop holds.
- **The skies are sliced too.** Each wedge carries its own sky, a wedge-shaped column of its world's air and light about 2 km high, cut as cleanly as the ground. The gaps between them show black space and stars, and from inside a gap two worlds' skies meet edge to edge: orange beside butterscotch, amber beside black.
- **The cut faces** show each world's real interior, compressed but in the right order and colours, and hold up from a few metres away: Earth's soil, roots and bedrock; Mars's red regolith over buried ice; Venus's basalt; Io's sulfur crust over glowing magma; the Moon's regolith and pale anorthosite; Triton's nitrogen ice over water ice; and Titan's and Enceladus's ice shells over their hidden water oceans, glinting in cross-section like aquarium walls.
- **Below and around.** The undersides taper into broken rock, ice or lava, and the eight tips meet around a narrow opening onto the stars below. Rivers pour off the rims as each world allows: water into mist, methane in slow motion, ice in perfect arcs.

## The minutiae

Zooming in must always pay off: stop a few metres above the ground anywhere and nothing looks empty, blurry or generic. Each wedge matches its world's real mission photographs (Apollo, Curiosity and Perseverance, Huygens, Venera, Galileo, Juno, Cassini, Voyager 2).

- **Earth:** wildflowers, dragonflies, a trout, moss on the bridge. **Mars:** wind ripples, dust-devil tracks, hematite spherules, frost in the shadows.
- **Titan:** methane drizzle beading on the visor, dark hydrocarbon dunes, nitrogen bubbles fizzing in the pool. **Venus:** platy basalt slabs, heat shimmer.
- **Io:** sulfur frosts in five colours, lava crusting over. **The Moon:** crisp boot prints, orange volcanic glass beads, Earth reflected in the visor.
- **Triton:** pink-white frost, dark streaks downwind of the geysers. **Enceladus:** fresh plume snow, blue ice in the fractures, Saturn's bands and ring shadow.

## The look

- **It must look like real footage from a real camera,** not a game, a CG demo or an illustration:
  - physically based materials everywhere, with measured or published optical values where they exist (albedos of regolith, ices and sulfur)
  - a clear key light, each sky generated in code for image-based light, soft shadows with contact shadows, and bounce light (Jupiter, Saturn and Earth light their moons)
  - a real lens: depth of field with real bokeh computed from focal length, aperture and focus distance, plus subtle vignetting and chromatic aberration
  - deterministic motion blur from sub-frame accumulation, AgX or ACES tone mapping, fine film grain, and clean antialiasing (render at 1.5× or higher and downscale)
- **Never:** low-poly, flat-shaded, cel-shaded, toon, voxel or plastic looks, visible texture tiling, or identical copies. Vary every instance.
- **Performance.** Use instancing and GPU-generated procedural detail; only what the camera sees needs full detail.

## The film, second by second

One continuous camera move with no cuts, 1080×1350 at 60 fps, exactly 40.000 s. Times are targets, ±0.5 s.

1. **The hook (0.0–5.0 s).** Frame 0: low in the gap between Titan and Mars, Titan's methane falls tumbling on one side, the blue-haloed Martian Sun on the other, both cut faces below. At 1.0 s the first big drops hit the pool in slow, fat splashes. At 2.5 s both children throw: the Martian ball soars, the Titan ball stalls and floats.
2. **The whole disc (5.0–10.0 s).** The camera rises and the whole disc turns into view: eight wedges, eight sky columns breathing apart, eight balls in eight arcs, the Moon's and Io's still sailing, Earth's long landed, Enceladus's far above them all.
3. **Earth and Venus (10.0–16.0 s).** A dive into Earth's golden meadow, kite flying, bell ringing, then across the gap into Venus's amber gloom: the dry river, the bowl-shaped horizon, the child moving like a diver, the kite lifting in thick air.
4. **Io and the Moon (16.0–22.0 s).** Jupiter fills the black sky, banded and enormous, over sulfur in five colours, the glowing lava river and the plume raining fallout in perfect arcs. Then the Moon, with Earth hanging over it: the spring bursts into a glittering spray of ice, and the child lets go of the kite and a stone together. They hit the ground at the same instant, in total silence.
5. **Triton (22.0–27.0 s).** Neptune's blue disc, the pinpoint Sun, dark geysers streaming sideways; the child jumps and drifts for seconds.
6. **The climax on Enceladus (27.0–34.0 s).** Saturn spans the sky, its rings an edge-on blade of light. The tiger stripes jet glittering plumes, and the child hops and rises slowly past the camera, twenty metres up, while high above the ball thrown at 2.5 s is still climbing.
7. **Home (34.0–40.0 s).** Across the gap from Enceladus to Titan, Saturn's two moons side by side. The Titan child glides on fabric wings over the methane river, and the camera settles into exactly the framing of frame 0.

## Sound

All synthesised in code and deterministic: seeded noise only, no samples, no speech and no text-to-speech.
- **The camera is a microphone.** It hears each world as its air allows: Earth's birds and river, Mars's faint, muffled rush, Titan's slow, deep falls, Venus's heavy air. Crossing into an airless wedge, the world falls silent but for the music and what a suit would carry: soft boots, breathing, a bell felt through a glove.
- **The bell.** Every child rings the little bronze bell under the bridge just after the throw. Its pitch is the same everywhere (choose a warm note between 300 and 600 Hz), and how it reaches us is honest: bright on Earth, faint and dull on Mars, full on Titan, loud and rich on Venus, and silent in vacuum except through the child's glove.
- **The music:** an original theme built on the bell's note as its tonic, warm and full of wonder, about 80 bpm. Each world adds its own voice: acoustic guitar and soft strings for Earth, a breathy wooden flute for Mars, low horns and a slow harp for Titan, cello for Venus, warm brass for Io, solo piano for the Moon, soft low-passed glass tones for Triton, and the full orchestra with a wordless choir for the climax on Enceladus.
- **Smooth transitions** through shared chords; the last bar resolves into the first so the soundtrack loops.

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
  - No resonant peaks in the harsh 2–5 kHz band, and no hiss bed. Water, wind, lava and geyser noises are low-passed and quiet.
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
  - The hush entering an airless wedge is gentle, never a sudden dropout.
- **Mastering.** −14 LUFS integrated (±1), true peak at or below −1 dBTP, no clipping and no DC offset.
- **Prove it.** Save the following in `audio_report/` and summarise them in NOTES.md:
  - A spectrogram PNG of the whole soundtrack. Inspect it for horizontal lines (steady tones), bright bands at 2–5 kHz, energy above 12 kHz and unintended clicks, and fix every one you find.
  - Measurements from ffmpeg's `ebur128=peak=true` and `astats`.
  - A short-term loudness plot.
  - The level in each octave band (63 Hz to 16 kHz), checked against a gentle, pink-noise-like slope.

## The live page

- **Opening.** Opened normally, the page shows one soft play icon and no words. A click plays the film in real time with sound, in a 4:5 frame centred in the window.
- **Explore mode.** When the film ends, or on `E`, it switches to explore mode:
  - Drag to orbit, use the wheel to zoom from the whole disc down to any child, and click a wedge to fly into it.
  - `B` throws the ball in all eight worlds at once, `K` launches the kites and `J` makes every child jump, with the film's physics, so you can wait and watch the Enceladus ball finally land.
  - `X` toggles one shared exposure for the whole disc, showing how dim Titan, Triton and Venus really are beside Earth.
  - `T` replays the film and Space pauses.
- **Performance.**
  - At least 40 fps at 1080×1350 on this PC's GPU; name the GPU in NOTES.md. Scale explore mode's resolution dynamically if needed.
  - The page is ready within 20 seconds, with a thin loading ring as its only indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, art, sound, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it, even to fetch a web page. Use your own tools.

1. **`every-sky.html`** is the single self-contained file.
   - **Dependencies.** The only external one is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map.
     - Measured data tables may be embedded.
     - Every model, texture and sound is generated in code, with no downloaded models, images, HDRIs, fonts or audio.
   - Opened normally, the page is the live experience described above.
   - **With `?render=1`** it shows no UI and exposes three things:
     - `window.ready`, a promise that resolves when everything is built.
     - `window.renderAt(t)`, with time in seconds from 0 to 40. It poses the whole film and the camera at time `t` and renders exactly one frame, independent of the wall clock or previously rendered frames. The same `t` must give the same image.
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo (Float32 arrays or a WAV ArrayBuffer). It is rendered offline and deterministically.
2. **`every-sky.mp4`** is rendered from that same file.
   - **Format:** 1080×1350 (4:5 vertical), 60 fps, exactly 40.000 s (2400 frames).
   - **Video:** H.264 High, yuv420p, BT.709, CRF 16 or lower, `-movflags +faststart`.
   - **Audio:** AAC-LC, 48 kHz stereo, 320 kb/s, taken from `renderAudio()` and exactly as long as the video.
   - **Capture:**
     - Capture frames at `t = frame / 60` by driving the machine's Chrome or Edge with locally installed `playwright-core`. Call `renderAt` for each frame and pipe the frames into ffmpeg.
     - Never screen-record in real time.
     - Make the capture resumable in chunks.
   - Verify that WebGL runs on the real GPU with `WEBGL_debug_renderer_info` (it must not report SwiftShader).
   - Render at 1.5× resolution (1620×2025) or higher and downscale for crisp edges.
   - Verify the output with `ffprobe`.
3. **`worlds/`** holds:
   - `parameters.md`: each world's gravity, pressure, temperature, air density, sky, Sun size and brightness, the planet in its sky, what flows in the river and why, the local time and the suit, with sources
   - `sky.md`: how each sky is computed, each wedge's illuminance, the exposure at every second, the frame 0 check
   - `throw.md`: every world's plotted ball trajectory, flight time, range and peak height, and the kite, jump and wing calculations
   - `sound.md`: each world's speed of sound and attenuation with sources, what the camera hears and why, the bell's note
   - `time.md`: the 1× statement, the event timeline, and the Sun's motion at the loop seam
4. **`hook/`** holds `colour.json`, `colour.png`, `luma.png`, `phone_0s.png` and `phone_2s.png`, as described in "The hook".
5. **`audio_report/`** is the sound proof described above.
6. **`stills/`** holds 10–14 PNG frames extracted from the finished video, including:
   - frame 0, the two throws, and the whole disc with eight arcs and eight sky columns
   - Earth's meadow, Venus's bowl-shaped horizon, Io under Jupiter, the Moon's freezing spring under Earth
   - Triton's geysers under Neptune, the child floating under edge-on Saturn, the Titan child gliding, and the last frame beside frame 0
7. **`NOTES.md`** records:
   - what you built, the law and its sources, with links
   - the hook measurements
   - the live-page controls, the exact render commands and the total build time

Inspect renders throughout the build and critique them harshly. Check each of these:
- Would a stranger scrolling X with the sound off stop on frame 0? Is the idea clear by 5 s, and does it keep getting better?
- Is every second vivid and many-coloured, with `hook/colour.json` to prove it?
- Does each wedge look like a real mission photograph of its world, recognisable at a glance, not a tinted Earth? Is the valley the same shape in all eight?
- Is every difference honest, from the 6-second methane falls and the blue Martian sunset to dry, unglowing Venus, the Moon's freezing spring, Saturn's edge-on rings and no Saturn above Titan?
- Do the eight balls follow their computed trajectories, frame for frame? Does the Enceladus ball stay airborne to the end?
- Is any sound reaching the camera through vacuum? It must not.
- Is there any text anywhere, even a stray number? Check every still at full size.
- Wherever the camera stops, is there something worth seeing?
- Is the music beautiful, and is the sound clean and pleasant, with the `audio_report/` to show it?

Fix z-fighting, popping, flickering, clipping, aliasing and motion discontinuities. Verify that rendering the same time twice gives the same image. Review the encoded video frame by frame every second, and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `every-sky.html` and `every-sky.mp4`
- the `ffprobe` resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the hook results: the fewest hue bins and the lowest brightness, in the first 5 s and overall
- the world table: gravity, pressure, Sun size, sky and river contents for each world
- the throw table: each world's flight time, range and peak height, and when the Enceladus ball lands
- the frame 0 brightness gap between Titan and Mars, in stops
- the loop check: the mean pixel difference between the last frame and frame 0, each Sun's motion, and how the soundtrack joins its start
- the live-page controls
- a 3–5 line summary
