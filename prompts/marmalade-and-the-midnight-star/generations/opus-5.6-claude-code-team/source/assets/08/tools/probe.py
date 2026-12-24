"""08. Where is Marmalade's nose, eyes, head top? python tools/bl.py assets/08/tools/probe.py --blend build/shots/SH010.blend -- 449,460"""
import sys
import bpy
from mathutils import Vector
sc = bpy.context.scene
rig = next(o for o in bpy.data.objects if o.get("film_root") == "CHR_marmalade")
print(rig.name, {k: rig[k] for k in rig.keys() if not hasattr(rig[k], "keys") and k.startswith("film") and k != "film_looks"})
print([o.name for o in bpy.data.objects if o.name.startswith("ATT_") and "marmalade" in o.name.lower()])
for f in [int(x) for x in (sys.argv[1] if len(sys.argv) > 1 else "449").split(",")]:
    sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    for o in rig.children_recursive:
        if o.type == "MESH" and not o.hide_render:
            e = o.evaluated_get(dg)
            pts = [e.matrix_world @ v.co for v in e.data.vertices]
            lo = min(pts, key=lambda p: p.y)
            zs = [p.z for p in pts]
            print(f, o.name, "foremost", tuple(round(c, 3) for c in lo), "z", round(min(zs), 3), round(max(zs), 3), "x", round(min(p.x for p in pts), 3), round(max(p.x for p in pts), 3))
    pb = rig.evaluated_get(dg).pose.bones
    for b in ("head", "eye.L", "eye.R", "MCH_face", "neck", "hand.R"):
        if b in pb:
            print(f, b, tuple(round(c, 3) for c in rig.matrix_world @ pb[b].head), tuple(round(c, 3) for c in rig.matrix_world @ pb[b].tail))
