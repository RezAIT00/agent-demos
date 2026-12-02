# Giza

[`prompt.md`](prompt.md) asks a coding agent for a voxel diorama of Giza around 2560 BC, with the Great Pyramid of Khufu under construction, on a floating island in the sky. The pyramid is about two-thirds built: polished white Tura limestone casing on the lower courses, rough stone above, and a flat working platform where the summit is missing. A mudbrick supply ramp climbs one face, and the gilded capstone waits at its foot. Around it are the quarry, the queens' pyramids, the mastaba tombs, a workers' town with bakeries, and the flooded Nile with a harbor, spilling off the island as a waterfall. Hundreds of tiny people haul sledges up the ramp (one pours water on the sand ahead of each sledge), lever blocks into place and unload barges, while the camera orbits about 25° and pushes in, in low early-morning light.

Each generation delivers:

- `giza.html`: one self-contained three.js page. It plays the animation live, and `window.renderAt(t)` renders any moment exactly.
- `giza.mp4`: 1280×720 at 30 fps, exactly 14 seconds (420 frames).
- `stills/`: four frames from the finished video.
- `NOTES.md`: the agent's notes on what it built, how it rendered the video, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Side by side

[`comparison.mp4`](comparison.mp4) plays the four videos in a 2×2 grid (1920×1080, 30 fps, 14 s). The labels give each run's wall-clock build time, from the prompt to the final reply. This is its frame at 7 s:

<img src="comparison.png" width="800" alt="The four Giza dioramas in a 2x2 grid: Orchestrator (Neon) and Gemini 4 Neon on top, Opus 5.5 and GPT-6.2 Astra below">

## Generations

| Generation | First still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Orchestrator (Neon) (Antigravity)](generations/orchestrator-neon-antigravity/) | <img src="generations/orchestrator-neon-antigravity/stills/still_00s.png" width="260" alt="Orchestrator (Neon), first frame"> | Antigravity (T3 Code) | no setting (provider default) | 24 min | [video](generations/orchestrator-neon-antigravity/giza.mp4) · [html](generations/orchestrator-neon-antigravity/giza.html) · [notes](generations/orchestrator-neon-antigravity/NOTES.md) |
| [Gemini 4 Neon (Antigravity)](generations/gemini-4-neon-antigravity/) | <img src="generations/gemini-4-neon-antigravity/stills/01_establishing_00s.png" width="260" alt="Gemini 4 Neon, first frame"> | Antigravity (T3 Code) | xhigh | 37 min | [video](generations/gemini-4-neon-antigravity/giza.mp4) · [html](generations/gemini-4-neon-antigravity/giza.html) · [notes](generations/gemini-4-neon-antigravity/NOTES.md) |
| [Opus 5.5 (Claude Code)](generations/opus-5.5-claude-code/) | <img src="generations/opus-5.5-claude-code/stills/giza_00_50s.png" width="260" alt="Opus 5.5, frame at 0.5 s"> | Claude Code (T3 Code) | xhigh | 62 min | [video](generations/opus-5.5-claude-code/giza.mp4) · [html](generations/opus-5.5-claude-code/giza.html) · [notes](generations/opus-5.5-claude-code/NOTES.md) |
| [GPT-6.2 Astra (Codex)](generations/gpt-6.2-astra-codex/) | <img src="generations/gpt-6.2-astra-codex/stills/frame-000.png" width="260" alt="GPT-6.2 Astra, first frame"> | Codex (T3 Code) | xhigh | 9 min | [video](generations/gpt-6.2-astra-codex/giza.mp4) · [html](generations/gpt-6.2-astra-codex/giza.html) · [notes](generations/gpt-6.2-astra-codex/NOTES.md) |

Build time is wall-clock time from sending the prompt to the agent's final reply. The Gemini 4 Neon and Opus times include a T3 Code server restart that cut their turns short and resumed them two seconds later (see below). Each generation's `generation.json` has the full timeline, the renderer, the video stats and the setup details.

| | Orchestrator (Neon) | Gemini 4 Neon | Opus 5.5 | GPT-6.2 Astra |
|---|---|---|---|---|
| three.js | 0.172.0 | 0.187.0 | 0.170.0 | 0.170.0 |
| Code | 3,329-line HTML (128 KB) | 2,217-line HTML (105 KB) | 2,118-line HTML (133 KB) | 230-line HTML (38 KB) |
| Pyramid courses | 15, plus a partial 16th | 18, plus a partial 19th | 25 | 29, plus a partial course |
| Hauling gangs on the ramp | 4 | 3 | 9 | 3 |
| People | "about 350" (not counted) | "about 300" | 344 per frame (counted) | not stated |
| Capture | 2× supersampled | 2× supersampled | 3× supersampled | 2× supersampled |
| GPU for the final render | RTX 3090 | integrated AMD Radeon | RTX 3090 | RTX 3090 |
| Final render (420 frames) | 126 s | 203 s | 42 s | 23 s |
| Video size | 15.9 MB | 10.8 MB | 28.7 MB | 11.8 MB |
| CRF | 16 | 16 | 16 | 16 |
| Repeated frame renders | byte-identical in one session | byte-identical in one session | byte-identical across browser processes; two full renders gave identical MP4s | byte-identical in one session |

**How the runs were set up.**
- **The prompt:** an orchestrating Claude Opus 5.5 session wrote it at the repo owner's request, modeled on the owner's Paris 1888 and Rome AD 79 demo prompts. It was saved as the `demo-giza` skill a few minutes before the runs.
- **Starting the agent runs:** that session started all four as delegated tasks with no history from the session. Each got `prompt.md` word for word with its output folder filled in. T3 Code put one line in front: "Act as the implementation sub-agent for this task."
- **Timing:** the four agents started within 45 seconds of each other, on the same PC, so they shared it. The PC has an NVIDIA GeForce RTX 3090 and integrated AMD Radeon graphics.
- **Effort:** the owner asked for xhigh on all four. T3 Code has no effort setting for Orchestrator (Neon), so it ran at the provider's default.
- **The orchestrator:** the owner asked for a "swarm Neon" run, and the session picked Antigravity's Orchestrator (Neon) model as the closest match. **In this run it spawned no workers.** Its session log shows one agent doing all the work itself.

The setups differ in ways that matter for a comparison:
- **Skills:** Opus loaded the installed `demo-giza` skill with its Skill tool, and Astra read the skill's `SKILL.md` and `PROMPT.md`, both in their first minute. Its prompt text is the same as `prompt.md`, and it adds run steps such as the output-folder naming and reporting the build time. Neither Antigravity agent opened it.
- **Interruptions:** at 21:56:18 UTC a T3 Code server restart cancelled the Gemini 4 Neon and Opus turns. T3 Code resumed both two seconds later with an automatic "T3 Code restarted and resumed this turn" message, quoted in their `generation.json`. Gemini 4 Neon had already rendered its video and was reviewing frames; Opus had written the first version of its page two minutes earlier. Claude Code also compacted Opus's context once, at 22:05 UTC. No agent got a message from a person.
- **GPU:** Gemini 4 Neon's final render ran on the integrated AMD graphics. Its reasoning calls that adapter "the discrete GPU". Opus and Orchestrator (Neon) first landed there too, then moved to the RTX 3090 with `--force_high_performance_gpu`.
- **Model checks:** the session logs report `gemini-4-neon-xhigh`, `claude-opus-5-5` and `gpt-6.2-astra`. T3 Code recorded no executed model name for Orchestrator (Neon).
- **Independence:** none of the session records show web searches or subagents, or any agent opening another generation's folder. Opus once listed the parent folder, which showed the other folders' names; Astra listed the top-level demo folder names.

## Orchestrator (Neon) (Antigravity)

The softest, haziest light of the four. The pyramid stands on a large terraced limestone platform. Its lower courses are white casing, its upper courses rough gold stone with a crowd on the working platform, and the ramp climbs its left face with haulers and the gold capstone at the foot. The waterfall pours off one corner in a misty plume, and the town, palms, fields and barges line the river. The Nile reads more like flat green-grey ground than water, and the terraces hide the lower half of the pyramid. The camera ends close over the pyramid, with the island's edges out of frame.

The scene is one 3,329-line HTML file, with GTAO, bloom, PCF soft shadows, ACES and a seeded PRNG for everything that would otherwise be random. Its notes list no weak spots.

The capture script is [`capture.mjs`](generations/orchestrator-neon-antigravity/capture.mjs). After `npm install`, run `node capture.mjs --render`. It uses Playwright's cached Chromium if there is one, and Edge or Chrome otherwise. See [`NOTES.md`](generations/orchestrator-neon-antigravity/NOTES.md).

## Gemini 4 Neon (Antigravity)

The busiest construction site. The timber ramp is crowded with hauling gangs and sledges, fire and smoke rise from the summit platform where the next course is going in, and the gold capstone sits at the ramp's foot. Barges unload in the harbor, and the Nile pours off the whole front edge in a wide curtain. The plateau has the queens' pyramids, mastabas, a stepped quarry and the town. The camera pushes in hard: by about 9 seconds the island's edges are cropped, and it ends close on the pyramid.

The scene is one 2,217-line HTML file on three.js 0.187.0, the latest version when it ran, with rounded voxels, GTAO, selective bloom and ACES. Its notes list no weak spots. Its final render ran on the integrated AMD graphics instead of the RTX 3090, which is why it is the slowest of the four at 203 s.

The capture script is [`render.mjs`](generations/gemini-4-neon-antigravity/render.mjs). Set its `ROOT` constant, now `<this folder>`, to the folder's path, run `npm install`, then `node render.mjs --video`. See [`NOTES.md`](generations/gemini-4-neon-antigravity/NOTES.md).

## Opus 5.5 (Claude Code)

The widest view and the most complete site, and the slowest run. The camera opens on the whole island under a rose-lilac dawn sky. There are 54 mastabas in rows, a stepped quarry, the causeway and valley temple, and along the river a town with smoking bread ovens, palm groves, fields and a harbor. 344 people per frame and nine sledge gangs fill the ramp and the site. The pyramid itself is smaller in frame than in the other three, with a sharp line between the white casing and the rough upper courses. The camera ends pushed in over the ramp and the working platform, with the island's edges out of frame.

The agent built the terrain as about 98,000 exposed voxels in chamfered cubes, and the moving figures in one instanced mesh. It made the capture byte-for-byte repeatable across separate browser processes. That took four fixes: bloom through its own render pass, warm-up renders, capturing without MSAA at 3× size and averaging down, and seeding the noise inside three.js's GTAO pass. Two full renders gave identical MP4 files. Its one stated limitation is that live playback, which keeps MSAA, is not bit-exact.

The code is in [`giza.html`](generations/opus-5.5-claude-code/giza.html) and [`render/`](generations/opus-5.5-claude-code/render/). In `render/`, run `npm install`, then `node render.mjs video`. See [`NOTES.md`](generations/opus-5.5-claude-code/NOTES.md).

## GPT-6.2 Astra (Codex)

The fastest run, at 9 minutes, and the clearest picture. An orthographic camera keeps the whole island in frame for the full shot. The pyramid is bright white casing in 29 courses with a crowd on the top platform, a timber ramp with three hauling gangs up its right face, and two scaffold decks for the stone dressers. The gold capstone sits by the ramp, sailing barges cross a teal Nile, and the waterfall drops off the front edge. The underside is chunky blocks rather than jagged spikes.

The scene is one 230-line HTML file of 38 KB, by far the smallest. It uses instanced rounded blocks, contact shading and a highlight bloom. Its first full render came out in full-range colour, and it caught that with its own ffprobe and re-rendered. Its notes list no weak spots.

The capture script is [`capture.cjs`](generations/gpt-6.2-astra-codex/capture.cjs), run as `node capture.cjs` after the `npm install` line in [`NOTES.md`](generations/gpt-6.2-astra-codex/NOTES.md). During capture it serves three.js from the local `node_modules` instead of the CDN.

## Not in the repo

- `node_modules` folders. Each generation's notes or `package.json` give the `npm install` that restores them.
- The agents' own scratch files: preview renders, debug frames and the like. Opus also left patch scripts and raw frame dumps in its Claude Code scratchpad, outside its output folder.
- Local paths in the copied text are replaced with `<this folder>`.
