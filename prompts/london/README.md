# London

[`prompt.md`](prompt.md) asks a coding agent for an ultra-detailed voxel diorama of London on a floating sky island. The hero is Tower Bridge: once per loop its bascules lift to let a tall ship through. Around it are Big Ben and Parliament, the London Eye, St Paul's, the Shard, the Tower of London and the Changing of the Guard, with wet after-rain reflections.

Each generation delivers:

- `london.html`: one self-contained three.js page. It plays the animation live, and with `?render=1` it exposes `window.renderAt(t)` to render any moment deterministically.
- `london.mp4`: a seamless loop, 1080×1080 at 30 fps and exactly 12 seconds, silent.
- `stills/`: 3–4 PNG frames from the finished video.
- `NOTES.md`: the agent's notes on what it built, how it rendered the video, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

None yet.
