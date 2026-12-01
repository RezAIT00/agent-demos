# Whopper "Whopper Whopper (Extended)": code-only recreation (editable source)

722 frames at 24000/1001 fps, 1920×1080. Every pixel is produced by the code in this folder.

## Requirements
Node 20+ (built with 25), Microsoft Edge (headless, GPU), ffmpeg/ffprobe on PATH, Python 3.11 with numpy and Pillow (tools only).
`npm install` fetches `three@0.181.2` and `puppeteer-core`.

## Render and mux
Run from `project/`:

```bash
npm install
node render_all.mjs --out ../render/frames      # all 722 frames, 8 chunks, about 5 min on an RTX 3090
python tools/mux.py                             # writes ../recreation.mp4 and ../comparison.mp4
```

`mux.py` stream-copies the original AAC out of `../source/whopper-original.mp4` (audio only; no original picture enters
`recreation.mp4`). `comparison.mp4` is the original and the recreation side by side. `--only recreation|comparison` builds one.

Re-render only what you changed, then re-mux:

```bash
node render.mjs --frames 380-435 --out ../render/frames          # one shot
node render.mjs --frames 24,33,40 --out ../render/test           # spot frames
node render.mjs --frames 0-721:12 --out ../render/test           # every 12th frame
node render.mjs --frames 640 --samples 96 --out ../render/hq     # more accumulation samples
node render.mjs --serve                                          # live preview: http://127.0.0.1:8317/?preview=1&f=120
```

## Checks
```bash
python tools/ssim.py ../recreation.mp4 --tag final   # ffmpeg ssim, per shot
python tools/cuts.py ../recreation.mp4               # every cut on the same frame index; hit lag
python tools/sync.py                                 # audio identity, timestamps, PCM, cross-correlation, anchor map
python tools/check_comparison.py                     # both panes of comparison.mp4 in step on all 722 frames
python tools/sheet.py                                # ../comparison-sheet.png and ../render/cuts_check.png
python tools/audit.py                                # code-only audit of this folder
```

## Layout
```
index.html, render.mjs, render_all.mjs   page and deterministic frame renderer (static server rooted at project/ only)
src/main.js, src/timeline.js             frame -> shot dispatch (frame ranges live here)
src/core/    engine.js   accumulation renderer: AA, depth of field, soft shadows, sky occlusion, motion blur, HDR post
             material.js lighting model       surfaces.js procedural food/metal/paper shaders
             geo.js      procedural geometry  camera.js pixel-anchored cameras   build.js set helpers
src/food/    burger.js (parametric burgers), tray.js, shaped.js (solids fitted to traced silhouettes), sheet.js (rashers)
src/fx/      flames.js (fire, smoke, sparks), stripes.js, wipes.js, post2d.js
src/shots/   one module per shot or shot family (table below)
src/text/    traced.json  vector paths traced from reference frames (lettering, logos, wrapper print)
src/data/    numbers measured from the reference: camera moves, title boxes, end-card word boxes, tray-orbit camera,
             rewind tracking bars, porch tracking offsets, per-shot tone curves
assets/fonts Figtree 500/800 and Caveat 500 (Google Fonts, SIL OFL)
tools/       mux, SSIM, cut/sync/comparison checks, sheet, audit
```

| frames | module | shot |
|---|---|---|
| 0–23 | shots/broiler.js | broiler and sign |
| 24–40 | shots/hero.js | gloved-hand hero burger |
| 41–134 | shots/cards.js | WHOPPER / JUNIOR / DOUBLE / TRIPLE cards |
| 135–158 | shots/grilltop.js | top-down patty over flame |
| 159–190 | shots/topbuild.js | top-down build |
| 191–239 | shots/grill.js | ignition, side macro, spatula |
| 240–257, 272–303 | shots/toppings.js | lettuce, pickles, ketchup |
| 258–271 | shots/mayo.js | mayo spread |
| 304–345 | shots/rewind.js | VHS rewind |
| 346–379 | shots/wrap.js | Impossible Whopper on wrapper |
| 380–435 | shots/bacon.js | bacon drop and macro |
| 436–510 | shots/layers.js | counter and three macros |
| 511–578 | shots/porch.js | porch (illustrated rebuild of the live action) |
| 579–658 | shots/endcard.js | end card and tray orbit |
| 659–721 | shots/logo.js | fire-ring logo |

## Editing tips
- Positions are source pixels. Where a camera comes from `pxCamera`, one world unit at depth 0 is one pixel.
- Camera drift per shot is `camXform(name, frame)` from `src/data/motion.json`; edit or replace it to re-time a move.
- Materials are defined once (`src/food/materials.js`, or a `mat(...)` call at the top of a shot) as hex colours plus parameters.
- Set `src/data/grade.json` to `[]` to see every shot without its matched tone curve.
- Determinism: no clocks and no unseeded randomness; each frame depends only on its frame number.

The measurement and tracing scripts that produced `src/data` and `src/text/traced.json` are in `../analysis/` (they read
extracted reference frames and write only numbers and vector paths). The renderer cannot reach that folder.
