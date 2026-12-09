# The Clockmaker: build notes

One continuous camera move, 40.000 s, 1080 x 1350, 60 fps, no text anywhere.
A Swiss-lever watch escapement in macro, one unbroken gear train up into a glass-walled clock tower, down over a clockwork city,
out to a clockwork planet, on to a gemstone orrery, and then the twist: the orrery is the balance wheel of the watch we started in,
rocking at 4 Hz. The last frame is the frame before frame 0, so the video loops.

## Files

| file | what it is |
|---|---|
| `the-clockmaker.html` | the whole piece, one self-contained page (296 KB). Only external dependency: three.js 0.180.0 pinned through an import map |
| `the-clockmaker.mp4` | the film, rendered **from that same page** (`?render=1`) on the real GPU |
| `horology/train.md` | every gear mesh with tooth counts, the exact product from the 4 Hz balance to one Earth year, all nine orbital periods with errors |
| `horology/watch.md` | the watch: what is drawn, the real part it stands for, the numbers and their sources |
| `horology/time.md` | the time factor of the world, second by second, and why |
| `hook/` | `colour.json`, `colour.png` (hue bins and brightness over the film), `phone_0s.png`, `phone_2s.png` (432 x 540), `luma.png` and `luma.json` (flash check), `loop.json` |
| `audio_report/` | spectrogram, loudness, octave bands, `checks.json`, ebur128 and astats text, all measured on the soundtrack **as decoded from the final MP4** |
| `stills/` | 14 PNGs taken from the finished video (the last one is frame 2399 beside frame 0) |
| `src/`, `tools/` | the source (bundled by `tools/build.mjs`) and every tool used to render and check |

## What was built

* **One nested world at true scale** (the Droste loop): watch B > balance wheel > Earth arm > planet > city frame > tower > watch A.
  Every wheel is a pure function of world time `tau` and the period given in `src/train.js`, so the whole train stays locked in ratio at any speed.
* **Renderer** written for this piece on top of three.js: sub-frame accumulation (lens, shutter and pixel jitter, 64 to 96 samples per frame),
  shadow map, G-buffer, SSAO with bounce, bloom, AgX tone map, vibrance and cool-shadow grade, vignette, chromatic aberration, Mitchell downscale from 1.5x supersampling, film grain.
  Four lighting domains (watch A, tower and city under a sky, planet in space, watch B and orrery) with analytic environments.
* **Hand-written shaders** for rhodium and gold with Fresnel colour (measured F0), heat-blued steel by thin-film interference, guilloche and perlage, faceted jewels (ruby, emerald, amethyst), gemstone spheres traced through (hematite, pearl, lapis, moonstone, carnelian, agate, smoky quartz, aquamarine, sapphire, citrine, malachite), engine-turned enamel, aventurine, verdigris copper, sandstone.
* **The tower** has a 4 m pendulum (L = g T^2 / 4 pi^2 for a 4 s period gives 3.974 m) and a gravity escapement, a belfry with bells and pigeons, teal enamel skeleton dials.
* **The city** is concentric rings turning in opposite directions with bridges and locks, a 99 m master pendulum arch, trams, and a planet-sized dial of jewelled wheels and enamel moats under it.
* **The sound** is synthesised in the page (`renderAudio()`, also deterministic): C major at 120 beats a minute, so the escapement's eight ticks a second are semiquavers; twenty two-second bars (C, Am, F, G, then a lifted close on Dm7/F and G7) played by band-limited wavetable flute, horn and string voices over a bass, with the tick under them. It is rendered as a circle: every note, reverb tail and filter state that runs past the end folds back onto the start.

## The law

* Balance wheel: **4 Hz = 28,800 vibrations per hour** (a Swiss lever movement: [Firgelli](https://www.firgelliauto.com/en-nl/blogs/mechanisms/lever-escapement), [Horopedia](https://horopedia.org/distribution-organ/)). Escape wheel 20 teeth, 5 s per turn, 8 beats per second.
* Exact gear ratios, balance to Earth: escape 5 s, fourth 60 s, third 450 s, centre 3600 s, barrel 27000 s, staircase links, tower centre 3600 s, tower great arbor 10800 s, city master 21600 s, planet day wheel 86400 s, then year steps 13:60, 9:74, 8:77.
  **Total ratio from the 4 Hz balance to one Earth year = 1641024000/13 = 126,232,615.38 balance vibrations per orbit.** Earth period = 410256000/13 s = 365.2564102564 days (sidereal year 365.256355 d, error +1.50e-07).
* Orrery periods come from the Earth arbor through two- and three-step trains found by exhaustive search (`tools/find_ratios.mjs`), compared with [JPL planetary physical parameters](https://ssd.jpl.nasa.gov/planets/phys_par.html):

| body | model period (d) | real (d) | error |
|---|---:|---:|---:|
| mercury | 87.9692261736 | 87.969257175 | -3.52e-7 |
| venus | 224.700761504 | 224.700799215 | -1.68e-7 |
| earth | 365.256410256 | 365.25635535 | +1.50e-7 |
| mars | 686.979619994 | 686.9795859 | +4.96e-8 |
| jupiter | 4332.82051282 | 4332.82012875 | +8.86e-8 |
| saturn | 10755.707196 | 10755.6986445 | +7.95e-7 |
| uranus | 30687.1577909 | 30687.1530015 | +1.56e-7 |
| neptune | 60190.0419132 | 60190.02963 | +2.04e-7 |
| moon | 27.3216374269 | 27.321661 | -8.63e-7 |

  **Largest planetary error: Saturn, +7.95e-7 (0.8 parts per million); largest of all nine bodies: the Moon, -8.63e-7.**
* Time factor `k` (world seconds per film second): 1 (real time) for the first 11 s, eased up to 3456 so that one planetary day is 25 s, up to 1.05e7 for the orrery (Earth orbit in 3.0 s, Saturn 88.5 s), then eased back to exactly 1 so the balance rocks at its true 4 Hz for the last 5.8 s. The table for every second of the film is in `horology/time.md`.

## Hook and colour (measured on the final MP4, every 6th frame, 400 frames, HSV, hue bins of 30 degrees holding at least 3% of the pixels with S >= 0.35 and V >= 0.25)

| | fewest hue bins | lowest mean brightness (HSV V) | requirement |
|---|---|---|---|
| first 5 s | **5** | **0.50** | >= 4 bins, mean V >= 0.30 |
| after 5 s | **3** (at 25.5 s) | **0.306** (at 25.5 s) | >= 3 bins, mean V >= 0.13 |
| whole film | 3 (25.5 s) | 0.306 (25.5 s) | |

The deciding bin in every thin frame holds at least 4.4% of the pixels. Hue diversity is designed in (teal-lacquered bridges, emerald and amethyst jewels beside rubies, lapis and amethyst and peacock enamel moats, jewel-coloured city roofs, teal dials, a rose, teal and violet nebula) and graded in (vibrance curve `s' = 1-(1-s)^g`, g = 2, slightly higher between 2 and 3 s; cool, blue-violet shadows for dull dark pixels).
`hook/luma.json`: no frame-to-frame brightness change above 0.0092, no opposing flash pair in any second, no full-frame white flash, at most 2.1% of pixels near white in any frame.
Phone-size frames at 0 s and 2 s are `hook/phone_0s.png` and `hook/phone_2s.png`.

## Sound (`audio_report/`, measured on the audio decoded from the final MP4)

Integrated loudness **-14.0 LUFS**, true peak **-1.8 dBTP**, loudness range 2.9 LU, no sample at full scale, stereo correlation 0.91 (mono sum -0.2 dB), no energy above 12 kHz to speak of (0.0004%), no sustained tone above 2 kHz longer than 0.22 s.
The loop seam: the soundtrack's reverb tail wraps around into its start, and the step across the seam is 0.0042 against 0.062 for the 99.9th percentile of ordinary steps.
Audio is AAC-LC, 48 kHz, stereo, **320.2 kb/s measured** (ffprobe stream bit_rate 320173).

## Live page controls

* A single play icon (no words). Click it to watch the film in real time with its sound. When it ends the page stays in explore mode.
* Click or tap on the picture to pause and resume (a pause or play icon pulses); **Space** does the same, and starts the film from the idle screen.
* **T** replays from the start. **E** switches to explore mode at the current time (or returns to the film from the nearest station).
* In explore mode: **drag** to orbit, **wheel** to zoom in and out through every scale, **click a wheel** to follow it (the pulse runs down the train, wheel by wheel, to what it drives; scroll out to let go; **Esc** also lets go), **Up and Down arrows** change the speed of time (14 steps from 1/16x to 4,194,304x, shown as a row of dots).
* Adaptive resolution keeps it at 55 to 59 fps on the RTX 3090 (40 fps floor), and the sound follows the film clock.
* `?render=1` exposes `window.ready`, `window.renderAt(t, {samples})`, `window.readFrame()`, `window.renderAudio()` and `window.gpuInfo()`.

## Exact render commands

All GPU and heavy CPU work goes through the shared queue. From `tools/`:

```
node build.mjs                                  # bundle src/ into ../the-clockmaker.html
sh capture_all.sh                               # renders 15 chunks of 160 frames (1080 x 1350, 1.5x supersampling) through the queue,
                                                # piping raw RGBA into ffmpeg: libx264 High, CRF 15, slow, yuv420p, BT.709 tags;
                                                # also saves renderAudio() as work/capture/audio.wav (32 bit float)
node D:/demos/_gpu/turn.mjs --name the-clockmaker -- node assemble.mjs
                                                # concat copy of the chunks, AAC-LC 320k, mux, +faststart, ffprobe and a full decode check
python tools/analyze.py the-clockmaker.mp4      # hook/colour.*, hook/luma.*, hook/phone_*.png, hook/loop.json
python tools/audio_report.py the-clockmaker.mp4 # audio_report/
node D:/demos/_gpu/turn.mjs --name the-clockmaker -- node livetest.mjs   # load time, fps, explore and follow checks
```

Capture is playwright-core driving the machine's Microsoft Edge (own `--user-data-dir`, random local port) on the real GPU: **ANGLE (NVIDIA, NVIDIA GeForce RTX 3090 (0x00002204) Direct3D11 vs_5_0 ps_5_0, D3D11)**. Never screen recording.
Final file (`ffprobe`): H.264 High, yuv420p, 1080 x 1350, 60/60 fps, **2400 frames, 40.000 s**, bt709 tagged, 24.8 Mb/s, +faststart; AAC LC 48000 Hz stereo 320173 b/s; 125.9 MB; `ffmpeg -v error -i the-clockmaker.mp4 -f null -` decodes with no errors.

## Measurements and honest limits

* **Ready time** of the live page: 17.3 s measured with eight other build agents sharing the GPU (about 15 s on a fresh browser profile, about 4 s once the shader cache is warm). Inside the 20 s limit, but not by much when the machine is busy.
* **Determinism**: `renderAt(t)` has no clock, random number or history in it, and back-to-back renders of the same time are bit-identical. After the machine has been idle for a couple of seconds, a handful of probe frames differ from the capture in a few isolated pixels (at most 52 of 1,458,000, up to 19/255, usually 1 level): GPU float rounding, invisible. Of 9 probe frames 6 were bit-identical in the last run.
* **Loop**: mean absolute pixel difference between the last and first frame is 3.8/255 (99th percentile 43), against 11.1/255 for an ordinary adjacent pair at the start and 11.0 at the end, so the loop join is smoother than the film's own frame-to-frame motion. The twist hides the join: the orrery has become the balance wheel and rocks at 4 Hz.
* **AAC bitrate**: ffmpeg's native AAC encoder settles at about 277 kb/s on this very clean synthesis whatever `-b:a` says. Mixing a **-70 dBFS white noise floor** under the encode, with the fast coder, makes the file really deliver 320 kb/s. The noise is inaudible and does not change loudness or peak figures; the clean synthesis is also saved as `work/capture/audio.wav`.
* **Artistic liberties**: the watch plate and bridges are teal-plated and some bearing jewels are emerald and amethyst instead of rhodium and ruby (`horology/watch.md` says so); the balance rocks at 4 Hz with an amplitude of about 280 degrees in the final seconds, as a real one would.
* Frame 2399 is one frame before frame 0 by construction; the two differ by exactly one frame of motion.

## Total build time

Started 2026-12-08 20:34:36, finished 2026-12-09 02:56: **6 h 21 min** of wall clock, of which about half was waiting in the shared GPU queue (two full renders of the 40 s film, one partial re-render of the first 5.3 s, about 40 test and scan runs).
