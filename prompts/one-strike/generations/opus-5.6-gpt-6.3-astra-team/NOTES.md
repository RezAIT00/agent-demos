# One Strike: notes

## What it is
Ten shots, 1920 x 1080, 24 fps: 854 frames of picture and one second of black for the rain to fade, 36.6 seconds in all. Blender 5.2.1 LTS, Cycles (OptiX) on one RTX 5090, built and rendered by Python scripts in background mode.

| Shot | Film time | What happens | Agent |
|---|---|---|---|
| 1 The drop | 0:00 | Both fighters upside down in a falling raindrop, then the real courtyard | RAIN |
| 2 Black | 0:04.5 | Into the black iron mask: water, breath, one eye | MASK |
| 3 Red | 0:07.5 | The demon in lightning, a drop on his gold fang | HAIR |
| 4 The draw | 0:10.3 | The thumb on the guard, the blade comes out | HANDS |
| 5 The step | 0:12.6 | The foot hits the water | SPLASH |
| 6 The split | 0:14.8 | The blade cuts one raindrop in two | SPLIT |
| 7 The steel | 0:19.3 | Along the blade, the demon in its reflection | KATANA |
| 8 The clash | 0:22.4 | First spark, then the burst | SPARKS |
| 9 The orbit | 0:25.1 | Time almost stops, one move around both fighters | BACKDROP |
| 10 The cut | 0:31.6 | Real speed again. Half the demon mask falls into the water | LEGS |

## How it works
- **One contract.** The orchestrator fixed shots, positions, names, file formats and clock times first, so 21 agents could start at once.
- **Every shot has an owner.** The ten agents in the table also built a part (mask, hair, swords and so on) and were responsible for their shot's finished picture.
- **Slow motion is one curve per shot.** Rain, ripples, cloth, hair, sparks and beads all read the same shot clock, so they slow down together.
- **Every frame stands alone.** All motion is keyframed or stored per frame, so frames can be rendered in any order. The render farm did every eighth frame first to show faults early.
- **The cut drop** is a fluid simulation on the sword's real cross-section up to frame 57 of the shot, then blends into two shaped halves with a string of beads between them.
- **The haze** in shots 3, 8, 9 and 10 is added in the colour grade from the depth of the picture. In the other shots it is in the scene.
- **A few repairs were made on finished frames:** a white oval and a red reflection on a blade in the clash, lone bright dots on the steel in shots 4 and 7, and a 13-frame blend in the orbit, where the sash was replaced.

## Timeline (local time)
| Time | What happened |
|---|---|
| 09:12 | Start |
| 09:16–09:19 | Contract written, all 21 agents started |
| 09:35 | All ten shots as a grey rough cut |
| 10:58 | The fighters are final, shot 6 starts its final render |
| 11:24 | Nine of the ten shots are in the render farm |
| 13:12 | First complete final film |
| 13:15–13:32 | Second round on the clash and the start of the orbit |
| 13:36 | Film delivered, 36 minutes before the limit |

## Rendering
| Shot | Samples | Average per frame |
|---|---|---|
| 1, background pass | 48 | 22.7 s |
| 1 | 48 | 8.7 s |
| 2 | 48 | 9.1 s |
| 3 | 32 | 18.6 s |
| 4 | 32 | 6.1 s |
| 5 | 48 | 20.1 s |
| 6 | 128 | 2.8 s |
| 7 | 48 | 16.2 s |
| 8 | 32 | 14.8 s |
| 9 | 32 | 9.2 s |
| 10 | 32 | 19.3 s |

The averages are wall-clock times with up to three jobs on the card at once, some of them from an unrelated project. 1,108 frames were rendered for the final film, counting the background pass and everything done twice.

## Checked on the final file
- 878 frames, none missing, doubled or out of place, every frame compared with its graded picture
- all nine cuts on the planned frame, the last 24 frames fully black
- -14.1 LUFS, peak -1.7 dB, sound events within one frame of the picture
- checked as stills, frame sequences and measurements, not by watching it play. The sound agent reports listening to its mix in parts.

## Known weak spots
- 14 s: the splash looks a little like torn glass.
- 20–22 s: it takes a moment to see that the demon is a reflection.
- 22.5 s: the first frames of the clash are very dark after the bright steel.
- 25.8–26.2 s: one tiny forked spark beside the demon.
- 31.6 s: the black fighter's sash settles too fast.

## About these files
- `one-strike.mp4` is a 94 MB two-pass copy. The [262 MB original](https://github.com/RezAIT00/agent-demos/releases/download/one-strike-scene/one-strike-master.mp4) is in the release; the sound is identical.
- The [Blender scenes](https://github.com/RezAIT00/agent-demos/releases/tag/one-strike-scene) are the ones the film was rendered from, with file paths cleaned up. One frame of each was rendered again and matches the film's render before the grade.
- [`source/README.md`](source/README.md) explains the scripts.
- In the prompts and scripts, local paths are replaced with `{{FOLDER}}` and `{{BLENDER}}`, and the name of an unrelated project with `{{OTHER_JOB}}`. Nothing else in them was changed.
- Not in the repo: rendered frames, simulation data, test images and reference photos. Links to test images inside the agents' notes therefore don't work.
