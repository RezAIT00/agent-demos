# Task: a mind-blowing, photoreal 3D Ferrari supercar (exterior AND interior) in one HTML file, plus a cinematic MP4

This is a public showcase that will be posted on X. People will judge it in the first two seconds, so it must look like a real Ferrari photographed in a Maranello studio, not a toy built from boxes. Make it as realistically 3D and as detailed as you possibly can. Do not disappoint.

## Your folder
Work ONLY inside: `{{FOLDER}}` (create it if missing). Don't read, write or delete anything outside it, apart from tool installs and caches. If you need a local HTTP server, use a random high port (e.g. 4xxxx), never 3000/5173/8000/8080.

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, art, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it, even to fetch a web page. Use your own tools.

## Deliverables (all in your folder)
1. `ferrari.html`: ONE self-contained HTML file.
   - The only external dependency allowed is Three.js (core plus `examples/jsm` addons) loaded from an exact pinned version on jsdelivr or unpkg via an import map. Nothing else external: no downloaded 3D models (GLB/OBJ/FBX), no image textures, no HDRI files, no font files. Every mesh, material, texture (paint flake, normal maps, leather grain, Alcantara, carbon-fibre weave, tire tread, brake rotor texture, display UIs, engine details) and the environment lighting must be generated in code inside that file.
   - Opened in a browser it is an interactive showroom: orbit/zoom camera, a button/key to switch Exterior <-> Interior <-> Engine Bay (in Interior the camera moves into the driver's seat and can look around), a few iconic Ferrari paint choices (Rosso Corsa default, Giallo Modena, Nero Daytona, Blu Tour de France, Grigio Silverstone), a "Cinematic" autoplay mode, and lights (DRLs, headlights, taillights, interior ambient & instrument glow) on.
   - It also has a deterministic render mode for video capture, e.g. `ferrari.html?render=1` exposing `window.renderFrame(timeSeconds)` that poses everything for that time and renders exactly one frame, with no dependence on wall-clock time (re-rendering a frame gives the identical image).
2. `ferrari.mp4`: the cinematic film, rendered from that same HTML file.
   - 1080x1080 (square), 60 fps, exactly 30.0 seconds (1800 frames), H.264 High profile, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio.
   - No on-screen text, captions, watermarks or UI in the video. The car is the whole show.
   - Roughly the first ~17 s exterior (including a dramatic close pass over the glass rear engine deck showing the sculpted red intake plenums inside), then one seamless camera move into the cockpit for ~9 s of interior, then a final low-angle exterior hero shot. Slow, confident, cinematic camera work: dolly, crane, orbit, low-angle hero, macro detail passes (headlight, forged wheel and yellow caliper, side aero intake, glass engine bay, rear diffuser & taillights); inside: carbon/leather steering wheel with Manettino dial and shift lights, digital cockpit cluster with central yellow tachometer, carbon-shell bucket seats, bridge gear selector console. Smooth easing, no jerks, no camera clipping through geometry except the deliberate move into the cabin.
3. `stills/`: 4-6 PNG frames from the film (hero exterior, detail macro, engine bay, interior).
4. `NOTES.md`: short: what you built, key techniques, the exact render command, how long it took.

## The car
A modern mid-engine Ferrari berlinetta (296 GTB / F8 Tributo / SF90 Stradale lineage: low sculpted wedge nose, cab-forward teardrop greenhouse, muscular flared rear haunches with deep side aero intakes, flying buttresses flanking a transparent glass engine cover). Real proportions matter more than anything else: about 4.58 m long, 1.96 m wide without mirrors, 1.19 m tall, 2.60 m wheelbase, staggered 20-inch wheels filling the arches with razor-tight gaps. Model it to scale in metres.

Exterior must-haves:
- Body built from smooth, continuous curved surfaces (lofted cross-sections, parametric patches, or subdivided meshes with proper smooth normals), NOT primitives stuck together. Sculpted front fenders rising above a low nose, aero S-duct/hood contour, sharp front carbon splitter and intake vanes, sculpted doors sweeping cleanly into deep side air intakes, muscular rear haunches, flying buttresses, integrated ducktail/active rear wing lip, aggressive carbon-fibre rear diffuser with vertical strakes, twin/quad titanium exhaust tips.
- Slim sculpted LED headlights with signature glowing DRL blades, iconic Ferrari twin/quad recessed LED taillights with glowing red light rings/bars, sculpted aero wing mirrors on slender stalks, flush door handles, crisp panel gaps and shut lines, black window trim, crystal-clear glass showing both the cockpit and the mid-mounted engine bay beneath the rear glass deck.
- Visible mid-engine bay under the transparent rear glass cover: red crinkle-finish twin intake plenums with ribs, carbon-fibre airbox, braided hoses, machined aluminium turbo/plenum accents, structural cross-bracing, subtly lit so it gleams through the glass.
- Iconic 5-spoke forged star wheels (metallic silver/gunmetal), low-profile Michelin-style tires with sidewall detail and tread, huge cross-drilled carbon-ceramic brake discs, bright Giallo Modena (yellow) monobloc brake calipers visible through the spokes.
- Simple stylised yellow shield emblems on the front fenders and nose/steering wheel are fine; don't try to reproduce copyrighted logo artwork pixel-for-pixel.

Interior must-haves:
- Driver-focused Ferrari cockpit: deeply contoured leather & carbon-fibre dashboard with a curved digital instrument binnacle (drawn with CanvasTexture, featuring an iconic large central yellow tachometer/rev counter, gear indicator, telemetry & boost gauges), sculpted flat-bottom carbon/leather steering wheel with top shift-light LEDs, red Manettino drive-mode dial, red engine start/stop button, and large column-mounted carbon-fibre paddle shifters.
- Racing carbon-shell bucket seats with perforated Rosso/Nero leather, contrasting stitching and bolsters, minimalist bridge-style center tunnel with metallic gated-look gear switches, slim passenger display strip, sculpted door cards, turbine air vents, drilled aluminium pedals, Alcantara headliner, seat belts, rear-view mirror. The interior shot must survive close inspection.

## Realism (this is where the "wow" comes from)
- PBR throughout: MeshPhysicalMaterial Rosso Corsa paint with deep clearcoat and subtle metallic/pearl sheen (procedural micro-flake normal map); correct roughness for matte carbon fibre (procedural twill weave), gloss carbon, rubber, anodized titanium, brushed aluminium, perforated leather, Alcantara, crinkle red engine paint; glass with proper Fresnel, subtle tint and transmission.
- Lighting that sells it: a high-quality procedural dark Maranello studio environment (PMREM from a custom scene of large curved softboxes and overhead light strips; long crisp strip reflections gliding over the red bodywork are what make supercars look real), soft/contact shadows and ambient occlusion grounding the car, a dark satin/glossy studio floor with subtle reflections.
- Post-processing: physically based tone mapping (AgX/ACES/Neutral), bloom only on emissive lights (DRLs, taillights, gauges, shift LEDs), SSAO/GTAO, high-quality anti-aliasing (no jaggies on edges in the final video), subtle depth of field on macro shots, gentle vignette and film grain. Grade it like an official Ferrari launch film.
- Render the video frames supersampled (e.g. 2x internal resolution) and downscale for crisp edges.

## Rendering the MP4
- Find what this machine has (OS, GPU, Node, Python, ffmpeg/ffprobe, an installed Chromium browser such as Chrome or Edge). If Playwright/Puppeteer aren't installed, install `playwright-core` or `puppeteer-core` locally in your folder and drive the installed browser.
- Make sure WebGL runs on the real GPU (check that `WEBGL_debug_renderer_info` reports NVIDIA, not SwiftShader), e.g. with flags `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`, or run headed.
- Capture deterministically, frame by frame, through your render mode and pipe the frames into ffmpeg. Do not screen-record in real time.
- Verify with ffprobe: 1080x1080, 60 fps, 1800 frames, 30.00 s.

## Quality bar: check your own work
Look at your renders (open the PNGs with your image-reading tool) again and again while you build, and critique them harshly, as a Ferrari exterior/interior designer and a VFX supervisor would: does the silhouette read unmistakably as a mid-engine Ferrari from 50 m away? Are the proportions low, wide and razor-sharp? Any faceting, z-fighting, holes, black artifacts, aliasing, floating wheels, stretched textures, blown-out highlights or flat lighting? Fix it and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s, end). Take the time you need; quality is the only thing that counts.

## Final reply
When done, reply with the absolute paths to `ferrari.html` and `ferrari.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), and a 3-5 line summary of the film.
