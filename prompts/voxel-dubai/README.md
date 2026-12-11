# Voxel Dubai

[`prompt.md`](prompt.md) asks a coding agent for a museum-quality voxel diorama of Dubai under strict, spec-heavy rules: an exact palette, voxel and draw-call budgets, `window.__VOXEL__` hooks for hidden tests, interactivity and a day-to-neon-night cycle. The Burj Khalifa is the hero, with Burj Al Arab, Palm Jumeirah, the Museum of the Future, the Dubai Frame, the fountain and the dunes.

Each generation delivers:

- `voxel-dubai.html`: one HTML file that opens by double-click. It is the live interactive page, and with `?render=1` it hides the HUD and exposes `window.renderAt(t)`.
- `voxel-dubai.mp4`: a seamless loop, 1080×1080 at 30 fps and exactly 16 seconds, silent.
- `stills/`: 4 frames from the video: day, golden hour, night and dawn.
- `NOTES.md`: the agent's notes, including the voxel count, draw calls and fps it measured, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

None yet.
