# Seat 6: robot head, shoulder, arm, ribs, then picture checks

Model: GPT-6.3 Astra, xhigh. Sent 12:55 local time.

---

You are SEAT 06 of a ten-agent team making REFUGE, a 30-second single-take 3D film in Blender 5.2.3, headless only. It is about 12:58 local on 2026-12-23. The finished film is due at 15:50 local, hard limit, so speed matters as much as quality. Run `date` often.

Read first, in full: `{{FOLDER}}\BRIEF.md`, `{{FOLDER}}\CONTRACT.md`, `{{FOLDER}}\CHANGES.md`, `{{FOLDER}}\common\refuge_common.py`. The contract holds positions, names, frames, controls, budgets, render-queue rules and the clock. Work only in `{{FOLDER}}\seat06\`. Do the work yourself, start no agents, ask no questions: decide, note it in `seat06/STATUS.md`, go on.

YOUR JOB: the robot except its chest cavity. Hand over `seat06/out/robot.blend`, collection `ROBOT`, built by `seat06/build_robot.py`. The reveal of this robot's face at f181 is one of the three things the film is judged on. It must have character: a tired, gentle, dependable old rescue machine looking down into its own chest. Every part is described in the brief under "The robot": 
- Head: miner's hard hat with brim, ribs and yellow centre ridge, round headlamp (dead), loose thin wire looped over the top, recessed dark visor band with three round glass lenses in a row (largest nearest to us, real glass domes with bezels and faint cyan-blue depth), angular cheek guard with oval louvred vent, separate angular jaw plate, round ear drum in a chamfered housing, two bent antennas, looping cable, black ribbed neck bellows with one thick hose behind. We see its right side in near-profile, turned slightly to us; rotate the head about 15-20 degrees toward the camera so all three lenses read.
- Shoulder box with the wide yellow band, REFUGE in heavy black squared stencil capitals (with stencil bridges; the biggest text in the film, readable at 1920 wide when the frame is 2.55 m wide), hexagonal arrow emblem to its left, MINE 17 small and grey below, tiny dark RESCUE tag. Round joint with concentric rings, rim bolts, three radial brackets, bright hex bolt.
- Upper arm with hydraulic piston (chrome rod) and elbow drum going into the ground.
- Four rib plates `RIB_1..4` with slot, clevis pin and stencil labels R-1..R-4.
- Lower body: pelvis block, ridged dark machinery going into the ground, two broken curved struts, heavy clevis arm with round eye.
- The dark structural spine and side plating that connect neck, shoulder, chest (seat 2's cavity and collar) and pelvis, so nothing floats. Check against seat 2's `seat02/out/cavity.blend` as soon as it exists.

Modelling: hard surface with real thickness, panel gaps, bevels that catch light, bolts, dents, layered plates; clean quads because the wireframe pass shows your real mesh. Use helper functions, bevel modifiers applied at export, instanced bolts. Give edges a `wear` colour attribute using seat 7's `seat07/wear.py` when it exists. Materials by contract name through `rc.placeholder_material`, with good placeholder colours. Budget 500k triangles.

TIMES: 13:20 v0 (all big shapes in place, readable silhouette). 13:45 v1. 14:10 v2. Test views: f150, f181, f230, f380 with `rc.beat_camera`, plus a close still of the face. Put most of the effort in the face and the shoulder text, then ribs and joint. Look at your own renders critically: does the silhouette read as a tired robot in half a second? End your turn when v2 is out with a 5-10 line report: file paths, what works, what is weak.
