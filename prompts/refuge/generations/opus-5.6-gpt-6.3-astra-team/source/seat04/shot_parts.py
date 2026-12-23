"""shot.py -- frames percent samples [cavity] [robot] [standins] tag=..  : renders growth.blend with other seats' parts"""
import sys; sys.path.insert(0, r"{{FOLDER}}/seat04")
from s4lib import *
import time, os
a = [q for q in sys.argv[sys.argv.index("--") + 1:] if q != "--"]; frames = [int(q) for q in a[0].split(",")]; pc, sm = int(a[1]), int(a[2]); tag = next((q[4:] for q in a if q.startswith("tag=")), "s")
s = rc.reset(); R = r"{{FOLDER}}/"
if "cavity" in a:
    before = {k: set(getattr(bpy.data, k).keys()) for k in ("objects", "materials")}; rc.append_collection(R + "seat02/out/cavity.blend", "CAVITY"); rc.standins(parts=("robot", "nest", "ground"))
    for n in ("SI_backwall", "SI_bowl", "SI_connector", "SI_bolt", "SI_boltarm"):
        if bpy.data.objects.get(n): bpy.data.objects.remove(bpy.data.objects[n])
else: rc.standins()
for x, f, c in (("robot", "seat06/out/robot.blend", "ROBOT"), ("world", "seat08/out/world.blend", "WORLD")):
    if x in a and os.path.exists(R + f): rc.append_collection(R + f, c)
if "robot" in a:
    for o in [o for o in bpy.data.objects if o.name.startswith("SI_") and o.name.split("_")[1][:3] in ("hea", "sho", "joi", "arm", "nec", "tor", "rib", "pel", "str")]: bpy.data.objects.remove(o)
if "world" in a:
    for n in ("SI_ground", "SI_soilheap"):
        if bpy.data.objects.get(n): bpy.data.objects.remove(bpy.data.objects[n])
rc.append_collection(R + "seat04/out/growth.blend", "GROWTH")
for o in bpy.data.objects:
    if o.name.startswith("MOSS_main"): print(o.name, [getattr(q, "value", None) for q in [getattr(o.modifiers[0].properties.inputs, i.identifier) for i in o.modifiers[0].node_group.interface.items_tree if i.in_out == "INPUT"] if hasattr(q, "value")])
LT = "light" in a and os.path.exists(R + "seat05/out/light.blend")
if LT:
    rc.append_collection(R + "seat05/out/light.blend", "LIGHT")
    with bpy.data.libraries.load(R + "seat05/out/light.blend") as (src, dst): dst.worlds = [w for w in src.worlds if w == "W_refuge"]
    s.world = bpy.data.worlds["W_refuge"]; rc.fix_duplicates()
if "mats" in a and os.path.exists(R + "seat07/out/materials.blend"):
    with bpy.data.libraries.load(R + "seat07/out/materials.blend") as (src, dst): dst.materials = [m for m in src.materials if m.startswith("M_")]
    for m in list(bpy.data.materials):
        if m.name.startswith("M_") and m.name[-4:-3] == ".":
            old = bpy.data.materials.get(m.name[:-4])
            if old: old.user_remap(m)
rc.preview_setup(s, sm, pc); s.render.use_persistent_data = True
s.view_settings.look = "AgX - Medium High Contrast"
for f in frames:
    s.frame_set(f)
    if LT: rc.beat_camera(s, f); t = time.time(); rc.render_still(s, R + 'seat04/tests/%s_%03d.png' % (tag, f)); print('RENDER', f, round(time.time() - t, 1)); continue
    g = f >= 300; rc.test_light(s, (3 if f > 440 else 2) if g else 0); bg = next(n for n in s.world.node_tree.nodes if n.type == "BACKGROUND"); sun = bpy.data.objects["SUN_test"]
    if f < 130: bg.inputs[1].default_value = 0.10; sun.rotation_euler = [math.radians(x) for x in (62, 0, 75)]; sun.data.energy = 5
    elif not g: sun.rotation_euler = [math.radians(x) for x in (58, 0, 140)]; sun.data.energy = 3.5; bg.inputs[1].default_value = 0.5
    rc.beat_camera(s, f); t = time.time(); rc.render_still(s, R + "seat04/tests/%s_%03d.png" % (tag, f)); print("RENDER", f, round(time.time() - t, 1))
