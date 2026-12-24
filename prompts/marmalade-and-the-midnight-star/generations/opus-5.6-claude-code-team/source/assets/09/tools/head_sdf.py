"""09. How far is a point from the skin of his head?  python tools/bl.py assets/09/tools/head_sdf.py
Writes assets/09/head_sdf.npz: a grid of distances in metres (inside = negative) round the head at rest, in the space he was built in. lib/motion.py keeps his arms out of it.
Again after 03 changes the shape of the head."""
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from core import assets

STEP, PAD = 0.02, 0.20
bpy.ops.wm.read_factory_settings(use_empty=True)
a = assets.load("CHR_marmalade", "proxy", bpy.context.scene.collection)
head = next(o for o in a.collection.all_objects if o.name.startswith("CHR_marmalade_head"))
me = head.data
ear = np.empty(len(me.vertices), "f")
me.attributes["ear_t"].data.foreach_get("value", ear)
skin = [i for i, m in enumerate(me.materials) if m.name.split(".")[0].endswith("_fur") or "MAT_fur" in m.name]
V = np.empty(len(me.vertices) * 3, "f")
me.vertices.foreach_get("co", V)
V = V.reshape(-1, 3)
faces = [tuple(p.vertices) for p in me.polygons if p.material_index in skin and ear[p.vertices[0]] < .5]
T = BVHTree.FromPolygons(V.tolist(), faces)
U = V[sorted({v for f in faces for v in f})]
lo, hi = U.min(0) - PAD, U.max(0) + PAD
n = np.ceil((hi - lo) / STEP).astype(int) + 1
D = np.empty(n, "f")
for i in range(n[0]):
    for j in range(n[1]):
        for k in range(n[2]):
            p = Vector(lo + np.array((i, j, k)) * STEP)
            co, no, _, d = T.find_nearest(p)
            D[i, j, k] = -d if (co - p).dot(no) > 0 else d
G = np.stack(np.meshgrid(*[np.arange(m) for m in n], indexing="ij"), -1) * STEP + lo
mid, r = 0.5 * (U.min(0) + U.max(0)), 0.5 * np.ptp(U, axis=0)
k = np.linalg.norm((G - mid) / r, axis=-1)
D[(k < 0.75) & (D > 0)] *= -1                                                 # behind the eyes and in the mouth the nearest skin is a rim that looks the wrong way
D[(k > 1.3) & (D < 0)] *= -1
np.savez_compressed("assets/09/head_sdf.npz", d=D, lo=lo, step=STEP)
print("[hero] head from", U.min(0).round(3), "to", U.max(0).round(3), "grid", n, "deepest", D.min().round(3))
