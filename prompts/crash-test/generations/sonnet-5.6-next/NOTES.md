# Crash Test: notes

*34 s · 1080×1350 · 60 fps · built, simulated, rendered and scored entirely in code: Blender 5.2.1 (Cycles on an RTX 5090, Bullet rigid bodies) driven by Python scripts, a numpy soundtrack, and Pillow and ffmpeg for compositing and encoding.*

These notes are compiled from the agent's own written reports, with local paths removed. The code is in [`source/scripts/`](source/scripts/).

## What was built

- **Scene (`build.py`, `env.py`, `mats.py`, `lib.py`):** an indoor two-lane crash-test hall with a polished concrete floor, yellow and black markings, roof steel, lamp banks, and barrier blocks with checker panels and crash-target decals. Every material is a procedural node tree.
- **Vehicles (`sedan.py`, `truck.py`, `bodysurf.py`, `wheels.py`, `build_vehicles.py`):** an unbranded sports sedan and an unbranded heavy-duty dual-rear-wheel pickup. Bodywork is lofted from analytic surfaces with exact panel cuts. Wheels, tires, brake discs and calipers are modeled too, and the cabin is visible through the glass.
- **Engines (`v8.py`, `diesel.py`, `engparts.py`):** a petrol V8 bay for the sedan and a turbo-diesel straight-six bay for the truck. Every part is a separate object: block, heads, valve covers, intake, headers, radiator, fans, pulleys, belts, alternator, battery, turbo, intercooler, pistons, pins, rods and crankshaft.
- **Motion (`motion.py`):** vehicle kinematics and the body crumple field, animated as functions of time.
- **Destruction (`release.py`, `sim.py`):** a choreography table sets which part breaks off, when, and with what launch velocity. From there, the Bullet rigid-body solver takes over on lightweight convex proxies, and the bake is checked for parts under the floor, inside the concrete or teleporting.
- **Effects (`fx.py`):** sparks, liquid spray, glass crumbs, flakes, grit, and smoke and dust volumes.
- **Cameras (`cameras.py`):** a shot list with position, aim point, lens and f-stop per shot.
- **Compositing (`post.py`):** bloom, a grade, the speed readout and the "Rez AI" watermark.
- **Delivery (`deliver.py`, `final.sh`):** loudness normalisation, the H.264 encode, frame grids and the 12-frame contact sheet.

## The cut

- **0-3 s:** the camera sits low between the two noses and slowly pushes in. Each vehicle's outer edge and outer headlight are cropped so the faces fill the frame.
- **3-10 s:** the sedan launches with wheelspin and smoke, and the readout climbs to 110 km/h.
- **10-11 s:** the sedan hits the barrier.
- **11-16 s:** about 10× slow motion with a slow orbit. The V8 opens into an exploded view, and its parts turn face-on to the camera. Pistons, pins and rods separate as sets, and much of the small hardware stays on its parent part. Only the glass around the windscreen strike breaks out; the rest stays cracked in the frame.
- **17-23 s:** the truck launches from a standstill with wheelspin and smoke, with the readout starting at 0. A cut skips 0.9 s at 19 s (the readout jumps from 23 to 37 km/h), then 1.25× playback reaches 100 km/h at impact.
- **23-29 s:** the truck hits, and the barrier cracks radiate from the impact. The turbo tears off at about 24.6 s, then comes apart along its shaft in an extra-slow close-up.
- **29-34 s:** a raised front orbit over both crushed noses, the loose parts, the coolant spills and the rubble.

## Sound (all synthesized in code, `sound.py`)

- **Engines:** a sedan V8 and a truck turbo-diesel six follow the speed and revs, with idle blips, gear shifts and turbo whistle. They pan with the camera, with a Doppler shift on the truck's pass.
- **Run-ups:** tyre squeal and scrub, wind, road rumble and pass-by whooshes.
- **Crashes:** a deep boom and crack, bending and tearing metal, glass, and breaking concrete on the truck hit, with a brief dip just before each impact.
- **Slow motion:** transition sweeps, a low drone, metal groans, stretched lower-pitched hits, softer highs and more echo. The turbo has its own rip, spin-down and ring.
- **Debris:** 436 break-off sounds and 1,867 clatter hits timed from collisions in the physics bake, plus a rolling wheel.
- **Background:** coolant hiss, gurgles and drips, plus the hall's room tone.
- **Levels:** -15.8 LUFS integrated, -1.5 dBTP true peak, no clipping. Both impact sounds start in step with the picture (0 ms measured offset).

## Render

- **Settings:** Cycles on the GPU with OptiX, 80 samples, denoising and motion blur.
- **Speed:** about 4.6 s per full-quality frame on an idle RTX 5090, so the 2,040 frames took about 2.6 hours.
- **Fixes after the first encode:** a check found one badly smeared frame at a camera cut, and frames just before other cuts lacked proper motion blur. Those 16 frames were re-rendered.

## Known weak spots

- **Listening:** the agent can't hear audio, so the soundtrack was checked only by measurements and a spectrogram.
- **Crowding:** the truck slow motion is crowded after about 27 s. The pistons on both vehicles are small and the hardest of the listed parts to pick out.
- **Clipping:**
  - **Visible on screen:** the sedan flywheel and one exhaust collector near the firewall overlap at about 13.5-16 s, and a truck pushrod overlaps briefly near 28 s.
  - **Built-in:** valves and some other parts are modeled seated inside each other.
  - **Not tested:** the clipping test skips glass, bolts, clamps, wires, hoses and very small parts.
- **Physics:**
  - **Animated, not simulated:** vehicle motion and crumpling are animated. Part launches are set by the choreography, and the solver takes over after that.
  - **Collisions:** some nested parts don't collide with each other, and the solver gives a few pieces an unnaturally hard kick.
  - **Scripted arcs:** one grille fragment and one concrete chunk follow scripted arcs.
  - **Effects:** side-window granules, sparks, droplets, glass crumbs and smoke are effects, not rigid bodies.
- **Watermark:** it is clear of everything in 13 of 16 shots. In three shots something briefly crosses it, covering at most about 11% (11-16 s), 31% (24-29 s) and 26% (29-31.5 s) of its box.
- **Departures from the plan:** the opening crops each vehicle's outer edge. The truck run uses a 0.9 s cut and 1.25× playback. With the barriers level, the truck reaches the sedan wreck only just before it hits.
