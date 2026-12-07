# Inside One Token

A 60-second film and a live page that fly through one forward pass of a real, small
language model, built as a 1.6 km building on a dark plain. The film follows the token
" ever" at the end of a fairy tale until the model chooses " after".

| | |
|---|---|
| Page | `inside-one-token.html` (one file; three.js 0.180.0 from a pinned import map is its only outside request) |
| Film | `inside-one-token.mp4` (1920×1080, 60 fps, 60.000 s) |
| Data of the pass | `pass.json` |
| Model, tokenizer, training | `model/` |
| Sound proof | `audio_report/` |
| Frames from the film | `stills/` |

## The model

- Decoder-only transformer: **8 layers × 8 heads**, width 256, MLP 1,024, context 256,
  vocabulary 4,096, pre-LayerNorm, GELU, tied input and output embeddings.
- **7,414,272 parameters.**
- Byte-level BPE tokenizer trained from scratch (`model/bpe.py`).
- Corpus: 77 public-domain books from Project Gutenberg, 26.99 MB, mostly fairy tales and
  children's classics (`model/corpus.md` lists every one).
- Training: 16,000 steps, batch 64, context 256, AdamW, cosine schedule, dropout 0.15, on
  the RTX 3090 in checkpointed chunks (`model/train.py`, `model/loss.png`).
- **Validation loss 3.2087 nats, perplexity 24.75** (3.2090 after int8 quantisation).
- Weights are quantised to int8 per row and embedded in the page. The page runs the
  forward pass in plain JavaScript. Checked against PyTorch on 20 sentences, every logit
  at every position: largest difference 1.1e-5, no top-1 disagreement (`model/parity.md`).

## The pass in the film

The sentence is 72 tokens and ends "…and they lived happily ever" (`model/sentence.json`).

- **P(" after") = 84.51 %.** Next: " afterwards" 9.8 %, " since" 2.8 %.
- Logit lens at the followed token, floor by floor:

  | after layer | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
  |---|---|---|---|---|---|---|---|---|
  | top guess | since | **after** | since | after | after | after | after | after |
  | % | 14.2 | 14.3 | 12.7 | 17.6 | 37.9 | 60.8 | 74.9 | 84.5 |

  " after" first leads after layer 2, loses the lead once, and holds it from layer 4. The
  film holds longest on the layer 2 floor and shows the change of mind as it happens.
- Strongest attention at " ever": layer 6, head 1, on " lived", weight 0.865. This is the
  beam the camera flies along.

## How the model maps onto the building

| In the model | In the building |
|---|---|
| One token of the sentence | One tower, 24 m square, in reading order along a curving avenue about 3 km long, 40 m apart. The followed token's tower is last. |
| Residual stream (256 numbers) | The glass shaft inside the tower: a 16 × 16 bundle of light fibres. Brightness is the size of that number, tint is its sign. It changes at each of the 16 places where a sublayer writes to the stream. |
| LayerNorm | An iris collar. Its opening follows the real normalisation factor (1 / standard deviation). |
| 8 layers | 8 storeys of 160 m, attention hall below, MLP floor above, floor numbers stencilled. |
| Attention head | One of 8 bridge decks in each hall, with a bronze plaque. |
| Attention weight | A beam from the earlier token (key) to the later one (query). Width and brightness follow the weight; weights of 1 % and under are hair-thin threads. A token's attention to itself is a ring round its own shaft. Attention sinks are left as the model has them. |
| What a head moved | Particles run key to query at a rate in proportion to the weight. Their tint shows that head's direct effect on the chosen word. |
| MLP neurons of " ever" | A forest of 1,024 lantern towers in rings on each storey. Lantern brightness is the post-GELU value, on one linear scale for the whole pass. Each brass plaque gives layer and neuron number and the text where that neuron fired hardest on the corpus. |
| MLP of every other token | A 32 × 32 grid of floor lights, one per neuron. |
| Logit lens | A word of light on each floor with its probability and the next four. |
| Vocabulary (4,096) | The Lexicon: one engraved stone for every token on the plain, height by corpus frequency, placed by a t-SNE of the model's own embeddings. Each word's roof spire stands directly above its stone. |
| Output probabilities | The Crown: 4,096 spires on the roof, height by log probability, the true percentage over the 20 tallest. |
| Tied output head | Each stone's lamp is as bright (on a log scale) as the probability the model finally gave that word. |

### Honest-mapping notes

- The followed token's beams carry more, finer particles than the others so they read up
  close. Within a group the arrival rate is still proportional to the weight.
- A "·" before a label marks a token that continues the previous word.
- Seen from kilometres away, every spire's light is widened by the same factor so that it
  stays visible. Relative heights and brightness are untouched.
- Light, haze, sky, water and weather are scenery. The things that glow with their own
  light (fibres, beams, particles, lanterns, floor lights, spires, lamps, words) are all
  model values.

## Techniques for scale, precision and light

- **Scale and precision.** World units are metres. Reversed-Z float depth keeps a 2 m
  plaque and a 40 km horizon in one frame with no z-fighting.
- **Instancing and LOD.** Towers, decks, neuron towers, stones, spires and beams are
  instanced. A small LOD field per type picks geometry by distance and culls by frustum.
  Plaques and engravings are drawn from a glyph atlas built at start-up.
- **Light.** The model's activity is the only strong light. Token shafts are line lights
  solved analytically. Beams, neurons, spires and threads are baked into two irradiance
  volumes in the worker. The 48 most important lanterns and words are real point lights.
- **Surfaces.** Deferred G-buffer, procedural stone, steel, concrete, brass and water
  textures generated on the GPU at start-up, screen-space ambient occlusion, stochastic
  screen-space reflections, a mirrored light pass for the wet plain and polished floors,
  rain puddles, condensation on the glass.
- **Air.** Ray-marched height haze with drifting mist and shadows from the shaft mullions,
  an aerial-perspective fade that ends exactly on the sky colour, dust.
- **Camera.** Film frames average 24 to 72 jittered sub-frames across a 1/120 s shutter
  and the lens aperture (anti-aliasing, depth of field, motion blur; fast passes get more),
  then bloom, AgX tone mapping and fine grain. The live page uses temporal anti-aliasing
  and refines a still view.
- **Determinism.** `renderAt(t)` depends on `t` alone: the same time rendered twice, with
  other frames between, gives identical pixels. The soundtrack from the page is
  byte-identical to a separate render in Node.

## Sound

Everything is synthesised in code (`src/audio/score.js`) with seeded noise only. F major,
72 bpm. A warm drone is the residual stream; eight soft head voices sit on chord tones as
each hall fires; glassy pentatonic plucks are the MLP floors; a chime marks each change of
the lens's top guess, with a lift when " after" takes over; a choir pad opens in the Crown;
a bell and a resolving chord land as " after" is chosen.

Measured on the track the page renders (`window.renderAudio()`):

| Measure | Result | Limit |
|---|---|---|
| Integrated loudness | −13.9 LUFS | −14 ± 1 |
| True peak | −1.6 dBTP | ≤ −1 |
| Loudness range | 6.7 LU | |
| Clipped samples / DC offset | 0 / −0.000006 | none |
| Largest rise in short-term loudness within 1 s | 3.1 LU | ≤ 8 |
| Longest steady tone above 2 kHz | 0.41 s | ≤ 0.5 s |
| Mono sum against stereo | −0.29 dB | within 3 dB |

Octave bands, relative to the 125 Hz – 2 kHz mean: 31 Hz −16, 63 −7, 125 0, 250 +3,
500 +5, 1 k +1, 2 k −10, 4 k −23, 8 k −29, 16 k −45 dB. The weight sits in the warm middle,
the sub-bass is saved for the four big moments, and the top falls faster than pink noise,
so there is no hiss and nothing sharp.

`audio_report/` holds the spectrogram, the loudness plot, the octave-band plot against pink
noise, and the raw `ebur128` and `astats` output.

The same seven checks also pass on the audio decoded from the finished MP4 (−13.9 LUFS,
−1.6 dBTP). The AAC track is encoded with ffmpeg's `-aac_coder fast`, because the default
coder stops at 292 kb/s on this material; the track measures 319.6 kb/s.

## Controls

Open the page, wait for it to build (a few seconds), then **Click to play**.

| Input | Action |
|---|---|
| `E` or end of film | Explore |
| Drag | Orbit |
| Wheel | Zoom toward the cursor (from the whole structure to 2 m from a plaque) |
| `F` | Free flight (`W A S D`, `Q E`, Shift for speed) |
| `1`–`8` | Fly to a layer |
| `C` / `L` | The Crown / the Lexicon |
| Hover a beam | Head and weight |
| Click a neuron tower | Its activation and strongest snippets |
| "Type a sentence" | Tokenise, run the model, rebuild, show the predicted next word |
| `G` | Generate: append a sampled next token (fixed seed); the avenue grows |
| `T` | Replay the film |
| Space | Pause |

`?render=1` hides the interface and exposes `window.ready`, `window.renderAt(t)` and
`window.renderAudio()` (WAV, 48 kHz stereo).

## Render and verification commands

Run from this folder. Anything that opens the page goes through the shared GPU queue
(`node D:/demos/_gpu/turn.mjs --name inside-one-token -- <command>`).

```sh
node tools/build.mjs                       # src/ + model/ -> inside-one-token.html
bash tools/render_film.sh                  # 18 resumable segments, each queued by the script
node D:/demos/_gpu/turn.mjs --name inside-one-token -- node tools/page_audio.mjs
node D:/demos/_gpu/turn.mjs --name inside-one-token -- bash tools/finish_film.sh
.venv/Scripts/python.exe tools/stills.py   # decode only
node D:/demos/_gpu/turn.mjs --name inside-one-token -- node tools/check_numbers.mjs
node D:/demos/_gpu/turn.mjs --name inside-one-token -- node tools/live_test.mjs
.venv/Scripts/python.exe tools/audio_report.py .cache/page_audio.wav audio_report
```

Each segment is `tools/capture.mjs --start F --end F+200 --samples 24 --max 72 --ss 2
--crf 16 --preset slow` (3840×2160 downscaled to 1920×1080, H.264 High, BT.709). The GPU is
confirmed through `WEBGL_debug_renderer_info` (ANGLE, NVIDIA RTX 3090, Direct3D 11).
`capture.mjs` renders from `.cache/film.html` if a frozen copy is there, otherwise from the
built page, and skips segments that already exist in `.cache/seg/`.

## Checks

| Check | Result |
|---|---|
| Film file (`ffprobe`) | H.264 High, 1920×1080, yuv420p, 60 fps, 3,600 frames, 60.000 s; AAC-LC 48 kHz stereo 319.6 kb/s; 449,342,309 bytes |
| Decode | `ffmpeg -v error` over the whole file: no errors |
| Numbers on screen against `pass.json` | 85,069 values read back from what the page draws: 0 mismatches (`model/screen_numbers_check.json`) |
| Same time, same image | Rendered twice, and across page loads: 0 differing pixels |
| JavaScript against PyTorch | largest logit difference 1.1e-5 on 20 sentences |
| Page | 11.67 MB; the one outside request is three.js 0.180.0 |
| Live page, GPU to itself, 1920×1080 | ready in 2.3 s; film starts 3.2 s after the click; 55 fps (the headless refresh rate) through the film and the explore views; 11–18 ms of GPU time per frame; a typed sentence rebuilds in 0.9 s, a long one in 1.6 s |
| Video memory | the card's total use peaked near 2.6 GB while the film rendered alone |

**What the film was captured from.** Fifteen of the 18 segments come from the build that was
frozen when the final render started. Two defects found in review were then fixed and their
segments re-rendered: the word " after" showed doubled as it lifted off (frames 3114–3199),
and a rooftop word swept past the camera far too large (frames 2754–2827). Neither fix
touches any other frame: compared at 0, 18.8, 31.6, 46 and 59.9 s, the old and final builds
differ by at most one grey level, on 145 pixels or fewer.

**Two limits.**
- Very long typed sentences make the live page lower its render resolution (to 0.6 of
  full size on the long test) to hold the frame rate. With another render sharing the GPU it
  also drops resolution, to half.
- The film was reviewed as frames (every second, close sequences, and a frame-difference
  pass over all 3,600) and the sound by measurement. Nobody has yet watched it at full speed
  or listened to it.

The last full live-page test ran just before the second label fix, which only affects the
film's camera path.

## Build time

About **12 hours 5 minutes** of wall-clock time, from 2026-12-06 20:21 to 2026-12-07 08:27
(UTC−6). Much of it was spent waiting for turns in the GPU queue shared with other builds:
about 2.4 hours of GPU turns across 79 queued jobs.
