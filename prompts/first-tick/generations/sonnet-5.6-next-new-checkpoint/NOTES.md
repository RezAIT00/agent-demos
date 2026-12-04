# THE FIRST TICK

A 60 s film of a hand-wound one-minute tourbillon building itself, ticking for the
first time, and closing into a wristwatch. Everything is generated in code.

| file | what it is |
|---|---|
| `first-tick.html` | the film, self-contained; only external dependency is three.js 0.170.0 (import map, jsdelivr) |
| `first-tick.mp4` | the rendered film |
| `capture.mjs`, `package.json` | deterministic, resumable capture |
| `stills/`, `stills/crops/` | six frames from the finished video, ten finish crops from 4K frames |
| `src/`, `build.mjs` | source modules and the bundler that produces the HTML |
| `checks/` | numeric checks, their results and the parts manifest |

Open `first-tick.html` in a browser for live playback (click once for sound; it loops).
`window.renderAt(t)`, `window.renderAudio()` and `window.__SCENE_READY__` are exposed
(`?capture` skips live playback).

## What was built

| film s | beat | on screen |
|---|---|---|
| 0–8 | plate | fade up, skim over perlage, countersinks and tapped holes; jewels in chatons press in; oiler places a droplet |
| 8–18 | power | mainspring coils into the barrel, cover, ratchet wheel, click, crown wheel, stem; screws turn down by their pitch; 16 clicks of winding |
| 18–28 | train | centre wheel, third wheel, fixed fourth wheel, bridges onto pivots, screws |
| 28–38 | heart | cage, escape wheel, pallet fork, roller, balance, hairspring, engraved balance bridge |
| 38–40 | silence | the watch is still; at 39.40 the balance is nudged |
| 40–46 | alive | first tick on frame 1200; amplitude 90° to 270° over 2 s |
| 46–52 | one beat | beat 37 at 1/300: unlock, impulse, drop, lock |
| 52–60 | reveal | dial with aperture, hands at 10:10, crystal, case, strap; fade in the last 0.5 s |

### Movement

- 3 Hz balance (21,600 vph). One beat every 5 frames in real time.
- Barrel 96 → centre pinion 12; centre 80 → third pinion 10; third 75 → cage pinion 10.
- Fixed fourth wheel 72, escape pinion 6, escape wheel 15 teeth, 12° per beat, cage 60 s.
- Swiss lever: club teeth, two ruby stones, fork horns and guard pin, safety roller,
  impulse pin, two banking pins. The fork moves only inside the lift angle.
- Flat spiral hairspring, 13 turns, raised overcoil, breathing with the balance.
- Motion works 12/36 and 10/40 on common axes (12:1). Winding and setting train,
  click and click spring, mainspring with slipping bridle.
- Teeth: cycloidal clock forms in the going train and motion works, involute in the
  winding and setting wheels; crossed wheels; phases set from the mesh geometry.
- `tau(t)` (`src/timeline.js`) is the one watch clock: 0 before 40 s, real time after,
  eased into 1/300 and out again. Every running angle derives from it.

## Techniques

- **Geometry**: all procedural (`src/geometry.js`, `src/poly.js`, `src/parts_*.js`):
  extruded outlines with true bevels (anglage) and sharp inward corners, lathe profiles,
  swept springs, tooth outlines. Units are mm.
- **Engraving**: acanthus scrollwork as tapered strokes cut into the balance bridge
  mesh as real relief (`src/engrave.js`).
- **Finishes** (`src/glsl.js`): perlage as overlapping per-ring arcs; Côtes de Genève;
  circular, sunray and straight graining as normal tilt plus anisotropic highlights;
  black polish; heat-blued steel; ruby with an oil sink; oil droplets; sapphire;
  leather; seeded tool marks and dust.
- **Light**: a procedural dark studio (softbox, hard strips, warm and cool panels,
  low rim) prefiltered with PMREM, plus one key light with a 4096 shadow map.
- **Renderer** (`src/renderer.js`): accumulation of 48 sub-frames per frame. Each moves
  time (1/60 s shutter), lens position, pixel jitter, key light and occlusion
  direction, giving motion blur, depth of field, soft shadows, ambient occlusion and
  anti-aliasing. Then bloom, ACES, vignette and seeded grain. Linear float accumulation.
- **Arrivals**: a part dissolves in over its first 0.24 s or less (drawn in a growing
  share of the sub-frames, shadow and occlusion included), then travels along its
  assembly axis, decelerates and settles.
- **Sound** (`src/audio.js`): OfflineAudioContext only. Modal voices per material and
  size, rasp following each screw's spin, 16 clicks at the computed click-drop times,
  ticks built from the simulated unlock, impulse and drop, short convolved reflections,
  quiet room tone, linear normalisation (no compressor). 48 kHz stereo 24-bit.
- **Capture** (`capture.mjs`): `renderAt` at 3840x2160 in Playwright's Chromium headless
  shell on the RTX 4070 Ti (renderer string checked), raw frames to ffmpeg, lanczos to
  1920x1080 FFV1 chunks of 120 frames in a fresh browser each, then one x264 encode
  (High, CRF 15, preset slow, bt709, +faststart) with AAC 256k.

## Render commands

```
npm install
node build.mjs               # src/ -> first-tick.html
node checks/run-checks.mjs   # mechanism checks -> checks/results.json, parts-manifest.json
node checks/tool-check.mjs   # oiler and pegwood against every part
node capture.mjs             # chunks, soundtrack, first-tick.mp4 (rerun to resume)
node checks/audio-check.mjs  # tick onsets and levels from first-tick.mp4
node checks/audio-check.mjs tmp/soundtrack.wav
```

Options: `node capture.mjs --spp 48 --chunk 120 --from 0 --to 600`. Chunks are keyed to
the exact page bytes and sample count, so a rebuilt page is rendered afresh.

## Video file (ffprobe)

```
first-tick.mp4   143,372,093 bytes, 19.12 Mb/s, 60.000 s
video   H.264 High, level 4.2, 1920x1080, 30 fps, 1800 frames, yuv420p,
        bt709, tv range, 18.85 Mb/s (libx264, preset slow, CRF 15)
audio   AAC LC, 48 kHz, stereo, 260 kb/s
```

`moov` precedes `mdat` (faststart). A full decode reports no errors.

## Check results

### 1. Gear meshes

2D tooth outlines tested for overlap at sampled times. "Control" is the same test with
one wheel half a pitch out of phase, to show that the test does detect a clash.

| pair | ratio | centres mm | samples | worst penetration mm | control mm |
|---|---|---|---|---|---|
| barrel 96 / centre pinion 12 | 8 | 9.288 | 720 | 0 | 0.127 |
| centre 80 / third pinion 10 | 8 | 6.660 | 720 | 0 | 0.110 |
| third 75 / cage pinion 10 | 7.5 | 6.800 | 720 | 0 | 0.119 |
| fixed 72 / escape pinion 6 | 12 | 5.112 | 720 | 0 | 0.097 |
| cannon 12 / minute wheel 36 | 1/3 | 3.000 | 720 | 0 | 0.093 |
| minute pinion 10 / hour wheel 40 | 1/4 | 3.000 | 720 | 0 | 0.088 |
| minute wheel 36 / setting wheel 24 | 1.5 | 3.750 | 720 | 0 | 0.092 |
| setting 24 / intermediate 24 | 1 | 3.000 | 720 | 0 | 0.090 |
| ratchet 45 / intermediate 28 | 1.607 | 4.818 | 700 | 0 | not run |
| intermediate 28 / crown wheel 36 | 0.778 | 4.224 | 700 | 0 | not run |
| click / ratchet | – | – | 800 | 0.0002 (lift 6.64°) | not run |

Measured ratios and centre distances equal module × (z1 + z2) / 2 for every gear pair.
Motion works 12:1; centre wheel 3600 s per turn.

### 2. Escapement (2012 samples across full oscillations)

| pair | worst penetration mm |
|---|---|
| escape teeth / entry stone | 0 |
| escape teeth / exit stone | 0 |
| escape teeth / fork frame | 0 |
| impulse pin / fork notch and horns | 0 |
| guard dart / safety roller | 0 |
| fork / banking pins | 0.0085 (the resting contact) |

Control with the wheel forced 3° out: 0.070 mm.

### 3. Timing

- Cage: −6.000° per second of tau (three windows).
- Escape wheel: 12.000° every beat (raw tooth pairs alternate 12.0011° / 11.9989°).
- Beat frame error against 1200 + 5k: 0 (40–46 s and after 52 s). Last tick frame 1785.
- tau is monotonic and still before 40 s; rate 1/300 at 49 s.
- Slow-motion events (nearest frame): unlock 47.359 s (1421), impulse 48.069 s (1442),
  drop 50.242 s (1507), banking 50.270 s (1508).

Tick onsets measured from audio samples (`checks/audio-check.mjs`):

| | result (same from the MP4 and from the WAV) |
|---|---|
| tick events found on their expected frames | 86 of 86 |
| onset error against the physical event time | mean 0.67 ms, 95th percentile 3.1 ms, worst 9.65 ms |
| first tick | 40.0001 s, frame 1200 |
| slow motion unlock / impulse / drop | 47.3589 s (1421) / 48.0696 s (1442) / 50.2417 s (1507) |
| last tick | 59.5002 s, frame 1785 |

### 4. Assembly

- Interference: 196 parts with collision solids, 4280 instants, 36.2 million point
  tests, tolerance 0.012 mm: **0 interfering pairs**. Designed fits exempted: mainspring
  inside barrel; hairspring to collet, stud and staff.
- **Not covered**: 140 parts have no collision solid and were not tested: 115 dial scale
  beads, 10 hour indices, 3 dial foot screws, crown tube, strap, keepers, spring bars,
  buckle parts, mainspring bridle, shock spring.
- Hand tools (`checks/tool-check.mjs`): the oiler (965 instants) and the pegwood (117)
  enter no part that has a collision solid.
- Seating: 55 of 55 axial screws in their holes. 21 radial screws are declared, not
  geometrically verified. 14 of 14 pivots in their jewels (radial clearance 2–10 µm).

### 5. Parts

336 manifest entries, all unique ids (`checks/parts-manifest.json`: name, material,
finish, position, assembly time): movement 183, dial and case 153; 78 screws, 19 jewels,
10 oil droplets. **115 of the 336 are the applied beads of the dial's minute and seconds
scales. Without them the count is 221, below the 250 asked for.**

### 6. Finish crops (`stills/crops/`, cut from 4K frames, reviewed at 100%)

01 jewel, chaton, oil · 02 perlage · 03 Côtes de Genève · 04 sunray ratchet and blued
screw · 05 circular graining · 06 black polish · 07 engraved balance bridge · 08 anglage
and pallet stones · 09 blued screw chamfer · 10 bridge, jewel, anglage.

Fixed after reviewing the first full MP4: parts popping into the frame as their
assembly began (141 did), the oiler passing through the centre and third arbors, and
unset colour tags in the stream. Three crops (04, 05, 06) were then recut for clearer
views.

Fixed after looking: honeycomb pattern and pale faces on the rubies, speckled jewel
bores, seams and dashes in the perlage, invisible sunray, flat screw heads, grey black
polish.

### 7. Motion

48 sub-frames over 1/60 s. At full amplitude the balance travels at most 84.8° in a
shutter, 1.77° between sub-frames, against a 20° rim-screw pitch. Hairspring minimum
coil gap 0.088 mm over the full swing.

### Determinism and audio levels

- `renderAt`: six frames re-rendered in a different order were pixel-identical, 6 of 6
  (3840x2160, 48 sub-frames).
- `node build.mjs` reproduces `first-tick.html` byte for byte, and the MP4's chunks are
  keyed to that exact file.
- Live mode from `file://`: ready in 1.6 s, 60 fps at 1280x720 with 12 sub-frames
  (headless, RTX 4070 Ti); the only outside request is `three.module.js` 0.170.0.

Soundtrack: peak −1.50 dBFS, −24.1 LUFS integrated, loudness range 12.5 LU. Room tone
about −68 dBFS RMS; −73 dBFS just before the first tick; the slow-motion drop is the
loudest event.

## Timings

| step | time |
|---|---|
| one frame, `renderAt` at 4K with 48 sub-frames | about 0.1 to 0.26 s once warm |
| final capture, 15 chunks of 120 frames (render, read back, scale, encode) | 1471 s, 0.82 s per frame (80 to 127 s per chunk) |
| final `node capture.mjs` run, with soundtrack, x264 encode and one chunk retry | 1511 s (25 min) |
| re-encode from finished chunks | 52 s |
| soundtrack (`renderAudio`) | about 1.2 s |
| `checks/run-checks.mjs` / `checks/tool-check.mjs` | 27 s / 18 s |

The film was captured in full twice: the second time after the review fixes above.
Chrome's blob store sometimes runs out during a chunk (`ERR_BLOB_OUT_OF_MEMORY`);
`capture.mjs` then redoes that chunk in a fresh browser.

Total build time: 2 h 48 min (13:21 to 16:10 on 2026-12-03), renders included.

## Known weaknesses and differences from the brief

Mechanism and assembly
- The 250-part figure depends on counting the 115 dial scale beads (see above).
- The brief's order winds the mainspring (8–18 s) before the train that would hold the
  drum is fitted (18–28 s). The drum is simply held still while winding.
- The setting train is shown schematically, left in the winding position. Its two
  setting wheels have involute teeth (extra backlash) against the cycloidal minute
  wheel, which is not a conjugate pair.
- Wheel angles come from the ratios with a solved phase; tooth contact and torque are
  not simulated. The gear test shows that outlines never overlap, not that they touch.
- The escape pinion is overhung below the carriage.
- The movement is built already resting in the case back; the back never goes on screen
  as a step of its own.
- The stem stands bare beside the movement until the crown is fitted in the reveal.
- A strap keeper's underside dips into the bench (not visible).
- Parts do not come in from outside the frame: they dissolve in part-way along their
  path.

Picture
- The pegwood that gives the nudge comes into view at 39.02 s, so something moves
  before 39.4 s (the camera and dust also drift). No watch part moves before 39.4 s.
- Black polish uses a stylised contrast curve, not a physical result of the studio.
- The tourbillon carriage is straight grained.
- Oil droplets are shaded as droplets but do not truly refract.

Sound
- It was checked by measurement and waveform, **not listened to**.
- Tick onsets sit on the beat; at real speed the unlock you see leads the beat by
  about 5–15 ms, less than half a frame.
- In slow motion the three sounds start within 8.4 ms of their nearest frame. Banking
  follows the drop by one frame and has no sound of its own.
- Crown and strap seat silently, so that after crystal and case there is only ticking.

Verification and delivery
- Review was from frames, contact sheets and crops, not real-time viewing of the MP4.
- Live mode renders at lower resolution and 2–12 samples; tested only in a headless browser.
- Capture served three.js 0.170.0 from `node_modules`, not from the CDN the page names.
- `renderAudio()` is not bit-identical between runs: up to 2 steps of 24-bit
  (−132 dBFS), from the order the browser sums its audio graph.
- `tmp/` keeps 6.0 GB of lossless chunks. 3.2 GB of it is obsolete (names starting
  `870deb1a7f` and `7291ce14a9`, from superseded builds). An earlier attempt to delete
  stale chunks was refused by the permission check, so nothing was removed. All of
  `tmp/` can be deleted by hand; the deliverables do not depend on it.
