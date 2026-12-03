# Ten Thousand Years, One Spot

A 60 s, 1920x1080, 30 fps locked-off timelapse of one river bend: primeval forest, wooden
village, medieval town and cathedral, industrial city, modern towers, future arcologies with a
space elevator, ruin, and forest again. One continuous shot, no cuts. Picture and sound are
generated entirely in code.

## Deliverables

| file | what it is |
| --- | --- |
| `ten-thousand-years.html` | single self-contained film; only dependency is three.js 0.170.0 from jsdelivr (import map) |
| `ten-thousand-years.mp4` | rendered from that HTML, with the soundtrack from `renderAudio()` |
| `capture.mjs`, `package.json` | deterministic, resumable capture |
| `stills/` | 8 frames taken from the finished MP4, one per era (`01_primeval_forest` ... `08_forest_return`) |
| `src/`, `build.mjs` | modular source; `build.mjs` concatenates it into the HTML |
| `tools/` | development helpers (test frames, determinism, live-mode smoke test, review sheets) |

Opened normally, the page shows a click-to-start overlay and then plays live, in sync with its
soundtrack, and loops. Hooks: `window.renderAt(t)`, `window.renderAudio()` (60.000 s, 48 kHz
stereo 16-bit WAV as ArrayBuffer), `window.__SCENE_READY__`.

## Render commands

```
npm install
node build.mjs          # src/*.js -> ten-thousand-years.html
node capture.mjs        # 3840x2160 per frame, lanczos to 1080p, x264 High CRF 17, AAC 256k
node capture.mjs --fresh        # ignore finished segments and start over
node tools/shot.mjs --ss=2 20 44   # test frames into work/shots
node tools/determinism.mjs      # same t gives the same image in any order and across sessions
node tools/live.mjs             # smoke test of live mode
sh tools/review.sh              # review frames and contact sheets from the MP4
```

`capture.mjs` renders in segments of 150 frames into `work/capture`. Finished segments are
reused while the HTML and encoder settings are unchanged. Each frame goes
`renderAt` -> `readPixels` -> HTTP POST (random 4xxxx port) -> ffmpeg stdin. Segments are joined
without re-encoding and the WAV is muxed in.

The brief named a work folder under another Windows account that this session cannot write to, so
the project lives in this folder instead.

## Machine and browser

- NVIDIA GeForce RTX 4070 Ti through ANGLE / Direct3D 11 (the capture refuses a software renderer).
- Playwright's Chromium headless shell (`chromium_headless_shell-1223`) from
  `%LOCALAPPDATA%\ms-playwright`, driven by `playwright-core` 1.49.1. The installed Edge exited
  immediately when launched by this playwright-core version, so it was not used.
  `TTY_BROWSER=<path>` overrides the choice.

## How it is made

- **One schedule per vertex.** All architecture is batched geometry in which each vertex carries
  its build window, reveal height, death time and death style (sink, crumble, topple, vine
  dissolve, hinge, and a whole-building swallow used by the cathedral). Buildings rise behind a
  clipping plane with scaffolding and cranes, and every frame is a pure function of `t`.
  Dissolves eat from the top down so that upper parts are not left hanging.
- **Bounded shader output.** Every scene shader's colour is clamped. Without it one multisample on
  a sliver triangle could go far negative and survive the resolve as a white square.
- **Materials** are procedural in one shader: thatch, timber framing, tiles, slate, ashlar,
  brick, gothic stone, stained glass, curtain wall, arcology skin, neon, lamps, cloth.
- **Vegetation**: tens of thousands of instanced conifers, broadleaves and grass tufts with wind
  sway, felling, regrowth and brief season pulses (gold, bare, snow).
- **Water**: planar reflection, flow-aligned ripples, glitter lane, wakes, flood rise and fall,
  ray-marched mist.
- **Light**: one fixed sun (about 8 degrees, behind left), two static 4096 shadow cascades,
  scrolling cloud shadows, aerial perspective, a cube map for the glass towers.
- **Post**: tilt-shift blur in the top and bottom bands, 7-level bloom, ACES, grade, vignette,
  grain.
- **Deer**: signed-distance modelled body, skinned on the CPU with two-bone leg IK. Its drinking
  transform at t=0 and at the end of the film is numerically identical (`window.__deerState`).
- **Sound** (`src/92_audio.js`): an additive felt-piano C3 with inharmonic partials, hammer noise
  and sympathetic resonance, struck at 0, 8, 16, 24, 32, 40, 48 and 55 s; era layers keyed to the
  same beat table as the picture; a look-ahead limiter. The piano never plays another pitch.
  Bells, whistles and drones in the ambience have their own pitches, chosen around C and G.

## Timings

Measured on the machine above while other agents were using the same GPU, so runs vary.

| what | time |
| --- | --- |
| final full capture, 1800 frames at 3840x2160 down to 1080p | 208.9 s wall |
| of which the 12 render segments (render, read back, upload, encode) | 196.2 s, 101-121 ms per frame |
| earlier full captures during review passes | 218 to 290 s |
| scene load in the browser | about 4 to 12 s |
| soundtrack synthesis (`renderAudio()`) | about 6 to 12 s |
| live mode, one 1920x1080 frame | 12 to 27 ms (about 37 to 80 fps) |
| total build time, start to finished deliverables | about 2 h 8 min wall clock |

## Checks run on the final build

- `ffprobe`: H.264 High (level 4.2), yuv420p, 1920x1080, 30 fps, 1800 frames, 60.000 s; AAC LC
  48 kHz stereo, about 262 kbps, 60.000 s (a raw decode shows 512 samples of AAC end padding);
  `moov` before `mdat`.
- Audio from the MP4: -16.3 LUFS integrated, LRA 8.6 LU, true peak -1.5 dBFS, no clipped samples,
  loudest around 42 s, near silence at 53-54 s, river returns from 55.3 s and birdsong from
  56 s. The piano onsets
  at 8, 16, 24, 32, 40, 48 and 55 s measure within 6 ms of target; the first starts at 0 s.
- `tools/determinism.mjs`: identical images in any frame order and across browser sessions.
- All 1800 frames scanned in the HDR buffer for negative, huge or non-finite values: none.
- Deer pose and position at t = 0, 58, 59 and 59.97 s: identical.
- Review frames from the MP4 every 4 s and at each era transition.

## Known weaknesses

- It reads as a detailed miniature more than a photograph. Buildings are simple procedural
  volumes with shader detail, flat-looking at 100% zoom, especially the low modern blocks, the
  near-bank houses and the boats.
- Half-built structures can show hollow interiors during a construction reveal; the stone bridge
  piers at about 17 s look like open boxes in the water for a moment.
- People, carts and cars are only a few pixels tall; their timelapse streaks are a few
  semi-transparent trailing copies, not true motion blur.
- Moss and vines in the ruin era are a noise mask on the surfaces, so on thin parts such as the
  bridge towers they read as dark and green blotches more than as individual plants.
- Collapses are staged with topple, sink and dissolve shaders plus dust, not rigid-body fracture.
  Dissolving towers shed a few detached speckles for some frames.
- The deer is small in frame (the camera is 40 m up with a 35mm lens), so its ear flick is subtle.
- Glass towers reflect a single cube map, so they do not reflect each other precisely.
- From the modern era to the ruin, tower shadows cover much of the foreground bank, leaving a few
  hard-edged lit patches. This follows from the fixed low sun but looks graphic.
- The ambience is synthetic (birds, voices and cowbells especially). The mix was checked with
  level measurements, waveform and spectrogram only; nobody has listened to it by ear yet.
- `renderAudio()` repeats exactly within one page load; between page loads samples differ by up to
  3 steps of 16-bit (about 80 dB below the signal).
- Live mode was smoke-tested in a headless browser only, not in a visible desktop window.
