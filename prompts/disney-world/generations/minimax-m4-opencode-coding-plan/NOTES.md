# Disney World voxel diorama — build notes

One self-contained HTML file (`disney-world.html`) that procedurally builds a floating-island voxel diorama of
Walt Disney World and plays a 12-second seamless loop, plus the rendered video (`disney-world.mp4`) and stills.

## How to view

- Open `disney-world.html` in a desktop browser (double-click works: it is a plain file with an import map; the only
  network request is three.js `0.170.0` from jsDelivr). It builds in about 2.5–3 s on an RTX 3090 and then animates.
- `disney-world.html?render=1` exposes the deterministic frame API used by the renderer:
  `window.renderAt(t)` (seconds, `t` is wrapped into `[0,12)`), `window.__gpu`, `window.__info`, `window.__cam(...)`.
  `?render=1&ss=2` renders at 2× supersampling, `?render=1&nopost=1` skips GTAO/bloom/grade.

## What is in the scene

Everything is generated at load time from a seeded RNG — no models, textures, HDRIs, fonts or images.

- **Voxel world**: a `660 × 740 × 264` grid (about 129 MB of bytes), island centre `(0,-30)`, superellipse footprint
  of roughly 600 × 700 world units, ground surface at `y=1`, water surface at `y=0`. Rock strata, moss, hanging
  roots and front spikes form the underside; waterfalls pour off the rim into mist.
- **Landmarks**: castle with moat and hub, Main Street with the station, the railroad and monorail beam, Space
  Mountain, Big Thunder Mountain with its mine train, Spaceship Earth and the World Showcase lagoon, the Tree of
  Life with the savanna (giraffes, elephants, acacias), the Hollywood Tower with a drop elevator, the Contemporary
  with the monorail through its atrium, the Skyliner towers, Bay Lake and the lagoon with a palm island.
- **Greenery**: about 74 % of the free land is planted with oaks, palms, cypresses, round trees, bushes, flower
  beds, topiary and savanna tufts.
- **Everything that moves** is a pure function of loop time `t` (integer laps per loop, periodic easing, repeating
  appearance patterns so a guest that moves into another guest's slot looks identical):
  three monorail trains, two steam trains with smoke, the parade, the mine train, the elevator, 598 guests
  (241 with balloons, 44 with strollers), 30 birds, a riverboat with a turning paddle wheel, two ferries, six
  motorboats with wakes, 36 Skyliner gondolas, waterfalls and mist, six floating islets (carousel, teacups,
  balloon cart, flamingo pond with its own waterfall, lighthouse, lifeguard tower), three hot-air balloons,
  16 clouds and 18 fireworks bursts.
- **No characters, mascots, logos or written signage** — landmarks are recognisable by silhouette and colour only.

## Build techniques

- `tools/build.mjs` concatenates the sorted `src/*` parts into `disney-world.html`.
- `src/05_util.js`: seeded RNG and value noise, a 130-entry palette, the `Vox` class (box/cyl/cone/ring/ell/line
  helpers), the mesher (exposed faces only, baked per-vertex ambient occlusion, Uint8 colours, Int8 normals,
  separate opaque / emissive / metal / water streams), `boxGeo`, `Path` (closed Catmull-Rom with arc-length
  lookup) and `setM` (instance matrix from position + forward vector + scale + roll).
- `src/10_island.js` plans the footprint, water, paths and plazas; `src/20_castle.js`, `src/30_landmarks.js`,
  `src/40_nature.js` and `src/50_dynamic.js` register build steps that run in order; `src/60_scene.js` owns the
  renderer, lights, sky, water shader, post chain, camera and the frame API.
- Rendering: three.js `0.170.0` WebGL2, ACES tone mapping, a HalfFloat MSAA×4 target, GTAO, UnrealBloom
  (strength 0.4, radius 0.7, threshold 1.4), a saturation/contrast grade and `OutputPass`; a 4096² PCF-soft
  shadow map that is refreshed exactly once per frame.
- The sky is a procedural gradient dome that is also baked to a PMREM environment for image-based fill.
- The water is an opaque custom shader (ripples, fresnel sky reflection, sun glint, sparkle facets, shoreline
  foam, shadow mask). It is deliberately opaque: a translucent coplanar water sheet made the GPU's blend order
  visible as ±1 LSB differences between otherwise identical frames, which broke exact frame reproducibility.

## Loop and determinism

- The loop is 12 s. The camera sways ±25° (50° in total) with an `asin` profile that dwells at the extremes and
  zooms in by 4 %; the sway is periodic, so `t=12` is the same pose as `t=0`.
- `renderAt(t)` wraps `t` into `[0,12)`, sets the camera, runs every updater and renders once. Two renders of the
  same `t` are bit-identical (verified with a full-resolution pixel diff: 0 differing pixels).
- Seam check (`node tools/shot.mjs --t=0 --evalfile=tools/eval_seam.js`): mean absolute difference between
  consecutive frames is 6.55 for `0 → 1/30` and 6.54 for `11.97 → 0`; in the encoded video the luma difference is
  6.59 (`358→359`), 6.71 (`359→0`) and 6.59 (`0→1`), i.e. the wrap-around is indistinguishable from any other
  frame step.

## Rendering the video

```
node tools/render.mjs
```

- Playwright drives headless Edge with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist
  --force_high_performance_gpu` (verified renderer: `ANGLE (NVIDIA, NVIDIA GeForce RTX 3090 ... Direct3D11)`,
  never SwiftShader). The page is served from a local static server on a random 4xxxx port.
- Each of the 360 frames is produced by `window.renderAt(i / 30)` at 2× supersampling (2160×2160), read back
  losslessly with `canvas.toDataURL('image/png')` and piped into ffmpeg.
- ffmpeg: `scale=1080:1080:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p`,
  `libx264 -profile:v high -level 4.2 -crf 16 -preset slow`, BT.709 tags, `-movflags +faststart`, `-an`.
- The same run writes `stills/frame_0000_t0.00s.png`, `frame_0090_t3.00s.png`, `frame_0180_t6.00s.png` and
  `frame_0270_t9.00s.png` (2× captures downsampled with lanczos to 1080×1080).
- Timing on the RTX 3090: page build ≈ 2.5 s, 360 frames at 2160×2160 in 60 s, ffmpeg encode ≈ 1 s.

## Result

`disney-world.mp4` — H.264 High, yuv420p, 1080×1080, 30 fps, 360 frames, 12.000 s, no audio, 24.4 MB.

## Files

- `disney-world.html` — the diorama.
- `disney-world.mp4` — the rendered loop.
- `stills/` — four 1080×1080 PNG frames.
- `src/` — the nine source parts; `tools/build.mjs` joins them.
- `tools/shot.mjs` — single-frame renderer for inspection (`--t`, `--ss`, `--cam`, `--fov`, `--eval`,
  `--evalfile`, `--nopost`); `tools/common.mjs` — server + browser launch; `tools/render.mjs` — the video
  renderer; `tools/gpucheck.mjs`, `tools/gpupick.mjs` — GPU diagnostics; `tools/eval_seam.js` — loop seam check.
- `shots/` — development screenshots.
