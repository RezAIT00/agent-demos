# Winter Snow Globe

`snowglobe.html` is a single self-contained file (about 330 KB). It is both a toy and a deterministic 20 s film.
Its only external dependency is **three.js 0.180.0** from jsdelivr, loaded through an import map.
Every model, texture and light is generated in code. It has no `Math.random`, and no wall-clock time reaches the simulation.

## Using it
- **Open it normally** (double-click works): it runs live. Drag to tilt and turn the globe; it can go fully upside down.
  Fling it back and forth to shake it. Shift-drag or right-drag moves it without turning.
  `F` flips it, `S` shakes it, `R` resets.
- **`window.renderAt(t)`** switches to the cinematic and renders exactly one frame for time `t` (seconds).
  It steps the simulation forward from the last state, or re-simulates from 0 if `t` goes backwards.

## What is in the scene
- **Globe:** glass over water, a rolling air bubble with micro-bubbles, and a turned walnut base. The base has carved
  gadroons, reeding, a beaded edge, a brass collar, an engraved plaque (ornament only, no lettering), a turning
  music-box key and a felt underside that shows during the flip.
- **Village:** a timber-framed cottage (individual stones and shingles, sculpted snow, dormer, icicles, wreath,
  frosted amber windows) and a chapel (bell, working clock hands, stained glass). It also has needle-by-needle pines,
  a decorated tree with presents, a pond with two figure-eight skaters, a footbridge and stream, a swinging lantern,
  a snowman, a child pulling a sled, a sleeping fox under its own pine, a reindeer, a cardinal, string lights,
  footprints, sled tracks, and a red steam train with turning wheels and side rods.
- **Room:** a plank sill, a Fair Isle blanket built stitch by stitch (instanced), cocoa with marshmallows and steam,
  a candle, leather books and spectacles, pine cones with spiral-arranged scales, cinnamon and dried orange,
  a multi-pane frosted window, a moonlit valley with village lights and falling snow, velvet curtains and fairy lights.

## Rendering techniques
- **Refraction by geometry warp, not screen-space tricks.** For concentric shells, `n·r·sin θ` is invariant, so a
  camera ray crosses the water on a line whose impact parameter is `b/1.333`, whatever the glass shell does. Each
  interior vertex solves (Newton, in the vertex shader) for the sphere entry point whose refracted ray passes
  through it. This gives true ball-lens magnification with correct depth and antialiasing. The extreme stretch at
  the limb is softened. Flakes refract only their centre, so they never smear.
- **Glass composite.** The sphere is traced analytically, so its edge is antialiased. It has Schlick Fresnel
  (F0 = 0.04, glass at 1.5) and a refracted, slightly dispersed room cubemap behind the water. It also has a fainter
  second-surface ghost, the inner shell ring, limb darkening and the lower caustic crescent. Glints come from a
  mullioned window, the flickering fireplace, pinpoint fairy lights and the real candle position.
- **Lighting.** Baked per-vertex ambient occlusion against a 200³ voxel copy of the village, 16-tap rotated
  soft shadows, eight warm point lights inside the globe, and procedural wood, stone, snow-sparkle, fur and fabric.
  Characters are smooth-blended signed-distance shapes meshed with surface nets.
- **Post.** Gather depth of field on the room only, so the globe stays sharp. Aperture-shaped bokeh sprites with
  occlusion, frost drawn after the blur so the ferns stay readable, multi-level bloom, ACES, grade, vignette and
  frame-seeded grain.

## Physics (`src/40_sim.js`)
Fixed 120 Hz steps, seeded, integrated in the globe's own frame. 30,500 flakes and 3,000 glitter flecks.

| Effect | Model |
|---|---|
| Gravity and buoyancy | Settling at a per-flake terminal speed (bigger sinks faster) along the **effective** gravity `g − a_globe`, so jerking the globe throws the snow. |
| Drag | Slip relative to the water relaxes with a 0.05–0.15 s time constant. Flakes are nearly as dense as water, so the water carries them exactly and only the slip lags. This avoids a fake centrifuge. |
| Spin lag | The water's angular velocity chases the globe's (τ = 1.8 s) and is applied as an exact rotation. After a turn the water keeps swirling. |
| Slosh | A damped 1.55 Hz oscillator, driven by the globe's acceleration, sets the strength of a **Hill spherical vortex**: divergence-free and tangent at the glass. |
| Turbulence | 19 Fourier modes in three bands, plus vortices shed by sharp jolts. The velocity is **∇×(ψA)**, where ψ fades the vector potential to zero at the glass. That is divergence-free with no flow through the wall. Shaking pumps each band's energy, and they decay at τ = 3.35, 2.4 and 1.6 s. Midpoint sampling is used while stirred. |
| Flutter | Each flake has its own tumble axis and spin rate (faster in shear), an oscillating side-slip, and a size-dependent shape. |
| Collisions | The glass sphere, plus a 112³ signed-distance field of the ground, roofs, chimney, trees, props and figures. |
| Resting and drifts | A flake rests where its support faces up against effective gravity and the water is calm. A 58³ deposit grid makes crowded cells solid, with a sideways avalanche step, so snow builds real drifts and piles on the dome. |
| Release | A per-flake hold angle and delay make snow **peel** off roofs as the globe turns. A per-flake scour threshold and jolts kick it back up. |
| Extras | The lantern is a damped pendulum. The bubble is driven by buoyancy to the highest point on the glass; the village floor stops it, so upside down it sits where glass meets ground. |

Measured over the final cinematic (`tools/stats.js`), with no flakes outside the glass and no NaNs at any sample:

| t (s) | 0 | 4 | 5.8 | 9.5 | 13 | 16 | 18 | 20 |
|---|---|---|---|---|---|---|---|---|
| flakes afloat | 5.3k | 1.2k | 31.7k | 32.8k | 30.0k | 21.0k | 14.3k | 6.8k |

An earlier version damped the flow near the wall by deleting its radial part. `tools/stats.js` showed 70–90% of
airborne snow collecting in the outer shell. The vector-potential field, exact spin and midpoint step fixed that.

**Cinematic.** The globe lifts at 4 s, turns over by 6.2 s and tips toward the camera so the hanging village stays
in view. It shakes with three jolts until 10 s, rights itself, and settles with a small bounce at 11.6 s. Globe pose
and camera are pure functions of `t`; the camera uses monotone cubic tracks, so it cannot overshoot or jitter.
The glass, base and key were projected through the camera for every frame from 4 to 12 s. All stay in frame, with
at least 39 px to spare. This check caught a 12 px clip at 5.12 s, which was fixed. The final push-in toward the
cottage window crops the right side of the globe on purpose.

## Determinism
`tools/verify.js` renders the same times repeatedly: forwards, after rewinding, and in a fresh tab.
- The simulation state (every particle array, the deposit grid and the fluid fields) is **bit-identical** on every path.
- Frames are byte-identical in most checks. On the RTX 3090 one path (the first frame straight after a long rewind)
  repeatably differs in **1–2 of 518,400 pixels by 1/255**. It traces to half-float values in the room's shadow and
  blend passes, and I attribute it to GPU rounding. It is invisible, but it is not a strict byte match.
- Four-sample (and occasionally two-sample) multisampled blending was a larger source of such noise. `renderAt`
  therefore renders the room without multisampling and the interior at 2×, on top of supersampling. It also draws
  one throw-away frame before its first output.

## Render command
Run from this folder. The tools live in `tools/` (`playwright-core`; Edge; ffmpeg on PATH).

```
node tools/build.js                                             # src/*  ->  snowglobe.html
node tools/render.js video --ss 2 --crf 17 --out snowglobe.mp4  # 1200 frames through renderAt
node tools/render.js stills 0 6.5 8.5 --ss 2                    # individual frames into work/
node tools/verify.js                                            # determinism + interactive checks
node tools/stats.js                                             # snow statistics over the timeline
```

`render.js` serves the folder on a random 4xxxx localhost port and starts headless Edge with
`--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --force_high_performance_gpu`. It aborts on software WebGL.
The renderer used was `ANGLE (NVIDIA GeForce RTX 3090, Direct3D11)`.

Each frame is rendered at 2160×3840 and filtered down to 1080×1920 in the final shader. The raw RGBA is uploaded
from a Web Worker and piped into
`libx264 -preset slow -crf 17 -profile:v high -pix_fmt yuv420p -movflags +faststart` with BT.709 tags and no audio.
It was never screen-recorded.

## Performance
- The final render takes about 5.5 minutes.
- Live mode ran at about 55 fps at 1280×800 on the RTX 3090.
- On the machine's integrated AMD GPU it managed 10–15 fps (measured on an earlier build), with automatic
  resolution scaling. It is playable there but not smooth.

## Known limits
- Reflections and the lensed background come from a cubemap with flat stand-ins for the window and sill, so they
  are not fully ray traced.
- The pond does not mirror the village. Its warm glints are painted into the ice texture.
- Collision shapes are simplified, so a flake can rest slightly inside or above a bough.
- Characters and train do not push the snow around.
- The smallest props (footprints, fox, child and sled) are only a few pixels in the wide shots.

## Build time
Started 2026-11-30 16:13:51, finished 18:12:04 (-0600): **1 h 58 min** wall clock, including four full 1200-frame renders and all review passes.
