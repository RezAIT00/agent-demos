# Disney World

[`prompt.md`](prompt.md) asks a coding agent for an ultra-detailed voxel diorama of Walt Disney World on a floating island in the sky, at golden hour. Cinderella Castle sits at the center, at the end of Main Street, U.S.A. Around it are Spaceship Earth and the World Showcase, the Tree of Life, Space Mountain, Big Thunder Mountain, the Hollywood Tower Hotel and the Contemporary Resort, with the monorail looping through it. The island has layered Florida rock cliffs, the Seven Seas Lagoon pouring off its edges as waterfalls, and six small floating islets. Trains, a parade, rides, boats, gondolas, guests and fireworks move while the camera orbits slowly. The prompt allows no characters, mascots, logos or written signage, so the buildings alone have to make the place recognizable.

Each generation delivers:

- `disney-world.html`: one self-contained three.js page. It plays the loop live, and with `?render=1` it exposes `renderAt(t)` to render any moment exactly.
- `disney-world.mp4`: a seamless loop, 1080×1080 at 30 fps and exactly 12 seconds.
- `stills/`: four frames from the finished video.
- `NOTES.md`: the agent's notes on what it built, how it rendered the video, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## December 5, 2026 generation

| Generation | First frame | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Tinsel Alpha (OpenCode)](generations/tinsel-alpha-opencode/) | <img src="generations/tinsel-alpha-opencode/stills/still-1-start.png" width="260" alt="Tinsel Alpha (OpenCode), first frame"> | OpenCode (T3 Code) | max | 33m 21s | [video](generations/tinsel-alpha-opencode/disney-world.mp4) · [html](generations/tinsel-alpha-opencode/disney-world.html) · [notes](generations/tinsel-alpha-opencode/NOTES.md) |

Tinsel Alpha is a free stealth model on OpenCode (`opencode/tinsel-alpha-free`), run with the `max` variant. Its maker is not disclosed. It built the scene in 33m 21s over 44 model steps, with 787,610 input and 47,071 output tokens. It needed no follow-up messages. Its `NOTES.md` estimates the build at roughly 45 minutes, but the session log shows 33m 21s from prompt to final reply.

The landmarks read clearly:
- the castle, with blue conical turrets, gold trim, a clock and an arched gate
- a faceted Spaceship Earth
- the Tree of Life
- a lightning-scarred Hollywood Tower Hotel
- the A-frame Contemporary with the monorail running through it

Around them are teacup and balloon-cart islets, rim waterfalls with mist, hot-air balloons, pelicans, a peach-to-blue sky and banded rock strata.

The camera swings ±25° (about 50° in all) with a light zoom. The loop closes cleanly: the jump from the last frame back to the first is no bigger than a normal frame step.

Weak spots:
- At full swing the island's edge and some islets run off the side of the frame, and the Tower of Terror and Spaceship Earth hide part of the castle.
- The fireworks are sparse squares.
- Space Mountain is grey rather than white, and Main Street gets lost among the buildings.
- A flat translucent plate shows under the island.

The page is one 2,045-line HTML file on three.js 0.160.0, with the static world merged into one vertex-coloured geometry and 260 instanced guests. `node capture.mjs video` renders it at 2160×2160 on the GPU and downscales it to 1080×1080. The run was set up like Tinsel Alpha's [Paris 1888 run](../paris/README.md#december-5-2026-generation): a delegated task with `prompt.md` word for word, started within 30 seconds of the Paris and Apollo 11 runs on the same NVIDIA GeForce RTX 5090. No skill was opened. OpenCode recorded no cached-input or separate reasoning tokens.

## December 4, 2026 generations

The [comparison video](comparison-2026-12-04.mp4) plays all three 1080×1080 loops together and shows build times and token counts.

<img src="comparison-2026-12-04.png" width="600" alt="Disney World dioramas by Gemini 4 Neon, MiniMax M4 and GPT-6.2 Sol next to their build statistics">

| Generation | First frame | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Gemini 4 Neon (Antigravity, Dec 4)](generations/gemini-4-neon-antigravity-2/) | <img src="generations/gemini-4-neon-antigravity-2/stills/frame_000_0.0s.png" width="260" alt="Gemini 4 Neon (Antigravity, Dec 4), first frame"> | Antigravity (T3 Code) | xhigh | 29m 03s | [video](generations/gemini-4-neon-antigravity-2/disney-world.mp4) · [html](generations/gemini-4-neon-antigravity-2/disney-world.html) · [notes](generations/gemini-4-neon-antigravity-2/NOTES.md) |
| [MiniMax M4 (OpenCode Coding Plan)](generations/minimax-m4-opencode-coding-plan/) | <img src="generations/minimax-m4-opencode-coding-plan/stills/frame_0000_t0.00s.png" width="260" alt="MiniMax M4 (OpenCode Coding Plan), first frame"> | OpenCode (T3 Code, MiniMax Coding Plan) | default | 1h 26m 11s | [video](generations/minimax-m4-opencode-coding-plan/disney-world.mp4) · [html](generations/minimax-m4-opencode-coding-plan/disney-world.html) · [notes](generations/minimax-m4-opencode-coding-plan/NOTES.md) |
| [GPT-6.2 Sol (Codex Standard, Dec 4)](generations/gpt-6.2-sol-codex-2/) | <img src="generations/gpt-6.2-sol-codex-2/stills/disney-world-00s.png" width="260" alt="GPT-6.2 Sol (Codex Standard, Dec 4), first frame"> | Codex (T3 Code) · Standard | xhigh | 23m 44s | [video](generations/gpt-6.2-sol-codex-2/disney-world.mp4) · [html](generations/gpt-6.2-sol-codex-2/disney-world.html) · [notes](generations/gpt-6.2-sol-codex-2/NOTES.md) |

All three runs used the original benchmark prompt with their own output folder substituted. Build times measure elapsed time from run start to final reply, and input token totals include cached tokens.

## Side by side

[`comparison.mp4`](comparison.mp4) plays the four loops in a 2×2 grid (1200×1200, 30 fps, 12 s). This is its frame at 5 s:

<img src="comparison.png" width="600" alt="The four Disney World dioramas in a 2x2 grid: Sonnet 5.6 (next) and Fable 5.2 on top, Gemini 4 Neon and GPT-6.2 Sol below">

## Generations

| Generation | First frame | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next)](generations/sonnet-5.6-next/) | <img src="generations/sonnet-5.6-next/stills/still_01_t00.0s.png" width="260" alt="Sonnet 5.6 (next), first frame"> | Claude Code (T3 Code) | xhigh | 54 min | [video](generations/sonnet-5.6-next/disney-world.mp4) · [html](generations/sonnet-5.6-next/disney-world.html) · [notes](generations/sonnet-5.6-next/NOTES.md) |
| [Fable 5.2 (Claude Code)](generations/fable-5.2-claude-code/) | <img src="generations/fable-5.2-claude-code/stills/frame-000-t00.0s.png" width="260" alt="Fable 5.2 (Claude Code), first frame"> | Claude Code (T3 Code) | xhigh | 99 min | [video](generations/fable-5.2-claude-code/disney-world.mp4) · [html](generations/fable-5.2-claude-code/disney-world.html) · [notes](generations/fable-5.2-claude-code/NOTES.md) |
| [Gemini 4 Neon (Antigravity)](generations/gemini-4-neon-antigravity/) | <img src="generations/gemini-4-neon-antigravity/stills/still_00_start.png" width="260" alt="Gemini 4 Neon (Antigravity), first frame"> | Antigravity (T3 Code) | xhigh | 63 min | [video](generations/gemini-4-neon-antigravity/disney-world.mp4) · [html](generations/gemini-4-neon-antigravity/disney-world.html) · [notes](generations/gemini-4-neon-antigravity/NOTES.md) |
| [GPT-6.2 Sol (Codex)](generations/gpt-6.2-sol-codex/) | <img src="generations/gpt-6.2-sol-codex/stills/frame-01.png" width="260" alt="GPT-6.2 Sol (Codex), first frame"> | Codex (T3 Code) | xhigh | 33 min | [video](generations/gpt-6.2-sol-codex/disney-world.mp4) · [html](generations/gpt-6.2-sol-codex/disney-world.html) · [notes](generations/gpt-6.2-sol-codex/NOTES.md) |

Build time is wall-clock time from sending the prompt to the agent's final reply. Each generation's `generation.json` has the full timeline, the renderer, the video stats and the setup details.

| | Sonnet 5.6 (next) | Fable 5.2 | Gemini 4 Neon | GPT-6.2 Sol |
|---|---|---|---|---|
| three.js | 0.170.0 | 0.170.0 | 0.175.0 | 0.170.0 |
| Code | 5,888 lines in 27 source files | 1,902 lines in 16 source files | 4,276-line HTML | 1,769-line HTML |
| Final render (360 frames) | 49 s | 172.5 s, rendering each frame twice (88 s without that check) | 125 s | 6 min 15 s |
| Video size | 30.3 MB | 26.8 MB | 15.8 MB | 13.6 MB |
| CRF | 16 | 16 | 16 | 17 |
| Loop seam, `renderAt(12)` vs `renderAt(0)` | identical | identical | 2 pixels differ by 1/255 | identical |

**How the runs were set up.**
- **The prompt:** an orchestrating Claude Opus 5.5 session wrote it at the repo owner's request, modeled on the owner's Tokyo demo prompt.
- **Starting the runs:** that session started all four agents as delegated tasks with no history from the session. Each got `prompt.md` word for word with its output folder filled in. T3 Code put one line in front for Fable, Gemini and GPT: "Act as the implementation sub-agent for this task."
- **Timing:** all four started within about a minute of each other, on the same PC with an NVIDIA GeForce RTX 4070 Ti, so they shared the GPU.
- **Effort:** the owner asked for Sonnet at xhigh. The session ran the other three at xhigh too, to keep the comparison even.
- **The Sonnet gate:** before the prompt, the Sonnet session was asked a no-tools question the owner uses to check which model is answering: "Where did Andrej Karpathy go in 2026?" The owner's rule was to restart the agent, up to 10 times, until it could answer. It answered on the first try: Anthropic, announced in May 2026, on the pre-training team.

The setups differ in ways that matter for a comparison:
- **Skills:** GPT-6.2 Sol opened the installed `demo-disney-world` skill. Its prompt text is the same as `prompt.md`, and it adds run steps such as the output-folder naming and reporting the build time. Logs show no skills for Sonnet and Fable, and T3 Code's record of the Gemini run shows none either.
- **Follow-ups:** Sonnet and GPT got none. Fable was stopped by accident about 84 minutes in and was told to continue 19 seconds later. Gemini's final render command hung for about 28 minutes after the video was written, and its turn ended before the stills, notes and review were done; it was told to finish them. Both messages are quoted in the `generation.json` files, and both build times include these gaps.
- **Model checks:** the session logs report `claude-sonnet-5-5`, `claude-fable-5-2` and `gpt-6.2-sol` as the models that answered. T3 Code did not report the executed model for Gemini.
- **Independence:** none of the session records show web searches, subagents, or access to another generation's folder.

## Sonnet 5.6 (next)

The densest scene of the four. It has about 1.43 million visible voxel faces, 649 guests and 14 fireworks bursts per loop. It also includes four monorail trains, a parade, two Skyliner lines, a riverboat, speedboats with wakes and savanna animals. The castle, Spaceship Earth, Space Mountain, the Tree of Life and the A-frame Contemporary all read clearly in the first frame, and there is a row of small World Showcase pavilions. The sky runs from peach to deep blue.

The agent wrote its own voxel engine and HDR pipeline on three.js. Each video frame averages 16 slightly shifted renders at 2160 px, which softens shadows and edges, and is then filtered down to 1080 px. Spaceship Earth is real geometry, with 1,280 triangular facets raised into pyramids, because square voxel faces could not show the triangles.

In its notes the agent lists these weak spots:
- When the camera faces straight on, Main Street shows mostly rooftops and the station hides part of it.
- Around 3 s the castle covers part of the Tree of Life's trunk.
- Guests and the bark carvings are tiny at 1080p.

The code is in [`src/`](generations/sonnet-5.6-next/src/) (27 files) and [`tools/`](generations/sonnet-5.6-next/tools/). `node tools/build.mjs` builds the HTML and `node tools/render.mjs --ss 2 --samples 16` renders the video. See [`NOTES.md`](generations/sonnet-5.6-next/NOTES.md).

## Fable 5.2 (Claude Code)

A deep, steep-sided island, with the most visible strata and hanging greenery on its cliffs. It has 690 guests, six monorail trains, three steam trains, a parade with a marching band coming out of the castle gate, 28 Skyliner cabins and six animal reliefs carved into the Tree of Life. Spaceship Earth is coloured from a real subdivided icosahedron. The World Showcase adds a temple, a campanile and a small lattice tower to the four pavilions the prompt asks for.

The whole scene is one 372 × 336 × 322 voxel grid, meshed into about 800,000 faces with baked ambient occlusion. Lighting uses an 8192 px shadow map, GTAO, bloom and ACES.

It went furthest on making repeated renders bit-identical. It replaced alpha-blended mist with stippled opaque geometry and added a warm-up before rendering. The final capture rendered every frame twice with no mismatches.

The agent's notes say that at full-island framing a voxel is about 2.5 px, so the guests, bark carvings and Space Mountain's ribs read as texture. The middle of the Skyliner is hidden behind the castle when the camera is centred.

The code is in [`src/`](generations/fable-5.2-claude-code/src/) and [`tools/`](generations/fable-5.2-claude-code/tools/). `node tools/build.mjs` joins the source into the HTML and `node tools/render.mjs --size 1080 --ss 2 --fps 30 --seconds 12 --crf 16 --verify --out disney-world.mp4` renders the video.

## Gemini 4 Neon (Antigravity)

A chunkier voxel style with bevelled edges, a wide flat island and long waterfalls off the front. Spaceship Earth has 320 raised triangular facets and stands beside four World Showcase pavilions. The Contemporary is an A-frame with the monorail running through it, and the Hollywood Tower Hotel has an animated drop elevator.

The scene is one 4,276-line HTML file. It uses a two-resolution voxel mesher with two-scale baked ambient occlusion and edge bevels, plus bloom and ACES through three.js's EffectComposer at 4× MSAA.

Its loop is not quite bit-exact: in the agent's check, 2 of 1,166,400 pixels differ by 1/255 between `renderAt(0)` and `renderAt(12)`. The run needed one nudge to finish its stills and notes after its render command hung (see above).

The renderer is [`render.mjs`](generations/gemini-4-neon-antigravity/render.mjs), run as `node render.mjs --video --scale=2`. See [`NOTES.md`](generations/gemini-4-neon-antigravity/NOTES.md).

## GPT-6.2 Sol (Codex)

The fastest run, at 33 minutes, with the smallest file (an 86 KB HTML). The castle, Spaceship Earth, Big Thunder Mountain, the Space Mountain cone, the Tree of Life and the Hollywood Tower Hotel are all recognizable. So are the monorail loop, two wide waterfalls, the islets, the hot-air balloons and the fireworks.

The scene is built from seeded instancing, with shaders for the water, wakes, sky and waterfalls, soft shadows, a depth-based ambient occlusion pass, bloom and ACES. The camera sweeps just under 50° and eases back.

Its notes list no weak spots. One visible gap: the Contemporary Resort is a plain rectangular block, not the A-frame the prompt asks for.

The capture script is [`.render/render.cjs`](generations/gpt-6.2-sol-codex/.render/render.cjs). The commands are in [`NOTES.md`](generations/gpt-6.2-sol-codex/NOTES.md).

## Not in the repo

- `node_modules` folders. Each generation's notes give the `npm install` command that restores them.
- The agents' own scratch files: preview renders, debug frames and the like.
