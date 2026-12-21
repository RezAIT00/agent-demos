# Tokyo Fireworks

A voxel Tokyo on a floating island on the night of the great Sumida River fireworks. **The fireworks are the lights:** every shell that bursts lights the roofs, the crowd, the river and the smoke in its own colour, and the shadows swing round with it.

**▶ [Open it in your browser](https://rezait00.github.io/agent-demos/prompts/tokyo-fireworks/generations/opus-5.6-claude-code/tokyo-fireworks.html)** (desktop Chrome or Edge, needs internet for three.js). Drag to look around, scroll to zoom, and **click the sky to launch a firework there**. Sound starts on the first click.

- [`prompt.md`](prompt.md) is the full prompt. Replace `{{FOLDER}}` with an empty folder.

**Where the prompt came from.** The repo owner asked for a new demo built on the [Tokyo](../tokyo/) diorama. An orchestrating agent came up with the fireworks idea, wrote `prompt.md` and sent it to one fresh agent.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Claude Opus 5.6](generations/opus-5.6-claude-code/) | <img src="generations/opus-5.6-claude-code/stills/still-1_frame-0000_hero-kiku.jpg" width="260" alt="Claude Opus 5.6: a giant gold firework over a voxel Tokyo with the Skytree and the Sumida River"> | Claude Code (T3 Code) | xhigh | **1 h 8 min** | [live page](https://rezait00.github.io/agent-demos/prompts/tokyo-fireworks/generations/opus-5.6-claude-code/tokyo-fireworks.html) · [video](generations/opus-5.6-claude-code/tokyo-fireworks.mp4) · [notes](generations/opus-5.6-claude-code/NOTES.md) |

**Build time** is wall-clock time from sending the prompt to the last file. Three other builds shared the same RTX 5090.

## Claude Opus 5.6

<img src="generations/opus-5.6-claude-code/stills/still-2_frame-0238_senrin.jpg" width="32%" alt="A shell breaking into many small coloured flowers over the river"> <img src="generations/opus-5.6-claude-code/stills/still-3_frame-0588_aqua-kiku-under-willow.jpg" width="32%" alt="An aqua burst under a falling gold willow"> <img src="generations/opus-5.6-claude-code/stills/still-4_frame-0806_niagara.jpg" width="32%" alt="A waterfall of sparks pouring from Rainbow Bridge">

The video is 16 seconds long, 1080×1350 at 60 fps, and loops without a seam.

**What still falls short:**
- The sound was checked by measurement, not by ear.
- The live page has only been run on an RTX 5090, at about 55 fps.
- The landmarks are not to a common scale, and no fire waterfall really hangs from Rainbow Bridge.
