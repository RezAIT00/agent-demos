# Raindrop Worlds: notes

## What it is
One unbroken camera move through seven worlds, 1080 x 1350, 30 fps, 1,800 frames, 60 seconds. The last frame leads back into the first, so it loops. Blender 5.2.0, Cycles (OptiX) on one RTX 3090, built and rendered by Python scripts in background mode.

| World | Film time | What happens | Law it bends |
|---|---|---|---|
| Window | 0:00 | A wall of raindrops with a world in each. One lifts off the glass and swallows us | every drop holds a world |
| Inside out | 0:04.5 | A lantern-lit town lines the inside of a ball. Balloons, a night market, giant goldfish | inside and outside |
| Sea wall | 0:14 | The ocean stands up like a wall and a ship sails up it. A whale jumps under a hanging city | up and down |
| Dew string | 0:23 | A spider web with a tiny planet in every drop: blossom, lagoon, autumn, ice, mushrooms, desert | size and time |
| Frozen rain | 0:32 | Time stops in a flooded city at night. The street folds up into the sky | time |
| Kaleidoscope | 0:42 | A town and its flowers in a real mirror kaleidoscope | reflection |
| Eye | 0:49 | The round city is the iris of an eye. In it, the window from the first second | the viewer |

## How it works
- **One contract.** The orchestrator fixed the story second by second, the frames, the joins, the file layout and the clock first, so nine agents could start at once.
- **One agent per world.** Each of the seven builders made a whole world: models, light, motion and camera. The director reviewed all of them and packed the final scenes. The sound designer worked from a cue list.
- **The drop is the door.** Each world ends in front of a drop that holds the next one. In the scene, the drop shows 45 finished pictures of that next world. When the drop fills the screen, the film goes on in the next scene with the same camera, so there is no cut to see.
- **The 60-tile test.** The team printed one frame for every second as a small tile and scored each one from 1 to 10. A tile below 8 had to be reworked.
- **Every frame stands alone.** All motion is computed from the frame number, so frames can be rendered in any order.
- **Nothing was added after rendering.** The frames in the film are what Blender's F12 gives you.
- **The drops on the window** show still pictures of the film's own worlds, bent by the shape of each drop. The big one shows the real next scene.

## Timeline (local time)
| Time | What happened |
|---|---|
| 08:32 | Start, all nine agents at work |
| 10:20 | The whole minute as a rough cut |
| 12:45 | Sound finished |
| 13:01 | First final frames, while the last worlds get their polish |
| 14:00 | All seven worlds finished |
| 19:52 | Last frame rendered |
| 19:56 | Film finished |

About 13 minutes of this were a pause at a usage limit.

## Rendering
| World | Samples | Pictures | Average | Slowest |
|---|---|---|---|---|
| Window | 128 | 180 | 4.5 s | 6.4 s |
| Inside out | 128 | 330 | 20.6 s | 29.8 s |
| Sea wall | 64 | 315 | 20.4 s | 30.1 s |
| Dew string | 128 | 315 | 19.3 s | 49.2 s |
| Frozen rain | 128 | 342 | 38.7 s | 66.3 s |
| Kaleidoscope | 128 | 465 | 5.1 s | 19.7 s |
| Eye | 128 | 420 | 18.6 s | 42.9 s |

The pictures include the 45 for each join and the ones that were rendered twice. The times are wall-clock times with two jobs on the card at once.

## Checked on the final film
- 1,800 frames, none missing, damaged or frozen
- all seven joins, including the one from the last frame back to the first
- the team's own scores for the 60 tiles: 8.9 on average, none below 8
- sound: exactly 60 seconds, -16.0 LUFS, peak -2.2 dB
- checked as stills, frame sequences and measurements, not by watching it play. No person had listened to the sound when the film was finished.

## Known weak spots
- 0:19: a small dark spot shows on the whale's throat for about ten frames.
- 0:27: the village on the ice planet is a little dark.
- 0:32 and 0:36 to 0:39: the night city got the team's lowest scores, with five tiles at 8.
- 0:45: the picture gets much brighter for a moment when the petals fold. That was planned, but it is strong.

## About these files
- `raindrop-worlds.mp4` is a 90 MB two-pass copy. The [564 MB version](https://github.com/RezAIT00/agent-demos/releases/download/raindrop-worlds-scene/raindrop-worlds-full-quality.mp4) is in the release.
- The [Blender scenes](https://github.com/RezAIT00/agent-demos/releases/tag/raindrop-worlds-scene) are the ones the film was rendered from, with file paths cleaned up. Two frames of each were rendered again and match the film.
- [`source/README.md`](source/README.md) explains the scripts.
- In the prompt and scripts, local paths are replaced with placeholders such as `{{FOLDER}}`, and private setup details are removed.
- Not in the repo: rendered frames, test images, large helper data, and the notes the agents sent each other during the build.
