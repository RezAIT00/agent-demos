# China at Night — floating voxel diorama

Model: Claude Fable 5.2 (xhigh) · built 2026-12-12 · three.js r170

| File | What it is |
|---|---|
| `china-night.html` | The whole scene in one self-contained file (158.6 KB). Only external dependency: `three@0.170.0` (core + `examples/jsm` addons) from jsDelivr through an import map. |
| `china-night.mp4` | 1080×1080, 30 fps, 360 frames, 12.000 s, H.264 High, yuv420p, CRF 14, faststart, no audio — 22,030,428 bytes. |
| `stills/` | Four PNG frames taken from the finished MP4 (t = 0.0, 2.0, 6.0, 9.5 s). |
| `render.mjs` | Offline renderer (headless Edge + ffmpeg). |
| `verify.mjs` | Determinism / loop check (raw pixel comparison). |
| `src/`, `build.mjs` | The readable sources; `node build.mjs` concatenates `src/p*.js` into `src/template.html` → `china-night.html`. |
| `shot.mjs`, `dbg.mjs`, `test/` | Dev helpers (stills at any time/camera, live-mode check, seam metric). |

Open `china-night.html` normally and the 12 s loop plays live (square canvas, no UI).
With `?render=1` it exposes `window.renderAt(t)` (seconds), which poses everything and renders exactly one frame.

## What is in the scene

One irregular sky island (stepped strata, broken ledges, hanging roots and stalactites, rim lamps, lantern strings under the ledges) plus three islets, ≈ 46,200 static voxel boxes and ≈ 2,700 animated ones.

- **Shanghai, back right** — Lujiazui on a bend of the Huangpu: Oriental Pearl (three columns, big lower sphere, smaller upper sphere, mast, magenta/violet LED chase), Jin Mao (tiered, gold), SWFC (trapezoid opening, outlined edges), Shanghai Tower (tallest, twisting, cool white-blue spiral, red beacons), a row of lower towers running one synchronized LED colour wave. Opposite bank: the Bund — seven stone buildings in warm gold floodlight including the Customs House clock tower, the HSBC dome and the Peace Hotel's green pyramid, with a crowded promenade. On the river: four cruise boats outlined in multicolour LEDs, four ferries crossing, long rippling reflections. Above it: a 330-drone show morphing lotus → koi → heart.
- **Great Wall, back-left ridge** — one continuous wall as at Simatai: grey stone courses, paired crenellated parapets, stair flights, warm lamps drawing an S-curve, four watchtowers of different sizes glowing through arched windows (the nearest shows brick arch surrounds and battlements), 20 walkers carrying lanterns.
- **Forbidden City, middle terrace** — red walls, golden roofs, U-shaped Meridian Gate with five pavilions and red lanterns, marble bridge, Gate of Supreme Harmony, courtyards, Hall of Supreme Harmony on a three-tier marble platform with double eaves and red columns, four corner towers mirrored in a still moat with 64 lotus lanterns.
- **Lantern street and night market** outside the gate — pailou arches, rows of red lanterns, coloured awnings, stalls with steam and grill smoke, crowds, a 34-segment dragon lantern carried on poles in a travelling wave, 24 square dancers in sync.
- **Li River valley, front** — steep karst peaks uplit in soft colour with low mist, Sun (9-storey, gold) and Moon (7-storey, silver-white) pagodas mirrored in a small lake, five cormorant rafts with bow lanterns, a grey stone arch bridge, rice terraces, farmhouses with lit windows, bamboo grove with one panda asleep in a tree fork and one munching, broad waterfalls off the rim, 40 sky lanterns rising.
- **Lower terrace** — an 8-car white Fuxing train with lit windows loops the terrace, crosses a stone viaduct and disappears into a tunnel (one lap per loop). Nine e-scooters with headlights on the riverside road.
- **Islets** — Chongqing Hongyadong (nine tiers of gold-lit stilt houses on a cliff), Harbin ice castle (candy colours cycling, snowfall, beams), Xi'an Big Wild Goose Pagoda (gold floods, fountain with arcing jets).

Signs use abstract light bars only. At this scale a sign is about 10 px wide, too small to draw correctly formed Chinese characters, so none are drawn.

## Key techniques

- **Everything is instanced boxes.** Two `InstancedMesh`es (static world, dynamic actors) share one `MeshStandardMaterial` patched with `onBeforeCompile`. Per-instance attributes carry colour, emissive colour and a pattern mode, so window grids, LED chases, brick and stone courses, roof tiles, the Shanghai Tower spiral, Pearl sphere patterns, ice colour cycling, dragon scales, lantern sway and waterfall streaks are all procedural in the shader — no textures.
- **Baked 3D light volume.** About 780 coloured point lights (lamps, lanterns, floods, uplights, neon) are accumulated once into a 208×124×126 RGBA16F 3D texture and sampled per pixel, so every lit place tints its surroundings at no per-light cost. A second volume holds four animated groups (Lujiazui LED wave ×2, Harbin, drone show) scaled by a uniform. A soft knee keeps hot spots from clipping.
- **Lighting and post.** Cool moon directional light with a 4096² PCF-soft shadow map, violet/blue hemisphere fill, GTAO ambient occlusion, UnrealBloom at a fixed 1080² internal size (strength 0.42, threshold 1.0, so only emitters bloom and the look is resolution-independent), a small saturation/vignette grade, ACES tone mapping in the OutputPass.
- **Reflections in all water.** One planar reflection per water level (Huangpu + moat, Li River + lake, Xi'an pool): mirrored camera with an oblique clip plane, sampled with time-periodic ripples and a vertically stretched multi-tap blur for long streaks. The moat uses a low ripple factor so the corner towers mirror cleanly.
- **Sky.** Shader dome with gradient, hashed twinkling stars and thin cloud, moon disc with maria, cloud sea far below; the sky group counter-rotates slightly so the moon stays framed.
- **Motion.** Every animation is a pure function of `t` with a period that divides 12 s (1, 1.5, 2, 3, 4, 6, 12 s). Particles (steam, smoke, mist, snow, spray, fountain arcs) are looped analytically in the vertex shader. Camera: `az = az0 − 22.5°·cos(2πt/12)` (45° sweep and back) with a 6.5 % cosine push-in, so pose and velocity match at the seam.
- **Determinism.** Seeded RNG at build time, no wall clock, no frame-to-frame state. One thing had to be fixed: hardware MSAA combined with additive sprites was not bit-stable on this GPU (a handful of pixels differed by 1/255 between two identical renders). Render mode therefore turns MSAA off and anti-aliases by 3× supersampling instead; live mode keeps 4× MSAA.

## Checks that were run

- `node verify.mjs 3240` — six times rendered twice out of order: **0 differing values** each; `renderAt(12)`, `renderAt(24)` and `renderAt(-12)` vs `renderAt(0)`: **0 differing values** (42 M channel values compared per pair).
- Raw seam continuity (mean absolute difference per channel, 0–255): 358→359 = 0.845, **359→0 = 0.615**, 0→1 = 0.598 — the wrap step sits between its neighbours.
- Encoded video: frame-to-frame difference over all 359 pairs follows the camera speed smoothly with no spikes. The 359→0 pair measures slightly higher than its neighbours in the MP4 (about 1/255 mean luma) because frame 0 is a keyframe and frame 359 is not; that is codec noise, not a scene difference.
- GPU confirmed through `WEBGL_debug_renderer_info`: `ANGLE (NVIDIA, NVIDIA GeForce RTX 3090 Direct3D11 vs_5_0 ps_5_0, D3D11)` — not SwiftShader.
- Frames reviewed from the encoded file at 0, 3, 6, 9 s and the last frame, plus close-ups of every district during the build. Fixed along the way: blown-out Bund and market (soft knee, lower bloom), Bund seen end-on (river re-angled), moat too narrow to reflect, muddy forest bowl (cool uplights), blocky waterfall pattern, over-bright dragon, Harbin islet touching the frame edge, a NaN in the beam shader.
- Live mode opened from `file://`: about 58 fps at 800×800, no console errors.

## Reference facts used

| Landmark | Facts | Night look reproduced |
|---|---|---|
| Oriental Pearl Tower | 468 m, 1994, three 9 m columns, 11 spheres; lower sphere 50 m, upper 45 m | Spheres and columns run magenta-pink / violet LED patterns; thin lit mast |
| Shanghai Tower | 632 m, 128 floors, 2015, Gensler; body twists about 120° | Cool white-blue, a light band spiralling up the twist, red aviation beacons |
| Shanghai World Financial Center | 492 m, 101 floors, 2008, KPF; trapezoid aperture at the top | Dark glass with outlined edges and a lit opening |
| Jin Mao Tower | 420.5 m, 88 floors, 1999, SOM; tiered like a pagoda | Warm gold, crown brightest |
| The Bund | About 1.5 km and 52 buildings; Customs House (1927) clock tower, HSBC Building (1923) dome, Peace Hotel (1929) green copper pyramid | Uniform warm gold floodlight on stone; busy promenade; LED-outlined cruise boats and cross-river ferries |
| Great Wall at Simatai | Ming-era, 5.4 km, 35 watchtowers, Miyun District; the section open for night visits (from Gubei Water Town) | Warm lamps along the walkway tracing the ridge; towers lit from inside |
| Forbidden City | 1406–1420, about 72 ha; U-shaped Meridian Gate with five pavilions; Hall of Supreme Harmony on a three-tier marble terrace, double-eaved roof, yellow glazed tiles; 52 m-wide moat; corner towers famous for their moat reflection | Red walls and gold roofs under warm floods with red lanterns at the gate — the palace is rarely lit; this follows its Lantern Festival night openings |
| Guilin Sun and Moon Pagodas | On Shan Lake; Sun 41 m, 9 storeys, copper-clad; Moon 35 m, 7 storeys, glazed tile | Sun gold, Moon silver-white, both mirrored in the lake |
| Li River | Karst towers between Guilin and Yangshuo; cormorant fishermen on bamboo rafts fish by lantern light | Peaks uplit in soft colour, low mist, raft lanterns |
| Hongyadong, Chongqing | 11-storey, roughly 75 m stilt-house complex stepped down a cliff above the Jialing River (2006) | Every tier glowing gold |
| Harbin Ice and Snow World | Held each winter since 1999; built from Songhua River ice with lights frozen inside | Translucent blocks cycling through candy colours |
| Giant Wild Goose Pagoda, Xi'an | Tang dynasty (652, rebuilt 704), 7 storeys, about 64 m, brick; large musical fountain on the north square | Gold floodlight, fountain in front |
| Fuxing (CR400) | China's 350 km/h high-speed train, white body | White cars with lit window strip |

Tower heights are to one scale (metres ÷ 14): Shanghai Tower 45.1 > SWFC 35.1 > Oriental Pearl 33.4 > Jin Mao 30.0 units.

## Exact render command

Requirements: Node, `playwright-core` (installed locally: `npm i playwright-core@1.49.1`), Microsoft Edge or Chrome, `ffmpeg` on PATH.

```
cd <this folder>
node render.mjs
```

Defaults are `--ss 3240 --crf 14 --out china-night.mp4 --frames 360`. The script serves the HTML on a random port in 40000–48999, launches headless Edge with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --force_high_performance_gpu`, loads `china-night.html?render=1&size=3240`, refuses to continue on a software renderer, then for frames 0–359 calls `renderAt(frame / 30)` and pipes each frame as lossless PNG into:

```
ffmpeg -y -hide_banner -loglevel warning -f image2pipe -framerate 30 -c:v png -i - ^
  -vf "scale=1080:1080:flags=lanczos+accurate_rnd+full_chroma_int:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p" ^
  -frames:v 360 -r 30 -c:v libx264 -profile:v high -level:v 4.2 -preset slow -crf 14 -pix_fmt yuv420p ^
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -movflags +faststart -an china-night.mp4
```

Nothing is screen-recorded. The render took 108 s (about 0.3 s per 3240×3240 frame).

`ffprobe` on the result: h264 High, level 4.2, 1080×1080, yuv420p, bt709 / tv range, 30/1 fps, `nb_frames=360` (360 counted), `duration=12.000000`, about 14.7 Mbit/s, one video stream, no audio, `moov` before `mdat`.

Tool versions: three.js 0.170.0, Edge 158.0.4370.61, playwright-core 1.49.1, ffmpeg 8.1, Node 25.2.1.

## Build time

About 1 h 30 min wall clock (20:11 → 21:41 CST), including the 108 s final render.
