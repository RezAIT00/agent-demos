# Hollowmere (Agent Team)

A photoreal first-person block world: a valley of one-metre cubes with scanned rock and soil, real grass and leaves, traced light, weather, animals, crafting and dangerous nights. It is an original game with its own world, creatures, items, sound and music.

**▶ [Play it in your browser](https://rezait00.github.io/agent-demos/prompts/hollowmere/generations/opus-5.6-claude-code-team/)** (desktop Chrome or Edge with WebGPU, a mouse and a strong graphics card; about 70 MB)

- [`prompt.md`](prompt.md) is the brief.
- [`ARCHITECTURE.md`](generations/opus-5.6-claude-code-team/ARCHITECTURE.md) is the contract the four agents worked to: who owns which files, the shared data and the interfaces.

**Where the prompt came from.** The repo owner asked for the most photorealistic block game possible in two hours, built by one Opus 5.6 agent that could start three more. A coordinating agent wrote `prompt.md`. Local paths and the account name are replaced by `{{FOLDER}}`, `{{GPU_QUEUE}}` and `{{PROVIDER}}`; the rest is word for word.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Claude Opus 5.6 (agent team)](generations/opus-5.6-claude-code-team/) | <img src="generations/opus-5.6-claude-code-team/stills/08-lake-shore.jpg" width="260" alt="Claude Opus 5.6: a pebble lake shore with block cliffs, fir trees and a snowy mountain"> | Claude Code (T3 Code), a lead and 3 helpers | xhigh | **1 h 49 min** | [play](https://rezait00.github.io/agent-demos/prompts/hollowmere/generations/opus-5.6-claude-code-team/) · [video](generations/opus-5.6-claude-code-team/hollowmere.mp4) · [notes](generations/opus-5.6-claude-code-team/NOTES.md) · [credits](generations/opus-5.6-claude-code-team/CREDITS.md) |

**Build time** is wall-clock time from the prompt to the final reply, including waits for an RTX 4070 Ti shared with another build.

## Claude Opus 5.6 (agent team)

<img src="generations/opus-5.6-claude-code-team/stills/10-hud-camp.jpg" width="98%" alt="A stone and thatch house at dusk, lit by lanterns, seen by a player holding a torch">

<img src="generations/opus-5.6-claude-code-team/stills/05-forest-floor.jpg" width="49%" alt="Sunlight on an autumn forest floor with mossy stone blocks"> <img src="generations/opus-5.6-claude-code-team/stills/04-red-canyon.jpg" width="49%" alt="A red sandstone canyon over a river in low sun">

<img src="generations/opus-5.6-claude-code-team/stills/03-birch-grove.jpg" width="49%" alt="A birch grove in autumn"> <img src="generations/opus-5.6-claude-code-team/stills/02-moonlit-shore.jpg" width="49%" alt="A sandy shore in moonlight">

**The video is scripted.** It was recorded frame by frame from the real game after the build. It is not a recording of someone playing.

**What still falls short:**
- Nobody had played it by hand, or listened to its sound, when it was published.
- The web page uses 1K textures; the stills and the video use 2K.
- Distant trees are plain cones, far terraces read as straight lines, and rain is hard to see against a bright sky.
