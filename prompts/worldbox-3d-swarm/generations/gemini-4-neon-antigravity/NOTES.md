# WorldBox 3D — Voxel God Simulator (Gemini 4 Neon Swarm)

## What Was Built

A playable, real-time 3D browser recreation of **WorldBox – God Simulator** built with **Vite + TypeScript + Three.js (`0.172.0`)** and zero external runtime assets — every 3D voxel model, custom ocean/lava shader, SVG power icon, and Web Audio sound effect is procedurally generated in code (`42` files, `29,783` lines under `src/`).

### Running Locally

```bash
npm install
npm run dev
# Open http://127.0.0.1:5173/
```

To verify TypeScript and build a production bundle:

```bash
npm run build
```

---

## Core Systems

### 1. Chunked 3D Voxel Terrain & Infinite Horizon Ocean (`src/world/`)
- **16×16 dirty-chunked stepped-voxel mesher** (`terrainMesh.ts`): rebuilds only modified chunks when terraforming, dropping bombs/meteors/nukes, or cracking earthquakes. Features baked per-vertex ambient occlusion, `ELEVATION_STEP_Y = 0.78` cliff relief, protruding overhanging turf/snow cap lips, multi-band geological rock strata, animated glowing molten lava overlays, and fire/radiation tinting.
- **5 procedural world presets** (`generator.ts`): `Continents`, `Archipelago`, `Twin Realms` (two rival landmasses linked by a BFS-verified walkable battle bridge), `Ring Atoll` (volcanic outer ring + turquoise lagoon), and `Flat Sandbox`, at `64×64`, `96×96`, or `128×128`.
- **Seamless infinite-horizon ocean** (`waterMesh.ts`): single unified `1496×1496` concentric GLSL ocean mesh (1 draw call, zero seams) with a dynamic Chamfer shoreline-distance `DataTexture` for crystal turquoise shallows, animated white coastal foam, grazing Fresnel sky reflections, sun/moon specular trails, and `FogExp2` horizon fade.

### 2. Ground-Level 3D Camera, Articulated Characters & Medieval Towns (`src/render/`)
- **Orbital-to-Street-Level God Camera** (`cameraController.ts`): zoom smoothly from full island overview all the way down to **`distance = 2.8`** at near-horizontal **`~85°` pitch** (`near = 0.15`), with automatic zoom-coupled cinematic tilt, terrain ground-clearance clamping, automatic open-valley azimuth selection for **Battle Cam**, and camera-sightline tree clearing (`propsRenderer.ts`) so foreground trunks never obstruct close-up views.
- **Dynamic close-zoom shadow frustum** (`lighting.ts`): `2048×2048` `PCFSoftShadowMap` dynamically tightens its frustum around the street-level focus target for crisp soldier shadows, paired with a custom sky dome supporting `Cycle`, `Day`, `Sunset`, and `Night`.
- **Articulated 3D miniature characters** (`entityRenderer.ts`): instanced multi-part animated legs, armored/civilian torsos, swinging arms, race-specific heads (**Human T-visor knight helms w/ plumes**, **Elf ranger hoods**, **Orc horned iron warhelms & ivory tusks**, **Dwarf winged helms & braided beards**), race weapons (broadswords, Orc battleaxes, Dwarf warhammers, Elf sabers, longbows, gatherer tools) driven by `swingTimer`, heraldic shields, flowing capes, tall fluttering 3D war banners on squad Standard Bearers, and compact camera-billboarded 3D health bars on wounded fighters.
- **Medieval architecture & micro-detail** (`entityRenderer.ts`, `propsRenderer.ts`): scaled half-timber cottages with warm night-glowing windows, Town Halls, fortified Barracks, `3.45`-unit Watchtowers with blazing braziers, multi-turret Castles, cobblestone village streets (`PropId.Road`), glowing wrought-iron street lanterns, golden wheat fields, wildflowers, grass tufts, and towering trees.

### 3. Emergent Civilizations, Squad Warfare & Monsters (`src/sim/`)
- **4 playable races** (`Human`, `Elf`, `Orc`, `Dwarf`): settle villages, clear open sunlit plazas, lay cobblestone roads, chop trees, mine ore, plant farms, construct buildings, crown kings, advance tech tiers, form alliances, and wage wars.
- **Organized squad warfare** (`kingdoms.ts`, `units.ts`): wartime kingdoms muster 5–20 warrior phalanx warbands led by a Standard Bearer (shield-wall frontline + archer back rank), march into battle kicking up dust, clash with knockback/slash arcs/steel sparks, loose 4-part feathered arrow volleys, capture towns, and leave fading dropped shields on the battlefield.
- **Wildlife & disasters**: Sheep, Wolves, Zombies (infectious undead), Skeletons, Demons, and articulated 4-part flapping winged **Dragons** breathing fireballs; wildfire spread, lava ignition, radiation decay, and dynamic `WorldAge` cycling.

### 4. 35 God Powers, 3D VFX & Procedural Web Audio (`src/powers/`, `src/audio/`)
- **35 interactive powers** across 5 WorldBox-style categories (`World`, `Civs`, `Nature`, `Destroy`, `Powers`): terrain raise/lower/flatten/vortex, biome painting, race & monster spawning, drifting 3D Rain Clouds, Wildfire, forked 3D Lightning Bolts, spinning Tornadoes, tectonic Earthquakes, Blizzard, TNT Bombs, blazing Meteors, Tsar Bomba (with multi-stage glowing 3D mushroom cloud, Wilson ring, shockwave, and fallout), Plague Acid, Life Eraser, Inspect, Divine Magnet (lifts & swirls units in a floating orb), Blessing, Madness, Spite (War), and Peace Dove.
- **Zero-asset Web Audio synthesizer** (`soundEngine.ts`): procedural sound effects for all 17 sound events with per-event throttling, dynamics compression, and `e.isTrusted` autoplay gating (0 browser warnings).

### 5. Customizable Civilizations & God-Like Societies (`src/ui/civCustomizer.ts`, `src/sim/`, `src/render/`)
- **Civilization Customizer (`C`)**: live floating drawer beside the 3D world with:
  - **Editable kingdom name + 10 live banner color swatches** (instantly updates armor, roofs, banners, borders, and labels).
  - **6 one-click presets**: `God-Like Society`, `Colossal Titans`, `Hyper-Speed Swarm`, `Ascended Scholars`, `Inferno Warlords`, `Mortal Reset`.
  - **12 toggleable civilization-wide traits**: `Ultra Smart`, `Ultra Fast`, `Titanic Strength`, `Race of Giants`, `Immortal Bloodline`, `Hyper-Fertile`, `Flame-Forged`, `Infinite Wealth`, `Born Warlords`, `Arcane Aegis`, `Utopian Harmony`, and `God-Ascended`.
  - **7 real-time stat sliders**: `Intelligence (0.25–10×)`, `Speed (0.25–5×)`, `Strength (0.25–10×)`, `Vitality (0.25–10×)`, `3D Stature / Size (0.60–2.50×)`, `Growth & Economy (0.25–8×)`, and `Aggression (0–3×)`.
  - **Instant divine boosts**: `+10 Citizens`, `Tech +5` (Ascended Tech up to Lv 50), `Heal All`, and `Spawn Champion` (towering named Demigod Champion).
  - **3D God-Society visuals**: real-time character scaling up to `2.8×`, pulsing golden divine halos, rotating hexagonal cyan arcane barrier rings, molten fiery blades, sonic cyan speed wisps, and levitating golden/arcane crystal beacon spires above ascended Town Halls & Castles.
- **Interactive Unit Trait Editor** (`inspector.ts`): click any unit and expand `Edit Traits` to toggle 10 individual traits live.

---

## Controls & Hotkeys

- **Left-Click / Drag**: Apply active God Power (or Inspect unit/village/kingdom)
- **Right-Click Drag** *(or `Q`/`E`)*: Orbit & tilt camera
- **WASD / Arrow Keys / Middle-Drag**: Pan camera
- **Scroll Wheel**: Zoom continuously from orbital overview down to eye-level Street View
- **Top Bar & Hotkeys**:
  - `Epic War` — rallies two opposing warbands into an open meadow and swoops Battle Cam down to watch them clash
  - `B` — **Battle Cam** (swoops to eye-level over the hottest active fight)
  - `V` — **Street View** (drops to ground level in a town or behind the selected unit)
  - `C` — **Customize Society** (opens the Civilization Customizer)
  - `H` — **Hide HUD** (unobstructed fullscreen cinematic mode)
  - `Space` — Pause / Resume · `1–9`/`0`/`I`/`M` — Quick powers · `[` / `]` — Brush size · `Esc` — Close panel / restore HUD

---

## Deterministic 60 FPS Video Capture

To eliminate browser background-tab `rAF` throttling and variable-framerate capture jitter, `src/main.ts` supports `?capture=1`, which pauses automatic `requestAnimationFrame` and exposes `window.__STEP_FRAME__(1 / 60)`.

[`tools/capture_v3_60fps.mjs`](tools/capture_v3_60fps.mjs) drives headless Microsoft Edge (ANGLE D3D11 on the RTX 5090) at `1280×720`, steps 1,464 deterministic `1/60 s` frames, and pipes JPEG frames directly into `ffmpeg`:

```bash
npm run dev
node tools/capture_v3_60fps.mjs
```

Verified output (`worldbox-3d-v3-showcase-60fps.mp4`): `1280×720`, `60.000 fps` locked (`min 16.666 ms / max 16.667 ms / avg 16.667 ms`), `1,464` frames (`24.4 s`), H.264 High `yuv420p` BT.709, `+faststart`, `18.8 MB`.

## Known Limitations

- The video clip has no audio track (`-an`); the game's procedural Web Audio synthesizer plays live in interactive browser sessions.
- Map bounds are fixed at generation time (`64×64`, `96×96`, or `128×128`); islands can be sculpted and grown within the grid, while the infinite ocean beyond the grid is decorative horizon water.
- Civilizations build coastal docks, but naval transport ships across open straits are not yet implemented (armies fight across land bridges or open landmasses).
