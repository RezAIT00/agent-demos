# Mogged

One continuous camera move, no cuts, 40.000 s, 1080 x 1350 (4:5), 60 fps, that ends on frame 0 so it loops. Each ship is 100 times bigger than the one before it, and the finest detail on each is the ship before it: astronaut, hero ship (400 m), dreadnought (40 km), world-ship (4,000 km), an armada of world-ships, a galaxy, the cosmic web, the observable universe, and a hand that holds it.

Files (all in `D:\demos\mogged`):

| | |
|---|---|
| `mogged.html` | the live page, one file, three.js 0.180.0 from jsDelivr through an import map is its only external dependency |
| `mogged.mp4` | the film |
| `hook/` | `colour.json`, `colour.png`, `luma.png`, `phone_0s.png`, `phone_2s.png` |
| `audio_report/` | spectrogram, loudness, octave bands, ffmpeg meters |
| `scale/` | `ladder.md`, `physics.md`, `cosmos.md` |
| `stills/` | frames taken from the finished video |
| `src/` | the source: `src/js/*.js` (21 files) and `src/index.html`; `tools/build.mjs` concatenates them into `mogged.html` |
| `tools/` | build, capture, assemble, hook, audio report, live test |

## What was built

Everything is code: no model, texture, sample or image was downloaded.

- **Renderer.** A custom three.js pipeline: a G-buffer with screen-space ambient occlusion, one key light with two shadow cascades (soft edges, plus occlusion that supplies the contact shadows), physically based materials with the environment lighting written in code, depth-aware transparents, bloom with lens flare and streaks, vignette, a little chromatic aberration, AgX tone mapping, film grain. Focus is deep everywhere (the law: real size has to read as real), the only defocus is the alien realm's background universes, drawn as soft out-of-focus discs. Motion blur comes from sub-frame accumulation (12 to 24 sub-frames over a half-frame shutter, plus a radial smear during the fast zooms). The film is rendered at 1620 x 2025 (1.5x) and downscaled to 1080 x 1350 with a Mitchell filter.
- **Ships.** Every ship is generated from rules (ceramic panels in white with orange and teal bands, black tiles, gold foil, radiators, window crews, spin rings) and none repeats another: the hero ship has hundreds of unique parts, the dreadnought's hull is made of the hero's class in hangar cells, shipyards with half-built hulls, welding sparks and trains, the world-ship is built of dreadnoughts in latitude rows. No letters, numbers or symbols appear anywhere.
- **Cosmos.** Galaxies, a Zel'dovich cosmic web and the observable universe sphere are their own layers with their own units and cameras (floating origin); the handovers between layers are covered by zoom smear and bloom.
- **The alien.** A signed-distance-field hand, six fingers each with an extra joint, wrinkles, pores, knuckle creases, bioluminescent filigree veins, subsurface scattering, obsidian nails with thin-film colour; one vast eye with an iris like a landscape; a violet-gold realm with other universes as out-of-focus spheres. Threads of light branch from the other hand's fingertips to the ships in the sphere; at about 35 s a finger moves and a ripple runs down the threads, and every glint turns at once.
- **Music.** Synthesised sample by sample in code, deterministic, no samples and no speech: D major, about 84 bpm, growing with every tier (see below).
- **Live page.** Click the soft play icon: the film plays in real time with sound, in a centred 4:5 frame, with dynamic resolution. When it ends, or when you press E, you can explore.

## The law, and the sources

Details and numbers are in `scale/ladder.md`, `scale/physics.md` and `scale/cosmos.md`. In short:

- 100x ladder: hero 400 m, dreadnought 40 km, world-ship 4,000 km; the camera's distance runs from about 1 m to 3 x 10^27 m.
- Spin gravity: hero ring r = 99.4 m at 3.00 rpm = 1.00 g, which is exactly two revolutions in 40 s; dreadnought rings r = 4,650 m at 0.439 rpm. No banking, no wings, no sound in space, attitude changes made with paired puffs, a thrust phase and a coast phase.
- Radiators glow as blackbodies of 700-1,400 K (dim red to orange); the colours were computed from the CIE 1931 colour matching functions.
- Drive plumes take the emission-line colours of their propellants: hero hydrogen (Balmer lines, pink-magenta), dreadnought argon (violet), world-ship sodium (amber), and each squadron of the armada a different one (xenon blue, lithium red, oxygen lime, and the others).
- One star lights each scene, with inverse-square falloff and one exposure per scene, no haze in vacuum.

Sources (the line tables and colour fit were looked up and computed, nothing was downloaded):

- NIST Atomic Spectra Database strong-line tables: https://physics.nist.gov/PhysRefData/Handbook/Tables/hydrogentable2.htm , argontable2, xenontable2, lithiumtable2, oxygentable2, sodiumtable2
- Wyman, Sloan, Shirley, analytic CIE 1931 colour matching functions: https://research.nvidia.com/publication/2013-07_simple-analytic-approximations-cie-xyz-color-matching-functions
- Observable universe: https://britannica.com/topic/observable-universe
- Voids: https://en.wikipedia.org/wiki/Void_(astronomy) ; https://arxiv.org/pdf/astro-ph/0702257 ; https://arxiv.org/pdf/1302.2369 ; https://arxiv.org/pdf/1804.03064
- Galaxy count (two trillion): https://www.nature.com/news/universe-has-ten-times-more-galaxies-than-researchers-thought-1.20809 and https://www.nottingham.ac.uk/news/pressreleases/2016/october/there-are-at-least-two-trillion-galaxies-in-the-universe-ten-times-more-than-previously-thought.aspx

### Honest exaggerations

- Approach, docking and the dreadnought's flip-and-burn are time-compressed.
- Drive and point-source brightness at cosmic scale is boosted about a thousand times (a 10^20 W drive seen from 1 ly would be magnitude +13.7), the stream of world-ships is much denser than a real fleet would be, the web inside the universe sphere is magnified, and galaxies drawn in the web are drawn larger than they are.
- A soft amber backdrop glow and a contracting home nebula keep the frame from going dark; the ships are rearranged during the dive so each tier appears.
- Reaction-control puffs are drawn brighter than a real cold-gas puff would be.
- The argon and xenon colours are the NIST-line colours with a documented mix (Ar I with a little Ar II; Xe II lines for the blue), see `scale/physics.md`.

## The hook (measurements)

Frame 0 is the thumbnail: the hero ship's hull fills the frame, the drive has just ignited over a ringed planet banded in every colour, an astronaut on EVA hangs in the foreground for scale (`hook/phone_0s.png` is it at 432 x 540). Something happens at once: the drive is already lit at frame 0 and flares to full power by 0.5 s while attitude puffs from the thrusters turn the ship in a slow roll; by 2 s (`hook/phone_2s.png`) the hull is gliding past lit windows, the spinning ring and the radiators, from 4 s the dreadnought's shadow slides over it, and the idea (a ship inside a bigger ship inside a bigger ship) is read by 5 s.

Measured on the finished `mogged.mp4` by `tools/hook.mjs`: every 6th frame (400 frames), HSV hue bins of 30 degrees, a bin counts if at least 3 % of the pixels have S >= 0.35 and V >= 0.25.

| window | frames | fewest hue bins (need) | lowest mean V (need) | where |
|---|---|---|---|---|
| first 5 s | 50 | **5** (4) | **0.439** (0.30) | 3.8 s |
| after 5 s | 350 | **3** (3) | **0.241** (0.12) | fewest bins 11.8 s, darkest 37.7 s |
| whole film | 400 | 3 | 0.241 | |

- Mean V of the whole film is 0.497. `hook/colour.json` holds all 400 samples with the share of every hue bin, `hook/colour.png` draws them (a column per sample, a row per hue, the first-5-seconds line in white), `hook/luma.png` the luminance.
- Flashing: at most 1.3 % of the pixels in any sampled frame are near white (no white flash); the whole frame's luma reverses at most once a second; one 3 % corner cell of the 6 x 5 grid swings 4 times a second between 10.7 s and 11.0 s, which is the fast camera whip out of the hangar across a detailed ceiling, not a light flashing.
- How the colour is held: the lights, planet, nebulae, drive plumes, radiators, hull bands, welding sparks and the alien are all coloured at source. On top of that the tone-mapper applies a grade (warm light on the highlights, cool light in the shade, a vibrance lift that favours the least saturated colours; eased off for the alien) and, in five short windows where a frame would otherwise be a single hue (2.6-5.7 s, 7.9-9.9 s, 11.6-13.1 s, 26.9-30.2 s and 38.0-39.25 s), a false-colour hue drift across the frame. The drift windows are disclosed exaggerations; they were added because the first measurement of the film without them failed the hook rule in 56 of 320 samples. `tools/scan.mjs` is the low-resolution scan used to tune them; the figures above are from the encoded video.

## Sound

All of it is synthesised in code (`src/js/80_audio.js`), deterministic, no samples and no speech. D major, 84 bpm, exactly 14 bars in 40 s, growing with each tier: the hero's low-string eighth-note ostinato and a piano theme; the dreadnought's warm brass pads, a horn countermelody and soft timpani on the bar lines; the world-ship's wordless vowel choir (formants kept below 2.5 kHz); the armada's full orchestra with the theme in strings and horns together; at the twist a sudden hush to one sustained warm chord with a quiet celesta motif; at the finger one deep soft chord; the dive is a rising swell that lands on the opening downbeat. Space is silent: the drives are heard only as soft low swells (nothing above 300 Hz). Every voice is placed with wrap-around so tails run through the loop point, and the reverb (an eight-line feedback delay network with air-absorption damping) is run twice round the loop, so the music joins itself: the join at 40 s to 0 s has no step. Oscillators are band-limited additive voices with steep low-pass shaping (no raw square or saw waves), and nothing is above 4 kHz except a trace.

`window.renderAudio()` renders it offline and returns 48 kHz stereo Float32 arrays and a WAV `ArrayBuffer`; the film's soundtrack is that output encoded as AAC-LC 320 kb/s. Measured on the finished MP4 (`audio_report/`):

| meter | result | target |
|---|---|---|
| integrated loudness (ffmpeg ebur128, BS.1770) | **-14.0 LUFS** | -14 +/- 1 |
| loudness range | 5.1 LU (short-term roughly -17 to -11.6 LUFS) | n/a |
| true peak (ebur128 `peak=true`) | **-1.7 dBTP** | <= -1 |
| sample peak (astats) | -1.67 dBFS, no sample at or above 0.999 | no clipping |
| DC offset (astats) | 0.000001 / -0.000004 | none |
| biggest short-term (3 s) loudness rise / fall in one second | +1.78 dB at 33.2 s / -2.74 dB at 30.2 s | no jump above ~8 dB |
| biggest momentary (400 ms) fall in one second | -8.3 dB at 30.7 s: the designed hush | designed exception |
| octave bands, dBFS (level against the pink slope anchored at 250 Hz-1 kHz) | 63 Hz -29.1 (-6.3), 125 -24.0 (-1.2), 250 -21.8 (+1.0), 500 -22.0 (+0.8), 1 k -24.6 (-1.8), 2 k -32.9 (-10.1), 4 k -47.1 (-24.3), 8 k -69.1 (-46.3), 16 k -83.8 (-61.0) | bass not heavy, top quiet |

The spectrogram (`audio_report/spectrogram.png`, inspected) shows the energy in harmonic lines below about 1.5 kHz with the drive swells at the bottom, fading to a trace above 4 kHz (the faintest horizontal lines at 4-6 kHz are below -60 dBFS), no steady tone above 2 kHz, no band of hiss, and the loudness plot (`short_term_loudness.png`: momentary in blue, short-term in cream, -14 LUFS in white, tier boundaries in orange) rises gently through the armada, dips for the hush and the finger, and swells back for the dive. The dark band around 330-400 Hz in the spectrogram is a display artefact of the log-frequency image; the octave-band measure is smooth there.

## Live page controls

- Click the play icon: the film plays in real time, with sound.
- When the film ends (or when you press **E**) you are in explore mode, flying the dive path of the film in reverse and forwards:
  - **drag**: orbit the ship (or the hand) in view;
  - **wheel**: zoom continuously through every scale, from the alien's palm out to the universe, and in to the astronaut's visor;
  - **click a ship**: fly alongside it;
  - **F**: the alien's finger moves and every ship turns at once;
  - **T**: replay from the start; **Space**: pause; **E**: back to the film.
- Four small icon buttons (pause, replay, explore, finger) fade in at the bottom while playing.
- Dynamic resolution keeps the frame rate up: the render size steps between 1080 x 1350 and 432 x 540 inside the fixed frame. Measured on the RTX 3090 with eight other builds using it: ready in 17.8-22.1 s on page load (the machine was shared with other builds; the loading ring is the only thing on screen), 55-57 frames a second at the full 1080 x 1350 whenever the GPU was free, and 35-50 a second while the render size stepped down to 0.4 x (432 x 540) through the busiest seconds (the world-ship and the cosmic leg) when other builds were using the GPU. The film clock follows the audio clock, so the picture never falls behind the music (audio and film time agreed to 0.1 s through the whole test). GPU in all tests: `ANGLE (NVIDIA, NVIDIA GeForce RTX 3090 (0x00002204) Direct3D11 vs_5_0 ps_5_0, D3D11)`. Tested in Edge only.

## Exact render commands

```
cd D:\demos\mogged
npm install                                  # playwright-core and three (three is only used locally by the capture; the page loads it from jsDelivr)
node tools/build.mjs                         # src/js/*.js + src/index.html -> mogged.html
node D:/demos/_gpu/turn.mjs --name mogged -- node tools/capture.mjs --audio          # audio/music.wav from window.renderAudio()
node D:/demos/_gpu/turn.mjs --name mogged -- node tools/capture.mjs --budget 560      # repeat until video/state.json lists 20 segments
node tools/assemble.mjs                      # concat the segments (stream copy), mux AAC-LC 320k, ffprobe
node tools/hook.mjs                          # hook/colour.json, colour.png, luma.png, phone_0s.png, phone_2s.png
node tools/audio_report.mjs                  # audio_report/*
ffmpeg -v error -i mogged.mp4 -f null -      # decode check
```

`capture.mjs` opens `mogged.html?render=1&w=1080&ss=1.5` in Edge (playwright-core, `--use-angle=d3d11`), waits for `window.ready`, calls `await window.renderAt(frame / 60)` for frames 0 to 2399 (120-frame segments, resumable through `video/state.json`), reads the pixels and pipes raw RGBA into ffmpeg (`libx264 -preset medium -crf 16 -profile:v high -pix_fmt yuv420p`, BT.709 tags, GOP 60, 8 threads). `window.renderAudio()` renders the music offline and returns a WAV `ArrayBuffer` and Float32 arrays (48 kHz stereo).

GPU: the GPU in the capture is named by `WEBGL_debug_renderer_info`: `ANGLE (NVIDIA, NVIDIA GeForce RTX 3090 (0x00002204) Direct3D11 vs_5_0 ps_5_0, D3D11)`. It is recorded in `video/state.json`.

## Verification

- `ffprobe` on `mogged.mp4`: H.264 High, yuv420p, BT.709 (colour primaries, transfer and matrix all tagged), 1080 x 1350, 60 fps, 2400 frames (counted), 40.000 s, 178,994,607 bytes (35.8 Mbit/s, CRF 16), faststart; AAC-LC, 48 kHz, stereo, 40.000 s. `ffmpeg -v error -i mogged.mp4 -f null -` decodes with no errors.
- Real GPU: the capture ran on the RTX 3090 (`WEBGL_debug_renderer_info` in `video/state.json`), the pages render at 1620 x 2025 and are downscaled to 1080 x 1350.
- Same t, same image: `window.renderAt(t)` was called for 0, 3.3, 8.8, 12.3, 25.2, 29.5, 33, 38.6 and 39.9 s, then again in reverse order. Seven of the nine are bit-identical; at 38.6 s (and 39.0 s in a second test) 27 (19) of 364,500 pixels differ by one 8-bit level, from the order in which the GPU sums the additive point layers, and the other renders at 3.3-33 s are identical. `tools/det.mjs` and `tools/det2.mjs`.
- The loop (`tools/loopdiff.mjs`, 540 x 675 decode of the encoded film): the mean absolute pixel difference between frame 2399 and frame 0 is **7.5 of 255** (2.9 %); between neighbouring frames it is 5.7 (frames 0 and 1) and 12.5 (frames 2398 and 2399, the last braking), so the join is no bigger than ordinary motion between two frames. `stills/14_last_frame_beside_frame_0.png` shows them side by side. The sound joins itself (see Sound).
- Reviewed: every second of the encoded film was looked at in contact sheets (and the dive, hangar exit and berth at 6-frame steps); there is no text anywhere.

## Build time

Start 2026-12-08 20:20:59 (-0600). The film, page and documents were finished at 2026-12-09 02:20, so the total build time was **about 6 hours** (5 h 58 min), of which roughly 2 h were spent waiting in the shared render queue.

## Compromises

- The look is more stylised than photographic: the grade is strong (cool shade, warm highlights, vibrance), the ringed planet is candy-coloured, and the cosmic and dive frames use false colour. That is what the colour rule of the hook cost.
- The berth (16.4-18.4 s): shadows on the vast hull floor have stair-stepped edges (a 4096 shadow map covering a 80 km span), and it is the weakest second of the film. The shadows are soft and the camera moves fast there, but they are not clean.
- Focus is deep everywhere (the law: real size reads real); there is no depth-of-field lens, only the defocused background universes in the alien's realm.
- The hue drift windows, the cosmic brightness boosts and the backdrop glow are disclosed exaggerations (see `scale/cosmos.md`).
- Live page: ready took 17.8-22.1 s under load (above 20 s on busy runs); under heavy sharing of the GPU the render size drops to 0.4 x for the cosmic leg; only Edge on an RTX 3090 was tested. A viewer needs jsDelivr reachable for three.js.
- The audio report's loudness plot has no text (no axis labels), only grid lines, one line for the -14 LUFS target and orange tier boundaries.
- The audio analysis and the hook scan ran un-queued as decode-only, single-threaded jobs; every GPU, browser and encode job went through the queue.
- Dreadnought flip, docking and the approach to the world-ship are time-compressed; the ships are rearranged in the dive.
