Create a single self-contained HTML file using three.js that renders "Bubble World": a 40-second vertical film about soap bubbles that each carry a whole tiny world inside them. A child in a sunny park blows a stream of bubbles, and inside every one floats a living miniature world, with towns, people, water and weather, under a sky that is the bubble's own swirling rainbow film.

**The story.**
- **Frame 0.** We are inside a bubble. A floating island town fills the frame: terraced lanes of tiny houses climbing a hill, a harbour with sailing boats, waterfalls pouring off the island's edge into mist, and people everywhere in the streets. Overhead, the inside of the soap film curves across the sky as a dome of slowly marbling rainbow colour.
- **Outside.** The camera rises out through the film. The town is inside a soap bubble drifting through a sunlit park, one of a stream of bubbles from a child's wand, and every bubble in the stream holds a different world.
- **The worlds.** The camera passes in through the film of one bubble after another and flies low through each world: a desert oasis, a stormy sea, a winter village.
- **The pop.** The winter village's bubble is the oldest, and its sky has drained to silver and then black. A hole opens in that black sky. In extreme slow motion the rim sweeps down the dome, throwing off a rain of droplets among the snow, and the village, its sky gone, drops into the grass and settles in the moss with its windows still lit.
- **The return.** The camera rises from the moss past the wand as a fresh stream of bubbles pours out, finds the island town's bubble and passes back in through its film, arriving at frame 0.

Make it as mind-blowing as is physically possible: photoreal macro footage of real soap bubbles in a real park, with worlds inside them so finely detailed that every frame rewards a pause. And make it honest, following "The law": the worlds are the only invention, and everything about the bubbles is real physics.

## No text

- **On screen:** no captions, titles, labels, numbers or watermarks in the film or the live page.
- **On the live page:** icons only (a play triangle, a thin loading ring and unlabelled controls).
- **In the world:** nothing has writing, including signs, banners, boat names and invented scripts.
- **Check:** look at every still at full size.

## The worlds are inside the bubbles

This is the heart of the film. Get it right before anything else.

- **Inside, not on.** Each world is real 3D geometry floating at the centre of its bubble, seen through the film. It is never a reflection, a texture on the skin, a pattern in the film's colours, or a picture on a sphere.
- **The film stays clear.** A real bubble is nearly transparent. Where you look straight through it you see the world inside plainly, and its colours and mirror images grow strong only toward the rim. Keep it that way in every shot from outside.
- **From inside,** the film is the world's sky: a dome of marbling interference colour, brighter and paler where it is thin, with the park, the trees and the sun faintly visible beyond it.
- **Every world is different,** with its own landform, architecture, weather, light and life, so a stranger can tell them apart from a single still.

## The worlds

Every world is built at one scale, 1:5,000. A bubble about 8 cm across holds a world about 5 cm across, which is 250 m at that scale. A house is about 2 mm, a 1.7 m person is 0.34 mm tall, and everything in a world is true to that scale. Each world is lit by the real sun shining through the film, and by the sky and the park around it.

- **The island town,** the one in frame 0: a steep floating island of terraced lanes and tiled houses climbing to a bell tower and a windmill on the summit, with gardens, lemon trees, steps and washing lines. A harbour lake holds sailing boats and rowboats, and its waterfalls pour off the island's edge and turn to mist and cloud beneath it.
- **The desert oasis:** rippled dunes, a camel caravan, and a domed sandstone city around a palm-ringed pool, with market awnings, rooftop gardens and kites.
- **The stormy sea:** a ring of rocky islets around a small sea, a lighthouse sweeping its beam, fishing boats riding heavy swells, a rain squall under a dark cloud, and gulls.
- **The winter village:** snow falling inside the bubble, a pine forest, a timbered village with lit windows and chimney smoke, skaters on a frozen lake, and a sleigh.
- **The rest of the stream:** every other bubble holds its own seeded world (a forest, a canyon, a volcano, a lake), seen through its film as the camera passes.

## Extremely detailed, and shown

The worlds are the reason to watch. Build them for real and put the camera among them.

- **Detail at every distance.** From the whole bubble down to a single lane, the world holds up:
  - individual roof tiles, chimneys, windows with frames and lit interiors, doors, balconies, steps, lamps and fences
  - trees with individual leaves up close
  - boats with masts, rigging and sails that fill
  - water with ripples, wakes, foam and spray
- **Living.** People walk, work, row, carry, skate and wave, with moving limbs. Camels walk, boats sail, gulls wheel, smoke rises, flags and washing move in the breeze, and water flows. The island town alone has at least 200 distinct buildings and at least 400 people, and every world is as rich in its own way.
- **Variety, not copies.** Generate everything procedurally from seeds with real variation in shape, size, colour and wear, so no two houses, boats or people are visibly identical and nothing tiles. Use GPU instancing and levels of detail; only what the camera sees needs to exist.
- **No stand-ins.** No noise, speckle, blur, smears or flat textures pretending to be a town, a crowd, a forest or a sea. If a crop at full size shows mush where a thing should be, build the thing.
- **Sharp.** The subject of every shot is in crisp focus. Depth of field separates near from far but never hides missing detail, and motion blur stays light enough in close passes that the detail still reads.
- **Shown.** At least 24 of the 40 seconds are spent inside bubbles, close to a world. Every world gets a pass at rooftop or street height where people are clearly people, doing things.
- **Crossing the film** is one continuous move: its colours sweep past the lens as a thin, shimmering surface. Never a cut, a fade or a dissolve.
- **Proof.** For each of the four worlds, save a full-resolution crop from a close pass where individual people are visible, as `stills/detail_<world>.png`. Count each world's buildings, people, boats, animals and trees from the scene itself and record them in `film/worlds.md`.

## The hook

This film will be posted on X, where people decide in a second whether to stop scrolling.

**Frame 0** is the thumbnail and must be one of the three best images in the film. The island town fills the upper two-thirds of the frame under the rainbow dome, sharp, vivid and already moving. No fade from black, no title, no dark frame.

**Timing.**
- **By 1.0 s:** a sail fills, people cross a lane and the waterfalls pour.
- **By 5.0 s:** the camera has risen out through the film, and it is clear to a stranger with the sound off that the town is inside a soap bubble.
- **Throughout:** something new at least every 3 seconds, and a pop that tops the opening.

**Colour.** Vivid worlds and true thin-film colour against a bright, sunny park.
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
- The sun's glints and the lighthouse beam stay small.

## The law

1. **The film's colours are computed, never painted.** A soap film is a thin layer of water (refractive index about 1.33). Its colour comes from interference between the light reflected off its front and back surfaces, including the half-wave phase shift at the outer one.
   - For each thickness and viewing angle, compute the reflected spectrum.
   - Integrate it against the incoming light using the CIE 1931 colour-matching functions.
   - Convert to linear sRGB with gamut mapping, and store the result as a thickness × angle lookup table.
   - The full real sequence must appear:
     - washed-out pastels where the film is a few micrometres thick
     - the vivid orders of magenta, blue, green and gold
     - silver-white
     - black below about 30 nm
   - Colours shift with viewing angle toward the rim.
2. **Gravity drains the film.** Liquid flows down through the film: the bottom is thickest, with a small drop gathering at the very bottom, and the top thins first, through silver to black. Evaporation thins it everywhere, so older bubbles have thinner, darker tops. The winter village's bubble is the oldest.
3. **The colours flow.** The bands are carried by a two-dimensional flow on the sphere, solved as a stream-function and vorticity field driven by drainage and gentle thermal convection over the sun-warmed path, not hand-animated noise, so they stretch, fold and marble as real films do. Base it on published work on flow in soap films and bubbles, and cite it.
4. **Bubbles meet as real bubbles do.** Where two bubbles in the stream touch, they join into a double bubble obeying Plateau's laws: three films meet at 120°, and the shared wall bulges into the larger bubble with the curvature set by the difference in their pressures (Young–Laplace).
5. **The pop is real.** The hole opens in the thinnest film, in the black at the top of the oldest bubble.
   - Its rim retracts at the Taylor–Culick speed, v = √(2σ / (ρh)), using:
     - the local thickness h
     - a published surface tension σ for soap solution, cited
     - the liquid's density ρ
   - The rim therefore speeds up through thin film and slows through thick.
   - The film ahead of the rim flaps, and the thickening rim sheds droplets, as published work on bursting soap films describes (cite it).
   - The whole pop takes milliseconds, so it plays in extreme slow motion, with a stated factor.
6. **Honest optics.** The film is nearly transparent, and its colours ride on Fresnel reflection: faint where you look straight through it, strongest at the rim.
   - Like a real bubble, it shows two faint mirror images of the park: an upright one from its convex front and an inverted one from the concave inside of its back.
   - The sun is a tiny bright glint.
   - The world inside is seen through the film, never replaced by it.
7. **One clock.** One timeline rules everything:
   - mild slow motion for most of the film, so the film's flow reads
   - extreme slow motion for the pop
   - a factor that eases smoothly between them and never jumps

## The park

- green grass, moss, flowers and a sunlit path
- dappled trees under a deep blue sky
- a child seen from a few metres away, backlit, blowing a stream of bubbles from a wand
- dozens of drifting bubbles, each with its own colours and its own world, and a double bubble among them

## The look

- **Real footage.** Macro photography with real depth of field and bokeh, computed from focal length, aperture and focus distance, always focused on the subject.
- **The pop** is shot with high-speed-camera crispness.
- **The park** is bright and sunny, under soft sky light.
- **Rendering.**
  - Physically based shading.
  - Motion blur from sub-frame accumulation.
  - AgX or ACES tone mapping.
  - Fine grain.
  - Clean antialiasing: render at 1.5× or higher and downscale.
- **Never** toon, flat, low-poly or plastic, no "rainbow gradient" fakery on the film, and no blurry or smeared stand-ins for detail. Every colour on the film comes from the thickness field and the lookup table.

## The film, second by second

One continuous camera move with no cuts, 1080×1350 at 60 fps, exactly 40.000 s. Times are targets, ±0.5 s.

1. **0.0–5.0 s, the hook.**
   - Frame 0 is inside the island town's bubble: the town, the harbour and the falls under the rainbow dome.
   - The camera skims the rooftops down a lane to the harbour as a sail fills.
   - It rises past the falls, up through the dome and out through the film. By 5.0 s the whole bubble hangs in the sunny park, the town plainly inside it.
2. **5.0–9.0 s, the stream.**
   - The camera glides along the stream of bubbles drifting from the child's wand, each with its own world visible through its film.
   - It passes the double bubble, two worlds side by side with a shared wall. The child is backlit in soft focus beyond.
3. **9.0–15.0 s, the desert oasis.** In through a film and low over the dunes beside the caravan, then into the market lanes of the domed city.
4. **15.0–21.0 s, the stormy sea.** Out and into the next bubble: through the rain squall, past the lighthouse, and alongside a fishing boat riding the swell.
5. **21.0–27.0 s, the winter village.** Into the oldest bubble: snow falling, skaters on the lake, lit windows, and the sky overhead drained to silver and black.
6. **27.0–33.0 s, the pop.**
   - A hole opens in the black sky above the village.
   - In extreme slow motion the rim sweeps down the dome, the film ahead of it flapping and throwing off droplets that fall among the snow.
   - As the film vanishes, the village, its sky gone, drops into the grass and settles in the moss, its windows still lit.
7. **33.0–40.0 s, the return.**
   - The camera rises from the moss past the child's wand as a fresh stream of bubbles pours out.
   - It finds the island town's bubble and passes back in through its film, settling exactly on frame 0. The last frame matches frame 0.

## Sound

All synthesized in code and deterministic. Use seeded noise only: no samples, no speech and no text-to-speech.

- **The score.** A delicate original score of celesta, glass harmonica, harp and soft strings, all in one key.
  - Each world brings its own chord and one gentle colour of its own: soft frame drum and plucked strings in the desert, low strings and a distant bell at sea, and soft, low-passed sleigh bells in winter.
  - Where the winter sky turns black, the music thins almost to silence.
- **Inside the worlds:** quiet, low-passed life (water, wind, a far-off crowd), never louder than the score.
- **The pop:** a soft, designed hit, never a crack, followed by droplets as tiny pitched glints in the key.
- **The park:** distant birds and children, low-passed and quiet.
- **The loop:** the music lands on the downbeat of its own first bar, so the film loops seamlessly.

**The sound must be pleasant.** People hear this loud on phones and earbuds, and nobody can listen during the build, so design it on purpose:
- **Harmony:** consonant and warm.
- **Envelopes:** attacks and releases of at least a few milliseconds.
- **Brightness:** low-pass bright oscillators, and use no raw square or sawtooth waves.
- **Highs:** no steady tone above 2 kHz for more than half a second, and no harsh 2–5 kHz resonance. The glassy sounds and bells stay soft.
- **Lows:** sub-bass below 60 Hz only for the pop.
- **Loudness:** −14 LUFS integrated (±1), true peak at or below −1 dBTP, and no clipping.
- **Report:** save ffmpeg's `ebur128=peak=true` summary as `audio_report/loudness.txt` and a spectrogram as `audio_report/spectrogram.png`. Fix any steady high tones or clicks it shows.

## The live page

- **Start.** One soft play icon. A click plays the film in real time with sound, in a centred 4:5 frame.
- **Explore mode** starts when the film ends, or on `E`:
  - Drag to orbit. The wheel zooms continuously from the whole park down to a single lane inside any bubble.
  - Click a bubble to fly in through its film to its world.
  - `P` pops the nearest bubble in slow motion, and `N` blows a new bubble with a new seeded world.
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
   - `flow.md`: the drainage and flow model, its parameters, and the published work it follows, with sources.
   - `pop.md`: σ, h, the rim speeds, the burst duration, the droplet sizes, the slow-motion factor and the time factor at every second of the film, with sources.
   - `worlds.md`: each world's layout and scale, its counts of buildings, people, boats, animals and trees, and how its variety is generated.
4. **`hook/`:** `colour.json`, `phone_0s.png` and `phone_2s.png`.
5. **`audio_report/`:** `loudness.txt` and `spectrogram.png`.
6. **`stills/`:** 10–12 frames, including:
   - frame 0
   - the whole bubble in the park with the town inside it
   - the stream with the double bubble
   - a street-level frame inside each of the four worlds
   - two moments of the pop
   - the village in the moss
   - the last frame beside frame 0
   - plus the four `detail_<world>.png` crops
7. **`NOTES.md`:**
   - what you built
   - the physics, with sources
   - the hook measurements
   - the controls
   - the render commands
   - the total build time

**Critique your renders harshly throughout the build.** Check each of these:
- Would a stranger stop scrolling on frame 0?
- Is it obvious by 5 s that the worlds are inside soap bubbles, really there, not reflected on the film?
- Pause anywhere inside a world: is the frame packed with sharp, distinct, living detail, with nothing smeared, repeated or standing in for detail? Do people read as people?
- Is each world unmistakably different from the others?
- Are the film's colours true thin-film colours, in the real order, faint where you look through it and strong at the rim?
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
- each world's counts of buildings, people and boats
- the film thickness range, the rim speed range and the slow-motion factor at the pop
- the mean pixel difference between the last frame and frame 0
- the controls
- a 3–5 line summary
