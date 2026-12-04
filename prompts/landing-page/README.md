# Animated Landing Page (Light ↔ Dark Transition)

[`prompt.md`](prompt.md) asks a coding agent to design and build a compact, museum-grade animated landing page for an original tangible product or atelier (no generic AI SaaS tropes or long scroll pages), featuring a living interactive centerpiece and a signature radial Light ↔ Dark mode transition where both the editorial palette and the centerpiece itself morph across an expanding wave.

Each generation delivers:

- `index.html`: a self-contained, zero-build-step interactive landing page (works directly from `file://`, toggleable by click or `T`).
- `stills/`: `light.png`, `dark.png`, and `transition.png` (caught mid-wave).
- `showcase.mp4`: a 10–14 s 1080p showcase video demonstrating live motion, interaction, and Light ↔ Dark transitions.
- `NOTES.md`: design concept, palettes, typography, transition mechanics, and capture verification.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Sonnet 5.6 (next) vs Opus 5.5

[`comparison.mp4`](comparison.mp4) stacks **Sonnet 5.6 (next)** (*Sidera*) above **Opus 5.5** (*Hesper Nº 1*) at 1080×1312, 60 fps, 14 s. This is its frame at 6 s:

<img src="comparison.png" width="540" alt="Sonnet 5.6 (next) Sidera stacked above Opus 5.5 Hesper No. 1">

[`comparison-3way.mp4`](comparison-3way.mp4) (1920×1168, 60 fps, 14 s) also includes the local **Qwen4-35B-A3B** (`xhigh`, 10m 30s) run alongside both Claude runs ([preview](comparison-3way.png)).

## Generations

| Generation | Light / Mid-Transition / Dark | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next)](generations/sonnet-5.6-next/) — *Sidera* | <img src="generations/sonnet-5.6-next/stills/light.png" width="180" alt="Sidera light"> <img src="generations/sonnet-5.6-next/stills/transition.png" width="180" alt="Sidera transition"> <img src="generations/sonnet-5.6-next/stills/dark.png" width="180" alt="Sidera dark"> | Claude Code (T3 Code) | xhigh | 1h 10m 08s | [video](generations/sonnet-5.6-next/showcase.mp4) · [html](generations/sonnet-5.6-next/index.html) · [notes](generations/sonnet-5.6-next/NOTES.md) |
| [Opus 5.5 (Claude Code)](generations/opus-5.5-claude-code/) — *Hesper Nº 1* | <img src="generations/opus-5.5-claude-code/stills/light.png" width="180" alt="Hesper light"> <img src="generations/opus-5.5-claude-code/stills/transition.png" width="180" alt="Hesper transition"> <img src="generations/opus-5.5-claude-code/stills/dark.png" width="180" alt="Hesper dark"> | Claude Code (T3 Code) | xhigh | 1h 13m 38s | [video](generations/opus-5.5-claude-code/showcase.mp4) · [html](generations/opus-5.5-claude-code/index.html) · [notes](generations/opus-5.5-claude-code/NOTES.md) |
| [Qwen4-35B-A3B (local)](generations/qwen4-35b-a3b-opencode/) — *Lunarium No. 4* | <img src="generations/qwen4-35b-a3b-opencode/stills/light.png" width="180" alt="Lunarium light"> <img src="generations/qwen4-35b-a3b-opencode/stills/transition.png" width="180" alt="Lunarium transition"> <img src="generations/qwen4-35b-a3b-opencode/stills/dark.png" width="180" alt="Lunarium dark"> | OpenCode (T3 Code) | xhigh | 10m 30s | [video](generations/qwen4-35b-a3b-opencode/showcase.mp4) · [html](generations/qwen4-35b-a3b-opencode/index.html) · [notes](generations/qwen4-35b-a3b-opencode/NOTES.md) |

| | Sonnet 5.6 (next) | Opus 5.5 | Qwen4-35B-A3B (local) |
|---|---|---|---|
| Concept | *Sidera* — Equinox Armillary | *Hesper Nº 1* — Heliolunar Astrolabe | *Lunarium No. 4* — Kinetic Desk Instrument |
| Build time | 1h 10m 08s | 1h 13m 38s | 10m 30s |
| Centerpiece | Custom 3D WebGL2 brass / blued-steel armillary sphere | Live Canvas 2D astronomical projection (46°12′ N, 15 stars, cursor-lit brass) | Canvas 2D precessing armillary rings + sun/moon eclipse |
| Transition | 2.15 s radial astrolabe wavefront with degree ticks splitting text, UI & 3D WebGL lighting along one edge | 1.75 s circular degree-ring wave masking live redrawn canvas against frozen old layer | 1.05 s glowing golden wavefront ring from toggle; sun eclipses into crescent moon |
| HTML size | 2,398 lines (109.6 KB) | 1,229 lines (80.9 KB) | 680 lines (32.1 KB) |
| Showcase video | 1920×1080 · 60 fps · 14.0 s (31.1 MB) | 1920×1080 · 60 fps · 13.5 s (13.9 MB) | 1920×1080 · 30 fps · 13.93 s (7.08 MB) |

`Sonnet 5.6 (next)` ran on `claude-sonnet-5-5` (`xhigh`) after confirming routing (`Print reasoning effort (number)` → `15`) in the same session. Both Claude runs ran in parallel on the same PC (NVIDIA GeForce RTX 5090). `Qwen4-35B-A3B` ran locally via `llama-server` (`Q4_K_M` + MTP draft) with an extra execution-hygiene bullet advising modular `src/` files + `build.js` to stay within OpenCode's 8,192-token per-turn cap.

## Not in the repo

- `node_modules` folders (`npm install` restores `playwright-core` from `package.json`).
- Scratch debug/review screenshot folders (`capture/_review/` from the Sonnet run).
- Local paths in copied text files are replaced with `<this folder>`.
