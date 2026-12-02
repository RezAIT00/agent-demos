# The Impossible House

A 40-second seamless loop through a sunlit Mediterranean villa whose architecture does not obey
Euclidean space. One self-contained file, `house.html` (three.js 0.170.0 from jsdelivr is the only
dependency). Every wall, tile, leaf, book, cat hair, light bounce and sound is computed at start-up.

| file | what it is |
|---|---|
| `house.html` | the piece: live, interactive, `renderAt(t)`, `renderAudio()` |
| `house.wav` | the soundtrack from `renderAudio()`: 48 kHz stereo 24-bit, 40.000 s |
| `house.mp4` | 1920x1080, 60 fps, 2400 frames, H.264 High + AAC 320k |
| `stills/` | frames cut from the MP4 |
| `src/`, `tools/` | the hand-written modules `house.html` is concatenated from, and the render/check scripts |
| `checks/verify/` | saved results of the checks quoted below (the stress runs and most state comparisons only printed to the console) |

## Opening it
Open `house.html` in Edge or Chrome (an internet connection is needed once, for three.js). The first
30-40 s bake the lighting and synthesise the score behind a progress bar. Then:

* the tour plays live; **click or press any key** for sound (the hint disappears when it starts)
* **Space** pauses, **mouse wheel** and **← →** scrub (Shift for bigger steps), **drag** looks around, **M** mutes
* **W A S D** walks from wherever you are (Shift runs, drag to turn), **R** returns to the tour
* walking goes through every doorway, round and round the staircase, up the walls of the gravity court,
  through the library window, and into the tabletop model (walk up to the table)
* walk mode only: the door at the foot of the stair tower and the one at the foot of the library lookout
  tower are one-way portals up to their tops, so you can reach the staircase from the ground

## The story, in 40 seconds
| time (s) | place | what breaks |
|---|---|---|
| 0.0 - 5.2 | lemon courtyard | a free-standing passage, plainly 3 m long, with a long gallery inside it |
| 5.2 - 10.5 | long gallery | 29.9 m of windows, sunbeams and dust inside those 3 m |
| 10.5 - 14.3 | courtyard | you come out of the other end, 3 m from where you went in, and look back |
| 14.3 - 19.1 | gravity court | walk in, pitch up onto a wall, the house turns 90°; three stairs, three "downs", a cat on the ceiling |
| 19.1 - 23.5 | roof, aqueduct | water runs down three channels and arrives above where it started; it falls onto the wheel |
| 24.7 - 30.6 | roof, staircase | four flights up round a square well |
| 30.6 - 31.2 | the join | ...and you are on the first landing again: same lemon pot, same view as at 25.3 s |
| 31.2 - 33.1 | the special viewpoint (32.66 s) | from here the stair is the classic ever-rising staircase |
| 34.0 - 36.6 | library | through the arched window: the same room, with the camera's own drone, again and again |
| 36.6 - 39.4 | library | out through the window and in again; past the impossible triangle to the model on the table |
| 39.4 - 40.0 | inside the model | full size, in the courtyard, which is frame 0 |

## Key techniques

### One mechanism for most of it: similarity portals
The house is five "cells" (courtyard, gallery, gravity court, roof, library), each in its own
coordinates near the origin (so there is never a large number to jitter). A portal is a doorway with a
4x4 similarity `M` (rotation + translation + uniform scale) into another cell. The renderer
(`src/50_portals.js`) recurses in the stencil buffer: mark the opening where it passes the depth test,
clear depth inside it, draw the destination with view `V * M^-1` and a clip plane at the exit, then
seal the doorway by writing its own depth back. Up to 12 levels, with a scissor rectangle per opening.
* Because `M` is inside the view matrix, depth values stay consistent, and the distance written to
  the alpha channel is the *apparent* distance, so depth of field works through doorways.
* Sunbeams and haze are integrated per fragment from where the view ray enters the cell; the sealing
  pass adds the near cell's share. The pieces either side of a doorway add up exactly.
* The tour switches cells when the lens is 5 cm short of the doorway. The near plane's far corner is
  4 cm away, so the opening is never clipped; at every tour crossing every screen ray points through it.

### The corridor that is bigger on the inside
Two portals. Both mouths of a 3.0 m passage in the courtyard are windows onto the two ends of a
separate 29.9 m gallery (portal plane to portal plane). Nothing of the passage's interior exists in the
courtyard. The reverse portals make it two-way.

### The never-ending staircase (and its special viewpoint)
Choose the viewpoint first: `C = (-15, 22, -15)`. Three flights are ordinary. The fourth flight tapers
and ends short of the first, 2.8 m higher and nearer to `C`: its end is the exact **homothetic image**
about `C` (ratio 0.825) of the doorway on the first landing. A portal joins the two, and its map is that
homothety's inverse. From this follow both halves of the brief:
* **walking** it, you go through an arch at the top and are on the first landing (the camera scales by
  1/0.825, which cannot be seen, because a uniform scale about the eye does not change a picture);
* **from `C`**, the through-view equals the direct view, and the top of flight four projects exactly
  onto the first landing: the classic Penrose staircase. Switching the join off changes
  only 55 of 2,073,600 pixels (at most 3/255) at that moment.

From any other angle you can see that flight four is a separate, tapered flying stair on two slim
columns. That is what such an object really looks like; only `C` closes it. A "once" rule stops the
doorway from showing itself to itself forever when seen from `C`.

### The room that contains itself
The north window is a portal onto the *same* room, entered through an identical window in the south
wall. The south wall is out of true by 1.95° (0.034 rad). That angle matters: with parallel walls every
copy of the drone would sit on one line and hide the rest; with it, the copies swing away in a slow curve.
The drone is the camera's own, 0.52 m behind and 0.37 m below the lens. It is never drawn at depth 0.
When the lens goes through the window, the craft is still trailing in the "previous" room, so the copy
one room ahead is physically in the current one; it is drawn there until the craft follows through.
(Without this the nearest copy popped for a few frames. The seam test caught it.)

### Gravity
The path carries an "up" vector as one more spline channel. Entering the cube it is +y; over 3 s it
turns to -x as the camera pitches up onto the east wall. Nothing in the room moves: each staircase, rug,
plant, lamp and chair is built in the coordinate frame of the face it stands on. The cat is a jointed
procedural animal (2-bone IK legs, lateral-sequence walk, swaying tail rebuilt each frame) that walks an
ellipse on the ceiling twice per loop. In walk mode, walking into a face makes it your floor.

### The aqueduct
Escher's *Waterfall* built in 3D. Three channel legs really do descend (4.0 m to 3.6 m), and the
spout above the wheel is the homothetic image of the open end of leg three about a viewing eye. From that
eye the end of leg three and the spout are the same thing on screen, with water streaming at matched
texture coordinates. For the tour's other nearby viewpoints, the vertex shader re-aims the end of the
channel (and its piers, feet fixed to the ground) each view: vertices of the open end are moved onto the
ray from the current eye to the matching point on the spout, weighted back along legs two and three.
This is a view-dependent re-basing of the geometry, not a portal, and not a flat overlay: it is real
shaded, lit, shadow-casting 3D, but its shadow and baked light come from the un-aimed shape.

### The impossible triangle
Three square marble beams along x, y and z with true mitres, one tone per face direction. Beam three's
far end is re-aimed in the vertex shader onto the rays from the current eye to the matching mitre
vertices of beam one, so it is closed from **every** angle (each recursion level re-aims it for its own
virtual eye). Far from the designed angle the third beam visibly leans, but it never opens.

### The tabletop model and the dive
The model *is* the courtyard: the same meshes, shadow map, baked light and portals, drawn into the
library through a x16 similarity, clipped to a box, and depth-composited with the room. (So the tiny
passage on the table has the 30 m gallery inside it too.) Very small recursion copies use a stand-in.
The dive shrinks the camera toward a fixed point of that similarity: `pos = Fs + (σ/16)(w - Fs)`
with `σ(t) = 16^(1 - smootherstep)` falling from 16 to 1 between 36.9 s and 40.0 s: an exponential
zoom, steep enough to clear the model's roof tiles. At 39.42 s the frame is nothing but courtyard, and
the renderer swaps "miniature seen from the library" for "courtyard": the same view matrix.

### Loop closure
* The camera is a periodic non-uniform cubic spline (C2) through timed keys; neighbouring keys are
  carried across doorways by the portal maps (positions affinely, look, up and second derivatives by the
  linear part, focus distance by the scale). The second derivatives come from 220 Gauss-Seidel sweeps.
  So it is one smooth curve through a space that cannot exist; at the wrap the map is the identity, and
  σ(t) arrives at 1 with zero first and second derivative.
* Banking is derived from the turn rate (a Gaussian-weighted average over ±0.28 s).
* Everything else is periodic by construction: every oscillator completes a whole number of cycles
  (water, wheel 5 turns, cat 2 laps and 78 gait cycles, pendulum 20 periods, leaves, motes, dust, spray
  lifetimes that divide 40 s). The second hand has 40 positions a lap.
* `renderAt(t)` first reduces `t` mod 40 and rounds to 1 µs, so `t` and `t+40` are the same number.

### Light and lens
* **Global illumination, baked at start-up** (`src/35_bake.js`): a binned-SAH BVH built in JavaScript
  and a path tracer in a fragment shader. Three passes (48/64/160 or 48/80/192 samples) gather sky,
  bounced sun and lamps at every architecture vertex (1.47 million of them) and into an ambient-cube
  volume used by foliage, the cat, the drone and the wheel. About 478 million primary samples in total.
  Corners get their ambient occlusion from this.
* Sun: per-cell 4096² shadow maps with contact-hardening soft shadows (blocker search + 20-tap PCF).
* Materials are procedural in the shader: plaster, terracotta tiles, limestone, timber, flaking blue
  paint, knotted rugs, azulejos, book bindings, barrel tiles, paintings, brass, marble, fur.
* Light shafts: each window's beam is an affine box with an analytic window/mullion mask, integrated
  along the view ray; dust motes drift inside the same mask.
* Lens: `renderAt` draws into an RGBA16F target at three times the page size each way (5760x3240 for
  the video, 9 samples a pixel) with a Mitchell downscale; the live view uses 4x MSAA at one times. Then
  depth of field from apparent distance, 7-level bloom, ACES, a gentle warm grade and vignette, static
  dither.

### Re-rendering a frame: what is identical and what is not
**This requirement is not fully met.** Most re-renders are byte-identical, but now and then a frame comes
back with a few bytes, at worst a few hundred out of 8.3 million, off by 1/255.

Causes I found in my own code and fixed:
* An earlier build (2x supersampling, 4x MSAA) failed 17 of 120 frames. Blending the translucent water
  into a **multisampled half-float** buffer was not bit-repeatable even back to back with flat-colour
  shaders, so `renderAt` uses plain 3x3 supersampling with MSAA off.
* **Implicit-derivative texture lookups inside shader loops** drew D3D compiler warnings; they now give an
  explicit mip level.
* **A real history dependence.** The waterwheel's drip rings wrote only the ring slots in use, so an
  unused uniform slot kept an earlier frame's value. The shader stops before it, but `renderAt(t)` was
  not handing the GPU the same state every time. `tools/history.mjs` now renders 120 times, each after
  two very different histories, and compares everything each draw and clear can see (uniforms, texture
  and vertex bindings, uploads, fixed-function state, blend settings only while blending is on): **no
  field depends on history**, and none of the 7,382 shadow-map reads it identified used a map left over
  from another frame. Fixing this did **not** stop the pixel variation below.

What is left happens with **identical GPU state**. I caught pairs of different pictures and compared the
state at every draw and clear, about 4,000 fields a frame: 6.58 s (2 bytes), 22.3 s (197) and 28.58 s (2)
before the ring fix, then 20.6 s (1) and 22.3 s (4) after it, all with **no field different**
(`tools/statecmp.mjs`). One other pair, at 20.6 s before the fix, did differ in a single field, the stale
ring slot; that is how I found the bug. At 6.58 s I also logged every WebGL call except read-only queries: the two
renders made the same 649 calls (new buffer objects renumbered). Both tests match textures by identity,
not content. Where I traced the buffers, the difference was single steps in the last bit of half-float
values, in the scene buffer or, once, only in the depth-of-field blur although its input was
bit-identical. I conclude that it arises in the GPU or its driver, below what the page controls. I do not
know the mechanism.

A frame has two versions, and a session can flip between them for stretches. So a run of 120 re-renders
may show 0 mismatches or dozens, and hammering one sensitive frame can give its second version in most
tries (after the ring fix: 25, 74, 78 and 111 of 120 for 20.6, 22.3, 6.58 and 28.58 s).

Tried and dropped, because none held up over repeated runs: a longer warm-up (the warm-up in the file is
kept for compiling shaders, not as a fix), exact pixel coordinates in the lens passes, and drawing in
lockstep (waiting for the GPU after every draw and clear). Lockstep first looked like the answer (two
frames went from 26 and 62 mismatches in 120 to none), then a later run failed 39 of 120. Other programs
were using this GPU during testing (`nvidia-smi` showed it busy, with Edge among its clients), and I
could not test on an idle one; I have not shown that sharing is the cause.

### Sound (`src/75_synth.js`, `76_score.js`, `77_mix.js`)
All DSP is plain JavaScript writing into 48 kHz buffers.
* **Score:** 96 BPM, 16 bars of D major = exactly 40 s. Music box (additive, inharmonic upper partials),
  harp (Karplus-Strong with a fractional delay), marimba, soft pad and bass.
* **Shepard-Risset glissando:** nine sines an octave apart rising one octave every 5 s under a fixed
  raised-cosine loudness window, two slightly detuned copies for width. Each partial's phase is a
  function of its position `x` alone, `2πC(2^x - 1)`, with `C(2^9 - 1)` a whole number, so a partial
  that leaves the top and re-enters at the bottom is phase-continuous and the texture repeats exactly.
* A second, **discrete endless scale** (octave-stacked marimba notes) climbs under the staircase.
* **Ambience follows the camera:** a 200 Hz listener track gives each source distance and pan; FM birds,
  filtered-noise water with individual bubbles, waterfall, paddle splashes, stick-slip timber creaks,
  chirping drips, a clock (two resonators and the case), wind with a whistle, a purr (a breathing train of
  soft pulses) and paw falls, plus a breath at each doorway.
* **Rooms:** four eight-line feedback delay networks (open air 0.6 s, gallery 2.9 s, gravity court
  2.25 s, library 0.75 s), gated by which room the camera is in, so the huge corridor opens up the instant
  you enter the tiny passage.
* **Seamless by construction:** events are written modulo the loop, every recursive filter and reverb is
  warmed on the previous lap, and the BS.1770 loudness normaliser and 4x-oversampled look-ahead limiter
  run circularly. Sample 1,920,000 is sample 0.
* **Sync:** every sound with a visible cause is timed by the same functions that animate it and is
  struck on the first 60 fps frame that shows the event.
* The live tour plays this very buffer with `loop = true` (sample-exact). Walk mode plays the same dry
  stems, panned around the walker, with convolution reverbs whose impulses are generated in code.

## How it stayed pure code
* `house.html` is a straight concatenation (`tools/build.mjs`) of 27 hand-written modules in `src/`
  (26 JavaScript + the HTML head). No generator, no asset pipeline, no other model's output.
* The only external reference is the pinned import map entry for three.js 0.170.0.
* No images, models, fonts, audio, HDRIs, data URIs, base64 or baked tables. Noise textures are
  generated in a loop at start-up; the GI is path-traced at start-up; reverbs are synthesised.
* No physics or audio libraries. three.js supplies scene graph, math and WebGL plumbing only.
* The page's HUD text uses the system Georgia/serif font and never appears in rendered frames.
* `tools/purity.py` audits this automatically: verdict **PURE**. In `house.html` the only URL is the
  pinned three.js one and the only import is `three`; there are 0 dynamic imports, 0 data URIs, 0 base64
  runs or `atob`, 0 asset loaders, 0 `fetch` calls and no run of more than 40 numeric literals; `src/`
  holds nothing but code (`checks/verify/purity.json`). The scripts in `tools/` that drive the capture and
  the checks are not part of the piece.

## Render commands
Run from this folder. `tools/` has its own `node_modules` (playwright-core 1.49.1 to drive the browser,
ws 8.18.0 to move raw frames to Node; the `three` package there is only for reading its source).
Machine: Windows 11, RTX 3090, Edge, Node 25, ffmpeg 8.1, Python 3.11 (numpy, scipy, pillow) for the
checks.
```
npm --prefix tools install
node tools/build.mjs                       # src/ -> house.html
node tools/audio.mjs house.wav             # renderAudio() -> 24-bit WAV (also writes .json/.f32 side files)
node tools/render.mjs 16                   # 2400 x renderAt(f/60) -> ffmpeg -> house.mp4
```
Browser: `playwright-core` driving `msedge.exe` headless with `--use-angle=d3d11 --enable-gpu
--ignore-gpu-blocklist --force_high_performance_gpu`. A tiny server on a random 4xxxx port serves the folder.

**The shipped capture:** 2400 frames in 230 s (about 96 ms a frame) after a 37 s start-up, on
`ANGLE (NVIDIA, NVIDIA GeForce RTX 3090 (0x00002204) Direct3D11 vs_5_0 ps_5_0, D3D11)`, a real GPU and
not SwiftShader. `renderAt(f/60)` draws each frame at 5760x3240 and downscales it to 1920x1080; the
pixels go over a local WebSocket into:
```
ffmpeg -y -f rawvideo -pix_fmt rgba -s 1920x1080 -r 60 -i - \
  -vf vflip,scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p \
  -c:v libx264 -profile:v high -preset slow -crf 16 -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -color_range tv -movflags +faststart -an video_only.mp4
ffmpeg -y -i video_only.mp4 -i house.wav -map 0:v:0 -map 1:a:0 -c:v copy \
  -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0 \
  -c:a aac -b:a 320k -ar 48000 -ac 2 -movflags +faststart house.mp4
```
It was captured from the shipped files. Checksums recorded at capture time
(`checks/verify/house_html_md5_at_render.txt`) still match: `house.html`
`7f6820050c9f932f18b21707af58e562`, `house.wav` `8383c65018bb0302a44bff1d1ab75649`.

Checks:
```
node tools/checks.mjs                      # loop, seams, recursion, special viewpoint, sync events, solo stems
python tools/audio_checks.py house.wav checks/verify/house_audio_info.json checks/verify
python tools/spectro.py house.wav checks/verify/house_audio_info.json checks/spectro
node tools/interactive.mjs                 # live playback, controls, walking
node tools/walk2.mjs                       # walking straight through the ceiling door and the stair join
node tools/determinism.mjs                 # 120 frames rendered, then re-rendered in reverse order
node tools/history.mjs                     # does any GPU state depend on what was rendered before?
node tools/statecmp.mjs 20.6 22.3          # diagnostic: GPU state of two renders whose pixels differ
node tools/stress.mjs 20.6 22.3            # diagnostic: how often chosen frames re-render differently
node tools/sessions.mjs                    # the same frames from separate browser sessions
python tools/purity.py
python tools/final_checks.py               # ffprobe, loudness, A/V alignment, stills
```

## Checks and their numbers
All of these were run on the shipped `house.html`, `house.wav` and `house.mp4`, except where a line says
otherwise.

### Files (ffprobe)
| file | stats |
|---|---|
| MP4 video | H.264 High, level 5.0, 1920x1080, yuv420p, bt709 (tv range), 60 fps, 2400 frames (all decoded), 40.000000 s, 21.67 Mb/s, CRF 16 |
| MP4 audio | AAC LC, 48,000 Hz, stereo, 321 kb/s, 40.000000 s, starts at 0.000000 |
| MP4 file | 110,032,652 bytes (104.9 MiB), `moov` before `mdat` (faststart) |
| WAV | pcm_s24le, 48,000 Hz, stereo, 1,920,000 frames = 40.000000 s, 11,520,044 bytes |

### Loop closure
* `renderAt(0)` against `renderAt(40)`: **0 differing pixels** (check run) and **0 differing bytes**
  (capture run).
* `t` against `t+40` at 3.21, 12.5, 19.05, 27.77, 36.62 and 39.99 s: five identical; at 19.05 s, 17
  pixels differed by 1/255. Both calls reduce to the same `t`, so this is the repeat-render variance
  described above, not a loop error.
* Mean absolute frame-to-frame change across the wrap: 6.09 (6.51 just before, 5.60 just after; median
  over the loop 11.94). In the encoded MP4: 6.15 (6.27 before, 5.50 after).
* The largest change relative to its neighbours anywhere in the film is 1.32x, at 9.0 s.

### Seams at every crossing
"Same instant" renders the moment of the switch twice, once from the room before and once from the room
after. "Step ratio" is the change between the two video frames either side of the switch divided by the
average of the four neighbouring changes (1.0 = ordinary motion). Before, after and 16x difference
images are in `checks/verify/seams/`.

| crossing | time (s) | same instant: pixels differing (max /255) | step ratio |
|---|---|---|---|
| into the passage | 5.225 | 0 | 0.923 |
| out of the gallery's far end | 10.470 | 0 | 0.924 |
| gravity court door | 14.324 | 0 | 1.002 |
| ceiling door to the roof | 19.052 | 0 | 1.000 |
| staircase join | 30.638 | 25,929 (15); 0.0004% of pixels differ by more than 8 | 0.949 |
| library door | 34.039 | 0 | 1.031 |
| through the arched window | 36.623 | 0 | 1.005 |
| into the tabletop model | 39.420 | 0 | 1.004 |

The stair join is the one crossing that is not pixel-exact: 1.25% of pixels change, by 0.005/255 on
average over the frame. It rescales the world by 1/0.825, which is the likely reason (texture filtering
and shadow samples need not land identically at a different scale).

### Recursion and the special viewpoint
* Room in the room at 35.3 s: **8 levels** change pixels (limit 12; level 9 onwards changes none). Pixels
  changed by more than 6/255 by adding each level:
  329,943 / 48,383 / 14,210 / 6,294 / 3,830 / 2,904 / 2,099 / 1,098.
* The camera's drone shows in **7 levels**: 3,013 / 831 / 406 / 236 / 163 / 117 / 60 pixels.
  (`recursion_t35.30.png`, `recursion_deep_zoom.png`)
* At 32.667 s the lens is exactly at `C` (distance 0). Join on against join off: 55 pixels differ, at
  most 3/255, so the through-view and the direct view agree.

### Repeat renders
* `tools/history.mjs`: 120 times, each rendered after two very different histories; 600,934 state fields
  compared at every draw and clear, **0 depend on history**. 7,382 shadow-map reads identified, none of a
  map left over from another frame.
* `tools/determinism.mjs` renders 120 frames, then renders them again in reverse order. Three runs on the
  shipped file: **356 of 360 byte-identical**. The other four were gallery frames (6.08, 6.58 twice and
  11.08 s) with 1 or 2 bytes off by 1/255.
* That is not the whole picture. Hammering chosen sensitive frames gives much higher rates, and the rate
  depends on the session (see "Re-rendering a frame" above; `tools/stress.mjs`).
* `tools/sessions.mjs`: two separate browser sessions bake identical light (equal hashes for all five
  rooms) and 10 of 10 sampled frames are identical. That is 10 frames, not all 2400.

### Sound
* **Loudness:** -16.0 LUFS integrated, **true peak -3.7 dBTP** (ffmpeg `ebur128`), the same for the WAV
  and the AAC track; loudness range 2.0 LU.
* **Clipping, DC, silence:** sample peak -3.72 dBFS, 0 clipped samples, DC about 1e-11, quietest 100 ms
  window -24.7 dBFS (no gaps).
* **Join (the WAV played twice):** the sample step at the join is at the 39th percentile of all steps;
  click score 1.01 (elsewhere: median 1.26, 99th percentile 2.57); level change across it 5.3 dB (other
  bar lines 4.0-8.2 dB); the beat spanning it lasts 626.35 ms (nominal 625; the onset detector reads
  615.5-631.4 ms on neighbouring beats).
* **Synthesis repeats exactly:** two syntheses from nothing differ by 0; so do the page's copy and a
  fresh one; repeated exports of `house.wav` had the same checksum.
* **Sound against picture.** Each cause is soloed and its audio onset compared with the time of the first
  video frame that shows the event. Only events in the camera's room that stand clear of what came before
  can be measured. **Worst offset: 2.1 ms.**

| event | measured / in the loop | worst offset |
|---|---|---|
| clock tick | 10 / 40 | 0.06 ms |
| waterwheel splash | 22 / 61 | 2.10 ms |
| drip | 12 / 32 | 0.08 ms |
| cat paw | 37 / 312 | 0.92 ms |

  A picture check agrees for one tick: at tick 35 the dial does not change in the three frames before, and
  does change on the frame the tick is struck.
* **AAC against WAV:** 1,920,000 decoded samples, 0 samples of lag at the start, middle and end;
  difference -39.4 dB.
* **Spectrograms** of every section and of the join are in `checks/spectro/`.

### Interactive
Headless Edge at 1280x720: ready after 36 s; the hint shows until the first click, which starts the
audio and hides it; 55 fps; Space pauses; wheel and arrows scrub; walking goes through the passage and
gallery, the gravity door, up the east wall, through the ceiling door, twice round the stair through the
join, through the arched window and into the model; R returns to the tour. No page errors.
`tools/walk2.mjs` holds W with no steering through the ceiling door and the stair join and ends on the
far side each time.

### The finished MP4
Frames at 0, 2.5, 5, ... 37.5 and 39.983 s were extracted from `house.mp4` and looked at
(`checks/review/review_sheet.png`); the eight files in `stills/` are cut from the same MP4. The last
visual fix came from that review: on the model's outer wall, open shutters hung across the street door's
arch during the final dive.

## Honest limitations
* **The staircase is Penrose only from one place.** Elsewhere you see a tapered fourth flight standing
  apart on two columns; it is visible for about a second as the camera swoops in (23.5-24.5 s).
* **Aqueduct and triangle are re-aimed geometry,** not portals. They are exact along the line of sight,
  but seen from far off the designed angle the moved beam or channel visibly leans. Their shadows and
  baked light belong to the un-aimed shape.
* **Tour portals rely on the camera looking roughly where it is going.** A lens turned far sideways
  while 5 cm short of a doorway would see behind it. All seven doorway crossings (and the model switch) are checked above;
  walk mode switches just past the doorway instead, so any heading is fine there.
* **Light:** indirect light is per vertex (about 15-40 cm spacing), so fine indirect contact shading is
  soft; foliage is in the bake only as proxy boxes; sunbeams are analytic and are not cut by furniture;
  there is no screen-space AO.
* **Detail:** the countryside beyond the roof is deliberately low-poly and reads as such up close; leaves
  are simple blades; the cat is charming rather than photoreal.
* **Walk mode** has simple collision (you can clip some furniture), and stepping off a lookout tower
  floats you down.
* **Cost:** start-up takes 30-40 s on an RTX 3090 and longer on smaller GPUs; WebGL 2 with float render
  targets is required. Live playback measured about 55 fps headless at 1280x720; it lowers its
  resolution if frames run slow. Not tested on integrated or mobile GPUs, or in Firefox/Safari.
* **At the special viewpoint (32.66 s)** the capital of one of the fourth flight's support columns peeks
  into the bottom edge of the frame.
* **Water** is animated surfaces, foam textures and particles, not a fluid simulation.
* **Re-rendering is not guaranteed bit-exact** (see "Re-rendering a frame"). The differences are 1/255
  on a small number of pixels, which is not visible. Tested on one GPU and driver only.
* **The sound has not been heard by its author.** It was judged only by measurement and spectrograms.

## Build time
Started 2026-11-30 23:23 -0600, finished 2026-12-01 04:11 -0600: **4 h 48 min** of wall-clock time, from
the first line of code to the last check. A large part of the last stretch went on the repeat-render
problem, including finding the ripple-slot bug; the last 1 h 50 min or so alone needed four full video
captures.
