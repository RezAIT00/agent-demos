# Tokyo Voxel Diorama — Build Notes

## Overview
A self-contained three.js voxel diorama of Tokyo on a floating sky island, rendered as a 12-second seamless loop at 1080x1080, 30fps (360 frames).

## Final Output
- **Video:** `tokyo.mp4` — 1080x1080, H.264 High profile, yuv420p, 30fps, 360 frames, 12.0s duration, ~12.3MB
- **Stills:** `stills/` directory with PNG frames at various time points
- **Review frames:** `review/` directory with frames extracted from final MP4

## Build Commands
```powershell
# Build the HTML from source parts
powershell -ExecutionPolicy Bypass -File build.ps1

# Quick still capture
& "C:\Program Files\nodejs\node.exe" shot.mjs "0,3,6,9"

# Full render (1080p, 360 frames)
$env:START=0; $env:END=360; $env:SIZE=1080; $env:SS=2
& "C:\Program Files\nodejs\node.exe" render.mjs tokyo.mp4
```

## Render Statistics
- **Render time:** ~20 seconds for 360 frames at 1080p with 2x supersampling
- **GPU:** NVIDIA RTX 5090 via ANGLE D3D11
- **Capture method:** Playwright-core + Edge headless, frame-by-frame deterministic capture piped to ffmpeg
- **Supersampling:** 2x (2160x2160 rendered, downsampled to 1080x1080 with lanczos)

## Technical Details

### Scene Architecture
- **Voxel style:** Custom `Batch` class accumulating colored BoxGeometry into merged meshes per material group (std/glow/basic)
- **Deterministic RNG:** `rnd()`, `rr()`, `ri()`, `hash2()`, `jit()` functions for reproducible randomization
- **Camera:** Ping-pong orbit animation (tri wave through smooth()) ensuring t=0 and t=T match exactly for seamless looping
- **Post-processing:** Bloom + ACES tone mapping

### Key Features
1. **Floating island** with irregular oval shape, strata cliffs, stalactites, vines, flowers
2. **Mount Fuji** with clean snow-capped cone (frustum base + cone cap to avoid z-fighting)
3. **7 floating islets** with props (trees, buildings, waterfalls)
4. **8 landmarks:** Skytree, Tokyo Tower, Sensō-ji pagoda, Shibuya crossing with crowd, Imperial Palace, Rainbow Bridge, Meiji torii, looping Shinkansen
5. **Animated elements:** Waterfalls with mist, swaying lantern, crowd waves, cars, boats, balloons, birds, petals, cyclists, clouds
6. **River** with animated water shader flowing through the island

### Camera Settings
- Orbit radius: 192 units (with 5% zoom variation)
- Height: 100 units (with 8 unit variation)
- Ping-pong orbit: ±25 degrees azimuth
- Target: (0, 4, 0)

### Lighting
- Warm directional sun (0xffdca8, intensity 3.1) at 125° azimuth, 30° elevation
- 4096x4096 shadow map with careful bias settings
- Hemisphere light for sky/ground bounce
- Fill light from opposite direction

## Source Structure
```
src/
  00_head.html      — HTML wrapper, import map, renderer setup, lights
  10_island.js      — Main island terrain, cliffs, Fuji, river
  20_water_islets.js — Floating islets, waterfalls
  30_landmarks.js   — Major landmarks (Skytree, Tower, pagoda, etc.)
  40_shibuya_train.js — Shibuya crossing, crowd, Shinkansen
  50_gardens.js     — Gardens, trees, ponds, decorations
  60_life.js        — Animated elements (balloons, birds, cars, boats, petals)
  90_main.js        — Scene setup, camera, render loop, ?render=1 mode
```

## Known Issues & Solutions
1. **Green cone artifact below island:** Caused by `smooth()` function overshooting for values >1, sending grass boxes underground. Fixed by clamping input to smooth().
2. **Fuji z-fighting streaks:** Separate cap cone was coincident with rock cone. Fixed by using frustum (truncated cone) for rock body and cone for snow cap, meeting exactly at snow line.
3. **Billboard buildings too monolithic:** Reduced height and added more colorful neon trim strips.
4. **Balloons overlapping island:** Increased orbit radius from 70-86 to 112-132 units.

## Dependencies
- three.js 0.160.0 (from jsdelivr via import map)
- playwright-core 1.55.0 (for capture)
- ffmpeg/ffprobe (in PATH)
- Edge browser at `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`

## Environment Notes
- PowerShell execution policy: use `-ExecutionPolicy Bypass` for scripts
- npm invocation: use `& "C:\Program Files\nodejs\npm.cmd"`
- node invocation: use `& "C:\Program Files\nodejs\node.exe"`
- Ports used: 47831 (render.mjs), 47832 (shot.mjs), 47833 (dbg.mjs)