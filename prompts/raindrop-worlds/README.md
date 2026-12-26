# Raindrop Worlds (Agent Team)

A window at night, covered in raindrops, and there is a whole world in every drop. The camera dives into one and never stops: a town that lines the inside of a ball, an ocean that stands up like a wall, a tiny planet in every dew drop of a spider web, a city where time stops, a kaleidoscope, an eye. One minute in one unbroken move, and the end leads back into the first frame. Made in Blender.

**▶ [Watch the film](https://rezait00.github.io/agent-demos/prompts/raindrop-worlds/generations/opus-5.6-gpt-6.3-astra-team/)** (60 seconds, 1080 × 1350, 30 fps, with sound) · [full-quality version](https://github.com/RezAIT00/agent-demos/releases/download/raindrop-worlds-scene/raindrop-worlds-full-quality.mp4) (564 MB)

**⬇ [Download the Blender scenes](https://github.com/RezAIT00/agent-demos/releases/tag/raindrop-worlds-scene)** (all seven worlds, each opens in Blender 5.2) · [sound files](https://github.com/RezAIT00/agent-demos/releases/download/raindrop-worlds-scene/raindrop-worlds-sound.zip) (180 MB)

No AI video or image model was used. The worlds were built with Python scripts, with some free models and textures from Poly Haven and others for things like the ship, the whale's base shape and the market goods.

## The prompt

[**prompt.md**](prompt.md) is everything the orchestrator wrote for its team before the start: the contract with the film second by second, the common rules, one role per agent and the nine launch messages. The wording is the original. Local paths are replaced by placeholders and private setup details are removed.

| Agent | Model | Job |
|---|---|---|
| Orchestrator | Claude Opus 5.6 | The plan, the prompt, the last look at every world, the final render |
| DIRECTOR | Claude Opus 5.6 | Look, reviews, joins between the worlds, packing |
| WINDOW | Claude Opus 5.6 | Raindrops on the window, and the drop that leads into the next world |
| INSIDEOUT | Claude Opus 5.6 | The town inside a ball |
| SEAWALL | Claude Opus 5.6 | The standing ocean and the whale |
| DEWSTRING | Claude Opus 5.6 | The spider web and its planets |
| FROZENRAIN | Claude Opus 5.6 | The city where time stops |
| KALEIDO | Claude Opus 5.6 | The kaleidoscope |
| EYE | Claude Opus 5.6 | The eye |
| SOUND | GPT-6.3 Astra | The whole soundtrack |

### To run it again

1. Make an empty folder and replace the placeholders in [`prompt.md`](prompt.md). Its first lines explain them.
2. Save parts 1, 2 and 3 in that folder as `DESIGN.md`, `team/briefs/COMMON.md` and `team/briefs/ROLES.md`, and move the clock times to your start.
3. Start nine agents, each with its launch message from part 4. This run used T3 Code's `delegate_task`.

The memory limits in the prompt are for a PC with one RTX 3090. **To only look around in the film's worlds**, download the Blender files above.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Claude Opus 5.6 + GPT-6.3 Astra (agent team)](generations/opus-5.6-gpt-6.3-astra-team/) | <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/01-wall-of-drops-00.0s.jpg" width="260" alt="Claude Opus 5.6 and GPT-6.3 Astra: raindrops on dark glass, each with a different glowing world inside, the biggest with a clock town"> | Claude Code and Codex (T3 Code), 1 orchestrator + 9 agents | xhigh (Opus), medium (Astra) | **11 h 24 min** | [film](generations/opus-5.6-gpt-6.3-astra-team/raindrop-worlds.mp4) · [notes](generations/opus-5.6-gpt-6.3-astra-team/NOTES.md) · [contact sheet](generations/opus-5.6-gpt-6.3-astra-team/contact_sheet.jpg) · [scripts](generations/opus-5.6-gpt-6.3-astra-team/source/) · [Blender scenes](https://github.com/RezAIT00/agent-demos/releases/tag/raindrop-worlds-scene) |

**Build time** is wall-clock time from the start of the agents to the finished film, with all rendering. All seven worlds were finished after five and a half hours. The rest was rendering on one RTX 3090. Finding the idea is not counted. The ten agents used 929 million tokens, which is $412.40 at list prices ([details](generations/opus-5.6-gpt-6.3-astra-team/generation.json)).

## Claude Opus 5.6 + GPT-6.3 Astra (agent team)

<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/01-wall-of-drops-00.0s.jpg" width="32%" alt="Raindrops on dark glass, each with a different glowing world inside"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/02-a-town-in-a-ball-04.0s.jpg" width="32%" alt="A town with a huge clock curled up inside a ball of water"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/03-balloon-over-the-town-05.6s.jpg" width="32%" alt="A striped balloon with a boat under it, floating over roofs that cover the inside of a ball">
<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/04-the-giant-goldfish-09.6s.jpg" width="32%" alt="Two giant goldfish swimming through the air above the town and two stained-glass clocks"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/05-the-standing-sea-15.0s.jpg" width="32%" alt="A sailing ship climbing an ocean that stands up like a wall"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/06-under-the-whale-19.4s.jpg" width="32%" alt="The belly of a huge whale overhead, a white city hanging upside down behind it">
<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/07-the-blossom-planet-24.3s.jpg" width="32%" alt="A tiny planet wrapped in pink cherry blossom"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/08-the-arctic-planet-27.3s.jpg" width="32%" alt="A tiny ice planet with a village under green northern lights"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/09-the-spider-30.5s.jpg" width="32%" alt="A spider in a web full of dew drops above a misty lake at sunrise">
<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/10-the-flooded-street-33.4s.jpg" width="32%" alt="A flooded street at night with neon signs, lightning and raindrops hanging still in the air"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/11-the-city-folds-38.3s.jpg" width="32%" alt="Skyscrapers at night with the street folding up into the sky"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/12-the-kaleidoscope-47.3s.jpg" width="32%" alt="A kaleidoscope pattern made of glowing towns with a black centre">
<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/13-the-round-city-51.0s.jpg" width="32%" alt="A round golden city seen from above, with a black lake in the middle"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/14-the-tear-54.3s.jpg" width="32%" alt="A green and amber eye with a tear on its lid, a lit town inside the tear"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/15-the-violet-eye-56.6s.jpg" width="32%" alt="The eye turned violet, with the golden city around its pupil">

**The film never cuts, but it is seven Blender scenes.** Each world ends in front of a drop that shows 45 finished pictures of the next one. When the drop fills the screen, the next scene takes over with the same camera. The small drops on the window show still pictures of the film's own worlds.

**What still falls short:**
- The night city (32–42 s) was the weakest world in the team's own scores.
- The village on the ice planet at 27 s is a little dark.
- The picture gets very bright for a moment at 45 s, when the petals fold.
- A small dark spot shows on the whale's throat for about ten frames at 19 s.
- The picture was checked in stills, frame sequences and measurements, not by watching it play. No person had listened to the sound when the film was finished.

**Credits.** Models, textures and skies: Poly Haven, two leaf textures from ambientCG and a humpback whale from Mint (all CC0). Sound: 25 CC0 recordings from Freesound and one from the US National Park Service. Everything with links is in the [credits](generations/opus-5.6-gpt-6.3-astra-team/CREDITS.md).
