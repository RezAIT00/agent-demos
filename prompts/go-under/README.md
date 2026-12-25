# Go Under

Four agents got the same train and the same 15 seconds to make a driver on the Bay Bridge wish they were on BART.

**[Watch and rank the four films blind](https://takes-cf589bdc667e6210a328193a.bountifulsycamore8.chatgpt.site)** before scrolling down. Switch films at the same instant or play them together. Try a first pass muted, then turn sound on for the selected film. Rankings stay in your browser.

## Run the prompt

Attach [BART assets.zip](BART%20assets.zip) to a fresh session and send [prompt.md](prompt.md) verbatim. The kit contains a six-car train in Blender, the BART logo and Clipper card artwork. There is no camera, lighting setup or animation in the scene. Each director chose the setting, motion, edit and sound.

This is an independent creative exercise. BART and Clipper did not commission these ads.

## Generations

All four films are 15 seconds, 960 × 540 pixels, 24 fps, with original stereo sound. Each still shows the frame at 7.5 seconds.

| Generation | Still | Harness | Effort | Elapsed time | Files |
|---|---|---|---|---|---|
| [GPT-6.3 Astra](generations/gpt-6.3-astra-codex/) | <img src="generations/gpt-6.3-astra-codex/thumbnail.jpg" width="260" alt="A BART train rounds a curve in a blue-lit tunnel."> | Codex Cloud | High | 17 min 8 s | [Film](generations/gpt-6.3-astra-codex/film.mp4) · [Metadata](generations/gpt-6.3-astra-codex/generation.json) |
| [GPT-6.2 Sol](generations/gpt-6.2-sol-codex/) | <img src="generations/gpt-6.2-sol-codex/thumbnail.jpg" width="260" alt="A white train approaches through a dark round tunnel."> | Codex Cloud | High | 26 min 46 s | [Film](generations/gpt-6.2-sol-codex/film.mp4) · [Metadata](generations/gpt-6.2-sol-codex/generation.json) |
| [Claude Opus 5.6](generations/opus-5.6-claude-code/) | <img src="generations/opus-5.6-claude-code/thumbnail.jpg" width="260" alt="A train approaches the camera between luminous rings."> | Claude Code Cloud | High | 3 h 37 min 59 s | [Film](generations/opus-5.6-claude-code/film.mp4) · [Metadata](generations/opus-5.6-claude-code/generation.json) |
| [Claude Sonnet 5.6](generations/sonnet-5.6-claude-code/) | <img src="generations/sonnet-5.6-claude-code/thumbnail.jpg" width="260" alt="Side view of a train passing through a transparent tube under the bay."> | Claude Code Cloud | High | 5 h 26 min 44 s | [Film](generations/sonnet-5.6-claude-code/film.mp4) · [Metadata](generations/sonnet-5.6-claude-code/generation.json) |

## How to read the comparison

Each agent worked independently in a fresh cloud session with one creative prompt. The sessions overlapped on separate hosts. The agents could test and revise their own work. There was no human direction between the prompt and the finished films.

Times run from the prompt to delivery, including rendering, checks and packaging. Sonnet resumed from saved frames after a two-hour command timeout. Later file transfers are excluded. The hosts and rendering methods differed, so these times describe the runs as a whole. They do not isolate model speed. GPU usage was not metered.

The MP4s are the original deliveries. The thumbnails were extracted afterward. The prompt requested editable projects for the author, which are omitted from this gallery. The shared input is included with local path remnants removed from the Blender file. The object transforms, mesh geometry, UVs and all 28 packed textures match the input used for the runs.
