# Dark-Fantasy Castle

[`prompt.md`](prompt.md) asks a coding agent for **Vaelmorrow, the Ashen Bastion**: one self-contained three.js HTML page holding an explorable dark-fantasy fortress on a granite crag above a sea of clouds, plus a 60-second cinematic tour of it. It asks for:
- **Nine areas, walkable in order:** a 400 m approach bridge, a gatehouse and walls, a ruined town, a cathedral with a hidden crypt, a cloister, an aqueduct and cistern, a great keep, a high spire with a beacon, and the vistas around them.
- **Real Gothic architecture and materials:** procedural PBR stone, iron, wood, glass and bone made in shaders, with thousands of instanced details.
- **Light and weather:** ray-marched clouds, a dying sun, god rays, a time-of-day slider, six kinds of weather and six atmosphere presets.
- **Things that work:** walking, flying and tours; a drawbridge, a portcullis and a counterweight lift; a bell, torches and a beacon; three hidden passages; and a dark-fantasy interface with a compass, a minimap and a photo mode.
- **Sound:** synthesized in code with spatial audio, including thunder delayed by its real distance and a score that changes with district and hour.
- **A film:** 60 seconds, at most four cuts, ending on a wide shot of the whole fortress.
- **Pure code:** three.js is the only dependency.
- **Proof:** `window.renderAt(t)` and `window.renderAudio()` that repeat exactly, a WAV, a 1080p60 MP4, stills, Playwright tests, measured audio and frame rate, and notes with honest limitations.

The prompt has a `{{FOLDER}}` placeholder for the agent's output folder. The repo owner supplied a shorter castle brief, and a Claude Opus 5.5 session rewrote it as this prompt, as an original location with its own lore.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next)](generations/sonnet-5.6-next/) | <img src="generations/sonnet-5.6-next/thumbnail.png" width="260" alt="Sonnet 5.6 (next), the whole fortress above the clouds under a huge setting sun"> | Claude Code (T3 Code) | xhigh | 6 h 55 min | [video](generations/sonnet-5.6-next/castle_share.mp4) · [html](generations/sonnet-5.6-next/castle.html) · [soundtrack](generations/sonnet-5.6-next/castle.wav) · [notes](generations/sonnet-5.6-next/NOTES.md) · [stills](generations/sonnet-5.6-next/stills/) · [tests](generations/sonnet-5.6-next/tests/) · [contact sheet](generations/sonnet-5.6-next/contact_sheet.jpg) |

Build time is wall-clock time from the agent's recorded start to its final reply, including four full renders of the film. The generation's [`generation.json`](generations/sonnet-5.6-next/generation.json) has the details, including what the label rests on.

**To explore it:** download `castle.html` and open it in a current Chrome or Edge (GitHub shows the source rather than running it). It needs the internet once, for three.js, and takes about 13 to 20 seconds to build the world on the test PC.

**How the run was set up.**
- **Who started it:** a Claude Opus 5.5 session started the agent at the repo owner's request.
- **Check question:** the agent first answered the owner's short no-tools check question with "Anthropic". The owner's memory index was loaded in that session and had a line naming the question as a routing check, without giving the answer.
- **The prompt:** the same agent was then told to carry out the prompt file with its folder filled in. No further instructions were sent during the build, and it used no subagents.
- **What else it had:** at the start it read one of the owner's saved notes, a rule that demos must be pure code and audited. Its context was summarized once partway through.
- **Shared GPU:** other agents were rendering on the same PC during parts of the build, so the build time is not a clean speed measure.

## Sonnet 5.6 (next)

![Frames from the film, one every three seconds](generations/sonnet-5.6-next/contact_sheet.jpg)

The film is 60.0 s at 1920×1080 and 60 fps, with three cuts:
- **0–8 s:** the camera rises out of the chasm mist into the dying sun over the cloud sea, and the bridge and fortress appear.
- **8–18 s:** along the bridge past a gargoyle and siege wreckage, while the drawbridge falls and the portcullis climbs.
- **18–28 s:** through the gate into the ruined ward. Crows burst up and the graveyard slides past.
- **28–40 s:** inside the cathedral: coloured light through haze, a fallen colossus, candelabra catching one by one, and the altar sliding back from the crypt stair.
- **40–50 s:** a storm, with the camera climbing the keep between lamp-lit flying buttresses.
- **50–60 s:** the beacon on the spire catches, and the camera pulls back to the whole fortress as the sun breaks through.

How it works, from the agent's [`NOTES.md`](generations/sonnet-5.6-next/NOTES.md):
- **The world:** about 7.1 million triangles, 88 interactive objects and 146 light sources carrying 766 flames. The crag and bridge are about 750 m end to end, and the spire's needle stands 260 m above the courtyard. A Gothic kit builds the arches, vaults, tracery, buttresses and towers, and the statues are signed-distance sculptures meshed at start-up.
- **Rendering:** a custom deferred renderer with shader-painted materials, shadow cascades, shadow-casting torches, a ray-marched sea of clouds, volumetric fog, and stained-glass light computed from the window each point can see.
- **Sound:** every sample is computed in JavaScript, including bells, thunder, crows, footsteps, mechanisms, reverb impulses, a formant choir and additive strings.

What the agent's results say:
- **Tests:** 74 of 74 passed on the final build. They drive the live page through every mechanism, door, hidden passage, mode, weather and preset. One walks the real movement code about 2 km, from the start to the summit.
- **Frame rate:** 52–55 fps walking at 1080p on the bridge, in the ward and in the cathedral, across all six weathers. The headless test browser delivers at most about 55 fps, even on a blank page. Uncapped, a frame cost 6.0–17.6 ms, and only the cathedral in rain missed the 60 fps budget. These were measured with no other GPU jobs, just before two final collision fixes. While other jobs shared the card, an earlier build fell as low as about 20 fps.
- **Audio:** −16.0 LUFS with a −1.6 dBTP true peak, with no clipping, clicks or silent gaps found. All seven thunderclaps land at their distance delay, and in the video the lightning of strikes 2–7 is on its exact cue frame. Strike 1 happens while the camera is indoors.

What its own reviews caught and fixed before delivery:
- **The camera:** in the first full render it flew into a flying buttress, and steep buttresses were bulging instead of arching.
- **Close-ups:** a crow near the lens looked like a black rag, a statue base looked like melted wax, a distant viaduct read as a comb, and the opening crypt looked like a flat panel.
- **Repeat renders:** the same frame or soundtrack could come out differently.
- **Walking:** the late whole-route test found two bugs that 72 passing tests had missed. Walking, but not running, from the start dropped you through a hidden slot in the road, and the aqueduct could only be reached by jumping.

Limits, from the agent's notes:
- Statues and figures are soft up close, with no faces or fine carving.
- Distant crags and mountains are simple and rely on haze.
- There is no global illumination, so some interiors look flat. Only the four most relevant flames cast shadows, and reflections are screen-space.
- The choir and strings sound synthesized.
- Frame rate has little margin in the heaviest views, and no slower graphics card was measured.
- It was tested only in Edge on an RTX 3090.
- The browser tab crashed once during a test run, and the cause was not found. Three later full runs finished without it.

**Pure code:** the page fetches only three.js 0.180.0. [`tools/audit.mjs`](generations/sonnet-5.6-next/tools/audit.mjs) checks the built file for outside URLs, data URIs, long encoded runs, asset loaders and large number tables, and its output is in [`tests/purity.txt`](generations/sonnet-5.6-next/tests/purity.txt). The source is in [`src/`](generations/sonnet-5.6-next/src/): hand-written modules that [`tools/build.mjs`](generations/sonnet-5.6-next/tools/build.mjs) only concatenates into `castle.html`, about 13,500 lines (780 KB).

**Rebuild:** it needs Windows with Edge or Chrome, Node and ffmpeg. Run `npm ci`, `node tools/build.mjs`, `node tools/render.mjs all` and `node tests/features.mjs`. The full command list is in [`NOTES.md`](generations/sonnet-5.6-next/NOTES.md). Before publishing, a clean copy of the uploaded files was checked on the same PC:
- `castle.html` and `castle.wav` rebuilt byte for byte.
- The audit came back clean.
- Selected tests passed: startup, both walking tests, both repeat-render tests and the console check. The four test frames matched the build's final run exactly.
- The full suite and the video were not re-run. The title-screen test needs `--only=boot` when run on its own, because other filtered runs click past the title screen first.

**In the repo:** `castle_share.mp4` (89.7 MB) is a re-encode of the agent's 142 MB master for GitHub's file limit, with the same audio stream (SSIM 0.980 against the master). The test screenshots and review frames are stored as JPEG instead of PNG. `NOTES.md` is unchanged, so the video size and bit rate it quotes are the master's.
