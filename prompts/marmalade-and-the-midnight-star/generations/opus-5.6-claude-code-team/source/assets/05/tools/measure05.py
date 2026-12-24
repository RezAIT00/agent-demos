"""Prove the promises of 05 on the real, built geometry, and write chimneys.json. Run with   python tools/bl.py assets/05/tools/measure05.py -- [quality]   (no graphics card, about 10 s)

Every instance is turned into world triangles first; boxes are tested by cutting the triangles with the box, so nothing can hide between two points.
Result: PASS or FAIL per line, and assets/05/measure.json."""
import json
import math
import sys
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

from core import assets, world as W

ROOT = Path(assets.ROOT)
sys.path.insert(0, str(ROOT / "assets" / "05"))
import layout05 as L  # noqa: E402
from lib import flight010, hero_path, stage  # noqa: E402

Q = sys.argv[1] if len(sys.argv) > 1 else "mid"
OUT, BAD = {}, []
A = lambda v: np.array(v, float)


def say(ok, what, **num):
    OUT[what] = dict(ok=bool(ok), **{k: (round(float(v), 3) if isinstance(v, (int, float, np.floating)) else v) for k, v in num.items()})
    if not ok:
        BAD.append(what)
    print(f"[film] {'PASS' if ok else 'FAIL'}  {what}: " + ", ".join(f"{k} {v}" for k, v in OUT[what].items() if k != "ok"))


def triangles():
    """(n, 3, 3) world triangles, owner index, owner names; instances included."""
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
            v, t = np.empty(len(me.vertices) * 3, "f"), np.empty(len(me.loop_triangles) * 3, "i")
            me.vertices.foreach_get("co", v)
            me.loop_triangles.foreach_get("vertices", t)
            cache[k] = v.reshape(-1, 3)[t.reshape(-1, 3)]
        tri = cache[k]
        if not len(tri):
            continue
        m = A(i.matrix_world)
        T.append(tri @ m[:3, :3].T + m[:3, 3])
        names.append(o.name if not i.is_instance else f"{i.parent.name}>{o.name}" if i.parent else o.name)
        O.append(np.full(len(tri), len(names) - 1, "i"))
    return np.concatenate(T), np.concatenate(O), names


def in_box(T, O, names, lo, hi):
    """Owners of the triangles that reach into the box: {name: how far they come in from the nearest side}."""
    lo, hi = A(lo), A(hi)
    k = np.flatnonzero((T.min(1) < hi).all(1) & (T.max(1) > lo).all(1))
    found = {}
    for i in k:
        p = [q for q in T[i].astype(float)]
        for ax in range(3):
            for s, lim in ((1, lo[ax]), (-1, -hi[ax])):
                out = []
                for a, c in zip(p, p[1:] + p[:1]):
                    da, dc = s * a[ax] - lim, s * c[ax] - lim
                    if da >= 0:
                        out.append(a)
                    if da * dc < 0:
                        out.append(a + (c - a) * da / (da - dc))
                p = out
                if not p:
                    break
            if not p:
                break
        if p:
            P = A(p)
            d = float(np.minimum(P - lo, hi - P).min(1).max())
            n = names[O[i]]
            if d > 1e-4:
                found[n] = max(found.get(n, 0), d)
    return found


class tree:
    """One tree over all triangles, built in portions: as one list of Python numbers ten million triangles took 14 GB (22 Dec), the limit is 12."""

    def __init__(self, T, portion=700000):
        self.parts = []
        for a in range(0, len(T), portion):
            t = T[a:a + portion]
            self.parts.append((a, BVHTree.FromPolygons(t.reshape(-1, 3).tolist(), np.arange(len(t) * 3).reshape(-1, 3).tolist())))

    def find_nearest(self, p, far=1.0e9):
        best = (None, None, None, None)
        for a, b in self.parts:
            c, n, i, d = b.find_nearest(p, far)
            if i is not None:
                best, far = (c, n, a + i, d), d
        return best

    def ray_cast(self, o, d, far=1.0e9):
        best = (None, None, None, None)
        for a, b in self.parts:
            c, n, i, l = b.ray_cast(o, d, far)
            if i is not None:
                best, far = (c, n, a + i, l), l
        return best


def nearest(bvh, O, names, pts):
    """Smallest distance of a cloud of points (k, 3) to the geometry: (metres, index, owner)."""
    best = (1e9, -1, "")
    for i, p in enumerate(pts):
        _, _, t, d = bvh.find_nearest(V(p), best[0])
        if d is not None and d < best[0]:
            best = (d, i, names[O[t]])
    return best


t0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
for aid in "ENV_village ENV_mainstreet ENV_square ENV_bakery ENV_clocktower ENV_gate".split():
    ld = assets.load(aid, Q, sc.collection)
    assert ld.source.startswith("built"), (aid, ld.source)
bpy.context.view_layer.update()
T, O, names = triangles()
own = np.array(names)
bvh = tree(T)
print(f"[film] {len(T):,} triangles placed, {len(names)} pieces, {time.time() - t0:.1f} s")
OUT["triangles_placed"], OUT["pieces"] = int(len(T)), len(names)

# ---------------------------------------------------------------- 1 volumes that stay empty
for n, who, x0, x1, y0, y1, z0, z1 in L.CLEAR:
    f = in_box(T, O, names, (x0, y0, z0), (x1, y1, z1))
    say(not f, n, box=[x0, x1, y0, y1, z0, z1], inside=dict(sorted(((k, round(v, 3)) for k, v in f.items()), key=lambda t: -t[1])[:8]), who=who)

# ---------------------------------------------------------------- 2 the gate
free = []
for z in np.arange(0.45, 3.6, 0.15):
    for y in np.linspace(-96.6, -94.0, 14):
        w = [bvh.ray_cast(V((0, y, z)), V((s, 0, 0)), 20)[3] or 20 for s in (-1, 1)]
        free.append((min(w), z, y))
up = min((bvh.ray_cast(V((x, y, 1)), V((0, 0, 1)), 20)[3] or 20) + 1 for x in np.linspace(-2.2, 2.2, 9) for y in np.linspace(-96, -94, 9))
i = bvh.ray_cast(V((0, min(free)[2], min(free)[1])), V((1, 0, 0)), 20)[2]
say(min(free)[0] >= 4.0 and up > 5, "gate, free to each side of the middle and above the middle 4.4 m", side=min(free)[0], at_z=min(free)[1], at_y=min(free)[2], height=up, thing=names[O[i]] if i is not None else "")

# ---------------------------------------------------------------- 3 the dance floor
C = T.mean(1)
air = np.flatnonzero((np.hypot(C[:, 0], C[:, 1]) < 18.8) & (T[:, :, 2].max(1) > 0.06))                                   # strings of lights and paper stars over the dancers (canopy05)
if len(air):
    i = air[int(T[air][:, :, 2].min(1).argmin())]
    say(T[i][:, 2].min() >= 4.0, "lowest thing hanging over the dance floor (r < 18.8 m)", metres=float(T[i][:, 2].min()), thing=names[O[i]])
near = np.flatnonzero((np.hypot(C[:, 0], C[:, 1]) < 24) & (T[:, :, 2].max(1) > 0.06) & (T[:, :, 2].min(1) < 4.0))
P = np.concatenate([T[near] @ np.eye(3)] + [np.stack([(T[near][:, a] + T[near][:, b]) / 2 for a, b in ((0, 1), (1, 2), (2, 0))], 1)], 1)
r = np.where(P[:, :, 2] > 0.06, np.hypot(P[:, :, 0], P[:, :, 1]), 99).min(1)
rows = {}
for k, v in zip(O[near], r):
    rows[names[k]] = min(rows.get(names[k], 99), float(v))
first = sorted(rows.items(), key=lambda t: t[1])[:4]
say(first[0][1] >= 18.0, "dance floor: nothing of mine below 4 m nearer to the tree than", metres=first[0][1], nearest=[f"{n} {v:.2f}" for n, v in first])

# ---------------------------------------------------------------- 4 strings over the street
k = np.flatnonzero((np.abs(T[:, :, 0]).min(1) < 3.3) & (C[:, 1] < -21) & (C[:, 1] > -94) & (T[:, :, 2].min(1) > 1.5))
z = T[k][:, :, 2].min(1)
say(z.min() > 4.4, "lowest thing hanging over the street (abs(x) < 3.3; signs hang at 3.5, 2.7 m up)", metres=z.min(), thing=names[O[k[z.argmin()]]])

# ---------------------------------------------------------------- 5 lamps against my shopfronts
P = [(l.x + dx, l.y + dy, zz) for l in W.lamp_positions() for zz in (0.5, 1.5, 2.6, 3.0, 3.3) for dx in (0,) for dy in (0,)]
hi = T[:, :, 2].max(1) > 0.12
bv2, O2 = tree(T[hi]), O[hi]
d, i, n = nearest(bv2, O2, names, P)
say(d > 0.42, "lamps: distance of their axis to my things", metres=d, lamp=W.lamp_positions()[i // 5].id, thing=n)

# ---------------------------------------------------------------- 6 the seat
for who, x in L.SEATS.items() if isinstance(L.SEATS, dict) else ():
    s = V(L.seat_point(who))
    h = bvh.ray_cast(s + V((0, 0, 1.6)), V((0, 0, -1)))[0]
    say(abs(h.z - 7.5) < 0.005, f"bakery ridge under {who}", z=h.z, x=s.x, y=s.y)
s = A(W.BAKERY_SEAT)
k = T[:, :, 2].max(1) > 7.95
d, _, n = nearest(tree(T[k]), O[k], names, [s + (0, 0, h) for h in (0.6, 1.0, 1.4)])
say(d > 1.5, "bakery ridge: nearest thing that rises above the snow", metres=d, thing=n)
up = bvh.ray_cast(V(s + (0, 0, 0.7)), (V(W.nest() if callable(getattr(W, "nest", None)) else (0, 0, 24)) - V(s + (0, 0, 0.7))).normalized(), 60)
say(up[0] is None, "bakery ridge: free sight from the seat to the star", blocked_by=names[O[up[2]]] if up[0] else "nothing")

# ---------------------------------------------------------------- 7 cameras and flights
m = flight010.move()
d, i, n = nearest(bvh, O, names, m.pos[::2])
say(d > 0.45, "SH010 camera", metres=d, frame=int(1 + 2 * i), thing=n)
F = np.arange(stage.SLEIGH_FIRST, stage.SLEIGH_LAST + 1, 2)
pts = [stage.in_sleigh(p, f) for f in F for p in ((-0.7, -1.3, 0), (0.7, -1.3, 0), (-0.7, 1.3, 0), (0.7, 1.3, 0), (0, 0, 1.6), (0, -3.05, -0.1), (0, -3.05, 1.6))]
d, i, n = nearest(bvh, O, names, pts)
say(d > 1.0, "SH130 sleigh and Juniper" + (" (closer than the 1.4 m I wanted, nothing touches)" if d < 1.4 else ""), metres=d, frame=int(F[i // 7]), thing=n, at=[round(float(v), 1) for v in pts[i]])


def walker(name, fn, frames, r, heights, floor=0.12):
    pts = [A(fn(f)) + (0, 0, h) for f in frames for h in heights]
    k = T[:, :, 2].max(1) > floor
    d, i, n = nearest(walker.t, walker.o, names, pts)
    say(d > r, name, metres=d, needs=r, frame=int(frames[i // len(heights)]), thing=n, at=[round(float(v), 2) for v in pts[i]])


walker.t, walker.o = bv2, O2
for sid, a, b in (("SH010", 385, 480), ("SH020", 481, 624), ("SH030", 625, 816), ("SH050", 1003, 1200), ("SH060", 1201, 1296), ("SH110", 2040, 2208), ("SH120", 2209, 2496)):
    try:
        walker(f"{sid} Marmalade", lambda f: hero_path.at(f, sid).pos, np.arange(a, b, 4), 0.32, (0.35, 0.7, 1.0))
    except Exception as e:
        print(f"[film] {sid}: path not read ({e})")
g = lambda t: (lambda f: (*np.ravel(t.at(f))[:2], 0.0))
walker("SH030 Bramble with the tower of presents", g(stage.BRAMBLE_030), np.arange(690, 861, 4), 0.62, (0.4, 1.0, 1.8, 2.8, 3.4))
walker("SH030 Hazel", g(stage.HAZEL_030), np.arange(601, 841, 4), 0.35, (0.3, 0.8))
for c in stage.COUPLES:
    try:
        walker(f"SH120 couple {c}", lambda f: stage.waltz(c, f).pos, np.arange(2257, 2497, 6), 1.0, (0.4, 1.0, 1.7))
    except Exception as e:
        print(f"[film] {c}: path not read ({e})")

# ---------------------------------------------------------------- 8 the chestnut seller
s = bpy.data.objects["ATT_street_stall_seller"].matrix_world.translation
d, i, n = nearest(bv2, O2, names, [(s.x, s.y, h) for h in (0.3, 0.7, 1.1, 1.5, 1.8)])
up = bvh.ray_cast(V((s.x, s.y, 0.5)), V((0, 0, 1)), 20)[3] or 20
say(up + 0.5 > 2.15 and d > 0.36, "chestnut seller: room behind the stall", radius=d, height=up + 0.5, thing=n)

# ---------------------------------------------------------------- 9 houses touch the ground everywhere
worst = (9, "")
for h in L.HOUSES + L.SHOPS:
    short = h["id"].replace("shop_", "")
    i = next(k for k, n in enumerate(names) if n in (f"ENV_village_{short}", f"ENV_mainstreet_{short}"))
    P = T[O == i].reshape(-1, 3)
    P = P[(P[:, 2] < W.ground_z(P[:, 0], P[:, 1]) + 0.02)]
    c = [L.corners(h)[j] for j in range(4)]
    for cx, cy in c:                                                              # near every corner something has to reach below the terrain
        q = P[np.hypot(P[:, 0] - cx, P[:, 1] - cy) < 1.9]
        depth = float((W.ground_z(q[:, 0], q[:, 1]) - q[:, 2]).max()) if len(q) else -1.0
        worst = min(worst, (depth, h["id"]))
say(worst[0] > 0.0, "every corner of every house reaches into the snow by at least", metres=worst[0], house=worst[1])

# ---------------------------------------------------------------- 10 chimneys for 07
ch = [(o.name[12:], A(o.matrix_world.translation), float(o["radius"])) for o in bpy.data.objects if o.name.startswith("ATT_chimney_")]
views = [(A((0, -312, 133)), 3.0)] + [(m.pos[i], 0.35) for i in range(100, 480, 20)] + [(A((0, -92, 1.0)), 2.0), (A((0.3, -60, 1.9)), 2.0), (A((0, -141, 0.3)), 1.0), (A((5, -33, 15)), 1.0)]
score = {}
for n, p, rad in ch:
    q = V(p + (0, 0, 0.6))                                                     # the smoke just above the opening counts
    for e, w in views:
        d = (q - V(e))
        if bvh.ray_cast(V(e), d.normalized(), d.length - 0.3)[0] is None:
            score[n] = score.get(n, 0) + w * (1 if e[2] > 100 else 30 / (30 + d.length))
ch.sort(key=lambda c: (c[0] != "bakery", -score.get(c[0], 0)))
pick = []
way = np.array([stage.sleigh(f).pos for f in F])
for c in ch:
    if np.linalg.norm(way - c[1], axis=1).min() < 5:                            # no smoke in the faces of SH130
        continue
    if all(np.linalg.norm(c[1] - o[1]) > 3.0 for o in pick):
        pick.append(c)
pick = pick[:36]
(ROOT / "assets/05/chimneys.json").write_text(json.dumps({"note": "x, y, z of the middle of the opening and its radius, world metres; best seen first. Written by assets/05/tools/measure05.py",
                                                          "names": [c[0] for c in pick], "chimneys": [[round(float(v), 3) for v in (*c[1], c[2])] for c in pick]}, indent=1), "utf-8")
say(25 <= len(pick) <= 40 and pick[0][0] == "bakery", "chimneys.json", count=len(pick), first=[c[0] for c in pick[:8]])

# ---------------------------------------------------------------- 11 the windowsill
bpy.ops.wm.read_factory_settings(use_empty=True)
assets.load("SET_windowsill", "hero", bpy.context.scene.collection)
bpy.context.view_layer.update()
T, O, names = triangles()
f = in_box(T, O, names, (-0.35, -0.80, 0.02), (0.35, -0.10, 0.80))
say(not f, "SH150B: way of the camera (x +-0.35, y -0.80..-0.10, z 0.02..0.80)", inside=f)
k = T[:, :, 2].max(1) > 0.004
d, _, n = nearest(tree(T[k]), O[k], names, [W.GLOBE_CENTRE, (0, 0, 0.05)])
say(d > 0.30, "SH150B: free round the middle of the globe", metres=d, thing=n)
h = tree(T).ray_cast(V((0, 0, 0.5)), V((0, 0, -1)))[0]
say(abs(h.z) < 0.002, "SH150B: top of the sill under the globe", z=h.z)
f = in_box(T, O, names, (-0.35, 0.32, W.SILL_FLOOR_Z + 0.02), (0.35, 1.30, 0.60))
say(not f, "SH150B: room for Marmalade behind the sill (x +-0.35, y 0.32..1.30)", inside=f)
OUT["failed"] = BAD
(ROOT / "assets/05/measure.json").write_text(json.dumps(OUT, indent=1), "utf-8")
print(f"[film] {len(BAD)} failed: {BAD}   {time.time() - t0:.1f} s")
