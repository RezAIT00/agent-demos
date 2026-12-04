Benchmark build task. Carry out the task below yourself, exactly as written and at the full quality bar: don't shorten it, skip deliverables or settle for a quick version. This run is your public showcase on X. Record the wall-clock start time first (e.g. run `date`) so you can report the total build time at the end.

Build a single self-contained three.js HTML page: **Lightfall at Kessra**. It is a 60-second, photorealistic, cinematic space battle between two alien civilizations, fought in starships above a ringed gas giant. Deliver it as a 60-second 1080p60 film with a soundtrack synthesized in code, plus a live interactive page that plays the battle and lets you fly through it.

**The one goal is jaw-dropping photorealism.** Every frame should look like a still from a nine-figure sci-fi film's VFX reel, or like real footage shot by a camera crew floating in orbit. Not a game from ten years ago, not glowing primitives on black, not a screensaver. People will decide in the first two seconds whether to stop scrolling. Where you have to choose between showing more and showing it more convincingly, choose convincing.

Both civilizations, every ship, every weapon and every name are original. Do not imitate ships, factions or effects from any existing film, show or game (no X-wing / TIE / Star Destroyer / Borg / Halo / Mass Effect / Homeworld / The Expanse lookalikes).

## The world: the Kessra system

- **Kessra**, a ringed gas giant about 1.4 times Jupiter's size, fills a third to half of the sky in most shots. Its cloud bands are banded ochre, cream, rust and storm-teal, with a slowly turning oval storm system, swirling eddies and vortex chains along the band edges (domain-warped flow noise, animated over the 60 s so the clouds visibly flow in close shots).
  - A day side, a sharp but soft terminator and a night side with faint lightning flickering deep in the clouds.
  - A thin atmospheric limb: Rayleigh/Mie-style scattering that glows blue-white on the lit edge and burns orange-red where the star sets behind it.
  - **Rings**: broad, thin, with real structure: a Cassini-like gap, dozens of ringlets of varying density and colour, and a sparkle of large ice boulders up close. The rings scatter forward light (glowing when backlit), the planet throws its shadow across the rings, and the rings throw a banded shadow onto the clouds.
- **Iolu**, a cratered ice moon, hanging small in a few wide shots.
- **The star**: a white-gold sun. Seen directly, it is a blinding point with a physically motivated flare (anamorphic streak, starburst diffraction spikes from a 6- or 8-blade aperture, ghosts along the lens axis), never a flat yellow disc.
- **Deep sky**: a dense, physically plausible star field (tens of thousands of stars with a real magnitude distribution and colour temperatures from red dwarfs to blue giants, sub-pixel stars handled without shimmer), a Milky-Way-like band with dark dust lanes, and one restrained distant nebula raymarched into the sky dome (wispy, dusty, faint, not a neon cartoon). Remember real exposure: when the frame contains bright sunlit hulls, faint stars and nebula drop out; in dark-side shots they come back.
- **The battle space**: the fight happens in Kessra orbit near the ring plane, so the dogfight can weave through the ring's ice boulders and so the planet, rings, moon and star give constant scale and parallax.

## The two civilizations

### The Veyl (the "grown" ships)

An ancient bio-crystalline species. Their ships are grown, not built: no straight lines, no rivets, no exhaust flames.
- **Hulls**: iridescent nacre and abalone-like shell over dark obsidian glass, with thin-film interference colours that shift with the view angle (MeshPhysicalMaterial `iridescence` plus your own thin-film shader where needed), clearcoat, and fine growth-ring ridges. Translucent membrane fins and sails (transmission, thickness, subsurface-like glow) with **bioluminescent veins** that pulse cyan and violet, faster when the ship fires or is hit.
- **Propulsion**: a gravitic drive. Behind a moving Veyl ship, space visibly **lenses and ripples** (screen-space gravitational distortion of the stars and the planet behind it) with soft concentric glow rings. No flames.
- **Ships**:
  - **The Ark** (flagship, about 1.2 km): a vast nautilus-meets-manta form with a spiral shell core, sweeping wing-fins and a crown of crystal spines. Glowing interior chambers seen through translucent hull panels.
  - **Lancers** (cruisers, about 250 m, 5-8 of them): elongated seed-pod/blade shapes with a crystal lance emitter at the prow.
  - **Glaives** (interceptors, about 18 m, a few dozen): swept crescent-blade fighters with a canopy of smoked glass. The film's hero ship is one Glaive, with a distinctive violet vein pattern so we can follow it.
- **Weapons and tech**:
  - **Lance beams**: coherent light, a white-hot core with a cyan-violet corona, crawling with fine filament noise, flaring where they pass through dust or debris, sparking and splashing molten metal where they strike.
  - **Seed swarm**: tens of thousands of tiny glowing drones that flow like a starling murmuration and self-assemble into precise geometric formations.
  - **Refractive shields**: almost invisible until hit. On impact they ripple with thin-film soap-bubble iridescence and refract the scene behind them, with expanding rings from each impact point (track many simultaneous impacts). Overloaded, they shatter like glass sheets.
- **The Veyl themselves**: tall, slender, faintly luminous beings. Seen only as silhouettes behind smoked canopy glass, lit by floating glyph-holograms. Never in close-up detail.

### The Kharr Dominion (the "forged" ships)

A brutal industrial empire. Their ships are forged: armour, heat and mass.
- **Hulls**: layered gunmetal and scorched-bronze armour plates with deep panel lines, thousands of greebles (pipes, vents, sensor clusters, hatches, antennae, docking clamps), hazard banding and procedural alien glyph markings (decorative texture, never readable text), chipped paint exposing bare metal at edges, carbon scorching around weapon ports, micrometeorite pitting, frost in the shadows. Hundreds of lit windows (instanced emissive) and blinking navigation and strobe lights. **Heat radiator fins** glowing dull red to molten orange, hotter during combat.
- **Propulsion**: fusion drives with violent blue-white exhaust plumes, **shock diamonds** (Mach disks) in the plume, heat-haze distortion behind them, and RCS thrusters that fire short white puffs when ships rotate or translate.
- **Ships**:
  - **The Dreadnought** (about 2.4 km): a colossal hammer-wedge with a stepped, cathedral-like superstructure, broadside turret batteries (dozens of turrets that slew and track independently), launch bays, and a **spinal mass driver** running most of its length, wrapped in a long sequence of electromagnetic coil rings.
  - **Escorts** (about 300 m, 4-6): blocky frigates bristling with point-defense turrets.
  - **Talons** (fighters, about 22 m): heavy, angular, twin-engined attack craft with armoured canopies.
- **Weapons and tech**:
  - **Railguns**: hypersonic slugs as hot white-orange streaks with ionized trails, muzzle flashes that light the hull around them, recoil.
  - **Missile swarms**: dozens of missiles launched in ripples, curving on proportional-navigation paths with bright white motors and faint, quickly fading exhaust trails, some swatted by point defense.
  - **Point defense**: walls of tracer fire and flak bursts.
  - **Hex shields**: amber hexagonal energy shields that flare locally on impact and ripple outward.
  - **The spinal mass driver**: the battle's doomsday weapon (see the film).
- **The Kharr themselves**: hulking, armoured beings glimpsed only as silhouettes in a red-lit cockpit or bridge window.

## Physics and believability

- **Real scale, in metres.** A 2.4 km dreadnought must *feel* 2.4 km: atmospheric-perspective-free crisp detail at every scale, detail hierarchy (big forms, medium forms, small greebles, tiny lights), slow apparent motion for big things, fast for small things, and long lenses for wide shots. Use a logarithmic depth buffer or layered rendering (sky, planet, rings, fleet, near) so nothing z-fights from 1 m to 100,000 km.
- **Newtonian motion.** Ships drift and rotate with inertia, fire RCS to turn, and flip and burn to brake. Fighters bank and yaw like spacecraft, not airplanes. Debris keeps its velocity and tumbles forever.
- **Vacuum.** Explosions are brief and violent: a blinding flash, an incandescent fireball that expands and cools fast through a blackbody colour ramp (white → yellow → orange → deep red → gone) instead of lingering like smoke, a spherical shock shell of hot gas, sparks and glowing fragments flying out on straight lines, and venting atmosphere that freezes into glittering ice crystals. Fires on hulls burn only where oxygen vents.
- **Light is the battle.** Every weapon, explosion, engine and shield impact is a real light source that lights nearby hulls, debris and the camera's lens (flares, bloom, exposure response). The star is the only key light: hard, unforgiving, with true black shadow sides relieved only by warm bounce from Kessra and by the battle's own lights.

## The 60-second film (what `renderAt(t)` plays)

Thirteen shots, edited like a real film. Keep each shot's timing within about ±0.5 s of this plan and the total at exactly 60.0 s. Cuts are hard cuts unless noted; motivate each one.

1. **0.0-4.5 s, Orbital sunrise.** Black. The star crests Kessra's limb: the atmosphere arc ignites blue then orange, an anamorphic streak spreads across the frame, the rings light up edge-on. A slow push on a long lens. Tiny glints near the ring plane are the Kharr fleet.
2. **4.5-9.0 s, The Dreadnought.** Start tight on its armour (panel lines, frost, scorch marks, a strobe light blinking) and crane back while the hull keeps sliding past for seconds, revealing its full silhouette against Kessra with escorts in formation and the turrets slewing in unison toward something off-screen.
3. **9.0-13.5 s, The Veyl arrive.** Space ahead warps: stars smear into an Einstein ring, chromatic fringes, a soundless pulse of light. The Ark unfolds into existence (it blooms out of the lensing point), followed by Lancers and a cascade of Glaives. The arrival flash rakes across the Dreadnought's hull.
4. **13.5-18.0 s, Opening salvo.** A wide tactical shot from far off on a very long lens, with a slight hand-operated drift: the Dreadnought's broadside fires dozens of railgun slugs, missile ripples launch and curve, Veyl lance beams answer, point-defense walls light up and shields flare on both sides, all against the planet and rings.
5. **18.0-21.0 s, Impact.** Close on a Lancer as a missile salvo hits its refractive shield: iridescent ripples from each impact, the scene behind it bending; one missile gets through, and nacre hull shards spray out glittering in the sunlight.
6. **21.0-24.0 s, Launch.** On the lip of a Kharr launch bay as Talons drop out and light their engines, shock diamonds forming, roaring past the camera with motion blur and camera shake.
7. **24.0-34.0 s, The ring chase (the dogfight).** The hero Glaive is chased by two Talons through the ring's ice boulders at breakneck speed. A chase camera with real lag and inertia. Tracers whip past the lens; a near miss shatters a boulder into tumbling ice crystals; the Glaive **flips 180° while still drifting forward** and fires back; one Talon explodes (flash, fireball, glowing debris, a freezing vapour cloud catching the sun). Include one beat through the Glaive's canopy: the Veyl pilot's silhouette lit by its holographic glyph HUD, the battle reflected in the glass. The second Talon clips a boulder and breaks apart.
8. **34.0-38.0 s, Bullet time.** A speed ramp down to about 5% speed as a Kharr torpedo detonates beside a Lancer. The camera orbits about 120° around the frozen instant: the shock shell, incandescent fragments hanging in space, the Veyl shield cracking and shattering like a pane of glass. Then a hard ramp back to full speed with a jolt.
9. **38.0-43.0 s, The swarm.** From the Ark, the seed swarm pours out like a murmuration and assembles into a vast, precise ring-shaped lens array several kilometres across, its segments lighting up in sequence. The camera flies through the forming ring.
10. **43.0-47.0 s, The charge.** The Dreadnought's spinal mass driver charges: coil rings ignite one after another down its length (orange to white-hot), plasma arcs crawl over the hull, radiators flare, nearby debris swings into alignment with the field. End looking straight down the barrel from the muzzle.
11. **47.0-50.0 s, The shot.** The mass driver fires: muzzle flash, a recoil wave travelling down the hull, a white-hot slug crossing the frame in a few frames with a plasma sheath and ionized trail. It strikes the Ark's shield, which collapses in a shockwave of iridescent fragments, and gouges the Ark's shell.
12. **50.0-56.0 s, Lightfall.** The lens array fires. Two frames of pure white, then the beam is revealed carving through the Dreadnought from bow to stern: molten glowing lips, exposed internal decks, chained secondary explosions racing down the hull. The Dreadnought breaks in two, the halves slowly separating and venting glittering ice; its reactor detonates in a planar ring shockwave whose light sweeps across Kessra's clouds and the rings.
13. **56.0-60.0 s, Aftermath.** The scarred hero Glaive glides slowly past camera toward the star, a thin trail of vapour streaming from a wound. Behind it, the burning halves of the Dreadnought fall toward Kessra and begin to streak with re-entry glow. The star flare blooms and the frame fades to black from 59.0 s to 60.0 s.

**Camera language.** Shoot it like a real camera crew would: physical lenses (state focal lengths: 18-35 mm for close action, 85-600 mm for wides), a 180° shutter, real exposure per shot, rack focus, the occasional zoom punch-in, and the subtle imperfections of a human operator (drift, a late reframe, a focus hunt). Camera shake comes only from nearby impacts and launches, scaled by distance. No floating, weightless, perfectly smooth CG camera unless the shot calls for it. No camera clipping through geometry.

## Rendering for photorealism

Use whatever it takes inside WebGL2 and three.js. For example:
- **A linear HDR pipeline** (half-float targets), physically based materials, filmic tone mapping (AgX or ACES), and a grade that feels like a modern sci-fi feature (deep blacks with detail, warm highlights from the star, cool shadows, controlled saturation).
- **Materials that survive close-ups**: procedural normal, roughness and AO maps generated in code (panel lines, plate seams, scratches, chipped paint, pitting, nacre growth rings, glass micro-scratches), triplanar or proper UV mapping with no stretching.
- **Shadows**: crisp sun shadows on every ship (cascaded or per-shot fitted shadow maps at high resolution), self-shadowing of greebles, contact shadows, and GTAO/SSAO in the crevices.
- **Dynamic light from the battle**: many short-lived point lights (or a clustered/forward+ light approach, or analytic light accumulation in your shaders) so muzzle flashes, beams, engines, shield hits and explosions light the hulls and debris around them.
- **Volumetrics**: raymarched fireballs (noise density with blackbody emission and self-shadowing), the nebula, beam coronas and light scattering in debris and ice clouds.
- **Particles**: GPU-instanced sparks, debris, ice crystals and the seed swarm (tens of thousands of instances), with motion-blurred streaks for fast particles.
- **Screen-space effects**: gravitational lensing and heat-haze distortion passes, shield refraction, chromatic aberration (subtle, stronger at the frame edge), energy-conserving bloom from a mip chain (no glow halos on everything), anamorphic streaks and lens ghosts from the brightest sources, faint procedural lens dirt that only shows when a flash hits it, vignette, film grain and dithering against banding.
- **Auto-exposure** that reacts to flashes like a real camera, then recovers.
- **The film may use far heavier settings than the live page**: supersample (render at 1.5-2x and downscale), and **accumulate sub-frames for true motion blur** (a 180° shutter, 6-16 sub-samples per frame depending on shot speed). Budget the final render to finish within about two hours on this machine.
- **Determinism**: `renderAt(t)` must give the identical image for the same `t` regardless of which frames were rendered before it. Use seeded PRNGs only, no `Math.random()` and no wall-clock time. Anything with history (particles, debris, swarm, missiles, explosions, camera shake) must be closed-form in time or re-simulated from a fixed earlier state with a fixed timestep.

**Pitfalls that ruin realism. Check for every one:** glowing primitives with no surface detail, plastic or untextured hulls, flat ambient lighting, grey "space" instead of true black, cartoon-neon nebulae, every light blooming into a blob, laser "bolts" like a 1980s arcade game, explosions that linger like smoke on Earth, toy-like scale, ships that steer like airplanes, z-fighting, shadow acne, aliased greebles and rings, shimmering sub-pixel stars, banding in gradients, popping particles, identical copy-pasted ships, and a camera that feels like a game's free-cam.

## Inspection during development (required)

Visually inspect your work constantly to catch errors:
- render turntables and close-ups of every ship (each faction's capital ship, cruiser/escort and fighter), the planet, the rings, the star flare and each effect (beam, railgun, missile, shield hit, explosion, warp arrival, swarm, mass driver charge) on its own, and look at them
- **scale**: render each capital ship next to a fighter and look at them together
- **back faces and holes**: render back faces in magenta and look for any
- **motion**: check frame strips (every frame of a 1-second slice) from the fastest shots for popping, jitter, flicker, broken motion blur and missing frames
- **edit**: render a fast low-resolution preview of the whole film (e.g. 960x540, 30 fps, no accumulation) early and review it as a contact sheet to judge pacing and continuity before spending hours on the final render
- **realism**: put your stills side by side and judge them honestly against real orbital photography and the best VFX you know. Name what gives each one away as CG, and fix it.

Record what you found and fixed in `NOTES.md`.

## Interactivity

The live page plays the battle in real time and lets you explore it.
- Play / pause, a timeline scrubber across the 60 s, and a shot list to jump to any of the 13 shots.
- **Director's camera** (the film's cameras) and **free-fly camera** (WASD + mouse, with speed control) that works while the battle plays or paused, so you can freeze any instant and fly around it.
- Follow-cams for the hero Glaive, the Ark and the Dreadnought.
- A slow-motion control (1x, 0.25x, 0.05x).
- A quality setting (performance, high, ultra), an fps readout, and a tidy UI built in code with CSS and SVG and no image files, plus a photo mode that hides it.
- On the high setting, the live page should run at 30 fps or better at 1920×1080 on an RTX 3090.

## Sound (all synthesized in code)

Use Web Audio (an OfflineAudioContext for the film), with no samples, audio files or libraries. It should include:
- **Sound design** timed to the picture: the deep sub rumble of the Dreadnought passing, the warp arrival (a reverse swell, a glassy chime and a pressure drop), railgun cracks, missile launch whooshes, point-defense chatter, the hum and sizzle of lance beams, shield impacts (glassy for the Veyl, electric for the Kharr), fighter engine roars with Doppler shifts as they pass the camera, explosions with a huge low-end punch, the mass driver's charge as a rising, layered whine with crackling arcs, and the shot itself.
- **Bullet time**: the whole mix slows, drops in pitch and goes muffled, then snaps back.
- **Lightfall**: a beat of near-silence on the white frames, then the biggest hit of the film.
- **A synthesized cinematic score**: low pulsing ostinato, tension rising through the chase and the charge, choir-like pads for the Veyl, brass-like synthesized blasts for the Kharr, resolving into a sparse, aching chord in the aftermath and ending with the fade.

## Pure code only

Every piece of geometry, every texture, every effect, every sound and the UI are generated by code at runtime. The only external dependency allowed is three.js. Not allowed:
- image, audio, video, model, HDRI or font files
- samples or recorded impulse responses
- base64 or data-URI blobs, or pre-baked data tables
- anything made by another tool or AI model and pasted in
- physics, particle, post-processing or audio libraries

The UI may use installed system fonts through CSS. Note in `NOTES.md` how you kept it pure code.

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx). Other renders may be running on this machine's GPU at the same time, so expect it to be shared.

1. `battle.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map.
   - Opened normally, it is fully interactive, with sound starting after the first click.
   - `window.renderAt(t)` (t in seconds) poses everything for time t of the 60 s film and renders exactly one frame at full film quality, with no dependence on wall-clock time, so re-rendering a frame gives the identical image.
   - `window.renderAudio()` (async) returns the film's soundtrack as 48 kHz stereo float PCM, produced by the same synthesis code the live page uses, and identical on every call.
2. `battle.wav`: the film's soundtrack, 48 kHz, stereo, 24-bit, exactly 60.0 s.
3. `battle.mp4`: rendered from that same file.
   - Picture: 1920x1080, 60 fps, exactly 60.0 s (3600 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`. No UI, captions, titles or watermarks in frame. Keep the file under 500 MB so it uploads to X (cap the bitrate if needed).
   - Sound: the soundtrack as AAC 320 kbps, 48 kHz stereo, starting at frame 0. Mix to about -14 LUFS integrated, with true peak at or below -1 dBTP measured on the final AAC.
   - Capture video deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg (ffmpeg is on PATH). Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must report NVIDIA, not SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --force_high_performance_gpu` on Windows, or run headed.
4. `stills/`: 12-14 PNGs at 1920×1080:
   - the orbital sunrise over Kessra and its rings
   - the Dreadnought hull close-up, and the Dreadnought in full against the planet
   - the Veyl warp arrival
   - the opening salvo wide shot
   - a refractive shield impact
   - the Talon launch
   - two frames from the ring chase, including the canopy shot with the Veyl pilot's silhouette
   - the bullet-time explosion
   - the seed swarm forming the lens array
   - the mass driver charging, seen down the barrel
   - the Dreadnought cut in two
   - the final Glaive against the star
5. `tests/`: an automated Playwright script that drives the live page and proves each interactive feature works: play/pause, the scrubber, every shot in the shot list, the director's, free-fly and follow cameras, the slow-motion control, the quality settings and photo mode. Include its output and screenshots.
6. `NOTES.md`:
   - what you built, part by part: the Kessra system, each faction's ships (with polygon, instance and light counts), each weapon and effect, the camera work, the lighting and the sound
   - the key techniques, with the main parameters (the HDR pipeline, shadows, battle lighting, volumetrics, particles, lensing, motion blur and supersampling)
   - the inspection log: what you found and fixed, and your honest realism critique of the final stills
   - how you kept it pure code
   - the test results and the measured fps on each quality setting
   - the exact render commands, the final render time, honest limitations, and how long it took

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build, and critique them harshly, as a VFX supervisor would at a final review.
- Would anyone mistake this frame for a still from a blockbuster or real orbital footage? If not, what gives it away?
- Does every ship read as enormous, heavy and real, with detail that holds up close?
- Is the light hard and directional like real space, with the battle's own lights doing the rest?
- Do the weapons and effects look like physical phenomena, not sprites?
- Is the action readable: can a viewer follow who is shooting whom and the hero Glaive through the chase?
- Any z-fighting, holes, aliasing, shimmer, banding, flicker, popping, overblown bloom, grey blacks or dead, static areas?

You cannot listen to audio, so check the sound by measurement instead:
- render spectrograms of every shot's audio as images and look at them
- measure loudness and true peak
- check for clipping, clicks, DC offset and unintended silence
- measure how closely the key hits (railgun cracks, explosions, the mass driver shot, the Lightfall hit) line up with the picture, and report the worst offset in milliseconds

Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s and end), and run the tests one last time on the final build.

Final reply:
- absolute paths to `battle.html`, `battle.wav` and `battle.mp4`
- ffprobe stats for both streams: resolution, fps, frame count, duration, audio codec, sample rate, channels and file size
- the measured loudness and true peak
- the test pass count and the measured fps
- a 3-5 line summary of the film
- the total build time
