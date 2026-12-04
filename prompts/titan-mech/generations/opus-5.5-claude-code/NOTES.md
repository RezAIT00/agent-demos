# Titan Mech Walk: build notes

A 15-second pure-code 3D film plus an interactive sandbox.
- The film: an original 50 m digitigrade walker is assembled in a floodlit dry dock, steps out onto a basalt plain at copper dusk, walks a slope, is seen from its own cockpit, and stops on a ridge against the sun while its stacks blast steam.
- The page `titan-mech.html` is one self-contained file with 3837 lines and 285 KB of hand-written JavaScript and GLSL on raw WebGL2.
- It uses no libraries, assets, fonts, images, data URIs or network requests. Every pixel, mesh, texture and motion comes from code in this run.

## Deliverables

| Path | What |
|---|---|
| `titan-mech.html` | Interactive by default. `?render=1` gives the deterministic film mode with `window.renderFrame(t)`. |
| `titan-mech.mp4` | 1920x1080, 60 fps CFR, 900 frames, 15.000 s. H.264 High yuv420p CRF 16 `+faststart`. AAC-LC 48 kHz stereo 256 kb/s. |
| `stills/` | 7 PNGs (1920x1080) rendered by the film renderer at 8 sub-frames. |
| `audio/` | `renders/` (30 Lumina WAVs), `design/` (18 Lumina design JSONs), `titan-mix.wav` (final master), `titan-premix.wav`, `cue-sheet.md`, `cue-list.json`, `filtergraph.txt`. |
| `capture/` | `browser.mjs`, `film.mjs`, `stills.mjs`, `audio-delays.mjs`, `build-mix.mjs`, `mux.sh`, `sync-check.mjs`, `write-cue-sheet.mjs`, the logs, `events.json`, `audio-delays.json`, and `checks/` (frame pulls, contact sheet, sync check, ffprobe). |
| `src/` + `build.mjs` | The source modules. `node build.mjs` concatenates them into `titan-mech.html` and fails loudly on `import(`, `fetch`, XHR, `Math.random`, `Date.now`, `data:` or `http(s)://`. |

## Systems

**Math and noise** (`01_math.js`)
- Hand-written vec3, quaternion and mat4 code.
- A seeded RNG (no `Math.random` anywhere).
- CPU value, gradient and Voronoi noise that is bit-compatible with the GLSL versions, so CPU slab geometry and GPU crack shading line up.
- Spring-damper helpers.

**Mech** (`06_mech.js`, `03_geom.js`): an original design (not based on any existing franchise).
- 917 procedural parts on 179 rigid-skinned bones: 289 bevelled plated boxes, 528 cylinders, frustums and bolts, 62 chamfered prisms, and 34 decal panels with a made-up glyph alphabet.
- 18 hydraulic pistons solved between bones every frame.
- 8 verlet cables, 4 spring antennas, 8 rattling armour plates.
- Louvred vents, hatches, handrails and ladders at human scale to sell the size.
- 20 practical lights: running lights, visor, floods and the cockpit.
- 34k triangles in total.
- The cockpit interior has lined panels and ribs, a glass canopy (forward pass), and live instruments: `11_cockpit.js` draws them every frame into a canvas atlas used as an emissive texture. They show the gait trace, load bars, reactor, gyro horizon, slope, impact warnings and a 7-segment readout.

**Dock** (`07_dock.js`)
- A sodium-lit concrete-and-steel hall: gantry cranes with hooks and cables, scaffolds, catwalks, deck clamps and arm carts.
- Pocket doors 27 m wide.
- Hazard striping, wall steam vents, and a wet floor shown with SSR.

**Terrain** (`05_terrain.js`)
- A fractured basalt heightfield: Voronoi slabs plus ash dunes.
- Sculpted features for the tracking slope, the hero ridge and a knoll.
- Volcanoes on the horizon.
- Foot-shaped crater SDFs, identical on CPU and GPU. They deform the ground height and normals: footprints, rims and cracks.
- Three instanced rock sets (2.5k + 2.6k + 42k instances).

**Simulation** (`08_sim.js`): deterministic, fixed step 1/240 s.
- *Assembly choreography:*
  - floor clamps, deck clamps, feet and legs coupling;
  - hip actuators pressurise;
  - torso lowered by crane, then waist-ring bolting;
  - arm locks, head lock;
  - visor, running lights, floods, stack vent;
  - welders with spark emitters.
- *Locomotion:* a footstep planner predicts the stance at touchdown. It then ray-scores a 5x5 grid of candidate footholds by slope, roughness under the pad, reach and height change.
- *Legs:* digitigrade 3-segment IK (hip, knee, hock, toe) with leg-extension-aware hock distance. The pad pitches and rolls to the ground normal.
- *Body:* the pelvis rides over the stance foot with counter-rotation and sway overshoot.
- *Secondary motion:* plates, antennas and cables.
- *Footfalls:*
  - each footfall writes a crater, a dust volume and a shock event;
  - it spawns rigid-body debris (gravity, drag, spin, ground bounce);
  - it emits particles: rock spray, gravel, dust, steam.
- *Event log:* every event goes into a log, which also drives the audio.

**Renderer** (`10_renderer.js`, `09*_glsl_*.js`): deferred WebGL2.
- G-buffer MRT and GGX PBR, with split-sum IBL from sky and dock environment cubes baked at start-up.
- Sun shadows: 2 cascades with PCSS soft shadows. Up to 40 packed point and spot lights.
- SSAO and SSR (wet dock floor).
- Volumetrics:
  - half-res 56-step fog with a Henyey-Greenstein phase;
  - dock haze, and floodlight shafts through the dust;
  - footfall dust volumes;
  - an analytic far-field aerial perspective, with a clamped exact integral that is NaN-safe.
- Analytic GPU particles, 8 types: sparks, steam, dust, gravel, rock chips and others.
- Heat haze over the vents. Canopy glass.
- Post: Karis bloom, thin-lens DOF (physical CoC from focal length, f-stop and focus distance), ACES with lift/gain grade, grain, vignette and CA.
- Sky: a dusk copper sun under a storm ceiling, shared by env baking, background and fog.

**Film mode** (`12_film.js`, `13_main.js`)
- 5 directed shots:
  - A (0–5 s): one continuous rising crane move over the assembly;
  - B (5–8 s): a low ground camera 1.25 m up, with a foot landing ~10 m from the lens;
  - C (8–11 s): a 78 m side track, IK on the slope;
  - D (11–13 s): the cockpit;
  - E (13–15 s): a 200 m wide hero shot with a 35 mm push-in.
- *Time remap:* world time jumps forward across the cuts and is hidden by them. `worldTime(t)` and its inverse `filmTimeOf(W)` handle this.
- *Pre-run:* the whole film is pre-simulated once to find camera positions: the near footfall for shot B and the final ridge position for shot E.
- *Camera shake:* each impact's shake arrives after `distance / 340 s`, and its amplitude falls with distance.
- *Per-shot look:* exposure, fog, bloom, dust and flood intensity.
- *Each output frame:*
  - 8 sub-frames over a 180° shutter, for motion blur;
  - Halton jitter, rendered at 3840x2160 internally, for 2x2 SSAA;
  - the result is accumulated, then resolved through post.
- *Determinism:* `renderFrame(t)` is deterministic. It uses a seeded RNG and a fixed timestep, re-simulates from scratch if time goes backwards, and has no wall-clock dependence.

**Interactive mode** (the default without `?render=1`)
- WASD walks the mech; A/D turn it, and the gait adapts to the slope.
- Shift runs, with heavier impacts, bigger craters and more shake.
- C toggles the orbit chase camera and the cockpit with pointer-lock mouse-look.
- Click sets a walk target on the terrain.
- Drag and wheel orbit and zoom.
- R restarts the assembly.
- G toggles the debug overlay: IK targets, the foot-placement rays coloured by score, the centre of mass, and the support polygon.
- H hides or shows the help panel.

## Sound

Every sound comes from Lumina SFX renders. There is no music, no voice, and no synthesis. 71 cues are placed from 30 renders: 18 layered designs and 12 single-cue remixes.

Cue times come from the film's own event log, plus the camera distance probed at each event (`capture/audio-delays.mjs`). Each world sound arrives `d/340` s late, matching the delayed shake:
- +0.03 s for the near footfall;
- +0.21–0.25 s for the side-track footfalls;
- +0.60 s for the ridge footfall, 203 m away.

The cockpit section muffles the exterior through the hull. The master is −16.0 LUFS integrated, −1.6 dBTP true peak, exactly 15.000 s. The full list, ids and commands are in `audio/cue-sheet.md`.

## Exact commands

Run from `<this folder>` unless noted.

```sh
# 1. build the single HTML file
node build.mjs

# 2. film capture: Edge (headless=new, ANGLE D3D11, own --user-data-dir under tmp/) via local puppeteer-core.
#    Asserts WEBGL_debug_renderer_info = NVIDIA (RTX 5090, not SwiftShader). For i = 0..899:
#    renderFrame(i/60) -> grabFrame() raw RGB -> ffmpeg stdin. Also writes capture/events.json.
node capture/film.mjs 8 0 899
#   ffmpeg (as spawned by film.mjs):
#   ffmpeg -y -f rawvideo -pix_fmt rgb24 -s 1920x1080 -r 60 -i - -vf vflip -c:v libx264 -profile:v high -pix_fmt yuv420p
#          -preset slow -crf 16 -g 60 -r 60 -fps_mode cfr -movflags +faststart capture/titan-video.mp4

# 3. camera distance / arrival delay / pan for every audible event
node capture/audio-delays.mjs

# 4. Lumina renders (run from <lumina-sfx>); every command is listed in audio/cue-sheet.md, e.g.
node scripts/remix.mjs --spec <this folder>\audio\design\foot-near.json --format wav --dest <this folder>\audio\renders

# 5. mix + master (ffmpeg adelay/pan/volume/amix -> -16 LUFS, 4x-oversampled limiter, 15.000 s)
node capture/build-mix.mjs
node capture/write-cue-sheet.mjs

# 6. mux (capture/mux.sh)
ffmpeg -y -i capture/titan-video.mp4 -i audio/titan-mix.wav -map 0:v:0 -map 1:a:0 -c:v copy \
       -c:a aac -profile:a aac_low -b:a 256k -ar 48000 -ac 2 -t 15 -movflags +faststart titan-mech.mp4

# 7. checks
node capture/sync-check.mjs                       # capture/checks/sync-check.png
SUB=8 node capture/stills.mjs stills <t...>       # stills (renamed afterwards)
```

The film capture took 271 s for 900 frames: about 0.25–0.30 s per frame at 8 sub-frames and 3840x2160 internal resolution, plus about 2 s of start-up.

## Verification (final file)

- **ffprobe:** h264 High, 1920x1080, yuv420p, 60/1 fps (r and avg), 900 frames (counted), 15.000000 s. AAC LC, 48000 Hz, stereo, ~258 kb/s, 15.000000 s. File size 37,446,878 bytes; `moov` precedes `mdat`. Details in `capture/checks/ffprobe.txt`.
- **Loudness:** measured on the muxed AAC with ebur128: I = −16.0 LUFS, true peak −1.7 dBTP, LRA 4.9 LU.
- **Frame pulls:** frames at 0 s, every 1.5 s, and the last frame (899, t = 14.983) are in `capture/checks/`, with `contact-sheet.png`.
- **Sync check:** `capture/checks/sync-check.png`. Every footfall and clamp tick sits on the leading edge of its transient.
- **GPU:** ANGLE (NVIDIA GeForce RTX 5090, Direct3D11), confirmed before capture (`capture/render-info.json`).

## Build time

- Start: 20:02:01 CST, Dec 2 2026. Finish: see below.
- The machine bluescreened and rebooted repeatedly from GPU overload while many agents rendered at once. Work was paused from about 21:56 to 02:00. All renders were then rerun one GPU job at a time.

- Finish: 02:37 CST, Dec 3 2026.
- **Total wall-clock build time: 6 h 35 min.** That includes the ~4 h 04 min reboot pause, which was outside my control.
- **Active build time: about 2 h 31 min.**
