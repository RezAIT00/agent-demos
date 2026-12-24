"""Turnaround for gate B2: front, three-quarter, side and back of the whole body, then the face close up. One row per animal, neutral evening light, on the CPU (the graphics card has a queue).
    python tools/bl.py --label face04 assets/04/tools/turn.py -- out.png mid[+] ID,ID,... [size] [samples] [noface]
mid+ = my trial builds in build/04_try. The size of the picture follows each animal, so a mouse is as tall in it as a bear."""
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

from core import assets, render

out, q, ids = sys.argv[1:4]
num = [int(x) for x in sys.argv[4:] if x.isdigit()]
S, n = (num + [520, 28][len(num):])[:2]
VIEWS = (0, 35, 90, 180)
face = "noface" not in sys.argv
if q.endswith("+"):
    q, real = q.rstrip("+"), assets.pick
    assets.pick = lambda i, quality: (t, quality) if (t := assets.ROOT / "build" / "04_try" / f"{i}__{quality}.blend").exists() else real(i, quality)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
render.base(sc)
render.setup(sc, "still", samples=n)
sc.cycles.device = "CPU"
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = S, S, 100
sc.world = bpy.data.worlds.new("w")
bg = next(x for x in sc.world.node_tree.nodes if x.type == "BACKGROUND")
bg.inputs[0].default_value, bg.inputs[1].default_value = (0.42, 0.50, 0.66, 1), 0.75
cam = bpy.data.objects.new("CAM", bpy.data.cameras.new("CAM"))
sc.collection.objects.link(cam)
sc.camera, cam.data.lens = cam, 85


def lamp(color):
    d = bpy.data.lights.new("L", "AREA")
    d.color = color
    o = bpy.data.objects.new("L", d)
    sc.collection.objects.link(o)
    return o


key, rim = lamp((1.0, 0.95, 0.88)), lamp((0.80, 0.90, 1.0))
who = ids.split(",")
sheet = np.ones((S * len(who), S * (len(VIEWS) + face), 4), "f")
tmp = str(assets.ROOT / "renders" / "stills" / f"_04_turn{abs(hash(out)) % 9999}.png")
for row, aid in enumerate(who):
    rig = assets.load(aid, q, sc.collection).root
    bpy.context.view_layer.update()
    P = np.concatenate([np.array([(o.matrix_world @ Vector(c))[:] for c in o.bound_box]) for o in rig.children_recursive if o.type == "MESH"])
    lo, hi = P.min(0), P.max(0)
    b = rig.data.bones["head"]
    k = (b.tail_local - b.head_local).length
    body = (Vector((lo + hi) / 2), 1.08 * max(hi[2] - lo[2], hi[0] - lo[0], hi[1] - lo[1]), 0.06)
    for col, yaw in enumerate((*VIEWS, 22)[:len(VIEWS) + face]):
        at, wide, up = body if col < len(VIEWS) else ((b.head_local + b.tail_local) / 2, 1.75 * k, 0.06)
        y = math.radians(yaw)
        v, side = Vector((math.sin(y), -math.cos(y), up)).normalized(), Vector((math.cos(y), math.sin(y), 0))
        cam.location, cam.rotation_euler = at + v * wide * 85 / 36, (-v).to_track_quat("-Z", "Y").to_euler()
        for o, d, e in ((key, v * 1.6 - side * 1.4 + Vector((0, 0, 1.0)), 26), (rim, -v * 1.7 + side * 1.3 + Vector((0, 0, 1.2)), 24)):
            o.location, o.rotation_euler = at + d * wide * 0.75, (-d).to_track_quat("-Z", "Y").to_euler()
            o.data.energy, o.data.size = e * wide * wide, 0.8 * wide
        sc.render.filepath = tmp
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(tmp)
        px = np.empty(S * S * 4, "f")
        im.pixels.foreach_get(px)
        bpy.data.images.remove(im)
        r = len(who) - 1 - row
        sheet[r * S:(r + 1) * S, col * S:(col + 1) * S] = px.reshape(S, S, 4)
    for o in [rig, *rig.children_recursive]:
        bpy.data.objects.remove(o)
im = bpy.data.images.new("o", sheet.shape[1], sheet.shape[0])
im.pixels.foreach_set(sheet.ravel())
im.filepath_raw, im.file_format = str((assets.ROOT / out).resolve()), "PNG"
im.save()
Path(tmp).unlink()
print("[film] ->", im.filepath_raw)
