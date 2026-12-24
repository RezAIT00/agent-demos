"""In which frame does a snow gap show largest?   python tools/bl.py --label 05seen assets/05/tools/gapseen05.py -- SH100,SH030
Takes the gaps (landed state) from build/tmp05/seen_landed_ENV_*.log and the camera of the built shot; every 4th frame; a ray decides for the largest twelve whether the lens really sees the place.
Only the camera is moved through the shot, in a scene of its own; the rays run in the built scene as it stands at its middle frame (houses do not move, characters stand where they stand then)."""
import re
import sys

import bpy
from mathutils import Vector

from core import assets


def look(shot):
    bpy.ops.wm.open_mainfile(filepath=str(assets.ROOT / "build" / "shots" / f"{shot}.blend"), load_ui=False)
    main = bpy.context.scene
    gaps = []
    for a in ("mainstreet", "village"):
        for l in (assets.ROOT / "build" / "tmp05" / f"seen_landed_ENV_{a}.log").read_text("utf-8", "replace").replace("\0", "").splitlines():
            m = re.search(r"SEEN (\S+): ([\d.]+) cm at \[([-\d., ]+)\]", l)
            if m and m[1] in bpy.data.objects:
                gaps.append((m[1], float(m[2]), bpy.data.objects[m[1]].matrix_world @ Vector([float(v) for v in m[3].split(",")])))
    print(f"[film] {shot}: {len(gaps)} gaps, frames {main.frame_start} to {main.frame_end}")
    cam, sc = main.camera, bpy.data.scenes.new("only_camera")
    o = cam
    while o:
        sc.collection.objects.link(o)
        o = o.parent
    sc.camera = cam
    asp, best = main.render.resolution_x / main.render.resolution_y, {}
    for f in range(main.frame_start, main.frame_end + 1, 4):
        sc.frame_set(f)
        c = cam.evaluated_get(sc.view_layers[0].depsgraph)
        M, k = c.matrix_world.copy(), c.data.lens / c.data.sensor_width * 2
        for i, (n, cm, p) in enumerate(gaps):
            q = M.inverted() @ p
            if q.z > -0.5:
                continue
            x, y = q.x / -q.z * k, q.y / -q.z * k * asp
            if abs(x) < 1 and abs(y) < 1:
                best.setdefault(i, []).append((cm / 100 / -q.z * k * 960, f, round((x + 1) * 960), round((1 - y) * 960 / asp), M.translation.copy()))
    cand = sorted((t + (i,) for i, v in best.items() for t in sorted(v, reverse=True, key=lambda t: t[0])[:3]), reverse=True, key=lambda t: t[0])[:36]
    main.frame_set((main.frame_start + main.frame_end) // 2)
    dg, shown = main.view_layers[0].depsgraph, 0
    for px, f, x, y, eye, i in cand:
        d = gaps[i][2] - eye
        hit, loc, *_ = main.ray_cast(dg, eye, d.normalized(), distance=d.length)
        free = not hit or (loc - gaps[i][2]).length < 0.35
        if free and shown < 8:
            shown += 1
            print(f"[film] {shot} f{f}: {gaps[i][0]} {gaps[i][1]} cm = {px:.1f} px at {x},{y} (1920 wide), {d.length:.0f} m away")
    print(f"[film] {shot}: {shown} seen of the {len(cand)} largest; largest hidden or not {cand[0][0] if cand else 0:.1f} px")


for one in sys.argv[1].split(","):
    try:
        look(one)
    except Exception as e:
        print(f"[film] {one}: {type(e).__name__} {e}")
