# San Francisco 1936

[`prompt.md`](prompt.md) asks a coding agent for a floating voxel diorama of San Francisco in 1936 with the Golden Gate Bridge under construction: finished orange towers, cable catwalks with spinning wheels, a deck growing out from both towers with a gap at mid-span, the safety net and rivet gangs tossing glowing rivets, with Pacific fog pouring through the Gate, cable cars and Alcatraz.

Each generation delivers:

- `san-francisco.html`: one self-contained three.js page. It plays the animation live, and with `?render=1` it exposes `window.renderAt(t)` to render any moment deterministically.
- `san-francisco.mp4`: 1280×720 at 30 fps, exactly 14 seconds, silent.
- `stills/`: 3–4 PNG frames from the finished video.
- `NOTES.md`: the agent's notes on what it built, how it rendered the video, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

None yet.
