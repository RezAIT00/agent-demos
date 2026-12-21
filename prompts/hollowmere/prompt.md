# Build the most photorealistic voxel sandbox game anyone has seen run on a home PC

You are the lead engineer and art director. The user wants absolute peak quality: a first-person block sandbox (explore, mine, build, craft, survive) whose screenshots get mistaken for photographs. Someone should look at a still and think "that is a real valley that happens to be made of one-metre cubes". It must also be a real game that is fun to play, not a camera demo.

## Time: 2 hours, hard limit
Run `date` as your very first command and write the start time to `TIMELOG.md`. Everything is finished, verified and reported by start + 1h55. Finishing earlier is fine if the quality bar is met. Check the clock at every milestone. When time is short, cut scope (fewer biomes, creatures, recipes) and never cut image quality, frame rate or stability. From start + 0:45 onward there must always be a working playable build on disk. Snapshot it to `builds/<hhmm>/` before each risky change so you can always fall back.

## It is an original game
Work in the block-sandbox genre, but invent everything: name, title screen, art, block set, creatures, items, UI, sounds and music. Do not use the name, logo, textures, characters, creatures, item designs, HUD layout, sounds or music of Minecraft or any other existing game, and do not make near-copies with small changes. General genre mechanics (cubes, mining, placing, crafting, day and night) are fine. The realistic look is your identity, so lean into it.

## Folder and machine
- Work only inside `{{FOLDER}}` (create it; add `-2` if it exists). Package caches aside, change nothing outside it.
- Windows 11, RTX 4070 Ti (12 GB VRAM), i7-13700K, 64 GB RAM, Node 23, ffmpeg, Chrome and Edge. About 80 GB of disk is free; keep downloads under 3 GB.
- The user's main monitor is **5120x1440 at 240 Hz (32:9)**. The game must look right there (field of view, HUD, no stretching) as well as at 2560x1440 and 1920x1080.
- The user is using this PC while you work. Run test browsers headless, never steal focus, and never close or kill anything you did not start (especially T3 Code, claude, or the user's browsers). Kill only PIDs you launched.
- Read `{{GPU_QUEUE}}/SKILL.md` and run every command that opens a WebGL/WebGPU browser or encodes video through its `turn.mjs`. Parallel GPU work has crashed this PC before. Keep test turns short (under about 60 seconds) so nobody waits long, and make one browser launch take many screenshots.
- Do not publish, upload or push anything. When downloading, send no personal details; use a generic User-Agent.

## Your team
This task explicitly authorises you to start **up to 3 subagents in total, all Opus 5.6**. Start each one with T3's `delegate_task` using exactly `target: {"providerInstanceId":"{{PROVIDER}}","model":"claude-opus-5-6","options":{"effort":"xhigh"}}`, `mode:"async"`, `isolation:"shared"`. They must not start agents of their own. They see only the text you give them, so each brief needs: the goal and quality bar, the folder, the originality rule, the machine rules above, the path to `ARCHITECTURE.md`, the exact files they own, the interfaces they must meet, how to test alone, and a wall-clock deadline. No two agents edit the same file. Keep working on your own part while they run.

Suggested split (change it if you see a better one):
- **You:** core renderer, light transport, temporal pipeline, integration, performance, final art direction. This is the hardest part and it decides the result.
- **Agent A, world and materials:** terrain, biomes, caves, streaming and meshing in workers, block registry, PBR texture pipeline, trees, grass, ground clutter.
- **Agent B, sky, water, weather and camera:** atmosphere, clouds, volumetrics, water, rain and snow, exposure, bloom, tone mapping and grading.
- **Agent C, the game:** controller and physics, mining and placing, inventory, crafting, creatures, survival, UI, audio, saves, settings, launcher.

## Technology
Recommended: raw **WebGPU + WGSL** with compute, in plain ES modules, no engine. The world is a voxel grid, which is a gift: keep a GPU voxel volume (a clipmap or brickmap around the player) and trace rays through it with DDA. That gives true ray-traced lighting without hardware RT. Rasterise primary visibility into a G-buffer for sharp detail, then trace for light.

In the first 10 minutes prove that headless Chrome runs WebGPU on the real NVIDIA adapter (log the adapter info; a software adapter is a failure) and saves a correct screenshot. If that cannot be made to work in 15 minutes, switch to WebGL2 and keep the same visual goals. Request the `high-performance` adapter.

Use real measured materials. **CC0 photoscanned assets are allowed and encouraged**: Poly Haven and ambientCG textures (albedo, normal, roughness, AO, displacement) and Poly Haven CC0 plant and rock models. Check that each one is CC0, list every asset with its URL in `CREDITS.md`, and store everything locally so the game runs offline. Put downloads in their own folder, apart from your scripts.

## What makes it read as a photograph
In priority order. Get the top ones truly right before touching the lower ones.

1. **Light transport.** Physically based units and one consistent exposure. Sun with a real angular size, so shadows are sharp at contact and soften with distance. Sky light, multi-bounce diffuse global illumination with visible colour bleeding (green bounce under trees, warm bounce off sandstone), emissive blocks that really light the room, ray-traced reflections on wet and smooth surfaces. Caves are truly dark except for light that got there honestly. No flat ambient term anywhere.
2. **Clean temporal stability.** Blue-noise sampling, motion vectors, reprojection with proper disocclusion handling, a spatiotemporal denoiser (SVGF/ReSTIR style or irradiance caching on voxel faces, your choice), TAA with temporal upscaling. No boiling, ghosting, crawling edges or shimmer in motion. Judge this on frame sequences, not just stills.
3. **Materials with depth.** 1K-2K scanned PBR per block with parallax occlusion or real displacement and self-shadowing. Block edges are slightly worn and rounded, with small gaps and chips, never razor-sharp CG edges. Break up tiling with random rotation, macro variation and stochastic sampling, so a cliff of 500 stone blocks shows no repeat. Blend neighbouring materials: moss creeping onto stone, soil spilling onto rock, damp darkening near water. Correct albedo ranges, GGX with multi-scatter compensation.
4. **Living ground and foliage.** Dense real grass blades and clover on top of grass blocks, wildflowers, ferns, fallen leaves, twigs, pebbles, roots hanging from overhangs. Tree canopies are still block-built, but each leaf block is a volume of real leaf clusters with subsurface translucency when backlit. Trunks have deep bark. Everything moves in layered wind gusts and reacts to the player walking through. Good LODs with no visible popping.
5. **Atmosphere.** Physically based scattering sky with multiple scattering and ozone, aerial perspective, volumetric raymarched clouds that cast moving shadows on the land, valley mist at dawn, sun shafts through canopies and cave mouths, stars, a moon that gives usable night light.
6. **Water.** Spectrum-based waves, traced reflections and refraction, absorption by depth, shoreline foam and wet sand, caustics, a convincing underwater view.
7. **Weather.** Rain that wets surfaces over time (darker albedo, lower roughness, puddles forming on flat blocks, ripples, drips from leaves), then dries. Snow that settles on upward faces. Lightning that lights the clouds.
8. **The camera.** Behave like a real lens and sensor: eye adaptation, bloom from true HDR values, AgX-style tone mapping with gentle highlight roll-off, restrained grading, subtle depth of field only in photo mode. Real photos are usually less saturated and less contrasty than game renders, so avoid orange-and-teal, heavy bloom, heavy vignette and oversharpening.

Scale matters too: include a horizon several kilometres away with distant terrain LOD, so the world never ends in a wall of fog.

## The game
- Seeded, effectively endless terrain. At least 5 biomes that are each beautiful and well composed: for example an old-growth temperate forest with a river, alpine peaks with snow and a lake, red sandstone canyons, a rocky coast, and a birch or autumn valley. Smooth transitions, cliffs, overhangs, waterfalls, large caves with crystals, ore and underground pools. Pick a spawn point with a stunning first view, at a flattering sun angle.
- Tight first-person movement: walk, sprint, crouch, jump, swim, step-up, fly toggle, solid collision. Mining with hardness, progressive cracking, physical debris and dust in the block's own material. Placing blocks updates lighting immediately.
- 35+ blocks including glass, water, ice, lamps, torches, lava, door, chest, workbench and furnace. Hotbar, inventory, crafting with about 25 real recipes, tools in tiers, smelting.
- Creative and survival modes. Health and stamina or hunger, fall damage, respawn. 3 peaceful animals and 2 night threats of your own design, animated believably and shaded as realistically as the world. If one can't be made to look good, ship fewer.
- First-person hands or held tool, lit by the same lighting.
- Layered synthesised or CC0 audio: footsteps and mining by material, wind, birds, insects, water, rain, cave reverb, a quiet original ambient score.
- A restrained, elegant UI that suits a photographic game. Title screen over the live world, pause menu, settings (quality preset, render scale, FOV, view distance, sensitivity, volume), F3-style stats overlay with FPS and GPU timings, saving and loading.
- **Photo mode**: free camera, time of day, weather, focal length, aperture, focus distance, exposure, hidden UI, and progressive accumulation that converges to a reference-quality still, saved as PNG at up to 4x resolution.

## Performance
Locked 60 fps or better at 5120x1440 output on the default preset through temporal upscaling, and 90+ at 2560x1440. No hitch above 25 ms while streaming chunks or mining. Provide Performance, High (default) and Ultra presets. Measure with GPU timestamp queries, and keep a frame budget table in `ARCHITECTURE.md`. Handle device loss and window resizes without crashing.

## Launching
The user does not code. Ship `Play.cmd`: double-click, it starts a tiny local server on a free high port, opens the game in a Chrome or Edge app window, and shuts the server down when the window closes. It needs no install step and no internet. Show a short, honest loading bar, and a clear message if WebGPU is unavailable.

## Schedule
- **0:00-0:12** Check WebGPU, choose the architecture, write `ARCHITECTURE.md` (module map, file owners, voxel and chunk layout, block ID table, G-buffer layout, uniform structs, coordinate and unit conventions, time and weather state, events, test hooks). Create stubs so every module can run alone. Start asset downloads.
- **0:12** Send out all three agents at once.
- **0:45** First integrated playable build. Integrate early and often.
- **0:45-1:30** The look loop, below. This is where the quality comes from, so protect this time.
- **1:30** Feature freeze. Bugs, performance and polish only.
- **1:45** Final verification from a clean start through `Play.cmd`.
- **By 1:55** Final report.

## The look loop
Build a test hook early (`?shot=<name>` with fixed seed, camera, time, weather and warm-up frames) for at least 8 fixed views: forest floor at noon, backlit canopy, dawn valley with mist, canyon at golden hour, lake reflection, cave lit by a single torch, rainstorm, moonlit night, extreme close-up of a single block. Then repeat:
1. Render all views and **open the PNGs with your image-reading tool**. Do not judge from code.
2. For each, answer honestly: what is the first thing that gives this away as CG? Compare with how a real photo of that scene looks: contrast, shadow colour, haze, saturation, texture scale, edge softness.
3. Fix the worst giveaway across all views, then go again. Do at least 6 rounds.

Also render short 30-frame moving sequences and check for ghosting, noise, popping and shimmer. Common failures to hunt: plastic speculars, uniform grass colour, visible tiling, grey washed-out fog, over-bright shadows, blue-tinted everything, light leaking into caves, floating vegetation, chunk seams, black speckles, acne, detached shadows.

## Really play it
Drive the real game through automated input: spawn, walk, sprint, swim, mine, place, craft a tool, smelt, open a chest, fight at night, die and respawn, save, reload, change every setting, resize the window, then fly across the world for 5 minutes while watching memory and frame times. Fix what breaks. The console must be free of errors and WebGPU validation warnings.

## Deliver
In the folder: the game, `Play.cmd`, `README.md` (controls and settings in plain words), `CREDITS.md`, `ARCHITECTURE.md`, `TIMELOG.md`, and `shots/` with 10 final captures from the real game: 8 at 3840x2160 and 2 at 5120x1440 with the HUD on. No retouching. Only if everything above passes before 1:35, also make a 20-second 1080p60 clip, `trailer.mp4`.

## Final report
Reply with: the game's name, the absolute path to `Play.cmd`, absolute paths of all shots, the controls, measured FPS per preset and resolution, total time taken, which subagents did what, and an honest list of anything unfinished, untested or weaker than you wanted. Report only what you measured or saw yourself.

Do your best work. When something is merely good, find out why it isn't a photograph yet and fix that.
