# Grand

[`prompt.md`](prompt.md) asks a coding agent for **Grand**: a 50-second vertical film about a city that lives inside a concert grand piano, on the night a child plays it at their first recital, as one self-contained three.js HTML page and a video rendered from it.

**The story.**
- Tiny citizens have built a city on the instrument at 1:1,000: the gilded plate is a golden mountain range, the soundboard is the plain and the strings are bridges.
- Every note is a hammer slamming up into a bridge full of commuters, and every sound comes from the string that was struck.
- Only at the end does the camera rise through the lid to reveal the child on stage and a parent filming. It dives back in for the encore, and the film loops.

**The law.** A real concert grand to scale from a published scale design, real action, dampers, pedals and stiff-string physics, one clock for picture and sound, music synthesised from the struck strings, no samples, and no text anywhere on screen.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

On 2026-12-11 a paragraph was added to `prompt.md` telling the agent to do every part of the work itself, with no subagents. The Sonnet 5.5 generation below was made before that and did not receive it.

## Generations

| Generation | Still | Harness | Effort | Generation time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.5](generations/sonnet-5.5-claude-code/) | <img src="generations/sonnet-5.5-claude-code/stills/01_frame0.png" width="260" alt="Sonnet 5.5, the first frame: a felt hammer meeting a trichord"> | Claude Code | xhigh | about 11 h | [html](generations/sonnet-5.5-claude-code/grand.html) · [notes](generations/sonnet-5.5-claude-code/NOTES.md) |

Generation time is approximate; see [`generation.json`](generations/sonnet-5.5-claude-code/generation.json).

What the generation built:
- **The piano:** a 274 cm scale after the Steinway D with 236 strings, and a real action, dampers and both pedals.
- **One clock:** a single time map drives picture and sound, with slow motion of 1000× at the first strike and 300× on the held chord.
- **Sound:** an original 88-note piece plus the encore, synthesised from the struck strings.
- **Live page:** play the film, orbit and zoom, play the keys and slow time.

Where it falls short (the agent's own list):
- At phone size the riders are only a few pixels tall by 2 s.
- In the first frame the string's bow does not read, and the hammer is seen nearly end-on.
- The child and parent look doll-like up close.
- Nobody had watched the film at full speed or listened to it when it was published.

Where the code is:
- [`src/`](generations/sonnet-5.5-claude-code/src/): the modules that `tools/build.mjs` bundles into `grand.html`
- [`tools/`](generations/sonnet-5.5-claude-code/tools/): the build, capture, colour, audio and live-page checks

The 169 MB video is over GitHub's 100 MB limit and is not here.
