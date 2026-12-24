"""08. Camera path of SH080 through free air: the tree as a grid of points (build/08_tree_pts.npz, 4 cm), a net of places round his head per 4 frames, the best chain through them (Viterbi), then smooth keys.
    python assets/08/tools/climb.py            searches and prints keys
    python assets/08/tools/climb.py --check    measures the camera that is in shots/SH080/camera.py: hidden frames, free space at the lens, angle to his face"""
import sys

import numpy as np
from scipy.interpolate import CubicSpline
from scipy.ndimage import distance_transform_edt

sys.path[:0] = [".", "assets/08/tools"]
from face import facing                                            # noqa: E402
from lib import hero_path as hp                                    # noqa: E402

A, B, C = 1441, 1680, 0.08
F = np.arange(A, B + 1)
LO = np.array((-13.0, -13.0, 1.0))
N = (326, 326, 415)


def grid():
    z = np.load("build/08_tree_pts.npz")
    g = np.zeros(N, bool)
    i = ((z["g"][:, :3] * 0.04 - LO) / C).astype(int)
    ok = ((i >= 0) & (i < N)).all(1)
    g[tuple(i[ok].T)] = True
    return g, distance_transform_edt(~g).astype(np.float32) * C


def look(a, p):
    i = ((p - LO) / C).astype(int)
    ok = ((i >= 0) & (i < N)).all(-1)
    i = np.where(ok[..., None], i, 0)
    return np.where(ok, a[i[..., 0], i[..., 1], i[..., 2]], a.dtype.type(0) if a.dtype == bool else a.dtype.type(3))


V, H = facing("SH080", A, B)
BODY = np.asarray(hp.track("pos", A, B, 0, "SH080"))


def seen(g, cam, f, steps=90):
    """cam (n,3), f: one frame index or n of them: share of 7 points of head and chest that the lens sees"""
    h, b, v = (np.broadcast_to(q[f], cam.shape) for q in (H, BODY, V))
    w = cam - h
    d = np.linalg.norm(w, axis=1)[:, None]
    w = w / d
    r = np.cross(w, (0, 0, 1.0))
    r /= np.linalg.norm(r, axis=1)[:, None]
    u = np.cross(r, w)
    T = np.stack([h, h + r * .22, h - r * .22, h + u * .2, h - u * .16, h + v * .22, h * .5 + b * .5], 1)
    t = np.linspace(0.0, 1.0, steps)
    P = cam[:, None, None] + (T[:, :, None] - cam[:, None, None]) * t[:, None]
    hit = look(g, P)
    away = np.linalg.norm(P - T[:, :, None], axis=-1) > 0.42                 # what touches him (bough under his paws) does not count
    return ((hit & away).sum(-1) < 2) @ (np.array((3, 2, 2, 1, 2, 3, 1)) / 14.0)


def judge(pos, g, e):
    s = seen(g, pos, np.arange(len(F)))
    w = pos - H
    ang = np.degrees(np.arccos(np.clip((w / np.linalg.norm(w, axis=1)[:, None] * V).sum(1), -1, 1)))
    return s, look(e, pos), ang


def runs(m):
    out, k = [], None
    for f, x in zip(F, m):
        if x and k is None:
            k = f
        if not x and k is not None:
            out.append((int(k), int(f - 1)))
            k = None
    return out + ([(int(k), B)] if k is not None else [])


def tell(pos, g, e):
    s, c, ang = judge(pos, g, e)
    v = np.linalg.norm(np.diff(pos, axis=0), axis=1) * 24
    print("hidden (<.35 seen):", int((s < .35).sum()), runs(s < .35))
    print("half   (<.70 seen):", int((s < .70).sum()), runs(s < .70))
    print("lens nearer than .5 m:", runs(c < .5), " smallest %.2f at f%d" % (c.min(), F[c.argmin()]))
    print("angle <=75: %.0f %%  <=50: %.0f %%" % (100 * (ang <= 75).mean(), 100 * (ang <= 50).mean()), " speed max %.1f m/s at f%d" % (v.max(), F[v.argmax()]))
    print("free m ", " ".join(f"{f}:{x:.1f}" for f, x in zip(F[::12], c[::12])))
    print("dist", np.round(np.linalg.norm(pos - H, axis=1)[::20], 1))
    return s, c, ang


def search(g, e, step=4, w_ang=1.0, w_move=1.0, top=48.0):
    K = np.arange(0, len(F), step)
    base = np.asarray(hp.track("head", A, B, 11, "SH080"))
    az, el, di = np.radians(np.arange(0, 360, 10)), np.radians(np.arange(-30, top + 1, 9)), np.array((2.6, 3.1, 3.7, 4.4, 5.2))
    a, l, d = (x.ravel() for x in np.meshgrid(az, el, di, indexing="ij"))
    O = np.stack([np.sin(a) * np.cos(l), -np.cos(a) * np.cos(l), np.sin(l)], 1) * d[:, None]
    cost = []
    for k in K:
        p = base[k] + O
        q = []
        for j in range(k, min(k + step, len(F)), 2):
            p = base[j] + O
            s, c = seen(g, p, j), look(e, p)
            w = p - H[j]
            dist = np.linalg.norm(w, axis=1)
            ang = np.degrees(np.arccos(np.clip((w / dist[:, None]) @ V[j], -1, 1)))
            q.append(6 * (1 - s) ** 1.5 + 8 * np.clip((0.95 - c) / 0.5, 0, 2) ** 2 + w_ang * np.clip((ang - 45) / 60, 0, 2) ** 2 * 2 + 0.25 * np.abs(dist - 3.4) + np.where(p[:, 2] < 0.6, 50, 0)
                     + want(F[j], l, dist))
        cost.append(np.mean(q, 0))
    M = w_move * (np.linalg.norm(O[:, None] - O[None], axis=2) / 0.45) ** 2
    J, back = cost[0], []
    for c in cost[1:]:
        t = J[:, None] + M
        b = t.argmin(0)
        back.append(b)
        J = t[b, np.arange(len(b))] + c
    i = [int(J.argmin())]
    for b in back[::-1]:
        i.append(int(b[i[-1]]))
    return K, O[i[::-1]], base


def want(f, l, dist):
    """the picture wishes of the shot: high above him at the slip, below him at the end with the star over him"""
    e = np.degrees(l)
    if f >= 1668:
        return ((e + 25) / 20) ** 2
    if 1585 <= f <= 1612:
        return 0.6 * ((e - 32) / 20) ** 2
    return 0.25 * ((e - 18) / 20) ** 2


def smooth(K, O, base, gap=12, s=1.2):
    from scipy.ndimage import gaussian_filter1d
    X = CubicSpline(K, gaussian_filter1d(O, s, axis=0, mode="nearest"), axis=0)
    k = np.unique(np.r_[np.arange(0, len(F), gap), len(F) - 1])
    return k, X(k)


def path(k, X, base):
    return base + CubicSpline(k, X, axis=0, bc_type="natural")(np.arange(len(F)))


NAMED = np.array([0.6 + 0.9 * any(p <= f <= q for p, q in ((1472, 1500), (1545, 1560), (1585, 1612), (1628, 1645))) for f in F])


def refine(k, X, base, g, e, n=2500, seed=0, w_ang=1.0, pins=(), calm=0.0012):
    """small random steps of the keys while hidden frames, near geometry, face angle and jerk get better"""
    rng = np.random.default_rng(seed)

    def val(X):
        p = path(k, X, base)
        s, c, ang = judge(p, g, e)
        off = p - base
        acc = np.diff(p, 2, axis=0) * 576
        el = np.degrees(np.arcsin(np.clip(off[:, 2] / np.linalg.norm(off, axis=1), -1, 1)))
        w = np.array([want(f, np.radians(x), 0) for f, x in zip(F, el)])
        return (6 * np.clip((.8 - s) / .8, 0, 1) ** 1.2 + 8 * np.clip((0.9 - c) / 0.5, 0, 2) ** 2 + 3 * w_ang * NAMED * np.clip((ang - 45) / 60, 0, 2) ** 2 + 0.25 * np.abs(np.linalg.norm(p - H, axis=1) - 3.6) + w * (F < 1650)).mean() + calm * (acc ** 2).sum(1).mean()
    free = [i for i in range(len(k)) if F[k[i]] not in pins]
    v = val(X)
    for i in range(n):
        Y = X.copy()
        j = free[rng.integers(len(free))]
        Y[j] += rng.normal(0, 0.30 * (1 - 0.8 * i / n), 3)
        if j + 1 in free and rng.random() < .4:
            Y[j + 1] += Y[j] - X[j]
        w = val(Y)
        if w < v:
            v, X = w, Y
    return X, v


if __name__ == "__main__":
    g, e = grid()
    if "--check" in sys.argv:
        import importlib.util
        s = importlib.util.spec_from_file_location("cam", "shots/SH080/camera.py")
        m = importlib.util.module_from_spec(s)
        s.loader.exec_module(m)
        tell(np.asarray(m.move().pos), g, e)
    elif "--from" in sys.argv:                                     # --from keys.txt seed rounds: goes on from printed keys, the end stays as 00 accepted it
        t = [l for l in open(sys.argv[sys.argv.index("--from") + 1]) if l.startswith("OFF")][-1]
        off = dict(eval(t.split("=", 1)[1]))
        off = {f: x for f, x in off.items() if f not in (1645, 1657, 1669)}
        off.update({1668: (2.54, -2.70, -1.32), 1680: (2.82, -1.70, -2.38)})
        if 1656 not in off:
            off.update({1644: (-0.95, -3.66, 0.52), 1656: (1.02, -3.59, -0.20)})
        k, X = np.array(sorted(off)) - A, np.array([off[f] for f in sorted(off)], float)
        base = np.asarray(hp.track("head", A, B, 11, "SH080"))
        seed, n = (int(v) for v in sys.argv[-2:])
        X, v = refine(k, X, base, g, e, n=n, seed=seed, pins=(1668, 1680), calm=0.004)
        print("--- seed %d value %.3f" % (seed, v))
        s, c, ang = tell(path(k, X, base), g, e)
        for p, q in ((1472, 1500), (1545, 1560), (1585, 1612), (1628, 1645)):
            print("named", p, q, "<=50: %.0f %%" % (100 * (ang[p - A:q + 1 - A] <= 50).mean()))
        print("OFF = [" + ", ".join("(%d, (%.2f, %.2f, %.2f))" % (F[i], *x) for i, x in zip(k, X)) + "]")
    else:
        K, O, base = search(g, e)
        k, X = smooth(K, O, base)
        print("--- chain, smoothed")
        tell(path(k, X, base), g, e)
        X, v = refine(k, X, base, g, e, n=int(sys.argv[1]) if len(sys.argv) > 1 else 1500)
        print("--- refined %.3f" % v)
        s, c, ang = tell(path(k, X, base), g, e)
        print("OFF = [" + ", ".join("(%d, (%.2f, %.2f, %.2f))" % (F[i], *x) for i, x in zip(k, X)) + "]")
        for i in range(0, len(F), 12):
            print(F[i], "seen %.2f free %.2f angle %.0f" % (s[i], c[i], ang[i]))
