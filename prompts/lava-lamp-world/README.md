# Lava Lamp World

[`prompt.md`](prompt.md) asks a coding agent for **Lava Lamp World**: the living worlds inside a lava lamp at night. Every glowing blob of wax is a floating island with a whole town on it at 1:5,000, lit from below by the bulb as its sun and moved by real buoyancy, merging and pinch-off, with the camera spending most of the film among the streets before it passes out through the glass into a dark bedroom.

**It delivers:** one three.js HTML page with a live mode, and a 40-second 1080×1350 (4:5), 60 fps film with sound.

The prompt tells the agent to do every part of the work itself, with no subagents, background agents or other models.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | First still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [GPT-6.3 Astra (Codex)](generations/gpt-6.3-astra-codex/) | <img src="generations/gpt-6.3-astra-codex/stills/00_opening.png" width="260" alt="GPT-6.3 Astra, the opening frame: two towns meeting along a magenta seam"> | Codex CLI 0.177.1 (T3 Code) | xhigh, Fast (priority tier) | 40.1 min | [video](generations/gpt-6.3-astra-codex/lava-lamp-world_share.mp4) · [html](generations/gpt-6.3-astra-codex/lava-lamp-world.html) · [notes](generations/gpt-6.3-astra-codex/NOTES.md) |

Build time is wall-clock time from sending the prompt to the agent's final reply.

- **GPT-6.3 Astra** got this `prompt.md` word for word as a fresh delegated task, on an RTX 4070 Ti shared with other demo-day builds. It reports three.js 0.180.0, a 40 W lamp model, five harbour towns and 30 smaller settlements (3,772 residents), −14.0 LUFS, −2.9 dBTP, all 400 sampled frames passing the colour check, and a last frame identical to frame 0. In its own notes it calls the look a stylised miniature that falls short of photorealism.
- `lava-lamp-world_share.mp4` is the agent's film re-encoded to fit GitHub's 100 MB limit (two-pass x264 at 17.5 Mb/s, 89.1 MB, audio copied). The original is 116.5 MB at CRF 15. `work/` holds the agent's build, capture and check scripts and reports; its render chunks, review frames and WAV are left out.
