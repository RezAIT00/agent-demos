# Standing Rain (Agent Team)

A first-person shooter on a sinking oil rig in the worst storm in a century, with machines climbing out of the sea. Hold **Q** and the storm stops: every raindrop hangs in the air, bullets drill tunnels through the rain, and a breaking wave freezes over your head. Let go and it all comes down at once.

**▶ [Play it in your browser](https://rezait00.github.io/agent-demos/prompts/standing-rain/generations/opus-5.6-claude-code-team/standing-rain.html)** (desktop Chrome or Edge, with a mouse and a strong graphics card)

- [`prompt.md`](prompt.md) is the brief.
- [`TEAM.md`](generations/opus-5.6-claude-code-team/TEAM.md) is the contract the four agents worked to: who owns which files, the shared rules and the interfaces.

**Where the prompt came from.** The repo owner asked for an ultra-realistic FPS, built by three subagents within an hour. The lead agent came up with the game and wrote `prompt.md` and `TEAM.md`. It then started three builders at once in one shared folder and put their work together.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Claude Opus 5.6 (agent team)](generations/opus-5.6-claude-code-team/) | <img src="generations/opus-5.6-claude-code-team/stills/01-frozen-storm.jpg" width="260" alt="Claude Opus 5.6: raindrops hanging in the air on the drill floor, with a walking diving suit, a six-legged machine and frozen lightning"> | Claude Code (T3 Code), 3 builders and a lead | xhigh | **48 min** | [play](https://rezait00.github.io/agent-demos/prompts/standing-rain/generations/opus-5.6-claude-code-team/standing-rain.html) · [video](generations/opus-5.6-claude-code-team/standing-rain.mp4) · [notes](generations/opus-5.6-claude-code-team/NOTES.md) · [team notes](generations/opus-5.6-claude-code-team/REQUESTS.md) |

**Build time** is wall-clock time from the builders' start to the final HTML file. Three other builds shared the same RTX 5090.

## Claude Opus 5.6 (agent team)

<img src="generations/opus-5.6-claude-code-team/stills/05-frozen-wave.jpg" width="49%" alt="Walking under a giant wave frozen in mid-break"> <img src="generations/opus-5.6-claude-code-team/stills/08-bullet-tunnels.jpg" width="49%" alt="Bullets drilling tunnels through the hanging rain towards the boss's furnace hearts">

<img src="generations/opus-5.6-claude-code-team/stills/07-the-tender-rises.jpg" width="49%" alt="The Tender, a giant built from shipwrecks, standing up out of the sea"> <img src="generations/opus-5.6-claude-code-team/stills/10-the-fall.jpg" width="49%" alt="The Tender falling back into the sea in flames">

**The film is scripted.** It was rendered frame by frame from the real game, with scripted aiming and walking. It is not a recording of someone playing. The copy here is a re-encode of a 589 MB master.

**What still falls short:**
- Nobody had played it from start to finish by hand when it was published. All four stages and every menu ran without errors in automated tests, but the difficulty is a guess.
- It has only been run on an RTX 5090. The title screen has a resolution setting for slower cards.
- The fingers do not move during a reload, the foam on the frozen wave shows a faint grid up close, and the floodlights have jagged edges up close.
