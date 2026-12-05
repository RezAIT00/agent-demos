# Apollo 11

[`prompt.md`](prompt.md) asks a coding agent for a voxel diorama of Cape Kennedy at 9:32 in the morning on 16 July 1969, on a floating island in the sky, as Apollo 11's Saturn V lifts off from Launch Complex 39A. The film has a fixed timeline. For the first 3 seconds the five engines fire at full thrust while the rocket is held down. At about 3 seconds the hold-down arms release and the last swing arms swing away. The rocket then climbs past the red umbilical tower, slowly and then faster, on a long flame over a towering smoke column.

The island has Pad 39A with its flame trench, the mobile launcher, the spherical fuel tanks and the crawlerway. Further inland are the Vehicle Assembly Building with its giant flag, the Launch Control Center, the crawler-transporter and the press grandstand. Its beaches and causeways are packed with spectators' cars. The prompt is specific about the hero: a tall, slim three-stage Saturn V with black roll-pattern bands, four fins, the Apollo spacecraft and the red launch escape tower, riding one blinding flame over a vast cloud of fire and steam. Hundreds of tiny spectators, birds, a helicopter, boats and the water deluge move while the camera orbits about 25° and tilts up to follow the climb, in bright Florida morning light.

Each generation delivers:

- `apollo.html`: one self-contained three.js page. It plays the animation live, and `window.renderAt(t)` renders any moment exactly.
- `apollo.mp4`: 1280×720 at 30 fps, exactly 14 seconds (420 frames).
- `stills/`: three or four frames from the finished video.
- `NOTES.md`: the agent's notes on what it built, how it rendered the video, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

The prompt was written on December 5, 2026 by an orchestrating Claude Opus 5.5 session at the repo owner's request for a new demo, modeled on the Paris 1888 and Taj Mahal prompts. It shares their delivery section.

## Generations

| Generation | First frame | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Tinsel Alpha (OpenCode)](generations/tinsel-alpha-opencode/) | <img src="generations/tinsel-alpha-opencode/stills/t00-liftoff.png" width="260" alt="Tinsel Alpha (OpenCode), first frame"> | OpenCode (T3 Code) | max | 28m 54s | [video](generations/tinsel-alpha-opencode/apollo.mp4) · [html](generations/tinsel-alpha-opencode/apollo.html) · [notes](generations/tinsel-alpha-opencode/NOTES.md) |

Build time is wall-clock time from sending the prompt to the agent's final reply. Each generation's `generation.json` has the full timeline, token counts, the renderer, the video stats and the setup details.

## Tinsel Alpha (OpenCode)

Tinsel Alpha is a free stealth model on OpenCode (`opencode/tinsel-alpha-free`), run with the `max` variant. Its maker is not disclosed. It built the scene in 28m 54s over 125 model steps, with 2,156,505 input and 40,833 output tokens. It needed no follow-up messages.

The scene reads as Apollo 11 at once. The Saturn V has its black roll bands, and the red umbilical tower has swing arms that swing away at release. The VAB carries a large flag, and there are lines of parked cars, boats with wakes and a circling helicopter. The hold-down, release and climb timeline works. The weak spots are the setting and the scale of the launch. The island sits on a flat, rounded blue sea slab with only a small rock stub below it, not a floating chunk with layered strata. The exhaust cloud is small next to the pad, so the launch does not feel enormous, and the rocket climbs only a modest distance by 14 s.

The page is one 1,628-line HTML file on three.js 0.160.0, built from instanced voxel batches. It has a custom GLSL flame with Mach diamonds and smoke and steam particles computed from `t` alone. The renderer is [`tools/capture.mjs`](generations/tinsel-alpha-opencode/tools/capture.mjs), run as `node capture.mjs video`. It renders at 2560×1440 on the GPU and downscales to 1280×720.

This run started within 30 seconds of Tinsel Alpha's Paris 1888 and Disney World runs on the same PC (NVIDIA GeForce RTX 5090), so the three shared the GPU. T3 Code put two lines in front of the prompt: a note that the orchestrating agent sent it, and "Act as the implementation sub-agent for this task."

## Not in the repo

- `node_modules` (`npm install` in `tools/` restores `playwright-core`).
- Local paths in copied text files are replaced with `<this folder>`.
