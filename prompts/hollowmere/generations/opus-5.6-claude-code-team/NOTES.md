# Hollowmere

A first-person game in a realistic valley that happens to be made of one-metre cubes. Gather, build, craft, watch the animals and get through the nights.

Built on 21 December 2026 by four Claude Opus 5.6 agents on extra high effort, a lead and three helpers it briefed itself, in 1 hour 49 minutes.

## Play it

Open the [live page](https://rezait00.github.io/agent-demos/prompts/hollowmere/generations/opus-5.6-claude-code-team/) in desktop Chrome or Edge. It needs WebGPU, a mouse and a strong graphics card, and downloads about 70 MB. To run it from this folder: `node server.mjs 8080`, then open `http://127.0.0.1:8080/`.

| Key | Action |
|---|---|
| W A S D, Shift, Space, C | walk, run, jump, crouch |
| Left mouse button | dig, strike |
| Right mouse button | place, use, eat |
| 1 to 0, or wheel | choose what you hold |
| E, Q | pack and crafting, drop |
| P | photo mode |
| Esc | pause, settings |
| Space twice, or G | fly (creative mode) |

If it is not smooth, choose Performance in the settings.

## How it is made

- Plain WebGPU and JavaScript modules, no engine and no libraries. See [`ARCHITECTURE.md`](ARCHITECTURE.md).
- Rays are traced through a 512 x 256 x 512 grid of blocks in compute shaders: sun and moon shadows, bounce light, reflections, and torches and lanterns.
- Block surfaces and leaves come from CC0 photo scans by Poly Haven and ambientCG, listed in [`CREDITS.md`](CREDITS.md). Terrain, animals, tools, sound and music are made in code.
- The video was made from the finished game, one frame at a time on Ultra: `tools/showcase.mjs`, `tools/showcase_audio.mjs` and `tools/showcase_cut.sh`. The digging and walking are scripted, and so is the house that builds itself.

## Measured speed

RTX 4070 Ti, median of three short runs, with the original 2K textures:

| Resolution | Performance | High (default) | Ultra |
|---|---|---|---|
| 5120x1440 | 90 fps | 72 fps | 36 fps |
| 2560x1440 | 120 fps | 97 fps | 49 fps |
| 1920x1080 | 135 fps | 113 fps | 66 fps |

The slowest 1% of frames on High is about 51 fps.

## This copy

It uses the game's 1K textures instead of 2K, so surfaces are a little softer up close than in the stills and the video. The Windows launcher and most test scripts are left out.

## Known weak spots

- Nobody had played it by hand when it was published. It was tested with scripted input, so the difficulty is a guess.
- Nobody had listened to the sound; only the levels were measured.
- Far trees are plain cones and domes, and distant terraces read as straight lines.
- Rain is hard to see against bright water or sky.
- A few single blocks float on thin peaks.
