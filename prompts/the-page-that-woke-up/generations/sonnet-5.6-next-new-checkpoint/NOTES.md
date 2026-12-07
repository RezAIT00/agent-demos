# The Page That Woke Up

One HTML file that is an ordinary landing page, and a 60 second film rendered from that same file. A visitor
touches it for the first time; it notices them, finds out it has a body, builds a world out of its own parts,
blooms, and goes home. One thing stays wrong: the dot of the "i" in the headline floats above its stem.

| Deliverable | Where |
|---|---|
| The page (open it normally; `F` plays the film) | `the-page-that-woke-up.html` |
| The film | `the-page-that-woke-up.mp4` |
| Model, loss curves, thresholds, live tuning | `mind/` |
| Parts ledger, handoff and loop proof | `ledger/` |
| Sound proof | `audio_report/` |
| Stills from the finished video | `stills/` |
| Sources and tools | `src/`, `tools/` |

GPU: **NVIDIA GeForce RTX 5090** (ANGLE, Direct3D 11), reported by `WEBGL_debug_renderer_info` during capture.

Total build time: about **5 hours 10 minutes** (07:24 to 12:33 on 2026-12-07), including waits for the shared GPU queue.

> *Added by the coordinating session:* without the time this build sat waiting in the shared GPU queue with none of its own jobs running, the generation time is **2 h 20 min** (5 h 7 min wall clock from the task message to the final reply, minus 2 h 48 min of queue waits). See [`generation.json`](generation.json).

## The film file

| ffprobe | |
|---|---|
| Video | H.264 High, level 4.2, yuv420p, 1920×1080, 60 fps, 3600 frames, 60.000 s, 31.0 Mb/s |
| Audio | AAC-LC, 48 kHz, stereo, 60.000 s, 231 kb/s average (320 kb/s target) |
| File | 234,602,981 bytes, `+faststart`, decodes with no errors |
| Loudness of the encoded audio | −14.1 LUFS integrated, −1.4 dBTP, range 13.0 LU |
| Video settings | x264 preset slow, CRF 16 with a 48 Mb/s ceiling |

## The website

"Quillmere", an invented workspace app (a web search found no company or product of that name). A four petal
mark, system fonts, ink on white with indigo, violet, coral, amber and pink accents. Sticky navigation; a hero
with a two line headline, subhead, two buttons and a product screenshot drawn on a canvas in code; abstract
customer marks; six features with SVG line icons; three quotes with gradient avatars; three prices with a
monthly/yearly toggle; an FAQ accordion; a newsletter form that validates; a footer; and the cookie banner.
The only external file is three.js 0.180.0 from jsDelivr, through an import map.

## The mind

`src/04_mind.js` (copied to `mind/mind_model.js`): an echo-state network, 112 units, 12 % connected, spectral
radius 0.9, leak 0.32, seed 7.

- **Senses** every 1/60 s: cursor position, velocity, presence and click, and ten numbers about its own
  layout (banner position, scroll, how far two buttons lean, mean displacement of headline and subhead).
- **Learns** online (normalised least mean squares) to predict, 0.1 s ahead, where the cursor will be and
  what its own layout will be.
- **Wakefulness** integrates two measured things: learning progress (the slow average of prediction error
  minus the fast one, when positive), and the accuracy of its model of itself, `exp(-7 x error)`, counted
  while a visitor is moving. With nobody there it decays.
- **Attention**, the warm light, sits where prediction error is highest.
- **Stages** open when wakefulness first crosses a threshold:

| Stage | Threshold | Time in the film |
|---|---|---|
| notices | 0.5376 | 4.00 s |
| looks inward | 1.1162 | 11.93 s |
| breaks out | 2.0941 | 20.07 s |
| builds a world | 3.3199 | 32.13 s |
| blooms | 4.4012 | 46.28 s |

Going home (54.23 s) starts when the cursor leaves. In the film the cursor path is scripted and the whole
run is computed at load, so `renderAt(t)` does not depend on earlier frames. The thresholds were calibrated
from that run (`tools/calibrate.mjs`) so the stages land on the beats; the camera, effects and score are then
placed relative to the measured stage times. See `mind/wakefulness.png`, `loss_curves.png`, `drivers.png`.

## What is made of what (the ledger)

`ledger/inventory.json` lists every measured part, what it becomes in each act, and the proof it came home.

| | start | end |
|---|---|---|
| parts (boxes, grid, icons, image) | 98 (61, 1, 35, 1) | 98 (61, 1, 35, 1) |
| glyphs | 2263 | 2263 |
| DOM nodes / depth | 510 / 9 | 510 / 9 |
| distinct glyph shapes | 192 | 192 |
| screenshot pixel tiles | 30,624 | 30,624 |

Glyphs are measured with `Range.getClientRects`, boxes with `getBoundingClientRect` and computed styles.
29 icons become creatures, 8 avatars become moons, 18 cards become towers, the screenshot becomes pollen,
the gradients become sky light and aurora, the page's grid becomes the fields, its own source text becomes
the channels and rivers, and its DOM becomes the roots and then the great tree.

**Home proof:** 68 sheet parts are 0 px from home with 0 px size error; all 2263 glyphs have a letter 0 px
from its place; the DOM measured again after the last frame has not moved by a pixel.

**Handoff** (`ledger/handoff_diff.png`, 1920×1080, same instant drawn both ways):

| | mean difference per channel (of 255) | pixels differing by more than 8 | more than 2 |
|---|---|---|---|
| DOM to WebGL, t = 4 s | 0.26, 0.29, 0.20 | 0.27 % | 0.91 % |
| WebGL to DOM, t = 58 s | 0.22, 0.25, 0.18 | 0.12 % | 0.58 % |

**Loop** (`ledger/loop_diff.png`): the renders of t = 0 and t = 59.983 are identical. On the decoded MP4,
frame 3599 against frame 0 has a mean difference of 0.53, 0.49 and 0.69 of 255 per channel (red, green,
blue), under the limit of 1. The largest single-pixel difference is 52, from compression at hard edges, and
0.92 % of pixels differ by more than 8.

## Physics

| Effect | How |
|---|---|
| Letters bending to the cursor | a damped spring per glyph |
| Paragraph flowing | 2D stable fluids (Stam 1999) with glyphs as tracers and a spring field home |
| Page peeling and tilting | position-based dynamics (Müller et al. 2007), a 25×45 sheet with stretch, shear and bending constraints, stuck until a peel front passes from the lower right corner |
| Murmuration | boids steering by their 7 nearest neighbours (Ballerini et al. 2008); each letter's mass is proportional to its ink area, and muscle force grows as mass^(2/3) |
| Pixel pollen | curl-noise wind (Bridson et al. 2007) with drag and gravity |
| DOM tree | the real structure; branch thickness by subtree size; text nodes carry their own letters |

Rendering: 24 sub-frames per frame for antialiasing, depth of field and motion blur; bloom, light shafts, ACES
tone mapping and grain, all of which fade to nothing at the flat page.

References:
- Müller, Heidelberger, Hennix, Ratcliff, "Position based dynamics", J. Vis. Commun. Image Represent. 18(2), 2007. https://diglib.eg.org/items/deb0a7a1-2ddf-496f-889a-fe0df1feeb73
- Ballerini et al., "Interaction ruling animal collective behavior depends on topological rather than metric distance", PNAS 105(4), 2008 (6 to 7 neighbours). https://pmc.ncbi.nlm.nih.gov/articles/PMC2234121
- Stam, "Stable Fluids", SIGGRAPH 1999, 121–128. https://doi.org/10.1145/311535.311548
- Bridson, Hourihan, Nordenstam, "Curl-noise for procedural fluid flow", ACM TOG 26(3), 2007.

## The live page

Opened normally it is just the website: no button, no hint, 60 fps (about 57 measured in headless Edge at
1920×1080). WebGL and the world are built only once the visitor has stayed a little.

- It wakes from the visitor's own cursor. In simulation (`mind/live_tuning_results.txt`) a lively visitor
  reaches the five stages at about 26, 43, 72, 109 and 142 s; an ordinary one at 30, 48, 81, 121 and 157 s;
  a mostly idle reader only gets as far as being noticed, after about 3 minutes.
- After 7 s without movement it goes home and falls asleep. From the flower it flies home as in the film;
  from earlier stages it folds back the way it came.
- Using a control other than "Accept" while it is only noticing puts it back to sleep at once, so it still
  works as a website.
- Sound starts with the first click.
- **`F`** plays the 60 second film in real time with sound. **`Esc`** sends it to sleep at once.
- With `prefers-reduced-motion` it only notices gently, and if the visitor keeps on, dissolves slowly into a
  barely turning flower.
- 3D stages measured at about 57 fps at 1920×1080 (reduced motion still-flower mode 49 fps).
- `?gain=N` speeds up waking, for testing only.
- `?render=1` exposes `window.ready`, `window.renderAt(t)` and `window.renderAudio()`.

## Sound

Synthesised in code with seeded noise: felt piano, celesta, harp, strings, flute, clarinet, choir, a soft bass
and one click. F major. Each letter's code point picks a note of the F pentatonic scale and its depth in the
DOM picks the register (deeper is lower).

| Measure (`audio_report/`) | Value |
|---|---|
| Integrated loudness | −14.1 LUFS |
| True peak (WAV master) | −1.4 dBTP |
| Loudness range | 12.9 LU |
| Clipped samples / DC offset | 0 / about 0.000001 |
| Stereo correlation / loss when summed to mono | 0.72 / 0.65 dB |
| Longest steady tone above 2 kHz | 0.36 s |
| Energy above 12 kHz / below 60 Hz, relative to total | −72 dB / −48 dB |
| Octave bands, 63 Hz to 16 kHz (dB) | −33, −26, −22, −24, −26, −37, −49, −62, −90 |
| Loudness by section (LUFS) | 0–3 s silent, then −21.5, −22.9, −17.7, −16.2, −12.9, −9.9, −19.1, −25.3 |

The band levels are close to flat from 125 Hz to 1 kHz and fall away faster than pink noise above 2 kHz: a
deliberately warm top end. The one short-term jump over 8 LU (9.8 LU at 2.9 s) is the designed click and
first note out of silence. The last 100 ms peak at −63 dBFS and the first 100 ms are silent.

## Rendering it again

Everything runs from `C:\demos\the-page-that-woke-up` (Node 24, Edge, ffmpeg, Python with numpy, scipy and
Pillow; `tools/node_modules` holds playwright-core 1.55.0 and three 0.180.0). `$Q` is the shared GPU queue.

```bash
Q="node C:/demos/_gpu/turn.mjs --name the-page-that-woke-up --"
node tools/build.mjs                                  # src/ -> the-page-that-woke-up.html
$Q node tools/audio.mjs --report                      # window.renderAudio() -> audio_report/
for k in 0 1 2 3 4 5; do                              # 600 frames each, resumable
  $Q node tools/capture.mjs --chunk $k --size 600     # DSF 1.5, 24 sub-frames, x264 High CRF 16
done
$Q bash tools/assemble.sh                             # join, add AAC 320k, +faststart, verify
$Q node tools/handoff.mjs && python tools/handoff.py  # handoff and loop pictures
python tools/handoff.py --video the-page-that-woke-up.mp4
$Q node tools/export.mjs && python tools/mind_plots.py
$Q python tools/review.py                             # pops, flashes, one frame per second
$Q python tools/review_local.py                       # small local jumps
```

`capture.mjs` skips a chunk that already exists; add `--force` to render it again.

## Checks made

- The same `t` gave the same pixels whatever was drawn before it (`tools/verify.mjs`).
- Live mode ran at 1920×1080, 1366×700 and with reduced motion (`tools/live.mjs`).
- Every consecutive pair of video frames was compared: no whole-frame pops left, and no swing of mean
  brightness over 10 % anywhere. One frame from each second was looked at.
- One pop was found this way (the ground appearing all at once at 20.4 s), fixed, and those chunks
  rendered again.

## Known issues, not fixed

- **Local jumps not inspected.** `review_local.py` flags small regions that change more than usual at
  14.25, 16.63–16.73, 19.42–19.47, 25.23, 25.98, 40.78, 44.58, 45.97–46.62, 55.43 and 56.80 s. They were
  not looked at frame by frame. The camera moves fastest near 16.7 and 46 s, which may account for those.
- **Not watched in real time.** Review was by stills and frame differences, and nobody listened to the sound.
- **Live mode and determinism were last tested before the final changes** (the simulated page peel for live
  mode; the flock mass and ground fade for both). The final file has been run in render mode only since.
- **Chunks at 0–20, 30–40 and 50–60 s were rendered before the last ground-fade fix.** By the code the fix
  changes nothing there, and the joins measure smooth, but those chunks were not rendered again.
- **Audio bitrate** averages 231 kb/s: ffmpeg's AAC encoder does not use the whole 320 kb/s target on this
  material.
- **Stray letter pairs** in the murmuration can look like a short word for a moment (around 31 s).
- **Frequency balance** falls faster than pink noise above 2 kHz.
- **Loudness jump** of 9.8 LU at 2.9 s: the designed click out of silence.

## Compromises, honestly

- **The unrolling road** is an analytic cylindrical roll, not a cloth simulation. The peel and tilt before
  it are simulated.
- **The peel** simulates the sheet's height; the glass panes, letters and roots ride that surface, and large
  rigid panes fade their thickness where a flat box could not follow the curve.
- **Photorealism** has limits: the glass, water and moons are real-time shaders with approximations
  (screen-space refraction, a planar reflection), not path tracing.
- **The mind** gates the stages, but the film's thresholds were chosen from its own run to land on the beats,
  and what happens inside each stage is choreographed.
- **At the handoffs** a few antialiased edges differ (the table above).
