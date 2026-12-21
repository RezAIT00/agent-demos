# The Zipper (3 Agents)

A 40-second 1080×1350 (4:5) 60 fps three.js film and live page, with no text and no cuts. A child on a Manhattan rooftop unzips the sky, and behind it is a coral ocean with a zipper of its own. Behind that come a desert, a neon city in the rain, a jungle and a frozen lake, each one opened by something different. The last zipper turns out to be the child's own jacket, and the film loops back to frame 0. On the live page you can grab any of the zippers and drag it yourself.

- [`prompt.md`](prompt.md) is the brief.
- [`PROMPTS.md`](generations/opus-5.5-xhigh-3agents-claude-code/PROMPTS.md) has every message the three agents were given, word for word: the lead's task, the two briefs the lead wrote for its helpers, and all 23 follow-ups it sent them.

**Where the prompt came from.** The repo owner asked a Claude session for ideas that would beat [World Slices XL](../world-slices-xl/). The owner then picked this one: *"do The Zipper and River vs Volcano. Each of these can have a max of 3 opus 5.5 xhigh agents. :)"*. That session wrote `prompt.md`, so the story, the quality bar, the team rules and the delivery checks are its wording, not the owner's. The file is unchanged. It contains `{{FOLDER}}`, and the lead was told to replace that with its output folder.

**How the team worked.**
- The lead got the brief plus rules for the machine's shared GPU queue (section 1 of `PROMPTS.md`).
- It wrote [`TEAM.md`](generations/opus-5.5-xhigh-3agents-claude-code/TEAM.md) and a working harness with placeholder worlds.
- It then started two helpers with briefs of its own:
  - **reef** took the coral ocean, the desert and the neon city.
  - **falls** took the jungle, the frozen lake and the whole soundtrack.
- The lead kept the engine, the zipper and cloth solver, Manhattan, the child, the camera and the final render.
- Neither helper started agents of its own.
- About 9.6 hours in, the account the agents ran on reached its weekly usage limit, and nothing ran for 19 h 14 min.
- Soon after it reset, the owner said no agent could use helpers any more. Both helpers handed in and stopped, and the lead finished the film alone.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Opus 5.5 (xhigh, 3 agents)](generations/opus-5.5-xhigh-3agents-claude-code/) | <img src="generations/opus-5.5-xhigh-3agents-claude-code/thumbnail.png" width="260" alt="Opus 5.5, 3 agents: a child in a yellow puffer jacket unzipping the sky over Manhattan onto a coral ocean"> | Claude Code (T3 Code), 3 agents | xhigh | **15h 36m** *(37h 15m wall clock, minus a 19h 14m usage-limit pause and 2h 25m waiting in the GPU queue)* | [video](generations/opus-5.5-xhigh-3agents-claude-code/the-zipper_share.mp4) · [live page](generations/opus-5.5-xhigh-3agents-claude-code/the-zipper.html) · [notes](generations/opus-5.5-xhigh-3agents-claude-code/NOTES.md) · [source](generations/opus-5.5-xhigh-3agents-claude-code/src/) · [team notes](generations/opus-5.5-xhigh-3agents-claude-code/TEAM.md) · [prompts](generations/opus-5.5-xhigh-3agents-claude-code/PROMPTS.md) · [contact sheet](generations/opus-5.5-xhigh-3agents-claude-code/contact_sheet.jpg) |

**Build time.** It runs from the lead's task (19 December, 15:10 Central) to its final reply (21 December, 04:25).
- It leaves out the usage-limit pause, when no agent could run.
- It leaves out the time the team had a job waiting in the shared GPU queue with none of its own jobs running. The three agents' queue names count as one build, so one agent waiting while another agent's job ran is not subtracted.
- Two other team builds shared the same RTX 3090 at the time.

By agent, the working time was about 18 h for the lead and 9 h 40 min for each helper.

The three agents used 445.0 million tokens over 1,928 model steps:
- 425.8 million cache reads
- 15.3 million cache writes
- 3.65 million output

[`generation.json`](generations/opus-5.5-xhigh-3agents-claude-code/generation.json) has the full record.

## Opus 5.5 (xhigh, 3 agents)

The film is 40.000 s at 1080×1350 and 60 fps (2,400 frames), with a soundtrack synthesized in code at -14.2 LUFS and -1.3 dBTP. It is one camera move through six worlds, and each world is real geometry nested inside the one before it, so what you see through an opening is the next world itself, with true parallax:
1. Manhattan at golden hour
2. A coral ocean, where an octopus hauls the pull
3. Rose-gold dunes, where a hot-air balloon lifts it
4. A neon city in the rain, where an elevated train drags it
5. A jungle gorge, where forty macaws carry it past a waterfall and a rainbow
6. A frozen lake under the aurora, where a dog sled pulls it

The lake is the inside of the child's yellow jacket.

Seven zippers in all have real teeth on a mass-spring cloth solved on the GPU. A check of 397,740 tooth pairs found none that touch.

**Loop and live page:**
- The last frame differs from frame 0 by 4.59 of 255 on average, about one normal frame of movement.
- The live page renders the same picture for the same time, byte for byte, in any order.
- On the RTX 3090 the page held 56.4 to 57.3 fps.
- It is ready in 19.6 s on a first visit.

The agents made five critique-and-improve passes over the whole film. A sixth pass checked every promise in the brief on the finished file and page.

<img src="generations/opus-5.5-xhigh-3agents-claude-code/stills/04_octopus.png" width="49%" alt="An octopus hauling a zipper pull across the coral reef"> <img src="generations/opus-5.5-xhigh-3agents-claude-code/stills/06_balloon_and_caravan.png" width="49%" alt="A hot-air balloon lifting the zipper pull over the dunes, with a caravan">

<img src="generations/opus-5.5-xhigh-3agents-claude-code/stills/08_neon_train.png" width="49%" alt="An elevated train dragging the zipper through a neon city in the rain"> <img src="generations/opus-5.5-xhigh-3agents-claude-code/stills/09_waterfall_macaw_rainbow.png" width="49%" alt="Macaws carrying the zipper pull past a jungle waterfall and a rainbow">

<img src="generations/opus-5.5-xhigh-3agents-claude-code/stills/11_sled_dogs.png" width="49%" alt="A dog team pulling the zipper across a frozen lake under the aurora"> <img src="generations/opus-5.5-xhigh-3agents-claude-code/stills/14_the_child.png" width="49%" alt="The child at the end of the film">

**What still falls short**, from the lead's own notes:
- The child's face is simplified and a little doll-like up close (35.5 to 37 s).
- The sea behind the opening in the sky looks slightly like cloud where it is thickest.
- The rainbow is never a full arc in one frame.

The repo copy of the video is an 81.9 MB two-pass re-encode of the 216.5 MB master, which is too large for GitHub. It averages 40.2 dB PSNR against the master, 34.4 dB on the worst frame.
