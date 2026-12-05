# Paris 1888

[`prompt.md`](prompt.md) asks a coding agent for a floating voxel diorama of Paris in 1888 with the Eiffel Tower under construction: dark reddish-brown wrought-iron lattice with real X-bracing, four curved legs and the first platform finished, the second level half built, a skeleton top section, wooden leg scaffolding, creeper cranes hoisting girders, glowing orange rivet sparks, Champ de Mars work yard, Haussmann buildings, the curving Seine with an arched bridge and smoking riverboat, and hundreds of tiny animated voxel people under warm late-afternoon sun.

Each generation delivers:

- `paris.html`: one self-contained three.js page. Opened normally it plays live, and `window.renderAt(t)` poses and renders any moment deterministically.
- `paris.mp4`: 1280×720 at 30 fps, exactly 14 seconds (420 frames).
- `stills/`: 3–5 PNG frames from the finished video.
- `NOTES.md`: the agent's notes on what it built, how it rendered the video, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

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
