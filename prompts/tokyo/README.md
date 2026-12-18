# Tokyo

[`prompt.md`](prompt.md) asks a coding agent for an ultra-detailed voxel diorama of Tokyo on a floating sky island in sunny late-morning light. Mount Fuji rises at the back while the Sumida River crosses the island and pours off both edges as waterfalls, flanked by six floating islets, Tokyo Skytree, Tokyo Tower, Sensō-ji Temple, Shibuya Crossing, the Imperial Palace, Rainbow Bridge, Meiji Shrine, an elevated Shinkansen loop, Japanese gardens, and animated city life.

Each generation delivers:

- `tokyo.html`: one self-contained three.js page. It plays the loop live, and with `?render=1` it exposes `window.renderAt(t)` to render any moment deterministically with `renderAt(12)` matching `renderAt(0)`.
- `tokyo.mp4`: a seamless loop, 1080×1080 at 30 fps and exactly 12 seconds (360 frames).
- `stills/`: 3–4 PNG frames from the finished video.
- `NOTES.md`: the agent's notes on what it built, how it rendered the video, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## December 18, 2026 generation

| Generation | First still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Gemini Helium (xhigh)](generations/gemini-helium-xhigh-antigravity/) | <img src="generations/gemini-helium-xhigh-antigravity/stills/tokyo_00s.png" width="220" alt="Gemini Helium xhigh Tokyo, first still"> | Antigravity (T3 Code) | xhigh | 11m 58s | [video](generations/gemini-helium-xhigh-antigravity/tokyo.mp4) · [html](generations/gemini-helium-xhigh-antigravity/tokyo.html) · [notes](generations/gemini-helium-xhigh-antigravity/NOTES.md) |

Gemini Helium (`gemini-helium-xhigh`) ran at `xhigh` effort through Antigravity (T3 Code) on December 18, 2026, concurrently with Paris 1888 and Blockworld HDR Infinite on an NVIDIA GeForce RTX 5090. It built the 2,743-line single-file diorama (`three@0.174.0`) and rendered the seamlessly looping 1080×1080 MP4 (CRF 16, `12.34 MiB`) in **11m 58s** over 25 model steps (`214,941` uncached input, `4,152,586` cache reads, `185,101` output = `4.55M` total tokens) with no follow-up messages.

## Side by side

[`comparison.mp4`](comparison.mp4) plays all four local `Qwen4-35B-A3B` reasoning-effort runs in a 2×2 grid (1200×1200, 30 fps, 12 s): `xhigh` and `high` on top, `low` and `off` below. This is its frame at 6 s:

<img src="comparison.png" width="760" alt="Four Qwen4-35B-A3B Tokyo dioramas in a 2x2 grid: xhigh and high on top, low and off below">

## Generations

| Generation | First still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Qwen4-35B-A3B (xhigh)](generations/qwen4-35b-a3b-xhigh-opencode/) | <img src="generations/qwen4-35b-a3b-xhigh-opencode/stills/frame1.png" width="220" alt="Qwen4-35B-A3B xhigh, first still"> | OpenCode (local) | xhigh | 25m 54s | [video](generations/qwen4-35b-a3b-xhigh-opencode/tokyo.mp4) · [html](generations/qwen4-35b-a3b-xhigh-opencode/tokyo.html) · [notes](generations/qwen4-35b-a3b-xhigh-opencode/NOTES.md) |
| [Qwen4-35B-A3B (high)](generations/qwen4-35b-a3b-high-opencode/) | <img src="generations/qwen4-35b-a3b-high-opencode/stills/still_1_start_t0.png" width="220" alt="Qwen4-35B-A3B high, first still"> | OpenCode (T3 Code) | high | 41m 01s | [video](generations/qwen4-35b-a3b-high-opencode/tokyo.mp4) · [html](generations/qwen4-35b-a3b-high-opencode/tokyo.html) · [notes](generations/qwen4-35b-a3b-high-opencode/NOTES.md) |
| [Qwen4-35B-A3B (low)](generations/qwen4-35b-a3b-low-opencode/) | <img src="generations/qwen4-35b-a3b-low-opencode/stills/t0.png" width="220" alt="Qwen4-35B-A3B low, first still"> | OpenCode (T3 Code) | low | 41m 20s | [video](generations/qwen4-35b-a3b-low-opencode/tokyo.mp4) · [html](generations/qwen4-35b-a3b-low-opencode/tokyo.html) · [notes](generations/qwen4-35b-a3b-low-opencode/NOTES.md) |
| [Qwen4-35B-A3B (off)](generations/qwen4-35b-a3b-off-opencode/) | <img src="generations/qwen4-35b-a3b-off-opencode/stills/final_t0.png" width="220" alt="Qwen4-35B-A3B off, first still"> | OpenCode (T3 Code) | off | 25m 45s | [video](generations/qwen4-35b-a3b-off-opencode/tokyo.mp4) · [html](generations/qwen4-35b-a3b-off-opencode/tokyo.html) · [notes](generations/qwen4-35b-a3b-off-opencode/NOTES.md) |

All four runs executed sequentially on the same local `Qwen4-35B-A3B-Q4_K_M` (`llama.cpp` + MTP draft model, 256K context) on an NVIDIA GeForce RTX 5090, with verbatim `prompt.md` and zero hints or intervention.

| | xhigh | high | low | off |
|---|---|---|---|---|
| Build time | 25m 54s | 41m 01s | 41m 20s | 25m 45s |
| Inference turns | 113 | 160 | 240 | 345 |
| Generated tokens | 123,675 | 158,884 | 169,567 | 147,707 |
| Avg gen speed | 141.2 tok/s | 129.4 tok/s | 137.2 tok/s | 140.6 tok/s |
| Peak context | 167,232 | 224,446 | 222,909 | 221,686 |
| three.js | 0.160.0 | 0.160.0 | 0.160.0 | 0.160.0 |
| HTML size | 1,285 lines (57.4 KB) | 1,829 lines (74.2 KB) | 2,185 lines (99.4 KB) | 1,490 lines (60.7 KB) |
| MP4 size | 6.19 MB | 6.43 MB | 7.80 MB | 11.73 MB |

## Not in the repo

- `node_modules` folders (`npm install` restores `puppeteer-core` / `playwright-core` from each generation's `package.json`).
- Scratch debug/bisect scripts and intermediate preview renders.
- Local paths in copied text files are replaced with `<this folder>`.
