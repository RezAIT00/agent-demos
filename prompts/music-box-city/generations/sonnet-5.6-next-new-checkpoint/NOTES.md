# Music Box City

A 45 second film and live page: a city built on the brass cylinder of a music box. One pluck tower per
note plays a 50 tooth comb, and the last pull-back finds the box on a child's windowsill at dusk.

## Files

| File | What it is |
| --- | --- |
| `music-box-city.html` | The whole thing in one file. Only external dependency: three.js 0.170.0 from jsDelivr via an import map. |
| `music-box-city.mp4` | 1920x1080, 60 fps, 45.000 s, H.264 High, AAC-LC 48 kHz stereo. |
| `score.json` | Every note: time, frame, tooth, pitch, tower id, tower position. |
| `stills/` | 12 frames cut from the finished MP4. |
| `build/` | Source modules (`src/`), bundler, capture and check scripts. |

## Scale and layout

Everything on the cylinder is in "citizen metres" (1:10,000). Cylinder 1000 m long and 400 m across,
gravity toward its axis. Comb teeth 18 m wide, 5 to 8 m thick, 2 m gaps, 150 to 400 m long. People
1.7 to 1.8 m, trams about 15 m.

**Height law.** Nothing built on the cylinder rises above 40 m (`ROOF_MAX` is 38.8 m), except the pluck
towers, whose steel picks reach exactly 55 m. A tooth tip rests with its underside at 46 m and is
released after being lifted 9 m, so only a tower can ever touch the comb.

50 ring streets run round the cylinder, one under each tooth, each signed with its note ("G4 Ring").
Avenues, markets, a canal with locks, parks, a stone-and-brass old quarter and glass-and-timber
terraces fill the blocks between them.

## How the score drives everything

* The tune is an original waltz in D minor (3/4, about 113 bpm) with a Picardy ending, written for
  this comb: 202 notes on 50 teeth, with repeated teeth where a pitch comes back too quickly.
* The score becomes geometry. Axial position of a tower = pitch (its tooth). Angle round the cylinder =
  moment. So 202 notes are 202 towers.
* Release times are not scheduled separately: they are detected from the cylinder's rotation `S(t)`,
  the instant each pick passes the release point. The same note record drives the tooth's bend and
  vibration, the spire's flex and dust, the lantern flare, the street's light pulse and the sound.
* `S(t)` includes the gentle start and the spring running down (ritardando from 37.5 s, stop at 43.9 s),
  so sound and picture slow together. Releases are aligned to the 60 fps grid.

## Sound

All synthesised offline in JavaScript, seeded, no samples. Each tooth is a clamped-free beam
(partials 1, 6.27, 17.55, 34.39, each with its own decay), with a pick tick, a slight buzz when a
ringing tooth is touched again and a little detune. Two perspectives of one performance are mixed by
where the camera is: **citizen scale** (bedplate and case resonance, long reverb, spire creaks, window
rattles, crowd murmur, birds) and **room scale** (small dry music box, snow-muffled room, ticking
clock). Governor whirr, gear clicks, spring ratchet and the stop lever complete it.

## Mechanism

Great gear on the cylinder, gear train and worm to a governor fan turning 20 times a second at
governed speed, spring barrel turning at a third of the cylinder's rate, ratchet, and a stop lever
that catches the fan at the end. Meshing wheels turn in opposite directions at their tooth ratios,
all computed from the cylinder angle.

## Rendering

* **Materials.** Textures are generated on the GPU at load (albedo, normal, roughness, occlusion).
  Blued steel has its own temper colours, grinding marks and long anisotropic highlights. Windows use
  interior mapping, so lit rooms have depth without geometry.
* **Precision and two scales.** The room (tens of thousands of metres in citizen units) and the box
  interior are drawn in separate passes with their own depth ranges, so the city keeps its depth
  precision. Shadow cascades are snapped to whole texels. Cylinder rotation is one matrix.
* **Look.** HDR, three soft shadow cascades, screen-space ambient occlusion, restrained bloom, aerial
  haze, ACES tone mapping, depth of field only at room scale, deterministic sub-frame motion blur on
  vibrating teeth and the governor, subtle grain. Film frames are rendered at 2880x1620 and
  downsampled to 1080p.
* **Perspective blend.** One continuous camera spline, no cuts. How far the camera is from the
  cylinder sets fog, depth of field, level of detail and the audio crossfade. From inside the box the
  bedroom is hazed into a dusk sky (its glow stars and lamp are real objects far off), and the haze
  clears as the camera rises through the glass lid.
* **Determinism.** `renderAt(t)` poses everything from `t` alone. `build/determinism.js` renders
  frames in scrambled order and on a fresh page and compares pixels.

## Live page

Open `music-box-city.html` (a double-click is enough; it needs the network once for three.js) and press
**Click to wind**.

| Control | Action |
| --- | --- |
| click | wind the box and play the film |
| `E` | leave the film and explore (also happens when it ends) |
| drag | orbit |
| wheel | zoom from the bedroom down to a street on the turning cylinder |
| right-drag or Shift-drag | travel along the city |
| `W` | wind and play the tune again |
| `T` | replay the film |
| `Space` | pause |

Near the surface the camera rides with the cylinder, settles into a ring street and stays out of the
buildings. If the frame rate drops, the live page lowers its internal resolution (never the film).

## Render hooks

`music-box-city.html?render=1` shows no UI and provides `window.ready`, `window.renderAt(t)` (0 to 45 s)
and `window.renderAudio()` (48 kHz stereo float WAV as an ArrayBuffer).

## Reproducing the render

Needs Node, Chrome, ffmpeg and Python with numpy. On this machine every command that opens WebGL or
encodes goes through the shared GPU queue (see below):

```
cd build
npm install
node build.js                                  # src/ -> ../music-box-city.html
Q="node <agent-skills>/skills/gpu-turns/turn.mjs --name music-box-city --"   # Git Bash
$Q node audio.js                               # audio.wav and ../score.json
for f in $(seq 0 300 2400); do $Q node capture.js $f; done      # one turn per chunk
$Q node capture.js --mux                       # -> ../music-box-city.mp4
$Q python review.py stills
```

Capture drives the installed Chrome headless on the GPU (`--use-angle=d3d11`), checks the renderer
string, calls `renderAt(frame/60)` for frames 0 to 2699, reads the pixels back and pipes them into
ffmpeg (`libx264`, High, yuv420p, CRF 16, `-threads 8`, `+faststart`). Audio is muxed as AAC-LC
320 kb/s. Chunks of 300 frames are kept in `build/chunks/`, so an interrupted capture resumes; they are
discarded automatically if the HTML changes. For the two late fixes (glass lid, first needle's tip)
only the chunks that `verify_chunks.js` or a pixel comparison showed as changed were rendered again.

Checks: `node determinism.js`, `node collide.js 0 45` (camera against geometry), `node live.js`
(ready time, frame rate, controls), `python audio_check.py` (onsets against `score.json`, clicks,
dropouts), `python spectrogram.py`, `python review.py sheet` and `python review.py motion`.

## Measured results

**Video** (`ffprobe`): H.264 High, yuv420p (bt709, limited range), 1920x1080, 60 fps, 2700 frames,
45.000 s, x264 CRF 16, `moov` before `mdat`; 253.9 MB. Audio AAC-LC, 48 kHz, stereo, 320.8 kb/s.

**Loudness** (ffmpeg `ebur128` on the MP4): -14.0 LUFS integrated, true peak -1.9 dBTP, LRA 2.5 LU.

**Score:** 202 notes, 202 towers, all 50 teeth used, 112.94 bpm.

**Audio against `score.json`:** every release falls on the 60 fps grid; the pick tick lands a median
0.17 ms (90th percentile 0.33 ms) after its score time (199 notes measurable this way); 201 of 202
notes show a clear rise at their own fundamental (the exception is a re-struck G3 still ringing).
No clipped samples, no silent gaps. `build/spectrogram.py` draws the spectrogram with the notes on top.

**Live page** (headless Chrome, RTX 4070 Ti, 1920x1080): ready in 12.1 s; film 124 to 190 fps average
per 5 s (95th percentile frame time 11 ms or less); explore 181 fps; click, `T` and `E` behave; no
page errors.

**Determinism:** eight times rendered in scrambled order and on a fresh page gave identical pixels.

**Camera:** `collide.js 0 45` reports no geometry in the way.

**Video review:** one frame per second inspected by eye; `review.py motion` finds no isolated jumps;
the final second holds still apart from snow and grain. The review caught a pop where the camera
passes through the glass lid (39.27 s); the pane now thins as the lens reaches it.

## Shared machine

This PC was shared with other builds. It crashed at about 22:10 during this session. From then on
renders and encodes went through the machine-wide GPU queue (`gpu-turns`), one job at a time, with
ffmpeg capped at 8 threads.

## Build time

Wall clock from the first instruction (2026-12-04 21:30 local) to the finished deliverables:
**5 h 59 min** (21:30 on 4 December to 03:29 on 5 December). That includes the 22:10 crash interruption and the waits for turns on the shared GPU queue.
