Create a single self-contained HTML file using three.js that renders "Music Box City": a 45-second film about a living city built on the brass cylinder of a music box, whose towers play the tune. In a real cylinder music box, steel pins on a turning brass cylinder pluck the tuned teeth of a steel comb. Here, the cylinder is covered by a whole living city, and the pins are its tallest towers. As the cylinder turns, each tower's tip catches a comb tooth, bends it and lets go, and the tooth rings out one note. The order of the towers around the cylinder is the score: the city is the song. Only at the end does the camera pull back to reveal that all of it is a small music box on a child's windowsill at dusk, winding down.

## Scale

- The city is microscopic. Build it at a fixed 1:10,000 scale and work in "citizen metres" for everything on the cylinder.
- The real box:
  - The cylinder is 10 cm long and 4 cm across.
  - The comb has 50 teeth on a 2 mm pitch.
  - The teeth are 15–40 mm long, longest in the bass.
- In citizen metres:
  - The cylinder is 1,000 m long and 400 m across, with a circumference of about 1,257 m.
  - Each tooth is 18 m wide and 5–8 m thick, with 2 m gaps, and 150–400 m long.
  - The whole comb is a row of 50 blue-steel blades, each the size of a fallen skyscraper.
- Citizens are 1.7–1.8 m tall, trams 15 m, doors 2.2 m. Everything that lives on the cylinder is true to that scale.
- Gravity on the cylinder points toward its axis, so every street, tree and person stands outward from the surface, like a small cylindrical planet.
- **The height law.** The comb's teeth sweep the roofline, so nothing in the city may rise above 40 m except the pluck towers. Their steel-tipped spires reach about 55 m to catch the teeth. The result is a skyline cut dead flat by the comb, pierced by hundreds of slender needle towers. Rooftop life runs right up to the line: gardens, terraces, laundry and telescopes.

## The mechanism

Build real music-box anatomy, engineered so it would actually work, and present it at city scale as landscape:

- **The cylinder:**
  - polished brass with fine lathe lines
  - darkened with age in the alleys
  - the city built on it as if on bedrock
  - at each end, an engraved brass end-plate rising like a cliff
  - the great drive gear at one end, its teeth turning past like a mountain range
- **The comb:**
  - one block of tempered steel, its 50 teeth with a heat-blued sheen and ground tool marks
  - lead tuning weights soldered under the longest bass teeth
  - fastened to a brass bedplate with screw heads the size of stadiums
- **The drive:**
  - the coiled mainspring in its barrel
  - the gear train and the worm
  - the governor: a small fan on an endless screw that acts as an air brake, a roaring blurred rotor on the horizon at city scale
  - the stop lever
- Every gear turns in the right direction at the right relative speed.
- **The box around it all:**
  - inner walls of wood whose grain reads like canyon strata
  - a glass inner lid far overhead like a sky-ceiling
  - the open wooden lid beyond
  - warm dusk light falling in from the room
- Dust motes drift through the box's air. At citizen scale they are glittering flakes the size of houses.

## The city

- **Streets:**
  - 50 ring streets run around the cylinder, one under each tooth, and each is named after its note on small street signs, for example `C4 Ring` or `F#5 Ring`.
  - Avenues cross them along the cylinder's length.
- **Places:**
  - plazas, markets with awnings, a canal ring with locks
  - parks of real trees, rooftop gardens
  - a stone-and-brass old quarter and newer glass-and-timber terraces
  - stairs and lifts carved into the brass end-plates
- **The pluck towers** are the city's landmarks, one for every note of the tune.
  - They are ornate brass needles. Some are temples, some clock towers, and some apartment towers crowned with a spire.
  - Each is tipped with a hardened steel pick.
  - Each carries a ring of lanterns that flares the instant its note plays.
  - Citizens gather on the balconies near the top. When their tower plays, the spire flexes slightly and sheds a puff of dust.
- **Life:**
  - thousands of people walking with articulated walk cycles
  - trams running around the ring streets, carts, boats on the canal
  - flocks of birds
  - market stalls, festival bunting and lit windows
- **Day and night.** The box sits in the low dusk sun.
  - The cylinder's sunward side is in golden light.
  - The far side, in the shadow of the comb's bedplate and the box, is night, with every lantern lit.
  - Each street passes through dawn, golden afternoon, dusk and night once per revolution.
- **The city keeps time with its music.** On the night side, the street lights along each note's ring pulse in time as that note plays, so the whole city flickers with the melody like a living piano roll.

## The score

- Compose an original melody. It must not be any existing song, hymn, carol, classical piece or famous music-box tune.
  - It is a gentle, bittersweet waltz in 3/4 that a person could hum after one listen, with a simple accompaniment, arranged for the 50-tooth comb across about four octaves.
  - Use repeated teeth for fast repeated notes, as real combs do.
  - Write it so it fills one revolution of the cylinder.
- **The score lives in the geometry.**
  - Every note is one pluck tower. Its position along the cylinder chooses the tooth, and so the pitch. Its angle around the cylinder chooses the moment it plays.
  - Build the towers from the score, then compute the audio by detecting, from the cylinder's own rotation, the exact moment each tower's tip releases its tooth.
  - The same function drives the visible pluck, the lantern flare, the street-light pulse and the sound, so they can never drift apart.
- **Rotation** follows a real music box.
  - The fan governs a steady speed.
  - Over the last six seconds the spring tires, the tune slows into a natural ritardando, and the cylinder stops.
- Export `score.json`, listing every note's time, tooth, pitch and tower id.

## The film, second by second

One continuous camera move with no cuts. Times are targets, ±0.5 s.

1. **The pluck (0.0–2.5 s). This is the hook.**
   - Frame 0 is already in motion and is a striking image on its own, because X uses it as the thumbnail. It shows, at citizen scale and extremely close:
     - A colossal blue-steel tooth bent upward by a brass tower's tip, under visible strain, with dust trickling off it.
     - On the tower's top balcony, a few citizens bracing with their hands on the rail.
     - The camera already moving.
   - At about 0.4 s the tooth slips off the tip and rings out: a huge, bright note.
     - The tooth vibrates visibly, with real amplitude and motion blur.
     - A shock ripples through the floating dust.
     - Windows rattle in the surrounding buildings, lanterns swing, and a flock bursts off a roof.
   - The caption `Every tower in this city plays one note.` is on screen from frame 0 and gone by 2.5 s. Clean white serif or sans-serif from the system font stack, upper third, large enough to read on a phone, with a soft shadow. No box.
2. **The reveal (2.5–12.0 s).**
   - The camera pulls back and rises. The comb appears as a row of 50 steel blades stretching away like a mountain range, overhanging the flat-topped city.
   - The cylinder curves away below, covered in city and turning.
   - The melody begins properly, and each tower's lanterns flare as it plays. The scale becomes clear.
3. **The city (12.0–24.0 s).**
   - Fly low across the turning city: down a ring street beside a tram, over a market and the canal, and between the needle towers.
   - Ride with one neighbourhood as it rotates out of the golden light into the shadow side, where lanterns come on and the street lights pulse with the music.
   - Pass the governor roaring on the horizon and the great gear turning at the cylinder's end.
4. **The crescendo (24.0–36.0 s).**
   - The tune swells, with chords from several towers plucking at once.
   - The camera flies along the comb just above the tips as they ring in sequence. Show the tool marks, the blue sheen, the lead weights under the bass teeth, and each tooth shivering after its note.
   - Citizens crowd the rooftops beneath the festival lights.
5. **The pull-back (36.0–45.0 s).**
   - The spring tires and the tune slows.
   - The camera rises out through the glass inner lid and up out of the box, revealing the whole music box on a windowsill in a child's bedroom at dusk:
     - snow falling outside the window
     - a warm lamp in the room
     - the wooden box with brass inlay and its winding key
   - The city is now just a faint glittering texture on the cylinder.
   - The last notes slow, the final one rings out and fades, and the cylinder stops. Hold still on the box for the final second.

## Sound

All synthesised in code: no samples and no narration. The only text in the film is the opening caption and the street signs.

- **The tooth.** Synthesise each note physically, as a clamped steel bar.
  - Use inharmonic partials at the real ratios of a clamped-free beam: about 1, 6.27, 17.55 and 34.39, each with its own decay.
  - Each note has a sharp metallic attack with the pick's tick.
  - When a still-ringing tooth is plucked again, add a slight buzz.
  - Tune to equal temperament with tiny natural detuning.
- **Perspective.** The same notes sound different depending on where the camera is.
  - **At citizen scale** they are colossal:
    - a deep body resonance from the brass bedplate and wooden case
    - a long cathedral-like reverb
    - the creak of the spire, the rattle of windows
    - the murmur of a wordless crowd and the birds
  - **As the camera pulls back** they blend continuously into a small, delicate, slightly dry music box playing in a quiet, snow-muffled room with a ticking clock.
  - Pitch and timing stay identical throughout. Only the perspective changes.
- **Mechanism.** The governor's whirr, gear clicks, the spring's ratchet, and the final mechanical stop.
- Every note lands on the frame its tooth is released.
- Master to -14 LUFS integrated (±1) with true peak at or below -1 dBTP.

## Look and realism

- Use real materials:
  - polished, aged brass with tarnish and lathe marks
  - tempered, blued steel with grinding marks
  - wood grain in the box
  - glass, stone, timber, slate, cloth and foliage in the city
- At citizen scale it must feel like aerial footage of a real, full-size city that happens to sit on a giant machine. Avoid tilt-shift blur and toy-like saturation until the final reveal.
- At room scale it is a macro product shot that pulls out into a cosy, real interior.
- Use physically based materials with procedural colour, roughness and normal detail generated in code.
- Detail holds up when the camera is close. Nothing is a blurry tile or an empty plane.
- Finish:
  - ACES tone mapping
  - soft sun shadows that stay sharp at street level
  - ambient occlusion
  - aerial perspective through the box's warm, dusty air
  - restrained bloom on lanterns and brass highlights
  - depth of field only at room scale
  - deterministic motion blur on the vibrating teeth and the governor
  - subtle film grain
  - clean antialiasing
- Use a logarithmic depth buffer or per-shot near/far planes, so the four orders of magnitude between street level and the room render without z-fighting or jitter.
- **Photosensitivity:** no full-frame white flashes, and nothing large strobing faster than three times a second.

## The live page

- Opened normally, the page shows one minimal line, "Click to wind", then plays the film in real time with sound.
- When the film ends, or when you press `E`, the page switches to explore mode:
  - Drag to orbit.
  - The wheel zooms smoothly from the room down to street level on the turning cylinder. Close to the surface, the camera rides with the cylinder, so the streets don't stream past.
  - `W` winds the spring and plays the tune again.
  - `T` replays the film.
  - Space pauses.
- Performance: at least 45 fps at 1920×1080 on an RTX 4070 Ti. The page is ready within 20 seconds and shows a minimal loading indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

1. **`music-box-city.html`** is the single self-contained file.
   - Dependencies: the only external one allowed is three.js (core plus `examples/jsm` addons) at an exact pinned version from jsDelivr or unpkg, loaded via an import map. Generate every model, texture, sound and piece of lettering in code: no downloaded models, images, HDRIs, fonts or audio. Text uses system fonts.
   - Opened normally, the page is the live film described above.
   - With `?render=1` it shows no UI and exposes three things:
     - `window.ready`, a promise that resolves when everything is built.
     - `window.renderAt(t)`, with time in seconds from 0 to 45. It poses the whole film, camera and caption at time `t` and renders exactly one frame, independent of the wall clock or previously rendered frames. Rendering the same `t` twice must give the same image.
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo (Float32 channel arrays or a WAV in an ArrayBuffer). It is rendered offline and deterministically: seeded noise, no `Math.random`, no real-time recording.
2. **`music-box-city.mp4`** is rendered from that same file.
   - Format: 1920×1080, 60 fps, exactly 45.000 seconds (2700 frames).
   - Video encoding: H.264 High, yuv420p, CRF 16 or lower, with `-movflags +faststart`.
   - Audio: AAC-LC, 48 kHz stereo, 320 kb/s, taken from `renderAudio()` and exactly as long as the video. Loudness -14 LUFS integrated (±1), true peak at or below -1 dBTP. Measure with ffmpeg's `ebur128` filter.
   - Capture frames at `t = frame / 60` for frame indices 0 through 2699.
     - Drive the machine's Chrome or Edge with locally installed `playwright-core` or `puppeteer-core`.
     - Call `renderAt` for each frame and pipe the frames into ffmpeg.
     - Never screen-record in real time.
     - Make the capture resumable in chunks: other jobs share this GPU.
   - Verify the WebGL renderer uses the real GPU with `WEBGL_debug_renderer_info`. If Chrome falls back to SwiftShader on Windows, try `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` or run headed.
   - Render at 1.5× resolution or higher and downscale for crisp edges.
   - Verify the output with `ffprobe`.
3. **`score.json`** is the score as described above.
4. **`stills/`** contains 10–14 PNG frames extracted from the finished video. Include frame 0, the comb reveal, street level by day and by night, the crescendo along the comb and the final windowsill.
5. **`NOTES.md`** records:
   - what you built
   - key techniques: scale, the height law, how the score drives towers and sound, materials, precision and the perspective blend in the audio
   - the live-page controls
   - the exact render commands
   - total build time

Inspect renders during the build and critique them harshly. Check each of these:
- Would a stranger scrolling X with the sound off stop on the first second? Is frame 0 a strong image by itself? Is the caption readable at phone size?
- Does the city feel full-size and real until the reveal, and does the reveal land?
- Can you see which tower plays each note? Does every audible note line up with a visible pluck on the same frame? Check this against `score.json`.
- Is the melody original, singable and moving, and does the ritardando feel like a real spring running down?
- Does the mechanism look like it would really work?
- At street level, is there something worth seeing wherever the camera looks, or are there empty planes, blurry surfaces or repeating tiles?

Fix z-fighting, popping, jitter at extreme scales, clipping, aliasing and motion discontinuities. Verify that rendering the same time twice gives the same image.

Review the encoded video frame by frame every second. Check the soundtrack's waveform and spectrogram against `score.json`, and confirm there are no clicks, dropouts or clipping.

In your final reply, provide:
- the absolute paths to `music-box-city.html` and `music-box-city.mp4`
- the `ffprobe` resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the number of notes and towers
- the live-page controls
- a 3–5 line summary
