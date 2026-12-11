# Blockworld HDR: sunrise block valley

A 14-second, one-take cinematic of an invented world built from 1 m cubes. It is one self-contained three.js page (`blockworld-hdr.html`) plus a deterministic 1920×1080 / 30 fps capture (`blockworld-hdr.mp4`).

## What was built

- **World.** It is generated in code from deterministic noise: a 320×144×416 full-voxel core around the camera path, plus an 800×752 m far heightfield.
  - Terraced, eroded west cliffs with grassy ledges and sedimentary banding.
  - A meandering river with a waterline shelf of gravel, mud, sand and mossy stones.
  - A 29 m, 6 m-wide waterfall fed by a plateau stream into a plunge pool.
  - Pine and broadleaf forests: multi-lobed, ragged crowns with translucent leaves.
  - Snow-capped ridged peaks, with snow above about 112 m and packed snow down the step faces.
- **Cave.** It is carved into the cliff: a capsule tunnel plus a noise-warped chamber. Inside:
  - basalt around a lava pool;
  - a 15 m lava fall flowing down the back wall;
  - ore veins (blue, red, gold) placed by 3D noise veins, never on the outside face.
- **Village.** Seven timber-and-stone houses with glowing parallax interiors behind glass, chimneys with smoke, lanterns, a plank bridge on cobble piers, a path network, and crop fields (wheat and leafy rows) cut by irrigation channels.
- **Life.** All characters and creatures are invented, blocky and procedural:
  - villagers walking, chatting, hoeing and herding, and a fisher on the bridge with a line and a bobber that makes ripples;
  - a grazing herd of "mossbacks" (shaggy cream grazers with moss-grown backs);
  - a bird flock crossing past the waterfall, plus high circling birds;
  - river fish and one jumping fish with a splash and ripple rings;
  - 260 drifting leaves, lava embers, waterfall spray and mist, fireflies in the shaded meadows, and about 74k swaying grass tufts.

## Key techniques

- **Procedural PBR texture array.** It is built on the GPU at start-up: 29 layers × (albedo + height, normal + roughness + emissive). One shader program per layer, compiled in parallel with `renderer.compileAsync`, which takes about 2 s at 1024².
- **Terrain shading.**
  - Parallax occlusion mapping (up to 24 steps, near only).
  - Per-edge bevels driven by neighbour bits, which tilt the normal so every block has a rounded edge.
  - Vertex AO, continuous 3D rock mottling, strata and water-stain streaks.
  - Wetness and puddles near water, and underwater caustics.
- **Baked light volumes.** Three 3D textures are made by voxel ray marching on the GPU:
  - sun visibility and sky visibility;
  - one-bounce coloured indirect light;
  - emissive light from about 190 sources (lava, lava fall, ore clusters, windows, lanterns), with soft occlusion.

  These drive coloured bounce, the cave's lava glow and the village lights.
- **Sky.** Physically based single-scattering Rayleigh + Mie sky, baked to an HDR equirect environment map and SH irradiance, with the sun at 7.5° elevation.
- **Shadows.** Three cascades: a 4096² dynamic near cascade (animated creatures and grass), an 8192² static core cascade (5.3 cm/texel) and a 4096² far cascade. PCSS-style soft filtering is used up close, and screen-space contact shadows come from the AO and seams.
- **Water.**
  - Two-phase flow-mapped normals, plus ripple rings from the bobber, fish and rises.
  - Refraction with depth-checked offsets and Beer–Lambert absorption.
  - Screen-space reflections (56 steps + binary refine) with sky fallback.
  - Fresnel, sun glitter, shore and fall foam.
- **Waterfall.** Scrolling streak sheets with premultiplied alpha, spray clumps, a billowing mist and a pool mist term in the fog.
- **Lava.** Advected Worley crust plates on the pool and flowing crust streaks on the fall, with a temperature ramp. Heat shimmer is a screen-space distortion pass over the lava.
- **Volumetrics.** A 64-step fog march per pixel (2× supersampled) that combines:
  - Henyey–Greenstein phase;
  - cascade-shadowed sun, which gives god rays;
  - sky and bounce light from the volumes;
  - lava-lit cave haze;
  - a valley fog layer that thins over the shot ("burning off");
  - aerial perspective to the far peaks.
- **Post-processing.**
  - Seven-level energy-conserving bloom (Karis average on the first level).
  - Lens flare: ghosts, halo, sun starburst and disc ghosts gated by sun visibility.
  - Depth of field with a circle of confusion from the focus distance and aperture on the close shots.
  - AgX tone mapping with a small punch look, applied per supersample before the 2×2 box downsample.
  - Vignette, luminance-weighted film grain and dither.
- **Rendering.** HDR half-float throughout. Capture mode renders at 3840×2160 (2× supersampling) with 4× MSAA, then tone maps and downsamples to 1920×1080.
- **Camera.** Hermite-interpolated keys (position, target, fov, focus, aperture, exposure, roll). A build-time clearance check confirms no block within 2 m of the lens on all 421 frame times. Trees are kept out of the opening shot's sight lines to the waterfall and the sun.
- **Determinism.** `window.renderAt(t)` sets every time-dependent uniform and prop transform from `t` alone, so it never reads the wall clock. Particles use hashed seeds and closed-form motion. When the page is opened normally it plays live in a loop; `?t=8.4` freezes a frame.

## Files

- `blockworld-hdr.html` is the deliverable. The only dependency is three@0.170.0 (core + addons) from jsDelivr via an import map.
- `src/` holds the readable sources; `node build.mjs` concatenates them into the HTML.
- `render/render.mjs` is the capture script (playwright-core 1.65.2 driving Microsoft Edge on the real GPU). `render/debug.mjs` and the snippets in `render/test/` were the review and debug tools.
- `stills/` holds PNG frames extracted from the final MP4.

## Exact render command

```
cd render
npm install            # playwright-core (already installed in render/node_modules)
node render.mjs --video --frames 420 --crf 16          # writes ./blockworld-hdr.mp4 (paths resolve from the project root)
```

`render.mjs` does the following:

1. Serves the folder on `127.0.0.1:4xxxx`, a random high port.
2. Launches Edge headless with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`.
3. Refuses to run if `WEBGL_debug_renderer_info` reports SwiftShader. This run reported `ANGLE (NVIDIA, NVIDIA GeForce RTX 5090 Direct3D11 vs_5_0 ps_5_0, D3D11)`.
4. Waits for `window.__ready`, calls `renderAt(i/30)` for i = 0…419, and pipes each canvas PNG into ffmpeg:

```
ffmpeg -f image2pipe -framerate 30 -c:v png -i -
       -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv
       -c:v libx264 -profile:v high -preset slow -crf 16 -pix_fmt yuv420p
       -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv
       -r 30 -frames:v 420 -movflags +faststart -an blockworld-hdr.mp4
```

Stills are extracted from the encoded MP4 with `ffmpeg -ss <t> -i blockworld-hdr.mp4 -frames:v 1 stills/<name>.png`.

## Timings

All timings are from the final capture on an RTX 5090 with Edge 158 headless, ANGLE D3D11 (`render/video-run.log`).

### Page initialisation, capture mode (2× supersampling, 4× MSAA, 1024² textures)

| Step | Elapsed |
|---|---|
| World generation | 0.57 s |
| Meshing (328k core faces, 436k far faces, 1.6M leaf faces, 103k grass tops) | done at 1.22 s |
| Texture-array shaders, compiled in parallel | 0.8 s |
| Textures | done at 2.26 s |
| Light-volume bake (3 passes, 191 emitters) | done at 3.28 s |
| First frame, including shader warm-up of every material | 10.66 s |

### Capture

| Measure | Value |
|---|---|
| Steady-state per frame (`renderAt` + 3840×2160 render + PNG readback) | ≈ 161 ms |
| 420 frames rendered and encoded | 69.3 s |
| Whole script, launch to finished MP4 | 80.5 s |

### Output, verified with ffprobe

- 1920×1080, H.264 High, yuv420p, BT.709 tags, 30/1 fps.
- 420 frames, 14.000 s.
- About 51.3 Mb/s at CRF 16, 89.8 MB.
- Video only, with `moov` before `mdat` (faststart).

### Live mode

Opening `blockworld-hdr.html` normally takes a few seconds to initialise (at 1.0× resolution, 3072² near shadows), then loops the 14 s move in real time.

## Review process

Frames were rendered and inspected repeatedly through `render/debug.mjs` contact sheets, at reduced and then full quality. Each pass was critiqued and fixed. The main fixes were:

- **Cave.** It washed out to beige. The cause was about 250 ore lights summing to white plus +1.6 EV. Fixed with fewer, chunkier ore veins, dimmer and more saturated emitters, and lower cave exposure.
- **West cliff.** It was a flat 30 m wall. It became terraced, eroded bands with grassy ledges, strata, water stains and continuous 3D mottling.
- **River banks.** Canal-like sand strips became a gravel, mud and mossy-stone shelf at the waterline with a grassy upper bank.
- **Mist.** A dense mist column hid the waterfall. Pool mist, aerosols and the forward-scatter lobe were reduced.
- **Snow.** It rendered as rock on the far mesh's step faces. Snow now runs down those faces, and the main peak was moved to the north-west so its east flank catches the low sun.
- **Lava and gold.** Both blew out to cream under AgX. Their hot colours were saturated and their emission lowered.
- **Pull-out.** A 112°/s whip pan during the cave exit was eased to at most 52°/s.

The final MP4 was checked at 0, 3, 6, 9, 12 and 13.97 s.
