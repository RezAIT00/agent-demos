"""Inside Blender: put known faults into the test shot, so that selftest.py can prove that the validator finds every one of them."""
import sys

import bpy
from mathutils import Vector

from core import anim, world

out = sys.argv[1]
sc = bpy.context.scene
cam = sc.camera
rig = next(o for o in bpy.data.objects if o.get("film_root") == "CHR_marmalade")
pip = next(o for o in bpy.data.objects if o.get("film_root") == "CHR_pip")
# foot_slide: the whole body drifts sideways while the feet are planted
anim.bake(rig, "location", 0, 1, [0.0 if f < 20 else 0.02 * (f - 20) for f in range(1, 49)])
# foot_below: Pip sinks into the ground
anim.bake(pip, "location", 2, 1, [0.0 if f < 10 else -0.05 for f in range(1, 49)])
# overlap: Pip walks into Marmalade from f30 on
hips = anim.world_points(rig, ["hips"], range(1, 49))["hips"]
for i in (0, 1):
    base = pip.location[i]
    anim.bake(pip, "location", i, 1, [base if f < 30 else float(hips[f - 1][i]) for f in range(1, 49)])
# camera_jerk: one frame of the camera is off
fc = anim.fcurve(cam, "location", 0, create=False)
vals = [fc.evaluate(f) for f in range(1, 49)]
vals[14] += 0.25
anim.bake(cam, "location", 0, 1, vals)
# camera_near: a pole right in front of the lens at f1-3, also with a default material and a missing one
me = bpy.data.meshes.new("probe")
p = Vector((vals[0], *[anim.evaluate(cam, "location", 1, 3, cam.location)[i] for i in (1, 2)]))
s = 0.03
me.from_pydata([p + Vector((0.05, 0, 0)) + Vector((x, y, z)) * s for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], [],
               [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
ob = bpy.data.objects.new("PRP_probe", me)
sc.collection.objects.link(ob)
me.materials.append(bpy.data.materials.new("Material"))
# subject: the camera looks away at the end
aim = bpy.data.objects["AIM_TST001"]
for i, v in enumerate((40.0, -60.0, 1.0)):
    base = [anim.fcurve(aim, "location", i, create=False).evaluate(f) for f in range(1, 49)]
    anim.bake(aim, "location", i, 1, [b if f < 40 else v for f, b in enumerate(base, 1)])
# frozen and foot_float: a second Pip without any animation stands 6 cm above the snow; also proves that copies of a character are checked
two = pip.copy()
two.animation_data_clear()
two.name = "CHR_pip_second_rig"
sc.collection.objects.link(two)
for pb in two.pose.bones:
    for c in list(pb.constraints):
        if c.type == "COPY_LOCATION":
            pb.constraints.remove(c)
two.location = (float(hips[0][0]) + 0.9, float(hips[0][1]), 0.06)
two.hide_render = two.hide_viewport = False
for o in pip.children:
    d = o.copy()
    d.parent = two
    sc.collection.objects.link(d)
bpy.ops.wm.save_as_mainfile(filepath=out, compress=True, relative_remap=False)
print("[film] nine faults put in")
