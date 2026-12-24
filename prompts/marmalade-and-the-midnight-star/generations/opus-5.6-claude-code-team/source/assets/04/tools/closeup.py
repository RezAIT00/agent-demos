"""A close look at one spot: python tools/bl.py --gpu assets/04/tools/closeup.py -- CHR_bramble mid x,y,z yaw,pitch width out.png [hide_text]
x,y,z in metres; yaw 0 = from the front, 90 = from the left side; width of the picture in metres."""
import math
import sys

import bpy
from mathutils import Euler, Vector

from core import assets, render

aid, q, at, ang, wide, out = sys.argv[1:7]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
render.base(sc)
render.setup(sc, "still", samples=24)
assets.load("SET_lookdev", "mid", sc.collection)
r = assets.load(aid, q, sc.collection).root
if len(sys.argv) > 7:
    for o in r.children_recursive:
        if o.type == "MESH":
            for i, m in enumerate(o.data.materials):
                if m and sys.argv[7] in m.name:
                    o.hide_render = True
p = Vector([float(v) for v in at.split(",")])
yaw, pitch = [math.radians(float(v)) for v in ang.split(",")]
cam = bpy.data.objects.new("CAM", bpy.data.cameras.new("CAM"))
sc.collection.objects.link(cam)
sc.camera = cam
cam.data.lens = 85
d = float(wide) * 85 / 36
v = Euler((-pitch, 0, yaw)).to_matrix() @ Vector((0, -1, 0))
cam.location = p + v * d
cam.rotation_euler = (-v).to_track_quat("-Z", "Y").to_euler()
sc.render.resolution_x, sc.render.resolution_y = 1000, 800
sc.render.filepath = str((assets.ROOT / out).resolve())                        # always inside ROOT: Blender takes a bare relative path from the drive's root
bpy.ops.render.render(write_still=True)
print("[film] ->", sc.render.filepath)
