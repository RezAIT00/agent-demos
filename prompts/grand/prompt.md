Create a single self-contained HTML file using three.js that renders "Grand": a 50-second vertical film about a city that lives inside a concert grand piano, on the night a child plays it at their first recital.

**The story.**
- Inside a concert grand, tiny citizens have built a city on the instrument itself, at 1:1,000 scale. The gilded cast-iron plate is a golden mountain range, the spruce soundboard is the plain, and the strings are bridges: 2 km copper-wound bass spans and short steel footbridges in the treble. Below the strings stand 88 felt-headed giants, the hammers; resting on the strings are felt gatehouses, the dampers.
- Tonight a child plays an original piece at their first recital. Every note is a hammer slamming up into a bridge full of commuters, and every sound you hear comes from the exact string that was struck.
- Only at the end does the camera rise out through the lid to reveal the child on stage, a dark hall, and a parent filming. Then it dives back in for the first note of the encore, and the film loops.

Make it as mind-blowing as is physically possible: extremely detailed and extremely photorealistic. At citizen scale it is aerial footage of a real city built on real machinery; at the end it is real concert photography. And make it honest, following "The law" below.

## No text

The owner wants no text on screen at all.
- **The film and the live page** have no captions, titles, credits, labels, numbers, counters, timestamps, logos or watermarks.
- **Nothing in the world has writing:** no maker's name on the fallboard or cast into the plate, no serial numbers, no soundboard decal, no signs, posters, programmes or screens with words. No invented scripts either: at phone size they still read as text.
- **The live page** uses icons only: a play triangle, a thin loading ring, and unlabelled controls.
- Check every still at full size for anything that reads as text, and fix it.

## The hook: the first five seconds decide everything

This film will be posted on X, where people decide in a second whether to stop scrolling. The owner's best posts opened on their most spectacular image, in full colour, with something happening at once. The weak ones opened dark, slow, plain, or with words to read. So these are hard requirements:

- **Frame 0 is the thumbnail.** X shows it before anyone presses play, so it must be one of the three best images in the whole film.
  - A white-felt hammer the size of a house is in contact with a steel trichord (three parallel wires, each about a metre thick at city scale), bowing the wires upward, while commuters with balance poles crouch and grip, one losing a hat.
  - Behind them, the gold plate mountains glow in amber stage light above the colourful city. Everything is sharp, vivid and already in motion: no fade from black, no title card, no dark or murky frame.
- **Something happens by 1.0 s:** the hammer rebounds and falls away, the wires whip back, and two kinks race outward along the bridge in opposite directions, throwing the commuters into the air and onto the wave.
- **The idea is clear by 5.0 s** to a stranger with the sound off and no words: the camera has risen enough to show rows of string bridges, a rank of hammers and a city beneath them, and the first note has landed. This city lives inside a piano.
- **Then it gets even better.** The climax tops the hook, and there are no slow stretches: something new and beautiful arrives at least every 3 seconds.
- **Colour.** Vivid, saturated and many-hued: gold plate, copper bass strings, white and red felt, black mirror lacquer, the city's painted houses, warm windows, amber and blue stage light. Never sepia, brown-grey, washed out, murky or monochrome. Prove it:
  - For every 6th frame of the finished video, convert to HSV and count the 30° hue bins that hold at least 3% of the pixels with saturation ≥ 0.35 and value ≥ 0.25.
  - Every sampled frame in the first 5 s needs at least 4 such bins and a mean value (brightness) of at least 0.30.
  - Every sampled frame after that needs at least 3 bins and a mean value of at least 0.13.
  - Save the per-frame results as `hook/colour.json` and a plot as `hook/colour.png`, and fix every second that fails.
- **The phone test.** Save frame 0 and the frame at 2.0 s, scaled down to 432×540, as `hook/phone_0s.png` and `hook/phone_2s.png`. Look at them at that size. If they are not instantly striking and readable, redesign the opening.
- **Vertical.** The film is 4:5 (1080×1350) so it fills a phone screen in the feed. Compose every shot for it: keep the hero in the upper two-thirds, and nothing important in the bottom 12%, where X lays its controls.
- **Photosensitivity.** No full-frame white flash, and nothing large flashing more than three times per second. Stage lights and the city's lanterns change smoothly. Save a plot of mean frame luminance over the whole film as `hook/luma.png`, and check it.

## The law

1. **A real concert grand, to scale.** Build one real concert-grand design, about 2.7 m long, with 88 keys and about 230 strings, from a published scale design (string by string: speaking length, wire diameter, plain steel or copper-wound, winding, tension and pitch). Cite the source in `piano/scaling.md`. Everything at city scale is that piano at exactly 1:1,000, in "citizen metres":
   - The speaking lengths run from about 5 cm at the top of the treble to about 2 m in the bass, so the bridges run from a 50 m footbridge to a 2 km span.
   - Plain steel treble wire about 1 mm thick is a 1 m cable. Copper-wound bass strings several millimetres thick are ribbed copper roads several metres wide.
   - The strings ride on the soundboard bridges a few centimetres above the soundboard, so the bridges hang 20–30 m over the plain.
   - The house-sized hammers rise about 45 m (the blow distance is about 45 mm; cite yours). The open lid is a black sky-ceiling hundreds of metres up, and the child is a giant whose hands never enter the city.
   - Citizens are 1.7–1.8 m tall, doors 2.2 m, railings 1.1 m.
2. **Real anatomy, engineered so it would work.** Overstringing: the bass strings cross above the tenor strings on their own bridge, so two decks of bridges cross at an angle. Real agraffes and a capo bar, tuning pins in the pinblock beneath the plate, hitch pins, bridge pins on graphite-darkened bridge caps, the duplex segments and cloth mutes in the non-speaking lengths, and ribs glued under the crowned soundboard. The plate carries the strings' combined tension of roughly 20 tonnes; cite the figure you use.
3. **A real action.** Each key drives a real grand action: the hammer is thrown, escapes (lets off) a few millimetres before the string and flies the rest of the way free, strikes, rebounds, and is caught by its backcheck; the repetition lever lets it strike again before the key fully rises. Each hammer hits at a striking point near one-eighth of its string's speaking length through most of the range.
4. **Real dampers.** In a grand the dampers rest on top of the strings by their own weight. A key lifts its damper as it goes down and drops it when it comes up, so each felt gatehouse rises off its bridge exactly when its note is played and settles back on release.
   - **The sustain pedal** lifts every damper in the piano at once, so every gatehouse in the city rises together and every undamped string rings in sympathy.
   - **The highest notes have no dampers at all** (roughly the top one and a half octaves; check where the dampers end on the design you use). That district has no gatehouses, and its bridges ring whenever anything nearby sounds.
   - **The soft pedal (una corda)** slides the whole keyboard and action sideways by a few millimetres (cite the distance), so each treble hammer strikes only two of its three strings while the third rings in sympathy. At city scale the entire rank of 88 giants slides sideways by a few metres with a deep rumble. The soundboard, the strings and the city do not move.
5. **Real strings.** Every string vibrates as a real stiff string: travelling waves leave the hammer, reflect at the agraffe or capo bar and at the bridge, and build the standing wave. Amplitudes are honest, about a millimetre (more in the bass at fortissimo, less in the treble), so about a metre or more at city scale. Use real inharmonicity: partials at f_n = n·f_1·√(1 + B·n²), with B computed from each string's diameter, length, tension and Young's modulus (Fletcher, 1964), and tune the piano with the real stretch that follows from it (the Railsback curve). The three strings of a unison are a fraction of a cent apart, so they beat gently and show the double decay of coupled piano strings (Weinreich, 1977).
6. **Real hammer contact.** Felt is a nonlinear spring that stiffens as it is compressed. Contact lasts a few milliseconds in the bass down to under a millisecond in the top treble, and is shorter the harder the key is struck. Cite published measurements (for example Askenfelt and Jansson) and the felt model you use (for example Hall, or Stulov).
7. **One clock.** A single time map τ(t), real time as a function of film time, drives the picture and the sound together, like varispeed tape. In slow motion the piano honestly drops in pitch by the same factor, and as time returns to real speed its sound rises to true pitch. So every hammer strike in the film lands on the soundtrack on the same frame, automatically. Record τ and its rate at every second in `piano/time.md`.
8. **The music is the piano.** Every note you hear is synthesised from the physical model of the exact string or strings struck: hammer, string, bridge coupling, soundboard radiation and sympathetic resonance of every undamped string. No samples and no generic synth. The same score drives the keys, hammers, dampers, pedals, the child's fingers at the reveal and the sound, so they cannot drift apart.

## The score

- Compose an original piece for a gifted child's first recital. It must not be any existing piece, exercise, hymn, folk tune or famous melody.
  - It is tender, hopeful and hummable after one listen, with a clear melody over a simple left-hand accompaniment, lasting about 30–35 seconds at real time.
  - It is honestly playable by a child: no chord or stretch wider than an octave in either hand, and nothing faster than a talented eight-year-old can play cleanly.
  - It opens on a single long melody note, struck firmly: frame 0.
  - It has a soft echo phrase played with the una corda, a passage with the sustain pedal held, a crescendo to a fortissimo chord held under a fermata with the pedal down, and a quiet ending.
- Notate it in `piano/score.md`: every note's key, hammer, strings, start, release, velocity and pedal state. Export every strike to `piano/strikes.json` with its film frame.

## The city

- **The plate mountains.** The gilded plate is a range of golden ridges and cliffs, with its great cast openings as arches and caverns, its struts as long knife-edge ridges, and its bolts as boulders. Lamplighters walk the plate's rim at dusk with long poles, lighting a chain of lanterns.
- **The harbour and the towers.** The tuning pins rise through the plate in rows like steel bollards, each with its coil of wire, where cable cars dock. Each agraffe is a brass tower with eyes for its strings, and the capo bar is a long golden ridge where the treble strings bear down.
- **The bridges.**
  - **Nothing may touch a string's speaking length: the strings themselves are the roads.**
  - Commuters cross the steel treble wires like tightrope walkers, with balance poles, in threes along each trichord.
  - Cable cars and porters ride the copper-wound bass spans, whose winding is a ribbed copper roadway.
  - Where the bass deck crosses above the tenor deck, there is a two-level interchange with stairways hung from the agraffe towers.
- **The plain.** The soundboard is a pale golden plain whose grain runs like field rows. On it stands the city: houses painted coral, teal, saffron, lilac and mint, with warm windows, gardens, plazas, laundry lines and rooftop telescopes aimed at the stage lights.
  - Markets with striped awnings line the long, curved treble bridge, a hardwood ridge studded with bridge pins.
  - The city is built under and between the bridges, never touching a string.
- **The giants and the gatehouses.** The hammer rank stands below the strings. Every hammer is pear-shaped hardwood with layers of white felt over a coloured underfelt, showing a technician's needling marks. The dampers are felt gatehouses on wires, which rise and settle as the music asks. Red cloth bushings and punchings show in the action.
- **The sky.** The raised lid is black mirror lacquer, so the whole city hangs upside down in the sky, lit by its own lanterns. Beyond the lid's edge are the stage lights, an amber sun and a cool blue moon, and the dark hall.
- **The citizens know the piece by heart.** Crowds gather where the melody will pass, and wave riders cling to the wires through a strike, as in frame 0.

## The minutiae

Zooming in must always pay off. Stop the camera 5–30 m from any surface at several points; nothing may look empty, blurry or generic.
- **The piano:** the drawn sheen of steel wire and the helix of the copper winding, wear marks where the hammers strike, the cast texture under the gilding with blank bosses where a maker's name would be, quarter-sawn spruce grain, angled bridge pins, felt layers, shanks, springs and backchecks.
- **The city:** lanterns in many colours, a choir on the plate, dogs, children on railings, dust as boulders, and a single fallen hair as a felled log across a plaza.

## The look

- **At citizen scale:** aerial cinematography of a real, full-size city built into giant real machinery, with no tilt-shift blur or toy-like saturation. **At the reveal:** real concert photography, with stage light through a faint haze and the black lacquer catching every light.
- **It must look like real footage from a real camera,** not a game, a CG demo or an illustration:
  - physically based materials everywhere, with measured or published optical values where they exist: gilded paint, steel, copper, spruce, wool felt, lacquer
  - a clear key light, an environment generated in code for image-based light, soft shadows with contact shadows, and bounce light off the gold and the soundboard
  - a real lens: depth of field with real bokeh, computed from focal length, aperture and focus distance, plus subtle vignetting and chromatic aberration
  - deterministic motion blur from sub-frame accumulation, essential for vibrating strings at real time, where each string blurs into the honest envelope of its standing wave
  - AgX or ACES tone mapping, fine film grain, and clean antialiasing (render at 1.5× or higher and downscale)
- **Never:** low-poly, flat-shaded, cel-shaded, toon, voxel or plastic looks, visible texture tiling, or identical copies. Vary every instance.
- **Precision:** use a floating origin and logarithmic depth across the four orders of magnitude between a citizen and the hall, so nothing jitters, z-fights or pops.

## The film, second by second

One continuous camera move with no cuts, 1080×1350 at 60 fps, exactly 50.000 s. Times are targets, ±0.5 s.

1. **The strike (0.0–4.0 s). This is the hook.**
   - Frame 0 at about 1,000× slow motion, mid-contact, as described in "The hook". The damper gatehouse is already lifted overhead.
   - By 1.0 s the hammer rebounds and falls away into the dark action; the wires whip back and two kinks race outward, reflect at the agraffe and the bridge, and become the standing wave, with the riders on it.
   - The camera rises and pulls back as time ramps smoothly toward real speed, and the note's partials rise into hearing. Time reaches exactly 1× at 4.0 s, as the note lands at its true pitch.
2. **The city wakes (4.0–14.0 s).**
   - Real time. The melody and left hand begin; hammers flick up below and gatehouses lift and settle in the pattern of the music.
   - Fly past tightrope commuters, over the markets on the curved bridge, through the overstrung interchange and past the agraffe towers to the tuning-pin harbour, with the lid's mirror city overhead.
3. **Soft and loud (14.0–26.0 s).**
   - The echo phrase: the soft pedal slides the whole hammer rank sideways; each treble hammer strikes two strings and the third shivers in sympathy.
   - The sustain pedal: every gatehouse rises at once, the citizens look up, and the city of bridges shimmers in sympathy. Pass through the top-treble district that has no gatehouses at all.
4. **The crescendo and the held chord (26.0–36.0 s).**
   - The crescendo shakes the city: bass spans swing in metre-high waves, lanterns sway and dust rises.
   - The fortissimo chord lands under the fermata with the pedal down. While it rings, time dips into slow motion (about 300×, stated in `piano/time.md`). The camera rides a copper bass span through one slow, enormous cycle of its standing wave, with riders on its crest and the three unison wires of a treble note beating gently beside it. The held chord sinks into a warm low rumble and rises back to pitch.
   - Time returns to exactly 1× on the first note of the next phrase.
5. **The reveal (36.0–45.0 s).**
   - The quiet ending. The camera rises past the hammers and through the mirror of the lid, out over the case's edge into the hall.
   - The child at the piano in amber light with a blue backlight, fingers pressing exactly the keys the score says on exactly those frames. The dark hall, and a parent in the front row filming, the phone screen showing only the child.
   - The last chord rings and fades; gentle applause; the child stands and bows.
6. **The encore (45.0–50.0 s).**
   - The applause settles into a hush. The child sits, lifts their hands and plays the first note again.
   - The camera dives back over the lid's edge and down into the city as time slows into slow motion, arriving at the first hammer at the instant of contact. The last frame matches frame 0.

## Sound

All synthesised in code and deterministic: seeded noise only, no samples, no speech and no text-to-speech.
- **The piano.** A physical model, string by string: the nonlinear felt hammer, the stiff string with its real B, the coupled unisons with their beating and double decay, the bridge and soundboard radiation, sympathetic resonance of every undamped string, and the duplex segments' faint shimmer. Add the honest small sounds: key and action thumps, the damper felts lifting and settling, the pedals' soft mechanical sounds, and the una corda shift.
- **Perspective.** Inside the case the piano is huge, close and wrapped in the resonance of the rim and lid; as the camera rises into the hall it blends into a concert grand heard from the front rows. Only τ ever changes pitch or timing.
- **The slow-motion sound.** In slow motion the piano and the hall slow with the picture: the hall's air becomes a warm, low rumble, and the strike's partials glide up into hearing as time speeds up. Every glide is smooth and beautiful, never a tape-stop gimmick.
- **The city and the hall.** A quiet wordless murmur of the crowds under the music, slowed honestly with everything else; at the reveal, a hushed audience and warm applause.

## The sound must be pleasant

People will hear this on phones and earbuds, often loud. Nobody can listen during the build, so design for a pleasant sound on purpose, and prove it with measurements.

- **Musical and warm.** Use consonant harmony, gentle voice leading and a melody worth humming. Every effect sits in the music's key or is unpitched.
  - No dissonant clusters, detuned beating beyond a real piano's gentle unison beats, sirens, alarms, horror drones or "sci-fi" bleeps.
- **Soft edges.**
  - Every sound has an attack and a release of at least a few milliseconds, so nothing clicks unintentionally.
  - The hammer attack is real but never harsh; long sounds fade in and out.
  - No raw square or sawtooth waves anywhere.
- **Nothing piercing.**
  - No steady tone above 2 kHz that lasts longer than half a second.
  - No resonant peaks in the harsh 2–5 kHz band, and no hiss bed. The treble is bright but sweet.
- **A balanced low end.**
  - The bass supports the mix and never booms. Watch the fortissimo chord, the slow-motion rumble and the una corda shift.
  - Keep sub energy below 60 Hz for the big moments, and high-pass everything else.
  - An earlier build in this series was criticised for a bass-heavy mix and steady high tones. Do not repeat either.
- **Space.**
  - A gentle stereo field and tasteful reverb.
  - Nothing hard-panned for long, and the mix must work in mono.
- **Dynamics.**
  - Quiet moments are quiet and big moments are full.
  - No jump of more than about 8 dB in short-term loudness, except the designed fortissimo chord.
- **Mastering.** −14 LUFS integrated (±1), true peak at or below −1 dBTP, no clipping and no DC offset.
- **Prove it.** Save the following in `audio_report/` and summarise them in NOTES.md:
  - A spectrogram PNG of the whole soundtrack. Inspect it for horizontal lines (steady tones), bright bands at 2–5 kHz, energy above 12 kHz and unintended clicks, and fix every one you find.
  - Measurements from ffmpeg's `ebur128=peak=true` and `astats`.
  - A short-term loudness plot.
  - The level in each octave band (63 Hz to 16 kHz), checked against a gentle, pink-noise-like slope.

## The live page

- **Opening.** Opened normally, the page shows one soft play icon and no words. A click plays the film in real time with sound, in a 4:5 frame centred in the window.
- **Explore mode.** When the film ends, or on `E`, it switches to explore mode:
  - Drag to orbit, and use the wheel to zoom continuously from the hall down to a commuter on a treble wire.
  - The piano is playable: click a key or hammer, or use two rows of the computer keyboard, and that string's model sounds as its hammer strikes, its gatehouse lifts and its bridge vibrates.
  - Hold Space for the sustain pedal and Shift for the una corda. A dial icon sets slow motion from 1× to 1,000×, slowing the sound with the picture. `T` replays the film.
- **Performance.**
  - At least 40 fps at 1080×1350 on this PC's GPU; name the GPU in NOTES.md. Scale explore mode's resolution dynamically if needed.
  - The page is ready within 20 seconds, with a thin loading ring as its only indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, art, sound, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it, even to fetch a web page. Use your own tools.

1. **`grand.html`** is the single self-contained file.
   - **Dependencies.** The only external one is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map.
     - Measured data tables (the string scale, felt parameters) may be embedded.
     - Every model, texture and sound is generated in code, with no downloaded models, images, HDRIs, fonts or audio.
   - Opened normally, the page is the live experience described above.
   - **With `?render=1`** it shows no UI and exposes three things:
     - `window.ready`, a promise that resolves when everything is built.
     - `window.renderAt(t)`, with time in seconds from 0 to 50. It poses the whole film and the camera at time `t` and renders exactly one frame, independent of the wall clock or previously rendered frames. The same `t` must give the same image.
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo (Float32 arrays or a WAV ArrayBuffer). It is rendered offline and deterministically, through the same time map τ as the picture.
2. **`grand.mp4`** is rendered from that same file.
   - **Format:** 1080×1350 (4:5 vertical), 60 fps, exactly 50.000 s (3000 frames).
   - **Video:** H.264 High, yuv420p, BT.709, CRF 16 or lower, `-movflags +faststart`.
   - **Audio:** AAC-LC, 48 kHz stereo, 320 kb/s, taken from `renderAudio()` and exactly as long as the video.
   - **Capture:**
     - Capture frames at `t = frame / 60` by driving the machine's Chrome or Edge with locally installed `playwright-core` or `puppeteer-core`. Call `renderAt` for each frame and pipe the frames into ffmpeg.
     - Never screen-record in real time.
     - Make the capture resumable in chunks.
   - Verify that WebGL runs on the real GPU with `WEBGL_debug_renderer_info` (it must not report SwiftShader; on Windows try `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`, or run headed).
   - Render at 1.5× resolution (1620×2025) or higher and downscale for crisp edges.
   - Verify the output with `ffprobe`.
3. **`piano/`** holds:
   - `scaling.md`: the full string table (speaking length, diameter, core and winding, tension, f_1 and B for every string) with its source, and the stretch-tuning curve you derived
   - `synthesis.md`: the hammer, string, coupling, soundboard and sympathetic-resonance models, with sources
   - `score.md` and `strikes.json`: the piece and every strike with its frame, as described in "The score"
   - `time.md`: τ and its rate at every second, the slow-motion factors, and a check that every strike in `strikes.json` lands on the same frame in the picture and the soundtrack
4. **`hook/`** holds `colour.json`, `colour.png`, `luma.png`, `phone_0s.png` and `phone_2s.png`, as described in "The hook".
5. **`audio_report/`** is the sound proof described above.
6. **`stills/`** holds 10–14 PNG frames extracted from the finished video, including frame 0, the riders at 1.0 s, the tightrope commuters, the markets, the overstrung interchange, the una corda shift, every gatehouse rising together, the slow-motion bass span, the child at the reveal, and the last frame beside frame 0.
7. **`NOTES.md`** records:
   - what you built, the law and its sources, with links
   - the hook measurements
   - the live-page controls, the exact render commands and the total build time

Inspect renders throughout the build and critique them harshly. Check each of these:
- Would a stranger scrolling X with the sound off stop on frame 0? Is the idea clear by 5 s, and does it keep getting better?
- Is every second vivid and many-coloured, with `hook/colour.json` to prove it?
- Does it look like real footage of an impossible city inside a real piano, and not like a game or a CG demo?
- Is there any text anywhere, even a maker's name, a number or a programme? Check every still at full size.
- Would a piano technician recognise every part, and do the action, the dampers and both pedals behave exactly as a real grand's do?
- Is every note in the soundtrack the string you see struck, on the same frame? Check `piano/time.md`.
- Does it sound like a real, beautiful concert grand and not a synth? Is the piece original, hummable and playable by a child's hands, and do the child's fingers match the score?
- Do the slow-motion glides sound beautiful rather than like a gimmick?
- Does the last frame match frame 0, so the film and its sound loop seamlessly?
- Wherever the camera stops, is there something worth seeing?

Fix z-fighting, popping, flickering, clipping, aliasing, jitter at extreme scales and motion discontinuities. Verify that rendering the same time twice gives the same image. Review the encoded video frame by frame every second, and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `grand.html` and `grand.mp4`
- the `ffprobe` resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the hook results: the fewest hue bins and the lowest brightness, in the first 5 s and overall
- the piano: the scale design you used and its source, the number of strings modelled, the range of B, and the stretch at the lowest and highest A in cents
- the score: the number of notes and strikes, the slow-motion factors used, and the largest strike offset between picture and soundtrack in frames
- the loop check: the mean pixel difference between the last frame and frame 0, and how the soundtrack joins its own start
- the live-page controls
- a 3–5 line summary
