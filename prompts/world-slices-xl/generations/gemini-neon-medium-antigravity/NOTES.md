# World Slices XL — Engineering & Build Notes

## 1. What Was Built
- **Single Self-Contained HTML (`world-slices-xl.html`):** Procedural Three.js (`0.174.0` via importmap, zero external assets/models/textures/HDRIs/fonts) world disc `4,500 m` across (`R_OUTER = 2200 m` + `50 m..118 m` breathing offset) and `~600 m` thick, sliced into eight `45°` wedges (`Japan`, `Egypt`, `Iceland`, `Brazil`, `United States`, `India`, `Australia`, `Kenya`) floating above a lit cloud sea over a central `150 m–286 m` glowing molten core.
- **Eight Walkable Regions & Buried Secrets:** True-scale landmarks, towns, vehicles, wildlife, citizens, and geological cut faces with recessed 3D secrets (Japan hot-spring pocket, Egypt painted tomb chamber, Iceland basalt columns/magma dike & blue ice section, Brazil ocean aquarium, US Grand Canyon strata & fossils, India half-cut Chand Baori stepwell, Australia harbour aquarium, Kenya aardvark burrow).
- **100-Second Continuous Drone Flight (`world-slices-xl.mp4`):** Silent `1920x1080` `30 fps` H.264 High video (`CRF 16`, `yuv420p`, `+faststart`) rendered deterministically at `2880x1620` (`1.5x` Lanczos supersampling) with `stills/` PNG frames.

## 2. Key Techniques
- **Scale & Grounding:** True metre coordinates (`people ~1.76 m`, `cars 4.5 m`, `Shinkansen 25 m/car`, `Great Pyramid 139 m`, `Taj Mahal 73 m`, `Opera House 67 m`, `Christ the Redeemer 30 m + 8 m pedestal`). All ground-contact entities query `getRenderedMeshHeight()` (exact barycentric elevation on the rendered terrain triangle) so nothing floats or sinks on slope triangles.
- **LOD & Culling:** Terrain uses `8` spatial chunks per wedge with smooth radial vertex grading (`~672k` tris total) and per-chunk frustum culling; flora uses `180 m × 180 m` spatial cells with 3-tier distance LOD (`LOD0 0–135 m`, `LOD1 100–695 m`, `LOD2 605–5200 m`) plus deterministic grid-snapped concentric grass rings (`0–25 m`, `25–65 m`, `65–130 m`); actors/vehicles cull by distance and pool up to `8` active local `PointLight`s to prevent shader recompiles.
- **Materials & Shaders:** `23` shared `512x512` procedural PBR `DataTexture` sets (`map`, `normalMap`, `roughnessMap`) combined with triplanar micro-noise, detail normals fading in within `250 m`, organic Voronoi mantle magma veins, and `attachCSM()` shader chaining (`4`-cascade `2048x2048` golden-hour `CSM`). Post-processing uses `HalfFloatType` `RenderPass` with `DepthTexture`, half-res depth-reconstructed `HalfResSSAOPass`, restrained `UnrealBloomPass`, `OutputPass` (`ACESFilmicToneMapping`), `SMAAPass`, and deterministic `FilmGrainPass`, keeping GPU VRAM well below `1 GB`.
- **Water:** Unified physical water shader with Fresnel sky/sun reflection, depth-tinted absorption, dual scrolling ripples, shoreline/surf foam, boat/wildebeest Kelvin V-wakes, curved rim waterfalls breaking into mist, periodic `8 s / 16 s` geyser eruptions, and translucent vertical aquarium walls sharing the exact CPU/GPU `evalWaterWaveY` wave function.
- **Flight Path:** Direct time-indexed Fritsch-Carlson PCHIP spline (`evaluateFlight(t)`) with wedge- and gap-relative waypoints dynamically transformed by the `50 s` breathing cycle `D(t)` (zero Catmull-Rom overshoot in narrow `42.3 m` gaps), direction-normalized temporal Gaussian smoothing (`σ = 0.45 s`) on `lookAt`, and curvature-coupled roll clamped within `±12°` (`<= 15°`). Verified across 2,001 samples: minimum clearance `4.48 m`, zero clipping/intersections.

## 3. Live-Page Controls
- **Left-drag:** Orbit camera
- **Right-drag / Shift+drag:** Pan
- **Mouse Wheel:** Smooth zoom-to-cursor (raycasted down to `2.0 m` above surface)
- **`1`–`8`:** Smooth `2.4 s` eased flight to each country (`Japan`..`Kenya`)
- **`0`:** Eased flight back to full disc overview
- **`C`:** Eased dive down the `0°` gap to the central molten core
- **`F`:** Toggle Free Flight (`WASD` + mouse look, `Q`/`E` vertical, `Shift` speed boost, altitude-scaled speed)
- **`T`:** Play the `100 s` guided drone flight from `t = 0` (any input returns control)
- **`?` / `H`:** Toggle controls hint panel

## 4. Exact Render Command
```bash
node tools/build.mjs
node tools/check_flight.mjs
node tools/render.mjs --chunk-size 500
```
(Internally drives Chrome D3D11 WebGL at `2880x1620` `?render=1` in six 500-frame chunks and pipes raw RGBA over loopback HTTP to `ffmpeg-static`: `ffmpeg -f rawvideo -pix_fmt rgba -s 2880x1620 -r 30 -i pipe:0 -vf "vflip,scale=1920:1080:flags=lanczos" -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 16 -preset slow -movflags +faststart -an -y <chunk>`, then concatenates losslessly with `-f concat -safe 0 -c copy -movflags +faststart -an`.)

### Final `ffprobe` Verification (`world-slices-xl.mp4`)
- **Resolution:** `1920x1080` (`yuv420p`, H.264 High, Level 5.0)
- **Frame rate:** `30/1` (`30.00 fps`)
- **Frame count:** `3000`
- **Duration:** `100.000000 s`
- **Streams:** `1` (video only, silent)
- **File size:** `341,221,678 bytes` (`325.41 MiB`, avg bitrate `27.30 Mbit/s`)
- **Determinism (`check_flight.mjs`):** `0-byte diff` on repeated `renderAt(12.5)` before/after `renderAt(50.0)`
- **Stills (`stills/`):** `12` PNG frames extracted directly from `world-slices-xl.mp4`

## 5. Total Build Time
- **Implementation, visual audit & fixes:** ~1 h 15 min active time (excluding quota pause)
- **Full 3,000-frame video render + stills extraction:** `2 h 20 m 43 s` (`0.32–0.44 fps` on Intel Iris Xe D3D11 ANGLE at `2880x1620` Lanczos downscaled to `1920x1080`)
- **Total active build & render time:** ~3 h 36 min
