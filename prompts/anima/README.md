# Anima

[`prompt.md`](prompt.md) asks a coding agent for **Anima**, a 40-second vertical film about a town that lives inside a cello while it is played. Inside every cello, a slim spruce pillar called the sound post stands between the top and the back. In Italian it is called the *anima*, the soul. Here the cello's hollow body is a cathedral 755 m long and 120 m high. Two f-holes blaze in its amber ceiling like skylights, and the sound post rises through the middle like a column, with a town of terraces, lanterns and walkways around it. Above the skylights, four strings as thick as tree trunks blur into shimmering lenses of light with every note.

**The story.**
- **Frame 0:** from a lantern-lit terrace inside the cello, looking up at an f-hole skylight blazing with stage light, the C string's vibrating blur spanning it, and the sound post soaring to the ceiling.
- **The breath:** on the low notes, the air in the body breathes in and out of the f-holes, and the dust dances in the light shafts.
- **The town:** terraces climb the flamed maple of the back, with walkways along the linings, a market at the foot of the sound post and lantern bridges between the corner blocks.
- **The reveal:** the camera rises out through an f-hole, past the bridge and the bow, to a cellist on a dark stage in coloured light.
- **The return:** it dives back in through the f-hole and lands on frame 0, so the film loops.

**The law.**
- **A real cello:** cited dimensions for the body, plates, f-holes, bass bar, sound post, blocks and linings. The inside is bare wood with tool marks, and the outside is varnished.
- **Real strings:** C2, G2, D3 and A3 on a 690 mm vibrating length, with cited tensions and diameters. Every pitch follows Mersenne's law from the length where the finger stops the string.
- **Helmholtz motion:** each bowed string shows as the bright, lens-shaped envelope a real bowed string makes, with its width set by the bow's speed and position.
- **The body:** the bridge rocks, the sound post carries the motion into the back, and the air breathes through the f-holes at the cello's air resonance, A0, near 100 Hz.
- **The scale:** 1:1,000, so a person 1.7 m tall is 1.7 mm. The cello leans back on its endpin, so gravity inside points toward the lower end and the back.
- **The one impossible thing:** the people, at this size, and their town inside the cello. Everything else is real.

**The music.** The world is the instrument and the film is its performance. Every note is caused by a visible bow stroke on the frame it sounds, from one function of time that drives the picture and the sound. The melody is original. `score.json` lists every note, and `score_vs_events.png` proves each onset lands within one frame of its event.

**The hook.** The film is made for X. Frame 0 is the thumbnail and must show the instrument recognisably. Something happens by 1 s, the colour gate measures every second, and no text appears anywhere.

**The live page.** After the film, explore mode lets you orbit and zoom from the whole hall down to its people. Shift-dragging across a string bows it, `Up` and `Down` slide the stopping finger so the pitch follows Mersenne's law, and clicking a terrace follows its people.

Each generation delivers:
- **`anima.html`:** the live page and the film in one file. It exposes `window.renderAt(t)` and `window.renderAudio()` for deterministic capture, and three.js is its only external dependency.
- **`anima.mp4`:** 1080×1350 (4:5) at 60 fps, exactly 2,400 frames, with a synthesized cello at about −14 LUFS.
- **`cello/`:** the anatomy, strings, body modes, light and town, with sources.
- **`score.json`** and **`score_vs_events.png`:** every note and the proof that it sounds on the frame of its event.
- **`hook/`**, **`audio_report/`** and **`stills/`:** the colour, brightness and sound measurements, the phone-size opening frames, and stills with full-size detail crops.

The prompt tells the agent to do every part of the work itself, with no subagents, background agents or other models.

Before sending the prompt, replace `{{FOLDER}}` with the path of an empty output folder.

## Generations

| Generation | First still | Harness | Effort | Generation time | Files |
|---|---|---|---|---|---|
| [GPT-6.3 Astra (Codex)](generations/gpt-6.3-astra-codex/) | <img src="generations/gpt-6.3-astra-codex/stills/00_soul.png" width="260" alt="GPT-6.3 Astra, frame 0: looking up from a lantern-lit balcony inside a cello at a glowing f-hole skylight and the sound post"> | Codex CLI (T3 Code) | xhigh | 78 min (96 min wall clock) | [video](generations/gpt-6.3-astra-codex/anima_share.mp4) · [html](generations/gpt-6.3-astra-codex/anima.html) · [notes](generations/gpt-6.3-astra-codex/NOTES.md) · [what it was given](generations/gpt-6.3-astra-codex/brief.md) |

Generation time is wall-clock time minus the time the build waited in the shared GPU queue with none of its own jobs running.

- **GPT-6.3 Astra** got [`brief.md`](generations/gpt-6.3-astra-codex/brief.md) in one session, which is this prompt with the output folder filled in, this PC's GPU named and a paragraph on the shared GPU queue. Four other builds shared the GPU. The task message also asked for a mind-blowing, photoreal result with every refinement pass.
- It reports these results:
  - 15 critique-and-improve passes;
  - three.js 0.180.0;
  - an original melody in C major at 66 bpm: 49 notes from 44 bow strokes with five double stops, every attack within 0.24 frame of its event;
  - string tensions of 135.33 N (C), 131.41 N (G), 137.29 N (D) and 175.54 N (A), and A0 at 102 Hz;
  - 457 buildings, 596 residents and 2,673 lanterns;
  - 0 of 400 colour samples failing;
  - −13.9 LUFS and −6.8 dBTP;
  - first and last decoded frames pixel-identical.
- In its own words, it still falls short in these ways:
  - The people, garments and the player look generated, especially when paused, and the repeated architecture shows.
  - The low C string's blur is easy to miss at phone size.
  - No player listened to the cello. It is a physically motivated model, not a recording.
  - The brief's boats, birds and chimney smoke were not built.
- The coordinating session's review found the reveal at 31 s and the dive back through the f-hole the strongest shots. It found the middle of the film a lantern market that could be any hall, with doll-like people.
- `anima_share.mp4` is the film re-encoded to fit GitHub's 100 MB file limit: two-pass x264 at 17.5 Mb/s, 86.9 MB, with BT.709 tags kept and the audio copied. The original is 135.8 MB at CRF 15.
- `production/` holds the build, capture and check scripts and their reports. The master WAV and a local three.js cache are left out.
