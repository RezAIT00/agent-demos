"""Do the legs come through skirt or coat? Largest distance in mm, per pose of pose_reach.py, on the CPU. Only for those whose legs are hidden in rest; trousers are skipped. python tools/bl.py assets/04/tools/poke.py -- [quality] [ids] [poses]"""
import importlib.util
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from core import assets, registry

q = sys.argv[1] if len(sys.argv) > 1 else "mid"
ids = sys.argv[2].split(",") if len(sys.argv) > 2 else [k for k, a in registry.ASSETS.items() if a.is_character and a.owner == 4]
poses = [int(v) for v in sys.argv[3].split(",")] if len(sys.argv) > 3 else [1, 2, 5]
spec = importlib.util.spec_from_file_location("reach", assets.ROOT / "assets/04/tools/pose_reach.py")
reach = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reach)
sc = bpy.context.scene
for i in ids:
    rig = assets.load(i, q, sc.collection).root
    ob = next((o for o in rig.children_recursive if o.type == "MESH" and o.name.split(".")[0].endswith("_body")), None)
    if ob is None:
        continue
    me = ob.data
    n = len(me.vertices)
    E = np.empty(len(me.edges) * 2, "i")
    me.edges.foreach_get("vertices", E)
    E = E.reshape(-1, 2)
    lab = np.arange(n)
    while True:
        new = lab.copy()
        np.minimum.at(new, E[:, 0], lab[E[:, 1]])
        np.minimum.at(new, E[:, 1], lab[E[:, 0]])
        new = new[new]
        if (new == lab).all():
            break
        lab = new
    F = [tuple(p.vertices) for p in me.polygons]
    of = np.array([lab[f[0]] for f in F])
    V = np.empty(n * 3, "f")
    me.vertices.foreach_get("co", V)
    V = V.reshape(-1, 3)
    me.calc_loop_triangles()
    T3 = np.empty(len(me.loop_triangles) * 3, "i")
    me.loop_triangles.foreach_get("vertices", T3)
    T3 = T3.reshape(-1, 3)
    vol = np.bincount(lab[T3[:, 0]], (V[T3[:, 0]] * np.cross(V[T3[:, 1]], V[T3[:, 2]])).sum(1), n)
    vol[V[:, 2] * 0 + np.bincount(lab, V[:, 2], n) / np.maximum(np.bincount(lab, minlength=n), 1) > 0.62 * rig["film_height"]] = 0      # not the head
    big = vol.argmax()                                                         # the clothed trunk is the piece with the largest volume
    names = [g.name for g in ob.vertex_groups]
    leg = np.zeros(n)
    for v in me.vertices:
        leg[v.index] = sum(g.weight for g in v.groups if names[g.group].startswith(("thigh", "shin")))
    low = V[lab == big][:, 2].min()
    test = np.nonzero((lab != big) & (leg > 0.8) & (V[:, 2] > low + 0.02))[0]
    if not len(test):
        print(f"  {i:13s} no separate legs")
        continue
    res = []
    for p in [0, *poses]:
        rig.animation_data_clear()
        for b in rig.pose.bones:
            b.matrix_basis.identity()
        if p:
            reach.pose(rig, p)
        sc.frame_set(p)
        ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
        m = ev.data
        X = np.empty(len(m.vertices) * 3, "f")
        m.vertices.foreach_get("co", X)
        X = X.reshape(-1, 3)
        if len(X) != n:
            res.append("other mesh")
            continue
        T = BVHTree.FromPolygons([Vector(x) for x in X], [F[k] for k in np.nonzero(of == big)[0]])
        out = []
        for k in test:
            hit, nr, _, d = T.find_nearest(Vector(X[k]))
            out.append(d if (Vector(X[k]) - hit).dot(nr) > 0 else 0.0)
        if p == 0:
            if sum(o > 0.003 for o in out):
                break                                                          # trousers: these are boots, not hidden legs
            continue
        res.append(f"pose {p}: {1000 * max(out):4.0f} mm, {sum(o > 0.003 for o in out)} of {len(test)}")
    if res:
        print(f"  {i:13s} " + "   ".join(res))
