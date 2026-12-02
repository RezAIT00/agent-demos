# Photoreal Ship

[`prompt.md`](prompt.md) asks a coding agent for **Storm Petrel**: a photorealistic three-masted sailing ship on the open ocean, in one self-contained three.js HTML page. It is detailed down to the last rope, with a full interior you can walk through. The weather runs from calm to fog to a full gale and back, and day turns to night. The deliverables include a 60-second cinematic film with a soundtrack synthesized in code. Three.js is the only dependency; there are no models, textures or audio files.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next)](generations/sonnet-5.6-next/) | <img src="generations/sonnet-5.6-next/thumbnail.png" width="180" alt="Sonnet 5.6 (next): Storm Petrel under full sail at dawn"> | Claude Code (T3 Code) | xhigh | 4 h 51 min | [video](generations/sonnet-5.6-next/ship_share.mp4) · [html](generations/sonnet-5.6-next/ship.html) · [notes](generations/sonnet-5.6-next/NOTES.md) · [contact sheet](generations/sonnet-5.6-next/contact_sheet.jpg) |

The generation was built entirely by Sonnet 5.6 (next) from `prompt.md`. One short note during the build asked it to leave out the crew and add even more detail, so the film has no people. [`generation.json`](generations/sonnet-5.6-next/generation.json) has the details.

The source is in [`src/`](generations/sonnet-5.6-next/src/). [`tools/build.mjs`](generations/sonnet-5.6-next/tools/build.mjs) joins it into `ship.html`, and the agent's [`NOTES.md`](generations/sonnet-5.6-next/NOTES.md) lists the render commands. `ship_share.mp4` is the agent's film re-encoded to fit GitHub's 100 MB limit.
