"""Inside Blender, seconds: height of cloth, packed snow and loose crumbs over garland_point along the last 1.5 m of the slide, landed tree against the trial build.
    python tools/bl.py --label 06rideline assets/06/tools/_rideline.py -- [hero,mid]"""
import os
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

ROOT = Path(os.environ["FILM_ROOT"])
sys.path[:0] = [str(ROOT), str(ROOT / "assets" / "06")]
import tree06 as T

G, u = T.garland()
L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=1))]
q = np.r_[np.arange(0.45 * L[-1], L[-1], 0.25)[-6:-1], L[-1] - np.arange(1.4, 0.0, -0.1)]
q = np.unique(q.round(4))
P = np.stack([np.interp(q, L, G[:, i]) for i in range(3)], 1)
for quality in (sys.argv[1] if len(sys.argv) > 1 else "hero,mid").split(","):
    for where in ("assets", "06_try"):
        f = ROOT / "build" / where / f"PRP_greattree__{quality}.blend"
        if not f.exists():
            continue
        names = ["PRP_greattree_garland", "PRP_greattree_kicker_snow"]
        with bpy.data.libraries.load(str(f), link=False) as (a, b):
            b.objects = [n for n in names if n in a.objects]
        got = {}
        for o, n in zip(b.objects, names):
            me = o.data
            v = np.empty(len(me.vertices) * 3, "f")
            me.vertices.foreach_get("co", v)
            M = np.array(o.matrix_basis)
            v = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
            F = [tuple(p.vertices) for p in me.polygons]
            got[n[14:]] = BVHTree.FromPolygons(v.tolist(), F)
            if n.endswith("snow"):
                l = np.empty(len(me.vertices), "f")
                me.attributes["loose"].data.foreach_get("value", l)
                got["solid"] = BVHTree.FromPolygons(v.tolist(), [p for p in F if l[p[0]] < 0.5])
        print(f"[film] {quality} {where}")
        for p, s in zip(P, q):
            z = {k: (lambda r: "%+6.1f" % (100 * (r[0].z - p[2])) if r[0] else "   -  ")(t.ray_cast(V(p) + V((0, 0, 0.8)), V((0, 0, -1)), 2.0)) for k, t in got.items()}
            print(f"[film]   {s - L[-1]:+.2f} m   cloth {z['garland']}   snow {z['solid']}   with crumbs {z['kicker_snow']}  cm")
