Create a single self-contained HTML file using three.js that renders "The Strike": a 60-second film inside the last thirty milliseconds before lightning hits a town.

**The story.**
- A market town at night, in a thunderstorm. Time is slowed almost to a stop, so the rain hangs in the air.
- Every raindrop is a tiny lens holding an upside-down image of the lit street.
- Above the clock tower, a faint violet spark steps down out of the cloud, fifty metres at a time, branching as it comes.
- As it nears, the town answers. Thin blue streamers rise from the lightning rod, the weathervane, an oak and a chimney, reaching up to meet it.
- One of them wins. The gap closes, and a wave of light climbs the channel at a third of the speed of light, slowed ten-million-fold. It lights the whole town at once, so that a hundred thousand hanging raindrops each hold a tiny bolt.
- Then time returns to normal, the rain falls again, and the thunder rolls in.

Make it as mind-blowing as is physically possible: extremely detailed and extremely photorealistic, as if a real camera had been there with an impossible shutter. And make it honest: the leader, the streamers, the attachment, the return stroke and the thunder all follow measured lightning physics.

## No text

The owner wants no text on screen at all.
- **The film and the live page** have no captions, titles, credits, labels, numbers, counters, timestamps, logos or watermarks.
- **Nothing in the world has writing:**
  - Shop signs are pictures only.
  - The clock face has plain baton marks and no numerals.
  - There are no posters, newspapers, number plates, house numbers or graffiti.
  - No invented scripts either: at phone size they still read as text.
- **The live page** uses icons only: a play triangle, a thin loading ring, and unlabelled controls.
- Check every still at full size for anything that reads as text, and fix it.

## The physics

- **One physical clock.** The film is one continuous moment, slowed by a smooth time map from film seconds to physical microseconds, saved per frame in `strike/timing.json`.
  - Derive the map from the simulated events. As a guide:
    - **0–15 s:** about 3,000× slow motion while the leader descends from the cloud. Choose the rate so the descent from cloud base fills roughly 0–28 s.
    - **15–28 s:** about 10⁴× over the rooftops.
    - **28–36 s:** about 10⁵× during the race to connect.
    - **36–40 s:** a peak of 10⁶–10⁷× at attachment and the first tens of metres of the return stroke.
    - **40–44 s:** easing so the stroke races up to the cloud.
    - **44–52 s:** back to real time (1×) by about 52 s.
  - The log of the time rate changes smoothly, and time never jumps or reverses.
  - Everything runs on this clock: the rain, splashes, people, light and sound.
- **The storm.**
  - A negative cloud-to-ground flash, the most common kind, with the cloud base at 1.5–2 km.
  - Heavy rain at about 25 mm/h.
- **The stepped leader.** Simulate it, seeded and deterministic: for example a stochastic dielectric-breakdown model, or a tortuous, branching random walk driven by the ambient electric field. Match the published statistics (Rakov & Uman, *Lightning: Physics and Effects*, 2003):
  - Steps are about 50 m long (10–200 m), one every 20–50 µs.
  - The average descent speed is 1–2.5 × 10⁵ m/s, so the whole descent takes roughly 10–20 ms.
  - The path is tortuous, with many downward branches that fade when they stall.
  - Each step is a brief, faint violet-blue pulse of light at the tip, and the channel behind it glows dimly. In slow motion the pulses read as a soft, living shimmer and never as a strobe.
- **Corona and upward streamers.** As the leader tip nears, the electric field at grounded, pointed, tall objects rises.
  - First comes a faint corona glow (St Elmo's fire) on the clock tower's lightning rod, the copper weathervane, the old TV antenna, a chimney cap and the oak's highest twigs.
  - Then upward connecting leaders launch from them: streamers tens of metres long, racing upward at about 10⁵ m/s.
  - They never come from people. Nobody is hurt.
- **The attachment** follows the rolling-sphere (electrogeometric) model.
  - The striking distance is r = 10 · I^0.65 m, where I is the peak current of the first return stroke in kA. For 30 kA, r ≈ 91 m.
  - The first grounded object that the leader tip comes within r of launches the winning streamer, and the junction forms where they meet.
  - By default the clock tower's lightning rod wins.
- **The return stroke.**
  - **Current and speed.** Peak current is about 30 kA. The wavefront climbs the channel at about one third of the speed of light (about 1 × 10⁸ m/s), slowing and dimming with height. Branches light up as the wave passes their junctions.
  - **The channel.** The core is about 30,000 K and a few centimetres wide: brilliant blue-white with the real emission tint, a slight violet-pink from nitrogen lines and hydrogen-alpha.
  - **Pacing.** At 10⁷× the front climbs about 10 m per film second. It climbs the clock tower first, then the rate eases and it races up to the cloud.
  - **Light on the town.** The lit part of the channel is the light source, and it grows as the front climbs. So hard shadows swing and lengthen across the square, and every raindrop sparkles.
- **After the stroke.**
  - The channel cools over milliseconds into a faint orange afterglow.
  - Optionally add 2–3 subsequent strokes (a dart leader, then a return stroke down the same channel) 40–80 ms apart.
  - On screen each is softer, changing the brightness by at most 30% of the first stroke's change, and there are never more than three flashes per film second.
- **The rain.**
  - **Shapes.** Use real raindrop shapes (Pruppacher–Beard): small drops are spheres, and above about 1 mm radius they flatten underneath like a hamburger bun.
  - **Sizes and speeds.** Sizes follow the Marshall–Palmer distribution, and terminal velocities follow Gunn–Kinzer. In slow motion the drops drift a few millimetres per second.
  - **Each drop is a ball lens.** It holds an inverted, magnified image of what's behind it, plus Fresnel reflections of the lights in front, bright total-internal-reflection rims and faint dispersion.
  - **Rendering the drops.** Ray-trace near drops analytically (a ray–ellipsoid hit with two refractions) against a cube map of the scene captured near the cluster each frame. Far drops can be simpler.
  - **Puddles** have splash crowns with fingers and flying droplets, Worthington jets and ripple rings. They bloom slowly at the start, then freeze into glass sculptures as time slows further.
- **The thunder** is synthesised from the simulated channel.
  - Every segment of the tortuous channel emits a pressure pulse (an N-wave). Sum them at the camera with the travel delay (343 m/s), spherical spreading and air absorption. This is what turns the crack into a rolling, low rumble at a distance.
  - The camera ends 0.5–1 km from the strike, so the thunder arrives 1.5–3 s later on the physical clock.

## The town

A fictional old European market town, with no real place names.

- **The layout.** A narrow cobbled street opens onto a market square. Everything is wet and reflective, and the gutters are running.
- **The clock tower.**
  - Stone, with a slate spire and a copper rooster weathervane.
  - A lightning rod, with its down-conductor running down the tower.
  - The clock face has baton marks only, with its hands at ten to midnight.
- **The buildings and square.**
  - Half-timbered and plastered houses with slate and clay-tile roofs, chimneys, dormers and one old TV antenna.
  - Wrought-iron hanging shop signs that are pictures only: a pretzel, a key, a boot, a fish, a teapot.
  - Market stalls with striped awnings and crates of fruit under tarpaulins, an oak and a fountain.
- **People**, about 30–60 of them, frozen mid-life:
  - some sheltering under awnings and in doorways
  - a couple sharing an umbrella
  - a child mid-jump in a puddle, a splash crown frozen around their boot
  - someone running with a coat over their head
  - a cyclist with a dynamo lamp
  - a waiter stacking café chairs

  They are lit by warm shop windows and street lamps, and then by the bolt.
- **Animals.** A cat in a lit upstairs window, watching the sky. A dog in a doorway.
- **Minutiae.** Zooming in must always pay off:
  - moss in the cobble joints and rain beading on wool coats
  - droplets on umbrella ribs and the cat's whiskers, and condensation on windows
  - sparrows sheltering under the eaves
  - a puddle holding the tower upside down

  Test this by stopping 5–50 cm from anything. Nothing should look empty, blurry or generic.

## The look

- **Materials:** physically based throughout:
  - wet stone with a real water film (darker albedo, sharp reflections), and puddles as true mirrors with ripples
  - wool and canvas with sheen and water beads, copper with verdigris, and glass
  - warm old lantern-style street lamps
- **The sky.** A vast, dark storm base, faintly lit from below by the town and from within by the leader.
- **The air.** Volumetric rain haze, and light shafts from the lamps through the rain.
- **Exposure.**
  - Use physically based exposure with smooth, eye-like adaptation, because the return stroke is thousands of times brighter than the leader.
  - Adapt over at least 0.3 s of film, with highlights rolling off through AgX or ACES tone mapping.
  - Never show a full-white frame.
- **The camera.**
  - Depth of field with real bokeh: out-of-focus drops become discs, each holding the bolt.
  - Deterministic motion blur from sub-frame accumulation on the physical clock, so frozen things stay sharp.
  - Fine film grain and clean antialiasing.
- **Photosensitivity.** These limits are hard:
  - No full-frame white flash, and nothing large flashing more than three times per second.
  - Every brightness change is smooth.
  - Save a plot of mean frame luminance over the whole film as `strike/luma.png`, and check it.

## The film, second by second

One continuous camera move with no cuts, 1920×1080 at 60 fps, exactly 60.000 s. Times are targets, ±0.5 s.

1. **The hook (0.0–3.0 s).** Frame 0 is already in motion and is a striking image on its own, because X uses it as the thumbnail.
   - We are close among hanging raindrops in the narrow street, and the nearest drops each hold a tiny inverted image of the lit street and the clock tower.
   - Above the tower, seen through the drops, the first violet leader branch is emerging from the cloud.
2. **Through the rain (3.0–15.0 s).** The camera glides up the street through the suspended rain, past the child mid-splash and the couple under the umbrella, while the leader steps down and branches.
3. **The rooftops (15.0–28.0 s).**
   - The camera rises to the rooftops. Corona glows on the rod, the weathervane, the antenna and the oak, and the first streamers begin to reach up.
   - The cat's face in the window, its eyes catching the violet light.
4. **The race (28.0–36.0 s).** Time slows further. The streamers race up and the leader's branches race down, until one connection closes above the clock tower.
5. **The return stroke (36.0–44.0 s).**
   - The wave of light climbs from the rod up the tower and into the sky, and the town is lit.
   - Frame it with many drops in the foreground, so that every drop holds a bolt.
6. **Time returns (44.0–52.0 s).**
   - The camera pulls back and out as time ramps back to real time.
   - The channel fades to orange, the rain begins to fall, and the splashes resume.
7. **The thunder (52.0–60.0 s).**
   - Real time, in a wide shot from a hillside above the town: the rain falling and the town glowing.
   - The thunder arrives and rolls. Hold still for the last second.

## Sound

All synthesised in code and deterministic: seeded noise only, no samples, no speech and no text-to-speech.

- **The music:** a slow, suspended, warm chord on strings and soft pads, like a held breath. For example, D major with an added ninth.
- **The leader:** a shimmering texture of tiny, soft chime grains in the key, one grain per step. Each new branch adds a clearer chime, and the texture rises gently as the leader descends.
- **The streamers:** soft, rising harp glissandi.
- **The connection and the stroke.** The connection is a swell. The return stroke is a warm, full bloom: the chord resolving, with low strings and a choir-like pad. It is never a crack or a burst of white noise.
- **Time returning:** soft, filtered rain fading in wide, with drips and gutters.
- **The thunder:** the physical synthesis above, low-passed, warm and rolling, never harsh, with its sub energy controlled. The music resolves underneath it.

## The sound must be pleasant

People will hear this on phones and earbuds, often loud. Nobody can listen during the build, so design for a pleasant sound on purpose, and prove it with measurements.

- **Musical and warm.** Use consonant harmony, gentle voice leading and a melody worth humming. Every effect sits in the music's key or is unpitched.
  - No dissonant clusters, detuned beating, sirens, alarms, horror drones or "sci-fi" bleeps.
- **Soft edges.**
  - Every sound has an attack and a release of at least a few milliseconds, so nothing clicks unintentionally.
  - Long sounds fade in and out, and transients are rounded.
  - Bright oscillators are low-passed. No raw square or sawtooth waves.
- **Nothing piercing.**
  - No steady tone above 2 kHz that lasts longer than half a second.
  - No resonant peaks in the harsh 2–5 kHz band, and no hiss bed. Rain noise in particular is low-passed and quiet.
  - The top end stays airy and quiet.
- **A balanced low end.**
  - The bass supports the mix and never booms.
  - Keep sub energy below 60 Hz for the big moments (the stroke and the thunder), and high-pass everything else.
  - An earlier build in this series was criticised for a bass-heavy mix and steady high tones. Do not repeat either.
- **Space.**
  - A gentle stereo field and tasteful reverb.
  - Nothing hard-panned for long, and the mix must work in mono.
- **Dynamics.**
  - Quiet moments are quiet and big moments are full.
  - No jump of more than about 8 dB in short-term loudness, except a designed hit.
- **Mastering.** −14 LUFS integrated (±1), true peak at or below −1 dBTP, no clipping and no DC offset.
- **Prove it.** Save the following in `audio_report/` and summarise them in NOTES.md:
  - A spectrogram PNG of the whole soundtrack. Inspect it for horizontal lines (steady tones), bright bands at 2–5 kHz, energy above 12 kHz and unintended clicks, and fix every one you find.
  - Measurements from ffmpeg's `ebur128=peak=true` and `astats`.
  - A short-term loudness plot.
  - The level in each octave band (63 Hz to 16 kHz), checked against a gentle, pink-noise-like slope.

## The live page

- **Opening.** Opened normally, the page shows one soft play icon and no words. A click plays the film in real time with sound.
- **Explore mode.** When the film ends, or on `E`, it switches to explore mode:
  - Drag to orbit, and use the wheel to zoom.
  - An unlabelled scrub bar moves through physical time.
  - Click any rooftop, chimney or tree to place a lightning rod there.
  - Space re-strikes with a new seed: a new leader and new streamers, and the rolling-sphere model decides where it lands.
  - `T` replays the film.
- **Performance.**
  - At least 40 fps at 1920×1080 on this PC's GPU; name the GPU in NOTES.md. Scale the explore mode's resolution dynamically if needed.
  - The page is ready within 20 seconds, with a thin loading ring as its only indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

1. **`the-strike.html`** is the single self-contained file.
   - **Dependencies.** The only external one is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map.
     - Simulation data may be embedded.
     - Every model, texture and sound is generated in code, with no downloaded models, images, HDRIs, fonts or audio.
   - Opened normally, the page is the live experience described above.
   - **With `?render=1`** it shows no UI and exposes three things:
     - `window.ready`, a promise that resolves when everything is built.
     - `window.renderAt(t)`, with time in seconds from 0 to 60. It poses the whole film and the camera at time `t` and renders exactly one frame, independent of the wall clock or previously rendered frames. The same `t` must give the same image.
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo (Float32 arrays or a WAV ArrayBuffer). It is rendered offline and deterministically.
2. **`the-strike.mp4`** is rendered from that same file.
   - **Format:** 1920×1080, 60 fps, exactly 60.000 s (3,600 frames).
   - **Video:** H.264 High, yuv420p, CRF 16 or lower, `-movflags +faststart`.
   - **Audio:** AAC-LC, 48 kHz stereo, 320 kb/s, taken from `renderAudio()` and exactly as long as the video.
   - **Capture:**
     - Capture frames at `t = frame / 60` by driving the machine's Chrome or Edge with locally installed `playwright-core`. Call `renderAt` for each frame and pipe the frames into ffmpeg.
     - Never screen-record in real time.
     - Make the capture resumable in chunks.
   - Verify that WebGL runs on the real GPU with `WEBGL_debug_renderer_info`.
   - Render at 1.5× resolution or higher and downscale for crisp edges.
   - Verify the output with `ffprobe`.
3. **`strike/`** holds:
   - the leader and streamer simulation code
   - `stats.md`, comparing the simulated step length, step interval, descent speed, branch count and tortuosity with published values
   - the rolling-sphere check: the peak current, the striking distance, the candidate objects with their distances, and why the winner won
   - `timing.json`, the film-to-physical time map per frame
   - `luma.png`, the luminance plot
   - the thunder synthesis notes
4. **`audio_report/`** is the sound proof described above.
5. **`stills/`** holds 10–14 PNG frames extracted from the finished video, including:
   - frame 0, the drops holding the inverted town, and the branching leader
   - the corona glows, the streamers rising, the connection, and the stroke climbing the tower
   - the drops each holding a bolt, the fade, and the final wide shot
6. **`NOTES.md`** records:
   - what you built, the physics, its sources and the time map
   - the drop ray-tracing approach and the photosensitivity measures
   - the live-page controls, the exact render commands and the total build time

Inspect renders during the build and critique them harshly. Check each of these:
- Would a stranger scrolling X with the sound off stop on the first second?
- Is there any text anywhere, even a stray number? Check every still at full size.
- Does it look like a real photograph of an impossible moment, and not like a game or a CG demo?
- Are the leader, streamers, attachment and stroke honest simulation output that matches the published statistics?
- Can you see the inverted town, and then the bolt, inside the drops?
- Is every brightness change smooth, with no strobing and no white frames?
- Wherever the camera stops, is there something worth seeing?
- Is the music beautiful, and is the sound clean and pleasant, with the `audio_report/` to show it?

Fix z-fighting, popping, flickering, clipping, aliasing and motion discontinuities. Verify that rendering the same time twice gives the same image. Review the encoded video frame by frame every second, and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `the-strike.html` and `the-strike.mp4`
- the `ffprobe` resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the leader statistics compared with published values, and the rolling-sphere result
- the live-page controls
- a 3–5 line summary
