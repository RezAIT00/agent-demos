# Apollo 11 — Cape Kennedy, 16 July 1969 (voxel diorama)

A single self-contained `apollo.html` (75 KB, only external dependency is
three.js 0.160.0 pinned via jsdelivr import map) rendering a deterministic
14-second animation: Saturn V held down at full thrust (0–3 s), hold-down and
swing-arm release at t≈3 s, then a slow-then-fast climb past the umbilical
tower into a towering smoke column (3–14 s). `window.renderAt(t)` poses every
animated element purely from `t` (seeded RNG, no wall-clock, no accumulated
state) and renders exactly one frame; calling it also stops the live-play
loop so captures are race-free.

## What was built

- **Island**: floating voxel chunk on a finite rounded-rectangle sea slab —
  layered sand/coquina/limestone strata tapering to a rock tip below the
  slab, white beach and dunes along the front, scrubland with palmettos and
  pines, marsh channels with cattails behind, surf foam rolling in.
- **Pad 39A**: octagonal raised mound, flame trench with inverted-V deflector,
  grey Mobile Launcher (deck, mount, hold-down posts, tail service masts),
  red open-lattice umbilical tower with hammerhead crane and **9 swing arms**
  (top/crew arm with white room) that swing away at release, water-deluge
  nozzles and spray, spherical/cylindrical propellant tanks, perimeter fence
  and road, windsock.
- **Inland**: Vehicle Assembly Building (four tall high-bay doors, giant
  rippling US flag on the east face), Launch Control Center with slanted
  firing-room glass, parked crawler-transporter, blockhouse, gravel
  crawlerway, press-site grandstand.
- **Saturn V**: correct three-stage stack — S-IC with black roll-pattern
  bands, four fins and engine fairings, five glowing engines; black
  interstage; S-II; instrument-unit ring with panels; S-IVB; SLA taper;
  cone-shaped Apollo CSM; thin red launch escape tower with spike and
  Q-ball. Canvas-generated USA/flag decals. Five engines merge into one
  shader-driven white-orange plume with Mach diamonds, lengthening as it
  climbs; trench jets pour sideways while held down; ice chunks shed off
  the frosted stages.
- **Life**: ~400 static voxel people (beach, causeways, press tiers, pad
  fence — pointing/cheering/camera poses) plus animated foreground figures
  waving and holding cameras; ~150 period cars/campers bumper-to-bumper on
  the beach road, east causeway and offshore causeway bridge; bursting
  marsh bird flocks, a circling helicopter, seven boats with fading wakes,
  rippling flags, drifting cumulus.
- **Look**: bright Florida morning, deep-blue gradient sky, ACES tone
  mapping, soft PCF shadows, UnrealBloom on the flame, shader sky dome,
  light fog. Camera: low wide shot, ~24° slow orbit that tilts up and pulls
  back following the climb, keeping island and rocket in frame throughout.

## Key techniques

- Instanced voxel batches (`InstancedMesh` with per-instance colour): one
  draw call for ~20k terrain blocks, one for rounded detail voxels
  (people, cars, trees). Seeded `mulberry32` RNG for all scatter placement.
- Deterministic particle systems as functions of `t` only: pad steam/fire
  sprites cycling out of both trench mouths, an ascent smoke column whose
  particles are anchored at the rocket's position at their emission time,
  deluge mist, and instanced falling ice.
- Custom GLSL flame (gradient + flicker bands + Mach diamonds), canvas-
  generated textures only (US flag, smoke puff, USA decal, signs).
- First external `renderAt()` call cancels the rAF live loop.

## Render

Capture script: `tools/capture.mjs` (playwright-core driving the installed
Edge with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`;
`WEBGL_debug_renderer_info` reported
`ANGLE (NVIDIA, NVIDIA GeForce RTX 5090 … Direct3D11)`, not SwiftShader).
It serves the folder on a random 4xxxx port, renders at **2560×1440**
(2× supersample), screenshots each of the 420 frames after `renderAt(t)`,
and pipes the PNGs into ffmpeg:

```
cd <this folder>\tools
node capture.mjs video
# ffmpeg (spawned by the script):
ffmpeg -f image2pipe -vcodec png -r 30 -i - -an \
  -vf scale=1280:720:flags=lanczos -c:v libx264 -profile:v high \
  -pix_fmt yuv420p -crf 17 -preset medium -movflags +faststart apollo.mp4
```

Final render wall time: **≈47 s** for all 420 frames + encode.
Stills in `stills/` were extracted from the finished MP4
(`ffmpeg -ss <t> -frames:v 1`) and reviewed at t = 0, 3, 6, 9, 12, 13.9 s.
Iterative visual QA (multiple still rounds) fixed pad blow-out, an
invisible smoke system, infinite-ocean horizon band, and camera framing
so the rock underside, island, tower and rocket all stay in frame.

## Verified output (ffprobe)

- `apollo.mp4`: H.264 High, yuv420p, **1280×720, 30 fps, 420 frames,
  exactly 14.000 s**, no audio, 5,060,477 bytes (~4.9 MB), faststart.
- `apollo.html`: 75,114 bytes; plays live when opened normally.
