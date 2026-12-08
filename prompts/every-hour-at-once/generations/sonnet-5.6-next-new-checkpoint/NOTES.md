# Every Hour at Once

Hong Kong as a floating disc cut into 24 slices, one hour of one day in each, seen in a single 100-second take.
Everything is generated in code: no models, no textures, no recordings. The only outside file is three.js 0.185.1, pinned in an
import map. There is no text anywhere, in the interface or in the world.

| File | What it is |
|---|---|
| `every-hour-at-once.html` | The live page: film, then free exploring. Also the renderer (`?render=1`). |
| `every-hour-at-once.mp4` | The finished film, 1920×1080, 60 fps, 100.000 s. |
| `hours/` | `sun_moon.json` (angles and colours per slice, with sources) and `hours.md` (what happens in each, and why). |
| `audio_report/` | Spectrogram, loudness, statistics, octave bands and the automatic checks. |
| `stills/` | Frames taken from the finished MP4. |
| `src/`, `tools/` | Source and build, test and capture scripts. |

## Scale and layout

- Disc 5,000 m across (outer radius 2,500 m). Heights are real metres: people 1.7 m, floors about 3 m, towers to 400 m.
- Rings from the hub: the Peak (summit about 300 m) · Hong Kong Island's terraces and streets (r 560–1,055 m) ·
  Victoria Harbour (r 1,055–1,445 m, 42 m deep) · Kowloon (r 1,445–2,100 m) · New Territories hills to the rim, with Lion Rock in
  the 6 a.m. slice and the Aberdeen fishing harbour in the 3, 4 and 5 a.m. slices.
- 24 slices of 15°, clockwise from 5 a.m. Between them, gaps of 30–60 m that open and close on a 50-second cycle
  (each slice slides along its own bisector).
- The cut faces are open sections: harbour water with hulls, fish and the seabed behind glass-clear walls; granite and weathered
  granite, piles, a metro with lit trains, a road tunnel, and a buried secret in every third slice. Underneath: broken rock,
  hanging roots, dripping water, and a sea of cloud.

## Each slice has its own light

- **Sun and Moon.** `src/ephemeris.js` computes both for 22–23 September 2026 at 22.3° N, 114.17° E, for hh:15 of each hour.
  Inside a slice, radially outward is north and the clockwise tangent is east, so shadows have the right direction and length.
- **One data texture, one row per slice**, holds key-light direction and colour, sky and ambient colours, haze, exposure, wetness
  and which lamps are on. Every surface carries its slice number in the G-buffer and is lit from its own row.
- **Shadows never cross slices.** Each slice is drawn alone into its own shadow map: a baked 2048² map per slice, plus two
  4096² cascades (2048² live) for the two slices nearest the view.
- **Exposure is per slice**, so 3 a.m. and noon can sit side by side and both read.
- **The sky follows the camera:** it blends between the sky tables of the slices the camera is between. The sea of cloud
  below takes each slice's colour, which gives the ring of dawn, noon, sunset and night around the disc.
- **Gaps** are real space: each slice group is moved by `breathe(t)` and lights, shadows, wakes and weather move with it.
- **Nothing bleeds between hours:** the 8 p.m. beams fade when seen from low down in a daylit slice, and the 3 p.m. rainbow
  shows only from its own slice and its neighbours. Seen from high above, both stay.

## Rendering techniques

- Custom deferred renderer on WebGL2: G-buffer (albedo and roughness, normal and slice/material id, emissive, distance),
  ambient occlusion, sun/sky pass, local lights as instanced volumes with glow sprites, screen-space reflections for water and wet
  ground, rainbow and light shafts, particles (rain, steam, smoke, light-show beams), aerial perspective, bloom, AgX tone map,
  anti-aliasing, film grain.
- **Depth:** a reversed 32-bit float depth buffer (used instead of a logarithmic one), so a wall 2 m away and the whole disc
  5 km away render without z-fighting.
- **Sky:** single-scattering atmosphere baked to a small table per slice, with twilight, airglow, moonlight and city glow added;
  stars, a phase-correct Moon, cirrus, and a ray-marched sea of cloud.
- **Materials** are procedural in the shaders (mosaic tile, concrete streaks, asphalt patches, pavers, granite, bamboo, glazed roof
  tiles, flat-roof slabs, wet ground with puddles and raindrop rings, harbour water with swell, wind slicks and boat wakes).
- **Towers** are shader facades with rooms behind the glass: curtains, people, lamps. Windows go on and off floor by floor.
  Far away they dissolve into stable averaged light with a sparse glitter, to avoid shimmer.
- **Detail and culling:** each slice is split into radial chunks; small geometry and instanced props fade out by distance
  (further in render mode than in the live page). People are instanced and animated in the vertex shader.
- **Night lighting:** thousands of lamps, shopfronts, stalls, headlights and signs. Nearby ones light the surfaces around them;
  distant ones stay as glow.
- **Rain and rainbow** at 3 p.m.; the bow is placed 42° from the point opposite that hour's sun.

## The flight

`src/flight.js` holds camera and target keys in disc coordinates. They are interpolated with a monotone cubic, then smoothed with
a periodic Gaussian, so speed and acceleration are continuous, including across the loop. The horizon stays level: the camera
only banks into turns, by at most 5.7°.
The city generator reads the path and lowers buildings that would stand in it, and leaves out or lifts signs, tram wires and
poles the lens would brush. `tools/clipcheck.mjs` tests all 6,000 camera positions against ground and buildings: **none is inside
anything**. `tools/nearcheck.mjs` reads the rendered distance buffer every tenth of a second (the lowest third of the frame,
which is mostly floor, is left out): the closest anything in view comes is about 2 m, as the camera enters the open rice shop
at midnight. Its side wall passes about 1 m beside the camera there.
Three seconds of hook, a descent into 5 a.m., about 3.75 s per hour, two dives through the gaps past the cut faces, then back up to
the first frame. Every animation repeats exactly every 100 s: the frame at t = 100 is identical to the frame at t = 0.

## Sound

Synthesised sample by sample in `src/audio.js`: one theme in D major at 64 bpm, one bar per hour on the same grid as the camera,
re-orchestrated as the day passes (piano, pads, plucked strings, bells, flute), with quiet city sound under it. No samples, no speech.
Measured on the finished MP4: see "Measured results" below and `audio_report/`.

## Live page controls

One play button (a triangle, no words). The film plays with sound; at the end, or on **E**, you take over.

| Control | Does |
|---|---|
| Drag | Orbit |
| Right-drag, or Shift-drag | Pan |
| Wheel | Zoom towards the pointer, down to 2 m |
| ← → (↑ ↓) | Step to the previous or next hour |
| C | Slow "clock turn" around the disc |
| F | Fly: **W A S D** and mouse look, **Space** up, **Q** down, **Shift** fast. F again to leave |
| T | Replay the film |
| E / Esc | Leave the film and explore |

Collision keeps the camera out of buildings, ground and water; a closing gap pushes it aside. It can look under the disc
but not go below the tops of the sea of cloud.

## Render and rebuild

All heavy jobs on this machine go through the shared queue.

```
cd C:\demos\every-hour-at-once
npm install
node tools/build.mjs                       # src/ -> every-hour-at-once.html
node C:/demos/_gpu/turn.mjs --name every-hour-at-once -- node tools/verify.mjs          # determinism, CDN load, writes .tmp/score.wav
node C:/demos/_gpu/turn.mjs --name every-hour-at-once -- node tools/capture.mjs --budget=520   # repeat until 20/20 segments
node tools/mux.mjs                         # join segments, add the score, verify
node C:/demos/_gpu/turn.mjs --name every-hour-at-once -- node tools/audio_report.mjs every-hour-at-once.mp4
node tools/export_hours.mjs                # hours/sun_moon.json
```

`?render=1` exposes `window.ready`, `window.renderAt(seconds)` (same time, same picture) and `window.renderAudio()`.
The capture renders at 2880×1620 (1.5× supersampling), downsamples, and pipes frames to ffmpeg in 5-second segments
(H.264 High, yuv420p, CRF 15.5). It resumes from whatever segments already exist.

Other checks: `tools/livetest.mjs` (load time, controls), `tools/fpsbench.mjs` (frame rate at native 1080p),
`tools/clipcheck.mjs` (camera clearance against ground and buildings), `tools/nearcheck.mjs` (anything thin or small close to
the lens, read from the rendered distance buffer), `tools/seam.mjs` (loop), `tools/shot.mjs` (stills from any viewpoint).
All of them open a browser, so run them through the queue.

## Measured results

**The film** (ffprobe): H.264 High, yuv420p, BT.709, 1920×1080, 60 fps, 6,000 frames, 100.000 s, 80.9 Mb/s video;
AAC-LC, 48,000 Hz, stereo, 322 kb/s; 1,015,183,306 bytes, faststart.
Upload copy: 467,853,568 bytes, same length.

**Sound** (measured on the MP4; plots and logs in `audio_report/`):

| Check | Result |
|---|---|
| Integrated loudness | −14.0 LUFS |
| True peak | −1.7 dBTP (sample peak −1.67 dBFS) |
| Loudness range; short-term | 3.9 LU; −18.4 to −11.8 LUFS |
| Largest rise within one second | 2.8 dB (at 22 s) |
| Clicks; steady tones above 2 kHz | none; none |
| DC offset | below 0.000002 |
| Stereo correlation; fold to mono | 0.948; −0.12 dB |
| Step across the loop point | 0.005 of full scale |
| Octave bands against total | strongest 250–500 Hz; 4 kHz −31.5 dB, 8 kHz −41.6 dB, 16 kHz −63.4 dB |

**The live page** (headless Edge, NVIDIA GeForce RTX 5090, 1920×1080):

- Ready (play button shown) in 6.9 s; three.js loads from the pinned CDN; no errors; no words on screen.
- **Frame rate at native 1080p** (`tools/fpsbench.mjs`, 13 film times and 14 free viewpoints): 56 to 58 fps, which is that
  browser's own cap, with no frame over 19 ms. On the final build 19 of the 27 views got a sample with the GPU to itself;
  the other 8 overlapped another build's renders (median still 56, with stalls). All 27 were clean on the build before the
  last texture and mesh fixes.
- **With another program rendering on the same GPU** the whole-film run fell to a median of 27 fps, even with the page's
  resolution scaling at its lowest.
- Every control in the table above was exercised; zoom reaches 2 m; flying never ended up inside anything solid.

**Picture checks:** the same time renders the same picture, in the same session and a fresh one; t = 100 s is identical to
t = 0; the step from the last frame to the first (mean pixel difference 4.52) is an ordinary frame step (4.35 to 4.47); none
of the 6,000 camera positions is inside ground or a building.

## Compromises

- **Photorealism.** Everything is procedural, so from the air the city reads well but close up it is closer to a very
  detailed model than a photograph: people, food and furniture are simple shapes.
- **Low sun.** Where the real Sun is within a few degrees of the horizon (6 a.m., 6 p.m.), surfaces and shadows are lit as if it
  were about 10°, so the streets are not simply black. The Sun and Moon in the sky and in `sun_moon.json` are at their true angles.
- **The Moon** is drawn about 1.9 times its true size. After moonset the sky glow of the city is turned up a little.
- **Reflections** are screen-space only. Lamps far from the camera glow but do not light the surfaces around them.
- **Landmarks** (Lion Rock, the Peak Tower, the temple) are suggestions of the real ones, not surveys.
- **File size.** The master is about 1 GB because rain, glitter and fine detail are expensive at CRF 15.5.
  `every-hour-at-once_x-upload.mp4` is the same film under 512 MB for uploading.
- **Live page speed** was measured in a headless browser at its own display cap, not on a screen in front of a person.
  The page lowers its render resolution (to 0.55 of native at least) when it cannot hold the rate, for example when
  something else is using the GPU.
- **Not watched or listened to by a person.** Picture was reviewed as frames every half second and as stills at full size;
  sound was judged by measurement and its spectrogram.
- **Near the lens,** a few neon signs are raised and a few tram wires left out where the camera would otherwise brush them.

## Build time

Started 7 December 2026 at 08:34, finished 8 December at about 01:50 local: about 17 hours of wall-clock time, including
waits for the shared render queue. The final full capture took 55 minutes.

> *Added by the coordinating session:* not counting the time the agent was only waiting on the GPU, for a turn in the shared GPU queue or for its own renders, the generation time is **2 h 52 min** (17 h 14 min wall clock from the task message to the final reply, minus 14 h 22 min of waiting on the GPU). See [`generation.json`](generation.json).
