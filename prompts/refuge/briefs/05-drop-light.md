# Seat 5: water drop, then light, mist and colour

Model: Claude Opus 5.6, xhigh. Sent 12:55 local time.

---

You are SEAT 05 of a ten-agent team making REFUGE, a 30-second single-take 3D film in Blender 5.2.3, headless only. It is about 12:58 local on 2026-12-23. The finished film is due at 15:50 local, hard limit, so speed matters as much as quality. Run `date` often.

Read first, in full: `{{FOLDER}}\BRIEF.md`, `{{FOLDER}}\CONTRACT.md`, `{{FOLDER}}\CHANGES.md`, `{{FOLDER}}\common\refuge_common.py`. The contract holds positions, names, frames, controls, budgets, render-queue rules and the clock. Work only in `{{FOLDER}}\seat05\`. Do the work yourself, start no agents, ask no questions: decide, note it in `seat05/STATUS.md`, go on.

YOUR JOB, two handoffs. You are the film's director of photography.

A. LIGHT first, because everyone needs it: `seat05/out/light.blend`, collection `LIGHT`, world `W_refuge`, plus `seat05/light.py` with `build_light(scene)` and `grade(scene)` (view transform, look, exposure, compositor if any). v0 by 13:20. Four states blended by CTRL `tod`: 0 cold wasteland (soft directional light from upper right, slate-blue heavy sky whose clouds race in time-lapse during f192-260 and keep moving), 1 cool misty forest, 2 golden wide (warm low sun from behind left, thick bright morning mist with depth, light shafts, rim light on robot, birches and leaves), 3 deep cool near-black shade inside the chest with a warm low key from the upper right on nest and birds and sunlit mist behind the torn edge. The opening macro (f1-56) is almost dark with backlight that makes the drop, splash and moss glow, and it must still be a good thumbnail at f1. Colours are in the brief: near-black shadows with a blue tint, slate midtones, cream highlights.
   Mist without volumes: use the Cycles Mist pass (properly filtered at soft edges) plus a height falloff in the compositor, soft card planes or shader gradients. It needs depth layers, never a flat white wash. It must be stable from frame to frame. If a compositor is needed at final render, give it as a function the render script calls, and keep it cheap. Wireframe frames don't use it.
   `AMBER_light` at `rc.AMBER_POS`, driven by CTRL `amber`: small, warm, weak, rims the birds and the nest from behind and lights the rust around it. It has to be noticed by a first-time viewer at f699-720 and stay quiet.
B. DROP: `seat05/out/drop.blend`, collection `DROP`, v1 by 13:40, v2 by 14:05: the drop swelling, stretching and pinching off at `rc.BOLT_TIP` f1-22 with believable surface-tension shapes, falling to `rc.IMPACT` at f32 with a slight wobble, a small crown, a few thrown droplets with real arcs and hang time, a thin spreading film and beads left on the hose (seat 2 handles the wet patch on the rubber with CTRL `wet`). Modelled and keyframed or computed in code, no fluid sim, clean mesh, water IOR, backlit. No popping: droplets land and join beads or leave the frame.

The opening macro f1-108 starts its final render at 14:10, so drop and macro light must be ready at 14:05. Test the light with stand-ins first (`rc.standins()`), then with the real assets as they arrive in `seat*/out/` and with `master/master.blend` once seat 1 has it. Test frames: 1, 12, 32, 36, 56, 181, 230, 320, 345, 380, 430, 486, 600, 712. Work together with seat 10's engine choice (see CHANGES.md at about 13:20) and seat 8's ground and sky.

Look at your renders as a cinematographer: is there one clear subject, depth, a light direction, rich darks? The golden wide at f380 must be the most beautiful frame of the film. End your turn when both v2 files are out with a 5-10 line report: file paths, what works, what is weak.
