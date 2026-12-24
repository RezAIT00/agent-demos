"""Where characters stand and walk near my props: every rig of an assembled shot, every 6th frame, by ground cell of 0.25 m. Adds to build/tmp05/who.json.
    python tools/bl.py assets/05/tools/who05.py -- SH010,SH030"""
import json
import sys

import bpy

from core import assets
F = assets.ROOT / "build" / "tmp05"
for shot in sys.argv[1].split(","):
    bpy.ops.wm.open_mainfile(filepath=str(assets.ROOT / "build" / "shots" / f"{shot}.blend"), load_ui=False)
    s = bpy.context.scene
    rigs = [o for o in s.objects if o.type == "ARMATURE"]
    cam, cells = [], {}
    for lay in s.view_layers:                                          # only the skeletons are needed
        for o in s.objects:
            if o.type in ("MESH", "CURVES"):
                o.hide_viewport = True
    for f in range(s.frame_start, s.frame_end + 1, 6):
        s.frame_set(f)
        c = s.camera.matrix_world.translation
        cam.append([f, round(c.x, 2), round(c.y, 2), round(c.z, 2)])
        for o in rigs:
            for pb in o.pose.bones:
                if pb.parent is None or pb.name.lower().startswith(("foot", "hand", "head", "tail", "spine")):
                    p = o.matrix_world @ pb.head
                    if p.z < 2.6 or p.z > 6.5:
                        cells.setdefault(o.name, set()).add((round(p.x * 4), round(p.y * 4)))
    out = dict(cam=cam, who={k: sorted(v) for k, v in cells.items()})
    (F / f"who_{shot}.json").write_text(json.dumps(out))
    print("[film]", shot, len(rigs), "rigs", len(cam), "frames")
