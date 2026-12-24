"""ENV_village: the 40 houses round the square, behind the shops and on the two knolls, the paths between them and everything in their yards.
Shops: ENV_mainstreet. Design and places: layout05.py, house05.py, yards05.py (writes paths.json)."""
import json
import math

import numpy as np

import layout05 as L
import yards05
from core import world as W
from env05 import Env
from inst05 import facing
from kit05 import A, B, Wobble, rot, smooth

ASSET_ID = "ENV_village"
DEPS = ["assets/05/paths.json"]
NEAR = {"ring1": 1, "ring2": 1, "back": 1, "hill": 1}          # all of them: the lake (SH010) and the air (SH100) see the far ones best, and roofs with icing need the finer snow (+0.3 M triangles)
UPRIGHT = ("woodpile", "sledge_up", "shovel_stand", "well", "laundry", "birdhouse", "firlet", "barrel", "canes")
FENCES = ("picket", "hedge", "rail", "wallet")


def paths(E, data):
    """All paths are one surface: a grid of cells within 1.3 m of a path. In the middle the snow is trodden, on both sides lie soft banks that run out under the snow of 06."""
    c = (0.42, 0.27, 0.20)[E.q]
    P = np.concatenate([np.asarray(p["points"], float) for p in data])
    xs, ys = np.arange(P[:, 0].min() - 2.4, P[:, 0].max() + 2.4, c), np.arange(P[:, 1].min() - 2.4, P[:, 1].max() + 2.4, c)
    near = np.zeros((len(xs), len(ys)), bool)                                                  # first roughly, then the exact distance only where it matters
    for p in data:
        Q = np.asarray(p["points"], float)
        t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
        s = np.linspace(0, t[-1], int(t[-1] / 0.5) + 2)
        i, j = np.round((np.interp(s, t, Q[:, 0]) - xs[0]) / c).astype(int), np.round((np.interp(s, t, Q[:, 1]) - ys[0]) / c).astype(int)
        r = int((p["width"] / 2 + 1.6) / c) + 1
        for a, b in zip(i, j):
            near[max(0, a - r):a + r + 1, max(0, b - r):b + r + 1] = True
    I, J = np.nonzero(near)
    x, y = xs[I], ys[J]
    d, h = yards05.polyline_distance(x, y, data)
    w1, w2, w3 = Wobble(91), Wobble(92), Wobble(93)
    e = d - h + 0.16 * w1(x * 0.9, y * 0.9, 0 * x) + 0.05 * w2(x * 3.5, y * 3.5, 0 * x)          # 0 at the edge of the trodden part
    bank = np.where(e < 0.22, smooth(-0.22, 0.22, e), 1 - smooth(0.22, 1.05, e))
    z = 0.035 + (0.19 + 0.06 * w3(x * 0.7, y * 0.7, 0 * x)) * bank - 0.13 * smooth(0.45, 1.12, e) + 0.012 * w2(x * 4.4, y * 4.4, 0 * x + 3) * (e < 0.1)
    R = np.hypot(x, y)
    z = np.where(R < 22.6, np.minimum(z, 0.045), z) - 0.10 * smooth(22.4, 21.7, R)                # into the rim of the square
    z = z - 0.12 * ((np.abs(x) < 11.4) & (y < -26) & (y > -94)) - 0.05 * smooth(6.5, 4.0, np.abs(x)) * (y < -94)
    z = z - (0.19 * bank) * smooth(-92.5, -96.5, y) * 0.75                                     # flat where the lanes come round to the gate
    keep = e < 1.15
    n = np.full(near.shape, -1)
    n[I[keep], J[keep]] = np.arange(keep.sum())
    q = np.stack([n[:-1, :-1], n[1:, :-1], n[1:, 1:], n[:-1, 1:]], -1).reshape(-1, 4)
    q = q[(q >= 0).all(1)]
    x, y, z, e = x[keep], y[keep], z[keep], e[keep]
    b = B()
    b.put(np.stack([x, y, W.ground_z(x, y) + z], 1), q, ("path", None), True, up=(0, 0, 1), tip=smooth(0.12, -0.12, e))
    E.put(b, "paths")


def yard(E, data):
    r, own, lamps = np.random.default_rng(8), np.random.default_rng(88), [(x, y) for x, y, _ in data["lanterns"]]
    for part, x, y, yaw, scale, _, colour in data["things"]:
        R, z, s = facing(yaw), float(W.ground_z(x, y)), scale
        if part in FENCES:                                                                       # they follow the slope
            u = R[:, 0] * 0.75
            z0, z1 = float(W.ground_z(x - u[0], y - u[1])), float(W.ground_z(x + u[0], y + u[1]))
            R, z, s = R @ rot(y=-math.degrees(math.atan2(z1 - z0, 1.5))), (z0 + z1) / 2, (scale, 1, r.uniform(0.92, 1.08))
            if part == "hedge":
                if own.random() < 0.13:                                                          # one shrub died last summer
                    continue
                s = (scale * own.uniform(0.86, 1.04), own.uniform(0.9, 1.25), own.uniform(0.70, 1.18))
            if min(math.hypot(x - u_, y - v_) for u_, v_ in lamps) > 6.5:                          # somebody has hung a small lantern on the fence, or stood one in the snow before the hedge
                lamps.append((x, y))
                out = R[:, 1] * (0.0 if part == "picket" else -0.62)
                E.inst.add(("fencelight",), (x + out[0], y + out[1], float(W.ground_z(x + out[0], y + out[1]))), R @ rot(z=own.uniform(-25, 25)), own.uniform(0.9, 1.1), glow="#FFB45A", lit_at=L.lit_at(x, y))
        else:
            gx, gy = (float(W.ground_z(x + 0.4, y) - W.ground_z(x - 0.4, y)) / 0.8, float(W.ground_z(x, y + 0.4) - W.ground_z(x, y - 0.4)) / 0.8)
            k = 0.0 if part in UPRIGHT else 1.0                                                   # low things lie on the slope, the others stand
            n = A((-gx * k, -gy * k, 1.0)) / math.sqrt(1 + k * (gx * gx + gy * gy))
            u = np.cross(R[:, 1], n)
            u /= np.linalg.norm(u)
            R = np.stack([u, np.cross(n, u), n], 1) @ rot(x=r.uniform(-2, 2), y=r.uniform(-2, 2))
        E.inst.add((part,), (x, y, z), R, s, tint=colour or "#EADFC6", tint2="#EADFC6")
    for x, y, yaw in data["lanterns"]:
        E.inst.add(("postlantern",), (x, y, float(W.ground_z(x, y))), facing(yaw) @ rot(x=r.uniform(-4, 4), y=r.uniform(-4, 4)), r.uniform(0.95, 1.1), glow="#FFB45A", lit_at=L.lit_at(x, y))


def build(quality):
    E = Env(ASSET_ID, quality)
    data = json.loads(yards05.FILE.read_text("utf-8"))
    for s in L.HOUSES:
        E.house(s, NEAR.get(s["id"].split("_")[0], 0))
    paths(E, data["paths"])
    yard(E, data)
    E.lights("LGT_square", "LGT_back", "LGT_hill")
    return E.done()
