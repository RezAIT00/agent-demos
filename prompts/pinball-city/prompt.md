Create a single self-contained HTML file using three.js that renders "Pinball City": a 40-second vertical film about a living neon city built on the playfield of a pinball machine, where the steel ball is a meteor tearing through the streets and the game itself plays the song. Every bumper, target, spinner and flipper is a building or a machine of the city, and every collision the ball makes is one note of an original piece of music. Only at the end does the camera rise out through the glass to reveal a kid playing the machine in an arcade at night, and then it dives back in.

**The story.** A chrome meteor slams into a domed tower in a neon city, and the tower kicks it away with the first note of a song. It caroms between towers, races the ring road, smashes five skyscrapers into the ground one note at a time, is fired up an elevated highway by two giant harbour gates, and then the sky opens: three meteors at once, the climax of the song. The camera rises out through the glass sky to a kid playing the machine in a dark arcade, the kid flips, and the camera dives back in to the opening strike.

Make it as mind-blowing as is physically possible: extremely detailed and extremely photorealistic, like real macro photography of a real machine and real aerial footage of a real city at night. And make it honest, following "The law" below.

## No text

The owner wants no text on screen at all, and pinball machines are full of it, so this matters here.
- **The film and the live page** have no captions, titles, credits, labels, numbers, counters, timestamps, logos or watermarks.
- **The machine has no writing anywhere:** no score numbers or words on the dot-matrix display (it shows only abstract animation: waves, rings, a pulsing skyline), no lettering on the backglass, playfield art, plastics, apron, flipper bats, inserts or cabinet, and no maker's name, instruction card or price card.
- **Nothing in the city or the arcade has writing:** no signs, marquees, posters, shop names, number plates or screens with words. No invented scripts either: at phone size they still read as text.
- **The live page** uses icons only: a play triangle, a thin loading ring, and unlabelled controls.
- Check every still at full size for anything that reads as text, and fix it.

## The hook: the first five seconds decide everything

This film will be posted on X, where people decide in a second whether to stop scrolling. The owner's best posts opened on their most spectacular image, in full colour, with something happening at once. The weak ones opened dark, slow, plain, or with words to read. So these are hard requirements:

- **Frame 0 is the thumbnail.** X shows it before anyone presses play, so it must be one of the three best images in the whole film.
  - The meteor is mid-impact against a domed bumper tower: the ring snapping down, the cap lamp flaring, dust in the air, tiny citizens scattering across the plaza, and the lit city mirrored in the chrome. The hero fills most of the frame, sharp, vivid and already in motion.
  - No fade from black, no title card, no slow establishing shot and no dark or murky frame. A night city is no excuse for darkness: the neon, the inserts and the chrome carry the frame.
- **Something happens by 1.0 s:** the tower kicks the meteor away and the first note rings out.
- **The idea is clear by 5.0 s** to a stranger with the sound off and no words: this is a city, the ball is a meteor, and the city is a pinball machine.
- **Then it gets even better.** The meteor shower tops the hook, and there are no slow stretches: something new and beautiful arrives at least every 3 seconds.
- **Colour.** Vivid, saturated and many-hued: neon magenta, cyan, amber and green inserts, chrome reflections, warm windows, a deep blue night. Never sepia, brown-grey, washed out, murky or monochrome. Prove it:
  - For every 6th frame of the finished video, convert to HSV and count the 30° hue bins that hold at least 3% of the pixels with saturation ≥ 0.35 and value ≥ 0.25.
  - Every sampled frame in the first 5 s needs at least 4 such bins and a mean value (brightness) of at least 0.30.
  - Every sampled frame after that needs at least 3 bins and a mean value of at least 0.20.
  - Save the per-frame results as `hook/colour.json` and a plot as `hook/colour.png`, and fix every second that fails.
- **The phone test.** Save frame 0 and the frame at 2.0 s, scaled down to 432×540, as `hook/phone_0s.png` and `hook/phone_2s.png`. Look at them at that size. If they are not instantly striking and readable, redesign the opening.
- **Vertical.** The film is 4:5 (1080×1350) so it fills a phone screen in the feed. A pinball playfield is already tall and narrow, so use it: keep the hero in the upper two-thirds, and nothing important in the bottom 12%, where X lays its controls.
- **Photosensitivity.** Pinball machines love to strobe; this film must not.
  - No full-frame white flash, and nothing large flashing more than three times per second.
  - Flashers, inserts and bumper lamps ramp up and down smoothly over several frames; light shows are waves and chases, never strobes.
  - Every brightness change is smooth. Save a plot of mean frame luminance over the whole film as `hook/luma.png`, and check it.

## The law

1. **A real machine.** Build an original solid-state pinball machine to real dimensions and real parts.
   - The playfield is a standard size, about 20.25 in (51.4 cm) wide and 42 in (1.07 m) long, tilted at about 6.5° toward the player. Typical values vary between machines: state the exact width, length and slope you use and cite where they come from.
   - The ball is solid steel, 1-1/16 in (27 mm) across, weighing about 80 g. Verify both figures, cite them, and use the moment of inertia of a solid sphere.
   - Every part is a real part with real dimensions: flipper bats about 3 in long, pop bumpers with skirt, ring and cap, slingshots, a drop-target bank with its reset, rollovers and lane guides, a spinner, star posts and rubber rings, wireform ramps, a saucer, a ball lock, the plunger lane, inlanes, outlanes and drain, plastics on posts, lamp inserts and the tempered glass.
   - Record every part, its size and its source in `pinball/table.md`.
2. **Real physics, not animation.** The film is one deterministic rigid-body simulation of the game.
   - The ball rolls and slides with real spin, switching between sliding and rolling by friction, under the component of gravity along the slope, g·sin θ.
   - Collisions use real restitution for steel on rubber, steel on steel posts and steel on wood, from cited values.
   - Pop bumpers, slingshots and kickers fire with real kick speeds and solenoid timing, and flippers rotate with a real stroke angle and speed. Cite measurements or derive them from a stated solenoid and coil model, and record them in `pinball/physics.md`.
   - The physics step is fixed at 0.5 ms or less, the ball never tunnels through anything, and the same inputs always give the same game.
   - Add a measured check to `pinball/physics.md`: the time for the ball to roll from rest at the top of the playfield to the flippers in your simulation, against the value predicted for a rolling sphere on that slope.
3. **A real game.** The whole film is one game played from one starting state. The only inputs are what a real player has: flipper presses and holds, the plunger's pull strength, and small nudges that stay below the tilt threshold. Record every input with its time in `pinball/inputs.json`. No ball is ever moved by hand, guided along a spline or keyframed.
4. **The game is the band.** Every collision plays one note of an original piece of music, and the song exists only because the game was played that way.
   - Each element is a tuned instrument:
     - the pop bumper towers are deep, bright bell-like voices and carry the melody
     - the drop targets are tuned like the bars of a marimba, so a bank of five falling in order is a five-note run
     - the top rollover lanes are three rising notes
     - the spinner is a fluttering trill that slows as the spinner does
     - the slingshots are the snare
     - the flippers are the kick drum and the bass
     - a ball rolling up a ramp is a rising glissando
   - The harmony is visible: the colour of the lamp inserts shows the current chord, and at each bar line every element retunes to that chord. A soft pad and bass line may support the harmony on the same clock, but every melody note and every hit of rhythm comes from a real collision.
   - The builder designs the original table layout and then searches the player's inputs (flipper timings, plunger strength, nudges, multiball release) in the simulation until every collision lands on its note of the score within one frame. The table layout may be designed for music; the physics may never be faked.
   - Notate the song in `pinball/score.md`, and list every collision (film time, game time, element, note, frame) in `pinball/hits.json`.
5. **Scale and Froude time.** The city is built at 1:500.
   - A 1.7 m citizen is 3.4 mm tall, the 27 mm ball is a 13.5 m meteor, and the playfield is a city about 257 m by 533 m.
   - A 1:N miniature looks full-size when filmed √N times slower than real time (Froude scaling), and √500 ≈ 22.4. The film runs the game in slow motion with one smooth time factor between about 4× and 22.4×, never faster than real time: at 22.4× the city's dust, flags and debris move like a full-size city's, and the faster passages are for wide shots, where the speed reads as power.
   - The music lives on the same clock: tempo follows the game, and where the time factor peaks the score holds a fermata. Pitches never change.
   - Record the time factor at every second and the Froude calculation in `pinball/time.md`.
6. **Real light.** Every light is a real lamp in a real place: inserts are coloured translucent plastic set flush into the wood and lit from beneath, general illumination glows warmly from under the plastics and rails, flashers are domed lamps that ramp smoothly, and the bumper caps glow when they fire. The steel ball is a curved mirror and the most watched object in the film, so its reflections of the city, the lamps, the glass and the arcade must be correct.
7. **The loop.** The last frame matches frame 0, picture and sound.
   - After the reveal, the kid's flip sends the remaining ball up the field to strike the same bumper at the same point, and the camera dives back through the glass to the composition of frame 0.
   - Search the inputs so the final strike reproduces the opening strike as closely as possible. Any remaining difference in ball position or velocity may be corrected smoothly over the final second only if it is under 1 mm of playfield and 3% of speed, and it must be recorded in `pinball/loop.md`.
   - The drop targets, lamps and lit districts return to their frame-0 state, and the music lands on the downbeat of its own first bar.

## The city

The playfield is the city. Every part of the machine is something in it, and it should be obvious at a glance which part is which:
- **The central plaza:** three pop bumpers are domed towers with glowing crowns. Their rings are the stone collars that slam down to kick the meteor away. A night market fills the plaza between them.
- **The skyline district:** a bank of five drop targets is a row of five skyscrapers with lit windows. When the meteor hits one, it sinks straight down into the ground; when the bank is complete, all five rise again together on their reset.
- **The wind farm:** the spinner is a turbine whose blade spins in the meteor's wake and slows to a stop.
- **The ring road:** the orbit lane that runs around the top of the playfield is a boulevard of lit arcades along the city wall.
- **The toll gates:** the three top rollover lanes are lit arches over three roads.
- **The highways:** the wireform ramps are elevated highways and monorails spiralling over the rooftops on thin steel supports. Between balls, commuter trains run along them.
- **The stadium:** the saucer is a round stadium that catches the meteor, holds it while the crowd roars, and fires it out again.
- **The hangar:** the ball lock is a hangar where meteors wait for the shower.
- **The launch rail:** the plunger lane is a launch rail with a gantry down the city's east edge.
- **The harbour:** the flippers are two giant harbour gates. The inlanes are canals feeding them, the slingshots are sea walls with rubber breakwaters, and the outlanes and the drain are the edge of the world, where meteors fall off into darkness.
- **Rooftops and streets:** the clear plastics on posts are glass-roofed sky parks lit from below, the star posts are watchtowers, the playfield art is the ground with streets and squares painted into it, and every lamp insert glows as a street light, a fountain pool or a lit square.
- **The sky:** the playfield glass is the sky dome, the backbox rises over the city like a lit cliff with a moon, the dot-matrix display is an abstract aurora, and the arcade's lights reflected in the glass are the stars.

**Life.** Thousands of citizens, 3.4 mm tall, with articulated walk cycles: market stalls with steam, commuters on the monorails, dockworkers at the harbour gates, crowds on rooftops and in the stadium, cats on walls and birds roosting on the bumper crowns. To them the meteor is weather: towers glow amber as it approaches, people duck into doorways, and the plaza cheers when a tower kicks it away.

**The arcade.** At the reveal, the machine stands in a dark arcade at night with other original machines glowing softly behind it. A kid of about ten plays with total focus, face lit by the playfield. The cabinet, lockdown bar, flipper buttons and plunger are real and slightly worn.

## The minutiae

Zooming in must always pay off.
- **The ball:** mirror-polished steel with micro-scratches and the whole city wrapped around it.
- **The playfield:** deep clear-coat, real wear where the ball has rolled for years (a dulled path in front of the flippers and down the inlanes), dust in the corners.
- **Parts:** matte rubber with fine cracks, screw heads, lane guides, ramp welds, the drop targets' slots in the wood, the spinner's wire axle, plastics whose cut edges glow, and lamp filaments or LEDs visible through the inserts at macro distance.
- **The city:** clothes, lanterns, awnings, laundry lines, flowerpots and window interiors. At street level it must feel like aerial footage of a real city at night, never like a toy set.

## The look

- **Two kinds of real footage in one shot:** at citizen scale, aerial cinematography of a real city at night; at room scale, macro product photography of a real machine, pulling out into a real dark arcade.
- **Performance:** detail this dense needs instancing and procedural detail generated on the GPU. Only what the camera can see at each moment needs full detail.
- **It must look like real footage from a real camera,** not a game, a CG demo or an illustration:
  - physically based materials with real values for steel, chrome, rubber, clear-coated wood, acrylic and glass
  - every light physically placed, soft shadows with contact shadows, and bounce light
  - a real lens: depth of field with real bokeh computed from focal length, aperture and focus distance at the machine's true size (so the city never looks like a tilt-shift model), subtle vignetting and chromatic aberration
  - deterministic motion blur from sub-frame accumulation, AgX or ACES tone mapping, bloom only on emissive parts, fine film grain, and clean antialiasing (render at 1.5× or higher and downscale)
- **Never:** low-poly, flat-shaded, cel-shaded, toon, voxel or cheap CG plastic looks, visible texture tiling, or identical copies. Vary every citizen, window and building.
- Use a logarithmic depth buffer or per-shot near and far planes, so the three orders of magnitude between a citizen and the arcade render without z-fighting or jitter.

## The film, second by second

One continuous camera move with no cuts, 1080×1350 at 60 fps, exactly 40.000 s. Times are targets, ±0.5 s.

1. **The hook (0.0–5.0 s).**
   - Frame 0: the meteor mid-impact against a domed bumper tower in the plaza, exactly as described in "The hook", at 22.4× slow motion.
   - At about 0.4 s the tower kicks the meteor away: a deep, bright bell note, a shock through the dust, awnings flapping, birds bursting off the crowns.
   - The time factor eases toward the fast passages as the meteor caroms between the three towers, three notes of the opening phrase, and the camera rises and follows.
   - By 5.0 s the camera is high enough to see the neon city laid across the playfield, the harbour gates below and the glass sky above.
2. **The ring road (5.0–11.0 s).** The meteor leaves the plaza through the toll gates (three rising notes) and races around the ring road along the city wall, the camera beside it at rooftop height past lit windows and people leaning out. It cuts through the wind farm: the turbine spins up, trills and slows.
3. **The skyline district (11.0–17.0 s).** The meteor smashes the five skyscrapers one by one, each sinking into the ground with its note: a five-note run. The time factor rises, and the bank resets: all five rise together as one chord, windows flickering back on.
4. **The harbour (17.0–22.0 s).** The meteor rolls down a canal to the harbour gates. One gate catches and holds it: a fermata, the time factor at its peak, dockworkers watching, the city reflected in the still chrome. The gate swings with a deep bass hit and fires the meteor up the field.
5. **The highway (22.0–27.0 s).** The meteor climbs the elevated highway, a rising glissando, the camera chasing it along the wireform under a passing monorail. It drops into the stadium, the crowd roars, and every insert in the city changes colour together: the key change before the climax.
6. **The meteor shower (27.0–34.0 s).** The stadium fires the meteor out, the hangar releases a second and the launch rail fires a third. Three meteors tear through the city at once: the densest passage of the song, every tower lit and sounding, every rooftop crowded, meteors reflected in meteors. The camera flies low through the crossfire, then above it.
7. **The reveal (34.0–38.5 s).** Two meteors fall off the edge of the world through the outlanes, and the music thins with each. The camera rises out through the glass sky (dust and fingerprints on the glass) to the whole machine glowing in the dark arcade and the kid at the flipper buttons, face lit in neon, as the sound blends from colossal to a real machine in a room.
8. **The return (38.5–40.0 s).**
   - The kid flips. The last ball rockets up the field, and the camera dives back down through the glass into the city, arriving at the plaza as the meteor strikes the same tower: the composition of frame 0. The last frame matches frame 0.

## Sound

All synthesised in code and deterministic: seeded noise only, no samples, no speech and no text-to-speech.
- **The song:** an original piece, not any existing song, game theme or famous melody. A bright, driving anthem that someone could hum after one listen, built from the collisions as "The law" describes, with one key change at the stadium and its biggest passage in the meteor shower.
- **The instruments:** each element's voice is synthesised as a tuned physical object, as "The law" assigns them.
- **Perspective.** At citizen scale the notes are colossal: a deep body resonance from the cabinet, a long reverb off the glass sky, the rumble of the meteor rolling past, wordless crowds and birds. As the camera rises out of the glass they blend continuously into the real, smaller sound of a machine in a quiet arcade. Pitch and timing never change, only the perspective.
- Every note lands on the frame of its collision, and the music ends on the downbeat of its own first bar, so the soundtrack loops seamlessly.

## The sound must be pleasant

People will hear this on phones and earbuds, often loud. Nobody can listen during the build, so design for a pleasant sound on purpose, and prove it with measurements.

- **Musical and warm:** consonant harmony, gentle voice leading and a melody worth humming. Every effect sits in the key or is unpitched. No dissonant clusters, detuned beating, sirens, alarms, buzzers, horror drones or "game over" sounds.
- **Soft edges:** every sound has an attack and release of at least a few milliseconds; solenoid knocks and metal impacts are rounded and low-passed, weighty, never clanging or tinny; no raw square or sawtooth waves.
- **Nothing piercing:** no steady tone above 2 kHz lasting longer than half a second, no resonant peaks in the harsh 2–5 kHz band, no hiss bed. Bells and chrome hits ring warm, not shrill.
- **A balanced low end:** the flipper bass and bumper bodies support the mix and never boom; sub energy below 60 Hz only for the big hits, everything else high-passed.
- **Space and dynamics:** a gentle stereo field that follows the meteor, tasteful reverb, nothing hard-panned for long, a mix that works in mono, and no jump of more than about 8 dB in short-term loudness except a designed hit.
- **Mastering.** −14 LUFS integrated (±1), true peak at or below −1 dBTP, no clipping and no DC offset.
- **Prove it.** Save the following in `audio_report/` and summarise them in NOTES.md:
  - A spectrogram PNG of the whole soundtrack. Inspect it for horizontal lines (steady tones), bright bands at 2–5 kHz, energy above 12 kHz and unintended clicks, and fix every one you find.
  - Measurements from ffmpeg's `ebur128=peak=true` and `astats`.
  - A short-term loudness plot.
  - The level in each octave band (63 Hz to 16 kHz), checked against a gentle, pink-noise-like slope.

## The live page

- **Opening.** Opened normally, the page shows one soft play icon and no words. A click plays the film in real time with sound, in a 4:5 frame centred in the window.
- **Explore mode.** When the film ends, or on `E`: drag to orbit, wheel to zoom continuously from the arcade down to street level, click any part to hear its note, `T` replays the film and Space pauses.
- **Play mode.** On `P`, the machine becomes a real, playable pinball game on the same simulation:
  - Left and right Shift (or `Z` and `/`) work the flippers, holding Down pulls the plunger and releasing launches with that strength, and `N` nudges, with a real tilt threshold shown only as a warning lamp. A gamepad works too.
  - No numbers anywhere: your progress grows the city instead. Hits light districts, a completed drop bank raises a new tower, and a multiball lights the whole skyline.
  - Every collision still plays its note, retuned to the chord the inserts show, so any game sounds musical.
  - Switch between a player's camera behind the flippers and a citizen camera that rides the city.
- **Performance.**
  - At least 40 fps at 1080×1350 on this PC's GPU in every mode (name the GPU in NOTES.md), with the physics at a fixed step of 0.5 ms or less and flipper input responding within one frame. Name the GPU in NOTES.md.
  - The page is ready within 20 seconds, with a thin loading ring as its only indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, art, sound, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it, even to fetch a web page. Use your own tools.

1. **`pinball-city.html`** is the single self-contained file.
   - **Dependencies.** The only external one is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map.
     - Measured data tables may be embedded.
     - Every model, texture and sound is generated in code, with no downloaded models, images, HDRIs, fonts or audio.
   - Opened normally, the page is the live experience described above.
   - **With `?render=1`** it shows no UI and exposes three things:
     - `window.ready`, a promise that resolves when everything is built and the game has been simulated.
     - `window.renderAt(t)`, with time in seconds from 0 to 40. It poses the whole film, the game and the camera at time `t` and renders exactly one frame, independent of the wall clock or previously rendered frames. The same `t` must give the same image.
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo (Float32 arrays or a WAV ArrayBuffer). It is rendered offline and deterministically.
2. **`pinball-city.mp4`** is rendered from that same file.
   - **Format:** 1080×1350 (4:5 vertical), 60 fps, exactly 40.000 s (2400 frames).
   - **Video:** H.264 High, yuv420p, BT.709, CRF 16 or lower, `-movflags +faststart`.
   - **Audio:** AAC-LC, 48 kHz stereo, 320 kb/s, taken from `renderAudio()` and exactly as long as the video.
   - **Capture:**
     - Capture frames at `t = frame / 60` by driving the machine's Edge or Chrome with locally installed `playwright-core`. Call `renderAt` for each frame and pipe the frames into ffmpeg.
     - Never screen-record in real time.
     - Make the capture resumable in chunks.
   - Verify that WebGL runs on the real GPU with `WEBGL_debug_renderer_info` (not SwiftShader; on Windows try `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` or run headed).
   - Render at 1.5× resolution (1620×2025) or higher and downscale for crisp edges.
   - Verify the output with `ffprobe`.
3. **`pinball/`** holds:
   - `table.md`: the original table layout with every part's size and position, the playfield size and slope, the ball, and sources
   - `physics.md`: every physical constant (friction, restitution, kick speeds, flipper geometry and timing, solenoid model), its source, the physics step, and the measured rolling check
   - `score.md`: the song, its chords and key change, and how each element is tuned
   - `hits.json`: every collision with its film time, game time, element, note and frame
   - `inputs.json`: every flipper, plunger and nudge input with its game time
   - `time.md`: the time factor at every second and the Froude calculation
   - `loop.md`: how the final strike matches the opening one, and any correction applied
4. **`hook/`** holds `colour.json`, `colour.png`, `luma.png`, `phone_0s.png` and `phone_2s.png`, as described in "The hook".
5. **`audio_report/`** is the sound proof described above.
6. **`stills/`** holds 10–14 PNG frames extracted from the finished video, including frame 0, the plaza at street level, the ring road, the skyscrapers sinking and rising, the harbour gate holding the meteor, the highway chase, the meteor shower with three meteors in frame, the reveal with the kid, and the last frame beside frame 0.
7. **`NOTES.md`** records:
   - what you built, the law and its sources, with links
   - the hook measurements
   - the live-page controls, the exact render commands and the total build time

Inspect renders throughout the build and critique them harshly. Check each of these:
- Would a stranger scrolling X with the sound off stop on frame 0? Is the idea clear by 5 s, and does it keep getting better? Is every second vivid, and does nothing strobe?
- Does it look like a real city at night and then a real machine in a real arcade, not a game, a toy or a CG demo?
- Is there any text anywhere, even a stray number on the display or a word in the playfield art? Check every still at full size.
- Can you tell at a glance which part of the machine each building is?
- Is the game real: slope, spin, friction, restitution, real kicks, and only inputs a real player could make?
- Does every note line up with a visible collision on the same frame? Check the soundtrack against `pinball/hits.json`.
- Is the song original, catchy and moving, with the meteor shower as its climax?
- Does the last frame match frame 0, and is the sound clean and pleasant, with `audio_report/` to show it?

Fix z-fighting, popping, flickering, tunnelling, clipping, aliasing and motion discontinuities. Verify that rendering the same time twice gives the same image. Review the encoded video frame by frame every second, and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `pinball-city.html` and `pinball-city.mp4`
- the `ffprobe` resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the hook results: the fewest hue bins and the lowest brightness, in the first 5 s and overall
- the table (playfield size and slope, ball diameter and mass, physics step, peak ball speed) and the time factor range
- the song: number of collisions, how many land within one frame of their note, and the largest timing error
- the loop check: the mean pixel difference between the last frame and frame 0, and any correction applied
- the live-page controls
- a 3–5 line summary
