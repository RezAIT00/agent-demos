# Walt Disney World — Floating Island Diorama

## Deliverables
- `disney-world.html` — single self-contained file (only external dependency: three.js 0.160.0 pinned via jsdelivr import map; no models, textures, fonts or HDRIs — everything is generated in code).
- `disney-world.mp4` — rendered from that file: 1080×1080, 30 fps, exactly 12.0 s / 360 frames, H.264 High, yuv420p, CRF 17, `+faststart`, no audio.
- `stills/` — four PNG frames extracted from the finished MP4 (start, 3 s, 6 s, 9 s).
- `capture.mjs` — the deterministic capture script used for the render.

## What was built
A voxel-style floating island (irregular wavy oval, layered Florida strata cliffs —
limestone / orange clay / tan sand / dark peat — moss outcrops, hanging roots,
bougainvillea on the rim, tapering stalactite underside) carrying the whole resort at
golden hour:

- **Cinderella Castle** (hero, centre): cream walls, blue conical turrets with gold
  finials and trim, tall central spire, clock, banners, portcullis gateway, moat and
  bridge, at the end of **Main Street, U.S.A.** (pastel Victorian storefronts, awnings,
  gas lamps, hub fountain, parade floats, red-brick station offset east of the vista).
- **Spaceship Earth**: silver geodesic sphere (icosahedral facets + wire overlay) on legs
  beside the World Showcase lagoon ringed by a pagoda, stepped pyramid, Moorish arch with
  domes/minarets and half-timbered houses.
- **Tree of Life**: tapered trunk with pixel-carved animals in the bark, root flares and a
  dome of ~240 voxel leaf blocks; savanna around it with acacias, two animated giraffes
  (swaying necks/tails) and two elephants (flapping ears, swaying trunks).
- **Space Mountain** (ribbed white cone dome ringed by spires), **Big Thunder Mountain**
  (banded red-rock spires, mine entrance, derrick, running mine train), **Hollywood Tower
  Hotel** (Pueblo Deco tower, lightning-scarred facade, working drop elevator),
  **Contemporary Resort** (extruded A-frame with a real monorail slot modelled through it).
- Turquoise **Seven Seas Lagoon** with palm island, channel to Bay Lake and the river;
  ferries/motorboats with V-wakes, a paddle-wheel riverboat with steam puffs.
- **Monorail** (two striped trains looping the island, through the Contemporary), red
  **steam train** circling the castle (smoke puffs, turning wheels), **Skyliner** gondolas
  on sagging cables, 260 instanced guests (many with balloons, some with strollers),
  parade floats, egrets/pelicans, three striped hot-air balloons, voxel clouds.
- Six floating islets bobbing around the island: carousel (bobbing horses), spinning
  teacups, balloon-vendor cart, flamingo pond (dipping necks), lighthouse with rotating
  beam and its own mini waterfall, lifeguard tower on a palm beach.
- Six rim waterfalls (animated streaks + mist puffs), fireworks bursting above the castle
  in a gold → pink → cyan repeating cycle.

## Key techniques
- **Merged static geometry**: the whole island/city/vegetation (thousands of boxes,
  cylinders, cones, spheres) is collected into one vertex-coloured `BufferGeometry`
  (`mergeGeometries`), so the static world costs a single draw call. Animated things are
  small groups or instanced meshes (guests, lamps, waterfall streaks, track ties).
- **Deterministic loop**: all motion is a pure function `pose(t)` (exposed as
  `window.renderAt(t)` under `?render=1`). Every frequency is an integer number of cycles
  per 12 s, so `renderAt(12)` is pixel-identical to `renderAt(0)`. The camera swings
  ±25° sinusoidally (≈50° total) with a gentle zoom oscillation so the loop is seamless
  while the whole island always stays in frame and the castle faces camera.
- Curves (`CatmullRomCurve3`) drive the monorail beam/train, steam-train track, mine-train
  track and Skyliner cables; boats/driver paths are parametric ellipses/segments.
- Custom gradient sky shader (peach/pink horizon → deep blue, sun glow), warm low sun with
  PCF soft shadows, hemisphere + fill + bounce lights, ACES tone mapping, lit windows and
  lamp globes for the golden-hour glow (no post-processing bloom — kept deterministic and
  fast at 2160² supersampling).

## Exact render
```
npm.cmd install playwright-core@1.49.1 --no-save --no-package-lock   # in this folder
node capture.mjs video
```
`capture.mjs` serves the folder on a random 4xxxx port, drives the machine's Edge
(`--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`; renderer verified as
`ANGLE (NVIDIA GeForce RTX 5090 … D3D11)`, not SwiftShader), sets a 2160×2160 viewport,
calls `renderAt(frame/30)` for all 360 frames, screenshots each PNG and pipes them into:
```
ffmpeg -f image2pipe -vcodec png -framerate 30 -i - -an -c:v libx264 -preset medium
       -crf 17 -pix_fmt yuv420p -vf "scale=1080:1080:flags=lanczos"
       -movflags +faststart disney-world.mp4
```
2× supersampling with a Lanczos downscale gives the crisp final edges. Preview stills at
any size: `node capture.mjs shots`.

## Verification
ffprobe of the finished MP4: H.264 High, 1080×1080, yuv420p, 30/1 fps, 360 frames,
12.000 s, 10,897,660 bytes. Frames at 0.1 s / 3 s / 6 s / 9 s and the 11.93 s seam frame
were extracted from the MP4 and reviewed — the last frame matches the first frame's
composition (camera, trains, balloons) so the loop closes cleanly.

## Timing
Final 360-frame capture took ~75 s on the RTX 5090. Total build + visual iteration
(6 screenshot review rounds) took roughly 45 minutes.
