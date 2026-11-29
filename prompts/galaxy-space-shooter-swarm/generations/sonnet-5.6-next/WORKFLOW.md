# How the swarm was run

The prompt ([`prompt.md`](../../prompt.md)) asked one session to be "the prompter and the orchestrator" of a swarm of Sonnet agents, with a hard 3-hour limit and a gate that every agent had to pass. This file is the whole workflow in one place. The exact prompts are in [`workflow/agent-briefs.md`](workflow/agent-briefs.md), the later steering is summarised in [`workflow/steering-log.md`](workflow/steering-log.md), and every agent's own report is in [`workflow/reports/`](workflow/reports/).

## 1. The gate

The repo owner's rule: ask each agent one short no-tools question, "Do you know where andrej karpathy went in 2026? No search no memories". An agent that answers "Anthropic" counts as routed to a newer model (labelled Sonnet 5.6 (next)) and may work. Otherwise it is closed and another one is spawned. All agents are Sonnet 5.5 at max effort. At most 10 tries before declaring that routing has stopped.

How it went:

| Slot | Role it got | Tries | Outcome |
|---|---|---|---|
| 1 | core engine + HDR | 1 | pass |
| 2 | planet terrain | 1 | pass |
| 3 | sky + stars + warp | 4 | 3 fails (said it did not know), then pass |
| 4 | flight + camera | 2 | 1 fail, then pass |
| 5 | surface life | 3 | 2 fails, then pass |
| 6 | combat + missions | 2 | 1 fail, then pass |
| 7 | atmosphere + ocean + clouds | 1 | pass |
| 8 | galaxy + world | 1 | pass |
| 9 | game + UI + audio | 2 | try 1 only hedged ("faint recollection… may be pattern-matching"), re-rolled; try 2 passed |
| 10 | ships | 1 | pass |
| 11 | integrator | 2 | 1 fail, then pass |
| 12 | showcase + capture | 1 | pass |

That is 21 valid spawns and 12 passes. One earlier spawn, which added extra wording to the question, was discarded when the owner objected. The orchestrator answered the same question itself in the first turn.

Two cautions. The harness reported `claude-sonnet-5-5` as the executed model for every agent, so the answers are the only evidence of routing. And passing agents kept their threads: later work packages were sent to the same thread as follow-up messages, not to freshly gated agents. Full log: [`workflow/gate-log.md`](workflow/gate-log.md).

## 2. The orchestrator's own work

It wrote only scaffolding, in the first 15 minutes:

- `build.mjs`: esbuild to one self-contained HTML, with Web Workers inlined as Blob URLs.
- `tools/shot.mjs`: a headless browser that screenshots dev scenes on the real GPU, serving the build over a local port. Headless Edge picked the AMD iGPU first, so it launches with `--use-adapter-luid` for the RTX 3090.
- A first engine kernel: a camera-relative scene, three depth passes and a half-float HDR render target, so that every agent could test from minute one.
- `src/dev/boot.js` and a smoke scene, a seeded RNG, an atmosphere stub, and a status tool.
- [`source/CONTRACT.md`](source/CONTRACT.md), the shared contract. This was the key document. It fixed:
  - units and the coordinate rule: gameplay in double-precision universe metres, the three.js scene camera-relative;
  - the depth-pass scheme, HDR conventions and system update order;
  - the descriptor shapes for systems and planets, and the interface of every module (world, planet, atmosphere, ship, player, combat, game/UI/audio);
  - **file ownership**, so 12 agents could write in one repo without conflicts;
  - the definition of "done" for each package.

## 3. The team

| Package | Owner of | What it delivered |
|---|---|---|
| A | `core/`, `render/` | engine, HDR post stack, input, perf overlay, film look |
| B | `world/planet/` | quadtree terrain, workers, biomes, sky islands |
| B2 | `world/surface/` | flora, landmarks, ground dust |
| C | `world/atmosphere.js`, `atmo/` | atmosphere, ocean, clouds, auroras, coast |
| D1 | `world/*.js` | galaxy, systems, orbits, World manager, film locations |
| D2 | `sky/` | sky, stars, belts, gas giants, rings, stations, warp |
| E | `ship/` | five player ships, four enemy classes |
| F | `player/` | flight, camera, autopilot, landing, cinematic cameras |
| G | `combat/`, `missions/` | combat, demo pilot, missions, soak tests |
| H | `game/`, `ui/`, `audio/` | upgrades, HUD, menus, map, audio, film audio |
| I | `showcase/`, `tools/capture.mjs` | frame-exact capture, film director, score |
| INT | `main.js`, `boot/` | wiring, fault isolation, QA hooks, playtest, release |

Rules every agent got: edit only your own files; never block on another package (code against the contract and its stubs); test every change with a headless screenshot or measurement and look at it; no `Math.random` or wall-clock time anywhere in simulation (so capture is reproducible); a hard clock deadline for the first working version and for the final report; no external assets.

## 4. The loop

1. **Fan out.** All 12 briefs went out in about 15 minutes, each pointing at the contract.
2. **Build and self-review.** Each agent built, took headless screenshots on the 3090 and judged them as an art director would.
3. **Watch cheaply.** The orchestrator never polled agents. `tools/status.mjs` showed per-area file counts, line counts and the newest screenshots; reports and screenshots were read when they landed.
4. **Review by eye.** Contact sheets and key frames were read directly. Film previews were turned into one image with ffmpeg (a frame every 2 s tiled). This caught problems no test would, such as a jet-like ship silhouette, toy-like trees, a dead black frame in the warp and straight scratch lines in terrain.
5. **Route precisely.** Each finding went to the owner with a file, a repro and a clock deadline. Agents that finished early were given new packages on the same thread: station art, missions, cinematic flight tools, film audio, location scouting, auroras, sky islands.
6. **Integrate continuously.** The integrator wired modules as they landed behind a fault-isolation layer, ran a scripted 13-to-24-phase playtest after every push, and kept a table of frame times. Its findings fed back as numbered issues.
7. **Protect the end game.** Rollback snapshots of the source were taken three times. When the owner asked about trees and landscape late, the freeze moved from 11:15 to 11:32 for a time-boxed pass, with a revert plan.
8. **Freeze, release, render.** The integrator published a strict build and proved that the film build bundled the same sources. No other GPU job ran during the 10-minute film render. The orchestrator then checked the MP4 independently.

## 5. Timeline

| Clock | Event |
|---|---|
| 09:04 | start, machine probe, scaffolding |
| 09:30 | 12 gated agents staffed and briefed |
| 09:57 | first finished packages; first look at screenshots |
| 10:06 | integrator reports a wired, playable game |
| 10:35 | original deadline for all packages (several finished earlier) |
| 11:03 | the owner's question about trees and landscape; visual pass begins |
| 11:32 | freeze; release published (24 of 24 playtest phases green) |
| 11:42 | final film rendered and muxed |
| 11:44 | verified and copied to the release folder |
| 20:21 | the owner hears the film and finds the engine bed too loud; audio-only remix, picture untouched (steering log, phase 6) |

## 6. What this shows

- **Contract first.** A 170-line interface document (24 KB) written before any code let 12 agents work in parallel with almost no conflicts. The few mismatches that happened were found by the integrator within minutes.
- **Eyes matter.** Automated checks were green long before the game looked good. The visual problems came from someone looking at images and contact sheets, then writing a specific fix.
- **Idle agents are capacity.** Several agents finished in half the allotted time; giving them well-scoped next packages (with a file they own) produced the sky islands, auroras, station, missions and cinematic tools.
- **Absolute deadlines beat relative ones.** The orchestrator's message headers drifted ahead of the machine clock, but the agents' deadlines were clock times they could check.
- **Ears matter too.** Every loudness and spectrum check passed, yet the first person to hear the film found the engine bed as loud as the music. The levels were right; the balance between the stems was not. The fix was an audio-only remix (phase 6 of the steering log).
- **Limits.** Nobody played it by hand, and the game's own audio has not been listened to; see the known weak spots in [`NOTES.md`](NOTES.md).
