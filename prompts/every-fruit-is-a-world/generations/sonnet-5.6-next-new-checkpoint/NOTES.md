# Every Fruit Is a World

A 40-second 4:5 film (1080 × 1350, 60 fps) and a live page: a chef's knife cuts fruit in 32× slow motion and every cut face is a living miniature world built on that fruit's real anatomy. There is no text anywhere in the picture.

## Files
| Path | What it is |
|---|---|
| `every-fruit-is-a-world.html` | the whole thing in one file (three.js 0.180.0 from jsDelivr is the only external request) |
| `every-fruit-is-a-world.mp4` | the delivered film |
| `src/` | the source modules the HTML is concatenated from (`node tools/build.mjs`) |
| `fruit/anatomy.md` | anatomy → terrain mapping with sources |
| `fruit/froude.md` | the scale and time calculation, and the measured waterfall |
| `fruit/cutting.md` | knife, falling halves, juice and the last drop |
| `hook/` | colour and luminance measurements, phone-size frames |
| `audio_report/` | spectrogram, EBU R128, astats, loudness over time, octave bands |
| `stills/` | frames taken from the finished video |

## What was built
* **Kitchen:** thick end-worn wooden board with knife marks and juice stains, pale stone counter, teal glazed tiles, a window onto sky and leaves, copper pan, jug of herbs, linen cloth, a bowl of whole fruit, strawberries, blueberries, mint and violas.
* **Fruit:** kiwi, red dragonfruit, watermelon, blood orange and pomegranate are cut on camera; fig, passion fruit and lime wait open for the finale. All geometry and textures are generated in code.
* **Worlds:** see `fruit/anatomy.md`. Instanced forests, people, camels, boats, macaws, balloons, lanterns, waterfalls and water, all animated from the one film clock.
* **Renderer:** a custom three.js pipeline. PBR materials with translucency and a wet clear-coat; image-based light from a procedural room; two sun shadow cascades plus a sky-visibility map; thin-lens depth of field, motion blur (1/120 s shutter), soft shadows and anti-aliasing by accumulating jittered sub-frames; bloom, AgX tone mapping, slight chromatic aberration, vignette, grain; rendered at 1.5× and filtered down.
* **Sound:** synthesised in code (marimba, kalimba, plucked strings, nylon guitar, bowed strings, glass bells, hand percussion, foley), 96 bpm in A major, with every cut and the final drop on a downbeat.

## Law and sources
* **Froude scaling.** At 1:1,000 a world runs correctly when time is slowed by √1000 ≈ 31.6; the film uses 32. Details in `fruit/froude.md`.
* **Rayleigh–Plateau** break-up of juice threads: https://en.wikipedia.org/wiki/Plateau%E2%80%93Rayleigh_instability
* **Juice surface tension:** https://pmc.ncbi.nlm.nih.gov/articles/PMC9504463/
* **Rolling rigid body** for the falling halves (`fruit/cutting.md`).
* **Fruit and animal figures:** linked row by row in `fruit/anatomy.md`.

## Hook measurements
Measured on the finished video, every 6th frame (400 samples): HSV, 30° hue bins holding at least 3 % of pixels with S ≥ 0.35 and V ≥ 0.25 (`hook/colour.json`, `hook/colour.png`). **All samples pass.**

| | required | worst sample |
|---|---|---|
| first 5 s, hue bins | ≥ 4 | **4** |
| first 5 s, mean V | ≥ 0.35 | **0.53** |
| rest of the film, hue bins | ≥ 3 | **3** |
| rest of the film, mean V | ≥ 0.30 | **0.44** |

* Luminance (`hook/luma.png`): mean frame luminance stays between 0.27 and 0.61; near-white pixels never exceed 1.8 % of the frame; the busiest second holds three opposing swings of 0.1 or more (1.5 flashes per second, limit 3).
* `hook/phone_0s.png` and `hook/phone_2s.png`: the first frame and t = 2 s at 432 × 540.
* Something new at least every 3 s: 0 knife halfway through the kiwi, juice threads · 1 the half tips open · 3 the camera drops toward the forest · 4.5 rainbow and macaws · 6 rope bridge and walkers · 7.5 hibiscus and a scarlet macaw · 9.5 whip to the dragonfruit · 11 the halves fall open · 12.5 dusk sea, lit villages, bract cliffs · 14.5 watermelon splits · 16.5 canyon flight with balloons · 19 salt cliffs and the road · 20 blood orange cut · 22 dunes and the white citadel · 24.5 pomegranate cut · 27 ruby city · 28.5 fountain square · 30.5 the whole table · 33 the knife returns · 34.5 a drop gathers on the blade · 37.5 it strikes the lake · 38.5 crown and jet.

## Sound measurements
Measured on the AAC track of the finished MP4 (`audio_report/`):

* integrated loudness **−14.0 LUFS**, true peak **−1.7 dBTP**, loudness range 2.7 LU, largest short-term rise 2.4 LU per second
* longest steady tone above 2 kHz: 0.49 s (limit 0.5 s)
* energy share: 0.11 % below 60 Hz, 2.3 % between 2 and 5 kHz, 0.04 % above 12 kHz
* mono-safe: stereo correlation 0.82, mono downmix −0.4 dB
* the world ambiences (waterfalls, sea, canyon wind) come and go with their scenes; there is no constant noise bed

## Live controls
Open the HTML file. A thin ring shows while the worlds are built, then one play button.

| Action | Control |
|---|---|
| play the film with sound | click the play button (or Space) |
| pause / resume | Space or the pause button |
| replay the film | T or the circular arrow |
| explore | E or the orbit button; it also starts by itself when the film ends |
| orbit | drag |
| zoom, from the whole bowl down to the people | mouse wheel or pinch |
| cut a fruit | click a whole fruit in the bowl |
| go to a world | click its cut face |

**Measured** on an NVIDIA GeForce RTX 3090 (Edge, ANGLE Direct3D 11), page at 1080 × 1350 (`node tools/live.mjs`):

* ready to play in **6.4–7.1 s** from a cold browser profile, with three.js from the CDN or local (limit 20 s): worlds built about 2.5 s, shaders compiled in parallel 2–4 s
* one live frame costs about **5–17 ms** of GPU time at render scale 1.0 across twelve moments of the film
* playback held about **55 fps** (18.1–18.2 ms per frame in a headless window) at full scale, with the resolution never reduced; the page lowers the render scale by itself on slower GPUs
* no console errors or warnings

## Render commands
Run from the project folder. On the shared machine each GPU or encode step goes through the queue: `node D:/demos/_gpu/turn.mjs --name every-fruit-is-a-world -- <command>`.

```
npm install --prefix tools                      # playwright-core and three (capture only)
node tools/build.mjs                            # src/ -> every-fruit-is-a-world.html
node tools/capture.mjs --spp 48 --seg 150 --budget 540   # repeat until "ALL SEGMENTS RENDERED" (resumable)
node tools/capture.mjs --seg 150 --mux                   # concat segments + soundtrack from renderAudio()
python -I tools/hook.py every-fruit-is-a-world.mp4 hook
python -I tools/audio_report.py every-fruit-is-a-world.mp4 audio_report
python -I tools/popcheck.py every-fruit-is-a-world.mp4       # popping / segment-join check
```

`?render=1` on the HTML removes the interface and exposes `window.ready`, `window.renderAt(t)` and `window.renderAudio()` (48 kHz stereo Float32 arrays).

## Verification
* `ffprobe`: H.264 High, 1080 × 1350, yuv420p, BT.709 (primaries, transfer, matrix; limited range), 60 fps, **2,400 frames, 40.000 s**, about 19.1 Mb/s; AAC-LC 48 kHz stereo, about 315 kb/s; 97,073,067 bytes; `moov` first (faststart).
* Full decode (`ffmpeg -v error -i every-fruit-is-a-world.mp4 -f null -`): no errors.
* Frame-to-frame change over all 2,400 frames: no spikes, and the 15 joins between render segments match their neighbours (no popping).
* Captured through Edge on the RTX 3090, rendered at 1620 × 2025 with 48 accumulated sub-frames per frame, CRF 15. `renderAt(t)` is deterministic: rendering an instant twice gave identical bytes.

## Compromises
* **Juice threads live too long.** Their beading follows Rayleigh–Plateau, but a thread this thin would really break within a fraction of a film second.
* **The worlds' water has no surface tension.** Juice has a capillary length of about 2 mm, so a real 3 mm "waterfall" on a kiwi would bead. The worlds obey gravity (Froude) only, which is what makes them read as large places.
* **Wider lens inside the worlds.** A true macro lens would keep the people invisible and the depth of field paper thin; inside the worlds the camera behaves more like a probe lens with a small aperture.
* **A sky of their own.** Seen from inside a world, the kitchen beyond the fruit's rim is replaced by that world's sky; it fades back as the camera rises.
* **The kitchen window wall casts no shadow.** Its true shadow covered most of the board and left odd bright patches.
* **The knife travels between fruit off camera**, faster than a hand would carry it.
* **The live page is lighter than the film:** one sample per pixel with screen-space depth of field and no motion blur.
* **Some anatomical figures are estimates** where no measurement was found; `fruit/anatomy.md` says which.
* **It reads as a very detailed miniature more than as a photograph.** The cut faces, juice and blade hold up best; garnish leaves, some small flowers, people and trees are simple shapes when the camera comes close.
* **Three small reframes** (about 20.7, 21 and 24 s) keep leaves in shot so the orange close-up still has a third hue.
* **Fig, passion fruit and lime are finale-only.** They are never cut on camera and are small in the pull-back.

## Build time
**7 h 56 min** of wall-clock time (7 December 2026, 16:48 to 8 December, 00:45). A large share of it was waiting for turns in the GPU queue shared with seven other builds (single waits of up to 47 minutes).
