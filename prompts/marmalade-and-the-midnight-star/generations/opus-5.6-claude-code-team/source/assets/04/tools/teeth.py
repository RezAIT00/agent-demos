"""Ragged edges on cloth: spots where the surface folds by more than 100 degrees, per garment, worst first. python tools/bl.py assets/04/tools/teeth.py -- [quality] [ids]"""
import sys

import bpy
import numpy as np

from core import assets, registry

q = sys.argv[1] if len(sys.argv) > 1 else "mid"
ids = sys.argv[2].split(",") if len(sys.argv) > 2 else [k for k, a in registry.ASSETS.items() if a.is_character and a.owner == 4]
sc, out = bpy.context.scene, []
for i in ids:
    ld = assets.load(i, q, sc.collection)
    for o in ld.root.children_recursive:
        if o.type != "MESH" or not len(o.data.polygons):
            continue
        me = o.data
        n = len(me.polygons)
        N, C, M = np.empty(n * 3, "f"), np.empty(n * 3, "f"), np.empty(n, "i")
        me.polygons.foreach_get("normal", N)
        me.polygons.foreach_get("center", C)
        me.polygons.foreach_get("material_index", M)
        N, C = N.reshape(-1, 3), C.reshape(-1, 3)
        first = np.full((len(me.edges), 2), -1)
        for p in me.polygons:
            for e in p.loop_indices:
                e = me.loops[e].edge_index
                first[e, int(first[e, 0] >= 0)] = p.index
        a, b = first[(first >= 0).all(1)].T
        bad = (N[a] * N[b]).sum(1) < -0.17
        for m in np.unique(M):
            name = me.materials[m].name
            k = bad & (M[a] == m)
            if k.sum() and ("cloth" in name or "knit" in name or "leather" in name):
                at = C[a[k]]
                out.append((int(k.sum()), i, name, np.round(np.median(at, 0), 2).tolist(), np.round(at.max(0) - at.min(0), 2).tolist()))
for x in sorted(out, reverse=True)[:25]:
    print("  %4d folds  %-13s %-26s middle %s  spread %s" % x)
