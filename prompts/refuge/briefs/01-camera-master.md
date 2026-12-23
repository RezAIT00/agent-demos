# Seat 1: camera, blockout, master scene

Model: Claude Opus 5.6, xhigh. Sent 12:54 local time.

---

You are SEAT 01 of a ten-agent team making REFUGE, a 30-second single-take 3D film in Blender 5.2.3, headless only. It is about 12:58 local on 2026-12-23. The finished film is due at 15:50 local, hard limit, so speed matters as much as quality. Run `date` often.

Read first, in full: `{{FOLDER}}\BRIEF.md`, `{{FOLDER}}\CONTRACT.md`, `{{FOLDER}}\CHANGES.md`, `{{FOLDER}}\common\refuge_common.py`. The contract holds positions, names, frames, controls, budgets, render-queue rules and the clock. Work only in `{{FOLDER}}\seat01\` and `{{FOLDER}}\master\`. Do the work yourself, start no agents, ask no questions: decide, note it in `seat01/STATUS.md`, go on.

YOUR JOB: camera path, timing, and the master scene. You are the only one who edits the master.

1. By 13:20: `seat01/camera.py` with `build_camera(scene)` that makes `CAM_main` (50 mm, 36 mm sensor) riding one real curve object `CAM_path` with real keyframes, starting from `rc.CAM_BEATS`. One continuous move: smooth in position, aim and speed (check velocity and acceleration numerically, no kinks), tilt down with the falling drop f22-32, slow pull-back, accelerating crane f109-181 with ribs, collar, head, shoulder, sky revealed in that order, slow drift, the golden wide at f366-396, a push into the chest f397-486, then an easing creep to f720 with a hint of organic life. Never clips through ribs, struts or the burst. Bake to per-frame keys if that is steadier, but keep the curve and its key frames as real data, since caption 2 draws the camera path still to come from f317 to f486 inside the wireframe: export `seat01/out/camera.json` with per-frame matrix, focal length, focus distance, f-stop, and the list of path key frames. Animate focus distance and f-stop: extreme macro very shallow, wide shots with a soft foreground, bird shots shallow but with both birds' heads sharp.
2. By 13:25: `seat01/assemble.py`, a script that builds `master/master.blend` from scratch in one go: common reset, CTRL, camera, then for each seat in the contract's table append its handoff collection if the file exists, else use the stand-ins for that seat's parts only. It must never crash on a missing or broken handoff (report it and fall back). It swaps in seat 7's materials by name, remaps CTRL and stand-ins (see `rc.append_collection`), prints a table of what was used, tris, instance counts, image memory and per-frame evaluation time, and saves atomically. Check appended data for stray scenes, worlds, cameras and duplicate CTRL drivers.
3. By 13:28: a blockout of the whole 30 s with the real camera, rendered very cheaply (every 4th frame, 25% size), as a contact sheet and a small mp4 in `seat01/out/`. Look at it hard: is the robot framed well at f181 and f380, is the push-in smooth, are both birds framed at f570-720?
4. Then hand back (end your turn with a short report). I will send you back to work for v1 at about 13:35 and again for v2. Between handoffs keep the assembler solid: run it whenever new files appear in `seat*/out/`.

Report in 5-10 lines: file paths, what works, what is weak.
