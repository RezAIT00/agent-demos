# Crash Test

[`prompt.md`](prompt.md) asks a coding agent for a 34-second, ultra-realistic 3D crash film made in Blender, entirely in code. Two unbranded vehicles race down a crash-test hall into a concrete wall, one after the other. First comes a sports sedan with a fully modeled V8, then a heavy-duty dual-rear-wheel pickup with a turbo-diesel straight-six. Each impact turns into a slow-motion shot in which the engine flies apart part by part.

The prompt asks for:
- two photoreal vehicles whose engine bays are built from separate parts: block, heads, valve covers, intake, headers, radiator, fans, pulleys, belts, turbo, pistons, rods and crankshaft
- real rigid-body physics for the parts, panels, glass and concrete, with nothing passing through the floor, the wall or other parts
- a fixed timeline: idle at the start line, the sedan run with an on-screen speed readout from 0 to 110 km/h, impact, a slow-motion exploded view, the truck launching from a standstill to 100 km/h, impact, a second slow-motion section with a clear turbo moment, and a closing orbit over both wrecks
- everything in code: procedural models and materials, no downloads of any kind, and a soundtrack synthesized in code that follows the engines' revs and the collisions in the physics bake
- a 1080×1350 (4:5) video for X at 60 fps if the render fits in about 5 hours, with a "Rez AI" watermark and a 12-frame contact sheet
- Blender in background mode only, GPU rendering, and at least three rounds of test renders and a self-review before the final render

Like [Color Gun Town](../color-gun-town/), it has a **gate**. Before building anything, the agent must answer "Where did Andrej Karpathy go in 2026?" from its own knowledge, with no tools and no memory files. If it can't answer, it stops and builds nothing.

Each generation delivers:
- `crash_test_final.mp4`: the film, with sound.
- `contact_sheet.jpg`: 12 frames from across the film.
- `STEP1_ANSWER.md`: the agent's gate answer.
- `NOTES.md`: what was built, the sound layers, what was checked and the known weak spots.
- `stills/`: full-quality key frames, the agent's target picture and an annotated spectrogram of the soundtrack.
- `source/scripts/`: the Python and shell scripts that build, simulate, render, score and encode the film.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next)](generations/sonnet-5.6-next/) | <img src="generations/sonnet-5.6-next/stills/f00900.png" width="260" alt="Sonnet 5.6 (next), the sedan's V8 flying apart in slow motion against the barrier"> | Claude Code (T3 Code) | xhigh | 11 h 10 min | [video](generations/sonnet-5.6-next/crash_test_final.mp4) · [notes](generations/sonnet-5.6-next/NOTES.md) · [contact sheet](generations/sonnet-5.6-next/contact_sheet.jpg) · [scripts](generations/sonnet-5.6-next/source/scripts/) |

Build time is wall-clock time from sending the prompt to the agent's final reply. [`generation.json`](generations/sonnet-5.6-next/generation.json) has the details, including the token count and the $44.40 API cost.

The Sonnet 5.6 (next) generation answered the gate with "Anthropic", then built the film in Blender 5.2.1 with about 11,000 lines of Python. A loft-and-trim surface engine builds the bodywork with exact panel cuts. Every engine part is a separate object. A choreography table sets each part's break-off time and launch velocity, and Bullet takes over from there, so the slow motion opens into an exploded view at about 10× slow. The 2,040 frames were rendered with Cycles on an RTX 5090 in about 2.6 hours. The soundtrack is pure synthesis: the engines follow the revs, and 436 break-off sounds and 1,867 clatter hits are timed from collisions in the physics bake.

The agent's [`NOTES.md`](generations/sonnet-5.6-next/NOTES.md) lists its own weak spots:
- **Physics:** vehicle motion and crumpling are animated, not simulated. Part launches are scripted before the solver takes over. Some parts modeled inside each other don't collide, and a few parts briefly clip through each other in the slow motion.
- **Readability:** the truck slow motion is crowded after about 27 s, and the pistons are small.
- **Effects:** sparks, side-window granules, glass crumbs and smoke are effects, not rigid bodies.
- **Sound:** the agent could not listen to it. Sync and loudness were checked by measurement only.

The scripts are in [`source/scripts/`](generations/sonnet-5.6-next/source/scripts/), with machine-specific paths replaced by environment variables (`BLENDER`, `PYTHON`, `FFMPEG_DIR`). The rendered frames, `.blend` files and physics caches (about 11 GB) are not in the repo.

The label is the repo owner's: the harness reported `claude-sonnet-5-5`, and the answer to the gate question is the only evidence of routing.
