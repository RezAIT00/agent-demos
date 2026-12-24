"""What moves through the air above square and near roofs in the assembled shots, and where the lens is: for strings of lights that must not touch anybody.
    python tools/bl.py assets/05/tools/air05.py -- SH110,SH120        -> build/tmp05/air_<shot>.json (cam: frame, position, direction, lens; air: name -> [[frame, x, y, z], ...])"""
import json
import math
import sys

import bpy

from core import assets
F = assets.ROOT / "build" / "tmp05"
for shot in sys.argv[1].split(","):
    if not (assets.ROOT / "build" / "shots" / f"{shot}.blend").exists():                    # somebody assembles it just now, or it was never assembled
        print("[film]", shot, "NOT MEASURED: no assembled shot")
        continue
    bpy.ops.wm.open_mainfile(filepath=str(assets.ROOT / "build" / "shots" / f"{shot}.blend"), load_ui=False)
    s = bpy.context.scene
    rigs = [o for o in s.objects if o.type == "ARMATURE"]
    for o in s.objects:                                              # only skeletons and empties are needed
        if o.type not in ("ARMATURE", "EMPTY", "CAMERA"):
            o.hide_viewport = True
    things = [o for o in s.objects if o.type == "EMPTY" and not o.name.startswith(("ATT_", "W_", "PIV_")) or o.type == "MESH" and o.parent is None and o.animation_data]
    cam, air, first = [], {}, {}
    step = 4 if s.frame_end - s.frame_start < 260 else 8
    for f in range(s.frame_start, s.frame_end + 1, step):
        s.frame_set(f)
        m = s.camera.matrix_world
        c, d = m.translation, -m.col[2]
        cam.append([f, *[round(v, 2) for v in c], *[round(v, 3) for v in d[:3]], round(s.camera.data.lens, 1)])
        for o in rigs:
            for pb in o.pose.bones:
                n = pb.name.lower()
                if pb.parent is None or n.startswith(("foot", "hand", "head", "tail", "spine", "ear", "wing")):
                    p = o.matrix_world @ pb.head
                    if p.z > 2.3 and math.hypot(p.x, p.y) < 36:
                        air.setdefault(o.name, []).append([f, *[round(v, 2) for v in p]])
        for o in things:
            p = o.matrix_world.translation
            q = tuple(round(v, 2) for v in p)
            if first.setdefault(o.name, q) != q and p.z > 2.3 and math.hypot(p.x, p.y) < 36:
                air.setdefault(o.name, []).append([f, *q])
    (F / f"air_{shot}.json").write_text(json.dumps(dict(cam=cam, air=air)))
    print("[film]", shot, len(rigs), "rigs", {k: len(v) for k, v in air.items()})
