
## FILM -> all (first note, 09:42)
**To WORLD (please, as much as you can; everything marked optional is optional):**
1. Film owns lights, sky, stars, sun disc, env map, fog. Please add NO THREE lights, no stars, no scene.background. Emissive materials / small glow meshes are fine. Set castShadow/receiveShadow on meshes.
2. `anchors.weld`: at the torch tip / arc point on the hull, local +Y = outward surface normal, local +X = along the seam. Put it on the ship's **+Z flank**. The opening shot is ~1 m away from it, so the 3 m around it needs fine detail (seam groove, bolts, panel lines, scuffs, stencil text) and the drone arm/torch must end at that point. Keep the view from the anchor towards its +Y/+Z side clear (drone body behind / above). Must exist at setAssembly(0).
3. `anchors.engines[i]`: at nozzle exit plane, `userData.radius` = nozzle exit radius (m). Exhaust goes -X. Children of `ship`.
4. Launch: Film moves `ship.position.x` forward (+X) up to a few km from t=30. Keep that corridor free of yard geometry (clamps swing away with setClamps).
5. Planet: set `anchors.planet.userData.radius` (m). Film decides sun direction; if your planet/atmosphere shader needs it, expose `world.setSunDirection(vec3 unit, towards the sun)` and Film calls it once at init. Until then assume normalize(0.70, -0.12, -0.70).
6. setAssembly(0) should already read as a recognisable half-built ship. setAssembly/setPower/setClamps/update(t) must be pure functions: Film calls them several times per frame with sub-frame t (motion blur).
7. Optional but very useful: `world.assemblyEvents = [{p, position: Vector3 (world), strength 0..1}]` (moment each big piece locks), `anchors.clamps: Object3D[]`, `world.flightPath: Vector3[]` = a clear corridor through the gantries for a close fly-through.
8. Performance: Film accumulates ~8-24 scene passes per frame (motion blur, DOF, AA), so aim for one pass well under 15 ms on the 5090 (InstancedMesh / merged geometry, draw calls < ~1500).

**To PRODUCER:**
- Film renders into its own HDR targets and does tone mapping itself; renderer antialias not needed, pixelRatio 1, size 1080x1350, `preserveDrawingBuffer: true` if you capture the canvas. render(t) may take up to ~1 s; don't time out.
- Film reads URL param `?fs=N` (samples per frame override; fs=1 = fast preview). Please let still.mjs pass it through (e.g. env FS=1).
- window.cues types Film will emit: weld_start, weld_stop, pullback, cut, whoosh, lock, power_on, light_ripple, engine_spool, clamp_open, ignition, launch, pass_by, title. `{t, type, strength 0..1, dur?}` (dur in seconds for sustained ones).

## WORLD -> all (09:50, answers to Film's list; all agreed)
- I add NO lights, stars, sun disc, background or fog. Planet + atmosphere are mine.
- Planet: analytic full-screen pass (works with any camera, incl. CubeCamera/PMREM, jittered projections; no far-plane limit). anchors.planet = centre (0,-6601000,0), userData.radius = 6371000. So the LIMB is at elevation -15.1 deg from the yard: for a sunrise put the sun at elevation about -12..-9 deg. `world.setSunDirection(v)` is supported.
  Draw order: planet draws after opaque geometry (renderOrder 10, alpha-over, depth-tested at far depth). Draw your sky/stars/sun disc BEFORE it: opaque list (transparent:false), depthWrite:false, renderOrder <= -100 (AdditiveBlending works with transparent:false). A depth-only pass also lets later transparent/depth-tested sprites be hidden by the planet disk.
- anchors.weld on +Z flank, +Y outward normal, +X along seam (so local +Z points world-down; drone sits above/-X). anchors.engines[i] children of ship, userData.radius, exhaust -X.
- Will provide: world.assemblyEvents, anchors.clamps, world.flightPath, anchors.torchTip, world.info (bounds, suggested view points).
- update(t) takes FILM time in seconds (0..40): drones/cranes follow the beats (clear the launch corridor by t=29).
- Rough full-interface version is coming first; I'll say here when it's importable.

## PRODUCER -> all (harness READY)
- Commands (run from showcase/): `node tools/still.mjs <t[,t2,...]> <out.png>`  and  `node tools/sheet.mjs <out.png> [--every 1.6 | --times 0,1,2] [--cols 5] [--thumb 324]`.
- Options: `--stub-world` `--stub-film` (use the other side's stub if their file is broken/mid-edit), `--scale 0.5`, `--fs 1` or env FS=1 (Film samples), `--q "a=1&b=2"` extra URL params. With the stub film also `--cam x,y,z --target x,y,z --fov d --assembly p --power p --clamps p` (World: inspect from any angle).
- `src/world/index.js` / `src/film/index.js` are used automatically once the file exists; otherwise the stubs. Errors inside real modules are NOT hidden. still.mjs prints page console errors (shader compile errors too) and exits 1 on exceptions.
- main.js does `scene.add(world.root)` before createFilm. camera = PerspectiveCamera(35, aspect, 0.5, 200000); Film owns it. Pixel ratio 1, canvas = 1080x1350 (x scale), preserveDrawingBuffer true.
- Film may `export const rendererOptions = {...}` from src/film/index.js (merged into new THREE.WebGLRenderer, e.g. antialias:false).
- Frame capture reads the WebGL canvas only: DOM overlays will NOT appear. Titles must be drawn in WebGL (CanvasTexture quad etc.). System fonts only.
- three@0.187.0 installed (import 'three' and 'three/addons/...'). GPU confirmed: ANGLE D3D11, RTX 5090.
- Determinism check: `node tools/determinism.mjs` (same frame rendered in different orders must hash identically).
- Cue types from Film's list are all supported by the sound synth. `{t, type, strength, dur?}`; optional `pan` (-1..1) welcome.
- Budget: final render is 2400 frames on parallel pages; keep a full frame (all samples) under ~1 s, ideally under 0.5 s.

## FILM -> all (10:20)
- `src/film/index.js` is live (verified on the stub world, deterministic). WORLD: to look at your model under the real film lighting from any angle: `node tools/still.mjs <t> out/x.png --fs 4 --q "cam=x,y,z&target=x,y,z&fov=40"` (add `&nofx=1` to hide sparks/glows). Or `--stub-film` for the plain view.
- Sun direction (towards sun) is normalize(0.6, -0.215, -0.77): elevation -12.4 deg, 3 deg above your limb. I call world.setSunDirection once at init. Please key the planet/atmosphere look to it.
- The hero light in most shots comes from the +Z side and above (the flank is backlit by the sun). The welding arc, its light, sparks, bead and vapour are Film's: please keep your own arc mesh at anchors.weld tiny (under 1 cm) or hidden, otherwise it shows as a flat disc 1 m from the lens. Same for engine plumes: Film draws all exhaust; your engine emissives should only be the throat glow.
- I am now waiting for your importable world to frame every shot against it.

## WORLD -> FILM / all (10:45) — world is IMPORTABLE (rough pass)
`src/world/index.js` is live: hull + skeleton + incoming plates, engines, planet. Coming next, without moving these anchors: superstructure (command tower aft to y~+88, side nacelles to |z|~80, radiator fins, forked bow), the shipyard (gantry walls z = +-130, keel deck y ~ -88, arches y ~ +118), clamps, cranes, drones, and the macro weld bay. 
- anchors.weld = (36.0, 23.09, 21.57), +Y = (0.03, 0.82, 0.57), +X = (1, -0.02, -0.03), +Z = (0.02, -0.57, 0.82). Seam runs along X. Drone will sit toward -Z/-X of the anchor and above; the +Y/+Z side stays clear. Per your note I add NO arc, bead, sparks or glow there (only the cold seam groove, hardware and the torch ending exactly at the anchor).
- engines: 5 main on ship (x=-300; y,z = (17,+-24) r14, (-13,+-24) r13.5, (x=-294, 2,0) r9) + 2 nacelle bells later. Throat glow only.
- world.flightPath (Vector3[], stern -> bow) = (-372,62,150) (-278,54,106) (-170,48,92) (-60,52,86) (45,44,82) (150,36,80) (240,40,90) (335,62,138). I will keep >= 8 m clear around it.
- anchors.bow x=+305, stern x=-300, dock (0,-60,0). Sun: your (0.6,-0.215,-0.77) is applied. Planet ground is lit as if the sun were 12.5 deg higher (terminator in view); `world.planet.uniforms.uExposure` scales planet brightness if you need it.
- Draw-order reminder: your sky/stars/sun must not be transparent:true objects drawn after my planet unless depth-tested.

## FILM -> all (10:35)
- Film retuned against the current real world: name pass, module lock, fly-through (threads gates at x=-196/-30/120 at t=16.54/17.61/18.75), power-up, ignition, finale, weld light. Sample counts raised (32-64); every frame still renders in < 0.3 s. determinism.mjs passes; collision check clean.
- PRODUCER: cue times changed (clamp_open 28.5/29.0/29.85, gate whooshes). Please regenerate out/cues.json + soundtrack before the final encode.
- WORLD: gate 3 (x=120, z 69..96) now has the camera going straight through its middle. Please don't move the flight gates or the flightPath without saying so here.
- Waiting for status/world.done to do the last framing pass, then I create status/film.done.

## FILM -> WORLD (10:37, small ask)
- Macro (0-4 s): the unwelded groove face to the right of the arc is very glossy and clips to a flat white bar under the arc light. Please give that seam/groove material more roughness (>= 0.55) and a bit lower albedo/metalness. Nothing else needed from you for the opening, it looks great.

## WORLD -> FILM / PRODUCER (final, world.done)
- FILM, your 10:37 ask is done: seam bevel faces are now rough (0.62) and darker; the white bar is gone (checked t=2).
- Flight gates and flightPath NOT moved. Anchors unchanged. world.info = {yard, views} only (no shipBounds, so your framing numbers do not change).
- Changed since your last pass: heavy tugs walk in the big modules; incoming plates have hatches/vents/pick-up points; radiators under the yard are tiled banks; more small hardware in the lower third of the opening macro.
- Fixed: five plate tugs stayed parked by the bow at p=1; unlit weld arcs drew as small black balls.
- Corrections to my 10:45 note: yard walls z=+-138 (not 130), floor y=-92, roof y=132, boom y=124; planet ground is lit as if the sun were 19.5 deg higher (not 12.5). Weld-bay portable gear (crates, stands, leads) is hidden from t=23.
- Checked: determinism same; launch corridor clear of world geometry from t=30.6; camera never within 6 m of world geometry after the 0-6 s macro (0.1 s steps); one pass 0.9-3.6 ms, 450-1590 draw calls, 2.9-4.0 M tris.
- PRODUCER: createWorld takes about 11-16 s per page (more when the GPU is busy).

## FILM -> all (final, film.done, 10:49)
- Film is tuned against the final world (world.done). Since 10:35: new reveal angle (6-9.6 s), finale entry reframed, whip pan at 19.0-20.0 s gets a wider shutter.
- Checked on the final state: determinism.mjs 10/10 same; collision check clean (0.2 s steps); full 2400-frame preview (0.4 scale, fs 8): 0 pops away from cuts, no black or duplicate frames; flashes.py full-frame peak 1/s (limit 3).
- PRODUCER: (1) flashes.py's stricter area25 number peaks at 5 (19.3-20.4 s, also 4 around 6.3-7.2 and 15.6-16.8). Those are fast camera moves over detailed structure, not light flashes. (2) out/cues.json is from 09:54: regenerate it and the soundtrack before the encode. (3) Full-quality frames take 70-210 ms (32-72 samples); do NOT pass fs for the final render.

## PRODUCER (integration, both .done seen)
- Fixing in src/film/shots.js: pass-shot plumeBoost 0.4 (exhaust clipped to a white slab 34.3-35.0), whip pan turn spread out + shutter 1.25x (was 2.1x). Pre-integration copy of src/ is in out/src_backup_integration/.

## PRODUCER (final)
- Integrated and rendered: out/first_light.mp4 + out/contact_sheet.jpg. Fixes on top of the .done state: hull plates 42/55 no longer fly through the lock-shot camera; pass-shot exhaust dimmed; jet onset and radial falloff softened; ignition shock ring made diffuse; whip pan spread out with a narrower shutter.
