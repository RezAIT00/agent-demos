"""Gate B2 in numbers: faces lying twice in one place, parts that touch nothing, and open backs that somebody can see.

    python tools/bl.py assets/05/tools/audit05.py -- [--dev] [--quality hero] [names]        no graphics card; writes build/tmp05/audit_<name>.npz, then   python assets/05/tools/audit05.py loose
1 doubled: a ray from 10 mm above a triangle meets another parallel surface of another colour or material within 0.6 mm of it (they would flicker).
2 open backs: 40,000 rays from outside at each asset; share of first hits on the back of a face, by object and material.
3 loose: needs scipy, so it runs outside of Blender: all triangles are sampled every 6 cm, cells of 9 cm that touch are one piece; pieces that do not reach the ground piece are listed."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
TMP = ROOT / "build" / "tmp05"
NAMES = "ENV_gate ENV_clocktower ENV_bakery ENV_square ENV_mainstreet ENV_village SET_windowsill".split()


def loose():
    import numpy as np
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    rng = np.random.default_rng(1)
    for f in sorted(TMP.glob("audit_*.npz")):
        z = np.load(f, allow_pickle=True)
        T, O, names = z["T"], z["O"], z["names"]
        ar = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1) / 2
        far = np.sqrt(((T - np.roll(T, 1, axis=1)) ** 2).sum(2)).max(1)
        n = np.maximum(np.ceil(ar / 0.0036 * 1.5), np.ceil(far / 0.03)).astype(int) + 3                 # long thin triangles too: ropes, chains
        idx = np.repeat(np.arange(len(T)), n)
        u, v = rng.random(len(idx)), rng.random(len(idx))
        s = u + v > 1
        u[s], v[s] = 1 - u[s], 1 - v[s]
        first = np.r_[0, np.cumsum(n)[:-1]]                                                     # the three corners always
        for k, (a, b) in enumerate(((0, 0), (1, 0), (0, 1))):
            u[first + k], v[first + k] = a, b
        P = T[idx, 0] + (T[idx, 1] - T[idx, 0]) * u[:, None] + (T[idx, 2] - T[idx, 0]) * v[:, None]
        c = 0.09
        C = np.floor(P / c).astype(np.int64)
        C -= C.min(0) - 1
        S = C.max(0) + 2
        key = (C[:, 0] * S[1] + C[:, 1]) * S[2] + C[:, 2]
        cell, inv = np.unique(key, return_inverse=True)
        A, Bk = [], []
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    o = (dx * S[1] + dy) * S[2] + dz
                    if o <= 0:
                        continue
                    j = np.searchsorted(cell, cell + o)
                    ok = (j < len(cell)) & (cell[np.minimum(j, len(cell) - 1)] == cell + o)
                    A.append(np.flatnonzero(ok)), Bk.append(j[ok])
        A, Bk = np.concatenate(A), np.concatenate(Bk)
        nc, lab = connected_components(coo_matrix((np.ones(len(A), "i1"), (A, Bk)), shape=(len(cell),) * 2), directed=False)
        pl = lab[inv]
        size = np.bincount(pl, minlength=nc)
        lo = np.full(nc, 1e9)
        np.minimum.at(lo, pl, P[:, 2])
        big = np.argsort(-size)
        O = O.astype(int)
        print(f"{f.stem[6:]}: {len(T)} triangles, {nc} separate pieces; biggest {size[big[0]] / size.sum():.1%}")
        shown = 0
        for k in big[1:]:
            m = np.flatnonzero(pl == k)
            p = P[m]
            who = np.unique(O[idx[m]], return_counts=True)
            q = p.mean(0)
            print(f"    at ({q[0]:7.2f},{q[1]:7.2f},{q[2]:6.2f})  size {np.round(np.ptp(p, axis=0), 2)}  lowest {lo[k]:.2f}  {', '.join(str(names[i]) for i in who[0][np.argsort(-who[1])][:3])}")
            shown += 1
            if shown >= int(sys.argv[2] if len(sys.argv) > 2 else 40):
                print(f"    ... {nc - 1 - shown} more")
                break


if len(sys.argv) > 1 and sys.argv[1] == "loose":
    loose()
    raise SystemExit

import importlib  # noqa: E402
from collections import Counter  # noqa: E402

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector as V  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

from core import assets  # noqa: E402

args = sys.argv[1:]
dev, args = "--dev" in args, [x for x in args if x != "--dev"]
q = args[args.index("--quality") + 1] if "--quality" in args else "hero"
want = [x for x in args if x in NAMES] or NAMES
sys.path.insert(0, str(ROOT / "assets" / "05" / ("dev" if dev else "")))
TMP.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(3)
for name in want:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    if dev:
        importlib.import_module(name).build(q)
    else:
        assets.load(name, q, sc.collection)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    cache, T, O, names, tint = {}, [], [], [], []
    for i in dg.object_instances:
        o = i.object
        if o.type != "MESH":
            continue
        k = o.data.as_pointer()
        if k not in cache:
            me = o.data
            me.calc_loop_triangles()
            v, t, m = np.empty(len(me.vertices) * 3, "f"), np.empty(len(me.loop_triangles) * 3, "i"), np.empty(len(me.loop_triangles), "i")
            me.vertices.foreach_get("co", v), me.loop_triangles.foreach_get("vertices", t), me.loop_triangles.foreach_get("material_index", m)
            c = np.zeros((len(me.vertices), 4), "f")
            if "tint" in me.attributes and me.attributes["tint"].domain == "POINT":
                me.attributes["tint"].data.foreach_get("color", c.ravel()) if False else None
                buf = np.empty(len(me.vertices) * 4, "f")
                me.attributes["tint"].data.foreach_get("color", buf)
                c = buf.reshape(-1, 4)
            t = t.reshape(-1, 3)
            cache[k] = v.reshape(-1, 3)[t], m, [s.name.replace("V05_", "") if s else "?" for s in me.materials] or ["?"], c[t[:, 0], :3]
        tri, m, mats, c = cache[k]
        if not len(tri):
            continue
        M = np.array(i.matrix_world)
        T.append(tri @ M[:3, :3].T + M[:3, 3])
        base = len(names)
        host = i.parent.name if i.is_instance and i.parent else o.name
        names += [f"{host.replace(name + '_', '')}/{x}" for x in mats]
        O.append(base + np.clip(m, 0, len(mats) - 1))
        tint.append(c)
    T, O, tint = np.concatenate(T).astype("f"), np.concatenate(O), np.concatenate(tint)
    G, GO = T, O
    if name == "ENV_village":                                                  # fences and hedges stand on the ground of 06
        before = set(bpy.data.objects)
        assets.load("ENV_terrain", "mid", sc.collection)
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        for o in set(bpy.data.objects) - before:
            if o.type == "MESH" and "terrain" in o.name.lower():
                me = o.evaluated_get(dg).data
                me.calc_loop_triangles()
                v, t = np.empty(len(me.vertices) * 3, "f"), np.empty(len(me.loop_triangles) * 3, "i")
                me.vertices.foreach_get("co", v), me.loop_triangles.foreach_get("vertices", t)
                M = np.array(o.matrix_world)
                g = (v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3])[t.reshape(-1, 3)]
                g = g[(np.abs(g[:, 0, :2] - (0, -20)) < 95).all(1)]
                G, GO = np.concatenate([G, g.astype("f")]), np.concatenate([GO, np.full(len(g), len(names))])
        names.append("terrain")
    np.savez(TMP / f"audit_{name}.npz", T=G, O=GO, names=np.array(names, object))
    tree = BVHTree.FromPolygons(T.reshape(-1, 3).tolist(), np.arange(len(T) * 3).reshape(-1, 3).tolist(), all_triangles=True)
    N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    ar = np.linalg.norm(N, axis=1) / 2
    N /= np.maximum(ar * 2, 1e-12)[:, None]
    # 1 doubled
    sel = np.flatnonzero(ar > 4e-4)
    if len(sel) > 400000:
        sel = rng.choice(sel, 400000, replace=False, p=ar[sel] / ar[sel].sum())
    two, where = Counter(), {}

    def free(p, n):
        """Can this point be seen from 0.6 m away, straight or from two sides?"""
        t = np.cross(n, (0.3, 0.2, 0.93))
        t /= np.linalg.norm(t)
        for e in (n, n + 0.8 * t, n - 0.8 * t):
            e = e / np.linalg.norm(e)
            if tree.ray_cast(V(p + n * 0.003), V(e), 0.6)[0] is None:
                return True
        return False
    for i in sel:
        w = rng.dirichlet((1.5, 1.5, 1.5))
        p, n = w @ T[i], N[i]
        o = p + n * 0.010
        for _ in range(3):
            h = tree.ray_cast(V(o), V(-n), 0.0106 + (p - o) @ -n - 0.010 + 0.0)
            if h[0] is None:
                break
            j = h[2]
            d = (A_ := np.array(h[0])) - p
            if j != i and not free(p, n):
                break                                                      # covered by something in front of it: nobody can see the flicker
            if j != i and abs(d @ n) < 0.0006 and N[j] @ n > 0.999 and (names[O[i]] != names[O[j]] or abs(tint[i] - tint[j]).max() > 0.02):
                k = tuple(sorted((names[O[i]], names[O[j]])))
                two[k] += float(ar[i])
                where.setdefault(k, tuple(np.round(p, 2)))
                break
            o = A_ - n * 2e-5
    print(f"[film] {name} ({q}): {len(T)} triangles; doubled faces: {len(two)} pairs of materials, {sum(two.values()):.2f} m2")
    for k, v in two.most_common(14):
        print(f"[film]    doubled {v:7.3f} m2  {k[0]}  +  {k[1]}   e.g. at {tuple(float(x) for x in where[k])}")
    # 2 open backs, seen from outside
    lo, hi = np.percentile(T.reshape(-1, 3), 0.5, axis=0), np.percentile(T.reshape(-1, 3), 99.5, axis=0)
    back, seen, spot = Counter(), Counter(), {}
    inside = name == "SET_windowsill"
    for _ in range(60000 if len(T) > 300000 else 40000):
        i = int(rng.integers(len(T)))
        g = T[i].mean(0)
        a, e = rng.random() * 2 * np.pi, np.radians(rng.uniform(2, 75))
        d = np.array((np.cos(a) * np.cos(e), np.sin(a) * np.cos(e), np.sin(e)))
        o = np.array((rng.uniform(-1.5, 1.5), rng.uniform(0.5, 3.5), rng.uniform(-0.3, 1.2))) if inside else g + d * 200.0
        if o[2] < 0.3 and not inside:
            continue
        r = g - o
        h = tree.ray_cast(V(o), V(r / np.linalg.norm(r)))
        if h[0] is None:
            continue
        j = h[2]
        k = names[O[j]]
        seen[k] += 1
        if N[j] @ r > 0.05 * np.linalg.norm(r):
            back[k] += 1
            spot.setdefault(k, tuple(np.round(np.array(h[0]), 2)))
    print(f"[film] {name}: backs seen from outside {sum(back.values()) / max(1, sum(seen.values())):.2%} of rays")
    for k, v in back.most_common(14):
        print(f"[film]    back {v:5d} of {seen[k]:5d}  {k}   e.g. at {tuple(float(x) for x in spot[k])}")
