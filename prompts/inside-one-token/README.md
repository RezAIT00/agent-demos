# Inside One Token

[`prompt.md`](prompt.md) asks a coding agent for **Inside One Token**: a 60-second film that flies through a real, working language model while it chooses one word.

**The model.** The agent must design, train and run the model itself:
- a decoder-only transformer with 8 layers and 8 heads, d_model 256, about 7 million parameters
- a byte-level BPE tokenizer, trained in code on public-domain fairy tales from Project Gutenberg, with no other data and no pretrained weights
- weights quantised to int8 and embedded in the page, with a forward pass in JavaScript that must match the PyTorch model

**The film.** The model is built as architecture: a megastructure about 1.5 km tall, lit only by its own activity.
- **Tokens and the residual stream:** each token of the sentence is a tower, and the residual stream is a bundle of light fibres inside it.
- **Attention:** each attention weight is a beam between towers.
- **MLP neurons:** a forest of lantern towers on every floor.
- **Logit lens:** each floor carries the model's best guess so far.
- **The Crown:** a crown of 4,096 spires on the roof holds the final probabilities.

The sentence is the last line of a fairy tale, "…and they lived happily ever". The film follows the token " ever" up through all eight layers until " after" is chosen. Every light, beam, tower and number on screen must be a real value from that one forward pass.

**The live page.** Anyone can type their own sentence and fly through the model as it thinks about it.

Each generation delivers:
- **`inside-one-token.html`**: the live page and the film in one file. It exposes `window.renderAt(t)` and `window.renderAudio()` for deterministic capture, and three.js is its only outside request.
- **`inside-one-token.mp4`**: 1920×1080 at 60 fps, exactly 3,600 frames, with a synthesized soundtrack at about −14 LUFS.
- **`model/`**: the tokenizer and training code, the corpus manifest, the loss curves, samples and parity results.
- **`pass.json`**: the forward pass behind the film.
- **`audio_report/`**: the proof that the sound is pleasant.
- **Also:** 10–14 stills, and `NOTES.md`.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Generation time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="260" alt="Sonnet 5.6 (next) new checkpoint, the token ever splitting open at the start of the film"> | Claude Code (T3 Code) | xhigh | 4 h 13 min | [video](generations/sonnet-5.6-next-new-checkpoint/inside-one-token_share.mp4) · [html](generations/sonnet-5.6-next-new-checkpoint/inside-one-token.html) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |

**Generation time** is the wall-clock time from the prompt to the agent's final reply, minus the time the build sat waiting in the shared GPU queue with none of its own jobs running.

### Sonnet 5.6 (next) new checkpoint

| | | |
|---|---|---|
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/01_frame-0_the-stone-splits.png" width="260" alt="Frame 0: the stone of the token ever splits"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/03_the-avenue-revealed.png" width="260" alt="The avenue of token towers revealed"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/04_layer-1_since.png" width="260" alt="Layer 1, where the best guess is since"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/05_layer-2_after-it-gets-it.png" width="260" alt="Layer 2, where after first takes the lead"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/06_neuron-forest_lanterns.png" width="260" alt="The neuron forest of lantern towers"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/08_attention-hall_the-strongest-beam.png" width="260" alt="The attention hall and the strongest beam"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/10_the-crown_candidates.png" width="260" alt="The Crown and the candidate words"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/11_the-crown_after-84-percent.png" width="260" alt="The Crown: after at 84.5 percent"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/12_after-lifts-off.png" width="260" alt="The word after lifts off"> |

All 13 stills are in [`stills/`](generations/sonnet-5.6-next-new-checkpoint/stills/).

**Time and cost.**
- The generation time is 4 h 13 min.
- The wall-clock time was 12 h 6 min, of which 7 h 53 min was spent waiting for turns in a GPU queue. The queue was shared by up to eight builds on one RTX 3090, and the build ran 79 GPU jobs totalling 2 h 21 min.
- The session used 116,283,468 tokens (814,970 output), about $30.99 at Sonnet 5.5 list prices.
- The agent worked alone. It received one follow-up message, saying that more video memory had become free.
- See [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) for the timeline, the task message and how the time was measured.

**What the agent wrote:**
- [`src/`](generations/sonnet-5.6-next-new-checkpoint/src/): 23 JavaScript files (7,616 lines), a stylesheet and an HTML body. [`tools/build.mjs`](generations/sonnet-5.6-next-new-checkpoint/tools/build.mjs) joins them, with the weights, into the 11.7 MB `inside-one-token.html`.
- [`model/`](generations/sonnet-5.6-next-new-checkpoint/model/): the tokenizer, the model, and the training, quantisation and parity code (1,312 lines of Python and JavaScript), plus the training log, the corpus manifest, samples and parity results.
- [`tools/`](generations/sonnet-5.6-next-new-checkpoint/tools/): 25 scripts (1,337 lines) that build, capture, check every on-screen number, test the live page and measure the audio.

**What the generation built:**
- **The model.** 7,414,272 parameters, trained for 16,000 steps on 77 Gutenberg books (26.99 MB) on the RTX 3090.
  - Validation perplexity is 24.75, or 3.2090 nats after int8 quantisation.
  - The JavaScript forward pass matches PyTorch on 20 sentences to within 1.1e-5 on every logit, with no disagreement about the top word.
- **The pass.** P(" after") = 84.51%, then " afterwards" at 9.8% and " since" at 2.8%.
  - Read through the logit lens, " after" first leads at layer 2, loses the lead at layer 3, and holds it from layer 4 on.
  - The strongest attention at " ever" is layer 6, head 1, attending to " lived" with weight 0.865. It is the beam the camera flies along.
- **The building.**
  - A tower for every token along a curving avenue about 3 km long, and 8 storeys of 160 m.
  - An attention hall with 8 bridge decks per layer, and 1,024 lantern towers per MLP floor.
  - A plain of 4,096 engraved word stones, placed by a t-SNE of the model's own embeddings.
  - A Crown of 4,096 spires.
  - All 85,069 values the page draws were read back and checked against `pass.json`, with no mismatches.
- **Rendering.**
  - Deferred G-buffer with reversed-Z depth, procedural materials generated on the GPU, SSAO, stochastic screen-space reflections, ray-marched height haze and baked irradiance volumes from the model's lights.
  - Each film frame averages 24 to 72 jittered sub-frames for antialiasing, depth of field and motion blur, rendered at 3840×2160 and downscaled.
- **Sound.**
  - Synthesized in JavaScript in F major at 72 bpm. A drone stands for the residual stream, a voice for each head, plucks for the MLP floors, and a chime for each change of the top guess.
  - It measures −13.9 LUFS with a true peak of −1.6 dBTP, and passes all seven sound checks in the page and in the MP4.

**Where it falls short.** These are the agent's own notes.
- **Unwatched and unheard.** The film was reviewed as frames and the sound by measurement. Nobody has watched it at full speed or listened to it.
- **Live page.** Very long typed sentences make it lower its render resolution, to 0.6 on the long test, to hold the frame rate.
- **Two re-rendered stretches.** Review found a doubled " after" at lift-off and an oversized rooftop word. Both stretches were fixed and re-rendered; the rest of the film comes from the build frozen when the final render started, and differs from the final build by at most one grey level on 145 pixels or fewer.

`inside-one-token_share.mp4` is the agent's film re-encoded to fit GitHub's 100 MB limit.
- It is 91.9 MB, two-pass H.264 at about 11.9 Mbit/s, with the sound copied unchanged. Against the master it measures SSIM 0.946 and PSNR 36.8 dB on average (33.4 dB on the worst frame).
- The master `inside-one-token.mp4` (449.3 MB) is not here.
- The training checkpoints, the tokenised corpus and the raw Gutenberg books aren't here either. `model/corpus.py` and `model/train.py` rebuild them.
