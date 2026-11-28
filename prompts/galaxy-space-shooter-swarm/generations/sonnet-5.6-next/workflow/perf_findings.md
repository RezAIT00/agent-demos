# PERF FINDINGS - WP-A perf lead (10:20)

Method (all reproducible): `node build.mjs game --dev` -> `node src/core/a_perf.mjs --scenarios orbit,approach,low,land,combat --secs 7` runs the REAL game
(`dist/ascendant.html?scenario=X&prof=1`, real-time rAF, 1920x1080, same GPU-forced Chrome as tools/shot.mjs): rAF frame times, CDP CPU profile, CDP heap-allocation
sampling (incl. short-lived garbage), GPU time per depth pass via `EXT_disjoint_timer_query_webgl2` (`engine.perf`, F3 overlay), forced-sync `__game.profile(120)`.
Raw data: `_orchestration/perf_raw.json` (+ `_b.json` GPU/uniform scan). Control: `node src/core/a_rafbase.mjs` (trivial scene, same harness).
Line numbers = `node src/core/a_perfmap.mjs _orchestration/perf_raw.json` (re-resolved by function name; the dev bundle line offsets drift).

## 1. HEADLINE - the "50 fps real-time" is NOT the game
| scenario | draws / tris | rAF fps | p50 / p95 / max ms | main-thread idle | GPU ms (far/mid/near/post) | garbage | GCs |
|---|---|---|---|---|---|---|---|
| orbit | 91 / 447k | 50-53 | 18.4 / 22-26 / 56 | 81% | 3.16 (1.03/0.83/0.37/0.93) | 7.7-7.9 MB/s | 1.3-3/s |
| approach | 61 / 162k | 51 | 18.5 / 26 / 38 | 83% | - | 6.7 MB/s | 1/s |
| low | 250 / 3.0M | 49-53 | 18.3-18.5 / 20-27 / 92-125 | 69% | 3.53 (0.40/1.23/1.42/0.48) | 15.5 MB/s | 2.7/s |
| land | 243 / 1.4M | 49 | 18.5 / 26.8 / 153 | 66% | - | 15.0 MB/s | 2.6/s |
| combat | 59 / 54k | 49 | 18.5 / 26-27 / 73-184 | 75% | 1.94 (0.33/0.26/0.59/0.77) | 7.9 MB/s | 1.3/s |
| **control: trivial 8-draw scene** | 8 / 3k | 45 | **19.0 / 30.5 / -** (same at 720p and 1080p) | - | 3.7 (post 3.6, idle GPU) | - | - |

* p50 frame time is 18.3-18.5 ms for EVERY scenario, independent of scene cost (54k vs 3M triangles) and resolution, and a near-empty scene in the same harness is
  *slower* (19.0 / p95 30.5). => the real-time ceiling in this environment is the shared RTX 3090 (10 agents) + headless frame pacing, not the game. Real GPU cost
  of the whole game frame is 2-3.5 ms, CPU submit 1-3.5 ms. Do NOT chase fps numbers measured while other agents run GPU work; compare against the control.
* What IS real: the hitches (max 73-184 ms in low/land/combat, 1-9 frames > 33 ms per 7 s = first-use shader/texture/chunk work) and the garbage (15 MB/s in low/land).

## 2. TOP PER-FRAME ALLOCATORS (self bytes, includes collected garbage)  [KB/s at `low`; orbit/combat in brackets]
1. **three `setValueV3f` / `copyArray` / `setValueM4` / `setValueV4f` (uniform upload) 5670 + 315 + 980 + 420 KB/s (30-34% of ALL garbage; orbit 2395, combat 1116).**
   Cause: ShaderMaterials whose uniform `.value` is a plain Array / typed array instead of a Vector/Color/Matrix (three's array path allocates + copies on every draw of
   every pass). Live offenders (scan of the scene): `uStorm`, `uStormCol` = plain `[]` (sky/gasgiant.js, 2 meshes); `uJet` = Float32Array (ship plasma, ship/model.js or
   materials.js, 1-7 instances); `uHitP` = plain `[]` and `uHitS` = Float32Array (shield, ship/*). Patch: use `THREE.Vector3/Vector4/Color` values (set with `.set()` per frame)
   or declare `uniform vec4 uX[N]` and pass ONE Float32Array. Also check `uniforms: { ...engine.shared }` copies: they must share the same Vector3 objects, never re-assign `.value`.
2. **world/planet/terrain-fn.js `sample` :212 (4832) + `noised` :53 (1500) + `contField` :196 (953) + `fbm` :85 (339) = ~7.6 MB/s = 49% of garbage at low/land (orbit 2.2 MB/s).**
   Cause: these hot functions are too big to be inlined, so every `return <double>` boxes a 16-byte HeapNumber (~40 `noised` calls per `sample`). They run on the MAIN thread:
   `Planet.heightAt` planet.js:117 <- player.js:469 `surfaceAt` (every frame), player/camera.js:134 (every frame), world/world.js:99 + :123 (`nearestBody`, every frame),
   player/autopilot.js:163/186/242, world/surface/surface.js:362 (`this.terrain.height`, every cell refresh) and surface/tilegen.js:60 (`tr.biome`).
   Patch (zero-alloc, bit-identical): `noised()` already fills `ND[0..3]` - make it `return;` and read `ND[0]`: in `fbm` (:85-93) `noised(x,y,z,s); a += b * ND[0];`, in `contField`
   (:196-201) `noised(...); const wx = ND[0];` (x3), and make `fbm`/`contField` write to a module `const OUT = new Float64Array(4)` (`OUT[0] = ...`) instead of returning; `sample()` already
   takes `out`. Second patch: memoize `surfaceAt` per (frame, quantised position): the 4 callers hit the same point -> 4x fewer samples. CPU saved ~35 ms/s at low (0.6 ms/frame).
3. **ui/hud.js `rgba()` :9 + drawRadar :534 / drawCompass :334 / drawLadder :385 / link :322: 0.27-0.52 MB/s garbage and 18-27 ms/s CPU** (the HUD canvas is the single most expensive
   system in `__game.profile`: `sys@90` sync 0.33 ms (orbit) / 0.49 ms (low) per frame). `rgba(c,a)` builds a new template string for every `fillStyle` (hundreds per frame, e.g. the 14-step
   radar sweep + rings + ticks). Patch: memoize `const _rc = new Map(); rgba = (c,a) => { const k = c + a; let s = _rc.get(k); if (!s) _rc.set(k, s = `rgba(${c},${a})`); return s; }`
   (quantise `a` to 1/64 for animated alphas) and redraw the canvas layer at <= 30 Hz (contract says 20 Hz; `draw(t)` hud.js:290 currently runs every frame).
4. **combat/fx.js `endFrame` :443 (879 KB/s in combat) + `update` :374 (272 KB/s):** per-particle `this.push(<16 numeric args>)` + `Math.pow` per particle per frame; boxed doubles through the
   non-inlined `push`. Patch: write straight into the instance Float32Arrays inside the loop (no call), hoist `Math.pow(1-u, pfade)` to a cheap `fade = (1-u); fade *= fade` for the common pfade=2 case.
5. three `getParameters` (314 KB/s) + `painterSortStable` (308-326 KB/s): `getParameters` should only run on material/lights change - something bumps `material.version` (`needsUpdate=true`)
   or toggles light state every frame. Diagnostic: step one frame and diff `material.version` over `engine.scene` (3 lines in the console). `painterSortStable`: ~1500 opaque+transparent items sorted
   x3 passes - fine, but merging planet chunks into fewer draws would shrink it.
6. Engine rAF closure `tick` core/engine.js:180: 5 KB/s (negligible, listed for completeness).

## 3. TOP CPU SINKS (self ms per second of main thread; orbit -> low -> land)
* three.js submission: `setValueV3f` 17 -> 33 -> 40 (same array-uniform issue, #1), `projectObject` 8 -> 21 -> 16 (3 depth passes each traverse the whole scene), `upload` (uniform loop)
  10 -> 16 -> 17, `updateMatrixWorld` 5.6, `renderBufferDirect` + `setProgram` 10 -> 16. Total three.js 108 -> 180 -> 213 ms/s (11-21% of the thread). Lever: fewer draws at ground level (planet chunks
  + flora = 243-250 draws x 3 passes) and fewer per-draw uniforms (share via `UniformsGroup`); the 3-pass traversal could be split into 3 scene graphs (needs integrator + engine change; ~-8 ms/s).
* terrain-fn on the main thread: 11.8 -> 39 -> 38 ms/s (#2 above). planet.js `_visit` :223 + `update` :152 (LOD select) 5.6 -> 9.6 -> 12.
* HUD 18-27 ms/s (#3). combat.js 11.6 ms/s (combat). world/planet/planet.js total 5.6-12.
* Forced-sync per-system (ms/frame, `__game.profile(120)`): orbit total 0.6 (UI 0.33, flight 0.08, SpaceDust 0.05); low total 1.2 (UI 0.49, flight 0.23, Planet 0.16, camera 0.05, SpaceDust 0.05).
  `render()` CPU submit: orbit 0.97 ms, low 3.5 ms (349 draws), land 2.0 ms.

## 4. GPU (timer queries, real game, 1080p): orbit 3.2 ms, low 3.5 ms, combat 1.9 ms. Per pass at low: far 0.4 / mid 1.2 / near 1.4 (terrain chunks + flora) / post 0.5.
Nothing GPU-bound: the 13-17 ms "ground-level" numbers from forced-sync benches are CPU/driver stalls of `readPixels` plus contention, not GPU time.
The post stack measured 0.5-0.9 ms in-game (3.6 ms on an idle GPU in the trivial scene = fixed per-pass latency at low clocks; the 19 passes cost ~0.15 ms each when the GPU is in a low-power state).

## 5. FIRST-USE HITCHES (max frame 73-184 ms) - what to do
* NEW `await engine.prewarm(scene?)` (core/prewarm.js): `renderer.compileAsync` for every material in the scene x 3 pass cameras + the whole post stack, and `renderer.initTexture` for
  every referenced texture. Integrator: call it behind the loading card after `installWorld`/first `enterSystem` and again after the first terrain chunks/ship exist; spawn the player ship,
  one enemy, one explosion and the warp tunnel HIDDEN (`visible=false` is fine, prewarm traverses all) during loading so their programs are compiled before gameplay.
* Planet chunk geometry uploads: B's "<= 4 chunk uploads/frame" budget is respected on average; the 70-180 ms frames in low/land/combat coincide with `world.update` chunk bursts - stagger
  `renderer.initTexture`/first `render` of new chunks over several frames (or compile their material once at install).

## 6. Added to the engine (core, WP-A)
* `engine.prewarm(scene)` - see 5. * `engine.governor` (core/governor.js): dynamic render scale 1.0 -> 0.8 when p95 > 16.7 (+0.8 tol) ms over ~2 s, back up after 6 s < 13.5 ms; real-time rAF only
  (engine.step/stepAsync - tests, capture - never call it), disabled when `engine.captureMode` or `window.__capture`, and it stands down automatically if the game's own `boot/governor.js`
  (`window.__game.governor`) exists so two governors never fight. * F3 overlay now shows GPU ms per pass (far/mid/near/post) via timer queries.
* Tools: `a_perf.mjs`, `a_perfmap.mjs`, `a_rafbase.mjs` (this analysis), all under src/core.

## 7. Ranked patch list for the owners (impact / effort)
1. D2 gasgiant.js `uStorm/uStormCol`, E ship `uJet/uHitP/uHitS`: Vector/Float32Array-backed uniforms (-30% garbage, -50 ms/s CPU at low).  [S]
2. B terrain-fn.js: zero-alloc returns (-49% garbage at ground level) + `surfaceAt` memo (callers: player.js:469, camera.js:134, world.js:99/:123).  [S]
3. H hud.js: memoized `rgba`, 20-30 Hz canvas redraw (-25 ms/s CPU, -0.5 MB/s).  [S]
4. G fx.js endFrame: inline push, no per-particle pow (-0.9 MB/s in combat).  [S]
5. I: call `engine.prewarm()` after loading; spawn hidden ship/enemy/explosion/warp early.  [S]
6. B/B2: stagger chunk/flora first-use uploads across frames.  [M]
