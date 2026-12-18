# Abyssal Express (20 Agents)

Twenty agents build one 45-second 3D showcase for X together, in one folder: a 400 km/h transparent glass maglev bullet train (**ABYSSAL EXPRESS**) tears through an underwater glass tunnel across five distinct ocean biomes before spiraling straight out of the sea onto a golden sunset sky-bridge. [`CONTRACT.md`](CONTRACT.md) is the shared interface and clearance spec, and [`prompt.md`](prompt.md) holds the exact message given to every one of the 20 agents.

**How the swarm is structured.** Before launching the 20 agents simultaneously, the orchestrator scaffolds the frozen 5.4 km 3D track spline (`src/shared/track.js`), `CONTRACT.md`, `package.json`, `index.html`, `src/main.js`, `src/world/index.js`, and `tools/still.mjs` so every agent can build and verify GPU stills from second 0 with zero file collisions. Sixteen agents each own an exclusive visual module (train exterior, luxury panoramic cabin interior, glass tunnel, dual-sided ocean & breach, coral reef canyon, sunken armada, kelp cathedral, whale pod, volcanic vents & magma, Hadal Station underwater megacity, submersibles & machinery, 260 m bioluminescent Leviathan, jellyfish cathedral, abyssal trench monoliths, coastal sunset harbor, and cable-stayed sky viaduct with clouds and seabirds), while four agents own lighting/environment, camera/VFX/post/cues, synthesized soundtrack/foley, and Producer QA & final render.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Gemini Helium (xhigh, 20 agents)](generations/gemini-helium-xhigh-20agents-antigravity/) | <img src="generations/gemini-helium-xhigh-20agents-antigravity/thumbnail.png" width="260" alt="Gemini Helium 20 agents, Abyssal Express in Hadal Station"> | Antigravity (T3 Code), 20 agents | xhigh | 42m 20s *(10m 32s for all 19 build/film/audio agents)* | [video](generations/gemini-helium-xhigh-20agents-antigravity/abyssal_express_share.mp4) · [notes](generations/gemini-helium-xhigh-20agents-antigravity/NOTES.md) · [source](generations/gemini-helium-xhigh-20agents-antigravity/src/) · [team notes](generations/gemini-helium-xhigh-20agents-antigravity/TEAM.md) · [contact sheet](generations/gemini-helium-xhigh-20agents-antigravity/contact_sheet.jpg) |

Build time is wall-clock time from launching all 20 agents to Producer's final reply. Across all 20 agents, the run used **82.64 million tokens** (`3.95M` uncached input, `76.81M` cache reads, `1.88M` output) over `695` model steps. [`generation.json`](generations/gemini-helium-xhigh-20agents-antigravity/generation.json) has the full record.

## Gemini Helium (xhigh, 20 agents)

The finished film is **45.0 s** at `1080×1350` (4:5) and `60 fps` (`2,700` frames, `0` console errors across all 16 real world modules + lighting + film + 49-cue procedural soundtrack mastered to `-14.1 LUFS`, `-3.3 dBTP`, max `2/s` full-screen flashes). It opens in a sunlit coral canyon past a 17th-century galleon and sunken dreadnought, cuts inside the panoramic glass cabin as a humpback whale and calf glide inches overhead through a kelp cathedral, plunges into volcanic lava fissures and **Hadal Station** (`DEPTH -310M`), locks the cockpit HUD (`-343 m`) onto a 260 m bioluminescent Leviathan surrounded by neon jellyfish, rockets up a helical glass tower straight through the ocean surface at `37.5 s`, and finishes along a golden sunset cable-stayed sky-bridge toward a coastal skyline.

<img src="generations/gemini-helium-xhigh-20agents-antigravity/stills/03_whale_cabin_pov_13p35s.png" width="49%" alt="Inside-cabin panoramic view looking up at humpback whale and calf"> <img src="generations/gemini-helium-xhigh-20agents-antigravity/stills/06_leviathan_cabin_pov_29p4s.png" width="49%" alt="Cockpit HUD and 260 m bioluminescent Leviathan passing over the glass tunnel">

<img src="generations/gemini-helium-xhigh-20agents-antigravity/stills/04_hadal_megacity_21p5s.png" width="49%" alt="Hadal Station underwater megacity and lava fissures"> <img src="generations/gemini-helium-xhigh-20agents-antigravity/stills/08_sunset_harbor_title_42p5s.png" width="49%" alt="Golden sunset sky-bridge and ABYSSAL EXPRESS title">
