# Backyard POV (Agent Team)

One unbroken minute through a man's own eyes, made in Blender. He gets up from his armchair, walks to the back door, steps out into the garden, looks down at his shoes in the grass and up into the tree, turns to see his own house, and goes back inside.

**▶ [Watch the film](generations/opus-5.6-claude-code-team/backyard-pov.mp4)** (60 seconds, 1080p, with sound)

**⬇ [Download the Blender scene](https://github.com/RezAIT00/agent-demos/releases/download/backyard-pov-scene/backyard-pov-blender-scene.zip)** (1.08 GB zip, opens in Blender 5.2, [details](https://github.com/RezAIT00/agent-demos/releases/tag/backyard-pov-scene))

No camera footage and no AI video model: it is a 3D scene, path traced frame by frame. The eye blinks, refocuses and adapts when he steps from the dim room into the sun.

## The prompts

Twenty agents worked at the same time in one shared folder. An orchestrating agent wrote their prompts, reviewed the stills and gave the go for the render.

- [`prompt.md`](prompt.md) is the contract every agent read first: the film, the hard rules, who owns what, the shared tools and the quality loop.
- [`briefs/`](briefs/) holds the 20 briefs, one per agent.

| Area | Briefs |
|---|---|
| The house | [SHELL](briefs/02-shell.md) · [EXTERIOR](briefs/03-exterior.md) · [DOOR](briefs/04-door.md) · [LIVING](briefs/05-living.md) · [KITCHEN](briefs/06-kitchen.md) · [PROPS](briefs/07-props.md) |
| The garden | [LAWN](briefs/08-lawn.md) · [TREES](briefs/09-trees.md) · [PLANTS](briefs/10-plants.md) · [YARD](briefs/11-yard.md) · [HORIZON](briefs/12-horizon.md) · [LIFE](briefs/18-life.md) |
| The man | [BODY](briefs/14-body.md) · [BODYANIM](briefs/15-bodyanim.md) · [CAMERA](briefs/16-camera.md) · [VISION](briefs/17-vision.md) |
| Light, sound, render, review | [LIGHT](briefs/13-light.md) · [SOUND](briefs/19-sound.md) · [ASM](briefs/01-asm.md) · [CRITIC](briefs/20-critic.md) |

**To run it again:** replace `{{FOLDER}}` with an empty folder and save `prompt.md` there as `CONTRACT.md`. Give each agent its brief. The briefs also expect a few starter files from the orchestrating agent: a floor plan, a first scene assembler, a grey-box still, a render queue and a mail tool. Finished versions of the scripts are in [`source/core/`](generations/opus-5.6-claude-code-team/source/core/) and [`source/tools/`](generations/opus-5.6-claude-code-team/source/tools/).

The briefs are older than the rule that his hands are never in the picture. Where they still describe hands, the rule in `prompt.md` wins.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Claude Opus 5.6 (agent team)](generations/opus-5.6-claude-code-team/) | <img src="generations/opus-5.6-claude-code-team/stills/3-shoes-in-the-grass-20.1s.jpg" width="260" alt="Claude Opus 5.6: looking down at his own shoes in the grass, with tree shadows across the lawn"> | Claude Code (T3 Code), 20 agents | xhigh | **7 h 19 min** | [video](generations/opus-5.6-claude-code-team/backyard-pov.mp4) · [notes](generations/opus-5.6-claude-code-team/NOTES.md) · [contact sheet](generations/opus-5.6-claude-code-team/contact_sheet.jpg) · [scripts](generations/opus-5.6-claude-code-team/source/) · [Blender scene](https://github.com/RezAIT00/agent-demos/releases/tag/backyard-pov-scene) |

**Build time** is wall-clock time from the first brief to the completed render with sound; QA after that is not counted. The final render took about 4 h 36 min of it, on one RTX 3090 shared with another project. The 20 agents used 682 million tokens, which is $332.37 at API prices ([details](generations/opus-5.6-claude-code-team/generation.json)).

## Claude Opus 5.6 (agent team)

<img src="generations/opus-5.6-claude-code-team/stills/1-chair-00.6s.jpg" width="32%" alt="Seated in the armchair, his knees in view, a coffee table and rug in front of him"> <img src="generations/opus-5.6-claude-code-team/stills/2-to-the-door-05.3s.jpg" width="32%" alt="Walking toward the back door, sunlight on the wooden floor"> <img src="generations/opus-5.6-claude-code-team/stills/4-crown-27.0s.jpg" width="32%" alt="Looking up through the maple's crown into the sun">
<img src="generations/opus-5.6-claude-code-team/stills/5-his-house-42.1s.jpg" width="32%" alt="Looking back at his own house and patio from the lawn"> <img src="generations/opus-5.6-claude-code-team/stills/6-back-inside-58.6s.jpg" width="32%" alt="Back inside, looking out through the open door at the garden">

**To render a frame of the film yourself:** a frame rendered straight from the [Blender scene](https://github.com/RezAIT00/agent-demos/releases/tag/backyard-pov-scene) has no glare, blinks or soft edges yet. [`film_frame.py`](generations/opus-5.6-claude-code-team/film-frame/film_frame.py) renders any of the 1,800 frames with the film's settings and then runs the film's own eye step ([`source/post/`](generations/opus-5.6-claude-code-team/source/post/)) on it:

```
pip install numpy scipy opencv-python OpenEXR
python film_frame.py 603 --scene path/to/backyard-pov-scene --blender path/to/blender
```

<img src="generations/opus-5.6-claude-code-team/film-frame/film-and-scene.jpg" alt="Three frames of the film next to the same frames rendered from the scene: the room, his shoes in the grass, the maple's crown with the sun behind it">

Frames 18, 159, 603, 810, 1263 and 1758, rendered this way on an RTX 3060, differ from the video by 2.7 to 6.9 of 255 levels on average. The film took its exposure from a table of measured brightness that isn't in the repo. [`brightness.json`](generations/opus-5.6-claude-code-team/film-frame/brightness.json) replaces it. It was measured the same way, on smaller renders of every 10th frame.

**What still falls short:**
- The door frame fills much of the picture for about two seconds while he opens the door.
- Nothing of his body is visible between the chair and the lawn.
- The agents judged the soundtrack by measurements and spectrograms only. They cannot listen.

**Credits.** All sounds are real recordings. CC BY recordings by Tlee6552, soundbytez, nickrave, InspectorJ, juskiddink, joedeshon and IFartInUrGeneralDirection, and room acoustics by G. Götz, S. J. Schlecht and V. Pulkki (Aalto University), cut, filtered and mixed. Every recording with its link and licence is in the [sound credits](generations/opus-5.6-claude-code-team/CREDITS-sound.md). Many objects started from free 3D models and scans, listed in the [model credits](generations/opus-5.6-claude-code-team/CREDITS-models.md).
