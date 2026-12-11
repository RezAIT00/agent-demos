# Rio Carnival

[`prompt.md`](prompt.md) asks a coding agent for **Rio Carnival**: an ultra-detailed voxel diorama of Rio de Janeiro on carnival night on a floating island in the sky: Christ the Redeemer on Corcovado, Sugarloaf, and a Sambadrome parade of feathered costumes, floats and drummers, as a vivid, many-coloured night.

**It delivers:** one three.js HTML page and a 12-second 1080×1080, 30 fps looping video with no sound.

The prompt tells the agent to do every part of the work itself, with no subagents, background agents or other models.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Side by side

[`comparison.mp4`](comparison.mp4) plays the two videos side by side (1920×960, 30 fps, 12 s). The labels give each run's build time. This is its frame at 6 s:

<img src="comparison.png" width="800" alt="The two Rio Carnival dioramas side by side: GPT-6.3 Astra on the left, Claude Opus 5.5 on the right">

## Generations

| Generation | First still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [GPT-6.3 Astra (Codex)](generations/gpt-6.3-astra-codex/) | <img src="generations/gpt-6.3-astra-codex/stills/rio-000.png" width="260" alt="GPT-6.3 Astra, first frame"> | Codex CLI 0.177.1 (T3 Code) | xhigh, Fast (priority tier) | 20.5 min | [video](generations/gpt-6.3-astra-codex/rio-carnival.mp4) · [html](generations/gpt-6.3-astra-codex/rio-carnival.html) · [notes](generations/gpt-6.3-astra-codex/NOTES.md) |
| [Opus 5.5](generations/opus-5.5/) | <img src="generations/opus-5.5/stills/frame-00s.png" width="260" alt="Opus 5.5, first frame"> | not recorded | not recorded | 75 min | [video](generations/opus-5.5/rio-carnival.mp4) |

Build time is wall-clock time from sending the prompt to the agent's final reply. Astra's time comes from its `generation.json`; Opus's 75 minutes was reported by the owner, and only its video was supplied.

- **GPT-6.3 Astra** ran on an RTX 4070 Ti alongside other demo-day builds. It reports 79,248 voxels, four floats and 239 drummers, three.js 0.180.0 in a 1,576-line HTML file, and a 2× supersampled final capture in 6 min 14 s (33.1 MB, CRF 16).
- **Opus 5.5** ran on another computer. Its video is 1080×1080, 30 fps, 12.0 s, 17.2 MB.
