# Ferrari

[`prompt.md`](prompt.md) asks a coding agent for a photoreal 3D mid-engine Ferrari berlinetta (exterior, full driver-focused cockpit, and visible glass-deck engine bay) in one self-contained three.js HTML file, plus a 30-second 1080×1080 60 fps studio cinematic — modeled on the [BMW](../bmw/) studio showcase contract.

Each generation delivers:

- `ferrari.html`: one self-contained three.js showroom page (interactive Exterior ↔ Interior ↔ Engine Bay views, five Ferrari paint choices, autoplay cinematic, and deterministic `window.renderFrame(t)` render mode).
- `ferrari.mp4`: 1080×1080 at 60 fps, exactly 30.0 seconds (1,800 frames), silent.
- `stills/`: 4–6 PNG frames from the finished film (hero exterior, detail macros, engine bay, interior cockpit).
- `NOTES.md`: the agent's notes on what it built, how it rendered the video, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | First still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Gemini Helium (xhigh)](generations/gemini-helium-xhigh-antigravity/) | <img src="generations/gemini-helium-xhigh-antigravity/stills/01_hero_exterior.png" width="260" alt="Gemini Helium xhigh Ferrari, hero exterior"> | Antigravity (T3 Code) | xhigh | 24m 47s | [video](generations/gemini-helium-xhigh-antigravity/ferrari.mp4) · [html](generations/gemini-helium-xhigh-antigravity/ferrari.html) · [notes](generations/gemini-helium-xhigh-antigravity/NOTES.md) |

- **Gemini Helium (`gemini-helium-xhigh`)** built a 2,444-line single-file showroom (`136 KB`) and rendered the 1,800-frame supersampled (`2160×2160` → `1080×1080`) 60 fps MP4 (`27.09 MB`, CRF 16) in **24m 47s** over 52 model steps (`300,561` uncached input, `11,118,982` cache reads, `206,605` output = `11.63M` total tokens) on an NVIDIA GeForce RTX 5090. Highlights include the procedural carbon-fibre steering wheel with glowing shift LEDs and central yellow tachometer telemetry cluster, the visible glass-deck engine bay (crinkle-red plenums, carbon airbox, stainless X-brace, braided hoses), forged 5-twin-spoke wheels with yellow calipers, and dark Maranello studio floor reflections; the main exterior flaw is a slightly boxy/faceted crease on the lower front bumper corner.

<img src="generations/gemini-helium-xhigh-antigravity/stills/04_engine_bay.png" width="49%" alt="Mid-mounted engine bay under rear glass deck"> <img src="generations/gemini-helium-xhigh-antigravity/stills/05_interior_cockpit.png" width="49%" alt="Driver cockpit with yellow tachometer and carbon steering wheel">
