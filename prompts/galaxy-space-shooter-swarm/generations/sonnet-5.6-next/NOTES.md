# ASCENDANT — from the void to the ground

A procedural space shooter and exploration game in one HTML file: `ascendant.html`.
You pilot a futuristic ship through a galaxy of about 6,000 stars and fly **seamlessly** from deep space, to a planet seen from orbit, through atmospheric entry, to a few metres above real procedural terrain with biomes. There are no loading screens and no cuts. Every texture, model, shader and sound is generated in code; three.js 0.170.0 is bundled into the file, so it needs no network.

Open `ascendant.html` in a current Edge or Chrome with a discrete GPU (WebGL 2 with float render targets). Press **Enter** or click *Launch*. The first launch compiles the big terrain, ocean and cloud shaders behind a loading card: about 15–20 s here, 23 s the very first time.

This entry was built by a swarm: one orchestrator session that only prompted, and 12 Sonnet agents that each owned a slice of the code. How that worked is in [`WORKFLOW.md`](WORKFLOW.md). The agents' own reports are in [`workflow/reports/`](workflow/reports/).

## What is in it

- **Galaxy** — a seeded 6,000-star spiral (bar, blue clusters, globulars), each star a deterministic system with Kepler-orbit planets and moons, belts, rings and, in about 38% of systems, an orbital station. Ten curated "postcard" system kinds and a site finder (coast, forest, mountains, desert, snow, clearing) feed the film.
- **Planets** — 9 rocky types (terran, ocean, desert, ice, lava, jungle, crystal, toxic, barren) plus gas giants, with 22 biome ids. Terrain is a cube-sphere quadtree: 65×65 chunks with skirts, four deterministic workers, parent chunks kept until their four children are ready, horizon and frustum culling. It is continuous from 30,000 km out to about 3 m above the ground, with no holes.
- **Light and sky** — physically based single-scattering atmosphere with a sun-transmittance LUT (sunsets, limb glow, alien tints), an ocean with glint, waves and whitecaps, ray-marched volumetric clouds with cloud shadows and fly-through fog, shallow-water tint and shoreline foam, auroras on about 40% of atmospheric planets, and warm city lights on the night side of a few worlds.
- **Space** — a baked HDR cubemap sky (Milky Way, nebulae, 300 live bright stars), limb-darkened stars with corona, asteroid belts, banded gas giants with shadowed rings, far-body impostors baked from the terrain function so continents match at hand-over, space dust that shows speed, and a hyperspace tunnel.
- **Ground** — about 18 procedural flora species with wind and glow, smooth higher-poly meshes within about 72 m, grass, fallen logs and moss rocks, six landmark types (rune monoliths, a beacon with a 760 m light beam, a crashed ship, rock arches, ruins, needles), thruster ground-effect dust, and floating **sky islands** with hanging roots, crystals and waterfalls over lush worlds.
- **Ships** — five procedural player tiers (32k–57k triangles, 11–13 draws): a sleek scout up to a manta flagship with floating energy blades and a glass reactor spine, plus four enemy classes from an 8 m drone to a 260 m cruiser with about 700 lit windows and eight turrets.
- **Flight** — 6-DOF with flight assist, boost, cruise drive with a speed cap of `0.35 × altitude` so a dive stays smooth from millions of metres to the ground, atmospheric entry with a plasma shell and heat haze, gear, flare and touchdown, predictive ground avoidance, and a deterministic autopilot (`descendTo`, `followLine`, `land`, `orbit`).
- **Combat and progress** — instanced plasma and missiles, lead-targeting enemy AI, a demo pilot that flies a whole dogfight, scanning, asteroid mining, three rotating objectives per system, loot, 8 upgrade systems across 5 ship tiers, a galaxy map with warp jumps, and save/load.
- **Interface and sound** — a holographic HUD (full, minimal or off), settings with a live controls page, and 34 synthesised sound recipes with an adaptive score.

## Controls

| Action | Key | Action | Key |
|---|---|---|---|
| Thrust fwd / back | `W` / `S` | Fire primary / secondary | `LMB` / `RMB` |
| Strafe left / right | `A` / `D` | Boost / brake | `Shift` / `X` |
| Up / down | `Space` / `Ctrl` or `C` | Target nearest hostile | `T` |
| Roll left / right | `Q` / `E` | Landing gear | `G` |
| Steer | mouse (pointer lock) or arrows | Flight assist on/off | `Z` |
| Cruise drive | `V` | Warp (open map, pick a star) | `M`, `J` |
| Interact / scan | `F` | Camera mode | `Tab` |
| Galaxy map | `M` | Upgrades | `U` |
| Pause | `Esc` or `P` | HUD layout | `H` |
| Quick help | `F1` | Perf overlay | `F3` |

To go down: from orbit press `V`, hold `W` while pointing at the planet, lower the gear with `G` and brake with `X` to land. A gamepad works too.

URL parameters for tests and filming: `?seed=7&autostart=1&scenario=low&tier=5&hud=0&frames=60`. Scenarios are `title`, `orbit`, `approach`, `reentry`, `low`, `land`, `combat`, `dogfight`, `warp`, `station` and `site`. `?capture=1` is the deterministic video mode.

## Rendering and scale

- Half-float, scene-referred HDR with dual-filter bloom, GPU auto-exposure, AgX-style tone map, FXAA, flares and a `film` look for the video. Post costs 0.44 ms at 1080p.
- Gameplay positions are doubles in metres; the three.js scene is camera-relative. Three depth passes (far, mid, near) are drawn far to near, so nothing z-fights between 0.1 m and 3e14 m.
- No `Math.random` or `Date.now` anywhere in simulation or visuals. `engine.stepAsync()` waits for async terrain and bake jobs, which is why the film is reproducible frame for frame.
- Every module loads in `try/catch` and every system and listener is fault-isolated, so one broken module degrades the game instead of killing it.

## Performance

Final regression on the release build, 1920×1080, RTX 3090, GPU time forced to sync, default `high` quality, **average / p95 ms**. The budget for 60 fps is 16.7 ms.

| State | avg / p95 |
|---|---|
| orbit | 5.7 / 8.3 |
| approach | 3.5 / 5.5 |
| reentry | 4.3 / 6.6 |
| low flight, 120 m (238 draws, 2.0M triangles) | 8.0 / 10.7 |
| landed | 7.5 / 10.4 |
| combat | 3.2 / 5.7 |
| dogfight | 3.7 / 7.1 |
| orbital station | 5.0 / 7.9 |

Up to 12 agents shared the GPU while these ran, so expect ±30%. `ultra` costs about twice as much in orbit; `medium` is cheaper. The engine lowers its render scale by itself if a frame runs long. In headless real time the game shows about 52 fps, which is the harness floor: a trivial 8-draw scene scores the same there.

## The film

`ascendant.mp4` is 60 s at 1920×1080, 60 fps, 3,600 frames, captured from the real game by deterministic frame stepping on the RTX 3090 (CDP screenshots piped into ffmpeg). The frame count, colour round-trip and dropped frames were checked with a frame-index barcode. The audio is rendered offline from recorded events: a procedural score plus synthesised effects and the ship's engine and wind bed, about −16.4 LUFS integrated (see *Engine bed* below).

The 12 shots: ring-station hero, dogfight with slow-motion kills, warp, ringed-giant arrival, Elysia from orbit, approach, reentry plasma, four low-flight cuts over a coast, jungle and sky islands, a dusty meadow landing, and the end card "ASCENDANT — FROM THE VOID TO THE GROUND".

Render time was 9.5 minutes for frames and 0.5 minutes for audio and mux, at about 7 fps. To rebuild it, from `source/` after `npm install`:

```
node src/showcase/i_build.mjs
node tools/capture.mjs dev/i_game --q "autostart=1&tier=5&mute=1" --crf 16 --maxrate 40M --preset medium --altmusic --enginegain -12 --enginehf -5 --lufs -16.5 --out renders/ASCENDANT_showcase.mp4
```

The last three flags are the engine-bed fix described below; without them the same command gives the first cut, with the loud engine. To redo only the audio of a finished render, add `--remux` (no browser, no re-encode).

The video in the repo is a 69.8 MB two-pass copy, because the 232 MB master (crf 16) is too large for GitHub. The film is built from the same sources as the game: the integrator checked that the film build's script payload is identical to the release.

### Engine bed

The first cut of the film had the ship's engine and wind bed (a low drone at about 34 Hz with harmonics up to about 500 Hz, under a constant broadband hiss) at a steady −18.7 LUFS for the whole minute. That is as loud as the music and about half of the whole mix's sound power; in the alternate-music cut it was about three quarters. The owner heard the film, found the background engine noise very loud, and had it turned down.

The fix touched only the audio. The saved stems (music, effects, engine bed) were remixed with the bed 12 dB lower and a further 5 dB lower above 3.5 kHz, where its hiss is (`--enginegain -12 --enginehf -5`), and re-muxed under the finished video stream, which is bit-identical to before. The loudness target was lowered to −16.5 LUFS so that the music and effects kept the level they had; the engine bed itself went from −18.7 to −32.6 LUFS. Measured on the final files:

- Integrated loudness −14.1 → −16.4 LUFS, loudness range 5.4 → 6.7 LU, true peak −1.2 → −1.4 dBFS.
- Music and effect moments are unchanged (0 to −0.5 dB per second); stretches where the engine was the main sound (about 16–19 s, 27–31 s, 55–56 s) are 5–8 dB quieter.
- The reentry roar at about 34–37 s belongs to the same bed and is quieter too. The alternate-music cut got the same trim (−14.2 → −16.7 LUFS).

The orchestrator checked the result by measurement, not by ear.

## Verification

- The final release build passed 24 automated phases at 1080p with no console errors, faults or NaNs: title, orbit, a descent from 1e6 m to 100 m, reentry, low flight, landing and takeoff, combat, dogfight, warp, station, site, postcards, map, pause, upgrades, window resize, save and reload, plus a real-time soak with a flat heap.
- A 652-second simulated soak found no leaks, and a balance simulation puts ship tier 2 at about 5.6 minutes of play, tier 3 at 12.6, tier 4 at 34 and tier 5 at about 55.
- Screenshots were reviewed by eye by the orchestrator, which caught a jet-like ship silhouette, toy-like trees, seam lines in a new terrain shader and a leftover warp overlay; each was routed back to its owner.

## Known weak spots

- **Trees and ground** are stylised, not photoreal. A late pass made crowns round with noise-dissolved edges, added bark and variety, and gave the ground richer colour, but mid-distance trees are still faceted. The terrain has gentle relief and no sea cliffs or deep valleys.
- **Cold start** is 15–23 s behind the loading card. The 12 s target was not met; the terrain, ocean and cloud shader compile dominates and would need simpler shaders.
- **Nobody has played it.** All testing was scripted with injected input on one PC, an RTX 3090 in headless Edge. The game's own audio has not been listened to; it was checked with levels, spectra and click tests only. The film's audio was heard once, by the owner, who found the engine bed too loud; it was turned down (see *Engine bed* above) and that fix was checked by measurement, not by ear.
- **Collisions:** sky islands and trees are invisible to the ship's collision, and the terrain query ignores flora, so a camera can sit inside a tree. The film keeps its fly-by camera 30 m up.
- **Flight safety:** a predictive ground-avoid was added late for boosted low flight. The flight agent measured 0 of 6 legs dying in the real game; the integrator's final regression did not repeat that test.
- **Not built:** lightning, underwater view, key rebinding.
- **Build quirk:** the tolerant `i_build.mjs` path renders the film; the strict `build.mjs game` path makes the release. The integrator proved both bundle the same sources.

## Layout

```
source/build.mjs        esbuild builder: `node build.mjs game` -> dist/ascendant.html
source/CONTRACT.md      the shared contract every agent coded against
source/src/main.js      entry: Engine, install* in contract order, title/play state machine, QA hooks
source/src/core, render engine, input, HDR post          source/src/world   galaxy, planets, terrain, surface
source/src/atmo         atmosphere, ocean, clouds, aurora source/src/sky     stars, nebulae, belts, rings, warp
source/src/ship         ships                            source/src/player  flight, camera, autopilot
source/src/combat       combat                           source/src/missions scanner, mining, objectives
source/src/game, ui, audio                               source/src/showcase film director + capture hook
source/tools            capture, playtest, soak, shot, status
workflow/               gate log, reports, perf tables, steering log, agent briefs
```
