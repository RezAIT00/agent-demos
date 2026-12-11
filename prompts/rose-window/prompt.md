Create a single self-contained HTML file using three.js that renders "Rose Window": a 40-second vertical film of one full day inside an original Gothic cathedral, whose stained-glass light reveals a hidden town. A whole miniature town lies across the cathedral's floor, steps, pillar bases and tombs, and it exists only where coloured light from the windows falls. In the shade there is only bare stone. Wherever a patch of light lands, that part of the town is there, alive and lit in the colour of the glass. As the sun really moves, the patches sweep across the floor and show the town piece by piece. Once in the film, the camera drops into the light and flies through the town's streets.

**The story.**
- **Frame 0.** Early morning. Three patches from the east rose lie side by side on the worn floor: ruby, gold and cobalt. Inside them the town's old quarter is awake. One cobbled street runs from red light into gold and on into blue, past steep roofs, a bell tower and a canal bridge full of people, under a slanting ruby shaft full of drifting incense.
- **The windows.** The camera rises up the beam to the great east rose, blazing with sunrise. Across the nave lie a dozen more patches, and each one shows a different part of the same town.
- **The day moves.** As the sun climbs, the patches slide across the floor and over the pillars. At each patch's leading edge the town rises out of the stone, and at its trailing edge it settles back. Where two patches overlap, the town there is lit by their added colour.
- **Noon.** The sun swings south. The east patches shrink and leave, and the south transept rose lights the market square and the town's own little cathedral at the crossing. The north rose gets no direct sun on this date. It glows pale on sky light but throws no patch, so the stone beneath it stays bare.
- **Through the town.** In the afternoon the camera dives into a broad patch of light and flies through the town at street and rooftop height. The light's edge sweeps across the streets as it flies, raising the town ahead of the camera and laying it down behind.
- **Sunset.** The low sun pours through the west rose and stretches its image down the whole length of the nave. For the only time in the film, nearly the whole town stands revealed at once, in every colour of the glass. This is the climax.
- **Night and dawn.** The light climbs the east wall and the town sinks back into the stone. The full moon rises in the east, and its faint light through the glass raises a sleeping town of dark roofs and warm windows. At dawn the ruby, gold and cobalt patches land on the old quarter again, and it wakes. The last frame is frame 0.

Make it as mind-blowing as is physically possible: extremely detailed and photorealistic, like a cinematographer's time-lapse of a real cathedral, with a real miniature town in it that a probe lens can fly through. There is one piece of magic: the town exists only where the light falls. Everything else is honest, following "The law" below.

## No text

- The film and the live page have no captions, titles, credits, labels, numbers, counters, timestamps, logos or watermarks.
- **Nothing in the cathedral has writing:** tomb slabs carry plain carved figures and no inscriptions, the windows show patterns and figures but no lettering, and there are no invented scripts.
- **Nothing in the town has writing:** inn and shop signs are pictures only (a boot, a loaf, a key), and there are no house numbers, banners, posters or boat names.
- Check every still at full size for anything that reads as text, and fix it.

## The hook

This film will be posted on X, where people decide in a second whether to stop scrolling.
- **Frame 0 is the thumbnail.** It must be one of the three best images in the film. The old quarter fills the frame, sharp, vivid, many-coloured and already alive, with the soft edge of the light visible so the idea reads at once. No fade from black, no title card, no slow establishing shot, no dark or murky frame.
- **Something happens by 1.0 s.** The bell tower rings, lanterns rise from the canal, and the ruby patch's edge slides so that new roofs rise out of the stone.
- **The idea is clear by 5.0 s** to a stranger with the sound off: the coloured light from the window reveals a living town that is not there in the shade.
- **Something new arrives at least every 3 seconds,** and the sunset reveal tops the opening.
- **No dead stretches.** No whip pans: the camera turns smoothly, never faster than about 90° per second. The picture never sinks into a dim or murky stretch, at any time of day.
- **Colour.** Vivid and many-hued: ruby, cobalt, gold, emerald, violet and the added colours where patches overlap, against warm limestone and the town's warm lamps.
  - For every 6th frame of the finished video, count the 30° HSV hue bins that hold at least 3% of the pixels with saturation ≥ 0.35 and value ≥ 0.25.
  - Every sampled frame in the first 5 s needs at least 4 bins and a mean value of at least 0.30.
  - Every later frame needs at least 3 bins and a mean value of at least 0.13, so the brief night must still glow.
  - Save the per-frame results as `hook/colour.json` and a plot as `hook/colour.png`.
  - A failing second is a bug. Fix it by changing the composition, the exposure or the moment shown, and re-measure. Never leave one unfixed or explain it away.
- **The phone test.** Save frame 0 and the frame at 2.0 s, scaled down to 432×540, as `hook/phone_0s.png` and `hook/phone_2s.png`. Look at them at that size. If the town is not instantly readable as a town, redesign the opening.
- **Vertical.** The film is 4:5 (1080×1350). Keep the hero in the upper two-thirds, and nothing important in the bottom 12%, where X lays its controls.
- **Photosensitivity.** Under time-lapse, a passing cloud makes light strobe, so the day is clear and cloudless. There are no full-frame flashes, and nothing large flashes more than three times per second.

## The law

1. **The real sun and moon.**
   - The cathedral stands at a stated latitude of about 49° N, its axis pointing due east. The day is a real date near an equinox when the moon is full. Find one, and cite the ephemeris.
   - On that date the sun rises close to due east and sets close to due west. It reaches about 41° at noon, so the east rose catches the morning, the south rose midday and the west rose the evening, while the north rose receives no direct sun at all.
   - The full moon rises in the east around sunset and crosses the sky through the night.
   - Compute sun and moon positions with a published algorithm (for example Meeus or NOAA's), and record them in `light/sun.md`.
2. **Real glass.** Every colour comes from a real colourant, and its light is computed from a published transmission spectrum: sunlight × transmission → CIE XYZ → sRGB, with gamut mapping. Cite each spectrum in `light/glass.md`.
   - **Blue:** cobalt. Cobalt glass also passes some deep red, which gives medieval blue its violet cast, so check that your spectrum shows it.
   - **Red:** flashed copper ruby, a thin red layer on clear glass, because copper ruby is too dark in bulk. (Gold ruby is a later invention. If you use it, say so.)
   - **Yellow:** silver stain.
   - **Purple:** manganese.
   - **Green:** copper and iron.
   - **"White":** medieval clear glass is faintly green from iron.
   - Hand-made glass varies in thickness and holds bubbles, so the colour varies within each pane and every patch is mottled.
3. **Real projection.**
   - The patches are the window's tracery and lead lines cast along the true sun direction onto the real surfaces: floor, pillar drums, steps, tomb slabs and choir stalls.
   - The sun's disc is about 0.53° across, so each edge blurs by the throw distance times about 0.0093. That is roughly 23 cm at 25 m, so far patches are soft blobs, and only patches near a window are crisp.
   - On the floor, a patch is stretched by 1/sin(sun altitude), so at sunrise the light lands on the pillars and the west wall before it reaches the floor. With the sun within about 5° of the horizon the stretch is more than tenfold, which is what lets the sunset light reach down the whole nave.
   - The light is warmer and dimmer when the sun is low, because it crosses more air.
   - Record the geometry, the throw distances and the penumbra widths in `light/projection.md`.
4. **Light adds.** Where two patches overlap, their light adds: red and green make yellow, red and blue make magenta, and blue and green make cyan. Never mix overlaps like paint. The town under an overlap is lit by the added light.
5. **Visible beams only where there is dust.** Shafts show only where incense and dust scatter the light. Motes glitter inside the beams and are invisible outside them.
6. **Honest time.**
   - One full day plays in 40 s. The time-lapse runs slower around sunrise and sunset and fastest at midday and midnight, with smooth ramps.
   - Only the sun, the moon, the light and the shadows follow the time-lapse. The townspeople live at real speed inside the light.
   - At night, moonlight is roughly 400,000 times fainter than sunlight, so the camera's exposure rises smoothly as a real camera's would. Moonlight is reflected sunlight, so the moon's patches carry the same colours, only far fainter.
   - The next morning's sun is very slightly displaced from the first. Choose the moment that matches frame 0 best, and record the residual shift.
   - Record the time and the exposure at every second in `light/sun.md`.
7. **The town is lit honestly.**
   - The town's materials are real: limestone, plaster in many colours, timber, clay tile, slate, lead, glass and water. Each is lit by the light of its patch, computed like everything else. Under ruby light a blue door looks nearly black, and the town's own colours show fully only under the pale "white" glass and where patches overlap.
   - The town's lamps, forges and windows add their own warm light, which lights its streets and casts their shadows.
   - The town's own shadows follow the real sun direction: at sunrise every tiny tower throws a long shadow away from the east rose.

## The town

- **One town, at 1:200 scale.** A 1.7 m person is 8.5 mm tall, and a four-storey house is about 7 cm. It is a single original place, a European river-and-canal town grown over centuries, laid out once across the whole interior.
- **It never moves.** Every street is always at the same spot on the floor. When light returns to a spot, the same buildings rise there, and the life in them has carried on.
- **How it shows.** The light is the only thing that shows the town. In shade there is only worn stone, with no trace of it.
  - Across each patch's soft edge, the town rises out of the stone in order: first the street plan as a faint relief, then walls, then roofs and towers, then lamps, people, boats and smoke. At the trailing edge it settles back in reverse.
  - The rise follows the penumbra. Near a window the edge is crisp and the town rises abruptly; far away it rises through a wide band of soft mist.
- **The stone is the terrain.** Each part of the cathedral becomes a quarter of the town:
  - **the east end of the nave:** the old quarter, with steep roofs, a bell tower, a canal and bridges (frame 0)
  - **the floor's inlaid labyrinth** (an original design): the canal quarter, whose grooves are canals with boats, locks and bridges, and whose path is the street that winds to a fountain square at its centre
  - **the chancel steps:** terraced cliffs with a waterfall and a water mill, and the harbour at their foot with tall ships at anchor
  - **the pillar bases:** hill towns with walls and a castle. Where the light climbs a pillar drum, a cliff town of houses on stilts, stairways and a funicular clings to the stone.
  - **the carved tomb effigy:** a sleeping giant's landscape, with terraced vineyards and orchards on the folds of its robes
  - **the choir stalls:** a timber quarter of workshops and boatyards on the carved oak
  - **the crossing:** the main market square and the town's own little cathedral, whose own tiny rose window throws its own tiny coloured patch on its own floor
  - **in between:** town walls and gates, roads, fields, orchards, windmills and a river
- **Life,** at real speed inside the light. There are hundreds of people, every one doing something, and no two alike:
  - bell ringers and swinging bells, lamplighters, a smith at a glowing forge
  - a market with stalls of fruit, fish, cloth and flowers
  - boats and barges poling along the canals, ships loading at the harbour, a water mill turning
  - a wedding procession crossing a bridge, children chasing a dog, washing lines between houses
  - carts and horses, chimney smoke, birds over the roofs, and a fair with a carousel at dusk
- **The cathedral** is original:
  - a flat east end with a great rose over three tall lancets, north and south transept roses, and a west rose over the portals
  - clustered piers, ribbed vaults, a triforium and clerestory
  - a worn limestone floor with plain tomb slabs, choir stalls, candles in a side chapel, and a censer's smoke drifting after early mass

## The minutiae

Zooming in must always pay off. Test it by stopping a few centimetres from any lit patch: nothing should look empty, blurry beyond the lens, generic, or like a model railway.
- **Buildings:** every one different in height, width, age and roofline. Deep window reveals with shutters, eaves and gutters, chimneys, dormers, balconies and flower boxes, weathered plaster, moss on tiles, and timber framing that sags with age.
- **Streets:** cobbles and worn steps, puddles reflecting the coloured light, crates, barrels and carts, lanterns on brackets, and washing lines.
- **Water:** canals with real reflections and the ripples of passing boats, spray at the waterfall, and moored ships and gulls in the harbour.
- **The edge of the light:** houses half risen out of the stone, and a street fading into bare floor.
- **The cathedral's own stone:** tool marks, worn hollows, candle-wax drips and dust.

## Through the town

Once in the film, the camera goes through the town at its own scale, like a probe macro lens on a tiny drone:
- It flies for at least 7 seconds at street and rooftop height and covers at least 1.5 m of floor, which is 300 m of town.
- Its route runs down a main street between the houses, under a town gate, across the market square, along a canal under its bridges, and out over the waterfall at the chancel steps.
- People, boats and carts pass close to the lens at real speed. The camera never passes through anything.
- The cathedral looms over the town the whole time: the pillars are mountains, the vault is the sky, and the rose window is the sun.
- The sun keeps moving during the flight, so the edge of the light sweeps across the streets: houses rise ahead of the camera and settle behind it, and at the end of a street the town fades into the soft edge and the bare stone beyond.

## The look

- It must look like real time-lapse footage from a real camera, not a game or a CG demo:
  - physically based stone, glass, metal, wood, tile, plaster and water, with bounce light so coloured light glows faintly on nearby stone
  - a real lens with depth of field and real bokeh, computed from focal length, aperture and focus distance; inside the town, a probe macro lens with its true, shallow depth of field
  - deterministic motion blur from sub-frame accumulation
  - AgX or ACES tone mapping, fine grain and clean antialiasing (render at 1.5× or higher and downscale)
- **The town is real architecture in miniature.** It must never look like simple models, boxes with windows painted on, a model railway, a game or a CG demo. Every building is modelled with real depth, and none is an identical copy of another.
- **Never** low-poly, flat-shaded, toon, voxel or plastic.
- Use instancing and GPU-generated detail; only what the camera sees needs to exist, but whatever the camera passes close to must hold up.

## The film, second by second

One continuous camera move with no cuts, 1080×1350 at 60 fps, exactly 40.000 s. Times are targets, ±0.5 s.

1. **0.0–5.0 s, the hook.** Frame 0: low over the old quarter where the ruby, gold and cobalt patches lie side by side. Bells ring, lanterns rise, and the ruby patch's edge slides so new roofs rise out of the stone. The camera lifts up the ruby beam through drifting incense to the blazing east rose, revealing more patches across the nave, each holding another part of the town.
2. **5.0–11.0 s, morning.** The patches slide down the pillars and across the floor as the sun climbs. A cliff town rises on a pillar drum in cobalt light and settles back as the patch moves on. The harbour at the foot of the chancel steps rises under gold light, ships at anchor. Ruby and cobalt meet over the canal quarter, and its canals and bridges glow magenta where they overlap.
3. **11.0–16.0 s, noon.** The east patches shrink and slip away. The camera turns smoothly into the crossing as the south rose lights the market square and the little cathedral, with its tiny rose patch on its own floor. Beyond, the north rose glows pale on sky light above bare stone.
4. **16.0–24.0 s, through the town.** The camera drops into a broad south patch and flies through the streets, as "Through the town" describes. Time speeds up and the light warms, and the edge of the light sweeps across the streets ahead.
5. **24.0–31.0 s, sunset, the climax.** The camera rises out of the streets as the west rose fires. The low sun stretches its image down the whole nave and the clerestory windows add their own patches. For the only time, nearly the whole town stands revealed at once, every quarter in a different colour, with its lamps coming on. The camera glides high down the nave over it all.
6. **31.0–36.0 s, dusk and night.** The light climbs the east wall and the town settles back into the stone, quarter by quarter. The full moon rises through the east rose and lays faint coloured patches on the floor. A sleeping town rises in them: dark roofs, warm windows and a lamplighter making the rounds. Candles glow warm in the side chapel.
7. **36.0–40.0 s, dawn.** The sky pales, and the sun rises behind the east rose. The camera descends a fresh ruby beam as the ruby, gold and cobalt patches land and the old quarter wakes. The last frame matches frame 0.

## Sound

All synthesized in code and deterministic: seeded noise only, with no samples, no speech and no text-to-speech.
- **The score:** an original choral-and-organ score in one key, with wordless synthesized voices, that follows the day: a dawn hymn, a bright noon, a full-organ sunset climax, a hushed night, and a return to the opening bar at the loop.
- **The town has its own sounds** in the score's key: the old quarter's bells, a fiddle and hand drum at the market, water and creaking rigging at the harbour, and the mill wheel at the waterfall. Each quarter is heard only while it is lit, and falls silent as its light leaves.
- **Inside the town,** during the flight, its sounds pass the camera in true stereo and distance: footsteps, cartwheels, the smith's hammer, the fountain, and soft wordless voices. The sound is close and dry in the streets, and opens back into the cathedral's reverb as the camera rises.
- **The space:** the reverb is the cathedral's own. Use a measured reverberation time for a large Gothic cathedral (several seconds; cite it), shaped so the music stays clear.

### The sound must be pleasant

- Musical and warm: consonant harmony, soft attacks and releases, no detuned beating.
- Nothing is piercing: no steady tone above 2 kHz lasting longer than half a second, no harsh peaks at 2–5 kHz, and no hiss.
- The low end is balanced: the organ pedal supports the mix but never booms. Keep sub energy below 60 Hz for the sunset climax, and high-pass everything else.
- **Mastering:** −14 LUFS integrated (±1), true peak at or below −1 dBTP, no clipping, and a mix that works in mono.
- Save a spectrogram as `audio/spectrogram.png`, inspect it for steady tones, harsh bands and clicks, and put the `ebur128=peak=true` results in NOTES.md.

## The live page

- **Opening.** Opened normally, the page shows one soft play icon and no words. A click plays the film in real time with sound, in a 4:5 frame.
- **Explore mode.** When the film ends, or on `E`, it switches to explore mode:
  - Drag to orbit the nave, and use the wheel to zoom from the whole cathedral down into the town.
  - `Up` and `Down` move the time of day, and the light and the town follow exactly.
  - `Left` and `Right` change the date through the year, so the sun's path changes honestly. In midsummer, the north rose catches early and late sun, and the town beneath it wakes.
  - Click any lit patch to drop into the town there, then fly through its streets with `W`, `A`, `S`, `D` and the mouse.
  - `T` replays the film and Space pauses.
- **Performance.** At least 40 fps at 1080×1350 on this PC's GPU (name it in NOTES.md). The page is ready within 20 seconds.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, art, sound, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it, even to fetch a web page. Use your own tools.

1. **`rose-window.html`** is the single self-contained file.
   - The only external dependency is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map.
   - Measured data tables (spectra, ephemeris constants) may be embedded.
   - Every model, texture and sound is generated in code, with no downloaded models, images, HDRIs, fonts or audio.
   - **With `?render=1`** it shows no UI and exposes:
     - `window.ready`, a promise that resolves when everything is built
     - `window.renderAt(t)` for t from 0 to 40 s, which poses everything for time t and renders exactly one frame, independent of the wall clock or earlier frames (the same t gives the same image)
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo, rendered offline and deterministically
2. **`rose-window.mp4`** is rendered from that same file.
   - 1080×1350, 60 fps, exactly 40.000 s (2400 frames).
   - Video: H.264 High, yuv420p, BT.709, CRF 16 or lower, `-movflags +faststart`.
   - Audio: AAC-LC, 48 kHz stereo, 320 kb/s, from `renderAudio()` and exactly as long as the video.
   - Capture each frame at `t = frame / 60` through `renderAt`, with a locally installed `playwright-core` driving the machine's Edge or Chrome, and pipe the frames into ffmpeg, resumably in chunks. Never screen-record in real time.
   - WebGL must run on the real GPU (`WEBGL_debug_renderer_info` reports the real GPU, not SwiftShader). Render at 1.5× (1620×2025) or higher and downscale, and verify the output with `ffprobe`.
3. **`light/`** holds `sun.md`, `glass.md` and `projection.md`, as described in "The law".
4. **`hook/`** holds `colour.json`, `colour.png`, `phone_0s.png` and `phone_2s.png`.
5. **`audio/`** holds `spectrogram.png`.
6. **`stills/`** holds 10–14 PNG frames from the finished video: frame 0, the east rose, houses half risen at a patch's edge, the magenta canal quarter, noon with bare stone under the north rose, three frames from the flight through the town (the main street, the market square and the canal), the whole town at sunset, the moonlit night town, and the last frame.
7. **`NOTES.md`** records what you built, the law and its sources, the town's layout (which quarter lies on which part of the cathedral), the hook and loudness results, the live-page controls, the exact render commands and the total build time.

Inspect your renders throughout the build and critique them harshly:
- Would a stranger scrolling X stop on frame 0, and is the idea clear by 5 s?
- Does it look like real footage of a real cathedral, with a real town in it?
- Does the town exist only in the light, rise and settle at the patches' edges, and always come back in the same place?
- In the flight through the town, do the streets look like real streets, with nothing that looks like a simple model?
- Are far patches soft and near ones crisp, do overlaps add like light, and does every patch follow the real sun?
- Is every second vivid, many-coloured and bright enough, with `hook/colour.json` to prove it?
- Is there any text anywhere?

Fix z-fighting, popping, flicker, aliasing, light leaking through stone, and patches that ignore the surfaces they land on. Render the same t twice and confirm the images match. Review the encoded video every second, and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `rose-window.html` and `rose-window.mp4`
- the `ffprobe` resolution, fps, frame count, duration, file size and audio format
- the integrated loudness and true peak
- the date, latitude and sun altitude at noon
- the largest and smallest penumbra width, and the largest time-lapse factor
- the town: its scale, and the start and end time of the flight through it and the floor distance it covers
- the fewest hue bins and the lowest brightness, in the first 5 s and overall
- the loop check: the mean pixel difference between the last frame and frame 0, and the residual sun shift across the seam
- the live-page controls
- a 3–5 line summary
