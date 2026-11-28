# WP-G3 findings (soak / leak test + balance pass)

Tools (new, mine): `tools/soak.mjs` (soak + `--mode balance` driver), `tools/soak_balance.mjs` (economy/difficulty sim). Raw data: `_orchestration/soak_report.json`, `balance_report.json`.
Run: `node build.mjs game --dev` (unminified -> readable stacks) then `node tools/soak.mjs [--minutes 10] [--w 1280 --h 720] [--sample 10]` / `node tools/soak.mjs --mode balance [--sim-minutes 3] [--tune '{"combat":{...},"missions":{...}}']`.
Same GPU launch config as `tools/shot.mjs` (+ `--js-flags=--expose-gc` so JS heap is measured after a forced GC). Exit 2 on NaN snapshot / console or page error / fault / unbounded growth.

## 1. SOAK (real game, 1280x720, seed 7): **PASS**
652 s simulated in 450 s wall. Itinerary: home combat (wave director + `combat.demoPilot`) -> reentry -> boosted low flight -> landing/takeoff; real warp hop 858->2940; `goto` 1621; real warp back; `goto` 4404; `goto` home (return-to-baseline check). Sampled every 10 s: geometries, textures, programs, draw calls/tris, JS heap (post-GC), DOM nodes, listeners, systems, scene children, `engine.pending()`, errors/faults, frame time.

| metric | space baseline | low-flight peak | end (home again) | verdict |
|---|---|---|---|---|
| geometries | 53-73 | 327-423 | 362 (low flight) / 69-73 in space | no growth: every hop returns to ~66 (home delta -11) |
| textures | 33-34 | - | 35 | +1 over 11 min (noise) |
| shader programs | 54-61 | 74 | 64 | bounded |
| JS heap (post-GC) | 44-46 MB | 129-139 MB | 46 MB in space | returns to baseline (home delta -11 MB) |
| DOM nodes / scene children / systems | 425 / 23-51 / 24-44 | - | 427 / 45 / 40 | flat |
| pending jobs | 0 at every sample | | | ok |
| frame (720p, GPU-synced) | 2.4-6 ms | 6-10.8 ms | | avg 5.5 ms; 1 isolated hitch: bench p95 196 ms at t=614.7 (`home2-combat`, pending 0, 55 draws) - unexplained, not reproducible |

No NaN snapshots, 0 console errors, 0 page errors, 0 faults. Listener count 41 -> 47 is the harness itself (it registered warp counters twice, fixed); `Planet` (12x) and `SurfaceSystem` (7x) `quality` listeners are registered per instance and correctly unsubscribed in `dispose()` (planet.js:84/216, surface.js:267/426): no leak.

### Findings for owners
1. **F (player.js) - boosted low flight crashes the ship.** `scenario('low')` + `inject({thrustFwd:1, boost:1})` over fresh terrain ended with `mode:'dead'` in 3 of the 6 low-flight legs (systems 2940 at t~233 s, 858 at t~638 s and at the end). Ground-proximity protection ("last 800 m") cannot cope with 420 x 2.2 = 924 m/s boost. Repro: `__game.scenario('low'); engine.input.inject({thrustFwd:1,boost:1}); __game.step(600)`.
2. **F/INT - `player.teleport()` does not clear `mode:'dead'`.** After the crash the ship stayed dead through `goto`, the next scenarios and the whole next combat block (samples labelled `dead` for >30 s of sim); scenarios/QA should `respawn()` first (harness now does).
3. **H/INT - audio was stubbed in my 10:22 build**: console warning `module 'audio' unavailable: [stubbed] missing import './offline.js' from src/audio/index.js` (the file exists now; re-check that the final build logs no warning).
4. (info) The earlier intermittent `TypeError ... 'isReady'` (three `checkMaterialsReady`, a material disposed while `compileAsync` polls it) did **not** occur in this 11-minute run; it was seen only in short `scenario=orbit` runs.

## 2. BALANCE (simulation: real game, no rendering, wave director + UNPROTECTED `demoPilot` + missions)
`node tools/soak.mjs --mode balance --sim-minutes 4` loads the real game per stage, enters a system of the stage's danger, applies tier + upgrade levels to `engine.game`, runs the director/pilot for N simulated minutes and records pickups, mission rewards, kills, deaths, damage. A Node-side economy model then replays H's real `UPGRADES` costs (cheapest levels until the frame unlocks, then the frame) to estimate when each tier is reached. Assumptions (flags): drops collected at 85 % (`--collect`), exploration income per minute (scanning + mining, not simulated) = 60 cr + 4 ore + 1 crystal + 1 data (`--explore`). Sim noise between runs is about +-15 %.

**Baseline (before tuning, H costs as shipped):** tier 2 at 13 min, tier 3 at 58, tier 5 at 258 (credits ~190/min at tier 1; crystal/data almost never dropped; fights trivial at tiers 1-2: shield avg 96 %).

**Tuning applied (all in my files; knobs live in `combat.tune` / `missions.tune`, sweepable with `--tune`):**
- kill credits x2.25 x (1 + 1.8 x danger); resource drop chance x (1 + danger), amounts x sqrt; crystal/data drops added (fighter 0.30/0.08, gunship 0.75/0.50, cruiser 1/1, drone 0.05/0.02)
- mission rewards x2.25, scan rewards x1.5; enemy damage x1.15, gunship bolt 19 / missile 25
- director: first gunship from difficulty 0.30, more from 0.45; cruisers only at difficulty >= 0.82 and every 4th wave; wave escalation capped at +0.2 and reset on `clear()` (before: unbounded, a long session would eventually spawn top-tier fights in any system)

**Result at shipped defaults (4 sim-min per stage, matched tier <-> danger):**

| stage | danger | credits/min (drops + missions) | kills/min | deaths/10 min | shield min / avg | wave clear |
|---|---|---|---|---|---|---|
| tier 1 | 0.22 | 531 + 76 | 8.5 | 0 | 26 % / 92 % | 19 s |
| tier 2 | 0.35 | 1296 + 283 | 7.8 | 2.5 | 0 % / 75 % (hull min 11 %) | 28 s |
| tier 3 | 0.48 | 1515 + 165 | 7.8 | 0 | 16 % / 76 % | 30 s |
| tier 4 | 0.71 | 3476 + 540 | 9.5 | 0 | 0 % / 64 % | 29 s |
| tier 5 | 0.81 | 3468 + 934 | 10.3 | 0 | 39 % / 73 % | 27 s |

**Time to reach each tier (H costs unchanged): T2 5.6 min, T3 12.6, T4 34.1, T5 55.5** (targets 5-8 / - / - / 45-60). Limiting resource: credits at T2/T3, **data at T4/T5**. A mostly-fighting player (exploration halved, collection 70 %) gets T2 8.2, T3 17, T4 57, T5 87 min; pure fighting (no scans/mining) is data-starved (T2 at 16.5 min, T5 at 139).
Danger gating works: a tier-1 ship forced into a danger-0.7 system dies ~10x per 10 min and cannot clear a wave; tier 2 there 3.3 deaths; tier 3 survives (shield avg 51 %). Matched stages are winnable (0-2.5 deaths per 10 min for a bot that never dodges missiles) but never trivial (shield minimum 0-39 %).

### Proposals for H (src/game/index.js, `frame` upgrade) - not applied
1. **Frame data cost `[4, 12, 30, 60]` -> `[4, 10, 22, 40]`.** Data is the limiter at T2/T4/T5 in every run (fighting yields 0.3-2.8 data/min, scanning ~1/min). Verified offline with the same model on the final sim data: exploring player T4 30.6 / T5 50.8 min (now 34.1 / 55.5), mostly-fighting player T3 15.9 / T4 45.8 / T5 66.7 (now 17 / 57 / 86.7).
2. Keep the credit costs (2500 / 9000 / 26000 / 70000) and the resource costs for ore/crystal/salvage: they match the tuned income at each stage.
3. Optional: `warp` and `scanner` upgrades also consume data (4+5l, 3+4l); if data stays tight, cut those by ~25 %.
4. If tier pace should not depend on exploring at all, add a small `data` bounty to mission rewards (already: scan missions pay data = goal); I can raise `missions.tune.scan` / the kill-drop data chance on request.

### Other notes
- `demoPilot` now sweeps up loot when the sky is clear, spawns a visible first wave immediately (`enable({autoSpawn:true})`: 3-6 drones/fighters at 800-1200 m + a gunship at 1300-1600 m; `cruiser:true` adds the 260 m ship 4.5-6.5 km out) and exposes `spawnWave(first)`; the stock `dogfight` scenario shows a live fight at frame 120 (3 kills by 8 s).
- Enemy death throes call `model.setDying(t)` (WP-E) every frame; drones/fighters now have a 0.28/0.45 s throes phase, gunships 1.2 s, cruisers 3.4 s (rolling explosions only for the big ones).
