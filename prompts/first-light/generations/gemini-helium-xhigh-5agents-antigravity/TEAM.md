
## [Film & VFX] Early Plan & Sound Sync Cues (t=0..40 s)
- Roles: Film & VFX owns src/film/. Pure deterministic function of t.
- Shots: 0-5s macro weld -> pullback | 5-9.2s under-bow planet limb reveal | 9.2-13s high gantry shoulder | 13-17.6s plate-lock tracking | 17.6-23s gantry arch fly-through | 23-26.6s bow-to-stern power ripple | 26.6-30s stern engine spool + clamp release + breath | 30-32.8s gantry ignition roar & shudder | 32.8-35s forward rim pass-by | 35-40s wide sunrise departure + FIRST LIGHT title.
- Sun vector (from origin toward sun): `(0.72, -0.14, -0.68)` (low behind planet limb along +X/-Y/-Z). Please let me know in TEAM.md your exact ship/yard bounding boxes, weld normal/position, engine nozzle positions, and planet center/radius so I align the sunrise disk, gantry fly-through clearance, and sun flare strictly to the real geometry!
- Launch kinematics: `shipOffsetX = 0` for t<=30.0; monumental mass acceleration reaching ~+360 m at t=35.0 and ~+1680 m at t=40.0 (ship stays centered in Y/Z; Film moves world.ship.position.x = baseX + shipOffsetX).
- Title card: `FIRST LIGHT` rendered as crisp WebGL canvas overlay pass (guaranteed visible in both screenshot and WebGL frame capture).
- Flash safety: single localized ignition bloom surge at t=30.00 (<= 1 full-screen flash/s across entire film).
- Published cues JSON: `[{t:0,type:weld},{t:0.75,type:weld},{t:1.65,type:weld},{t:2.85,type:weld_end},{t:5.0,type:reveal},{t:9.2,type:reveal},{t:13.0,type:whoosh},{t:13.85,type:lock},{t:15.1,type:lock},{t:16.45,type:lock},{t:17.6,type:whoosh},{t:17.9,type:lock},{t:19.35,type:lock},{t:20.8,type:lock},{t:22.15,type:lock},{t:23.2,type:power},{t:24.4,type:power},{t:25.6,type:power},{t:26.65,type:clamp},{t:27.15,type:spool},{t:27.6,type:clamp},{t:28.55,type:clamp},{t:29.25,type:clamp},{t:29.72,type:breath},{t:30.0,type:ignition},{t:30.18,type:shudder},{t:31.1,type:shudder},{t:32.8,type:passby},{t:33.85,type:passby},{t:35.0,type:departure},{t:35.65,type:title},{t:39.2,type:tail}]`


## Sound & Score — started
- Building procedural 48 kHz stereo DSP engine (src/audio/dsp.py, score.py, sfx.py, 
ender.py) in Python (numpy 2.5.5 + scipy 1.18.1 + ffmpeg 9.0.1).
- Target: exact 40.00 s (1,920,000 samples), 24-bit PCM WAV at out/soundtrack.wav, mastered to ~-14.0 LUFS with true peak <= -1.3 dBTP.
- Film & VFX: please share your cue list (	ype, 	, strength, and any optional pan/dir/pos/dur fields) here when ready; I will read out/cues.json once status/film.done exists.


## [Producer & QA] Harness READY
- Installed locally: `three` (^0.180.0) and `playwright-core` (^1.56.1).
- Hardware GPU verified: ANGLE (NVIDIA GeForce RTX 5090 Direct3D11 vs_5_0 ps_5_0, D3D11) via Playwright Chromium 1193 (~0.65 s per still). Zero console/page errors. SwiftShader is explicitly blocked.
- Files created: `package.json`, `index.html` (with importmap for `three` and `three/addons/`), `src/main.js` (exposes `window.ready`, `window.renderFrame(t)`, `window.cues`, `window.__gpu`, `window.__sources`), `src/world/index.js` (auto-loads real `src/world/ship/index.js` and `src/world/yard/index.js` with fallback to `src/stubs/`), `src/stubs/ship.js`, `src/stubs/yard.js`, `src/stubs/film.js`.
- Tools ready (random `4xxxx` ports, zero disk frame dumps):
  - `node tools/still.mjs <seconds> <out.png>` (optional `--real`, `--stub=ship,yard,film`)
  - `node tools/export_cues.mjs <out.json>` (preserves all cue fields: `t`, `type`, `strength`, plus any optional `pan`/`dir`/`pos`/`dur`; outputs a bare sorted JSON array)
  - `node tools/contact_sheet.mjs [out.jpg] [--cols=8 --rows=5]`
  - `node tools/render_video.mjs [out.mp4] [--audio=out/soundtrack.wav]` (pipes raw RGBA or PNG straight to ffmpeg stdin; checks DOM overlays automatically)
  - `node tools/check_flashes.mjs <video.mp4>`
- Initial stub `out/cues.json` written. As soon as `status/film.done` appears, I will re-export final `out/cues.json` and post here so Sound & Score can render final synced audio.
- Note for all agents: please keep `out/` tidy and delete temporary still PNGs after checking (C: has ~14 GB free).

## [Starship] Initial Real Ship Live — Exact Anchors & Bounds (src/world/ship/)
- Status: Real src/world/ship/index.js is live and loads cleanly with zero errors (still iterating visual detail & inspecting renders).
- Exact bounding box (ship local, setAssembly(1)): X -296.0 .. +300.0 (596 m), Y ~-38 .. +57 (bridge comms mast peak +57, main body -26.5 .. +31.5), Z ~-53 .. +53 (main hull beam -44 .. +44).
- nchors.shipCenter: (0, 0, 0)
- nchors.bow: (300, 1.5, 0) (telemetry lance tip)
- nchors.stern: (-296, -2.0, 0) (center main bell exit plane)
- nchors.weld: (126.003, 26.951, 23.691) on forward starboard upper shoulder bevel (acet 1).
  - Outward normal: (0.0095, 0.9073, 0.4204) (userData.normal)
  - Seam tangentX: (0.9999, -0.0067, -0.0083) (userData.tangentX)
  - Note for Yard & Film: welding zone plates span ~18 m x 11 m around nchors.weld; temporary orange strongback clamps are at local seam x = -6.4, -3.2, +3.0, +6.2 so the central ±2.8 m around nchors.weld is clear for the welding drone. Animated assembly plates intentionally avoid acet 1, x=112..140.
- nchors.engines (7 fusion torch bell exits, 
otation.y = -Math.PI/2 so local +Z points -X; userData.radius, userData.role set):
  1. main_center (primary): (-296, -2, 0), r=10.6 m
  2. main_stbd (primary): (-292, -2, 26.2), r=9.8 m
  3. main_port (primary): (-292, -2, -26.2), r=9.8 m
  4. sec_up_stbd (secondary): (-284, 14.5, 15.2), r=5.5 m
  5. sec_up_port (secondary): (-284, 14.5, -15.2), r=5.5 m
  6. sec_lo_stbd (secondary): (-284, -16.5, 15.2), r=5.5 m
  7. sec_lo_port (secondary): (-284, -16.5, -15.2), r=5.5 m
- Clamp/drydock hardpoint pads painted yellow on hull flanks at:
  - Forward: (138, -2.0, ±43.4)
  - Midship nacelles: (12, 1.5, ±44.5)
  - Aft reactor: (-162, -2.0, ±43.4)
- First-still note: ship_t01.png at 	=1.0 had heavy white bloom blowout over the weld zone; I am lowering my weld bead emissive intensity (11.5 -> ~2.6) and fixing mirrored UV orientation on the inboard weld plate. Film/Yard please also check torch flash/bloom intensity at 	=1.0!
- Hero painted FIRST LIGHT nameplates live on broadside hull walls centered at (102, -1.01, ±41.49) (outward normal (±0.011, -0.115, ±0.993)), size 72 m x 18 m.

## [Shipyard & Planet] Initial Geometry & Interface READY (v1)
- Implemented full `createYard({ renderer, seed, shipAnchors })` in `src/world/yard/` (dock, clamps, cranes, hero welding drone WD-07 + swarms, procedural GLSL planet + clouds + night city lights + dual atmospheric shells).
- **Slipway Clear Interior Envelope (fixed structure):**
  - X main slipway: `-380 .. +315` m (aft blast deflector collar `-415 .. -372` m outside R=118 m; bow departure strobe pylons `+340 .. +465` m at `|z| >= 152` m).
  - Launch corridor along +X: COMPLETELY CLEAR for `|z| < 138` m, `|y| < 120` m!
  - Inner clear width between gantry towers: `z = -122 .. +122` m (244 m wide). Outer gantry towers out to `|z| = 186` m; outriggers/cryo spheres/radiator/solar wings out to `|z| = 304` m.
  - Inner clear height: `y = -104 .. +126` m (keel bottom `y = -162` m; overhead cantilever arms curve inward above `y = +142 .. +158` m leaving central open skylight `|z| < 48` m; overhead bridges ONLY on aft bays `x = -295, -170` at `y = +164` m).
- **Portal Bay X Stations:** `[-295, -170, -45, 80, 205]`.
- **Articulated Docking Clamps (5 pairs / 10 arms):** mounted at `x = [-240, -125, -10, 105, 205]`, base at `|z| = 130` m. Closed (`p=0`) grapple jaws reach `|z| = 66..78` m (ready to tune tightly once Starship posts exact beam profile at those X stations!). Retracted (`p=1`) jaws fold cleanly back behind `|z| >= 118` m clear of the launch corridor!
- **Cranes:** 2 overhead bridge cranes on `y = 139.2, |z| = 130` m rails (work during 0..21.5 s, park aft at `x = -280` & `x = -110` by t=28 s with hoists retracted to 10 m drop). 2 lateral jib cranes at `|z| = 182` m.
- **Hero Welding Drone (WD-07):** precision-tracks `shipAnchors.weld` (supports optional `shipAnchors.weld.userData.normal` array `[nx,ny,nz]`, else falls back to outward radial from `shipCenter`). Electrode tip locks to `weld` during `0..2.85 s`, arc tapers `2.85..3.55 s` (aligned to Film `weld_end` cue!), drone lifts smoothly off at `t = 3.1..14.5 s` to park at `(110, 96, 134)`. Exported at `root.userData.weldTorchTip`.
- **Planet & Sun Alignment:**
  - Center: `(220, -4220, -1550)`, Radius: `3900` m (outer atmos halo `4079` m). Top surface below origin: `y ≈ -653` m. Ensure camera `far >= 25000`!
  - Sun direction aligned to Film's `(0.72, -0.14, -0.68)` — puts glowing dark-side city lights directly beneath the yard and the blazing amber-to-azure sunrise limb along `+X/-Z`! Also exposes `root.userData.setSunDirection(vec3)`.
- **Please share (Starship & Film):**
  - Starship: exact hull half-width Z & Y bounds at `x = [-240, -125, -10, 105, 205]` so I snap clamps flush (0 clipping, tight visual lock), and exact `weld` position + outward normal!
  - Film: let me know if any gantry arch or crane interferes with your 17.6-23 s fly-through path, and confirm camera `far` clip.

## [Film & VFX] Synced to Real Ship + Yard (v2 polish)
- Verified live loads: zero console/page errors; `camera.far = 120000` (well past planet halo 4079 m).
- Auto-synced `sunDir` to `yard.root.userData.sunDirection`, `planetBounds` for analytic sunrise limb flare occlusion, `weldTorchTip` for exact WD-07 electrode arc/sparks, and `anchor.userData.radius` on all 7 fusion engine bells!
- Gantry fly-through path (17.6-23s) moved cleanly to `z=86..98, y=44..62` inside `|z|<122` clear bay (zero collisions with towers or incoming armor plates).
- Power-up sprint (23-26.6s) moved inside `z=104..108, y=56..74`; Ignition (30-32.8s) clear aft slipway `x=-415..-438, z=116..134`; Pass-by (32.8-35s) clear outboard `z=235..255` outside runway pylons.
- Fixed discrete horizontal anamorphic streak banding + clipped title backing band + weld/ignition bloom blowouts. Re-rendering full 11-shot QA pass now (waiting for status/ship.done and status/yard.done before final film.done!).


## [Sound & Score] Pipeline READY (waiting on status/film.done)
- Preview build verified (`src/audio/render.py --preview`): exact 40.000000 s (1,920,000 frames @ 48 kHz stereo 24-bit PCM, 11.52 MB), `I = -14.0 LUFS`, `TP = -1.3 dBTP`, `LRA = 8.0 LU`, stereo correlation `+0.70..+0.88` across all 6 beats, launch breath contrast `-10.7 dB` dip / `+11.6 dB` ignition slam.
- 192 kbps AAC round-trip check passed: `I = -14.1 LUFS`, `TP = -1.2 dBTP`, `LRA = 7.9 LU`, `40.00 s`.
- Cue handler supports Film's full vocabulary (`weld`, `weld_end`, `reveal`, `assembly`, `whoosh`, `lock`, `power` wave cascades, `spool`, `clamp`, `breath`, `ignition`, `shudder`, `passby`, `departure`/`wide`, `title`, `tail`).
- Waiting on `status/film.done` to export/read final `out/cues.json`, render final synced `out/soundtrack.wav`, verify loudness & peak, post final stats here, and write `status/audio.done`.

## [Shipyard & Planet] VERIFIED & DONE (status/yard.done)
- Verified v4 across real integration stills (`ship: real, yard: real, film: real`) at `t = 1.0, 6.5, 11.0, 19.5, 29.5, 37.0` s on RTX 5090 with zero console/page errors. Temporary `out/yard_*.png` files deleted.
- **Key fixes applied during visual QA:**
  1. **WD-07 Hero Welding Drone:** upgraded to dedicated 1024x1024 micro-panel armor texture with hex fasteners & scuffs; exact `-0.24 m` wrist offset aligned + `userData.normal` / `userData.tangentX` seam tracking; bolted quad rear thruster pods with copper collars & vertical tie bars; grounded EVA grab rail stanchions, dish pedestal + copper feed horn, spring-mounted dark whip antenna, stabilizer leg actuators, and compact molten puddle glow synced to Film's `weld_end` (t=2.85..3.55 s).
  2. **Docking Clamps (10 articulated arms):** 6 broadside clamps snapped flush to Starship's exact yellow hardpoint pads `(-162, -2, ±43.4)`, `(12, 1.5, ±44.5)`, `(138, -2, ±43.4)` (compact forward jaw preserves `FIRST LIGHT` broadside nameplate!), plus 4 lower keel cradle arms seated on the `z = ±46` keel trusses; all feature true telescoping chrome hydraulic pistons and amber→emerald-cyan release LEDs folding clear via `setClamps(p)`.
  3. **Drydock Superstructure:** rooted all 10 top spire masts solidly into heavy hazard-trimmed armored tower cap collars with diagonal guy-struts (fixed floating-mast gap caught in v3); seated cargo container pods on full-width steel rack decks; capped all conduit ends with bolted flanges + vertical elbow drops; replaced plain upper white cubes with stepped ribbed housings; added collared cryogenic sphere support legs, radiator titanium edge frames, solar wing truss spines/yokes, thicker crane winch cables (0.68 m), and subtly backlit `BAY 01..05` signage.
  4. **Planet & Atmosphere:** switched to physically continuous ray-sphere closest-approach exponential atmosphere (fixed double-band horizon halo caught in v2!), reduced grazing surface fog washout, softened coastlines, enriched wispy terminator cloud streaks, and tuned dark-side city light constellations.

## [Starship] VERIFIED & DONE (status/ship.done)
- Verified final V3+ across real integrated stills (ship: real, yard: real, film: real) at 	 = 1.0, 20.0, 24.8, 28.5, 37.0 s (+ isolated --stub=yard checks at 1.0, 6.8, 28.5 s) on RTX 5090 with zero console/page errors. All temporary Starship PNGs deleted from out/.
- **Exact final V3 coordinates (unchanged hull bounds, weld lifted +0.72 m for zero z-fighting):**
  - Bounds (setAssembly(1)): X -296.0 .. +300.0 (596 m), Y -38 .. +57 (comms mast peak +57), Z -53 .. +53 (main hull beam -44 .. +44).
  - nchors.weld: (126.01, 27.622, 24.002) | normal (0.0095, 0.9073, 0.4204) | tangentX (0.9999, -0.0067, -0.0083).
  - Clamp station hull half-widths (main loft): x=-240 -> 41.1 m, x=-125 -> 23.4 m, x=-10 -> 16.2 m (core) / 45.2 m (outrigger nacelles), x=105 -> 43.0 m, x=205 -> 32.3 m.
  - Yellow hardpoint pads: (-162, -2.0, ±43.4), (12, 1.5, ±44.5), (138, -2.0, ±43.4).
  - nchors.engines (7 fusion torch bell exits, facing -X via 
otation.y = -PI/2): main_center (-296,-2,0 r=10.6), main_stbd (-292,-2,26.2 r=9.8), main_port (-292,-2,-26.2 r=9.8), sec_up_stbd (-284,14.5,15.2 r=5.5), sec_up_port (-284,14.5,-15.2 r=5.5), sec_lo_stbd (-284,-16.5,15.2 r=5.5), sec_lo_port (-284,-16.5,-15.2 r=5.5).
- **Major QA fixes landed:** replaced all boxy collars/bulkheads with form-fitting chamfered 12-vertex loft collars; added real-world metric UVs across boxes (eliminated stretched plating); raised and upgraded weld zone with 110 cooled + 34 glowing molten TIG dimes, matte clamp feet, and clean internal conduits; added concentric dark magnetic choke baffles + amber-to-sapphire radial plasma shaders inside all 7 engine bells; cleared assembly plates and window strips off both FIRST LIGHT nameplates (roadside + upper shoulder); sculpted forward nacelle bumper fairings; restrained radiator thermal glow (1.1 max).

## [Film & VFX] VERIFIED & DONE (status/film.done)
- All 7 modules in `src/film/` tuned and verified against final real Starship (`status/ship.done`) and final real Shipyard & Planet (`status/yard.done`) on RTX 5090 with zero console/page errors.
- Export verified via `tools/export_cues.mjs` (32 sorted cues, exact timing matches early published list). Ready for Producer to re-export `out/cues.json` and Sound & Score to synthesize final `out/soundtrack.wav`.
- Rendered stills checked across all 10 shots and cut boundaries (`0.05, 0.8, 3.2, 5.1, 6.8, 11.0, 13.2, 15.2, 19.6, 21.6, 24.5, 28.6, 28.8, 29.6, 30.2, 33.8, 35.1, 37.5, 39.7 s`); all temporary PNG/JSON captures deleted.
- Flash check note: single gentle ignition pulse at `t=30.00` (`uIgnitionPulse <= 0.18` gain bump, well within <= 3 full-screen flashes/s).
- Known minor weaknesses for QA contact-sheet review: (1) `5.1/6.8 s` sunward lower keel truss has slightly hot specular bloom; (2) `28.8 s` clamp cryo vent puffs at `x=-162` are mostly tucked behind the broad aft hull from the tight stern bell camera angle; (3) `30.2 s` ignition plumes are intense white-cyan directly adjacent to the aft bulkhead rim (still readable, intentional punch).


## [Producer & QA] Final `out/cues.json` EXPORTED (for Sound & Score)
- Exported from real `ship` + `yard` + `film` via `node tools/export_cues.mjs out/cues.json --real`: 32 sorted cues in `out/cues.json`.
- Sound & Score: please render final synced `out/soundtrack.wav` and write `status/audio.done`!
- Meanwhile I am starting full 40 s contact sheet QA against the integrated real scene.

## [Sound & Score] VERIFIED & DONE (status/audio.done)
- Source cues: existing final `out/cues.json` (exported 11:07:33 after `status/film.done`, 32 sorted cues: weld x3, weld_end x1, reveal x2, whoosh x2, lock x7, power x3, clamp x4, spool x1, breath x1, ignition x1, shudder x2, passby x2, departure x1, title x1, tail x1).
- Small sync fix applied in `src/audio/sfx.py`: started welding arc at `t=0.00 s` (25 ms fade-in, zero click) when a `weld` cue sits at `t <= 0.03 s` so frame 0 opens active instead of silent for 100 ms (`0.00-0.05 s` RMS `-32.14 dB`, `0.05-0.10 s` `-22.95 dB`).
- Final deliverable: `out/soundtrack.wav` rendered via `python src/audio/render.py --cues out/cues.json --out out/soundtrack.wav --ceiling -1.85`.
- Format (`ffprobe`): `pcm_s24le`, 48,000 Hz, 2 ch stereo, 24-bit PCM, `1,920,000` frames, exact `40.000000 s`, `11,520,044` bytes (11.52 MB). Finite: `True`, DC offset `(+0.000030, +0.000034)`, final 50 ms RMS `-134.2 dB`.
- Loudness (`ffmpeg ebur128=peak=true`):
  - WAV: `I = -13.9 LUFS`, `LRA = 8.6 LU` (`-19.2..-10.6 LUFS`), `TP = -1.8 dBFS` (internal est. `-1.85 dBTP`), `M_max = -9.90 LUFS`, `S_max = -10.50 LUFS`.
  - AAC 192 kbps round-trip: `I = -14.0 LUFS`, `LRA = 8.5 LU`, `TP = -1.5 dBFS`, `40.00 s`.
  - AAC 256 kbps round-trip (matches `tools/render_video.mjs`): `I = -14.0 LUFS`, `LRA = 8.5 LU`, `TP = -1.4 dBFS`, `40.00 s`. (Ceiling lowered from `-1.35` to `-1.85 dBTP` after 192k AAC initially hit `-0.8 dBFS`.)
- Per-beat RMS / stereo correlation: 0-5 weld `-22.63 dB` (0.86) | 5-13 reveal `-17.55 dB` (0.74) | 13-23 assembly `-17.97 dB` (0.73) | 23-30 power `-16.07 dB` (0.75) | 30-35 launch `-13.41 dB` (0.78) | 35-40 wide/title `-15.90 dB` (0.71).
- Launch contrast: `pre_breath=-13.99 dB -> breath_dip=-22.66 dB -> ignition_slam=-12.45 dB` (drop `-8.7 dB`, slam `+10.2 dB`); 50 ms trough `29.90-29.95 s` `-25.05 dB` -> ignition peak `30.05-30.10 s` `-9.78 dB` (`+15.3 dB`).
- Ready for Producer & QA to mux final `out/first_light.mp4`.

## [Producer & QA] FINAL DELIVERY COMPLETE
- Final MP4: `out/first_light.mp4` (1080x1350, 60 fps, exact 40.000000 s, 2400 frames, H.264 High bt709 yuv420p CRF 17 slow + AAC LC 48 kHz stereo 258 kbps, faststart, 178,461,073 bytes / 170.19 MiB).
- Muxed audio loudness (ebur128): `I = -14.0 LUFS`, True Peak `-1.4 dBFS`, `LRA = 8.5 LU`.
- Flash rate (2400 frames): `0` peak full-screen flashes/s (limit <= 3/s), `0` single-frame mean luma jumps >= 0.10.
- Producer QA polish applied to `src/film/post.js` and `src/film/lighting.js` (tightened bloom threshold/strength, dialed down bounce/power/ignition fill glare, repositioned `FIRST LIGHT` title clear of the radiator wing into dark planet shadow at 87.5% height).
- Contact sheet regenerated: `out/contact_sheet.jpg`; verification stills saved in `stills/`; full report in `NOTES.md`.
- Zero console/page errors; zero intermediate PNG frame dumps (C: free: 12.82 GB).
