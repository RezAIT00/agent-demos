# Dubai

[`prompt.md`](prompt.md) asks a coding agent for an ultra-detailed voxel diorama of Dubai on a floating sky island: the Burj Khalifa, Burj Al Arab, the Museum of the Future, the Dubai Frame, Palm Jumeirah, the Dubai Fountain, desert dunes with a camel caravan, the creek with abras and dhows, and a looping metro.

Each generation delivers:

- `dubai.html`: one self-contained three.js page. It plays the animation live, and with `?render=1` it exposes `window.renderAt(t)` to render any moment deterministically.
- `dubai.mp4`: a seamless loop, 1080×1080 at 30 fps and exactly 12 seconds, silent.
- `stills/`: 3–4 PNG frames from the finished video.
- `NOTES.md`: the agent's notes on what it built, how it rendered the video, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

None yet.
