# China

[`prompt.md`](prompt.md) asks a coding agent for a cinematic voxel diorama of China on a floating island, bringing landscapes and landmarks from across the country into one miniature world. The Great Wall is the hero, with the Forbidden City, the Li River and the Shanghai skyline around it.

Each generation delivers:

- `china.html`: one self-contained three.js page. It plays the animation live, and with `?render=1` it exposes `window.renderAt(t)` to render any moment deterministically.
- `china.mp4`: a seamless loop, 1080×1080 at 30 fps and exactly 12 seconds, silent.
- `stills/`: 3–4 PNG frames from the finished video.
- `NOTES.md`: the agent's notes on what it built, how it rendered the video, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

None yet.
