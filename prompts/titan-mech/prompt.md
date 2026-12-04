# Titan Mech Walk: a pure-code 3D film

Three frontier AI models get this exact brief. Your finished film goes on X side by side with theirs, labelled with your model name, the tokens you used, how long you took and what you cost. Viewers decide in the first two seconds which one is the most mind-blowing. Make yours the one people replay frame by frame.

This is a single-shot run. You get no feedback, no hints and no second attempt, and nobody will answer questions. Do not stop to ask anything: make your own decisions, check your own work and finish completely. The MP4 you leave in your folder is the only thing that gets judged.

## The vision
A 50-metre bipedal war machine assembles itself in a floodlit dry dock, then strides out across a shattered volcanic plain, and every footstep is a small earthquake. Its legs read the terrain and plant each foot perfectly, while the ground cracks, craters and throws rock into the air. You can also climb into the cockpit, where every instrument is live.

## The mechanics (real systems, not a canned animation)
- **The design.** An original mech that copies no existing franchise. It stands about 50 m tall, with a heavy armoured torso, digitigrade legs on large multi-toed feet, two arms, a sensor head, exhaust stacks and cooling vents. Build it as a hierarchy of hundreds of distinct parts: armour plates, pistons, actuators, cables, panel lines, bolts, warning stripes and maintenance hatches.
- **Assembly.** Parts arrive in a physically motivated order. Gantry cranes lower the feet and legs, followed by the pelvis, torso, arms and head. Each part travels a believable path (craned, slid on rails or raised on hydraulic platforms) and locks in with closing clamps, torquing bolts, sparks, and steam venting from the hydraulic couplings.
- **Locomotion.** Procedural walking with real inverse kinematics:
  - Find each foot target by sampling the terrain ahead (height and slope).
  - Make each swing trajectory clear obstacles.
  - Rotate each toe to match the local ground normal.
  - Shift the pelvis's weight over the stance foot, and counter-rotate the hips and shoulders.
  - Give the whole machine inertia: it sways, dips as each foot takes the weight, and overshoots slightly.
  - Make the leg pistons really extend and compress with the joint angles.
- **Deformable terrain.** The ground is a heightfield that deforms where the feet land. Each footfall:
  - stamps a crater with a raised rim and radial cracks, and compresses the ground around it
  - launches rock debris as rigid chunks on ballistic paths that bounce
  - raises a ring of dust, as a ray-marched or particle volume
  - sends a visible shockwave through the loose gravel
  - leaves the crater in the ground as a footprint
- **Secondary motion.** Cables and hoses swing (verlet), antennas whip, armour plates rattle on impact, and heat haze rises from the vents.
- **Camera shake.** Each footstep shakes the camera by a real model: the amplitude depends on the distance to the impact, and the shake arrives with a small delay.
- **The cockpit.** A real interior in the head, behind a thick canopy with reflections and grime. Its live instruments are in-world screens drawn in code:
  - a gait-phase graph
  - per-foot load bars
  - a gyro/balance horizon
  - reactor temperature
  - a wireframe scan of the terrain ahead
  - warning lights

## The look
- **Light.** Dusk, with a low copper sun under a broken storm ceiling. The mech's own floodlights and red running lights cut through the drifting dust.
- **The dry dock.** A huge concrete-and-steel structure with gantry cranes, sodium work lights, welding sparks, steam and wet, reflective floors.
- **The plain.** Fractured basalt with ash dunes, distant volcano silhouettes glowing at their summits, and thick atmospheric perspective.
- **The metal.** Physically based throughout: scuffed paint over steel, oil-stained joints, chipped edges, decals in a made-up alphabet and polished piston rods.

## The film (15.0 s)
- **0.0-5.0 s:** The assembly in the dry dock, shot as one rapid continuous move with no hard cuts needed. A foot slams onto the deck in close-up and the legs rise. The torso lowers onto the pelvis in a cascade of clamps and sparks, the arms lock and the head seats. The visor and running lights ignite.
- **5.0-8.0 s:** The dock doors part and the mech steps out. A low ground-level camera holds as a foot comes down a few metres from the lens: a crater, rock spray, a dust shockwave and a violent shake.
- **8.0-11.0 s:** A mid-height tracking shot from the side as it strides across uneven ground. The IK visibly adapts: a foot lands on a slope with its toes conforming, and the body dips and recovers.
- **11.0-13.0 s:** Inside the cockpit, looking out through the canopy. The instruments react to each step and the horizon bobs with the gait.
- **13.0-15.0 s:** A wide hero shot from far away as the mech stops on a ridge, silhouetted against the sun, with its vents blasting steam and its floodlights sweeping through the dust.

## Sound (Lumina SFX)
- **The dock.** Hydraulic hiss and pump whine, servo motors, heavy metal clanks and latches, impact wrenches, welding crackle, and steam vents.
- **The walk.** Colossal footfalls with rock cracking and debris raining down, and chain and cable rattles. At a distance, a deep sub rumble arrives after the visible impact.
- **The cockpit.** A muffled interior with a reactor hum, instrument ticks and non-vocal warning chimes, with the footsteps heard through the hull.

## Interactive mode
- WASD walks the mech. It turns and adapts its gait to the slope.
- Shift makes it run, with heavier impacts.
- C switches between an orbiting chase camera and the cockpit with mouse look.
- R restarts the assembly sequence.
- Click the terrain to set a walk target.
- A debug toggle shows the IK targets, the foot rays, and the centre of mass with its support polygon.

---

## The pure-code rule (breaking it disqualifies the run)
Code you write in this run produces every pixel and every motion.
- The page is ONE self-contained HTML file. It uses only browser APIs: WebGL2 (or WebGPU), Canvas, plain JavaScript, and GLSL/WGSL that you write yourself.
- No libraries or frameworks of any kind. That means no three.js, Babylon, regl, twgl, PixiJS, gl-matrix, cannon/ammo/rapier, noise libraries or shader snippets pulled from the web. Write your own math, camera, renderer, physics and noise.
- No assets. The page loads no 3D models, image or texture files, HDRIs, fonts, videos or audio files, and embeds no binaries as base64 or data URIs. It makes no network requests at all: no CDN, no `import` of anything, no fetch, no XHR. Generate all geometry, textures, environment lighting and animation procedurally in code.
- No AI image, video, 3D or audio generation of any kind. That rules out image-gen tools, MCP generation tools, Blender, Unity and generated reference images. No pre-rendered or captured footage either.
- Only two things that aren't your own code are allowed, and neither may produce a single pixel:
  - The capture tools that record your page: Chrome or Edge driven by `playwright-core` or `puppeteer-core` installed in your folder, plus ffmpeg and ffprobe.
  - The Lumina SFX sound studio, for audio (see below).

## Sound: Lumina SFX only
Build the soundtrack with the Lumina SFX studio. It is already cloned at `{{LUMINA_SFX}}` and works offline with Node 22 or newer. Before you start, read its `SKILL.md` in full, then `references/launch-audio.md` (scoring a picture) and `references/listening-scenes.md` (listener position, distance, moving emitters, 3D audio). Run these commands from the Lumina directory:
- `node scripts/choose.mjs "<sound>" --clean` and `node scripts/search.mjs --intent "<sound>" --limit 5 --json` find performances.
- `node scripts/remix.mjs <catalog-id> --id <new-id> --format wav --dest <your folder>\audio` renders a WAV. It takes options such as `--params`, `--space`, `--wetness`, `--distance`, `--speed`, `--pitchShift` and `--fit-seconds`, or `--spec design.json` for layered and spatial designs.
- `npm run score:edit -- inspect <clip.mp4> --out <dir>` and the picture-scoring workflow in `references/launch-audio.md` score a finished picture.

Rules:
- Treat the Lumina checkout as read-only. Write every design JSON, custom recipe and render into your own `audio/` folder, and never edit files inside `{{LUMINA_SFX}}`.
- Every sound in the MP4 must come from a Lumina render. Don't synthesise the soundtrack yourself with oscillators, Web Audio, or ffmpeg sine or noise generators: that "AI beep" sound is exactly what this rule exists to prevent. No music and no voices.
- Sync the sound to the picture frame-accurately, the way a film sound designer would. Every on-screen event that should make a noise makes one, on the right frame, at the right size, distance and perspective. Let sound from distant events arrive late at the speed of sound, muffle things that are far away or behind walls, and make close things huge and detailed. Layer foreground, mid-ground and ambient beds so the scene feels like a real place.
- Mix the stems with ffmpeg (adelay, amix, volume, pan, afade and so on) into a stereo track exactly 15.000 s long. Normalise it to about -16 LUFS integrated, with true peak at -1 dBTP or lower.
- Keep `audio/cue-sheet.md`. For each cue, list the time in seconds, what happens on screen, the Lumina id or ids, and the exact command you used.

## Your folder
Work only inside `{{FOLDER}}`. Don't read, write or delete anything outside it. The exceptions are reading the Lumina SFX checkout and installing capture tools and caches. Other models are running on this machine at the same time, so:
- Never kill a process you didn't start: no `taskkill /IM chrome.exe`, and no killing every node or ffmpeg process. Keep track of your own PIDs.
- Give every browser you launch its own `--user-data-dir` inside your folder.
- If you need a local HTTP server, use a random port between 40000 and 60000. Never use 3000, 5173, 8000 or 8080.
- Close your browsers when you're done with them, because the GPU is shared.

## Deliverables (all in your folder)
1. `titan-mech.html`: the single self-contained page.
   - Opened normally, it is a real-time interactive experience with the controls described in the brief, plus an on-screen help overlay that can be hidden.
   - `titan-mech.html?render=1` is a deterministic film mode. It hides all UI and exposes `window.renderFrame(timeSeconds)`, which poses the whole world for that moment and renders exactly one frame.
   - Film mode must not depend on wall-clock time or `Math.random`: use seeded random number generators, so rendering the same time twice gives the same image.
   - Simulations must be deterministic too. Advance them with a fixed timestep up to the requested time, and re-simulate from the start if time goes backwards.
2. `titan-mech.mp4`: the film, captured from that page. It has to play natively on X.
   - Video: 1920x1080, exactly 60 fps constant, exactly 900 frames (15.000 s), H.264 High profile, yuv420p, CRF 18 or lower, `-movflags +faststart`.
   - Audio: AAC-LC stereo, 48 kHz, 192 kbps or more, exactly as long as the video.
   - No on-screen text, titles, captions, logos, watermarks or UI. In-world displays such as cockpit instruments are part of the world and are fine.
   - Capture it deterministically, frame by frame, through `renderFrame`, and pipe the frames into ffmpeg. Never screen-record in real time. Then mux in the Lumina mix.
3. `stills/`: 5-8 PNG frames from the film that show its best moments.
4. `audio/`: the Lumina renders, any design JSON files, the final mix WAV and `cue-sheet.md`.
5. `capture/`: the scripts you used to render frames and encode the MP4.
6. `NOTES.md`: what you built, the main systems and techniques, the exact render and mux commands, your total build time, and the HTML line count.

## Rendering on the real GPU
This machine runs Windows 11 with an NVIDIA RTX 5090. Find the installed Chrome or Edge and ffmpeg yourself. Launch the browser with flags such as `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --enable-unsafe-webgpu`, or run it headed. Before you capture, confirm that `WEBGL_debug_renderer_info` reports NVIDIA, not SwiftShader. If you install `playwright-core` or `puppeteer-core`, install it locally in your folder, never globally.

## Make it look real, not like a tech demo
Write your own renderer and aim for the image a VFX studio would deliver. Choose what the scene needs from:
- physically based shading (GGX/Cook-Torrance with energy-conserving Fresnel)
- image-based lighting from a sky or environment you generate procedurally and prefilter in code
- soft shadow maps (cascades or PCSS)
- screen-space or traced ambient occlusion
- reflections (SSR, or ray-traced or ray-marched where it matters)
- volumetric fog and light shafts, and ray-marched volumes for smoke, dust, cloud and water
- GPU particles (thousands to hundreds of thousands) and instancing
- a filmic tone curve (ACES or AgX), bloom on true highlights only, depth of field on close shots, subtle lens effects and grain, and an art-directed colour grade

Three things matter most:
- **Supersampling and motion blur.** For the film, render at 2x or more and downsample, so there are no jaggies or shimmer. Use real motion blur by accumulating several sub-frames across a 180-degree shutter for each output frame. These two techniques do most of the work of turning CG into cinema.
- **Camera work.** It must feel shot by a real cinematographer: motivated moves, easing, physically plausible lenses, a little handheld weight where it suits the moment, and nothing clipping through geometry by accident.
- **Scale.** It must read instantly. Use atmospheric perspective, speeds that are right for the size of things, and enough secondary detail that the world feels inhabited and huge.

## Check your own work hard
While you build, render test frames, open the PNGs with your image-viewing tool and critique them brutally, as a VFX supervisor and a director would:
- Is it instantly readable? Does it look real? Are the proportions right?
- Is anything faceted, z-fighting, noisy, aliased, blown out, flat or empty?
- Does the motion have weight?

Fix what you find and render again, many times. Prove the simulation works with test frames across the whole timeline, not just the first second.

Before you finish:
- Pull frames from the final MP4 at 0 s, every 1.5 s after that, and the last frame, and look at every one.
- Check the audio sync against the picture, for example by rendering an ffmpeg `showwavespic` and comparing it with your cue sheet.
- Run ffprobe on the final file.

Take the time you need. Quality is the only thing that counts.

## Final reply
Reply with:
- absolute paths to the HTML and the MP4
- ffprobe stats: resolution, fps, frame count, duration, video and audio codecs, and file size
- the HTML line count
- your total build time
- a 3-5 line description of the film
- the Lumina cue ids you used
