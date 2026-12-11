Create a single self-contained HTML file using three.js that renders "Bubble World": a 40-second vertical film about a soap bubble that is a living planet. Its swirling rainbow skin is its geography, its storms are real soap-film hurricanes, and the tiny civilisation riding it has about eight seconds of real time before the world pops.

**The story.**
- **Frame 0.** A rainbow hurricane fills the frame: a vortex of magenta, gold, green and blue bands spiralling on a soap film. Along its arms, glittering cities ride the bands and fleets of sail-ships surf the colour currents.
- **The planet.** The camera pulls back. The bubble is a whole world:
  - continents and seas of interference colour
  - storm belts
  - mirror images of a sunny sky sliding over its skin
  - a polar cap of black film creeping down from the top, where the skin has grown too thin to show colour
- **The migration.** Gravity drains the world downward and the black cap spreads. Cities sail for the thick, warm equator, fleets race the currents, and two storms meet and merge.
- **The pop.** At the edge of the black cap a hole opens. In extreme slow motion the rim races around the planet. The film ahead of it flaps like a flag and throws off droplets, each carrying a glint of a city away like a seed.
- **The reveal.** The camera pulls back through the spray into a sunlit park. The bubble was one of dozens drifting from a child's wand. The camera catches a new bubble and dives into its skin, arriving at the same hurricane as frame 0.

Make it as mind-blowing as is physically possible: extremely detailed and photorealistic, like macro footage from a high-speed camera. And make it honest, following "The law". The inhabitants are the only invention; everything they ride is real physics.

## No text

- **On screen:** no captions, titles, labels, numbers or watermarks in the film or the live page.
- **On the live page:** icons only (a play triangle, a thin loading ring and unlabelled controls).
- **In the world:** nothing has writing, including invented scripts.
- **Check:** look at every still at full size.

## The hook

This film will be posted on X, where people decide in a second whether to stop scrolling.

**Frame 0** is the thumbnail and must be one of the three best images in the film. The rainbow hurricane fills most of the frame, sharp and already turning, with the cities on its arms. No fade from black, no title, no dark frame.

**Timing.**
- **By 1.0 s:** the vortex turns, a fleet surfs a colour band, and a city's lights catch the sun.
- **By 5.0 s:** the pull-back makes it clear the world is the skin of a soap bubble.
- **Throughout:** something new at least every 3 seconds, and a pop that tops the opening.

**Colour.** True thin-film colour against a bright, sunny park.
- **Measure:** sample every 6th frame in HSV, and count the 30° hue bins holding at least 3% of the pixels with saturation ≥ 0.35 and value ≥ 0.25.
- **First 5 s:** at least 4 bins and a mean value of at least 0.30.
- **After that:** at least 3 bins and a mean value of at least 0.25.
- **Save and fix:** save the results as `hook/colour.json`, and fix every second that fails.

**Phone test.** Save frame 0 and the 2.0 s frame at 432×540 as `hook/phone_0s.png` and `hook/phone_2s.png`, and look at them at that size. If they are not instantly striking, redesign the opening.

**Framing.** 4:5, with the hero in the upper two-thirds and nothing important in the bottom 12%.

**Photosensitivity.**
- No full-frame flash.
- Nothing large flashing more than three times a second.
- Only smooth brightness changes.
- The sun's glints stay small.

## The law

1. **The colours are computed, never painted.** A soap film is a thin layer of water (refractive index about 1.33). Its colour comes from interference between the light reflected off its front and back surfaces, including the half-wave phase shift at the outer one.
   - For each thickness and viewing angle, compute the reflected spectrum.
   - Integrate it against the incoming light using the CIE 1931 colour-matching functions.
   - Convert to linear sRGB with gamut mapping, and store the result as a thickness × angle lookup table.
   - The full real sequence must appear:
     - washed-out pastels where the film is a few micrometres thick
     - the vivid orders of magenta, blue, green and gold
     - silver-white
     - black below about 30 nm
   - Colours shift with viewing angle toward the planet's limb.
2. **The geography is the thickness.** Thicker film is sea (the deep, banded colours), thinner film is land (the brighter, paler orders), and black film is the dead polar cap.
   - Cities sit on land and fleets sail the seas.
   - As the film thins, sea becomes land and land becomes black, so the inhabitants must keep moving.
3. **Gravity drains the world.** Liquid flows down through the film: the bottom is thickest, with a small drop gathering at the very bottom, and the top thins first, where the black cap grows. Evaporation thins the film everywhere.
4. **The weather is real soap-film flow.** The colour bands are carried by a two-dimensional flow on the sphere, solved as a stream-function and vorticity field, not hand-animated noise, so the bands stretch, fold and marble as real films do.
   - The bubble drifts above a sun-warmed path, so its lower half is warmer and thermal convection drives its storms.
   - Published experiments on heated soap bubbles (Seychelles and colleagues, 2008; Meuel and colleagues, 2013) found single large vortices that form, wander and intensify like hurricanes. Read them, cite them, and make your storms follow their findings.
5. **The pop is real.** The hole opens in the thinnest film, at the edge of the black cap.
   - Its rim retracts at the Taylor–Culick speed, v = √(2σ / (ρh)), using:
     - the local thickness h
     - a published surface tension σ for soap solution, cited
     - the liquid's density ρ
   - The rim therefore speeds up through thin film and slows through thick.
   - The film ahead of the rim flaps, and the thickening rim sheds droplets, as published work on bursting soap films describes (cite it).
   - The whole pop takes milliseconds, so it plays in extreme slow motion, with a stated factor.
6. **Honest optics.** The bubble is nearly transparent, and its colours ride on Fresnel reflection, strongest at the limb.
   - Like a real bubble, it shows two mirror images of the world: an upright one from its convex front and an inverted one from the concave inside of its back.
   - The sun is a tiny bright glint.
7. **One clock.** One timeline rules everything:
   - mild slow motion for most of the film, so the flow reads
   - extreme slow motion for the pop
   - a factor that eases smoothly between them and never jumps

## The world

- **The bubble:** about 6 cm across, drifting slowly, gently wobbling and catching the sun.
- **The film:** about 1–2 µm thick near the bottom, down to black film at the top just before it pops.
- **The weather:** two or three storm vortices with spiral arms, fine marbled filaments, and one dominant hurricane, the one in frame 0.
- **The civilisation,** the one invention, lives at the film's scale:
  - cities a few millimetres across, built of slender towers like spun sugar and glass, with tiny lights
  - fleets of sail-ships and skimmers surfing the currents
  - convoys migrating away from the black cap
  - It never changes the physics: everything is carried by the real flow and must stay on habitable thickness.
- **The park:**
  - green grass, flowers and a sunlit path
  - dappled trees under a deep blue sky
  - a child seen from a few metres away, backlit, blowing a stream of bubbles from a wand
  - dozens of drifting bubbles, each with its own colours

## The look

- **Real footage.** Macro photography with a real, shallow depth of field and bokeh, computed from focal length, aperture and focus distance.
- **The pop** is shot with high-speed-camera crispness.
- **The park** is bright and sunny, under soft sky light.
- **Rendering.**
  - Physically based shading.
  - Motion blur from sub-frame accumulation.
  - AgX or ACES tone mapping.
  - Fine grain.
  - Clean antialiasing: render at 1.5× or higher and downscale.
- **Never** toon, flat or plastic, and no "rainbow gradient" fakery. Every colour on the bubble comes from the thickness field and the lookup table.

## The film, second by second

One continuous camera move with no cuts, 1080×1350 at 60 fps, exactly 40.000 s. Times are targets, ±0.5 s.

1. **0.0–5.0 s, the hook.**
   - Frame 0 is the hurricane with its cities.
   - The camera drifts along an arm past a city as a fleet surfs a gold band.
   - It pulls back until the whole bubble planet hangs in the sunlight, with the park reflected across it.
2. **5.0–13.0 s, the planet.**
   - The camera orbits the globe: the storm belts, the black cap at the top, and the deep-coloured seas at the bottom.
   - The two mirror images of the sky slide over the skin.
3. **13.0–24.0 s, the migration.**
   - Close passes over cities packing up and convoys sailing for the equator, as the bands drain downward and the black cap spreads.
   - Two storms meet and merge.
4. **24.0–32.0 s, the pop.**
   - The film tears at the edge of the black cap.
   - In extreme slow motion the rim races around the planet, with flapping film ahead of it and a crown of droplets flying off, each carrying a glint of a city.
5. **32.0–40.0 s, the reveal.**
   - The camera pulls back through the droplets into the park: the child, the wand, dozens of bubbles.
   - It catches a new bubble and dives into its skin, settling exactly on frame 0. The last frame matches frame 0.

## Sound

All synthesized in code and deterministic. Use seeded noise only: no samples, no speech and no text-to-speech.

- **The score.** A delicate original score of celesta, glass harmonica, harp and soft strings, whose harmony follows the colours.
  - Each interference order the camera dwells on brings its own chord, all in one key, so the harmony moves as the bands drain past.
  - Where the film turns black, the music thins almost to silence.
- **The storms:** soft swells of air.
- **The pop:** a soft, designed hit, never a crack, followed by droplets as tiny pitched glints in the key.
- **The park:** distant birds and children, low-passed and quiet.
- **The loop:** the music lands on the downbeat of its own first bar, so the film loops seamlessly.

**The sound must be pleasant.** People hear this loud on phones and earbuds, and nobody can listen during the build, so design it on purpose:
- **Harmony:** consonant and warm.
- **Envelopes:** attacks and releases of at least a few milliseconds.
- **Brightness:** low-pass bright oscillators, and use no raw square or sawtooth waves.
- **Highs:** no steady tone above 2 kHz for more than half a second, and no harsh 2–5 kHz resonance. The glassy sounds stay soft.
- **Lows:** sub-bass below 60 Hz only for the pop.
- **Loudness:** −14 LUFS integrated (±1), true peak at or below −1 dBTP, and no clipping.
- **Report:** save ffmpeg's `ebur128=peak=true` summary as `audio_report/loudness.txt` and a spectrogram as `audio_report/spectrogram.png`. Fix any steady high tones or clicks it shows.

## The live page

- **Start.** One soft play icon. A click plays the film in real time with sound, in a centred 4:5 frame.
- **Explore mode** starts when the film ends, or on `E`:
  - Drag to orbit the bubble. The wheel zooms continuously from the park down to the film's surface.
  - Click the film to stir a new storm.
  - `H` warms the path below, strengthening the convection.
  - `P` pops the bubble in slow motion, and `N` blows a new one.
  - `Up` and `Down` change the speed of time.
  - `T` replays the film, and Space pauses.
- **Performance.** At least 40 fps at 1080×1350 on this PC's GPU (name it in NOTES.md). The page is ready within 20 s, with a thin loading ring.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, art, sound, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it, even to fetch a web page. Use your own tools.

1. **`bubble-world.html`**, one self-contained file.
   - The only external dependency is three.js (core plus `examples/jsm`), at an exact pinned version from jsDelivr or unpkg, loaded via an import map.
   - Measured data tables, such as the colour-matching functions, may be embedded. Everything else is generated in code: no downloaded models, images, HDRIs, fonts or audio.
   - With `?render=1` it shows no UI and exposes:
     - `window.ready`, a promise that resolves when everything is built.
     - `window.renderAt(t)`, for t from 0 to 40 s, which poses everything and renders exactly one frame. It must not depend on the wall clock or on earlier frames, so the same t always gives the same image. Precompute the flow, or make it a pure function of time.
     - `window.renderAudio()`, a promise for the full 48 kHz stereo soundtrack, rendered offline and deterministically.
2. **`bubble-world.mp4`**, rendered from that file.
   - **Format:** 1080×1350, 60 fps, exactly 40.000 s (2400 frames).
   - **Video:** H.264 High, yuv420p, BT.709, CRF 16 or lower, `-movflags +faststart`.
   - **Audio:** AAC-LC, 48 kHz stereo, 320 kb/s, from `renderAudio()`.
   - **Capture:**
     - Capture frames at `t = frame / 60`, driving the machine's Chrome or Edge with a locally installed `playwright-core` or `puppeteer-core`, and pipe them into ffmpeg.
     - Never screen-record in real time. Make the capture resumable in chunks.
     - Check that `WEBGL_debug_renderer_info` is not SwiftShader. If it is, try `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`, or run headed.
     - Render at 1.5× or higher and downscale.
   - Verify with `ffprobe`.
3. **`film/`**
   - `thickness.md`: the interference model, the illuminant, the colour pipeline, and a swatch image of thickness against colour.
   - `vortex.md`: the drainage and flow model, its parameters, and the published vortex findings it follows, with sources.
   - `pop.md`: σ, h, the rim speeds, the burst duration, the droplet sizes, the slow-motion factor and the time factor at every second of the film, with sources.
4. **`hook/`:** `colour.json`, `phone_0s.png` and `phone_2s.png`.
5. **`audio_report/`:** `loudness.txt` and `spectrogram.png`.
6. **`stills/`:** 8–10 frames, including:
   - frame 0
   - the whole planet with its black cap
   - a city and a fleet up close
   - the storms merging
   - two moments of the pop
   - the park with the child
   - the last frame beside frame 0
7. **`NOTES.md`:**
   - what you built
   - the physics, with sources
   - the hook measurements
   - the controls
   - the render commands
   - the total build time

**Critique your renders harshly throughout the build.** Check each of these:
- Would a stranger stop scrolling on frame 0?
- Is it clear by 5 s that the world is a soap bubble?
- Are the colours true thin-film colours, in the real order, with black where the film is thinnest?
- Does the flow marble like a real soap film, and does the hurricane read as a storm?
- Does the pop look like a high-speed film of a real bubble bursting?
- Does it look like real macro footage?
- Is there any text?

**Fix and verify.**
- Fix z-fighting, popping, aliasing, flicker and motion jumps.
- Confirm that rendering the same t twice gives the same image.
- Review the encoded video every second, and watch it through at full speed.

**In your final reply, give:**
- both absolute paths
- the `ffprobe` resolution, fps, frame count, duration, file size and audio stream
- the loudness and true peak
- the fewest hue bins and the lowest brightness, for the first 5 s and overall
- the film thickness range, the rim speed range and the slow-motion factor at the pop
- the mean pixel difference between the last frame and frame 0
- the controls
- a 3–5 line summary
