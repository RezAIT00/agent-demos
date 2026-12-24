"""How high 06's snow lies where my small things stand in the square: writes assets/05/dev/snowtop.json, read by ENV_square.
    python tools/bl.py --label 05top assets/05/tools/snowtop05.py"""
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from core import assets

ROOT = Path(assets.ROOT)
sys.path.insert(0, str(ROOT / "assets" / "05" / "dev"))
import ENV_square as Q  # noqa: E402

f = ROOT / "build" / "assets" / "ENV_terrain__mid.blend"
with bpy.data.libraries.load(str(f)) as (src, dst):
    dst.objects = list(src.objects)
for o in dst.objects:
    bpy.context.scene.collection.objects.link(o)
bpy.context.view_layer.update()
trees = []
for o in dst.objects:
    if o.type == "MESH" and "_part_" not in o.name and o.data.polygons:
        M = o.matrix_world
        co = [M @ v.co for v in o.data.vertices]
        if min(c.length for c in co[::max(1, len(co) // 4000)]) < 40:
            trees.append((o.name, BVHTree.FromPolygons(co, [tuple(p.vertices) for p in o.data.polygons])))
print("[film] ", [n for n, _ in trees])


def top(x, y):
    z = [(t.ray_cast(Vector((x, y, 3.0)), Vector((0, 0, -1)), 5.0)[0], n) for n, t in trees]
    return max(((p.z, n) for p, n in z if p is not None), default=(0.0, "-"))


out = {}
for i, (x, y, _) in enumerate(Q.bags()):
    zs = [top(x + 0.10 * math.cos(a), y + 0.10 * math.sin(a))[0] for a in np.arange(0, 6.2, 0.785)] + [top(x, y)[0]]
    out[f"bag_{i}"] = round(float(np.median(zs)), 3)
for i, (a, r, part) in enumerate(Q.RIM):
    x, y = Q.L.polar(a, r)
    zs = [top(x + d * math.cos(k), y + d * math.sin(k))[0] for d in (0.0, 0.25, 0.5) for k in np.arange(0, 6.2, 0.785)]
    out[f"rim_{i}"] = round(float(np.median(zs)), 3)
print("[film] ", out)
(ROOT / "assets" / "05" / "dev" / "snowtop.json").write_text(json.dumps(out, indent=0), "utf-8")
