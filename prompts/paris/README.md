# Paris 1888

[`prompt.md`](prompt.md) asks a coding agent for a floating voxel diorama of Paris in 1888 with the Eiffel Tower under construction: dark reddish-brown wrought-iron lattice with real X-bracing, four curved legs and the first platform finished, the second level half built, a skeleton top section, wooden leg scaffolding, creeper cranes hoisting girders, glowing orange rivet sparks, Champ de Mars work yard, Haussmann buildings, the curving Seine with an arched bridge and smoking riverboat, and hundreds of tiny animated voxel people under warm late-afternoon sun.

Each generation delivers:

- `paris.html`: one self-contained three.js page. Opened normally it plays live, and `window.renderAt(t)` poses and renders any moment deterministically.
- `paris.mp4`: 1280×720 at 30 fps, exactly 14 seconds (420 frames).
- `stills/`: 3–5 PNG frames from the finished video.
- `NOTES.md`: the agent's notes on what it built, how it rendered the video, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## December 18, 2026 generation

| Generation | First still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Gemini Helium (xhigh)](generations/gemini-helium-xhigh-antigravity/) | <img src="generations/gemini-helium-xhigh-antigravity/stills/mp4_00_0s.png" width="260" alt="Gemini Helium xhigh Paris 1888, first still"> | Antigravity (T3 Code) | xhigh | 11m 25s | [video](generations/gemini-helium-xhigh-antigravity/paris.mp4) · [html](generations/gemini-helium-xhigh-antigravity/paris.html) · [notes](generations/gemini-helium-xhigh-antigravity/NOTES.md) |

Gemini Helium (`gemini-helium-xhigh`) ran at `xhigh` effort through Antigravity (T3 Code) on release day (December 18, 2026), launched concurrently with Tokyo and Blockworld HDR Infinite on an NVIDIA GeForce RTX 5090. It built the 3,315-line HTML file (`three@0.187.0`) and rendered the 2× supersampled 1280×720 MP4 (CRF 16, `6.10 MiB`) in **11m 25s** over 31 model steps (`341,097` uncached input, `3,554,452` cache reads, `132,286` output = `4.03M` total tokens) with no follow-up messages.

## December 14, 2026 generation

| Generation | First still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [DeepSeek V4.1 Flash 1214 (max)](generations/deepseek-v4.1-flash-1214-max-opencode/) | <img src="generations/deepseek-v4.1-flash-1214-max-opencode/stills/paris_01_t0.8s.png" width="260" alt="DeepSeek V4.1 Flash 1214 (max), first still"> | OpenCode (T3 Code) | max | 27m 30s | [video](generations/deepseek-v4.1-flash-1214-max-opencode/paris.mp4) · [html](generations/deepseek-v4.1-flash-1214-max-opencode/paris.html) · [notes](generations/deepseek-v4.1-flash-1214-max-opencode/NOTES.md) |

`DeepSeek-V4.1-Flash-1214` came out on December 14, 2026. It was called directly on the DeepSeek API as `deepseek-flash` through OpenCode v2.5.0, with the `max` variant, DeepSeek's highest effort. It built the scene in 27m 30s over 91 model steps, with 1,838,407 input tokens (plus 24,242,560 cached), 137,464 output and 202,989 reasoning tokens, for about $0.55. It needed no follow-up messages.

The scene has warm late-afternoon light and a tall, see-through X-braced lattice with curved legs, a railed first platform, creeper cranes and rivet sparks. Cream Haussmann rows with zinc mansards wrap the Champ de Mars yard, and the underside is banded rock fading from ochre to violet. 348 people, carts, carriages, a paddle steamer and pigeons keep it moving. The half-built second level and skeleton top are hard to tell from a finished tower at this distance, the Seine runs as a nearly straight canal along the front edge, and the tower's tip comes close to the top of the frame.

The page is one 3,467-line HTML file on three.js 0.170.0, with GTAO, bloom and a custom grade pass. `node tools/render.mjs` renders it at 2560×1440 on the GPU through Edge and downscales it to 1280×720 (CRF 15), taking 138 s.

**How the run was set up.**
- **Starting the run:** an orchestrating Claude Opus 5.5 session started it as a T3 Code delegated task with `prompt.md` word for word and the output folder filled in. T3 Code put two lines in front: a note that the orchestrating agent sent the message, and "Act as the implementation sub-agent for this task."
- **Timing:** it ran alongside three other DeepSeek V4.1 Flash 1214 `max` builds (New York, Tokyo, Blockworld HDR) on the same PC with an NVIDIA GeForce RTX 5090, so the four shared the GPU.
- **Token counts:** from OpenCode's session record; the input figure excludes cached-input reads.

## November 24, 2026 generation

| Generation | First still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Claude Sonnet 5.5 (xhigh)](generations/sonnet-5.5-xhigh-claude-code/) | <img src="generations/sonnet-5.5-xhigh-claude-code/stills/paris_t00s.png" width="260" alt="Claude Sonnet 5.5 (xhigh), first still"> | Claude Code (T3 Code) | xhigh | 44m 36s | [video](generations/sonnet-5.5-xhigh-claude-code/paris.mp4) · [html](generations/sonnet-5.5-xhigh-claude-code/paris.html) · [notes](generations/sonnet-5.5-xhigh-claude-code/NOTES.md) |

Claude Sonnet 5.5 (`claude-sonnet-5-5`) ran at `xhigh` effort as a subagent in Claude Code 2.1.331. It built the scene in 44m 36s over 72 model responses, with 168 uncached input tokens, 21,245,158 cache-read and 781,294 cache-write tokens, and 288,194 output tokens (Claude Code does not count reasoning tokens separately). It needed no follow-up messages.

The scene has warm late-afternoon light, a hazy pale sky with drifting voxel clouds, and a tall dark-red lattice tower with curved legs, arches, timber scaffolds, cranes and forges. Cream Haussmann rows with zinc roofs and smoking chimneys frame the Champ de Mars yard, and a park, a three-arch bridge, a riverboat and two waterfalls fill the front. 513 people, horse carts, carriages and pigeons keep it moving. From the camera's distance the tower looks nearly finished: the half-built second level and the skeleton top are hard to make out. The Seine runs as a mostly straight channel along the front, the underside is plain brown earth rather than colourful strata, and the tower's tip comes close to the top of the frame.

The page is one 2,206-line HTML file on three.js 0.170.0, built by `node build.mjs` from the sources in `src/`, with about 177k instanced static voxels, baked per-voxel AO, an 8192 shadow map and bloom on the sparks. `SS=2 node capture.mjs video paris.mp4` renders it at 2560×1440 on the GPU through Edge and downscales it to 1280×720 (CRF 15), taking 144 s.

**How the run was set up.**
- **Starting the run:** an orchestrating Claude Opus 5.5 session had first spawned the Sonnet 5.5 subagent to answer an unrelated short question from memory, with no tools. It then sent `prompt.md` word for word, with the output folder filled in, as a follow-up message. Claude Code put "The coordinator sent a message while you were working:" in front and "Address this before completing your current task." after it.
- **The skill:** the agent opened the installed `demo-paris` skill before it started. The skill's prompt text is the same as `prompt.md`.
- **Timing:** a second Sonnet 5.5 `xhigh` Paris subagent started 10 seconds later on the same PC with an NVIDIA GeForce RTX 5090, so the two shared the GPU. That run is not in this repo. The build time runs from the prompt message to the final reply in the subagent's session record; `NOTES.md` gives about 45 minutes.
- **Token counts:** from Claude Code's session record, counting only the Paris part of the subagent's session. No price was computed.

## December 5, 2026 generation

| Generation | First still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Tinsel Alpha (OpenCode)](generations/tinsel-alpha-opencode/) | <img src="generations/tinsel-alpha-opencode/stills/t0.2.png" width="260" alt="Tinsel Alpha (OpenCode), first still"> | OpenCode (T3 Code) | max | 18m 49s | [video](generations/tinsel-alpha-opencode/paris.mp4) · [html](generations/tinsel-alpha-opencode/paris.html) · [notes](generations/tinsel-alpha-opencode/NOTES.md) |

Tinsel Alpha is a free stealth model on OpenCode (`opencode/tinsel-alpha-free`), run with the `max` variant. Its maker is not disclosed. It built the scene in 18m 49s over 43 model steps, with 782,477 input and 33,715 output tokens. It needed no follow-up messages.

The scene has warm late-afternoon light and a see-through X-braced lattice with wooden scaffolds, creeper cranes and rivet sparks. Its crowds, carts, riverboat and pigeons are lively. From the camera's distance, though, the tower reads more as a tapered pylon than as the Eiffel Tower. Its legs barely flare, and the half-built second level and skeleton top are hard to tell from a finished tower. The Seine runs as a nearly straight canal, the island is boxy, and by the end the tower's tip touches the top of the frame.

The page is one 1,316-line HTML file on three.js 0.170.0, with 318 instanced people and an MSAA composer with bloom on the sparks. `node capture.mjs full` renders it at 2560×1440 on the GPU and downscales it to 1280×720.

**How the run was set up.**
- **Starting the run:** an orchestrating Claude Opus 5.5 session started it as a T3 Code delegated task with `prompt.md` word for word and the output folder filled in. T3 Code put two lines in front: a note that the orchestrating agent sent the message, and "Act as the implementation sub-agent for this task."
- **The skill:** the agent opened the installed `demo-paris` skill before it started. The skill's prompt text is the same as `prompt.md`, and it adds run steps such as the output-folder naming and reporting the build time.
- **Timing:** it started within 30 seconds of Tinsel Alpha's Disney World and Apollo 11 runs, on the same PC with an NVIDIA GeForce RTX 5090, so the three shared the GPU.
- **Token counts:** OpenCode recorded no cached-input or separate reasoning tokens.

## Side by side

[`comparison.mp4`](comparison.mp4) plays all four local `Qwen4-35B-A3B` reasoning-effort runs in a 2×2 grid (1920×1080, 30 fps, 14 s): `xhigh` and `high` on top, `low` and `off` below. This is its frame at 7 s:

<img src="comparison.png" width="840" alt="Four Qwen4-35B-A3B Paris 1888 dioramas in a 2x2 grid: xhigh and high on top, low and off below">

## Generations

| Generation | First still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Qwen4-35B-A3B (xhigh)](generations/qwen4-35b-a3b-xhigh-opencode/) | <img src="generations/qwen4-35b-a3b-xhigh-opencode/stills/frame_0000.png" width="260" alt="Qwen4-35B-A3B xhigh, first still"> | OpenCode (T3 Code) | xhigh | 21m 20s | [video](generations/qwen4-35b-a3b-xhigh-opencode/paris.mp4) · [html](generations/qwen4-35b-a3b-xhigh-opencode/paris.html) · [notes](generations/qwen4-35b-a3b-xhigh-opencode/NOTES.md) |
| [Qwen4-35B-A3B (high)](generations/qwen4-35b-a3b-high-opencode/) | <img src="generations/qwen4-35b-a3b-high-opencode/stills/frame_1.png" width="260" alt="Qwen4-35B-A3B high, first still"> | OpenCode (T3 Code) | high | 25m 25s | [video](generations/qwen4-35b-a3b-high-opencode/paris.mp4) · [html](generations/qwen4-35b-a3b-high-opencode/paris.html) · [notes](generations/qwen4-35b-a3b-high-opencode/NOTES.md) |
| [Qwen4-35B-A3B (low)](generations/qwen4-35b-a3b-low-opencode/) | <img src="generations/qwen4-35b-a3b-low-opencode/stills/paris_t00.png" width="260" alt="Qwen4-35B-A3B low, first still"> | OpenCode (T3 Code) | low | 20m 54s | [video](generations/qwen4-35b-a3b-low-opencode/paris.mp4) · [html](generations/qwen4-35b-a3b-low-opencode/paris.html) · [notes](generations/qwen4-35b-a3b-low-opencode/NOTES.md) |
| [Qwen4-35B-A3B (off)](generations/qwen4-35b-a3b-off-opencode/) | <img src="generations/qwen4-35b-a3b-off-opencode/stills/start.png" width="260" alt="Qwen4-35B-A3B off, first still"> | OpenCode (T3 Code) | off | 4m 33s | [video](generations/qwen4-35b-a3b-off-opencode/paris.mp4) · [html](generations/qwen4-35b-a3b-off-opencode/paris.html) · [notes](generations/qwen4-35b-a3b-off-opencode/NOTES.md) |

All four runs executed sequentially on the same local `Qwen4-35B-A3B-Q4_K_M` (`llama.cpp` + MTP draft model, 256K context) on an NVIDIA GeForce RTX 5090, with verbatim `prompt.md` and zero hints. (`xhigh` paused once during its final render to ask whether to proceed; `off` paused after 27 s to ask whether to proceed with video rendering; both were answered with a plain proceed confirmation and no hints.)

| | xhigh | high | low | off |
|---|---|---|---|---|
| Build time | 21m 20s | 25m 25s | 20m 54s | 4m 33s |
| Inference turns | 122 | 111 | 88 | 38 |
| Generated tokens | 158,622 | 127,550 | 113,221 | 38,376 |
| Avg gen speed | 135.0 tok/s | 136.7 tok/s | 142.6 tok/s | 172.0 tok/s |
| Peak context | 211,901 | 175,162 | 155,426 | 55,132 |
| three.js | 0.170.0 | 0.170.0 | 0.160.0 | 0.164.0 |
| HTML size | 1,555 lines (69.7 KB) | 1,119 lines (49.6 KB) | 1,190 lines (53.5 KB) | 345 lines (11.3 KB) |
| MP4 size | 6.10 MB | 5.27 MB | 9.06 MB | 4.54 MB |

## Not in the repo

- `node_modules` folders (`npm install` restores `playwright-core` from each generation's `package.json`).
- Raw 420-frame PNG dumps (`frames/`) and scratch preview/close-up renders.
- Local paths in copied text files are replaced with `<this folder>`.
