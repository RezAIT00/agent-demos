# Pinball City

[`prompt.md`](prompt.md) asks a coding agent for **Pinball City**: a living neon city built on the playfield of a pinball machine, where the steel ball is a meteor tearing through the streets and the game itself plays the song: every bumper, target, spinner and flipper is a building or a machine of the city, and every collision is one note of an original piece of music. Only at the end does the camera rise out through the glass to reveal a kid playing the machine in an arcade at night.

**It delivers:** one three.js HTML page with a playable table, and a 40-second 1080×1350 (4:5), 60 fps film with sound and no text.

The prompt tells the agent to do every part of the work itself, with no subagents, background agents or other models.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | First still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [GPT-6.3 Astra (Codex)](generations/gpt-6.3-astra-codex/) | <img src="generations/gpt-6.3-astra-codex/stills/01-impact.png" width="260" alt="GPT-6.3 Astra, the meteor striking a bumper tower at frame 0"> | Codex CLI 0.177.1 (T3 Code) | xhigh, Fast (priority tier) | 39.8 min | [video](generations/gpt-6.3-astra-codex/pinball-city_share.mp4) · [html](generations/gpt-6.3-astra-codex/pinball-city.html) · [notes](generations/gpt-6.3-astra-codex/NOTES.md) · [table](generations/gpt-6.3-astra-codex/pinball/table.md) · [hits](generations/gpt-6.3-astra-codex/pinball/hits.json) |

Build time is wall-clock time from sending the prompt to the agent's final reply.

- **GPT-6.3 Astra** built it on an RTX 3090 while four other demo-day builds ran on the same GPU. It reports three.js 0.180.0, a 514.35 × 1,066.8 mm playfield at 6.5°, a 26.99 mm 80 g ball, a 0.5 ms physics step and a slow-motion factor from 4.04× to 22.36×.
- **The song:** all 59 voices start within one frame of their event. Timed from the ball's first touch instead of the bumper ring firing, 44 of 49 contacts are within one frame. The agent says the score was arranged around the simulated game, not the inputs searched to hit a fixed melody.
- **Measured:** −14.0 LUFS and −3.6 dBTP. The last frame matches frame 0 exactly (0.000/255), with no correction.
- **Where it falls short, in the agent's words:** the citizens and the arcade are stylized, both lost balls drain down the centre rather than the outlanes, and 40 fps on a real display is unverified because the machine's remote display runs at 32 Hz.

| | | |
|---|---|---|
| <img src="generations/gpt-6.3-astra-codex/stills/01-impact.png" width="260" alt="The meteor striking a domed bumper tower"> | <img src="generations/gpt-6.3-astra-codex/stills/02-plaza.png" width="260" alt="The plaza at street level"> | <img src="generations/gpt-6.3-astra-codex/stills/04-orbit.png" width="260" alt="The ring road"> |
| <img src="generations/gpt-6.3-astra-codex/stills/05-sinking.png" width="260" alt="The skyscrapers sinking"> | <img src="generations/gpt-6.3-astra-codex/stills/07-harbour.png" width="260" alt="The harbour gate holding the meteor"> | <img src="generations/gpt-6.3-astra-codex/stills/08-highway.png" width="260" alt="The highway chase"> |
| <img src="generations/gpt-6.3-astra-codex/stills/10-shower.png" width="260" alt="The meteor shower"> | <img src="generations/gpt-6.3-astra-codex/stills/12-arcade.png" width="260" alt="The reveal: the machine in the arcade"> | <img src="generations/gpt-6.3-astra-codex/stills/14-loop.png" width="260" alt="The last frame beside frame 0"> |

All 14 stills are in [`stills/`](generations/gpt-6.3-astra-codex/stills/).

`pinball-city_share.mp4` is the agent's film re-encoded to fit GitHub's 100 MB limit.
- It is 86.8 MB, two-pass H.264 at 17 Mbit/s, with the sound copied unchanged. Against the master it measures SSIM 0.962 and PSNR 36.5 dB on average (32.6 dB on the worst frame).
- The master `pinball-city.mp4` (293.0 MB) is not here, so links to it in `NOTES.md` do not resolve. The agent's `work/` folder is included only in part (its small reports), without frame chunks or the WAV master.
