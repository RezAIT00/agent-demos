# The First Tick

The [original brief](prompt.md) asks for a 60-second three.js film that starts on a bare watch plate and ends on a finished wristwatch. A hand-wound tourbillon assembles piece by piece, ticks for the first time on frame 1200, and shows a single beat in extreme slow motion. The geometry, metal finishes and soundtrack are generated in code.

The prompt uses `{{FOLDER}}` for the working directory. Substitute the path of an empty output folder before running it.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/06-reveal_58.67s.png" width="260" alt="The finished wristwatch with its tourbillon visible through the dial"> | Claude Code (T3 Code) | xhigh | 166 min | [video](generations/sonnet-5.6-next-new-checkpoint/first-tick-share.mp4) · [HTML](generations/sonnet-5.6-next-new-checkpoint/first-tick.html) · [source](generations/sonnet-5.6-next-new-checkpoint/src/) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) |

Build time runs from the brief to the final reply and includes rendering. The repo owner supplied the checkpoint label. Claude Code requested and reported `claude-sonnet-5-5`. [Generation metadata](generations/sonnet-5.6-next-new-checkpoint/generation.json) records the run setup.

The published video is a smaller 1080p re-encode with all 1,800 frames and the original AAC stream. The build includes six [stills](generations/sonnet-5.6-next-new-checkpoint/stills/), ten [finish crops](generations/sonnet-5.6-next-new-checkpoint/stills/crops/) and the original [checks and parts manifest](generations/sonnet-5.6-next-new-checkpoint/checks/). To play the HTML, download it, open it in a browser and click to start. The page loads three.js 0.170.0 from jsDelivr.
