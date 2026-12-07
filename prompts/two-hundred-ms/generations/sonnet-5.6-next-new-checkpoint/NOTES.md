# 200 Milliseconds

A 60 second film of one like: a thumb on a balcony in Bilbao (21:30, December) to the author's screen in
a Manhattan apartment (15:30, the same instant), in one camera move. Everything is generated in code:
ray-traced GLSL scenes with geometry overlays, a synthesised soundtrack, our own lettering and heart.
The only outside dependency is three.js 0.187.0 from jsDelivr.

**Total shown: 181.363 milliseconds. 7,595 kilometres.**

## Files

| path | what it is |
| --- | --- |
| `two-hundred-ms.html` | the film and the live page, one file |
| `two-hundred-ms.mp4` | 1920x1080, 60 fps, 3,600 frames |
| `budget.json` | every hop: latency, distance, source, film time, counter reading |
| `packet/` | the real request, key and IV, ciphertext, TLS record, a verify script |
| `audio_report/` | loudness, true peak, spectrograms, octave bands, short-term loudness |
| `stills/` | 16 frames taken from the finished video |
| `src/`, `tools/`, `build.mjs` | sources and the render/check tools |

## The latency budget

Light in the fibre uses a group index of 1.4682 (4.897 µs per km). "Estimate" marks figures that are
engineering judgement and not a published number. The counter reads each running total on the exact
frame the hop completes; the page checks this when it loads and `tools/data.mjs` checks it again.

| # | hop | ms | km | running total (ms) | on screen at | source |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Touch controller scan | 6.25 | – | 6.250 | 3.75 s | 240 Hz touch controller: one frame 4.17 ms, plus filtering and bus transfer (about 2 ms) ([link](https://versus.com/en/news/screen-refresh-rate-vs-touch-sampling)) |
| 2 | OS and app: build, encrypt, hand to modem | 10 | – | 16.250 | 12.00 s | Android input dispatch and app handling; Google WALT touch latency method and device figures ([link](https://android-developers.googleblog.com/2016/04/a-new-method-to-measure-touch-and-audio.html)) |
| 3 | 5G uplink: scheduling request, grant, transmit | 11 | – | 27.250 | 14.00 s | Rohde & Schwarz one-way latency on a public 5G network: under 7 ms downlink best case, about 18 ms uplink worst case ([link](https://www.rfglobalnet.com/doc/g-nr-and-lte-latency-analysis-in-a-public-network-part-0001)) |
| 4 | Radio flight to the mast (300 m) | 0.001 | 0.3 | 27.251 | 17.20 s | Speed of light, 299,792 km/s |
| 5 | Backhaul and operator core (12 km) | 1.8 | 12 | 29.051 | 19.30 s | Estimate: gNB processing, aggregation routers and mobile user-plane function |
| 6 | Fibre to the landing station (20 km) | 0.15 | 20 | 29.201 | 19.75 s | Corning SMF-28 Ultra datasheet: group index 1.4682 at 1550 nm (4.897 µs/km) ([link](https://www.corning.com/media/worldwide/coc/documents/Fiber/product-information-sheets/PI-1424-AEN.pdf)) |
| 7 | Submarine terminal, Spain | 0.05 | – | 29.251 | 20.00 s | Estimate: coherent transponder DSP and forward error correction |
| 8 | Atlantic seabed, 6,600 km of glass | 32.323 | 6,600 | 61.574 | 33.75 s | Transatlantic Bilbao (Sopelana) – Virginia Beach system, 6,600 km, 8 fibre pairs ([link](https://www.submarinenetworks.com/en/systems/trans-atlantic/marea/marea-cable-lands-in-spain)) |
| 9 | Submarine terminal, Virginia Beach | 0.05 | – | 61.624 | 34.25 s | Estimate: coherent transponder DSP and forward error correction |
| 10 | Fibre to northern Virginia (400 km) | 2.359 | 400 | 63.983 | 37.00 s | Fibre route estimate Virginia Beach – Richmond – Ashburn, about 400 km, plus routers ([link](https://www.silicon.co.uk/press-release/windstream-wholesale-announces-enhancements-of-two-key-routes-elevating-connectivity-from-ashburn-to-virginia-beach)) |
| 11 | Load balancer | 1 | – | 64.983 | 38.30 s | Google Cloud measurement: slightly over 1 ms to the nearest front end of an external application load balancer; 1 ms taken as its share (estimate) ([link](https://docs.cloud.google.com/compute/docs/load-balancing/optimize-app-latency)) |
| 12 | Application server | 15 | – | 79.983 | 40.50 s | Estimate: session check, rate limit, spam checks and validation in the application tier |
| 13 | Durable database write | 12.1 | – | 92.083 | 43.60 s | Facebook TAO (USENIX ATC 2013): average write latency 12.1 ms in the master region; the flash page program inside it is about 0.22 ms (Micron SLC) ([link](https://www.usenix.org/system/files/conference/atc13/atc13-bronson.pdf)) |
| 14 | Fan-out and push to the open connection | 35 | – | 127.083 | 45.00 s | Fan-out to the author's open connection: measured commit-to-broadcast median of 27–32 ms in a pub/sub service, plus queueing ([link](https://github.com/ebbjs/ebbjs/issues/583)) |
| 15 | Fibre to New York (547 km) | 3.079 | 547 | 130.162 | 46.00 s | Ashburn – New York dark fibre route, 340 miles (547 km), plus routers ([link](https://lightwaveonline.com/network-design/high-speed-networks/article/14033527/www.broadbandtechreport.com)) |
| 16 | New York core and backhaul (15 km) | 1.8 | 15 | 131.962 | 47.00 s | Estimate: gNB processing, aggregation routers and mobile user-plane function |
| 17 | Wait for the phone to listen (DRX) | 20 | – | 151.962 | 48.20 s | 3GPP connected-mode DRX short cycle: wait until the phone next listens (40 ms cycle assumed, average half) ([link](https://arxiv.org/pdf/2204.00834)) |
| 18 | 5G downlink scheduling and transmit | 7 | – | 158.962 | 49.20 s | Rohde & Schwarz one-way latency on a public 5G network: under 7 ms downlink best case, about 18 ms uplink worst case ([link](https://www.rfglobalnet.com/doc/g-nr-and-lte-latency-analysis-in-a-public-network-part-0001)) |
| 19 | Radio flight to the apartment (200 m) | 0.001 | 0.2 | 158.963 | 49.60 s | Speed of light, 299,792 km/s |
| 20 | Phone: modem, OS and app | 9 | – | 167.963 | 51.00 s | Estimate: modem, network stack and app handling of the pushed message |
| 21 | Render and display scan-out | 13.4 | – | 181.363 | 52.50 s | 120 Hz display: 8.33 ms per frame; wait for vsync, render, then scan out down to the heart's row ([link](https://source.android.com/docs/core/graphics/multiple-refresh-rate)) |
| | **total** | **181.363** | **7,594.5** | | | |

How to read the figures:

- This is one plausible, typical trip, not a measurement of one real tap. Radio scheduling, fan-out and
  the phone's listening cycle vary by tens of milliseconds in practice.
- The Atlantic cable follows the real Sopelana to Virginia Beach system (about 6,600 km). No name,
  owner or brand appears in the film.
- The app turns the tapper's own heart red, and shows 42,000, at 14.6 ms (one 120 Hz frame after the
  touch registers), long before any server has heard of it. The film shows that, then follows the real
  request.
- One durable write is counted inside the 12.1 ms database figure; the flash page program itself is
  about 0.22 ms of it, which is what the NAND close-up covers.

## The request is real

`POST /v1/posts/7c21e9a04b/like` to `api.social.example`, sealed as a TLS 1.3 application-data record
with AES-128-GCM (fixed key and IV so every render is identical). The cipher is implemented in the page
and checked against Node's. Those 200 ciphertext bytes are what travel: as charge in the chip (with the
AES round states), as the amplitudes of the radio wavefronts, and as 16-QAM symbols on one channel in
the fibre. The like count in the NAND page is the real binary of 41,999 becoming 42,000.

## Time map

The counter is a pure function of film time: a monotone piecewise-cubic (PCHIP) curve through one knot
per hop plus a few moments inside hops (`budget.json`, `time_map`). Nothing runs backwards, and the
slow-motion factor changes enormously:

| film | what happens | event time (ms) | event time per film second |
| --- | --- | --- | --- |
| 0 – 3.0 s | hover, before the tap | 0 | stopped |
| 3.0 – 4.05 s | touch scan, the local red heart | 0 – 14.58 | 8 to 28 ms |
| 4.05 – 12.0 s | display, board, die, encryption | 14.58 – 16.25 | about 0.2 ms |
| 12.0 – 14.0 s | uplink scheduling | 16.25 – 27.25 | 5.5 ms |
| 14.0 – 17.2 s | the 300 m radio flight (1 µs) | 27.250 – 27.251 | about 0.3 µs (a 3,000,000x slow-down) |
| 17.2 – 20.0 s | backhaul, switching room, shore | 27.25 – 29.25 | 0.2 to 0.9 ms |
| 20.0 – 29.0 s | into the glass, off the coast | 29.25 – 31.60 | 0.06 to 1.1 ms |
| 29.0 – 33.75 s | across the ocean | 31.60 – 61.57 | 5.5 to 7 ms (1,100 to 1,500 km) |
| 33.75 – 43.6 s | landing, Virginia, data centre, flash | 61.57 – 92.08 | 0.1 to 7 ms |
| 43.6 – 52.5 s | fan-out, New York, downlink, scan-out | 92.08 – 181.363 | up to 25 ms |
| 52.5 – 60 s | pull-back to orbit | 181.363 | frozen |

The 1 µs radio flights are the slowest moments of the film and the ocean is the fastest long stretch:
the pulse on the seabed outruns the camera by a wide margin, as it should.

Only the request obeys this clock. The world around it (rain and drips, traffic, water, steam, the whale)
moves at film speed, because at true event time almost all of it would stand perfectly still.

## Scale and honesty, stage by stage

Each stage is its own scene in its own units, so no scene ever needs more range than floating point has.

| film | stage and unit | true to scale | visualised (not light a camera would see) | imagined or compressed |
| --- | --- | --- | --- | --- |
| 0 – 5.2 s | thumb and glass (mm) | ridges 0.47 mm apart with pores, 457 ppi diamond subpixels, 3.4 mm electrode diamonds, droplets | field lines, the controller's scan row | the lighting is a staged macro set |
| 5.2 – 6.8 s | display stack (µm) | layer order, emitter layout, thin-film transistor backplane | layers parted by the dive | focus is pulled as the lens arrives |
| 6.8 – 8.4 s | logic board (mm) | package, solder balls, board features | charge pulses | a generic board, no real product |
| 8.4 – 12.4 s | die (nm) | gate-all-around nanosheets, 13 metal layers from 28 nm pitch upward, copper pillar bumps | dielectric drawn clear, data as moving charge, AES rounds | generic layout, not a real chip |
| 12.4 – 18.4 s | balcony to mast (m) | 300 m path, 3.5 GHz crests 8.57 cm apart near the phone, 8 x 8 element panel | wavefront shells (every 7th crest at distance), beam shape, radome drawn clear | an invented town in the character of the real one |
| 18.4 – 20.3 s | duct, switching room, shore (m) | fibre colours, rack furniture | light pulses in the jackets | distances compressed |
| 20.3 – 23.3 s | inside the fibre (µm) | 9 µm core, 125 µm cladding, 250 µm coating, one LP01 mode with evanescent tail | 1550 nm infrared in false colour, neighbouring wavelengths in neighbouring hues; 96 channels drawn side by side though they share one mode; each symbol a separate pulse, its phase and amplitude drawn as a sideways offset and brightness (ours, the middle one, carries the ciphertext) | symbols shown 13 µm long (a real one is millimetres); carrier crests shown every 4th |
| 23.3 – 24.6 s | cable cutaway (mm) | about 18 mm: gel-filled steel tube, steel strength wires, copper, polyethylene | the section itself | |
| 24.6 – 33.5 s | seabed (m) | cable, repeater housing, pillow lava, sediment with ripples, stones, burrows and brittle stars, siphonophore, fish, whale | the signal as a warm pulse that outruns the camera; the erbium amplifier seen through its housing | **light**: the deep is black, the lens has an imagined lamp and a faint fill; 3,000 km of ocean floor compressed to about 115 m; the whale song's loudness |
| 34.1 – 37.6 s | Virginia (m) | halls, chillers, cooling towers, substation, generator yard, December sun | the buried route as light | 400 km compressed to a few km; the town, its streets and creeks are invented |
| 37.6 – 41.2 s | data hall and server (m, mm) | cold and hot aisles, trays, 1U server, CPU, memory, NVMe drives | light on the cables and board traces | |
| 41.2 – 44.2 s | 3D NAND (nm) | 232 word lines at 45 nm, 120 nm memory holes, charge-trap layers | **18 electrons** drawn as countable points (a real cell holds a few hundred or fewer, and none is visible); charge colour | hole spacing opened to 200 nm; one word line shows the count's bits; where the deck joint and the block trenches fall is chosen to read |
| 45.35 – 49.7 s | Manhattan (m) | sun 8° up in the south-south-west, mast about 185 m from the window | 5G beam and wavefronts | an invented block on a real grid |
| 49.7 – 55.1 s | apartment (m) and pixels (µm) | phone, wooden table, coffee, hand; subpixels switch row by row | scan-out slowed enormously | the pixel close-up reuses the display model |
| 55.1 – 60 s | rise and orbit (m, km) | globe at 20:30 UTC in early December: night over Spain, afternoon over New York | the route as one thread of light | coastlines entered by hand; city lights and clouds are procedural; the climb is far faster than any camera |

## One camera, no cuts: how scales hand over

- Every change of scale is a dive into, or out of, something physically there. The lens passes through
  a layer of real material (glass, polyimide, board laminate, silicon, duct polymer, polyethylene,
  aluminium, mould compound, the glowing organic film, cloud). It closes in from the edges as a solid,
  ragged face, and beyond it a succession of broken faces of the same material comes at the lens, each
  with openings through to the next: crushed stone and sand grains, a circuit board cut across (glass
  bundles seen along and end on, copper foil), round filler in black moulding compound, rolled steel,
  amber film, cable sheath, the layers and channels of a memory stack. They are matte, lit by one raking
  light and blurred by the same sub-frames as the rest. There are no cross-dissolves. These insides are
  a visualisation: their scale is chosen to read.
- The apartment window and the pull-back through it are portals: the next scene is drawn through the
  physical opening, in matching camera space, until the lens crosses the plane.
- The dive from the apartment into the author's pixels and back out is one logarithmic zoom to a single
  spot on the heart's edge, so the speed is continuous across the three scenes involved.
- Precision: each scene has its own origin and unit (nm to km), the camera is posed in that unit, and
  motion-blur sub-frames never straddle a hand-off. Depth is analytic from the ray tracer, so there is
  no depth buffer to z-fight; overlays are depth tested against the tracer's own distance.

## Picture

- Rendered at 2880x1620 (1.5x) and downscaled with a Mitchell filter to 1920x1080.
- 6 to 20 jittered sub-frames per frame for motion blur and antialiasing (180° shutter; shorter over
  Virginia, over the first seabed crest, up the mid-ocean ridge and on the final climb, so ground detail
  survives the speed; longer on the dive between the processor's solder balls).
- No strobing: `tools/motion.mjs` decodes the finished MP4 and counts brightness flashes in the whole
  frame and in each ninth of it (limit: three in any second). Two places needed help: the processor's
  solder balls are shown satin where they pass close to the lens, and the exposure eases down half a
  stop while we fly in at the apartment window.
- Continuity: every shot boundary was stepped through frame by frame in the finished file.
  `tools/motion.mjs` also lists one-frame changes that stand out from their neighbours; the nine left are
  all the lens meeting or leaving a face of material close up.
- Gather depth of field at macro scales, restrained bloom, AgX tone mapping, fine deterministic grain.
- Counter, captions and labels are drawn on a 2D canvas with the system font; the heart is our own path.
- Determinism: `renderAt(t)` depends on `t` only. `tools/determinism.mjs` renders one time from every
  scene in film order, shuffled, and in a fresh page, and compares the pixels.

## Sound

All synthesised in JavaScript in a worker (no samples, no speech): piano, mallet, bell, pad and bass
instruments, filtered-noise beds, rain drips, a distant tram, wordless voices, a whale, fans and a
two-note notification chime. The score is original, in D major at 96 BPM, and resolves to the tonic on
the downbeat at 52.5 s as the pixel turns red.

**Designed to be easy on the ears:**

- Consonant D major writing with a short rising motif; effects are unpitched or tuned to the key.
- Every sound fades in and out over at least a few milliseconds. No raw square or sawtooth waves.
- Everything but the big moments is high-passed; the master has a 31 Hz high-pass and a fourth-order
  low-pass at 13 kHz.
- Reverbs for space, nothing hard-panned for long.

**Measured on the finished film's own AAC track** (full files in `audio_report/`):

| check | result | brief |
| --- | --- | --- |
| integrated loudness | -14.0 LUFS | -14 LUFS ±1 |
| true peak | -1.7 dBTP | at or below -1 dBTP |
| largest short-term rise within 1 s | 2.4 dB (at 6.0 s) | no more than about 8 dB |
| narrow tones above 2 kHz held over 0.5 s | none | none |
| DC offset, full-scale samples, edges | DC under 1e-6, 0 samples at full scale, first and last samples silent | no DC, no clipping, no clicks |
| left/right correlation, mono fold-down | correlation 0.87; -0.3 dB folded to mono | works in mono |

Octave bands (dB re full scale, mono, long-term):

| Hz | 63 | 125 | 250 | 500 | 1k | 2k | 4k | 8k | 16k |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dB | -27.3 | -23.1 | -23.9 | -21.2 | -21.1 | -28.4 | -38.1 | -49.1 | -63.8 |

Read against pink noise (which is level from band to band): the mix is level from 125 Hz to 1 kHz, the
63 Hz band sits about 6 dB under it (the bass supports and does not boom), and above 1 kHz it falls away
on purpose, so the top stays quiet at any playback volume. That makes it warmer than pink, not brighter.

**What the spectrogram showed, and what was changed:** the first renders had thin vertical ticks from the
piano hammer and mallet noise, a bright tap burst, and high bird-like bells that left horizontal lines
above 2 kHz. The noises were darkened and given slower attacks, the bells moved down, and the top was
low-passed harder. In the final spectrogram the horizontal lines are the score's own notes and their
harmonics (above 2 kHz none holds for half a second), the soft upright bands are the whooshes of the
dives, and a spike detector finds no clicks.

These are measurements and design choices. Nobody has listened to the film yet.

## Live page

Open `two-hundred-ms.html` (it needs the network once, for three.js). A thin bar shows loading, then
**Click to play**. The shaders for the opening 18 seconds are compiled before that line appears; the
rest compile in the background, two at a time in film order, while it plays. If a machine ever compiles
slower than the film advances, picture and sound hold together until it catches up.

| key / action | effect |
| --- | --- |
| click, Enter | play |
| E | explore mode on / off (also starts at the end of the film) |
| 1 – 9 | jump to a stage |
| drag / wheel | orbit / zoom around the current stage |
| click a hop | its latency, distance and source |
| scrubber, ← → (Shift: fine) | move through the film |
| Space | pause / play |
| T | replay from the start |

Playback renders at a per-scene internal resolution and eases it down if frames run long. Paused frames
are redrawn at full resolution with several sub-samples.

Measured on this machine (RTX 3090, Edge, 1920x1080 output, empty shader cache, as a first-time visitor):

- **Ready in 11 to 15 s** (limit 20 s), the spread depending on what else the machine was doing.
  Compiling every shader finishes 44 to 56 s after load began.
- **Playback 51 to 55 fps** in every 5 s window of the film (95th percentile frame 19 ms in all but one
  window of one run), playing the moment the page is ready: no frame over 100 ms and no pause for a
  shader. The last background shader arrived 5 to 13 s before the film needed it, so a machine that
  compiles much more slowly than this one would hold briefly there.
- Windows' D3D compiler is the load-time cost. The heaviest shaders were rebuilt so each large function
  has a single call site (identical pictures, checked pixel for pixel), which took the apartment's
  compile time from 24 s to about 5 s and the seabed's from 17 s to 6 to 8 s.

Slower GPUs get a lower internal resolution automatically; these figures are from one fast card.

## Render commands

From this folder (Windows, Node 25, ffmpeg 8.1, Microsoft Edge; `npm install` once for
`playwright-core` and `three`):

```
node build.mjs                      # src/ -> two-hundred-ms.html
node tools/data.mjs                 # budget.json and packet/, with checks
node tools/render.mjs               # film: queues its own GPU turns, resumable in 2 s segments
node D:/demos/_gpu/turn.mjs --name two-hundred-ms -- node tools/deliver.mjs        # probe, stills, review sheets, audio_report/
node D:/demos/_gpu/turn.mjs --name two-hundred-ms -- node tools/determinism.mjs    # same time, same picture
node tools/motion.mjs               # flashes, sudden steps and frozen runs in the MP4 (decode only)
node D:/demos/_gpu/turn.mjs --name two-hundred-ms -- node tools/live.mjs           # load time and frame rate
```

`tools/capture.mjs` drives Edge with `playwright-core`, checks that WebGL is on the NVIDIA GPU
(`WEBGL_debug_renderer_info`), calls `renderAt(frame / 60)` for every frame and pipes raw pixels into
ffmpeg (libx264 High, yuv420p, CRF 15.5). Segments are joined with `-c copy` and the soundtrack from
`window.renderAudio()` is added as AAC-LC 320 kb/s, 48 kHz stereo, `+faststart`.

The film is 30 segments of 120 frames. On this machine (RTX 3090, shared with three other builds) a
segment takes 55 to 122 s, about 40 minutes of GPU turns for the whole film, plus a few seconds to
synthesise the audio and join it all. The slowest single frame in a turn is its first, which includes
shader compilation.

## Build time

About 16 and a half hours of wall-clock time, from 20:21 on 6 December 2026 to just before 13:00 on
7 December (US Central). That includes time waiting in the shared GPU queue.

## Where it is weakest

- The author's apartment is the least photographic stretch: the hands and the figure read as soft,
  smooth models, which is why they are kept small, partial or out of focus.
- The high views of Virginia and Manhattan can read as very detailed models: buildings repeat.
- Nobody has listened to the soundtrack; it is checked by measurement only.
