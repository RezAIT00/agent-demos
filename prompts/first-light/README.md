# First Light (3 Agents)

Three agents build one 40-second 3D showcase for X together, in one folder: an orbital shipyard finishes a starship and launches it at sunrise. [`CONTRACT.md`](CONTRACT.md) is the plan they share, and [`prompt.md`](prompt.md) holds the message each one gets.

**Where the prompt came from.** The repo owner asked a Claude session: "I want 3 agents to work together to create a 40 second detailed 3D showcase for X". That session chose the subject, format, tools, roles and interfaces, and wrote the plan and the three messages. They are not the owner's wording. Two edits were made for publishing: the local folder path is now `{{FOLDER}}`, and each message's first line, about an earlier question, was removed.

> **Flashing:** the full-frame count in the film peaks at 1 flash per second. A stricter count over any 25% of the picture reaches 5 at 19.6 s, during a fast camera swing. The agents put that down to camera movement; it is not a certified photosensitivity test.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="260" alt="Sonnet 5.6 (next) new checkpoint, the finished starship leaving across a sunrise"> | Claude Code (T3 Code), 3 agents | xhigh | 93 min | [video](generations/sonnet-5.6-next-new-checkpoint/first_light_share.mp4) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [source](generations/sonnet-5.6-next-new-checkpoint/src/) · [team notes](generations/sonnet-5.6-next-new-checkpoint/TEAM.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |

Build time is wall-clock time from the first message to the last agent's final reply. The three agents used 97.9 million tokens, 95.5 million of them cache reads. [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) has the details, including what the label rests on.

## Sonnet 5.6 (next) new checkpoint

This film is **FIRST LIGHT**: 40 s at 1080×1350 and 60 fps, with a synthesized soundtrack. It runs from a macro welding torch to the yard against the planet, past the ship's name and through the gantries, then power-up, ignition and the ship leaving across the sunrise.

One agent built the models, one the camera, lighting and effects, and one the harness, sound, render and integration. They shared a folder, left notes in [`TEAM.md`](generations/sonnet-5.6-next-new-checkpoint/TEAM.md) and signalled finished parts with status files.

<img src="generations/sonnet-5.6-next-new-checkpoint/stills/t_11.0s.jpg" width="49%" alt="The ship's name on the hull inside the yard"> <img src="generations/sonnet-5.6-next-new-checkpoint/stills/t_31.5s.jpg" width="49%" alt="The engines firing at launch">
