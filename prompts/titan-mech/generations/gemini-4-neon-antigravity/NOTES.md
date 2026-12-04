# Titan Mech Walk — Production Notes

## Overview
**Titan Mech Walk** is a self-contained, pure-code WebGL2 real-time 3D experience and 15.000-second 1080p60 film depicting an original 50-metre, 2,000-ton bipedal war machine assembling inside a cathedral-scale floodlit dry dock and striding out across a shattered volcanic basalt plain at copper dusk.

- **Single self-contained HTML file**: `titan-mech.html` (**5,509 lines**, `252.8 KB`) — zero external libraries, zero frameworks, zero network calls, zero base64/data URIs, zero `Math.random()`.
- **Final film**: `titan-mech.mp4` (`1920x1080`, exact `60 fps` CFR, `900` frames, `15.000 s`, H.264 High `yuv420p` CRF 16 + AAC-LC stereo `48 kHz` `260 kbps`, `-16.41 LUFS`, `-1.65 dBTP`).
- **Build time**: Started `2026-12-02T20:02:16-06:00`, completed `2026-12-02T20:53:40-06:00` (**51 minutes 24 seconds** total).

---

## Core Systems & Techniques

### 1. Original 50-Metre Articulated Mech Architecture (~400+ Instanced Parts)
- **Procedural Machined Geometry**: Custom outward-wound beveled armor plates, flanged cylinders, bolted trunnions, chamfered pistons, and hexagonal collars built purely in JS typed arrays and drawn via instanced WebGL2 attributes with procedural PBR trim-sheet textures (rivets, weld beads, oil streaks, brushed steel, hazard stripes, weathered olive-slate & burnt-orange reactive armor).
- **4-Toed Terrain-Conforming Feet**: Each foot evaluates 4 individual terrain contact heights and normals so every articulated toe piston conforms to uneven basalt slopes, with mud/dust buildup and impact compression springs.
- **3-Segment Digitigrade Leg IK & Live Mechanics**: Exact analytical inverse kinematics drives hip, thigh, reverse-joint knee, shin, and ankle across flat dock steel and 18° sloped volcanic crags; 12 working chrome hydraulic pistons track moving world-space anchor pairs every frame; 6 multi-node Verlet-integrated braided hydraulic hoses swing and whip under leg acceleration.
- **Upper Chassis, Secondary Motion & Real Interior Cockpit**: Rotating waist slewing ring with 8 radial locking clamps + 2 waist pistons; sloped naval-glacis torso with reactive armor bricks, vibrating rattle plates, twin sweeping chest floodlight pods, 6 glowing dorsal exhaust stacks + steam purge valves, and 4 spring-damped whipping antennas; crane-mounted 3-claw arms with elbow pistons; armored sensor head housing a real 3D cockpit behind grime-streaked reflective ballistic glass.

### 2. Live In-World Cockpit Instruments (`Canvas2D -> WebGL2 Texture`)
Updated every frame from live simulation state and mapped onto angled dashboard and overhead annunciator panels inside the 3D cockpit:
1. Scrolling **Gait Phase** waveform (`L/R` stance/swing state + ground speed)
2. Per-foot **Hydraulic Load** bars in MN + 4 individual toe contact indicators per foot
3. **Gyro Artificial Horizon** (live pitch/roll + heading & slip indicator)
4. **3D Wireframe Terrain Lidar Scan** sampling the actual procedural volcanic heightfield ahead of the mech
5. **Reactor Core Temperature** arc gauge + 6 dorsal exhaust thermal bars
6. **6 Overhead Warning Annunciators** (`SHOCK LOAD`, `HYD PEAK`, `TERR SLOPE`, `VENT PURGE`, `IK SYNC OK`, `CORE NOM`) flashing dynamically on footfalls, slopes, and steam purges

### 3. Dry Dock Cathedral & Deformable Volcanic Basalt World
- **Dry Dock Interior**: Wet puddle-streaked steel/concrete assembly bay (`Z = -44..25.2`), multi-tier catwalks with 1.1m yellow safety railings and 2.6m shipping containers for immediate 50m scale cues, overhead bridge gantry crane with hoist cables, motorized side assembly rails, and massive parting blast doors sliding into concrete door-pockets.
- **Deformable 512×512 RGBA32F Heightfield**: Every footfall stamps an oriented 4-toe footprint crater with raised basalt rims, radial fractures, pulverized ash, and expanding gravel shockwaves directly into the floating-point terrain texture, paired with 100+ ballistic subdivided 80-face basalt rock chunks bouncing and settling with deterministic physics.

### 4. WebGL2 Feature-Film Rendering Pipeline (`?render=1` vs Interactive)
- **Deterministic Simulation**: Seeded `Mulberry32` PRNG + fixed-timestep `1/240 s` physics engine; `window.renderFrame(timeSeconds)` deterministically advances or re-simulates from `t=0` for bit-identical frame reproducibility.
- **2× SSAA + 5-Subframe Motion Blur**: Film mode renders every frame at `3840×2160` internally across 5 temporal sub-samples (180° shutter angle) accumulated in linear HDR before downsampling to `1920×1080`.
- **Lighting & Post-Processing**: Dual `2048×2048` cascaded PCF soft shadow maps, GGX Cook-Torrance PBR MRT pass, procedural copper-dusk sky + storm clouds + 4 distant glowing volcanoes, 8-tap horizon SSAO, wet-deck screen-space reflections (SSR), 28-step ray-marched volumetric sun god rays & sweeping floodlight cones, depth-faded backlit dust/steam billboards & HDR spark streaks, 3-level highlight bloom + anamorphic flare, exhaust heat haze, Bokeh depth of field, AgX filmic tone mapping, and deterministic film grain.

### 5. Interactive Mode (`titan-mech.html` opened normally)
- `W A S D` walk with live terrain-slope adaptation, `Shift` heavy sprint with amplified ground impacts, `C` toggle chase / inside-cockpit camera with mouse look, `Click` terrain to set autonomous walk target, `R` restart dry-dock assembly sequence, `G` toggle live kinematic debug overlay (IK targets, foot rays, CoM projection, support polygon), `H` hide/show HUD.

---

## Audio Production (100% Lumina SFX Real-Foley Pipeline)
Every sound in `titan-mech.mp4` was rendered offline from `<lumina-sfx>` (read-only) via `scripts/remix.mjs` — **47 rendered WAV stems** across **38 unique Lumina catalog IDs**, placed across **85 cues** synced to `capture/film-events.json` with realistic stereo spatial imaging, muffled low-pass interior attenuation inside the cockpit (Act 4), and **speed-of-sound acoustic delays** (`+35 ms` close-up Act 2, `+192 ms` mid-distance Act 3, `+240–250 ms` wide ridge Act 5). Full cue table and exact Lumina CLI commands are documented in `audio/cue-sheet.md`.

---

## Exact Commands Used

### 1. Render 900 Lossless Frames (RTX 5090, 2× SSAA, 5-Subframe Motion Blur) & Encode Video
```powershell
node "<this folder>\capture\render-film.mjs"
```
Inside `capture/render-film.mjs`, video encoding ran:
```powershell
ffmpeg -y -framerate 60 -i "<this folder>\capture\frames\f_%04d.png" `
  -c:v libx264 -profile:v high -level:v 4.2 -pix_fmt yuv420p -crf 16 -preset slow `
  -r 60 -fps_mode cfr -frames:v 900 -movflags +faststart `
  "<this folder>\capture\titan-mech-video.mp4"
```
*(900 frames rendered in 189.1 s at 4.76 fps on NVIDIA GeForce RTX 5090; encoded in 15.7 s; 8 hero stills copied directly to `stills/01_*.png`..`08_*.png`.)*

### 2. Render 47 Lumina SFX WAV Stems
```powershell
node "<this folder>\audio\render-lumina-stems.mjs"
```

### 3. Mix 85 Cues & 2-Pass EBU R128 Loudness Normalize (`-16 LUFS`, `<= -1.5 dBTP`)
```powershell
node "<this folder>\audio\mix-soundtrack.mjs"
```

### 4. Mux Final 1080p60 MP4
```powershell
node "<this folder>\capture\mux-final.mjs"
```
Exact FFmpeg mux command executed:
```powershell
ffmpeg -y `
  -i "<this folder>\capture\titan-mech-video.mp4" `
  -i "<this folder>\audio\titan-mech-mix.wav" `
  -map 0:v:0 -map 1:a:0 -c:v copy `
  -c:a aac -profile:a aac_low -b:a 256k -ar 48000 -ac 2 `
  -t 15.000 -movflags +faststart `
  "<this folder>\titan-mech.mp4"
```

### 5. Final Verification & Audit
```powershell
node "<this folder>\capture\audit-final.mjs"
```
- **Pure-code audit**: `0` matches for `Math.random`, `fetch(`, `XMLHttpRequest`, `http://`/`https://`, `data:`, `<script src>`, `<link href>`, ES `import`, `WebSocket`. Exact count: **5,509 lines**.
- **Video stream (`ffprobe`)**: `h264` High, `yuv420p`, `1920x1080`, `60/1` CFR (`r_frame_rate` = `avg_frame_rate`), `900` frames, `15.000000 s`, `39.99 Mbps`.
- **Audio stream (`ffprobe` + `loudnorm`)**: `aac` LC, `48000 Hz`, stereo (`2 ch`), `259.9 kbps`, `15.000000 s`, integrated **`-16.41 LUFS`**, true peak **`-1.65 dBTP`**, LRA `9.00 LU`.
- **Visual & waveform audit**: Inspected all 11 extracted MP4 audit frames (`0.0s`, `1.5s`, `3.0s`, `4.5s`, `6.0s`, `7.5s`, `9.0s`, `10.5s`, `12.0s`, `13.5s`, frame `899`), all 8 hero stills in `stills/`, and the stereo `showwavespic` waveform in `capture/audit/waveform.png`.
