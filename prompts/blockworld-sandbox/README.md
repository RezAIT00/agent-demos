# Blockworld Sandbox

[`prompt.md`](prompt.md) asks a coding agent for a complete, playable first-person voxel sandbox game (explore, mine, build, craft, survive the night) in one three.js HTML file, with biomes, caves, creatures and a day-night cycle, and HDR graphics good enough that people ask whether it really runs in a browser. It must be a real game, not a tech demo with a camera.

Each generation delivers:

- `blockworld.html`: the game. With `?demo=1` it runs a scripted cinematic flythrough of a fixed seed and exposes `window.renderAt(t)`.
- `blockworld.mp4`: the cinematic, 1920×1080 at 60 fps, exactly 30 seconds, silent.
- `stills/`: 4–6 frames from the film and 2 gameplay screenshots with the HUD.
- `NOTES.md`: the agent's notes on what it built, how it rendered the video, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

None yet.
