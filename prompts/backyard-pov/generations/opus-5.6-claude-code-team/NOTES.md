# Backyard POV: notes

## What it is
One unbroken first-person shot, 1920 x 1080, 30 fps, 1800 frames, 60 s. Blender 5.2.0 LTS, Cycles (OptiX) on one RTX 3090, built and rendered by Python scripts in background mode. Twenty agents each owned one area and published it as one file; a shared assembler links the files into the scene.

## How the eye works
- **Movement** (`core/camera.json`, made by `work/CAMERA/`): the gaze moves first and the head follows. Median head speed 13 degrees per second, 95 % of the time under 77. Walking has two vertical peaks per stride, and the eye steadies the view as real eyes do.
- **Seeing** (`post/eye.py`, `post/adapt.py`): glare, exposure that adapts from room to garden and back, softer edges away from the gaze, eyelids for the blinks and the response curve of the eye. It works on the scene-linear frames after rendering. Depth of field and motion blur (180 degree shutter) are rendered.
- **His body** (`work/BODY/`, `work/BODYANIM/`): knees, legs and shoes are in the picture when he would see them. Planted feet do not slide. Hands, forearms and sleeves were projected through the eye for every frame: 0 of 1800 frames show any of them, and the door lever is out of view while it turns.

## What is in the scene
| Area | What was built |
|---|---|
| Lawn | 26,700 scattered clumps of modelled blades, clover and dead grass, pressed down where he steps |
| Hero tree | a Norway maple on its own grown skeleton, 5.2 million triangles drawn, swaying with the shared wind |
| Beds and shrubs | 2.4 million unique triangles, leaves cut from leaf scans |
| Small things indoors | 799 objects, from the mug to the dog lead |
| Beyond the fence | neighbours' houses, ten tree species, poles and wires, 3.2 million triangles |
| Life | finches at the bird bath, a butterfly, falling leaves, thistle down |

Grass, leaves, curtains, laundry and the sound of the wind all follow one wind function, `core/wind.py`.

## Sound
`audio/mix.py` places 61 real recordings around the head and turns them against the head movement with measured head responses (SADIE II). All 62 footsteps land within 15 ms of the picture. The garden opens up with the angle of the door. Integrated loudness is -16.2 LUFS, peak -1.6 dB.

## Rendering
- 48 samples per pixel with OpenImageDenoise, half-float EXR. In blind still tests 48, 64 and 96 samples could not be told apart.
- 21:20 to 01:56 for 1800 frames, 9.2 seconds of wall-clock time per frame on average, with another project on the same graphics card. About 6 GB of graphics memory.
- `render/night.py` ran the night: it rendered, developed the frames, encoded them and could pick up where it stopped.

## Known weak spots
- The door frame fills much of the picture for about two seconds while he opens the door.
- Nothing of his body shows between the chair and the lawn (about 3.5 to 19 s).
- Some shrub leaves are plain up close, and the shingle rows look slightly stepped.
- The bird he looks up at near 29 s may be hidden behind leaves.
- The agents checked the soundtrack by measurements and spectrograms only.

## About these files
- The scripts are the agents' working files. They need the downloaded models, textures and recordings, which are not in the repo, so they do not run from a fresh clone.
- Local paths are replaced with `{{FOLDER}}`, `{{BLENDER}}` and `{{OTHER_PROJECT}}`.
- For publishing, that night's clock schedule was left out of `prompt.md`, and a few lines in it and in the VISION and SOUND briefs were cut or reworded. The rest is as the agents got it.
- `backyard-pov.mp4` is a 94 MB two-pass copy, because the 289 MB master is too large for GitHub. The sound is identical.
- The Blender scene is a separate [download](https://github.com/RezAIT00/agent-demos/releases/tag/backyard-pov-scene): one main file that links the 14 parts, with their textures. His hands and sleeves are switched off in it, since the film never shows them. The sound and the eye effects in `post/` are not part of it.
- Test and QA scripts and rendered frames are not in the repo.
