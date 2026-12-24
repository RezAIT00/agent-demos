"""foot.py -- WHO:f0-f1 ...   place of both feet on every frame"""
import sys
import bpy
sc = bpy.context.scene
for o in sc.objects:
    if o.type not in {"ARMATURE", "EMPTY", "CAMERA"}: o.hide_viewport = True
for a in [x for x in sys.argv if ":" in x and "-" in x and "\\" not in x and "/" not in x]:
    who, r = a.split(":"); f0, f1 = map(int, r.split("-"))
    rig = next(o for o in sc.objects if o.type == "ARMATURE" and o.name.startswith(who))
    for f in range(f0, f1 + 1):
        sc.frame_set(f)
        ev = rig.evaluated_get(bpy.context.evaluated_depsgraph_get())
        out = []
        for b in ("foot.L", "foot.R", "ik_foot.L", "ik_foot.R", "hips"):
            p = ev.matrix_world @ ev.pose.bones[b].head
            out.append(f"{b} {p.x:7.3f} {p.y:7.3f} {p.z:6.3f}")
        print("FOOT", who, f, " | ".join(out))
