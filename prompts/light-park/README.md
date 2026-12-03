# Light Park

[`prompt.md`](prompt.md) asks a coding agent for a voxel diorama of a light park at night, on a floating island in the sky. The island opens dark under a full moon, and in the first two seconds a wave of light races out from a lattice light tower at the centre and switches every installation on. The park has a tunnel of light arches, a hillside field of thousands of glowing orbs, dancing fountains on a mirror-still lake, giant lantern sculptures (a whale, koi, opening flowers, jellyfish), a Ferris wheel and a carousel, a lantern-hung canopy walk, a little light train, sky lanterns rising off the lake and a fireworks finale in the last three seconds. Hundreds of tiny people stroll through it. The key test is that every installation lights the grass, water, trees and crowds around it in colour, instead of glowing on a dark island.

Each generation delivers:

- `light-park.html`: one self-contained three.js page. It plays the animation live, and `window.renderAt(t)` renders any moment exactly.
- `light-park.mp4`: 1280×720 at 30 fps, exactly 14 seconds (420 frames).
- `stills/`: three or four frames from the finished video.
- `NOTES.md`: the agent's notes on what it built, how it rendered the video, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Side by side

[`comparison.mp4`](comparison.mp4) plays the four videos in a 2×2 grid (1920×1080, 30 fps, 14 s). Each label gives the run's wall-clock build time, its estimated API price, and its tokens: total input (of which cached) and output, reasoning included. This is its frame at 7 s:

<img src="comparison.png" width="800" alt="The four light parks in a 2x2 grid: MiniMax M4 and Opus 5.5 on top, Gemini 4 Neon and GPT-6.2 Astra below, each labelled with build time, estimated API price and tokens">

## Generations

| Generation | First still | Harness | Effort | Build time | Est. API price | Files |
|---|---|---|---|---|---|---|
| [MiniMax M4 (OpenCode)](generations/minimax-m4-opencode/) | <img src="generations/minimax-m4-opencode/stills/light-park_t01.20.png" width="260" alt="MiniMax M4, frame at 1.2 s"> | OpenCode (T3 Code) | no setting (provider default) | 87 min | $4.12 | [video](generations/minimax-m4-opencode/light-park.mp4) · [html](generations/minimax-m4-opencode/light-park.html) · [notes](generations/minimax-m4-opencode/NOTES.md) |
| [Opus 5.5 (Claude Code)](generations/opus-5.5-claude-code/) | <img src="generations/opus-5.5-claude-code/stills/01_t00.0_moonlit-dark.png" width="260" alt="Opus 5.5, first frame"> | Claude Code (T3 Code) | xhigh | 61 min | $13.75 | [video](generations/opus-5.5-claude-code/light-park.mp4) · [html](generations/opus-5.5-claude-code/light-park.html) · [notes](generations/opus-5.5-claude-code/NOTES.md) |
| [Gemini 4 Neon (Antigravity)](generations/gemini-4-neon-antigravity/) | <img src="generations/gemini-4-neon-antigravity/stills/01-moonlit-opening.png" width="260" alt="Gemini 4 Neon, first frame"> | Antigravity (T3 Code) | xhigh | 45 min | $5.63 | [video](generations/gemini-4-neon-antigravity/light-park.mp4) · [html](generations/gemini-4-neon-antigravity/light-park.html) · [notes](generations/gemini-4-neon-antigravity/NOTES.md) |
| [GPT-6.2 Astra (Codex)](generations/gpt-6.2-astra-codex/) | <img src="generations/gpt-6.2-astra-codex/stills/01-moonlight.png" width="260" alt="GPT-6.2 Astra, first frame"> | Codex (T3 Code) | xhigh | 16 min | $7.76 | [video](generations/gpt-6.2-astra-codex/light-park.mp4) · [html](generations/gpt-6.2-astra-codex/light-park.html) · [notes](generations/gpt-6.2-astra-codex/NOTES.md) |

Build time is wall-clock time from sending the prompt to the agent's final reply. MiniMax M4's includes an 18-minute first turn that ended before it wrote any files (see below). Each generation's `generation.json` has the timeline, the tokens, the price basis, the renderer and the video stats.

| | MiniMax M4 | Opus 5.5 | Gemini 4 Neon | GPT-6.2 Astra |
|---|---|---|---|---|
| Input tokens (cached) | 40.2M (39.3M) | 15.2M (14.7M, plus 487K cache writes) | 11.2M (10.8M) | 3.89M (3.83M) |
| Output tokens (of which reasoning) | 476K (364K) | 345K (211K) | 193K (48K) | 46.8K (10.6K) |
| Estimated API price | $4.12 | $13.75 | $5.63 | $7.76 at the Fast tier the run used ($3.88 at Standard) |
| Price per 1M tokens: input / cached / output | $0.80 / $0.05 / $3.10 | $4 / $0.20 / $20, cache writes $8 (1-hour) | $3 / $0.15 / $15 | $16 / $0.80 / $80 |
| Token source | OpenCode's session database | T3 Code, matching Claude Code's log | T3 Code, from Antigravity's usage files | T3 Code, matching the Codex log |
| three.js | r170, bundled inline | 0.170.0 | 0.174.0 | 0.170.0 |
| Code | 4,298-line HTML (783 KB, three.js inlined) | 2,940-line HTML (160 KB) | 4,504-line HTML (180 KB) | 439-line HTML (60 KB) |
| GPU for the final render | integrated AMD Radeon | RTX 3090 | integrated AMD Radeon | integrated AMD Radeon |
| Final render (420 frames) | 38.4 s | 18.7 s | 239.5 s | 86.1 s |
| Video size | 19.5 MB | 15.3 MB | 17.2 MB | 14.0 MB |
| CRF | 16 | 16 | 16 | 17 |

**About the prices.** They are estimates: each run's tokens at the model's official list prices on 2026-12-03 ([MiniMax](https://platform.minimax.io/docs/guides/pricing-paygo), [OpenAI](https://developers.openai.com/api/docs/pricing), [Google](https://aistudio.google.com/docs/pricing), and Anthropic's API reference for Opus 5.5). The runs went through subscription plans, so nothing was billed per token. Codex runs from T3 Code use OpenAI's priority tier, renamed Fast mode in July 2026, which costs twice Standard. All of Opus's cache writes used the 1-hour cache, billed at twice input.

**How the runs were set up.**
- **The prompt:** an orchestrating Claude Opus 5.5 session wrote it at the repo owner's request, in the format of the Giza prompt, and saved it as the `demo-light-park` skill a few minutes before the runs.
- **Starting the agent runs:** on 2026-12-03 that session started four runs as delegated tasks with no history from the session: MiniMax M4 (OpenCode) first, at the owner's request, then Opus 5.5 (Claude Code), Gemini 4 Neon (Antigravity) and GPT-6.2 Astra (Codex). Each got `prompt.md` word for word with its output folder filled in. T3 Code put one line in front: "Act as the implementation sub-agent for this task."
- **Effort:** the owner gave no effort level, so the session used xhigh, as in the Giza runs. T3 Code has no effort setting for MiniMax M4, so it ran at the provider's default.
- **Timing:** the four agents started within 47 seconds of each other, on the same PC, so they shared it. The PC has an NVIDIA GeForce RTX 3090 and integrated AMD Radeon graphics.

The setups differ in ways that matter for a comparison:
- **MiniMax M4's restart:** its first turn spent 18 minutes on setup and one planning response of more than 120,000 characters, then ended with no scene file written, most likely at the model's output length limit. The session resumed it in the same thread with a message that said what had happened and asked it to continue; it added nothing about the scene. OpenCode later compacted its context automatically and added its own "Continue if you have next steps" message. Both messages are quoted in its `generation.json`.
- **Rule break:** MiniMax M4 bundled three.js into the HTML. The prompt allows three.js only as a pinned CDN build loaded through an import map.
- **GPU:** only Opus's final render ran on the RTX 3090. The other three ran on the integrated AMD graphics, which is why Gemini 4 Neon's render took four minutes.
- **Skills:** GPT-6.2 Astra read the installed `demo-light-park` skill's `SKILL.md` and `PROMPT.md` in its first minute. Its prompt text is the same as `prompt.md`. Opus's log shows no skill load. The Antigravity log was not checked.
- **Independence:** MiniMax M4 listed the other runs' folders and searched them for files in its first minute, while they were still empty. Opus and Astra listed the folder names. None of the checked logs show an agent opening another run's files. The Gemini 4 Neon log was not audited.

## Not in the repo

- `node_modules` folders, and Astra's `.tools` npm folder. Each generation's `package.json` or notes give the `npm install` that restores them.
- Local paths in the copied text are replaced with `<this folder>`.
