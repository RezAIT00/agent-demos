Create a single self-contained HTML file using three.js that renders "Sandcastle Siege": a 40-second vertical film in which a child's sandcastle on a beach at sunset is a real, living medieval kingdom at 1:100 scale, holding out against the biggest set of waves of the evening. Each wave is an assault, and the walls hold exactly as long as wet sand really can.

**The story.**
- **Frame 0.** In slow motion, a backlit wave bore smashes into the outer curtain wall. Gold spray hangs in the air, tiny defenders brace on the battlements, banners snap, and refugee boats are just reaching the moat gate.
- **The kingdom.** The castle is a whole realm of tiny people. Sappers deepen the moat, masons pat fresh wet sand onto the walls, carts haul sand of just the right dampness, and a sea wall rises across the beach.
- **The monsters of the shore.** A shore crab the size of a war elephant stalks through the outworks, a sand hopper leaps over the walls, and a gull lands like a dragon.
- **The siege.** Wave after wave: the sea wall is overtopped, the moat becomes a river, the gatehouse slumps into slurry, and foam bubbles roll through the streets like giant glass spheres.
- **The fall.** The biggest wave of the set rears up, a cliff of green-gold water to the kingdom. The keep's base turns to slurry, and the keep leans and falls in slow motion. Its banner is the last thing above the foam.
- **The escape.** Boats sail out along the flooded moat and a runnel in the sand. The camera rises past the child's footprints, a forgotten spade and bucket, to the long sunset beach. The same wave is peeling along the shore toward a second castle up the beach, built with the same bucket, its torches lit and its bells ringing for the boats.
- **The loop.** The camera glides down to the twin castle as the peeling wave reaches its outer wall. The last frame is frame 0.

Make it as mind-blowing as is physically possible: extremely detailed and photorealistic, like macro photography on a high-speed camera at golden hour. And make it honest, following "The law" below.

## No text

- The film and the live page have no captions, titles, credits, labels, numbers, counters, timestamps, logos or watermarks.
- Nothing in the world has writing. Banners carry plain colours and simple shapes only, with no letters, numerals or invented scripts.
- Check every still at full size for anything that reads as text, and fix it.

## The hook

This film will be posted on X, where people decide in a second whether to stop scrolling.
- **Frame 0 is the thumbnail.** It must be one of the three best images in the film: the hero fills the frame, sharp, vivid and already in motion. No fade from black, no title card, no slow establishing shot, no dark or murky frame.
- **Something happens by 1.0 s:** the wall face starts to slide as the bore hits.
- **The idea is clear by 5.0 s** to a stranger with the sound off: this is a sandcastle, and it is a living kingdom.
- **Something new arrives at least every 3 seconds,** and the fall of the keep tops the opening.
- **Colour.** Vivid and many-hued: gold sand, backlit turquoise and green water, white foam, a pink and orange sky, red, blue and yellow banners, orange torchlight.
  - For every 6th frame of the finished video, count the 30° HSV hue bins that hold at least 3% of the pixels with saturation ≥ 0.35 and value ≥ 0.25.
  - Every sampled frame in the first 5 s needs at least 4 bins and a mean value of at least 0.35. Every later frame needs at least 3 bins and a mean value of at least 0.25.
  - Save the results as `hook/colour.json`, and fix every second that fails.
- **Vertical.** The film is 4:5 (1080×1350). Keep the hero in the upper two-thirds, and nothing important in the bottom 12%, where X lays its controls.
- **Photosensitivity.** No full-frame white flash, and nothing large flashing more than three times per second.

## The law

1. **True scale, 1:100.**
   - A 1.7 m defender is 1.7 cm tall. The keep is about 30 cm tall, which is 30 m to them, and the curtain walls are 8–10 cm.
   - Everything on the beach is at its real size: sand grains of about 0.25–0.5 mm are cobblestones in their streets (quartz, feldspar, shell fragments, the odd garnet), a shore crab about 6 cm across is a monster, and foam bubbles are glass domes.
2. **Froude time.** A 1:N miniature looks real when it is filmed √N times slower than real time, because water, falling things and swinging things all scale that way under gravity.
   - So every assault is filmed at √100 = 10× slow motion. The waves then move, for the kingdom, exactly as a real 50–80 m wall of water would.
   - Between assaults, the clock may ramp smoothly up to at most 20× time-lapse while the kingdom repairs its walls. Keep those passages wide, so the tiny people's quick motion reads as a time-lapse of work.
   - Gravity is 9.81 m/s² on the beach clock throughout: spray, falling clods and slumping sand all obey it.
   - The whole film spans no more than about two minutes of beach time, so the sun barely moves and the loop can close.
   - Record the time factor at every second in `sand/time.md`.
3. **Wet sand, honestly.**
   - Damp sand stands up because of capillary bridges of water between the grains.
   - Pakpour et al. 2012 (*Scientific Reports* 2, 549) studied how much water makes the strongest sandcastle, and how a column's maximum height grows as its base radius to the 2/3 power. Read it, state the water content you use and the paper's result, and keep every tower below the height limit for its radius.
   - Dry sand pours and rests at its angle of repose (cite the value you use).
   - Saturated sand loses its suction and slumps and flows. Walls fail where the water gets in: undermined at the base, liquefied by the bore, sliding as slurry. They never shatter like stone or vanish.
   - Record the numbers and sources in `sand/cohesion.md`.
4. **Real waves on a real beach.**
   - Choose a swell height, period and beach slope, and compute the swash run-up with a published formula such as Stockdon et al. 2006.
   - The bores rush up as sheets of foam and drain back as backwash, leaving smooth wet sand.
   - Wave sets are real. The castle falls to the biggest set of the evening, arriving at high water. Near high water the tide rises slowly: state the tidal range and the rate during the film.
   - The crests meet the shore at an angle, so each wave peels along the beach. Compute the alongshore speed at which the breaking point travels, and use it for the wave that carries the camera to the twin castle.
   - Record all of this in `sand/tide.md`.
5. **Real light.** Choose a real place and date, with the sea to the west, and compute the sun's position at the film's time. The low sun shines through the wave lips from behind, making them translucent green and gold, and quartz and mica grains glint.

## The kingdom

- **The castle:** towers of bucket-moulded cones with crenellations, a keep on a raised mound, a curtain wall with a gatehouse and a working drawbridge of driftwood, a moat with sluice gates, and a sea wall going up during the film.
  - Its people live in it: barracks, a market, a chapel bell tower, a harbour of shell-hulled boats and stables for beetle-sized horses.
  - Banners fly on toothpick masts, and torches burn with tiny real flames.
- **The people:** soldiers, masons, sappers, archers, families, a commander on the keep and a bell-ringer. They are tiny but fully modelled and animated, with no identical copies: they run, dig, carry, point and wave, and they evacuate in order.
- **The shore:** a forgotten spade and bucket as monolith towers, shells and sea glass as glittering ruins, a strand of kelp as a fallen forest, gull footprints as craters, a crab, sand hoppers and a gull. At the end, the child's footprints lead up the beach to the twin castle.
- **Minutiae that pay off up close:** individual grains in the walls, finger marks and bucket ridges, water darkening the sand as it wicks upward, tiny avalanches on the walls' faces, bubbles in the foam, and torchlight reflected in wet sand.

## The look

- It must look like real macro footage from a real camera, not a game or a toy commercial:
  - physically based sand, water, foam and wet-sand materials
  - a low golden sun with soft shadows and bounce light, and a sky generated in code for image-based light
  - shallow depth of field that is real at this scale, with real bokeh, computed from focal length, aperture and focus distance
  - deterministic motion blur from sub-frame accumulation
  - AgX or ACES tone mapping, fine grain and clean antialiasing (render at 1.5× or higher and downscale)
- **Never** low-poly, flat-shaded, toon, voxel or plastic.
- Use instancing and GPU-generated detail; only what the camera sees needs to exist.

## The film, second by second

One continuous camera move with no cuts, 1080×1350 at 60 fps, exactly 40.000 s. Times are targets, ±0.5 s.

1. **0.0–5.0 s, the hook.** Frame 0: the bore hits the outer wall at 10× slow motion. The wall face slides, defenders haul a comrade back, and the backwash drains. The camera rises over the battlements to reveal the kingdom, the moat and the sunset sea.
2. **5.0–12.0 s, the repairs.** The clock ramps up and the kingdom works: moat deepened, walls re-packed and the sea wall raised. The crab stalks through the outworks and the gull lands. Offshore, the next wave builds, translucent and backlit.
3. **12.0–18.0 s, the second assault.** Back to 10× slow motion. The sea wall is overtopped, the moat floods, and the gatehouse slumps as its base saturates. Foam spheres roll through the streets.
4. **18.0–26.0 s, the fall.** At street level, the biggest wave rears up over the kingdom while the bell rings and boats launch on the flooded moat. The wave hits, and the keep's base liquefies. The keep leans and falls, with its banner the last thing above the foam.
5. **26.0–34.0 s, the escape.** The backwash leaves smooth wet mounds. The boats sail along the runnel. The camera rises past the footprints, the spade and the bucket to the long sunset beach, as the wave peels along the shore toward the twin castle.
6. **34.0–40.0 s, the loop.** The camera glides down along the peeling wave. The boats reach the twin castle's gate, and the wave reaches its outer wall. The last frame matches frame 0.

## Sound

All synthesized in code and deterministic: seeded noise only, with no samples, no speech and no text-to-speech.
- **The score:** a heroic little score in one key, with brass-like fanfares, warm strings, a snare and timpani for the assaults, and a tender theme for the escape. The score returns to its opening bar at the loop.
- **The sea:** the sound follows the film's clock. In slow motion the surf is a deep, slowed roar, as slowed-down audio really is, which makes the waves sound as big as they are to the kingdom. It is low-passed and smooth, with no hiss.
- **The kingdom:** bells, horns, a drawbridge chain and the hush of sliding sand, all tuned to the score's key or unpitched.

### The sound must be pleasant

- Musical and warm: consonant harmony, soft attacks and releases, no sirens, alarms or detuned beating.
- Nothing is piercing: no steady tone above 2 kHz lasting longer than half a second, and no harsh peaks at 2–5 kHz.
- The low end is balanced: the surf rumble supports the mix but never booms. Keep sub energy below 60 Hz for the impacts, and high-pass everything else.
- **Mastering:** −14 LUFS integrated (±1), true peak at or below −1 dBTP, no clipping, and a mix that works in mono.
- Save a spectrogram as `audio/spectrogram.png`, inspect it for steady tones, harsh bands and clicks, and put the `ebur128=peak=true` results in NOTES.md.

## The live page

- **Opening.** Opened normally, the page shows one soft play icon and no words. A click plays the film in real time with sound, in a 4:5 frame.
- **Explore mode.** When the film ends, or on `E`, it switches to explore mode:
  - Drag to orbit, and use the wheel to zoom from the beach down to street level.
  - Click the sea to send the next wave.
  - `Up` and `Down` change the sand's water content, and the walls respond honestly: dry walls crumble, the best mix stands tall, and saturated walls slump.
  - `T` replays the film and Space pauses.
- **Performance.** At least 40 fps at 1080×1350 on this PC's GPU (name it in NOTES.md). The page is ready within 20 seconds.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, art, sound, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it, even to fetch a web page. Use your own tools.

1. **`sandcastle-siege.html`** is the single self-contained file.
   - The only external dependency is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map.
   - Every model, texture and sound is generated in code. There are no downloaded models, images, HDRIs, fonts or audio.
   - The sand and water simulation is deterministic: seeded and prebaked where needed, so every frame is reproducible.
   - **With `?render=1`** it shows no UI and exposes:
     - `window.ready`, a promise that resolves when everything is built
     - `window.renderAt(t)` for t from 0 to 40 s, which poses everything for time t and renders exactly one frame, independent of the wall clock or earlier frames (the same t gives the same image)
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo, rendered offline and deterministically
2. **`sandcastle-siege.mp4`** is rendered from that same file.
   - 1080×1350, 60 fps, exactly 40.000 s (2400 frames).
   - Video: H.264 High, yuv420p, BT.709, CRF 16 or lower, `-movflags +faststart`.
   - Audio: AAC-LC, 48 kHz stereo, 320 kb/s, from `renderAudio()` and exactly as long as the video.
   - Capture each frame at `t = frame / 60` through `renderAt`, with a locally installed `playwright-core` driving the machine's Edge or Chrome, and pipe the frames into ffmpeg, resumably in chunks. Never screen-record in real time.
   - WebGL must run on the real GPU (`WEBGL_debug_renderer_info` reports the real GPU, not SwiftShader). Render at 1.5× (1620×2025) or higher and downscale, and verify the output with `ffprobe`.
3. **`sand/`** holds `cohesion.md`, `tide.md` and `time.md`, as described in "The law".
4. **`hook/`** holds `colour.json`.
5. **`audio/`** holds `spectrogram.png`.
6. **`stills/`** holds 8–10 PNG frames from the finished video: frame 0, the repairs with the crab, the second assault, the giant wave over the kingdom, the keep falling, the boats on the runnel, the sunset beach with the twin castle, and the last frame.
7. **`NOTES.md`** records what you built, the law and its sources, the hook and loudness results, the live-page controls, the exact render commands and the total build time.

Inspect your renders throughout the build and critique them harshly:
- Would a stranger scrolling X stop on frame 0, and is it clear by 5 s that the sandcastle is a living kingdom?
- Does it look like real macro footage of real sand and water, not a game?
- Do the walls fail the way wet sand really fails, from the water in, and do the waves move with real weight at 10× slow motion?
- Are the people alive and varied?
- Is there any text anywhere?

Fix z-fighting, popping, flicker, aliasing, water that looks like jelly, and sand that looks like clay or plastic. Render the same t twice and confirm the images match. Review the encoded video every second, and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `sandcastle-siege.html` and `sandcastle-siege.mp4`
- the `ffprobe` resolution, fps, frame count, duration, file size and audio format
- the integrated loudness and true peak
- the water content, the tallest tower against its height limit, the run-up height and the alongshore peel speed
- the beach time the film spans and the largest time-lapse factor
- the fewest hue bins and the lowest brightness: in the first 5 s, and overall
- the loop check: the mean pixel difference between the last frame and frame 0
- the live-page controls
- a 3–5 line summary
