# Every Note Is a Collision

[`prompt.md`](prompt.md) asks a coding agent for a 45-second performance film of a machine orchestra in one self-contained three.js HTML page. Steel balls fire from a brass launcher turret, fly through the air and strike tuned instruments: marimba, glockenspiel staircase, tubular bells, drums and more. Every sound in the film is synthesized from the collision events of the agent's own physics simulation, so when, where and how hard a ball hits decides the note. Three.js is the only dependency; there are no audio files or physics libraries.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next)](generations/sonnet-5.6-next/) | <img src="generations/sonnet-5.6-next/thumbnail.png" width="180" alt="Sonnet 5.6 (next): the Brass Orrery machine orchestra mid-performance"> | Claude Code (T3 Code) | xhigh | 2 h 15 min | [video](generations/sonnet-5.6-next/orchestra.mp4) · [html](generations/sonnet-5.6-next/orchestra.html) · [notes](generations/sonnet-5.6-next/NOTES.md) · [score vs collisions](generations/sonnet-5.6-next/score_vs_collisions.png) · [contact sheet](generations/sonnet-5.6-next/contact_sheet.jpg) |

The generation was built entirely by Sonnet 5.6 (next) from `prompt.md`. [`generation.json`](generations/sonnet-5.6-next/generation.json) has the details.

The source is in [`src/`](generations/sonnet-5.6-next/src/). [`tools/build.mjs`](generations/sonnet-5.6-next/tools/build.mjs) joins it into `orchestra.html`, and the agent's [`NOTES.md`](generations/sonnet-5.6-next/NOTES.md) lists the render commands. The agent's checks are in [`qa/`](generations/sonnet-5.6-next/qa/).
