You are building a finished 60-second cinematic short film, start to finish, yourself. Do the work directly; do not start subagents.

# MURMURATION OF BOOKS — a 60-second flight through a living library

Build a single self-contained three.js HTML page that renders a 60-second film (1920x1080, 30 fps, 1800 frames, deterministic: expose `window.renderAt(t)` so every frame can be captured) with a fully synthesized soundtrack. Everything is generated in code.

## Look and feel

- Magical realism with a sense of wonder. Painterly photorealism: Rembrandt chiaroscuro, warm candlelight pooling in deep darkness, gold leaf glinting. Inside: amber, umber, oxblood and forest-green leather, aged ivory pages, brass. Outside: cold moonlit blue and a sky dense with stars. The warm-versus-cold contrast drives the film.
- Post: ACES filmic tone mapping, soft bloom on candle flames and gilt, volumetric light shafts with dust motes (a raymarched or screen-space scatter pass), depth of field during close moments, per-object velocity motion blur on fast-moving books (or multi-sample temporal accumulation inside `renderAt`), fine grain and a gentle vignette.

## The library

- An endless gothic-baroque library: shelves 15–20 m tall in dark carved wood, rolling brass-railed ladders, two tiers of balconies with carved balustrades, stone ribbed vaults overhead, long reading tables with candelabras and green-shaded brass lamps, and side corridors branching off and vanishing into darkness (repeating instanced modules plus distance fog so it truly feels endless).
- Books: instanced spines filling every shelf, tens of thousands visible, with variation in height, thickness, lean, leather color, gilt bands and worn edges. Some shelves are untidy, with a few books lying flat.
- Light: hundreds of candles (instanced flames with deterministic flicker, warm point lights for the nearest ones and baked or approximated glow for the rest), plus a few cold blue moonlight shafts slanting through tall high windows, full of drifting dust motes.
- Center: a great circular rotunda crowned by a GLASS DOME of iron ribs and glass panes, through which a faint starry sky is visible.

## The flying books

- Each flying book is an instanced mesh: a spine, two covers with real thickness, and a page block. A vertex shader hinges the covers around the spine with a per-instance flap angle, so they beat like wings at 3–6 Hz with per-instance phase and frequency. The page block fans open as it flaps, and a few loose pages flutter separately.
- Motion: a starling murmuration. The flock moves as a fluid, coherent whole: sweeping ribbons, density waves rippling through it, splitting around pillars and flowing back together. Determinism is mandatory. Either make every book's position an analytic function of t (a flock-path spline plus an animated shape-field SDF the books are pulled toward, plus curl noise per instance), or run a GPU or CPU boids simulation at a fixed timestep with checkpoints saved during load and replay from the nearest checkpoint, so `renderAt(t)` is identical whatever order frames are requested in.
- Scale: 20k to 60k fully meshed books on screen at the peak, plus far-field point sprites to suggest millions.

## Beat sheet (every timestamp is a hard target)

- 0.0–10.0, stillness: fade up from darkness over 1.0 s. The camera drifts slowly down the central aisle at eye height. Candles flicker, dust turns in the moonbeams, and nothing else moves. Hushed and sacred.
- 10.0–20.0, the first flight: at 10.5 s ONE book (the hero book: oxblood leather, gold-tooled spine) trembles on a mid-height shelf, slides out, falls, flips open, catches the air and starts flapping like a bird. It circles close past the camera (a satisfying close-up of the gilt and fluttering pages). At 13 s a dozen books burst from the shelves to join it. At 15 s a wave of hundreds pours off the shelves along both walls, rippling down the hall like falling dominoes; you can see the shelves EMPTYING into gaps. By 18–20 s there are thousands. Loose pages flutter down. The candle flames lean and gutter in the wind of the swarm.
- 20.0–35.0, the murmuration: the swarm becomes a true murmuration of sweeping shapes, pulsing densities and dark waves moving through it, splitting around the great pillars and joining up again. The camera flies INSIDE the flock through the corridors, banking with it, books whipping past the lens with motion blur, warm candlelight strobing across thousands of flapping covers, and moonbeams cutting through the swarm.
- 35.0–48.0, the breakout and the whale: at 35 s the swarm spirals up into the rotunda as a vast vortex that compresses toward the dome. At 38.5 s it bursts THROUGH the glass dome: panes shatter outward, the iron ribs bend, and the shards glitter in moonlight. The camera follows the swarm out into a vast night sky (a procedural star field with a Milky Way band, a bright moon, and thin silver clouds below; the library's immense domed roofs and towers stretch away beneath). Between 40 and 44 s the books flow into the form of a COLOSSAL WHALE, blue-whale proportions, about 300 m long, made of tens of thousands of books. Their covers flap in rippling waves like scales or bioluminescence, gold leaf glints run down its body in moonlight, and a trail of loose pages flows behind it like a tail. The whale swims slowly through the sky: its fluke undulates, its pectoral fins sweep, and its "skin" shimmers in waves. The camera glides alongside, then slips beneath it.
- 48.0–60.0, the dive and the page: at 48 s the whale turns and dives straight at the camera, filling the frame. At 53.5 s, at the moment of impact, it dissolves into a storm of loose pages: books burst open, and pages scatter into a swirling blizzard around the camera, lit warm on one side and cold on the other. The storm slows and settles. The camera follows ONE page drifting down, back through the broken dome into the now-silent, half-emptied library, where it lands on the stone floor at 57.5 s in a pool of candlelight. On it, handwritten in sepia ink, are the words "you are here." Hold on the page with a slow push-in until the end. The last 0.5 s fades to black.
- The handwriting is the ONLY text in the film. Render it to a canvas texture using a system cursive font (for example "Segoe Script" or "Ink Free", which ship with Windows) or as procedural pen strokes, with slight ink bleed into the paper fibers. The page has aged-paper texture, a deckled edge and a soft curl.

## Sound design (synthesize all of it with OfflineAudioContext)

- 0–10 s: a vast hushed room tone (low filtered noise with a long cathedral reverb from a generated impulse response), soft candle crackle, and one distant creak of wood.
- 10.5 s: the hero book slides out (a wood scrape), hits the floor (a soft thump), then flaps (paper-flap bursts: band-passed noise envelopes at the flap rate). The flaps layer up from 13 s, and by 15–20 s they become a dense granular flutter texture rising into a roaring rush of wind.
- From 20 s, an orchestral swell: a string section pad (detuned saw clusters, low-passed, slow attack, slight vibrato) climbing in a long crescendo with a low brass-like drone underneath.
- 38.5 s: the glass dome shatters, a huge bright crash of many glass transients, the shards tinkling down for 2 s. Outside, the reverb opens up into a sense of open air.
- 42 s and 48 s: WHALE CALLS. Deep, haunting moans (low sine glides with formant filtering and slow vibrato, 30–200 Hz) that make the whole soundtrack swell. The orchestra reaches its peak at the dive.
- 53.5 s: the dissolve. A huge whoosh into the hiss of a page storm, then a decrescendo.
- 57.5 s: near silence. One soft papery landing sound, then a final low sustained note under the page until the fade.
- Mix: peak at or below -1 dBFS, with real dynamic range (the opening and the ending should feel truly quiet).

## Quality checks (judge every one on rendered frames)

- Does the library feel endless, ancient and warm, with nothing that looks like a grey box?
- Do the flying books read unmistakably as BOOKS flapping like birds, not as cards or squares?
- Does the swarm move like a real murmuration (coherent, fluid, density waves) and not like random noise?
- Is the whale instantly recognizable as a whale while visibly made of books?
- Is "you are here." crisp and legible in the final shot?
- Check for popping, books intersecting the shelves or the camera, flickering instances, and banding in the dark gradients.

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing). Apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx). Other agents are building different films on this machine and GPU at the same time. That is expected, so never kill browsers, servers or processes you did not start.

1. `book-murmuration.html` is the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) at an exact pinned version (use `three@0.170.0`) from jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs, fonts or audio files: everything, picture and sound, is generated in code (system fonts used through canvas 2D for the handwritten note are allowed).
   - Opened normally, it plays the 60-second film live, in sync with its soundtrack, and loops. A single click-to-start overlay is allowed for the browser autoplay policy, in live mode only, never in captured frames.
   - `window.renderAt(t)` (t in seconds, 0 <= t < 60) poses the entire scene for time t and renders exactly one frame, with no dependence on wall-clock time. The same t gives the identical image no matter what order frames are requested in. All randomness comes from a seeded PRNG. Any simulation (flocking, particles, shattering glass) must be an analytic function of t, or a fixed-timestep simulation that is precomputed or checkpointed at load and replayed deterministically.
   - `window.renderAudio()` returns a Promise of the full 60.000 s soundtrack as a 48 kHz stereo 16- or 24-bit WAV (ArrayBuffer or base64), synthesized with OfflineAudioContext purely from code (oscillators, seeded noise buffers, filters, waveshapers, convolution reverb with generated impulse responses). The sound beats must line up with the picture beats to the frame.
   - Set `window.__SCENE_READY__ = true` once all precomputation is done.
2. `book-murmuration.mp4` is rendered from that same file: 1920x1080, 30 fps, exactly 60.0 s (1800 frames), H.264 High profile, yuv420p, CRF 18 or lower, `-movflags +faststart`, with the AAC 48 kHz stereo soundtrack (192 kbps or more) from `renderAudio()` muxed in, the audio exactly 60.0 s long. No UI, captions or titles in frame.
   - Capture deterministically, frame by frame, through `renderAt`, with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Microsoft Edge (`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`) or the Playwright Chromium already under `%LOCALAPPDATA%\ms-playwright`, and pipe the frames into ffmpeg (on PATH). Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), for example with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`, or run headed.
   - Render supersampled at 2x (3840x2160) and downscale with a high-quality filter (lanczos) when the full capture stays under about 45 minutes; otherwise use 1.5x. Verify the result with ffprobe (resolution, fps, 1800 frames, 60.0 s duration, audio stream present).
3. `capture.mjs` is the capture script you used (deterministic and re-runnable), plus the `package.json` for it.
4. `stills/` holds 6 PNG frames from the finished video, one from each beat.
5. `NOTES.md` records what you built, the key techniques, the exact render commands, render timings, total build time, and known weaknesses.

Process and quality bar: block out every beat first with the timing locked, then raise the quality pass by pass. Render test frames at the beat timestamps and look at them with your image-reading tool again and again, critiquing them harshly like a film director and VFX supervisor. Does each beat read instantly, with no explanation? Is anything flat, empty, static, plasticky, aliased, z-fighting, clipping, popping or floating? Is the lighting cinematic? Fix and re-render. Before calling it done, extract frames from the final MP4 every 5 s plus at every beat transition and review them. Check the audio's levels and waveform (peaks at or below -1 dBFS, no clipping, no dead silence where sound is expected, sync with the picture). This is a showcase piece: do not ship a quick version, skip deliverables, shorten the film or simplify the beats.

Final reply: the absolute paths to `book-murmuration.html` and `book-murmuration.mp4`, the ffprobe stats (resolution, fps, frame count, duration, video and audio codecs, file size), a 3-5 line summary, and the total build time.
