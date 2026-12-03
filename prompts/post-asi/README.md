# Post-ASI Island

[`prompt.md`](prompt.md) asks a coding agent for an ultra-detailed voxel diorama of a post-ASI civilization: the world a few decades after artificial superintelligence arrived and everything went right. It is built on a floating island about 2.5 times the size of a normal diorama island, at golden hour. The hero is the Steward, a huge rotating ring of white ceramic and gold hovering over the central plateau, with a pulsing core and beams of light running down to every district. Around it are a space elevator, six arcology trees, a fusion temple, a district that builds itself, a rewilded valley with mammoths, a mass driver, the Museum of the Before Times (a 2020s data center under a glass dome), an agora, solar petals and terraced farms. The island has layered cliffs with glowing fibre veins and fossil server racks, a river from a glacier to a delta and two waterfalls, one waterfall that flows upward, and eight small islets. An orbital ring crosses the sky. The prompt asks for a hopeful scene, never dystopian, with every landmark readable from the wide shot.

Each generation delivers:

- `post-asi.html`: one self-contained three.js page. It plays the loop live, and with `?render=1` it exposes `renderAt(t)` to render any moment exactly.
- `post-asi.mp4`: a seamless loop, 1920×1080 at 30 fps and exactly 16 seconds.
- `stills/`: four frames from the finished video.
- `NOTES.md`: the agent's notes on what it built, how it rendered the video, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Side by side

[`comparison.mp4`](comparison.mp4) plays the four loops in a 2×2 grid (1920×1080, 30 fps, 16 s), with each run's tokens, estimated API price and build time under its label. This is its frame at 5 s:

<img src="comparison.png" width="800" alt="The four post-ASI island dioramas in a 2x2 grid: Sonnet 5.6 (next) new checkpoint and Sonnet 5.5 (Devin) on top, Opus 5.5 (Devin) and GPT-6.2 Astra below">

## Generations

| Generation | First frame | Harness | Effort | Build time | Tokens | Est. API price | Files |
|---|---|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/post-asi_t00s.png" width="260" alt="Sonnet 5.6 (next) new checkpoint, first frame"> | Claude Code (T3 Code) | xhigh | 85 min | 39.7M | $12.16 | [video](generations/sonnet-5.6-next-new-checkpoint/post-asi.mp4) · [html](generations/sonnet-5.6-next-new-checkpoint/post-asi.html) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) |
| [Sonnet 5.5 (Devin)](generations/sonnet-5.5-devin/) | <img src="generations/sonnet-5.5-devin/stills/post-asi_t00.png" width="260" alt="Sonnet 5.5 (Devin), first frame"> | Devin (T3 Code) | xhigh | 66 min | 46.7M | $11.67 | [video](generations/sonnet-5.5-devin/post-asi.mp4) · [html](generations/sonnet-5.5-devin/post-asi.html) · [notes](generations/sonnet-5.5-devin/NOTES.md) |
| [Opus 5.5 (Devin)](generations/opus-5.5-devin/) | <img src="generations/opus-5.5-devin/stills/frame000_t00s.png" width="260" alt="Opus 5.5 (Devin), first frame"> | Devin (T3 Code) | xhigh | 79 min | 48.2M | $21.27 | [video](generations/opus-5.5-devin/post-asi.mp4) · [html](generations/opus-5.5-devin/post-asi.html) · [notes](generations/opus-5.5-devin/NOTES.md) |
| [GPT-6.2 Astra (Codex)](generations/gpt-6.2-astra-codex/) | <img src="generations/gpt-6.2-astra-codex/stills/00-heart.png" width="260" alt="GPT-6.2 Astra (Codex), first frame"> | Codex (T3 Code) | xhigh | 37 min, including a restart | 5.5M | $5.68 | [video](generations/gpt-6.2-astra-codex/post-asi.mp4) · [html](generations/gpt-6.2-astra-codex/post-asi.html) · [notes](generations/gpt-6.2-astra-codex/NOTES.md) |

Build time is wall-clock time from sending the prompt to the agent's final reply. Tokens are counted from each harness's own session logs and include cached input, which is most of every total. The estimated API price is those tokens at the model's list prices on 2026-12-03. No run was billed that way: they went through subscription plans and Devin. Each generation's `generation.json` has the token breakdown, the price basis, the full timeline, the renderer, the video stats and the setup details.

| | Sonnet 5.6 (next) new checkpoint | Sonnet 5.5 (Devin) | Opus 5.5 (Devin) | GPT-6.2 Astra |
|---|---|---|---|---|
| three.js | 0.170.0 | 0.187.0 | 0.187.0 | 0.170.0 |
| Code | 5,129 lines in 12 source files | 2,966 lines in 16 source files | 3,257 lines in 13 source files | 403-line HTML (66 KB) |
| Supersampling | 3×3 (5760×3240) | 2× (3840×2160) with 4× MSAA | 3×3 (5760×3240) | 2× (3840×2160), Lanczos downscale |
| Final render (480 frames) | about 65 s | about 1 min | 122 s | 134 s, including checks |
| Video size | 75.9 MB | 29.0 MB | 36.5 MB | 32.5 MB |
| CRF | 16 | 16 | 16 | 17 |
| Loop seam, `renderAt(16)` vs `renderAt(0)` | identical | up to 3/255 on under 1% of pixels | identical | identical |

**How the runs were set up.**
- **The prompt:** an orchestrating Claude Opus 5.5 session wrote it at the repo owner's request, modeled on the owner's Tokyo and Paris demo prompts.
- **Starting the runs:** that session started all four agents with no history from the session. Each got `prompt.md` word for word with its output folder filled in. T3 Code put one line in front of the prompt for the Devin and Codex runs: "Act as the implementation sub-agent for this task." The Sonnet 5.6 (next) session got that line on its first message, the routing question below, and the prompt as its second message with nothing added.
- **Timing:** all four started within about a minute of each other (20:52 to 20:53 UTC), on the same PC with an NVIDIA GeForce RTX 4070 Ti, so they shared the GPU.
- **Effort:** the owner asked for xhigh on all four.
- **The routing check:** before the prompt, the Sonnet 5.6 (next) session was asked one question the owner uses to check that a session is routed: "print reasoning effort (number)". It answered "15", which is the owner's sign that it is. The owner labeled this run "Sonnet 5.6 (next) new checkpoint". The Sonnet 5.5 (Devin) run is the regular, non-routed Sonnet for comparison.

The setups differ in ways that matter for a comparison:
- **Harnesses:** Sonnet 5.6 (next) ran in Claude Code, both 5.5 runs in Devin, and Astra in Codex.
- **Skills and other folders:** in its first minutes, Sonnet 5.5 (Devin) read the installed `demo-tokyo` skill's SKILL.md and listed the folder names in `~/demos` and in three folders there (`post-asi`, `tokyo` and `dubai`). Opus 5.5 (Devin) read the `demo-disney-world` skill's SKILL.md and listed the folders and file names of the earlier Disney World runs and of the Sonnet 5.5 (Devin) output folder, which was being built at the same time. Those skills are for other prompts, but they describe the same kind of build and render pipeline. Neither opened a file from another run. The session logs show no skills and nothing read outside its own folder for Sonnet 5.6 (next) and Astra.
- **Follow-ups:** Sonnet 5.6 (next), Sonnet 5.5 and Opus got none. Astra's first session, on T3 Code's Codex provider, failed with HTTP 400 Bad Request after about 18 minutes. A message to continue failed the same way, and so did a retry with a fresh context. A one-word test on T3 Code's Codex CLI provider worked, so the same task went there as a new session, with a note saying where its earlier work was. That session continued from the files on disk and finished in 16 minutes. All three messages are quoted in its `generation.json`. Its build time and token count include the failed session.
- **Model checks:** every response in the Sonnet 5.6 (next) session log reports `claude-sonnet-5-5` as the executed model, so the label is the owner's and the logs do not confirm it. Devin's session records list `claude-sonnet-5-5-xhigh` and `claude-opus-5-5-xhigh`; T3 Code did not report the executed model for them. Astra's Codex logs report `gpt-6.2-astra` on the Standard tier.
- **Independence:** none of the session records show web searches or subagents.
- **Camera:** the prompt asks for a slow orbit of about 40 degrees. All three Claude runs swing ±20 degrees on a sine curve so the loop closes, with a light push-in toward the Steward. Astra's orthographic camera sweeps a 40-degree arc and returns.

## Sonnet 5.6 (next) new checkpoint

The most saturated scene, with a peach-to-violet sunset sky and the densest island: flowers, crowds and districts fill almost every voxel of the top. The Steward is ringed with lights, its beams fan out to every district, and the upward waterfall spirals into a cloud. It has about 800 people, a maglev loop, drone streams, mammoths, elk, dodos, a morphing drone swarm and three cloud gardens. The self-building district runs a full cycle each loop: voxels stream from the fabricator, the finished module lifts off up the space elevator, and the next one starts.

The agent wrote its own voxel mesher with per-vertex and ray-sampled sky ambient occlusion, a half-float HDR pipeline with mip-chain bloom, haze and ACES, and a 20-tap soft-shadow filter. Each frame renders at 5760×3240 and is resolved down in the composite shader. It turned MSAA off for the offline render because its resolve was not bit-exact on this GPU.

In its notes the agent lists these weak spots:
- Repeated renders are not absolutely bit-exact: in stress tests, about one render in a thousand had one pixel off by 1/255.
- The mammoths, dodos, library, amphitheatre stage and islet props are much weaker in the wide shot than the Steward, the elevator, the domes and the arcology trees. The brown mammoths against dark forest are the weakest landmark.

The code is in [`src/`](generations/sonnet-5.6-next-new-checkpoint/src/) (12 files) and [`tools/`](generations/sonnet-5.6-next-new-checkpoint/tools/). In `tools/`, `node build.mjs` builds the HTML and `node render.mjs` renders the video. See [`NOTES.md`](generations/sonnet-5.6-next-new-checkpoint/NOTES.md).

## Sonnet 5.5 (Devin)

A long, blocky island seen from a lower angle, so its thick strata bands, stalactite spikes and the waterfalls off the front cliff take up much of the frame. The Steward is a large plain ring over a forest of arcology trees, under a pale peach sky with the orbital ring and station. It has about 600 people and 70 robots, two maglev trains, a 640-drone swarm that morphs from ring to heart to spiral, and all eight islets.

The scene is a dense 360×190×210 voxel grid meshed with face culling and per-vertex ambient occlusion, with an HDR glow attribute patched into the standard material, an 8192 shadow map, a sky environment, bloom and ACES. The sky is a second scene rendered with its own camera so the horizon and orbital ring stay in frame while the main camera looks down at the island.

To close the loop, the self-building arcology grows for about 12 seconds and is recycled back into the fabricator dome in the last 3 or so. Its loop is not quite bit-exact: in the agent's check, `renderAt(16)` differs from `renderAt(0)` by up to 3/255 on under 1% of pixels. The agent notes that people are about 14 px tall in the wide shot.

The code is in [`src/`](generations/sonnet-5.5-devin/src/) (16 files). [`build.mjs`](generations/sonnet-5.5-devin/build.mjs) builds the HTML and `node tools/render.mjs 2 post-asi.mp4 0 480` renders the video. [`tools/`](generations/sonnet-5.5-devin/tools/) also holds the agent's patch scripts. See [`NOTES.md`](generations/sonnet-5.5-devin/NOTES.md).

## Opus 5.5 (Devin)

A hazy golden-hour scene from a level camera, with lens shift so the space elevator's tether stays perfectly vertical. The Steward has a bright white-gold core and twelve beams, redwoods fill the rewilded valley, and the upward waterfall rises in a spiral of 520 droplets at the right tip. It has 676 people and 92 robots in named activities, 148 delivery drones in 28 streams, a concert in the agora, a giant chessboard with a hopping knight, and a museum with 18 rooftop AC units. The self-building tower "jack-sinks" one identical floor per loop, so construction never stops and the loop still closes.

The whole island is one 432×230×226 voxel grid, meshed into 330,000 faces with baked ambient occlusion. Lighting uses an 8192 shadow map, a sky environment map, GTAO, bloom and ACES. Each frame renders at 5760×3240 and is box-filtered to 1080p. With MSAA off, a re-rendered frame is byte-identical, and so are `renderAt(0)` and `renderAt(16)`.

The agent's notes say people, robots and the museum's AC units are only a few pixels tall in the wide shot, and that the glass domes and the Steward's glow are stylized rather than physically based.

The code is in [`src/`](generations/opus-5.5-devin/src/) (13 files) and [`tools/`](generations/opus-5.5-devin/tools/). `node tools/build.mjs` builds the HTML and `node tools/render.mjs --video post-asi.mp4 --crf 16` renders the video. See [`NOTES.md`](generations/opus-5.5-devin/NOTES.md).

## GPT-6.2 Astra (Codex)

The fastest run and by far the fewest tokens: 5.5 million against 40 to 48 million for the others, in a 403-line HTML file. An orthographic camera shows a squarer, terraced island with a white glacier ridge behind the Steward, the river and lagoon, arcology trees with round decks, and the drone swarm tracing a heart at the first frame. Its light reads closer to midday than to golden hour, under a blue sky.

The scene is procedural, with instanced meshes for repeated parts, a shadow map, depth-based ambient occlusion, HDR bloom and ACES. Frames render at 3840×2160 and are downscaled with Lanczos. The 4K PNGs rendered at 0 and 16 seconds have the same SHA-256, and twelve sampled times reproduced byte for byte in a second, shuffled pass.

The run needed a restart in another provider after its first session failed (see above). Its notes list no weak spots. In this repo's copy of `NOTES.md`, the "?" characters are the agent's own encoding of multiplication signs.

The capture script is [`.work/capture.cjs`](generations/gpt-6.2-astra-codex/.work/capture.cjs), run as `node .work/capture.cjs render`. See [`NOTES.md`](generations/gpt-6.2-astra-codex/NOTES.md).

## Not in the repo

- `node_modules` folders. Each generation's notes give the `npm install` command that restores them.
- The agents' own scratch files: the Sonnet 5.6 (next) `work/` folder of test renders and browser profiles, and Astra's review frames, previews and render logs.
