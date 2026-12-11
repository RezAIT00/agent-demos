# BMW

[`prompt.md`](prompt.md) asks a coding agent for a photoreal 3D BMW M4-class coupe, exterior and interior, as one self-contained three.js HTML file, plus a cinematic film. It has to look like a real car photographed in a studio, not a toy built from boxes.

Each generation delivers:

- `bmw.html`: one self-contained three.js page, with `window.renderAt(t)` for deterministic frames.
- `bmw.mp4`: the cinematic, 1080×1080 at 60 fps, exactly 30 seconds, silent.
- `stills/`: 4–6 frames from the film: the hero exterior, a detail macro and the interior.
- `NOTES.md`: the agent's notes on what it built, how it rendered the video, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

None yet.
