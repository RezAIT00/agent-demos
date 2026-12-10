Create a single self-contained HTML file using three.js that renders "Spectrum Slices": a 40-second vertical film in which a sunbeam strikes a giant glass prism above a sea of clouds and fans out into the spectrum, and each band of colour is a land.

**The story.**
- Morning, high above a sea of white clouds. A beam of white sunlight strikes a cathedral-sized glass prism and fans out into seven bands that fall on the clouds as a vast, rainbow-coloured fan of lands stretching to the horizon:
  - **red:** a sandstone desert of canyons and arches, with hot-air balloons
  - **orange:** a maple forest in full autumn, with a village
  - **yellow:** a thin, bright strip of sunflowers and ripe wheat, with a windmill
  - **green:** a jungle with waterfalls, parrots and an overgrown temple
  - **blue:** a tropical sea with islands, whales and sailboats
  - **indigo:** a city in permanent twilight, glittering with lights and trains
  - **violet:** lavender fields, wisteria and jacaranda trees below purple mountains
- The camera dives along the fan, crossing from land to land.
- At the end it rises back to the prism and flies straight through the glass, where the white beam splits into colours around the lens, and comes out where it began.

Make it as mind-blowing as is physically possible: extremely detailed and extremely photorealistic, like an aerial film of real places. And make it honest, following "The law" below.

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
  - Every sampled frame in the first 5 s needs at least 5 such bins and a mean value (brightness) of at least 0.35.
  - Every sampled frame after that needs at least 4 bins and a mean value of at least 0.30.
  - Save the per-frame results as `hook/colour.json` and a plot as `hook/colour.png`, and fix every second that fails.
- **The phone test.** Save frame 0 and the frame at 2.0 s, scaled down to 432×540, as `hook/phone_0s.png` and `hook/phone_2s.png`. Look at them at that size. If they are not instantly striking and readable, redesign the opening.
- **Vertical.** The film is 4:5 (1080×1350) so it fills a phone screen in the feed. Compose every shot for it: keep the hero in the upper two-thirds, and nothing important in the bottom 12%, where X lays its controls.
- **Photosensitivity.** No full-frame white flash, and nothing large flashing more than three times per second. Every brightness change is smooth. Save a plot of mean frame luminance over the whole film as `hook/luma.png`, and check it.

## The law

1. **The prism is real.** An equilateral prism (apex 60°) of dense flint glass, such as Schott SF11, set near minimum deviation for the sunbeam.
   - Compute each wavelength's refractive index from the glass's published Sellmeier coefficients, then trace the beam through both faces with Snell's law to get each wavelength's exit angle.
   - The sunbeam is not a point: the sun is 0.53° wide, so each colour band has softly blurred edges. Model that.
2. **The bands are honest.** Use these band edges: red 620–700 nm, orange 590–620, yellow 570–590, green 495–570, blue 450–495, indigo 425–450, violet 380–425.
   - Each land is exactly as wide as its band's angular spread at its distance from the prism.
   - Dispersion is stronger at short wavelengths. So in a real prism spectrum the blue and violet are spread widest and red is compressed, and yellow, only 20 nm wide, is the narrowest land of all. Show this; it is the honest detail that proves the film is real.
   - Write the full table in `optics/dispersion.md`.
3. **Each land is lit by its own band.** The band's light from the prism is each land's key light, plus a faint natural skylight fill so nothing is purely monochrome. Where two bands meet, their light blends across the soft edge.
4. **The music is the light, transposed.** Visible light spans almost exactly one octave of frequency, from about 400 THz (red) to about 790 THz (violet).
   - Divide each band's centre frequency by 2⁴⁰ to bring it down 40 octaves into hearing (around 400–700 Hz), and take the nearest note of equal temperament. That note is the band's musical root.
   - So the music modulates upward, band by band, as the camera crosses from red to violet. Record the table in `optics/notes.md`.

## The lands and their minutiae

Each land sits on the clouds like a floating, thick-edged slice of earth, with soil and rock strata at its cut edges and waterfalls spilling off into the clouds. The bands' edges are straight, as the light makes them.

Zooming in must always pay off. Test it by stopping a few metres above the ground anywhere: nothing should look empty, blurry or generic.
- **Red.** Canyons, arches and hoodoos in red sandstone, a winding river, hot-air balloons, a camel caravan, and a cliff village with terraced gardens.
- **Orange.** Maples in full autumn colour, a village of timber houses, smoke from chimneys, a pumpkin harvest, foxes and a winding road.
- **Yellow.** Sunflowers and wheat with a combine harvester cutting a path, a windmill, bees and a farmhouse.
- **Green.** Rainforest canopy, mist, a tall waterfall, a vine-covered temple, parrots and a river with canoes.
- **Blue.** Turquoise shallows over coral, islands with palms, humpback whales breaching, sailboats, and a lighthouse with no writing.
- **Indigo.** A twilight city of towers with lit windows, trains on viaducts, bridges, rivers of headlights and neon glow without words.
- **Violet.** Lavender rows, wisteria tunnels, jacaranda avenues, a stone monastery, and purple mountains with snow.

## The prism and the sky

- The prism is flawless optical glass about 100 m tall, floating level above the clouds with no supports.
- The sunbeam reaches it as a visible shaft through slightly hazy air. Its entry and exit faces show bright Fresnel reflections and caustics, and the glass refracts the clouds behind it.
- A clear, deep blue sky above the bright sea of clouds, with a low morning sun.

## The look

- Each land must look like a real aerial photograph of a real place, in the light of its colour.
- The fan, seen from above, is the most colourful image imaginable, so keep it crisp and saturated, never washed out by haze.

- **It must look like real footage from a real camera,** not a game, a CG demo or an illustration:
  - physically based materials everywhere, with measured or published optical values where they exist
  - a clear key light, a sky or environment generated in code for image-based light, soft shadows with contact shadows, and bounce light
  - a real lens: depth of field with real bokeh, computed from focal length, aperture and focus distance, plus subtle vignetting and chromatic aberration
  - deterministic motion blur from sub-frame accumulation, AgX or ACES tone mapping, fine film grain, and clean antialiasing (render at 1.5× or higher and downscale)
- **Never:** low-poly, flat-shaded, cel-shaded, toon, voxel or plastic looks, visible texture tiling, or identical copies. Vary every instance.

## The film, second by second

One continuous camera move with no cuts, 1080×1350 at 60 fps, exactly 40.000 s. Times are targets, ±0.5 s.

1. **The hook (0.0–3.0 s).** Frame 0 is the money shot: above and behind the prism, the sunbeam entering the glass, and the seven-coloured fan of lands spreading below toward the horizon. By 1.0 s the camera is diving past the prism's edge, a soft sun flare passing over the lens, and the fan sweeps open to its full width.
2. **Red and orange (3.0–9.0 s).** A low flight through the red canyon past the balloons, then across the band edge into the orange autumn forest and over the village.
3. **Yellow (9.0–12.0 s).** The thin bright strip of sunflowers and wheat, the combine and the windmill, crossed in a few seconds.
4. **Green (12.0–19.0 s).** Into the jungle: canopy, mist, the waterfall, the temple and the parrots.
5. **Blue (19.0–25.0 s).** Out over the sea: shallows, islands, sailboats, and a whale breaching right beside the camera.
6. **Indigo and violet (25.0–33.0 s).** The twilight city with its trains and lights, then the lavender fields, the wisteria and the purple mountains.
7. **Through the prism (33.0–40.0 s).** The camera rises and turns back to the prism, flies into the glass, and inside it the white beam splits into colours around the lens. It comes out the far side into almost exactly the framing of frame 0, so the film loops.

## Sound

All synthesised in code and deterministic: seeded noise only, no samples, no speech and no text-to-speech.
- **The music:** one warm, hopeful theme at about 90 bpm that changes key and instruments as the camera crosses the bands. Each band's root is set by "The law":
  - **red:** cello, warm low strings and soft frame drums
  - **orange:** acoustic guitar and a warm accordion pad
  - **yellow:** marimba
  - **green:** wooden flutes, birdsong and soft percussion
  - **blue:** harp and gentle waves
  - **indigo:** a soft electric piano
  - **violet:** a wordless choir pad
- **Every modulation is smooth,** prepared by a shared chord, never jarring. Keep it consonant even as the key rises.
- **Inside the prism,** all the instruments play together in one full, warm chord, which resolves as the camera comes out.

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
  - Drag to orbit, and use the wheel to zoom from the whole fan down to street level in any land.
  - Drag the prism to turn it: the fan sweeps across the lands as the deviation changes, following the real optics.
  - `G` cycles through glasses with weaker and stronger dispersion, and the fan narrows or widens honestly.
  - Click any band to fly down into it.
  - `T` replays the film and Space pauses.
- **Performance.**
  - At least 40 fps at 1080×1350 on this PC's GPU (an RTX 3090); name the GPU in NOTES.md. Scale explore mode's resolution dynamically if needed.
  - The page is ready within 20 seconds, with a thin loading ring as its only indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

1. **`spectrum-slices.html`** is the single self-contained file.
   - **Dependencies.** The only external one is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map.
     - Measured data tables may be embedded.
     - Every model, texture and sound is generated in code, with no downloaded models, images, HDRIs, fonts or audio.
   - Opened normally, the page is the live experience described above.
   - **With `?render=1`** it shows no UI and exposes three things:
     - `window.ready`, a promise that resolves when everything is built.
     - `window.renderAt(t)`, with time in seconds from 0 to 40. It poses the whole film and the camera at time `t` and renders exactly one frame, independent of the wall clock or previously rendered frames. The same `t` must give the same image.
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo (Float32 arrays or a WAV ArrayBuffer). It is rendered offline and deterministically.
2. **`spectrum-slices.mp4`** is rendered from that same file.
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
3. **`optics/`** holds:
   - `dispersion.md`: the glass's Sellmeier coefficients and source, and a table of each band's wavelength range, its refractive indices, its exit angles, its angular width and the resulting width of its land
   - `dispersion.png`: deviation against wavelength, with the band edges marked
   - `notes.md`: the light-to-note table, from each band's centre frequency to its musical root
4. **`hook/`** holds `colour.json`, `colour.png`, `luma.png`, `phone_0s.png` and `phone_2s.png`, as described in "The hook".
5. **`audio_report/`** is the sound proof described above.
6. **`stills/`** holds 10–14 PNG frames extracted from the finished video, including:
   - frame 0, and the fan sweeping to full width
   - the red canyon with its balloons, the orange forest, the thin yellow strip of sunflowers, the green jungle and waterfall
   - the blue ocean with the whales, the indigo city, the violet lavender
   - inside the prism with the beam splitting around the lens, and the final frame
7. **`NOTES.md`** records:
   - what you built, the law and its sources, with links
   - the hook measurements
   - the live-page controls, the exact render commands and the total build time

Inspect renders throughout the build and critique them harshly. Check each of these:
- Would a stranger scrolling X with the sound off stop on frame 0? Is the idea clear by 5 s, and does it keep getting better?
- Is every second vivid and many-coloured, with `hook/colour.json` to prove it?
- Does it look like real footage of an impossible subject, and not like a game or a CG demo?
- Is there any text anywhere, even a stray number? Check every still at full size.
- Are the band widths honest: violet and blue the widest, yellow the narrowest?
- Does the prism look like real glass, refracting and reflecting the clouds and sky, with real caustics where the beam enters and leaves?
- Does each land look like a real place in the light of its colour, and not a tinted toy?
- Wherever the camera stops, is there something worth seeing?
- Is the music beautiful, and is the sound clean and pleasant, with the `audio_report/` to show it?

Fix z-fighting, popping, flickering, clipping, aliasing and motion discontinuities. Verify that rendering the same time twice gives the same image. Review the encoded video frame by frame every second, and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `spectrum-slices.html` and `spectrum-slices.mp4`
- the `ffprobe` resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the hook results: the fewest hue bins and the lowest brightness, in the first 5 s and overall
- the band table: each band's wavelength range, angular width and land width, and the musical root of each band
- the live-page controls
- a 3–5 line summary
