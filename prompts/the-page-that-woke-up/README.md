# The Page That Woke Up

[`prompt.md`](prompt.md) asks a coding agent for **The Page That Woke Up**: one HTML file that is a real, ordinary website and wakes up, plus a 60-second film rendered from that same file.

**The story.** A bland landing page for an invented workspace app is touched for the first time when a cursor clicks "Accept" on its cookie banner.
- **It notices.** Buttons lean toward the cursor, letters bend after it like grass, and a paragraph flows after it like water.
- **It looks inward.** It tilts into 3D and discovers its layers, its DOM tree unfurling beneath it like roots and its source code flowing across its underside.
- **It breaks out.** The viewport turns out to be a small window in an endless space. The page unrolls into a road, its letters lift off as a murmuration, and it builds a whole world out of its own parts.
- **It blooms.** Every part of the page gathers into one overwhelming flower around the tiny cursor.
- **It goes home.** When the visitor leaves, it folds back into an ordinary page, keeping one secret, and the last frame equals the first, so the film loops.

**The law.** After it wakes, everything visible must be made of the page's own measured parts: glyphs, boxes, pixels, colours, its source code and its true DOM tree, with a ledger to prove it. A real learning model, not a timeline, drives the awakening. The website's own copy is the only text allowed: no captions, no new words, and no readable text once the letters lift off.

Each generation delivers:
- **`the-page-that-woke-up.html`**: the live website and the film in one file. It exposes `window.renderAt(t)` and `window.renderAudio()` for deterministic capture, and three.js is its only outside request.
- **`the-page-that-woke-up.mp4`**: 1920×1080 at 60 fps, exactly 3,600 frames, with the soundtrack at about −14 LUFS.
- **`mind/`**: the model, its loss curves, wakefulness across the film and the stage thresholds.
- **`ledger/`**: the part counts at the start and the end, and pictures of the handoff and the loop seam.
- **`audio_report/`**: the proof that the sound is pleasant.
- **Also:** 10–14 stills, and `NOTES.md`.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Generation time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="260" alt="Sonnet 5.6 (next) new checkpoint, the great tree grown from the page's DOM among glowing towers, moons and creatures"> | Claude Code (T3 Code) | xhigh | 2 h 20 min | [video](generations/sonnet-5.6-next-new-checkpoint/the-page-that-woke-up_share.mp4) · [html](generations/sonnet-5.6-next-new-checkpoint/the-page-that-woke-up.html) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |

**Generation time** is the wall-clock time from the prompt to the agent's final reply, minus the time the build sat waiting in the shared GPU queue with none of its own jobs running.

### Sonnet 5.6 (next) new checkpoint

| | | |
|---|---|---|
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/01_frame_0.png" width="260" alt="Frame 0: the ordinary Quillmere landing page, with the dot of the i floating"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/03_letters_bending.png" width="260" alt="The headline's letters bending after the cursor"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/05_glass_layers_and_dom_roots.png" width="260" alt="The page tilted into glass layers, with its DOM as roots"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/06_source_code_on_the_underside.png" width="260" alt="Its source code flowing across the underside"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/07_the_viewport_is_a_window.png" width="260" alt="The viewport revealed as a small window in endless space, letters lifting off"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/09_world_city_moons_creatures.png" width="260" alt="The world built from the page: a city of cards, moons from avatars and creatures from icons"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/10_the_great_tree.png" width="260" alt="The great tree grown from the DOM, with leaves of letters"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/11_the_bloom.png" width="260" alt="The bloom: every part of the page in one flower around the cursor"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/12_flying_home.png" width="260" alt="Flying home: the parts reassembling into the page"> |

All 13 stills are in [`stills/`](generations/sonnet-5.6-next-new-checkpoint/stills/).

**Time and cost.**
- The generation time is 2 h 20 min.
- The wall-clock time was 5 h 7 min, of which 2 h 48 min was spent waiting for turns in a GPU queue. The queue was shared by up to eight builds on one RTX 5090, and the build ran 92 GPU jobs totalling 42 min.
- The session used 79,344,604 tokens (769,452 output), about $23.07 at Sonnet 5.5 list prices.
- The agent worked alone. It received one follow-up message, asking it to wrap up because the owner was posting the film, and sent its final report a minute and a half later without changing the film or the page.
- See [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) for the timeline, the task message and how the time was measured.

**What the agent wrote:**
- [`src/`](generations/sonnet-5.6-next-new-checkpoint/src/): 28 JavaScript files (6,493 lines) plus the page's HTML and CSS. [`tools/build.mjs`](generations/sonnet-5.6-next-new-checkpoint/tools/build.mjs) joins them into the 377 KB `the-page-that-woke-up.html`.
- [`tools/`](generations/sonnet-5.6-next-new-checkpoint/tools/): 20 scripts (1,091 lines) that build, capture, assemble, check the handoff and loop, test the live page and measure the audio.
- [`mind/`](generations/sonnet-5.6-next-new-checkpoint/mind/) and [`ledger/`](generations/sonnet-5.6-next-new-checkpoint/ledger/): the model and its plots, and the parts inventory with the handoff and loop pictures.

**What the generation built:**
- **The website.** "Quillmere", an invented workspace app: sticky navigation, a hero with a product screenshot drawn in code, six features with line icons, quotes, three prices with a monthly/yearly toggle, an FAQ accordion, a newsletter form that validates and the cookie banner. It uses system fonts, and three.js 0.180.0 is its only outside file.
- **The mind.** An echo-state network of 112 units that learns online to predict, 0.1 s ahead, where the cursor will be and what its own layout will be. Wakefulness grows with its learning progress and the accuracy of its model of itself, and five stages open as it crosses thresholds: it notices at 4.0 s, looks inward at 11.9 s, breaks out at 20.1 s, builds a world at 32.1 s and blooms at 46.3 s.
- **The ledger.** 98 parts (61 boxes, 1 grid, 35 icons, 1 image), 2,263 glyphs, 510 DOM nodes at depth 9 and 30,624 picture tiles, the same at the start and the end. Icons become creatures, avatars become moons, cards become towers, the screenshot becomes pollen, the gradients become auroras, the source text becomes rivers, and the DOM becomes roots and then the great tree.
- **The physics.**
  - The peel is a position-based-dynamics sheet.
  - The paragraph flows through a stable-fluids solver, with the glyphs as tracers.
  - The murmuration is boids steering by their 7 nearest neighbours, with each letter's mass proportional to its ink.
  - The pollen rides curl-noise wind.
- **The handoff and the loop.** The real page and its WebGL copy differ by about 0.2–0.3 of 255 per channel at both handoffs. The last frame of the MP4 differs from the first by 0.5–0.7 of 255.
- **The live page.** Opened normally it is just the website. It learns the visitor's own cursor: in simulation a lively visitor reaches the five stages at about 26, 43, 72, 109 and 142 s. After 7 s of stillness it goes home and sleeps. `F` plays the film and `Esc` puts it to sleep.
- **Sound.** Felt piano, celesta, harp, strings, flute, clarinet and choir in F major, synthesized in code. Each letter's code point picks a note of the pentatonic scale and its depth in the DOM picks the register. It measures −14.1 LUFS with a true peak of −1.4 dBTP, and its longest steady tone above 2 kHz lasts 0.36 s.

**Where it falls short.** These are the agent's own notes.
- **Not fully reviewed.** Small local jumps flagged by its last scan, at about 14.3, 16.7, 19.4, 25–26, 40.8, 44.6, 46, 55.4 and 56.8 s, were never inspected frame by frame. It reviewed stills and frame differences, never watched the film in real time and never heard the sound.
- **Not re-tested.** Live mode and repeat-render consistency were last tested before the final changes.
- **Choreography.** The mind's thresholds were tuned so the stages land on the beats, and the action inside each stage is choreographed.
- **Approximations.** The road unroll is a calculated curl, not a simulation. The glass, water and moons are real-time shader approximations.
- **Smaller gaps.** Stray letter pairs in the murmuration can briefly look like a short word around 31 s. The audio averages 231 kb/s against a 320 kb/s target.

`the-page-that-woke-up_share.mp4` is the agent's film re-encoded to fit GitHub's 100 MB limit.
- It is 93.8 MB, two-pass H.264 at about 12.3 Mbit/s, with the sound copied unchanged. Against the master it measures SSIM 0.968 and PSNR 38.2 dB on average (33.2 dB on the worst frame).
- The master `the-page-that-woke-up.mp4` (235 MB) is not here.
