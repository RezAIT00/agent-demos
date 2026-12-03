# Ten Thousand Years, One Spot

[`prompt.md`](prompt.md) asks a coding agent for a 60-second film in one three.js HTML file: a single locked-off shot of one river bend across ten thousand years, with no cuts:
- primeval forest with a deer drinking beside a boulder
- a wooden village, then a medieval town whose gothic cathedral grows in the centre
- smoking factories and a railway bridge, then glass towers and light trails
- arcologies and a space elevator
- abandonment, ruin and the forest again, with the same deer in the same pose and one mossy capstone left

The sun never moves, every change is a morph inside the frame, and the soundtrack holds one piano note under each era's ambience. Picture and sound must be generated in code, and three.js is the only dependency allowed.

Each generation delivers:
- `ten-thousand-years.html`: the film as one self-contained page, with `window.renderAt(t)` and `window.renderAudio()`
- `ten-thousand-years.mp4`: 60.0 s, 1920x1080, 30 fps, with the soundtrack
- `capture.mjs` and `package.json`
- `stills/`: 8 frames, one per era
- `NOTES.md`: the agent's notes, render commands, timings and known weaknesses

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.5](generations/sonnet-5.5-claude-code/) | <img src="generations/sonnet-5.5-claude-code/stills/06_future_space_elevator.png" width="260" alt="Sonnet 5.5, the space elevator era"> | Claude Code (T3 Code) | xhigh | 135 min | [video](generations/sonnet-5.5-claude-code/ten-thousand-years-share.mp4) · [html](generations/sonnet-5.5-claude-code/ten-thousand-years.html) · [notes](generations/sonnet-5.5-claude-code/NOTES.md) |

Build time is wall-clock from the prompt to the agent's final reply, on a GPU shared with three other film agents. The run used 80,434,032 tokens: 79,739,656 input (77,676,011 of them cache reads) and 694,376 output. See [`generation.json`](generations/sonnet-5.5-claude-code/generation.json) for how the prompt was delivered.

What the generation built:
- **One schedule per vertex.** Every building carries its build window, reveal height, death time and death style, so each frame is a pure function of `t`.
- **Vegetation** of tens of thousands of instanced trees and grass tufts, with wind, felling, regrowth and brief season pulses.
- **Water and light:** planar reflection, ripples, wakes and flood; one fixed sun with cloud shadows and aerial perspective.
- **The deer** is a signed-distance model with two-bone leg IK, with an identical drinking transform at the start and the end.
- **Sound** is synthesized in code: an additive felt piano on C3 plus ambience layers keyed to the same beat table as the picture.

Where it falls short (the agent's own list):
- It reads as a detailed miniature more than a photograph, and some buildings are flat at 100% zoom.
- The stone bridge piers look like open boxes for a moment at about 17 s.
- People and vehicles are only a few pixels tall, and the deer's ear flick is subtle.
- Moss on thin structures reads as blotches, and dissolving towers shed a few loose specks.
- Nobody has listened to the soundtrack, and live mode was tested only in a headless browser.

Where the code is:
- [`src/`](generations/sonnet-5.5-claude-code/src/): the modules that `build.mjs` joins into the HTML
- [`tools/`](generations/sonnet-5.5-claude-code/tools/): test frames, determinism, live-mode and review scripts

The agent's master video is 155 MB, over GitHub's 100 MB limit. `ten-thousand-years-share.mp4` is a smaller re-encode with the same audio stream, so the `ten-thousand-years.mp4` named in NOTES.md is not here.
