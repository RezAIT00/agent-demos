# Marmalade and the Midnight Star (Agent Team)

An animated Christmas short made in Blender, without words. On Christmas Eve the star on the great tree goes dark and takes every light in the village with it. All that is left is the small flame in the lantern of Marmalade, the lamplighter cat. So he climbs.

**▶ [Watch the film](generations/opus-5.6-claude-code-team/marmalade-and-the-midnight-star.mp4)** (2 min 20 s, 1920×804, 24 fps, with sound) · [full quality, 435 MB](https://github.com/RezAIT00/agent-demos/releases/download/marmalade-scene/marmalade-and-the-midnight-star-full-quality.mp4)

**⬇ [Download the Blender scenes](https://github.com/RezAIT00/agent-demos/releases/tag/marmalade-scene)** (every scene of the film and the whole village, each opens in Blender 5.2) · [sound files](https://github.com/RezAIT00/agent-demos/releases/download/marmalade-scene/marmalade-sound.zip) (717 MB)

No ready-made models and no AI video model. The agents wrote Python scripts that build the characters, fur, clothes, village, valley and sky in Blender, animate them and light them. The score was written for the film and is played from recordings of single notes on real instruments.

## The prompts

One orchestrator ran eleven agents, all in one shared folder.

- [`prompt.md`](prompt.md) is the message the orchestrator got.
- [`CONTRACT.md`](CONTRACT.md) is the file every agent read first: story, shot list to the frame, a map of the world in metres, light, colours, cast, technical facts, who owns what, and the quality checklist.
- [`briefs/`](briefs/) holds one brief per agent, and two messages to the whole team: [`START-A.md`](briefs/START-A.md) for the first phase and [`COLOUR-AND-DETAIL.md`](briefs/COLOUR-AND-DETAIL.md), the round for more colour and detail.
- [`ACTING.md`](generations/opus-5.6-claude-code-team/source/ACTING.md) sets out how the characters act.

| Agent | Owns | Brief |
|---|---|---|
| 00 | direction, reviews, the final say on every shot | [orchestrator](briefs/00-ORCHESTRATOR.md) |
| 01 | tools, render, edit | [pipeline](briefs/01-PIPELINE.md) |
| 02 | look, sky, colour grade | [look](briefs/02-LOOKDEV.md) |
| 03 | Marmalade: model, rig, fur | [hero cat](briefs/03-HERO-CAT.md) |
| 04 | the other animals and 24 villagers | [supporting cast](briefs/04-SUPPORTING-CAST.md) |
| 05 | village and windowsill | [village](briefs/05-VILLAGE.md) |
| 06 | valley and great tree | [landscape](briefs/06-LANDSCAPE.md) |
| 07 | props, train, sleigh, effects | [props and effects](briefs/07-PROPS-FX.md) |
| 08 | cameras and lighting | [photography](briefs/08-DP.md) |
| 09 | Marmalade's animation | [hero animation](briefs/09-HERO-ANIMATION.md) |
| 10 | everybody else's animation | [ensemble animation](briefs/10-ENSEMBLE-ANIMATION.md) |
| 11 | music and sound | [sound](briefs/11-SOUND.md) |

### Run it again with your own agents

1. Make an empty folder. Put `CONTRACT.md` in it and the twelve numbered briefs in a subfolder called `prompts`.
2. Replace `{{FOLDER}}`, `{{BLENDER}}` and `{{PYTHON}}` with your own paths, and the hardware in sections 9 and 11 of the contract with yours.
3. Give one agent [`00-ORCHESTRATOR.md`](briefs/00-ORCHESTRATOR.md) and tell it to start with phase 0. `prompt.md` itself continues from tools and a few drafts that already existed, so it mentions files that are not here.

### Rebuild this film

1. Copy [`source/`](generations/opus-5.6-claude-code-team/source/) into an empty folder and unpack [`marmalade-build-data.zip`](https://github.com/RezAIT00/agent-demos/releases/download/marmalade-scene/marmalade-build-data.zip) over it.
2. Put the path of your Blender 5.2 in `tools/_blq.py`, where it says `{{BLENDER}}`.
3. Build the models (about 8 minutes on a fast PC), then render any frame:

```
python tools/build.py --all
python tools/still.py SH140 --frame 2800
```

You need Windows, an NVIDIA card and Python with NumPy, SciPy, SoundFile and Pillow. [`core/README.md`](generations/opus-5.6-claude-code-team/source/core/README.md) explains all the tools. If you only want to look around, take the finished scenes from the [download](https://github.com/RezAIT00/agent-demos/releases/tag/marmalade-scene) instead.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Claude Opus 5.6 (agent team)](generations/opus-5.6-claude-code-team/) | <img src="generations/opus-5.6-claude-code-team/stills/14-the-snow-globe-130.8s.jpg" width="260" alt="Claude Opus 5.6: the village inside a snow globe, with Marmalade's huge face behind the glass"> | Claude Code (T3 Code), 1 orchestrator and 11 agents | xhigh | **42 h 12 min** | [video](generations/opus-5.6-claude-code-team/marmalade-and-the-midnight-star.mp4) · [notes](generations/opus-5.6-claude-code-team/NOTES.md) · [contact sheet](generations/opus-5.6-claude-code-team/contact_sheet.jpg) · [scripts](generations/opus-5.6-claude-code-team/source/) · [Blender scenes](https://github.com/RezAIT00/agent-demos/releases/tag/marmalade-scene) |

**Build time** is wall-clock time from the orchestrator's start to the finished film. The main render took 16 h 46 min of it, on one RTX 5090 that was shared with other projects. The twelve agents used 3.41 billion tokens, nearly all of them cached, which is $1,608.26 at API prices ([details](generations/opus-5.6-claude-code-team/generation.json)).

## Claude Opus 5.6 (agent team)

<img src="generations/opus-5.6-claude-code-team/stills/01-the-snowflake-001.2s.jpg" width="32%" alt="A glassy six-armed snowflake in front of northern lights and soft golden lights"> <img src="generations/opus-5.6-claude-code-team/stills/02-the-valley-006.2s.jpg" width="32%" alt="The whole valley at night: the village and its tree on the shore of a frozen lake, a steam train, forest, mountains and northern lights"> <img src="generations/opus-5.6-claude-code-team/stills/03-main-street-013.2s.jpg" width="32%" alt="Main Street with candy-coloured shops, strings of lights and animals in the snow, the great tree at its end">
<img src="generations/opus-5.6-claude-code-team/stills/04-the-sneeze-024.3s.jpg" width="32%" alt="Marmalade, an orange cat with big green eyes, a red hat and a red scarf, covered in snow after his sneeze"> <img src="generations/opus-5.6-claude-code-team/stills/05-the-frozen-lake-037.5s.jpg" width="32%" alt="Marmalade struggles for balance on the mirror-like ice in front of the village gate"> <img src="generations/opus-5.6-claude-code-team/stills/06-pip-057.4s.jpg" width="32%" alt="Pip, a small mouse in a blue bobble hat, looks sad beside Marmalade and his lantern">
<img src="generations/opus-5.6-claude-code-team/stills/07-the-top-of-the-tree-071.6s.jpg" width="32%" alt="Marmalade beside the dark star at the top of the tree, in front of a huge moon"> <img src="generations/opus-5.6-claude-code-team/stills/08-the-star-ignites-076.2s.jpg" width="32%" alt="The star bursts into golden and violet rays next to Marmalade"> <img src="generations/opus-5.6-claude-code-team/stills/09-the-northern-lights-082.7s.jpg" width="32%" alt="The village glows again in its wide valley under strong northern lights">
<img src="generations/opus-5.6-claude-code-team/stills/10-the-snowdrift-091.8s.jpg" width="32%" alt="Marmalade in a snowdrift, hugged by the whole village under falling confetti"> <img src="generations/opus-5.6-claude-code-team/stills/11-the-great-waltz-098.0s.jpg" width="32%" alt="Animals in bright winter clothes dance in the village square"> <img src="generations/opus-5.6-claude-code-team/stills/12-the-sleigh-108.8s.jpg" width="32%" alt="Juniper the reindeer pulls Marmalade in a red sleigh past a snowflake-shaped firework">
<img src="generations/opus-5.6-claude-code-team/stills/13-the-rooftop-123.7s.jpg" width="32%" alt="Marmalade on the bakery roof under the northern lights, with Pip asleep against him"> <img src="generations/opus-5.6-claude-code-team/stills/14-the-snow-globe-130.8s.jpg" width="32%" alt="The village inside a snow globe, with Marmalade's huge face behind the glass"> <img src="generations/opus-5.6-claude-code-team/stills/15-merry-christmas-137.5s.jpg" width="32%" alt="&quot;Merry Christmas&quot; written in gold stardust in front of the tree">

**What still falls short:**
- In the last half second of the great waltz (1:43) Pip's cap sinks into the scarf.
- Just before the village turns into a snow globe (2:08), two villagers show as tiny specks in the white.
- Marmalade's eyes are not quite right in a few blurred frames of the climb and the slide.
- The agents judged the music, the sound and the movement by measurements and still pictures. They cannot listen or watch.

## Credits

The music is original, apart from two carols in new arrangements: "Silent Night" and part of "We Wish You a Merry Christmas" (1:34 to 1:44). Every recording is CC0. The [credits](generations/opus-5.6-claude-code-team/CREDITS.md) name all sources and have a note on the second carol that you should read before you reuse the soundtrack. The [full list](generations/opus-5.6-claude-code-team/CREDITS_sound_files.csv) has all 1,748 sound files.
