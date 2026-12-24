"""PRP_sleigh: carved sleigh for two, 1.0 x 2.2 x 1.3 m. Origin on the ground under the seat, front to -Y. Seats ATT_PRP_sleigh_seat_L/_R (0.56 m), hitch ATT_PRP_sleigh_hitch.
The two traces are objects of their own, 1 m long along +Y, so that fx_lib.harness can stretch them to Juniper's breast strap."""
import math

import numpy as np

from core import meshkit as mk
from lib import fx_sizes as Z
from lib import mat_lib
import train_dress as D
from p7 import A, Prop, catmull, rz, star2d

ASSET_ID = "PRP_sleigh"
SIDE = [(-0.90, 1.00), (-0.80, 0.98), (-0.66, 0.82), (-0.42, 0.68), (-0.05, 0.62), (0.25, 0.70), (0.50, 0.90), (0.74, 1.15), (0.92, 1.27), (1.00, 1.22), (0.97, 1.00), (0.88, 0.64), (0.74, 0.36),
        (0.48, 0.28), (-0.35, 0.28), (-0.62, 0.36), (-0.80, 0.56), (-0.92, 0.80), (-0.96, 0.94)]


def across(k, name, curve, width, thick, mat, bevel=0.01):
    """A curved board: a line in the side view (y, z), as wide as the sleigh."""
    P = np.array(catmull([(y, 0, z) for y, z in curve], 4)[0])[:, [0, 2]]
    d = np.gradient(P, axis=0)
    n = np.stack([-d[:, 1], d[:, 0]], 1) / np.linalg.norm(d, axis=1, keepdims=True)
    out = [tuple(p) for p in P + n * thick / 2] + [tuple(p) for p in (P - n * thick / 2)[::-1]]
    k.slab(name, out, width, mat, bevel=bevel, rot=rz(90))


def wall(k, name, side, thick, mat, x):
    """The side board. Its outline has a dip, and Kit.slab fills only convex ones (until 22 Dec half of the dip was closed by wrong triangles)."""
    from mathutils import Vector
    from mathutils.geometry import tessellate_polygon
    n = len(side)
    tri = [tuple(t) for t in tessellate_polygon([[Vector((y, z, 0)) for y, z in side]])]
    V = [(x + s * thick / 2, y, z) for s in (-1, 1) for y, z in side]
    area = lambda t: (side[t[1]][0] - side[t[0]][0]) * (side[t[2]][1] - side[t[0]][1]) - (side[t[2]][0] - side[t[0]][0]) * (side[t[1]][1] - side[t[0]][1])
    tri = [t if area(t) > 0 else t[::-1] for t in tri]
    turn = 1 if sum(side[i][0] * side[(i + 1) % n][1] - side[(i + 1) % n][0] * side[i][1] for i in range(n)) > 0 else -1
    F = [tuple(q + n for q in t) for t in tri] + [t[::-1] for t in tri] + [(i, (i + 1) % n, (i + 1) % n + n, i + n)[::turn] for i in range(n)]
    k.add(name, V, F, mat)


def flower(k, x, y, z, size, petal, heart, leaf, turn=0.0, n=5):
    """A painted flower on the outside of a side board, a little raised, with two leaves."""
    for i in range(n):
        a = turn + 2 * math.pi * i / n
        k.ellipsoid("petal", (x, y + 0.60 * size * math.sin(a), z + 0.60 * size * math.cos(a)), (0.007, 0.34 * size, 0.46 * size), petal, seg=12, rings=8, rot=mk.rot_xyz(-math.degrees(a), 0, 0))
    k.ball("heart", (x * 1.006, y, z), (0.010, 0.27 * size, 0.27 * size), heart, seg=12, rings=8)
    for s in (-1, 1):
        k.ellipsoid("leaf", (x, y + s * 1.25 * size, z - 0.50 * size), (0.005, 0.50 * size, 0.20 * size), leaf, seg=10, rings=6, rot=mk.rot_xyz(s * 28, 0, 0))


def jingle(k, at, r, gold, dark, seg=16):
    """A round sleigh bell: a seam round the middle, a slot with two eyes below."""
    k.ball("bell", at, r, gold, seg=seg, rings=11)
    k.ring("seam", at, r * 1.0, r * 0.10, gold, seg=seg, sub=6)
    k.rod("slot", [A(at) + A((q * r * 0.62, 0, -r * math.sqrt(1 - 0.62 ** 2 * q * q) * 0.99)) for q in np.linspace(-1, 1, 7)], r * 0.10, dark, seg=5)
    for q in (-1, 1):
        k.ball("hole", A(at) + A((q * r * 0.64, 0, -r * 0.77)), r * 0.17, dark, seg=8, rings=6)


def build(quality):
    P = Prop(ASSET_ID, quality)
    G = mat_lib.get
    k = P.kit()
    red, gold, cloth, wood, snow, green = (k.mats.append(m) or len(k.mats) - 1 for m in (
        G("wood_painted", color="#C81A30", wear=0.05, gloss=0.85), G("metal_brass", tarnish=0.08), G("felt_cloth", color="#0E8C7C", fuzz=0.8), G("wood_raw", color="#7A4A2A", axis=1), G("snow_cap"), G("felt_cloth", color="#1F4A33")))
    field, cream, rose, blue, amber, leafy, dark = (k.mats.append(m) or len(k.mats) - 1 for m in (
        G("wood_painted", color="#12406E", wear=0.04, gloss=0.85), G("wood_painted", color="#FBF0DA", wear=0.0, gloss=0.6), G("wood_painted", color="#F2558C", wear=0.0, gloss=0.6), G("wood_painted", color="#3FB6E8", wear=0.0, gloss=0.6),
        G("wood_painted", color="#FFC02E", wear=0.0, gloss=0.6), G("wood_painted", color="#2FBE7C", wear=0.0, gloss=0.6), mk.simple_material(f"{ASSET_ID}_slot", "#1A0E08", rough=0.6)))
    bulbs = [D.bulb_mat(c) for c in D.BULBS]
    rr = np.random.default_rng(130)
    hw = 0.46
    side = [tuple(p) for p in np.array(catmull([(y, 0, z) for y, z in SIDE], 5, closed=True)[0])[:, [0, 2]]]
    for x in (-1, 1):
        wall(k, "side", side, 0.036, red, x * hw)
        edge = [(x * (hw + 0.004), y, z) for y, z in side]
        k.rod("trim", edge + edge[:2], 0.0225, gold, seg=10)
        inner = [(x * (hw + 0.019), 0.06 + (y - 0.06) * 0.80, 0.60 + (z - 0.60) * 0.72) for y, z in side]
        k.rod("line", inner + inner[:2], 0.007, gold, seg=6)
        wall(k, "field", [(y, z) for _, y, z in inner], 0.005, field, x * (hw + 0.0185))                 # a panel of midnight blue with folk flowers, as on a painted chest
        fx = x * (hw + 0.024)
        vine = catmull([A((fx, y, z)) for y, z in ((-0.58, 0.60), (-0.40, 0.50), (-0.18, 0.50), (0.05, 0.44), (0.28, 0.50), (0.50, 0.62), (0.66, 0.84), (0.78, 1.02))], 8)[0]
        k.rod("vine", vine, 0.0055, leafy, seg=6)
        for i, q in enumerate(vine[3::4]):
            u = 1 if i % 2 else -1
            k.ellipsoid("leaf", q + A((0, 0.012, 0.026 * u)), (0.004, 0.011, 0.024), leafy, seg=9, rings=6, rot=mk.rot_xyz(-28 * u, 0, 0))
        for i, (y, z, sz, col, hc) in enumerate(((-0.18, 0.485, 0.074, rose, amber), (0.30, 0.490, 0.082, cream, amber), (-0.46, 0.560, 0.048, blue, cream), (0.06, 0.420, 0.044, amber, rose), (0.53, 0.640, 0.052, blue, cream), (0.80, 1.000, 0.048, rose, amber))):
            flower(k, fx, y, z, sz, col, hc, leafy, 0.4 * i, 5 + i % 2)
        for i in range(26):                                                                                # cream dots between them
            q = vine[int(rr.integers(2, len(vine) - 2))] + A((0, rr.normal(0, 0.03), rr.choice((-1, 1)) * rr.uniform(0.045, 0.075)))
            k.ball("dot", q, (0.004, 0.0065, 0.0065), cream, seg=7, rings=5)
        top = [p for p in edge if p[2] > 0.60 and p[1] < 0.99][::1]                                       # fairy lights under the golden rim, as far as one sees it
        d = np.r_[0, np.cumsum([np.linalg.norm(A(b) - A(a)) for a, b in zip(top, top[1:])])]
        for i, t in enumerate(np.arange(0.04, d[-1], 0.085)):
            q = A([np.interp(t, d, [p[j] for p in top]) for j in range(3)])
            k.ball("light", q + A((x * 0.022, 0, -0.006)), (0.0155, 0.0155, 0.021), D.slot(k, bulbs[(i + (x > 0) * 2) % 6]), seg=10, rings=7)
        k.slab("star", star2d(5, 0.070, 0.030), 0.018, gold, bevel=0.005, rot=rz(90 * x), at=(x * (hw + 0.026), 0.62, 0.80))
        run = [(x * 0.44, y, z) for y, z in ((1.05, 0.055), (0.70, 0.020), (0.0, 0.018), (-0.60, 0.020), (-0.90, 0.07), (-1.07, 0.24), (-1.08, 0.46), (-0.96, 0.58), (-0.84, 0.53), (-0.85, 0.43), (-0.93, 0.42))]
        k.rod("runner", run, [0.020, 0.024, 0.024, 0.024, 0.024, 0.023, 0.022, 0.020, 0.018, 0.016, 0.014], gold, seg=10, smooth_n=5)
        k.ball("curl", (x * 0.44, -0.93, 0.42), 0.026, gold)
        for y in (-0.42, 0.12, 0.62):
            k.rod("strut", [(x * 0.44, y - 0.06, 0.03), (x * 0.40, y, 0.17), (x * 0.43, y + 0.02, 0.31)], [0.018, 0.015, 0.020], gold, seg=8, smooth_n=4)
            k.ring("collar", (x * 0.405, y, 0.17), 0.020, 0.009, gold, seg=14, sub=6)
    for y in (-0.42, 0.12, 0.62):
        k.rod("cross", [(-0.41, y, 0.17), (0.41, y, 0.17)], 0.014, gold, seg=8)
    across(k, "floor", [(-0.84, 0.62), (-0.70, 0.42), (-0.45, 0.33), (0.0, 0.31), (0.55, 0.32), (0.76, 0.42)], 2 * hw, 0.035, wood)
    across(k, "dash", [(-0.92, 0.99), (-0.86, 0.96), (-0.90, 0.80), (-0.80, 0.58)], 2 * hw, 0.03, red)
    across(k, "back", [(0.74, 0.40), (0.86, 0.66), (0.94, 1.00), (0.97, 1.24)], 2 * hw, 0.035, red)
    k.rbox("bench", (0, 0.46, 0.42), (2 * hw - 0.03, 0.50, 0.20), 0.03, red)
    puffy = lambda V: V + np.stack([V[:, 0] * 0, V[:, 1] * 0, 0.018 * np.cos(V[:, 0] * 13.5) * (V[:, 2] > 0)], 1)
    k.rbox("seat", (0, 0.44, 0.545), (2 * hw - 0.05, 0.54, 0.09), 0.042, cloth, n=4, shape=puffy)
    lean = mk.rot_xyz(-15, 0, 0)
    k.rbox("rest", (0, 0.80, 0.86), (2 * hw - 0.05, 0.09, 0.62), 0.042, cloth, rot=lean, n=4)
    for x in np.linspace(-0.30, 0.30, 4):
        for z in (0.74, 0.96):
            k.ball("button", (x, 0.755 + (z - 0.86) * 0.26, z), 0.014, gold, seg=8, rings=6)
    # a rug over the side, a lantern bracket with greenery, bells along the front
    swag = [A((x, -0.930 - 0.02 * math.cos(x * 6), 1.0 - 0.07 * math.cos(x * math.pi / 0.92))) for x in np.linspace(-0.47, 0.47, 25)]
    D.garland(k, swag, green, rr, 0.020, 0.062, 0.0045)
    for i, x in enumerate(np.linspace(-0.42, 0.42, 13)):
        q = A((x, -0.965, 0.985 - 0.07 * math.cos(x * math.pi / 0.92)))
        if i % 2:
            k.ball("light", q + A((0, -0.012, 0.012)), (0.014, 0.014, 0.018), D.slot(k, bulbs[i % 6]), seg=10, rings=7)
        else:
            jingle(k, q + A((0, 0, -0.045)), 0.034, gold, dark)
    for x in (-1, 1):                                                       # a bow at each end of it, and one behind
        for at, m in (((x * 0.44, -0.965, 1.0), rose), ((x * 0.40, 1.015, 1.17), rose)):
            back = 1 if at[1] > 0 else -1
            for u in (-1, 1):
                k.rod("loop", [A(at) + A((dx * u, dy * back, dz)) for dx, dy, dz in ((0, 0.01, 0), (0.05, 0.025, 0.045), (0.095, 0.018, 0.018), (0.055, 0.018, -0.022), (0, 0.01, 0))], 0.014, m, seg=6, smooth_n=4, squash=0.45)
                k.rod("tail", [A(at) + A((dx * u, dy * back, dz)) for dx, dy, dz in ((0, 0.01, 0), (0.030, 0.018, -0.06), (0.050, 0.014, -0.13))], [0.010, 0.015, 0.018], m, seg=5, squash=0.4)
            k.ball("knot", A(at) + A((0, 0.014 * back, 0)), 0.017, m, seg=10, rings=7)
    throw = P.kit()                                                         # a plaid thrown over the back
    throw.mats.append(G("plaid", color="#D01E50", color2="#0E7C8C", line="#FBF0DA", check=0.11))
    across(throw, "throw", [(0.795, 0.98), (0.845, 1.16), (0.905, 1.285), (0.985, 1.292), (1.012, 1.14), (0.985, 0.90), (0.975, 0.74)], 0.54, 0.022, 0, bevel=0.007)
    for x in np.linspace(-0.255, 0.255, 24):
        throw.rod("fringe", [(x, 0.975, 0.745), (x + rr.normal(0, 0.004), 0.985, 0.70), (x + rr.normal(0, 0.008), 0.982, 0.665)], [0.006, 0.0055, 0.003], 0, seg=5)
    P.put(throw, "throw")
    for x in (-1, 1):
        k.blob("snow", (x * 0.44, -1.03, 0.51), (0.035, 0.07, 0.03), snow, seed=5 + x)
    for x in (-0.36, 0.36):
        k.blob("snowback", (x, 0.975, 1.250), (0.085, 0.045, 0.045), snow, seed=9 + int(10 * x), bump=0.2)
    P.put(k, "body")
    for s, x in (("L", 1), ("R", -1)):
        t = P.kit()
        t.mats += [G("felt_cloth", color="#B01832", fuzz=0.15), G("metal_brass", tarnish=0.08), mk.simple_material(f"{ASSET_ID}_slot", "#1A0E08")]
        t.rod("strap", [(0, y, 0) for y in np.linspace(0, 1, 9)], 0.017, 0, seg=8, squash=0.45)
        for y in np.linspace(0.06, 0.94, 13):                               # harness() pulls the 1 m strap to about 2.17 m: the bells are built that much too short, so that they are round in the film
            was = len(t.V)
            jingle(t, (0, y, -0.036), 0.029, 1, 2, 18)
            for i in range(was, len(t.V)):
                q = np.array(t.V[i], float)
                q[:, 1] = y + (q[:, 1] - y) / 2.17
                t.V[i] = q
        P.put(t, f"trace_{s}", at=(x * 0.26, -0.98, 0.60)).rotation_euler = (0, 0, math.pi)         # at rest they point forward
        k2 = P.kit()
        k2.mats.append(G("metal_brass", tarnish=0.2))
        k2.ring("eye", (x * 0.26, -0.97, 0.60), 0.024, 0.007, 0, rot=mk.rot_xyz(0, 90, 0), seg=16, sub=6)
        P.put(k2, f"eye_{s}")
    P.att("hitch", Z.SLEIGH_HITCH)
    P.att("seat_L", Z.SLEIGH_SEAT_L)
    P.att("seat_R", Z.SLEIGH_SEAT_R)
    return P.col
