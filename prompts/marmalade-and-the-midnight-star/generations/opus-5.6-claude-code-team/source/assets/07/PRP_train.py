"""PRP_train: the little steam train on its rail. CTRL_PRP_train["dist"] = metres of the nose of the locomotive along core.world.rail_at (0 = south point, growing =
heading east). Wheels, rods and pistons turn from `dist` alone (drivers, no keys), so that they are right on every frame and blur correctly.

Each part stands on a pivot (its middle, rail top, front to -Y) that follows the rail. Sizes come from lib/fx_sizes.py, the same numbers as lib/stage.py.
Carriages are hollow rooms with a lamp inside; the middle window of both sides is open: ATT_PRP_train_win_1..4 on the lake side (local +X), _win_1s..4s on the other.
"""
import math

import bpy
import numpy as np

from core import meshkit as mk
from core import world as W
from lib import fx_sizes as Z
from lib import mat_lib
import train_dress as D
from p7 import A, Prop, principled, rz, star2d

ASSET_ID = "PRP_train"
GAUGE = 0.72
CAR_COLORS = ("#0B8F86", "#C2205A", "#2F55C8", "#EFA31F")          # teal, raspberry, royal blue, marigold: behind the red engine a string of sweets
CURTAINS = ("#F2637E", "#F2BC1E", "#F47FA6", "#0A9C98")
RIDERS = ("cat", "bunny", "bear", "mouse", "fox", "panda", "tabby", "pup")


def rail_curve(P):
    L = W.rail_length()
    cu = bpy.data.curves.new(f"{ASSET_ID}_rail", "CURVE")
    cu.dimensions, cu.twist_mode, cu.use_path, cu.use_path_follow = "3D", "Z_UP", True, True
    n = 1440
    sp = cu.splines.new("POLY")
    sp.points.add(n - 1)
    sp.points.foreach_set("co", np.array([(*W.rail_at(L * i / n), 1.0) for i in range(n)], "f").ravel())
    sp.use_cyclic_u = True
    ob = bpy.data.objects.new(f"{ASSET_ID}_rail", cu)
    P.col.objects.link(ob)
    ob.parent, ob.hide_render = P.root, True
    return ob, L


def on_rail(P, c, name, rail, L):
    e = P.pivot(f"{name}_pivot")
    k = e.constraints.new("FOLLOW_PATH")
    k.target, k.use_curve_follow, k.use_fixed_location = rail, True, True
    k.forward_axis, k.up_axis = "TRACK_NEGATIVE_Y", "UP_Z"
    off = Z.part_offset(name)
    expr(k, "offset_factor", c, f"(m-{off:.3f})/{L:.5f}-floor((m-{off:.3f})/{L:.5f})")
    return e


def expr(owner, path, c, text, index=-1):
    """A driver whose variable m is `dist`."""
    d = (owner.driver_add(path, index) if index >= 0 else owner.driver_add(path)).driver
    d.type = "SCRIPTED"
    v = d.variables.new()
    v.name, v.type = "m", "SINGLE_PROP"
    v.targets[0].id, v.targets[0].data_path = c, '["dist"]'
    d.expression = text


def wheel(k, x, r, mats, spokes, weight=False):
    """One spoked wheel in the plane x = const, axle through the origin."""
    red, steel = mats
    s = 1 if x > 0 else -1
    rot = mk.rot_xyz(0, -90 * s, 0)                            # flange on the inner side
    k.lathe("tyre", [(r * 0.86, -0.055), (r * 0.99, -0.055), (r, -0.045), (r, 0.035), (r * 1.045, 0.045), (r * 1.045, 0.065), (r * 0.86, 0.065), (r * 0.86, -0.055)], steel, seg=36, rot=rot, at=(x, 0, 0))
    k.ring("rim", (x, 0, 0), r * 0.84, r * 0.055, red, rot=rot, seg=36, sub=6)
    k.lathe("hub", [(0, 0.09), (r * 0.10, 0.09), (r * 0.17, 0.06), (r * 0.19, -0.06), (r * 0.10, -0.09), (0, -0.09)], red, seg=16, rot=rot, at=(x, 0, 0))
    for i in range(spokes):
        a = 2 * math.pi * i / spokes
        k.rod("spoke", [(x, r * 0.14 * math.cos(a), r * 0.14 * math.sin(a)), (x, r * 0.83 * math.cos(a), r * 0.83 * math.sin(a))], [r * 0.055, r * 0.038], red, seg=6)
    if weight:                                                  # counterweight opposite the crank, crank pin on the outside
        q = [(x, r * 0.62 * math.cos(a), r * 0.62 * math.sin(a)) for a in np.linspace(-0.55, 0.55, 5)]
        k.rod("weight", q, r * 0.13, red, seg=8, squash=0.6)


def axle(P, pivot, c, name, y, r, mats, dist_off=0.0, crank=False, spokes=10):
    """Two wheels and their axle as one object that turns with the metres."""
    k = P.kit()
    m = [k.mats.append(q) or len(k.mats) - 1 for q in mats]
    for x in (-GAUGE, GAUGE):
        wheel(k, x, r, m, spokes, crank)
    k.rod("axle", [(-GAUGE, 0, 0), (GAUGE, 0, 0)], 0.05, m[1], seg=8)
    if crank:                                                   # left crank points along -Y at rest, the right one a quarter turn on
        for x, d in ((1, (0, -1, 0)), (-1, (0, 0, 1))):
            k.rod("pin", [A((x * GAUGE, 0, 0)) + A(d) * Z.CRANK, A((x * (GAUGE + 0.20), 0, 0)) + A(d) * Z.CRANK], 0.045, m[1], seg=10)
    ob = P.put(k, name, pivot, at=(0, y, r))
    expr(ob, "rotation_euler", c, f"m/{r:.4f}", 0)              # rolling towards -Y turns about +X
    return ob


def rods(P, pivot, c, ys, mats):
    """Coupling rods, connecting rods, crossheads. The crank angle is a = m / R; left crank at rest along -Y, so y = y0 - C cos(a), z = R - C sin(a)."""
    R, C = Z.DRIVE_R, Z.CRANK
    steel, brass = mats
    for side, ph in ((1, 0.0), (-1, -math.pi / 2)):
        s = "L" if side > 0 else "R"
        a = f"(m/{R:.4f}{ph:+.6f})"
        x = side * (GAUGE + 0.13)
        k = P.kit()
        k.mats += [steel, brass]
        k.rbox("coupling", (0, 0, 0), (0.045, ys[-1] - ys[0], 0.085), 0.012, 0)
        for y in ys:
            k.rod("boss", [(-0.035, y - (ys[0] + ys[-1]) / 2, 0), (0.035, y - (ys[0] + ys[-1]) / 2, 0)], 0.085, 0, seg=14)
        ob = P.put(k, f"coupling_{s}", pivot, at=(x, (ys[0] + ys[-1]) / 2, R))
        expr(ob, "location", c, f"{(ys[0] + ys[-1]) / 2:.4f}-{C}*cos{a}", 1)
        expr(ob, "location", c, f"{R}-{C}*sin{a}", 2)
        # connecting rod from the crosshead to the middle driving wheel
        ln, yc, zc = 1.75, ys[1], R + 0.06
        x2 = side * (GAUGE + 0.21)
        k = P.kit()
        k.mats += [steel, brass]
        k.rod("main", [(0, 0, 0), (0, ln, 0)], [0.045, 0.055], 0, seg=8, squash=0.6)
        for q in (0, ln):
            k.rod("eye", [(-0.035, q, 0), (0.035, q, 0)], 0.075, 1, seg=14)
        cr = P.put(k, f"rod_{s}", pivot, at=(x2, yc - ln, zc))
        zp = f"({R}-{C}*sin{a}-{zc:.4f})"                      # height of the crank pin above the crosshead
        yh = f"({yc:.4f}-{C}*cos{a}-sqrt({ln * ln:.4f}-{zp}*{zp}))"
        expr(cr, "location", c, yh, 1)
        expr(cr, "rotation_euler", c, f"asin({zp}/{ln})", 0)
        k = P.kit()
        k.mats += [steel, brass]
        k.rbox("crosshead", (0, 0, 0), (0.12, 0.22, 0.20), 0.02, 0)
        k.rod("piston", [(0, 0, 0), (0, -1.05, 0)], 0.032, 0, seg=8)
        ch = P.put(k, f"piston_{s}", pivot, at=(x2, yc - ln, zc))
        expr(ch, "location", c, yh, 1)


def loco(P, c, pv, M):
    k = P.kit()
    red, black, brass, iron, snow, cream = (k.mats.append(M[q]) or len(k.mats) - 1 for q in ("red", "black", "brass", "iron", "snow", "cream"))
    s = P.seg(22)
    bx = mk.rot_xyz(90, 0, 0)                                   # lathe axis along -Y: profile z = distance forward
    zb = 1.98
    # frame, running boards, buffer beam
    k.rbox("frame", (0, 0.05, 0.86), (0.98, 6.5, 0.34), 0.05, black)
    for x in (-1, 1):
        k.rbox("board", (x * 1.02, -0.55, 1.26), (0.50, 5.3, 0.06), 0.02, red)
        k.rod("boardedge", [(x * 1.27, -3.18, 1.27), (x * 1.27, 2.08, 1.27)], 0.028, brass, seg=8)
        k.rbox("splash", (x * 1.0, -0.15, 1.40), (0.36, 3.3, 0.30), 0.12, red)
        k.rbox("tank", (x * Z.CYLINDER[0] * 0.92, -2.55, 0.66), (0.42, 0.86, 0.50), 0.14, red)
        k.lathe("cyl", [(0, 0.47), (0.19, 0.47), (0.205, 0.44), (0.205, -0.44), (0.19, -0.47), (0, -0.47)], brass, seg=18, rot=bx, at=(x * 0.97, -2.55, 0.62))
        k.rod("guide", [(x * 0.93, -2.1, 0.76), (x * 0.93, -0.9, 0.76)], 0.022, iron, seg=6)
        k.rod("rail", [(x * 0.99, -3.0, 2.12), (x * 1.00, 0.9, 2.12)], 0.020, brass, seg=6)
        for y in (-3.0, -1.7, -0.4, 0.9):
            k.ball("post", (x * 0.97, y, 2.12), 0.034, brass, seg=8, rings=6)
        k.rod("pipe", [(x * 0.70, -2.55, 2.55), (x * 0.98, -2.55, 1.95), (x * 0.97, -2.55, 0.95)], 0.07, black, seg=8, smooth_n=5)
        k.rod("buffer", [(x * 0.62, -3.42, 0.98), (x * 0.62, -3.62, 0.98)], 0.055, iron, seg=10)
        k.lathe("pad", [(0, 0.03), (0.13, 0.02), (0.15, 0.0), (0.13, -0.03), (0, -0.04)], brass, seg=16, rot=bx, at=(x * 0.62, -3.63, 0.98))
    k.rbox("beam", (0, -3.36, 0.98), (2.05, 0.14, 0.36), 0.03, red)
    # snow plough, a bow of two curved plates
    V, F = [], []
    for i, z in enumerate(np.linspace(0, 1, 6)):
        for x in np.linspace(-1, 1, 9):
            V.append((x * 1.10, -3.50 - 0.62 * (1 - abs(x)) * (0.55 + 0.45 * (1 - z)) + 0.16 * math.sin(z * math.pi), 0.12 + 0.62 * z + 0.10 * abs(x) * z))
    V += [(x, y + 0.05, z) for x, y, z in V]
    for i in range(5):
        for j in range(8):
            a, b, q, d = i * 9 + j, i * 9 + j + 1, (i + 1) * 9 + j + 1, (i + 1) * 9 + j
            F += [(a, b, q, d), (a + 54, d + 54, q + 54, b + 54)]
    rim = [j for j in range(9)] + [i * 9 + 8 for i in range(1, 6)] + [45 + j for j in range(7, -1, -1)] + [i * 9 for i in range(4, 0, -1)]
    F += [(rim[i], rim[(i + 1) % len(rim)], rim[(i + 1) % len(rim)] + 54, rim[i] + 54) for i in range(len(rim))]
    k.add("plough", V, F, brass)
    # boiler, smokebox, bands
    k.lathe("boiler", [(0.80, -1.25), (0.84, -1.2), (0.84, 2.0), (0.80, 2.02)], red, seg=s, rot=bx, at=(0, 0, zb))
    k.lathe("smokebox", [(0.80, 1.98), (0.88, 2.0), (0.88, 3.05), (0.80, 3.14), (0.0, 3.18)], black, seg=s, rot=bx, at=(0, 0, zb))
    k.lathe("door", [(0.60, 3.13), (0.60, 3.17), (0.40, 3.24), (0.0, 3.28)], black, seg=s, rot=bx, at=(0, 0, zb))
    k.ring("doorring", (0, -3.17, zb), 0.60, 0.030, brass, rot=mk.rot_xyz(90), seg=s, sub=6)
    k.ball("doorknob", (0, -3.32, zb), 0.06, brass)
    for y in (-2.0, -1.05, -0.10, 0.85):
        k.ring("band", (0, y, zb), 0.850, 0.036, brass, rot=mk.rot_xyz(90), seg=s, sub=6)
    # a face-like smokebox: number plate as a star, lamp on top
    # chimney with a crown
    x, y, z = Z.STACK_TOP
    k.lathe("stack", [(0.40, 2.70), (0.30, 2.84), (0.23, 2.98), (0.235, 3.40), (0.33, 3.74), (0.42, 3.84), (0.42, 3.90), (0.36, 4.00), (0.30, 4.02), (0.26, 3.90), (0.20, 3.4), (0, 3.38)], black, seg=s, at=(x, y, 0))
    k.ring("crown", (x, y, 3.87), 0.42, 0.040, brass, seg=s, sub=8)
    k.lathe("dome", [(0.46, 2.66), (0.38, 2.80), (0.34, 2.92), (0.34, 3.10), (0.26, 3.26), (0.13, 3.36), (0, 3.39)], brass, seg=s, at=(0, -0.95, 0))
    k.blob("domesnow", (0, -0.95, 3.31), (0.25, 0.25, 0.16), snow, seed=4)
    k.lathe("bellpost", [(0.10, 2.78), (0.05, 2.86), (0.04, 3.02), (0, 3.02)], brass, seg=12, at=(0, 0.25, 0))
    k.lathe("bell", [(0.0, 3.34), (0.05, 3.33), (0.09, 3.24), (0.11, 3.12), (0.16, 3.04), (0.14, 3.04), (0, 3.12)], brass, seg=18, at=(0, 0.25, 0))
    k.lathe("whistle", [(0.03, 2.72), (0.03, 2.92), (0.055, 2.94), (0.055, 3.10), (0, 3.12)], brass, seg=10, at=(Z.WHISTLE[0], Z.WHISTLE[1] - 0.3, 0))
    # cab: walls with window openings, a barrel roof with snow
    y0, y1, zf, zt, w = 1.12, 3.20, 1.10, 3.26, 1.16
    for sx in (-1, 1):
        for a, b, lo, hi in ((y0, y1, zf, 2.05), (y0, y0 + 0.24, 2.05, 2.95), (y1 - 0.62, y1, 2.05, 2.95), (y0, y1, 2.95, zt)):
            k.rbox("side", (sx * w, (a + b) / 2, (lo + hi) / 2), (0.07, b - a, hi - lo), 0.015, red)
        k.rod("winframe", [(sx * (w + 0.03), y0 + 0.24, 2.05), (sx * (w + 0.03), y1 - 0.62, 2.05), (sx * (w + 0.03), y1 - 0.62, 2.95), (sx * (w + 0.03), y0 + 0.24, 2.95), (sx * (w + 0.03), y0 + 0.24, 2.05)], 0.028, brass, seg=6)
        for zz in (1.5,):
            k.ring("starring", (sx * (w + 0.045), 2.1, 1.60), 0.27, 0.022, brass, rot=mk.rot_xyz(0, 90, 0), seg=24, sub=6)
    for sx in (-1, 1):
        k.slab("star", star2d(5, 0.20, 0.09), 0.03, brass, bevel=0.008, rot=rz(90 * sx), at=(sx * (w + 0.05), 2.1, 1.60))
    k.rbox("cabfront", (0, y0 + 0.02, 1.55), (2.3, 0.07, 0.9), 0.015, red)
    k.rbox("cabtop", (0, y0 + 0.02, 3.10), (2.3, 0.07, 0.34), 0.015, red)
    k.rbox("cabfloor", (0, 2.15, 1.10), (2.3, 2.1, 0.08), 0.02, black)
    crest = roof(k, 2.05, 2.62, 1.38, 3.24, 0.36, black, snow, seed=1)
    k.lathe("lampbox", [(0, 0.20), (0.20, 0.20), (0.23, 0.17), (0.20, 0.12), (0.17, -0.16), (0, -0.18)], brass, seg=18, rot=bx, at=(0, -3.06, 3.02))
    k.rbox("lampfoot", (0, -3.02, 2.84), (0.16, 0.20, 0.12), 0.03, brass)
    # wreath on the smokebox door
    r = np.random.default_rng(3)
    k.mats += [M["leaf"], M["ribbon"]]
    leaf, ribbon = len(k.mats) - 2, len(k.mats) - 1
    n = 90 if P.level == 0 else 170
    for i in range(n):
        a = 2 * math.pi * i / n
        rr = 0.40 + r.normal(0, 0.035)
        p = A((rr * math.sin(a), -3.30 + r.normal(0, 0.03), zb + rr * math.cos(a)))
        d = A((math.cos(a) + r.normal(0, 0.5), -0.5 + r.normal(0, 0.4), -math.sin(a) + r.normal(0, 0.5)))
        k.rod("needle", [p, p + d / np.linalg.norm(d) * 0.13], [0.026, 0.006], leaf, seg=4)
    lights = M["bulbs"]
    D.string(k, crest[1:-1] + A((0, 0, 0.01)), lights, brass, black, 0.33, 1.0, 1, stand=True)
    for i in range(9):
        a = 2 * math.pi * i / 9 + 0.3
        k.ball("berry", (0.41 * math.sin(a), -3.41, zb + 0.41 * math.cos(a)), 0.044, D.slot(k, lights[i % len(lights)]), seg=10, rings=7)
    # fir and coloured bulbs: along both handrails, round the chimney, under the eaves of the cab; lit wood and the driver inside
    q = np.linspace(0, 2 * math.pi, 25)
    D.garland(k, [(x + 0.27 * math.cos(a), y + 0.27 * math.sin(a), 3.30) for a in q], leaf, r, 0.05, 0.12)
    for i in range(9):
        a = 2 * math.pi * i / 9
        k.ball("light", (x + 0.33 * math.cos(a), y + 0.33 * math.sin(a), 3.28), 0.050, D.slot(k, lights[i % len(lights)]), seg=10, rings=7)
    for j, sx in enumerate((-1, 1)):
        D.string(k, D.swags((sx * 1.04, -3.0, 2.10), (sx * 1.04, 0.9, 2.10), 4, 0.10), lights, brass, black, 0.30, 0.95, j * 2)
        e = D.swags((sx * 1.44, 0.85, 3.20), (sx * 1.44, 3.30, 3.20), 2, 0.10)
        D.garland(k, e, leaf, r, 0.045, 0.11)
        D.string(k, e - A((0, 0, 0.03)), lights, brass, black, 0.30, 1.0, j + 1)
        lit = D.slot(k, M["lit"])
        k.box("lining", (sx * (w - 0.045), 2.16, 1.58), (0.012, 2.0, 0.90), lit)
        k.box("lining", (sx * (w - 0.045), 2.16, 3.08), (0.012, 2.0, 0.24), lit)
    D.rider(k, (-0.42, 1.86, 2.52), -62, "bear", "#2D4FC4", "#C0143A", 1.25, wave=0, seed=5)
    D.rider(k, (0.46, 2.36, 2.44), 70, "tabby", "#D11E5E", "#F2BC1E", 1.10, wave=0, seed=6)
    P.put(k, "loco", pv)
    g = P.kit()
    g.mats.append(M["headlight"])
    g.lathe("glass", [(0, 0.215), (0.10, 0.205), (0.17, 0.19), (0.17, 0.17), (0, 0.17)], 0, seg=18, rot=bx, at=(0, -3.06, 3.02))
    P.put(g, "headlight", pv)
    f = P.kit()
    f.mats.append(M["fire"])
    f.rbox("fire", (0, 1.22, 1.72), (0.62, 0.05, 0.34), 0.02, 0)
    P.put(f, "firebox", pv)
    lamp(P, pv, "cab", (0, 1.9, 3.02), 60, "#FFB458", 0.10)
    lo = P.light("beam", (0, -3.42, 3.02), 2600, "#FFDFA0", 0.12, pv, "SPOT")
    lo.data.spot_size, lo.data.spot_blend, lo.rotation_euler = math.radians(38), 0.8, (math.radians(78), 0, 0)
    ys = (-1.35, -0.10, 1.15)
    W_ = (M["wheel"], M["iron"])
    for i, y in enumerate(ys):
        axle(P, pv, c, f"driver{i}", y, Z.DRIVE_R, W_, crank=True, spokes=12)
    axle(P, pv, c, "leader", -2.62, Z.SMALL_R, W_, spokes=8)
    axle(P, pv, c, "trailer", 2.45, Z.SMALL_R, W_, spokes=8)
    rods(P, pv, c, ys, (M["steel"], M["brass"]))


def lamp(P, pv, name, at, watt, color="#FFB060", size=0.12):
    return P.light(name, at, watt, color, size, pv)


def roof(k, y, ln, half, z, rise, mat, snow, seed=0, n=12):
    """A barrel roof with a blanket of snow that hangs a little over the edge."""
    xs = np.linspace(-1, 1, n + 1)
    arc = lambda x: rise * (1 - abs(x) ** 2.4)
    out = [(half * x, z + arc(x)) for x in xs] + [(half * x * 0.97, z + arc(x) - 0.07) for x in xs[::-1]]
    k.slab("roof", out, ln, mat, bevel=0.012, at=(0, y, 0))
    r = np.random.default_rng(seed)
    ph = r.uniform(0, 6.28, 6)
    m = max(12, int(ln * 6))
    V, F, ridge = [], [], []
    for j in range(m + 1):
        t = j / m
        yy = y - ln / 2 * 1.01 + ln * 1.02 * t
        end = 0.30 + 0.80 * math.sin(math.pi * min(max(t, 0.0), 1.0)) ** (0.55 if ln < 3 else 0.35)        # it thins out to both ends: a straight edge looked like a cut sheet of paper when the lens passes over the cab (SH010 f203)
        for i, x in enumerate(np.linspace(-1, 1, n + 1)):
            hang = 1.015 + 0.02 * math.sin(yy * 2.3 + ph[0] + x)
            th = (0.19 + 0.050 * math.sin(yy * 1.9 + ph[1]) + 0.040 * math.sin(yy * 4.1 + x * 3 + ph[2]) + 0.020 * math.sin(yy * 8.7 + x * 5 + ph[4])) * end * (1 - 0.72 * abs(x) ** 5)
            if i == n // 2:
                ridge.append((0.0, yy, z + arc(x) + th))
            V.append((half * x * hang, yy, z + arc(x) + th))
    for j in range(m + 1):
        t = j / m
        yy = y - ln / 2 * 1.01 + ln * 1.02 * t
        for i, x in enumerate(np.linspace(-1, 1, n + 1)):
            V.append((half * x * 0.99, yy, z + arc(x) - (0.05 + 0.05 * math.sin(yy * 3.3 + ph[3])) * abs(x) ** 8))
    q, o = n + 1, (m + 1) * (n + 1)
    for j in range(m):
        for i in range(n):
            a = j * q + i
            F += [(a, a + 1, a + q + 1, a + q), (a + o, a + o + q, a + o + q + 1, a + o + 1)]
    for j in range(m):
        for i in (0, n):
            a = j * q + i
            F.append((a, a + q, a + q + o, a + o))
    for i in range(n):
        for j in (0, m):
            a = j * q + i
            F.append((a, a + 1, a + 1 + o, a + o))
    k.add("roofsnow", V, F, snow)
    return A(ridge)


def tender(P, c, pv, M):
    k = P.kit()
    red, black, brass, iron, snow, coal = (k.mats.append(M[q]) or len(k.mats) - 1 for q in ("red", "black", "brass", "iron", "snow", "coal"))
    ln = 4.0
    k.rbox("frame", (0, 0, 0.92), (1.9, ln, 0.26), 0.04, black)
    for x in (-1, 1):
        k.rbox("side", (x * 1.10, 0, 1.62), (0.08, ln - 0.1, 1.18), 0.03, red)
        k.rod("rail", [(x * 1.12, -ln / 2 + 0.05, 2.24), (x * 1.12, ln / 2 - 0.05, 2.24)], 0.038, brass, seg=8)
        k.rod("line", [(x * 1.147, -ln / 2 + 0.25, 1.25), (x * 1.147, ln / 2 - 0.25, 1.25), (x * 1.147, ln / 2 - 0.25, 1.98), (x * 1.147, -ln / 2 + 0.25, 1.98), (x * 1.147, -ln / 2 + 0.25, 1.25)], 0.016, brass, seg=6)
    for y in (-1, 1):
        k.rbox("end", (0, y * (ln / 2 - 0.09), 1.55), (2.2, 0.08, 1.05), 0.03, red)
    k.rbox("bottom", (0, 0, 1.15), (2.16, ln - 0.2, 0.2), 0.04, black)
    r = np.random.default_rng(8)
    for i in range(70):                                         # logs would burn too; coal reads better against the snow
        x, y = r.uniform(-0.95, 0.95), r.uniform(-ln / 2 + 0.3, ln / 2 - 0.3)
        z = 2.0 + 0.32 * (1 - (x / 1.0) ** 2) * (1 - (y / (ln / 2)) ** 2)
        k.ellipsoid("lump", (x, y, z), tuple(r.uniform(0.12, 0.22, 3)), coal, seg=6, rings=4, rot=mk.rot_xyz(*r.uniform(0, 180, 3)))
    for i in range(6):
        k.blob("snow", (r.uniform(-0.8, 0.8), r.uniform(-1.6, 1.6), 2.28), (r.uniform(0.15, 0.3), r.uniform(0.2, 0.4), 0.08), snow, seed=i)
    leaf = D.slot(k, M["leaf"])
    for j, x in enumerate((-1, 1)):
        e = D.swags((x * 1.18, -ln / 2 + 0.05, 2.25), (x * 1.18, ln / 2 - 0.05, 2.25), 3, 0.16)
        D.garland(k, e, leaf, r, 0.045, 0.12)
        D.string(k, e - A((0, 0, 0.03)), M["bulbs"], brass, black, 0.30, 1.0, j * 3)
        D.wreath(k, (x * 1.15, 0, 1.62), 90 * x, 0.25, leaf, D.slot(k, M["ribbon"]), M["bulbs"], r)
    P.put(k, "tender", pv)
    for i, y in enumerate((-1.30, 0, 1.30)):
        axle(P, pv, c, f"tender_axle{i}", y, Z.SMALL_R, (M["wheel"], M["iron"]), spokes=8)


def carriage(P, c, pv, M, i):
    """A room on wheels: floor, posts, wainscot, five windows a side, a lamp and seats inside. The middle window has no glass: somebody leans out."""
    k = P.kit()
    paint, cream, brass, black, snow, wood, cloth, inside = (k.mats.append(q) or len(k.mats) - 1 for q in (
        M[f"car{i}"], M["cream"], M["brass"], M["black"], M["snow"], M["wood"], M[f"curtain{i}"], M["lit"]))
    leaf, r = D.slot(k, M["leaf"]), np.random.default_rng(40 + i)
    ln, hw = 7.6, Z.CAR_HALF
    y0, y1, zf, zs, zh, zt = -ln / 2 + 0.55, ln / 2 - 0.55, 0.98, Z.WINDOW["z"], Z.WINDOW["z"] + Z.WINDOW["h"], 3.02
    k.rbox("sole", (0, 0, 0.88), (2.1, ln, 0.22), 0.04, black)
    k.rbox("floor", (0, 0, zf), (2 * hw - 0.06, y1 - y0, 0.06), 0.01, wood)
    wy = [(-2.62, 0.86), (-1.42, 0.86), (0.0, Z.WINDOW["w"]), (1.42, 0.86), (2.62, 0.86)]             # window centres and widths
    for s in (-1, 1):
        k.rbox("wainscot", (s * (hw - 0.035), 0, (zf + zs) / 2), (0.07, y1 - y0, zs - zf), 0.012, paint)
        k.rbox("lintel", (s * (hw - 0.035), 0, (zh + zt) / 2), (0.07, y1 - y0, zt - zh), 0.012, cream)
        edges = [y0] + [v for q, w in wy for v in (q - w / 2, q + w / 2)] + [y1]
        for a, b in zip(edges[::2], edges[1::2]):
            k.rbox("post", (s * (hw - 0.035), (a + b) / 2, (zs + zh) / 2), (0.07, b - a, zh - zs), 0.012, paint)
            k.box("lining", (s * (hw - 0.078), (a + b) / 2, (zs + zh) / 2), (0.014, b - a, zh - zs), cream)          # cream inside, or the far wall is green behind the passengers
        k.box("lining", (s * (hw - 0.078), 0, (zf + zs) / 2), (0.014, y1 - y0, zs - zf), cream)
        for q, w in wy:
            a, b, x = q - w / 2, q + w / 2, s * (hw + 0.012)
            k.rod("sash", [(x, a, zs), (x, b, zs), (x, b, zh), (x, a, zh), (x, a, zs)], 0.024, brass, seg=6)
            k.rbox("sill", (s * (hw + 0.045), q, zs - 0.035), (0.11, w + 0.12, 0.05), 0.012, cream)
            k.blob("sillsnow", (s * (hw + 0.055), q + 0.2 * s, zs - 0.012), (0.04, w * 0.22, 0.035), snow, seed=int(q * 10) + 50 + i)
            if q:
                k.rod("bar", [(x, q, zs), (x, q, zh)], 0.012, brass, seg=5)
                for e in (-1, 1):                               # curtains
                    pts = [(s * (hw - 0.11), q + e * (w / 2 - 0.02 - 0.10 * math.sin(math.pi * t) * 0.6), zs + 0.04 + (zh - zs - 0.05) * t) for t in np.linspace(0, 1, 6)]
                    k.rod("curtain", pts, [0.075, 0.055, 0.035, 0.055, 0.075, 0.09], cloth, seg=7, squash=0.5)
        k.rod("line", [(s * (hw + 0.004), y0 + 0.1, zs - 0.16), (s * (hw + 0.004), y1 - 0.1, zs - 0.16)], 0.014, brass, seg=5)
        k.rbox("step", (s * 1.02, 0, 0.60), (0.40, ln - 1.4, 0.05), 0.015, wood)
        for y in (-1.42, 1.42):                                 # benches inside
            k.rbox("bench", (s * 0.82, y, 1.36), (0.62, 1.7, 0.12), 0.05, cloth)
        for q in (-2.02, -0.71, 0.71, 2.02):                    # a gilded star on every post, a wreath under the open window
            k.slab("deco", star2d(5, 0.115, 0.050), 0.03, brass, bevel=0.006, rot=rz(90 * s), at=(s * (hw + 0.02), q, 1.42))
        D.wreath(k, (s * (hw + 0.03), 0, 1.44), 90 * s, 0.21, leaf, D.slot(k, M["ribbon"]), M["bulbs"], r)
        e = D.swags((s * (hw + 0.16), -ln / 2 + 0.05, zt - 0.03), (s * (hw + 0.16), ln / 2 - 0.05, zt - 0.03), 6, 0.13)
        D.garland(k, e, leaf, r, 0.05, 0.12)
        D.string(k, e - A((0, 0, 0.03)), M["bulbs"], brass, black, 0.31, 1.05, i + (s > 0) * 3)
    for y, s in ((y0, -1), (y1, 1)):                            # end walls, platforms, railings
        k.rbox("end", (0, y, (zf + zt) / 2), (2 * hw - 0.02, 0.07, zt - zf), 0.012, paint)
        k.rbox("doorpanel", (0, y + s * 0.045, 1.85), (0.74, 0.03, 1.7), 0.02, wood)
        k.rbox("platform", (0, y + s * 0.27, 0.98), (2.0, 0.52, 0.06), 0.015, wood)
        for x in (-0.92, -0.5, 0.5, 0.92):
            k.rod("railing", [(x, y + s * 0.49, 1.0), (x, y + s * 0.49, 1.72)], 0.018, black, seg=6)
        for x in (-1, 1):
            k.rod("railtop", [(x * 0.45, y + s * 0.49, 1.72), (x * 0.95, y + s * 0.49, 1.72)], 0.024, brass, seg=6)
        k.rod("coupler", [(0, y + s * 0.5, 0.80), (0, y + s * 0.80, 0.80)], 0.05, black, seg=8)
    crest = roof(k, 0, ln - 0.10, hw + 0.10, zt - 0.02, 0.42, black, snow, seed=10 + i, n=10)
    k.lathe("ventlamp", [(0.14, 3.42), (0.11, 3.56), (0.15, 3.60), (0.0, 3.70)], brass, seg=12, at=(0, 1.4, 0.03))
    D.string(k, crest[2:-2] + A((0, 0, 0.01)), M["bulbs"], brass, black, 0.45, 1.0, i, stand=True)                  # they stand in the snow of the ridge
    k.rbox("ceiling", (0, 0, zt - 0.03), (2 * hw - 0.1, y1 - y0, 0.03), 0.005, inside)
    for y in (-2.05, 2.05):                                     # a wooden partition between the benches catches the lamplight and hides the far windows
        k.rbox("partition", (0, y, 1.80), (0.06, 2.3, 1.62), 0.02, inside)
    P.put(k, f"car{i}", pv)
    k = P.kit()                                                 # the passengers: one at each window, now and then a child beside, somebody waves out of the middle one
    n = 0
    for s in (-1, 1):
        for j, (q, w) in enumerate(wy):
            n += 1
            z, kind = zs + 0.36 + r.uniform(-0.04, 0.05), RIDERS[(3 * i + 5 * n) % len(RIDERS)]
            coat, hat = D.COATS[(i + 3 * n) % 8], D.HATS[(2 * i + 5 * n + 1) % 8]
            if q == 0:
                D.rider(k, (s * (hw - 0.10), 0.06, z + 0.02), 90 * s + r.uniform(-15, 15), kind, coat, hat, 1.05, wave=(-1) ** (i + (s > 0)), seed=100 * i + n, nod=6)
            elif (i + n) % 3 == 0:
                D.rider(k, (s * 0.88, q - 0.19, z - 0.04), 90 * s + r.uniform(0, 28), kind, coat, hat, 0.86, seed=100 * i + n)
                D.rider(k, (s * 0.86, q + 0.21, z - 0.10), 90 * s - r.uniform(0, 28), RIDERS[(3 * i + 5 * n + 3) % 8], D.COATS[(i + 3 * n + 4) % 8], D.HATS[(2 * i + 5 * n + 4) % 8], 0.72, seed=100 * i + n + 50)
            else:
                D.rider(k, (s * 0.86, q + r.uniform(-0.08, 0.08), z), 90 * s + r.uniform(-32, 32), kind, coat, hat, 1.0, seed=100 * i + n)
    P.put(k, f"car{i}_riders", pv)
    g = P.kit()                                                 # window glass, thin panes that mirror a little
    g.mats.append(M["glass"])
    for s in (-1, 1):
        for q, w in wy:
            if q:
                g.box("pane", (s * (hw - 0.02), q, (zs + zh) / 2), (0.006, w, zh - zs), 0)
    P.put(g, f"car{i}_glass", pv, smooth=False).visible_shadow = False      # the lamplight falls out on the snow
    b = P.kit()                                                 # two paper lamps under the ceiling: seen through the windows
    b.mats.append(M["bulb"])
    for y in (-1.75, 1.75):
        b.ball("lamp", (0, y, 2.62), 0.13, 0, seg=14, rings=9)
    P.put(b, f"car{i}_lamps", pv).visible_shadow = False
    for j, y in enumerate((-1.75, 1.75)):
        lamp(P, pv, f"car{i}_{j}", (0, y, 2.72), 190, "#FFB84E")
    for s in (-1, 1):                                           # light on the faces: from above the window towards the bench
        D.area(P, f"car{i}_in{s:+d}", (s * (hw - 0.12), 0, zt - 0.10), (s * 0.55, 0, 1.6), 6.2, 0.12, 42, "#FFD08A", pv)
    for j, y in enumerate((-ln / 2 + 1.25, -ln / 2 + 2.15, ln / 2 - 2.15, ln / 2 - 1.25)):
        axle(P, pv, c, f"car{i}_axle{j}", y, Z.CAR_R, (M["wheel"], M["iron"]), spokes=9)
    P.att(f"win_{i}", (hw - 0.12, 0, zs - 0.42), (0, 0, 90), pv)          # facing out of the window: her -Y is local +X; feet on a box under the sill
    P.att(f"win_{i}s", (-(hw - 0.12), 0, zs - 0.42), (0, 0, -90), pv)


def gilt(m):
    """Brass that still looks like brass under a night sky, where there is little for it to mirror: a trace of gold from within."""
    n = f"{ASSET_ID}_gilt"
    if n not in bpy.data.materials:
        m = m.copy()
        m.name = n
        for p in (q for q in m.node_tree.nodes if q.bl_idname == "ShaderNodeBsdfPrincipled"):
            p.inputs["Emission Color"].default_value, p.inputs["Emission Strength"].default_value = mk.srgb("#FFAE34"), 0.07
        m.cycles.emission_sampling = "NONE"
    return bpy.data.materials[n]


def build(quality):
    P = Prop(ASSET_ID, quality)
    c = P.control(dist=0.0)
    G = mat_lib.get
    M = dict(red=G("metal_painted", color="#C81E2C", wear=0.10), black=G("metal_painted", color="#20232B", wear=0.15, gloss=0.5), brass=gilt(G("metal_brass", tarnish=0.12)), iron=G("metal_iron", rust=0.1),
             steel=G("metal_iron", color="#9AA0AA", rust=0.05), wheel=G("metal_painted", color="#8E1C24", wear=0.25), snow=G("snow_cap"), cream=G("wood_painted", color="#F6E8C8", wear=0.06),
             coal=G("metal_iron", color="#15161A", rust=0.0), leaf=G("felt_cloth", color="#2E8A4E"), ribbon=G("metal_painted", color="#D02A34", wear=0.0), glass=G("glass_clear"),
             wood=G("wood_raw", color="#8A5A34", axis=1), cloth=G("felt_cloth", color="#8E2A30"), lit=D.lit_wood(), bulbs=[D.bulb_mat(c) for c in D.BULBS])
    for i, col in enumerate(CAR_COLORS, 1):
        M[f"car{i}"] = G("wood_painted", color=col, wear=0.06, axis=1, gloss=0.7)
        M[f"curtain{i}"] = G("felt_cloth", color=CURTAINS[i - 1])
    M["bulb"] = mk.simple_material(f"{ASSET_ID}_bulb", "#FFD08A", emit=9.0)
    M["headlight"] = mk.simple_material(f"{ASSET_ID}_headlight", "#FFF0C8", emit=60.0)
    M["fire"] = mk.simple_material(f"{ASSET_ID}_fire", "#FF7A22", emit=22.0)
    for n in ("bulb", "headlight"):
        M[n].cycles.emission_sampling = "NONE"
    rail, L = rail_curve(P)
    for name, ln in Z.TRAIN_PARTS:
        pv = on_rail(P, c, name, rail, L)
        if name == "loco":
            loco(P, c, pv, M)
            P.att("stack", Z.STACK_TOP, parent=pv)
            P.att("whistle", Z.WHISTLE, parent=pv)
        elif name == "tender":
            tender(P, c, pv, M)
        else:
            carriage(P, c, pv, M, int(name[-1]))
    return P.col
