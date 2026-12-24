"""What stands and hangs under the Great Tree: three rows of low boughs that hide the trunk, swags of fir with velvet, parcels on a blanket of snow, and where the small ornaments hang.
Only numbers (runs outside Blender). Picture: SH020 f584 and SH010 f440-480, where all this is the soft background right behind Marmalade's head.
Colour rule (contract, section 7): behind his orange head only teal, powder blue, mint and plum; raspberry, gold and coral stay at the sides."""
import os

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import json
import math
from functools import lru_cache
from pathlib import Path

import numpy as np

import shape06 as S
import tree06 as T

N = S.Noise(67)

A = np.array
TAU = 2 * math.pi


@lru_cache(None)
def _quiet():
    """(lens matrix, settings, middle of his head in pixels) of the frames in which he stands before the tree and one looks at his face: SH010 from f440, SH020 from f561 (before that he tumbles)."""
    D = json.loads((Path(__file__).with_name("cams.json")).read_text())
    out = []
    for sid, lo in (("SH010", 440), ("SH020", 561)):
        for k, e in D[sid].items():
            if int(k) >= lo and "ear_01.L" in e.get("bones", {}):
                M = np.array(e["m"]).reshape(4, 4)
                E = [T._pix(np.array([e["bones"][f"ear_01.{q}"][:3], e["bones"][f"ear_02.{q}"][3:]]), M, e["lens"])[0] for q in "LR"]
                out.append((M, e, float(np.mean([q[0, 0] for q in E])), E))
    return out


def at_his_ears(c, r, room=24.0):
    """tree06.at_ears() for one thing, but only for the frames in which he stands still enough to look at."""
    for M, e, _, E in _quiet():
        p, d, s = T._pix(c[None], M, e["lens"])
        f = e["lens"] / 1000
        R = r * s / d[0] + 960 * f * f / e["fstop"] / (e["focus"] - f) * abs(d[0] - e["focus"]) / d[0] / 0.036
        for a, b in E:
            t = np.clip((p[0] - a) @ (b - a) / max((b - a) @ (b - a), 1e-9), 0, 1)
            if np.linalg.norm(p[0] - a - t * (b - a)) < R + room:
                return True
    return False


def behind_him(X, wide=350.0):
    """True where a thing at X is seen less than `wide` pixels beside the middle of his head (the head is 290 wide either way), on our side of the tree."""
    X = np.atleast_2d(np.asarray(X, float))
    out = np.zeros(len(X), bool)
    for M, e, mid, _ in _quiet():
        p, d, s = T._pix(X, M, e["lens"])
        out |= (np.abs(p[:, 0] - mid) < wide) & (d > 0.5) & (p[:, 1] > -90)
    return out & (X[:, 1] < 1.5)


def ring(a, r, z):
    return np.stack([r * np.sin(a), -r * np.cos(a), np.broadcast_to(z, np.shape(a))], -1)


# ================================================================== low boughs
@lru_cache(None)
def low():
    """[(P (24, 3), row)]"""
    rng, out = np.random.default_rng(61), []
    for row, (n, z0, z1, r1, rise) in enumerate(((22, 3.00, 1.16, 4.95, 0.42), (18, 2.10, 0.70, 3.85, 0.30), (13, 1.30, 0.36, 2.75, 0.16))):
        a0 = rng.uniform(0, TAU)
        for i in range(n):
            a, r = a0 + TAU * (i + rng.uniform(-0.2, 0.2)) / n, r1 * rng.uniform(0.90, 1.08)
            zb, zt, t = z0 + rng.uniform(-0.15, 0.15), z1 + rng.uniform(-0.16, 0.16), np.linspace(0, 1, 24)
            z = zb + (zt - zb) * t ** 1.5 + 4 * rise * t * (1 - t) * 0.6 + 0.10 * S.smooth(0.82, 1.0, t)
            out.append((ring(a + rng.uniform(-0.10, 0.10) * t * t * 3, 0.45 + (r - 0.45) * t, z), row))
    return out


def _free(B, tip, gap=0.10):
    C, keep = T.climbers(), np.ones(len(B), bool)
    for f in (0.0, 0.5, 1.0):
        X = B + (tip - B) * f
        keep &= (T.capsule_gap(X, C) > gap) & (T.garland_gap(X) > 0.06)
    return keep


def _pack(B, D, size, snow, gap=0.10):
    """Rows of (base, direction, size, snow) into the form of tree06.sprays()."""
    B, D, size, snow = np.concatenate(B), np.concatenate(D), np.concatenate(size), np.concatenate(snow)
    D = D / np.linalg.norm(D, axis=1, keepdims=True)
    k = _free(B, B + D * (0.55 * size)[:, None], gap)
    rng = np.random.default_rng(3)
    return {q: v[k] for q, v in dict(base=B, yaw=np.arctan2(D[:, 1], D[:, 0]), pitch=np.arcsin(np.clip(D[:, 2], -1, 1)), roll=rng.uniform(-0.45, 0.45, len(B)), size=size, snow=snow).items()}


@lru_cache(None)
def low_sprays():
    """Clusters, not a carpet: every bough has fans to both sides, a few that hang and one that stands up, and gaps between them where the dark shows."""
    rng = np.random.default_rng(62)
    B, D, Z, W = [], [], [], []
    for P, row in low():
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        q = np.arange(0.55, L[-1], 0.125)
        q = q + rng.uniform(-0.04, 0.04, len(q))
        X = np.stack([np.interp(q, L, P[:, i]) for i in range(3)], 1)
        tan = np.stack([np.interp(q + 0.1, L, P[:, i]) - np.interp(q - 0.1, L, P[:, i]) for i in range(3)], 1)
        tan /= np.linalg.norm(tan, axis=1, keepdims=True)
        side = np.stack([-tan[:, 1], tan[:, 0], 0 * q], 1)
        s = np.where(np.arange(len(q)) % 2, 1.0, -1.0)[:, None]
        far = (q / L[-1])[:, None]
        B.append(X)
        D.append(tan * rng.uniform(0.55, 0.95, (len(q), 1)) + side * s * rng.uniform(0.55, 1.0, (len(q), 1)) + (0, 0, 1) * rng.uniform(-0.38, 0.06, (len(q), 1)))
        Z.append((1.38 - 0.42 * far[:, 0]) * rng.uniform(0.85, 1.12, len(q)))
        W.append(rng.random(len(q)) < 0.40)
        for step, up, out in ((3, (0.10, 0.50), 0.8), (3, (-1.15, -0.55), 0.55)):
            k = np.arange(rng.integers(0, step), len(q), step)
            B.append(X[k])
            D.append(tan[k] * out + side[k] * rng.uniform(-0.5, 0.5, (len(k), 1)) + (0, 0, 1) * rng.uniform(*up, (len(k), 1)))
            Z.append(rng.uniform(0.75, 1.05, len(k)))
            W.append(rng.random(len(k)) < (0.5 if up[0] > 0 else 0.0))
        for w in (-0.45, 0.0, 0.45):                                              # the tip: a fan of three
            B.append(X[-1:])
            D.append(tan[-1:] + side[-1:] * w + (0, 0, 0.05))
            Z.append(A([1.0 if w == 0 else 0.85]))
            W.append(A([w == 0]))
    return _pack(B, D, Z, W)


@lru_cache(None)
def low_snow():
    """Balls (x, y, z, radius, half height, melt): cushions on the low boughs, in groups, never a line."""
    rng, B = np.random.default_rng(63), []
    for P, row in low():
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        q = rng.uniform(0.9, 1.4)
        while q < L[-1] - 0.1:
            for k in range(rng.integers(3, 7)):
                w = rng.uniform(0.075, 0.165) * (1.15 - 0.35 * q / L[-1])
                p = A([np.interp(q + 0.10 * k, L, P[:, i]) for i in range(3)]) + (rng.uniform(-0.07, 0.07), rng.uniform(-0.07, 0.07), 0.055)
                B.append((*p, w, w * rng.uniform(0.42, 0.60), 0.05))
            q += rng.uniform(0.75, 1.6)
    B = A(B)
    return B[T.capsule_gap(B[:, :3], T.climbers()) > B[:, 3] + 0.05]


# ================================================================== swags of fir, with velvet and tinsel
NODES, PHASE = 12, -0.10                                                          # one knot left and one right of his head in SH020 f584


@lru_cache(None)
def swags():
    """[C (40, 3)]: middle line of each swag, from knot to knot. None where Marmalade climbs or slides."""
    rng, out = np.random.default_rng(64), []
    for i in range(NODES):
        a0, a1 = PHASE + TAU * i / NODES, PHASE + TAU * (i + 1) / NODES
        t = np.linspace(0, 1, 40)
        C = ring(a0 + (a1 - a0) * t, 6.42 + 0.14 * np.sin(math.pi * t), 1.80 - (0.60 + rng.uniform(-0.07, 0.07)) * 4 * t * (1 - t))
        if T.capsule_gap(C, T.climbers()).min() > 0.34 and T.garland_gap(C).min() > 0.30:
            out.append(C)
    return out


def _along(C, step, off=0.0):
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    q = np.arange(off, L[-1], step)
    X = np.stack([np.interp(q, L, C[:, i]) for i in range(3)], 1)
    t = np.stack([np.interp(q + 0.05, L, C[:, i]) - np.interp(q - 0.05, L, C[:, i]) for i in range(3)], 1)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    s = np.cross(t, (0, 0, 1.0))
    s /= np.linalg.norm(s, axis=1, keepdims=True)
    return q, X, t, s, np.cross(s, t)


@lru_cache(None)
def swag_sprays():
    rng = np.random.default_rng(65)
    B, D, Z, W = [], [], [], []
    for C in swags():
        for k in range(7):
            q, X, t, s, u = _along(C, 0.155, 0.022 * k)
            th = TAU * k / 7 + 0.9 * np.sin(q * 2.0) + rng.uniform(-0.3, 0.3, len(q))
            o = s * np.cos(th)[:, None] + u * np.sin(th)[:, None]
            B.append(X + o * 0.05)
            D.append(t * rng.uniform(0.5, 1.0, (len(q), 1)) * (1 if k % 2 else -1) + o * rng.uniform(0.7, 1.1, (len(q), 1)))
            Z.append(rng.uniform(0.42, 0.62, len(q)))
            W.append((rng.random(len(q)) < 0.45) & (o[:, 2] > 0.2))
    return _pack(B, D, Z, W, 0.05)


def swag_ribbon(pitch=0.62, width=0.115, R=0.185):
    """Strips (n, 3, 3) that wind round each swag: edge, middle, edge."""
    out = []
    for C in swags():
        q, X, t, s, u = _along(C, 0.028)
        th = TAU * q / pitch
        o = s * np.cos(th)[:, None] + u * np.sin(th)[:, None]
        r = R * (1 + 0.10 * np.sin(q * 7.0))
        w = 0.5 * width * (1 + 0.12 * np.sin(q * 11.0))
        out.append(np.stack([X + o * r[:, None] - t * w[:, None], X + o * (r + 0.012)[:, None], X + o * r[:, None] + t * w[:, None]], 1))
    return out


def tinsel(R=0.11):
    """(V, F): thousands of thin blades round lines that hang a little higher and further in than the swags. Silver and ice."""
    rng, V = np.random.default_rng(66), []
    for C in swags():
        t = np.linspace(0, 1, len(C))
        D = C * (0.955, 0.955, 1) + (0, 0, 1) * (0.13 + 0.42 * 4 * t * (1 - t))[:, None]
        q, X, d, s, u = _along(D, 0.0052)
        th = rng.uniform(0, TAU, len(q))
        o = s * np.cos(th)[:, None] + u * np.sin(th)[:, None] + d * rng.uniform(-0.5, 0.5, (len(q), 1))
        o /= np.linalg.norm(o, axis=1, keepdims=True)
        w = np.cross(o, d + rng.normal(0, 0.4, d.shape))
        w /= np.linalg.norm(w, axis=1, keepdims=True)
        ln = R * rng.uniform(0.6, 1.1, len(q))[:, None]
        V.append(np.stack([X - w * 0.0045, X + w * 0.0045, X + o * ln * 0.6 + w * 0.0045 - (0, 0, 0.012), X + o * ln - (0, 0, 0.035)], 1))
    V = np.concatenate(V)
    k = np.arange(len(V))[:, None] * 4
    return V.reshape(-1, 3), np.concatenate([k + A([[0, 1, 2, 3]])])


def knots():
    """[(place, angle)] of the velvet bows: every end of a swag once."""
    out = []
    for C in swags():
        for p in (C[0], C[-1]):
            if all(np.linalg.norm(p - q) > 0.5 for q, _ in out):
                out.append((p, math.atan2(p[0], -p[1])))
    return out


# ================================================================== snow on the ground, parcels
def edge(a):
    """Radius at which the blanket of snow runs out."""
    return 6.72 + 0.26 * np.sin(3 * a + 0.7) + 0.20 * np.sin(5 * a + 2.1) + 0.12 * np.sin(11 * a) + 0.05 * np.sin(23 * a + 1.0)


def blanket(x, y):
    """Height of the snow under the tree; below 0 outside its edge."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    r, e = np.hypot(x, y), edge(np.arctan2(x, -y))
    soft = 0.135 * S.smooth(e, e - 0.55, r) + 0.115 * S.smooth(e - 0.4, e - 2.4, r) + 0.12 * S.smooth(2.6, 1.2, r)
    lumpy = 0.055 * N.fbm(x * 0.9 + 3, y * 0.9 - 7, 3) + 0.016 * N.fbm(x * 3.6, y * 3.6 + 11, 2)
    return soft + lumpy * S.smooth(e, e - 0.7, r) - 0.02 + np.where(r > e, -0.08 * (r - e), 0.0)


@lru_cache(None)
def parcels():
    """[dict(c, size (w, d, h), yaw, paper, ribbon, bow, snow)]: groups of 3 and 5 round the tree. paper: index into PAPERS; the first COOL ones stand behind his head."""
    rng, out = np.random.default_rng(67), []

    def put(a, r, size, yaw, z=None, cool=False):
        c = A([r * math.sin(a), -r * math.cos(a), 0.0])
        base = float(blanket(c[0], c[1])) - 0.05 if z is None else z
        c[2] = base + size[2] / 2
        n = len(out)
        out.append(dict(c=c, size=size, yaw=yaw, cool=cool, n=n, snow=rng.random() < 0.45))
        return base + size[2]
    groups = np.arange(13) * TAU / 13 + rng.uniform(-0.09, 0.09, 13) + 0.05
    for g, a in enumerate(groups):
        r = 5.55 + rng.uniform(-0.25, 0.15)
        cool = bool(behind_him(ring(a, r, 0.5)[None])[0])
        w, d, h = rng.uniform(0.80, 1.05), rng.uniform(0.60, 0.80), rng.uniform(0.50, 0.78)
        turn = a + rng.uniform(-0.45, 0.45)
        top = put(a, r - 0.25, (w, d, h), turn, cool=cool)
        s2 = (rng.uniform(0.42, 0.62), rng.uniform(0.38, 0.52), rng.uniform(0.24, 0.42))
        put(a + rng.uniform(-0.02, 0.02), r - 0.25, s2, turn + rng.uniform(-0.5, 0.5), top + 0.012, cool)
        sg = 1 if g % 2 else -1
        put(a + sg * (0.5 * w + 0.36) / r, r + 0.05, (rng.uniform(0.40, 0.55), rng.uniform(0.40, 0.55), rng.uniform(0.62, 0.98)), turn + rng.uniform(-0.4, 0.4), cool=cool)
        if g % 2 == 0:
            h3 = put(a - sg * (0.5 * w + 0.33) / r, r + 0.12, (rng.uniform(0.44, 0.58), rng.uniform(0.40, 0.50), rng.uniform(0.28, 0.40)), turn + rng.uniform(-0.6, 0.6), cool=cool)
            put(a - sg * (0.5 * w + 0.33) / r, r + 0.12, (rng.uniform(0.24, 0.32), rng.uniform(0.22, 0.30), rng.uniform(0.18, 0.26)), turn + rng.uniform(-0.9, 0.9), h3 + 0.010, cool)
        put(a + rng.uniform(-0.03, 0.03), r + 0.55, (rng.uniform(0.26, 0.36), rng.uniform(0.26, 0.36), rng.uniform(0.18, 0.28)), turn + rng.uniform(-0.9, 0.9), cool=cool)
    C = T.climbers()
    return [p for p in out if T.capsule_gap(p["c"][None], C)[0] > 0.6 * max(p["size"]) and T.garland_gap(p["c"][None])[0] > 0.1]


# ================================================================== bulbs and small ornaments
@lru_cache(None)
def bulbs(gap=0.36):
    """(places, sizes, colour): on tips of the low boughs and in the swags. Colours: index into tree06.COLOURS."""
    rng = np.random.default_rng(68)
    X = []
    for q, z in ((low_sprays(), 0.10), (swag_sprays(), 0.07)):
        d = T._dir(q["yaw"], q["pitch"])
        X.append((q["base"] + d * (0.55 * q["size"])[:, None])[q["pitch"] > -0.6] - (0, 0, z))
    X = np.concatenate(X)
    X = X[(np.hypot(X[:, 0], X[:, 1]) > 3.0) & (X[:, 2] > 0.45) & (T.capsule_gap(X, T.climbers()) > 0.10) & (T.garland_gap(X) > 0.10) & ~T.at_ears(X, 0.07)]
    X, keep = X[rng.permutation(len(X))], []
    for i, p in enumerate(X):
        if not keep or np.min(np.sum((X[keep] - p) ** 2, 1)) > gap * gap:
            keep.append(i)
    X = X[keep]
    return X, rng.uniform(0.054, 0.080, len(X)), hues(X, rng)


def hues(X, rng):
    """gold, red, teal, violet, ice, rose: mostly cool behind his head, all of them at the sides."""
    c = behind_him(X)
    u = rng.random(len(X))
    pick = lambda p: np.searchsorted(np.cumsum(p), u).clip(0, 5)
    return np.where(c, pick((0.14, 0.0, 0.34, 0.20, 0.32, 0.0)), pick((0.44, 0.12, 0.14, 0.10, 0.10, 0.10)))


SHAPES = ("ball", "bell", "drop", "onion", "star", "sweet", "bird", "bunny", "bear", "fish", "cane")
COOL = ("teal", "powder", "mint", "plum", "silver", "violet")
RICH = ("raspberry", "gold", "emerald", "coral", "turquoise", "violet", "ruby", "silver")


# hung by hand for the picture of SH020 f584: (x, y in the picture 1920 wide, distance from the lens, radius, shape, look). Threes and twos, rich at the sides, cool towards his head
POSED = ((285, 84, 11.4, 0.160, "star", "silver"), (352, 188, 11.0, 0.170, "bell", "turquoise"), (478, 140, 11.2, 0.150, "bird", "powder"),
         (560, 52, 11.5, 0.135, "drop", "mint"), (610, 180, 11.4, 0.120, "ball", "silver"), (1432, 80, 11.3, 0.135, "bell", "mint"), (1466, 200, 11.6, 0.120, "star", "silver"), (1590, 88, 11.0, 0.160, "bunny", "turquoise"),
         (1716, 60, 11.4, 0.150, "sweet", "raspberry"), (1822, 112, 10.9, 0.170, "bell", "coral"), (1890, 36, 11.4, 0.140, "ball", "emerald"), (20, 226, 11.5, 0.130, "drop", "emerald"))


def posed():
    e = json.loads((Path(__file__).with_name("cams.json")).read_text())["SH020"]
    e = e[min(e, key=lambda k: abs(int(k) - 584))]
    M, s = np.array(e["m"]).reshape(4, 4), e["lens"] / 36 * 1920
    at = lambda x, y, d: M[:3, :3] @ A([(x - 960) / s * d, (402 - y) / s * d, -d]) + M[:3, 3]
    out = []
    step = sorted(((dx, dy) for dx in range(-120, 121, 15) for dy in range(-75, 76, 15)), key=lambda q: math.hypot(*q))
    for x, y, d, r, shape, look in POSED:                                            # the nearest place to the wish that touches neither an ear nor another ornament
        for dx, dy in step:
            c = at(x + dx, y + dy, d)
            if not at_his_ears(c, r) and all(np.linalg.norm(c - q[0]) > r + q[1] + 0.03 for q in out + T.ornaments() + T.garland_baubles()):
                out.append((c, r, shape, look))
                break
    return out


@lru_cache(None)
def trinkets():
    """[dict(c, r, shape, look, yaw, thread)]: middle, radius, shape and colour of the small ornaments. They hang under the boughs of the lower eight tiers, under the swags and under the tips of the low boughs."""
    rng = np.random.default_rng(69)
    P = []                                                                       # (place it hangs from, radius from, to)
    for b in T.cut_boughs():
        if b.tier < 9 or 20 <= b.tier < 29:
            for f in ((0.62, 0.80, 0.97) if b.tier < 4 else (0.72, 0.97)):
                if rng.random() < (0.75 if b.tier < 4 else 0.42):
                    L = np.linspace(0, 1, len(b.P))
                    P.append((A([np.interp(f * min(1.0, b.part), L, b.P[:, i]) for i in range(3)]) - (0, 0, 0.10), 0.12 if b.tier < 2 else 0.105, 0.21 if b.tier < 2 else 0.175 if b.tier < 4 else 0.14))
    for C in swags():
        for t in (0.16, 0.34, 0.50, 0.66, 0.84):
            P.append((A([np.interp(t, np.linspace(0, 1, len(C)), C[:, i]) for i in range(3)]) - (0, 0, 0.16), 0.13, 0.20))
    for q, row in low():
        for k, u in ((-1, 0.9), (-6, 0.7), (-11, 0.6)):
            if row < 2 and rng.random() < u:
                P.append((q[k] - (0, 0, 0.07), 0.12, 0.20))
    P = [P[i] for i in rng.permutation(len(P))]
    busy = [(c, r) for c, r, _ in T.ornaments() + T.garland_baubles()]
    X, R, out = A([c for c, r in busy]), A([r for c, r in busy]), []
    boxes = parcels()
    for c, r, shape, look in posed():
        if T.capsule_gap(c[None], T.climbers())[0] > r + 0.12:
            out.append(dict(c=c, r=r, shape=shape, look=look, yaw=math.atan2(c[0], -c[1]) - math.pi / 2 + rng.uniform(-0.45, 0.45), thread=max(0.12, 2.0 - c[2] - 1.2 * r), cool=False))
            X, R = np.vstack([X, c]), np.r_[R, r]
        else:
            print("[film] no room for the posed", shape, look, np.round(c, 2))
    for p, lo, hi in P:
        r = float(rng.uniform(lo, hi))
        th = float(rng.uniform(0.05, 0.16))
        c = p - (0, 0, r * 1.15 + th)
        if c[2] < r + 0.32 or np.min(np.linalg.norm(X - c, axis=1) - R) < r + 0.16:
            continue
        if T.capsule_gap(c[None], T.climbers())[0] < r + 0.12 or T.capsule_gap(c[None], T.lanes())[0] < r + 0.06 or T.garland_gap(c[None])[0] < r + 0.06 or T.at_ears(c[None], r)[0]:
            continue
        if any(np.linalg.norm(c - b["c"]) < r + 0.55 * max(b["size"]) for b in boxes):
            continue
        n, cool = len(out), bool(behind_him(c[None])[0])
        shape = SHAPES[(n * 7 + int(rng.integers(0, 2))) % len(SHAPES)]
        look = (COOL if cool else RICH)[int(rng.integers(0, len(COOL if cool else RICH)))]
        if shape == "cane":
            look = "cane"
        out.append(dict(c=c, r=r, shape=shape, look=look, yaw=math.atan2(c[0], -c[1]) - math.pi / 2 + rng.uniform(-0.6, 0.6), thread=th + 0.10, cool=cool))
        X, R = np.vstack([X, c]), np.r_[R, r]
    return out


if __name__ == "__main__":
    q, s, b = low_sprays(), swag_sprays(), bulbs()
    t = trinkets()
    print("low boughs", len(low()), "sprays", len(q["base"]), "| swags", len(swags()), "sprays", len(s["base"]), "bows", len(knots()), "| tinsel", len(tinsel()[1]), "| parcels", len(parcels()), "cool", sum(p["cool"] for p in parcels()),
          "| bulbs", len(b[0]), np.bincount(b[2], minlength=6), "| ornaments", len(t), "cool", sum(o["cool"] for o in t), {k: sum(o["shape"] == k for o in t) for k in SHAPES})
    print("largest radius of a parcel corner %.2f, of the blanket %.2f" % (max(np.hypot(*p["c"][:2]) + 0.5 * math.hypot(*p["size"][:2]) for p in parcels()), edge(np.linspace(0, TAU, 999)).max()))
