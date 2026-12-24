"""Many characters in acting poses, one GPU job, one sheet: python tools/bl.py --gpu assets/04/tools/check_all.py -- out.png quality ids|crowd pose:yaw[,pose:yaw...]
pose = frame of pose_reach.py (0 = rest), h1 or h2 = Pip's hat slides down. yaw 0 = front, 35 = three quarters, 145 = from behind; with an f behind it only the face.
One row per pose, twelve characters wide at most; a fifth word sets another width."""
import importlib.util
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

from core import assets, registry, render

out, q, ids, looks = sys.argv[1:5]
MINE, q = q.endswith("+"), q.rstrip("+")                                       # mid+ = my trial builds in any case
wide = int(sys.argv[5]) if len(sys.argv) > 5 else 12
mine = [k for k, a in registry.ASSETS.items() if a.is_character and a.owner == 4]
ids = [k for k in mine if k.startswith("CRD")] if ids == "crowd" else mine if ids == "all" else ids.split(",")
looks = [x.split(":") for x in looks.split(",")]


def module(name):
    spec = importlib.util.spec_from_file_location(name, assets.ROOT / "assets/04/tools" / f"{name}.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def mine_first(aid, quality, real=assets.pick):
    """A file from trybuild.py wins as long as it is newer than what everybody sees."""
    path, had = real(aid, quality)
    t = assets.ROOT / "build" / "04_try" / f"{aid}__{quality}.blend"
    return (t, quality) if t.exists() and (MINE or path is None or t.stat().st_mtime > Path(path).stat().st_mtime) else (path, had)


assets.pick = mine_first
reach, hat = module("pose_reach"), module("pose_hat")
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
render.base(sc)
render.setup(sc, "still", samples=12)
assets.load("SET_lookdev", "mid", sc.collection)
S, COLS = 420, min(wide, len(ids))
sc.render.resolution_x = sc.render.resolution_y = S
sc.render.resolution_percentage = 100
cam = bpy.data.objects.new("CAM", bpy.data.cameras.new("CAM"))
sc.collection.objects.link(cam)
sc.camera = cam
cam.data.lens = 70
rows = math.ceil(len(ids) / COLS)
sheet = np.zeros((S * rows * len(looks), S * COLS, 4), "f")
tmp = str(assets.ROOT / "renders" / "stills" / f"_04_check{abs(hash(out)) % 9999}.png")
for n, i in enumerate(ids):
    rig = assets.load(i, q, sc.collection).root
    h = rig["film_height"]
    for k, (pose, yaw) in enumerate(looks):
        yaw, face = int(yaw.rstrip("f")), yaw.endswith("f")
        frame = int(pose.lstrip("h"))
        if frame:
            rig.animation_data_clear()                                         # nothing of the pose before may stay behind
            for b in rig.pose.bones:
                b.matrix_basis.identity()
            for o in rig.children_recursive:
                if o.type == "MESH" and o.data.shape_keys:
                    o.data.shape_keys.animation_data_clear()
                    for key in o.data.shape_keys.key_blocks:
                        key.value = 0
            (hat if pose[0] == "h" else reach).pose(rig, frame)
            sc.frame_set(frame)
        y = math.radians(yaw)
        size = 1.42 * h
        d = size * 70 / 36
        at = Vector((0, 0, 0.56 * h))
        if face:
            b = rig.data.bones["head"]
            at, size = (b.head_local + b.tail_local) / 2, 2.0 * (b.tail_local - b.head_local).length
            d = size * 70 / 36
        v = Vector((math.sin(y), -math.cos(y), 0.16)).normalized()
        cam.location, cam.rotation_euler = at + v * d, (-v).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = tmp
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(tmp)
        px = np.empty(S * S * 4, "f")
        im.pixels.foreach_get(px)
        bpy.data.images.remove(im)
        r, c = divmod(n, COLS)
        y0 = sheet.shape[0] - (k * rows + r + 1) * S
        sheet[y0:y0 + S, c * S:(c + 1) * S] = px.reshape(S, S, 4)
    for o in [rig, *rig.children_recursive]:
        bpy.data.objects.remove(o)
im = bpy.data.images.new("o", sheet.shape[1], sheet.shape[0])
im.pixels.foreach_set(sheet.ravel())
im.filepath_raw, im.file_format = str((assets.ROOT / out).resolve()), "PNG"
im.save()
Path(tmp).unlink()
print("[film] ->", im.filepath_raw)
