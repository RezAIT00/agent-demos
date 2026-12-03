# FIRST LIGHT: a 40-second 3D showcase for X

## What we're making
An orbital shipyard above a planet at sunrise finishes a colossal starship, powers it up and launches it. Detailed enough that people pause and zoom in. Everything is code: no downloaded models, textures, images or audio.

## Format
- 1080x1350 (4:5), 60 fps, exactly 40 s (2400 frames), H.264 + AAC MP4 with faststart.
- three.js (WebGL2), rendered offline frame by frame in headless Chrome or Edge on the GPU, encoded with ffmpeg.
- Deterministic: every frame is a pure function of t. Seeded randomness only, no clock reads, no state carried between frames.
- No more than 3 full-screen flashes in any one second.

## Beats
| Seconds | Beat |
|---|---|
| 0-5 | Macro: a welding drone's torch on a hull seam, then pull back |
| 5-13 | Reveal: the yard, the half-built ship, the lit limb of the planet |
| 13-23 | Assembly: plates and modules fly in and lock; a flight through the gantries |
| 23-30 | Power up: lights ripple bow to stern, engines spool, clamps open |
| 30-35 | Launch: ignition, the ship pulls out, the yard shudders |
| 35-40 | Wide: the ship leaves across the sunrise, short title, keep the camera moving |

## Owners (edit only your own files)
| Role | Files |
|---|---|
| World | `src/world/` |
| Film | `src/film/` |
| Producer | `index.html`, `src/main.js`, `src/stubs/`, `tools/`, `package.json`, `out/` |

Once `status/world.done` or `status/film.done` exists, the Producer may fix those files too.

## Interfaces
Metres. Y is up. The ship's long axis is X with the bow at +X, about 600 m long. The yard is centred on the origin and the planet is below (-Y).

Import with `import * as THREE from 'three'` and `'three/addons/...'`. The Producer installs three and provides the import map.

```js
// src/world/index.js
export async function createWorld({ renderer, seed }) // returns:
{
  root,            // THREE.Group to add to the scene
  ship,            // Group inside root; Film may move it for the launch
  anchors,         // Object3D: weld, shipCenter, bow, stern, dock, planet; engines: Object3D[]
  setAssembly(p),  // 0..1, hull plates and modules lock in
  setPower(p),     // 0..1, lights ripple bow to stern, engines glow
  setClamps(p),    // 0..1, docking clamps open
  update(t)        // ambient motion (drones, cranes, planet)
}

// src/film/index.js
export async function createFilm({ renderer, scene, camera, world, width, height }) // returns:
{
  render(t),       // camera, lights, effects, world setters, post, draw
  cues             // [{ t, type, strength }] for sound sync
}

// src/main.js exposes: window.ready (Promise), window.renderFrame(t), window.cues
```

World owns geometry and materials. Film owns camera, lights, environment, tone mapping, effects and post.

## Working together
- Order: the Producer first delivers the harness with stub modules and `node tools/still.mjs <seconds> <out.png>`, so World and Film can look at their work. Film starts against the stubs, then finishes its shots against the real world once `status/world.done` exists. The Producer waits for both `.done` files before the final render.
- Notes to the team: append to `TEAM.md` with `>>` (never rewrite it). Read it often.
- When your part is finished and checked on rendered stills, create `status/world.done` or `status/film.done`.

## Rules
- Do the work yourself. No subagents.
- Don't publish, push, upload or post anything.
- Other agents are rendering on this PC. Never kill processes by name, only ones you started.
- Don't drive the user's open apps (Blender, Unity, DaVinci Resolve and so on).
