"""ENV_clocktower at (0, 34, 0), 18 m. Four dials (centre Z = 11), lit from inside. The hands follow the frame number: 23:55 until f1200, midnight from f1825 on."""
import math

import bpy
import numpy as np

import layout05 as L
from env05 import Env
from kit05 import A, B, Wobble, rot, smooth
from parts05 import drift

ASSET_ID = "ENV_clocktower"
CX, CY, DIAL_Z, DIAL_R = 0.0, 34.0, 11.0, 1.55
FACES = dict(south=0.0, east=90.0, north=180.0, west=-90.0)


def ring(half, z, n=6, round_=0.10, w=None):
    """A square with soft corners, 4 n points."""
    t = np.linspace(-1, 1, n, endpoint=False)
    P = np.concatenate([np.c_[t, -np.ones(n)], np.c_[np.ones(n), t], np.c_[-t, np.ones(n)], np.c_[-np.ones(n), -t]])
    r = np.maximum(np.abs(P[:, 0]), np.abs(P[:, 1])) / (np.abs(P) ** (2 / round_)).sum(1) ** (round_ / 2)
    P = P * r[:, None] * half
    if w is not None:
        P = P * (1 + 0.02 * w(P[:, 0] * 0.6, P[:, 1] * 0.6, np.full(len(P), z * 0.5)))[:, None]
    return np.c_[P, np.full(len(P), z)]


def build(quality):
    E = Env(ASSET_ID, quality)
    b, w, n = B(), Wobble(31), 6 + 4 * E.q
    stone, plaster, timber, roof, snow = ("stone", "#8E97F0"), ("plaster", L.WALL["raspberry"]), ("paint", L.TRIM["cream"]), ("roof", L.ROOF["slate"]), ("snow", None)
    lean = lambda P: np.stack([P[:, 0] + 0.012 * np.maximum(P[:, 2], 0) + 0.10 * np.sin(P[:, 2] * 0.22), P[:, 1] - 0.10 * np.sin(P[:, 2] * 0.17) * (P[:, 2] > 0), P[:, 2]], 1)
    lit = L.lit_at(CX, CY)
    with b.at((CX, CY, 0)):
        with b.bend(lean):
            b.loft([ring(h, z, n, 0.14, w) for h, z in ((2.95, -1.0), (2.90, 0.5), (2.78, 0.75), (2.62, 3.0), (2.48, 6.0), (2.36, 9.0))], stone, smooth_=False)
            b.loft([ring(h, z, n, 0.10, w) for h, z in ((2.34, 8.9), (2.72, 9.15), (2.72, 9.3), (2.66, 11.0), (2.70, 12.9))], plaster, smooth_=False)
            for z in (9.22, 12.80):
                b.loft([ring(2.82, z - 0.13, n, 0.08), ring(2.84, z + 0.13, n, 0.08)], timber)
            for sx in (-1, 1):
                for sy in (-1, 1):
                    b.bar([(sx * 2.70, sy * 2.70, z) for z in (9.2, 11.0, 12.9)], (1, 0, 0), (0, 1, 0), 0.24, 0.24, timber, 0.03)
            shaft(b, E.q, n)
            hat = [(3.35, 12.72), (3.05, 13.02), (2.25, 13.75), (1.55, 14.75), (0.95, 15.9), (0.42, 17.0), (0.10, 17.55)]
            b.loft([ring(h, z, n, 0.12) for h, z in [(2.6, 12.62)] + hat], roof, lit=L.lit_at(L.TOWER["x"], L.TOWER["y"]), smooth_=False)
            lump = Wobble(5)
            snowcap(b, [(3.30, 12.66), (3.46, 12.60), (3.52, 12.82)] + [(h + 0.20 - 0.02 * k, z + 0.20) for k, (h, z) in enumerate(hat[1:])] + [(0.02, 17.86)], n + 6 + 4 * E.q, roof[1])
            for a in FACES.values():
                with b.at(R=rot(z=a)):
                    belfry(b, E.q, lit)
                    r = np.random.default_rng(int(a) + 200)
                    x = -3.2
                    while x < 3.2:                                              # icicles along the eave, in groups
                        if lump(A([x * 0.9]), A([a * 0.1]), A([3.0]))[0] > -0.15:
                            b.inst(("icicle", int(r.integers(0, 3))), (x, -3.36, 12.66), rot(z=r.uniform(0, 360)), float(r.uniform(0.18, 0.62) * (0.35 if abs(x) < 1.5 else 1.0)))
                        x += r.uniform(0.12, 0.30)
            b.ball((0, 0, 17.92), 0.10, ("brass", None), 10, 8)
            # door and windows of the shaft, south side
            with b.frame((0, -2.86, 0.05), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
                b.inst(("door", 1.3, 2.4, 1), tint=L.PAINT["violet"], tint2=L.TRIM["white"], glow="#FFB45A", lit_at=lit)
            for k, (z, y) in enumerate(((4.4, 2.58), (6.9, 2.49))):
                for a in FACES.values():
                    with b.at(R=rot(z=a)):
                        with b.frame((0.25 * (-1) ** k, -y, z), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
                            b.inst(("window", 0.52, 0.95, 0.5, 1, 2, 1), tint2=L.TRIM["cream"], glow="#FFA23C", lit_at=lit + 0.004 * k)
            # dressed: swags with bows below both ledges and under the corbels, bulbs under the cornice of the clock room
            for a in FACES.values():
                r = np.random.default_rng(int(a) + 900)
                with b.at(R=rot(z=a)):
                    for z in (3.02, 5.72, 8.10):
                        e = half_at(z)
                        m = 3
                        sw = 2 * (e - 0.08) / m
                        for j in range(m + 1):
                            x = -e + 0.08 + sw * j
                            if j < m:
                                with b.frame((x + sw / 2, -e - 0.10, z), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
                                    b.inst(("swag", round(sw, 1), int(r.integers(0, 3))), (0, 0, 0), None, (sw / round(sw, 1), 1, 1), glow=L.GLOWS["gold"], lit_at=lit, own=0.5)
                            with b.frame((x, -e - 0.16, z + 0.01), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
                                b.inst(("bow",), (0, 0, 0), rot(z=r.uniform(-7, 7)), 1.05, tint=L.PAINT["berry"], own=0.5)
                    for i, x in enumerate(np.arange(-2.72, 2.73, 0.34)):
                        b.inst(("bulb",), (x, -2.90, 9.06), None, 0.66, glow=L.GLOWS[("pink", "pink", "gold", "pink", "pink", "white")[i % 6]], lit_at=lit + 0.001 * (i % 5), own=0.5)
                    b.tube([(-2.76, -2.90, 9.07), (0, -2.90, 9.06), (2.76, -2.90, 9.07)], 0.009, ("dark", None), 4, caps=False)
            # dials
            for a in FACES.values():
                with b.at(R=rot(z=a)):
                    with b.frame((0, -2.69, DIAL_Z), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
                        t = np.linspace(0, 2 * math.pi, 40, endpoint=False)
                        o = np.c_[DIAL_R * np.cos(t), DIAL_R * np.sin(t)]
                        b.fan(o, 0.06, ("dial", "#FFD79A"), uv=o / (2 * DIAL_R) + 0.5, lit=lit)
                        dialframe(b, E.q, o, t, timber)
        centre = {k: b_world(b, lean, rot(z=a), (0, -2.69, DIAL_Z)) for k, a in FACES.items()}
    # snow at the foot
    rows = []
    for out, z in ((-0.2, 0.42), (0.10, 0.36), (0.40, 0.20), (0.80, 0.07), (1.15, -0.06)):
        R = ring(2.86 + out, z, 10, 0.35)
        R[:, 2] = z * (1 + 0.45 * lump(R[:, 0], R[:, 1], 0 * R[:, 0] + 2)) * np.where((np.abs(R[:, 0]) < 1.1) & (R[:, 1] < 0), 0.05, 1)
        rows.append(R + (CX, CY, 0))
    b.loft(rows, snow, caps=False, smooth_=True)
    E.put(b, "tower")
    hands(E, centre)
    E.lights("LGT_clockface")
    return E.done()


def half_at(z):
    """Half width of the stone shaft at height z."""
    return float(np.interp(z, (-1.0, 0.5, 0.75, 3.0, 6.0, 9.0), (2.95, 2.90, 2.78, 2.62, 2.48, 2.36)))


def shaft(b, q, n):
    """What makes a stone tower: long and short corner stones, two ledges with snow on them, and corbels that carry the clock room."""
    r = np.random.default_rng(77)
    light, corbel, snow = ("plaster", "#D5D2F4"), ("paint", L.TRIM["cream"]), ("snow", None)
    z, k = 0.95, 0
    while z < 8.45:
        h = r.uniform(0.38, 0.50)
        if not any(abs(z + h / 2 - c) < 0.33 for c in (3.35, 6.05)):
            e = half_at(z + h / 2)
            for sx in (-1, 1):
                for sy in (-1, 1):
                    lx, ly = (0.86, 0.52) if (k + (sx > 0) + (sy > 0)) % 2 else (0.52, 0.86)
                    lx, ly = lx * r.uniform(0.88, 1.1), ly * r.uniform(0.88, 1.1)
                    b.block((sx * (e - lx / 2 + 0.05), sy * (e - ly / 2 + 0.05), z + h / 2), (lx, ly, h - 0.03), light, 0.045)
        z += h
        k += 1
    for c in (3.35, 6.05):
        e = half_at(c)
        b.loft([ring(e + 0.02, c - 0.17, n, 0.08), ring(e + 0.16, c - 0.05, n, 0.08), ring(e + 0.18, c + 0.06, n, 0.08), ring(e - 0.05, c + 0.09, n, 0.08)], light, caps=False)
        for a in FACES.values():
            with b.at(R=rot(z=a)):
                with b.frame((0, -e, c), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
                    drift(b, q, 2 * e + 0.30, 0.03, 0.20, 0.13, 0.08, 0.08, int(c * 10 + a + 100))
    for a in FACES.values():
        with b.at(R=rot(z=a)):
            for x in np.linspace(-2.05, 2.05, 5):
                b.bar([(x, -2.30, 8.22), (x, -2.42, 8.62), (x, -2.66, 8.95), (x, -2.80, 9.06)], (1, 0, 0), (0, -0.8, 0.6), 0.24, 0.24, corbel, 0.035)


def dialframe(b, q, o, t, timber):
    """In the plane of the wall. A wide rim in two steps, the hours as wedges, a hood of boards over the upper third with the snow it has caught, braces in the corners."""
    gold, dark, snow = ("brass", None), ("dark", None), ("snow", None)
    b.border(o, 0.24, 0.20, timber, back=-0.05)
    b.border(o * 1.012, 0.055, 0.225, gold, back=0.15)
    b.border(o * (DIAL_R - 0.52) / DIAL_R, 0.022, 0.078, dark, back=0.055)
    for i in range(12):
        a = math.pi * i / 6
        u = A((math.sin(a), math.cos(a)))
        v = A((u[1], -u[0]))
        ln, wd = (0.40, 0.17) if i % 3 == 0 else (0.29, 0.085)
        r1, r0 = DIAL_R - 0.07, DIAL_R - 0.07 - ln
        with b.at((0, 0, 0.062)):
            b.prism([tuple(u * r0 - v * wd * 0.32), tuple(u * r1 - v * wd * 0.62), tuple(u * r1 + v * wd * 0.62), tuple(u * r0 + v * wd * 0.32)], 0.022, dark)
    b.ball((0, 0, 0.17), (0.12, 0.12, 0.07), gold, 14, 8)
    # the hood
    a = np.linspace(math.radians(28), math.radians(152), 15)
    R0 = DIAL_R + 0.17
    rows = []
    for rr, z in ((R0, -0.04), (R0, 0.34), (R0 + 0.07, 0.36), (R0 + 0.075, -0.04)):
        rows.append(np.c_[rr * np.cos(a), rr * np.sin(a), np.full(len(a), z)])
    b.loft(np.stack(rows, 1), timber, caps=True)
    w = Wobble(8)
    rows = []
    k = np.clip(np.sin((a - a[0]) / (a[-1] - a[0]) * math.pi), 0.0, 1) ** 0.6
    high = (0.05 + 0.20 * k * (0.9 + 0.5 * w(a * 2.2, 0 * a, 0 * a))) * np.clip(np.sin(a), 0.3, 1)
    for f, z in ((0.0, -0.06), (0.75, -0.03), (1.0, 0.12), (0.92, 0.28), (0.55, 0.40), (0.05, 0.42), (-0.25, 0.37), (0.0, 0.34)):
        rr = R0 + 0.07 + high * f
        rows.append(np.c_[rr * np.cos(a), rr * np.sin(a), np.full(len(a), z)])
    b.loft(np.stack(rows, 1), snow, caps=True, smooth_=True)
    # snow in the lower curve of the rim
    a = np.linspace(math.radians(222), math.radians(318), 15)
    k = np.clip(np.sin((a - a[0]) / (a[-1] - a[0]) * math.pi), 0, 1) ** 0.7
    rows = []
    for f, z in ((0.0, 0.05), (0.9, 0.07), (1.0, 0.13), (0.7, 0.20), (0.0, 0.225), (-0.4, 0.20)):
        rr = DIAL_R + 0.02 - 0.095 * k * (0.8 + 0.5 * w(a * 2, 0 * a + 3, 0 * a)) * f
        rows.append(np.c_[rr * np.cos(a), rr * np.sin(a), np.full(len(a), z)])
    b.loft(np.stack(rows, 1), snow, caps=True, smooth_=True)
    for sx in (-1, 1):                                                           # braces, and carved stars in the corners
        for sy in (-1, 1):
            b.bar([(sx * 2.52, sy * 0.62, 0.0), (sx * 1.62, sy * 1.66, 0.0)], (0.7 * sy, 0.7 * sx, 0), (0, 0, 1), 0.17, 0.12, timber, 0.02)
        b.bar([(sx * 2.0, 0, 0.0), (sx * 2.6, 0, 0.0)], (0, 1, 0), (0, 0, 1), 0.17, 0.12, timber, 0.02)


def belfry(b, q, lit):
    """A dormer on each side of the hat: louvres, and behind them the lamp by which the bell is oiled."""
    w, h, y, z = 0.86, 0.78, -2.58, 13.46
    wood, snow = ("paint", L.TRIM["cream"]), ("snow", None)
    b.block((0, y + 0.62, z + h / 2), (w + 0.16, 1.24, h), ("plaster", L.WALL["raspberry"]), 0.02)
    with b.frame((0, y, z), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
        b.prism([(-w / 2 - 0.08, h), (w / 2 + 0.08, h), (0, h + 0.46)], 0.03, ("plaster", L.WALL["raspberry"]))
        b.fan([(-w / 2 + 0.08, 0.08), (w / 2 - 0.08, 0.08), (w / 2 - 0.08, h - 0.02), (0, h + 0.18), (-w / 2 + 0.08, h - 0.02)], 0.02, ("dial", "#FFB868"), lit=lit)
        for i in range(5):
            yy = 0.15 + i * 0.155
            b.bar([(-w / 2 + 0.05, yy, 0.07), (w / 2 - 0.05, yy, 0.07)], (0, 0.72, -0.70), (0, 0.70, 0.72), 0.095, 0.020, wood, 0.004)
        for sx in (-1, 1):
            b.bar([(sx * (w / 2), 0, 0.05), (sx * (w / 2), h + 0.02, 0.05)], (1, 0, 0), (0, 0, 1), 0.12, 0.12, wood, 0.015)
            b.bar([(sx * (w / 2 + 0.26), h - 0.12, 0.08), (0, h + 0.44, 0.08)], (0.5, 0.5 * sx, 0), (0, 0, 1), 0.12, 0.14, wood, 0.015)
        b.block((0, 0.02, 0.10), (w + 0.26, 0.09, 0.22), wood, 0.015)
        drift(b, q, w + 0.22, 0.03, 0.16, 0.10, 0.11, 0.065, 61)
        t = np.linspace(0, 1, 9)                                                  # the little roof, one thick pillow of snow
        x = np.linspace(-w / 2 - 0.34, w / 2 + 0.34, 21)
        top = h + 0.56 - 1.02 * np.abs(x) ** 1.15 * 0.95
        soft, edge, wob = top.copy(), (1 - np.abs(x / x[-1]) ** 4) ** 0.5, Wobble(63)
        for _ in range(5):                                                          # snow makes no sharp ridge
            soft[1:-1] = (soft[:-2] + 2 * soft[1:-1] + soft[2:]) / 4
        rows = []
        for zz, f in ((0.18, -0.03), (0.25, 0.01), (0.295, 0.07), (0.29, 0.13), (0.23, 0.185), (0.12, 0.215), (-0.10, 0.225), (-0.45, 0.21), (-0.85, 0.17), (-1.25, 0.11), (-1.7, 0.02), (-1.7, -0.05), (0.0, -0.05)):
            thick = f * (0.22 + 0.78 * edge) * (1 + 0.35 * wob(x * 2.2, 0 * x + zz * 1.8, 0 * x)) if f > 0 else f
            rows.append(np.c_[x * (1 + 0.05 * float(smooth(0.0, 0.1, f))), (soft if f > 0.05 else top) + thick, zz + 0.05 * wob(x * 2.4, 0 * x + 5, 0 * x) * (zz > 0)])
        b.loft(np.stack(rows, 1), snow, caps=True, smooth_=True)


def snowcap(b, prof, n, shingles):
    """Snow on the hat: thick below, blown thin towards the tip so that rows of slates come through, with tongues that have crept down."""
    P = A(prof)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    t = np.linspace(0, s[-1], 34)
    H, Z = np.interp(t, s, P[:, 0]), np.interp(t, s, P[:, 1])
    w, R, uv, tip = Wobble(5), [], [], []
    for h, z, g in zip(H, Z, t):
        Q = ring(1.0, 0.0, n, 0.16)
        Q = np.roll(Q, -int(np.argmax(np.hypot(Q[:, 0], Q[:, 1]))), 0)                # open, its seam on a hip: closed, the pattern of the slates would run back round the whole hat in one strip
        x, y = np.r_[Q[:, 0], Q[0, 0]], np.r_[Q[:, 1], Q[0, 1]]
        k = float(smooth(0.5, 1.2, g))
        wob = w(x * 1.7, y * 1.7, 0 * x + g * 0.7)
        tongue = np.clip(w(x * 2.6, y * 2.6, 0 * x + 9 + g * 0.22), -1, 1)
        thin = np.clip((0.10 + 0.62 * w(x * 1.4, y * 1.4, 0 * x + g * 0.55 + 20) + 0.30 * smooth(14.4, 17.0, z) - 0.35 * tongue), 0, 1) * k
        hh = h + (0.06 * wob + 0.07 * tongue - 0.05 * thin) * min(1.0, h)
        R.append(np.c_[x * hh, y * hh, z + 0.10 * lump_(w, x, y) * (1 - k)])
        a = np.unwrap(np.arctan2(y, x))
        uv.append(np.c_[np.full(len(x), z * 1.2), a * 1.7 + 100 * 22])
        tip.append(thin)
    b.loft(R, ("roofsnow", shingles), lit=L.lit_at(L.TOWER["x"], L.TOWER["y"]), smooth_=True, closed=False, uv=np.concatenate(uv), tip=np.concatenate(tip))


def lump_(w, x, y):
    return w(x * 2.2, y * 2.2, 0 * x)


def b_world(b, lean, R, p):
    return lean(A([p]) @ R.T)[0] + (CX, CY, 0)


def hands(E, centre):
    """Local axes of a dial: x right, y up, z towards the viewer. Clockwise = negative turn about z."""
    meshes = {}
    for name, ln, wd, z, end in (("hour", 0.92, 0.24, 0.11, 2.5), ("minute", 1.38, 0.15, 0.15, 30.0)):
        k = B()
        k.prism([(-wd * 0.35, -0.22), (wd * 0.35, -0.22), (wd * 0.5, ln * 0.55), (wd * 0.95, ln * 0.66), (0, ln), (-wd * 0.95, ln * 0.66), (-wd * 0.5, ln * 0.55)], 0.03, ("dark", None))
        meshes[name] = (k.to_object(f"{ASSET_ID}_{name}_mesh").data, z, end)
    for side, a in FACES.items():
        for name, (me, z, end) in meshes.items():
            o = bpy.data.objects.new(f"{ASSET_ID}_{name}_{side}", me)
            E.col.objects.link(o)
            f = math.radians(a)
            n = A((math.sin(f), -math.cos(f), 0))
            pivot = E.empty(f"ATT_clock_{side}_{name}", centre[side] + n * z)
            pivot.rotation_euler = (math.radians(90), 0, f)
            o.parent = pivot
            for fr, deg in ((1200, end), (1825, 0.0)):
                o.rotation_euler[2] = math.radians(deg)
                o.keyframe_insert("rotation_euler", index=2, frame=fr)
            for fc in o.animation_data.action.layers[0].strips[0].channelbag(o.animation_data.action_slot).fcurves:
                for kp in fc.keyframe_points:
                    kp.interpolation = "LINEAR"
