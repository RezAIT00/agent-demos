# Marmalade and the Midnight Star: notes

## What it is
A 2 min 20 s animated Christmas short without words: 3,360 frames at 24 fps, 1920 × 804. Blender 5.2.1 LTS, Cycles on one RTX 5090, built and rendered by Python scripts in background mode. One orchestrator and eleven agents, all Claude Opus 5.6 at extra-high effort, worked in one shared folder.

## The story
| Time | Scene |
|---|---|
| 0:00 | **The snowflake.** One unbroken 20-second take: from a single snowflake through the clouds, over the valley, past the train, across the ice, up Main Street and onto the nose of Marmalade the cat |
| 0:20 | Marmalade sneezes, then lights the street lamps on his way through the village |
| 0:34 | The frozen lake, and the crowd at the great tree |
| 0:48 | The star goes out and takes every light in the village with it |
| 1:00 | Marmalade climbs the dark tree with the last small flame |
| 1:16 | The star ignites, and the light runs out over the whole valley |
| 1:24 | A slide down the garland into a snowdrift, then the great waltz |
| 1:44 | A sleigh ride through fireworks, and a quiet moment on the bakery roof with Pip the mouse |
| 2:04 | The valley turns out to be a snow globe on a windowsill |

## How it is built
- Every model is a Python script that builds it in Blender: ten named animals, 24 villagers, the village with its street, square and bakery, the lake, forest, mountains and tree, the train, the sleigh and all the props. No ready-made models were used.
- Every shot is five small scripts by different agents: camera, light, Marmalade, everybody else, effects. An assembler puts them together with the models. A shot always opened, even while a part was missing, because simple stand-ins filled the gaps.
- All animals share one skeleton and one set of face shapes, so any movement works on any of them.
- The film was first cut as a grey-box version with scratch music. Its timing was then frozen to the frame, and the beauty work started.
- On the first evening the whole team did a round for more colour and more detail ([`COLOUR-AND-DETAIL.md`](../../briefs/COLOUR-AND-DETAIL.md)): four test pictures had to pass before anything else went on.

## Rendering
- Cycles with up to 192 samples per pixel, noise threshold 0.01, OpenImageDenoise, motion blur, 16-bit PNG.
- The first 26 seconds were finished first. The other 2,736 frames took 16 h 46 min, about 22 seconds each, and none failed.
- The graphics card was shared with other projects through a queue. A large part of `tools/` is about that: fair turns, memory limits and picking up where a render stopped.

## Sound
`audio/py/` holds the score as code. It is a waltz at 90 beats a minute, so one bar is exactly 48 frames, and the pictures are cut to it. It is played from recordings of single notes on real instruments. The effects are short real recordings, placed by the cues that the animation scripts write. Loudness is -14.1 LUFS, peak -1.5 dB. About 680 of the 1,748 recordings are used, all CC0.

## Known weak spots
- In the last half second of the waltz (1:43) Pip's cap sinks into the scarf.
- Just before the village turns into a snow globe (2:08), two villagers show as tiny specks in the white.
- Marmalade's eyes are not quite right in a few blurred frames of the climb and the slide.
- The agents judged sound and movement by measurements and still pictures only.

## About these files
- `marmalade-and-the-midnight-star.mp4` is a smaller copy, because the 435 MB film is too large for the repo. The full version is in the [release](https://github.com/RezAIT00/agent-demos/releases/tag/marmalade-scene), with the Blender files of all scenes, the sound files and the build data.
- `source/` holds the scripts as they were at the end: `core/` and `tools/` run everything, `assets/` has the models by agent number, `shots/` the scenes, `lib/` shared helpers, `audio/py/` the music and sound, `blend/` the notes for the Blender files.
- A fresh copy of `source/` with the build data was tested before publishing: all models build without errors, in about 8 minutes, and test frames from the waltz, the rooftop and the closing scene look the same as in the film. The music and sound scripts were not run again.
- The rendered frames, older drafts, experiments and the messages between the agents are not included.
- Local paths are replaced with `{{FOLDER}}`, `{{BLENDER}}`, `{{PYTHON}}` and `{{GPU_QUEUE}}`, and a thread number with `{{MANAGER_THREAD}}`. The tools only need `{{BLENDER}}` filled in.
- For publishing, some lines in the prompt, contract, briefs and script comments were cut or reworded, mostly about the PC and other projects on it. The rest is as the agents got it.
