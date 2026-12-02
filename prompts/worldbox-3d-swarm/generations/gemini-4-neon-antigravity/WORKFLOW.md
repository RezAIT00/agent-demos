# Swarm Workflow — WorldBox 3D (6-Worker Native Antigravity Swarm)

## Architecture & Coordination Model

Instead of splitting a single monolithic HTML file, the coordinator (`gemini-4-neon-xhigh`) scaffolded a typed Vite + TypeScript + Three.js workspace (`package.json`, `src/types.ts`, `src/config.ts`, `src/events.ts`, `src/main.ts`), verified a baseline green build, and ran a **6-worker native Antigravity swarm** (every worker running `gemini-4-neon-xhigh`) in `workspace: "inherit"` with **strictly disjoint folder ownership**:

| Worker | Owned Directories | Responsibility |
|---|---|---|
| `terrain-world` | `src/world/` | Noise, `WorldGrid`, 5 procedural map presets, 16×16 chunked voxel terrain mesher, GLSL infinite-horizon ocean shader |
| `civ-sim` | `src/sim/` | Procedural fantasy names, 4 races, villages, cobblestone roads, kingdom diplomacy, phalanx squad warfare, monsters, customizable traits & multipliers |
| `vfx-powers` | `src/powers/`, `src/audio/` | All 35 god powers, dynamic weather (rain clouds, tornadoes), pooled 3D voxel VFX (mushroom clouds, lightning, meteors, slashes, clash sparks, feathered arrows, speed trails), zero-asset Web Audio synth |
| `scene-renderer` | `src/render/` | Critically-damped orbital-to-street-level camera, sky dome & lighting, instanced props/trees/micro-detail, articulated 3D miniature units & buildings, 3D god auras, territory borders & floating kingdom pills |
| `hud-ui` | `src/ui/`, `src/styles/` | Top bar, 35 custom SVG power icons, bottom power dock, unit/village/kingdom inspector, kingdoms leaderboard, world chronicle, generator modal, Civilization Customizer drawer, responsive obsidian-glass CSS |
| `qa-verifier` | Read-only QA | Live headless Microsoft Edge WebGL2 playtesting via CDP, console/WebGL error checks, automated functional assertions, 1280×720 screenshot inspection, and prioritized bug/polish reports |

### Shared Board Contracts Established Early
- **Entity ID sentinel (`#6`, `#7`)**: Valid entity/village/kingdom/building IDs start at `1`; `<= 0` means empty/unowned.
- **Spatial coordinate space (`#8`, `#9`, `#11`, `#12`)**: `Unit.{x,z}`, `Village.{centerX,centerZ}`, `Building.{gx,gz}`, `ActiveWeather.{x,z}`, and `ActiveProjectile.{x,z,sx,sz,tx,tz}` live in continuous grid space `[0..width, 0..height]` with `y` in Three.js world Y; `VfxEvent.{wx,wy,wz}` live directly in Three.js world XYZ.

---

## Wave 1: Base WorldBox 3D (`V1`)

1. **Parallel build (5 workers)**: `terrain-world`, `civ-sim`, `vfx-powers`, `scene-renderer`, and `hud-ui` built 38 files (`21,840` lines) in ~15 minutes. The coordinator wired `src/main.ts` and compiled cleanly (`tsc --noEmit && vite build`) on the first try.
2. **Live QA Pass 1 (`qa-verifier`)**: Verified 0 console errors, 0 WebGL errors, all 5 world presets, 35 powers, and civ growth; visually inspected 4 screenshots (`01`–`04`) and flagged:
   - Low boxy clouds obstructing zoomed villages (`scene-renderer`)
   - Kingdoms drawer overlapping World Chronicle (`hud-ui`)
   - Floating kingdom labels clipping behind bottom dock (`scene-renderer`)
   - Tsar Bomba mushroom cap clipping off the top edge at play zoom (`vfx-powers`)
   - 104 AudioContext autoplay browser warnings on boot (`vfx-powers`)
   - Duplicate dragon chronicle log, dense uniform fire cones, purple-blended human roofs, and subtle coastal foam.
3. **Parallel Polish Pass 1**: 4 owning workers landed targeted fixes in ~5 minutes.
4. **Live QA Re-verify**: Confirmed **0 errors, 0 warnings** (AudioContext warnings `104 → 0`), full Tsar Bomba mushroom cap framed in-screen, clean drawer shifting, royal-blue roofs, and crisp shoreline foam (`05`–`08`).

---

## Wave 2: Ground-Level 3D & Close-Up Warfare (`V2`)

Triggered by the user's feedback: *"I like it but it's not 3D enough. I wanted to basically zoom all the way to the little people and see them go to war etc."*

1. **Contract expansion**: Coordinator raised `ELEVATION_STEP_Y` (`0.55 → 0.78`), added `PropId.Road`, `Unit.{swingTimer, isStandardBearer, squadId}`, 5 close-up battle `VfxEvent`s (`clash`, `slash`, `dust`, `wood_chips`, `fallen`), and `focusBattle()` / `enterStreetView()` / `sparkEpicWar()`.
2. **Parallel V2 overhaul (5 workers)**:
   - `terrain-world`: Unified `1496×1496` infinite-horizon ocean, overhanging turf cliff lips, multi-band rock strata, wider battle valleys.
   - `scene-renderer`: `MIN_DISTANCE = 2.8`, `MAX_PITCH = 1.49` rad, zoom-coupled cinematic pitch, terrain clearance, close-zoom `2048×2048` shadow frustum, articulated multi-part soldiers/kings/archers/bannermen, scaled medieval architecture, cobblestone streets, glowing street lanterns, wildflowers & grass tufts.
   - `civ-sim`: Cohesive 5–12 warrior phalanx squads with Standard Bearers, automatic village cobblestone roads, `findActiveBattle()`, and one-click `sparkEpicWar()`.
   - `vfx-powers`: Curved 3D sword-cleave arcs, 6-pointed steel clash bursts, 4-part feathered arrows with flight trails, fallen battlefield shields, upgraded steel-clang & brass war-horn audio.
   - `hud-ui`: **Epic War**, **Battle Cam (`B`)**, **Street View (`V`)**, and **Hide HUD (`H`)** controls.
3. **Live QA Pass 2 (`qa-verifier`)**: Visually caught oversized dense trees blocking street-level camera sightlines (`10`–`12`), chunky 3D health bars, a subtle inner-ocean seam, and a synthetic-key `AudioContext` warning.
4. **Parallel V2 Polish + Re-verify**: Added zero-allocation camera-sightline tree clearing in `PropsRenderer`, 4.5-tile open village plazas & 8-tile open battlefields, sparser sunlit meadows, seamless radial ocean feathering, sleek compact health bars, `e.isTrusted` audio unlock guard, and open-valley azimuth picking in `CameraController.focusBattleView()`. Confirmed 0 errors, 0 warnings, and crystal-clear close-up street views & knight-vs-orc battles (`13`–`16`).

---

## Wave 3: Customizable Civilizations & God-Like Societies (`V3`)

Triggered by the user's request for `"ultra smart"`, `"ultra fast"`, and fully customizable god-like societies:

1. **Contract expansion**: Coordinator added `KingdomTraitId` (12 traits), `KingdomModifiers` (7 live multipliers), `KINGDOM_PRESETS` (6 one-click presets), `EDITABLE_UNIT_TRAITS`, `'speed_trail'` VFX, and 6 customization methods on `ISimulation` / `EngineController`.
2. **Parallel V3 build (4 workers)**:
   - `civ-sim`: Live stat/scale recomputation across all living & newborn citizens, Ascended Tech up to Lv 50, fireproof flaming strikes, immortality/regen, hyper-fertility, Demigod Champions, and individual unit trait toggling.
   - `scene-renderer`: Full `0.55×–2.8×` character scaling, pulsing 3D golden divine halos, rotating hexagonal cyan arcane barrier rings, emissive molten weapons, and levitating golden/arcane crystal beacon spires above ascended Town Halls & Castles.
   - `vfx-powers`: Pooled sonic cyan aerodynamic speed wisps and celestial golden-violet twin shockwaves.
   - `hud-ui`: Floating right-side `CivCustomizer` drawer (`C`), editable name & 10 color swatches, 6 preset cards, 12 glowing trait chips, 7 real-time sliders, 4 instant boosts, and interactive Unit Inspector `Edit Traits` tray.
3. **Live QA Pass 3 (`qa-verifier`)**: Verified 0 errors, 0 warnings, live stat scaling (`HP 162 → 4,574`, `Demigod Champion HP 85,587`), 2.8× Colossal Flame Titans clashing with God-Like warriors (`17`–`19`); coordinator fixed the two final minor polish notes (hiding `.wb-controls-pill` when Inspector is open, plural preset chronicle grammar).

---

## Showcase Video Iteration

1. **V1 & V2 clips**: Recorded via T3 Code's preview tab recorder (`~28–32 fps` VFR due to background Chromium `rAF` throttling).
2. **Final V3 smooth clip**: Added `?capture=1` deterministic frame stepping (`1/60 s` exact `dt`) in `src/main.ts`, wrote `tools/capture_v3_60fps.mjs` to drive headless Edge on the RTX 5090, ran a 5-second dry-run grid check + visual inspection (catching and fixing a cliff-edge orbit and customizer slider scroll), and rendered `worldbox-3d-v3-showcase-60fps.mp4` (`1,464` frames, exact `16.667 ms` cadence, locked `60.000 fps`).
