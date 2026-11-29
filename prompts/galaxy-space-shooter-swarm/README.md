# Galaxy Space Shooter (Agent Swarm)

[`prompt.md`](prompt.md) asks one coding agent to act as the prompter and orchestrator of a swarm of other Sonnet agents, and to have them build a space shooter in three hours. You pilot a super-detailed, extremely futuristic ship across a galaxy of procedurally generated solar systems. The point is to become more advanced, and the world generation has to be very detailed: planets with different biomes, all procedural, and an unbroken flight from open space down to the ground that is surreal and mind-blowing. The game must be ultra-HDR and efficient, and it ends with an MP4 of the gameplay as a showcase for X.

This prompt differs from the others in three ways:

- It is a **multi-agent** task. The session that receives the prompt is told not to build the game itself but to delegate it.
- It has a **gate**. Before any agent may work, it must answer a short no-tools question; only agents that answer "Anthropic" are used (see [`prompt.md`](prompt.md)).
- It has a **clock**: three hours at most, with a requirement to use the D drive.

Each generation delivers:

- `ascendant.html`: the whole game as one self-contained page, with three.js bundled in, every texture, model, shader and sound generated in code, and no network needed.
- `ascendant.mp4`: a 60-second 1920×1080, 60 fps film captured from the real game. It moves from a ring-station hero shot through a dogfight, warp, a ringed-giant arrival and atmospheric entry to a low flight over coasts and floating islands, a landing and an end card.
- `stills/`: frames from the film plus gameplay screenshots with the HUD.
- `NOTES.md`: the agent's notes on what it built, the controls, the rendering techniques, measured performance, the render command and the known weak spots.
- `WORKFLOW.md` and `workflow/`: how the swarm was run. They hold the gate results, the exact briefs sent to all 12 agents, a steering log, every agent's report, the performance tables and the film location picks.
- `source/`: the code, the shared contract and the test and capture tools.

Nothing in the prompt is a `{{FOLDER}}` placeholder.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next)](generations/sonnet-5.6-next/) | <img src="generations/sonnet-5.6-next/stills/film_28.00s.png" width="260" alt="Sonnet 5.6 (next), the tier-5 ship over Elysia and its moon at 28 s"> | Claude Code (T3 Code) | max | 164 min | [video](generations/sonnet-5.6-next/ascendant.mp4) · [html](generations/sonnet-5.6-next/ascendant.html) · [notes](generations/sonnet-5.6-next/NOTES.md) · [workflow](generations/sonnet-5.6-next/WORKFLOW.md) |

Build time is wall-clock time from sending the prompt to the agent's final reply. The swarm finished the release at about 2 h 39 min, inside the 3-hour limit.

The Sonnet 5.6 (next) generation is **ASCENDANT**: about 6,000 stars, nine planet types with 22 biomes, scattering atmospheres, oceans, volumetric clouds, auroras, orbital stations, floating sky islands, five procedural ship tiers, combat, scanning and mining, upgrades, a galaxy map and warp. The orchestrator ran 12 Sonnet agents in parallel, each owning one slice of the code, and checked the work by reading screenshots and film contact sheets. The agents' own [`NOTES.md`](generations/sonnet-5.6-next/NOTES.md) lists the controls, techniques, measured performance and its own known weak spots. Some examples:
- Trees and ground are stylised rather than photoreal.
- The first launch takes 15–23 s behind a loading card while shaders compile.
- Scripts tested the game; no person has played it, and the game's own audio has not been listened to. The owner heard the film and had its engine noise turned down.

The label is the repo owner's: the harness reported `claude-sonnet-5-5` for every agent, and the answer to the gate question is the only evidence of routing. [`generation.json`](generations/sonnet-5.6-next/generation.json) has the details.

The code is in [`source/`](generations/sonnet-5.6-next/source/):
- `source/build.mjs` builds `ascendant.html` from `source/src/`.
- `source/CONTRACT.md` is the shared contract every agent coded against.
- `source/tools/capture.mjs` renders the film, and `source/tools/playtest.mjs` is the scripted regression run.

The video in the repo is a 70 MB two-pass copy, because the full-quality master (crf 16, 232 MB) is too large for GitHub.
