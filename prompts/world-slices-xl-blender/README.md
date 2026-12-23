# World Slices XL in Blender (Agent Team)

The [World Slices XL](../world-slices-xl/) world, rebuilt as a photorealistic Blender film. One round world floats above the clouds. It gets sliced like a cake, and the camera flies through all eight countries in one take: Japan, Egypt, Iceland, Brazil, the United States, India, Australia and Kenya. Then the slices fold up into a hollow night world around a glowing core, and slam shut again.

**▶ [Watch the film](generations/opus-5.6-claude-code-team/world-slices-xl.mp4)** (1 min 53 s, 1080p, 60 fps, with sound) · [full quality, 381 MB](https://github.com/RezAIT00/agent-demos/releases/download/world-slices-xl-scene/world-slices-xl-full-quality.mp4)

**⬇ [Download the Blender scene](https://github.com/RezAIT00/agent-demos/releases/tag/world-slices-xl-scene)** (5.0 GB in three zips, opens in Blender 5.2) · [sound files](https://github.com/RezAIT00/agent-demos/releases/download/world-slices-xl-scene/world-slices-xl-sound.zip) (151 MB)

No camera footage and no AI video model: it is a 3D scene, path traced in Blender. For the slow 60 fps version, a small in-between network (RIFE) filled in pictures between the rendered ones. The landmarks are modelled from code. Many plants, animals, people and vehicles started from free models, see [Credits](#credits).

## The prompts

Six agents worked at the same time in one shared folder. An orchestrating agent wrote their prompts, looked at their pictures, sent notes and gave the go for the render.

- [`prompt.md`](prompt.md) is the contract every agent read first: the film second by second, the space, who owns what, the shared tools and the rules for the look. The eleven numbered points at the end were added while the work was running.
- [`briefs/`](briefs/) holds one brief per agent, and [`fill.md`](briefs/fill.md), the second big brief. It went to everyone after the first round of pictures and asks for far more detail everywhere.
- [`messages/`](messages/) holds everything the orchestrating agent wrote to each agent from the first line on: review notes, decisions and fixes, 123 messages in all.

| Agent | Owns | Brief | Messages |
|---|---|---|---|
| 1 | clouds, sky, sun, molten core, assembly, final render | [brief](briefs/agent1.md) | [messages](messages/agent1.md) |
| 2 | Japan, Egypt | [brief](briefs/agent2.md) | [messages](messages/agent2.md) |
| 3 | Iceland, Brazil | [brief](briefs/agent3.md) | [messages](messages/agent3.md) |
| 4 | United States, India | [brief](briefs/agent4.md) | [messages](messages/agent4.md) |
| 5 | Australia, Kenya | [brief](briefs/agent5.md) | [messages](messages/agent5.md) |
| 6 | the flight, the people, the sound | [brief](briefs/agent6.md) | [messages](messages/agent6.md) |

The prompts also mention two files that are not here. `PROMPT.md` is the original World Slices XL prompt, unchanged: [`../world-slices-xl/prompt.md`](../world-slices-xl/prompt.md). `RULES.md` was a private page of general working rules.

**To run it again:** replace `{{FOLDER}}` with an empty folder, save `prompt.md` there as `CONTRACT.md`, the original prompt as `PROMPT.md`, and give each agent its brief. The briefs expect a few starter files from the orchestrating agent. Finished versions are in [`source/lib/`](generations/opus-5.6-claude-code-team/source/lib/) and [`source/tools/`](generations/opus-5.6-claude-code-team/source/tools/).

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Claude Opus 5.6 (agent team)](generations/opus-5.6-claude-code-team/) | <img src="generations/opus-5.6-claude-code-team/stills/01-the-whole-world-000.5s.jpg" width="260" alt="Claude Opus 5.6: the whole round world with eight countries on it, floating above a golden sea of clouds"> | Claude Code (T3 Code), 6 agents | xhigh | **35 h 6 min** | [video](generations/opus-5.6-claude-code-team/world-slices-xl.mp4) · [notes](generations/opus-5.6-claude-code-team/NOTES.md) · [contact sheet](generations/opus-5.6-claude-code-team/contact_sheet.jpg) · [scripts](generations/opus-5.6-claude-code-team/source/) · [Blender scene](https://github.com/RezAIT00/agent-demos/releases/tag/world-slices-xl-scene) |

**Build time** is wall-clock time from the first brief to this version of the film. A faster, 74-second cut was finished after 26 h 25 min. Its render took 11 h 29 min on one RTX 3090. The rest of the time went into the slower, smoother version you see here. The six agents used 1.44 billion tokens, which is $718.56 at API prices ([details](generations/opus-5.6-claude-code-team/generation.json)). The orchestrating agent is not included in that.

## Claude Opus 5.6 (agent team)

<img src="generations/opus-5.6-claude-code-team/stills/01-the-whole-world-000.5s.jpg" width="32%" alt="The whole round world with eight countries on it, above a golden sea of clouds"> <img src="generations/opus-5.6-claude-code-team/stills/02-japan-009.5s.jpg" width="32%" alt="Japan: Mount Fuji behind a bullet-train viaduct, blossoming cherry trees and a red pagoda"> <img src="generations/opus-5.6-claude-code-team/stills/03-egypt-023.0s.jpg" width="32%" alt="Egypt: the Sphinx in front of the Great Pyramid, with palms and the Nile">
<img src="generations/opus-5.6-claude-code-team/stills/04-iceland-028.0s.jpg" width="32%" alt="Iceland: a waterfall over basalt columns with a rainbow, glacier ice and black sand"> <img src="generations/opus-5.6-claude-code-team/stills/05-brazil-043.0s.jpg" width="32%" alt="Brazil: Christ the Redeemer above Rio"> <img src="generations/opus-5.6-claude-code-team/stills/06-united-states-048.0s.jpg" width="32%" alt="United States: the canyon with its river far below">
<img src="generations/opus-5.6-claude-code-team/stills/07-india-063.0s.jpg" width="32%" alt="India: the Taj Mahal with visitors along its terrace"> <img src="generations/opus-5.6-claude-code-team/stills/08-australia-074.0s.jpg" width="32%" alt="Australia: the Opera House and Sydney harbour"> <img src="generations/opus-5.6-claude-code-team/stills/09-kenya-084.0s.jpg" width="32%" alt="Kenya: hot-air balloons over the savanna, with giraffes, a wildebeest herd and Fuji on the horizon">
<img src="generations/opus-5.6-claude-code-team/stills/10-eclipse-097.7s.jpg" width="32%" alt="An eclipse inside the folded world: Christ the Redeemer, upside down, in front of the glowing core"> <img src="generations/opus-5.6-claude-code-team/stills/11-inside-the-folded-world-105.0s.jpg" width="32%" alt="Inside the folded world: countries on all sides of the glowing core"> <img src="generations/opus-5.6-claude-code-team/stills/12-the-slices-close-109.0s.jpg" width="32%" alt="The slices seen from above as they close again">

**What still falls short:**
- About 23 of the 6,756 pictures still move a little unevenly, for example near 0:37, 0:39, 0:58 and 1:16.
- A dark block shows in Australia's cut face, and a small blue wedge at the edge of Brazil.
- The Taj Mahal's garden is brown while the world folds up. The light copy of India that is used there lost its green paint.
- The agents judged the soundtrack by measurements only. They cannot listen.

## Credits

Music: **"Last And First Light" by Scott Buckley** ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), [source](https://archive.org/details/last-and-first-light)). Every other sound is a real recording. The full lists, with links and licences:

- [Sound credits](generations/opus-5.6-claude-code-team/CREDITS-sound.md): the music and all recordings
- [Model credits](generations/opus-5.6-claude-code-team/CREDITS-models.md): 3D models, textures, people and terrain data
