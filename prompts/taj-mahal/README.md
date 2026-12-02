# Taj Mahal

[`prompt.md`](prompt.md) asks a coding agent for a voxel diorama of Agra in 1653, the year the Taj Mahal was finished, on a floating island in the sky. The Taj stands on the bank of the Yamuna with its charbagh garden, reflecting pool, great gate, mosque and twin. Agra Fort sits upriver, and around them is a dense city of havelis, a bazaar and the Jama Masjid. The prompt is specific about the hero: an onion dome on a tall drum with a lotus crown and gold finial, four domed kiosks, four minarets, arched recesses and true symmetry, all mirrored in the pool. Hundreds of tiny people, a royal elephant procession, boats, kites and birds move while the camera orbits about 25° and pushes in, in warm early-morning light.

Each generation delivers:

- `taj.html`: one self-contained three.js page. It plays the animation live, and `window.renderAt(t)` renders any moment exactly.
- `taj.mp4`: 1280×720 at 30 fps, exactly 14 seconds (420 frames).
- `stills/`: three or four frames from the finished video.
- `NOTES.md`: the agent's notes on what it built, how it rendered the video, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Side by side

[`comparison.mp4`](comparison.mp4) plays the four videos in a 2×2 grid (1920×1080, 30 fps, 14 s). The labels give each agent's own build-time figure. This is its frame at 7 s:

<img src="comparison.png" width="800" alt="The four Agra dioramas in a 2x2 grid: Ergo 1.0 and Opus 5.5 on top, GPT-6.2 Astra and GPT-6.2 Sol below">

## Generations

| Generation | First frame | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Opus 5.5 (Claude Code)](generations/opus-5.5-claude-code/) | <img src="generations/opus-5.5-claude-code/stills/frame_000.png" width="260" alt="Opus 5.5 (Claude Code), first frame"> | Claude Code (T3 Code) | xhigh | 83 min | [video](generations/opus-5.5-claude-code/taj.mp4) · [html](generations/opus-5.5-claude-code/taj.html) · [notes](generations/opus-5.5-claude-code/NOTES.md) |
| [GPT-6.2 Astra (Codex)](generations/gpt-6.2-astra-codex/) | <img src="generations/gpt-6.2-astra-codex/stills/01-yamuna-bend.png" width="260" alt="GPT-6.2 Astra (Codex), first frame"> | Codex (T3 Code) | xhigh | 19 min | [video](generations/gpt-6.2-astra-codex/taj.mp4) · [html](generations/gpt-6.2-astra-codex/taj.html) · [notes](generations/gpt-6.2-astra-codex/NOTES.md) |
| [GPT-6.2 Sol (Codex)](generations/gpt-6.2-sol-codex/) | <img src="generations/gpt-6.2-sol-codex/stills/00-opening.png" width="260" alt="GPT-6.2 Sol (Codex), first frame"> | Codex (T3 Code) | xhigh | 15 min | [video](generations/gpt-6.2-sol-codex/taj.mp4) · [html](generations/gpt-6.2-sol-codex/taj.html) · [notes](generations/gpt-6.2-sol-codex/NOTES.md) |
| [Ergo 1.0 (OpenRouter, one-shot)](generations/ergo-1.0-openrouter/) | <img src="generations/ergo-1.0-openrouter/stills/taj_01.png" width="260" alt="Ergo 1.0 (OpenRouter, one-shot), first frame"> | none: API, no tools | xhigh | about 6 min of generation | [video](generations/ergo-1.0-openrouter/taj.mp4) · [html](generations/ergo-1.0-openrouter/taj.html) · [notes](generations/ergo-1.0-openrouter/NOTES.md) · [run log](generations/ergo-1.0-openrouter/RUN-LOG.md) |

Build time is wall-clock time from sending the prompt to the agent's final reply. Ergo is the exception: it is the time the model spent generating over two calls (10 minutes wall-clock, including one repair turn). Each generation's `generation.json` has the full timeline, the renderer, the video stats and the setup details.

| | Opus 5.5 | GPT-6.2 Astra | GPT-6.2 Sol | Ergo 1.0 |
|---|---|---|---|---|
| three.js | 0.170.0 | 0.170.0 | 0.170.0 | 0.170.0 |
| Code | 2,912 lines in 12 source files | 563-line HTML | 1,547-line HTML | 1,195-line HTML |
| People | about 1,250 | 311 | more than 400 | "hundreds" (not counted) |
| Final render (420 frames) | 238 s | 57 s | 48 s | 102 s, with its own script run by the operator |
| Video size | 24.6 MB | 9.5 MB | 12.2 MB | 5.8 MB |
| CRF | 16 | 17 | 17 | 17 |
| Repeated frame renders | byte-identical | byte-identical | byte-identical | not checked |

**How the runs were set up.**
- **The prompt:** an orchestrating Claude Opus 5.5 session wrote it at the repo owner's request, modeled on the owner's Paris 1888 demo prompt. It was saved as the `demo-taj` skill a few minutes before the runs.
- **Starting the agent runs:** that session started Opus, Astra and Sol as delegated tasks with no history from the session. Each got `prompt.md` word for word with its output folder filled in. T3 Code put one line in front: "Act as the implementation sub-agent for this task."
- **Timing:** the three agents started within a minute of each other, on the same PC with an NVIDIA GeForce RTX 5090, so they shared the GPU.
- **Effort:** the owner asked for Ergo on "extra high". The session ran the other three at xhigh too, to keep the comparison even.
- **Ergo:** OpenRouter's only Ergo endpoint does not support tool use, so no agent harness could run it. It got the same prompt through the API with a short system note, answered in one reply, and had one repair turn with error text only. It never saw a render or ran a command. See [its section](#ergo-10-openrouter-one-shot) and [`RUN-LOG.md`](generations/ergo-1.0-openrouter/RUN-LOG.md).

The setups differ in ways that matter for a comparison:
- **Skills:** all three agents opened the installed `demo-taj` skill in their first minute. Its prompt text is the same as `prompt.md`, and it adds run steps such as the output-folder naming and reporting the build time. Ergo had no skills or tools.
- **Follow-ups:** none of the three agents got one. Opus hit its output token limit once, about 27 minutes in, and Claude Code sent its own automatic resume message. Ergo's one repair turn is quoted in its `generation.json`.
- **Model checks:** the session logs report `claude-opus-5-5`, `gpt-6.2-astra` and `gpt-6.2-sol` on every turn. OpenRouter reported `amazon/ergo-1.0`, served by Amazon Bedrock.
- **Independence:** none of the session records show web searches, subagents, or access to another generation's folder.

## Opus 5.5 (Claude Code)

The most detailed scene of the four, and the slowest run. The island floats over a sea of pink morning cloud. The Yamuna bends in a horseshoe around the city and pours off the island's edge as a waterfall. The Taj complex is built on a finer half-unit voxel grid. It has the great gate with bamboo scaffolding on one bay, the mosque and its twin, and a charbagh with 21 fountains. The city has about 350 havelis, the striped-domed Jama Masjid and the fort with its palace pavilions. About 1,250 people work in ten poses, five painted elephants lead the procession and 50 paper kites fly on sagging strings. The camera ends close in over the great gate and the garden.

The agent wrote its own voxel engine on three.js: two face-culled grids with about a million faces and baked ambient occlusion, and rounded voxel edges done in the shader. It adds planar reflections for the river and the pool, boat wakes in the water shader, an 8192 px shadow map, bloom and ACES. Rendering the same moment in two browser sessions gave byte-identical images.

In its final reply the agent lists two weak spots:
- The marble reads warm white rather than strongly pink-gold.
- The elephants are only about 15 px tall in the video, and under the low sun their lower bodies sit in their own shadow.

The code is in [`src/`](generations/opus-5.5-claude-code/src/) (12 files) and [`render/`](generations/opus-5.5-claude-code/render/). `node build.mjs` in `render/` builds the HTML and `node render.mjs video ../taj.mp4` renders the video. Its live loop keeps running unless the page is opened with `?capture=1`, which its render script does. See [`NOTES.md`](generations/opus-5.5-claude-code/NOTES.md).

## GPT-6.2 Astra (Codex)

The brightest and most colourful city, in 19 minutes. The monuments and the river bend are pulled close together at miniature scale, which the agent says is deliberate, so the whole city stays in view for the full shot. The Taj has a patterned onion dome with a lotus crown and gold finial, four chhatris and ringed minarets. The fort, the Jama Masjid and the paired sandstone prayer halls frame it. A four-elephant procession heads for the great gate, a striped-canopy barge passes the ghats, and kites fly over 64 havelis and 311 people.

The scene is one 563-line HTML file with 28,053 geometry instances from seeded construction. A second camera renders the reflection in the garden pools. Lighting uses variance shadow maps, contact shadows, SSAO, restrained bloom and ACES. Its notes list no weak spots.

The capture script is [`capture.cjs`](generations/gpt-6.2-astra-codex/capture.cjs), run as `node capture.cjs` after the `npm install` line in [`NOTES.md`](generations/gpt-6.2-astra-codex/NOTES.md).

## GPT-6.2 Sol (Codex)

The fastest run, at 15 minutes. Everything the prompt lists is there and easy to read: the Taj with its dome, kiosks and minarets, the reflecting pool, the great gate, Agra Fort, the striped domes of the Jama Masjid, a bazaar and the boat bridge. The Yamuna wraps around most of the island. More than 400 people fill the gardens, ghats, bridge, bazaar and boats. The buildings are plainer than Opus's and Astra's, with fewer small details.

The scene is one 1,547-line HTML file. It builds arches by extrusion, the domes from faceted profiles and the rest from instanced bevelled blocks, with the rock strata and riverbed on a voxel grid. An orthographic mirror pass reflects the Taj in the garden pool, and the pool rim and great gate crop the reflection as the camera moves. Its notes list no weak spots.

The capture script is [`render.mjs`](generations/gpt-6.2-sol-codex/render.mjs). The commands are in [`NOTES.md`](generations/gpt-6.2-sol-codex/NOTES.md).

## Ergo 1.0 (OpenRouter, one-shot)

The weakest result, from a very different setup. OpenRouter's only endpoint for `amazon/ergo-1.0` takes text only and does not support tool use, so Ergo could not write files, run code or look at its renders. It got `prompt.md` through the API with a system note saying the operator would save its files and render them, and it wrote `taj.html`, a capture script and its notes in one reply. That page did not load because of a typo in its own code (`0x1653a6ra` is not a hex number). One repair turn sent back only the error text, and Ergo returned a corrected file. The operator then ran Ergo's own capture script unchanged. The three calls cost about $0.27 in all.

The video shows a stepped, pyramid-like dome instead of an onion dome, under a heavy sepia haze. No water is visible, although its notes describe the Yamuna, ghats and a bridge of boats. The fort walls, the bazaar awnings, the gate, the cypresses and the city blocks are there.

The folder keeps the whole exchange:
- [`transcript/`](generations/ergo-1.0-openrouter/transcript/): Ergo's declined first answer (before the system note mentioned rendering), its build reply, the repair feedback and its repair reply.
- [`harness/`](generations/ergo-1.0-openrouter/harness/): the script that sent the build request, and the exact repair request.
- [`taj.v1-oneshot.html`](generations/ergo-1.0-openrouter/taj.v1-oneshot.html): the first page, before the repair.
- [`RUN-LOG.md`](generations/ergo-1.0-openrouter/RUN-LOG.md): the operator's account of every step.

Ergo's capture script wrote the video and stills, then crashed on a scope bug (`gpu is not defined`), so the render section it meant to add to its `NOTES.md` is missing. `npm install` and `node capture.cjs` reproduce the video.

## Not in the repo

- `node_modules` folders. Each generation's notes give the `npm install` command that restores them.
- The agents' own scratch files: preview renders, debug frames and the like.
- All local paths in the copied text are replaced with `<this folder>`.
