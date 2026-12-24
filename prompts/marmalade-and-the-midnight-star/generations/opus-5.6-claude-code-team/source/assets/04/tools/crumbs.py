"""Every separate piece of cloth and leather with its size and place (a blob hidden in a limb shows up here), then the crumbs: pieces of cloth or skin that hang together over less than 3 cm. python tools/bl.py assets/04/tools/crumbs.py -- [quality] [ids]"""
import sys

import bpy
import numpy as np

from core import assets, registry

q = sys.argv[1] if len(sys.argv) > 1 else "mid"
ids = sys.argv[2].split(",") if len(sys.argv) > 2 else [k for k, a in registry.ASSETS.items() if a.is_character and a.owner == 4]
sc = bpy.context.scene
for i in ids:
    ld = assets.load(i, q, sc.collection)
    out, big = [], {}
    for o in ld.root.children_recursive:
        if o.type != "MESH" or not len(o.data.polygons):
            continue
        me = o.data
        n = len(me.vertices)
        V, E = np.empty(n * 3, "f"), np.empty(len(me.edges) * 2, "i")
        me.vertices.foreach_get("co", V)
        me.edges.foreach_get("vertices", E)
        V, E = V.reshape(-1, 3), E.reshape(-1, 2)
        lab = np.arange(n)
        while True:                                       # smallest index wins, with pointer jumping
            new = lab.copy()
            np.minimum.at(new, E[:, 0], lab[E[:, 1]])
            np.minimum.at(new, E[:, 1], lab[E[:, 0]])
            new = new[new]
            if (new == lab).all():
                break
            lab = new
        mat = np.zeros(n, "i")
        for p in me.polygons:
            mat[list(p.vertices)] = p.material_index
        u, inv = np.unique(lab, return_inverse=True)
        lo, hi = np.full((len(u), 3), 9.0), np.full((len(u), 3), -9.0)
        np.minimum.at(lo, inv, V)
        np.maximum.at(hi, inv, V)
        size = (hi - lo).max(1)
        for k in range(len(u)):
            m = me.materials[mat[np.nonzero(inv == k)[0][0]]].name
            if any(x in m for x in ("cloth", "leather", "plaid", "knit")) and size[k] >= 0.03:
                big.setdefault(m[5:], []).append(f"{size[k]:.2f}@{(lo[k] + hi[k])[0] / 2:+.2f},{(lo[k] + hi[k])[2] / 2:.2f}")
        for k in np.nonzero(size < 0.03)[0]:
            m = me.materials[mat[np.nonzero(inv == k)[0][0]]].name
            if not any(x in m for x in ("glow", "eye", "brass", "bulb", "glass")):
                out.append(f"{o.name.split('_')[-1]}:{m[5:]} {size[k] * 1000:.0f}mm at {np.round((lo[k] + hi[k]) / 2, 2)}")
    print(f"[film] {i:<14} {ld.source}  crumbs {len(out)}  " + "; ".join(out[:9]))
    for m, x in big.items():
        print(f"      {m:<16} {len(x)}: " + " ".join(sorted(x)[:14]))
    for o in [ld.root, *ld.root.children_recursive]:
        bpy.data.objects.remove(o)
