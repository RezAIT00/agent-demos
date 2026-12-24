"""Eyes in the dark: a row of faces in moonlight with one weak lantern on the left, as in SH070. python tools/bl.py --gpu assets/04/tools/dark.py -- out.png [lantern watts] [moon] [ids]"""
import sys

import bpy
from mathutils import Vector

from core import assets, render

out = sys.argv[1]
watts, moon = float(sys.argv[2]) if len(sys.argv) > 2 else 1.2, float(sys.argv[3]) if len(sys.argv) > 3 else 0.012
ids = (sys.argv[4] if len(sys.argv) > 4 else "CHR_marmalade,CHR_pip,CHR_hazel,CRD_04,CRD_07,CRD_06").split(",")
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
render.base(sc)
render.setup(sc, "still", samples=48)
sc.world = bpy.data.worlds.new("night")
bg = next(n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value, bg.inputs[1].default_value = (0.10, 0.20, 0.55, 1), moon
x = 0.0
for i in ids:                                                                  # every head at the same height and nearly the same size
    r = assets.load(i, "mid", sc.collection).root
    bpy.context.view_layer.update()
    hc = r.matrix_world @ r.data.bones["head"].head_local
    s = 0.34 / max(0.05, max((r.matrix_world @ r.data.bones["head"].tail_local - hc).length, 0.05))
    r.scale = (s, s, s)
    r.location = (x, 0, -hc.z * s)
    x += 0.62
lamp = bpy.data.objects.new("lantern", bpy.data.lights.new("lantern", "POINT"))
lamp.data.energy, lamp.data.color, lamp.data.shadow_soft_size = watts, (1.0, 0.55, 0.22), 0.04
lamp.location = (-0.25, -0.75, -0.10)
sc.collection.objects.link(lamp)
cam = bpy.data.objects.new("CAM", bpy.data.cameras.new("CAM"))
sc.collection.objects.link(cam)
sc.camera = cam
cam.data.type, cam.data.ortho_scale = "ORTHO", 0.62 * len(ids)
cam.location = Vector(((x - 0.62) / 2, -4, 0.17))
cam.rotation_euler = (1.5708, 0, 0)
sc.render.resolution_x, sc.render.resolution_y = 330 * len(ids), 420
sc.render.filepath = str((assets.ROOT / out).resolve())
bpy.ops.render.render(write_still=True)
print("DONE", sc.render.filepath)
