# ABYSSAL EXPRESS — 20-Agent 3D Showcase for X

## What we're making
A mind-blowing 45-second procedural 3D showcase: a 400 km/h transparent glass maglev bullet train (**ABYSSAL EXPRESS**) plunging through an underwater glass tunnel across 5 breathtaking ocean biomes (sunlit coral reef & sunken armada → towering kelp cathedral with a pod of whales inches over the glass roof → glowing volcanic hydrothermal vents & pressurized underwater megacity → pitch-black bioluminescent trench coiled by a 260 m Leviathan → spiraling straight up out of the ocean surface in an explosive sunlit breach onto an elevated golden-sunset harbor sky-bridge). Everything is pure code: zero downloaded models, textures, images, or audio.

## Format & Hard Rules
- **Resolution & Timing:** `1080x1350` (4:5), `60 fps`, exact `45.0 s` (`2700 frames`), H.264 High + AAC stereo (`yuv420p`, BT.709, CRF 16-17, `-movflags +faststart`).
- **Audio:** 48 kHz stereo synthesized soundtrack + hydrophone/maglev/breach foley in `out/soundtrack.wav`, mastered to `~-14.0 LUFS`, true peak `<= -1.0 dBTP`.
- **Deterministic:** Every frame is a pure function of `t` in `[0, 45]`. Seeded PRNG only (`mulberry32`), no wall-clock reads, no accumulated frame-to-frame state.
- **Flash safety:** Strictly `<= 3` full-screen flashes per second.
- **DISK SPACE CRITICAL (`C:` has ~11 GB free):** NEVER write 2,700 PNG frames to disk! Stream raw RGBA frames directly into `ffmpeg` stdin, and delete every temporary QA PNG you create as soon as you've inspected it.
- **PROCESS SAFETY:** 20 agents are running simultaneously! NEVER kill processes by name (`chrome`, `node`, `ffmpeg`, `python`). Only kill PIDs you yourself started. `tools/still.mjs` already uses random `4xxxx` ports.
- **NO SUBAGENTS, NO EXTERNAL PEEKING:** Do all work yourself inside `<this folder>`. Never read `agent-demos` or other demo folders.

## Frozen Shared Track (`src/shared/track.js` — DO NOT EDIT)
Every agent imports from `../../shared/track.js` (or `../shared/track.js`):
- `DURATION = 45.0`, `TUNNEL_RADIUS = 7.2` m (inner clear radius of glass tunnel; outer ring ribs ~`8.0` m).
- **Ocean surface is strictly at `Y = 0`.** Underwater is `Y < 0`, sky/sunset harbor is `Y > 0`.
- `getFrame(s)` for `s in [0, 1]` returns `{ s, pos, tangent, right, up, depth, zone, quaternion }` (`+Z` = forward along tangent, `+Y` = up, `+X` = right).
- `trackPoint(s, rightOffset, upOffset)` converts track-relative offsets to world `THREE.Vector3`.
- `trainS(t)` returns the exact `s` of the train's lead car center at time `t` (`trainS(37.5) === BREACH_S` where `Y = 0`!).
- `BREACH_S`, `BREACH_POINT`, `BREACH_TIME = 37.5`.
- `ZONES` (exact beat & spatial windows):
  | Zone | `s` range | `t` range (s) | Depth (`Y`) | Theme |
  |---|---|---|---|---|
  | `coral` | `0.00 .. 0.19` | `0.0 .. 8.5` | `-26 .. -98 m` | Sunlit turquoise coral canyon & sunken armada |
  | `kelp` | `0.19 .. 0.37` | `8.5 .. 16.5` | `-98 .. -205 m` | Towering emerald kelp cathedral & blue/humpback whale pod |
  | `vents` | `0.37 .. 0.56` | `16.5 .. 25.0` | `-205 .. -330 m` | Volcanic magma trench, black smokers, Hadal Station megacity & submersibles |
  | `leviathan` | `0.56 .. 0.74` | `25.0 .. 33.5` | `-330 .. -285 m` | Pitch-black trench, 260 m bioluminescent Leviathan, jellyfish cathedral & monoliths |
  | `breach` | `0.74 .. 0.85` | `33.5 .. 38.8` | `-285 .. +25 m` | Helical glass ascent tower punching through `Y = 0` at `t = 37.5 s` |
  | `harbor` | `0.85 .. 1.00` | `38.8 .. 45.0` | `+25 .. +54 m` | Golden sunset sky-bridge, coastal skyline, clouds, seabirds & `ABYSSAL EXPRESS` title |

## Spatial Clearance Rule (CRITICAL!)
- **Tunnel clear corridor:** Unless you are `train_ext`, `train_int`, or `tunnel`, keep ALL solid terrain, rocks, wrecks, buildings, kelp stalks, whales, and Leviathan geometry **STRICTLY OUTSIDE radius `12.0 m` from the track centerline** (use `trackPoint(s, rightOffset, upOffset)` with `sqrt(rightOffset^2 + upOffset^2) >= 13` for close hero passes and `>= 18` for solid terrain/structures) so NOTHING EVER CLIPS THROUGH THE GLASS TUNNEL OR TRAIN!
- **Train clearance inside tunnel:** `train_ext` and `train_int` fit cleanly inside `TUNNEL_RADIUS = 7.2 m` (train bottom at `up = -4.2 m`, roof at `up = +0.8 m`, half-width `<= 2.4 m`, centered along `s` from `trainS(t) - 0.022` to `trainS(t) + 0.004`).

## Exclusive File Ownership (20 Agents)
| # | Role | Exclusive Path(s) | Done Signal |
|---|---|---|---|
| 01 | Train Exterior | `src/modules/train_ext/` | `status/train_ext.done` |
| 02 | Train Interior | `src/modules/train_int/` | `status/train_int.done` |
| 03 | Glass Tunnel | `src/modules/tunnel/` | `status/tunnel.done` |
| 04 | Ocean Surface & Breach | `src/modules/ocean/` | `status/ocean.done` |
| 05 | Coral Reef Canyon | `src/modules/coral/` | `status/coral.done` |
| 06 | Sunken Armada | `src/modules/wrecks/` | `status/wrecks.done` |
| 07 | Kelp Cathedral | `src/modules/kelp/` | `status/kelp.done` |
| 08 | Whale Pod | `src/modules/whales/` | `status/whales.done` |
| 09 | Volcanic Vents & Magma | `src/modules/vents/` | `status/vents.done` |
| 10 | Hadal Megacity | `src/modules/city/` | `status/city.done` |
| 11 | Submersibles & Machinery | `src/modules/subs/` | `status/subs.done` |
| 12 | Abyssal Leviathan | `src/modules/leviathan/` | `status/leviathan.done` |
| 13 | Bioluminescent Jellyfish | `src/modules/biolum/` | `status/biolum.done` |
| 14 | Abyssal Monoliths & Trench | `src/modules/trench/` | `status/trench.done` |
| 15 | Coastal Sunset Harbor | `src/modules/harbor/` | `status/harbor.done` |
| 16 | Sky Viaduct, Clouds & Birds | `src/modules/skybridge/` | `status/skybridge.done` |
| 17 | Lighting, Environment & Caustics | `src/film/lighting.js`, `src/film/environment.js` | `status/lighting.done` |
| 18 | Camera, VFX, Post & Cues | `src/film/index.js`, `src/film/camera.js`, `src/film/vfx.js`, `src/film/post.js`, `src/film/cues.js` | `status/film.done` |
| 19 | Sound & Score | `src/audio/` (outputs `out/soundtrack.wav`) | `status/audio.done` |
| 20 | Producer & QA | `tools/render_video.mjs`, `tools/check_flashes.mjs`, `out/`, `stills/`, `NOTES.md` | final `out/abyssal_express.mp4` + `out/contact_sheet.jpg` |

Once a role writes its `status/<role>.done`, Producer & QA may apply integration/polish fixes to that role's files if needed.

## Module Interfaces (EXACT)
### Agents 01–16 (`src/modules/<id>/index.js`):
```js
export async function createModule({ renderer, seed, track, shared }) {
  // Build rich procedural geometry + CanvasTexture/Shader materials (ZERO Three.js DirectionalLight/HemisphereLight;
  // emissive materials and small local accents are great; let Agent 17 control scene lighting & fog!).
  return {
    root,        // THREE.Group
    update(t),   // pure function of t in [0, 45]
    anchors      // optional object of named THREE.Object3D markers (e.g. whaleLead, leviathanHead, cabinPov, trainNose)
  };
}
```
### Agent 17 (`src/film/environment.js` & `src/film/lighting.js`):
```js
// src/film/environment.js
export async function createEnvironment({ renderer, scene, seed, track })
// returns { update(t, camPos, trainFrame), sunDirection: THREE.Vector3, envMap }

// src/film/lighting.js
export function createLighting({ renderer, scene, track })
// returns { update(t, camPos, trainFrame, sunDirection) }
```
### Agent 18 (`src/film/index.js`):
```js
export async function createFilm({ renderer, scene, camera, world, width, height, seed })
// Imports createEnvironment & createLighting (with graceful fallback while Agent 17 builds).
// returns { render(t), cues: [{ t, type, strength }] }
```

## Fast Verification Workflow
The harness (`index.html`, `src/main.js`, `src/world/index.js`, `tools/still.mjs`, `tools/export_cues.mjs`) is **ALREADY INSTALLED AND READY AT SECOND 0**!
- Test your module in isolation or with neighbors immediately:
  `node tools/still.mjs <seconds> out/_qa_<yourid>.png --only <yourid>,tunnel,train_ext`
- Inspect your rendered PNG with `read_file`, iterate fast to jaw-dropping detail, **delete your temporary `out/_qa_*.png` files**, append a concise summary to `TEAM.md` (`Add-Content`), and create your `status/<role>.done` file!
- Keep `TEAM.md` short and factual (append only with `Add-Content`, never overwrite).
