# REFUGE: notes

## What it is
One continuous 30-second shot, 1920 x 1080, 24 fps, 720 frames. Blender 5.2.3 LTS, Cycles (OptiX) on one RTX 4070 Ti, built and rendered by Python scripts in background mode. Each of the ten agents owned one part and handed over a `.blend`; one agent merged them into the master scene.

## How it works
- **One control object.** Growth, ageing, time of day, wetness, the lamp and the wipe are all driven from one empty called `CTRL`. That is why the moss, trees, rust and light stay in step.
- **The wireframe is the real mesh.** It is a second render of the same frame with the same camera, joined to the picture at the wipe line.
- **The captions use scene data:** a real vertex on the hose, the real camera path, and the real wing and head curves.
- **The tree at the end is the seedling from 8.3 s**, in the same spot.
- **No simulations.** The drop, splash and growth are modelled or computed in code.

## Timeline (local time)
| Time | What happened |
|---|---|
| 12:50 | Orchestrator starts |
| 12:54–12:56 | All ten agents start |
| 13:10 | Cycles chosen after speed tests |
| 13:35 | First complete 30 s preview with sound |
| 13:46 | Final render starts, section by section, while later sections are still being built |
| 14:48 | First complete final film |
| 14:56 | Polished version 1 delivered |
| 15:00 | Round 2: new look for the birds |
| 15:35 | Version 2 delivered, 15 minutes before the deadline |

## Rendering
| Frames | Samples | Average per frame |
|---|---|---|
| 1–108, opening macro | 64 (256 for frames 34–52) | 2.9 s at 64 samples |
| 109–509, wasteland and forest | 32 | 3.5 s |
| 539–720, birds | 24 | 6.2 s |
| Wireframe frames | 8 | about 1 s |

All with OptiX denoising and a fixed seed. Frames 289–317 and 510–538 are full wireframe, so no finished picture was rendered for them.

## Checked on the final file
- 720 frames, 30.0 s, no black, frozen or repeated frames, decodes without errors
- -16.1 LUFS, peak -2.1 dB
- Wipe alignment and all three captions checked on decoded frames
- The picture was checked as stills, strips and measurements, not by watching it play. The sound was measured against the picture. One of the GPT agents also reported listening to a downmix.

## Known weak spots
- 1.4–2.1 s: fine grain on some droplets.
- 3.3 s: a highlight crosses the slash in EP / CR.
- About 4 s: the millimetre label sits briefly over the finished picture.
- 13.8–14.2 s: the wireframe grass shimmers.
- 15.8 s: MINE 17 is hard to read under heavy rust.
- 20.8–21.2 s: the last wingbeats in the wireframe look slightly stepped.
- 27.7 s: a tiny glint under the second bird's wing.
- 28.5 s: the chirp comes about 0.1 s after the head starts to lift.
- The second bird's back goes blue-grey in the amber light.
- The fine feather fuzz and the thinnest nest straw are hidden in the wireframe, so there the wireframe is not the complete mesh.

## About these files
- `refuge.mp4` is a 94 MB two-pass copy. The [121 MB original](https://github.com/RezAIT00/agent-demos/releases/download/refuge-scene/refuge.mp4) is in the release; the sound is identical.
- The [Blender scene](https://github.com/RezAIT00/agent-demos/releases/tag/refuge-scene) is the last master file, with the rust chip on the 1 of MINE 17 removed. The first 21 seconds of the film were rendered from two slightly earlier ones.
- [`source/README.md`](source/README.md) explains the scripts and the build order.
- In the prompts and scripts, local paths are replaced with placeholders such as `{{FOLDER}}`. The app's sender line was cut from `prompt.md` and `ROUND-2.md`. Nothing else in them was changed.
- Not in the repo: rendered frames, test images, the agents' measurement logs and the original film. Links to test images inside the agents' notes therefore don't work.
