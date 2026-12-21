# One Thread

A 30-second film in which **everything on screen is one single, unbroken silk thread**. It is a peacock. Someone pulls the end, it unravels, and the same thread winds itself into a tiger, a coral sea, a sky full of balloons, a city, and back into the peacock.

**▶ [Open it in your browser](https://rezait00.github.io/agent-demos/prompts/one-thread/generations/opus-5.6-claude-code/one-thread.html)** (desktop Chrome or Edge with a strong graphics card, about 15 seconds to load). Choose the hand, press on the picture and pull: the shape unravels from that point and winds itself back when you let go.

- [`prompt.md`](prompt.md) is the full prompt. Replace `{{FOLDER}}` with an empty folder.

**Where the prompt came from.** The repo owner asked for something different from Tokyo Fireworks, with a lot of colour. An orchestrating agent came up with the idea, wrote `prompt.md` and sent it to one fresh agent.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Claude Opus 5.6](generations/opus-5.6-claude-code/) | <img src="generations/opus-5.6-claude-code/stills/1-peacock-00.00s-frame-0.jpg" width="260" alt="Claude Opus 5.6: a peacock with its tail open, made of one silk thread"> | Claude Code (T3 Code) | xhigh | **2 h 31 min** | [live page](https://rezait00.github.io/agent-demos/prompts/one-thread/generations/opus-5.6-claude-code/one-thread.html) · [video](generations/opus-5.6-claude-code/one-thread.mp4) · [notes](generations/opus-5.6-claude-code/NOTES.md) |

**Build time** is wall-clock time from sending the prompt to the last file. Three other builds shared the same RTX 5090.

## Claude Opus 5.6

<img src="generations/opus-5.6-claude-code/stills/2-peacock-becoming-tiger-05.10s.jpg" width="32%" alt="The thread leaving the peacock and winding up a tiger"> <img src="generations/opus-5.6-claude-code/stills/3-tiger-06.00s.jpg" width="32%" alt="The tiger running through a meadow, all sewn from the same thread"> <img src="generations/opus-5.6-claude-code/stills/4-reef-and-manta-12.00s.jpg" width="32%" alt="A manta ray over a coral reef made of thread">

<img src="generations/opus-5.6-claude-code/stills/5-balloons-16.00s.jpg" width="32%" alt="A valley full of balloons made of thread"> <img src="generations/opus-5.6-claude-code/stills/6-city-22.00s.jpg" width="32%" alt="A city knitted from the thread">

**Is it really one thread?** The film is one curve of 4,194,304 points, drawn as a single strip. The builder's check walked it from end to end at 29 moments and found no break. At three of them, in the middle of a change, some segments stretch longer than normal. The table is in the [notes](generations/opus-5.6-claude-code/NOTES.md).

The video is 1080×1350 at 60 fps and loops without a seam. The copy here is a re-encode of a 205 MB master.

**What still falls short:**
- The strands get tangled and hard to read for a few tenths of a second at about 4.5, 17.7 and 18.8 s.
- The returning feathers look fluffy and loose at 24.7–26 s.
- The sound was checked by measurement, not by ear.
- The live page has only been run on an RTX 5090, and its shadows are grainier than the film's.
