Create a single self-contained HTML file using three.js that renders "Lava Lamp World": a 40-second vertical film about the living worlds inside a lava lamp at night. Every blob of glowing wax is a floating island with a whole town on it, with streets, forests and harbours, drifting through a sky of violet liquid, and the bulb in the base is their sun, shining up through the ground.

**The story.**
- **Frame 0.** Two islands meet in mid-sky. The seam between them is a glowing ridge of molten magenta wax rolling inward, and the towns on both shores collide along it: streets buckle into each other, two harbours become one, crowds pour across.
- **The sun.** An island sinks toward the light. Its ground turns translucent and glows from beneath. It is high summer above the warm pool, where the metal coil lies like a mountain range of copper rings.
- **Birth.** A plume of wax rises out of the pool and lifts a new island. Its neck thins, and a town built across it tears in two as its people race over the last narrowing bridge before it snaps.
- **Winter.** The young island rises into the cold, dark top of the lamp. Its wax clouds over and stiffens, windows light up, and it hangs under the glass cap before it begins to sink.
- **The world.** Pulling back: dozens of islands rising and falling at once, each with its lit streets, bent and magnified by the curved glass.
- **The reveal.** The camera passes out through the glass: it is a lava lamp on a nightstand, the only light in a dark bedroom. Then it glides back in to the merging islands of frame 0, and the film loops.

Make it as mind-blowing as possible: extremely detailed and photoreal, like the finest macro photography of a real lava lamp, with impossible life inside it and towns so finely built that every frame rewards a pause. And make it honest, following "The law" below.

## No text

No captions, titles, labels, numbers, logos or watermarks in the film or on the live page, and no writing in the world: no signs, banners, ship names or invented scripts. The live page uses icons only. Check every still at full size for anything that reads as text.

## The hook: the first five seconds decide everything

This film will be posted on X, where people decide in a second whether to stop scrolling.
- **Frame 0 is the thumbnail,** so it must be one of the three best images in the film. The merge fills the upper two-thirds of the frame, close enough that the colliding streets, buildings and crowds read clearly, sharp, vivid and already moving. No fade from black, no title card, no slow establishing shot, no dark or murky frame.
- **Something happens by 1.0 s:** the seam visibly rolls inward and the first streets meet.
- **The idea is clear by 5.0 s** to a stranger with the sound off: these are towns living on the wax of a lava lamp.
- **Then it gets even better:** something new at least every 3 seconds, and the pinch-off and the reveal top the hook.
- **Colour.** Vivid at every second: magenta wax, violet-to-blue liquid, the gold sun, green forests, warm windows. Prove it:
  - For every 6th frame of the finished video, convert to HSV and count the 30° hue bins that hold at least 3% of the pixels with saturation ≥ 0.35 and value ≥ 0.25.
  - Every sampled frame in the first 5 s needs at least 4 such bins and a mean value of at least 0.30. Every later frame needs at least 3 bins and a mean value of at least 0.13.
  - Save the results as `hook/colour.json` and a plot as `hook/colour.png`, and fix every second that fails.
- **The phone test.** Save frame 0 and the 2.0 s frame at 432×540 as `hook/phone_0s.png` and `hook/phone_2s.png`; if they are not instantly striking at that size, redesign the opening.
- **Vertical.** 1080×1350 (4:5). Keep the hero in the upper two-thirds and nothing important in the bottom 12%, where X lays its controls.
- **Photosensitivity.** No full-frame white flash, nothing large flashing more than three times per second, and every brightness change smooth. Save a plot of mean frame luminance as `hook/luma.png` and check it.

## Extremely detailed, and shown

The towns on the wax are the reason to watch. Build them for real and put the camera among them.

- **Scale.** The worlds are built at 1:5,000 (see "The law"), so a house is about 2 mm and a person 0.34 mm: close macro shots show people as people.
- **Detail at every distance.** From the whole lamp down to a single street, the towns hold up:
  - individual buildings with roofs, windows, doors, balconies and lit interiors
  - streets, stairs, bridges, squares and lamps
  - trees with leaves up close, and terraced fields
  - moored sky-ships with hulls, rigging and lights
  - glowing fissures where the wax is warmest
- **Living.** People walk, crowd, run, work and wave, with moving limbs. Sky-ships sail, lanterns sway, and smoke and steam rise. Each of the two islands in frame 0 has at least 150 distinct buildings and at least 300 people, and every island the camera comes close to is as rich.
- **Variety, not copies.** Each island has its own architecture, generated procedurally from seeds with real variation in shape, size, colour and wear, so no two buildings or people are visibly identical. No visible tiling or repeating texture anywhere: on the land, the wax, the liquid or the room. Use GPU instancing and levels of detail; only what the camera sees needs to exist.
- **Built on the wax.** The towns stand on the wax and follow its surface as it moves: streets buckle where it bulges, buildings lean and slide where it stretches, and at a merge or a pinch-off the streets themselves collide and tear.
- **No stand-ins.** No noise, speckle, blur, smears, slabs or flat textures pretending to be a town, a crowd or a forest. If a crop at full size shows mush where a thing should be, build the thing. Even in the widest shot, the islands read as towns, with lit streets and rooftops, not patches of colour.
- **Sharp.** The subject of every shot is in crisp focus. Depth of field separates near from far but never hides missing detail, and motion blur stays light enough in close passes that the detail still reads.
- **Shown.** At least 24 of the 40 seconds are close to a town, at rooftop or street height, where buildings and people read as individuals. The merge, the summer festival, the bridge race and winter each get a close pass where people are clearly people, doing things.
- **Proof.** Save a full-resolution crop from each of those four close passes, with individual people visible, as `stills/detail_merge.png`, `stills/detail_summer.png`, `stills/detail_bridge.png` and `stills/detail_winter.png`. Count the buildings, people and sky-ships on each island the camera visits from the scene itself, and record them in `lamp/worlds.md`.

## The law

1. **A real lamp.** Model one real-size lava lamp: a tapered glass vessel on a metal base, with a bulb of a stated wattage typical of real lamps heating the wax through a metal wire coil lying at the bottom. Match the dimensions and wattage to a common real lamp, look them up and cite them.
2. **Real buoyancy.** Cool wax is slightly denser than the liquid around it. Warm wax expands and becomes slightly less dense, so it rises. Use cited densities and thermal expansion coefficients for the wax and for the liquid. Drive each blob's buoyancy from its own temperature: heated by the bulb at the base, cooled near the top and through the glass.
3. **Real instability.** New blobs are born as Rayleigh–Taylor plumes, warm and lighter wax pushing up into the denser liquid in fingers. They rise, cool, slow, stall near the top and sink back.
4. **Real merging and pinch-off.**
   - Blobs that touch merge, resisted for a moment by the thin film of liquid trapped between them.
   - A rising plume's neck thins and snaps by the Rayleigh–Plateau instability, set by interfacial tension against viscosity.
   - Use cited interfacial tension and viscosities. The coil at the base helps sinking wax rejoin the pool, as it does in real lamps.
5. **Real speeds, honest time.** Blobs move at real lava-lamp speeds, derived from the stated fluid properties and checked against published descriptions or measurements, shown at a stated time factor that changes smoothly (slower at citizen scale, faster in the wide shots) and never strobes. Record it at every second in `lamp/time.md`.
6. **One deterministic simulation.** Use any method you like: an axisymmetric or 3D level set, SPH, or blobs driven by the buoyancy, drag, merging and pinch-off rules above. The motion must come from one seeded, deterministic simulation of the stated parameters, identical on every run. NOTES.md says plainly what it simplifies.
7. **Real light.** The bulb is the only light inside the lamp. It glows up through the pool and every island by subsurface scattering, so warm wax near the sun is translucent and bright and cooler wax up high is deeper in colour and dimmer, as in a real lamp. The liquid scatters and tints the light; the curved glass refracts and magnifies everything with real refractive indices (cite them) and adds Fresnel reflections of the room.
8. **The scale.** The worlds are built at 1:5,000: a 4 cm blob is a 200 m island, the 40 cm lamp is a sky 2 km tall, a house is about 2 mm, a 1.7 m person is 0.34 mm tall, and everything on an island is true to that scale. Gravity points down the lamp, so towns stand on the upper surfaces of the islands.

## The worlds

- **Islands.** The upper surface of every blob is land: forests, terraced fields, a town, and a harbour of moored sky-ships at the rim, with glowing fissures where the wax is warmest. Each island has its own architecture (domes, needle spires, stilt towns on the soft edges), so when two merge, their styles collide street by street.
- **Seasons by height.** Summer near the sun: translucent glowing ground, gardens and festivals. Winter under the cold cap: the wax stiffens and clouds over, the land turns matte and deep in colour, and lanterns and windows light up.
- **The Pool.** At the base lies a molten magenta sea where islands sink home and dissolve, ringed by the copper coil like a mountain range, with the bulb blazing beneath it as the sun. Every island is born from it again.
- **Sky-ships** ferry citizens between islands, riding the liquid's convection currents.
- **The edge of the world** is the glass, whose curve bends the dark bedroom beyond into a vast, distorted landscape.

## The look

- **Real macro photography of a real lava lamp:** honest depth of field with real bokeh from focal length, aperture and focus distance, always focused on the subject, and subtle vignetting.
- **Physically based throughout:** subsurface scattering in the wax, volume scattering in the liquid, refraction and Fresnel at the glass, brushed metal on the base, a bedroom lit only by the lamp.
- Deterministic motion blur from sub-frame accumulation, AgX or ACES tone mapping, fine film grain, and clean antialiasing (render at 1.5× or higher and downscale).
- **Never:** low-poly, toon, voxel or plastic looks, visible tiling or identical copies, or blurry and smeared stand-ins for detail.

## The film, second by second

One continuous camera move with no cuts, fades or dissolves, 1080×1350 at 60 fps, exactly 40.000 s. Times are targets, ±0.5 s.

1. **The merge (0.0–5.0 s).** Frame 0: two islands meeting in mid-sky, the magenta seam rolling inward, two towns colliding along it. The camera skims along the seam at rooftop height as streets buckle together, harbours join and crowds cross, then lifts to show both islands fusing into one.
2. **Down to the sun (5.0–12.0 s).** The camera rides a sinking island toward the light, low over its streets: the ground turns translucent and glows and summer festivals fill the squares. Then the coil and the Pool open out below, blazing gold and magenta.
3. **Birth (12.0–20.0 s).** A plume swells out of the Pool and lifts a new island with a town built across its neck. The camera flies along the narrowing bridge beside the people racing over it, and the neck snaps cleanly into two islands drifting apart.
4. **Winter (20.0–28.0 s).** The camera rises with the young island into the cold top of the lamp, close over its rooftops. Its wax clouds over, windows and lanterns light up street by street, and it stalls under the glass cap, hangs, and begins to sink.
5. **The whole world (28.0–34.0 s).** Pulling back: the full column of the lamp, dozens of islands rising and falling, merging and splitting, every one with its lit streets, all bent by the glass.
6. **The reveal (34.0–37.0 s).** The camera passes out through the glass in one continuous move, the refraction sweeping across the lens, into the dark bedroom: the lamp glowing on a nightstand, its violet and magenta light on the walls.
7. **The return (37.0–40.0 s).** The camera glides back in through the glass the same way and lands exactly on the composition of frame 0. The last frame matches frame 0.

## Sound

All synthesized in code, deterministic and seeded: no samples, no speech and no text-to-speech.
- **The music:** an original slow, warm theme in a major key at about 70 bpm, with soft bell-like keys and pads, and lava-like bass swells that follow the rise and fall of the biggest islands.
- **Merges** bloom as warm, resolving chords. **The pinch-off** lands on one gentle, designed pluck at the moment the neck snaps.
- **The towns** are heard only as faint distant bells and a low-passed murmur.
- **The reveal:** the score thins to one quiet, warm chord in the still bedroom, then returns to its opening bar, so the soundtrack loops seamlessly into its own start.

## The sound must be pleasant

Nobody can listen during the build, so design it to be pleasant on purpose, and measure it.
- **Musical and warm:** consonant harmony, soft attacks and releases of at least a few milliseconds, no raw square or sawtooth waves, no dissonant clusters, sirens or drones.
- **Nothing piercing:** no steady tone above 2 kHz lasting longer than half a second, no resonant peaks in the 2–5 kHz band, no hiss bed.
- **A balanced low end:** deep swells that never boom. Sub energy below 60 Hz only for the biggest merges; high-pass everything else. A gentle stereo field that works in mono.
- **Mastering:** −14 LUFS integrated (±1), true peak at or below −1 dBTP, no clipping. Measure with ffmpeg's `ebur128=peak=true` and record the results in NOTES.md.

## The live page

- **Opening.** Opened normally, the page shows one soft play icon and no words. A click plays the film in real time with sound, in a 4:5 frame centred in the window.
- **Explore mode** (when the film ends, or on `E`): drag to orbit and wheel to zoom continuously from the whole bedroom down to one street of one town; click an island to follow it; `Up` and `Down` change the bulb's wattage within a stated safe range and the convection honestly speeds up or slows; `T` replays and Space pauses.
- **Performance:** at least 40 fps at 1080×1350 on this PC's GPU (name it in NOTES.md), ready within 20 seconds with a thin loading ring as the only indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, art, sound, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it, even to fetch a web page. Use your own tools.

1. **`lava-lamp-world.html`** is the single self-contained file.
   - The only external dependency is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map. Measured data tables may be embedded. Every model, texture and sound is generated in code: no downloaded models, images, HDRIs, fonts or audio.
   - Opened normally, it is the live page described above.
   - **With `?render=1`** it shows no UI and exposes:
     - `window.ready`, a promise that resolves when everything is built
     - `window.renderAt(t)`, with t in seconds from 0 to 40, which poses the whole film and camera at time t and renders exactly one frame, independent of the wall clock and of previously rendered frames, so the same t always gives the same image
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo (Float32 arrays or a WAV ArrayBuffer), rendered offline and deterministically
2. **`lava-lamp-world.mp4`** is rendered from that same file.
   - **Format:** 1080×1350, 60 fps, exactly 40.000 s (2400 frames).
   - **Video:** H.264 High, yuv420p, BT.709, CRF 16 or lower, `-movflags +faststart`.
   - **Audio:** AAC-LC, 48 kHz stereo, 320 kb/s, from `renderAudio()`, exactly as long as the video.
   - **Capture** frames at `t = frame / 60` with locally installed `playwright-core` driving the machine's Edge or Chrome, calling `renderAt` for each frame and piping the frames into ffmpeg, resumable in chunks. Never screen-record in real time.
   - Check that WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader). Render at 1.5× (1620×2025) or higher and downscale. Verify with ffprobe.
3. **`lamp/`** holds:
   - `fluids.md`: the lamp's dimensions and bulb wattage; the wax's and liquid's densities and thermal expansion coefficients, viscosities, interfacial tension and refractive indices, all with sources; the simulation method and what it simplifies
   - `time.md`: the time factor at every second of the film, and why
   - `worlds.md`: each visited island's architecture and its counts of buildings, people and sky-ships, and how the variety is generated
4. **`hook/`** holds `colour.json`, `colour.png`, `luma.png`, `phone_0s.png` and `phone_2s.png`.
5. **`stills/`** holds 10–12 PNG frames from the finished video: frame 0, a street-level frame at the merge, the summer festival, the Pool and coil, the bridge mid-race, winter under the cap, the whole lamp, the bedroom reveal, and the last frame beside frame 0, plus the four `detail_*.png` crops.
6. **`NOTES.md`** records what you built, the law and its sources, the hook measurements, the loudness measurements, the live-page controls, the exact render commands and the total build time.

Inspect renders throughout the build and critique them harshly:
- Would a stranger scrolling X stop on frame 0, and is the idea clear by 5 s?
- Pause anywhere close to a town: is the frame packed with sharp, distinct, living detail, with nothing smeared, tiled, repeated or standing in for detail? Do people read as people?
- Even in the widest shot, do the islands read as towns?
- Does it look like real macro footage of a real lava lamp with impossible worlds in it, not a game or a CG demo?
- Does the wax move like real lava-lamp wax: rising warm, stalling cool, merging past a brief resisting film, necking and snapping?
- Does all the light come from the bulb below, glowing up through the wax?
- Do the towns really collide at the merge and tear at the pinch-off, with people visibly racing?
- Any text anywhere? Is every second vivid, with `hook/colour.json` to prove it? Does the last frame match frame 0?

Fix z-fighting, popping, flicker, aliasing and motion discontinuities. Verify that the same time renders the same image twice. Review the encoded video every second and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `lava-lamp-world.html` and `lava-lamp-world.mp4`
- the ffprobe resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the hook results: the fewest hue bins and the lowest brightness, in the first 5 s and overall
- the counts of buildings, people and sky-ships on each island the camera visits
- the lamp in one line: bulb wattage, wax and liquid densities cool and warm, typical blob speed, and the range of time factors used
- the loop check: the mean pixel difference between the last frame and frame 0, and how the soundtrack joins its own start
- the live-page controls
- a 3–5 line summary
