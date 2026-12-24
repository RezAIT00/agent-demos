"""Inside Blender, no graphics card: snow and wood of the Great Tree (the build in build/06_try, or the landed one) through the lens of a shot, by rays on the processor; for the shape of snow when the card is busy.
    python tools/bl.py --label 06cpulook assets/06/tools/_cpu_look.py -- SH080 1450,1609 build/tmp06_c [hero] [width]"""
import os
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(os.environ["FILM_ROOT"])
sys.path[:0] = [str(ROOT), str(ROOT / "assets" / "06")]
import lens06

shot, frames, out = sys.argv[1:4]
q = sys.argv[4] if len(sys.argv) > 4 else "hero"
W = int(sys.argv[5]) if len(sys.argv) > 5 else 640
H = round(W * 804 / 1920)
bpy.ops.wm.read_factory_settings(use_empty=True)
f = ROOT / "build" / "06_try" / f"PRP_greattree__{q}.blend"
f = f if f.exists() else ROOT / "build" / "assets" / f.name
with bpy.data.libraries.load(str(f), link=False) as (a, b):
    b.objects = a.objects
bpy.context.view_layer.update()
KIND = (("kicker_snow", (0.80, 0.86, 1.0)), ("snow", (0.92, 0.94, 1.0)), ("blanket", (0.92, 0.94, 1.0)), ("limbs", (0.45, 0.33, 0.33)), ("kicker", (0.50, 0.36, 0.30)), ("wood", (0.40, 0.30, 0.30)), ("trunk", (0.35, 0.26, 0.28)), ("garland", (0.75, 0.15, 0.2)))
V, F, C, n = [], [], [], 0
for o in bpy.data.objects:
    if o.type != "MESH" or not o.name.startswith("PRP_greattree") or not len(o.data.polygons):
        continue
    col = next((c for k, c in KIND if k in o.name), None)
    if col is None:
        continue
    me = o.data
    me.calc_loop_triangles()
    v, t = np.empty(len(me.vertices) * 3), np.empty(len(me.loop_triangles) * 3, int)
    me.vertices.foreach_get("co", v), me.loop_triangles.foreach_get("vertices", t)
    M = np.array(o.matrix_world)
    V.append(v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]), F.append(t.reshape(-1, 3) + n), C.append(np.tile(col, (len(me.loop_triangles), 1)))
    n += len(me.vertices)
    print("  ", o.name, len(me.loop_triangles))
V, F, C = np.concatenate(V), np.concatenate(F), np.concatenate(C)
rows = lens06.load([shot])
for fr in (int(x) for x in frames.split(",")):
    r = rows[np.argmin(np.abs(rows[:, 0] - fr))]
    p, R, U, B, lens = r[1:4], r[4:7], r[7:10], r[10:13], r[13]
    near = np.linalg.norm(V[F[:, 0]] - p, axis=1) < 14
    keep = np.flatnonzero(near)
    tree = BVHTree.FromPolygons(V.tolist(), F[keep].tolist(), all_triangles=True)
    x, y = np.meshgrid((np.arange(W) + 0.5) / W - 0.5, (0.5 - (np.arange(H) + 0.5) / H) * H / W)
    D = -B + (x.reshape(-1, 1) * R + y.reshape(-1, 1) * U) * 36 / lens
    img, sun = np.zeros((H * W, 4), "f"), np.array((0.35, -0.45, 0.82))
    img[:] = (0.05, 0.08, 0.16, 1)
    P = Vector(p)
    for i, d in enumerate(D):
        loc, no, j, _ = tree.ray_cast(P, Vector(d), 14)
        if loc is not None:
            m = np.array(no)
            m = m if m @ d < 0 else -m
            img[i, :3] = C[keep[j]] * (0.16 + 0.84 * max(0.0, m @ sun))
    im = bpy.data.images.new("o", W, H)
    im.pixels.foreach_set(img.reshape(H, W, 4)[::-1].ravel())
    im.filepath_raw, im.file_format = str(ROOT / f"{out}_{shot}_{fr}.png"), "PNG"
    im.save()
    print("saved", im.filepath_raw, "frame used", r[0])
