# The Pilot: build notes

A 40-second, 4:5, 60 fps looping film and a real-time page. Five mechs, 10 m, 200 m, 4 km, 80 km and
1 600 km tall, each 20× taller than the last and each piloted by the one before, one unbroken camera
move from the pilot's eye out to a giant standing on a planet, and back in through the giant's
head to the first pilot's cradle, where the last frame meets frame 0.

* `the-pilot.html`: the single-file page (three.js r0.180 pinned through an import map is its only
  external dependency). `?render=1` gives the deterministic capture build.
* `the-pilot.mp4`: the film. 1080×1350, 60 fps, 2 400 frames, 40.000 s, AAC audio.
* `scale/ladder.md`, `scale/motion.md`, `scale/sky.md`: the scale tables, the motion law and the sky.
* `hook/`, `audio_report/`, `stills/`: the proofs, as the brief asks.

No text appears anywhere on screen in the film or the page (the play button is a soft icon; the
controls are icons).

## What was built

Everything is procedural and made in this folder: no assets were downloaded, no textures, no models,
no audio samples. `src/*.js` is concatenated by `build.mjs` into one module in `the-pilot.html`.

| module | job |
|---|---|
| `10_math`, `20_geom` | math helpers, a batched geometry builder (boxes, bevelled cylinders, tubes, rings, bolts, panels) |
| `30_materials` | one physically based uber-shader: painted metal with clear coat, brushed steel, aluminium, gold foil, copper, chrome, rubber, pearl (thin-film), emissive lamps, frosted glass; procedural micro-detail (panel seams, rivets, scratches, orange peel) |
| `40_mech` | the five mechs, each with its own livery and stockiness (`st = 1, 1.09, 1.2, 1.32, 1.5`), 15 000+ parts at tier 4 |
| `50_capsules` | the four cockpits (each the head of the next mech): frame, glass, dichroic canopy, seat, controls, halls |
| `55_worlds`, `60_world` | the nested worlds and the floating-origin handover between tiers; the "pod" that closes the loop |
| `65_planet` | the 6 371 km planet: procedural continents, cloud shell, spectral Rayleigh + Mie + ozone atmosphere, aurora, city lights, the giant's shadow |
| `67_fx`, `68_volume` | sparks, steam, dust shafts, the cockpit clouds, rain and lightning (volume pass) |
| `70_camera` | the one continuous camera, a log-distance spline with a zoom spine and periodic yaw, pitch, focal, aperture, shift and exposure |
| `75_render` | the renderer: per-frame accumulation of jittered samples (shutter, sub-pixel, lens aperture, sun disc), reversed depth, tone map |
| `80_audio` | the soundtrack (below), offline-rendered |
| `88_live`, `90_main` | live player and explore mode, the `?render=1` hooks |

**The impossible loop.** The 1 600 km giant's cockpit holds the little 10 m mech: the dive at
30–37.5 s finds the very first pilot seated in the giant's head. It is shown, never explained.

**Time scaling.** Each tier moves √20 = 4.47× slower than the one below (Froude similarity), so
a gesture takes 4.47⁴ ≈ 400× longer at the top than at the bottom: details in `scale/motion.md`.

## The law, and where it comes from

* **Scale and square–cube** (`scale/ladder.md`): [Galileo's argument](https://scientificamerican.com/article/388-years-ago-galileo-worked-out-why-human-giants-cant-exist-and-explained-a-law-of-nature), [arXiv physics/0110031](https://arxiv.org/pdf/physics/0110031). **No real material could build the big mechs**: steel stands as a column no taller than σ/(ρg) ≈ 5 km at 1 g, so the 4 km mech has no safety margin and the 80 km and 1 600 km mechs are 16× and 300× beyond it; bodies of rock bigger than ~400 km cannot keep a humanoid shape under their own gravity. The mechs get stockier with size, which is only a partial compensation for the square–cube law.
* **Motion** (`scale/motion.md`): dynamic similarity by Froude number (v²/gL constant), so time scales as √L ([Froude number](https://en.wikipedia.org/wiki/Froude_number), [Exeter dimensional analysis notes](https://projects.exeter.ac.uk/fluidflow/Courses/FluidDynamics3211-2/DimensionalAnalysis/dimensionalLecturese5.html), [Nature Comms 2024](https://www.nature.com/articles/s41467-024-46269-w)).
* **Sky** (`scale/sky.md`): [US Standard Atmosphere 1976](https://en.wikipedia.org/wiki/U.S._Standard_Atmosphere), [Kármán line](https://en.wikipedia.org/wiki/K%C3%A1rm%C3%A1n_line), [WMO cloud levels](https://cloudatlas.wmo.int/en/some-useful-concepts-levels.html), [USGS cloud tops](https://water.usgs.gov/edu/gallery/clouds-satellite.html), [lifting condensation level](https://en.wikipedia.org/wiki/Lifting_condensation_level), [NOAA aurora](https://update-swpc.woc.noaa.gov/content/aurora-tutorial), [Hillaire 2020](https://diglib.eg.org/handle/10.1111/cgf14050), [NASA Earth fact sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html).

## The hook, measured

`python tools/post.py hook` decodes every 6th frame of the finished `the-pilot.mp4` (400 frames, 0.1 s apart), converts to HSV
and counts the 30° hue bins that hold at least 3% of the pixels with S ≥ 0.35 and V ≥ 0.25. Files: `hook/colour.json`
(every frame), `hook/colour.png`, `hook/luma.png`, `hook/phone_0s.png` and `hook/phone_2s.png` (432×540, looked at).

| window | frames tested | fewest hue bins | lowest mean V | rule |
|---|---|---|---|---|
| first 5 s | 50 | **6** (max 8) | **0.457** (mean 0.502) | ≥ 4 bins, mean V ≥ 0.28 |
| after 5 s | 350 | **3** (max 8) | **0.340** (mean 0.479) | ≥ 3 bins, mean V ≥ 0.12 |
| overall | 400 | **3** | **0.340** | |

Zero frames fail either rule. Frame 0 has 7 bins (red/orange 19%, cyan 17%, azure 7%, then blue, violet, magenta and rose at 3.5–5.6% each) and mean V 0.51.
**Honest margin:** 42 of the 350 later frames sit at exactly 3 bins, the limit: 13.5 and 13.6 s, 27.0–27.4 s (the top view of
the giant's head) and 28.4–32.4 s (the giant on its planet: ocean blue, violet livery and orange or green continents). The
darkest frame is t = 27.0 s (mean V 0.340). The hook is held by the livery, a
slow saturation boost around the hook and the planet shots (`uSat` in `75_render.js`), and the exposure keys.

Other checks, from `hook/motion.json` and `hook/loop.json` (all 2 400 frames decoded):

* **Photosensitivity**: luma stays in 0.25 to 0.50; the largest frame-to-frame luma step is 5.2%; at most one swing of ≥ 10%
  in any 1 s window; there is no full-frame flash and nothing large flashes more than 3 times per second (the lightning in the
  1 600 km cockpit is a small bolt, not a flash).
* **Pops**: no frame difference exceeds 1.6 × its local median; the two largest (37.37 s and 33.27 s) are the camera passing
  a strut in the dive.
* **Loop**: the mean pixel difference of the last frame against frame 0 is **2.61%** (6.65 / 255 at full resolution), against
  2.0% between the last two frames of the film, so the join is as smooth as an ordinary frame step (`stills/14_last_vs_first.png`).
  The saturation and exposure curves are periodic, so frame 2 399 flows into frame 0.
* **Determinism**: `capture.mjs --check` renders the same t twice (0, 12.5, 24.75 s and more): the frames are byte-identical.
* **Hero and safe zone**: the hero is in the upper two thirds and nothing important sits in the bottom 12%.
* **Text**: every still and the per-second contact sheets were checked at full size for anything that reads as text. Window
  blocks and indicator lights were redrawn as whole filled blocks for that reason.

## Stills (`stills/`)

All taken from the finished `the-pilot.mp4` with `python tools/post.py still <seconds|fN> <name>`.
`01` frame 0 (the lens eye); `02` the 10 m pilot's hands on the sparking yokes (2.8 s); `03` the 10 m mech seated in
its canopy (5.0 s); `04` the 200 m mech seated in its hall (10 s); `05` nested canopies (12 s); `06` the 4 km mech in
its cathedral of light with clouds (15 s); `07` the 80 km cockpit with clouds under the ceiling (17 s); `08` the 1 600 km
cockpit weather (24 s); `09` the giant's head seen from above (27.5 s); `10` the giant on the planet with its shadow (30 s);
`11` the dive over the giant's dome (32.6 s); `12` the pod in the giant's head (36.8 s); `13` the first pilot found in
the giant's cockpit (35.6 s); `14` the last frame beside frame 0.

## Total build time

Started 2026-12-08T20:28:56-06:00 (`build_start.txt`); the film, audio, reports and notes were finished at about
2026-12-09T02:58-06:00: **about 6 h 30 min of wall-clock**, most of it waiting for turns on the shared GPU queue (each
2 400-frame film capture is 0.75 to 1.2 s per frame of render time on a shared GPU, and several full captures were
made while the film was being corrected).

## Sound

Everything is synthesised in `src/80_audio.js` (no samples), seeded and deterministic: the same
48 kHz stereo Float32 buffer comes out every time (`window.renderAudio()`; sha1 of the render is printed by
`capture.mjs --audio`). 40 s = 15 bars of 4/4 at 90 bpm, E minor rising to G major: one four-bar
subject on felt piano over a taut low-string ostinato, answered tier by tier by horns (half speed), low brass
(four times slower) and a wordless choir (eight times slower), with a growing string bed and the whole
orchestra for the giant. Under it sit timpani, a heartbeat and a sub for the big moments, and the machinery of
the film in key: a deep tuned clank, hydraulic breaths, tiny welding sparks, distant storms, and one bell for each
ring of light in the dive. An eight-line feedback-delay reverb, mono-safe bass and a 4× oversampled true-peak
limiter finish it. The buffer is circular: every tail that runs past 40 s wraps onto the start, so the loop
point has no click and no gap.

Measured on the audio of the finished `the-pilot.mp4` (AAC after encoding), `python tools/audio_report.py the-pilot.mp4`,
output in `audio_report/`:

| measure | result | target |
|---|---|---|
| integrated loudness (EBU R128) | **-14.0 LUFS** | -14 ±1 |
| true peak | **-1.4 dBTP** (0 clipped samples) | ≤ -1 dBTP |
| loudness range | 5.5 LU | no target |
| largest short-term (3 s) loudness change within 1 s, incl. the loop join | 3.6 dB | no jump > ~8 dB |
| longest steady tone above 2 kHz | 0.43 s | ≤ 0.5 s |
| octave bands 63 Hz to 16 kHz | -23.6, -24.5, -24.3, -21.4, -24.2, -35.7, -43.1, -45.4, -62.0 dBFS | warm, darker than pink above 2 kHz |
| energy above 12 kHz / below 60 Hz relative to total | -48 dB / -12 dB | |
| mono fold-down | -0.38 dB, stereo correlation 0.85 | no phase cancellation |
| DC offset | 4×10⁻⁶ | |

* `audio_report/spectrogram.png`: log-frequency spectrogram, the voices climbing one at a time.
* `audio_report/loudness.png`: momentary and short-term loudness against time, with the integrated level.
* `audio_report/octaves.png`: octave-band levels against a pink-like guide (flat to 250 Hz, then -3 dB/octave). The mix sits on the guide up to 1 kHz and falls below it above 2 kHz (-36 dBFS at 2 kHz, -62 at 16 kHz): warm and dark, like an orchestra and choir, and never shrill.
* `audio_report/ebur128.txt` and `astats.txt`: the raw `ffmpeg ebur128=peak=true` and `astats` output.

**Loop join.** The step between the last and the first sample is 0.0018 (the 99th percentile of the
sample step elsewhere is 0.041), so the waveform is continuous across the seam; the last 100 ms sit
at -18.8 dB RMS (the tail of the final chord decaying into the reverb) and the first 100 ms at -12.7 dB
(the new bar's low note and shimmer arriving), which is a musical downbeat, not a click.

## The live page

`the-pilot.html` (no `?render=1`), opened in a desktop browser. Nothing on it is text: a loading ring,
a soft play icon, and a small bar of three icons.

* **Click the play icon** (or press Space): the film plays in real time with sound, in a centred 4:5 frame.
* **At the end of the film, or press `E`**: explore mode.
  * **Drag**: orbit around whatever you are looking at (inertia, no limits on yaw).
  * **Mouse wheel**: continuous zoom, 1.25 m to 32 000 km, through all five tiers, from the pilot's eye to the whole planet and back.
  * **Click a mech**: sit behind it in its cockpit (a quick fade; drag to look around from the seat). Wheel to climb back out.
  * **`G`** (or the hand icon): the 10 m mech raises its hand, and the gesture ripples up the chain: each tier follows 4.47× slower than the last (see `scale/motion.md`).
  * **`T`** (or the replay icon): replay the film. **Space** (or the pause icon): pause and resume, sound included.
* Ready in **8.5 s** from a cold browser profile on the test machine (limit 20 s; two runs gave 8.5 s and 9.7 s): the world is built
  in ~6.2 to 7.4 s, the soundtrack is rendered in a Web Worker while it builds (ready at 8.1 to 9.4 s), only a thin ring shows until then.
* **Speed**: measured on the **NVIDIA GeForce RTX 3090** (ANGLE / Direct3D 11) at 1080×1350, while 2 to 3 other build
  agents were using the same GPU: **56 to 57 fps** through the film and explore mode, with
  dynamic resolution (the page steps its render scale between 0.45 and 1.0 to hold ≥ 45 fps, and sat at 0.87 to 1.0).
  GPU cost per frame at full scale is 6 to 14 ms zooming through the tiers, 15 to 25 ms in the seat views and 7 to 34 ms
  for film frames, measured with the other agents' jobs running.
* The live image is rasterised at 1 sample per frame with temporal accumulation, so it is a little noisier than the film.
  The film (`?render=1`) uses 40 to 64 jittered samples per frame at 1620×2025 internal resolution.

## How to render it again

Needs Node 25, ffmpeg 8, Microsoft Edge, `npm i three@0.180.0 playwright-core@1.55.0` (build and capture tools only; the
page itself pulls the same three.js from jsDelivr through an import map; the capture tools serve it from `node_modules`).
Everything heavy goes through the shared GPU queue (`D:/demos/_gpu/turn.mjs`).

```
cd D:\demos\the-pilot
node build.mjs                                   # src/*.js -> the-pilot.html (one file)
Q="node D:/demos/_gpu/turn.mjs --name the-pilot --"
$Q node tools/capture.mjs --check                # same t twice gives byte-identical frames (cache/determinism.json)
$Q node tools/capture.mjs --audio                # window.renderAudio() -> cache/soundtrack.wav (40.000 s, 48 kHz float32)
$Q node tools/capture.mjs --budget 560           # frames t = n/60 through window.renderAt(t); H.264 segments of 240 frames
                                                 # in cache/seg/; repeat until exit code 0 (2 = more segments to do)
ffmpeg -f concat -safe 0 -i cache/seg/list.txt -c copy cache/video_only.mp4
ffmpeg -i cache/video_only.mp4 -i cache/soundtrack.wav -map 0:v:0 -map 1:a:0 -c:v copy \
  -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0 \
  -c:a aac -profile:a aac_low -b:a 320k -ar 48000 -ac 2 -t 40 -movflags +faststart the-pilot.mp4
ffmpeg -v error -i the-pilot.mp4 -f null -       # must print nothing
python tools/post.py hook                        # colour proof on every 6th frame, phone stills, luma plot
python tools/post.py motion                      # pops, flashes, loop join
python tools/audio_report.py the-pilot.mp4       # loudness, spectrogram, octave bands
```

Each segment is encoded as it is captured (libx264 High, `-preset slow -crf 16 -g 60 -threads 8`, BT.709, limited range,
the page itself renders at 1620×2025 and downsamples to 1080×1350 in its final pass), frames never touch the disk, and a
segment is reused only if it was rendered from the exact same `the-pilot.html` (its hash is in the file name), so the capture is
resumable. Frames are never screen-recorded: each one is `renderAt(n/60)` read back with `gl.readPixels`. The capture verifies that
`WEBGL_debug_renderer_info` names an NVIDIA GPU, and prints it: `ANGLE (NVIDIA, NVIDIA GeForce RTX 3090 (0x00002204) Direct3D11 vs_5_0 ps_5_0, D3D11)`.

## Compromises and honest exaggerations

* **No real material could build the big mechs** (see above and `scale/ladder.md`). The stockier legs are only a partial answer to the square–cube law.
* The sun sits 21° above the giant's horizon and the aurora is drawn at its real heights but is far brighter than a real one, so it reads from 3 000 km.
* Cockpit clouds and storms are placed for composition (heights follow real rules); the five storms in the 160 km cockpit are a crowded day. Weather is volumetric only inside the cockpits; the planet's weather is a thin shell.
* The giant's gold insulation and violet pearl paint are livery choices. Its violet and the planet's saturated continents were also chosen to keep the picture colourful: the hue-bin proof is a hard rule, not a law of nature.
* Chest and limb windows are whole blocks of lit panes (never rows or grids with gaps, which read as writing).
* The dive's holographic rings are guides, not part of the physical machine.
* The film frame count is fixed at 2 400 frames at 60 fps; the live page is not frame-locked and runs at its own speed, with the soundtrack as the clock.
* The 80 km mech is absent from the final dive: the 10 m pod sits at the heart of the giant's cockpit (the loop), and the intermediate worlds are folded away while the camera passes them in less than a second.
* One discarded take: frame 1884 of an earlier encode showed a 3-frame ghost at 31.4 s where two camera paths were switched; it is fixed by blending the paths over a second.
