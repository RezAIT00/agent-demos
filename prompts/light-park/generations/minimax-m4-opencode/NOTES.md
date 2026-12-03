# Light Park — a floating voxel light park at night

One self-contained page (`light-park.html`, three.js bundled inline, no network requests) that renders a
deterministic 14 s / 1280x720 / 30 fps animation of a floating voxel island that switches itself on, plus the
rendered video (`light-park.mp4`) and four stills taken from that video (`stills/`).

## What happens in the 14 seconds

| t (s) | what you see |
|---|---|
| 0.0 – 0.3 | The island hangs dark under the moon; only the moon, the stars, the sky beams and the waterfall glow. |
| 0.3 – 2.0 | A switch-on wave rolls outward from the central light tower (37 units/s): bulbs flicker on as the ring passes, then the field of light, fountains, tunnel, Ferris wheel, carousel, lamps and stalls. |
| 2.0 – 11.0 | The camera orbits 30 degrees and pushes in while the park runs: whale and koi circling the lake, fountains, train on its loop, Ferris wheel turning, carousel, jellyfish lanterns, fireflies, ~350 people walking with balloons and glow sticks, rowboats, swans, an owl, a lighthouse beam, searchlights and lasers from the tower crystal. |
| 11.0 – 14.0 | Finale: 162 sky lanterns rise off the lake and drift past the camera while ten fireworks burst over the island. |

## Scene contents

- Floating island with a rocky underside, crystal veins, hanging vines and a rainbow waterfall that falls off the edge into mist.
- Central light tower with a glowing crystal, rotating searchlight beams and thin coloured lasers.
- Mirror lake (planar reflection), two streams, a tunnel of light, a field of 2,103 glowing orbs, nine dancing fountains.
- Ferris wheel, carousel, canopy walk through a fairy-light grove, food stalls with steam, a lamp-lined promenade, a train on a loop track with a station, a footbridge over the inflow stream.
- Four satellite islets: lantern tree, lighthouse, bench with a lamp, neon swing.
- Life: whale, koi, jellyfish, swans, rowboats, fireflies, moths, owl, 349 people.
- Sky: gradient, nebula, twinkling stars, cratered moon, sky lanterns, fireworks with smoke.

## How it is built

- **Voxels.** One 176x140x176 grid, meshed once into a single 253k-vertex static mesh with per-vertex ambient
  occlusion; a shader bevel (normal perturbation from the face UV) gives the rounded-voxel look.
- **Lighting.** Up to 1,024 point lights are collected on the CPU each frame (`addL`) in a first pass and baked
  into a per-vertex light attribute for the voxel mesh, water and haze sheets in a second pass; instanced
  batches (people, orbs, props) sample the same list through a cheap ambient + directional approximation.
  The same list drives the moonlight shadows (4096 px PCF soft), the fog and the emissive bulbs.
- **Switch-on wave.** Every bulb and emissive voxel has its distance from the tower baked in; the shader compares
  it with a moving radius, so the wave costs nothing per frame and is exactly reproducible.
- **Water.** `Reflector` with a custom shader; the mirror camera uses a 110 degree projection and the lookup is
  stretched vertically so tall things (tower, whale, fireworks) stay visible in the lake. Haze sheets live on
  layer 1 so they are left out of the reflection.
- **Post.** 2x2 supersampled scene pass (HalfFloat, NaN/Inf guard) -> UnrealBloom (0.38 / 0.5 / 1.0) -> ACES
  tone mapping -> sRGB.
- **Determinism.** Seeded PRNG (`mulberry32(90210)`), no `Date`/`Math.random`, and `window.renderAt(t)` renders
  any time directly. Fireworks add their extra sparks from a private stream so the shared sequence is unchanged.
- **Self-contained.** `build.mjs` concatenates `src/js/*.js` and bundles three.js r170 into the page with
  esbuild. `node build.mjs --cdn` builds the small variant that imports three@0.170.0 from jsdelivr instead;
  both produce byte-identical frames.

## Files

- `light-park.html` — the page (open it directly; `?capture=1&ss=1..3` renders a still, otherwise it plays).
- `light-park.mp4` — 1280x720, 30 fps, 420 frames, 14.000 s, H.264 High, yuv420p, bt709, no audio, faststart.
- `stills/light-park_t01.20.png`, `_t06.00.png`, `_t10.00.png`, `_t13.00.png` — frames 36, 180, 300, 390 of the video.
- `src/index.html`, `src/js/*.js` — readable source (9 modules, about 2,700 lines).
- `build.mjs`, `render.mjs`, `shot.mjs`, `dbg.mjs`, `eval.mjs`, `probe.mjs` — build, capture and debugging tools.
- `render-log.json` — machine, frame count and render time of the last capture.

## Rebuild and re-render

```powershell
npm install                      # playwright-core, esbuild, three@0.170.0
node build.mjs                   # -> light-park.html (three inlined)
node render.mjs light-park.mp4 2 # 420 frames at 2x2 supersampling -> light-park.mp4
node shot.mjs shots 2 0,6,13     # stills at chosen times
```

`render.mjs` serves the folder on a local port, opens it in headless Edge with
`--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --enable-webgl`, calls `renderAt(i / 30)` for every frame,
reads the canvas with `toDataURL` and pipes the PNGs into:

```
ffmpeg -y -f image2pipe -framerate 30 -c:v png -i pipe:0
  -vf scale=1280:720:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv
  -c:v libx264 -profile:v high -level 4.0 -preset slow -crf 16 -pix_fmt yuv420p
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -movflags +faststart -an light-park.mp4
```

## Render stats

- Machine: `ANGLE (AMD, AMD Radeon(TM) Graphics (0x000013C0) Direct3D11 vs_5_0 ps_5_0, D3D11)`, real GPU.
- 420 frames at 2x2 supersampling: 38.4 s total, about 90 ms per frame including PNG encoding.
- Output: 19,538,729 bytes, 11.16 Mbit/s, one video stream, no audio, `moov` before `mdat`.
- Sanity checks on the encoded file: 420 decoded frames, no black frames (mean luma 56.3 to 88.0), no jumps
  larger than 6 luma levels between consecutive frames.

## Notes and limits

- The page is heavy on purpose: 253k voxel vertices, 3,501 bulbs, 2,103 orbs and a 3072x1728 reflection target.
  It needs a GPU; on a software rasteriser it will crawl.
- Rendering is deterministic for a given GPU/driver; tiny differences in bloom or shadow filtering between
  drivers are possible.
- The first frame is intentionally dark (the park has not switched on yet).
