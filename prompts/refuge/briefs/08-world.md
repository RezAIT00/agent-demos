# Seat 8: wasteland, forest ground, sky, then review

Model: GPT-6.3 Astra, xhigh. Sent 12:56 local time.

---

You are SEAT 08 of a ten-agent team making REFUGE, a 30-second single-take 3D film in Blender 5.2.3, headless only. It is about 12:58 local on 2026-12-23. The finished film is due at 15:50 local, hard limit, so speed matters as much as quality. Run `date` often.

Read first, in full: `{{FOLDER}}\BRIEF.md`, `{{FOLDER}}\CONTRACT.md`, `{{FOLDER}}\CHANGES.md`, `{{FOLDER}}\common\refuge_common.py`. The contract holds positions, names, frames, controls, budgets, render-queue rules and the clock. Work only in `{{FOLDER}}\seat08\`. Do the work yourself, start no agents, ask no questions: decide, note it in `seat08/STATUS.md`, go on.

YOUR JOB: the world around the robot. Hand over `seat08/out/world.blend`, collection `WORLD`, built by `seat08/build_world.py`.
- `GROUND_near` (about 14 x 12 m around the robot, slightly sculpted, soil banked up against the robot's arm, ribs and pelvis so it looks half buried and nothing floats) and `GROUND_far`, `HILLS_*`: low bare hills in several depth layers fading into haze. Wasteland surface: broken dark slate and gravel with real instanced stones in several sizes, sharp and flat like slate, wet-dark, a few bits of mine scrap.
- `SOIL_heap` where the chest meets the pelvis, top at `rc.SEEDLING`, crumbly soil with small stones that the hoses dive into. The seedling breaks out of it, so it needs close-up quality at the size of the f230 and f600 frames.
- `COVER_*`: grass, ferns, broadleaf ground plants, leaf litter, small flowers at most as a hint. They grow continuously from zero during f288-317 with CTRL `growth` 0.66..1.0 (staggered, no popping, `rc.drive` on a geometry nodes input), densest at the robot's base, stones still showing through. The ground material changes from slate to mossy forest floor with the same control. Light wind.
- `FG_leaves`: a small branch with leaves close to the lens at lower right in the golden wide f366-396, far out of focus, that leaves the frame naturally as the camera pushes in. It grows in during f290-317 and must not block bird B's flight lane or the push-in path (camera goes from about (-0.27, -6.1, 1.4) to (0.05, -1.25, 1.0)).
- Sky for seat 5's world: a heavy moving slate-blue cloud field for the wasteland (procedural or a CC0 Poly Haven puresky from the shared folder, 2K), prepared so clouds can race during f192-260 and keep drifting, given as a node group `S8_sky` with inputs `time` and `tod`; also a misty bright version for the forest. v0 of the group by 13:20 so that seat 5 can use it.

You may copy CC0 Poly Haven ground plants, rocks and textures from `{{SHARED_ASSETS}}\ph\` (read only; copy into your folder, decimate them, resize textures to 1K, list them in STATUS.md). Everything seen must be instanced: at most 600k unique triangles, 120k instances, under 60 MB of textures, evaluation under 0.4 s per frame.

Compose for the camera: test with `rc.beat_camera` at f150, f181, f230, f317, f345, f380, f430. In the wasteland it is a lonely, wide, cold place. In the golden wide the ground layer is lush, layered, lit from behind, with a clear reading order: foreground blur, robot, birches, misty hills.

TIMES: 13:20 v0 (ground, hills, heap, sky group). 13:45 v1 with growing cover. 14:15 v2. Look at your own renders critically. End your turn when v2 is out with a 5-10 line report: file paths, what works, what is weak.
