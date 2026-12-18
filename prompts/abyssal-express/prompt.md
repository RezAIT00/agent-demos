Twenty agents, started at the same time in one shared `{{FOLDER}}`. Before launching them, the orchestrator places [CONTRACT.md](CONTRACT.md) and the frozen harness (`package.json` with `three` and `playwright-core`, `index.html`, `src/main.js`, `src/shared/track.js`, `src/world/index.js`, `src/stubs/film.js`, `tools/still.mjs`, and `tools/export_cues.mjs`) into `{{FOLDER}}` so every agent can build and verify stills on the GPU from second 0.

Each agent then receives its exact message below (with `{{FOLDER}}` filled in):

## Agent 01 — Train Exterior

````text
You are Agent 01 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: TRAIN EXTERIOR (`src/modules/train_ext/index.js` + helper files in `src/modules/train_ext/`).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first. Work ONLY in `src/modules/train_ext/` (plus temp QA PNGs in `out/_qa_train_ext_*.png` which you MUST delete before finishing).

Build a jaw-dropping, aerodynamic 400 km/h 5-car glass-canopy maglev bullet train moving along `track.trainS(t)`:
- Sculpted curved duckbill/bullet nose cone, articulated 5-car body (`each car ~22 m`, following the curve with exact `track.getFrame(s - carOffset)` per car so it articulates smoothly around turns and upward spiral!), sleek brushed-titanium & obsidian carbon lower fuselage, panoramic curved tinted-glass upper dome (so Agent 02's interior shines through!), glowing cyan-electric maglev induction skirts hovering above the guideway (`up = -4.2 .. +0.8 m`, half-width `<= 2.3 m` inside `TUNNEL_RADIUS = 7.2 m`), crisp procedural `ABYSSAL EXPRESS / AE-01` side livery, twin laser headlights, glowing red tail blades, and subtle hydrodynamic speed fins.
- Export `createModule({ renderer, seed, track, shared })` returning `{ root, update(t), anchors: { trainNose, trainTail, leadCar } }` (update `trainNose` at lead nose tip each frame).
- The harness + `node tools/still.mjs` is ALREADY ready! Inspect stills at `t = 2, 12, 22, 30, 38, 42` with `--only train_ext,tunnel`, polish to feature-film quality, delete your temp PNGs, append a brief note to `TEAM.md` (`Add-Content`), and create `status/train_ext.done`. Move fast, aim for INSANE detail, no subagents.
````

## Agent 02 — Train Interior

````text
You are Agent 02 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: TRAIN INTERIOR (`src/modules/train_int/index.js` + helper files in `src/modules/train_int/`).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first. Work ONLY in `src/modules/train_int/` (plus temp `out/_qa_train_int_*.png` which you MUST delete before finishing).

Build an ultra-detailed luxury panoramic observation cabin inside the lead & second cars (positioned cleanly inside `up = -3.8 .. +0.5 m`, half-width `<= 2.0 m`, articulated to `track.getFrame(track.trainS(t))`):
- Sculpted brushed-brass & matte-carbon structural window ribs framing huge unobstructed panoramic ceiling/side views (so Film's interior POV shots looking up at the whales and the Leviathan through the glass roof are breathtaking!).
- Tiered futuristic lounge seats in stitched leather & dark walnut/carbon shells, sleek conductor cockpit at the nose with illuminated holographic depth/speed telemetry HUD (`CanvasTexture` dynamically updated or shader-driven showing live depth `-348 m`, speed `412 km/h`, pressure, and zone name!).
- Warm recessed amber floor aisle strips, subtle ceiling reading halos, sleek passenger silhouettes seated looking up in awe, handrail stanchions, and glass-panel interior reflection details.
- Export `createModule({ renderer, seed, track, shared })` returning `{ root, update(t), anchors: { cabinPov, cockpitPov } }` where `cabinPov` is an unobstructed camera seat looking forward & upward through the panoramic dome (`up = -1.6 m, right = 0, forward = +4 m` inside lead car).
- Verify stills via `node tools/still.mjs` (`--only train_int,train_ext,tunnel`), polish, delete temp PNGs, append exact `cabinPov` notes to `TEAM.md`, and create `status/train_int.done`. Move fast, INSANE detail, no subagents.
````

## Agent 03 — Glass Tunnel Architecture

````text
You are Agent 03 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: GLASS TUNNEL ARCHITECTURE (`src/modules/tunnel/index.js` + helpers in `src/modules/tunnel/`).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first. Work ONLY in `src/modules/tunnel/` (plus temp `out/_qa_tunnel_*.png` which you MUST delete before finishing).

Build the continuous 5.4 km pressurized glass-and-titanium underwater maglev tube following `track.getFrame(s)` from `s = 0.00` to `s = BREACH_S + 0.006` (leaving the open-air sky viaduct beyond `BREACH_S` to Agent 16, though keeping the sleek glowing maglev guideway deck continuous all the way to `s = 0.995`!):
- Crystal-clear curved sapphire-tinted pressure glass tube (`radius = TUNNEL_RADIUS = 7.2 m`) with crisp specular Fresnel highlights and zero opaque washout so creatures outside stay razor-sharp from inside the cabin!
- Thousands of instanced heavy bolted titanium circular ribs every ~16 m, longitudinal steel spine beams along the bottom (`up = -5.5 m`), twin glowing cyan-blue maglev guideway rails + sequential pulsing speed chevron guide lights along the deck (`up = -4.4 m`), pressurized emergency bulkhead collars at zone borders with stenciled depth rings (`-100m`, `-200m`, `-320m`), massive seabed anchor pylons extending downward in shallow/trench zones, and a dramatic reinforced helical glass breach collar emerging through `Y = 0` at `BREACH_POINT`.
- Export `createModule({ renderer, seed, track, shared })` returning `{ root, update(t) }`.
- Verify stills via `node tools/still.mjs` across `t = 2, 12, 22, 30, 36.5, 38`, delete temp PNGs, append notes to `TEAM.md`, create `status/tunnel.done`. Move fast, INSANE detail, no subagents.
````

## Agent 04 — Ocean Surface & Breach Hydrodynamics

````text
You are Agent 04 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: OCEAN SURFACE & BREACH HYDRODYNAMICS (`src/modules/ocean/index.js` + helpers in `src/modules/ocean/`).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first. Work ONLY in `src/modules/ocean/` (plus temp `out/_qa_ocean_*.png` which you MUST delete before finishing).

Build BOTH sides of the ocean surface at `Y = 0` AND the jaw-dropping explosive ocean breach at `track.BREACH_POINT` (`t = 37.5 s`):
- **Giant animated ocean surface (`Y = 0`)** spanning the entire track (`Z = -600 .. +7500`, `X = -3500 .. +3500`): custom GLSL Gerstner/FBM wave shader that renders:
  - From **below (`Y < 0`, Zone 1 & ascent)**: shimmering backlit turquoise Snell's window, animated caustic sun sparkle, foaming wave undersides, and crisp breach vortex above the rising glass tower!
  - From **above (`Y > 0`, Zone 6 sunset finale)**: deep navy-indigo swells with blazing golden-orange specular sun path, crisp Fresnel reflections, and whitecap foam crests!
- **Explosive Breach Curtain (`t = 36.0 .. 41.5 s` around `track.BREACH_POINT`)**: concentric foaming boil ring in the water around the emerging glass ascent portal, towering sculpted translucent sheets of backlit golden spray & water crowns bursting upward as the train punches out at `t = 37.5 s`, plus thousands of instanced shimmering water droplets/mist streaks following deterministic ballistic arcs (pure function of `t`)!
- Export `createModule({ renderer, seed, track, shared })` returning `{ root, update(t), anchors: { breachPortal } }`.
- Verify stills at `t = 2.0` (from below), `t = 37.2`, `t = 37.8`, `t = 38.6`, `t = 42.0` (from above), delete temp PNGs, append notes to `TEAM.md`, create `status/ocean.done`. Move fast, INSANE detail, no subagents.
````

## Agent 05 — Coral Reef Canyon

````text
You are Agent 05 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: CORAL REEF CANYON (`src/modules/coral/index.js` + helpers in `src/modules/coral/`).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first. Work ONLY in `src/modules/coral/` (plus temp `out/_qa_coral_*.png` which you MUST delete before finishing).

Build Zone 1 (`s = 0.00 .. 0.21`, `t = 0 .. 8.5 s`): a sun-drenched tropical turquoise coral reef canyon framing the glass tunnel:
- Sculpted sunlit limestone seabed & flanking canyon walls with procedural sandy-ripple + caustic-shimmer shader (`onBeforeCompile` or custom shader reacting to `t`), keeping **strict clearance `>= 16 m` from track centerline** so NOTHING ever clips the tunnel!
- Thousands of instanced rich multi-species corals (branching staghorn, sculpted table corals, grooved brain corals, swaying purple/amber gorgonian sea fans, glowing sea anemones) in saturated reef colors (coral pink, tangerine, teal, magenta, warm ochre).
- Massive shimmering schools of 2,500+ animated tropical reef fish (tang, anthias, shimmering silver baitballs) darting and parting smoothly around the glass tube as the train shoots past (`t` deterministic!).
- Export `createModule({ renderer, seed, track, shared })` returning `{ root, update(t) }`.
- Verify stills at `t = 1.0, 4.0, 7.5` (`--only coral,tunnel,train_ext`), delete temp PNGs, append notes to `TEAM.md`, create `status/coral.done`. Move fast, INSANE detail, no subagents.
````

## Agent 06 — Sunken Armada

````text
You are Agent 06 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: SUNKEN ARMADA (`src/modules/wrecks/index.js` + helpers in `src/modules/wrecks/`).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first. Work ONLY in `src/modules/wrecks/` (plus temp `out/_qa_wrecks_*.png` which you MUST delete before finishing).

Build Zone 1's iconic hero shipwrecks (`s = 0.03 .. 0.18`, `t = 1.0 .. 8.0 s`) leaning dramatically over the glass tunnel — strictly outside `>= 15 m` radius from the track centerline (zero clipping!):
- **Hero Wreck 1 (17th-century Spanish Galleon, `s ~ 0.065`, starboard/above-right):** Multi-deck curved timber hull with broken ribs, ornate carved stern castle with glass-paned lanterns, splintered masts & yardarms draped in gently billowing tattered canvas sails, bronze cannons, encrusted coral/barnacles, and giant hanging anchor chains.
- **Hero Wreck 2 (Colossal Sunken Iron Dreadnought / Battleship Bow, `s ~ 0.135`, port/arching over-left):** Towering riveted rust-and-verdigris steel prow jutting out over the canyon above the glass tunnel, twin armored gun turrets, shattered bridge superstructure, hanging anchor chain, and a smaller sunken submarine hull resting nearby (`s ~ 0.165`) with drifting silt and swaying algae ribbons.
- Rich procedural weathered wood, rusted riveted steel, barnacle-encrusted normal/roughness `CanvasTexture`s.
- Export `createModule({ renderer, seed, track, shared })` returning `{ root, update(t), anchors: { galleon, dreadnought } }`.
- Verify stills at `t = 2.5, 5.5, 7.2` (`--only wrecks,coral,tunnel,train_ext`), delete temp PNGs, append notes to `TEAM.md`, create `status/wrecks.done`. Move fast, INSANE detail, no subagents.
````

## Agent 07 — Kelp Cathedral

````text
You are Agent 07 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: KELP CATHEDRAL (`src/modules/kelp/index.js` + helpers in `src/modules/kelp/`).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first. Work ONLY in `src/modules/kelp/` (plus temp `out/_qa_kelp_*.png` which you MUST delete before finishing).

Build Zone 2 (`s = 0.18 .. 0.38`, `t = 8.5 .. 16.5 s`): a breathtaking emerald-and-gold underwater Kelp Cathedral framing the Whale Pod:
- Dramatic dark mossy seafloor ridges (`>= 20 m` clear of track) giving rise to hundreds of towering **80–140 m giant kelp columns** arching cathedral-like on both sides of the glass tunnel (all strictly `>= 14 m` clear of the track centerline!).
- Custom vertex-shader sinusoidal ocean-current sway so every kelp stalk, translucent golden-green serrated frond, and cluster of glossy gas bladders ripples organically with `t` (plus glowing backlit subsurface translucency when catching sunbeams from above!).
- Volumetric slanted emerald-gold god-ray curtains streaming down between the kelp arches + schools of shimmering silver mackerel/jacks swirling in vortex ribbons around the kelp trunks.
- Export `createModule({ renderer, seed, track, shared })` returning `{ root, update(t) }`.
- Verify stills at `t = 9.5, 12.5, 15.5` (`--only kelp,tunnel,train_ext`), delete temp PNGs, append notes to `TEAM.md`, create `status/kelp.done`. Move fast, INSANE detail, no subagents.
````

## Agent 08 — Whale Pod

````text
You are Agent 08 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: WHALE POD (`src/modules/whales/index.js` + helpers in `src/modules/whales/`).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first. Work ONLY in `src/modules/whales/` (plus temp `out/_qa_whales_*.png` which you MUST delete before finishing).

Build Zone 2's unforgettable hero moment (`s = 0.21 .. 0.36`, `t = 9.5 .. 16.0 s`): a majestic pod of **5 hyper-detailed animated humpback & blue whales** gliding gracefully right above and alongside the transparent glass tunnel (clearance `>= 14 m` from track centerline so fins never clip the glass, while feeling thrillingly close through the panoramic roof!):
- **Hero Lead Humpback (36 m) + Calf (16 m):** Gliding directly over the glass tunnel roof (`up = +15..+22 m`) synchronously with the train around `t = 11.5 .. 14.5 s` so an inside-cabin upward shot shows its huge pleated white-and-slate belly, long scalloped pectoral fins, barnacle-encrusted rostrum, and sweeping tail flukes passing overhead in sunbeams!
- **3 Giant Blue Whales (42–50 m)** flanking left/right/above in the cathedral distance for monumental scale, accompanied by trailing bubble streams and tiny remora/pilot fish.
- Sculpted smooth lofted/parametric organic meshes with high-res procedural whale skin, throat grooves, dappled scars, and vertex-shader sinusoidal body/fluke swimming kinematics (pure function of `t`).
- Export `createModule({ renderer, seed, track, shared })` returning `{ root, update(t), anchors: { whaleLead, whaleCalf } }` (updating `whaleLead` world position every frame so Film can track it!).
- Verify stills at `t = 11.0, 12.8, 14.5` (`--only whales,kelp,tunnel,train_ext`), delete temp PNGs, append exact whale timing/positions to `TEAM.md`, create `status/whales.done`. Move fast, INSANE detail, no subagents.
````

## Agent 09 — Volcanic Vents & Magma Trench

````text
You are Agent 09 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: VOLCANIC VENTS & MAGMA TRENCH (`src/modules/vents/index.js` + helpers in `src/modules/vents/`).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first. Work ONLY in `src/modules/vents/` (plus temp `out/_qa_vents_*.png` which you MUST delete before finishing).

Build Zone 3's dramatic volcanic geology (`s = 0.36 .. 0.57`, `t = 16.5 .. 25.0 s`, depth `-205 .. -330 m`):
- Jagged black obsidian & columnar basalt trench floor and towering flanking rift cliffs (`>= 22 m` clear of track centerline so Agent 10's city and tunnel fit cleanly!).
- Glowing incandescent orange-red **magma fissures & pillow-lava cracks** splitting the abyssal seabed directly below the tunnel, with animated molten pulsing crust shaders that radiate fierce volcanic orange glow up onto the glass tunnel!
- **40+ towering hydrothermal black-smoker sulfide chimneys** (15–55 m tall) with glowing mineral vents, billowing animated volumetric smoke plumes lit molten orange from below, shimmering rising thermal bubbles, and clusters of giant red-tipped hydrothermal tube worms around the warm vents.
- Export `createModule({ renderer, seed, track, shared })` returning `{ root, update(t), anchors: { mainVent } }`.
- Verify stills at `t = 17.5, 20.5, 23.5` (`--only vents,tunnel,train_ext`), delete temp PNGs, append notes to `TEAM.md`, create `status/vents.done`. Move fast, INSANE detail, no subagents.
````

## Agent 10 — Hadal Station Underwater Megacity

````text
You are Agent 10 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: HADAL STATION UNDERWATER MEGACITY (`src/modules/city/index.js` + helpers in `src/modules/city/`).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first. Work ONLY in `src/modules/city/` (plus temp `out/_qa_city_*.png` which you MUST delete before finishing).

Build Zone 3's jaw-dropping pressurized abyssal metropolis **"HADAL STATION"** (`s = 0.40 .. 0.55`, `t = 18.0 .. 24.5 s`, depth `-240 .. -325 m`) built directly around the volcanic trench — strictly `>= 18 m` clear of the track centerline (except dramatic overhead skyway/portal arches spanning cleanly `>= 16 m` above the glass tunnel!):
- Tiered futuristic geodesic glass habitat domes glowing warm gold/amber inside (with visible interior miniature buildings/trees/terraces!), stacked titanium geothermal refinery towers anchored to the trench walls, glowing orange-and-cyan pressure pipelines, massive overhead industrial portal gantries framing the train pass-through, pulsing aviation/sonar beacons, and crisp glowing holographic signage (`HADAL SECTOR 03`, `DEPTH -310M`, `GEOTHERMAL CORE`).
- High-detail procedural window-grid emissive `CanvasTexture`s, riveted pressure-hull textures, and thousands of instanced external struts, walkways, and illuminated habitat windows for dense Blade-Runner-meets-BioShock underwater scale!
- Export `createModule({ renderer, seed, track, shared })` returning `{ root, update(t), anchors: { hadalCore } }`.
- Verify stills at `t = 19.0, 21.5, 23.8` (`--only city,vents,tunnel,train_ext`), delete temp PNGs, append notes to `TEAM.md`, create `status/city.done`. Move fast, INSANE detail, no subagents.
````

## Agent 11 — Submersibles & Deep-Sea Machinery

````text
You are Agent 11 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: SUBMERSIBLES & DEEP-SEA MACHINERY (`src/modules/subs/index.js` + helpers in `src/modules/subs/`).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first. Work ONLY in `src/modules/subs/` (plus temp `out/_qa_subs_*.png` which you MUST delete before finishing).

Build Zone 3's living deep-sea traffic (`s = 0.37 .. 0.56`, `t = 16.5 .. 25.0 s`), keeping ALL vehicles strictly `>= 14 m` clear of the track centerline (zero clipping!):
- **8 detailed deep-sea research bathyspheres & yellow/white industrial submersibles** cruising past and escorting the glass tunnel: glass dome cockpits with glowing warm interior instrument light, articulated robotic manipulator arms, rotating shrouded propellers, blinking red/amber navigation strobes, trailing bubble streams, and dramatic translucent volumetric spotlight cones sweeping across the glass tube and Hadal Station!
- **12 tethered cargo drones & seafloor geothermal crawler walkers** operating along trench ledges (`>= 24 m` from centerline) with rotating amber warning beacons and glowing cable tethers.
- Export `createModule({ renderer, seed, track, shared })` returning `{ root, update(t), anchors: { leadSub } }`.
- Verify stills at `t = 18.0, 21.0, 24.0` (`--only subs,city,vents,tunnel,train_ext`), delete temp PNGs, append notes to `TEAM.md`, create `status/subs.done`. Move fast, INSANE detail, no subagents.
````

## Agent 12 — Abyssal Leviathan

````text
You are Agent 12 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: ABYSSAL LEVIATHAN (`src/modules/leviathan/index.js` + helpers in `src/modules/leviathan/`).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first. Work ONLY in `src/modules/leviathan/` (plus temp `out/_qa_leviathan_*.png` which you MUST delete before finishing).

Build the **jaw-dropping centerpiece creature of the entire film** in Zone 4 (`s = 0.57 .. 0.74`, `t = 25.5 .. 33.5 s`): a colossal **260-metre bioluminescent deep-sea Leviathan** (serpentine abyssal sea-dragon / giant deep-sea oarfish-kraken hybrid) coiling gracefully around and pacing the glass tunnel — strictly `>= 14 m` clear of the track centerline so it NEVER clips the glass, while feeling terrifyingly massive right outside the panoramic cabin roof!
- **Articulated 3D spine (`40+` smooth lofted/ribbed body segments)** following a deterministic helical-sinusoidal path synchronized to `track.getFrame(s)` so around `t = 27.5 .. 31.5 s` its colossal armored head swoops inches outside the glass roof/side, turning its huge glowing golden-cyan bioluminescent eyes toward the train before sweeping away into the dark abyss!
- Translucent undulating dorsal & pectoral ribbon fins with custom GLSL traveling bioluminescent pulse waves (electric cyan, deep cobalt, neon magenta/violet), glowing lateral photophore rows, serrated abyssal crest plates, and long trailing glowing lure tendrils.
- Export `createModule({ renderer, seed, track, shared })` returning `{ root, update(t), anchors: { leviathanHead, leviathanMid } }` (updating `leviathanHead` world position every frame so Film can lock a dramatic cabin POV onto its eye!).
- Verify stills at `t = 26.5, 29.0, 31.5` (`--only leviathan,tunnel,train_ext`), delete temp PNGs, append exact Leviathan head positions/timing to `TEAM.md`, create `status/leviathan.done`. Move fast, INSANE detail, no subagents.
````

## Agent 13 — Bioluminescent Jellyfish Cathedral

````text
You are Agent 13 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: BIOLUMINESCENT JELLYFISH CATHEDRAL (`src/modules/biolum/index.js` + helpers in `src/modules/biolum/`).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first. Work ONLY in `src/modules/biolum/` (plus temp `out/_qa_biolum_*.png` which you MUST delete before finishing).

Build Zone 4's mesmerizing neon-lit abyssal ecosystem (`s = 0.55 .. 0.76`, `t = 24.5 .. 34.5 s`), strictly `>= 13 m` clear of track centerline:
- **Hundreds of giant & medium translucent pulsing jellyfish** (custom GLSL Fresnel dome bell contraction + animated rippling ribbon oral arms & trailing filament tentacles) glowing in rich electric cyan, hot magenta, ultraviolet, and bioluminescent gold.
- **Towering luminous siphonophore curtains & glowing comb-jelly ribbons** with traveling rainbow-cyan ciliary shimmer waves drifting in the pitch-black water alongside the glass tube and spiraling ascent!
- Glowing seabed sea-pens, luminous deep-sea coral fans, and drifting clouds of sparkling bioluminescent plankton swirling in the wake of the train (`t` deterministic).
- Export `createModule({ renderer, seed, track, shared })` returning `{ root, update(t) }`.
- Verify stills at `t = 26.0, 29.5, 33.0` (`--only biolum,tunnel,train_ext`), delete temp PNGs, append notes to `TEAM.md`, create `status/biolum.done`. Move fast, INSANE detail, no subagents.
````

## Agent 14 — Abyssal Trench & Ancient Monoliths

````text
You are Agent 14 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: ABYSSAL TRENCH & ANCIENT MONOLITHS (`src/modules/trench/index.js` + helpers in `src/modules/trench/`).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first. Work ONLY in `src/modules/trench/` (plus temp `out/_qa_trench_*.png` which you MUST delete before finishing).

Build Zone 4 & early Zone 5's monumental architecture of the deep (`s = 0.56 .. 0.80`, `t = 25.0 .. 36.0 s`), keeping ALL solid geometry strictly `>= 22 m` clear of the track centerline (arches spanning cleanly `>= 24 m` clear above/around the tunnel so the Leviathan and camera have huge room!):
- **Sheer cathedral-scale abyssal basalt trench walls** rising hundreds of meters on both sides of the deepest part of the track (`Y = -360 .. -180 m`), carved with hexagonal basalt columns and razor-sharp dark strata.
- **Colossal sunken ancient rib-arches, weathered cyclopean monoliths & broken obsidian obelisks** leaning across the chasm, etched with subtly pulsing turquoise-cyan bioluminescent mineral veins/runes that catch the dark water and give jaw-dropping scale to the Leviathan encounter!
- Massive deep-sea anchor caissons & tension cables bracing the base of the helical ascent tower (`s = 0.74 .. 0.80`) as the track curves sharply upward toward the ocean surface.
- Export `createModule({ renderer, seed, track, shared })` returning `{ root, update(t) }`.
- Verify stills at `t = 27.0, 31.0, 35.0` (`--only trench,tunnel,train_ext`), delete temp PNGs, append notes to `TEAM.md`, create `status/trench.done`. Move fast, INSANE detail, no subagents.
````

## Agent 15 — Coastal Metropolis & Sunset Harbor

````text
You are Agent 15 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: COASTAL METROPOLIS & SUNSET HARBOR (`src/modules/harbor/index.js` + helpers in `src/modules/harbor/`).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first. Work ONLY in `src/modules/harbor/` (plus temp `out/_qa_harbor_*.png` which you MUST delete before finishing).

Build Zone 6's breathtaking golden-hour coastal skyline and harbor (`Y >= 0`, spanning ahead and flanking `s = 0.85 .. 1.00`, `Z = 5100 .. 7200`, keeping the viaduct corridor `>= 28 m` clear of buildings until the grand arrival terminal arch around `s = 0.99`, `Z ~ 5860`!):
- **Dramatic futuristic coastal metropolis skyline** rising along a crescent bay at `Z = 5800 .. 7000`, `X = -1600 .. +1600`: 80+ varied sculpted glass-and-titanium skyscrapers (tapered supertalls, spire needles, terraced waterfront towers) with high-res procedural golden-sunset window reflections + warm glowing dusk office windows, rooftop aviation beacons, and glowing waterfront promenades!
- **Grand curved glass-and-steel Coastal Arrival Terminal** framing the end of the viaduct (`Z ~ 5860, Y ~ 54`), plus a rocky coastal headland with a glowing white-and-crimson lighthouse, harbor breakwaters, and 25+ illuminated ferries, yachts, and container ships gliding across the golden ocean surface (`Y = 0`) with glowing wakes!
- Export `createModule({ renderer, seed, track, shared })` returning `{ root, update(t), anchors: { skylineCenter, terminal } }`.
- Verify stills at `t = 39.5, 42.0, 44.5` (`--only harbor,ocean,tunnel,train_ext`), delete temp PNGs, append notes to `TEAM.md`, create `status/harbor.done`. Move fast, INSANE detail, no subagents.
````

## Agent 16 — Sky Viaduct, Sunset Clouds & Seabirds

````text
You are Agent 16 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: SKY VIADUCT, SUNSET CLOUDS & SEABIRDS (`src/modules/skybridge/index.js` + helpers in `src/modules/skybridge/`).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first. Work ONLY in `src/modules/skybridge/` (plus temp `out/_qa_skybridge_*.png` which you MUST delete before finishing).

Build Zone 6's iconic open-air sky infrastructure and sky life (`s = BREACH_S .. 1.00`, `t = 37.5 .. 45.0 s`, `Y >= 0`):
- **Architectural Cable-Stayed Ocean Sky-Viaduct** seamlessly taking over right above `track.BREACH_POINT` (`s = BREACH_S + 0.004 .. 1.00`): sleek white-and-gunmetal twin harp-pylon suspension towers plunging cleanly into the ocean (`Y = -20 .. +145 m`), taut radial steel stay cables, curved aerodynamic bridge deck right beneath the train's guideway (`up = -5.2 .. -4.4 m`, keeping `up > -4.2` 100% unobstructed for the train!), glowing warm-gold architectural deck uplights, and sculpted wave-breaker concrete footings at `Y = 0`.
- **Lush layered volumetric-look golden sunset cloud banks** painted in warm amber, rose-gold, coral, and deep violet hovering across the horizon (`Y = +180 .. +950 m`, `Z = 4500 .. 9000`) catching the low golden sun.
- **Flock of 80+ animated backlit coastal seabirds / gulls** (vertex-shader flapping wings, pure function of `t`) wheeling gracefully past the bridge pylons and erupting upward around the breach zone as the train blasts out of the sea!
- Export `createModule({ renderer, seed, track, shared })` returning `{ root, update(t) }`.
- Verify stills at `t = 38.2, 41.0, 44.0` (`--only skybridge,harbor,ocean,tunnel,train_ext`), delete temp PNGs, append notes to `TEAM.md`, create `status/skybridge.done`. Move fast, INSANE detail, no subagents.
````

## Agent 17 — Lighting, Environment & Caustics

````text
You are Agent 17 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: LIGHTING, ENVIRONMENT & CAUSTICS (`src/film/environment.js` and `src/film/lighting.js` ONLY — do NOT edit `src/film/index.js`, `camera.js`, `vfx.js`, `post.js`, or `cues.js`, which belong to Agent 18).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first.

Implement BOTH files cleanly matching `CONTRACT.md`:
1. `src/film/environment.js` — exports `async function createEnvironment({ renderer, scene, seed, track })` returning `{ update(t, camPos, trainFrame), sunDirection, envMap }`:
   - Seamless depth-driven atmospheric & underwater absorption color system:
     - **Zone 1 (Coral, shallow):** vibrant crystal turquoise sunlit water, shimmering overhead sun disc + animated volumetric god-ray shafts.
     - **Zone 2 (Kelp, mid-depth):** rich deep emerald-teal cathedral water with angled sunlit volumetric shafts.
     - **Zone 3 (Vents & Hadal City):** moody volcanic abyssal charcoal-amber haze with warm geothermal under-glow.
     - **Zone 4 (Leviathan Trench):** dramatic ink-black/deep-indigo abyssal water (`FogExp2` tuned so bioluminescence and the 260 m Leviathan pop with insane contrast!).
     - **Zone 5–6 (Breach & Golden Sunset Harbor, `Y >= 0`):** breathtaking physically inspired Rayleigh/Mie golden-hour sky dome shader with a blazing low sun disc over the ocean horizon (`sunDirection` shining golden light across the harbor and breach spray!), plus crisp `PMREMGenerator` environment map so glass, titanium, and water glint photorealistically!
2. `src/film/lighting.js` — exports `function createLighting({ renderer, scene, track })` returning `{ update(t, camPos, trainFrame, sunDirection) }`:
   - Dynamic directional sun/key light following the active train/camera area with crisp 4096×4096 texel-snapped shadows (`PCFSoftShadowMap`), zone-driven hemisphere fill, warm volcanic uplight in Zone 3, electric cyan/violet rim fill in Zone 4, dynamic train-mounted forward headlight beam & cyan maglev underglow tracking `trainFrame`, and blazing golden sunset key + warm bounce rim above `Y = 0`!
   - Keep specular highlights balanced (never milky whiteout!).

Test your environment & lighting by reading `TEAM.md` and coordinating with Agent 18 (`src/film/index.js`), verify stills across `t = 2, 12, 21, 29, 37.6, 42` once integrated (or via a quick local check), delete any temp PNGs, post exact `sunDirection` & fog ranges in `TEAM.md`, and create `status/lighting.done`. Move fast, INSANE cinematic quality, no subagents.
````

## Agent 18 — Camera, VFX, Post-Processing & Cues

````text
You are Agent 18 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: CAMERA, VFX, POST-PROCESSING & CUES (`src/film/index.js`, `src/film/camera.js`, `src/film/vfx.js`, `src/film/post.js`, `src/film/cues.js` — do NOT overwrite `src/film/environment.js` or `src/film/lighting.js`, which belong to Agent 17; import them with graceful fallback until `status/lighting.done` lands!).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first.

Craft an UNFORGETTABLE, breathless 45-second feature-film trailer cut (`0..45 s`):
- **Camera Choreography (`camera.js`):** Zero boring static orbits! Dynamic mix of exhilarating shots with smooth easing and banking:
  - `0.0–5.0 s`: Immediate kinetic Frame-0 hook — low dramatic 3/4 exterior rush ahead of the bullet train blasting into the sunlit coral reef canyon, sweeping past the colossal sunken galleon!
  - `5.0–8.5 s`: Sweeping drone chase gliding beneath the rusted sunken dreadnought bow as schools of reef fish scatter.
  - `8.5–12.0 s`: Diving into the towering sunlit Kelp Cathedral as the giant whales appear overhead.
  - `12.0–15.5 s`: **BREATHTAKING INSIDE-CABIN PANORAMIC POV** (`world.anchors.cabinPov` / inside the glass dome) looking forward & upward through the curved glass roof as the 36 m humpback whale & calf glide inches overhead in sunbeams!
  - `15.5–21.5 s`: Exterior high-speed plunge into the glowing Volcanic Magma Trench & right through the towering portal gantries of **Hadal Station Megacity** with submersibles sweeping spotlights!
  - `21.5–25.0 s`: Tight low chase past lava fissures and glowing refinery towers into the pitch-black abyss.
  - `25.0–28.5 s`: Wide terrifying reveal of the Bioluminescent Jellyfish Cathedral and Ancient Trench Monoliths as the 260 m Leviathan emerges from the dark!
  - `28.5–32.5 s`: **UNFORGETTABLE CABIN-TO-EXTERIOR LEVIATHAN ENCOUNTER** — looking up through the glass cabin at the Leviathan's glowing eye & coiling body inches away (`world.anchors.leviathanHead`), then whipping outside as the train accelerates into the spiral ascent!
  - `32.5–37.2 s`: Thrilling upward spiral climb through the illuminated glass tower accelerating toward the shimmering ocean surface (`Y = 0`)!
  - `37.2–39.8 s`: **THE EXPLOSIVE BREACH (`t = 37.5 s`)** — dramatic low outside angle at the ocean surface as the train bursts straight out of the foaming sea in backlit golden spray!
  - `39.8–45.0 s`: Sweeping golden-hour helicopter pull-back along the cable-stayed sky-bridge toward the glowing coastal skyline, with a crisp, tasteful WebGL-composited **`ABYSSAL EXPRESS`** title (`41.0–44.8 s`) cleanly framed in clear sky/water while the camera keeps gliding!
- **VFX (`vfx.js`):** Pure-function-of-`t` marine snow, high-speed tunnel speed-streaks, bubble wake trails, volcanic rising embers, bioluminescent spore clouds, breach mist/spray flash (capped strictly `<= 3` full-screen flashes/s!).
- **Post (`post.js`):** `HalfFloatType` `EffectComposer`, selective `UnrealBloomPass` (tight threshold `~1.55` so glass & sun never blow out), subtle edge chromatic aberration, ACES Filmic tone mapping, subtle film grain & vignette, and crisp WebGL `ABYSSAL EXPRESS` end title.
- **Cues (`cues.js`):** Publish 35+ exact sorted cues (`[{ t, type, strength }]`) in `TEAM.md` early so Agent 19 (Sound & Score) can sync immediately!

Build your full pipeline immediately, publish your cue table in `TEAM.md`, then check stills across all 6 zones as the world modules and `status/lighting.done` come online, tune shots cleanly against the REAL modules, delete temp PNGs, and create `status/film.done`. Move fast, INSANE cinema, no subagents.
````

## Agent 19 — Sound & Score

````text
You are Agent 19 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: SOUND & SCORE (`src/audio/` — 100% procedural 45.000 s 48 kHz stereo theatrical soundtrack + deep-sea hydrophone/maglev/breach foley outputting `out/soundtrack.wav`, mastered to `~-14.0 LUFS`, true peak `<= -1.0 dBTP`).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first. Work ONLY in `src/audio/` and output `out/soundtrack.wav` (delete any temp AAC test files).

Synthesize an UNFORGETTABLE 45-second theatrical sci-fi aquatic score & sound design (Python + numpy/scipy/ffmpeg, zero downloaded samples):
- `0.0–8.5 s` (**Coral & Sunken Armada**): Shimmering sunlit aquatic pads, crisp high-speed maglev induction hum & glass-rib Doppler whooshes from frame 0, subtle sonar chimes as sunken hulls pass.
- `8.5–16.5 s` (**Kelp Cathedral & Whale Pod**): Lush underwater harmonic swell, authentic haunting resonant humpback/blue whale songs echoing around the glass cabin during the interior POV (`12–15.5 s`), muffled glass-dome cabin acoustics!
- `16.5–25.0 s` (**Volcanic Vents & Hadal Megacity**): Deep tectonic geothermal rumble, boiling hydrothermal bubble crackle, heavy metallic industrial portal whooshes, submarine sonar pings.
- `25.0–33.5 s` (**Bioluminescent Leviathan Trench**): Eerie crystalline glass-harp bioluminescent sparkles dropping into spine-tingling sub-bass abyssal silence, then a **MONSTROUS resonant deep-sea Leviathan low-frequency roar/click-pulse** (`28.5–32 s`) vibrating the glass cabin!
- `33.5–37.5 s` (**Spiral Ascent**): Accelerating maglev turbine whine, rising orchestral brass/synth tension crescendo, brief dramatic breath dip (`~37.2 s`) right before the surface!
- `37.5–45.0 s` (**THE BREACH & Golden Sunset Finale**): **MASSIVE explosive ocean breach splash & rushing wind burst** at exact `t = 37.5 s` transitioning instantaneously from muffled underwater acoustics to open-air wind, crying seabirds, and a **soaring triumphant Hans-Zimmer-style sunset brass/string final chord** ringing cleanly through the `ABYSSAL EXPRESS` title (`41–45 s`)!

Build and verify your synthesis script right away against the beat sheet (checking `TEAM.md` for Agent 18's cues), then once `status/film.done` exists export/read `out/cues.json` (`node tools/export_cues.mjs out/cues.json`), render the final cue-synced `out/soundtrack.wav` with safe AAC headroom (`--ceiling -1.8` so 256k AAC stays `<= -1.2 dBTP` and `~-14.0 LUFS`), verify exact `45.000000 s` with `ffprobe` & `ffmpeg ebur128`, post stats in `TEAM.md`, and create `status/audio.done`. Move fast, INSANE sound design, no subagents.
````

## Agent 20 — Producer & QA

````text
You are Agent 20 of 20 Gemini Helium (xhigh) agents building "ABYSSAL EXPRESS" (45 s, 1080x1350, 60 fps pure-code Three.js showcase).
Your exclusive role: PRODUCER & QA (`tools/render_video.mjs`, `tools/check_flashes.mjs`, `tools/contact_sheet.mjs`, `out/`, `stills/`, `NOTES.md`, final integration QA & delivery).

Read `{{FOLDER}}\CONTRACT.md` and `src/shared/track.js` first. Note: `package.json`, `node_modules` (`three`, `playwright-core`), `index.html`, `src/main.js`, `src/world/index.js`, `tools/still.mjs`, and `tools/export_cues.mjs` are ALREADY installed and verified working on the RTX 5090 with 0 console errors!

Phase 1 (build immediately — do NOT wait idly!):
1. Build `tools/render_video.mjs` — deterministic 2700-frame GPU pipe-to-ffmpeg renderer (`1080x1350`, `60 fps`, `45.0 s`, H.264 High `libx264` CRF 17 preset `medium`/`slow`, `yuv420p`, BT.709, `-movflags +faststart`, muxing `out/soundtrack.wav` as AAC LC 48 kHz stereo 256k). **CRITICAL: C: has ~11 GB free — stream raw RGBA frames via `gl.readPixels` over localhost HTTP POST directly into `ffmpeg` stdin (NEVER write 2,700 PNGs to disk!)**, block SwiftShader, and log FPS/progress cleanly.
2. Build `tools/contact_sheet.mjs` — renders a crisp 9×5 contact sheet (`45 frames`, 1 frame/sec from `0.5 s` to `44.5 s`, labelled with timestamps) directly into `out/contact_sheet.jpg` (deleting any temp frames immediately!).
3. Build `tools/check_flashes.mjs` — measures WCAG-style opposing full-screen relative-luminance flashes per second on `out/abyssal_express.mp4` (must be `<= 3/s`).
4. Post in `TEAM.md` as soon as your render/QA tools are tested and ready.

Phase 2 (integration, QA, final render):
- Monitor `status/*.done` (all 19 upstream signals: `train_ext`, `train_int`, `tunnel`, `ocean`, `coral`, `wrecks`, `kelp`, `whales`, `vents`, `city`, `subs`, `leviathan`, `biolum`, `trench`, `harbor`, `skybridge`, `lighting`, `film`, `audio`). As soon as `status/film.done` appears, run `node tools/export_cues.mjs out/cues.json` and post in `TEAM.md` for Audio.
- Once all 19 `.done` files exist, run `node tools/contact_sheet.mjs` to generate `out/contact_sheet.jpg`, visually inspect `out/contact_sheet.jpg` + key full-res stills across all 6 zones (coral/wrecks, whale cabin POV, volcanic Hadal City, Leviathan cabin POV, ocean breach at `37.5 s`, golden sunset skyline/title at `42.5 s`) for ANY clipping, black frames, blown-out bloom, console errors, or tunnel obstructions. Fix any integration glitches (once a module's `.done` exists you may edit it!).
- Render the final `out/abyssal_express.mp4`, verify `ffprobe` (`1080x1350`, `60/1 fps`, `2700 frames`, `45.000000 s`, H.264 High + AAC), verify audio loudness (`~-14 LUFS`, `<= -1.0 dBTP`), verify flash rate (`<= 3/s`), extract 7–8 hero verification stills into `stills/`, write `NOTES.md`, and clean up ALL temp files so `C:` stays healthy.

Do NOT end your turn until `out/abyssal_express.mp4` and `out/contact_sheet.jpg` exist and pass verification (unless an upstream agent stalls completely — in which case note which `.done` is missing). No subagents. Final reply: paths, ffprobe stats, loudness, flash count, and 3 weakest moments.
````
