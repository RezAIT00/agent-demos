# One Strike (Agent Team)

Two masked samurai, one strike, filmed as if by a camera running at 1,000 frames a second. Heavy rain in a flooded temple courtyard at night. A blade cuts a falling raindrop in two, the swords meet, time stops, and half a demon mask drops into the water. Ten shots, 36 seconds, made in Blender.

**▶ [Watch the film](generations/opus-5.6-gpt-6.3-astra-team/one-strike.mp4)** (36 seconds, 1080p, 24 fps, with sound) · [full-quality version](https://github.com/RezAIT00/agent-demos/releases/download/one-strike-scene/one-strike-master.mp4) (262 MB)

**⬇ [Download the Blender scenes](https://github.com/RezAIT00/agent-demos/releases/tag/one-strike-scene)** (all ten shots, each opens in Blender 5.2) · [sound files](https://github.com/RezAIT00/agent-demos/releases/download/one-strike-scene/one-strike-sound.zip) (34 MB)

No AI video or image model was used. 21 agents had 5 hours for everything, including the render. The armour, masks, swords, hair, cloth, courtyard, rain and splashes were built with Python scripts. The one ready-made model is a plain human body from Blender Studio (CC0), which sits under the armour.

## The prompts

One orchestrator led 21 agents, all in one shared folder.

- [`prompt.md`](prompt.md): the two messages that started it, word for word
- [`CONTRACT.md`](CONTRACT.md): the file every agent read first, with the ten shots, the two fighters, the world in metres, who owns what, the clock and the quality rules
- one brief per agent, and what the orchestrator sent them later: longer notes in [`messages/`](messages/) and 102 short ones in [`TEAM-MAIL.md`](messages/TEAM-MAIL.md)

| Agent | Model | Job | Prompts |
|---|---|---|---|
| DIRECTOR | Claude Opus 5.6 | Shots, rules, every review and approval | [prompt](prompt.md) · [contract](CONTRACT.md) |
| 01 ASM | Claude Opus 5.6 | Shot assembly, render queue, render farm | [brief](briefs/01-asm.md) · [messages](messages/01-asm.md) |
| 02 CAM | Claude Opus 5.6 | Cameras, timing, edit | [brief](briefs/02-cam.md) · [messages](messages/02-cam.md) |
| 03 LOOK | Claude Opus 5.6 | Light, haze, colour grade | [brief](briefs/03-look.md) · [messages](messages/03-look.md) |
| 04 POSE | Claude Opus 5.6 | Rig, poses, the finished fighters | [brief](briefs/04-pose.md) · [messages](messages/04-pose.md) |
| 05 KABUTO | Claude Opus 5.6 | Helmets | [brief](briefs/05-kabuto.md) · [messages](messages/05-kabuto.md) |
| 06 MASK | Claude Opus 5.6 | Masks and eyes, shot 2 | [brief](briefs/06-mask.md) · [messages](messages/06-mask.md) |
| 07 HAIR | Claude Opus 5.6 | White mane, moustache, shot 3 | [brief](briefs/07-hair.md) · [messages](messages/07-hair.md) |
| 08 CUIRASS | Claude Opus 5.6 | Body armour | [brief](briefs/08-cuirass.md) · [messages](messages/08-cuirass.md) |
| 09 SLEEVES | Claude Opus 5.6 | Shoulder shields and sleeves, then frame-by-frame checks | [brief](briefs/09-sleeves.md) · [messages](messages/09-sleeves.md) |
| 10 LEGS | Claude Opus 5.6 | Leg armour and sandals, shot 10 | [brief](briefs/10-legs.md) · [messages](messages/10-legs.md) |
| 11 HANDS | Claude Opus 5.6 | Gloved hands, shot 4 | [brief](briefs/11-hands.md) · [messages](messages/11-hands.md) |
| 12 KATANA | Claude Opus 5.6 | Swords, shot 7 | [brief](briefs/12-katana.md) · [messages](messages/12-katana.md) |
| 13 CLOTH | Claude Opus 5.6 | Trousers, robes, sashes | [brief](briefs/13-cloth.md) · [messages](messages/13-cloth.md) |
| 14 COURT | Claude Opus 5.6 | Flooded temple courtyard | [brief](briefs/14-court.md) · [messages](messages/14-court.md) |
| 15 BACKDROP | Claude Opus 5.6 | Forest, mist, sky, shot 9 | [brief](briefs/15-backdrop.md) · [messages](messages/15-backdrop.md) |
| 16 RAIN | Claude Opus 5.6 | Rain, shot 1 | [brief](briefs/16-rain.md) · [messages](messages/16-rain.md) |
| 17 WET | Claude Opus 5.6 | Water on every surface | [brief](briefs/17-wet.md) · [messages](messages/17-wet.md) |
| 18 SPLIT | Claude Opus 5.6 | The cut raindrop, shot 6 | [brief](briefs/18-split.md) · [messages](messages/18-split.md) |
| 19 SPLASH | Claude Opus 5.6 | Splashes, shot 5 | [brief](briefs/19-splash.md) · [messages](messages/19-splash.md) |
| 20 SPARKS | Claude Opus 5.6 | The clash, shot 8 | [brief](briefs/20-sparks.md) · [messages](messages/20-sparks.md) |
| 21 SOUND | GPT-6.3 Astra | The whole soundtrack | [brief](briefs/21-sound.md) · [messages](messages/21-sound.md) |

### To run it again

1. Make an empty folder with `CONTRACT.md` in it, and move its clock times to your start.
2. Copy `tools/`, `core/common.py`, `core/joints.json` and `work/DIRECTOR/body.py` from [`source/`](generations/opus-5.6-gpt-6.3-astra-team/source/). They are the render queue, the mailbox and the body everyone fits their work to.
3. Replace `{{FOLDER}}` and `{{BLENDER}}` with your paths.
4. Give one agent [`prompt.md`](prompt.md) and the contract, and let it hand out the 21 briefs. This run used T3 Code's `delegate_task`.

The slots and memory limits in the contract are for a 32 GB graphics card and 64 GB of memory. **To only look around in the film's scenes**, download the Blender files above.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Claude Opus 5.6 + GPT-6.3 Astra (agent team)](generations/opus-5.6-gpt-6.3-astra-team/) | <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/12-time-stops-25.1s.jpg" width="260" alt="Claude Opus 5.6 and GPT-6.3 Astra: two samurai with crossed swords in the rain, a red demon mask lit by a burst of sparks"> | Claude Code and Codex (T3 Code), 1 orchestrator + 21 agents | xhigh (orchestrator), high (agents) | **4 h 23 min** | [film](generations/opus-5.6-gpt-6.3-astra-team/one-strike.mp4) · [notes](generations/opus-5.6-gpt-6.3-astra-team/NOTES.md) · [contact sheet](generations/opus-5.6-gpt-6.3-astra-team/contact_sheet.jpg) · [scripts](generations/opus-5.6-gpt-6.3-astra-team/source/) · [Blender scenes](https://github.com/RezAIT00/agent-demos/releases/tag/one-strike-scene) |

**Build time** is wall-clock time from the go to the finished film, with all rendering. A first complete version was ready after 4 hours; the rest went into fixing the clash. Finding the idea is not counted. The 22 agents used 789 million tokens, which is $353.68 at list prices ([details](generations/opus-5.6-gpt-6.3-astra-team/generation.json)).

## Claude Opus 5.6 + GPT-6.3 Astra (agent team)

<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/01-the-drop-00.1s.jpg" width="32%" alt="A huge raindrop with both samurai upside down inside it, lanterns glowing behind"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/02-the-courtyard-04.3s.jpg" width="32%" alt="The two fighters facing each other across a flooded courtyard in the rain"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/03-the-black-mask-07.0s.jpg" width="32%" alt="Extreme close-up of a wrinkled black iron mask, one eye looking out">
<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/04-the-red-demon-08.0s.jpg" width="32%" alt="A crimson demon mask with gold teeth under a horned helmet with a white mane"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/05-the-gold-fang-10.0s.jpg" width="32%" alt="A drop of water hanging from the demon's gold fang"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/06-the-draw-12.3s.jpg" width="32%" alt="A gloved hand pushing the sword out of its scabbard, light running along the steel">
<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/07-the-step-14.3s.jpg" width="32%" alt="An armoured foot driving into the water, a splash rising around it"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/08-before-the-cut-15.2s.jpg" width="32%" alt="A falling drop with the red demon upside down inside it, just before the blade arrives"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/09-one-drop-two-halves-18.6s.jpg" width="32%" alt="The raindrop cut into two halves by the blade, each with its own demon inside">
<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/10-in-the-steel-22.3s.jpg" width="32%" alt="The demon's face reflected in the polished steel of the sword"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/11-the-clash-24.0s.jpg" width="32%" alt="The swords meet in a burst of sparks between the two masks"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/12-time-stops-25.1s.jpg" width="32%" alt="Time stops: the red demon lit by frozen sparks behind crossed swords">
<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/13-the-orbit-28.8s.jpg" width="32%" alt="Both fighters locked together in side view, surrounded by hanging drops"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/14-mask-to-mask-31.1s.jpg" width="32%" alt="The camera ends close on the black mask, sparks between the two helmets"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/15-the-cut-35.3s.jpg" width="32%" alt="Half of the demon mask lying in the water, the fighters out of focus behind it">

**The pictures in the drops and in the steel are real.** In the opening shot, the fighters inside the drop are the 3D scene itself, bent by the water. The demon in the sword is a true reflection. For the cut drop and the orbit, the drops look into 360-degree pictures rendered from the same scene. The cut is a fluid simulation for its first half and shaped by hand after that.

**What still falls short:**
- The foot splash at 14 s looks a little like torn glass.
- In the sword shot (20–22 s) it is not obvious at first that you are looking at a reflection.
- The first frames of the clash (22.5 s) are very dark after the bright shot before it.
- One tiny forked spark hangs beside the demon at about 26 s.
- When time starts again at 31.6 s, the black fighter's sash settles too fast.
- The picture was checked frame by frame, not by watching it play. The sound agent reports listening to it in parts. No person had checked either when the film was delivered.

**Credits.** Human body: Blender Studio Human Base Meshes (CC0). Six ground, wood and bark textures and one night sky from Poly Haven (CC0). 30 CC0 recordings from Freesound. Everything with links is in the [credits](generations/opus-5.6-gpt-6.3-astra-team/CREDITS.md).
