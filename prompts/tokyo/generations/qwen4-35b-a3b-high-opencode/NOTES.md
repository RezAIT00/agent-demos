# Tokyo Sky-Island Voxel Diorama — build notes

Model: qwen4-35b-a3b-high · Date: 2026-12-04 · Loop: 12 s seamless

## What was built
A single self-contained `tokyo.html` (three.js 0.160.0 pinned via jsdelivr import map — the only
external dependency; zero downloaded models/textures/HDRI/fonts, everything is code-generated)
rendering an ultra-detailed voxel diorama of Tokyo on a floating sky island:

- Skytree (lattice shaft + two decks + support frustums), Tokyo Tower (8 alternating red/white
  frustum sections, corner columns, X-braces, ring bands), Sensō-ji (five-story pagoda, Kaminarimon
  hall with curved roofs, Zen garden with bonsai + koi pond with swimming koi), Imperial Palace
  (keep + curved roofs + moat), Rainbow Bridge across the river, Meiji shrine torii on a mini
  islet, Mt. Fuji with snow cap, elevated Shinkansen track doing one full lap per loop with
  spaced cars, Shibuya scramble crossing with 4-sided glowing billboard towers.
- Life & motion: ring-road car traffic on pillars, cyclists, pedestrians, koi fish, cherry petals,
  koinobori carp streamers, hot-air balloons, voxel clouds, birds, cranes, waterfall mist,
  scrolling water/waterfall textures, bobbing boats — every animation is a pure function of `t`
  with integer cycles per 12 s, registered through `onFrame(f)` so the loop is exact.
- Island: procedural coastline `coastR(θ)`, carved river with turquoise water, cliff underside
  with stalactites, hanging vines, boulders, floating islets, roads flattened into terrain.
- Lighting: warm key sun (shadow-mapped), hemisphere fill, emissive city glow, UnrealBloom
  (0.38 / 0.65 / 0.82) + OutputPass, ACESFilmic tone mapping at exposure 1.24.
- Camera: ping-pong orbit ±25° with a light mid-loop zoom-in; `az = π/2 + 25°·sin(2πt/12)`
  guarantees `t=12 ≡ t=0`.

## Determinism
- `?render=1` disables the live clock and exposes `window.renderAt(t)`.
- Seam verified in-page: `renderAt(0)` vs `renderAt(12)` pixel-hash **IDENTICAL**
  (PNG byte-stream encoding is nondeterministic on this machine, so the check hashes decoded
  pixels via `window.pixelHash()`, not file bytes).

## Render pipeline (`render.js`)
- Local http server on a random port; puppeteer-core drives Edge
  (`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`) on the real GPU — verified
  `ANGLE (NVIDIA, NVIDIA GeForce RTX 5090 … D3D11)`, aborts if SwiftShader.
- Viewport 2160×2160 (2× supersample); each frame `renderAt(f/30)` + in-page
  `canvas.toDataURL()` → PNG piped into ffmpeg:
  `ffmpeg -y -f image2pipe -framerate 30 -i pipe:0 -vf scale=1080:1080:flags=lanczos
   -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 18 -movflags +faststart -an tokyo.mp4`
- 360 frames encoded in ~32 s. No page errors.

## Verify
`ffprobe tokyo.mp4` → h264 High, 1080×1080, yuv420p, 30/1 fps, 360 frames, 12.0 s,
~6.4 MB, ~4.3 Mbps.

## Files
- `tokyo.html` — deliverable page (open with `?render=1` for frame-exact capture)
- `tokyo.mp4` — 12 s seamless loop
- `parts/p1.txt…p6.txt` — source-of-truth scene code (concatenated into tokyo.html)
- `render.js`, `test.js` — capture harnesses
- `stills/` — `still_1_start_t0.png`, `still_2_t3.png`, `still_3_t6.png`,
  `still_4_seam_t11_97.png` plus iteration stills `t*.png`