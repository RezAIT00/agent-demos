# Rose Window

[`prompt.md`](prompt.md) asks a coding agent for **Rose Window**: one full day inside an original Gothic cathedral, whose stained-glass light reveals a hidden miniature town. The town exists only where coloured sunlight through the glass falls; as the sun really moves, the patches sweep across the floor and show it piece by piece, the camera flies through its streets, and at sunset the low light reveals nearly all of it at once.

**It delivers:** one three.js HTML page with a live mode, and a 40-second 1080×1350 (4:5), 60 fps film with sound and no text.

The prompt tells the agent to do every part of the work itself, with no subagents, background agents or other models.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | First still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [GPT-6.3 Astra (Codex)](generations/gpt-6.3-astra-codex/) | <img src="generations/gpt-6.3-astra-codex/stills/00-old-quarter.png" width="260" alt="GPT-6.3 Astra, the canal town lit by the glass at frame 0"> | Codex CLI 0.177.1 (T3 Code) | xhigh, Fast (priority tier) | 36.8 min | [video](generations/gpt-6.3-astra-codex/rose-window_share.mp4) · [html](generations/gpt-6.3-astra-codex/rose-window.html) · [notes](generations/gpt-6.3-astra-codex/NOTES.md) · [sun](generations/gpt-6.3-astra-codex/light/sun.md) · [glass](generations/gpt-6.3-astra-codex/light/glass.md) |

Build time is wall-clock time from sending the prompt to the agent's final reply.

- **GPT-6.3 Astra** built it on an RTX 3090 while four other demo-day builds ran on the same GPU. It reports three.js 0.180.0, 23 September 2010 at 49° N (noon sun at 40.86°), a 1:200 town of 389,221 generated mesh instances, and a street flight from 16.1 to 24.1 s covering 2.04 m of floor (408 m of town).
- **Measured:** −14.0 LUFS and −2.4 dBTP, and all 400 colour samples pass. The last raw frame is identical to the first, with a mean difference of 2.29/255 after encoding.
- **Where it falls short, in the agent's words:** the result is a visibly stylized procedural miniature. The opening light comes from the low lancets rather than the high rose, and some requested vignettes are only suggested.

| | | |
|---|---|---|
| <img src="generations/gpt-6.3-astra-codex/stills/00-old-quarter.png" width="260" alt="The canal quarter in coloured light"> | <img src="generations/gpt-6.3-astra-codex/stills/01-lift.png" width="260" alt="The lift toward the glass"> | <img src="generations/gpt-6.3-astra-codex/stills/02-east-rose.png" width="260" alt="The east rose window"> |
| <img src="generations/gpt-6.3-astra-codex/stills/05-harbour.png" width="260" alt="The harbour quarter"> | <img src="generations/gpt-6.3-astra-codex/stills/06-labyrinth.png" width="260" alt="The labyrinth waterways"> | <img src="generations/gpt-6.3-astra-codex/stills/08-gate.png" width="260" alt="The gate before the street flight"> |
| <img src="generations/gpt-6.3-astra-codex/stills/10-canal.png" width="260" alt="The flight along the canal"> | <img src="generations/gpt-6.3-astra-codex/stills/11-sunset.png" width="260" alt="The town at sunset"> | <img src="generations/gpt-6.3-astra-codex/stills/13-return.png" width="260" alt="The return to the opening"> |

All 14 stills are in [`stills/`](generations/gpt-6.3-astra-codex/stills/).

`rose-window_share.mp4` is the agent's film re-encoded to fit GitHub's 100 MB limit.
- It is 86.6 MB, two-pass H.264 at 17 Mbit/s, with the sound copied unchanged. Against the master it measures SSIM 0.972 and PSNR 39.7 dB on average (36.1 dB on the worst frame).
- The master `rose-window.mp4` (217.8 MB) is not here, so links to it in `NOTES.md` do not resolve. The agent's `work/` folder is included only in part (its small reports), without frame chunks or the WAV master.
