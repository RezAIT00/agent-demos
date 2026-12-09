# Kaleidoscope

A child's kaleidoscope at a fair whose gem pieces are tiny living places. 40 s film
(`kaleidoscope.mp4`, 1080x1350, 60 fps) rendered frame by frame by `kaleidoscope.html`, which also runs
live in the browser. No text on screen anywhere; no downloaded assets; the only external code is
three.js 0.180.0 (import map, jsDelivr).

## What is built

| part | how |
|---|---|
| mirrors | per-pixel ray folding through two first-surface mirrors at 30 degrees, 0.9 per bounce (`mirrors/mirrors.md`) |
| object chamber | 25 pieces ray traced per pixel: faceted shards, glass beads, 8 "place" gems with real refraction, frosted daylight window |
| tumbling | seeded rigid-body simulation in 85 % glycerol, recorded and replayed, so every frame is deterministic |
| places | eight separate 3D miniature worlds rendered into their gems every frame, with parallax: tulip field, coral reef, lava flow, neon street, waterfall gorge, blossom hill, hot lake, desert |
| tulip flight | the tulip world at full scale: tulip rows, canal, windmill, cyclists, and a sky that is the field reflected by the mirrors |
| fair | carousel with painted horses and bulbs, tents, balloons, candy-floss stall, bunting, Ferris wheel, walkers; the child, hands and brass-and-walnut kaleidoscope are signed-distance meshes |
| camera | one continuous move, no cuts; the last frame flies into the eyepiece and meets frame 0 |
| lens | accumulated sub-frame motion blur, depth-of-field, bokeh bulbs, bloom, vignette, slight chromatic aberration, ACES-style tone map, grain |
| sound | synthesised in the page (`window.renderAudio()`): an original waltz in G, 132 bpm (music box, harp, celesta, strings, accordion, carousel organ; canon and mirror inversion) plus each place's own sound |

Source is in `src/`; `node build.mjs` joins it into the single HTML file.

## The law, and where the numbers come from

- **Two mirrors at angle W show 360/W copies of the wedge** (the original and 360/W - 1 images): 30 degrees
  gives 12. David Brewster patented the arrangement in 1817 (patent no. 4136):
  https://en.wikipedia.org/wiki/Kaleidoscope
- **First-surface mirror reflectance.** Protected aluminium averages more than 85 % over 400 to 700 nm and
  enhanced aluminium is higher; 0.90 per bounce is used.
  https://www.edmundoptics.com/knowledge-center/application-notes/optics/metallic-mirror-coatings/
- **Oil-cell fluid.** 85 wt% glycerol in water at 20 C: 1.222 g/cm3, about 0.109 Pa.s (Segur and Oberstar,
  Ind. Eng. Chem. 43, 1951; calculator after Volk and Kähler):
  https://www.met.reading.ac.uk/~sws04cdw/viscosity_calc.html

Geometry, folding, the symmetry proof and the simulation parameters are written up in `mirrors/mirrors.md`.

## Measurements (final film)

### Video (`ffprobe`)

| | |
|---|---|
| picture | H.264 High, level 4.2, 1080x1350, 60 fps, yuv420p, BT.709, limited range, CRF 15, `moov` first |
| length | 2400 frames, 40.000 s |
| sound | AAC-LC, 48 kHz, stereo, 320 kb/s average |
| file | 161,003,003 bytes; decodes with no errors |

### Hook (`hook/`, every 6th frame)

Hue bins are 30 degrees wide and count when they hold at least 3 % of all pixels with S >= 0.35 and V >= 0.25.

| window | fewest hue bins | needed | lowest mean V | needed |
|---|---|---|---|---|
| 0 to 5 s | 5 (at 2.2 s) | 5 | 0.560 | 0.32 |
| after 5 s | 3 (at 7.3 s) | 3 | 0.566 | 0.28 |

Mean luminance stays between 0.34 and 0.63, the largest step between two frames is
0.021, and there are no flashes (`colour.png`, `luma.png`). `phone_0s.png` and `phone_2s.png`
show the first seconds at phone size.

### Sound (`audio_report/`)

| | |
|---|---|
| integrated loudness | -14.0 LUFS |
| true peak | -1.5 dBTP |
| largest short-term rise within 1 s | 2.3 LU (at 27.8 s) |
| stereo correlation / mono sum | 0.93 / -0.2 dB |
| DC offset | below 1e-6 |
| octave bands against pink (63 Hz to 16 kHz), dB | -10.2, -0.6, 0.7, 1.8, 2.4, -4.9, -10.4, -17.6, -36.9 |

The balance is warm: level from 125 Hz to 1 kHz, falling away above 2 kHz, so there is no harsh band and no
hiss bed. Spectrogram, short-term loudness plot, `ebur128` and `astats` output are in the folder.

### Mirrors

Left/right and top/bottom mirror images of the 30 degree view agree within 2/255 on more than 99.99 % of
pixels once the 0.9 per bounce darkening is divided out (mean difference under 0.004 of one 8-bit level).
Details in `mirrors/mirrors.md`.

### Determinism

The same `t` was rendered twice, out of order and after a page reload, at eight times through the film.
Four came out bit-identical every time; the others differed in at most 125 of the 5.8 million byte values,
each by 1/255 (GPU rounding). The soundtrack is identical sample for sample.

### Live page

Measured by `tools/livetest.mjs` in headless Edge on an RTX 3090 (ANGLE, Direct3D 11), 1080x1350 viewport.

| | |
|---|---|
| ready (cold: new browser profile, shaders not cached) | 15.2 s; other runs 15.8 to 18.5 s, and 23 s once on a heavily loaded machine before the play button stopped waiting for the sound |
| one film frame drawn at 1080x1350, 18 points through the film | 3.5 to 16.3 ms (at least 61 fps); 20.5 ms worst in the run before |
| one explore frame at 1080x1350 | 6.1 ms |
| free running with adaptive resolution | 252 fps at the top level |
| video memory added | about 2.1 GB |
| page errors | none |
| controls exercised | play, hand-over to explore, drag, `M`, wheel, click-dive and back, `T`, Space, `E` |

## Controls (live page)

| input | does |
|---|---|
| click the play icon (or Space / Enter) | plays the film in real time with sound, in a centred 4:5 frame |
| `E` | explore mode from the current moment (also starts by itself when the film ends) |
| drag | turns the tube; the pieces tumble |
| mouse wheel | looks further into the object chamber |
| click a place piece | dives into it; drag looks around, wheel zooms; click again or `Esc` comes back |
| `M` | cycles mirrors: two at 30, 45, 60 degrees, then three as an equilateral triangle |
| `T` | replays the film |
| Space | pauses / resumes |

Three icon buttons (replay, pause, mirrors) appear when the mouse moves.

## Render commands

Every GPU job went through the shared queue.

```
npm install
node build.mjs
node D:/demos/_gpu/turn.mjs --name kaleidoscope -- node tools/capture.mjs --budget 540 --seg 120   # repeat until 20/20 segments
node D:/demos/_gpu/turn.mjs --name kaleidoscope -- node tools/capture.mjs --join                    # concat + AAC mux
python tools/hook.py kaleidoscope.mp4 hook
python tools/audio_report.py kaleidoscope.mp4 audio_report
python tools/stills.py kaleidoscope.mp4 stills
node D:/demos/_gpu/turn.mjs --name kaleidoscope -- node tools/suite.mjs symmetry determinism livetest
```

Capture: frame `n` is rendered at `t = n/60` at 1620x2025 (1.5x), filtered down to 1080x1350 on the GPU,
read back and piped to ffmpeg (`libx264 -preset slow -crf 15`, High profile, yuv420p, BT.709, `+faststart`).
When segment 0 is missing, the first capture turn also writes the soundtrack from the page's own
`window.renderAudio()`; `--join` encodes it to AAC at 320 kb/s.

## Compromises, stated plainly

- The places are eight separate miniature worlds rendered into their gems every frame (with parallax),
  not geometry physically sitting inside a 3.7 mm stone.
- On the way into the object chamber the mirrors' far ends slide back behind the camera (see
  `mirrors/mirrors.md`); a real camera could not leave the wedge.
- Going through the tulip gem into the full-size field, and out of the chamber window into the fair, each
  uses a short matched cross-dissolve (about half a second) between two renderers with the same view.
- The mirrored sky over the tulip field samples a top view of the field folded by the same mirror rule,
  so it is flat reflection of a map, without parallax in the reflected tulips.
- The child is seen from behind and beside; the face is not modelled, and the camera takes the child's
  place at the eyepiece for the last second. Fairgoers are simple figures kept small and soft.
- Collisions use compound spheres, so faceted shards can sink into each other very slightly.
- The tumbling depends on the browser's maths library: Chromium (the target) and Node round differently, so
  the camera was tuned against Chromium's. Other engines would still be deterministic but would pile the
  pieces differently.
- To keep every second above the colour floor, the frosted window carries soft bands of turquoise, violet,
  emerald and rose, the first two seconds (and the loop back into them) are graded a little richer, and the
  eyepiece has a turquoise enamel inlay.
- Where a transition shows a layer smaller than the frame (into the eyepiece, out of the sky), its edge
  continues by mirroring.
- Neon signs are pictures only (heart, star, fish, flower, ice cream, cherries, sun, target, cat), and only on
  boards that face down the street: signs flat on the side walls squashed into letter-like squiggles when seen
  edge-on, so there are none.
- Explore mode on the live page uses one sample per frame with MSAA, refreshes the eight place windows two
  at a time and lowers resolution when needed.

## Build time

About 8 hours of wall clock (2026-12-07 16:49 to 2026-12-08 00:50), much of it waiting for turns in the GPU
queue shared with the other builds.

## Folders

| path | contents |
|---|---|
| `src/`, `build.mjs` | the page's source and the one-line build |
| `tools/` | capture, checks, measurements, camera search |
| `mirrors/` | geometry notes, symmetry images and numbers |
| `stills/` | frames taken from the finished film |
| `hook/` | colour and brightness measurements, phone-size frames |
| `audio_report/` | spectrogram, loudness, statistics, octave bands |

