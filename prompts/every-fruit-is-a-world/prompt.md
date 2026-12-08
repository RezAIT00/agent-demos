Create a single self-contained HTML file using three.js that renders "Every Fruit Is a World": a 40-second vertical film in which a knife cuts through fruit after fruit in slow motion, and every cut face is a living miniature world built from that fruit's real anatomy, in its own colours.

**The story.**
- A sunlit kitchen counter by an open window, late morning. A chef's knife moves in slow motion.
- It opens a kiwi, and the cut face is a rainforest. The green flesh is the canopy, the pale core is a misty crater lake with waterfalls pouring in, and the ring of black seeds is a ring of basalt stones where macaws nest.
- It opens a red dragonfruit: a dusk sea of magenta, where every black seed is a tiny volcanic islet with a lit village.
- It opens a watermelon. The red flesh is a sandstone desert of canyons and mesas, the black seeds are boulders, the white rind is a line of salt cliffs, and the green rind is the forest at the rim.
- A blood orange falls open on crimson and orange sunset dunes, in wedge-shaped valleys between white ridges, with a white citadel at the hub.
- A pomegranate is a ruby city of glowing, translucent towers: each aril is one tower, and its pale membranes are the streets.
- In the finale the whole fruit bowl lies cut open on the counter, and every half is a world.

Make it as mind-blowing as is physically possible: extremely detailed and extremely photorealistic, as if shot through a macro lens on a high-speed camera. And make it honest, following "The law" below.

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
  - Every sampled frame in the first 5 s needs at least 4 such bins and a mean value (brightness) of at least 0.35.
  - Every sampled frame after that needs at least 3 bins and a mean value of at least 0.30.
  - Save the per-frame results as `hook/colour.json` and a plot as `hook/colour.png`, and fix every second that fails.
- **The phone test.** Save frame 0 and the frame at 2.0 s, scaled down to 432×540, as `hook/phone_0s.png` and `hook/phone_2s.png`. Look at them at that size. If they are not instantly striking and readable, redesign the opening.
- **Vertical.** The film is 4:5 (1080×1350) so it fills a phone screen in the feed. Compose every shot for it: keep the hero in the upper two-thirds, and nothing important in the bottom 12%, where X lays its controls.
- **Photosensitivity.** No full-frame white flash, and nothing large flashing more than three times per second. Every brightness change is smooth. Save a plot of mean frame luminance over the whole film as `hook/luma.png`, and check it.

## The law

1. **Every world is the fruit's real anatomy, at true size.** Research each fruit's real structure and dimensions, and build the world from them, never on top of them:
   - **Kiwi** (*Actinidia deliciosa*, about 5–6 cm across): the pale columella core, the radiating rays, the ring of roughly 1,000 small black seeds in their locules, the green outer flesh and the hairy brown skin.
   - **Red dragonfruit** (pitaya, *Selenicereus*): magenta flesh evenly speckled with thousands of tiny black seeds, inside a leathery pink skin with green-tipped bracts.
   - **Watermelon:** the green striped rind, the white inner rind, and red flesh with its black seeds in their real elliptical rows.
   - **Blood orange:** 10–13 segments separated by white pith walls around a central pith axis, juice vesicles a few millimetres long, flesh mottled crimson and orange by anthocyanin, and a pitted peel with oil glands.
   - **Pomegranate:** several hundred arils, each about 1 cm, a seed inside a translucent ruby sac, packed in chambers separated by thin pale membranes inside a leathery red husk.
   - **The finale bowl** adds a fig, whose pink interior of tiny florets is a coral reef, a passion fruit, whose golden pulp and black seeds are a honey-gold lagoon, and a lime, whose vesicles are jade terraces.
   - Every terrain feature sits on a real tissue: the lake is the core, the rivers follow the rays, and the boulders are the seeds. Record the mapping for each fruit in `fruit/anatomy.md`, with the real dimensions and their sources.
2. **The worlds are at 1:1,000 scale.** A 1.7 m person is 1.7 mm tall, a macaw is under a millimetre and a palm tree about 2 cm. Everything living in them is made at that scale.
3. **Froude time.** Makers of miniature effects have long known that a 1:N miniature looks real when it is filmed √N times faster than real time, because water, waves, falling things and swinging things all scale that way under gravity.
   - The kitchen is filmed in 32× slow motion, about 1,900 fps. Since √1,000 ≈ 31.6, the worlds' waterfalls, waves, wingbeats and falling leaves then move exactly as they would at full size in real time.
   - So one clock rules everything. The knife, the juice and the falling halves follow real physics in 32× slow motion, with gravity at 9.81 m/s² on the physical clock, and the worlds' motion follows from the same clock by Froude scaling.
   - Show the calculation in `fruit/froude.md`, with a measured check: a waterfall's fall speed in the film against real life.
4. **The cut.**
   - A sharp chef's knife at a real cutting speed, about 0.3–1 m/s. The halves separate and fall under gravity, rotating as real halves do.
   - Juice pulls out into ligaments that break into droplets (the Rayleigh–Plateau instability), the droplets fly on ballistic paths, and the wet faces glisten.
   - Each world is already there when its face is revealed. The knife reveals it; it doesn't create it.

## The kitchen

- A bright, warm kitchen by an open window on a sunny late morning: a thick wooden chopping board with knife marks, teal glazed wall tiles, a copper pan, a jug of herbs, a linen cloth, a ceramic bowl of fruit, and blue sky and green leaves outside.
- Sunlight rakes across the counter, so the fruit glows from behind and every drop of juice sparkles.
- No labels, packaging, writing or brands anywhere.

## The worlds and their minutiae

Zooming in must always pay off. Test it by stopping a few millimetres from any face: nothing should look empty, blurry or generic.
- **The kiwi rainforest.** A dense, layered canopy with emergent trees, mist curling off the crater lake, waterfalls of juice over the core's rim, rivers along the rays, and the black seed-stone ring with macaws and their nests. A rope bridge, tiny gardens and huts, and rain in one corner from the juice spray.
- **The dragonfruit archipelago.** A calm magenta sea at dusk with hundreds of black islets, each with a few warm-lit houses. Jetties, boats with lanterns, lapping waves, the skin's bracts as green-tipped sea cliffs, and the first stars.
- **The watermelon desert.** Red canyons and mesas, a winding river of juice, hoodoos, a camel caravan and hot-air balloons. A road along the white salt cliffs, and the green forest at the rim.
- **The blood orange dunes.** Sunset dunes in crimson and orange with wind ripples, caravans and tents, paths along the white ridge walls, and the white citadel at the hub with domes and gardens.
- **The pomegranate city.** Glowing ruby glass towers, each with its seed visible inside like a lit core. People on the pale membrane streets, lanterns, bridges between the towers, and sunlight passing through the arils.
- **The bowl.** The fig's coral reef with tiny fish, the passion-fruit lagoon with boats, and the lime terraces with tea pickers.

## The look

- **The fruit itself must be indistinguishable from macro food photography:** translucent flesh with subsurface scattering, wet specular highlights, fine fibres and cell texture, beads of juice, and real skins (kiwi hairs, orange oil glands and pits, the pomegranate's husk).
- **Macro optics.** Use real thin-lens depth of field for the focal length, aperture and magnification of a 100 mm macro lens. Choose apertures so each world reads; the shallow focus is part of the beauty.

- **It must look like real footage from a real camera,** not a game, a CG demo or an illustration:
  - physically based materials everywhere, with measured or published optical values where they exist
  - a clear key light, a sky or environment generated in code for image-based light, soft shadows with contact shadows, and bounce light
  - a real lens: depth of field with real bokeh, computed from focal length, aperture and focus distance, plus subtle vignetting and chromatic aberration
  - deterministic motion blur from sub-frame accumulation, AgX or ACES tone mapping, fine film grain, and clean antialiasing (render at 1.5× or higher and downscale)
- **Never:** low-poly, flat-shaded, cel-shaded, toon, voxel or plastic looks, visible texture tiling, or identical copies. Vary every instance.

## The film, second by second

One continuous camera move with no cuts, 1080×1350 at 60 fps, exactly 40.000 s. Times are targets, ±0.5 s.

1. **The hook (0.0–3.0 s).** Frame 0 is an extreme macro of the knife's edge halfway through a backlit kiwi.
   - The two halves are just parting, and juice ligaments stretched across the gap catch the sun.
   - Through the gap we see the green rainforest and the misty white lake.
   - By 1.0 s one half has visibly tipped open and is swinging its world toward the lens.
2. **Into the kiwi (3.0–10.0 s).** The camera dives onto the face: over the canopy, through the mist, past the waterfalls into the crater lake, and along the seed-stone ring past the macaws.
3. **The dragonfruit (10.0–15.0 s).** Rising out, the camera finds the knife coming through a dragonfruit. The face opens on the dusk archipelago, and the camera skims between the lit islets.
4. **The watermelon (15.0–21.0 s).** A watermelon wedge splits. A fast flight through the red canyon, over the river and past the balloons, then up over the white cliffs and the green forest at the rim.
5. **The blood orange and the pomegranate (21.0–29.0 s).**
   - The orange's halves fall apart onto the board, and the camera sweeps over the sunset dunes to the white citadel.
   - Then the knife opens the pomegranate, and the camera flies between the glowing ruby towers.
6. **The bowl (29.0–36.0 s).** Pull back to the whole bowl and board. Every fruit is cut open, every face is a world, and the fig reef, the passion-fruit lagoon and the lime terraces are each glimpsed.
7. **The end (36.0–40.0 s).** The knife comes to rest on the board. One drop of juice falls in slow motion and lands in the kiwi's crater lake, sending a ring of waves across it. Hold.

## Sound

All synthesised in code and deterministic: seeded noise only, no samples, no speech and no text-to-speech.
- **The music:** bright, joyful and warm, for marimba, kalimba, pizzicato strings, nylon guitar and soft hand percussion, at about 96 bpm in A major. Each cut lands on a downbeat with a chord change.
- **Each world has its own colour in the music:**
  - birdsong and a soft waterfall for the kiwi
  - gentle waves for the dragonfruit
  - desert wind and a slow drum for the watermelon
  - warm low strings for the orange
  - soft, low-passed glassy bells for the pomegranate
- **The cuts:** a soft, low-passed whoosh and a gentle wet sound, never a sharp crunch or scrape.
- **The ending:** the drop lands with a soft, round, pitched plip on the final chord.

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
  - Drag to orbit the counter, and use the wheel to zoom from the whole bowl down to the 1:1,000 people.
  - Click any whole fruit in the bowl to cut it: the knife comes down, the halves fall open, and its world is there.
  - `T` replays the film and Space pauses.
- **Performance.**
  - At least 40 fps at 1080×1350 on this PC's GPU (an RTX 3090); name the GPU in NOTES.md. Scale explore mode's resolution dynamically if needed.
  - The page is ready within 20 seconds, with a thin loading ring as its only indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

1. **`every-fruit-is-a-world.html`** is the single self-contained file.
   - **Dependencies.** The only external one is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map.
     - Measured data tables may be embedded.
     - Every model, texture and sound is generated in code, with no downloaded models, images, HDRIs, fonts or audio.
   - Opened normally, the page is the live experience described above.
   - **With `?render=1`** it shows no UI and exposes three things:
     - `window.ready`, a promise that resolves when everything is built.
     - `window.renderAt(t)`, with time in seconds from 0 to 40. It poses the whole film and the camera at time `t` and renders exactly one frame, independent of the wall clock or previously rendered frames. The same `t` must give the same image.
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo (Float32 arrays or a WAV ArrayBuffer). It is rendered offline and deterministically.
2. **`every-fruit-is-a-world.mp4`** is rendered from that same file.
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
3. **`fruit/`** holds:
   - `anatomy.md`: each fruit's real structure and dimensions with sources, and which tissue became which terrain
   - `froude.md`: the time-scale calculation, and a measured check of a waterfall's fall speed in the film against real life
   - the cutting and juice physics notes
4. **`hook/`** holds `colour.json`, `colour.png`, `luma.png`, `phone_0s.png` and `phone_2s.png`, as described in "The hook".
5. **`audio_report/`** is the sound proof described above.
6. **`stills/`** holds 10–14 PNG frames extracted from the finished video, including:
   - frame 0, the kiwi rainforest up close, and a macaw on the seed-stone ring
   - the dragonfruit islets, the watermelon canyon, the blood orange citadel and the pomegranate towers
   - the whole bowl, and the final drop landing in the crater lake
7. **`NOTES.md`** records:
   - what you built, the law and its sources, with links
   - the hook measurements
   - the live-page controls, the exact render commands and the total build time

Inspect renders throughout the build and critique them harshly. Check each of these:
- Would a stranger scrolling X with the sound off stop on frame 0? Is the idea clear by 5 s, and does it keep getting better?
- Is every second vivid and many-coloured, with `hook/colour.json` to prove it?
- Does it look like real footage of an impossible subject, and not like a game or a CG demo?
- Is there any text anywhere, even a stray number? Check every still at full size.
- Is every world built on the fruit's real anatomy, and would a cook recognise each fruit instantly?
- Does the fruit look like real macro food photography, wet and translucent, and not like plastic?
- Does the water in the worlds move like real water at full size, as Froude scaling says it should?
- Wherever the camera stops, is there something worth seeing?
- Is the music beautiful, and is the sound clean and pleasant, with the `audio_report/` to show it?

Fix z-fighting, popping, flickering, clipping, aliasing and motion discontinuities. Verify that rendering the same time twice gives the same image. Review the encoded video frame by frame every second, and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `every-fruit-is-a-world.html` and `every-fruit-is-a-world.mp4`
- the `ffprobe` resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the hook results: the fewest hue bins and the lowest brightness, in the first 5 s and overall
- the Froude check, and a one-line summary of each fruit's anatomy-to-terrain mapping
- the live-page controls
- a 3–5 line summary
