# World Slices XL

A floating disc world 4.5 km across, cut into eight wedges that breathe apart and together above a
sea of clouds. One country per wedge, clockwise: Japan, Egypt, Iceland, Brazil, United States, India,
Australia, Kenya. Everything is generated in code at true size (people about 1.75 m, wedges 600 m
thick). The flight has a soundtrack, synthesised in the page. No model, texture or audio files are
loaded; the only external dependency is three.js 0.180.0 from jsDelivr, through an import map.

## Files

| Path | What it is |
|---|---|
| `world-slices-xl.html` | the explorable world, one self-contained file |
| `world-slices-xl.mp4` | the 100 s flight, 1920x1080, 30 fps, with sound |
| `audio/` | `soundtrack.wav` (24-bit 48 kHz master), its render report and a spectrogram |
| `stills/` | PNG frames taken from the finished video |
| `src/` | source: layouts, terrain, renderer, models, one module per country, camera, `audio/` |
| `tools/` | build, render, sound and check scripts |

## What is in it

- **Each wedge** has its landmark, a living town or district, farmland or wilderness and wildlife:
  Fuji, pagoda, shinkansen viaduct over mirrored paddies, torii in a lake, bamboo and an onsen;
  pyramids, Sphinx, the Nile with feluccas, a mud-brick village and a camel caravan; glacier, black
  beach and stacks, waterfall with rainbow, geyser and turf farms; Sugarloaf and its cable car,
  Christ on Corcovado, rainforest, favela and Copacabana; the canyon, watchtower, mules, rafts and
  condors; the Taj with its pool and gardens, the Yamuna, a market town and kites; the Opera House,
  Harbour Bridge, ferries, towers, outback and Uluru; savanna, a river crossing, a Maasai village,
  a safari truck and a balloon.
- **Cut faces** are two flat radial sections and the curved rim per wedge, each with its own geology,
  darkening to glowing mantle. Water that meets a face shows its column.
- **Buried secrets**, one per wedge: a hot-spring pocket (Japan), a painted tomb (Egypt), a Viking
  ship in a lava cave (Iceland), a reef with a turtle (Brazil), fossils (United States), a stepwell
  (India), a water column with fish and jellyfish (Australia), an aardvark burrow (Kenya).
- **The core**: a molten sphere in the central opening that lights the inner faces from below, with
  embers and heat shimmer.

## Key techniques

- **Scale and coordinates.** Each country is laid out in wedge-local metres (x outward, z clockwise).
  Geometry is stored with the disc closed and pushed outward in the vertex shader, so the 50 s
  breathing (40 to 90 m gaps) costs one uniform.
- **Terrain.** A 4096x4096 heightfield generated in web workers, with normal and sun maps derived on
  the GPU. Each wedge is a morphing quadtree (CDLOD) with skirts. Eight splat channels per country
  pick procedural materials (rock, sand ripples, grass, snow, soil, paving) that fade detail by
  pixel footprint.
- **Level of detail and culling.** Instanced sets are sorted into spatial cells and frustum culled
  per cell. Plants, props, people and animals have several levels with dithered cross-fades, so
  nothing pops. Fine geometry exists only near the camera. Blade grass follows the viewer in three
  rings.
- **Materials.** One physically based shader family with about fifty procedural surfaces (brick,
  roof tile, ashlar, marble inlay, glass towers with lit floors, thatch, hide, sail, lantern).
  Leaves are alpha-tested atlases painted at load.
- **Life.** Every person, animal, vehicle, boat and bird is a pure function of time. Standing figures
  animate in the vertex shader; travellers are written into dynamic instance buffers.
- **Water.** A separate pass with a copy of the scene: refraction with depth tint, Fresnel,
  screen-space reflection, moving normals, foam, surf and boat wakes; aquarium sections on the cut
  faces; falling sheets and mist at the rim.
- **Light and post.** Golden-hour sun, four shadow cascades, screen-space ambient occlusion, aerial
  perspective, HDR with ACES tone mapping, restrained bloom, 4x MSAA, grain. Reversed-Z depth. In the
  live page only, shaded surfaces within about 30 m of the viewer get extra fill light, so zooming into
  a shadowed wall does not go black; the video does not use it.
- **Antialiasing in the video.** Every frame is rendered at 3840x2160 and filtered down to 1920x1080
  on the GPU (tone-mapped before averaging).
- **Flight path.** Keyframes for camera position, look target and field of view, each convolved with
  a Gaussian in time; the resulting yaw and pitch are smoothed a second time to take out whip pans.
  Velocity and acceleration are continuous, and the horizon stays level apart from a bank of at most
  9 degrees into turns. A few shots are keyed relative to a moving subject (felucca, elephant herd).
  `tools/check.mjs` samples the path against terrain, vegetation, buildings and cut faces, and reports
  turn rate and bank.

## Sound

Everything you hear is computed in code and played through the Web Audio API: no audio files, samples,
downloads or services. `window.renderAudio()` walks the flight's own camera path, renders 100 s in an
`OfflineAudioContext` (48 kHz stereo) and masters the result.

- **A soundscape per country**, made from what is in that slice and crossfaded by where the camera
  looks. Japan: frogs in the paddies, streams, lake, bamboo, onsen steam, station and shrine crowds,
  temple bell, pagoda chimes, the bullet train. Egypt: sand wind, the Nile, market and village, camel
  bells, felucca sail and creak. Iceland: cold wind, waterfall, rapids, shingle surf, glacier crack,
  geyser, sea birds, sheep. Brazil: cicadas, forest birds and monkeys, surf, traffic, samba, cable
  car. United States: canyon wind, rapids, river, campfire, mules, hawk and raven with an echo off
  the walls. India: bazaar and street voices, traffic, temple bells, peacock, koel. Australia: water
  on the quays, ferries, metro, traffic, gulls, outback wind, kookaburra. Kenya: grass wind,
  crickets, the river crossing, hooves, hippos, balloon burner, elephants, lion.
- **Sources follow the picture.** Each gets louder as the camera nears, pans to its side of the frame
  and steps back when it leaves the frame; trains, boats, vehicles and herds are followed every
  frame. The geyser erupts on the same cycle as its particles.
- **Cut faces.** A deep slice lands on the exact frame each face passes (24 in the flight), and the
  rest ducks for a moment. The buried secrets have their own sounds.
- **Motion.** A wind rush follows the camera's speed on the fast legs, over a rumble and lava at the
  core.
- **Score.** Original slow pads with a few bell notes, a choir and heartbeat building into the core,
  and a resolve to D over the last overview, kept under the world.
- **Mix.** Gentle low cut on beds and sources, a synthesised convolution hall, loudness set to -14 LUFS
  (ITU-R BS.1770) and a 4x true-peak limiter, all in code.

On the live page sound starts with the first click or key and `M` mutes. It follows the camera
wherever it goes (country beds, sources, wildlife, a slice when you pass a face, calm chords); on the
guided flight the cues land on the flight's timeline. The live page synthesises its sounds in a Web
Worker, so the picture does not wait for them.

For two renders to match bit for bit, the offline graph never sums more than two inputs at one node
(Chrome adds inputs in no fixed order), holds every node until the end, uses plain delay taps rather
than a feedback loop, and lets every one-shot end on silence.

**Final soundtrack, measured** (`node tools/audio.mjs check`, ffmpeg `ebur128=peak=true`)

| | WAV master | AAC in the MP4 |
|---|---|---|
| integrated loudness | -14.0 LUFS | -14.1 LUFS |
| true peak | -1.9 dBTP | -1.8 dBTP |
| loudness range | 7.1 LU | 7.2 LU |
| format and length | 24-bit 48 kHz stereo, 4,800,000 samples, 100.000 s | AAC-LC 320 kb/s, 48 kHz stereo, 100.000 s |

- Sound is present from 0.001 s. No sample reaches full scale, DC is below 0.00002, a sample-level
  scan finds no clicks or dropouts, and the track starts and ends on zero.
- Three slices checked against their frames (509, 1531, 2671): each found within 0.1 ms.
- The score sits under the rest of the mix in every 2 s window (9.7 dB under in the median one).
- `renderAudio()` gives bit-identical results on repeated runs.
- `audio/spectrogram.png` shows the layers changing at the cuts and cues.
- The mix was balanced with meters and spectrograms only. Nobody has listened to it yet.

## Live controls

| Input | Action |
|---|---|
| drag | orbit |
| right, middle or Shift drag | pan |
| wheel | zoom toward the cursor, from the overview down to 2 m above the ground |
| `1` to `8` | fly to Japan ... Kenya |
| `0` | overview |
| `C` | fly down a gap to the core |
| `F` | free flight: WASD or arrows, `Q` down, `E` or Space up, mouse look, Shift faster; `F` or Esc leaves |
| `T` | guided flight |
| `H` | show or hide the hint panel |
| `M` | mute or unmute (sound starts on the first click or key) |

Any input hands control back to the viewer.

`world-slices-xl.html?render=1` removes the interface and exposes `window.ready`,
`window.renderAt(t)` for t from 0 to 100, and `window.renderAudio()` (the whole soundtrack as an
`AudioBuffer`).

## Build and render

```
npm install
node tools/build.mjs                  # src/ -> world-slices-xl.html
```

The video is rendered in installed Chrome on the real GPU through playwright-core, one `renderAt` call
per frame (t = frame / 30), pixels piped into ffmpeg. This machine was shared with other builds, so
every browser and encode job went through a shared GPU queue, with ffmpeg capped at 8 threads:

```
node <agent-skills>/skills/gpu-turns/turn.mjs --name world-slices-xl -- node tools/render.mjs 0 500
  ... one call per chunk of 500 frames, up to 2500 3000
node <agent-skills>/skills/gpu-turns/turn.mjs --name world-slices-xl -- node tools/render.mjs --join
```

Without the queue, drop the wrapper and keep the `node tools/render.mjs ...` part. Encoder settings:
`libx264 -preset slow -crf 16 -maxrate 60M -bufsize 75M -profile:v high -level 4.2 -pix_fmt yuv420p
-g 60 -threads 8`, BT.709, `+faststart`. The rate cap keeps the stream inside level 4.2. The segments
carry no audio; the soundtrack is muxed in afterwards without touching the picture:

```
node <agent-skills>/skills/gpu-turns/turn.mjs --name world-slices-xl -- node tools/audio.mjs render --twice
node tools/audio.mjs mux      # -c:v copy, AAC 320k 48 kHz stereo, +faststart
node tools/audio.mjs check    # ebur128, streams, slice timing, audio/spectrogram.png
```

Other tools: `node tools/stills.mjs` (cuts `stills/` from the finished video), `node tools/render.mjs
--verify` (determinism), `node tools/check.mjs 0.05` (camera clearance), `node tools/live.mjs <outdir>
[--cdn]` (drives every live control and measures frame rate), `node tools/shots.mjs <views.json>
<outdir>` (test views). `check`, `live`, `shots` and `render` open a browser, so they went through the
queue too.

## Measurements

Taken on Windows 11, RTX 4070 Ti, i7-13700K, installed Chrome (WebGL on the NVIDIA GPU through
D3D11, not SwiftShader).

**Video** (`ffprobe` and a full decode)

- H.264 High, level 4.2, yuv420p, 1920x1080, 30 fps, 3000 frames, 100.000000 s, with AAC 48 kHz
  stereo audio, 100.000000 s; `+faststart`
- 726,452,739 bytes (726 MB); video 57.8 Mbit/s
- `ffmpeg -v error -i world-slices-xl.mp4 -f null -` reports nothing
- frame-to-frame difference trace: no isolated spikes
- adding the sound left the video stream byte-identical (same stream MD5 before and after)
- render time about 0.53 s per frame, six chunks of about 4.5 minutes of GPU each, plus queue waits

**Live page** (`tools/live.mjs --cdn`, 1920x1080, vsync off, sound on)

- ready after 12.7 s, three.js from jsDelivr included
- 55 to 95 fps in the sampled windows (auto-orbit, all eight countries on arrival and zoomed in,
  overview, free flight, guided flight); lowest 44 fps, in the middle of the core dive
- slowest sampled frames: 84 ms (first flight to Japan) and 68 ms (once on the guided flight), all
  others 35 ms or less
- measured separately, the first click costs one frame of about 0.15 s while the sound sets up, then
  41 fps over the next 2 s and 51 to 58 fps after that
- sound is off until the first input, runs after it, and `M` takes the output to silence and back
- drag orbit, pan, wheel zoom, `1` to `8`, `0`, `C`, `F` and `T` exercised; no console errors or
  warnings

**Camera** (`tools/check.mjs 0.05`): no intersections with terrain, vegetation, buildings or cut
faces; the only notes are the walls of the Taj garden within 10 m along the pool. Largest bank 8.8
degrees; fastest turn 139 degrees per second, while swinging round from the pyramids.

**Determinism of frames.** `tools/render.mjs --verify` (ten times rendered, then again in reverse
order; last run before the final cut-face fix): seven bit-identical, the other three differed in a
few pixels by at most 1/255.

On the finished page there is also some run-to-run noise. Frame 258 differed in about 460 to 480 of
2,073,600 pixels (at most 19/255) after a 60 s idle pause, and by the same amount after
`renderAudio()`, then matched the original again on the next render. Frame 1632 differed in 80 pixels
(at most 35/255) between two passes on the very page the video was rendered from, which has no audio
code. So this is time-based or GPU-timing state in the renderer, not the audio code. The cause was
not tracked down. The video was captured in order without pauses.

**Sound code and pixels.** `renderAt` frames 258, 1632 and 2814 were compared between the page the
video was rendered from and the page with sound. On a fresh page 258 and 2814 hash identically. Frame
1632 has two variants, 80 pixels apart: the video's own page produced both, and the page with sound
produced one of them. Against those frames decoded from the MP4 both pages score the same PSNR (35.3,
32.9 and 32.6 dB, which is the H.264 loss). A later change to the live page's sound was checked by
diffing the built pages: only live-sound code differs.

## Known limits

- People and animals are simple procedural figures. From a few metres away they read as mannequins:
  faces are minimal and hands are mitts.
- Near-vertical ground comes from a heightfield, so some canyon and cliff walls show straight vertical
  creases at close range.
- A few walkers stand shin-deep where a path crosses the outflow of the Iceland lagoon.
- In the live core view (`C`), a rock facet hanging under a wedge, bottom left, shows hard parallel
  glowing stripes instead of veins.
- Frame rates were measured on an RTX 4070 Ti. The page draws up to about 30 million triangles per
  frame, so slower GPUs will run well below these figures.
- Single frames on the live page can occasionally hitch (up to about 0.2 s in earlier runs, 84 ms in
  the last one), and the first click costs one hitch of about 0.15 s while the sound sets up.
- `renderAt` is not bit-exact from run to run (a few hundred pixels at most; see Determinism).
- The sound is synthesised and stylised: birds, animals and voices are suggestions, not recordings.
  It has not been judged by ear.
- The live mix is not mastered (a fixed gain and a compressor), so its loudness differs from the
  video's, and country loops join over the first few seconds as the worker finishes them.
- Only tested in Chrome on Windows.

## Total build time

13 h 23 min of wall-clock time, from 2026-12-04 18:48:56 to 2026-12-05 08:12 (-0600). That includes
waiting for turns in the shared GPU queue, a PC crash and a stop caused by an expired login, so it is
not all working time.
