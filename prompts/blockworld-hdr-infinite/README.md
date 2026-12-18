# Blockworld HDR Infinite

[`prompt.md`](prompt.md) asks a coding agent for **Blockworld HDR Infinite**: a variant of [Blockworld HDR](../blockworld-hdr/) with the same photoreal block valley at sunrise for the opening shot, but the valley has no edge. Everything beyond it is seeded, chunk-based procedural terrain that streams in ahead of the camera and is dropped behind it: hills, forests, rivers and lakes, snow-capped mountains, cliff caves with glowing ore and lava falls, and the occasional village. The camera glides past the village, then rises out of the valley over ever-new terrain to a high wide shot of endless land at sunrise.

**It delivers:** one three.js HTML page and a 14-second 1920×1080, 30 fps cinematic with no sound. Opened in a browser, the page plays the film and then keeps flying forward forever over newly generated terrain; `?free=1` gives a free-fly camera to explore the world.

The prompt is derived from Blockworld HDR: the opening, materials, lighting and life are the same brief, and the camera, the world beyond the valley and the live page are new.

The prompt tells the agent to do every part of the work itself, with no subagents, background agents or other models.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | First still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Gemini Helium (xhigh)](generations/gemini-helium-xhigh-antigravity/) | <img src="generations/gemini-helium-xhigh-antigravity/stills/still_00_sunrise_river.png" width="260" alt="Gemini Helium xhigh Blockworld HDR Infinite, first frame"> | Antigravity (T3 Code) | xhigh | 18m 29s (cold start) | [video](generations/gemini-helium-xhigh-antigravity/blockworld-hdr.mp4) · [html](generations/gemini-helium-xhigh-antigravity/blockworld-hdr.html) · [notes](generations/gemini-helium-xhigh-antigravity/NOTES.md) |
| [DeepSeek V4.1 Flash 1214 (max)](generations/deepseek-v4.1-flash-1214-max-opencode/) | <img src="generations/deepseek-v4.1-flash-1214-max-opencode/stills/01-sunrise-river.png" width="260" alt="DeepSeek V4.1 Flash 1214 (max), first frame"> | OpenCode v2.5.0 (T3 Code) | max | 48m 24s revision (129.0 min with the base Blockworld HDR build), see below | [video](generations/deepseek-v4.1-flash-1214-max-opencode/blockworld-hdr.mp4) · [html](generations/deepseek-v4.1-flash-1214-max-opencode/blockworld-hdr.html) · [notes](generations/deepseek-v4.1-flash-1214-max-opencode/NOTES.md) |

Build time is wall-clock time from sending the prompt to the agent's final reply.

- **Gemini Helium (`gemini-helium-xhigh`)** ran as a **cold start** from `prompt.md` word for word on December 18, 2026, concurrently with Paris 1888 and Tokyo on an NVIDIA GeForce RTX 5090. It built the 3,677-line self-contained HTML file (`three@0.187.0`) and rendered the 1920×1080 30 fps MP4 (CRF 16, `61.71 MiB`) in **18m 29s** over 42 model steps (`203,748` uncached input, `6,666,934` cache reads, `141,268` output = `7.01M` total tokens) with zero follow-ups.

- **DeepSeek V4.1 Flash 1214** (`deepseek-flash` on the DeepSeek API, released December 14, 2026) titled its film "Emberfall Valley — Endless World". **This generation was not made from a cold start with `prompt.md`.** It was a follow-up turn in the same OpenCode session that had just built DeepSeek's own Blockworld HDR generation (not in this repo). The agent was told to copy that finished build into a new folder and revise it: keep the first ~4 s, replace the rest with infinite chunk terrain, keep flying forever in the live page and add `?free=1`. The exact message is in [`REVISION-REQUEST.md`](generations/deepseek-v4.1-flash-1214-max-opencode/REVISION-REQUEST.md); `prompt.md` was written afterwards from that request. The first 4.23 s (frames 0–127) are pixel-identical to that Blockworld HDR build.
  - **Revision only:** 48m 24s, 179 model steps, 584,334 input tokens (plus 66,650,112 cached), 114,888 output and 213,018 reasoning tokens, $0.48 at DeepSeek off-peak rates, with one automatic context compaction.
  - **Base Blockworld HDR build + revision:** 129.0 min (80m 38s + 48m 24s), 526 model steps, 2,514,036 input tokens (plus 254,462,336 cached), 402,277 output and 568,555 reasoning tokens, $1.72. The whole session, including a 1.5-minute unrelated cost question between the two turns, cost $1.79. Compare this figure, not the revision time, with a cold-start generation.
  - The world is seeded (`20261214`) in 32×32-block chunks loaded out to 420 m and dropped past 476 m, with crags holding lava caves and ore, small villages with lit windows, lakes and rivers, and a distance haze matched to the sky colour so the loading edge dissolves into the sunrise. That haze is heavy: in the second half the generated land fades into golden mist within a few hundred metres. The page is one 7,261-line HTML file on three.js 0.170.0. `node render.mjs` captures it at 3840×2160 through Edge on ANGLE Vulkan (the agent reports bit-exact frames on Vulkan and checks determinism before and after forced chunk unloads) and encodes 1920×1080 at CRF 16 in 73.3 s (82.8 MB). The agent reports 58–60 fps in the live and free-fly modes on an RTX 5090.
