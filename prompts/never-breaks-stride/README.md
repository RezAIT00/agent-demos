# Never Breaks Stride (Agent Team)

A 90-second looping film in which one horse gallops from start to finish without missing a step while the art style of the world changes around it: photoreal beach, pencil, ink wash, comic, anime, off the page in 3D, origami, oil paint, pixel art, voxels, neon and a storm of particles that turns back into the real horse. It is raw WebGL2 with no libraries, images, 3D models or sound files. The live page is 486 KB.

**▶ [Play it in your browser](https://rezait00.github.io/agent-demos/prompts/never-breaks-stride/generations/opus-5.6-claude-code-team/never-breaks-stride.html)** (desktop Chrome or Edge with a strong graphics card; it takes about 10 seconds to start)

- [`prompt.md`](prompt.md) is the owner's three messages and the plan agreed between them.
- [`AGENT_PROMPTS.md`](generations/opus-5.6-claude-code-team/AGENT_PROMPTS.md) holds the ten prompts the lead sent to its subagents.
- [`CONTRACT.md`](generations/opus-5.6-claude-code-team/CONTRACT.md) is the shared rulebook: who owns which file, the timeline and the interfaces.

**Where the prompt came from.** The repo owner asked for eight subagents to build something mind-blowing in pure code, from ultra-realistic to animated, and wanted suggestions first. The lead's first idea, a lighthouse in a storm, was dropped when the owner asked for something running, on the paper and off it. The horse and the seven scenes in `prompt.md` are the lead's answer to that. Everything is word for word, except that the local folder is replaced by `{{FOLDER}}` in the agent prompts.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Claude Opus 5.6 (agent team)](generations/opus-5.6-claude-code-team/) | <img src="generations/opus-5.6-claude-code-team/stills/08-off-the-paper.jpg" width="260" alt="Claude Opus 5.6: a pencil-hatched horse leaping out of a sketchbook, with torn paper flying"> | Claude Code (T3 Code), a lead, 8 builders and 2 standby helpers | xhigh | **1 h 25 min** | [play](https://rezait00.github.io/agent-demos/prompts/never-breaks-stride/generations/opus-5.6-claude-code-team/never-breaks-stride.html) · [video](generations/opus-5.6-claude-code-team/never-breaks-stride.mp4) · [notes](generations/opus-5.6-claude-code-team/NOTES.md) · [team board](generations/opus-5.6-claude-code-team/board/) |

**Build time** is wall-clock time from the owner's "go ahead" to the lead's final reply. It includes about 15 minutes of waiting for an RTX 3090 shared with other builds.

## Claude Opus 5.6 (agent team)

<img src="generations/opus-5.6-claude-code-team/stills/01-beach.jpg" width="98%" alt="A bay horse galloping through shallow water at sunset">

<img src="generations/opus-5.6-claude-code-team/stills/03-reality-to-pencil.jpg" width="49%" alt="The beach turning into a pencil drawing around the horse"> <img src="generations/opus-5.6-claude-code-team/stills/04-ink.jpg" width="49%" alt="The horse in ink wash with misty mountains">

<img src="generations/opus-5.6-claude-code-team/stills/05-comic.jpg" width="49%" alt="The horse on a comic page with halftone dots and three panels"> <img src="generations/opus-5.6-claude-code-team/stills/06-anime.jpg" width="49%" alt="The horse in anime style on a green hill">

<img src="generations/opus-5.6-claude-code-team/stills/09-origami.jpg" width="49%" alt="The horse as patterned origami on a workbench"> <img src="generations/opus-5.6-claude-code-team/stills/11-oil.jpg" width="49%" alt="The horse and the whole room as a thick oil painting">

<img src="generations/opus-5.6-claude-code-team/stills/12-pixel.jpg" width="49%" alt="The horse in a pixel art side-scroller at dusk"> <img src="generations/opus-5.6-claude-code-team/stills/13-voxel.jpg" width="49%" alt="The horse built from small cubes in a voxel world">

<img src="generations/opus-5.6-claude-code-team/stills/14-neon.jpg" width="49%" alt="A neon horse covered in lines of the film's own code"> <img src="generations/opus-5.6-claude-code-team/stills/16-particles.jpg" width="49%" alt="A horse of glowing particles over the beach">

**The video here is a re-encode** of the 629 MB master. It was rendered frame by frame from the same page, with 8 samples per frame for motion blur.

**What still falls short:**
- Nobody had listened to the music, or watched the film at full speed, when it was published. The agents checked still frames, frame sheets and measurements.
- The close-ups of the real horse look like a very good render, not quite real footage.
- The oil horse blends into the background around 0:58–1:00, and the pixel horse is small for a second around 1:04.
- It has only been run on an RTX 3090.
