"""ENV_terrain: the snow of the valley, built in place. Every point lies on core.world.ground_z(), which reads ground.npz (made by make_data.py from shape06.ground).

It lies 12 cm lower where 05 paves (square r < 21.7, Main Street abs(x) < 4.6) and 25 cm lower under the ice of ENV_lake. Beyond the data (x +-420, y -620..420) the mountains go on.
Attributes: path 0..1 trodden snow, rock 0..1 where stone may show on steep faces. ENV_terrain_drift is the snowdrift Marmalade lands in (SH110), on top of the square.
"""
import math

import numpy as np

import grid06 as GR
import ground06 as G6
import kit06 as K
import land06 as L
import shape06 as S
from core import world as W
from lib import drift as D, mat_lib

ASSET_ID = "ENV_terrain"
DEPS = [*L.DEPS, "lib/drift.py", "assets/06/cams.json", "assets/06/lens.npz", *[f"assets/06/feet/{s}.npz" for s in G6.OUTDOOR if (G6.HERE / "feet" / f"{s}.npz").exists()]]
FINER = {"proxy": 3.0, "mid": 1.15, "hero": 0.8}                                    # times the errors grid06 allows


def heights(x, y):
    z = W.ground_z(x, y)
    under = (np.hypot(x, y) < 21.7) | ((np.abs(x) < 4.6) & (y > -94.2) & (y < -20.3))
    ice = np.hypot(x, y - S.LAKE[1]) < 34.5
    return z - 0.12 * under - 0.25 * ice, under, ice


def painted(x, y):
    """What the snow material reads: trodden snow, rock, lamplight from windows, lamplight from lit trees."""
    rl, dr = np.hypot(x, y - S.LAKE[1]), np.abs(S.rail_near(x, y)[0])
    path = np.maximum.reduce([(1 - S.smooth(2.6, 4.6, np.abs(x))) * S.smooth(-104, -99, y) * (1 - S.smooth(-92, -90, y)), 0.7 * (1 - S.smooth(1.0, 7.0, S.floor_distance(x, y))),
                              0.55 * np.exp(-((rl - 37.2) / 1.2) ** 2), 0.6 * (1 - S.smooth(2.0, 3.4, dr))])
    # the slope behind the arches of the viaduct is plain snow: with stone and lantern light on it one sees a moon through the arch (SH010 f180-195)
    rock = S.smooth(-166, -172, y) * (1 - S.smooth(150, 220, np.abs(x))) * np.maximum(S.smooth(-178, -184, y), S.smooth(60, 75, np.abs(x)))
    below = S.smooth(S.ICE - 0.8, S.ICE - 2.4, W.ground_z(x, y)) * (y < -160) * (np.abs(x) < 70)
    return {"path": path, "rock": rock, "spill": L.spill(x, y), "woods": L.woods(x, y, firs=False) * (1 - below), "firs": L.fir_light(x, y)}


def drift_mesh(q, mats):
    """The drift of lib/drift.py as a mesh with two shape keys: "hit" (the landing) and "slide" (small slides on its flanks after it). lib.drift.strike() plays them."""
    st = {"proxy": 0.16, "mid": 0.025, "hero": 0.020}[q]                             # SH110 looks at it from 4.4 m
    c = W.snowdrift()
    g = np.arange(-math.ceil(D.REACH / st), math.ceil(D.REACH / st) + 1) * st
    X, Y = np.meshgrid(g, g)
    x, y = X.ravel(), Y.ravel()
    z = {k: D._all(x, y, *k) for k in ((0, 0), (1, 0), (0, 1))}
    floor = np.asarray(W.ground_z(x + c[0], y + c[1]), float)
    F = K.grid_faces(len(g), len(g))
    F = F[(np.maximum(z[0, 0], np.maximum(z[1, 0], z[0, 1]))[F] > -0.004).any(1)]
    use, F = np.unique(F, return_inverse=True)
    F = F.reshape(-1, 4)
    x, y, floor = x[use], y[use], floor[use]
    z = {k: np.maximum(v[use], -0.035) + floor for k, v in z.items()}
    lean = D.parts(x, y)[1] * 0.055                                                # the lip hangs over a little: the function gives heights only, the mesh leans out here
    flat = np.stack([x + c[0], y + c[1]], 1)
    keys = {k: np.c_[flat + np.outer(lean if k != (1, 0) else 0 * lean, (math.cos(D.LEE), math.sin(D.LEE))), v] for k, v in z.items()}
    parts, n0 = [keys], len(x)
    faces = [F]
    if q != "proxy":                                                               # clods that the landing throws out: they lie under the snow until then
        r = np.random.default_rng(2162)
        ns = {"mid": 10, "hero": 12}[q]
        for i in range({"mid": 190, "hero": 240}[q]):                              # most of them on the side of the lens (south): a few large pieces of crust, many small ones round them
            near = i % 4 != 0
            a = r.normal(-math.pi / 2, 0.62) if near else r.uniform(0, 2 * math.pi)
            d, w = 0.55 + 1.85 * r.beta(1.6, 1.7), 0.011 + 0.075 * r.random() ** (3.2 if i > 12 else 0.7)
            if i <= 12:                                                            # the large ones: not on his face, not in a row
                a, d = -math.pi / 2 + r.uniform(-1.05, 1.05), r.uniform(0.85, 1.95)
            p = np.array([d * math.cos(a), d * math.sin(a) - 0.12])
            V, Q = K.ball((0, 0, 0), 1.0, ns, ns // 2)
            V = np.asarray(V, float)
            f = r.uniform(0, 6.3, 3)
            V = np.sign(V) * np.abs(V) ** (0.62 if w > 0.045 else 0.85)                    # broken, not rolled: pieces with blunt corners
            V = V * (1 + 0.16 * np.sin(V[:, [1]] * 3 + f[0]) + 0.13 * np.sin(V[:, [0]] * 4 + f[1]) + 0.10 * np.sin(V[:, [2]] * 5 + f[2])) * w * np.array([1.0, r.uniform(0.6, 0.95), r.uniform(0.38, 0.62) if w > 0.045 else r.uniform(0.6, 0.85)])
            t = r.uniform(0, 6.3)
            V[:, :2] = V[:, :2] @ np.array([[math.cos(t), math.sin(t)], [-math.sin(t), math.cos(t)]])
            f0, f1 = (float(W.ground_z(p[0] + c[0], p[1] + c[1])) + max(0.0, D.height(*p, hit=h)) for h in (0.0, 1.0))
            if w > 0.045:                                                          # tilted
                e = r.uniform(-0.45, 0.45)
                V[:, 1], V[:, 2] = V[:, 1] * math.cos(e) - V[:, 2] * math.sin(e), V[:, 1] * math.sin(e) + V[:, 2] * math.cos(e)
            down = V + (p[0] + c[0], p[1] + c[1], f0 - 0.12)
            parts.append({(0, 0): down, (0, 1): down, (1, 0): V + (p[0] + c[0], p[1] + c[1], f1 + w * 0.30)})
            faces.append(np.asarray(Q) + n0)
            n0 += len(V)
    co = {k: np.concatenate([p[k] for p in parts]) for k in parts[0]}
    h = z[0, 0] - floor
    path = np.zeros(n0)
    path[:len(x)] = 0.75 * (1 - S.smooth(0.03, 0.13, h))
    hol = np.zeros(n0)                                                             # bluer in every hollow and under every step (material of the edges, ground06)
    a = np.maximum(D._all(X.ravel(), Y.ravel(), 1.0, 1.0), 0.0).reshape(X.shape)
    m = max(1, int(round(0.085 / st)))
    P = np.pad(a, m, mode="edge")
    u = np.pad(P.cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    s = 2 * m + 1
    hol[:len(x)] = (np.clip(((u[s:, s:] - u[:-s, s:] - u[s:, :-s] + u[:-s, :-s]) / s ** 2 - a - 0.002) / 0.016, 0, 1) * 0.9 + 0.10).ravel()[use]
    me = K.mesh(f"{ASSET_ID}_drift", co[0, 0], np.concatenate(faces), mats, 0, True, {"path": path, "rock": np.zeros(n0), "hollow": hol})
    return me, co


def build(quality):
    col, root = K.start(ASSET_ID)
    k = FINER[quality]
    x, y, F = GR.adaptive(lambda x, y: (heights(x, y)[0], np.stack([v if v.ndim == 1 else v.max(1) for n, v in painted(x, y).items() if n != "rock"], 1)), -420, -620, 210, 260,
                          lambda x, y: heights(x, y)[1] + 2 * heights(x, y)[2], cell=170 * k, err=1.0 * k, slope=0.085 * k, tint=0.07 * k,
                          limit=lambda x, y: np.where((np.abs(x) < 68) & (y > -170) & (y < 64), 0.030, 9.0))     # people walk here: what stands on ground_z stands on the snow
    mat = K.snow_land(col, root)
    K.link(f"{ASSET_ID}_ground", K.mesh(f"{ASSET_ID}_ground", np.stack([x, y, heights(x, y)[0]], 1), F, [mat], 0, True, painted(x, y)), col, root)
    me, co = drift_mesh(quality, [G6.snow_material(K, mat_lib)])
    o = K.link(f"{ASSET_ID}_drift", me, col, root)
    o.shape_key_add(name="Basis", from_mix=False)
    for name, k in (("hit", (1, 0)), ("slide", (0, 1))):
        sk = o.shape_key_add(name=name, from_mix=False)
        sk.data.foreach_set("co", co[k].astype("f").ravel())
        sk.value = 0.0
    G6.build(quality, col, root)                                                   # drifts, prints, sledge tracks and crumbs on 05's paving
    return col
