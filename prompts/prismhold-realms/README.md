# Prismhold: Realms

[`prompt.md`](prompt.md) asks a coding agent to continue **Prismhold**, an original voxel survival-sandbox game in one self-contained three.js HTML file. In the original, the player switches the whole world between twelve visual styles ("Lenses"). Realms turns that switch into geography: the world is divided into biome-like realms, each permanently drawn in one Lens, so walking across a border changes the art style pixel by pixel. The prompt also asks for a 90-second 1080p60 trailer with a soundtrack synthesized in code, a realm atlas and a border matrix. Three.js is the only dependency; there are no models, textures or audio files.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next)](generations/sonnet-5.6-next/) | <img src="generations/sonnet-5.6-next/thumbnail.png" width="180" alt="Sonnet 5.6 (next): an aerial view where five realms in five different Lenses meet"> | Claude Code (T3 Code) | xhigh | 6 h 38 min | [video](generations/sonnet-5.6-next/prismhold-realms_share.mp4) · [html](generations/sonnet-5.6-next/prismhold-realms.html) · [notes](generations/sonnet-5.6-next/NOTES.md) · [features](generations/sonnet-5.6-next/FEATURES.md) · [atlas](generations/sonnet-5.6-next/realm_atlas.png) · [border matrix](generations/sonnet-5.6-next/border_matrix.png) · [contact sheet](generations/sonnet-5.6-next/contact_sheet.jpg) |

The generation was built entirely by Sonnet 5.6 (next) from `prompt.md`. The agent continued the earlier Prismhold game, also built by Sonnet 5.6 (next). [`generation.json`](generations/sonnet-5.6-next/generation.json) has the details.

The source is in [`src/`](generations/sonnet-5.6-next/src/). [`build.js`](generations/sonnet-5.6-next/build.js) joins it into `prismhold-realms.html`, and the agent's [`NOTES.md`](generations/sonnet-5.6-next/NOTES.md) lists the render commands. `prismhold-realms_share.mp4` is the agent's trailer re-encoded to fit GitHub's 100 MB limit. The stills are stored as JPEG to keep the repo small.
