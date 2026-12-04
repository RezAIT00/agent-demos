# Tokyo Sky-Island Voxel Diorama — build notes

Run dir: `<this folder>`

## What was built
A single self-contained `tokyo.html` (97 KB, only external dep = three.js **0.160.0** via
jsdelivr import map, no downloaded models/textures/HDRI/fonts — all textures are procedural
canvas textures). Opening it normally runs a live animated loop; with `?render=1` it exposes
`window.renderAt(t)` which poses every object deterministically as a pure function of `t`
and draws one frame per call. `t=12` matches `t=0` (seam verified: 4 differing pixels out of
1.17 M between `renderAt(0)` and `renderAt(12)`, a single 2x2 specular pixel — imperceptible).

Scene contents: floating island (strata cliff, stalactites, moss, flowering vines) with a
river and 5 waterfalls + mist; Mt Fuji with snow cap; 6 bobbing islets (torii, lantern,
koi pond, vending machine, bonsai, tea house); Skytree, Tokyo Tower, Sensō-ji (5-story
pagoda + hall + swaying lantern), Shibuya scramble crossing (zebra crosswalk, billboard
buildings, 150-person crossing waves, 16 cars), Imperial Palace keep + Nijubashi bridge,
Rainbow Bridge, Meiji torii + forest, elevated Shinkansen loop with 4-car train (1 lap/loop);
cherry/maple/pine/bamboo trees, zen gardens, 320 walkers, 22 cyclists, 26 vehicles, 5
yakatabune boats, 14 birds, 300 petals, 3 balloons, voxel clouds.

## Techniques
- **Source split**: `parts/*.js` (15 fragments) concatenated by `build.js` into `tokyo.html`
  to stay under output-token limits per write. `99-tail.js` must end with `</script></body></html>`.
- **Determinism**: every animation is a pure function of `T` with integer cycle counts per
  12 s loop; orbiting agents use a triangle wave (`tri(t)`) so t=0 and t=12 are identical.
  Camera = 50° sine ping-pong orbit + light sinusoidal zoom, all seamless.
- **GPU**: headless Edge (`--use-angle=d3d11 --enable-gpu`) on RTX 5090 via ANGLE
  (verified: `ANGLE (NVIDIA, NVIDIA GeForce RTX 5090 ... D3D11)`, never SwiftShader).
- **Capture**: `render.js` steps all 360 frames at 2160x2160 (2x supersample) through
  puppeteer-core, pipes PNGs into ffmpeg which Lanczos-downscales to 1080x1080 and encodes
  H.264 High / yuv420p / CRF 18 / +faststart, no audio.
- **Lighting**: hemi 1.15 + ambient 0.24 + two bounce fills lifted the island underside;
  softened shadow bias/normalBias to kill acne; brighter rock/strata albedo so the cliff
  reads instead of going black.

## Render command
```
cd <this folder>
node build.js      # parts/* -> tokyo.html
node render.js     # Edge + puppeteer-core frame-step -> ffmpeg pipe -> tokyo.mp4
```
ffmpeg args used inside `render.js`:
`-f image2pipe -framerate 30 -i pipe:0 -vf scale=1080:1080:flags=lanczos
 -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 18 -movflags +faststart -an`

## Timing
~0.24 s/frame end-to-end (130 ms GPU frame + screenshot + pipe); 360 frames encoded in
**85.4 s** total on the RTX 5090.

## Deliverables
- `tokyo.html` — the diorama (live loop / `?render=1` + `renderAt(t)`)
- `tokyo.mp4` — 1080x1080, 30 fps, 360 frames, 12.0 s, H.264 High, yuv420p, CRF 18,
  +faststart, no audio, 7.8 MB
- `stills/t0.png`, `t3.png`, `t6.png`, `t9.png` — frames pulled from the finished MP4
- `seam.js` / `diff.js` — loop-seam verification helpers
