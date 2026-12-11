# Blockworld HDR

[`prompt.md`](prompt.md) asks a coding agent for **Blockworld HDR**: an original block world, where every single thing is built from 1-metre cubes, rendered so realistically that it looks almost like a photograph: a blinding low sun, deep shadows full of bounced light, glowing ore and lava, wet stone and real water.

**It delivers:** one three.js HTML page and a 14-second 1920×1080, 30 fps cinematic with no sound.

The prompt tells the agent to do every part of the work itself, with no subagents, background agents or other models.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | First still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Claude Opus 5.5 (Claude Code)](generations/opus-5.5-claude-code/) | <img src="generations/opus-5.5-claude-code/stills/01_f000_river-sunrise.png" width="260" alt="Claude Opus 5.5, first frame"> | Claude Code 2.1.340 (T3 Code) | xhigh | 97.3 min | [video](generations/opus-5.5-claude-code/blockworld-hdr.mp4) · [html](generations/opus-5.5-claude-code/blockworld-hdr.html) · [notes](generations/opus-5.5-claude-code/NOTES.md) |
| [GPT-6.3 Astra (Codex)](generations/gpt-6.3-astra-codex/) | <img src="generations/gpt-6.3-astra-codex/stills/frame-000.png" width="260" alt="GPT-6.3 Astra, first frame"> | Codex CLI 0.178.0-alpha.3 (T3 Code) | xhigh, Fast (priority tier) | 18.9 min | [video](generations/gpt-6.3-astra-codex/blockworld-hdr.mp4) · [html](generations/gpt-6.3-astra-codex/blockworld-hdr.html) · [notes](generations/gpt-6.3-astra-codex/NOTES.md) |

Build time is wall-clock time from sending the prompt to the agent's final reply.

- **Claude Opus 5.5** titled its film "Blockworld HDR: sunrise block valley". It ran on an RTX 5090 alongside the other demo-day part 1 builds on 10 December. It reports three.js 0.170.0 in a 4,178-line HTML file built from 14 source parts (`src/`, joined by `build.mjs`), a 29-layer procedural PBR texture array built on the GPU, and a 2× supersampled capture in Edge (89.8 MB, CRF 16).
- **GPT-6.3 Astra** titled its film "Dawn at the Copper Weir". It ran on an RTX 5090 alongside four other demo-day builds. It reports three.js 0.180.0 in a 1,309-line HTML file, a 3840×2160 half-float render resolved 2×2 to 1080p, and a final capture and encode in 3 min 31 s (73.2 MB, CRF 16).
