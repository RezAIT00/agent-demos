# Time Slices XL

One place, ten ages, stacked in a helix above a sea of cloud.

| File | What it is |
|---|---|
| `time-slices-xl.html` | The whole world, self-contained. Only external dependency: three.js 0.170.0 from a pinned import map. |
| `time-slices-xl.mp4` | The 100 s one-take flight, 1920×1080, 30 fps, with its soundtrack. |
| `audio/soundtrack.wav` | The soundtrack master, 24-bit, 48 kHz stereo. `audio/spectrogram.png` is its spectrogram. |
| `stills/` | Frames pulled from the finished video. |
| `src/`, `build/` | Source modules, the bundler and the capture and test tools. |

## What is built

Ten slabs, each 2,000 m across and 300 m thick, true scale, turned 36° and raised
520 m from the one below on a 2,450 m radius helix. All carry the same land: a
hill about 200 m high, an S-bend river, a low rocky bluff.

| Slice | Age | What lives on it |
|---|---|---|
| 1 | 66,000,000 BC | Smoking volcano and lava, conifer and tree-fern forest, a kill with scavengers, horned herd, sauropods, pterosaurs, dragonflies, nests, trackways and a tail drag, the asteroid overhead |
| 2 | 20,000 BC | Ice sheet with seracs, snow plain, mammoth family, woolly rhino, hunters' camp with hide tents and fires, painted cave, footprints |
| 3 | 2500 BC | Stepped temple, mud-brick courtyard town, market, kilns, looms, granaries, canals with shadufs, ox ploughs, reed boats |
| 4 | AD 100 | Amphitheatre with crowd and awnings, temple and forum, aqueduct, villas with mosaics, streets, legion, farms |
| 5 | 1350 | Castle, cathedral going up with treadwheel cranes, timber-framed town, market, jousting lists, windmill, mills, fields |
| 6 | 1890 | Iron viaduct and steam train, mills and chimneys, terraces, canal and locks, gas lamps, painted advertisements, paddle steamer |
| 7 | 2025 | Dense downtown of glass towers with floors, desks and lights behind the glass, cranes, streets with traffic, signals, crossings, shopfronts, stadium and coach park, a floodlit match in the sports park, courts and skate ramps, retail park, suburbs, farm patchwork with working tractors, bridges, wind turbines |
| 8 | 2200 | Planted lattice towers, a tower assembling itself inside a nanobot murmuration, healing roads, maglev, pods, air taxis, wetlands with filter swarms, vertical farms, ring farms with turning gantries, grown villages, lit stairways up the garden hill, ring turbines |
| 9 | 4000 | A grown arcology of living ribs and terraces, a tether with climbers, silver rivers of machines, utility-fog bridges, aqueduct, seed-pod houses |
| 10 | 10,000 | Old forest swallowing the broken arcology, deer at a clear river, glowing plants, dormant swarms rebuilding a wall block by block, the seamless spire with its rings and the turfed crags that orbit it |

Each slab's side is cut like a cake: strata with the record of every earlier age
buried in order (bones and a theropod skeleton, flints and cave art, jars and
mud-brick rooms, mosaics, vaults, tunnels with trains, car parks, cables,
transit tubes, glowing root networks). Underneath is broken rock tapering into
hanging roots. Water spills off one slab and falls to the next.

Beside each waterfall, where the flight climbs, the finds are packed into one
stretch of face and built larger than life (1.25 to 1.75 times), with hand lamps
in the opened rooms, so that they can be read from the air.

Year markers are building-sized and in each age's own manner: carved rock, ice
and ochre, glazed brick, marble with gilt letters, a stone gatehouse wall, a gas-lit
signboard, an LED wall, etched glass, grown living limbs, and plain light.

## Techniques

**Scale and precision.** All units are metres. Each slice is authored in its own
local frame and placed by one matrix. A reversed-Z float depth buffer holds the
range from a grass blade at 0.4 m to a 13 km overview.

**Shared landform.** One function (`src/landform.js`) defines the hill, the river
spline and the bluff line. Every era's terrain, water, collision and cut face
reads it, so the place is the same on all ten slices; eras only change what is
painted and built on it.

**Geometry.** Everything is generated in code at load: lofted and swept meshes,
profile-extruded vehicles, skinned-style creature rigs with three levels of detail
and vertex-shader gaits, card-and-branch trees, instanced props, crowds and
traffic that follow paths on the GPU.

**LOD and culling.** Each slice is a container culled as a whole, then per mesh
against the frustum and a distance range. Fine detail layers (litter, rails,
vines, small props) only draw near the camera. Instanced sets re-pick their cells
and LOD band for each viewpoint. Separate pass masks keep small things out of
shadow, reflection and baking passes.

**Materials.** Custom GLSL3 shaders with procedural detail per material family
(stone coursing, brick, bark, hide, scales, fur, ice flutes and crevasses, glass
curtain walls with interiors, living and nano surfaces). Signs, frescoes, cave
paintings, mosaics and advertisements are painted into one atlas in code.

**Light.** One low sun for the whole spiral. A 3072² shadow map is baked once per
slice; two 2048² cascades follow the camera for crisp near shadows. Lamp and fire
pools are painted into a light map, plus up to eight true point lights near the
camera (fires, lava, the lit office floors). A warm fill stands in for light
thrown up by the cloud sea onto the cut faces.
Environment cubemaps, screen-space ambient occlusion, aerial perspective.

**Water.** Rivers carry flow along the spline, depth tint, planar reflection,
foam and boat wakes. Falls are animated sheets with spray and mist.

**Sky and cloud.** Analytic golden-hour sky, high cirrus and a ray-marched cloud
sea at half resolution, lit gold from the sun side.

**Frame.** MSAA HDR target → ambient occlusion → cloud composite → transparents →
motion blur → bloom → ACES tone map and grain → FXAA.

**Flight path.** `src/flight.js` holds time-stamped keys in slice-local
coordinates, joined by a time-aware Catmull-Rom (Hermite) curve, then smoothed
with a Gaussian so velocity and acceleration stay continuous. Heading and pitch
are interpolated separately from position. Bank comes from sideways
acceleration, limited to about 6°, and levels out for the closing reveal.
`build/check.js` walks the path and measures clearance to geometry with depth
probes and a separate test against tower shafts.

Every era is flown the same way against the shared land: up beside the fall,
over the rim, low past the life of the age, then out past the year. Three of the
climbs first run along the cut face, 42 to 62 m out, rising through the buried
record: three ages below AD 100, five below 1890, seven below 2200. The 2025
leg passes lit offices where the desks run along the glass, then drops to the
street. 2200 and 4000 hold on the self-assembling tower and the grown lattice.

Two settings follow the camera. The shutter shortens when it is slow enough for
the viewer to read the scene and lengthens on the fast legs. Exposure is set for
each cut face, since two lie in shadow and the third faces the sun.

**Live camera collision.** The slab is tested analytically; built things are
tested against their real triangles through a per-slice 8 m grid. Zoom stops
about 2 m from a surface.

## Sound

Everything is synthesised in code with the Web Audio API: no audio files, samples,
downloads or services. The source is `src/audio/`.

**Layers**

- **A soundscape for each age**, eleven looping stereo beds (ten ages and the open
  air): forest insects, frogs and far calls; ice-age wind and cracking ice; a
  Bronze Age market; the Roman crowd and marching feet; anvil, bell and hooves in
  1350; looms, steam valves and gas hiss in 1890; traffic in 2025; slow hums in
  2200 and 4000; wind, leaves, water and birds in 10,000.
- **Fifty placed sources** built from thirty loops: waterfalls, volcano and lava,
  fires, mammoths, markets, the arena, jousting horses, the train, offices, the
  stadium, nanobot swarms, the maglev, deer, the spire and so on. Level, side and
  air absorption are computed from the camera pose, so each is louder when near
  and in view and sits on its side of the frame.
- **Single events**: animal calls, horns, the breaking lances, whistles, chimes.
- **Motion**: a deep swell that lands as each of the ten years goes by, a stony
  rumble along the cut faces, and a wind rush that follows the camera's speed.
- **Score**: slow synthesised pads and a few bell notes, one harmony per age,
  building under the spire and resolving in D major. It is held at least 5 dB
  under the scene.

**Mix and master.** The curves come from the same `flight.at(t)` the camera uses,
sampled 50 times a second. The master is a 28 Hz high-pass, loudness set to −14
LUFS, a look-ahead true-peak limiter at −2 dBTP, a 4 ms fade in and a 1.3 s fade
out. `window.renderAudio()` (with `?render=1`) renders it in an
`OfflineAudioContext`. All noise is seeded and the mix buses are chains of
two-input adders, so two renders are byte-identical.

**Measured** (ffmpeg `ebur128=peak=true`)

| | Integrated | True peak |
|---|---|---|
| WAV master | −14.0 LUFS | −2.0 dBTP |
| AAC 320k track in the MP4 | −14.1 LUFS | −1.9 dBTP |

Loudness range 3.2 LU. Sound is present from the first instant. DC offset is
below 0.00001. The scene alone sits at −13.9 LUFS and the score at −21.9.

**Checks**

- Muxed with `-c:v copy`: the video packets have the same MD5 before and after.
- Audio stream 100.000 s; no offset between the MP4's audio and the WAV.
- All ten year swells are heard within one frame of their marker's frame.
- A scan for clicks found a tick at 42.45 s: three era beds and the office loop
  had been filtered after being wrapped, so they did not join cleanly. They are
  fixed; the remaining sharp edges are percussive sounds.
- Four frames drawn by the finished page are bit-identical to those drawn by the
  page that rendered the video: the audio code changed no pixel.

The sound was checked by these measurements and the spectrogram. **It has not
been listened to by ear.**

**Live page.** Sound starts on the first click or key (browsers block autoplay)
and M mutes it. The open air starts at once; the other sounds are generated in
the browser over the next 10 to 15 seconds. While you explore, the era bed, the placed sources, the wind,
the rumble and the age's chord follow the camera; during the tour the film's
events and score play. It is mixed in real time with a soft ceiling and is not
mastered like the film.

## Live controls

| Input | Action |
|---|---|
| (none) | Slow orbit of the whole spiral |
| Drag | Orbit |
| Right-drag or Shift-drag | Pan |
| Wheel | Zoom toward the cursor, down to about 2 m |
| 1 – 9, 0 | Fly to an era, oldest first (0 = 10,000) |
| O | Overview |
| F | Free flight: WASD or arrows, mouse to look, Shift faster, E/Space up, Q/C down, F or Esc to leave |
| T | Guided tour (the video path); any input returns control |
| M | Sound on / off |
| H | Show the hint panel again |

Open `time-slices-xl.html` in Chrome or Edge. It needs a network connection once,
for three.js. It lowers its internal resolution automatically if frames run long.

## Rendering the video

`?render=1` removes the interface and exposes `window.ready` and
`window.renderAt(t)`. The capture is headless Chrome through puppeteer-core on the
real GPU (checked with `WEBGL_debug_renderer_info`), a 2880×1620 drawing buffer,
`t = frame / 30`, raw frames piped to ffmpeg and downscaled with Lanczos to
1920×1080. It runs in twelve resumable chunks of 250 frames.

On this machine every browser run and encode went through the shared GPU queue
(`gpu-turns`), one wrapped command per chunk:

```
cd build
npm install
node build.js
turn="node <agent-skills>/skills/gpu-turns/turn.mjs --name time-slices-xl --"
for c in 0 1 2 3 4 5 6 7 8 9 10 11; do $turn node render.js --chunk=$c; done
$turn node render.js --join                      # writes the silent ../time-slices-xl.mp4
cp ../time-slices-xl.mp4 ../_work/video_silent.mp4
$turn node audio.js --twice=1                    # writes ../audio/soundtrack.wav
ffmpeg -y -i ../_work/video_silent.mp4 -i ../audio/soundtrack.wav -map 0:v:0 -map 1:a:0   -c:v copy -c:a aac -b:a 320k -ar 48000 -ac 2 -movflags +faststart ../time-slices-xl.mp4
```

Encoder: `libx264 -preset slow -crf 16 -profile:v high -pix_fmt yuv420p -threads 8`,
bt709; the join adds `+faststart` and then decodes the whole file to check it. The
sound is muxed afterwards without touching the video.

On determinism: geometry, animation and camera are pure functions of `t`. In a
repeat test at 960×540, nine of twelve times rendered bit-identical and the other
three differed by at most 4 levels out of 255 on 1 to 83 pixels, all on the small
terrace and fountain falls. At the full 2880×1620 capture size, some repeats of
one page differed on up to about 200 pixels by at most 7 levels. That variation
comes from the GPU's blending of very thin transparent sheets, not from the scene.

## Build and test tools

| Tool | Use |
|---|---|
| `build/build.js` | Bundle `src/` into the single HTML |
| `build/shot.js` | Screenshots from any pose or flight time |
| `build/check.js` | Clearance and speed along the flight |
| `build/live.js` | Frame rate and controls on the live page |
| `build/det.js` | Repeat-render comparison |
| `build/render.js` | Chunked capture and join |
| `build/audio.js` | Render the soundtrack, compare two renders, save layers |
| `build/pixels.js` | Compare raw frames from two builds of the page |

## Known limits

- Close up, people and animals are smooth stylised forms rather than scanned
  characters, and some lawns on the 2025 riverside and 2200 hill are plain.
- Free flight stops at surfaces; the sealed core of the arcology and the inside of
  the glacier cannot be entered.
- Around 1:18 in the video the frame is mostly sky, with the 2200 marker half out
  of frame.
- One still covers both 10,000 and the spire, to stay within twelve.
- The soundtrack has been measured but not auditioned. Its animal and crowd voices
  are synthetic and will sound it.

## Build time

773 minutes wall-clock (2026-12-04 18:42 to 2026-12-05), including renders and
waits in the shared GPU queue.
