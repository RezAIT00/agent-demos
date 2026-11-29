New task: build the 3D film described below. Use whatever tools you need (files, shell, npm, ffmpeg). Your output folder is {{FOLDER}} (create it).

# LEVIATHAN ENGINE — 3D showcase brief

Build a cinematic, real-time 3D film in code: a city-sized mechanical whale swimming through the sky at golden hour, above an endless sea of clouds. Make it the most detailed, jaw-dropping thing you can make in a browser. The quality bar is a AAA game cinematic or a film VFX shot, not a tech demo.

## Hard rules

- **Everything is code.** Use no downloaded models, textures, HDRIs, images, fonts-as-images or audio files. Generate every mesh, material, texture, environment map and effect procedurally, with geometry code, canvas, GLSL or noise functions.
- **One self-contained `index.html`**, using three.js loaded through an import map at an exact pinned version (for example `three@0.160.0` from cdn.jsdelivr.net or unpkg.com), along with its `examples/jsm` addons. You may write any other code you need inline.
- **Deterministic time.** The entire scene must be a pure function of time `t` in seconds. Seed every random value with a PRNG. Never use `Math.random()`, `performance.now()` or `Date` in the animation. Expose `window.__renderFrame(t)` that draws exactly the frame at time `t` and returns a promise that resolves once it is on the canvas.
- **Two modes.** Opening `index.html` normally plays the 30 s film in real time on a loop, and pressing `O` toggles a free orbit camera. Opening `index.html?capture` gives a fixed 1920x1080 canvas, no UI, and no autoplay, so it is driven only by `__renderFrame`.

## The subject

The **Leviathan** is a whale roughly 2 km long, made from thousands of interlocking brass, copper and blackened-steel parts: gears, pistons, riveted hull plates, ribs, pipework, and stained-glass portholes that glow from inside.

- Its body is a segmented spine that undulates in a smooth travelling sine wave, so it swims rather than slides. Articulated plate fins and tail flukes follow the motion with secondary lag.
- Gears must mesh for real. Build each one from a proper tooth profile (`THREE.Shape` plus `ExtrudeGeometry` with bevels), and set its angular speed from the tooth-count ratio of its neighbours, so meshing teeth never pass through each other. Use `InstancedMesh` so you can afford thousands of them.
- Materials use `MeshPhysicalMaterial` or custom shaders. Brass and copper get procedural roughness variation, verdigris and patina pooled in crevices, scratches, rivet rows, edge wear and a faint oil sheen. Stained glass uses transmission and coloured emissive light.
- **The world:**
  - A physically based sky with a low sun.
  - A volumetric cloud sea below the whale: raymarched fBm noise with silver linings, forward scattering toward the sun, and soft self-shadowing. It must look volumetric, never like flat planes.
  - A towering storm wall on one side of the frame.
  - The whale's shadow cast across the clouds.
- **The life:**
  - Roughly 2,000 small brass birds flocking with boids around the whale.
  - Dust motes drifting in light shafts.
  - Rain streaks near the storm.
  - Roughly 5,000 lantern drones in the finale.

## Shot list (30.0 s, one continuous camera move, no cuts until the title)

| Time | Shot |
|---|---|
| 0–4 s | **Extreme macro.** Fade from black onto a single brass gear tooth filling the frame, with engraved micro-pattern, an oil sheen, and dust motes glittering in a shaft of light. Very shallow depth of field, with a rack focus onto the next gear meshing in. |
| 4–9 s | **The pull-back.** The camera accelerates backward through the gear train, past hundreds of meshing gears, pumping pistons and a ticking escapement, then out through a glowing porthole in the hull skin. |
| 9–15 s | **The reveal.** The camera keeps flying back until the whole Leviathan is in frame, swimming over the cloud sea at golden hour. God rays stream between its ribs, its shadow sweeps the clouds, and the bird flock wheels past the lens. The scale should feel huge. |
| 15–21 s | **The storm.** The whale swims toward the storm wall. Procedural branching lightning (recursive midpoint-displacement bolts) strikes its dorsal antenna. Electric-blue arcs crawl along the hull, panel seams light up like veins, each flash lights the clouds from inside, and rain streaks across the lens. |
| 21–26 s | **The unfolding.** The rib-cage hull plates hinge open in a staggered wave, each plate rotating on its own hinge. Inside is a miniature glowing city with thousands of warm windows and spires, and at its centre a spinning brass orrery heart. About 5,000 lantern drones rise out of the opening in warm, blooming light. |
| 26–30 s | **The eye.** The camera arcs around to the whale's face. Its giant eye is built from concentric rotating brass rings and a mechanical aperture iris. The iris dilates, then focuses directly on the camera, with a lens flare off the glass. Then a hard cut to black and a minimal title, `LEVIATHAN ENGINE`, set in clean type rendered in code. |

## Image and post-processing

- ACES Filmic tone mapping in sRGB output.
- An `EffectComposer` chain with:
  - Unreal Bloom on the emissives and lightning.
  - Physically motivated depth of field, strongest in the macro shots.
  - Volumetric light shafts or god rays.
  - Subtle film grain, vignette and very light chromatic aberration.
  - SMAA or FXAA.
- The camera follows a smooth spline (Catmull-Rom with eased timing and gentle handheld noise), with no jitter or popping. Detail must hold up at every scale, from the macro tooth to the 2 km whale. Use level of detail or instancing so no shot looks low-poly.

## The video

Write `render.mjs`, which uses Playwright to open `index.html?capture`, steps `__renderFrame(i / 60)` for every frame, and pipes each frame into ffmpeg.

- **Environment:**
  - Node is on the PATH.
  - Install `playwright` locally in your folder. A Chromium headless shell is already cached in `%LOCALAPPDATA%\ms-playwright`.
  - ffmpeg is on the PATH, with `libx264` and `h264_nvenc`.
  - The machine has an NVIDIA RTX 4070 Ti. Launch Chromium with GPU flags such as `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`, then log the WebGL renderer string and confirm it is the NVIDIA GPU, not SwiftShader.
- **Output:** `leviathan-engine.mp4`, 1920x1080, 60 fps, exactly 30.0 s (1,800 frames), H.264 High, `yuv420p`, about CRF 16, `-movflags +faststart`, no audio. This spec is ready for posting on X.
- **Stills:** also save `poster.png` (the eye hero shot) and stills at 3 s, 12 s, 18 s and 24 s.

## Verify before you finish

1. Run `ffprobe` and confirm the resolution, frame rate, frame count, duration and codec.
2. Open the stills with your image-reading tool and look at them critically. Fix black frames, blown-out highlights, flat-looking clouds, z-fighting, gears passing through each other, low-poly silhouettes, empty compositions and camera jitter, then re-render. Iterate until it is genuinely stunning.
3. Report:
   - the absolute paths to `index.html`, `render.mjs`, the MP4 and the stills
   - the `ffprobe` summary and file size
   - the total render time and the GPU string
   - one line on what each shot shows
   - any compromises you made

Work only inside your own output folder, and do not start any other agents.
