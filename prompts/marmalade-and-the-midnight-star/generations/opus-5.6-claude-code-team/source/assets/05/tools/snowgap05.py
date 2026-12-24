"""Does the snow lie on what is under it? Every piece of snow of my built houses against everything else of the same asset.

    python tools/bl.py --label 05snow assets/05/tools/snowgap05.py -- mid ENV_mainstreet,ENV_village,ENV_bakery,ENV_clocktower,ENV_gate,ENV_square [dev]

A folder name at the end (dev, dev2 ..) checks what is not landed yet. Two numbers for each piece (faces of one snow material that hang together):
  rim    highest free gap along its open edge: distance from a point of the edge to the nearest surface under it, 0 where the edge lies inside the roof
  touch  smallest gap of the whole piece: more than 0 means that it touches nothing
FAIL: rim over 3 cm, where a roof lies within 1.2 m straight below the point (an eave that hangs out over the wall has none), or touch over 3 cm.
SEEN lists the pieces whose gap can be looked at from outside; the others lie covered under a lip."""
import importlib
import math
import sys
import time
from pathlib import Path
from types import SimpleNamespace

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from core import assets

q, names, trial = sys.argv[1], sys.argv[2].split(","), sys.argv[3] if len(sys.argv) > 3 else ""
if trial:
    sys.path.insert(0, str(Path(assets.ROOT) / "assets" / "05" / trial))
    bpy.ops.wm.read_factory_settings(use_empty=True)
LIMIT, DOWN = 0.03, Vector((0, 0, -1))
t0, bad, pieces, worst = time.time(), 0, 0, []
shown = {}                                                      # pieces with a gap over the limit that can be seen from outside: largest seen gap, free directions of 60, place
SKY = [Vector((math.cos(2.39996 * k) * math.sqrt(1 - z * z), math.sin(2.39996 * k) * math.sqrt(1 - z * z), z)) for k in range(60) for z in (-0.3 + 1.28 * (k + 0.5) / 60,)]
for a in names:
    if trial:                                                       # not landed yet: built from assets/05/<folder>, in memory
        col = importlib.import_module(a).build(q)
        if col.name not in bpy.context.scene.collection.children:
            bpy.context.scene.collection.children.link(col)
        bpy.context.view_layer.update()
        far = [o for o in col.all_objects if o.matrix_world.translation.length > 1]
        print(f"[film] {a}: built from {trial}, {len(far)} of {len(col.all_objects)} objects stand away from the origin")
        dst = SimpleNamespace(objects=list(col.all_objects))
    else:
        f = Path(assets.ROOT) / "build" / "assets" / f"{a}__{q}.blend"
        with bpy.data.libraries.load(str(f)) as (src, dst):
            dst.objects = list(src.objects)
        for o in dst.objects:                                       # an object that is only loaded has no place yet: until 22 Dec 23:00 all houses stood at the origin here, inside each other, and hid each other's gaps
            if o:
                bpy.context.scene.collection.objects.link(o)
        bpy.context.view_layer.update()
        far = [o for o in dst.objects if o and o.matrix_world.translation.length > 1]
        print(f"[film] {a}: landed file, {len(far)} of {len(dst.objects)} objects stand away from the origin")
    for o in [o for o in dst.objects if o and o.type == "MESH" and "_part_" not in o.name and len(o.data.polygons)]:
        me = o.data
        snowy = [i for i, m in enumerate(me.materials) if m and any(k in m.name.lower() for k in ("roofsnow", "seatsnow", "_snow", "snow_"))]
        if not snowy:
            continue
        mi = np.empty(len(me.polygons), int)
        me.polygons.foreach_get("material_index", mi)
        S = np.isin(mi, snowy)
        if S.all():
            continue
        co = [v.co for v in me.vertices]
        first = {}                                                  # the top of the snow and its lip are two meshes that meet point for point: joined here, or their seam counts as an open edge
        same = [first.setdefault((round(c.x, 3), round(c.y, 3), round(c.z, 3)), i) for i, c in enumerate(co)]
        polys = [tuple(p.vertices) if not s else tuple(same[i] for i in p.vertices) for p, s in zip(me.polygons, S)]
        tree = BVHTree.FromPolygons(co, [p for p, s in zip(polys, S) if not s])
        up, count = {}, {}                                          # union-find over the vertices, edges with their number of faces

        def root(i):
            while up[i] != i:
                up[i] = up[up[i]]
                i = up[i]
            return i
        for p, s in zip(polys, S):
            if not s:
                continue
            for i in p:
                up.setdefault(i, i)
            for i, j in zip(p, p[1:] + p[:1]):
                if i == j:
                    continue
                up[root(i)] = root(j)
                e = (min(i, j), max(i, j))
                count[e] = count.get(e, 0) + 1
        rim = {i for e, n in count.items() if n == 1 for i in e}

        def gap(i):
            hit, nor, _, d = tree.find_nearest(co[i])
            return 0.0 if hit is None or (co[i] - hit).dot(nor) <= 0 else d

        def above(i):
            """The same, but only where the surface lies under the point: a lip that hangs down past the edge of the roof has it above or beside itself, and that is right."""
            hit, nor, _, d = tree.find_nearest(co[i])
            return 0.0 if hit is None or (co[i] - hit).dot(nor) <= 0 or (co[i] - hit).z < 0.5 * d else d
        groups = {}
        for i in up:
            groups.setdefault(root(i), []).append(i)
        for g in groups.values():
            pts = [co[i] for i in g]
            if max(p.z for p in pts) < 1.6 and a in ('ENV_mainstreet', 'ENV_village', 'ENV_bakery'):      # a bank on the ground, no roof
                continue
            pieces += 1
            size = max(max(p[k] for p in pts) - min(p[k] for p in pts) for k in range(3))
            touch = 1e9
            for i in g:
                touch = min(touch, gap(i))
                if touch <= 0:
                    break
            over = [(above(i), i) for i in g if i in rim and tree.ray_cast(co[i] + Vector((0, 0, 0.002)), DOWN, 1.2)[0] is not None]
            r = max(over, default=(0.0, g[0]))
            if max(r[0], touch) > LIMIT:                            # does it lie on other snow, or on another object of the asset (a figure on a pier)?
                own = set(g)
                C, F_ = [], []
                for o2 in dst.objects:
                    if o2 and o2.type == "MESH" and "_part_" not in o2.name and (o2 is o or (o2.matrix_world.translation - o.matrix_world.translation).length < 12.0):
                        M = o.matrix_world.inverted() @ o2.matrix_world
                        k0 = len(C)
                        if o2 is o:
                            C += co
                            F_ += [tuple(k0 + i for i in p) for p in polys if p[0] not in own]
                        else:
                            C += [M @ v.co for v in o2.data.vertices]
                            F_ += [tuple(k0 + i for i in p.vertices) for p in o2.data.polygons]
                every = BVHTree.FromPolygons(C, F_)

                def rest(i):
                    hit, nor, _, d = every.find_nearest(co[i])
                    return 0.0 if hit is None or (co[i] - hit).dot(nor) <= 0 or (co[i] - hit).z < 0.5 * d else d
                over = [(min(rest(i), v), i) for v, i in over]
                r = max(over, default=(0.0, g[0]))
                touch = min(touch, min(every.find_nearest(co[i])[3] for i in g))
                # can anybody see it? 60 directions over the upper half and a little below; free = no snow, roof or anything else of the asset within 6 m (the snow of its own piece counts as cover too)
                whole = BVHTree.FromPolygons(C, F_ + [p for p in polys if p[0] in own]) if any(v > LIMIT for v, i in over) else None
                for v, i in over:
                    if v > LIMIT:
                        free = sum(whole.ray_cast(co[i] + d * 0.012, d, 6.0)[0] is None for d in SKY)
                        if free >= 3 and v > shown.get((a, o.name, root(i)), (0,))[0]:
                            shown[(a, o.name, root(i))] = (v, free, [round(c, 2) for c in co[i]])
            worst.append((max(r[0], touch), a, o.name, r[0], touch, size, [round(v, 2) for v in co[r[1]]], len(over)))
    for o in dst.objects:
        if o:
            bpy.data.objects.remove(o)
    print(f"[film] {a}: {pieces} pieces so far, {time.time() - t0:.0f} s")
worst.sort(reverse=True, key=lambda w: w[0])
for w, a, n, r, t, s, at, k in worst:
    if w > LIMIT:
        bad += 1
        if bad <= 60:
            print(f"[film]   FAIL {n}: rim {r * 100:.1f} cm, touch {t * 100:.1f} cm, piece {s:.2f} m, at {at}, {k} rim points over a roof")
print(f"[film]   {'PASS' if not bad else 'FAIL'}: {pieces} pieces of snow, {bad} over {LIMIT * 100:.0f} cm; the best of the rest {max((w[0] for w in worst if w[0] <= LIMIT), default=0) * 100:.1f} cm")
print(f"[film]   SEEN: {len(shown)} of these {bad} can be seen from outside (3 or more of 60 directions free)")
for (a, n, _), (v, free, at) in sorted(shown.items(), key=lambda t: -t[1][0]):
    print(f"[film]   SEEN {n}: {v * 100:.1f} cm at {at}, {free} of 60 directions free")
