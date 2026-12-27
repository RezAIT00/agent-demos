# Tiny War: notes

## What it is
An 80-second film in two worlds: 1080 x 1350, 24 fps, 1,920 frames, 42 shots. The epic shots and the real shots show the same fight in the same place at the same moment. The last frame leads back into the first, so it loops. Blender 5.2.1, Cycles (OptiX) on one RTX 5090, built and rendered by Python scripts in background mode.

| Act | Film time | Where | What happens |
|---|---|---|---|
| 1 | 0:00 | The coffee table | The first punch, rolling coasters, the pumpkin that bursts like a mountain, an elbow drop onto a remote control |
| 2 | 0:19 | The ceiling fan | A tornado carries them up to a duel on the blades. In the real room, the fan is on its lowest setting |
| 3 | 0:30 | The sofa | They fall on fire, slam into the cushion, and a ghost pillow flops onto them. Then lightning from corduroy |
| 4 | 0:42 | The rug | A supersonic run, a rolling cardboard log and a colosseum that is really a waste bin |
| 5 | 0:56 | The open rug | A duel with a burning match and a toothpick. The picture flips between epic and real, faster and faster |
| 6 | 1:03 | The robot | A machine as big as a stadium. They press its power button |

## How it works
- **Small things filmed like big things.** In the epic shots, a fighter counts as 1.8 m tall. Almost everything is in focus, the air is hazy and time runs at about a fifth of its speed. A blurry background would give the real size away.
- **The pull-out.** The camera's distance grows by a steady factor per frame, and the fighters stay at the same spot on the screen. The two worlds swap on the fastest frame.
- **The room.** It is real 3D, measured from one photo. The camera of the photo was solved first, and the wide shot at 0:06 uses exactly that camera.
- **Every frame stands alone.** All motion is computed from the frame number, so frames can be rendered in any order.
- **One place for the truth.** After version 1, one file decides where the can is in every shot, so it can't heal or stand up again.

## Timeline (local time)
| Time | What happened |
|---|---|
| 26 Dec, 10:30 | The idea |
| 10:51 | Prompt finished, all agents started |
| 11:07 | The whole film plays in grey boxes |
| 14:03 | The room passes the comparison with the photo, final render starts |
| 14:12 | The cat is cut, the robot vacuum replaces her (follow-up 1) |
| 19:35 | Version 1 |
| 19:48 | Changes asked for: sound, fall, can (follow-up 2) |
| 23:05 | Version 2 |
| 27 Dec, 07:04 | Change asked for: music down (follow-up 3) |
| 07:07 | Version 3, the film in this folder |

## Checked on the film
- 1,920 frames, 80.000 seconds, none black or doubled
- the loop from the last frame back to the first
- flashing: at most 5 large brightness changes in any second (own limit: 6). This is our own test, not a certified one
- sound: -18.7 LUFS, peak -3.2 dB, no gaps. Quieter than usual on purpose, because the music was turned down and nothing was raised afterwards
- checked by the agents as stills, frame sequences and measurements, not by watching or listening

## Known weak spots
- 0:12: the pumpkin explodes and is whole again in the next shot.
- 0:28 to 0:30: the men on the fan are tiny and leave the picture for moments.
- 0:47 to 0:49: inside the log, red and blue are hard to tell apart.
- 0:50 to 0:52: the run around the can is very busy.
- 1:18 to the end: the arms under the robot are very small on a phone.
- The can looks darker in the epic shots than in the real ones.

## About these files
- `tiny-war.mp4` is an 89 MB copy. The [300 MB version](https://github.com/RezAIT00/agent-demos/releases/download/tiny-war-film/tiny-war-full-quality.mp4) is in the release.
- Not in the repo: the photo of the room, the Blender scenes, the scripts and the rendered frames.
