# FIRST LIGHT: a 40-second 3D showcase for X (5 Agents)

## What we're making
An orbital shipyard above a planet at sunrise finishes a colossal starship, powers it up and launches it. Detailed enough that people pause and zoom in. Everything is code: no downloaded models, textures, images or audio.

## Format
- 1080x1350 (4:5), 60 fps, exactly 40 s (2400 frames), H.264 High + AAC MP4 (`yuv420p`, CRF 16-18, `-movflags +faststart`).
- three.js (WebGL2), rendered offline frame by frame in headless Chrome or Edge on the real GPU (never SwiftShader), encoded with ffmpeg.
- Deterministic: every frame is a pure function of `t`. Seeded randomness only, no clock reads, no state carried between frames.
- No more than 3 full-screen flashes in any one second.
- **Disk space warning:** `C:` has ~14 GB free. Pipe raw frames directly into `ffmpeg` stdin (do NOT store 2,400 PNG frames on disk), and delete temporary frame captures after checking them.

## Beats
| Seconds | Beat |
|---|---|
| 0-5 | Macro: a welding drone's torch on a hull seam, then pull back |
| 5-13 | Reveal: the yard, the half-built ship, the lit limb of the planet |
| 13-23 | Assembly: plates and modules fly in and lock; a flight through the gantries |
| 23-30 | Power up: lights ripple bow to stern, engines spool, clamps open |
| 30-35 | Launch: ignition, the ship pulls out, the yard shudders |
| 35-40 | Wide: the ship leaves across the sunrise, short title (`FIRST LIGHT`), keep the camera moving |

## Owners (5 agents — edit only your own files)
| Role | Exclusive Files | Done Signal |
|---|---|---|
| Starship | `src/world/ship/` | `status/ship.done` |
| Shipyard & Planet | `src/world/yard/` | `status/yard.done` |
| Film & VFX | `src/film/` | `status/film.done` |
| Sound & Score | `src/audio/` (writes `out/soundtrack.wav`) | `status/audio.done` |
| Producer & QA | `index.html`, `src/main.js`, `src/world/index.js`, `src/stubs/`, `tools/`, `package.json`, `out/`, `NOTES.md` | final `out/first_light.mp4` + `out/contact_sheet.jpg` |

Once `status/<role>.done` exists, the Producer may fix integration issues in that role's files too.

## Interfaces
Metres. Y is up. The ship's long axis is X with the bow at +X, about 600 m long (roughly `x = -300 .. +300`, centered around the origin). The yard is centred on the origin and the planet is below (`-Y`).

Import with `import * as THREE from 'three'` and `'three/addons/...'`. The Producer installs `three` and provides the import map.

```js
// src/world/ship/index.js  (Starship agent)
export async function createShip({ renderer, seed }) // returns:
{
  ship,            // THREE.Group for the entire starship; Film moves it for launch
  anchors: {       // Object3D markers parented inside ship
    weld,          // exact hull seam target for the 0-5 s macro welding shot
    shipCenter,
    bow,
    stern,
    engines        // Object3D[] positioned at every main engine nozzle exit, facing -X
  },
  setAssembly(p),  // 0..1: hull armor plates & modules fly in cleanly and lock
  setPower(p),     // 0..1: interior/hull lights ripple bow (+X) to stern (-X), engine cores glow
  update(t)        // subtle ship-mounted ambient animation (beacons, radar, vents)
}

// src/world/yard/index.js  (Shipyard & Planet agent)
export async function createYard({ renderer, seed, shipAnchors }) // returns:
{
  root,            // THREE.Group containing shipyard, clamps, cranes, drones, planet
  anchors: {
    dock,          // Object3D at drydock center
    planet         // Object3D at planet center (below in -Y)
  },
  setClamps(p),    // 0..1: docking clamps smoothly open/retract clear of the ship
  update(t)        // ambient motion (welding drone at shipAnchors.weld during 0-5 s, other drones, cranes, planet)
}

// src/world/index.js  (Producer agent — composes Ship + Yard, auto-falling back to src/stubs/ until real modules exist)
export async function createWorld({ renderer, seed }) // returns:
{
  root,            // THREE.Group containing yard.root + ship.ship
  ship,            // ship.ship (Film moves it during launch)
  anchors,         // { weld, shipCenter, bow, stern, dock, planet, engines: Object3D[] }
  setAssembly(p),
  setPower(p),
  setClamps(p),
  update(t)
}

// src/film/index.js  (Film & VFX agent)
export async function createFilm({ renderer, scene, camera, world, width, height }) // returns:
{
  render(t),       // camera, lights, environment, VFX, world setters, post, draw
  cues             // [{ t, type, strength }] for sound sync (e.g. weld, reveal, lock, power, clamp, ignition, shudder, passby)
}

// src/main.js exposes: window.ready (Promise), window.renderFrame(t), window.cues
```

World agents (Starship + Shipyard & Planet) own geometry and materials. Film owns camera, lights, environment, tone mapping, effects, title card and post. Sound owns procedural soundtrack/foley synthesis and mastering (`out/soundtrack.wav`, 48 kHz stereo, ~-14 LUFS, true peak <= -1 dBTP). Producer owns harness, `tools/still.mjs`, `tools/export_cues.mjs`, deterministic render pipeline, muxing, QA, flash check and final delivery.

## Working together
- **Startup order:** Producer immediately delivers `package.json`, `index.html`, `src/main.js`, `src/world/index.js`, `src/stubs/`, `tools/still.mjs <seconds> <out.png>`, and `tools/export_cues.mjs <out.json>` (writing `out/cues.json`), and posts in `TEAM.md` as soon as the harness is ready.
- **Parallel build:** Starship, Shipyard & Planet, Film & VFX, and Sound & Score all start immediately in parallel.
  - Starship and Shipyard check their geometry/materials on rendered stills via `node tools/still.mjs` as soon as the harness is up, and publish exact anchor coordinates and bounding boxes in `TEAM.md`.
  - Film starts against the stubs, publishes `cues` early in `TEAM.md`, and tunes its final shots against the real ship and yard once `status/ship.done` and `status/yard.done` exist.
  - Sound builds its synthesis engine against the beat sheet early, then renders its final mastered `out/soundtrack.wav` synced to `out/cues.json` once `status/film.done` exists.
  - Producer waits for all four `.done` files (`status/ship.done`, `status/yard.done`, `status/film.done`, `status/audio.done`), integrates, reviews contact sheets across the entire 40 s cut, fixes anything broken, renders `out/first_light.mp4` + `out/contact_sheet.jpg`, verifies loudness and flash rate, and writes `NOTES.md`.
- **Notes to the team:** append to `TEAM.md` with `>>` (never overwrite it). Read it often.
- **Done signals:** create `status/ship.done`, `status/yard.done`, `status/film.done`, or `status/audio.done` only after checking your finished work.

## Rules
- **Do the work yourself. No subagents.** Do not spawn subagents, delegated tasks or background workers.
- **Work ONLY inside `<this folder>`** (apart from tool installs and caches). Never read or inspect `agent-demos` or any other showcase folder on disk.
- Don't publish, push, upload or post anything.
- Other agents are rendering on this PC. Never kill processes by name (`chrome`, `node`, `ffmpeg`, etc.) — only kill specific PIDs that you yourself started. Use random high ports (`4xxxx`) for local HTTP servers.
- Don't drive the user's open apps (Blender, Unity, DaVinci Resolve and so on).
