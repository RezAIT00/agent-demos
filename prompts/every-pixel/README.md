# Every Pixel

[`prompt.md`](prompt.md) asks a coding agent for **Every Pixel**, a 40-second vertical film that dives into one pixel of its own first frame and finds a whole world inside it. Frame 0 is one beautiful image. The camera zooms in until its pixels show as squares, and each square is a living 3D world whose average colour is exactly that pixel's colour. One pixel opens into its world, one of that world's pixels opens into the next, five worlds deep, and the last pixel holds frame 0, so the film loops.

**The story.**
- **Frame 0:** a child on a grassy clifftop at golden hour flies a red kite over a harbour town and a glittering sea.
- **The grid:** the camera pushes into the kite's red sail until its pixels show as squares, each shimmering with its own tiny world.
- **The worlds:** one pixel opens into a world of its own colour, and five worlds follow. Each differs in place, scale, viewpoint and the clothes its people wear.
- **The return:** in the fifth world, one pixel holds the child on the clifftop again.

**The law.**
- **The pixel law:** at the moment a pixel fills the frame, the mean of the world inside it, in linear light, matches the parent pixel within 1/255 per channel.
  - The agent must prove this with ordinary renders. It renders the parent frame as a normal 1080×1350 PNG, reads the exact pixel the zoom enters, and compares it with the child world's full-frame mean.
  - It must state how the construction guarantees the law, and the build fails at any miss.
- **Honest colour:** each world meets its colour through its own design: what it is, its time of day, its weather and its exposure. Tinting and colour filters are not allowed.
- **The zoom** is exponential, about one e-fold per second. Every handoff happens through the pixel itself, with no crossfade or blur.
- **The loop:** `renderAt(40)` matches `renderAt(0)`.

**The hook.** The film is made for X:
- Frame 0 is the thumbnail, so it must be the most photoreal frame in the film.
- Pace: something happens by 1 s, and the idea is clear by 5 s.
- Colour: every second must be vivid, measured by a hue count on every 6th frame of the decoded video.
- No text appears anywhere.

**The live page.** After the film, explore mode lets you orbit, zoom continuously, and click any pixel to dive into a world generated from its colour. `Backspace` zooms back out.

Each generation delivers:
- **`every-pixel.html`**: the live page and the film in one file. It exposes `window.renderAt(t)` and `window.renderAudio()` for deterministic capture, and three.js is its only external dependency.
- **`every-pixel.mp4`**: 1080×1350 (4:5) at 60 fps, exactly 2,400 frames, with a synthesized score at about −14 LUFS.
- **`pixel/`**: the law's proof, the worlds and their counts, and the zoom curve.
- **`hook/`**, **`audio_report/`** and **`stills/`**: the colour, brightness and sound measurements, the phone-size opening frames, and stills with full-size detail crops.

The prompt tells the agent to do every part of the work itself, with no subagents, background agents or other models.

Before sending the prompt, replace `{{FOLDER}}` with the path of an empty output folder.

## Generations

| Generation | First still | Harness | Effort | Generation time | Files |
|---|---|---|---|---|---|
| [GPT-6.3 Astra (Codex) + Opus 5.5 wrap-up](generations/gpt-6.3-astra-codex/) | <img src="generations/gpt-6.3-astra-codex/stills/00_clifftop.png" width="260" alt="GPT-6.3 Astra, frame 0: a child flying a red kite on a clifftop above a harbour town at golden hour"> | Codex CLI (T3 Code), then Claude Code (T3 Code) | xhigh | 186 min (294 min wall clock over three sessions) | [video](generations/gpt-6.3-astra-codex/every-pixel_share.mp4) · [html](generations/gpt-6.3-astra-codex/every-pixel.html) · [notes](generations/gpt-6.3-astra-codex/NOTES.md) · [what it was given](generations/gpt-6.3-astra-codex/critique.md) |

Generation time is wall-clock time minus the time the build waited in the shared GPU queue with none of its own jobs running.

- **GPT-6.3 Astra + Opus 5.5** did not get this `prompt.md` word for word. Three sessions built it:
  - **Round 1:** GPT-6.3 Astra built it in 86 minutes from [`brief.md`](generations/gpt-6.3-astra-codex/brief.md), the earlier version of the prompt. The coordinating session rejected it as stylized.
  - **Round 2:** a second Astra agent worked from a written critique and was cancelled before it rendered.
  - **Wrap-up:** Claude Opus 5.5 kept round 2's work, made two passes and rendered the film.

  [`critique.md`](generations/gpt-6.3-astra-codex/critique.md) has each session's input. `prompt.md` turns those critique lessons into clauses, so a single run can get there without a second round.
- The film has six worlds:
  - a golden-hour cape with a beacon;
  - a red lantern lane at sunset;
  - a turquoise reef, flown down from 19 m to a fishing boat;
  - a canopy descent to a basalt waterfall;
  - golden dunes with a camel caravan;
  - a violet night rooftop with 646 sky lanterns.

  There are 480 distinct seeded small worlds in the grid.
- It reports these results:
  - three.js 0.180.0;
  - a worst pixel-law error of 0.442/255 at the handoffs and 0.444/255 at the random checks;
  - 0 of 400 colour samples failing;
  - −13.9 LUFS and −4.2 dBTP;
  - a decoded last frame identical to frame 0.
- In its own words, it still falls short in these ways:
  - The people read as game characters at full size.
  - The small grid worlds are simple.
  - Two worlds share a lantern motif.
  - It reads as high-end real-time CG rather than footage.
- `every-pixel_share.mp4` is the film re-encoded to fit GitHub's 100 MB file limit: two-pass x264 at 17.5 Mb/s, 88.5 MB, with BT.709 tags kept and the audio copied. The original is 173.2 MB at CRF 15.
- `work/` holds the build, proof and check scripts and their reports. The WAV and a local three.js cache are left out.
