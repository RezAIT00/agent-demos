# World Slices XXL — The Great Turn

A train rolls over the edge of Japan, stops beside a whale and arrives in Venice. Along the way, eight slices of Earth turn over and bring another eight countries into daylight.

**[Play The Great Turn](https://rezait00.github.io/agent-demos/prompts/world-slices-xxl/generations/gpt-6.3-astra-codex-team/world-slices-xxl.html)** · [Team prompt](prompt.md) · [Full creative brief](brief/02-the-great-turn.md) · [Source](generations/gpt-6.3-astra-codex-team/src/) · [Film frames](generations/gpt-6.3-astra-codex-team/stills/contact-sheet.jpg)

Open the page in a WebGL 2 browser. **Play the film** starts the 3 minute 12 second flight with sound. For the 24-second version choose **Explore → Portrait film**. To try the Turn from the passenger seat, pause near 1:41, press **R** to board and press **Space** to resume.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [GPT-6.3 Astra (Codex), agent team](generations/gpt-6.3-astra-codex-team/) | <img src="generations/gpt-6.3-astra-codex-team/stills/02-A-disc.png" width="260" alt="The first eight countries around the central ocean above a cloud deck"> | Codex via T3 Code | xhigh, Fast | 2 h 00 min 55 s | [HTML](generations/gpt-6.3-astra-codex-team/world-slices-xxl.html) · [source](generations/gpt-6.3-astra-codex-team/src/) · [build and controls](generations/gpt-6.3-astra-codex-team/NOTES.md) · [72 live views](generations/gpt-6.3-astra-codex-team/stills/live-contact.jpg) |

One lead coordinated 16 country builders, four cutaway builders, eight specialists and two reviewers. Build time runs from the lead's start through delivery, including rendering and verification. The team used an RTX 5090. The HTML bundles three.js and runs offline. Both films render from this scene. The large MP4 masters stay outside the repository.

| Japan to Venice | Copacabana | The eclipse |
|---|---|---|
| <img width="280" src="generations/gpt-6.3-astra-codex-team/stills/01-opening.png" alt="A train descending beside the sea"> | <img width="280" src="generations/gpt-6.3-astra-codex-team/stills/10-Brazil.png" alt="The curve of the beach and the towers of Rio"> | <img width="280" src="generations/gpt-6.3-astra-codex-team/stills/04-eclipse.png" alt="A tail fluke crossing the light in the suspended ocean"> |

## Reproduce the team prompt

This is a separate challenge from [World Slices XL](../world-slices-xl/). The team started from the [first Astra prototype](starter/) and used twelve Sonnet frames from XL as visual references. The lead first compared Copacabana at 1920 × 1080, then reviewed the other landscapes. The prototype supplied the rail alignment, the turning mechanism and parts of the control and capture code.

The [lead message](prompt.md) points to the [detail pass](brief/01-detail-pass.md), [complete XXL brief](brief/02-the-great-turn.md), [original XL brief](brief/03-original-xl.md) and [reference frames](brief/sonnet-frames.txt). The published versions replace machine-specific paths with `{{FOLDER}}` and repository links. The [shared development contract](generations/gpt-6.3-astra-codex-team/CONTRACT.md) records how the team divided the scene.

From this prompt directory, with the sibling XL reference images checked out, run the following in PowerShell. Use Python 3.10 or later and Node.js 24. Choose a new directory for each run.

```powershell
python prepare.py "$HOME/world-slices-xxl-run"
Set-Location "$HOME/world-slices-xxl-run"
npm.cmd ci
node build.mjs
```

Give that directory's `prompt.md` to the lead agent. To rebuild the finished world directly, use the [generation instructions](generations/gpt-6.3-astra-codex-team/NOTES.md).
