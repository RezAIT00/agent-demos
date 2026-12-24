"""Which separate pieces look inwards (fur would grow into the body, bumps become dents)? Sign of their volume. Right as it is: the pouch CAST_mouth_6A1C26, it looks into the mouth. python tools/bl.py assets/04/tools/outward.py -- [quality, mid+ = trial builds] [ids]"""
import sys

import bpy
import numpy as np

from core import assets, registry

q = sys.argv[1] if len(sys.argv) > 1 else "mid"
ids = sys.argv[2].split(",") if len(sys.argv) > 2 else [k for k, a in registry.ASSETS.items() if a.is_character and a.owner == 4]
if q.endswith("+"):                                                            # my trial builds (trybuild.py) instead of the real ones, those that exist
    q, real, TRY = q.rstrip("+"), assets.pick, assets.ROOT / "build" / "04_try"
    ids = [i for i in ids if (TRY / f"{i}__{q}.blend").exists()]
    assets.pick = lambda i, quality: (TRY / f"{i}__{quality}.blend", quality)
sc = bpy.context.scene
for i in ids:
    ld = assets.load(i, q, sc.collection)
    bad, closed, opened = {}, 0, {}
    for o in ld.root.children_recursive:
        if o.type != "MESH" or not len(o.data.polygons):
            continue
        me = o.data
        n = len(me.vertices)
        V, E = np.empty(n * 3, "f"), np.empty(len(me.edges) * 2, "i")
        me.vertices.foreach_get("co", V)
        me.edges.foreach_get("vertices", E)
        V, E = V.reshape(-1, 3).astype("d"), E.reshape(-1, 2)
        lab = np.arange(n)
        while True:
            new = lab.copy()
            np.minimum.at(new, E[:, 0], lab[E[:, 1]])
            np.minimum.at(new, E[:, 1], lab[E[:, 0]])
            new = new[new]
            if (new == lab).all():
                break
            lab = new
        me.calc_loop_triangles()
        T = np.empty(len(me.loop_triangles) * 3, "i")
        me.loop_triangles.foreach_get("vertices", T)
        T = T.reshape(-1, 3)
        M = np.empty(len(me.loop_triangles), "i")
        me.loop_triangles.foreach_get("material_index", M)
        use = np.zeros(len(me.edges), "i")
        LE = np.empty(len(me.loops), "i")
        me.loops.foreach_get("edge_index", LE)
        np.add.at(use, LE, 1)
        rim = set(np.unique(lab[E[use == 1, 0]]))
        for c in np.unique(lab[T[:, 0]]):
            t = T[lab[T[:, 0]] == c]
            P = V[t] - V[t].reshape(-1, 3).mean(0)
            vol = float(np.einsum("ij,ij->", P[:, 0], np.cross(P[:, 1], P[:, 2])) / 6)
            mat = me.materials[int(np.bincount(M[lab[T[:, 0]] == c]).argmax())]
            key = f"{o.name}/{mat.name if mat else '-'}"
            if c in rim:
                opened.setdefault(key, []).append(vol < 0)
            else:
                closed += 1
                if vol < 0:
                    bad.setdefault(key, []).append(len(t))
    print(f"  {i:14s} {closed} closed pieces, inwards: {({k: len(v) for k, v in bad.items()}) or 'none'}   open: {({k: f'{sum(v)}/{len(v)} neg' for k, v in opened.items() if sum(v)}) or 'fine'}")
