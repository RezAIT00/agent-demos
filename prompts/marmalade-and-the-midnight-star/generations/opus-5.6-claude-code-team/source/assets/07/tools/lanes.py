"""07. What the lens of a shot sees and where a character is, per frame, plus every small thing that hangs on the tree. For the places of my own ornaments.
    python tools/bl.py --blend build/shots/SH080.blend assets/07/tools/lanes.py -- build/07/lanes080.npz"""
import sys

import bpy
import numpy as np
from mathutils import Vector

sc = bpy.context.scene
F = np.arange(sc.frame_start, sc.frame_end + 1, 2)
rig = bpy.data.objects["CHR_marmalade_RIG"]
cam, ang, bones, names = [], [], [], [b.name for b in rig.pose.bones if b.bone.use_deform]
for f in F:
    sc.frame_set(int(f))
    dg = bpy.context.evaluated_depsgraph_get()
    c, r = sc.camera.evaluated_get(dg), rig.evaluated_get(dg)
    cam.append(np.array(c.matrix_world))
    ang.append(c.data.angle_x)
    bones.append([list(r.matrix_world @ r.pose.bones[n].tail) + list(r.matrix_world @ r.pose.bones[n].head) for n in names])
small = []
for i in dg.object_instances:
    o = i.object
    if o.type == "MESH" and any(k in o.original.name for k in ("toys_hero", "toys_mid", "_bauble_", "_ornament", "parcel", "cane")):
        bb = [i.matrix_world @ Vector(v) for v in o.bound_box]
        mid = sum(bb, Vector()) / 8
        small.append((*mid, max((b - mid).length for b in bb) / 1.6))
L = [tuple(o.matrix_world.translation) for o in bpy.data.objects if "lantern" in o.name.lower() and o.type == "LIGHT"]
np.savez_compressed(sys.argv[1], F=F, cam=np.array(cam), ang=np.array(ang), bones=np.array(bones), names=np.array(names), small=np.array(small))
print("[film]", len(F), "frames", len(names), "bones", len(small), "small things", "lamps", [o.name for o in bpy.data.objects if o.type == "LIGHT" and not o.hide_render][:30])
