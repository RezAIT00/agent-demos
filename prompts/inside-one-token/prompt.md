Create a single self-contained HTML file using three.js that renders "Inside One Token": a 60-second film that flies through a real, working language model, built as a colossal piece of architecture, while it chooses one word. The model is real. You design it, train it in code on this machine, embed its weights in the page and run it in the page. Every light, beam, tower and number in the film is a real value from one forward pass. The sentence is the last line of a fairy tale, "…and they lived happily ever", and the film follows the token " ever" up through the model until the word " after" is chosen. Afterwards, the live page lets anyone type their own sentence and fly through the model as it thinks about it.

Make it as mind-blowing as is physically possible: extremely detailed, extremely photorealistic and true to the data. It should feel like drone footage of a real megastructure a kilometre and a half tall, lit only by thought.

## The model

- **Architecture.** A decoder-only transformer with pre-LayerNorm, GELU MLPs, a causal mask and tied input and output embeddings.
  - 8 layers and 8 heads per layer (64 heads in all)
  - d_model 256 (32 per head) and d_ff 1024 (8,192 MLP neurons in all)
  - a context of 256 tokens and a 4,096-token byte-level BPE vocabulary
  - about 7 million parameters. Report the exact count.
- **Tokenizer.** Train the BPE tokenizer yourself, in code, on the corpus. Check that " happily", " ever" and " after" are single tokens. If they aren't, adjust the merges until they are.
- **Corpus.** Public-domain fairy tales and children's stories as plain text from Project Gutenberg, about 15–40 MB. For example: Grimm's Household Tales, Andersen's Fairy Tales, Andrew Lang's twelve coloured Fairy Books, Perrault, Joseph Jacobs' English and Celtic Fairy Tales, Aesop, Baum and Carroll.
  - Download each book once and strip the Gutenberg header, footer and licence.
  - Record every title, ID and byte count in `model/corpus.md`.
  - No other datasets and no pretrained weights of any kind.
- **Training.** Train in code (PyTorch or anything else you write) with a fixed seed and a held-out validation split.
  - Train to convergence, in resumable chunks with checkpoints.
  - Log training and validation loss, and plot both curves to `model/loss.png`.
  - Report validation perplexity.
  - Save 10 sampled continuations of short story openings to `model/samples.md`. They must read as fairy-tale English.
- **Quantise for the page.** Use int8 per-row weights with float scales.
  - The quantised model's validation loss must be within 1% of the full-precision model's.
  - Embed the weights in the HTML as base64. Keep the whole file under 20 MB.
- **The page runs the model.** Write the forward pass in plain JavaScript with Float32Array, with no ML library.
  - Fix the summation order so the pass is deterministic.
  - Check it against the training framework on 20 test sentences: every logit within 1e-3. Record the result in `model/parity.md`.
- **Interpretability data, computed for real:**
  - For every MLP neuron, its top-5 activating contexts over the corpus: a snippet of about 40 characters with the firing token marked. Embed this table, as it feeds the neuron plaques.
  - The logit lens: at every layer, pass the focus token's residual stream through the final LayerNorm and the unembedding, and record the top-10 next-token guesses with their probabilities.
  - Every attention pattern, every post-GELU MLP activation, the residual stream after every sublayer, and the LayerNorm scales.

## The sentence

- Write an original closing paragraph of a fairy tale, 60–90 tokens long, ending exactly with "…and they lived happily ever".
- Check it is not a substring of the corpus.
- The model must put " after" as the top-1 next token with at least 60% probability. Report the real figure, and rewrite the paragraph if needed.
- Save the whole forward pass for it as `pass.json`: the tokens, every attention matrix, the MLP activations, the residual norms, the logit lens per layer and the top-50 final probabilities. The film reads from this data only. Nothing on screen may be invented.

## The building: how the model becomes a place

Build the model as one coherent, real-feeling megastructure: architecture you believe could stand, filmed by a real camera. Work in metres. The structure is about 1.6 km tall and spreads over a 6 km plain.

- **The token towers.** Each token in the paragraph is a tower 24 m square, standing in reading order along a gently curving avenue about 3 km long, about 40 m apart. " ever" is the last tower.
- **The residual stream.** The core of every tower is a tall glass shaft holding the token's 256-dimensional residual stream as a 16 × 16 bundle of vertical light fibres, about 1 m apart.
  - Each fibre's brightness is the magnitude of that dimension at that height, and its hue shows the sign: two restrained tones such as white-gold and deep copper.
  - The values change only where a sublayer adds to the stream, so each floor shows a visible step change. Between floors the fibres hold steady.
- **The floors.** Each layer is a storey 160 m tall: an attention hall below and an MLP level above. Eight layers stack to 1,280 m.
  - Before each sublayer, a LayerNorm collar rings the shaft. Its aperture is set by the real normalisation scale.
  - Bronze plaques name every floor and head, for example `LAYER 5 · HEAD 3`, at a size that reads up close.
- **Attention.** Each layer's hall has eight stacked bridge decks, one per head, each in its own material and tint.
  - For every query token and every earlier key token (causal: never forward), a beam of light spans between their shafts. Its width and brightness are the real attention weight.
    - Weights above 1% are solid beams. Smaller ones are hair-thin threads.
    - All query tokens' beams are present, so each hall is a dense web of tens of thousands of beams.
  - Along the beams, particles flow from key to query, carrying the colour of the head's output contribution, at a rate proportional to the weight.
  - Show attention sinks, such as heavy attention to the first token, honestly. Don't hide them.
- **The MLP.** For the focus token " ever", its MLP level spreads into a forest of 1,024 slender towers, one per neuron, arranged in rings around its shaft out to about 250 m.
  - Each neuron's glow is its real post-GELU activation. Most are dark and a few blaze: the real sparsity is the drama.
  - Each tower carries a plaque with its id and its top activating corpus snippets, legible at 5–10 m.
  - Every other token's MLP is a compact 32 × 32 grid of floor lights inside its tower footprint, with the same real activations.
- **The logit lens.** At the top of each layer, the focus token's current best guess for the next word hovers in its shaft as a word of light with its real probability, and the next four guesses appear smaller around it. As you climb, you watch the guess change until " after" takes over.
- **The Lexicon.** The ground is a vast plain of 4,096 stone monoliths, one per vocabulary token, each engraved with its token text.
  - Their positions come from a 2D projection of the real embedding matrix, computed in code (UMAP, t-SNE or PCA), so related words cluster: numbers, names, verbs, punctuation.
  - Their heights follow the token's real frequency in the corpus.
  - The film's tokens rise from their monoliths into their towers.
- **The Crown.** On the roof stand 4,096 spires in the same 2D layout as the Lexicon, so every word stands above its own monolith.
  - Each spire's height is the final next-token probability on a log scale, labelled with the true percentage on the top 20.
  - " after" rises far above all the others.
- **Scale and minutiae.** Fill the building with real architectural detail:
  - stairs, railings 1.1 m high, lift cages, service gantries and cable trays
  - expansion joints, drainage channels with shallow water, and condensation on the glass
  - dust in the air, stencilled floor numbers, and maintenance doors 2.2 m high
  
  These things of known size are what make it read as kilometres. There are no people.

## Light and look

- The only strong light is the model's own activity: fibres, beams, neuron towers, words and spires.
  - They are real emitters that light the concrete, glass and water around them.
  - A faint, cool, pre-dawn skylight from far above lets the architecture read in the shadows.
- **Materials:** physically based, with procedural detail generated in code:
  - board-marked concrete with tie holes and stains
  - blackened and brushed steel
  - smoked glass with dust and fingerprints
  - polished basalt floors with real reflections
  - oxidised bronze plaques with engraved lettering
  - weathered stone monoliths
- **Atmosphere:** volumetric haze with light shafts, aerial perspective over kilometres, and reflections in the floors and water channels.
- **Camera finish:**
  - physically plausible exposure
  - ACES or AgX tone mapping
  - restrained bloom
  - depth of field on close shots
  - deterministic motion blur from sub-frame accumulation
  - fine film grain and clean antialiasing
- **Avoid:**
  - neon wireframes, Tron grids, HUD clutter and floating UI panels
  - glowing-brain imagery and generic "AI" particle swirls
  - rainbow gradients and a purple-cyan palette
  - anything that reads as a data-viz dashboard or a game
  
  The palette is warm gold, amber and white light on dark stone, steel and glass.
- **Precision:** use a logarithmic depth buffer or per-shot near and far planes, so a plaque 2 m away and the 6 km overview both render without z-fighting.

## The film, second by second

One continuous camera move with no cuts, 1920×1080 at 60 fps, exactly 60.000 s. Times are targets, ±0.5 s.

1. **The hook (0.0–3.0 s).**
   - Frame 0 is already in motion and is a striking image on its own, because X uses it as the thumbnail. Low over the Lexicon, the monolith " ever" is splitting into 256 fibres of light that shoot upward, toward a colossal lit structure hanging in the dark above.
   - The caption `This is a real AI model choosing one word.` is on screen from frame 0 and gone by 3.0 s.
     - Clean white type from the system font stack, in the upper third, large enough to read on a phone, with a soft shadow and no box.
2. **The rise (3.0–12.0 s).**
   - Follow " ever" up into its tower. Reveal the avenue of token towers, the eight storeys and the plain to the horizon.
   - The paragraph's last line types on in the lower third as small text, ending "…happily ever ▍".
3. **The layers (12.0–40.0 s).** Climb through all eight layers, about 3.5 s each:
   - Fly through each attention hall as its beams fire from " ever" back to earlier tokens, and through its neuron forest as a few towers blaze.
   - Read the logit-lens word at every floor.
   - Two extended moments within this span:
     - On the floor where " after" first becomes the top guess, hold for about 3 s as the word ignites. This is the moment the model "gets it".
     - Fly the length of the strongest attention beam in the whole pass, from " ever" to the token it attends to most, close enough to see the particles.
4. **The Crown (40.0–52.0 s).**
   - Burst out onto the roof into the forest of 4,096 probability spires.
   - Rise along the " after" spire as the real top candidates' percentages resolve.
5. **The choice (52.0–60.0 s).**
   - " after" lifts off the spire as a word of light. The camera pulls back and up to reveal the whole model as one city of light standing on its plain.
   - The lower third completes: `…and they lived happily ever after.`
   - A final small line: `Every light in this film is a real number from one pass of a 7-million-parameter model.` Use the real count.
   - Hold the last 1.5 s.

Every number on screen must match `pass.json`. Check that in code.

## Sound

All synthesised in code and deterministic: seeded noise only, no samples, no speech and no text-to-speech. The sound is driven by the same data as the picture.

- **The score.** An original, warm, slowly building piece in a clear key that resolves exactly as " after" is chosen.
- **Attention.** Each of the 8 heads is a voice tuned to a chord tone of the score. When its beams fire, their weights shape that voice's volume and brightness.
- **MLP firing.** Neuron activity is soft glassy plucks, pitched from a pentatonic scale in the score's key. Louder neurons pluck louder, and dense firing becomes a shimmer, never a cloud of noise.
- **The residual stream.** A low, warm drone whose timbre follows the stream's real norm.
- **The logit lens.** A gentle chime each time the top guess changes, and a harmonic lift when " after" first takes over.
- **The Crown.** A choir-like additive pad swells.
- **The end.** A single bell-like tone for " after", then the resolving chord.

## The sound must be pleasant

People will hear this on phones and earbuds, often loud. Nobody can listen during the build, so design for a pleasant sound on purpose, and prove it with measurements.

- **Musical and warm.** Use consonant harmony, gentle voice leading and a motif worth humming. Every effect sits in the score's key or is unpitched.
  - No dissonant clusters, detuned beating, sirens, alarms, horror drones or "sci-fi" bleeps.
- **Soft edges.**
  - Every sound has an attack and a release of at least a few milliseconds, so nothing clicks.
  - Long sounds fade in and out, and transients are rounded.
  - Bright oscillators are low-passed. No raw square or sawtooth waves.
- **Nothing piercing.**
  - No steady tone above 2 kHz that lasts longer than half a second.
  - No resonant peaks in the harsh 2–5 kHz band, and no hiss bed.
  - The top end stays airy and quiet.
- **A balanced low end.**
  - The bass supports the mix and never booms.
  - Keep sub energy below 60 Hz for the big moments, and high-pass everything else.
  - An earlier build in this series was criticised for a bass-heavy mix and steady high tones. Do not repeat either.
- **Space.**
  - A gentle stereo field and tasteful reverb.
  - Nothing hard-panned for long, and the mix must work in mono.
- **Dynamics.**
  - Quiet moments are quiet and big moments are full.
  - No jump of more than about 8 dB in short-term loudness, except a designed hit.
- **Mastering.** −14 LUFS integrated (±1), true peak at or below −1 dBTP, no clipping, no DC offset and no clicks at edits.
- **Prove it.** Save the following in `audio_report/` and summarise them in NOTES.md:
  - A spectrogram PNG of the whole soundtrack. Inspect it for horizontal lines (steady tones), bright bands at 2–5 kHz, energy above 12 kHz and vertical clicks, and fix every one you find.
  - Measurements from ffmpeg's `ebur128=peak=true` and `astats`.
  - A short-term loudness plot.
  - The level in each octave band (63 Hz to 16 kHz), checked against a gentle, pink-noise-like slope.

## The live page

- Opened normally, the page shows one minimal line, "Click to play", then plays the film in real time with sound.
- When the film ends, or on `E`, it switches to explore mode:
  - **Navigation:**
    - Drag to orbit, and use the wheel to zoom toward the point under the cursor, from the whole structure down to 2 m from a plaque.
    - `F` toggles free flight.
    - `1`–`8` fly to a layer, `C` flies to the Crown and `L` flies to the Lexicon.
  - **A text box: "Type a sentence".**
    - The page tokenises the text, runs the forward pass and rebuilds the whole city from the new activations in under 2 seconds.
    - It then shows the predicted next word.
  - **`G`** generates. The model appends its top-sampled next token with a fixed seed, and the avenue grows a new tower as you watch.
  - **Hover and click:**
    - Hovering a beam shows its head and weight.
    - Clicking a neuron tower shows its activation and top corpus snippets.
  - `T` replays the film and Space pauses.
- Performance: at least 40 fps at 1920×1080 on an RTX 3090. The page is ready within 20 seconds and shows a minimal loading indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

1. **`inside-one-token.html`** is the single self-contained file.
   - **Dependencies.** The only external one is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map.
     - The weights, tokenizer and interpretability tables are embedded.
     - Every model, texture, sound and piece of lettering is generated in code, with no downloaded assets. Text uses system fonts.
   - Opened normally, the page is the live experience described above.
   - **With `?render=1`** it shows no UI and exposes three things:
     - `window.ready`, a promise that resolves when everything is built.
     - `window.renderAt(t)`, with time in seconds from 0 to 60. It poses the whole film, camera and captions at time `t` and renders exactly one frame, independent of the wall clock or previously rendered frames. The same `t` must give the same image.
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo (Float32 arrays or a WAV ArrayBuffer). It is rendered offline and deterministically.
2. **`inside-one-token.mp4`** is rendered from that same file.
   - **Format:** 1920×1080, 60 fps, exactly 60.000 s (3,600 frames).
   - **Video:** H.264 High, yuv420p, CRF 16 or lower, `-movflags +faststart`.
   - **Audio:** AAC-LC, 48 kHz stereo, 320 kb/s, taken from `renderAudio()` and exactly as long as the video.
   - **Capture:**
     - Capture frames at `t = frame / 60` by driving the machine's browser with locally installed `playwright-core`. Call `renderAt` for each frame and pipe the frames into ffmpeg.
     - Never screen-record in real time.
     - Make the capture resumable in chunks.
   - Verify that WebGL runs on the real GPU with `WEBGL_debug_renderer_info`.
   - Render at 1.5× resolution or higher and downscale for crisp edges.
   - Verify the output with `ffprobe`.
3. **`model/`** holds:
   - the tokenizer and training code
   - the corpus manifest, the training log and `loss.png`
   - samples, parity results and the quantised weights
4. **`pass.json`** is the forward pass of the film's sentence, and **`audio_report/`** is the sound proof described above.
5. **`stills/`** holds 10–14 PNG frames extracted from the finished video, including:
   - frame 0 and the reveal of the avenue
   - an attention hall up close and the neuron forest
   - the "gets it" floor, the Crown and the final frame
6. **`NOTES.md`** records:
   - what you built, the model's size and its validation perplexity
   - the real probability of " after"
   - how each part of the model maps to the building
   - techniques for scale, precision, instancing and light
   - the live-page controls, the exact render commands and the total build time

Inspect renders during the build and critique them harshly. Check each of these:
- Would a stranger scrolling X with the sound off stop on the first second? Is the caption readable at phone size?
- Does it look like real architecture filmed by a real camera, or like a visualisation? Fix it until it is architecture.
- Can a viewer see the model change its mind floor by floor, and see the moment " after" wins?
- Is every on-screen number and word from `pass.json`?
- Wherever the camera looks up close, is there detail: plaques, joints, dust, reflections? Or are there empty planes, blurry surfaces or repeating tiles?
- Is the sound beautiful, calm and clean, and does the `audio_report/` show it?

Fix z-fighting, popping, flicker, aliasing and motion discontinuities. Verify that rendering the same time twice gives the same image. Review the encoded video frame by frame every second, and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `inside-one-token.html` and `inside-one-token.mp4`
- the `ffprobe` resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the model's parameter count, its validation perplexity, and the probability of " after"
- the live-page controls
- a 3–5 line summary
