"""06 LANDSCAPE: how the Great Tree grows, as plain numbers (numpy only). PRP_greattree.py turns it into geometry; check06.py measures the result.

The tree is a trunk, some 460 drooping boughs in tiers, and some 43,000 SPRAYS (a hand-sized fan of needles, about half a metre) standing on their twigs.
A spray has the same real size everywhere, so needles are right at the top and at the bottom. The three qualities use the same places and differ only in how
a spray is modelled: proxy 30 triangles, mid some hundred, hero real needles.

Everything grows round the CLEARANCES below: whoever climbs, hangs, swings or slides has free room.
"""
import os; os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")        # numpy would reserve 800 MB per process that it never uses
import json
import math
from functools import lru_cache
from pathlib import Path

import numpy as np

import lens06
import shape06 as S

TAU = 2 * math.pi
BODY_H, BODY_R = 1.30, 0.40                       # what must fit on every perch
PIPE_FULL = 0.20                                  # from this u on the garland has its full width; above it is a thin one, so that perches 13 and 14 stay free


# ================================================================== free room
def shrink(s, z):
    """How much thinner the stuffed garland gets towards its end (s: metres to the end, negative): its outside goes over into the bough of kicker06. z: height in its cross-section."""
    return 1.0 - S.smooth(-1.25, -0.05, s) * (0.06 + 0.56 * np.clip((0.15 - np.asarray(z, float)) / 0.45, 0, 1))


def garland_width(u):
    """Size of the garland's cross-section at u (1 = half-pipe 0.9 m wide)."""
    return 0.30 + 0.70 * S.smooth(0.045, PIPE_FULL, u)


@lru_cache(None)
def garland():
    """(points, u of each point): the bottom of the half-pipe as published, about every 5 cm."""
    G = S.garland()
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=1))]
    return G, s / s[-1]


def _arc(a, b, lift, n):
    t = np.linspace(0, 1, n)[:, None]
    return a + (b - a) * t + np.array([0, 0, 1.0]) * lift * np.sin(math.pi * t)


@lru_cache(None)
def climbers():
    """Capsules (a, b, radius) that stay free of needles and wood: standing on every perch, every leap between them, the fall, the cane, the swing."""
    P, A = S.perches()
    up = np.array([0, 0, 1.0])
    C = []

    def body(p, r=BODY_R + 0.04, h=BODY_H + 0.05):
        C.append((p + up * (r + 0.02), p + up * (h - r), r))
    for p in P:
        body(p)
    body(S.NEST)
    start = np.array([P[0][0] * 1.35, P[0][1] * 1.35, 0.0])
    chain = [start, *P, S.NEST]
    for a, b in zip(chain, chain[1:]):
        for q in _arc(a, b, 0.35, 7)[1:-1]:
            body(q, 0.36, 1.22)
    c = S.cane()
    out = c["out"] * 0.18
    hang = c["grip"] + out
    C.append((hang + up * -0.1, hang - up * 1.15, 0.42))                                     # hanging from the cane, feet at Z = 14.0
    for q in _arc(P[9], c["grip"] - up * 1.2, 0.0, 6):                                         # the fall
        body(q + out * 0.6, 0.36, 1.22)
    rec = S.recover()
    body(rec)
    for q in _arc(c["grip"] - up * 1.2 + out, rec, -0.1, 7):                                   # the swing
        body(q, 0.36, 1.22)
    for q in _arc(rec, P[10], 0.35, 6):
        body(q, 0.36, 1.22)
    return C


DEPS = ["assets/06/cams.json", "assets/06/lens.npz"]


@lru_cache(None)
def lanes():
    """Capsules from the lens to his head and chest in the shots that are played on the tree (cams.json, written by cams06.py): no twig, light, bauble or snow hangs before his face.
    They begin 0.35 m from the lens as thin as an arm and are as wide as he is where he stands. Wood may cross."""
    f = Path(__file__).with_name("cams.json")
    C = []
    if f.exists():
        D = json.loads(f.read_text())
        for sid, lo, hi in (("SH080", 1441, 1680), ("SH090", 1681, 1824), ("SH110", 2017, 2125)):
            for k, e in D.get(sid, {}).items():
                if lo <= int(k) <= hi and "head" in e.get("bones", {}):
                    cam, h = np.array(e["m"][3::4][:3]), np.array(e["bones"]["head"][:3])
                    for dz, r in ((0.28, 0.44), (-0.30, 0.36)):
                        to = h + (0, 0, dz) - cam
                        n = np.linalg.norm(to)
                        t = np.linspace(0.35 / n, 1.0 - 0.30 / n, 4)
                        C += [(cam + to * a, cam + to * b, 0.10 + (r - 0.10) * b) for a, b in zip(t, t[1:])]
    return C + bodies()


@lru_cache(None)
def bodies():
    """Capsules round his head, hat and ears in SH080 and SH090, along the head as it leans, with steps between the frames of cams.json: nothing at all grows through him."""
    f = Path(__file__).with_name("cams.json")
    D, C = json.loads(f.read_text()) if f.exists() else {}, []
    for sid, lo, hi in (("SH080", 1441, 1680), ("SH090", 1681, 1824)):
        K = sorted(int(k) for k, e in D.get(sid, {}).items() if lo <= int(k) <= hi and "head" in e.get("bones", {}))
        E = np.array([D[sid][str(k)]["bones"]["head"] for k in K])
        for k, a, b in zip(K, E, np.vstack([E[1:], E[-1:]])):
            far = np.linalg.norm(a[:3] - b[:3])
            for t in ((0.0,) if far < 0.12 else (0.0, 0.33, 0.67)):
                h, tip = a[:3] * (1 - t) + b[:3] * t, a[3:] * (1 - t) + b[3:] * t
                C.append((h + (tip - h) * 0.05, h + (tip - h) * 0.95, 0.37))
    return C


@lru_cache(None)
def lenses():
    """Places of the lens in the shots on the tree, every fourth frame."""
    f = Path(__file__).with_name("cams.json")
    D = json.loads(f.read_text()) if f.exists() else {}
    return np.array([e["m"][3::4][:3] for sid in ("SH080", "SH090", "SH110") for k, e in D.get(sid, {}).items()]).reshape(-1, 3)


def pixels(X, r=0.0, shots=("SH080", "SH090", "SH110")):
    """How large one metre at X (n, 3) ever gets in the pictures of these shots, in pixels of the 1920 wide film; 0 where no lens ever sees it. r: radius of the thing.
    Decides what is built finely: a lens that goes round the whole tree passes near 14,000 heaps of snow and sees 5,000 of them."""
    X, best = np.asarray(X, float), np.zeros(len(X))
    r = np.broadcast_to(np.asarray(r, float), (len(X),))
    for q in lens06.load(shots):
        V = (X - q[1:4]) @ q[4:13].reshape(3, 3).T
        z, k = -V[:, 2], q[13] / 36 * 1920
        see = (z > 0.15) & (np.abs(V[:, 0]) < z * 960 / k + 1.3 * r) & (np.abs(V[:, 1]) < z * 402 / k + 1.3 * r)
        best = np.maximum(best, np.where(see, k / np.maximum(np.linalg.norm(V, axis=1) - 0.6 * r, 0.3), 0))
    return best


@lru_cache(None)
def _ears():
    """Per frame of SH010 f392-480 and SH020: lens matrix, scale, fstop..., and both ears in pixels of a picture 1920 wide."""
    f = Path(__file__).with_name("cams.json")
    D, out = json.loads(f.read_text()) if f.exists() else {}, []
    for sid in ("SH010", "SH020"):
        for k, e in D.get(sid, {}).items():
            if "ear_01.L" in e.get("bones", {}):
                M, B = np.array(e["m"]).reshape(4, 4), e["bones"]
                E = [_pix(np.array([B[f"ear_01.{q}"][:3], B[f"ear_02.{q}"][3:]]), M, e["lens"])[0] for q in "LR"]
                out.append((M, e, E))
    return out


def _pix(X, M, lens):
    v = (X - M[:3, 3]) @ M[:3, :3]
    d = np.maximum(-v[:, 2], 1e-3)
    s = lens / 36 * 1920
    return np.stack([960 + v[:, 0] / d * s, 402 - v[:, 1] / d * s], 1), d, s


def at_ears(X, r, room=34.0):
    """True where a light or bauble (radius r in metres, blurred as the lens blurs it) would touch one of Marmalade's ears in SH010 f392-480 or SH020; the tree is the picture behind his head there."""
    X, r = np.asarray(X, float), np.broadcast_to(np.asarray(r, float), (len(X),))
    hit = np.zeros(len(X), bool)
    for M, e, E in _ears():
        p, d, s = _pix(X, M, e["lens"])
        f = e["lens"] / 1000
        R = r * s / d + 960 * f * f / e["fstop"] / (e["focus"] - f) * np.abs(d - e["focus"]) / d / 0.036
        front = (X[:, :2] @ M[:2, 3] > 0) & (d > 0.05)                                          # the side of the tree that looks at the lens
        for a, b in E:
            t = np.clip((p - a) @ (b - a) / max((b - a) @ (b - a), 1e-9), 0, 1)
            hit |= front & (np.linalg.norm(p - a - t[:, None] * (b - a), axis=1) < R + room)
    return hit


def capsule_gap(X, C):
    """Smallest distance of each point from the surface of the capsules (negative = inside)."""
    X = np.asarray(X, float)
    g = np.full(len(X), 1e9)
    for a, b, r in C:
        d = b - a
        t = np.clip((X - a) @ d / max(d @ d, 1e-9), 0, 1)
        g = np.minimum(g, np.linalg.norm(X - a - t[:, None] * d, axis=1) - r)
    return g


def garland_gap(X, side=0.62, above=1.45, below=0.50):
    """How far each point is outside the garland and the room of its rider."""
    G, u = garland()
    k = slice(None, None, 6)
    P, w = G[k], garland_width(u[k])
    X = np.asarray(X, float)
    best = np.full(len(X), 1e9)
    for i in range(0, len(P), 64):
        D = X[:, None] - P[None, i:i + 64]
        h = np.hypot(D[..., 0], D[..., 1]) - side * w[None, i:i + 64]
        lo, hi = -below * w[None, i:i + 64] - D[..., 2], D[..., 2] - above * S.smooth(0.3, 0.4, u[k][i:i + 64])[None] - 0.25
        v = np.maximum(lo, hi)
        best = np.minimum(best, np.where((h > 0) & (v > 0), np.hypot(h, v), np.maximum(h, v)).min(1))
    return best


# ================================================================== boughs
TIERS = 12
N = S.Noise(71)


def lopsided(a, z):
    """The outline is not a cone: slow bulges of up to 0.4 m, always the same for the same side of the tree."""
    return 0.34 * N.fbm(np.sin(a) * 1.7 + 3.0, np.cos(a) * 1.7 + z * 0.23, 2) * S.smooth(24.0, 15.0, z)


def tier_heights():
    k = np.linspace(0, 1, TIERS)
    return 1.35 + 21.75 * (k * 1.22 - 0.22 * k * k)


class Bough:
    __slots__ = ("P", "R", "a", "tier", "z", "width", "part")


def boughs():
    """Main tiers, and between two of them a row of shorter boughs, so that no trunk shows but the outline keeps its steps."""
    rng = np.random.default_rng(12)
    out = []
    H = tier_heights()
    rows = [(k, z, 1.0, 1.72) for k, z in enumerate(H)] + [(k, 0.55 * a + 0.45 * b, 0.80, 2.05) for k, (a, b) in enumerate(zip(H, H[1:])) if k > 4]
    for k in range(5):                                                                      # low down the tiers are 2 m apart: two rows between them
        rows += [(k, H[k] + q * (H[k + 1] - H[k]), w, 1.95) for q, w in ((0.30, 0.90), (0.64, 0.78))]
    for k, zt, reach, apart in rows:
        R0 = float(S.tree_radius(zt)) * reach
        n = max(6 if reach == 1 else 5, int(round(TAU * R0 / apart)))
        ph = rng.uniform(0, TAU)
        for i in range(n):
            a = ph + TAU * (i + rng.uniform(-0.17, 0.17)) / n
            z = zt + rng.uniform(-0.24, 0.24) * min(1.0, 0.3 + R0 / 5)
            R = float(S.tree_radius(max(z, 0.8))) * reach + float(lopsided(a, z)) - 0.30 * min(1.0, R0 / 2) + rng.uniform(-0.20, 0.14) * min(1.0, 0.25 + R0 / 6)
            drop = 0.38 + 0.265 * R0
            t = np.linspace(0, 1, 15)
            r = 0.10 + (R - 0.10) * t
            zz = z + drop * (1 - t ** 1.6) + 0.070 * R0 * S.smooth(0.74, 1.0, t) ** 1.3        # drooping, the tip turned up again
            bend = rng.uniform(-0.16, 0.16) * t * t
            b = Bough()
            b.P = np.stack([r * np.sin(a + bend), -r * np.cos(a + bend), zz], 1)
            b.R, b.a, b.tier, b.z, b.width, b.part = R, a, k if reach == 1 else 20 + k, z, min(1.15, 0.13 + 0.185 * R0), 1.0
            out.append(b)
    # under the garland, about every metre, a bough that carries it
    G, u = garland()
    s = u * float(np.linalg.norm(np.diff(G, axis=0), axis=1).sum())
    for q in np.arange(1.2, s[-1], 0.95):
        g, w = np.array([np.interp(q, s, G[:, i]) for i in range(3)]), float(garland_width(np.interp(q, s, u)))
        if g[2] < 3.4:
            break
        a, R = math.atan2(g[0], -g[1]) + rng.uniform(-0.03, 0.03), math.hypot(g[0], g[1]) + rng.uniform(0.0, 0.30)
        t = np.linspace(0, 1, 15)
        r = max(0.1, R - 2.0) + (R - max(0.1, R - 2.0)) * t
        b = Bough()
        b.P = np.stack([r * np.sin(a), -r * np.cos(a), g[2] - 0.62 * w - 0.10 + 0.55 * (1 - t ** 1.6)], 1)
        b.R, b.a, b.tier, b.z, b.width, b.part = R, a, 50, float(b.P[-1, 2]), 0.42, 1.0
        out.append(b)
    return out


def _dir(yaw, pitch):
    return np.stack([np.cos(pitch) * np.cos(yaw), np.cos(pitch) * np.sin(yaw), np.sin(pitch)], -1)


@lru_cache(None)
def sprays():
    """dict: base (n, 3), yaw, pitch, roll, size, snow (bool), tip (n, 3), out (0..1: how far out on its bough). Those in a clearance are taken away."""
    rng = np.random.default_rng(5)
    B, Y, T, SZ, OUT, TW = [], [], [], [], [], []
    for b in boughs():
        P = b.P
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        L = s[-1]
        at = lambda q: np.array([np.interp(q, s, P[:, i]) for i in range(3)])
        q, side = max(0.16 * L, L - 5.2), 1 if rng.random() < 0.5 else -1
        size = 0.62 + 0.38 * float(S.smooth(0.6, 3.5, b.R))
        while q < L - 0.05:
            t = q / L
            p, p2 = at(q), at(min(L, q + 0.2))
            d = p2 - p
            yaw = math.atan2(d[1], d[0])
            pit = math.atan2(d[2], math.hypot(d[0], d[1]))
            w = b.width * 1.55 * float(S.smooth(0.05, 0.42, t)) * (1 - t) ** 0.62 + 0.16
            th = math.radians(64 - 32 * t) * rng.uniform(0.85, 1.12)
            ln = w / math.sin(th) * rng.uniform(0.82, 1.12)
            y = yaw + side * th
            c = 0.0
            while c < ln:
                f = c / max(ln, 1e-6)
                droop = -(0.05 + 0.30 * f) + 0.45 * pit
                base = p + _dir(y, 0.0) * c + np.array([0, 0, -(0.06 * c + 0.16 * c * f)])
                for sg in ((1, -1) if c + 0.24 < ln else (0,)):
                    B.append(base)
                    Y.append(y + sg * math.radians(27) + rng.uniform(-0.16, 0.16))
                    T.append(droop + rng.uniform(-0.12, 0.12))
                    SZ.append(size * rng.uniform(0.86, 1.14))
                    OUT.append(t)
                    TW.append(b.tier)
                c += 0.30 * size
            q += 0.33 * size
            side = -side
        d = P[-1] - P[-3]                                                                    # the tip of the bough
        for sg in (-0.42, 0.0, 0.42):
            B.append(P[-1] - d / np.linalg.norm(d) * 0.12)
            Y.append(math.atan2(d[1], d[0]) + sg)
            T.append(0.10 + rng.uniform(-0.08, 0.08))
            SZ.append(size * 1.08)
            OUT.append(1.0)
            TW.append(b.tier)
    B, Y, T, SZ, OUT, TW = np.array(B), np.array(Y), np.array(T), np.array(SZ), np.array(OUT), np.array(TW)
    tip = B + _dir(Y, T) * (0.55 * SZ)[:, None]
    keep = np.ones(len(B), bool)
    C = climbers()
    for f in (0.0, 0.5, 1.0):
        X = B + (tip - B) * f
        keep &= capsule_gap(X, C) > 0.17
        keep &= garland_gap(X) > 0.10
        keep &= capsule_gap(X, lanes()) > 0.0
    keep &= B[:, 2] < 23.75
    keep &= np.linalg.norm(tip - (0, 0, 25.5), axis=1) > 1.35
    keep &= tip[:, 2] > 0.45
    roll = rng.uniform(-0.25, 0.25, len(B))
    snow = rng.random(len(B)) < 0.16 + 0.42 * S.smooth(0.35, 0.8, OUT)
    return {k: v[keep] for k, v in dict(base=B, yaw=Y, pitch=T, roll=roll, size=SZ, snow=snow, tip=tip, out=OUT, tier=TW).items()}


@lru_cache(None)
def crown_sprays():
    """Short boughs round the last three metres of the trunk, same form as sprays(): the perches 13 and 14 clear the whole front there, and from the tower (SH050 f1150) one saw the sky between trunk and
    garland. Kept apart from sprays(), so that no snow, light or twig of the rest of the tree moves."""
    rng = np.random.default_rng(90)
    B, Y, P, SZ = [], [], [], []
    ph = 0.0
    for z in np.arange(20.6, 23.7, 0.26):
        R = float(S.tree_radius(z)) * 1.28
        n = max(5, int(round(TAU * R / 0.62)))
        ph += 2.4
        for i in range(n):
            a, L = ph + TAU * (i + rng.uniform(-0.2, 0.2)) / n, R * rng.uniform(0.85, 1.08)
            t = np.linspace(0, 1, 9)
            r = 0.08 + (L - 0.08) * t
            Q = np.stack([r * np.sin(a), -r * np.cos(a), z + rng.uniform(-0.08, 0.08) + (0.10 + 0.16 * L) * (1 - t ** 1.6) - 0.10], 1)
            s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
            yaw, q, side = math.atan2(-math.cos(a), math.sin(a)), 0.10, 1
            while q < s[-1]:
                f = q / s[-1]
                B.append([np.interp(q, s, Q[:, k]) for k in range(3)])
                Y.append(yaw + side * math.radians(58 - 30 * f) * rng.uniform(0.85, 1.12))
                P.append(rng.uniform(-0.25, 0.02))
                SZ.append(0.62 * rng.uniform(0.86, 1.14) * (1 - 0.25 * f))
                q, side = q + 0.115, -side
            B.append(Q[-1])
            Y.append(yaw)
            P.append(0.08)
            SZ.append(0.62)
    B, Y, P, SZ = np.array(B), np.array(Y), np.array(P), np.array(SZ)
    D, keep = _dir(Y, P) * SZ[:, None], np.ones(len(B), bool)
    for f in (0.0, 0.35, 0.7, 1.0):
        X = B + D * f
        keep &= (capsule_gap(X, climbers()) > 0.10) & (garland_gap(X) > 0.08) & (capsule_gap(X, lanes()) > 0.02) & (np.linalg.norm(X - (0, 0, 25.5), axis=1) > 1.35)
    n = len(B)
    return {k: v[keep] for k, v in dict(base=B, yaw=Y, pitch=P, roll=rng.uniform(-0.25, 0.25, n), size=SZ, snow=rng.random(n) < 0.30).items()}


def cut_boughs():
    """The bough centre lines, each ending before the first clearance it would run into."""
    C, out = climbers(), []
    for b in boughs():
        t = np.linspace(0, 1, 60)
        X = np.stack([np.interp(t, np.linspace(0, 1, len(b.P)), b.P[:, i]) for i in range(3)], 1)
        bad = (capsule_gap(X, C) < 0.10) | (garland_gap(X) < 0.07)
        k = int(np.argmax(bad)) if bad.any() else len(X)
        if k > 6:
            b.part = k / len(X)
            b.P = X[:k][np.unique(np.linspace(0, k - 1, 12).astype(int))]
            out.append(b)
    return out


# ================================================================== snow
def cover(X, cell=0.30, reach=1.1):
    """How many twigs hang over each point within `reach` metres: 0 = open sky."""
    k = np.floor(X[:, :2] / cell).astype(int)
    key = ((k[:, 0] + 100) * 1000 + k[:, 1] + 100) * 100.0 + X[:, 2]
    o = np.argsort(key)
    n = np.searchsorted(key[o], key + reach) - np.searchsorted(key[o], key + 0.10)
    return n


def poking(base, tip, heaps):
    """True for twigs that lie inside a heap of snow within 4 m of a lens and would stick out of its top."""
    if not len(lenses()):
        return np.zeros(len(base), bool)
    near = lambda Q: ((Q[:, None] - lenses()[None, ::3]) ** 2).sum(-1).min(1) < 16.0
    H, j, out = heaps[near(heaps[:, :3])].astype("f"), np.flatnonzero(near(base)), np.zeros(len(base), bool)
    for f in (0.3, 0.6, 0.95):
        Y = (base[j] + (tip[j] - base[j]) * f).astype("f")
        for a in range(0, len(j), 512):
            d = Y[a:a + 512, None] - H[None, :, :3]
            q = 1.0 - (d[..., 0] ** 2 + d[..., 1] ** 2) / H[:, 3] ** 2
            out[j[a:a + 512]] |= ((q > 0) & (d[..., 2] > -0.05) & (d[..., 2] < H[:, 4] * np.sqrt(np.maximum(q, 0.0)) + 0.05)).any(1)
    return out


@lru_cache(None)
def snow(share=0.235):
    """(balls, dust, sink): balls (n, 6) for snow06.lumps, lying in heaps on twigs that see the sky, thick in the middle and thin at the edge of each heap; dust: bool per spray, those that carry
    only a few crumbs; sink: metres that a spray hangs lower under its load, so that its needles stay under the snow. Heaps are one or two metres apart, so that green and white take turns along every bough."""
    q = sprays()
    rng = np.random.default_rng(52)
    B, D = q["base"], q["tip"] - q["base"]
    X = B + D * 0.5
    a, r = np.arctan2(X[:, 0], -X[:, 1]), np.hypot(X[:, 0], X[:, 1])
    side = np.stack([np.cos(a), np.sin(a)], 1)                                                    # noise on the skin of the tree, without a seam
    n = N.fbm(side[:, 0] * r / 0.80 + 7.0, side[:, 1] * r / 0.80 + X[:, 2] / 0.7, 3)
    score = 1.45 * n - 0.17 * np.minimum(cover(X), 6) + 0.40 * S.smooth(0.25, 0.8, q["out"]) - 1.2 * S.smooth(0.72, 0.52, r / S.tree_radius(X[:, 2]))
    thr = np.quantile(score, 1 - share)
    g = np.clip((score - thr) / 0.45, 0, 1)
    size = q["size"]
    out = []
    for f, w in ((0.12, 0.92), (0.45, 1.0), (0.80, 0.74)):
        i = np.flatnonzero(score > thr)
        rad = size[i] * (0.088 + 0.072 * g[i]) * w * rng.uniform(0.85, 1.18, len(i))
        c = B[i] + D[i] * f + rng.normal(size=(len(i), 3)) * (0.025, 0.025, 0.006)
        out.append(np.column_stack([c + (0, 0, 0.022), rad, rad * (0.46 + 0.34 * g[i]), np.full(len(i), 0.032)]))
    i = np.flatnonzero((g > 0.55) & (rng.random(len(g)) < 0.22))                                    # a few fat ones make the heaps uneven
    rad = size[i] * rng.uniform(0.17, 0.27, len(i))
    out.append(np.column_stack([X[i] + (0, 0, 0.03), rad, rad * rng.uniform(0.42, 0.58, len(i)), np.full(len(i), 0.045)]))
    P = np.concatenate(out)
    # twigs of a neighbour that would stick out through a heap near a lens go under it
    sink = 0.075 * size * S.smooth(0.05, 0.6, g)
    near = lambda Q, d: (((Q[:, None] - lenses()[None, ::3]) ** 2).sum(-1).min(1) < d * d) if len(lenses()) else np.zeros(len(Q), bool)
    H, j = P[near(P[:, :3], 4.0)].astype("f"), np.flatnonzero(near(X, 4.0))
    if len(H):
        for f in (0.35, 0.65, 0.95):
            Y = (B[j] + D[j] * f - sink[j, None] * (0, 0, 1.0)).astype("f")
            for a0 in range(0, len(j), 512):
                d = Y[a0:a0 + 512, None] - H[None, :, :3]
                q = 1.0 - (d[..., 0] ** 2 + d[..., 1] ** 2) / (0.95 * H[:, 3]) ** 2
                top = H[:, 4] * np.sqrt(np.maximum(q, 0.0))
                need = np.where((q > 0) & (d[..., 2] > -0.05) & (d[..., 2] < top + 0.055), d[..., 2] + 0.055, 0.0).max(1)      # needles stand up to 5 cm off their twig
                sink[j[a0:a0 + 512]] = np.minimum(sink[j[a0:a0 + 512]] + np.maximum(need, 0.0), 0.13)
    room = np.min([capsule_gap(B + D * f, climbers()) for f in (0.0, 0.5, 1.0)], 0)
    sink = np.minimum(sink, np.clip(room - 0.10, 0.0, None))                                        # it must not hang into the room of somebody on a perch
    ok = (capsule_gap(P[:, :3], climbers()) > P[:, 3] * 0.95 + 0.06) & (garland_gap(P[:, :3]) > P[:, 3] * 0.8 + 0.02) & (capsule_gap(P[:, :3], lanes()) > P[:, 3] * 0.8)
    ok &= (np.linalg.norm(P[:, :3] - (0, 0, 25.5), axis=1) > 1.6) & (P[:, 2] > 0.6)
    P = P[ok]
    c = np.floor(P[:, :3] / 0.24).astype(np.int64) + 400                                            # a ball without company is a pebble, not snow: at least three others beside it
    key = lambda q: (q[:, 0] * 1000 + q[:, 1]) * 1000 + q[:, 2]
    u, m = np.unique(key(c), return_counts=True)
    near_by = np.zeros(len(P), int)
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            for k in (-1, 0, 1):
                q = key(c + (i, j, k))
                w = np.minimum(np.searchsorted(u, q), len(u) - 1)
                near_by += np.where(u[w] == q, m[w], 0)
    P = P[near_by > 5]
    return P, (score > thr - 0.42) & (score <= thr + 0.05) & (rng.random(len(g)) < 0.42), sink


def trunk(na=110):
    """(points, quads, crack 0..1 per point): seven roots that run out into the snow, long broken plates of bark with deep cracks, a slow twist."""
    z = np.r_[np.arange(-0.35, 7.0, 5.0 / na), np.linspace(7.0, 24.35, max(24, na // 2))]
    R = np.interp(z, [-0.4, 0.0, 0.5, 1.4, 4, 8, 12, 16, 20, 22.5, 23.9, 24.35], [1.30, 1.10, 0.92, 0.80, 0.70, 0.60, 0.49, 0.38, 0.26, 0.17, 0.10, 0.05])
    a = np.linspace(0, TAU, na, endpoint=False)
    Z, AN = np.meshgrid(z, a, indexing="ij")
    T0 = AN + 0.05 * Z
    root = sum(h * np.exp(-0.5 * (((T0 - c + math.pi) % TAU - math.pi) / w) ** 2) for c, h, w in ((0.3, 0.75, 0.20), (1.25, 0.55, 0.17), (2.1, 0.80, 0.21), (3.0, 0.60, 0.18), (3.9, 0.85, 0.22), (4.8, 0.55, 0.17), (5.6, 0.70, 0.20)))
    flare = root * (np.exp(-np.maximum(Z, -0.1) / 0.42) + 0.16 * np.exp(-np.maximum(Z, 0) / 1.7))
    n1 = N.fbm(np.cos(T0) * 2.1 + 9, np.sin(T0) * 2.1 + Z * 0.55, 3)
    n2 = N.fbm(np.cos(T0) * 5.0 - 3, np.sin(T0) * 5.0 + Z * 1.5, 2)
    f1 = np.abs(np.sin(6.5 * T0 + 2.6 * n1 + 0.4 * np.sin(Z * 1.3)))                                # 13 long furrows
    f2 = np.abs(np.sin(14.5 * T0 + 3.4 * n2 + Z * 0.7))
    crack = np.maximum(S.smooth(0.34, 0.0, f1), 0.6 * S.smooth(0.30, 0.0, f2)) * S.smooth(-0.55, 0.05, n2 + 0.35)
    k = S.smooth(22.0, 10.0, Z) * 0.75 + 0.25
    r = R[:, None] + flare + k * (0.040 * n1 - 0.050 * crack + 0.018 * n2)
    bend = S.smooth(23.0, 12.0, z)
    X = np.stack([r * np.sin(AN) + (0.05 * np.sin(z * 0.5) * bend)[:, None], -r * np.cos(AN) + (0.05 * np.cos(z * 0.37) * bend)[:, None], Z], -1)
    i, j = np.meshgrid(np.arange(na), np.arange(len(z) - 1))
    i, j, i1 = i.ravel(), j.ravel(), (i.ravel() + 1) % na
    return X.reshape(-1, 3), np.stack([j * na + i, j * na + i1, (j + 1) * na + i1, (j + 1) * na + i], 1), crack.ravel()


# ================================================================== lights and ornaments
COLOURS = {"gold": "#FFB23E", "red": "#FF3426", "teal": "#22D8B4", "violet": "#8048FF", "ice": "#5FB4FF", "rose": "#FF4A92"}


@lru_cache(None)
def twig_free():
    """Per spray: its whole length, not only its middle, stays out of the room of the perches."""
    q = sprays()
    along = np.stack([np.cos(q["pitch"]) * np.cos(q["yaw"]), np.cos(q["pitch"]) * np.sin(q["yaw"]), np.sin(q["pitch"])], 1) * q["size"][:, None]
    return np.min([capsule_gap(q["base"] + along * f, climbers()) for f in (0.0, 0.25, 0.5, 0.75, 1.0)], 0) > 0.05


@lru_cache(None)
def bulbs(gap=0.50):
    """dict: pos (n, 3), size, hue (index into COLOURS). On the tips of sprays that reach the outline, never closer together than `gap`."""
    rng = np.random.default_rng(8)
    q = sprays()
    X = q["tip"] + np.array([0, 0, -0.125])                                                        # 1.6 times the size of a bulb: its socket ends where the twig does
    r = np.hypot(X[:, 0], X[:, 1])
    ok = r > 0.80 * S.tree_radius(X[:, 2]) - 0.12
    ok &= capsule_gap(X, climbers()) > 0.10
    ok &= garland_gap(X) > 0.10
    ok &= capsule_gap(X, lanes()) > 0.10
    ok &= ~at_ears(X, 0.085)
    X = X[ok]
    X = X[rng.permutation(len(X))]
    cell, keep = {}, []
    for i, p in enumerate(X):
        g = gap * (0.62 + 0.38 * float(S.smooth(0.6, 4.0, S.tree_radius(p[2]))))
        k = tuple((p // gap).astype(int))
        near = [j for a in (-1, 0, 1) for b in (-1, 0, 1) for c in (-1, 0, 1) for j in cell.get((k[0] + a, k[1] + b, k[2] + c), ())]
        if all(np.sum((X[j] - p) ** 2) > g * g for j in near):
            cell.setdefault(k, []).append(i)
            keep.append(i)
    X = X[keep]
    n = len(X)
    out = dict(pos=X, size=rng.uniform(0.066, 0.092, n), hue=rng.choice(4, n, p=(0.64, 0.14, 0.11, 0.11)))
    lost = q["tip"][~twig_free()] + np.array([0, 0, -0.125])                                        # no twig, no bulb
    hangs = np.array([np.abs(lost - p).sum(1).min() > 1e-6 for p in X]) if len(lost) else np.ones(n, bool)
    return {k: v[hangs] for k, v in out.items()}


def core_radius(z):
    """The dark heart of the tree: closes towards the trunk at the foot, stays 1.35 m behind the outline."""
    z = np.asarray(z, float)
    R = np.maximum(0.10, np.minimum(0.50 * S.tree_radius(z), S.tree_radius(z) - 1.35))
    return 0.62 + (R - 0.62) * S.smooth(2.7, 6.2, z) * (z < 14) + (R - 0.62) * (z >= 14)


def inner_sprays():
    """Shaded twigs all over the heart, same form as sprays(): wherever one looks between two boughs there are needles, never a bare cone."""
    rng = np.random.default_rng(41)
    z = np.arange(2.9, 21.6, 0.27)
    R = core_radius(z)
    P, D = [], []
    for h, r in zip(z, R):
        n = max(5, int(TAU * r / 0.26))
        a = rng.uniform(0, TAU) + TAU * (np.arange(n) + rng.uniform(-0.35, 0.35, n)) / n
        q = r + rng.uniform(-0.10, 0.22, n)
        P.append(np.stack([q * np.sin(a), -q * np.cos(a), h + rng.uniform(-0.13, 0.13, n)], 1))
        D.append(np.stack([np.arctan2(-np.cos(a), np.sin(a)) + rng.uniform(-0.7, 0.7, n), rng.uniform(-0.95, 0.10, n)], 1))
    P, D = np.concatenate(P), np.concatenate(D)
    size = rng.uniform(0.95, 1.35, len(P))
    tip = P + _dir(D[:, 0], D[:, 1]) * (0.55 * size)[:, None]
    C, keep = climbers(), np.ones(len(P), bool)
    for f in (0.0, 0.5, 1.0):
        X = P + (tip - P) * f
        keep &= (capsule_gap(X, C) > 0.08) & (garland_gap(X) > 0.08)
    n = len(P)
    return {k: v[keep] for k, v in dict(base=P, yaw=D[:, 0], pitch=D[:, 1], roll=rng.uniform(-0.9, 0.9, n), size=size, snow=np.zeros(n, bool)).items()}


@lru_cache(None)
def _run():
    """The garland as a railway for its dressing: u, metres, length, and at(q in metres) -> point, tangent, right-hand side, width."""
    G, u = garland()
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=1))]

    def at(q):
        q = np.clip(np.asarray(q, float), 0, s[-1])
        P = np.stack([np.interp(q, s, G[:, i]) for i in range(3)], -1)
        T = np.stack([np.interp(q + 0.1, s, G[:, i]) - np.interp(q - 0.1, s, G[:, i]) for i in range(3)], -1)
        T /= np.linalg.norm(T, axis=-1, keepdims=True)
        side = np.stack([T[..., 1], -T[..., 0], 0 * T[..., 0]], -1)
        return P, T, side / np.linalg.norm(side, axis=-1, keepdims=True), garland_width(np.interp(q, s, u))
    return float(s[-1]), at


def garland_sprays(step=0.115):
    """The garland's coat of fir, same form as sprays(): tufts of very different length on its sides and its belly. Those at the lip lean outwards, so that the channel stays clear."""
    rng = np.random.default_rng(31)
    L, at = _run()
    B, D, SZ = [], [], []
    #         y      z     down   how far out they lean   size
    rows = ((0.64, 0.10, 0.30, 1.25, 0.95), (0.62, 0.02, -0.10, 1.10, 1.10), (0.60, -0.14, -0.55, 0.90, 1.15), (0.44, -0.30, -1.0, 0.60, 1.15), (0.05, -0.38, -1.2, 0.0, 1.15),
            (-0.44, -0.30, -1.0, 0.60, 1.15), (-0.60, -0.14, -0.55, 0.90, 1.15), (-0.62, 0.02, -0.10, 1.10, 1.10), (-0.64, 0.10, 0.30, 1.25, 0.95))
    for k, (y, z, down, lean, big) in enumerate(rows):
        q = np.arange(0.15 + step * (k % 3) / 3, L - 0.1, step)
        q = q + rng.uniform(-0.6, 0.6, len(q)) * step
        P, T, side, w = at(q)
        out = np.sign(y) if abs(y) > 0.1 else 0.0
        w = w * shrink(q - L, z)                                                    # thinner towards the end, where the bough takes over (kicker06)
        B.append(P + side * (y * w)[:, None] + np.array([0, 0, 1.0]) * (z * w)[:, None])
        sway = 0.75 + 0.5 * np.sin(q * 2.3 + k) * np.sin(q * 0.9 + 2 * k)                       # thick places and thin ones along the way
        d = -T * rng.uniform(0.25, 0.95, (len(q), 1)) + side * out * lean * rng.uniform(0.55, 1.1, (len(q), 1)) + np.array([0, 0, 1.0]) * (down + rng.uniform(-0.25, 0.25, (len(q), 1))) * 0.55
        D.append(d / np.linalg.norm(d, axis=1, keepdims=True))
        SZ.append((0.22 + 0.62 * w) * big * sway * rng.uniform(0.75, 1.30, len(q)))
    B, D, SZ = np.concatenate(B), np.concatenate(D), np.concatenate(SZ)
    yaw, pitch = np.arctan2(D[:, 1], D[:, 0]), np.arcsin(D[:, 2])
    tip = B + D * (0.55 * SZ)[:, None]
    keep = np.ones(len(B), bool)
    for f in (0.0, 0.5, 1.0):
        keep &= capsule_gap(B + (tip - B) * f, climbers()) > 0.10
        keep &= (capsule_gap(B + (tip - B) * f, lanes()) > 0.0) | (B[:, 2] < 9)              # 08: this coat hid his face in SH080 f1538-1545 and f1671-1673; shorter tufts did not help. Below z 9 nothing hides him
    keep &= (B[:, 2] > 0.6) & (tip[:, 2] > 0.35)
    n = len(B)
    return {k: v[keep] for k, v in dict(base=B, yaw=yaw, pitch=pitch, roll=rng.uniform(-0.9, 0.9, n), size=SZ, snow=rng.random(n) < 0.20).items()}


OUTSIDE = np.array([(0.60, 0.20), (0.74, 0.10), (0.78, -0.06), (0.70, -0.26), (0.48, -0.46), (0.18, -0.56), (-0.18, -0.56), (-0.48, -0.46), (-0.70, -0.26), (-0.78, -0.06), (-0.74, 0.10), (-0.60, 0.20)])


def garland_pelt():
    """Where lanes() takes the garland's coat away the hull lies there like a bare pipe: at its top end (SH080 f1671-1673, sawn off) and at z 12 (f1538-1546, a dark slab over a quarter of the picture). Here twigs lie
    flat along it instead, and a small tuft closes the end. They stand in the lane on purpose, but only under the lip, where the hull hides him already: build/tmp06_pelt5.py counts it."""
    parts = [_pelt(37, np.arange(0.02, 1.55, 0.045), 0.0, 0.75, 22), _pelt(38, np.arange(32.2, 35.4, 0.040), -0.12, 0.90, 0)]
    return {k: np.concatenate([p[k] for p in parts]) for k in parts[0]}


def _pelt(seed, places, lip, thick, m):
    """places: metres along _run(); lip: only what lies lower in the cross-section; m: twigs that close the end."""
    rng = np.random.default_rng(seed)
    L, at = _run()
    c = np.r_[0, np.cumsum(np.linalg.norm(np.diff(OUTSIDE, axis=0), axis=1))]
    n = 13                                                                        # twigs round the outside
    q = np.repeat(places, n)
    q = q + rng.uniform(-0.025, 0.025, len(q))
    t = (np.tile(np.arange(n), len(q) // n) + rng.uniform(0.1, 0.9, len(q))) / n * c[-1]
    y, z = (np.interp(t, c, OUTSIDE[:, i]) * 0.80 for i in range(2))                      # 0.80: OUTSIDE is the line of the ribbon, the hull lies under it
    P, T, side, w = at(np.maximum(q, 0.0))
    up = np.array([0, 0, 1.0])
    nor = side * y[:, None] + up * z[:, None]
    nor /= np.linalg.norm(nor, axis=1, keepdims=True)
    B = P + side * (y * w)[:, None] + up * (z * w)[:, None]
    D = -T * rng.uniform(0.85, 1.15, (len(q), 1)) + nor * rng.uniform(0.0, 0.10, (len(q), 1)) + np.cross(T, nor) * rng.uniform(-0.30, 0.30, (len(q), 1)) - up * 0.10
    SZ = (0.13 + 0.17 * w) * rng.uniform(0.75, 1.25, len(q)) * thick
    under = z < lip
    P, T, side, w = at(np.full(m, 0.03))                                                # the end: a small tuft that looks out of it
    a, r = np.arange(m) * 2.39996, np.sqrt((np.arange(m) + 0.5) / m)
    off = side * (0.50 * r * np.cos(a) * w)[:, None] + up * ((0.24 * r * np.sin(a) - 0.16) * w)[:, None]
    B, D = np.concatenate([B[under], P + off + T * 0.05]), np.concatenate([D[under], -T + off / w[:, None] * 1.2 - up * rng.uniform(0.05, 0.45, (m, 1))])
    SZ = np.concatenate([SZ[under], rng.uniform(0.13, 0.21, m) * thick])
    D /= np.linalg.norm(D, axis=1, keepdims=True)
    tip = B + D * (0.55 * SZ)[:, None]
    inside = np.min([capsule_gap(B + (tip - B) * f, lanes()) for f in (0.0, 0.5, 1.0)], 0) < 0.12             # only where the coat is gone, with a little overlap
    inside[len(B) - m:] = True
    room = lambda C: np.min([capsule_gap(B + (tip - B) * f, C) for f in (0.0, 0.5, 1.0)], 0)
    keep = inside & (room(climbers()) > 0.06) & (room(bodies()) > -0.09)                       # as near behind him as the tiny twigs in PRP_greattree
    n = len(B)
    return {k: v[keep] for k, v in dict(base=B, yaw=np.arctan2(D[:, 1], D[:, 0]), pitch=np.arcsin(D[:, 2]), roll=rng.uniform(-0.9, 0.9, n), size=SZ, snow=rng.random(n) < 0.25).items()}


def garland_ribbon(pitch=1.24, across=0.62, width=0.15, n=22):
    """Strips (points n x 2 x 3) of a satin ribbon that winds round the outside. Each begins where a gold band of the channel reaches the lip."""
    L, at = _run()
    c = np.r_[0, np.cumsum(np.linalg.norm(np.diff(OUTSIDE, axis=0), axis=1))]
    t = np.linspace(0, 1, n)
    yz = np.stack([np.interp(t * c[-1], c, OUTSIDE[:, i]) for i in range(2)], 1)
    out = []
    for q0 in np.arange(0.0, L - 1.2, pitch):
        q = q0 + 0.06 + across * t
        P, T, side, w = at(q)
        X = P + side * (yz[:, 0] * w)[:, None] + np.array([0, 0, 1.0]) * (yz[:, 1] * w)[:, None]
        if X[:, 2].min() < 0.25 or w.min() < 0.45 or capsule_gap(X, lanes()).min() < 0.05:            # in the lanes the fir is short: the ribbon would hang in the air
            continue
        ripple = 1 + 0.10 * np.sin(t * 19 + q0 * 5)
        out.append(np.stack([X - T * (0.5 * width * w * ripple)[:, None], X + T * (0.5 * width * w * ripple)[:, None]], 1))
    return out


def garland_bulbs():
    """(places, sizes): small lights along both rims, larger ones in the fir on its sides and its belly."""
    L, at = _run()
    X, Z = [], []
    for y, z, step, off, size in ((0.62, 0.10, 0.50, 0.0, 0.046), (-0.62, 0.10, 0.50, 0.25, 0.046), (0.80, -0.12, 0.95, 0.3, 0.075), (-0.80, -0.12, 0.95, 0.75, 0.075), (0.42, -0.56, 1.25, 0.5, 0.070), (-0.42, -0.56, 1.25, 1.1, 0.070)):
        q = np.arange(0.25 + off, L - 0.2, step)
        P, T, side, w = at(q)
        k = shrink(q - L, z) * w
        X.append(P + side * (y * k)[:, None] + np.array([0, 0, 1.0]) * (z * k + (0.13 * S.smooth(-1.2, -0.5, q - L) if z > 0 else 0))[:, None])          # at the ski jump they sit in the snow
        Z.append(size * (0.6 + 0.4 * w))
    X, Z = np.concatenate(X), np.concatenate(Z)
    ok = (X[:, 2] > 0.35) & (capsule_gap(X, climbers()) > 0.10) & ~at_ears(X, Z) & (capsule_gap(X, lanes()) > 0.10)
    return X[ok], Z[ok]


def garland_baubles(step=2.7):
    """[(centre, radius, colour index)] on short threads under the belly."""
    L, at = _run()
    rng, out = np.random.default_rng(23), []
    for i, q in enumerate(np.arange(1.9, L - 1.0, step)):
        P, T, side, w = at(q)
        r = float(rng.uniform(0.11, 0.18) * (0.5 + 0.5 * w))
        o = float(np.sign(P[0] * side[0] + P[1] * side[1]))                                     # on the side that looks out of the tree
        c = P + side * o * 0.55 * w - np.array([0, 0, 0.62 * w + r + 0.10])
        if c[2] - r > 0.5 and capsule_gap(c[None], climbers())[0] > r + 0.12 and capsule_gap(c[None], lanes())[0] > r + 0.05 and not at_ears(c[None], r)[0]:
            out.append((c, r, (1, 0, 1, 2)[i % 4]))
    return out


def ornaments():
    """[(centre, radius, colour index)]: baubles under the boughs, out of everybody's way. Proxy of the dressing in phase B."""
    rng = np.random.default_rng(21)
    b = [q for q in cut_boughs() if q.part > 0.97 and q.tier < TIERS - 2]
    C, out = climbers(), []
    for i in rng.permutation(len(b)):
        q = b[i]
        r = float(np.clip(0.44 - 0.026 * q.tier + rng.uniform(-0.12, 0.14), 0.13, 0.62))
        p = q.P[-1] + (q.P[-1] - q.P[-2]) * (1, 1, 0) / np.linalg.norm(q.P[-1] - q.P[-2]) * (0.10 + 0.35 * r) - np.array([0, 0, r + 0.22])
        if p[2] - r < 0.5 or capsule_gap(p[None], C)[0] < r + 0.15 or capsule_gap(p[None], lanes())[0] < r + 0.05 or garland_gap(p[None])[0] < r + 0.08 or at_ears(p[None], r)[0]:
            continue
        if any(np.linalg.norm(p - o[0]) < r + o[1] + 0.55 for o in out):
            continue
        out.append((p, r, len(out) % 4))
        if len(out) == 54:
            break
    return out


if __name__ == "__main__":
    q, b = sprays(), bulbs()
    print("boughs", len(boughs()), "kept", len(cut_boughs()), "sprays", len(q["base"]), "snowy", int(q["snow"].sum()), "bulbs", len(b["pos"]), "+", len(garland_bulbs()), "garland, ornaments", len(ornaments()))
    r = np.hypot(q["tip"][:, 0], q["tip"][:, 1])
    over = r - S.tree_radius(q["tip"][:, 2])
    print("outline: tips beyond tree_radius at most %.2f m; 99 %% below %.2f" % (over.max(), np.percentile(over, 99)))
