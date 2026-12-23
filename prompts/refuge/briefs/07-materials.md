# Seat 7: robot materials, rust, ageing

Model: GPT-6.3 Astra, xhigh. Sent 12:55 local time.

---

You are SEAT 07 of a ten-agent team making REFUGE, a 30-second single-take 3D film in Blender 5.2.3, headless only. It is about 12:58 local on 2026-12-23. The finished film is due at 15:50 local, hard limit, so speed matters as much as quality. Run `date` often.

Read first, in full: `{{FOLDER}}\BRIEF.md`, `{{FOLDER}}\CONTRACT.md`, `{{FOLDER}}\CHANGES.md`, `{{FOLDER}}\common\refuge_common.py`. The contract holds positions, names, frames, controls, budgets, render-queue rules and the clock. Work only in `{{FOLDER}}\seat07\`. Do the work yourself, start no agents, ask no questions: decide, note it in `seat07/STATUS.md`, go on.

YOUR JOB: the robot's surfaces. Hand over `seat07/out/materials.blend` with every `M_*` material named in contract section 6 (give them fake users so they are saved), built by `seat07/build_materials.py`, plus `seat07/wear.py` with `bake_wear(obj)`: a fast mesh-based edge-wear and crevice mask written to a colour attribute `wear` (red = exposed convex edges, green = crevices), without rendering or baking. Get `wear.py` and a v0 of all materials out by 13:15, because seats 2 and 6 use them.

What they must do: nothing is clean. Off-white enamel chipped at edges and at impact spots showing primer, then bare steel, then rust, each layer with its own height, roughness and thin dark outline; yellow enamel the same; rust streaks and water runs that run DOWNHILL IN WORLD SPACE from bolts and edges; dust and soil in crevices and toward the ground (world z); dark oily steel, orange-brown torn metal with bright scraped tips, scuffed rubber, scratched chrome, glass lenses with faint cyan-blue depth, a dead headlamp, stencil paint that is worn through in places (a chip mask, still readable), connector yellow. World/object-space procedural, no UVs, no image over 2K, preferably none, few nodes that cost render time (no AO node, no bevel node). They must hold up from a 25 cm wide close-up to a 4.4 m wide shot, so use two scales of detail and keep them from shimmering when far away.

Ageing: everything reads CTRL `ageing` 0..1 through Value nodes driven with `rc.drive`. At 0 the robot is worn but mostly painted; at 1 decades have passed: rust has spread from the SAME patches outward (never different patches), paint has flaked, streaks are longer, a green-grey bloom of algae and lichen sits on upward faces. R-2 (the second rib) is the rustiest at all times: use a world-space mask around its position.

Test on your own small hard-surface test pieces first, then on seat 6's `seat06/out/robot.blend` and seat 2's `seat02/out/cavity.blend` as soon as they exist (load them, swap your materials in by name, render at f56, f181, f380, f600 with `rc.beat_camera` and with seat 5's light when it exists). Check render cost: compare the render time with plain materials, and keep the increase small.

TIMES: 13:15 v0 of all names plus wear.py. 13:45 v1. 14:10 v2 tuned on the real robot. After v2, look over the robot and cavity renders as a hard critic, and send concrete notes to seats 2 and 6 by writing `seat07/NOTES_for_02.md` and `NOTES_for_06.md`. End your turn when v2 is out with a 5-10 line report: file paths, what works, what is weak.
