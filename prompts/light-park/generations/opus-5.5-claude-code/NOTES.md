# Light Park — floating voxel diorama at night

`light-park.html` is one self-contained page. Its only dependency is three.js **0.170.0** (core + `examples/jsm`), loaded from jsdelivr through an import map. All geometry, textures, the moon and the sky are generated in code.

`light-park.mp4` is 1280×720, 30 fps, 14.0 s, 420 frames, H.264 High, yuv420p, CRF 16, `+faststart`, no audio. Captured deterministically through `window.renderAt(t)`.

## What was built

**Island**
- Column-based voxel terrain (≈150×128 columns) with per-vertex AO and shader-rounded voxel edges.
- Top: lawns, winding paths, hedges, about 80 trees.
- Underside: layered soil and rock strata with glowing pink, teal and violet crystal veins, tapering into jagged spikes.
- About 80 vines with fairy-light bulbs hang over the rim.

**Water**
- A mirror lake (three.js `Reflector`, custom shader with fresnel, fountain ripples and boat wakes).
- A flowing stream and channel, with a footbridge that couples stand on.
- A waterfall off the rim: a bowed additive curtain lit from inside, with cycling colours, spray and glowing mist below.

**Islets** (4): a lantern tree, a lighthouse with a turning volumetric beam, a bench under a lamp post with two sitters, and a neon swing with a kid.

**Light installations**
- **Light tower:** a lattice spire with a faceted crystal, 4 sweeping searchlights, and 9 lasers. 5 fan into the haze and 4 sweep the ground, leaving coloured spots.
- **Tunnel of light:** about 2,300 bulbs with colour chases, crowds walking through.
- **Field of light:** about 2,400 orbs on stems over the hillside, shifting in slow hue waves.
- **Dancing fountains:** 11 jets and 6 leaping arcs on the lake, lit from below.
- **Lantern sculptures:** a panelled whale undulating over the lake, a school of lantern koi circling the tower, 6 giant flowers that open and close, and jellyfish among the trees.
- **Ferris wheel** with chasing LED patterns and gondolas; **carousel** with warm bulbs, horses and riders.
- **Canopy walk** with paper lanterns, and 20 trees wrapped in 260 fairy lights each.
- **Light train** with lit windows and a headlight beam, looping its own track.
- **Food stalls** with string lights, signs and steam.
- **Sky lanterns:** 48 rise off the lake, and 8 drift past the camera.
- **Fireflies** in the reeds and **moths** at the lamps.
- **Fireworks finale** (last 3 s): 15 bursts of four types (peony, ring, willow, crackle). Rockets leave trails, and the smoke is lit by the bursts and reflected in the lake.

**Life**
- About 975 three-voxel people:
  - crowds and walkers on every path, in the tunnel and on the canopy walk;
  - families with glowing balloons, kids with glow sticks, couples on the bridge;
  - a lakeshore crowd, queues at the stalls.
- 4 rowboats with lanterns, 4 swans and an owl.

**Timeline**
- 0–0.42 s: a dark, moonlit park. Water, fireflies and crowds are already moving, and a charge pulse climbs the tower.
- From 0.42 s: a switch-on wave races out from the tower at 62 u/s, shown as a visible coloured ring. Every installation flickers on as the wave passes it.
- Throughout: a ~30° orbit plus a push-in toward the tower and lake.
- 11–14 s: the fireworks finale.

## Key techniques

**Top-down HDR light map** (how thousands of sources cast real coloured light):
- Each frame, about 9,000 light splats (one per lamp, orb cluster, arch, fountain and so on) are drawn additively into a 1024² half-float render target covering the island.
- Alpha stores luminance-weighted light height.
- Every lit material is patched with `onBeforeCompile` to add `lightmap × albedo × normal-factor × height-falloff`.
- The light-map gradient gives side faces directional shading.
- So grass, trees, water banks, people and boats pick up coloured pools from every installation.
- 16 real `PointLight`s add strong local light for the crystal, the wheel, the whale, the fireworks and so on.
- The moon is a `DirectionalLight` with 4096² PCF-soft shadows.

**Haze:** five additive slabs sample the light map, so the air above the installations glows in matching colours.

**Volumetric beams:** additive cone and cylinder shaders with view-dependent edge falloff, used for searchlights, lasers, the lighthouse and the train headlight.

**Batching:** everything repeated is instanced, through static and dynamic instanced batches, bulb sets with per-frame colours, and billboard sprite batches for glow, sparks and smoke.

**Determinism:**
- All motion is analytic in `t`.
- Randomness comes from a seeded mulberry32 and integer hashes.
- Flicker hashes are keyed per frame.
- `renderAt(t)` poses and renders exactly one frame, with no wall clock involved.

**Post:**
- Half-float MSAA (4×) composer, `UnrealBloomPass` (0.5 / 0.42 / 1.0), ACES filmic tone mapping.
- The patched materials clamp output and guard against NaN, so bloom never blows out.

**Capture:** the page renders at 2× (2560×1440). `captureFrame(t)` downsamples to 1280×720 with high-quality smoothing and returns a PNG, which is piped to ffmpeg.

## Source layout

- `src/` holds the readable sources: `01_core`, `02_world`, `03_park`, `04_life` and `05_main`.
- `node build.mjs` concatenates them into `light-park.html`.
- `render.mjs` does the capture. It runs a static server on a random 4xxxx port and drives the local Edge through `playwright-core` on the real GPU. It aborts if WebGL reports SwiftShader.
- Renderer used: `ANGLE (NVIDIA, NVIDIA GeForce RTX 3090 Direct3D11 vs_5_0 ps_5_0, D3D11)`.

## Exact render command

```
cd <this folder>
npm install                      # playwright-core 1.65.2 (uses the installed Microsoft Edge)
node build.mjs                   # src/* -> light-park.html
node render.mjs video light-park.mp4
```

`render.mjs video` loads `light-park.html?capture=1&ss=2` and calls `captureFrame(i/30)` for i = 0…419. It pipes the PNGs to:

```
ffmpeg -f image2pipe -framerate 30 -c:v png -i - -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p \
  -c:v libx264 -preset slow -crf 16 -profile:v high -pix_fmt yuv420p \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv \
  -r 30 -movflags +faststart -an light-park.mp4
```

To render stills, run `node render.mjs stills <dir> <t1> <t2> …`. Opened normally, the page plays live in a loop.

## Timing

- Total wall-clock: about **1 h 01 min**, from roughly 08:26 to 09:27 local time on 2026-12-03.
  - That covers building, about six render-and-critique passes on stills (bloom and exposure, sky, lasers, moon framing, firework flashes, lantern shapes, waterfall body) and the final capture.
- Final video capture: **18.7 s** for 420 frames at 2× supersampling (about 21 s including the browser launch).
