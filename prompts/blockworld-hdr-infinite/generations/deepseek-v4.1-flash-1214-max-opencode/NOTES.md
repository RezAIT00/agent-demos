# Emberfall Valley — Endless World (infinite revision, 14 s, 1920×1080 @ 30 fps)

An original block-world sunrise film rendered entirely in a single self-contained three.js page.
Nothing is loaded except pinned `three@0.170.0` from jsDelivr (`importmap`); every texture, normal map,
roughness map, emissive map, cloud map, sky, water, lava, creature and **every chunk of terrain** is
generated in code. This revision keeps the original Emberfall Valley opening and replaces the cave /
valley-finale second half with a seeded, deterministic, endlessly streaming chunked world.

## Deliverables

| File | Size | Notes |
|---|---|---|
| `blockworld-hdr.html` | 363,376 bytes (354.9 KB) | Single self-contained page. Live mode plays the 14 s film, then keeps flying forward forever over freshly generated terrain. `?free=1` = free-fly camera. `window.renderAt(t)` = deterministic frame capture. |
| `blockworld-hdr.mp4` | 82,845,952 bytes | 1920×1080, 30 fps, 420 frames, 14.0 s, H.264 High@4.2, yuv420p, CRF 16, `+faststart`, no audio. |
| `stills/01-sunrise-river.png` | 2,832,719 bytes | Extracted from the MP4 at t = 0.0 s (byte-identical MD5 to the original film's frame 0 still: `4F369B4955808D4FFA0AB6AC76A319B8`). |
| `stills/02-village-bridge.png` | 2,610,285 bytes | t = 4.7 s — gliding past the village, bridge, fisherman, Reedfolk, herd, lanterns. |
| `stills/03-infinite-lake-crags.png` | 2,423,634 bytes | t = 12.4 s — over generated terrain: forests, lake/river, rock crags with lava-cave glow, haze. |
| `stills/04-endless-sunrise.png` | 2,193,785 bytes | t = 13.9 s — high wide finale: endless block landscape dissolving into the sunrise horizon. |

Supporting tooling: `src/` (modular sources), `build.mjs` (inlines `src/*.js` into the single HTML),
`render.mjs` (Playwright-core + Edge + ffmpeg deterministic capture, with opening + streamed-world
determinism checks), `preview.mjs` (stills helper), `qa_det.mjs` (timeline-jump / unload-regeneration
determinism QA), `qa_compare.mjs` (frame diff against the original build), `qa_live.mjs` (live & free-fly
QA), `qa_scan.mjs` (feature scan / custom viewpoint views), `render_report.json`, `renders/final_render.log`,
`ffprobe.txt`, `package.json`.

## What changed (vs. `…-max`)

- **Kept the beginning.** The home valley (terrain, village, bridge, fields, waterfall, pool, cave, props,
  creatures, foliage, materials, lights, hero trees, grass/reeds/flowers) and the opening camera keys
  `t = 0.00 … 5.00` are unchanged. Home vegetation corridor sampling was decoupled from the new flight path
  (`ORIG_CAM_KEYS`) so the valley keeps its exact original 112 trees / 4,318 grass / 134 flowers / shadows.
  During `t < 5.0 s` the streamed world is hidden, so **frames 0–127 (0.000–4.233 s) render pixel-identical
  to the original build** (verified at t = 0.0, 2.0, 3.5, 4.0, 4.25; max diff ≤ 1 LSB, and 0 at t = 2–4).
- **New second half.** Instead of swinging into the cave and ending back over the valley, the camera now
  glides past the village/bridge (to 5.0 s), banks forward and climbs east-north-east: low over the east
  bank, up across the home snow shoulder, across the old home-grid edge at t ≈ 9.5 s, then out over
  generated terrain to a high wide sunrise finale.
- **Replaced the fixed valley edge** with infinite terrain: outside the original grid, the height blends
  through a 36 m seam-free band into the seeded procedural generator. A low-foothill vista surrounds the
  west / north-west home backdrop so nothing procedural peeks over the home skyline during the opening pan.
- **Post pipeline additions:** energy-conserving distance haze whose colour is evaluated from the same
  procedural sunrise-sky formula (including its warm below-horizon branch) at the view ray, so streamed
  terrain dissolves exactly into the sky behind it — no chunk edge, no horizon band. Haze is 0 during the
  opening and ramps in from 5.6–8.6 s; in live/free mode it is always on.

## Camera timeline (14 s)

| Time | Beat |
|---|---|
| 0.0–4.25 s | **Unchanged opening**: low over the river at sunrise, waterfall + sun behind it, gliding past village and bridge; 52° → 50° lens. |
| 4.25–5.0 s | Continues gliding past the inn, villagers, fisherman, herd; streamed world hidden until 5.0 s, then revealed seamlessly (nearby vista is low foothills; hand-off frame diffs are smooth: 22.9 → 25.2 → 24.1, no spike). |
| 5.0–7.0 s | Turns forward-right across the meadow/flats and climbs (y 5.75 → 14.5); east-bank forests and home waterfall behind; chunks visible. |
| 7.0–9.0 s | Climbs past the home waterfall cliff/east ridge (y 14.5 → 35). |
| 9.0–10.6 s | Crosses the home-grid boundary (x = 55 at t ≈ 9.5 s) and the old mountain shoulder; lake, forests, crags and haze open up ahead. |
| 10.6–14.0 s | Flight over generated terrain: rolling grass hills, mixed green/amber forests, a lake & winding river, three lava-cave crags, a hillside village with glowing windows, distant snow peaks; ends at (78, 94, −160) looking toward (82, 48, −430), ~56° lens, sun upper-right, landscape fading into the golden horizon. |

The original cave, lava chamber, pool water pass and entities are still present in the home valley
(home build log line unchanged: 72,703 cubes across 27 materials) — the new camera simply flies out over
the world instead of visiting them.

## Infinite world generator

**Seed & grid.** `WORLD_SEED = 20261214`. Chunks are **32×32 blocks** (`CHUNK = 32`), vertical range
`y = −4 … 104` (109 voxels), stored with a 1-block padded border (`34×34×109` `Uint8Array`) used for exact
cross-chunk face culling, baked AO and tree canopies crossing seams. Everything (height, surface, trees,
crags, villages) is a pure function of the seed and world coordinates.

**Layered noise heightfield (`rawTerrainInfo`).**
- Domain-warped continent + rolling hills + detail FBM.
- Ridged mountains where a low-frequency mask rises; heights are partially terraced into 5-block risers so
  mountain flanks read as stepped block cliffs. Peak heights ~75–82 m, snowline ~45.5 m ± 3.5.
- **Lakes** from a low/mid-country noise mask, smoothly lowering terrain below the global water level.
- **Rivers** carved along zero-contours of a warped FBM, with -1/0/1 riverbed/bank steps and gently rising
  outer banks; rivers avoid high mountains & lakes.
- Surface selection by height, slope, water/wetness and snowline: grass, mossy grass, cliff, stone,
  basalt, dirt, sand, gravel, riverbed stone/gravel, snow with rock ribs, snow-capped high peaks.
- **Blend into home valley:** for columns outside the original grid within 36 m, height blends to the
  analytic home height (`computeColumn`), giving a continuous block-step join with no seam or hole.
- **Vista skirt:** outside columns west / north-west of home (`x < 44`, distance < 215 m) are smoothly
  pulled toward low foothills (7–11 m); this hides the streamed world behind the home skyline during the
  opening and keeps crags/villages out of that backdrop. The east/north-east flight corridor is untouched.

**Material & meshing.**
- One dedicated **mega atlas** (`makeMegaAtlas`): 31 procedural tiles (existing generators reused + new
  glow and lava tiles) in a 2048×1024 atlas with albedo, normal, roughness and emissive maps. Each tile
  is periodic 224 px content + a 16 px wrap gutter, so mipmaps never bleed across neighbouring tiles.
- One `MeshStandardMaterial` (emissive white × 5.2, alphaTest cut-out leaves, vertex colours) draws every
  chunk. Ore, glow and lava tiles have HDR emissive maps picked up by bloom.
- **Merged greedy-culled chunk mesher:** per block, six faces tested against the padded neighbour grid
  (leaves vs. leaves/logs handled separately; opaque faces under cut-out leaves kept), 4-vertex quads
  with per-tile UVs, per-face directional shade, **baked per-vertex voxel AO** from solid side/corner
  neighbours, and deterministic per-block colour tint. One `BufferGeometry` / draw call per chunk,
  bounding-sphere frustum culled, `castShadow` & `receiveShadow`.

**Trees.** Deterministic candidate at every `(x,z)` (hash prefilter) with density from a forest FBM
(plus sparse lone trees), verified against the exact final column surface (so neighbouring chunks agree
bit-for-bit). 5–9 block trunks + 5 leaf layers + corner tufts; green and autumn-amber (amber zones via a
slow noise + hash). Candidates are evaluated from a 4-block margin and clipped into the padded voxel grid,
so trunks and canopies are complete across every chunk boundary. Trees avoid villages, crags and home.

**Cliff-cave crags (one candidate per 56 m cell, ~42 % active where terrain permits).** Organic crag
footprint with a curved vertical cliff face, skyline variation, stepped shoulders, stratified rock/dirt/
grass top; a carved arched tunnel (≈ 6–7 blocks wide, 6 high, 6–7 deep) with a flattened rocky entrance
pad; lava basin on the chamber floor, a lava fall on the back wall, a glowing lava tongue spilling out
across the pad; dark basalt/cliff volcanic shell around the carved cavity; four ore types (gold / red /
blue crystal tiles, plus HDR bloom) lining the walls and framing the mouth. Crags are rejected if they
would overlap home, the vista skirt, water, too-tall back terrain, or a village.

**Small villages (one candidate per 80 m cell, ~94 % pass the flatness/water checks).** A flattened
15.5 m-radius grassy clearing (4.5 m blend rim) with 3–4 hollow houses: beam corners/top plates, cobble
base, plaster or plank walls, glowing 2-high windows, 2-high door, 1-block overhang stepped pitched roof
in terracotta or slate, cobble chimney; paved 5×5 plaza + path spokes; 4 corner lamp posts + centre lamp
beam with glow block; a small farmland/hay field and hay bales. Block placements are precomputed per
village and written into any chunk they overlap; trees, crags and home keep-out rules are respected.

**Procedural water.** A single huge opaque shader plane at `y = 1.9` follows the camera; terrain hides it
everywhere except carved rivers/lakes. It uses wave-noise normals, Fresnel, analytic sunrise-sky
reflection, HDR sun-glitter path (bloom), deep teal body and drifting current threads. It discards the
home-valley rectangle, where the original analytic reflection/refraction water pass still runs (that pass
was limited to the home rectangle, `z < 58`, `|x| < 55.2` — no visible change in the opening).

**Streaming (`CHUNK_MGR`).**
- `INF_LOAD_R = 420 m` (circular, chunk-AABB distance), `INF_DROP_R = 476 m` hysteresis.
- **Capture / `renderAt`:** `syncFor` synchronously loads every missing chunk within 420 m, then unloads
  chunks beyond 476 m. **Live / free-fly:** `streamFor` adds missing chunks nearest-first inside a 9 ms
  per-frame budget and unloads beyond 476 m; memory stays bounded (≈ 645–660 chunks live, geometry
  disposed on unload).
- Chunk visibility/shadow casting each frame is a pure function of `(chunk, camera)`:
  visible iff `dist ≤ 420.5 m` and not in the hidden opening; retained hysteresis chunks are never drawn,
  so history cannot affect a frame.
- Measured: chunk voxel build ≈ 1.3–1.4 ms, mesh ≈ 3.0–3.2 ms (≈ 4.5 ms per chunk); initial preload 582
  chunks / 3.37 M quads; live holds ~3.5–3.7 M quads, final capture frame loaded 652 chunks / 3.57 M quads.

**Home-valley integration.** Chunks' padded border reads the real home voxel grid (`getB`) for any cell
inside the original grid, and the mesher never emits home columns (home is rendered by the original 27
instanced-material block meshes). Faces are culled against home blocks, so the join at `x = 55`, `z = -124`,
`z = 58` is exact: no z-fighting, no double geometry, no holes.

## Post pipeline (original HDR chain + additions)

Original chain retained: planar mirror reflection at the pool plane → 4K opaque scene → 4K analytic
home-water pass → half-res SSAO + blur → half-res height fog → 4K composite → quarter-res god rays →
UnrealBloom → final pass (18-tap DOF, sun-star/lens flare, ACES, grade, vignette, deterministic grain).

Added / changed:
- **Distance haze (fog pass):** `hazeSigma = hazeAmt · 0.046 · smoothstep(60, 415, t)² · (0.72+0.28·patch)`.
  Integrated analytically per step as `T · (1 − e^(−σ·dt)) · hazeCol`, with extinction matching scattering,
  so optically thick haze converges exactly to `hazeCol`. `hazeCol = ebSkyColor(dirW)` replicates the sky
  dome's clear-sky gradient including its below-horizon warm branch, so fully fogged terrain equals the
  sky behind it. Scene-depth cap extends 330 → 448 m with haze; original valley mist term is byte-for-byte
  unchanged when `hazeAmt = 0` (opening).
- **Chunk water** plane (above), updated to camera XZ each frame.
- **Sun shadow target** stays the original home target through 5.0 s and blends (5.0–7.2 s) to a
  camera-follow focus 58 m ahead at local terrain height for the rest of the film and live/free flight.
  Chunk meshes never cast shadows while the opening is active.
- **Sky dome follows the camera** so endless flight never exits the dome (ray-reconstructed sky looks
  identical). The original mirror pass is skipped when high above the valley (`y > 42`, `t > 9.6` or free
  mode) because no planar home water is in view and chunk water is analytic.
- **Live/free rendering:** `SS = 1` (1920×1080 internal) + a small FXAA pass (`SS < 2`) and 2048² shadow
  map; capture mode keeps `SS = 2` (3840×2160 float16 HDR, 4096² shadow map) and no FXAA.

## Determinism

- Terrain, crag, village, tree, atlas-UV and tint functions are pure; chunk voxel arrays are rebuilt from
  scratch for any chunk and meshed identically. No `Math.random()` or accumulated terrain state.
- `window.renderAt(t)` clamps to `[0, 14]`, sets time, syncs chunks for the camera, applies pure visibility,
  renders, and calls `gl.finish()`. `renderAt` does not depend on previously rendered frames.
- `render.mjs` self-checks (Vulkan, RTX 5090):
  - opening `t = 3.4`: `de38b1a8fa8724e8` ×4 → **IDENTICAL**
  - streamed world `t = 11.7`: `ed6d58fec2b8d337` fresh, after jumps through 13.2 s and 2.0 s → **IDENTICAL**
- `qa_det.mjs` additionally verified `t = 6.4, 9.1, 11.7, 13.9, 14.0`: fresh vs. after arbitrary jumps vs.
  after teleporting the camera to two far-away locations (forcing every original chunk beyond the drop
  radius to unload and regenerate) → all 15 hashes identical (`ALL DETERMINISTIC: true`).
- `qa_compare.mjs`: frames at t = 0.0, 2.0, 3.5, 4.0, 4.25 (pre-handoff checks) against the untouched
  original folder: max abs diff ≤ 1 LSB (mean 0.0000), and frame 0 of the final MP4 still has the same MD5
  as the original still.

## Interactive modes

**Live cinematic (open `blockworld-hdr.html` normally).** Plays the same 14 s film from t = 0 with budgeted
chunk streaming (boot preloads chunks around both the opening camera and the t = 14 end pose so the film
never stalls), then `liveFlightPose(t)` continues from the exact end pose: speed 11.5 m/s, slow weaving
heading (±13°: two incommensurate sines), altitude climbing from 93 m to a ~100 m cruise with gentle
undulation, look 185 m ahead with a small pitch oscillation, focus 320, 56° lens. Chunks stream in ahead
and unload behind; chunks stay ~645–660. Measured live (Vulkan, 1920×1080, SS=1 + FXAA): **~58–60 fps**
over 28 s (`t = 5, 10, 15, 20, 25 s` logs: 59.8, 58.3, 60.1, 60.2, 59.9 fps).

**Free-fly (`blockworld-hdr.html?free=1`).** Starts at a high scenic viewpoint above the generated world.
Click the view for pointer lock (or drag to look when pointer lock is unavailable), `W A S D` fly along
view / strafe, `Space` up, `Ctrl` or `C` down, `Shift` boost ×3.2 (≈ 34 m/s), `Q/E` yaw, arrow keys
look, `Esc` releases the pointer. A small HUD shows the controls. Chunks stream with a 9 ms/frame budget
and unload behind; measured ~59–60 fps, 645–646 chunks while flying.

## Exact render command & timings

From `C:\Users\rdp\demos\blockworld-hdr\2026-12-14-deepseek-v4.1-flash-1214-max-infinite`:

```powershell
node build.mjs          # inline src/*.js → blockworld-hdr.html (354.9 KB)
node render.mjs         # 16 determinism frames + 420 frames → PNG → ffmpeg libx264
```

Environment: Windows, Node v24.19.0, `playwright-core@1.49.1`, local `msedge.exe`, `three@0.170.0` (CDN,
import map), ffmpeg 9.0.1 full build, NVIDIA GeForce RTX 5090. Final capture uses headless Edge with
`--use-angle=vulkan --enable-gpu --ignore-gpu-blocklist --enable-webgl --disable-software-rasterizer`.

**Build time (final Vulkan boot, `window.__BOOT_MS__`):** systems + materials + home valley + mega atlas
**4,704 ms**; initial 582-chunk preload + PostFX + first frame **2,775 ms**; **total 7,479 ms** (render log
"ready in 7.7 s"). Average per chunk: 1.34 ms voxel build + 2.99 ms mesh.

**Final render (`render_report.json` / `renders/final_render.log`):**
- ready in 7.7 s; determinism checks as above (16 check frames); GPU
  `ANGLE (NVIDIA, Vulkan 1.4.341 (NVIDIA NVIDIA GeForce RTX 5090 (0x00002B85)), NVIDIA)`.
- 420 frames + ffmpeg pipe in **73.3 s** (0.175 s/frame average; ffmpeg internal 72.4 s, 80,904 KiB);
  average PNG frame 4.51 MB; output **82,845,952 bytes**.
- ffmpeg args: `-f image2pipe -vcodec png -framerate 30 -i - -vf
  scale=in_range=full:out_range=tv:in_color_matrix=bt709:out_color_matrix=bt709:flags=lanczos,format=yuv420p
  -c:v libx264 -preset slow -crf 16 -tune film -profile:v high -level 4.2
  -x264-params keyint=60:min-keyint=30:scenecut=0 -color_range tv -colorspace bt709 -color_primaries bt709
  -color_trc bt709 -r 30 -frames:v 420 -an -movflags +faststart blockworld-hdr.mp4`.

**ffprobe (final MP4):**

```
codec_name=h264
profile=High
level=42
width=1920
height=1080
pix_fmt=yuv420p
color_range=tv
color_space=bt709
r_frame_rate=30/1
avg_frame_rate=30/1
duration=14.000000
bit_rate=47337098
nb_frames=420
nb_read_frames=420
format: duration=14.000000, size=82845952, bit_rate=47340544
audio streams: none
moov atom at byte 36 (before mdat at 6026) → faststart active
```

## QA performed

- **Opening identity:** pixel diff vs. original build at t = 0.0, 2.0, 3.5, 4.0, 4.25 → identical; home
  tree / grass / flower / cube counts identical (112 / 4,318 / 134 / 72,703). Final MP4 frame 0 still MD5
  equals the original still MD5.
- **Hand-off at 5.0 s:** consecutive-frame diffs across frames 146–153 show smooth pan acceleration with no
  spike when the streamed chunks appear; visual review of t = 4.27–5.6 shows no pop.
- **Harsh render review:** contact sheet of 25 frames across the whole timeline + full-res frames at
  t = 8.6, 9.4, 10.0, 10.6, 11.2, 11.8, 12.4, 13.5, 13.9 from previews/MP4; dedicated inspection views of
  villages (38, −275) / (110, −444), crag lava caves (90, −204) / (−27, −257), the east home-grid boundary
  from the air, and close forest views. No chunk seams, holes, pop-in or repeating tile/terrain motifs found
  after fixes (early QA caught: procedural mountains peeking over the home skyline in the opening pan →
  fixed with the vista skirt + hidden opening; a pale horizon band → fixed with energy-conserving haze
  matched to the sky; blocky "dice" crags → replaced by organic crags with curved faces/lava spills).
- **Live & free-fly:** `qa_live.mjs` with Vulkan: cinematic live ready 8.5 s, 58–60 fps through 28 s,
  chunks 645–660, screenshots before/after t = 14 s confirm continuous flight; free mode ready 7.4 s,
  60 fps, HUD visible, drag-look + boosted W flight + Space ascent verified, 645–646 chunks.
- **Determinism:** `qa_det.mjs` all-identical including forced unload/regeneration; `render.mjs` checks
  both opening and streamed world.

## Notes / caveats

- Final capture and QA used ANGLE's Vulkan backend for bit-reproducible frames; the page also runs on
  D3D11 (used during look-development previews, ~0.2–0.4 s/frame at 2× SS).
- Live/free render at 1× internal resolution + FXAA for a steady ~60 fps; the offline capture keeps the
  original 2× supersampling (3840×2160 HDR targets) and has no FXAA.
- `window.__DBG__` (post overrides), `window.__CUSTOM_CAM__` (viewpoint override) and `window.__WORLD__`
  (feature scan helpers) exist for development/QA only; all are unset in normal playback and in the
  delivered render. `window.__BOOT_MS__`, `window.__CHUNK_STATS__`, `window.__INFO__` are read-only helpers.
- The original cave chamber and its entities remain part of the world and keep animating, but the film
  camera no longer enters the cave; the lava/ore look of the new film comes from the generated crags.
- The distant horizon has no separately drawn backdrop: streamed terrain at 420 m visibility dissolves into
  the procedural sunrise sky via matching haze, and the player keeps generating real chunks indefinitely
  beyond it in live / free-fly.
- Concept, code, textures, terrain, creatures, UI and film are original; no names, textures, creatures or
  UI from any existing game are used.
