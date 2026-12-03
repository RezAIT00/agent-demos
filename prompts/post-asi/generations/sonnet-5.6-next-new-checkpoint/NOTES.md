# Post-ASI floating island

A voxel diorama of a post-superintelligence world on a kidney-shaped floating island, as a 16 s seamless loop.

| File | What it is |
|---|---|
| `post-asi.html` | Single self-contained file. Only dependency: three.js 0.170.0 from jsdelivr (import map). Opens and plays live; `?render=1` exposes `window.renderAt(t)`. |
| `post-asi.mp4` | 1920x1080, 30 fps, 480 frames, 16.000 s, H.264 High, yuv420p (bt709), CRF 16, faststart, no audio. 75.9 MB. |
| `stills/` | Four frames from the MP4 (0, 4, 8, 12 s). |
| `src/`, `tools/` | Source modules and build / render / check scripts. |
| `work/` | Scratch output (test renders, browser profiles). Safe to delete. |

## What is in the scene

- **Island:** wavy kidney outline with a front bay, layered rock strata with glowing cyan veins, fossil server racks and circuit boards, vines and roots, a spiked underside with pulsing white crystals and loose rock drifting beneath it, a snow ridge and glacier, plateau, forest, meadows, river, delta, beach and lagoon.
- **Water:** two main falls, smaller rim falls, and one that spirals upward into a cloud.
- **Landmarks:** the Steward ring with its core and beams, space elevator with climber pods, six arcology trees, fusion dome, self-building district, rewilded valley, mass driver, Museum of the Before Times, amphitheatre, giant chessboard, open-air library, solar flowers, terraced farms.
- **Islets:** all eight props.
- **Life:** about 800 people, robots, maglev loop, delivery drone streams, boats, airship, small aircraft, wingsuits, bubble pods, birds, butterflies, mammoths, elk, dodos, a morphing drone swarm and three cloud gardens.
- **Sky:** orbital ring with station, moon, and a cloud sea below the island.

The self-building district runs a full cycle each loop: voxels stream from the fabricator and click into place, the finished module lifts off up the elevator, and the next one starts.

## Techniques

- Voxel grid and sparse models meshed with face culling, per-vertex AO and ray-sampled sky AO.
- All motion is a pure function of `t mod 16` with whole numbers of cycles per loop, so t=16 equals t=0.
- HDR pipeline: half-float target, mip-chain bloom, depth haze, ACES, grade, vignette, dither.
- Soft shadows from a 4096 map with a 20-tap Vogel-disk filter.
- Offline frames render at 5760x3240 (3x3 supersampling) and resolve in the composite shader. MSAA is off in render mode because its resolve was not bit-exact on this GPU. Live mode uses 1x with 4x MSAA.

## Rebuild and render

```
cd <this folder>\tools
npm install          # puppeteer-core and three, if node_modules is missing
node build.mjs       # src/*.js  ->  ..\post-asi.html
node render.mjs      # ..\post-asi.html  ->  ..\post-asi.mp4   (about 65 s)
```

`render.mjs` drives the installed Chrome headless on the GPU (`--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`), refuses SwiftShader, calls `renderAt(i/30)` for 480 frames and pipes PNGs into ffmpeg (libx264, preset slow).

Other scripts: `node check.mjs` (repeatability, loop, live mode), `node shot.mjs 0 4 --frame` (test frames and framing bounds).

## Verification

- GPU: ANGLE, NVIDIA GeForce RTX 4070 Ti, Direct3D11.
- `check.mjs` on the final build: repeated `t` identical, t=16 identical to t=0, a fresh page identical, live mode error-free at about 170 fps.
- Loop seam on lossless renders: frame 479 to 0 differs by 7.205 (mean grey level), neighbouring frame pairs by 7.14 to 7.18.
- The largest one-frame changes in the MP4 are mass-driver launches and blocks clicking into place.

## Known limits

- **Repeatability is not absolutely bit-exact.** In stress tests, roughly one render in a thousand differed from the others by 1/255 in a single pixel. For one such pixel the shadow map was identical between renders while one supersample's shaded value changed. A replacement shadow filter did not measurably help, so it was reverted.
- **Small things are small.** The mammoths, dodos, library, amphitheatre stage and islet props are clear close up but much weaker in the wide shot than the Steward, elevator, domes and arcology trees. The mammoths, brown against dark forest, are the weakest landmark.
- Live mode needs network access to jsdelivr.

## Time

About 1 h 25 min wall clock on 2026-12-03, including iteration, the video renders and checks.
