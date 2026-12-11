Create a single self-contained HTML file using three.js that renders "One Throw": a 40-second vertical film of a single paper plane thrown from a top-floor window of a steep, painted harbour town, shown in real time and in one unbroken shot. The plane dives over the rooftops, down the stairways, across the market and out over the harbour. Then the afternoon sea breeze, rising as it strikes the hillside, carries it all the way back up to the hand that threw it.

**The story.**
- **The town.** An original harbour town on a steep hillside facing west over the sea, on a clear afternoon about two hours before sunset. Its houses are painted every colour and climb the hill in tiers, joined by stairways, alleys, laundry lines and a funicular railway. At the bottom are a market square, a quay of fishing boats and a harbour full of sun glitter.
- **The throw.** Frame 0: a child's hand at a top-floor window, the plane just leaving the fingers, and the whole painted hillside dropping away below to the blue harbour.
- **The flight down.** The plane dives off the window ledge and glides down through the town's life: over rooftops and terraces, down a long stairway, past the funicular, through the market and low over the quay. Everything happens at real speed, and nobody stops living for it except a few who notice: a cat swipes at it, a dog chases its shadow, a child jumps for it, and a gull flies alongside to look.
- **The turn.** Out over the harbour, low over the water, the plane meets the full sea breeze. It banks and turns back toward the land.
- **The lift.** The breeze strikes the hillside and rises up it, and the plane rides that rising air, with gulls hanging in the same lift. It climbs back past everything it flew through, now seen from above, the whole painted town glowing gold in the low sun. This is the climax.
- **Home.** It rounds the last roof, and the same hand reaches out of the same window, catches it and throws it again in one motion. The last frame is frame 0.

This is the one throw in a million where the wind brings the plane home. Luck is allowed; nothing else is. Every second of the flight must be physically possible, following "The law" below. Make it as mind-blowing as is physically possible: extremely detailed and photorealistic, like the best FPV-drone one-take films, chasing a real paper plane through a real town.

## No text

- The film and the live page have no captions, titles, credits, labels, numbers, counters, timestamps, logos or watermarks.
- **Nothing in the town has writing:** no shop signs, street names, house numbers, boat names, posters, menus, graffiti tags or number plates, and no invented scripts. Signs are pictures only, and murals show pictures, never letters.
- **The plane** is folded from a sheet of the child's drawing paper, with a bright crayon drawing on it (a sun, a boat, a bird) and no letters, so its wings carry a scribble of colour.
- Check every still at full size for anything that reads as text, and fix it.

## The hook

This film will be posted on X, where people decide in a second whether to stop scrolling.
- **Frame 0 is the thumbnail.** It must be one of the three best images in the film: the hand, the plane sharp and leaving the fingers, and the painted hillside and harbour below in golden light. No fade from black, no title card, no slow establishing shot, no dark or murky frame.
- **Something happens by 1.0 s.** The plane is out over the drop, and the camera swings in behind it as it dives.
- **The idea is clear by 5.0 s** to a stranger with the sound off: one paper plane, one throw, a whole town, one take.
- **Something new arrives at least every 3 seconds,** and the climb tops the opening.
- **The plane is the hero.** It stays in frame and in focus for the whole film. It is never lost against a busy background, and never hidden behind anything for more than half a second.
- **Colour.** Vivid and many-hued: painted walls in every colour, blue sea and sky, green plants, market fruit and flowers, all in warm low sunlight.
  - For every 6th frame of the finished video, count the 30° HSV hue bins that hold at least 3% of the pixels with saturation ≥ 0.35 and value ≥ 0.25.
  - Every sampled frame in the first 5 s needs at least 4 bins and a mean value of at least 0.30.
  - Every later frame needs at least 3 bins and a mean value of at least 0.13.
  - Save the per-frame results as `hook/colour.json` and a plot as `hook/colour.png`.
  - A failing second is a bug. Fix it by changing the composition, the route or the colours of the town, and re-measure. Never leave one unfixed or explain it away.
- **The phone test.** Save frame 0 and the frame at 2.0 s, scaled down to 432×540, as `hook/phone_0s.png` and `hook/phone_2s.png`. Look at them at that size. If the plane and the town are not instantly readable, redesign the opening.
- **Vertical.** The film is 4:5 (1080×1350). Keep the hero in the upper two-thirds, and nothing important in the bottom 12%, where X lays its controls.
- **Photosensitivity.** No full-frame flashes. Sun glints on the water and on windows must never strobe: nothing large flashes more than three times per second. Save a plot of mean frame luminance over the whole film as `hook/luma.png`, and check it.

## The law

1. **One real place, one real moment.**
   - The town is original, but it stands on a stated stretch of real, steep, west-facing coast, at a stated latitude and longitude, on a stated date and local time about two hours before sunset, in a season with a reliable afternoon sea breeze.
   - Compute the sun's position with a published solar-position algorithm, and record it in `flight/scene.md`.
   - The birds and sea animals are ones that really live on that coast.
2. **A real paper plane.**
   - Choose a real, published paper-plane design: a broad-winged glider, not a dart. Fold it honestly from one sheet of 80 g/m² A4 paper, which weighs about 5 g.
   - Record its span, wing area, mass, centre of gravity and folds in `flight/plane.md`.
   - Its aerodynamics come from published, cited measurements of paper planes or thin cambered plates at its Reynolds number, roughly 10⁴ to 10⁵: its lift and drag curves, its best glide ratio, its trim speed and its minimum sink rate.
   - A paper plane cannot steer. Its turns come only from its trim (a slight bend in its tail tabs gives a gentle, steady turn), from gusts and from the wind's drift. State how yours turns.
3. **A real flight model.**
   - Fly the plane with a six-degrees-of-freedom flight model, at a fixed time step and deterministically.
   - It pitches, rolls and porpoises like a real paper plane: in calm air it shows its slow pitch oscillation (the phugoid), in gusts it bobbles and recovers, and its paper flexes slightly in rough air.
   - It never touches anything, though it passes close to many things.
4. **Real air.**
   - Compute a wind field and record its design and numbers in `flight/air.md`:
     - the sea breeze, at a stated speed and direction within the cited typical range for that coast
     - ridge lift where the breeze meets the slope, roughly the wind speed times the sine of the slope angle, strongest where the hill is steepest
     - sinking air and eddies in the lee of buildings, calm in narrow alleys, and thermals over sun-heated roofs and squares
     - turbulence from a seeded, deterministic noise field at a stated intensity
   - The air is invisible, so make it legible without drawing it. Laundry, plain coloured flags, awnings, chimney smoke, kites, leaves and the gulls hanging still in the lift all respond to the same field.
5. **The flight is computed, then chosen.**
   - The plane's path comes out of the flight model flying through the air field. It is never a drawn spline.
   - Search the throw (speed, angle and trim), the seed of the wind field and the layout of the town until one flight comes home to the window in exactly 40.000 s. That is the luck. If no flight lands exactly, you may add gentle gusts within the field's stated turbulence intensity to bring it home. Record each one.
   - Log every frame's position, airspeed, angle of attack, load factor, sink rate and local wind in `flight/log.csv`.
   - In `flight/check.md`, prove that the airspeed always stays above stall, that the load factor in turns stays within what paper can take, that the sink rate in still air matches the glide polar, and that every climb is explained by air rising faster than the plane sinks.
6. **Real time.**
   - One second of film is one second of flight: no slow motion, no speed ramps and no time cuts. Everyone and everything in the town moves at its real speed.
   - So the town must fit what a paper plane can really fly in 40 seconds. Lay it out to measure, and record the flight's path length and its height range.
7. **Real light.**
   - The stated sun at the stated time gives warm, low, raking light that makes the painted walls glow and throws long shadows down the stairways.
   - The plane's shadow races across the walls and roofs beneath it.
   - The sun glitter on the harbour follows the real sun direction.
   - Whenever the plane flies between the camera and the sun, the paper glows translucent, showing its folds, its fibres and the crayon drawing from behind.

## The town

- **The hillside.** One steep quarter of an original harbour town, terraced up the slope from the quay to the top-floor window. State the slope angle and the window's height above the sea.
- **The houses.** Three to five storeys, painted in many saturated colours: plaster and painted corrugated metal, tiled and tin roofs, wooden balconies, shutters, flower boxes, rooftop terraces, water tanks and potted plants. Every house is different.
- **The ways through it:**
  - long stairways with worn steps and painted risers (pictures only)
  - narrow alleys hung with laundry
  - a funicular railway with two counterweighted cars on one cable, so one rises as the other descends
  - a church with a bell tower, and a small plaza with a fountain and a fig tree
- **The bottom of the hill:**
  - a market square of stalls: fruit, flowers, fish on ice, spices and fabrics
  - the quay, with painted fishing boats, nets, a small ferry and a crane
  - the harbour, with moored boats, a breakwater with a lighthouse, and the coast's own sea animals on a buoy
- **Life.** Hundreds of people, every one doing something, and nobody frozen. They climb the stairs with shopping, hang laundry, play music on a stairway landing, play football in an alley, sell and haggle at the market, mend nets and paint a wall. There are a wedding on the church steps, an old couple on a balcony, children flying kites, dogs, cats on warm roofs, pigeons and gulls. No two people are alike: they vary in age, build, clothes, skin tone and hair.
- **Who notices.** A cat swipes at the plane from a roof edge. A dog chases its shadow down the stairs. A child in the market jumps for it and misses. A gull flies alongside for a look. Everyone else carries on.

## The minutiae

Zooming in must always pay off. Stop the live page at any moment and look closely at whatever the plane is passing: nothing should look empty, blurry beyond the lens, generic or repeated.
- **Walls:** peeling paint showing older colours beneath, rust streaks under metal cladding, moss in the corners of steps, cracked plaster, and drying laundry held by clothes pegs.
- **The plane:** crisp folds, a slightly crumpled nose, the paper's fibre, and the waxy crayon strokes of the drawing.
- **The market:** individual pieces of fruit, fish scales glinting on ice, flower petals, and the weave of the awnings.
- **The quay:** wet stones, ropes, net floats, barnacles on the hulls and a sheen of water on the slipway.
- **The water:** real waves for the stated breeze, ripples, sun glitter, and the harbour floor visible through clear water near the quay.

## The camera

- One unbroken shot, like an FPV drone flown by an expert pilot chasing the plane. Mostly it holds a few metres behind the plane; sometimes it swings alongside, or ahead looking back with the town behind.
- It never passes through anything, never cuts and never jumps, and it keeps the plane in frame and in focus throughout.
- Its motion is smooth, with acceleration a small drone could really manage, and no whip pans.

## The look

- It must look like real footage from a real camera, not a game or a CG demo:
  - physically based paint, plaster, metal, tile, wood, cloth, paper, skin, fur, feathers and water
  - a sky generated in code for image-based light, soft shadows with contact shadows, and bounce light, so a yellow wall tints the alley beside it
  - a real lens with a stated focal length, and depth of field with real bokeh computed from focal length, aperture and focus distance
  - deterministic motion blur from sub-frame accumulation at a stated shutter angle
  - AgX or ACES tone mapping, fine grain and clean antialiasing (render at 1.5× or higher and downscale)
- **Never** low-poly, flat-shaded, toon, voxel or plastic, and no visible texture tiling or identical copies.
- Use instancing and GPU-generated detail; only what the camera sees needs to exist, but anything the plane passes close to must hold up.

## The film, second by second

One continuous shot in real time, 1080×1350 at 60 fps, exactly 40.000 s. Times are targets, ±0.5 s.

1. **0.0–4.0 s, the throw.** Frame 0: the hand, the plane leaving the fingers, and the hillside and harbour below. The plane clears the flower box, drops off the ledge, and the camera swings in behind it as it dives past a laundry line and over a rooftop terrace, where a cat swipes at it.
2. **4.0–12.0 s, down the stairways.** It drops into a long painted stairway and glides down it a metre or two above the steps, past a musician on a landing and people climbing with shopping, while a dog chases its shadow. It slips under a laundry line, the funicular car slides past, and pigeons burst off a roof.
3. **12.0–20.0 s, the market.** It crosses the plaza as the bell tower rings. It threads between the market awnings, low over fruit, flowers and fish on ice. A child jumps for it and misses. A gust from a side street rocks it, and it recovers.
4. **20.0–26.0 s, the harbour.** It glides out over the quay and the painted boats, low over the glittering water and past the animals on the buoy, and a gull flies alongside to look. Then the full sea breeze meets it. It banks and turns back toward the land, and the whole hillside town fills the frame.
5. **26.0–36.0 s, the lift, the climax.** The breeze strikes the slope and the plane rises with it, with gulls hanging in the same lift. It climbs past the market, the bell tower, the funicular and the stairways it flew down, now seen from above, with the whole painted town glowing gold in the low sun.
6. **36.0–40.0 s, home.** It rounds the last roof, the window comes up, and the hand reaches out, catches it and throws it again in one motion. The last frame matches frame 0.

## Sound

All synthesised in code and deterministic: seeded noise only, with no samples, no speech and no text-to-speech.
- **The music:** an original, warm, sunny piece for nylon-string guitar, accordion, clarinet, strings and light percussion. It builds as the plane climbs, peaks as it crests the last roof and resolves at the catch, and it ends on the chord that opens it, so the soundtrack joins its own start.
- **The town is heard where it is.** Every sound source is placed in 3D and heard with real distance, delay at the speed of sound, and Doppler shift as the camera passes. The sources include the stairway musician (playing in the score's key and tempo), the bell tower (tuned to the key), the market's soft, wordless voices, the funicular's low cable hum, gulls, the sea animals, lapping water and flapping laundry.
- **The plane:** a soft paper flutter and rush of air that rise and fall with its airspeed, never a whine.

### The sound must be pleasant

People will hear this on phones and earbuds, often loud. Nobody can listen during the build, so design for a pleasant sound on purpose, and prove it with measurements.
- **Musical and warm:** consonant harmony, a melody worth humming, soft attacks and releases, no detuned beating, and no raw square or sawtooth waves. Every effect sits in the music's key or is unpitched.
- **Nothing piercing:** no steady tone above 2 kHz lasting longer than half a second, no resonant peaks at 2–5 kHz, and no hiss bed. Gull calls are short and softened. Wind, water and air noises are low-passed and quiet.
- **A balanced low end:** the bass supports the mix and never booms. Keep sub energy below 60 Hz for the big moments, and high-pass everything else.
- **Space and dynamics:** a gentle stereo field that works in mono, with nothing hard-panned for long. Quiet moments are quiet and big moments are full, with no jump of more than about 8 dB in short-term loudness.
- **Mastering:** −14 LUFS integrated (±1), true peak at or below −1 dBTP, no clipping and no DC offset.
- **Prove it.** Save the following in `audio_report/`, and summarise them in NOTES.md:
  - a spectrogram PNG of the whole soundtrack, inspected for steady tones, harsh bands at 2–5 kHz, energy above 12 kHz and unintended clicks, with every one you find fixed
  - the measurements from ffmpeg's `ebur128=peak=true` and `astats`
  - a short-term loudness plot

## The live page

- **Opening.** Opened normally, the page shows one soft play icon and no words. A click plays the film in real time with sound, in a 4:5 frame centred in the window.
- **Explore mode.** When the film ends, or on `E`, it switches to explore mode:
  - **Throw your own.** Drag from the window to aim and throw. The plane flies with the same flight model through the same air, and the camera chases it.
  - Before a throw, `Left` and `Right` bend its tail tabs to set a turn, and `Up` and `Down` set its pitch trim.
  - `-` and `=` weaken or strengthen the sea breeze, and `[` and `]` move the time of day, so the sun and its shadows move honestly.
  - `O` switches to a free orbit camera around the town, `R` replays your last throw, `T` replays the film and Space pauses.
- **Performance.** At least 40 fps at 1080×1350 on this PC's GPU (name it in NOTES.md), scaling resolution dynamically in explore mode if needed. The page is ready within 20 seconds, with a thin loading ring as its only indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, art, sound, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it, even to fetch a web page. Use your own tools.

1. **`one-throw.html`** is the single self-contained file.
   - The only external dependency is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map.
   - Measured data tables (aerodynamic coefficients, solar constants) may be embedded.
   - Every model, texture and sound is generated in code, with no downloaded models, images, HDRIs, fonts or audio.
   - **With `?render=1`** it shows no UI and exposes:
     - `window.ready`, a promise that resolves when everything is built
     - `window.renderAt(t)` for t from 0 to 40 s, which poses everything for time t and renders exactly one frame, independent of the wall clock or earlier frames (the same t gives the same image)
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo, rendered offline and deterministically
2. **`one-throw.mp4`** is rendered from that same file.
   - 1080×1350, 60 fps, exactly 40.000 s (2400 frames).
   - Video: H.264 High, yuv420p, BT.709, CRF 16 or lower, `-movflags +faststart`.
   - Audio: AAC-LC, 48 kHz stereo, 320 kb/s, from `renderAudio()` and exactly as long as the video.
   - Capture each frame at `t = frame / 60` through `renderAt`, with a locally installed `playwright-core` driving the machine's Edge or Chrome, and pipe the frames into ffmpeg, resumably in chunks. Never screen-record in real time.
   - WebGL must run on the real GPU (`WEBGL_debug_renderer_info` reports the real GPU, not SwiftShader). Render at 1.5× (1620×2025) or higher and downscale, and verify the output with `ffprobe`.
3. **`flight/`** holds `scene.md`, `plane.md`, `air.md`, `log.csv` and `check.md`, as described in "The law", plus `path.png`: a top view and a side view of the flight path over the town, coloured by airspeed.
4. **`hook/`** holds `colour.json`, `colour.png`, `luma.png`, `phone_0s.png` and `phone_2s.png`.
5. **`audio_report/`** is the sound proof described above.
6. **`stills/`** holds 10–14 PNG frames from the finished video: frame 0, the cat's swipe, the stairway, the funicular passing, the market, the child's jump, the gull alongside, the turn over the harbour, the climb with the gulls, the whole town from above, the catch, and the last frame beside frame 0.
7. **`NOTES.md`** records what you built, the law and its sources, the hook and loudness results, the live-page controls, the exact render commands and the total build time.

Inspect your renders throughout the build and critique them harshly:
- Would a stranger scrolling X stop on frame 0, and is the idea clear by 5 s?
- Is the plane always the clear hero, in frame and in focus?
- Does it look like a real FPV one-take of a real town, and not like a game or a CG demo?
- Is every second vivid, many-coloured and bright enough, with `hook/colour.json` to prove it?
- Is the flight physically possible at every frame, as `flight/check.md` shows, and is it truly real time?
- Can you read the air in the laundry, the smoke, the flags and the gulls?
- Wherever the plane passes close, is there detail worth seeing, with no two people or houses alike?
- Is there any text anywhere?
- Is the music beautiful, and is the sound clean and pleasant?

Fix z-fighting, popping, flicker, aliasing, clipping and motion discontinuities. Render the same t twice and confirm the images match. Review the encoded video every second, and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `one-throw.html` and `one-throw.mp4`
- the `ffprobe` resolution, fps, frame count, duration, file size and audio format
- the integrated loudness and true peak
- the plane: its design, mass, span, best glide ratio, trim speed and minimum sink rate, with sources
- the air: the sea-breeze speed, the strongest ridge lift, the turbulence intensity, and any gusts added to bring the plane home
- the flight: its path length, lowest and highest point, slowest and fastest airspeed, and highest load factor
- the place, date and time, and the sun's altitude and azimuth at frame 0
- the fewest hue bins and the lowest brightness, in the first 5 s and overall
- the loop check: the mean pixel difference between the last frame and frame 0, and how the soundtrack joins its own start
- the live-page controls
- a 3–5 line summary
