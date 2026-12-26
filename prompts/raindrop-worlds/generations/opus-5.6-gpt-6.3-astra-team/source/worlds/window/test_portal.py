import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import math, random, portal
from mathutils import Vector
a = argv(); mode, fr = a[0], parse(a[1])
bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; w = bpy.data.worlds.new("w"); s.world = w
nt = w.node_tree; bg = nt.nodes.get("Background") or nt.nodes.new("ShaderNodeBackground"); bg.inputs[0].default_value = (.05, .08, .16, 1) if mode == "old" else (.2, .6, .9, 1)
def mat(c, e=0):
    m = bpy.data.materials.new("m"); b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*c, 1); b.inputs["Roughness"].default_value = .3; b.inputs["Emission Color"].default_value = (*c, 1); b.inputs["Emission Strength"].default_value = e; return m
rnd = random.Random(2); ms = [mat((1, .5, .1), 4), mat((.7, .7, .75)), mat((.2, .25, .3)), mat((.1, .6, .9), 3)]
for i in range(160):
    x = rnd.choice([-1, 1])*rnd.uniform(4, 16); bpy.ops.mesh.primitive_cube_add(size=1, location=(x, rnd.uniform(-20, 40), rnd.uniform(-3, 5))); o = bpy.context.object; o.scale = (rnd.uniform(.3, 3), rnd.uniform(.3, 3), rnd.uniform(.3, 6)); o.data.materials.append(rnd.choice(ms))
l = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); l.data.energy = 3; l.rotation_euler = (.7, -.5, 0); s.collection.objects.link(l)
cd = bpy.data.cameras.new("c"); cam = bpy.data.objects.new("c", cd); s.collection.objects.link(cam); s.camera = cam; cd.lens = 24; cd.clip_start = .005
X = 421
if mode == "old":
    portal.add_exit(X, (0, 10, 1.5), 1., cam); portal.key_approach(cam, X, (0, 10, 1.5), 1., (0, 1, 0), start=X-60)
else:
    cam.rotation_euler = (math.pi/2, 0, 0)
    for f in (X-50, X+30): cam.location = (0, (f-X)*.12-8, 1.5); cam.keyframe_insert("location", frame=f)
    portal.set_interp(cam, "LINEAR"); portal.add_burst(cam, X)
quick(s, int(a[2]) if len(a) > 2 else 30, int(a[3]) if len(a) > 3 else 24)
frames(s, fr, os.path.join(HERE, "tests", "portal_"+mode+"2"))
