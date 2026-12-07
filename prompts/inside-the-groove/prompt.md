Create a single self-contained HTML file using three.js that renders "Inside the Groove": a 60-second film, the sequel to "Music Box City", about a city that lives inside a song.

A vinyl record's groove is a canyon, and its walls are the sound: every bend and ripple in them is the music, cut in stereo, one channel on each wall. Here a civilisation of microscopic citizens has built its city on the flat lands between the canyons of an old record that hasn't been played in decades. Tonight someone has lowered the needle. A colossal diamond is coming down the lead-in groove toward the city, and when it reaches the place where the music begins, the song they have always lived inside will finally be heard. Only at the end does the camera pull back, and speed up through time, to reveal a turntable in a lamp-lit room on a rainy night.

Make it as mind-blowing as is physically possible: extremely detailed, extremely photorealistic and true to real record physics. At citizen scale it must feel like aerial footage of a real canyon city. At the end it is a warm, intimate interior.

## Scale

- Build the record at a fixed 1:1,000,000 scale and work in "citizen metres": 1 µm becomes 1 m.
- Use published values for a 12-inch 33⅓ rpm stereo LP and a modern elliptical stylus. Record each value with its source in NOTES.md. Typical values, and what they become:
  - **The groove:** a 90° V with a small rounded bottom, about 40–80 µm wide at the top and 25–40 µm deep. It becomes a canyon 40–80 m wide and 25–40 m deep.
  - **The groove pitch:** variable, about 50–150 µm. It becomes 50–150 m between canyon centres, so the lands between canyons are flat plateaus tens of metres wide. That is where the city stands.
  - **The record:** about 300 mm across, which becomes a disc 300 km across.
    - Its single spiral groove runs from the lead-in at the outer edge to the run-out near the label, tens of thousands of kilometres long.
    - The outer edge is a bevelled cliff, the paper label at the centre is a plain of matted fibres, and the spindle hole is a pit 7 km wide.
  - **The stylus:**
    - The diamond tip's contact radii are about 5–8 × 15–18 µm, becoming a faceted diamond about 15 m across where it touches the walls.
    - The diamond shank, a fraction of a millimetre, becomes a crystal tower hundreds of metres wide and up to a kilometre tall.
    - It hangs from a cantilever tube several millimetres long: a metal beam 5–7 km long, angled down from the sky.
    - The tracking force, about 2 g, presses the tip into the vinyl at pressures of hundreds of megapascals.
  - **A citizen:** 1.7–1.8 m tall, the size of a bacterium (1.7 µm). Doors are 2.2 m and railings 1.1 m.
  - **Dust:** dust grains of 1–50 µm are boulders of 1–50 m, a fallen hair is a log 70 m thick, and a fingerprint smudge is an oil lake.
- **The waveform at this scale.**
  - At the outer edge the groove moves at about 0.5 m/s in reality, so a 1 kHz tone has a wavelength of about 0.5 mm: a 500 m ripple along the canyon.
  - Treble becomes fine corrugation on the walls, and bass becomes kilometre-long bends.
  - Real modulation amplitudes are micrometres: metres here. Do not exaggerate them. Grazing light makes them read.

## The record is real

- **The song.** Compose an original song, synthesised in code:
  - a warm, bittersweet instrumental ballad, with piano, upright bass, brushed drums, vibraphone and soft strings
  - a melody a person could hum after one listen
  - it opens with a single resonant chord
  - it must not be any existing song or recording
  - it sounds like a lovingly made vintage record
- **Cut the record in code** as a real cutting lathe would:
  - Apply RIAA pre-emphasis to the mix.
  - Cut it in the 45/45 stereo system: each groove wall carries one channel, so lateral motion is the sum of the channels and vertical motion is the difference.
  - Cut with variable pitch, a lead-in groove of a few revolutions with no music, and the music starting at a precise point on the spiral.
- **The geometry of the record.** The canyon geometry is that cut, at true scale, with nothing exaggerated or invented.
- **The canyon walls.** Each wall's ripples are its own channel's waveform, so the two walls are visibly different wherever the stereo image is wide.
- **The music's first chord.** The point where the lead-in groove's smooth walls suddenly erupt into rippled cliffs is the first chord. The citizens call it the Edge of the Song.
- **Dust on the record.** Place dust grains and fibres in and near the groove where the camera will see them. They are boulders in the city.
- **Play the record in code.**
  - Trace the groove with the real elliptical stylus geometry, including tracing distortion.
  - Convert the tip motion to the two channels and apply RIAA de-emphasis.
  - The dust in the groove makes real clicks at the moment the tip meets each grain, which is the record's surface noise.
  - Every note of the song heard in the film is decoded from the same geometry the camera flies over.
  - Report the decoded signal's agreement with the original mix (signal-to-noise and distortion), and compare their spectrograms.

## The city

The city lives on the lands, the flat plateaus between canyons. The stylus touches only the groove walls, never the lands, so the city is safe beside the canyon as the needle passes.

- **The ribbon city.** One continuous city follows the spiral of land for hundreds of kilometres, a few dozen metres wide, curving gently to the horizon. Parallel ribbons are visible on either side, across the canyons.
- **Places:**
  - terraced houses carved from the glossy black vinyl, and cliff dwellings on the upper canyon walls above the stylus's reach
  - bridges and cable lines across the canyons, markets, plazas and lantern-lit streets
  - quarries in old dust boulders, gardens of lint, and an observatory facing the label
  - signs in an invented script
  - monuments at the Edge of the Song
- **Life:**
  - thousands of citizens with articulated walk cycles, and children and dogs
  - lanterns, festival banners and kites in the slow air
  - crowds gathering on the cliff edges, with lanterns, to watch the Passing
- **Materials of their world:**
  - The vinyl is a glossy, near-black, slightly translucent polymer with fine stress marks, and the walls are polished by old plays.
  - Dust boulders are mineral and organic grains, and fibres are fallen logs of cotton and hair.
  - Static charge holds the dust in place.
- **Minutiae.** Zooming in must always pay off. Every part of the city shows at least these, plus much more of your own:
  - laundry lines, rooftop gardens and lit windows
  - stairs carved down the canyon walls to the stylus's high-water mark
  - warning markers along the wall, a lantern procession, and street vendors
  - a dog chasing a lint ball, citizens with telescopes, and a child on a railing
  - old scars on the walls from past plays, worn smooth

Test this by stopping 5–30 m from the surface at several points. No spot should look empty, blurry or generic.

## Light and time

- **Light.** The room's single warm lamp is the sun, low over the record's horizon.
  - The black vinyl throws long specular streaks across the city.
  - The night room is the dark sky, and dust motes drift through it like distant clouds.
  - City lanterns glow warm against the black.
- **Time.** At citizen scale, the needle really moves at about 500 km/s. Show the citizen-scale scenes in honest slow motion of about 10,000×, so the stylus passes like a mountain-sized train.
  - A small, tasteful label in the lower corner states the slow-motion factor while it applies, for example `10,000× slow motion`.
  - The film's climax ramps time smoothly back to real speed.
  - Plan the timing so the needle reaches the Edge of the Song exactly when time reaches 1×. The ramp happens over the lead-in, so the music begins at its true pitch on the first chord.

## The film, second by second

One continuous camera move with no cuts, 1920×1080 at 60 fps, exactly 60.000 s. Times are targets, ±0.5 s.

1. **The Passing (0.0–3.0 s). This is the hook.**
   - Frame 0 is already in motion and is a striking image on its own, because X uses it as the thumbnail.
     - At canyon level, the colossal diamond stylus comes down the lead-in groove like a glowing faceted mountain. The cantilever is a beam vanishing into the dark sky.
     - Dust boulders burst ahead of it. On the cliff edge in the foreground, citizens hold lanterns.
   - The caption `This canyon is a song.` is on screen from frame 0 and gone by 3.0 s.
     - Clean white type from the system font stack, in the upper third, large enough to read on a phone, with a soft shadow and no box.
2. **The city (3.0–15.0 s).**
   - Rise from the canyon over the ribbon city: the spiral lands curving to the horizon, the parallel canyons, the lights.
   - In the distance: the label's fibre plain, the record's edge cliff, and the lamp-sun low and gold.
3. **The Edge of the Song (15.0–28.0 s).**
   - Fly ahead of the needle along the canyon to the point where the smooth lead-in walls erupt into the rippled cliffs of the first chord, with its monuments.
   - Skim the left and right walls 5 m away. Show their different ripples, the glossy vinyl and the fine dust.
4. **The needle (28.0–40.0 s).**
   - Return to meet the stylus and ride beside it as it passes the city.
   - Show the diamond's facets refracting the lanterns, and the contact patches pressing the walls.
   - The vinyl flexes elastically and recovers behind it, and dust boulders shatter into the click you'll hear later.
   - The cantilever soars overhead and the crowds watch from the edges.
5. **The ramp (40.0–50.0 s).**
   - Time starts to speed up. The needle pulls away into a streak, the canyon begins to stream, and the city blurs into motion lines.
   - The camera rises up the diamond shank, the cantilever and the cartridge body.
   - At exactly 1×, the needle crosses the Edge of the Song and the song begins.
6. **The reveal (50.0–60.0 s).**
   - Pull back past the headshell and the tonearm to an old turntable on a wooden sideboard, in a lamp-lit living room on a rainy night.
   - Show the room:
     - rain on the window and the record sleeve leaning against the wall, with an original design and an invented artist and title
     - a cup of tea and a warm lamp
   - The record turns, the song plays, and the city is now just a faint sheen on the grooves.
   - Hold still for the last second.

## Sound

All synthesised in code and deterministic: seeded noise only, no samples, no speech and no text-to-speech.

- **At citizen scale (0–40 s):**
  - the city's soundscape: soft wind in the canyons, a wordless crowd murmur, lantern chimes and footsteps on vinyl
  - the citizens' own festival music for the Passing: a gentle wordless choir with chimes, in the same key as the song, so it can hand over to it
  - the needle passing as a deep, warm, rolling rumble, felt more than heard, with soft cracks as dust boulders break
- **The ramp (40–50 s):** the decoded lead-in groove's surface noise rises from below hearing into a soft, warm crackle as time speeds up, under a swelling bridge in the citizens' music.
- **The song (from the Edge of the Song):** the decoded record, playing at true pitch, warm and close.
- **At room scale:** it blends into a small turntable playing in a quiet room, with the record's soft crackle and rain on the window.
- **Every click lands on the frame** the stylus meets its dust grain.

## The sound must be pleasant

People will hear this on phones and earbuds, often loud. Nobody can listen during the build, so design for a pleasant sound on purpose, and prove it with measurements.

- **Musical and warm.** Use consonant harmony, gentle voice leading and a melody worth humming. Every effect sits in the song's key or is unpitched.
  - No dissonant clusters, detuned beating, sirens, alarms, horror drones or "sci-fi" bleeps.
- **Soft edges.**
  - Every sound has an attack and a release of at least a few milliseconds, so nothing clicks unintentionally.
  - Long sounds fade in and out, and transients are rounded.
  - Bright oscillators are low-passed. No raw square or sawtooth waves.
  - The record's crackle is soft, sparse and warm: rounded, low-passed clicks, never harsh, and no more than a few audible clicks a second.
- **Nothing piercing.**
  - No steady tone above 2 kHz that lasts longer than half a second.
  - No resonant peaks in the harsh 2–5 kHz band, and no hiss bed.
  - The top end stays airy and quiet.
- **A balanced low end.**
  - The bass supports the mix and never booms. Watch the needle rumble and the upright bass.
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

## Look and realism

- **Materials:** physically based, with procedural detail generated in code:
  - **The record:** vinyl with its true gloss and faint translucency, the paper label's fibres and printed ink.
  - **The stylus assembly:** the diamond with real refraction, dispersion and total internal reflection, the aluminium or boron cantilever, the cartridge body and the headshell.
  - **The room:** the wooden turntable plinth, the felt mat, chrome, rain-streaked glass, a ceramic cup and a linen lampshade.
  - **The city:** carved vinyl, lantern glass, cloth and rope.
- **Light and finish:**
  - soft lamp-sun shadows that stay sharp at street level
  - ambient occlusion and aerial perspective through the room's dusty air
  - ACES or AgX tone mapping and restrained bloom on lanterns, the diamond and the chrome
  - depth of field only at room scale
  - deterministic motion blur from sub-frame accumulation, essential during the ramp
  - fine film grain and clean antialiasing
- **Avoid:** tilt-shift blur and toy-like saturation until the reveal. Everything at citizen scale is aerial cinematography of a real canyon city.
- **Precision:** about six orders of magnitude separate a citizen and the room. Use floating origins, scale bands with continuous hand-offs, and logarithmic depth or per-shot near and far planes, so nothing jitters, z-fights or pops.
- **Photosensitivity:** no full-frame white flashes, and nothing large strobing more than three times a second. Watch the streaming canyon during the ramp.

## The live page

- Opened normally, the page shows one minimal line, "Click to play", then plays the film in real time with sound.
- When the film ends, or on `E`, it switches to explore mode:
  - Drag to orbit.
  - The wheel zooms smoothly toward the point under the cursor, from the room down to street level on the lands. Close to the surface, the camera rides with the record so the streets don't stream past.
  - Space starts and stops the turntable, with real spin-up and spin-down times. The pitch glides honestly.
  - **Scratching:** dragging the record by hand moves it, and the audio is decoded live from the groove at the hand's speed and direction.
  - A time-scale slider runs from real time to 10,000× slow motion.
  - `T` replays the film.
- Performance: at least 40 fps at 1920×1080 on an RTX 3090. The page is ready within 20 seconds and shows a minimal loading indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

1. **`inside-the-groove.html`** is the single self-contained file.
   - **Dependencies.** The only external one is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map.
     - Every model, texture, sound and piece of lettering is generated in code, with no downloaded models, images, HDRIs, fonts or audio.
     - Text uses system fonts.
   - Opened normally, the page is the live experience described above.
   - **With `?render=1`** it shows no UI and exposes three things:
     - `window.ready`, a promise that resolves when everything is built.
     - `window.renderAt(t)`, with time in seconds from 0 to 60. It poses the whole film, camera, captions and labels at time `t` and renders exactly one frame, independent of the wall clock or previously rendered frames. The same `t` must give the same image.
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo (Float32 arrays or a WAV ArrayBuffer). It is rendered offline and deterministically.
2. **`inside-the-groove.mp4`** is rendered from that same file.
   - **Format:** 1920×1080, 60 fps, exactly 60.000 s (3,600 frames).
   - **Video:** H.264 High, yuv420p, CRF 16 or lower, `-movflags +faststart`.
   - **Audio:** AAC-LC, 48 kHz stereo, 320 kb/s, taken from `renderAudio()` and exactly as long as the video.
   - **Capture:**
     - Capture frames at `t = frame / 60` by driving the machine's browser with locally installed `playwright-core`. Call `renderAt` for each frame and pipe the frames into ffmpeg.
     - Never screen-record in real time.
     - Make the capture resumable in chunks.
   - Verify that WebGL runs on the real GPU with `WEBGL_debug_renderer_info`.
   - Render at 1.5× resolution or higher and downscale for crisp edges.
   - Verify the output with `ffprobe`.
3. **`record/`** holds:
   - the song's mix, the cutting and playback code, and the groove parameters
   - the decoded-versus-original comparison and spectrograms
   - `timing.json`: the slow-motion factor, the needle's position on the spiral and every click, per frame
4. **`audio_report/`** is the sound proof described above.
5. **`stills/`** holds 10–14 PNG frames extracted from the finished video, including:
   - frame 0, the ribbon city from above and the Edge of the Song
   - both stereo walls close up, the needle passing and the ramp
   - the turntable reveal and the final frame
6. **`NOTES.md`** records:
   - what you built and every real dimension with its source
   - how the record is cut and played, the time map, and the precision and scale hand-offs
   - the live-page controls, the exact render commands and the total build time

Inspect renders during the build and critique them harshly. Check each of these:
- Would a stranger scrolling X with the sound off stop on the first second? Is the caption readable at phone size?
- Does the citizen scale feel like a real, full-size canyon city until the reveal, and does the reveal land?
- Are the canyon walls truly the song's waveform, and does the song start at its true pitch exactly on the Edge of the Song?
- Does the diamond look like a colossal real diamond, and does the needle's passing feel immense?
- Is the song beautiful, warm and hummable, like a real vintage record?
- Wherever the camera stops, is there something worth seeing? Or are there empty planes, blurry surfaces or repeating tiles?
- Is the sound clean and pleasant, and does the `audio_report/` show it?

Fix z-fighting, popping, jitter at extreme scales, clipping, aliasing and motion discontinuities. Verify that rendering the same time twice gives the same image. Review the encoded video frame by frame every second, and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `inside-the-groove.html` and `inside-the-groove.mp4`
- the `ffprobe` resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the decoded-versus-original signal-to-noise and distortion
- the live-page controls
- a 3–5 line summary
