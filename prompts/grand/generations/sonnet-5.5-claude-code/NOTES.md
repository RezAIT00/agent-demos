# Grand: a city that lives inside a concert grand piano

A 50-second 4:5 film (1080×1350, 60 fps) and a live page, both made by `grand.html` with three.js 0.180.0.
Nothing is a photo, a sample or a downloaded model: geometry, textures and sound are all computed.

## What was built

| part | where |
|---|---|
| piano scale, score, time map, hammer and string physics, kinematics | `src/piano-data/`, `src/score/`, `src/physics/` |
| renderer (accumulation, 64 sub-samples a frame for motion blur and depth of field; deterministic) | `src/render/` |
| instrument, city and citizens, reveal (child, hall, parent) | `src/instrument/`, `src/city/`, `src/reveal/` |
| soundtrack synthesised from the same physics (`renderAudio()`) | `src/audio/` |
| camera and storyboard | `src/film/` |
| colour grade: golden brass and spruce, crimson felt, violet shadows (`stageLook` in `src/render/post.js`) | `src/render/post.js`, `src/film/camera.js` |
| live page | `src/live/` |
| tables and write-ups | `piano/`, `hook/`, `audio_report/`, `stills/` |

Scale: 1 world unit = 1 mm of piano = 1 citizen metre.

## The law, how each rule is met, and sources

| rule | how |
|---|---|
| a real grand to scale | 274 cm scale after the Steinway D, 236 strings, 197.1 kN total. No source publishes all 88 notes, so it is published points plus monotone interpolation; `piano/scaling.md` says which is which |
| real anatomy | overstrung bass on its own bridge, agraffes, capo bar, pins, duplex segments, ribs |
| real action | let-off 1.8 mm, blow 45 mm, backcheck, repetition, striking point about 1/8 of the string |
| real dampers and pedals | 71 dampers (A0 to G6), none above; sustain lifts all; una corda slides the action 3.8 mm |
| real strings | stiff-string partials f_n = n f0 √(1 + B n²), B 3.57e-5 to 1.84e-2; stretch A0 −5.5 cents, A7 +27.9 cents (C8 +34.4); unisons coupled at the bridge |
| real hammer contact | nonlinear hysteretic felt, per-hammer mass and stiffness |
| one clock | one τ(t) drives picture and sound (`piano/time.md`) |
| the music is the piano | every note synthesised from the struck strings; no samples |

Sources:
- Steinway stringing scales, Model D: https://www.steinwayreference.com/steinway-stringing-scales/
- Steinway Model D specification: https://www.steinway.com/pianos/steinway/grand/model-d
- Music-wire sizes: https://howardpianoindustries.com/roslau-piano-wire-sizes-12-21-1-lb-coils
- Overs, sample scaling charts: https://www.overspianos.com.au/chrts.html
- Chabassier, Chaigne, Joly, JASA 134, 648 (2013): https://perso.ensta.fr/~touze/PDF/Batwoman/chabassier-jasa.pdf
- Conklin, hammers: https://www.speech.kth.se/music/5_lectures/conklin/thehammers.html
- Conklin, striking point: https://www.speech.kth.se/music/5_lectures/conklin/whereshould.html
- Conklin, plate load: https://www.speech.kth.se/music/5_lectures/conklin/thecastiron.html
- Askenfelt and Jansson, action timing: https://www.speech.kth.se/music/5_lectures/askenflt/timing.html
- Askenfelt and Jansson, contact duration: https://www.speech.kth.se/music/5_lectures/askenflt/stricont.html
- Damper count (one informal source): https://art-facts.blogspot.com/2009/07/how-many-dampers-does-piano-have.html
- Soft-pedal shift (forum report): https://forum.pianoworld.com/ubbthreads.php/topics/2001736/johnlewisgrant.html
- Fletcher, JASA 36, 203 (1964); Weinreich, JASA 62, 1474 (1977); Railsback, JASA 9, 274 (1938)
- Hall, JASA 92, 95 (1992); Stulov, JASA 97, 2577 (1995)
- Soundboard: Ege, Boutillon, Rebillat (2013); Giordano (1998); Suzuki (1986). Applause: Peltola et al. (2007)

## Score

Original piece, C major, 3/4, quarter = 96: 88 notes (about 31 s), then the first E5 again as the encore, 89 strikes.
Slow motion: 1000× at the first strike and the loop point, 300× on the held fortissimo chord, real time elsewhere.
Full bar table and pedal times: `piano/score.md`.

## Measurements

All from the finished `grand.mp4`, except where a row says otherwise.

### Video file
H.264 High, yuv420p, BT.709, 1080×1350, 60 fps, 3000 frames, 50.000 s, 168,556,102 bytes (about 27 Mb/s), faststart.
Audio: AAC-LC, 48 kHz, stereo, about 272 kb/s measured (320 asked), 50.000 s.

### Hook (`node tools/hook-check.mjs --video grand.mp4`, every 6th frame)
| | fewest 30° hue bins | lowest mean brightness (V) | failing frames |
|---|---|---|---|
| first 5 s (needs 4 bins, V 0.30) | 4 | 0.440 | 0 of 50 |
| whole film (needs 3 bins, V 0.13 after 5 s) | 3 | 0.231 | 0 of 500 |

The closest pass is a third hue bin holding 3.7% of the frame against the 3% floor, at 40.8 s.
No full-frame white flash. The busiest second is 9.0 to 10.0 s, with 5 brightness swings of 0.1 or more as the camera
passes close over the gold plate bars: 2.5 flashes a second against the limit of 3 (`hook/luma.png`).
Phone size (432×540): `hook/phone_0s.png`, `hook/phone_2s.png`.

The first full render failed the colour rule on 190 of 500 frames, because the low-resolution preview used while
building scored higher than the finished video. The colour grade fixed it and the film was rendered a second time.

### Soundtrack (`tools/audio-report.py`, `tools/audio-align.mjs`)
| measure | value |
|---|---|
| integrated loudness / true peak (from the mp4) | −14.1 LUFS / −1.3 dBTP |
| loudness range | 7.9 LU |
| largest 1 s short-term change outside the chord | +4.1 dB |
| clipped samples, DC | 0, none |
| steady tones above 2 kHz longer than 0.5 s | none |
| octave levels, dB (63 Hz to 16 kHz) | −30 −26 −26 −20 −24 −32 −42 −58 −92 |
| energy above 12 kHz | −81 dB of total (applause only brings broad content up to about 15 kHz) |
| strikes checked against the picture | 87 of 89, largest offset 0 frames; the two 1000×-slow E5 blows are inaudible as onsets |

The top octaves fall faster than pink noise: warm rather than bright, on purpose. Nobody has listened to the sound;
everything above is measured. Plots: `audio_report/spectrogram.png`, `loudness.png`, `octave_bands.png`.

### Loop and determinism
- Last frame against frame 0, mean pixel difference at full size: 6.9 of 255. The steps just before the seam are 10.7
  and 8.7 and the step just after it is 4.6, so the seam is one more step of the same slowing camera move
  (`stills/13_last_frame_beside_frame0.png`).
- Soundtrack join: the sample step across the seam is 0.0023, against a nearby 99th-percentile step of 0.0048. The
  picture and sound end on the encore strike with the same offset after it as frame 0 has after the first strike.
- Determinism: frame 0 rendered twice on the render GPU gave identical pixels.

## Live page controls

- Click the triangle (or Enter, Space) to play the film. T: replay. E: explore.
- Drag to orbit; wheel or pinch to zoom toward the cursor. Zoom onto a commuter on a wire and the camera stays with them.
- Click a key or hammer to play it. Z S X D C V G B H N J M , L . ; / are a chromatic octave and a third from middle C; Left/Right move the octave. Space: sustain. Shift: una corda.
- Dial (bottom bar): drag up or right to slow time to 1000×; double-click for real time; Up/Down arrows.

On the build laptop (NVIDIA GeForce RTX 5070 Laptop GPU, 1080×1350), measured with `tools/live-test.mjs` after the colour
grade (28 of 28 checks passed): ready in 16.2 s; the whole film plays at 40.4 fps or better, 54.0 on average, against a
40 fps floor. A single worst frame forced to finish costs about 31 ms.

## Render commands

```
npm install
node tools/build.mjs --strict          # src -> grand.html
node tools/render.mjs                  # on a machine with an NVIDIA GPU: capture, audio, encode, verify
```

The delivered `grand.mp4` was captured on a Colab G4 (NVIDIA RTX PRO 6000) instead of the build laptop, with the same
`tools/render.mjs` (`--segments` while rendering, then `--assemble`). The script that drove the shared Colab session is
tied to the builder's own setup and is not included. Neither is the 169 MB video, which is over GitHub's file limit.

## Build time and who built it

About 17.5 hours from the first message (Dec 10, 14:29 PT) to the verified film (Dec 11, about 08:10 PT). Much of that
was waiting for a shared Colab GPU. Each full render took about 24 minutes on the NVIDIA RTX PRO 6000 Blackwell; the
last one used about 5 compute units. The page was built and measured on an NVIDIA GeForce RTX 5070 Laptop GPU.
Built by Claude Code (Sonnet 5.5) with Sonnet 5.5 xhigh sub-agents.

## Known misses

- Frame 0: the E5 trichord's bow is honest (about 1 mm, 1 m at city scale) and does not read on screen; the hammer is seen nearly end-on rather than three-quarter.
- At phone size the four riders are only a few pixels tall by 2.0 s.
- The crescendo is seen from above the bass strings, not low beside the bass bridge.
- Several camera stops last 0.7 to 0.9 s, short of 1 s; the soft-pedal view looks down rather than low.
- The overstrung interchange passes quickly and is soft with motion blur.
- The child and parent are simple figures; their faces look doll-like up close.
- Scale values between the published points are interpolated; the damper count rests on an informal source; string amplitudes are 40 to 65% of Chabassier's published simulations.
- The AAC encoder came in at about 272 kb/s, under the 320 kb/s target.
- The film was captured on Colab, not on the build machine.
- Nobody has watched it at full speed or listened to it yet: the checks here are measurements and frame-by-frame stills.
