"""06: the bank of the lake as one surface of snow: a thick ragged lip that hangs a little over the ice, slumped places with lumps at their foot, the ways people trod down to the ice, a slide of the children, mounds round the
reeds. Bearings: 0 = south, 180 = north (the village), + = east. Where somebody stands in a shot the bank stays as low as the ground. Used by ENV_lake.py; numpy only.
    python assets/06/shore06.py        numbers, and the bank from above -> build/tmp06_shore.png"""
import os

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import math
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [p for p in (str(ROOT), str(ROOT / "assets" / "06")) if p not in sys.path]
import land06 as L
import shape06 as S
from core import world as W

A = np.array
CX, CY, ICE = W.LAKE
N = S.Noise(151)
smooth = S.smooth
L_DEPS = ["assets/05/footprints.json", "assets/05/paths.json", *[f"assets/06/feet/{q.name}" for q in sorted((Path(__file__).parent / "feet").glob("*.npz"))]]
R0, R1 = 33.55, 41.2                                                                # the surface reaches from the ice to where it goes under the terrain
# ways down to the ice: bearing at the top, at the ice, steps, size of the feet
WAYS = [(127, 131, 1, 0.12), (143, 139, 1, 0.10), (152, 156, 2, 0.12), (163, 161, 1, 0.085), (171, 175, 3, 0.12), (177, 178, 4, 0.14), (183, 182, 4, 0.12), (189, 185, 3, 0.10), (197, 201, 2, 0.12), (208, 205, 1, 0.10), (221, 217, 1, 0.12), (233, 236, 1, 0.10)]
SLIDE = 168.0                                                                      # the children slide down here
# reeds in groups of three and five: bearing of the group, [(degrees beside it, radius, length along the bank, stems)]
REEDS = [(134, [(-1.6, 35.1, 1.1, 46), (0.4, 34.7, 0.7, 30), (2.0, 35.4, 0.5, 18)]), (147.5, [(-1.2, 34.9, 0.9, 40), (0.9, 35.3, 0.6, 22), (2.6, 34.8, 0.4, 14)]), (158.5, [(-0.6, 35.0, 0.5, 20), (0.8, 34.8, 0.35, 12), (1.8, 35.3, 0.3, 9)]),
         (193.5, [(-1.5, 35.0, 0.6, 24), (0.2, 34.7, 0.9, 42), (1.7, 35.3, 0.5, 18)]), (212.5, [(-2.2, 35.0, 0.5, 18), (-0.6, 34.7, 1.0, 48), (1.0, 35.3, 0.8, 34), (2.4, 34.9, 0.4, 14), (3.4, 35.4, 0.3, 9)]), (229, [(-1.0, 34.9, 0.9, 40), (0.9, 35.2, 0.6, 26), (2.2, 34.8, 0.4, 14)]),
         (112, [(-1.0, 35.0, 0.9, 36), (1.0, 34.8, 0.6, 22), (2.3, 35.3, 0.4, 12)]), (262, [(-1.0, 35.0, 0.9, 36), (1.0, 34.8, 0.6, 22), (2.3, 35.3, 0.4, 12)]), (60, [(-1.0, 35.0, 0.9, 30), (1.4, 34.8, 0.6, 20), (2.6, 35.2, 0.4, 10)]), (300, [(-1.0, 35.0, 0.9, 30), (1.4, 34.8, 0.6, 20), (2.6, 35.2, 0.4, 10)])]


def place(b, r):
    t = np.radians(b)
    return CX + r * np.sin(t), CY - r * np.cos(t)


@lru_cache(None)
def stand():
    """(x, y) of the feet on the bank, all shots."""
    out = [np.zeros((0, 2))]
    for f in sorted((Path(__file__).parent / "feet").glob("*.npz")):
        P = np.load(f)["rows"][:, 3:5].astype(float)
        out.append(P[np.abs(np.hypot(P[:, 0] - CX, P[:, 1] - CY) - 37.5) < 5.0])
    return np.unique(np.round(np.concatenate(out), 1), axis=0)


def near(x, y, reach=1.2):
    """Distance to the next foot, at most `reach`."""
    d = np.full(x.shape, reach)
    for px, py in stand():
        w = np.nonzero((np.abs(x - px) < reach) & (np.abs(y - py) < reach))
        d[w] = np.minimum(d[w], np.hypot(x[w] - px, y[w] - py))
    return d


@lru_cache(None)
def steps():
    """(bearing, radius, direction, size) of the prints on the ways."""
    rng, out = np.random.default_rng(152), []
    for a, b, n, size in WAYS:
        for k in range(n):
            a_, b_ = a + rng.normal(0, 0.9) * (n > 1), b + rng.normal(0, 0.9) * (n > 1)
            q = np.arange(R1 - 0.6, 34.2, -rng.uniform(0.36, 0.46))
            u = (R1 - q) / (R1 - 34.2)
            t = a_ + (b_ - a_) * u + 0.7 * math.sin(k * 2.1) * np.sin(u * 3.1 + a)                # degrees; 1 degree is 0.63 m
            side = np.where(np.arange(len(q)) % 2, 1, -1) * (0.06 + 0.35 * size)
            out.append(np.column_stack([t + np.degrees(side / q), q + rng.normal(0, 0.03, len(q)), np.radians(t) + rng.normal(0, 0.15, len(q)), np.full(len(q), size)]))
    return np.concatenate(out)


def lip(b):
    """(radius of the edge, its height) at a bearing in degrees."""
    s = np.radians(b) * 35.0
    e = 35.55 + 0.62 * N.fbm(s / 5.5, 0 * s + 3, 2) + 0.26 * N.fbm(s / 1.5, 0 * s + 8, 2) + 0.09 * N.fbm(s / 0.38, 0 * s + 12, 2)
    h = 0.20 + 0.13 * N.fbm(s / 3.4, 0 * s + 21, 2) + 0.05 * N.fbm(s / 0.9, 0 * s + 31, 2)
    broken = smooth(0.08, 0.34, N.fbm(s / 3.2, 0 * s + 44, 2))                                    # slumped places
    return e, np.clip(h, 0.05, 0.34) * (1 - 0.75 * broken), broken


def surface(b, r):
    """b (columns, degrees) x r (rows) -> x, y, z, hollow. The lip leans over: its upper edge is moved towards the ice."""
    B, R = np.meshgrid(np.asarray(b, float), np.asarray(r, float))
    x, y = place(B, R)
    g = W.ground_z(x, y)
    e, h, broken = (q[None] for q in lip(np.asarray(b, float)))
    s = np.radians(B) * 35.0
    n1, n2, n3 = N.fbm(s / 2.4, R / 1.5, 2), N.fbm(s / 0.8, R / 0.6 + 40, 2), N.fbm(s / 0.24, R / 0.22 + 80, 2)
    # trodden ways: no lip there
    way = np.zeros(B.shape)
    u = (R1 - R) / (R1 - 34.2)
    for a, c, n, size in WAYS:
        way = np.maximum(way, smooth(1.0, 0.45, np.abs(B - (a + (c - a) * u)) * 0.63 / (0.34 + 0.24 * n)))
    slide = smooth(0.42, 0.24, np.abs(B - SLIDE - 0.5 * np.sin(R * 0.9)) * 0.63) * smooth(33.0, 34.0, R) * smooth(40.6, 39.4, R)
    foot = near(x, y)
    free = smooth(0.35, 1.05, foot)
    h = h * (1 - 0.80 * way) * (0.15 + 0.85 * free) * (1 - 0.9 * slide)
    d = R - e
    q = np.clip(d / (0.05 + 0.9 * h), 0, 1)
    edge = np.sqrt(np.clip(1 - (1 - q) ** 2, 0, 1))
    k = np.exp(-(np.maximum(d - 0.25, 0) / 1.15) ** 1.5)                                         # behind the lip the bank is one long soft slope
    up = edge * (h * k + (0.055 + 0.045 * n1 + 0.016 * n2) * (1 - k) * free * (1 - 0.6 * way) + 0.016 * n2 * free * k)
    # before the edge: a thin apron over the ice with the lumps that broke off
    fall = np.clip(0.030 + 0.050 * np.exp(-((d + 0.25) / 0.30) ** 2) * (0.35 + broken) + 0.030 * n2, 0.0, None) * smooth(-1.5, -0.1, d + 0.35 * n1)
    lumps = smooth(0.18, 0.42, n3 + 0.5 * n2) * smooth(-0.95, -0.10, d) * smooth(0.12, -0.02, d) * (0.045 + 0.09 * broken) * (1 - way)
    up = np.where(d > 0, np.maximum(up, 0.02), 0) + (1 - edge) * (fall + lumps) * free
    # mounds round the reeds
    for at, G in REEDS:
        for db, rr, l, n in G:
            du, dv = (B - at - db) * 0.61, R - rr - 0.1
            k = np.exp(-((du / (l * 0.75)) ** 2 + (dv / 0.42) ** 2))
            up = up + 0.13 * k * free * (1 + 0.5 * n2)
    pit, rim = np.zeros(B.shape), np.zeros(B.shape)
    P = steps()
    db, dr = b[1] - b[0], r[1] - r[0]
    for t, rr, a, size in P[(P[:, 0] > b[0] + 1) & (P[:, 0] < b[-1] - 1)]:
        j, i = int((t - b[0]) / db), int(np.searchsorted(r, rr))
        m, k = int(0.30 / (math.radians(db) * 35)) + 1, int(0.30 / 0.05) + 2
        w = (slice(max(i - k, 0), i + k + 1), slice(max(j - m, 0), j + m + 1))
        o = np.hypot((B[w] - t) * 0.61 / (size * 0.72), (R[w] - rr) / (size * 1.05)) - 1
        pit[w] = np.maximum(pit[w], smooth(0.30, -0.45, o))
        rim[w] = np.maximum(rim[w], np.exp(-((o - 0.55) / 0.35) ** 2))
    pit, rim = pit * free, rim * free * (1 - pit)
    up = up + 0.020 * way * free
    up = up - 0.055 * pit * smooth(0.0, 0.05, up) + 0.022 * rim - 0.05 * slide * free
    up = up + 0.030 * (d > 0) * edge * free                                                      # clear of the terrain mesh below
    up = np.where(foot < 0.45, np.minimum(up, 0.012), up)
    out = smooth(R1 - 0.1, R1 - 1.6, R + 0.6 * n1)
    z = np.maximum(g, ICE) + up * out - 0.07 * (1 - out)
    k = smooth(-0.55, -1.35, d + 0.25 * n1 + 0.10 * n2)                                            # the snow runs out thin on the ice: no step, one sees its face from the 30 cm of SH040
    thin = g - 0.012 + smooth(33.9, 34.5, R) * (0.036 + 0.030 * n1 + 0.012 * n2)                    # but it stays over the terrain, whose cut edge lies at 34.5
    z = z * (1 - k) + np.minimum(z, thin) * k
    z = np.where((R > 34.40) & (out > 0.99), np.maximum(z, g + 0.012), z)
    shade = np.exp(-(np.maximum(-d, 0) / 0.16) ** 2) * (d < 0.02) * np.clip(h / 0.12, 0, 1)            # under the lip
    hollow = np.clip(1.0 * pit + 0.75 * shade + 0.30 * way + 0.55 * slide - 0.4 * rim, 0, 1) * free
    lean = 0.42 * h * edge * np.exp(-np.maximum(d, 0) / 0.16) * (d > 0) * free
    x, y = place(B, R - lean)
    return x, y, z, hollow


def parts(quality):
    """[(bearings, radii)]: fine where SH040 and SH010 look, the north half; coarse behind them."""
    c, k = {"proxy": (0.20, 0.5), "mid": (0.052, 0.13), "hero": (0.040, 0.10)}[quality]
    radii = lambda q: np.r_[np.arange(R0, 37.2, q), np.arange(37.2, R1 + 0.02, q * 1.5)]
    deg = lambda q: math.degrees(q / 35.0)
    return [(np.arange(108.0, 252.0 + deg(c), deg(c)), radii(c)), (np.arange(252.0, 468.0 + deg(k), deg(k)), radii(k))]


def build(quality, col, root, aid, mat, K):
    bag, n = [], 0
    for b, r in parts(quality):
        x, y, z, hol = surface(b, r)
        m = len(b)
        F = K.grid_faces(m, len(r))
        V = np.stack([x, y, z], -1).reshape(-1, 3)
        F = F[(V[F][:, :, 2] > ICE - 0.006).any(1)]
        bag.append((V, F + n, hol.ravel()))
        n += len(V)
    V, F, hol = np.concatenate([q[0] for q in bag]), np.concatenate([q[1] for q in bag]), np.concatenate([q[2] for q in bag])
    use, F = np.unique(F, return_inverse=True)
    V, hol, F = V[use], hol[use], F.reshape(-1, 4)
    K.link(f"{aid}_bank", K.mesh(f"{aid}_bank", V, F, [mat], 0, True, {"path": hol * 0, "rock": hol * 0, "hollow": hol, "spill": L.spill(V[:, 0], V[:, 1]), "woods": L.woods(V[:, 0], V[:, 1])}), col, root)
    print(f"[film] {aid}: bank {len(F)} faces")


def reeds(quality):
    """[(points (4, 3), radii, kind)]: kind 0 = stem, 1 = blade that bends over, 2 = cattail (centre, half height), one list per group."""
    rng = np.random.default_rng(153)
    share = {"proxy": 0.35, "mid": 1.0, "hero": 1.3}[quality]
    for at, G in REEDS:
        lean = rng.normal(0, 0.10) + 0.12                                          # the wind of the last storm bent the whole group one way
        for db, rr, l, n in G:
            for _ in range(int(n * share)):
                u, v = np.clip(rng.normal(0, 0.45, 2), -1.1, 1.1)
                x, y = place(at + db + math.degrees(u * l / 35.0), rr + v * 0.30)
                z = max(float(W.ground_z(x, y)), ICE) + 0.02
                tall = (1.45 if l > 0.7 else 1.15) * (1 - 0.35 * u * u) * rng.uniform(0.62, 1.08)
                t = math.radians(at)
                a = A([math.cos(t), math.sin(t)]) * (lean + rng.normal(0, 0.07)) + rng.normal(0, 0.06, 2)
                q = np.linspace(0, 1, 5)[:, None]
                yield "stem", A([x, y, z]) + q * A([0, 0, tall]) + q * q * A([a[0], a[1], 0]) * tall, rng.random()


if __name__ == "__main__":
    import time
    from PIL import Image
    t0 = time.time()
    print(len(stand()), "places where feet are on the bank,", len(steps()), "steps on the ways")
    b, r = parts("mid")[0]
    x, y, z, hol = surface(b, r)
    print("grid", z.shape, "highest over the ground %.2f m" % (z - np.maximum(W.ground_z(x, y), ICE)).max(), "%.1f s" % (time.time() - t0))
    gz, gb = np.gradient(z, 0.052)
    s = np.clip(0.62 + 0.55 * gb - 0.35 * gz, 0, 1.1)[..., None] * (A([235, 242, 255]) * (1 - 0.5 * hol[..., None]) + A([135, 150, 220]) * 0.5 * hol[..., None])
    s = np.where((z < ICE - 0.004)[..., None], A([50, 80, 130]), s)
    im = Image.fromarray(np.clip(s[::-1], 0, 255).astype("u1"))
    w = im.width // 3
    o = Image.new("RGB", (w, im.height * 3 + 20))
    for i in range(3):
        o.paste(im.crop((i * w, 0, (i + 1) * w, im.height)), (0, i * (im.height + 10)))
    o.resize((o.width * 2, o.height * 2)).save(ROOT / "build" / "tmp06_shore.png")
