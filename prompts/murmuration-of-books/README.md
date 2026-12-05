# Murmuration of Books

[`prompt.md`](prompt.md) asks a coding agent for a 60-second film in one three.js HTML file: a flight through a living library:
- an endless candlelit gothic library, hushed and still
- one oxblood book that trembles, falls and starts flapping like a bird, followed by thousands more
- a murmuration of tens of thousands of books, with the camera flying inside it
- a breakout through the glass dome into the night sky, where the books form a 300 m whale
- a dive at the camera that bursts into loose pages, one of which lands back in the library reading "you are here."

Picture and sound must be generated in code, and three.js is the only dependency allowed.

Each generation delivers:
- `book-murmuration.html`: the film as one self-contained page, with `window.renderAt(t)` and `window.renderAudio()`
- `book-murmuration.mp4`: 60.0 s, 1920x1080, 30 fps, with the soundtrack
- `capture.mjs` and `package.json`
- `stills/`: 6 frames, one per beat
- `NOTES.md`: the agent's notes, render commands, timings and known weaknesses

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.5](generations/sonnet-5.5-claude-code/) | <img src="generations/sonnet-5.5-claude-code/stills/04_whale.png" width="260" alt="Sonnet 5.5, the whale made of books"> | Claude Code (T3 Code) | xhigh | 108 min | [video](generations/sonnet-5.5-claude-code/book-murmuration-share.mp4) · [html](generations/sonnet-5.5-claude-code/book-murmuration.html) · [notes](generations/sonnet-5.5-claude-code/NOTES.md) |

Build time is wall-clock from the prompt to the agent's final reply, on a GPU shared with three other film agents. The run used 39,334,397 tokens: 38,789,873 input (37,342,439 of them cache reads) and 544,524 output. See [`generation.json`](generations/sonnet-5.5-claude-code/generation.json) for how the prompt was delivered.

What the generation built:
- **The library:** about 208,000 instanced shelf books with a procedural spine atlas, carved bays, balconies, ribbed vaults and about 830 candles.
- **The flock:** 40,000 meshed books with hinged covers, page blocks and fanning leaves. Their motion is a closed-form function of `t`, so any frame renders in any order.
- **The whale:** every book has a target slot on an analytic blue-whale surface, with a swimming body, sweeping flippers and a trail of loose pages.
- **The dome** breaks into individual shards while its iron ribs bend open.
- **Sound** is synthesized in code: room tone, wingbeats, strings and brass, the glass break, whale calls and the page storm.

Where it falls short (from the agent's own list):
- At the densest moments, especially around 39 to 41 s, distant books read as small flat rectangles.
- The dome breakout is shown from outside, after one hard cut at 38.45 s.
- The rooftops and towers are much plainer than the interior.
- The whale's books read as scale texture at a distance, and its open mouth is mostly dark.
- Pillars briefly fill much of the frame around 8 to 9 s and 29 s.
- Only 6 of the 15 video chunks were re-rendered after two camera fixes.
- Nobody has listened to the soundtrack, and live mode was tested only in headless Edge.

Where the code is:
- [`src/`](generations/sonnet-5.5-claude-code/src/): the modules that `build.mjs` joins into the HTML
- [`capture.mjs`](generations/sonnet-5.5-claude-code/capture.mjs): the capture script

The agent's master video is 250 MB, over GitHub's 100 MB limit. `book-murmuration-share.mp4` is a smaller re-encode with the same audio stream, so the `book-murmuration.mp4` named in NOTES.md is not here.
