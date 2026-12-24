"""Everybody as a black shape, each 80 pixels tall, from the front, three quarters and the side.
python tools/bl.py --gpu assets/04/tools/silhouettes.py -- [ids] [quality]      -> renders/stills/04_silhouettes.png (and _names)
With --true as third argument they keep their real sizes against each other (Bramble = 160 px)."""
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

from core import assets, registry

ids = sys.argv[1].split(",") if len(sys.argv) > 1 and sys.argv[1] not in ("", "all") else [k for k, a in registry.ASSETS.items() if a.is_character and a.owner != 1]
quality = sys.argv[2] if len(sys.argv) > 2 else "mid"
true = "--true" in sys.argv
PX = 80
S = 2                                                                          # rendered twice as large, then shrunk
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "BLENDER_WORKBENCH"
sc.display.shading.light, sc.display.shading.color_type, sc.display.shading.single_color = "FLAT", "SINGLE", (0, 0, 0)
sc.display.shading.show_cavity = sc.display.shading.show_shadows = sc.display.shading.show_object_outline = False
sc.render.film_transparent = True
sc.view_settings.view_transform = "Standard"
cam = bpy.data.objects.new("C", bpy.data.cameras.new("C"))
cam.data.type = "ORTHO"
sc.collection.objects.link(cam)
sc.camera = cam
W, H = 150, 130
sc.render.resolution_x, sc.render.resolution_y = W * S, H * S
tmp = Path(sys.argv[0]).resolve().parents[3] / "renders" / "stills" / "_sil"
tmp.mkdir(parents=True, exist_ok=True)
dg = bpy.context.evaluated_depsgraph_get
cells, kinds = {}, {}
sheet = np.ones((H * 3 * ((len(ids) + 11) // 12), W * 12), "f")
for n, i in enumerate(ids):
    a = assets.load(i, quality, sc.collection)
    kinds[i] = a.is_standin if hasattr(a, "is_standin") else None
    bpy.context.view_layer.update()
    obs = [o for o in sc.collection.all_objects if o.type == "MESH"]
    P = np.concatenate([np.array([o.matrix_world @ Vector(c) for c in o.bound_box]) for o in obs])
    d = dg()
    V = []
    for o in obs:
        me = o.evaluated_get(d).data
        v = np.empty(len(me.vertices) * 3, "f")
        me.vertices.foreach_get("co", v)
        M = np.array(o.matrix_world)
        V.append(v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3])
    V = np.concatenate(V)
    top = V[:, 2].max()
    px = PX if not true else PX * 2 * top / 2.6
    for k, yaw in enumerate((0, 35, 90)):
        R = Matrix.Rotation(np.radians(yaw), 3, "Z")
        right = np.array(R @ Vector((1, 0, 0)))
        s = V @ right
        cam.data.ortho_scale = W * top / px
        mid = np.array(R @ Vector((0, -20, 0))) + right * (s.max() + s.min()) / 2
        cam.location = (mid[0], mid[1], top * (H / 2 - 12) / px)
        cam.rotation_euler = (np.pi / 2, 0, np.radians(yaw))
        sc.render.filepath = str(tmp / "x.png")
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(str(tmp / "x.png"))
        q = np.array(im.pixels[:], "f").reshape(H * S, W * S, 4)[::-1, :, 3]
        bpy.data.images.remove(im)
        q = 1 - q.reshape(H, S, W, S).mean((1, 3))
        r, cc = divmod(n, 12)
        y0 = (r * 3 + k) * H
        sheet[y0:y0 + H, cc * W:(cc + 1) * W] = q
    for o in list(sc.collection.all_objects):
        if o is not cam:
            bpy.data.objects.remove(o)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
out = tmp.parent / ("04_silhouettes_true.png" if true else "04_silhouettes.png")
im = bpy.data.images.new("o", W * 12, sheet.shape[0])
px4 = np.ones((sheet.shape[0], W * 12, 4), "f")
px4[..., :3] = sheet[::-1, :, None]
im.pixels.foreach_set(px4.ravel())
im.filepath_raw, im.file_format = str(out), "PNG"
im.save()
(tmp / "x.png").unlink(missing_ok=True)
tmp.rmdir()
print("[film]", " ".join(f"{i}" for i in ids))
print("[film] ->", out)
