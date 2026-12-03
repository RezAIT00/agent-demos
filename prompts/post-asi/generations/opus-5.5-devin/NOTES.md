# Post-ASI Civilization: voxel diorama

`post-asi.html` is one self-contained file. Its only dependency is three.js **0.187.0** (core plus `examples/jsm` addons) from jsdelivr via an import map. Everything else is generated in code: terrain, voxels, the sky, textures (window patterns and glow sprites are canvas-generated), animation and post-processing.

- **Opened normally:** plays the 16 s loop live (16:9, letterboxed to fit the window).
- **With `?render=1`:** exposes `window.renderAt(t)`. It poses everything as a pure function of `t mod 16` and renders exactly one frame. Wall-clock time is never used.

## What's in the scene
**Island**
- A crescent/kidney-shaped floating island about 380 × 160 voxels, much larger than a normal diorama, with a noisy coastline, bays and headlands.
- Cliffs show layered basalt, rust, tan and dark-brown strata with mossy ledges. Glowing cyan fibre seams follow strata boundaries.
- Fossilised server racks (LEDs) and circuit boards (gold traces) are embedded in the front cliff.
- Vines (white, violet and gold flowers) and roots hang off the rim.
- The underside tapers into stalactite spikes, with five pulsing levitation-crystal clusters set into it.

**Terrain and water**
- A snow-capped ridge with a glacier and a meltwater lake at its toe, the river's source.
- The Steward's mesa, faced with stone retaining walls.
- A rewilded valley with redwoods and wildflowers.
- Terraced farms on the mountain flank.
- A white beach with turquoise lagoon shallows in the bay.
- The river winds across the island and splits into a three-mouth delta. Two big waterfalls with mist pour off the front rim.
- Smaller falls: one from the third delta mouth, three rim streams, and cascades between arcology decks.
- One **upward waterfall**: a spiral ribbon plus 520 droplets rising from a rim pool at the right tip into a cloud.

**Landmarks**
- **The Steward:** a 90-unit ring of 64 white ceramic segments with gold seams and 8 gold nodes, rotating 45° per loop (8-fold symmetric, so the loop is seamless). It has a counter-rotating bead ring, gyroscope rings, and a pulsing white-gold core with halo and point light. Twelve shimmering light beams run down to the districts.
- **Space elevator:** a terraced white anchor on the front-right headland and a perfectly vertical tether. A level camera with lens shift keeps it vertical. Six capsule climbers go up and down.
- **Six arcology trees:** smooth curving white trunks with flared roots and generated window textures, branches ending in garden decks with habitation pods, hanging plants, cascades, people and robots, under leafy crowns.
- **Fusion temple:** a magenta-violet plasma tokamak with 14 D-coils and a central solenoid, inside a ribbed glass dome on a stone plaza with obelisks.
- **Self-building district:** a tower that "jack-sinks" one identical floor per loop. 145 voxels per floor fly in on drones from a fabricator dome and click into place, with flashes and empty drones returning, plus two slewing cranes. The work never stops, and the loop is still seamless.
- **Rewilded valley:** six mammoths and two calves walking as a herd with leg animation, dodos waddling, and grazing elk.
- **Mass driver:** a rail along the back-left edge with glowing coils, angling up off the left tip on a cantilever truss. It fires eight capsules per loop, each leaving a bright, fading light trail.
- **Museum of the Before Times:** a grey 2020s data center with 18 rooftop AC units, vents, a chain-link fence, a parking lot with three cars and an antenna mast, under a glass dome ringed by visitors.
- **Agora:** an amphitheater concert (band, stage light cones, about 130 dancers and spectators), a giant chessboard with a hopping knight, and a ring-arcade open-air library.
- **Solar petals:** about 30 eight-petal collectors that breathe open and closed and track the sun.
- **Maglev:** a levitating loop track held up by glowing nodes (no pylons), carrying two identical white trains, each running half the loop per 16 s.

**Life**
- 676 people and 92 robots in activities: dancing, strolling loops, pacing, sitting, sunbathing, swimming, picnics, painters, chess spectators, readers, museum visitors, workers, harvester robots on the terraces.
- 148 delivery drones in 28 streams between districts.
- Sailboats in the lagoon and electric ferries on the river.
- A cargo airship, four personal aircraft, five wingsuit gliders with trails, and eight bubble pods.
- 42 flapping birds and 90 butterflies.
- A 640-drone light swarm morphing heart → spiral → ring.
- Three balloon cloud gardens and voxel clouds.

**Islets** (8): robot pruning a bonsai, mammoth calf with keeper, painter at an easel with a palette drone, golden chandelier quantum computer under a glass bell, bubble house with a swinging hammock, library tree with books on its branches, meditation pavilion with a koi pond, and a mini waterfall with a rainbow. All bob gently.

**Sky:** a golden-hour gradient (deep blue to peach and gold) over a cloud sea below a dipped horizon. It includes a faint segmented orbital ring arc with a sunlit station, a pale moon and cirrus.

## Key techniques
- **Voxel grid:** a dense 432×230×226 `Uint8` grid. It is meshed with face culling and baked per-vertex ambient occlusion (with the anisotropy flip), giving 330k faces. It produces separate opaque, emissive (HDR vertex colours, pulsing veins) and water meshes. The water material is a depth-tinted standard material with animated wave normals and foam on falling faces.
- **Props:** a box/primitive geometry builder merges static props into a handful of meshes. Moving things use InstancedMesh.
- **Deterministic animation:** every animation is a periodic function of t, with integer cycles per 16 s, so t=16 equals t=0 exactly. The build uses seeded RNG, and `Math.random` is seeded too, so GTAO's noise texture is deterministic.
- **Lighting:** a low warm sun from the front-left (8192² PCF shadow map), a hemisphere fill, and a PMREM environment baked from the sky shader so gold, glass and ceramic reflect it.
- **Post-processing:** RenderPass, GTAO, UnrealBloom (emissives only, threshold 2.3), then ACES tone mapping in an OutputPass.
- **Supersampling:** in render mode the composer runs at **3× resolution (5760×3240)**. A final pass does an exact 3×3 box downsample with `texelFetch`. MSAA is disabled in render mode because its resolve was not bit-deterministic on D3D11; with pure supersampling, re-rendering a frame gives a byte-identical image.
- **Camera:** a level camera with a lens shift (off-axis projection), so verticals stay vertical. It does a ±20° sinusoidal orbit (40° total, moving from frame 0) with a 4.5% push-in toward the Steward. An offline projection check (`tools/frame_check.mjs`) confirmed the whole island, the Steward's top and every islet stay in frame for all t.

## Verification
- `node tools/render.mjs --check` reports: renderer `ANGLE (NVIDIA GeForce RTX 4070 Ti … Direct3D11)` (not SwiftShader).
  - t=0 re-rendered after another frame: **IDENTICAL**.
  - t=0 vs t=16: **IDENTICAL**.
- Loop seam in the encoded MP4: PSNR for frame 479→0 is 27.3 dB, versus 27.6 dB for 0→1 and 478→479. The wrap is indistinguishable from a normal frame step.
- `ffprobe`:
  - h264 High, yuv420p, bt709, 1920×1080.
  - 30/1 fps, 480 frames, duration 16.000000 s.
  - 36,499,379 bytes (about 18.2 Mb/s), video stream only (no audio).
- Live mode (normal open, even from `file://`) runs with no page errors.

## Exact render command
```
cd <this folder>
npm i                      # playwright-core 1.65.1 (pinned)
node tools/build.mjs       # concatenates src/* into post-asi.html
node tools/render.mjs --video post-asi.mp4 --crf 16
```

- **Browser:** `tools/render.mjs` serves the folder on a random 4xxxx port. It launches the installed Chrome headless with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` and loads `post-asi.html?render=1&ss=3`.
- **Frame loop:** for each of 480 frames it calls `renderAt(i/30)`, screenshots the 1920×1080 canvas as PNG, and pipes it into:
  ```
  ffmpeg -f image2pipe -framerate 30 -c:v png -i - -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p -c:v libx264 -profile:v high -preset slow -crf 16 -tune film -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -r 30 -movflags +faststart -an post-asi.mp4
  ```
- **Stills:** `node tools/render.mjs --stills 0,4,8,12 --out <dir>`. The files in `stills/` were extracted from the finished MP4 at frames 0, 120, 240 and 360.

## Time
- Total build: about 80 minutes wall clock (14:52 to 16:11 local), including roughly 15 iterative render/critique rounds and district close-ups.
- Final 480-frame render: 122 s (about 254 ms per frame at 3× supersampling), plus about 3 s of scene build in the page.

## Known limitations
- At the wide shot, people, robots and the museum's AC units are only a few pixels tall. They read as moving colour specks; the district close-ups confirm the detail is there.
- The glass domes and the Steward's core glow are stylised (shader fresnel and additive), not physically based transmission.
