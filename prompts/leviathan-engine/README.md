# Leviathan Engine

[`prompt.md`](prompt.md) asks a coding agent for a 30-second cinematic film made entirely in code. Its subject is a 2 km mechanical whale of brass gears, riveted plates and stained glass, swimming over a sea of volumetric clouds at golden hour.

The whole film is one continuous camera move:
1. It starts on an extreme macro of a single gear tooth.
2. It pulls back through the meshing gear train and out of a porthole to reveal the whole whale.
3. It follows the whale into a lightning storm.
4. The rib-cage plates hinge open on a glowing city, which releases thousands of lanterns.
5. It ends on the whale's mechanical eye focusing on the camera.

The prompt has two hard rules:
- **Real gears.** The gears must mesh at their true tooth ratios.
- **Deterministic time.** The scene must be a pure function of time, so any frame can be rendered exactly.

Each generation delivers:
- `index.html`: the film as one self-contained three.js page. Opened normally it plays live, and pressing `O` switches to a free orbit camera. With `?capture` it exposes `window.__renderFrame(t)` for frame-exact capture.
- `render.mjs`: a Playwright script that steps through every frame on the GPU and pipes each one into ffmpeg.
- `leviathan-engine.mp4`: 1920×1080 at 60 fps, exactly 30.0 s (1,800 frames), with no sound.
- `stills/`: `poster.png`, a still of the eye, and frames at 3, 12, 18 and 24 s.
- `NOTES.md`: the agent's final report.

Before the prompt is sent, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next)](generations/sonnet-5.6-next/) | <img src="generations/sonnet-5.6-next/stills/still_24s.png" width="260" alt="Sonnet 5.6 (next), the hull opening at 24 s"> | Claude Code (T3 Code) | xhigh | 80 min | [video](generations/sonnet-5.6-next/leviathan-engine.mp4) · [html](generations/sonnet-5.6-next/index.html) · [notes](generations/sonnet-5.6-next/NOTES.md) |
| [Opus 5.5 (Claude Code)](generations/opus-5.5-claude-code/) | <img src="generations/opus-5.5-claude-code/stills/still_24s.png" width="260" alt="Opus 5.5 (Claude Code), the hull opening at 24 s"> | Claude Code (T3 Code) | xhigh | 117 min | [video](generations/opus-5.5-claude-code/leviathan-engine.mp4) · [html](generations/opus-5.5-claude-code/index.html) · [notes](generations/opus-5.5-claude-code/NOTES.md) |

Build time is wall-clock time from sending the prompt to the agent's final reply.

**How the runs were set up.** Both agents were subagents of a single orchestrating Claude Opus 5.5 session. That session wrote the prompt and sent it to both agents, but wrote none of the code. Both generations ran at the same time on the same PC, so they shared one NVIDIA GeForce RTX 4070 Ti. Each agent rendered its 1,800 frames in about 4.3 minutes.

**What's in this repo.** The videos here are two-pass re-encodes at about 22 Mbit/s. The agents' own CRF 16 renders are about 120 MB each, which is over GitHub's 100 MB file limit. Each generation's build and render scripts are included, but `node_modules` is not.

**What the agents report.**
- **Sonnet 5.6 (next):** draws every frame at 3840×2160 and downsamples it to 1080p. It also checks gear meshing with a test of 675 gear pairs that finds zero interpenetration.
- **Opus 5.5 (Claude Code):** checked the brightness of all 1,800 frames for unintended jumps. Its `render.mjs` refuses to run on a software renderer.
- **Both:** say that, from a distance, the hull reads as tiles and the whale's body is closer to a torpedo than to a real whale.
