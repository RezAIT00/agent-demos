"""ENV_viaduct: the railway on core.world.rail_at, 765 m once round. Seven stone arches carry it over the stream on the south side; elsewhere it lies on the terrain's own bed.

Clearances agreed with 07: rails at +-0.75 with their top exactly on rail_at; nothing above the rail top between +-1.60 m; parapets 0.55 m above the rail, inner faces at +-2.05.
"""
import math

import numpy as np

import kit06 as K
import land06 as L6
import shape06 as S
from core import meshkit as mk
from core import world as W
from lib import mat_lib
from lib.fx_front import forest_lit_at

ASSET_ID = "ENV_viaduct"
A = np.array
ARCHES, SPAN_X, PIER = 7, 60.0, 2.3                # seven arches between x = -60 and +60; piers 2.3 m thick
HALF = 2.45                                        # half width of the masonry; the piers grow wider downwards
CROWN = 1.55                                       # from the rail top down to the inside of the arch


def track(s):
    """Points and level sideways vectors (to the right of growing metres = outside) for an array of metres."""
    P = A([W.rail_at(q) for q in s])
    B = A([W.rail_at(q + 0.25) for q in s]) - A([W.rail_at(q - 0.25) for q in s])
    N = np.stack([B[:, 1], -B[:, 0], 0 * B[:, 0]], 1)
    return P, N / np.linalg.norm(N, axis=1, keepdims=True)


def ribbon(P, N, prof, closed):
    """prof: [(sideways, up)]. closed: the section is a loop."""
    prof = A(prof)
    V = (P[:, None] + N[:, None] * prof[None, :, :1] + A([0, 0, 1.0]) * prof[None, :, 1:]).reshape(-1, 3)
    return V, K.grid_faces(len(prof), len(P), closed)


def s_of_x(x):
    """Metres along the track of a place on the south side with this x."""
    a = np.linspace(-90, 90, 3601)
    return np.interp(x, A([W.rail_at(q)[0] for q in a]), a)


def build(quality):
    col, root = K.start(ASSET_ID)
    L = W.rail_length()
    step = {"proxy": 1.5, "mid": 0.75, "hero": 0.5}[quality]
    s = np.arange(0, L, L / round(L / step))
    P, N = track(s)
    P, N = np.concatenate([P, P[:1]]), np.concatenate([N, N[:1]])
    stone = K.ashlar(col, root)
    snow = K.snow_land(col, root)
    iron = mk.simple_material(f"{ASSET_ID}_rail", "#4C4A55", rough=0.32, metal=0.9)
    wood = mat_lib.get("timber_beam", color="#4A3426", snow=0.45)

    rails = K.Bag()
    for o in (-0.75, 0.75):
        rails.add(*ribbon(P, N, [(o - 0.036, 0.0), (o - 0.036, -0.035), (o - 0.014, -0.05), (o - 0.014, -0.13), (o - 0.07, -0.15), (o + 0.07, -0.15), (o + 0.014, -0.13), (o + 0.014, -0.05), (o + 0.036, -0.035), (o + 0.036, 0.0)], True), smooth=False)
    rails.object(f"{ASSET_ID}_rails", col, root, [iron])
    n = int(L / 0.72)
    q = np.arange(n) * L / n
    SP, SN = track(q)
    ties = K.Bag()
    V, F = K.box((0, 0, 0), (2.5, 0.25, 0.16))
    yaw = np.arctan2(SN[:, 1], SN[:, 0])
    ties.add(*K.many(V, F, SP - (0, 0, 0.23), 1.0, yaw)[:2], smooth=False)
    ties.object(f"{ASSET_ID}_sleepers", col, root, [wood])
    bed = K.Bag()                                                                    # snow between the rails, 12 cm below their top, with a soft wheel groove at each side
    bed.add(*ribbon(P, N, [(-0.62, -0.20), (-0.55, -0.135), (-0.30, -0.12), (0.0, -0.125), (0.30, -0.12), (0.55, -0.135), (0.62, -0.20)], False))
    south = np.where(np.abs(P[:, 0]) < 70, 1, 0) * (P[:, 1] < -100)
    k = np.flatnonzero(south)
    order = np.argsort(np.where(k > len(s) / 2, k - len(s), k), kind="stable")
    k = np.unique(np.where(k > len(s) / 2, k - len(s), k))
    DP, DN = track(k * (L / round(L / step)))
    bed.add(*ribbon(DP, DN, [(-2.10, -0.36), (-1.5, -0.42), (-0.9, -0.38), (0.9, -0.38), (1.5, -0.42), (2.10, -0.36)], False))
    bed.object(f"{ASSET_ID}_bed", col, root, [snow], woods=L6.lamp_light(bed.verts()))

    # ---- the masonry
    xs = np.linspace(-SPAN_X, SPAN_X, ARCHES + 1)
    m = {"proxy": 14, "mid": 28, "hero": 60}[quality]
    walls, ring = K.Bag(), K.Bag()
    rows = []                                                                        # (metres, lower edge or None for "to the ground")
    ends = s_of_x(A([-SPAN_X - 7.0, SPAN_X + 7.0]))
    pier_s = s_of_x(xs)
    top = -0.34
    rows += [(float(ends[0]), None), (float(pier_s[0] + PIER / 2), None)]
    arcs = []
    for i in range(ARCHES):
        a, b = pier_s[i] + PIER / 2, pier_s[i + 1] - PIER / 2
        c, r = (a + b) / 2, (b - a) / 2
        t = np.linspace(math.pi, 0, m)
        q = c + r * np.cos(t)
        zc = np.array([W.rail_at(v)[2] for v in q])
        low = zc - CROWN - r + r * np.sin(t)
        rows += list(zip(q, low))
        arcs.append((q, low, c, r))
        rows += [(float(b), None), (float((pier_s[i + 1] + PIER / 2) if i < ARCHES - 1 else ends[1]), None)]
    q = A([r[0] for r in rows])
    CP, CN = track(q)
    g = A([min(W.ground_z(p[0] + d * nn[0], p[1] + d * nn[1]) for d in (-3, 0, 3)) for p, nn in zip(CP, CN)]) - 1.2
    low = A([gg if r[1] is None else r[1] for r, gg in zip(rows, g)])
    hi = CP[:, 2] + top
    low = np.minimum(low, hi - 0.05)
    spread = lambda z: HALF + 0.055 * np.maximum(0, CP[:, 2] - 1.6 - z)              # batter: wider at the foot
    V = np.concatenate([CP * (1, 1, 0) + CN * (sg * spread(z))[:, None] + A([0, 0, 1.0]) * z[:, None] for sg in (-1, 1) for z in (low, 0.5 * low + 0.5 * hi, hi)])
    k = len(q)
    F = []
    for i in range(k - 1):
        for o, flip in ((0, False), (3 * k, True)):
            for j in range(2):
                f = (o + j * k + i, o + j * k + i + 1, o + (j + 1) * k + i + 1, o + (j + 1) * k + i)
                F.append(f[::-1] if flip else f)
        F.append((i, 3 * k + i, 3 * k + i + 1, i + 1))                                # the underside: arch soffit, and the inner sides of the piers
        F.append((2 * k + i, 2 * k + i + 1, 5 * k + i + 1, 5 * k + i))
    walls.add(V, F, smooth=False)
    # raised rings round the openings, a string course, the parapets
    for q2, lo, c, r in arcs:
        t = np.linspace(math.pi, 0, m)
        RP, RN = track(q2)
        z0 = lo
        out_q = c + (r + 0.62) * np.cos(t)
        OP, _ = track(out_q)
        zo = OP[:, 2] - CROWN - r + (r + 0.62) * np.sin(t)
        for sg in (-1, 1):
            w = HALF + 0.055 * np.maximum(0, RP[:, 2] - 1.6 - z0) + 0.10
            a = RP * (1, 1, 0) + RN * (sg * w)[:, None] + A([0, 0, 1.0]) * z0[:, None]
            b = OP * (1, 1, 0) + RN * (sg * w)[:, None] + A([0, 0, 1.0]) * zo[:, None]
            V = np.concatenate([a, b, a - RN * sg * 0.30, b - RN * sg * 0.30])
            i = np.arange(m - 1)
            quad = lambda u, v: np.stack([u * m + i, u * m + i + 1, v * m + i + 1, v * m + i], 1)
            walls.add(V, np.concatenate([quad(0, 1), quad(2, 0), quad(1, 3)]), smooth=False)
    e = np.arange(ends[0], ends[1], step)
    EP, EN = track(e)
    capsnow = K.Bag()
    for sg in (-1, 1):
        walls.add(*ribbon(EP, EN, [(sg * v, z) for v, z in ((2.05, -0.40), (2.05, 0.55), (2.45, 0.55), (2.45, 0.42), (2.58, 0.40), (2.58, -0.46), (2.45, -0.60))][::sg], False), smooth=False)
        w = 0.36 + 0.04 * np.sin(e * 1.3) + 0.03 * np.sin(e * 3.1)
        prof = A([(-1.0, 0.0), (-0.86, 0.10), (-0.40, 0.17), (0.40, 0.17), (0.86, 0.09), (1.0, -0.05)])
        V = (EP[:, None] + EN[:, None] * (sg * (2.31 + prof[None, :, :1] * (w[:, None, None] - 0.06))) + A([0, 0, 1.0]) * (0.545 + prof[None, :, 1:] * (0.85 + 0.15 * np.sin(e * 0.9))[:, None, None])).reshape(-1, 3)
        capsnow.add(V, K.grid_faces(6, len(e)))
    walls.object(f"{ASSET_ID}_masonry", col, root, [stone], lamp=L6.lamp_light(walls.verts()))
    capsnow.object(f"{ASSET_ID}_snowcap", col, root, [snow], woods=L6.lamp_light(capsnow.verts()))
    # ---- lanterns on the parapets, over the piers: iron post, cage with a snow hat, a flame that belongs to the wave of the forest
    ctrl = K.visitor("ENV_forest", col, root)
    metal, hats, fire = K.Bag(), K.Bag(), K.Bag()
    Q = L6.viaduct_lamps()
    sg = {"proxy": 6, "mid": 8, "hero": 14}[quality]
    for x, y, z in Q:
        o = A([x, y, z])
        metal.add(*K.tube(A([o - (0, 0, 1.30), o - (0, 0, 0.22)]), [0.045, 0.03], sg))
        metal.add(*K.ball(o - (0, 0, 0.20), (0.16, 0.16, 0.035), 4 if quality == "proxy" else 8, 4))
        for k in range(4):
            c, s2 = math.cos(k * math.pi / 2 + 0.78), math.sin(k * math.pi / 2 + 0.78)
            metal.add(*K.tube(A([o + (0.12 * c, 0.12 * s2, -0.20), o + (0.15 * c, 0.15 * s2, 0.20)]), 0.012, 4))
        metal.add(*K.tube(A([o + (0, 0, 0.19), o + (0, 0, 0.36)]), [0.21, 0.03], sg))
        hats.add(*K.ball(o + (0, 0, 0.31), (0.19, 0.19, 0.10), sg + 2, 5))
        fire.add(*K.ball(o, (0.10, 0.10, 0.15), sg, 6))
    metal.object(f"{ASSET_ID}_lampposts", col, root, [iron])
    hats.object(f"{ASSET_ID}_lamphats", col, root, [snow], woods=np.full(hats.n, 0.5))
    n = fire.n
    fire.object(f"{ASSET_ID}_flames", col, root, [K.bulb_material("LAND_fairylights", ctrl, strength=9.0, glass=0.0)], lit_at=np.repeat(forest_lit_at(Q[:, 0], Q[:, 1]), n // len(Q)), tint=np.tile(A(mk.srgb("#FFB23E")), (n, 1)))
    return col
