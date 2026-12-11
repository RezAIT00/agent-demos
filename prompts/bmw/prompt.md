# Task: a mind-blowing, photoreal 3D BMW (exterior AND interior) in one HTML file, plus a cinematic MP4

This is a public showcase that will be posted on X. People will judge it in the first two seconds, so it must look like a real car photographed in a studio, not a toy built from boxes. Make it as realistically 3D and as detailed as you possibly can. Do not disappoint.

## Your folder
Work ONLY inside: `{{FOLDER}}` (create it if missing). Don't read, write or delete anything outside it, apart from tool installs and caches. If you need a local HTTP server, use a random high port (e.g. 4xxxx), never 3000/5173/8000/8080.

## Deliverables (all in your folder)
1. `bmw.html`: ONE self-contained HTML file.
   - The only external dependency allowed is Three.js (core plus `examples/jsm` addons) loaded from an exact pinned version on jsdelivr or unpkg via an import map. Nothing else external: no downloaded 3D models (GLB/OBJ/FBX), no image textures, no HDRI files, no font files. Every mesh, material, texture (paint flake, normal maps, leather grain, carbon weave, tire tread, display UIs) and the environment lighting must be generated in code inside that file.
   - Opened in a browser it is an interactive showroom: orbit/zoom camera, a button/key to switch Exterior <-> Interior (camera moves into the driver's seat and can look around), a few paint colour choices, a "Cinematic" autoplay mode, lights (DRLs, headlights, taillights) on.
   - It also has a deterministic render mode for video capture, e.g. `bmw.html?render=1` exposing `window.renderFrame(timeSeconds)` that poses everything for that time and renders exactly one frame, with no dependence on wall-clock time (re-rendering a frame gives the identical image).
2. `bmw.mp4`: the cinematic film, rendered from that same HTML file.
   - 1080x1080 (square), 60 fps, exactly 30.0 seconds (1800 frames), H.264 High profile, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio.
   - No on-screen text, captions, watermarks or UI in the video. The car is the whole show.
   - Roughly the first ~17 s exterior, then one seamless camera move into the cabin for ~10 s of interior, then a final exterior hero shot. Slow, confident, cinematic camera work: dolly, crane, orbit, low-angle hero, macro detail passes (headlight, wheel and brake caliper, grille, mirror, taillight); inside: steering wheel, curved display, seats, centre console, ambient lighting. Smooth easing, no jerks, no camera clipping through geometry except the deliberate move into the cabin.
3. `stills/`: 4-6 PNG frames from the film (hero exterior, a detail macro, the interior).
4. `NOTES.md`: short: what you built, key techniques, the exact render command, how long it took.

## The car
A modern BMW performance coupe (M4-class two-door: long hood, short front overhang, cab-rearward stance, wide flared fenders). Real proportions matter more than anything else: about 4.79 m long, 1.89 m wide without mirrors, 1.39 m tall, 2.86 m wheelbase, 19-20 inch wheels filling the arches with tight gaps. Model it to scale in metres.

Exterior must-haves:
- Body built from smooth, continuous curved surfaces (lofted cross-sections, parametric patches, or subdivided meshes with proper smooth normals), NOT primitives stuck together. Shoulder and character lines, Hofmeister kink on the rear side window, sculpted hood with power domes, front splitter, side skirts, rear diffuser, quad exhaust tips, ducktail spoiler.
- Large vertical kidney grille with depth and slats/mesh, slim LED headlights with glowing DRL light guides, L-shaped 3D taillights, side mirrors, flush door handles, panel gaps and shut lines, black window trim, glass that shows the interior through it along with reflections.
- Multi-spoke forged-look wheels, tires with sidewall detail and tread, large drilled/ventilated brake discs, coloured calipers visible through the spokes.
- A simple stylised roundel-style badge on the hood and boot is fine; don't try to reproduce official logo artwork exactly.

Interior must-haves:
- Dashboard with a curved widescreen display (instrument cluster plus infotainment drawn with CanvasTexture, real-looking UI: gauges, speed, a map), thick-rimmed sport steering wheel with spokes, buttons and paddles, sport bucket seats with quilted/perforated leather and contrast stitching, centre console with gear selector and rotary controller, door cards, air vents, pedals, headliner, ambient light strips, seat belts, rear-view mirror. The interior shot must survive close inspection.

## Realism (this is where the "wow" comes from)
- PBR throughout: MeshPhysicalMaterial car paint with clearcoat and metallic flake (procedural flake normal map); correct roughness for rubber, plastic, leather, aluminium, chrome, carbon fibre (procedural weave); glass with proper Fresnel, tint and transmission.
- Lighting that sells it: a high-quality procedural studio environment (PMREM from a custom scene of large softboxes and strip lights; long strip reflections gliding over the paint are what make cars look real), soft/contact shadows and ambient occlusion grounding the car, a glossy studio floor with subtle reflections.
- Post-processing: physically based tone mapping (AgX/ACES/Neutral), bloom only on emissive lights, SSAO/GTAO, high-quality anti-aliasing (no jaggies on edges in the final video), subtle depth of field on macro shots, gentle vignette and grain. Grade it like a premium car commercial.
- Render the video frames supersampled (e.g. 2x internal resolution) and downscale for crisp edges.

## Rendering the MP4
- Find what this machine has (OS, GPU, Node, Python, ffmpeg/ffprobe, an installed Chromium browser such as Chrome or Edge). If Playwright/Puppeteer aren't installed, install `playwright-core` or `puppeteer-core` locally in your folder and drive the installed browser.
- Make sure WebGL runs on the real GPU (check that `WEBGL_debug_renderer_info` reports NVIDIA, not SwiftShader), e.g. with flags `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`, or run headed.
- Capture deterministically, frame by frame, through your render mode and pipe the frames into ffmpeg. Do not screen-record in real time.
- Verify with ffprobe: 1080x1080, 60 fps, 1800 frames, 30.00 s.

## Quality bar: check your own work
Look at your renders (open the PNGs with your image-reading tool) again and again while you build, and critique them harshly, as a car designer and a VFX supervisor would: does the silhouette read as a BMW from 50 m away? Are the proportions right? Any faceting, z-fighting, holes, black artifacts, aliasing, floating wheels, stretched textures, blown-out highlights or flat lighting? Fix it and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s, end). Take the time you need; quality is the only thing that counts.

## Final reply
When done, reply with the absolute paths to `bmw.html` and `bmw.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), and a 3-5 line summary of the film.
