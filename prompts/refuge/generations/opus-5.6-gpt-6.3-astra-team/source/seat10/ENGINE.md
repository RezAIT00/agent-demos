**Production update at 13:48. Use Cycles OptiX, fixed seed 42 and native 1080p. The director chose 64 / 32 / 48 adaptive samples across the three releases and 8 fixed samples for wire. Estimated finish is 15:09 with three minutes of queue wait per turn.**

# Current render plan

The 13:30:35 master includes the detailed feather mesh. Measured on this scene at full resolution, the mean absolute 8-bit luma change after motion registration in the same low-texture dark areas was 0.730 fixed vs 0.750 animated at f230–241 and 0.674 vs 0.751 at f600–611. Each interval covers 11 transitions for each seed. Fixed seed 42 is more stable on both. See tests/seed_diff.png (differences amplified 20×) and out/seed_analysis.json.

The 32-sample warm wide median was 1.18 s with the fixed seed. The chest mean was 4.48 s while other jobs also rendered. At f600 and f608, wall time averaged 3.59 s for 32 fixed, 4.31 s for 48 and 4.01 s for 64. The sample size and shared load make that last ranking unreliable. At f600 alone the times were 2.91, 3.73 and 4.09 s. The change in fine detail on the lit bird and dark wall is subtle in tests/quality_compare.png. Peak observed dedicated process memory was 2,265 MiB, sampled from f606 in the first run onwards. The four final 8-sample wire tests averaged 1.13 s including CPU post-processing.

Water uses indirect clamp 2 and direct clamp 10 at f1–108. In four fixed full-resolution droplet crops on f50, bright isolated residuals fell from 76 to 43, with a little grain still in the streaks. See tests/bloom/water_zoom.png (normal above, clamped below), out/bloom_check.json and bloom_check.py. Later sections retain indirect clamp 4 with direct clamp disabled. Bloom strength 0.105 is restricted to beauty. The maximum change between consecutive mean glow contributions at half resolution was 0.039 luma levels at f1–12 and 0.076 at f600–611 on a scale of 0–255. Wire clears the entire compositor, removes S5_haze and hides the MIST objects. All other transport settings follow the engine decision below.

The table budgets 1.2 seconds per wire PNG, 12 seconds per turn for startup, and 180 seconds per queue wait. The 20 latest jobs had median 61 s and 90th percentile 179 s as of 13:40. The 9 min 18 s render timer stops between frames and resumes on a fresh ticket. A slower turn can spill into a new ticket. Only start each release on the director's signal.

| Submit local | Frames | Beauty PNGs | Beauty s/frame budget | Wire PNGs | Active seconds | Finish local |
|---|---:|---:|---:|---:|---:|---|
| 13:46:26 | A2, 1–108 | 108 | 3.5 | 53 | 454 | 13:54:16 |
| 14:17 | B, 109–260 and test 108 | 152 + test | 2.0 | 1 + test | 322 | 14:25:22 |
| 14:25:22 | B, 366–509 | 144 | 3.7 | 0 | 545 | 14:37:27 |
| 14:37:27 | B, 260–367 remaining | 76 | 3.7 | 108 | 423 | 14:47:30 |
| 14:47:30 | C, wire 486–555, beauty 539–630 | 92 | 4.5 | 70 | 510 | 14:59:00 |
| 14:59:00 | C, beauty 631–720 | 90 | 4.5 | 0 | 417 | 15:08:57 |

A2 started at 13:46:42 after an actual queue wait of 16 seconds. The frozen macroA2 master matches the GO_A2 digest. The private B f108 test uses A's 64 samples, clamp and wire settings and compare_seam.py for the check. B provides beauty through f509. C provides the wire for f486–555 and resumes beauty at f539. This masks the change of beauty masters during the fully opaque wire. The master, camera, controls, grade helper and animation curves are frozen separately for each release. The 13:08 decision and schedule below are retained as the original benchmark record. The settings and schedule above supersede them.

# REFUGE render decision · 23 December 2026, 13:08 local

Cycles gave the glass, bird eyes and shaded chest stronger reflections and contact shadows in the paired test. EEVEE was faster after shader compilation, but the pale eyes and flatter shade would require relighting. Cycles fits the working budget. Keep the renderer, camera, colour transform and light transport consistent for the entire take.

## What ran

Blender 5.2.3 LTS, headless below normal priority, RTX 4070 Ti 12,282 MiB, one queued job at a time for this seat. The same saved stress scene contains `rc.standins()`, 2,934,764 evaluated unique triangles, 150,000 moving GN leaf instances adding 1.8 million triangles, animated shape keys and camera, procedural noise and bump, translucent foliage and down, glass lenses and water, a sun, area light and environment. No volumes. This measures a stress fixture, not the assembled final master. Even the macro carries the entire forest to test update cost.

The main comparison used the same 1920×1080 frame sequence, AgX Medium High Contrast, persistent data requested on both engines, real depth of field, centred 0.42-frame motion blur and 8-bit RGB PNG compression 12. EEVEE used 32 render samples, shadows, a 256 MiB shadow pool and screen ray tracing. Cycles used the beauty settings below. The timer starts before frame_set and ends after the PNG is written and atomically renamed. GPU synchronisation, actual scene updates and denoising are included. The first frame includes engine startup. The wall column also includes Blender launch, file load and exit, excluding queue waits.

| Run | First f379 | Warm wide f380–381 | Macro f32 | Chest f600 | Warm mean | Blender wall | Peak dedicated |
|---|---:|---:|---:|---:|---:|---:|---:|
| Cycles OptiX 32 | 5.47 s | 3.64 s | 3.38 s | 3.52 s | **3.545 s** | 20.84 s / 5 | 2,325 MiB |
| EEVEE 32 | 19.05 s | 1.34 s | 1.02 s | 0.97 s | 1.17 s | 24.66 s / 5 | 1,794 MiB |
| Cycles OptiX 24 | 3.87 s | 3.50 s¹ | 3.24 s | 3.21 s | 3.32 s | 14.80 s / 4 | 2,277 MiB |
| Cycles emission wire 8 | 1.32 s | 0.83 s | 0.70 s | 0.59 s | **0.74 s** | 5.44 s / 5 | 1,583 MiB |

¹ Only f380 was repeated in the 24-sample run. Across five frames, including launch and exit, the 32-sample beauty runs averaged 4.17 s in Cycles and 4.93 s in EEVEE. The 8-sample wire pass is a timing prototype. Its unattenuated lines merge on fine foliage and dense bird meshes. Production needs density and distance attenuation plus the specified tints and outline treatment.

Windows GPU Process Memory counters and NVIDIA NVML were sampled roughly every 100 ms. Peak shared RAM reported by the GPU counter was 98 MiB for Cycles and 92 MiB for EEVEE. Total board use peaked at 7,192 MiB and 6,355 MiB respectively, with other work present. The Cycles process leaves about 747 MiB in the 3 GiB scene allowance. Recheck that allowance on the master, especially with textures, compositor passes, rigs and growing geometry.

### Best performance lever

A second queued A/B used the newly released `CAM_main` and 32 adaptive samples. Both versions drew 150,000 leaves and 1,800,000 leaf triangles. Their spatial distributions differ slightly. The grouped version uses ten leaves per twig and 15,000 moving instances. Seat 4 already uses twig sprays. Preserve that approach and apply it to dense background ground cover as well.

| Instance layout | f380 | f600 | Peak dedicated |
|---|---:|---:|---:|
| 150,000 individual leaves | 3.47 s | 3.21 s | 2,319 MiB |
| 15,000 ten-leaf sprays | **1.14 s** | **1.04 s** | 2,147 MiB |

Grouping saved roughly 2.25 seconds per warm frame in this fixture. Lowering the sample cap alone saved about 0.2 seconds. Keep wind and motion blur on. Where possible, animate a small number of reusable spray variants and instance them as units. Avoid realising all the leaves.

## Settings by section

- **All beauty.** Cycles GPU, only OPTIX devices enabled, GPU OptiX denoise with albedo and normals, 32 samples maximum, minimum 4, adaptive threshold 0.05, fixed seed 42. Four total bounces, one diffuse, two glossy, four transmission, four transparent. Both caustics disabled. Indirect clamp 4, light tree on, persistent data on. Use CAM_main with its animated focus and aperture, centred shutter 0.42, and seat 5's approved view settings. Render the master with --enable-autoexec.
- **f1–108.** Preserve real glass, water transmission, close focus and motion blur. Budget 4.2 s per beauty. Only begin on the orchestrator's release.
- **f109–288 and f318–509.** Hold the same 32-sample look for the pullback, forest, golden wide and push. Budget 3.5 s per beauty with grouped foliage. Keep full-resolution silhouettes through every wipe.
- **f539–720.** Same 32 samples, animated depth of field and shutter for the arrival, tuck, chirp and light. Budget 3.5 s per beauty.
- **f56–109, 260–367, 486–555.** Cycles emission wire, 8 fixed samples, zero bounces, no denoise, no depth of field, no motion blur, same evaluated camera and mesh at the integer frame. Budget 1.0 s per wire. Skip beauty only while CTRL.wipe is exactly 1 across f289–317 and f510–538. This gives 662 beauty PNGs and 232 wire PNGs for all 720 output frames. If the wipe animation changes, recalculate from CTRL.

## Queue and schedule

At 13:08:10, `turn.mjs --status` showed two jobs running and six waiting, oldest wait 37 s. The last 20 starts in `~/.gpu-turns/turns.log` had a 42 s median, 146 s 90th percentile and 150 s maximum, computed from queued and start timestamps. The last 20 REFUGE starts had a 67 s median. This seat waited 42, 52, 129 and 26 s for the four turns. The queue is shared and variable.

Plan for 150 s wait per turn plus 15 s **inside** each turn for launch, warm-up and pass changes. Run beauty and wire sequentially in the same ticket where applicable. The estimates below assume the full frame for each pass, without counting possible savings from partial wipe borders. Each turn starts as soon as the previous one ends within the two release windows.

| Submit local | Frame range | Beauty | Wire | Active incl. startup | Finish incl. queue |
|---|---|---:|---:|---:|---|
| 14:10:00 | 1–108 | 108 | 53 | 522 s | 14:21:12 |
| 14:35:00 | 109–259 | 151 | 1 | 545 s | 14:46:35 |
| 14:46:35 | 260–409 | 121 | 108 | 547 s | 14:58:12 |
| 14:58:12 | 410–569 | 131 | 70 | 544 s | 15:09:46 |
| 15:09:46 | 570–720 | 151 | 0 | 544 s | **15:21:20** |

This budgets 45 min 02 s of active rendering and 12 min 30 s of queue time, with 3 min 40 s spare before 15:25. Stop scheduling new frames within a turn at 9 min 30 s and resume from the first missing PNG on a fresh ticket. Keep only one ticket outstanding. Avoid competing seat tests after 14:35.

**Control points.** Before lock, benchmark the real master at f32, f181, f380, f566 and f690, watching both per-frame time and VRAM. Check the forecast again after the first few warm frames and at each turn boundary. If slow, follow the brief's reduction order, starting with background trees and ground cover. Group instanced geometry first. If still late, use the measured 24-sample cap, keeping the same engine, shading, exposure and seed. During a wipe only, an overscanned render border can omit fully covered pixels while retaining the full-size canvas, subject to an alignment check. Preserve every output frame. Any last-resort resolution reduction must be disclosed.

## Reproduction and evidence

- `stress_build.py` builds `tests/stress.blend`. Initial engine comparison was queued before the 13:05 real-camera handoff. The follow-up used `bench_sprays.py` and the released camera.
- `bench_run.py` launches headless Blender and records telemetry. `bench_render.py` sets the engine and times frame changes, render and output. Use the contract queue for every run.
- `tests/{c32,e32,c24,w8,solo32,sprays32}.json` contain individual timings and memory samples. Matching .log files and full-size PNGs are alongside them. `bench_summary.py` reads the raw results and queue timestamps. The inspected comparison sheets are `tests/comparison.jpg` and `tests/sprays.jpg`.
- No external assets or downloads were used.
