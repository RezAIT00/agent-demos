# REFUGE (Agent Team)

A dead rescue robot lies in a wasteland. A drop of water lands on it, moss grows, a forest arrives, and two birds build a nest in its open chest. It is one unbroken 30-second shot, made in Blender. Three times, a line wipes the picture into its own wireframe and back.

**▶ [Watch the film](generations/opus-5.6-gpt-6.3-astra-team/refuge.mp4)** (30 seconds, 1080p, 24 fps, with sound) · [full-quality version](https://github.com/RezAIT00/agent-demos/releases/download/refuge-scene/refuge.mp4) (121 MB)

**⬇ [Download the Blender scene](https://github.com/RezAIT00/agent-demos/releases/download/refuge-scene/refuge-blender-scene.zip)** (87 MB zip, opens in Blender 5.2, [details](https://github.com/RezAIT00/agent-demos/releases/tag/refuge-scene))

It remakes a [30-second 3D film that OpenAI posted on X](https://x.com/OpenAI/status/2135793213541896601), and the task was to beat it. The catch: **the team never saw the original.** One agent watched it and described it in words only. The eleven agents who built the film worked from that text, with a hard limit of 3 hours.

> **Source and rights.** Unofficial remake, not affiliated with or endorsed by OpenAI. The idea and shot design of the original belong to its makers. No frame, model or sound from it is in this repo. Everything here was built from the written brief.

## The prompts

One orchestrator led ten agents, five on each model, all in one shared folder.

- [`prompt.md`](prompt.md) is what the orchestrator was given: the deadline, the team, how to run it and what to deliver.
- [`BRIEF.md`](BRIEF.md) is the film in words, second by second, plus how it should beat the original. Everyone read it first.
- [`ROUND-2.md`](ROUND-2.md) is the only later message to the orchestrator. It was sent when the first version was done and asks for better birds.

The orchestrator wrote the rest while the clock ran:

- [`CONTRACT.md`](CONTRACT.md): positions, names, frame numbers and budgets, so ten agents could build at once
- [`CHANGES.md`](CHANGES.md), [`DIRECTOR_NOTES_1.md`](DIRECTOR_NOTES_1.md) and [`DIRECTOR_NOTES_2.md`](DIRECTOR_NOTES_2.md): decisions and review notes
- one brief per agent and every message after it:

| Seat | Model | Job | Prompts |
|---|---|---|---|
| Orchestrator | Claude Opus 5.6 | Shared rules, review of every render, schedule, final decisions | [prompt](prompt.md) · [round 2](ROUND-2.md) |
| 1 | Claude Opus 5.6 | Camera path, timing, master scene | [brief](briefs/01-camera-master.md) · [messages](messages/01-camera-master.md) |
| 2 | Claude Opus 5.6 | Chest cavity, hoses, opening macro set | [brief](briefs/02-cavity-hoses.md) · [messages](messages/02-cavity-hoses.md) |
| 3 | Claude Opus 5.6 | Bird performance | [brief](briefs/03-bird-performance.md) · [messages](messages/03-bird-performance.md) |
| 4 | Claude Opus 5.6 | Moss, seedling, birches | [brief](briefs/04-growth.md) · [messages](messages/04-growth.md) |
| 5 | Claude Opus 5.6 | Water drop, light, mist, colour | [brief](briefs/05-drop-light.md) · [messages](messages/05-drop-light.md) |
| 6 | GPT-6.3 Astra | Robot head, shoulder, arm and ribs, then picture checks | [brief](briefs/06-robot.md) · [messages](messages/06-robot.md) |
| 7 | GPT-6.3 Astra | Robot materials, rust, ageing, feather surface | [brief](briefs/07-materials.md) · [messages](messages/07-materials.md) |
| 8 | GPT-6.3 Astra | Wasteland, forest ground, sky, then review | [brief](briefs/08-world.md) · [messages](messages/08-world.md) |
| 9 | GPT-6.3 Astra | Bird models, feathers, rig, nest | [brief](briefs/09-birds-nest.md) · [messages](messages/09-birds-nest.md) |
| 10 | GPT-6.3 Astra | Render, wireframe pass, wipes, captions, sound | [brief](briefs/10-render-sound.md) · [messages](messages/10-render-sound.md) |

### To run it again

1. Make an empty folder and save `BRIEF.md` in it.
2. Fill in the placeholders in `prompt.md` and `BRIEF.md`: `{{FOLDER}}`, `{{SHARED_ASSETS}}` (free Poly Haven files, optional), `{{RENDER_QUEUE}}` ([a stand-in is included](generations/opus-5.6-gpt-6.3-astra-team/source/tools/turn.mjs)) and `{{HOUSE_RULES}}`.
3. Change the clock times in `prompt.md` to 3 hours from your start.
4. Give `prompt.md` to an agent that can start other agents. This run used T3 Code's `delegate_task`; the model settings in the prompt are written for it.

The orchestrator then writes its own contract and briefs. Use the ones here as a reference, or hand them out to skip that step.

`{{HOUSE_RULES}}` was a private page of standing rules. In short: run Blender only in the background, render with Cycles on the graphics card, test and improve in at least three rounds, never start on a black frame, and use only real, properly licensed sound recordings.

**To only render the film's scene**, download the Blender file above. It needs none of this.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Claude Opus 5.6 + GPT-6.3 Astra (agent team)](generations/opus-5.6-gpt-6.3-astra-team/) | <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/08-golden-morning-15.8s.jpg" width="260" alt="Claude Opus 5.6 and GPT-6.3 Astra: a rusted rescue robot marked REFUGE slumped among birches in golden mist"> | Claude Code and Codex (T3 Code), 1 orchestrator + 10 agents | xhigh | **2 h 45 min** | [film](generations/opus-5.6-gpt-6.3-astra-team/refuge.mp4) · [notes](generations/opus-5.6-gpt-6.3-astra-team/NOTES.md) · [contact sheet](generations/opus-5.6-gpt-6.3-astra-team/contact_sheet.jpg) · [scripts](generations/opus-5.6-gpt-6.3-astra-team/source/) · [Blender scene](https://github.com/RezAIT00/agent-demos/releases/tag/refuge-scene) |

**Build time** is wall-clock time from the orchestrator's prompt to the finished film, including waits for the graphics card. A first complete version was ready after 2 h 6 min; round 2 used the rest. Writing the brief is not counted. The eleven agents used 475 million tokens, which is $258.81 at list prices ([details](generations/opus-5.6-gpt-6.3-astra-team/generation.json)).

## Claude Opus 5.6 + GPT-6.3 Astra (agent team)

<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/01-the-drop-00.0s.jpg" width="32%" alt="A water drop hanging from a rusty bolt, backlit against dark blue"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/02-the-splash-01.5s.jpg" width="32%" alt="The drop splashing on a cracked rubber hose stencilled FLEX EP"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/03-one-point-bends-the-hose-03.5s.jpg" width="32%" alt="First wipe: wireframe on the left, mossy hose on the right, caption One point bends the hose">
<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/04-the-face-07.5s.jpg" width="32%" alt="The robot REFUGE slumped in a slate wasteland, three glass lenses under a miner's hard hat"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/05-the-sapling-10.7s.jpg" width="32%" alt="A bright green sapling growing beside the robot"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/06-one-path-flies-the-camera-12.9s.jpg" width="32%" alt="The whole forest scene as wireframe with the camera path drawn in, caption One path flies the camera">
<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/07-the-forest-arrives-14.3s.jpg" width="32%" alt="Second wipe: wireframe robot on the left, misty birch forest on the right"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/08-golden-morning-15.8s.jpg" width="32%" alt="The rusted robot among birches in golden mist"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/09-keyframes-time-the-flinch-22.7s.jpg" width="32%" alt="Third wipe: a wireframe bird on the nest with two animation curves, caption Keyframes time the flinch">
<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/10-second-bird-23.4s.jpg" width="32%" alt="The second bird bursting in with blurred wings"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/11-the-hand-over-25.8s.jpg" width="32%" alt="Two blue birds passing a tuft of grass beak to beak over the nest"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/12-the-light-wakes-up-29.8s.jpg" width="32%" alt="Both birds on the nest while an amber work light glows behind them">

**What the captions show is real.** The marked point is a vertex of the hose, the drawn line is the path the camera then flies, and the two curves are the bird's own animation.

**What still falls short:**
- The original's birds have finer feathers, and its wasteland looks better. That is the prompting agent's judgement from side-by-side stills.
- The second bird's back turns a cool blue-grey in the amber light and looks slightly scaly.
- The thin straw on the nest shimmers a little, and so does the wireframe grass at about 14 s.
- MINE 17 on the robot's shoulder is hard to read under the rust in the golden shot.
- The final sound was checked mostly by measurement, not by a person.

**Credits.** Ground textures from Poly Haven (CC0). Piano: Salamander Grand Piano by Alexander Holm (CC BY 3.0). Eleven CC0 recordings from Freesound. Every source with its link and licence is in the [credits](generations/opus-5.6-gpt-6.3-astra-team/CREDITS.md). The robot, plants, birds and nest were built in code.
