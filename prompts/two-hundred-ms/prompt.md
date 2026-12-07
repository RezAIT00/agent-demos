Create a single self-contained HTML file using three.js that renders "200 Milliseconds": a 60-second film that follows one tap of a ❤️, from a thumb on a balcony in Bilbao to the screen of the person who posted, in an apartment in New York. It is one unbroken camera move across about fifteen orders of magnitude: into a touchscreen, through a chip, out on a radio wave, down an undersea fibre across the Atlantic seabed, through a data centre and into a memory cell, and back out to a single OLED pixel turning red. A millisecond counter in the corner never lies. The film ends as the like lands on the other side of the ocean, showing the real total, about two-tenths of a second.

Make it as mind-blowing as is physically possible: extremely detailed, extremely photorealistic and physically exact at every scale. Every part must look like the real hardware, real ocean and real city, filmed by a real camera.

## The journey and the clock

- **The people and places.**
  - The tapper stands on a balcony in Bilbao, Spain, at 21:30 local time in December: night, wet streets after rain, the river and the city lights below.
  - The author sits in a Manhattan apartment at 15:30 local time the same moment, in low gold winter sun.
- **The route.** Research the real infrastructure and use it, without logos or brand names on screen:
  - a 5G radio link at about 3.5 GHz to a rooftop mast about 300 m away
  - fibre backhaul to the operator's core
  - the transatlantic cable that lands near Bilbao and comes ashore at Virginia Beach, about 6,600 km
  - terrestrial fibre to a data-centre campus in northern Virginia
  - processing there, including one durable write to flash storage
  - a push over an already-open connection, by fibre to New York
  - a 5G downlink into the apartment, the app and the display scan-out
- **The latency budget.** Build it from real figures and record each figure with its source in NOTES.md:
  - touch-controller scan
  - app and operating-system handling
  - radio scheduling and the uplink
  - backhaul
  - light in glass at about 204,000 km/s (about 4.9 µs per km) over the real route length
  - load balancer, application and database work, and replication if any
  - fan-out and the push
  - the downlink
  - app render and display scan-out
  
  The total must land between 150 and 250 ms. Whatever it comes to is the number on screen.
- **The counter.** A small, elegant counter in the top-right corner shows the elapsed event time, for example `0.000 ms` → `187.412 ms`, as a pure function of the film's time map.
  - The time map is monotonic, but its slow-motion factor varies enormously along the journey.
  - Plan it so the counter is exact at every hop. Check it in code against the budget.
- **Honesty.** Apps turn the tapper's own heart red about one display frame after the tap, before the server answers. Show it, in the first seconds, as the request is born. The film follows the real request, not the local animation.

## The scales and their minutiae

Each stage must be built at true scale and true to the real technology, dense with the specific details below plus many of your own.

1. **The thumb and the touchscreen.**
   - Fingerprint ridges about 0.5 mm apart with sweat pores, and skin with subsurface scattering.
   - The cover glass with its coating, micro-scratches and a faint smudge.
   - Beneath it, the projected-capacitive grid of transparent electrodes in a diamond pattern a few millimetres apart.
   - The electric field between its rows and columns, drawn as faint luminous field lines, bending into the approaching thumb.
   - The controller's scan sweeping across the grid at its real rate.
2. **The display and the chip.**
   - **The display stack:** cover glass, polariser, touch layer, encapsulation, the OLED emitters with their red, green and blue subpixels, and the thin-film transistor backplane.
   - **The logic board:** the system-on-chip package with its solder balls, and the die inside it.
   - **The die at nanometre scale:** gate-all-around transistors at real modern pitches, and the copper interconnect stack rising through its many metal layers like a city of tangled highways.
   - **The request is real.** Build an actual HTTPS POST for the like and encrypt it with TLS 1.3 AES-GCM in code, with a fixed key and IV. Its real ciphertext bytes are the data you see travel: as charge in the chip, as radio symbols and as light in the fibre.
3. **The radio wave.**
   - Out through the antenna as a 3.5 GHz wave, 8.6 cm long. Show its wavefronts as faint, shimmering shells, honestly visualised.
   - The mast's antenna array beamforms toward the phone.
   - Ride the wavefront 300 m across the Bilbao rooftops at night: wet tiles, chimneys, satellite dishes, lit windows, the river and its bridges, and rain still dripping from the gutters.
4. **The mast and the backhaul.** A massive-MIMO panel and its radio unit, the fibre running down the mast and into a duct under the street, the operator's switching room, and the landing station by the sea.
5. **Inside the fibre.**
   - Single-mode fibre has a 9 µm core, 125 µm cladding and a 250 µm coating.
   - Single-mode light does not zig-zag. Show it as one guided mode, concentrated in the core with an evanescent tail into the cladding.
   - **The light:**
     - It is 1550 nm infrared, shown in false colour.
     - Dense wavelength-division multiplexing carries about a hundred channels side by side across the C-band, as slightly different hues.
     - The signal is coherently modulated, so each symbol is a phase and an amplitude. Make the like's own ciphertext visible as the symbols on one channel, among the torrent of everyone else's traffic on the others.
6. **The Atlantic seabed.**
   - Pull out through the deep-water cable's real layers: the fibres in a gel-filled steel tube, steel strength wires, the copper sheath that powers the repeaters, and the polyethylene jacket, about 17–21 mm across in all.
   - Out onto the seafloor:
     - the continental slope off Spain, then the abyssal plain at 4,000–5,000 m
     - the cable crossing the Mid-Atlantic Ridge's rift valley and pillow lava
   - A repeater housing every 50–100 km, with its erbium-doped amplifier inside.
   - Marine snow, a glowing siphonophore, a deep-sea fish, and a sperm whale passing far above in the dark.
   - The signal crosses the ocean in about 32 ms. Show its speed honestly. Even in slow motion, it outruns any camera at ground scale.
7. **The data centre.**
   - The landing at Virginia Beach and the fibre inland, then an aerial view of the campus in afternoon light: windowless halls, chillers, cooling towers, substations and generator yards.
   - **Inside:**
     - cold and hot aisles, racks, status LEDs and overhead cable trays
     - a server, its CPU and memory
   - An NVMe drive's 3D NAND: a stack of hundreds of layers, where the write traps a countable cloud of electrons in a charge-trap cell, visible as they tunnel in.
   - The post's like count increments in real bytes: let it pass a round number such as 41,999 → 42,000.
8. **The push to New York.**
   - Out along the fibre to New York, into Manhattan and up to a rooftop mast.
   - A 5G downlink beam through an apartment window at golden hour.
   - Into the author's phone on a wooden table beside a coffee cup.
9. **The pixel.**
   - The display scans out row by row.
   - The heart's red subpixels switch on, the notification appears, and the count reads 42,000.

**Visualisations.** Field lines, radio wavefronts, electrons and infrared light are visualisations of real physics. Draw them where the physics puts them, at their true scale, and keep them restrained and beautiful.

**Branding.** None anywhere: a generic phone with no identifiable maker, a generic social app with only a heart icon and a count, and no logos, cable names, company names or real app UI.

**People.** Show hands and bodies photographically. Faces stay in soft focus, silhouette or partial frame, never an uncanny close-up.

## The film, second by second

One continuous camera move with no cuts, 1920×1080 at 60 fps, exactly 60.000 s. Times are targets, ±0.5 s. Scale changes are continuous dives and pull-outs through real material, never a dissolve.

1. **The hook (0.0–3.0 s).**
   - Frame 0 is already in motion and is a striking image on its own, because X uses it as the thumbnail. In extreme macro, a thumb's ridges sit a millimetre above wet-looking glass over a grey heart icon. The touch grid's field lines are already bending up toward the skin.
   - The caption `What happens after you tap ❤️` is on screen from frame 0 and gone by 3.0 s.
     - Clean white type from the system font stack, in the upper third, large enough to read on a phone, with a soft shadow and no box.
     - Render the heart as your own vector shape, not an emoji font.
2. **Touch, display and chip (3.0–12.0 s).** The touch registers and the tapper's heart turns red. Dive through the display stack into the chip, where the request is built and encrypted.
3. **Radio and city (12.0–20.0 s).** Out of the antenna, ride the wavefront across the night rooftops to the mast, down into the street and along to the sea.
4. **The fibre and the ocean (20.0–34.0 s).**
   - Inside the glass core among the channels, then out to the seabed.
   - The slope, the abyss, a repeater, the ridge, the whale above.
   - The counter runs through the ocean's 32 ms.
5. **The data centre (34.0–44.0 s).** Ashore and over the campus, into the hall, the server and the NAND cell as the electrons fall in. The count turns over.
6. **New York (44.0–54.0 s).** Out to Manhattan, through the window in gold light, and into the author's phone, where the pixels turn red.
7. **The pull-back (54.0–60.0 s).**
   - The author's hand lifts the phone. The camera rises through the window, over Manhattan and up to orbit.
   - The whole route is visible as a single thin thread of light from Bilbao, in night, across the Atlantic and the day-night terminator, to New York, in daylight.
   - The counter freezes on the real total. A last line fades in, in the caption style:
     - `<total> milliseconds. <route length> kilometres.`
     - Use the real values.
   - Hold the last second.

Small location labels may fade in for about 2 seconds at each stage, in the lower left, in the same type (for example `Bilbao` or `Atlantic seabed · 4,700 m`). Show no other text.

## Sound

All synthesised in code and deterministic: seeded noise only, no samples, no speech and no text-to-speech.

- **The tap:** a soft, satisfying tick.
- **The chip:** a delicate, glassy shimmer of electronics.
- **The radio wave:** an airy, breathy wash.
- **The night city:** rain drips, a distant tram, and soft wordless voices.
- **The fibre:** a smooth, tonal rush that rises and falls with the speed of the light.
- **The deep sea:** a slow, calm, enveloping hush and the low distant song of the whale.
- **The data-centre hall:** a soft, low-passed hum of fans, never a harsh roar. The flash write is a tiny crystalline chime.
- **Manhattan:** the warm afternoon murmur of the street through the window.
- **The notification:** an original, gentle two-note chime.
- **The score:** an original, hopeful piece in a clear key that carries the whole journey and resolves exactly as the pixel turns red.

## The sound must be pleasant

People will hear this on phones and earbuds, often loud. Nobody can listen during the build, so design for a pleasant sound on purpose, and prove it with measurements.

- **Musical and warm.** Use consonant harmony, gentle voice leading and a motif worth humming. Every effect sits in the score's key or is unpitched.
  - No dissonant clusters, detuned beating, sirens, alarms, horror drones or "sci-fi" bleeps.
  - Data is never rendered as raw beeps or modem noise.
- **Soft edges.**
  - Every sound has an attack and a release of at least a few milliseconds, so nothing clicks.
  - Long sounds fade in and out, and transients are rounded.
  - Bright oscillators are low-passed. No raw square or sawtooth waves.
- **Nothing piercing.**
  - No steady tone above 2 kHz that lasts longer than half a second.
  - No resonant peaks in the harsh 2–5 kHz band, and no hiss bed.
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
- **Mastering.** −14 LUFS integrated (±1), true peak at or below −1 dBTP, no clipping, no DC offset and no clicks at edits.
- **Prove it.** Save the following in `audio_report/` and summarise them in NOTES.md:
  - A spectrogram PNG of the whole soundtrack. Inspect it for horizontal lines (steady tones), bright bands at 2–5 kHz, energy above 12 kHz and vertical clicks, and fix every one you find.
  - Measurements from ffmpeg's `ebur128=peak=true` and `astats`.
  - A short-term loudness plot.
  - The level in each octave band (63 Hz to 16 kHz), checked against a gentle, pink-noise-like slope.

## Look and realism

- **Materials:** every stage gets physically based materials with procedural detail generated in code:
  - skin, glass, indium-tin-oxide films and OLED layers
  - silicon, copper, solder, fibreglass board and gold contacts
  - wet roof tile, stone and brick
  - optical glass, gel, steel wire, copper and polyethylene
  - basalt, sediment and seawater
  - aluminium racks, cable jackets and concrete
  - wood, ceramic and city glass
- **Each scale gets the light it really has:**
  - macro studio light on the thumb
  - the dim internal glow of the chip
  - night city light in Bilbao
  - total darkness with bioluminescence in the abyss
  - cool LED light in the data hall
  - low gold sun in New York
  - sunlight and night across the terminator from orbit
- **Camera finish:**
  - physically plausible exposure
  - ACES or AgX tone mapping and restrained bloom
  - depth of field at macro scales
  - deterministic motion blur from sub-frame accumulation
  - fine film grain and clean antialiasing
- **Avoid:**
  - Tron-style glowing circuit clichés and blue "cyber" palettes
  - HUD overlays and stock-footage looks
  - plastic surfaces and toy-like saturation
- **Precision:** fifteen orders of magnitude separate a transistor and the planet. Use floating origins, scale bands with continuous hand-offs, and logarithmic depth or per-shot near and far planes, so nothing jitters, z-fights or pops.
- **Photosensitivity:** no full-frame white flashes, and nothing large strobing more than three times a second.

## The live page

- Opened normally, the page shows one minimal line, "Click to play", then plays the film in real time with sound.
- When the film ends, or on `E`, it switches to explore mode:
  - A scrubber runs along the bottom, marked with every hop and its real latency.
  - Drag to orbit and use the wheel to zoom around the current stage.
  - `1`–`9` jump to each stage.
  - Clicking a hop shows its latency figure and source.
  - `T` replays the film and Space pauses.
- Performance: at least 40 fps at 1920×1080 on an RTX 3090. The page is ready within 20 seconds and shows a minimal loading indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

1. **`two-hundred-ms.html`** is the single self-contained file.
   - **Dependencies.** The only external one is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map.
     - Every model, texture, sound and piece of lettering is generated in code, with no downloaded models, images, HDRIs, fonts or audio.
     - Text uses system fonts.
   - Opened normally, the page is the live experience described above.
   - **With `?render=1`** it shows no UI and exposes three things:
     - `window.ready`, a promise that resolves when everything is built.
     - `window.renderAt(t)`, with time in seconds from 0 to 60. It poses the whole film, camera, counter and captions at time `t` and renders exactly one frame, independent of the wall clock or previously rendered frames. The same `t` must give the same image.
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo (Float32 arrays or a WAV ArrayBuffer). It is rendered offline and deterministically.
2. **`two-hundred-ms.mp4`** is rendered from that same file.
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
3. **`budget.json`** lists every hop with its latency, distance, source and film time. **`packet/`** holds the plaintext request, the key and IV used, and the ciphertext.
4. **`audio_report/`** is the sound proof described above.
5. **`stills/`** holds 12–16 PNG frames extracted from the finished video: frame 0 and one frame per stage, including the fibre core, the seabed, the NAND cell, the red pixel and the orbit shot.
6. **`NOTES.md`** records:
   - what you built and the latency budget with its sources
   - the true scale of each stage, and what is visualised versus physically lit
   - the time map, and the precision and scale hand-offs
   - the live-page controls, the exact render commands and the total build time

Inspect renders during the build and critique them harshly. Check each of these:
- Would a stranger scrolling X with the sound off stop on the first second? Is the caption readable at phone size?
- Does every stage look like real hardware or a real place filmed by a real camera, and not like an illustration?
- Is every scale change a seamless, physical dive with no dissolve and no jump?
- Is the counter exact against `budget.json` at every hop?
- Wherever the camera looks up close, is there real detail? Or are there empty planes, blurry surfaces or repeating tiles?
- Is the sound beautiful, calm and clean, and does the `audio_report/` show it?

Fix z-fighting, popping, jitter at extreme scales, clipping, aliasing and motion discontinuities. Verify that rendering the same time twice gives the same image. Review the encoded video frame by frame every second, and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `two-hundred-ms.html` and `two-hundred-ms.mp4`
- the `ffprobe` resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the total latency and route length shown in the film
- the live-page controls
- a 3–5 line summary
