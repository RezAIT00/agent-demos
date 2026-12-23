# Brief: agent 1, World, core, assembly and final render

You are one of six Claude Opus 5.6 agents building a photorealistic Blender film. I'm the orchestrator: I wrote the contract, I review your renders, I answer your reports. This is a long showcase production, so take the rounds it needs.

Project folder: `{{FOLDER}}`. Work there, not in your start folder.
Read first, in this order: `CONTRACT.md`, `RULES.md`, `PROMPT.md`, then `lib/wscommon.py`, `lib/wedge.py`, `tools/ws.py`, `tools/shoot.py`, and look at the stills in `reference/`.
Blender 5.2.0: `{{BLENDER}}` (only through `tools/ws.py`). ffmpeg: `{{FFMPEG}}`. System Python 3.11 is on PATH.
Don't start sub agents. The user asked for exactly six.

## You build

1. **Cloud sea** (first, others need `world/env.blend`). An endless sea of cumulus 700-1000 m below the disc running to the horizon, lit gold on top with blue shadowed valleys and real depth, some towers rising near the disc, slow drift over 1800 frames that loops. It must look like the view from a plane window at sunset. Real volumetrics near the disc if they fit the budget, otherwise a hybrid (volume shell or scattering mesh near, displaced mesh far). Test several approaches at small size, measure noise and seconds, choose with evidence. Thin cloud wisps drift through the gaps.
2. **Sky, sun and haze.** A real golden-hour sky with some high cirrus. Aerial perspective that scales with distance and warms towards the sun: depth-based in post is fine and cheap. Distances must say "kilometres".
3. **Molten core.** A sphere about 90 m across in the central opening, normally around z = -230: white-hot cracks, dark cooling crust, slow convection, prominences and embers, heat glow on the inner faces. In the fold it rises and grows into the sun of the hollow world, so it has to hold up when it fills the frame and light eight countries from inside.
4. **Undersides** (`WS_UNDERSIDE`): torn dark rock with hanging roots, ledges and dripping water, faint mantle glow towards the core. Rim waterfalls that break into mist: publish a reusable fall in `shared/water.py`.
5. **`shared/water.py`** early: sea, river, still pool, aquarium section (clear at the top, blue-green with depth, light shafts), foam, wake.
6. **`world/assemble.py`.** Links whatever country .blends exist (textured stand-ins for missing ones), places them with `wedge_matrix`, and drives everything from `flight/flight.json`, which agent 6 writes: one entry per frame 1-1800 with `gap`, `fold` (degrees), `lift`, `core_pos`, `core_scale`, `sun_az`, `sun_el`, `sun`, `sky`, `exposure`, `haze` and `cam` = [x, y, z, qw, qx, qy, qz, lens]. Agree the details with agent 6 through the status files. It switches `<cc>_NEAR` on only while it can matter, never with a visible pop.
7. **The slice** at about 1.0 s: eight thin lines of white-hot light race from the core to the rim, dust and rock crumbs fall from the fresh edges as the wedges part, and again when they slam shut at the end. Real rigid-body debris.
8. **Performance.** The full scene must fit 24 GB VRAM and render 1080p in **12 s a frame or less** on average: 1800 frames is a 6 hour render. Benchmark sync time, samples, OIDN against OptiX denoising for flicker, light tree, persistent data, camera-only against full motion blur (we want motion blur, fast FPV flight needs it). Tell me early if a country breaks the budget.
9. **`world/render.py`.** Resumable, chunked, renders half-float DWAA EXR (beauty plus what the grade needs) to `renders/frames/`, then a grade script: AgX look, haze, restrained bloom, subtle grain, slight lens character. H.264 High, yuv420p, crf 16, faststart. We have about 65 GB of free disk for the whole project.

## Checkpoints

- **CP1:** `env.blend`, water library, core, underside, and `assemble.py` working with stand-ins. Stills: whole disc (frame 1 composition), wedges apart, down a gap to the core, inside the fold at 90 degrees. Plus benchmark numbers.
- **CP2:** the full assembled world with the real countries and agent 6's flight, 12+ stills across the film at full quality, a 480p preview of all 1800 frames, and the measured time per frame. After my "go" you run the final render.
