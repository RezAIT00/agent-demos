"""Clothes for critters: hats, scarves, jumpers, coats, aprons, waistcoats. All are laid onto the clay by ray casting, so they always fit."""
import math

import numpy as np

import critter_geo as g
from critter import lin, mixc, shade
from critter_geo import A, smoothstep, unit


def ribbed(n, ribs, depth):
    """Thickness factors of a ribbed knit edge."""
    return 1.0 if not ribs else 1 + depth * np.cos(np.arange(n) / n * 2 * math.pi * ribs)


def hoop(cr, clay, centre, color, wide, thick, off=0.0, tilt=0.0, ribs=0, kind="knit", W=None, tint=None, tags=None, floor=None, n=None, buf=None):
    """A band all the way round the body: hem, waistband, belt, collar."""
    n = n or (4 * ribs if ribs else 3 * cr.lod["seg"])
    P, D = cr.around(clay, centre, np.linspace(0, 360, n, endpoint=False), off, tilt, floor=floor)
    w = clay.weights(P, tags) if W is None else W
    R = g.rot(x=tilt)
    cr.hem(P, D, wide, thick * ribbed(n, ribs, 0.28), (kind, color), w, tint, side=R @ A(0, 0, 1), buf=buf)
    return P


# brims, cuffs and stiff hats sit on the skull: motion.py swings hat_01 by up to 34 degrees, and a cuff that went along would sink into the forehead
SIT = {"head": 0.78, "hat_01": 0.22}


def knit_hat(cr, clay, color, brim, z, tilt=-8.0, back=0.0, off=0.010, tall=1.0, band=0.036, puff=1.0, pom=None, pom_r=0.055, ribs=22, stripes=None, y=None, start=0.30, wide=None, cone=0.75):
    """A knitted hat on the head clay. z: height of the brim. tilt: negative = pushed up in front. off, band, pom_r in body heights.
    It hangs on hat_01 to hat_03. Tilting hat_01 forward pushes the cuff into the forehead: to cover the eyes use hat_down()."""
    h, lod = cr.h, cr.lod["seg"]
    c = A(0, (cr.L["head_centre"].y if y is None else y) + back * h, z)
    line = cr.line("hat_01", "hat_02", "hat_03", blend=0.5)
    n = max(16, 2 * lod)
    ph = np.linspace(0, 2 * math.pi, n, endpoint=False)
    R = g.rot(x=tilt)
    K = max(8, lod // 2 + 4)
    u = np.linspace(0, 1, K)
    axis = line.points(40, 6)
    along = np.linspace(0, line.S[-1], 40)
    T3, B3, U3 = g.frames(axis, (0, -1, 0))
    wide = 0.62 + 0.10 * puff if wide is None else wide                       # cone: 1 = a cone, 0.4 = a sack
    crown = None
    rows = []
    for k in range(K):
        e = 0.5 * math.pi * 0.92 * u[k]
        D = np.stack([np.sin(ph) * math.cos(e), -np.cos(ph) * math.cos(e), np.full(n, math.sin(e))], 1) @ R.T
        t = clay.trace(c, D, 0.9 * h)
        head = c + D * (t + off * h * (1 + 1.2 * puff * math.sin(math.pi * min(1, u[k] * 1.3))))[:, None]
        if crown is None:
            crown = float(np.mean(t))
        q = np.clip((u[k] - start) / (1 - start), 0, 1)
        s = q * line.S[-1] * tall
        at = lambda M: A([np.interp(s, along, M[:, i]) for i in range(3)])
        r = crown * wide * (1 - q) ** cone + 0.012 * h
        tube = at(axis) + r * (np.sin(ph)[:, None] * at(B3) + np.cos(ph)[:, None] * at(U3))
        w = float(smoothstep(0.30, 0.85, u[k]))
        rows.append(head * (1 - w) + tube * w)
    P = np.stack(rows)
    s = np.clip((u - start) / (1 - start), 0, 1) * line.S[-1]
    W = cr.chain_weights(line, s)
    sit = SIT["head"] * smoothstep(0.92, 0.42, u)[:, None]                     # what hugs the skull follows the head, what stands above it swings
    W = np.repeat(W * (1 - sit) + cr.weight_array("head", K) * sit, n, 0)
    tint = None
    if stripes:
        tint = np.stack([np.broadcast_to(lin(stripes[int(i * len(stripes) / K) % len(stripes)]), (n, 3)) for i in range(K)])
    cr.sheet(P, 0.006 * h, ("knit", color), W, tint, closed=True)
    m = 4 * ribs if ribs else 2 * n
    B, D = cr.around(clay, c, np.linspace(0, 360, m, endpoint=False), off * h * 0.9, tilt)
    cr.hem(B + (R @ A(0, 0, 1)) * band * h * 0.35, D, band * h, 0.017 * h * ribbed(m, ribs, 0.25), ("knit", brim), SIT, side=R @ A(0, 0, 1), seg=max(8, lod // 2))
    if pom:
        pompom(cr, A(line.P[-1]) + A(0, 0, 0.3 * pom_r * h), pom_r * h, pom, "hat_03")
    return P


def pompom(cr, c, r, color, W):
    rng = np.random.default_rng(5)
    d = unit(rng.normal(size=(60, 3)))

    def fluffy(v):
        k = np.exp((v @ d.T - 1) * 22).max(1)
        return v * (0.90 + 0.16 * k)[:, None]
    cr.ball(c, (r,) * 3, ("fur", color), W, shape=fluffy, seg=max(10, int(cr.lod["seg"] * 1.4)))


def scarf(cr, clay, color, stripe=None, ring=0.036, fat=0.050, z=0.0, tilt=10.0, ends="ab", wide=0.046, thin=0.40, wraps=2, fringe=True, off=0.0, floor=None):
    """Wrapped round the neck, loose ends on the scarf bones. Sizes in body heights."""
    h, lod = cr.h, cr.lod["seg"]
    c = cr.at("neck", 0.3) + A(0, 0, z * h)
    n = 3 * lod
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    col = lin(color)
    for w in range(wraps):
        lift = (0.62 * w - 0.15) * ring * 1.25
        P, D = cr.around(clay, c + A(0, 0, lift * h), np.degrees(a), (off + fat * (0.62 - 0.10 * w)) * h, tilt * (1 - 1.5 * w), floor=None if floor is None else floor * h)
        P[:, 2] += 0.007 * h * np.sin(2 * a + 1.9 * w)
        fold = 1 + 0.10 * np.sin(5 * a + w) + 0.06 * np.sin(9 * a)
        cr.hem(P, D, ring * h * fold, fat * h * 0.62 * fold, ("knit", color), {"chest": 0.65, "neck": 0.35}, col * (1 - 0.10 * w), side=(0, 0, 1), seg=max(8, lod // 2), closed=True, along=True)
    for k in ends:
        ln = cr.line(*[f"scarf_{k}_{i:02d}" for i in range(1, 5)], blend=0.5)
        m = max(8, lod)
        P = ln.points(m)
        d = -1 if k == "a" else 1
        top = c + A((P[0] - c)[0] * 0.75, d * 0.2 * fat * h, 0)
        P = np.vstack([top + (P[0] - top) * 0.35, P])
        t = np.linspace(0, 1, m + 1)
        wd = wide * h * (0.86 + 0.14 * smoothstep(0, 0.3, t))
        tint = None
        if stripe:
            tint = lambda q: np.where(((np.mod(q * 7.0, 1.0) < 0.34) & (q > 0.45))[:, None], lin(stripe), col)
        cr.rod(P, wd, wd * thin, ("knit", color), ln, tint, seg=max(10, lod), power=3.0, cap=2, bulge=0.5)
        if fringe and cr.quality != "light":
            e, dr = P[-1], unit(P[-1] - P[-2])
            m_ = 2 if cr.crowd else 3                                          # an end without a fringe looks like a cuff
            for i in range(2 * m_ + 1):
                x = (i - m_) / m_ * wd[-1] * 0.82
                p0 = e + A(x, 0, 0)
                cr.rod([p0, p0 + dr * 0.020 * h, p0 + dr * 0.034 * h + A(0.12 * x, 0, 0)], A(0.0065, 0.0075, 0.0055) * h, A(0.0065, 0.0075, 0.0055) * h, ("knit", stripe or shade(color, 0.85)), f"scarf_{k}_04", seg=6, cap=1)


def rows_down(cr, clay, top, bottom, n, phi, off, flare=0.0, power=1.6, tags=None, legs=0.35, floor=None, sag=0.0):
    """A grid of cloth from `top` to `bottom` (points on the body axis): coat skirt, apron, dress. flare: how much wider the lower edge gets, in metres.
    legs: how much the lower part follows the thighs."""
    phi = np.asarray(phi, float)
    P, W = [], []
    base = None
    ih, tl, tr = cr.ix["hips"], cr.ix["thigh.L"], cr.ix["thigh.R"]
    hip = cr.at("hips")[2]
    for t in np.linspace(0, 1, n):
        c = A(top) + (A(bottom) - A(top)) * t
        o = off(t, phi) if callable(off) else off
        lim = None if base is None else base * 0.985
        if floor is not None:
            lim = np.maximum(lim if lim is not None else 0, floor(t, phi))
        p, D = cr.around(clay, c, phi, 0.0, floor=lim)
        r = np.linalg.norm(p - c, axis=1)
        base = r
        r = r + o + flare * t ** power
        p = c + D * r[:, None]
        p[:, 2] -= sag * t * np.cos(np.radians(phi)) * 0.0
        w = clay.weights(p, tags)
        k = legs * smoothstep(hip + 0.02 * cr.h, hip - 0.55 * hip, p[:, 2])
        left = smoothstep(-0.06 * cr.h, 0.06 * cr.h, p[:, 0])
        w = w * (1 - k)[:, None]
        w[:, tl] += k * left
        w[:, tr] += k * (1 - left)
        P.append(p)
        W.append(w)
    return np.stack(P), np.concatenate(W)


def buttons(cr, clay, spots, r, color, holes=True, kind="horn", tags=None, off=0.0):
    """Round buttons at (x, z) on the front of the clay."""
    for x, z in spots:
        o = A(x, 0.0, z)
        t = clay.trace(o + A(0, cr.at("chest")[1], 0), A([[0, -1, 0]]), 0.9 * cr.h)[0] + off
        p = o + A(0, cr.at("chest")[1] - t, 0)
        n = clay.normal(p[None], 0.004 * cr.h)[0]
        W = clay.weights(p[None], tags)[0]
        V = cr.rod([p - n * 0.3 * r, p + n * 0.35 * r], [r, r], [r, r], (kind, color), np.broadcast_to(W, (0, len(W))) if False else {b: float(w) for b, w in zip(cr.bones, W) if w > 0.02}, seg=14, up=(0, 0, 1), bulge=0.4)


def bow_tie(cr, clay, z, size, color, bone="chest", tilt=0.0, off=0.0):
    """Two plump lobes and a knot on the front of the clay. size: half its width, metres."""
    y = cr.at("chest")[1] - clay.trace(A(0, cr.at("chest")[1], z), A([[0, -1, 0]]), 0.9 * cr.h)[0] - off
    R = g.rot(y=tilt)
    for s in (1, -1):
        P = [A(0.0, 0, 0), A(s * 0.35 * size, -0.05 * size, 0), A(s * 0.80 * size, 0.02 * size, 0), A(s * size, 0.12 * size, 0)]
        P = A(0, y - 0.10 * size, z) + np.asarray(P) @ R.T
        cr.rod(g.curve(P, 11), np.interp(np.linspace(0, 1, 11), [0, 0.3, 0.8, 1], [0.16, 0.34, 0.56, 0.50]) * size, np.interp(np.linspace(0, 1, 11), [0, 0.5, 1], [0.12, 0.20, 0.10]) * size, ("cloth", color), bone,
               up=(0, -1, 0), power=2.6, bulge=0.3)
    cr.ball(A(0, y - 0.18 * size, z), A(0.20, 0.17, 0.24) * size, ("cloth", shade(color, 0.85)), bone)


def feather(cr, pts, wide, thick, color, W, tint=None, buf=None, morph_pts=None, up=(0, -1, 0), both=False, seg=None, kind="fur"):
    """A soft pointed tuft along pts."""
    P = g.curve(pts, 11)
    t = np.linspace(0, 1, 11)
    r = np.interp(t, [0, 0.35, 0.75, 1], [0.70, 1.0, 0.62, 0.06])
    mp = {k: g.curve(q, 11) for k, q in (morph_pts or {}).items()}
    cr.rod(P, r * wide, r * thick, (kind, color), W, tint, buf=buf, up=up, seg=seg or max(8, cr.lod["seg"] // 2), cap=2, morph_pts=mp, both=both)


# ------------------------------------------------------------------------------------------------ more hats (sizes in head heights K, metres)
def on_top(cr, head, hc, x=0.0, y=0.0):
    """Where the ray from the middle of the head towards (x, y, 1) leaves it, and that direction."""
    d = unit(A(x, y, 1.0))
    return A(hc) + d * float(head.trace(hc, d[None], 0.9 * cr.h)[0]), d


def ring_on(cr, head, centre, r, tilt=(0, 0), n=None):
    """A flat circle of points of radius r round `centre`, tilted (degrees about X, about Y), with its outward directions and its axis."""
    n = n or 3 * cr.lod["seg"]
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    R = g.rot(x=tilt[0], y=tilt[1])
    D = np.stack([np.sin(a), -np.cos(a), 0 * a], 1) @ R.T
    return A(centre) + D * r, D, R @ A(0, 0, 1)


def beret(cr, head, hc, K, color, size=0.42, x=-0.22, y=0.05, tilt=-20):
    p, d = on_top(cr, head, hc, x, y)
    R = g.rot(y=tilt, x=-6)
    c0 = p + d * 0.03 * K
    cr.ball(c0 + R @ A(-0.10 * K, 0, 0.05 * K), A(size, size * 0.95, 0.135) * K, ("knit", color), SIT, turn=R, shape=lambda v: v * (1 + 0.03 * np.sin(5 * np.arctan2(v[:, 1], v[:, 0])))[:, None], seg=int(1.4 * cr.lod["seg"]))
    cr.rod([c0 + R @ A(-0.10, 0, 0.17) * K, c0 + R @ A(-0.11, 0, 0.26) * K], 0.024 * K, 0.024 * K, ("knit", color), SIT, seg=8)
    P, D, s = ring_on(cr, head, c0 - d * 0.02 * K, 0.30 * K, (-6, tilt))
    cr.hem(P, D, 0.06 * K, 0.05 * K, ("knit", shade(color, 0.8)), SIT, side=s)


def hat_down(cr, before, clay, cuff, crown, name="hat_down"):
    """A shape key on the body mesh: the hat slides over the eyes. before: how many pieces cr.body had before the hat was added. cuff, crown: heights of the cuff and of the top of the skull.
    The front goes down to the lower lids, sides and back less (the ears are in the way), the crown stays; then every point is pushed out until it is as far from skull and eyes as it was."""
    h, buf = cr.h, cr.body
    er = cr.L["eye_radius"]
    eyes = [A(cr.L[f"eye.{s}"][0]) for s in "LR"]
    start = sum(len(v) for v in buf.V[:before])

    a, ab = eyes[1], eyes[0] - eyes[1]

    def solid(X):                                                                              # the skull and one smooth bar over both eyes
        s = np.clip((X - a) @ ab / (ab @ ab), 0, 1)
        return g.smin(clay(X), np.linalg.norm(X - a - s[:, None] * ab, axis=1) - 1.17 * er, 0.06 * h)
    deep = cuff + 0.02 * h - (eyes[0][2] - 0.45 * er)
    mid = A(0, cr.L["head_centre"].y, 0)
    for V in buf.V[before:]:
        t = smoothstep(crown + 0.05 * h, cuff + 0.02 * h, V[:, 2])
        out = (V - mid) * A(1, 1, 0)                                                           # points only move straight out, so the knit keeps its order
        turn = np.arctan2(np.abs(out[:, 0]), -out[:, 1])                                       # 0 = front, pi = back
        out = g.unit(out)
        X = V.copy()
        X[:, 2] -= deep * t * (0.22 + 0.78 * smoothstep(1.75, 0.75, turn))
        want = np.maximum(solid(V), 0.004 * h) + 0.012 * h * t
        for _ in range(24):
            need = np.where(t > 0, want - solid(X), 0)
            if need.max() < 1e-4:
                break
            X += np.maximum(need, 0)[:, None] * out
        buf.keys.append((name, start, X - V))
        start += len(V)


def top_hat(cr, head, hc, K, color, band, r=0.27, tall=0.52, y=0.05, tilt=(-6, 5), brim=1.62):
    p, d = on_top(cr, head, hc, 0, y)
    R = g.rot(x=tilt[0], y=tilt[1])
    up = R @ A(0, 0, 1)
    b = p - up * 0.07 * K
    cr.rod([b, b + up * 0.10 * K, b + up * 0.6 * tall * K, b + up * tall * K], A(r, r * 0.97, r * 1.0, r * 1.10) * K, A(r, r * 0.97, r * 1.0, r * 1.10) * K, ("cloth", color), SIT, up=(0, -1, 0), seg=2 * cr.lod["seg"], bulge=0.10, cap=2)
    P, D, s = ring_on(cr, head, b + up * 0.012 * K, r * 0.5 * (1 + brim) * K, tilt)
    cr.hem(P + s * (0.10 * K * np.abs(D[:, 0]) ** 2)[:, None], s, r * (brim - 1) * 1.25 * K, 0.035 * K, ("cloth", color), SIT, side=D)
    P, D, s = ring_on(cr, head, b + up * 0.095 * K, r * 0.985 * K, tilt)
    cr.hem(P, D, 0.12 * K, 0.030 * K, ("cloth", band), SIT, side=s)


def flat_cap(cr, head, hc, K, color, r=0.40, y=-0.02, kind="cloth"):
    p, d = on_top(cr, head, hc, 0, y)
    R = g.rot(x=14)
    c0 = p + A(0, 0.02, -0.015) * K
    cr.ball(c0, A(r, r * 1.10, 0.15) * K, (kind, color), SIT, turn=R, seg=int(1.5 * cr.lod["seg"]))
    cr.ball(c0 + R @ A(0, -r * 0.95, -0.035) * K, A(r * 0.72, r * 0.42, 0.035) * K, (kind, shade(color, 0.72)), SIT, turn=g.rot(x=24), seg=int(1.2 * cr.lod["seg"]))
    cr.ball(c0 + R @ A(0, 0, 0.155) * K, A(0.035, 0.035, 0.022) * K, (kind, shade(color, 0.72)), SIT, seg=8)


def muffs(cr, head, hc, K, color, band, x_at=(0.0, 0.0), size=0.19):
    """Ear muffs: a hoop over the head and a fluffy ball on each side. x_at: (y, z) of the balls from the head centre, in K."""
    n = 2 * cr.lod["seg"]
    a = np.linspace(-1, 1, n)
    side = A(0, x_at[0], x_at[1])
    e = [A(hc) + side * K + A(s, 0, 0) * float(head.trace(A(hc) + side * K, A([[s, 0, 0]]), 0.9 * cr.h)[0]) for s in (-1, 1)]
    ang = np.radians(np.linspace(-90, 90, n)) * 1.02
    D = np.stack([np.sin(ang), np.full(n, 0.0), np.cos(ang)], 1)
    o = A(hc) + side * K * A(1, 1, 0.6)
    P = o + D * (head.trace(o, D, 0.9 * cr.h) + 0.035 * K)[:, None]
    cr.rod(P, 0.045 * K, 0.022 * K, ("cloth", band), "head", up=(0, -1, 0), seg=8, cap=1)
    for q, s in zip(e, (-1, 1)):
        pompom(cr, q + A(s * 0.05, 0, 0) * K, size * K, color, "head")


def wreath(cr, head, hc, K, leaf, berry, z=0.30, tilt=-12):
    c0 = A(hc) + A(0, 0, z) * K
    n = 14
    P, D = cr.around(head, c0, np.linspace(0, 360, n, endpoint=False), 0.02 * K, tilt)
    for i in range(n):
        t = unit(P[(i + 1) % n] - P[i])
        feather(cr, [P[i] - t * 0.05 * K, P[i] + D[i] * 0.03 * K + t * 0.08 * K, P[i] + D[i] * 0.06 * K + t * 0.21 * K + A(0, 0, (0.07 if i % 2 else -0.03) * K)], 0.055 * K, 0.020 * K, leaf if i % 2 else shade(leaf, 0.75), "head", up=(0, 0, 1), seg=6, kind="cloth")
        if i % 3 == 0:
            for j in range(3):
                b = 2.1 * j
                cr.ball(P[i] + D[i] * 0.05 * K + (t * math.cos(b) + A(0, 0, 1) * math.sin(b)) * 0.035 * K, (0.036 * K,) * 3, ("nose", berry), "head", seg=8)


def glasses(cr, H, color, r=1.02, out=1.32, half=False, drop=0.0, thick=0.075):
    """Round spectacles on eyes made by Head.eyes."""
    E, er = H.E, H.er
    n = 20
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    c0 = E + A(0.0, -out, drop) * er
    D = np.stack([np.cos(a), 0 * a, np.sin(a)], 1)
    cr.hem(c0 + D * r * er, D, thick * er * 1.2, thick * er, ("metal", color), "head", both=True, side=(0, -1, 0), seg=6)
    x = c0[0] - r * er
    if x > 0:
        cr.rod(g.curve([A(x, c0[1], c0[2]), A(0, c0[1] - 0.10 * er, c0[2] + 0.22 * er), A(-x, c0[1], c0[2])], 7), thick * er * 0.6, thick * er * 0.6, ("metal", color), "head", seg=6)
    p = A(c0[0] + r * er, c0[1], c0[2])
    o = A(0, E[1] + 1.6 * er, c0[2])
    q = o + A(1, 0, 0) * float(H.clay.trace(o, A([[1, 0, 0]]), 0.9 * cr.h)[0])
    cr.rod([p, 0.5 * (p + q) + A(0.10 * er, 0, 0), q], thick * er * 0.6, thick * er * 0.6, ("metal", color), "head", both=True, seg=6)


def moustache(cr, H, K, color, wide=0.40, drop=0.14, fat=0.075, curl=0.10):
    lip = H.upper(0.0)
    z0 = lip[2] + 0.055 * K
    f = lambda x, z: A(x, H.front(x, z) - 0.02 * K, z)
    P = [f(0.0, z0), f(0.35 * wide * K, z0 - 0.02 * K), f(0.75 * wide * K, z0 - drop * 0.8 * K), f(0.75 * wide * K, z0 - drop * 0.8 * K) + A(0.25 * wide, 0.02, curl) * K]
    C = g.curve(P, 11)
    r = np.interp(np.linspace(0, 1, 11), [0, 0.35, 0.8, 1], [0.7, 1.0, 0.55, 0.06]) * fat * K
    for x in (1, -1):
        cr.rod(C * A(x, 1, 1), r, r * 0.7, ("fur", color), "head", up=(0, -1, 0), seg=10)


def beard(cr, H, K, color, long=0.42, wide=0.17):
    lip = H.upper(0.0)
    y = H.front(0.0, lip[2] - 0.12 * K)
    for x, l, w in ((0.0, 1.0, 1.0), (0.12, 0.80, 0.8), (-0.12, 0.80, 0.8)):
        feather(cr, [A(x * K, y + 0.09 * K, lip[2] - 0.10 * K), A(x * 1.1 * K, y - 0.01 * K, lip[2] - 0.22 * K), A(x * 0.5 * K, y + 0.01 * K, lip[2] - (0.18 + long * l) * K)], wide * w * K, 0.6 * wide * w * K, color, "jaw")


def hood(cr, head, hc, K, color, thick=0.05, edge=-0.18, lean=0.12, kind="cloth", low=-0.62, ribs=0, brim=None, pom=None):
    """Cloth over the head, open in front of an upright cut, cut out of the head's own clay. edge: where the cut stands (head sizes, minus = towards the face), lean: how far it leans forward at the top.
    A flat cut on purpose: it meets the cloth at a right angle all round. A round opening runs along the widest part of the head and gets saw teeth."""
    def region(X):
        q = (X - A(hc)) / K
        return np.maximum(edge - lean * q[:, 2] - q[:, 1], low - q[:, 2]) * K
    def fold(X):
        """Knitted ribs that run up the back of the head and meet at the crown."""
        q = (X - A(hc)) / K
        r = np.hypot(q[:, 0], q[:, 1] - 0.10)
        return 0.034 * K * (0.5 + 0.5 * np.cos(ribs * np.arctan2(q[:, 0], q[:, 1] - 0.10))) * smoothstep(0.08, 0.30, r)
    if brim:                                                                  # fur round the face, under the chin too
        hoop(cr, head, A(hc) + A(0, edge + 0.02 * lean, -0.02) * K, brim, 0.125 * K, 0.085 * K, 0.020 * K, tilt=90 + math.degrees(math.atan(lean)), kind="fur", W="head")
    if pom:
        p, d = on_top(cr, head, hc, 0.0, 0.30)
        pompom(cr, p + d * (thick + 0.09) * K, 0.125 * K, pom, "head")
    cr.garment(head, region, thick * K / cr.h, (kind, color), puff=fold if ribs else None, hem=0.02 * K / cr.h, hem_w=0.05 * K / cr.h, k=0.01 * K / cr.h, weights=lambda V: cr.weight_array("head", len(V)))
