"""06: where everybody's feet are, in every shot (only bones are evaluated). Writes assets/06/feet/<shot>.npz: name, frame, side, x, y, z of the ankle and x, y of the toe; plus the lens.
    python tools/bl.py assets/06/who06.py SH010,SH020 4        (shots, step in frames)
Read by ground06.py: snow stays off the places where people stand, and the prints in the snow are real ones."""
import sys
import time
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
av = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
step = int(av[1])
(ROOT / "assets" / "06" / "feet").mkdir(exist_ok=True)
for sid in av[0].split(","):
    f = ROOT / "build" / "shots" / f"{sid}.blend"
    if not f.exists():
        print(f"[film] {sid}: no file")
        continue
    t0 = time.time()
    bpy.ops.wm.open_mainfile(filepath=str(f), load_ui=False)
    sc = bpy.context.scene
    rigs = [o for o in sc.objects if o.type == "ARMATURE" and not o.hide_render and "foot.L" in o.pose.bones]
    for o in list(sc.objects):                                                        # nothing but rigs, their controls and the lens is needed
        if o.type in {"MESH", "CURVE", "CURVES", "POINTCLOUD", "VOLUME", "LIGHT", "FONT"} and not o.children and not o.animation_data:
            bpy.data.objects.remove(o, do_unlink=True)
        elif o.type in {"MESH", "CURVE", "CURVES", "POINTCLOUD", "VOLUME"}:
            for m in list(o.modifiers):
                m.show_viewport = False
    who, rows, lens = [o.name for o in rigs], [], []
    for fr in range(sc.frame_start, sc.frame_end + 1, step):
        sc.frame_set(fr)
        m = sc.camera.matrix_world
        lens.append((fr, *m.translation, *(-m.col[2].xyz), sc.camera.data.lens))
        for i, o in enumerate(rigs):
            for s, b in enumerate(("foot.L", "foot.R")):
                p = o.pose.bones[b]
                h, t = o.matrix_world @ p.head, o.matrix_world @ p.tail
                if h.z < 0.6:
                    rows.append((i, fr, s, h.x, h.y, h.z, t.x, t.y))
    np.savez_compressed(ROOT / "assets" / "06" / "feet" / f"{sid}.npz", who=np.array(who), rows=np.array(rows, "f"), lens=np.array(lens, "f"))
    print(f"[film] {sid} {sc.frame_start}-{sc.frame_end}: {len(who)} people, {len(rows)} rows, {time.time() - t0:.0f} s")
