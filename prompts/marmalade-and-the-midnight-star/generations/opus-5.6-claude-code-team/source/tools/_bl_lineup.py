"""Inside Blender: characters side by side at their true sizes, in one picture. argv: out.png [ids] [quality] [standin 0/1]"""
import sys

import bpy
from mathutils import Vector

from core import anim, assets, registry, render

out = sys.argv[1]
ids = sys.argv[2].split(",") if len(sys.argv) > 2 and sys.argv[2] else [k for k, a in registry.ASSETS.items() if a.is_character and a.owner != 1]
quality, force = (sys.argv[3] if len(sys.argv) > 3 else "mid"), len(sys.argv) > 4 and sys.argv[4] == "1"
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
render.base(sc)
render.setup(sc, "still", samples=24)
assets.load("SET_lookdev", "mid", sc.collection)
cast_, crowd = [i for i in ids if i.startswith("CHR")], [i for i in ids if not i.startswith("CHR")]
rows = ([cast_] if cast_ else []) + [crowd[i:i + 12] for i in range(0, len(crowd), 12)]
wide = 0.0
for j, row in enumerate(rows):
    w = [0.42 * max(registry.get(i).height, 0.62) if registry.get(i).kind == "biped" else 1.1 for i in row]
    total = 2 * sum(w)
    wide = max(wide, total)
    x = -total / 2
    for i, half in zip(row, w):
        r = assets.load(i, quality, sc.collection, force_standin=force).root
        x += half
        r.location = (x, 1.9 * j, 0.95 * j)                  # the rows behind stand on steps
        x += half
        if registry.get(i).kind == "biped":
            anim.look(r, 1, (0.2 * x, -9, 1.2), head=0.2)
    if j:
        me = bpy.data.meshes.new(f"step{j}")
        y0, y1, z = 1.9 * j - 0.8, 1.9 * j + 1.1, 0.95 * j
        me.from_pydata([(-40, y0, 0), (40, y0, 0), (40, y0, z), (-40, y0, z), (40, y1, z), (-40, y1, z)], [], [(0, 1, 2, 3), (3, 2, 4, 5)])
        from core import meshkit
        me.materials.append(meshkit.simple_material("step", "#8E93A3", rough=0.9))
        sc.collection.objects.link(bpy.data.objects.new(f"step{j}", me))
for o in bpy.data.objects:                                       # the neutral set is made for one figure: widen it
    if o.name.startswith("SET_lookdev") and o.parent is None:
        k = max(1.0, wide / 5)
        o.scale = (k, k, k)
        for c in o.children_recursive:
            if c.type == "LIGHT":
                c.data.energy *= k * k * 0.8
cam = bpy.data.objects.new("CAM", bpy.data.cameras.new("CAM"))
sc.collection.objects.link(cam)
sc.camera = cam
high = 2.4 + 0.95 * (len(rows) - 1)
sc.render.resolution_x, sc.render.resolution_y = 2000, 820
cam.data.lens = 50
d = max(wide * 1.08 * 50 / 36, (high + 0.6) * 2000 / 820 * 50 / 36)
cam.location = (0, -d, 1.9 + 0.5 * len(rows))
cam.rotation_euler = (Vector((0, 0, high * 0.47)) - cam.location).to_track_quat("-Z", "Y").to_euler()
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
print(f"[film] {len(ids)} characters: {', '.join(ids)}")
