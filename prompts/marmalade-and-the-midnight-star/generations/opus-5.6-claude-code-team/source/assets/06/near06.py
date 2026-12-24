"""06: who stands how near to the snowdrift, and from where each shot looks at it.
    python tools/bl.py assets/06/near06.py SH060 1259,1280,1296"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from core import world as W                                                       # noqa: E402

av = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
sid, fr = av[:2]
bpy.ops.wm.open_mainfile(filepath=str(ROOT / "build" / "shots" / f"{sid}.blend"), load_ui=False)
sc = bpy.context.scene
c = Vector(W.snowdrift())
from bpy_extras.object_utils import world_to_camera_view as wc                      # noqa: E402
for f in (int(v) for v in fr.split(",")):
    sc.frame_set(f)
    cam = sc.camera
    p = cam.matrix_world.translation
    d = p - c
    q = wc(sc, cam, c + Vector((0, 0, 0.45)))
    e = wc(sc, cam, c + Vector((0, 0, 0.45)) + cam.matrix_world.to_3x3() @ Vector((1.6, 0, 0)))
    print(f"[film] {sid} f{f} lens at {d.x:.1f} {d.y:.1f} {d.z:.1f} from the drift, {d.length:.1f} m, bearing {math.degrees(math.atan2(d.x, -d.y)):.0f}; in the picture x {q.x:.2f} y {q.y:.2f}, 3.2 m = {abs(e.x - q.x) * 2 * 1920:.0f} px")
    near = []
    for o in sc.objects:
        if o.hide_render:
            continue
        if o.type == "ARMATURE":
            v = o.matrix_world.translation
            near.append((round(((v.x - c.x) ** 2 + (v.y - c.y) ** 2) ** 0.5, 2), o.name, round(v.x - c.x, 2), round(v.y - c.y, 2), round(v.z, 2)))
    near.sort()
    print("[film]   near:", [n for n in near if n[0] < 3.2][:14])
