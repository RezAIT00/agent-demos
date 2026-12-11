# Rome AD 79

[`prompt.md`](prompt.md) asks a coding agent for a floating voxel diorama of Rome in AD 79 with the Colosseum under construction: see-through travertine arches, treadwheel cranes and masons, the quarry yard and an aqueduct, the Forum, the Tiber and a marching legion, all moving from the first frame.

Each generation delivers:

- `rome.html`: one self-contained three.js page. It plays the animation live, and with `?render=1` it exposes `window.renderAt(t)` to render any moment deterministically.
- `rome.mp4`: 1280×720 at 30 fps, exactly 14 seconds, silent.
- `stills/`: 3–4 PNG frames from the finished video.
- `NOTES.md`: the agent's notes on what it built, how it rendered the video, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

None yet.
