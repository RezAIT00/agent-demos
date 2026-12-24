"""Where does the lens come close to the village? For every shot rays go through the real camera path (shots/<shot>/camera.py) at my built surfaces.

    python tools/bl.py assets/05/tools/near05.py -- [quality] [every n-th frame]        no graphics card
People, tree, ground of others are left out, so every share is an upper limit. Listed: moments when village surfaces nearer than 5 m fill more than a third of the picture, and which surfaces those are.
Writes assets/05/near.json."""
import importlib
import json
import sys
from collections import Counter
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

from core import assets

Q, STEP = sys.argv[1] if len(sys.argv) > 1 else "mid", int(sys.argv[2]) if len(sys.argv) > 2 else 3
ROOT, NEAR, SHARE = Path(assets.ROOT), 5.0, 1 / 3
NX, NY, ASPECT = 60, 25, 2.388


def scene_tree(names):
    """BVH over all triangles, and for each triangle its asset, object and material."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    col = {n: assets.load(n, Q, bpy.context.scene.collection).collection for n in names}
    bpy.context.view_layer.update()
    whose = {o.name: n for n, c in col.items() for o in c.all_objects}
    dg = bpy.context.evaluated_depsgraph_get()
    cache, T, O, names = {}, [], [], []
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
            cache[k] = v.reshape(-1, 3)[t.reshape(-1, 3)], m, [s.name if s else "?" for s in me.materials] or ["?"]
        tri, m, mats = cache[k]
        if not len(tri):
            continue
        M = np.array(i.matrix_world)
        T.append(tri @ M[:3, :3].T + M[:3, 3])
        host = i.parent.name if i.is_instance and i.parent else o.name
        base = len(names)
        names += [(whose.get(host, "?"), host, x.replace("V05_", "")) for x in mats]
        O.append(base + np.clip(m, 0, len(mats) - 1))
    T, O = np.concatenate(T), np.concatenate(O)
    return BVHTree.FromPolygons(T.reshape(-1, 3).tolist(), np.arange(len(T) * 3).reshape(-1, 3).tolist(), all_triangles=True), O, names


def rays(mv, i):
    f = mv.fwd[i]
    r = np.cross(f, (0, 0, 1.0))
    r /= np.linalg.norm(r)
    u = np.cross(r, f)
    x, y = np.meshgrid((np.arange(NX) + 0.5) / NX - 0.5, (np.arange(NY) + 0.5) / NY - 0.5)
    k = 36.0 / mv.lens[i]
    d = f + (x.ravel() * k)[:, None] * r + (y.ravel() * k / ASPECT)[:, None] * u
    return d


found = {}
for names, shots in ((("ENV_village", "ENV_mainstreet", "ENV_square", "ENV_bakery", "ENV_clocktower", "ENV_gate"), [p.parent.name for p in sorted(ROOT.glob("shots/SH*/camera.py")) if p.parent.name not in ("SH150B", "SH160")]), (("SET_windowsill",), ["SH150B"])):
    tree, O, own = scene_tree(names)
    for s in shots:
        cam = importlib.import_module(f"shots.{s}.camera")
        try:
            mv = cam.move()
        except Exception as e:                                          # some cameras want more than their own file
            print(f"[film] {s}: {e!r}, not measured")
            continue
        rows = []
        for i in range(0, len(mv.pos), STEP):
            D = rays(mv, i)
            c, far, sharp = Counter(), {}, 0
            for d in D:
                n = float(np.linalg.norm(d))
                hit = tree.ray_cast(V(mv.pos[i]), V(d / n), 60.0)
                if hit[0] is not None and hit[3] < NEAR:
                    k = own[O[hit[2]]]
                    c[k] += 1
                    far[k] = min(far.get(k, 99), hit[3])
            t = sum(c.values()) / len(D)
            rows.append((mv.first + i, t, {" / ".join(k): (round(v / len(D), 3), round(far[k], 2)) for k, v in c.most_common(6)}))
        over = [r for r in rows if r[1] > SHARE]
        top = max(rows, key=lambda r: r[1])
        found[s] = dict(highest=dict(frame=top[0], share=round(top[1], 3), what=top[2]), over=[dict(frame=f, share=round(t, 3), what=w) for f, t, w in over])
        spans = []
        for f, *_ in over:
            if spans and f - spans[-1][1] <= STEP:
                spans[-1][1] = f
            else:
                spans.append([f, f])
        found[s]["spans"] = spans
        print(f"[film] {s}: highest {top[1]:.0%} at f{top[0]}; over a third: {spans or 'never'}" + ("" if spans or top[1] < 0.05 else "; there: " + ", ".join(f"{k} {v:.0%} from {d:.1f} m" for k, (v, d) in top[2].items())))
        for a, b in spans:
            tot = Counter()
            near = {}
            sel = [r for r in over if a <= r[0] <= b]
            for _, _, w in sel:
                for k, (v, d) in w.items():
                    tot[k] += v / len(sel)
                    near[k] = min(near.get(k, 99), d)
            for k, v in tot.most_common(6):
                print(f"[film]      f{a}-{b}  {v:5.1%}  from {near[k]:.2f} m  {k}")
(ROOT / "assets" / "05" / "near.json").write_text(json.dumps(found, indent=1), encoding="utf-8")
