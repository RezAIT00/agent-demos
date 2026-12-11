# Rio de Janeiro

[`prompt.md`](prompt.md) asks a coding agent for an ultra-detailed voxel diorama of Rio de Janeiro on a floating sky island at sunset. Christ the Redeemer stands on Corcovado with Sugarloaf rising from the bay across from it, around the cable car, Copacabana's wave-pattern promenade and surf, the Arcos da Lapa with its tram, the Selarón Steps, Maracanã, a samba parade and hang-gliders.

Each generation delivers:

- `rio.html`: one self-contained three.js page. It plays the animation live, and with `?render=1` it exposes `window.renderAt(t)` to render any moment deterministically.
- `rio.mp4`: a seamless loop, 1080×1080 at 30 fps and exactly 12 seconds, silent.
- `stills/`: 3–4 PNG frames from the finished video.
- `NOTES.md`: the agent's notes on what it built, how it rendered the video, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

None yet.
