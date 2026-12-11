Create a single self-contained HTML file using three.js that renders "God's Number": a 40-second vertical film of a 3×3×3 twisty puzzle cube whose six coloured faces are six living worlds. The cube floats in the cabin of a spacecraft above the Earth and solves the most famous scramble in its mathematics in exactly 20 turns.

**The story.**
- **Frame 0.** We stand in a golden desert. Above us, on the desert's rim, a tile of blue ocean that does not belong there pours a waterfall down into the dunes. Behind it a whole slice of the world slides past like a moving cliff: the cube is turning. A vast blue Earth hangs in the sky.
- **The scramble.** The cube is in the superflip: every one of its twelve edges is flipped in place. Along every edge of every face, a strip of each world has swapped with its neighbour's: ice lies on the lava, the ocean spills into the desert and a piece of jungle shivers in the snow.
- **The solve.** The cube turns itself through 20 moves, the fewest that can undo the superflip. Every turn slices worlds apart and carries them away, and seas, lava, sand and people react as real physics demands. Midway it gets worse before it gets better. Then the last turns bring everything home, and six whole worlds stand at peace, each carrying a scar or a souvenir of the others.
- **The twist.** The camera pulls back. The cube floats in a space station cabin beside a window full of the Earth, while an astronaut sleeps. It is a little self-solving machine running one 20-move program on repeat. The superflip is its own inverse, so the same 20 moves that just brought peace now scramble the worlds back into chaos. The camera dives back into the desert, and the last frame is frame 0.

Make it as mind-blowing as is physically possible: extremely detailed and extremely photorealistic, like a macro photograph of a real object that turns out to hold six real landscapes filmed from the air. The worlds on the little squares are the star: most of the film is spent down among them (see "The worlds are the star"). And make it honest, following "The law" below.

## No text

The owner wants no text on screen at all.
- **The film and the live page** have no captions, titles, credits, labels, numbers, counters, timestamps, logos or watermarks.
- **Nothing in the world has writing:** no signs, posters, packaging, labels, number plates or screens with words, and no invented scripts, which still read as text at phone size. The cube has no logo or brand, and the station has none of the labels, placards, flags, mission patches or insignia real stations are covered in.
- **The live page** uses icons only: a play triangle, a thin loading ring, and unlabelled controls.
- Check every still at full size for anything that reads as text, and fix it.

## The hook: the first five seconds decide everything

This film will be posted on X, where people decide in a second whether to stop scrolling. The owner's best posts opened on their most spectacular image with something happening at once; the weak ones opened dark, slow or with words to read. These are hard requirements:

- **Frame 0 is the thumbnail.** X shows it before anyone presses play, so it must be one of the three best images in the whole film.
  - It is the story's frame 0, at citizen scale, low in the desert, with everything already moving: the water falling, the cliff sliding, the dust blowing.
  - No fade from black, no title card, no slow establishing shot, no empty sky, and no dark or murky frame.
- **Something happens by 1.0 s:** a flock bursts off the moving cliff as a ridge of rainforest shears past.
- **The idea is clear by 5.0 s** to a stranger with the sound off and no words: a corner of the cube with three worlds on its faces and one slab visibly turning, against the cabin and the Earth.
- **Then it gets even better.** The climax tops the hook, and there are no slow stretches: something new and beautiful arrives at least every 3 seconds.
- **Colour.** Vivid, saturated and many-hued, like a top macro or nature photograph on a bright day. Never sepia, brown-grey, washed out, murky or monochrome. Prove it:
  - For every 6th frame of the finished video, convert to HSV and count the 30° hue bins that hold at least 3% of the pixels with saturation ≥ 0.35 and value ≥ 0.25.
  - Every sampled frame in the first 5 s needs at least 4 such bins and a mean value (brightness) of at least 0.30.
  - Every sampled frame after that needs at least 3 bins and a mean value of at least 0.13.
  - Save the per-frame results as `hook/colour.json` and a plot as `hook/colour.png`, and fix every second that fails.
- **The phone test.** Save frame 0 and the frame at 2.0 s, scaled down to 432×540, as `hook/phone_0s.png` and `hook/phone_2s.png`. Look at them at that size. If they are not instantly striking and readable, redesign the opening.
- **Vertical.** The film is 4:5 (1080×1350) so it fills a phone screen in the feed. Compose every shot for it: keep the hero in the upper two-thirds, and nothing important in the bottom 12%, where X lays its controls.
- **Photosensitivity.** No full-frame white flash, and nothing large flashing more than three times per second. Steam explosions, lava glow and the sun swinging across the faces all change brightness smoothly. Save a plot of mean frame luminance over the whole film as `hook/luma.png`, and check it.

## The law

1. **The puzzle is real.**
   - **The start.** The cube starts every run in the superflip: all eight corners and six centres solved, all twelve edges in their home slots but flipped.
   - **The history.** In January 1995 Michael Reid showed that the superflip needs 20 moves in the half-turn metric (quarter and half turns each count as one), the first position proven to need 20. In 2010 Tomas Rokicki, Herbert Kociemba, Morley Davidson and John Dethridge proved that no position needs more: 20 is "God's number". Verify both and cite them.
   - **The program** is exactly 20 face turns: a published optimal superflip sequence, for example the widely quoted `U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2`.
   - **Verify it** with an embedded cube simulator: the sequence must turn a solved cube into the superflip and the superflip back into a solved cube (the superflip is its own inverse and commutes with every move). Fail loudly in render mode if it does not. Every tile travels with its cubie exactly as the simulator says.
   - **Worse before better.** In the superflip, 30 of the 54 tiles sit on their own face. Partway through, the program drives that down to little more than the six centres, and only the last few moves bring all 54 home. Count it move by move and let the film show it.
2. **The worlds are at 1:10,000.** The cube is a standard 57 mm puzzle cube with a black body, so each face is 570 m across, each tile about 170 m, and the black borders between tiles are ridges about 15–20 m wide. Citizens are 0.17 mm tall, and everything on the cube is true to that scale.
   - **The height law.** The cube must still turn, so nothing rises more than 45 m (4.5 mm) above its tile. Anything leaning across a seam plane would be sheared off, so every world keeps cleared lanes of grass and road along its seams.
   - **Every world reads as its colour from across the cabin:** white snow and ice, yellow sand, red scoria and iron-red ash veined with glowing lava, orange autumn canopy, blue sea and green rainforest. At room scale the cube looks almost ordinary, with a faint fuzz of forest on one face and a lens of water on another.
3. **Gravity points at the cube's centre.** Every world feels 9.81 m/s² pointing straight at the centre of the cube, like a tiny planet. This is the only invented law: follow it everywhere.
   - **Every flat face is a bowl,** tilting toward its middle ever more steeply as you walk outward: about 18° at the edge of the centre tile, about 34° at the middle of an edge tile, 45° on the edge itself and nearly 55° at a corner.
   - **Ridges and peaks.** The edges are ridgelines about 118 m above the face centres, and the corners are peaks about 209 m above them. Compute these yourself.
   - **Seas are domes.** Water settles in the middle of each face with its surface on a sphere around the cube's centre, so each sea is a visibly curved dome with a close horizon.
   - **Everything runs inward.** Rivers run in from the rims. Sand steeper than its angle of repose (about 34°) slides inward, leaving the desert rims as bare rock.
   - **Up is local.** Trees grow along their local "up", so on the rims they lean outward from the face as far as the ground tilts. People climb toward the edges as up a mountain.
4. **Turning is honest.**
   - **The motors.** Each turn follows a real motion profile for a small self-solving cube: about 0.5 s per quarter turn and 0.8 s per half turn, with smooth acceleration. State and justify yours.
   - **What the worlds feel.** Scale each turn to world time (Law 7), compute the centripetal and tangential accelerations each tile feels, and tilt its effective gravity by them, so seas slosh, seiches run and waves surge up the rims.
   - **Seas get sliced.** A slab turning through a domed sea carries its slice of water away. On the next face it sits high on a rim and pours into a strange world's basin: frame 0's waterfall.
   - **Seams are faults.** At citizen scale a turning seam is a fault where the ground slides past at the speed the turn demands, shearing spray, dust and leaves. Look into an open seam and you see the real inner mechanism.
5. **The worlds react honestly, and the changes last.**
   - **Lava meets ice:** basalt lava at about 1,100–1,200 °C makes meltwater and steam explosions, and quenches to black glass that shatters into black sand.
   - **Lava meets ocean:** littoral explosions, a white plume of laze (the acid steam where lava enters the sea) and a new black-sand beach.
   - **Ocean floods desert:** braided channels, darkened sand, slumping dunes and a new lake in the basin.
   - **Ice on warm ground** calves and melts, **snow on jungle** kills its leaves, and **lava against forest** starts a burning front with light, drifting smoke.
   - **People** flee, rescue and adapt: they cross bridges over the black ridges, sail new straits and drive herds uphill.
   - **Nothing resets by magic.** After the solve every world is whole but keeps what happened: the desert its new lake, the ice a black-glass ridge, the ocean a black-sand beach.
6. **It floats, so angular momentum is conserved.** The motors push against the rest of the cube, so in free float every turn swings it the other way. In a uniform cube the turning slab holds a third of the moment of inertia about its axis, so a quarter turn moves the slab about 60° one way and the rest about 30° back. Compute the split from your cube's real mass distribution, motors and battery included. The cube stops dead when the turn ends, and this swivelling swings the sun across the worlds' skies.
7. **Two clocks, related by Froude scaling.** Model makers know a 1:N miniature looks real filmed √N times slower, because water, waves and falling things scale that way under gravity. At 1:10,000 that is 100: one cabin second is 100 world seconds.
   - **The hook runs at world real time** (the cabin in 100× slow motion), so the waterfall and the cliff move as at full size.
   - **During the solve** time ramps smoothly to about 2× cabin slow motion, a world time-lapse of about 50×: clouds stream, crowds hurry, rivers turn to silk.
   - **The twist** returns to cabin real time, the re-scramble may run at up to 4× cabin time-lapse, and time ramps back down to land on frame 0. Never flicker.
8. **Real light.** The worlds' sun is the real Sun through the station window, a disc 0.53° across. Earthshine fills the shadows with blue, and the cabin's soft white lights reach the faces turned away from the window.
   - **Their sky is the cabin:** the bright window, the curve of the Earth, the station walls far away. Their air is far too shallow to scatter blue, so the only blue in their sky is the Earth.
9. **One continuous camera move.** No cuts, cross-dissolves or fades: the camera travels from citizen scale to the cabin and back with no visible switch, each handover hidden where spray, a black ridge or window glare fills the frame.
10. **The loop.** The cube runs its 20-move program on repeat, alternately solving and re-scrambling itself. The film ends exactly on frame 0, with move 1 of the next solve at the same angle, and the music joins its own start.

## The six worlds

Build each world from real landforms, plants and animals, with its own people and architecture: original cultures, not copies of real costumes. Each sits in its bowl, with a sea, lake or lowland in the middle climbing to the rim.

- **Ice:** a frozen sea of cracked floes with seals, blue glaciers flowing inward from the rims, a village of snow-block domes with warm lit doorways, dog sleds and reindeer.
- **Desert:** crescent dunes spilling inward below bare sandstone rims, a mud-brick town with wind towers around an oasis, camel caravans and a market under striped awnings.
- **Lava:** red scoria fields and a cinder cone, a rim fissure feeding glowing lava rivers inward, a geothermal village of black-stone houses with steaming pools and lit greenhouses.
- **Autumn forest:** maples, larches and birches in orange, gold and red around a dark lake, a timber village with chimney smoke and a turning mill wheel, deer and drifting leaves.
- **Ocean:** the domed sea, deep blue in the middle and turquoise over the rims, a stilt harbour town with sailing and fishing boats, whales breathing, gulls and coral shallows.
- **Rainforest:** layered canopy leaning outward on the rims, inward waterfalls feeding a river, a stilt village with rope bridges, macaws, mist and orchids.

The corners are the highest peaks, each shared by three worlds: where ice, lava and ocean meet, a glacier, a lava slope and a sea cliff share one summit.

## The worlds are the star

An earlier build of this prompt spent most of its 40 seconds looking at the cube from outside, so the worlds read as coloured squares dusted with green blobs. This time the camera lives on the tiles.

- **Camera time.**
  - At least 30 of the 40 seconds are at world scale: the camera is within about 250 m of the ground (2.5 cm at cabin scale), with a tile or two filling the frame.
  - At least 15 of those seconds are low enough (below about 60 m) that people, animals, boats and houses read one by one.
  - Whole-cube views are short beats: the corner shot by 5 s, the cabin pull-back and the twist.
  - Record the camera's height above the ground for every second in `cube/camera.md`, with both totals.
- **Every world gets its moment.** Each of the six worlds gets at least one low pass of 3 s or more. The camera crosses at least eight tile borders at low height, so we see the black ridges, the seams and the foreign strips from the ground.
- **See the turns from inside.** Show most turns from the surface: a slab of the world sliding past as a moving cliff, the sky swinging as the cube swivels, a foreign strip arriving beside you.
- **Every tile is its own place.**
  - The centre tile holds the world's heart: its sea, lake, oasis or town.
  - The four edge tiles hold its slopes, rivers and villages, and the four corner tiles its high country around the peaks.
  - No two of the 54 tiles look alike, and none is a flat colour patch or a carpet of identical blobs.
- **Dense, real detail on every tile:**
  - trees with trunks, branches and leaf clusters, never flat planks or lollipops
  - houses with roofs, doors, windows and gardens; roads, paths and fields
  - boats with sails and wakes, herds, and crowds of people going about their day
  - A strip that moves to a foreign face carries all of its detail with it.

## The station

- **The module:** an original space station module about 4 m across: padded white walls, handrails, cable bundles, stowage bags in soft colours, vents with streamers drifting in the airflow, soft light panels and a large round window.
- **The Earth:** seen from about 400 km up, with real oceans, clouds, coastlines, sun glint and the thin blue line of the atmosphere, drifting past at the real orbital speed of about 7.7 km/s.
- **The astronaut:** asleep in a sleeping bag tethered to the wall, arms floating, face calm and partly turned away.
- **The cube** floats free mid-cabin beside a few drifting drink droplets, perfect spheres. Like the self-solving cubes hobbyists have built, it turns its faces with small motors, gears, a battery and a controller in its core.

## The minutiae

Zooming in must always pay off. Stop a few millimetres from any face: nothing should look empty, blurry or generic.
- **The turn:** the seam opening with sheared spray and dust; inside, the edge piece's foot riding the core's track, a sheen of lubricant, and deeper still a motor's pinion turning.
- **The rims:** trees leaning out at the angle gravity demands, switchbacks climbing to the ridges, villages anchored on the slopes, and cleared lanes along every seam.
- **The domes:** a curved sea whose far shore hides below its bulge, and a seiche running across it after a turn.
- **The borders:** bridges and tunnels across the black ridges, with the moulding's real texture and wear, and caravans crossing.
- **The collisions:** steam boiling off lava on ice, glassy rinds cracking away, camels wading the desert's new channels.
- **The sky from the surface:** the Sun's sharp disc in the window, the vast curved Earth, and the sleeping astronaut as a huge soft shape beyond the station walls.

## The look

- **Real photography at both scales:** aerial and ground footage of real landscapes at citizen scale, with no tilt-shift look or toy saturation; at cabin scale, a macro photograph of real, slightly worn moulded plastic with crisp edges and fine scuffs.
- **Performance:** detail this dense needs instancing and GPU procedural generation, with full detail only where the camera looks.
- **It must look like real footage from a real camera,** not a game, a CG demo or an illustration:
  - physically based materials with published optical values for water, ice, snow, basalt glass, sand, foliage and plastic
  - the Sun as a clear key light, a code-generated cabin and Earth environment for image-based light, soft and contact shadows, and bounce light
  - a real lens: depth of field with real bokeh computed from the subject's true scale, plus subtle vignetting and chromatic aberration
  - deterministic motion blur from sub-frame accumulation, AgX or ACES tone mapping, fine film grain, and clean antialiasing
  - a logarithmic depth buffer or per-shot near and far planes, so every scale renders without z-fighting or jitter
- **Never:** low-poly, flat-shaded, cel-shaded, toon or voxel looks, landscapes that read as plastic, visible texture tiling, or identical copies.

## The film, second by second

One continuous camera move with no cuts, 1080×1350 at 60 fps, exactly 40.000 s. Times are targets, ±0.5 s.

1. **The hook (0.0–5.0 s).** Frame 0 at world real time, then the bursting flock. The camera rises along the waterfall and over the ridge to just above a corner peak: three worlds fall away below, one slab is turning, and the cabin and the Earth fill the sky. It climbs no higher than it needs to, so the worlds still fill most of the frame.
2. **The superflip (5.0–13.0 s).** Time ramps up into the solve. The camera drops back down and flies low along an edge where ice lies on lava: steam explosions, black glass and villagers fleeing. Moves 1–6 slide slabs past as moving cliffs and swing the Sun across the sky, while the six chords pull against each other.
3. **Worse before better (13.0–23.0 s).** Moves 7–14, all at low altitude. The camera skims a turning seam as a slab slices the domed sea and pours it into a strange basin. Then it crosses world after world: lava meets the autumn forest, ice calves into the ocean, and caravans and boats cross new borders as the cube reaches its most scattered.
4. **The solve (23.0–31.0 s).** Moves 15–20. The camera flies on across the worlds as the last strips come home, each world becoming whole beneath it. For the final move it rises just above a corner peak: all six worlds are whole, the music resolves, and each world's souvenir is in view.
5. **The pull-back (31.0–35.0 s).** Time ramps to cabin real time. The camera rises out of the cube's shadow to reveal the cabin: the floating cube, the window full of the Earth, the sleeping astronaut and the drifting droplets.
6. **The twist (35.0–40.0 s).** The motors whir again: the same 20 moves, a blur at room scale, scramble the worlds back into the superflip as the cube swivels. The camera dives back into the desert as move 1 of the next solve begins and time ramps down to world real time, settling on exactly the composition of frame 0.

## Sound

All synthesised in code and deterministic: seeded noise only, no samples, no speech and no text-to-speech.
- **The harmony is the cube's state.** Each world owns one chord of a single major key, for example in D major: ocean D, rainforest G, ice B minor, desert A, autumn forest E minor, lava F♯ minor. Each face's harmony is built from the tiles currently on it, so foreign edges sound as gentle suspensions or added tones, never harsh clusters. The same simulator state drives the pictures and the music.
- **Each world has its own voice:** celesta and soft bells for ice, a plucked lute and finger-played frame drum for the desert, warm low brass and bowed bass for lava, cello and horn for the forest, harp and marimba for the ocean, wooden flutes and kalimba for the rainforest.
- **The turns.** Each move is a soft motor whir and a tuned, tactile click as the layer seats, pitched to the root of the face that turned. Choose a tempo so the program's moves land on the beat.
- **The solve.** The music swells as the scatter peaks. On the final move every face resolves together into a full tonic chord: the climax.
- **Ambience:** waterfall, wind, birds and surf at citizen scale and the station's soft air hiss at cabin scale, low-passed, quiet and crossfading with the camera.
- **The twist** returns to the opening bar, so the soundtrack loops seamlessly into its own start.

## The sound must be pleasant

People will hear this on phones and earbuds, often loud. Nobody can listen during the build, so design for a pleasant sound on purpose, and prove it with measurements.

- **Musical and warm:** consonant harmony, gentle voice leading and a melody worth humming. Every effect is in the key or unpitched. No dissonant clusters, detuned beating, sirens, alarms, horror drones or "sci-fi" bleeps.
- **Soft edges, nothing piercing:** every sound has an attack and release of a few milliseconds or more, bright oscillators are low-passed, no raw square or sawtooth waves, no steady tone above 2 kHz for over half a second, no resonant peaks at 2–5 kHz, and no hiss bed.
- **A balanced low end:** the bass supports the mix and never booms. Keep sub energy below 60 Hz for the big moments and high-pass everything else. An earlier build in this series was criticised for a bass-heavy mix and steady high tones: repeat neither.
- **Space and dynamics:** a gentle stereo field and tasteful reverb, nothing hard-panned for long, a mix that works in mono, and no jump of more than about 8 dB in short-term loudness except a designed hit.
- **Mastering:** −14 LUFS integrated (±1), true peak at or below −1 dBTP, no clipping and no DC offset.
- **Prove it.** Save these in `audio_report/` and summarise them in NOTES.md:
  - a spectrogram PNG of the whole soundtrack, inspected for steady tones, bright bands at 2–5 kHz, energy above 12 kHz and unintended clicks, with every one fixed
  - measurements from ffmpeg's `ebur128=peak=true` and `astats`
  - a short-term loudness plot
  - the level in each octave band (63 Hz to 16 kHz), checked against a gentle, pink-noise-like slope

## The live page

- **Opening.** Opened normally, the page shows one soft play icon and no words. A click plays the film in real time with sound, in a 4:5 frame centred in the window.
- **Explore mode.** When the film ends, or on `E`, it switches to explore mode:
  - Drag to orbit, and wheel to zoom continuously from the cabin down to citizen scale on any tile.
  - `U`, `D`, `L`, `R`, `F` and `B` turn the faces (`Shift` reverses), with the full physics: slosh, spills, reactions, counter-rotation and harmony.
  - `S` runs the 20-move program, solving the superflip or creating it again. Click a tile to follow it as it travels.
  - `Up` and `Down` change the speed of time, `T` replays the film and Space pauses.
- **Performance.** At least 40 fps at 1080×1350 on this PC's GPU (name it in NOTES.md), scaling explore mode's resolution if needed. The page is ready within 20 seconds, with a thin loading ring as its only indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, art, sound, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it, even to fetch a web page. Use your own tools.

1. **`gods-number.html`** is the single self-contained file.
   - **Dependencies.** The only external one is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map. Measured data tables may be embedded. Generate every model, texture and sound in code: no downloaded models, images, HDRIs, fonts or audio.
   - **With `?render=1`** it shows no UI and exposes three things:
     - `window.ready`, a promise that resolves once everything is built and the simulator check has passed.
     - `window.renderAt(t)`, with time in seconds from 0 to 40. It poses everything (cube state, worlds and camera) at time `t` and renders exactly one frame, independent of the wall clock or earlier frames.
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo (Float32 arrays or a WAV ArrayBuffer), rendered offline and deterministically.
2. **`gods-number.mp4`** is rendered from that same file.
   - **Format:** 1080×1350 (4:5), 60 fps, exactly 40.000 s (2400 frames).
   - **Video:** H.264 High, yuv420p, BT.709, CRF 16 or lower, `-movflags +faststart`.
   - **Audio:** AAC-LC, 48 kHz stereo, 320 kb/s, taken from `renderAudio()` and exactly as long as the video.
   - **Capture** frames at `t = frame / 60` by driving the machine's Chrome or Edge with locally installed `playwright-core` or `puppeteer-core`, calling `renderAt` for each frame and piping into ffmpeg, resumable in chunks. Never screen-record in real time. Render at 1.5× (1620×2025) or higher and downscale.
   - **Checks:** verify with `WEBGL_debug_renderer_info` that WebGL runs on the real GPU, not SwiftShader (if needed, use `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` or run headed), and verify the output with `ffprobe`.
3. **`cube/`** holds:
   - `moves.md`: the sequence, the metric, which face is which world, the simulator's verdict on solved → superflip → solved, the tiles-on-own-face count after every move, and Reid's 1995 result and the 2010 proof, with links
   - `physics.md`: the gravity model with the computed slopes, heights and sea geometry; the turn profile and its accelerations; the slosh and spill rules; every reaction between worlds, with sources; the counter-rotation split; and how the cycle returns to frame 0
   - `time.md`: the cabin and world time factors at every second, and the rule that keeps everything flicker-free
   - `score.md`: how the cube's state becomes the harmony, and each world's chord and voice
   - `camera.md`: the camera's height above the ground for every second, and the totals at world scale and at low altitude
4. **`hook/`** holds `colour.json`, `colour.png`, `luma.png`, `phone_0s.png` and `phone_2s.png`, as described in "The hook".
5. **`audio_report/`** is the sound proof described above.
6. **`stills/`** holds 14–18 PNG frames from the finished video, including frame 0, each of the six worlds from low altitude, ice on lava, the ocean pouring into the desert, a seam mid-turn with the mechanism inside, a slab slicing a domed sea, the cube at its most scattered, the six whole worlds, a citizen's view of the sky, the cabin reveal, and the last frame beside frame 0.
7. **`NOTES.md`** records what you built and the law with links to every source, the hook measurements, the live-page controls, the exact render commands and the total build time.

Inspect renders throughout the build and critique them harshly. Check each of these:
- Would a stranger scrolling X with the sound off stop on frame 0? Is the idea clear by 5 s, does it keep getting better, and does `hook/colour.json` prove every second is vivid?
- Does it look like real footage of an impossible subject, not a game or a CG demo? Is there any text anywhere, even a logo on the cube?
- Does the camera spend at least 30 s down among the worlds, and does every tile look like a real, detailed place rather than a coloured square?
- Does every tile follow the simulator, ending on a truly solved cube after exactly 20 moves?
- Does gravity point at the cube's centre everywhere, do the worlds react as real lava, ice, water and sand would, and does the cube swivel back with every turn?
- Does each world read as its colour from across the cabin, is the twist readable without words, and does the last frame match frame 0?
- Is the music beautiful and the sound clean, with `audio_report/` to show it?

Fix z-fighting, popping, flickering, clipping, aliasing and motion discontinuities. Verify that rendering the same time twice gives the same image. Review the encoded video frame by frame every second, and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `gods-number.html` and `gods-number.mp4`
- the `ffprobe` resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the hook results: the fewest hue bins and the lowest brightness, in the first 5 s and overall
- the 20-move sequence, the simulator's verdict, and the lowest tiles-on-own-face count with the move where it happens
- the computed rim slopes, ridge and peak heights, and the counter-rotation split for a quarter turn
- the range of cabin and world time factors
- the seconds at world scale and at low altitude, from `cube/camera.md`
- the loop check: the mean pixel difference between the last frame and frame 0, and how the soundtrack joins its own start
- the live-page controls
- a 3–5 line summary
