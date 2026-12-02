# WorldBox 3D (Agent Swarm)

[`prompt.md`](prompt.md) is a live, conversational multi-agent build prompt in which the repo owner asks an Antigravity coordinator agent to prompt itself and use the native swarm feature to recreate **WorldBox – God Simulator** in 3D, then steers two major upgrades (ground-level 3D street view with close-up warfare, and fully customizable god-like civilizations) plus a smooth 60 fps showcase clip for X.

This prompt differs from the single-file fixed prompts in this repo in two ways:

- It is a **self-prompted native swarm** task: the coordinator wrote its own architecture, shared TypeScript contracts, and specialist worker briefs across 6 agents (`terrain-world`, `civ-sim`, `vfx-powers`, `scene-renderer`, `hud-ui`, and `qa-verifier`).
- It is **multi-turn**: the repo owner steered V1 → V2 (street-level camera, articulated soldiers, squad warfare, endless horizon ocean) → V3 (civilization trait & live stat-slider customizer for god-like societies) in the same session, all verbatim in [`prompt.md`](prompt.md).

Each generation delivers:

- Complete runnable Vite + TypeScript + Three.js source (`src/`, `index.html`, `package.json`, `tsconfig.json`, `vite.config.ts`) — run `npm install && npm run dev`.
- `worldbox-3d-v3-showcase-60fps.mp4`: a 24.4-second 1280×720, locked 60.000 fps showcase clip captured deterministically frame-by-frame (`1/60 s` per step) on an RTX 5090.
- `stills/` & `contact_sheet.jpg`: 1280×720 live WebGL screenshots covering overview, street-level medieval towns, close-up knight-vs-orc warfare, sunset Hide-HUD mode, the Civilization Customizer, Colossal Flame Titans, Tsar Bomba disasters, and nightfall.
- `NOTES.md`: architecture, features, controls, build/run instructions, capture pipeline, and known limitations.
- `WORKFLOW.md`: the 6-worker swarm roster, disjoint module ownership, 3 iterative waves, and live QA catch-and-fix cycles.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Gemini 4 Neon (Antigravity)](generations/gemini-4-neon-antigravity/) | <img src="generations/gemini-4-neon-antigravity/thumbnail.png" width="260" alt="Gemini 4 Neon (Antigravity): God-Like Society capital with crystal beacon spire, halos, arcane shields, and Civilization Customizer"> | Antigravity (T3 Code, 6-worker swarm) | xhigh | ~112 min active | [video](generations/gemini-4-neon-antigravity/worldbox-3d-v3-showcase-60fps.mp4) · [src](generations/gemini-4-neon-antigravity/src/) · [notes](generations/gemini-4-neon-antigravity/NOTES.md) · [workflow](generations/gemini-4-neon-antigravity/WORKFLOW.md) · [contact sheet](generations/gemini-4-neon-antigravity/contact_sheet.jpg) |

Build time counts active agent work across V1 (initial 3D WorldBox + QA polish, ~42 min), V2 (ground-level 3D camera, articulated soldiers, medieval towns, infinite ocean & epic squad warfare + QA polish, ~26 min), V3 (civilization traits, 7 live stat sliders, presets, 3D god auras & unit trait editor + QA, ~15 min), and the three showcase video passes including the final locked 60 fps deterministic render (~29 min); it excludes idle wall-clock gaps between the repo owner's messages. [`generation.json`](generations/gemini-4-neon-antigravity/generation.json) has the full UTC timeline.

The Gemini 4 Neon generation is **WorldBox 3D** (42 source files, 29,783 lines of TypeScript, GLSL, and CSS, `three` 0.172.0, zero runtime asset files — every 3D voxel model, ocean/lava shader, SVG icon, and Web Audio sound effect is procedural):
- **World & Ocean**: 16×16 dirty-chunked stepped-voxel terrain with baked vertex AO, overhanging turf/snow cliff lips, layered geological strata, 5 procedural presets (`Continents`, `Archipelago`, `Twin Realms`, `Ring Atoll`, `Flat Sandbox`), and a unified single-draw-call `1496×1496` infinite-horizon GLSL ocean shader with shoreline depth foam.
- **Ground-Level 3D & Warfare**: Zoom all the way down to `distance = 2.8` at near-horizontal `~85°` pitch with automatic terrain clearance, open-valley azimuth picking, camera sightline tree clearing, dynamic close-zoom `2048×2048` shadows, multi-part articulated soldiers/kings/archers/standard bearers, fluttering 3D war banners, glowing sword cleave arcs, steel clash sparks, 4-part feathered arrow volleys, cobblestone village roads, glowing street lanterns, and one-click **Epic War** / **Battle Cam (`B`)** / **Street View (`V`)** / **Hide HUD (`H`)**.
- **God Powers & Customization**: 35 god powers (sculpting, biomes, creatures, dragons, rain clouds, lightning, tornadoes, earthquakes, meteors, Tsar Bomba 3D mushroom clouds, divine magnet) plus the live **Civilization Customizer (`C`)** with 6 one-click presets (**God-Like Society**, **Colossal Titans**, **Hyper-Speed Swarm**, **Ascended Scholars**, **Inferno Warlords**, **Mortal Reset**), 12 civilization-wide traits (`Ultra Smart`, `Ultra Fast`, `Titanic`, `Giants`, `Immortal`, `Hyper-Fertile`, `Flame-Forged`, `Infinite Wealth`, `Warlords`, `Arcane Aegis`, `Pacifist`, `God-Ascended`), 7 real-time stat multipliers (`0.25×`–`10×`, including live `0.6×–2.5×` 3D character scaling), live renaming/recoloring, Demigod Champions, and an individual Unit Trait Editor.
