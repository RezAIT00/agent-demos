# Paris 1888 — La Tour en Construction

A 14-second, deterministic, floating-voxel diorama of Paris in 1888 with the Eiffel Tower mid-construction.

## Deliverables

| File | Description |
|---|---|
| `paris.html` | Single self-contained page (180 KB). Only external dependency: `three@0.170.0` core + `examples/jsm` addons from jsDelivr via an import map. No textures, models, HDRIs or fonts — everything is code-generated. Opened normally it plays live via `requestAnimationFrame`; `window.renderAt(t)` poses the whole world for time `t` (seconds) and renders exactly one frame. |
| `paris.mp4` | 1280×720, 30 fps, 420 frames, 14.000 s, H.264 High@4.1, yuv420p, BT.709, CRF 15, `+faststart`, no audio. 11,547,741 bytes (11.01 MiB). |
| `stills/` | 4 PNG frames extracted from the finished MP4 (`paris_01_t0.8s.png`, `paris_02_t4.6s.png`, `paris_03_t8.8s.png`, `paris_04_t13.2s.png`). |
| `tools/render.mjs` | Deterministic capture + encode script (Playwright drives Edge, pipes 2560×1440 PNGs into ffmpeg). |
| `tools/shot.mjs`, `tools/live-check.mjs` | Development helpers for stills and a live-playback smoke test. |

## What was built

**Tower (the hero, 1888 state)**
- Four curved legs built as true 3D box-truss lattice columns: four chords per leg, horizontal ties, and X-bracing on all four faces of every leg, stepping inward with a taper profile from 9.5 m half-width at ground to 0.72 at y=47.7.
- Lower section: four great arches, each a two-ribbed curved lattice arch with cross-lacing, spandrel verticals/diagonals and sub-panels under the first platform.
- First platform **finished**: iron under-frame and fascia, oak plank deck, full ornamental railing with brass finials, corner lamp posts, waving tricolour flags (animated cloth voxels), a timber kiosk, crates, and working crews.
- Second platform **half built**: exposed iron joist grid across the whole footprint; pale, freshly laid oak planks cover the left half plus a ragged strip at the back-right, with temporary timber guard rails and loose planks on the unfinished right-front quadrant. Two open-joist walkers balance along iron beams.
- Top section only a **skeleton**: airy, slightly irregular diagonal/X-braced face lattice, inner ring ties, unfinished chord stubs poking above the top.
- 29 riveters hammer at plate targets on the first platform, second platform, four leg-side work decks (y ≈ 21.8, 24.8, 34.2, 41.4), both front scaffold decks and the yard. Each has an individual swing period, arm wind-up → rapid down-strike → recoil, with a white-hot impact flash, 11 ballistic HDR spark voxels, and small white steam puffs nearby.
- 5 creeper cranes (first platform, two on the second platform, two on the upper skeleton): lattice masts, slewing truss jibs, tie rods, counterweights, cabins, voxel chain/cable, pulley, slings and slowly swinging/rotating I-beam girders lowered and hoisted by sine motion.

**Island & city**
- 64×48 rounded-rectangle island: 1-voxel top tiles (dirt yard with faint cart-lane track, cobbled paving, stone quays, lawn/garden paths), stone quay foundation walls into the river, and a sculpted floating underside: ~15 layers of wavy geological strata from warm ochre through sienna, dusty rose, mauve and violet slate, with noise-varied column depths, 11 hanging peak lobes and attached stalactite tips. A couple of tiny grass-topped islets bob nearby.
- Seine curving across the front (procedural centerline, 4.7 voxel width) with stone quay walls, bollards, lamps, benches and 72 drifting water glints; 3 swans and a moored-looking but moving paddle steamer.
- Three-arch stone bridge at x=10.6: voxel voussoir spandrel walls with real open arches, piers/cutwaters, stepped hump deck, ramps, parapets, piers and six lamps. It carries a continuous two-lane carriage loop.
- 16 Haussmann buildings (two 5-building side rows, two 3-building back blocks, plus a domed École-Militaire/Invalides-style landmark on the axis): cream limestone walls, ground-floor shopfronts/awnings, tall mullioned windows with warm lit panes, continuous iron balconies with dense bar work on 2nd and top floors, quoins, cornices and dentils, stepped zinc mansard roofs, dormers, lead ridge cresting, chimney stacks with terracotta pots. Rear and end walls get simpler window grids so no blank walls face the camera during the orbit.
- 28 trees (clustered rounded-voxel canopies on trunks, planted along the front garden edge so they frame without hiding the river), lamps, post-and-rail fences, benches, bollards.
- Champ de Mars works: oval rounded-rectangle dirt cart lane, dark green riveted steam engine with brass bands, glowing firebox, flywheel, tall funnel and a thick voxel coal-smoke plume; two open-front timber/zinc site sheds; 5 girder stacks built from real I-section beams (flange + flange + web) on sleepers, loose beams, timber piles, crates, barrels, sawhorses; 4 timber scaffold towers tucked under the legs with platforms, ladders, raking shores and crews.

**Life (348 voxel people, ~0.95 world units incl. hat, 3-block bodies at scale 1)**
- 180 onlookers in 1880s dress: top hats, bowlers, caps, straw hats, bonnets, bustle dresses, parasols (72% of women), children. Clustered along the back-quay promenade, in the front gardens, quay corners, bridge feet and boulevards; they sway, twirl parasols and point at the tower.
- 56 strolling/walking people on paths (couples, children, boulevard strollers) and 51 idle/posed workers/supervisors/engineers/crane operators/guests (including a top-hatted supervisor pointing and an engineer on the first platform).
- 29 riveters, 7 beam walkers, 4 platform loop walkers, 11 riverboat passengers, 3 cart drivers, 3 carriage drivers, 4 bridge pedestrians. Total **348**.
- 3 horse-drawn iron carts follow the yard loop (two outer-lane, one inner counter-flow lane): articulated trotting horses with four legs, harness, blanket and tail; spoked voxel wheels rotating with distance; seated drivers and reins; lashed loads of 2–3 I-beams.
- 3 lacquered carriages (navy, burgundy, racing green with cream/gold trim), roof trunks, lamps, coachmen, working horses and rolling spoked wheels, circulating on a two-lane bridge loop with U-turns on both banks.
- Paddle riverboat (x = −21.5 → −3.0): navy hull with red stripe and cream gunwale, cream cabin with windows, pilot house, black/red/brass funnel, mast/yard/rigging, waving tricolour, turning paddle wheels, railings, 11 passengers, trailing foam wake and a 3.5 s drifting coal-smoke plume sampled along its past positions.
- 28 pigeons circling the tower with flapping voxel wings at varied radii, heights and directions; 4 drifting multi-lobed cumulus clouds; 8 steam emitters; engine and boat smoke; flag cloth; water glints.

## Key techniques

- **Rounded voxel**: one custom chamfered-cube `BufferGeometry` (26 flat-shaded polygons, 44 triangles, 132 vertices) used by every mesh. Bevel highlights catch the sun; no textures anywhere.
- **Instancing**: 4 static `InstancedMesh` batches (37,494 matte + 4,720 iron + 1,299 gloss + 299 water = 43,812 instances) and 6 dynamic batches rebuilt every frame from `t` (max ~8,052 matte + 416 iron, well under 14,000 / 5,000 / 1,200 capacities).
- **Determinism**: all scene construction uses a seeded mulberry32 RNG and hash noise. Dynamic functions use only `t`, precomputed constants and closed-form math — zero RNG calls in the render path. GTAO's internal `SimplexNoise` is seeded during post-processing setup. Verified identical SHA-1 for repeated renders within a load and across separate browser launches.
- **Lighting & post**: procedural shader sky dome (blue zenith → peach horizon → lavender depth), warm directional sun (4.2, 4096² PCF-soft shadow map, tuned bias), hemisphere + weak cool fill, procedural PMREM `RoomEnvironment` at 0.18, `FogExp2` haze. Pipeline: `RenderPass → GTAOPass (ambient occlusion, half-float, denoise) → UnrealBloomPass → OutputPass (ACES Filmic, sRGB) → custom grade/vignette ShaderPass`. `WebGLRenderer` 4× MSAA half-float render target plus 2× supersampling.
- **Camera**: slow 25° orbit (azimuth −14.5° → +10.5°), elevation 20° → 16°, distance 123 → 112.5, target rises 12.2 → 17.3 and shifts back toward the tower. Starts wide enough to show the whole floating island; ends gently pushed in on the tower and works.

## Render pipeline

- Browser: Microsoft Edge (Chromium 158) driven headless by `playwright-core@1.49.1`, viewport 1280×720 at `deviceScaleFactor: 2`.
- GPU flags: `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --disable-gpu-sandbox --enable-webgl --force-color-profile=srgb`.
- `WEBGL_debug_renderer_info` reported: **`ANGLE (NVIDIA, NVIDIA GeForce RTX 5090 (0x00002B85) Direct3D11 vs_5_0 ps_5_0, D3D11)`** — not SwiftShader.
- Internal canvas is fixed at 2560×1440 (`?capture=1`), screenshots are 2560×1440 PNGs; ffmpeg downscales with `lanczos` to 1280×720 (so the final 720p frames are downsampled 2× supersamples) and encodes H.264 High, yuv420p, CRF 15, `+faststart`, no audio.
- Exact render command:
  ```
  node tools/render.mjs --out=paris.mp4 --crf=15
  ```
- Stills were extracted from the finished `paris.mp4` with ffmpeg (`-ss 0.8 / 4.6 / 8.8 / 13.2 -frames:v 1`).

### Timing

- Page ready (scene generation + compile): **0.85 s**.
- 420 frames captured and encoded: **136.3 s** ≈ 3.08 frames/s (measured wall time incl. browser launch/teardown: **138.0 s**).
- Debug determinism hash at `t=4.2` across two independent launches: `sha1:6379d4d5ce5e` both times; repeated `t=7.0` in one load: `3fa43fd39290` ×3.

## ffprobe (final `paris.mp4`)

```
codec_name=h264
profile=High
level=41
width=1280
height=720
pix_fmt=yuv420p
r_frame_rate=30/1
avg_frame_rate=30/1
nb_frames=420              (counted decoded frames: 420)
duration=14.000000
bit_rate=6595251
color_range=tv
color_space=bt709
color_transfer=bt709
color_primaries=bt709
nb_streams=1               (video only, no audio)
size=11547741 bytes        (11.01 MiB)
```

## Review notes

Frames from the finished MP4 were extracted at start, every ~3 s, and end, plus four full-size stills, and inspected. Things checked/fixed during iteration:
- Tower reads as a see-through, dark reddish-brown lattice (X-bracing and curved legs, not solid blocks) and the top stays in frame at start and end.
- Fixed blank outer building walls by adding rear and end-wall window grids.
- Fixed a strata-index sign bug, then reshaped depths/peaks and toned down the underside palette so the underside reads as layered floating rock rather than a flat brown wall.
- Raised the bridge hump and enlarged/darkened its arch cut-outs so the arches read clearly with traffic crossing.
- Aligned the unfinished-platform beam walkers with actual iron joists; moved second-platform crew members and crane c3 onto built deck cells; added trestle stands under elevated rivet plates so nothing floats.
- Reduced bloom/spark intensity after an initial pass produced oversized orange blobs; darkened engine/boat smoke after an initial pale, blocky plume; moved garden trees to the front edge and repositioned clouds so the river, boat and framing stay readable.
