# Grand

[`prompt.md`](prompt.md) asks a coding agent for **Grand**: a 50-second vertical film about a city that lives inside a concert grand piano, on the night a child plays it at their first recital, as one self-contained three.js HTML page and a video rendered from it.

**The story.**
- Tiny citizens have built a city on the instrument at 1:1,000: the gilded plate is a golden mountain range, the soundboard is the plain and the strings are bridges.
- Every note is a hammer slamming up into a bridge full of commuters, and every sound comes from the string that was struck.
- Only at the end does the camera rise through the lid to reveal the child on stage and a parent filming. It dives back in for the encore, and the film loops.

**The law.** A real concert grand to scale from a published scale design, real action, dampers, pedals and stiff-string physics, one clock for picture and sound, music synthesised from the struck strings, no samples, and no text anywhere on screen.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

On 2026-12-11 a paragraph was added to `prompt.md` telling the agent to do every part of the work itself, with no subagents. The Sonnet 5.5 generation below was made before that and did not receive it. The GPT-6.3 Astra generation did.

## Generations

| Generation | Still | Harness | Effort | Generation time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.5](generations/sonnet-5.5-claude-code/) | <img src="generations/sonnet-5.5-claude-code/stills/01_frame0.png" width="260" alt="Sonnet 5.5, the first frame: a felt hammer meeting a trichord"> | Claude Code | xhigh | about 11 h | [html](generations/sonnet-5.5-claude-code/grand.html) · [notes](generations/sonnet-5.5-claude-code/NOTES.md) |
| [GPT-6.3 Astra (Codex)](generations/gpt-6.3-astra-codex/) | <img src="generations/gpt-6.3-astra-codex/stills/0000_contact.png" width="260" alt="GPT-6.3 Astra, the first frame: felt hammers rising under the strings, with riders balancing on the wires above a painted city"> | Codex CLI 0.178.0-alpha.3 (T3 Code) | xhigh, Fast (priority tier) | 30.5 min | [video](generations/gpt-6.3-astra-codex/grand_share.mp4) · [html](generations/gpt-6.3-astra-codex/grand.html) · [notes](generations/gpt-6.3-astra-codex/NOTES.md) · [scale](generations/gpt-6.3-astra-codex/piano/scaling.md) · [score](generations/gpt-6.3-astra-codex/piano/score.md) |

Sonnet 5.5's generation time is approximate; see its [`generation.json`](generations/sonnet-5.5-claude-code/generation.json). GPT-6.3 Astra's is the wall-clock time from sending the prompt to its final reply, while four other demo-day builds shared the same GPU; see its [`generation.json`](generations/gpt-6.3-astra-codex/generation.json).

### Sonnet 5.5

What it built:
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

### GPT-6.3 Astra

It was built on an RTX 5090 while four other demo-day builds ran on the same GPU.

What it built:
- **The piano:** the Steinway D-274 scale after Chabassier and Duruflé, extended from 84 published rows to 88 notes, with 243 speaking strings, 71 dampers and 189,541 N of total string tension, at one citizen metre per real millimetre.
- **The film:** one camera move from the three G4 wires through the bridge market and the crossed bass strings, up to the child playing an original 88-note piece, with the parent's phone rendering a live second view, then back to the first felt hammer.
- **One clock:** 88 notes and 88 hammer strikes with zero frames of scheduled offset between picture and sound, and slow motion of 1000× at the opening and 300× on the held chord.
- **Live page:** play the film, orbit and zoom from the hall down to the wire walkers, play C3 to C5 from the keyboard, hold sustain or una corda, and dial time from real time to 1/1000.
- **Measured:** −14.2 LUFS and −1.7 dBTP, all 500 colour samples passing, and a mean difference of 2.668/255 between the last frame and frame 0.

Where it falls short (the agent's own list):
- The look is stylized procedural 3D, short of photorealism, and the child, parent, commuters and architecture are simplified.
- Fast parallax and thin wires can still ghost or shimmer.
- The lid shows a baked view, and some small crowd actions are missing.
- An automated real-time playback test dropped 220 presented frames, and the agent did not listen to the soundtrack.

| | | |
|---|---|---|
| <img src="generations/gpt-6.3-astra-codex/stills/0000_contact.png" width="260" alt="Felt hammers rising under the strings, with riders on the wires"> | <img src="generations/gpt-6.3-astra-codex/stills/0249_city.png" width="260" alt="The painted city beneath rows of strings and dampers"> | <img src="generations/gpt-6.3-astra-codex/stills/0389_tightrope.png" width="260" alt="Walkers with balance poles on the strings above the city"> |
| <img src="generations/gpt-6.3-astra-codex/stills/0510_market.png" width="260" alt="A market square with striped stalls and a crowd"> | <img src="generations/gpt-6.3-astra-codex/stills/0780_harbour.png" width="260" alt="Tuning pins rising above the strings"> | <img src="generations/gpt-6.3-astra-codex/stills/0882_una-corda.png" width="260" alt="Hammers shifted under the strings for the una corda pedal"> |
| <img src="generations/gpt-6.3-astra-codex/stills/1890_copper.png" width="260" alt="A tram running beside copper-wound bass strings"> | <img src="generations/gpt-6.3-astra-codex/stills/2350_recital.png" width="260" alt="The child playing the piano on stage"> | <img src="generations/gpt-6.3-astra-codex/stills/2640_bow.png" width="260" alt="The child at the grand piano, with the parent in the foreground"> |

All 14 stills are in [`stills/`](generations/gpt-6.3-astra-codex/stills/). [`build/`](generations/gpt-6.3-astra-codex/build/) holds the source fragments that `build/join.cjs` joins into `grand.html`, and the capture, audio and check scripts.

`grand_share.mp4` is the agent's film re-encoded to fit GitHub's 100 MB limit.
- It is 93.3 MB, two-pass H.264 at 14.5 Mbit/s, with the sound copied unchanged. Against the master it measures SSIM 0.977 and PSNR 39.9 dB on average (34.5 dB on the worst frame).
- The master `grand.mp4` (207.3 MB) is not here, so links to it in `NOTES.md` do not resolve. The frame chunks, the WAV master, the intermediate AAC files and the per-frame review images are left out.
