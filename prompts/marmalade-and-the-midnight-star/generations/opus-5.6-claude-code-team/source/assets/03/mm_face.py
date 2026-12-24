"""Everything that sits on Marmalade's head: colours of the coat of fur, brows, nose, whiskers, cheek tufts, teeth, tongue, ears and the eyes."""
import math

import numpy as np

import mm_geo as g
from mm_geo import A, lin, step
from mm_head import CREAM, FUR, FUR_HI, STRIPE

AXIS = A(0, 0, 1)


# ------------------------------------------------------------------ colours
def wobble(p, f, seed=0.0):
    """Cheap smooth noise, about -1..1, so that stripe edges are never ruler straight."""
    x, y, z = p.T * f
    return (np.sin(x * 1.7 + y * 2.3 + seed) + np.sin(y * 1.9 - z * 2.1 + 1.3 * seed + 2) + np.sin(z * 2.7 + x * 1.1 - seed + 4) + .5 * np.sin(5.1 * x - 4.3 * z + seed)) / 3.2


def mix(a, b, w):
    w = np.asarray(w)[..., None]
    return a * (1 - w) + b * w


def near_line(x, z, pts, half):
    """1 on a painted stroke through pts ((x, z, width factor) ...), soft at its edge."""
    best = np.full(len(x), 9.0)
    for (ax, az, aw), (bx, bz, bw) in zip(pts, pts[1:]):
        dx, dz = bx - ax, bz - az
        t = np.clip(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1)
        d = np.hypot(x - ax - t * dx, z - az - t * dz) / (half * (aw + (bw - aw) * t))
        best = np.minimum(best, d)
    return step(1.18, .78, best)


def flame(x, z, z0, z1):
    """His own mark, the blaze on the nose: a small candle flame with a bent tip. 1 inside, soft at the edge."""
    t = (z - z0) / (z1 - z0)
    u = np.clip(t, 0, 1)
    half = .0225 * np.interp(u, [0, .12, .34, .60, .82, 1], [.55, .85, 1.0, .62, .26, .02])
    mid = .010 * np.sin(u * math.pi * 1.25) * u ** 1.5 * -1 + .012 * np.clip(u - .72, 0, 1) / .28
    return step(1.35, .75, np.abs(x - mid) / half) * step(-.10, .02, t) * step(1.03, .98, t)


def head_tint(H, p):
    """Orange tabby: M on the forehead, stripes on the cheeks and over the crown, cream round the mouth and up between the eyes."""
    n = wobble(p, 26, 1)
    x, y, z = p.T
    ax = np.abs(x)
    c = mix(lin(FUR), lin(FUR_HI), .5 + .5 * wobble(p, 9, 3))
    c = mix(c, lin(FUR_HI), .55 * g.bump(np.stack([ax, y, z], 1), (.13, -.2, -.10), (.09, .12, .07)))
    front = step(.03, -.05, y)
    xs, zs = ax + .0030 * n, z + .0035 * wobble(p, 21, 5)
    dark = np.zeros(len(p))
    # the M: two outer legs that lean, a valley in the middle
    dz, kx = H.E[2] + 1.02 * H.er - .073, H.E[0] / .12
    for s in (((.092, .083, .55), (.078, .118, 1.0), (.070, .158, 1.15), (.075, .215, 1.0)), ((.070, .158, 1.0), (.035, .118, 1.0), (.0, .082, .9)), ((.0, .15, .8), (.0, .235, 1.0))):
        dark = np.maximum(dark, near_line(xs, zs, [(a_ * kx, b_ + dz, c_) for a_, b_, c_ in s], .0125) * front)
    # cheeks: three tapering strokes from the side towards the eye
    a = np.arctan2(x, -y) * 180 / math.pi
    aa = np.abs(a)
    a1 = math.degrees(math.atan2(H.E[0], -H.E[1])) + 23                # just behind the outer corner of the eye
    for z0, a0, h in ((H.E[2] - .005, a1, .0125), (H.E[2] - .055, a1 - 3, .0140), (H.E[2] - .105, a1 + 2, .0115)):
        w = h * np.clip((aa - a0) / 18, 0, 1) ** .6 * np.clip((150 - aa) / 30, 0, 1)
        # only their front ends come softly out of the orange, over 16 degrees: seen from the front the cheek turns away just there, and a dark end at its edge looks like a dent. Further back they stay as in SH140 f2940
        dark = np.maximum(dark, step(1.15, .8, np.abs(z - z0 - .035 * np.clip((aa - a0) / 60, 0, 1.2) + .004 * n) / np.maximum(w, 1e-5)) * step(0, 16, aa - a0))
    # crown and back: soft bands
    back = step(-.02, .05, y) * step(-.10, .0, z)
    dark = np.maximum(dark, back * step(.35, .62, np.sin((np.arctan2(z + .02, y + .02)) * 11 + .5 * n)) * .85)
    c = mix(c, lin(STRIPE), .88 * dark)
    d = H.d
    # cream: pads, chin, a bib below, and a soft flame up the bridge of the nose
    q = np.stack([ax, y, z], 1)
    pad = A(d["pad"][0])
    m = np.maximum.reduce([step(1.46, 1.26, np.linalg.norm((q - pad) / (A(d["pad"][1]) * A(1.0, 1.5, 1.05)), axis=1) + .05 * n),
                           step(1.18, 1.02, np.linalg.norm((q - A(0, -.17, d["chin"][0][2] - .008)) / A(.095 + .25 * d["mouth_w"], .12, .062), axis=1) + .05 * n),
                           flame(x, z + .002 * n, d["nose_z"] + .014, H.E[2] + .80 * H.er) * front,
                           # only a breath of cream under each eye: with crisp hairs a full pale edge looked like a painted streak (SH070 f1310)
                           .30 * step(1.42, 1.18, np.hypot(ax - H.E[0], (z - H.E[2]) * 1.02) / (H.er * .80)) * step(.05, -.45, (z - H.E[2]) / H.er - .10 * n) * front])
    return mix(c, lin(CREAM), m), m


def edge_tint(H, tint):
    """Lips and lid edges. The upper lid ends in a dark soft line that is thickest at the outer corner; the skin that stretches over a shut eye is orange, so a wink is never a white patch."""
    r = H.rings["M"]
    for j, a in ((H.Km, .90), (H.Km - 1, .30)):
        tint[r[j]] = mix(tint[r[j]], lin("#6A2A20"), np.full(r.shape[1], a))
    for s in "LR":
        r = H.rings[s]
        u = 2 * np.pi * np.arange(r.shape[1]) / r.shape[1]
        co, si = np.cos(u) * (1 if s == "L" else -1), np.sin(u)                   # +1 at the outer corner
        for j in range(1, 5):                                                        # rings 1-4 from the edge
            tint[r[H.Ke - j]] = mix(tint[r[H.Ke - j]], mix(lin(FUR), lin(FUR_HI), .2), step(.10, -.35, si) * (1, 1, .9, .6)[j - 1])        # his main orange: the lighter one looks olive by firelight
        top = step(-.25, .30, si) * (.75 + .25 * co)
        tint[r[H.Ke]] = mix(tint[r[H.Ke]], lin("#4A231B"), .92 * top + .45 * (1 - top))
        for j, a in ((1, .88), (2, .40)):
            tint[r[H.Ke - j]] = mix(tint[r[H.Ke - j]], lin("#4A231B"), a * top * (.68 + .32 * co))
    return tint


# ------------------------------------------------------------------ parts that ride on the skin
class Riders:
    """Moves things with the patch of skin they are rooted in, for every face shape."""

    def __init__(self, H, shapes):
        self.H, self.S = H, shapes
        self.out = np.ones(len(H.P), bool)
        self.out[H.rings["M"][H.Km:].ravel()] = False

    def at(self, root, k=6):
        i = np.flatnonzero(self.out)
        d = np.linalg.norm(self.H.P[i] - A(root), axis=1)
        o = np.argsort(d)[:k]
        w = 1 / (d[o] + 1e-4)
        w /= w.sum()
        return {n: (w[:, None] * (v[i[o]] - self.H.P[i[o]])).sum(0) for n, v in self.S.items()}

    def moved(self, v, root, k=6):
        return {n: v + d for n, d in self.at(root, k).items() if np.abs(d).max() > 1e-5}


def rounded(n, rings):
    from core.meshkit import Kit
    return Kit.sphere(n, rings)


def nose(k, H, R, mat, m):
    """A small rose triangle with soft corners, a dimple either side."""
    v, f = rounded(16 * m, 10 * m)
    v = np.sign(v) * np.abs(v) ** .92
    x, y, z = v.T
    x = x * (1 + .34 * z - .10 * z * z)
    z = z - .10 * (1 - x * x) * (z < 0) + .10 * np.abs(x) * (z > 0)
    y = y + .22 * z * (z < 0)
    dent = np.exp(-(((np.abs(x) - .56) / .20) ** 2 + ((z + .30) / .20) ** 2)) * (y < 0)
    y = y + .30 * dent
    v = np.stack([x, y, z], 1) * A(.0225, .0150, .0150) * H.d["nose"]
    c = H.front(0, H.d["nose_z"])[0] + A(0, .0015, 0)                 # half sunk into the fur
    k.add("nose", v + c, f, mat, "head", {n: q + (q - c - d) * (.12 if n == "nose_scrunch" else 0) for (n, d), q in ((it, v + c + it[1]) for it in R.at(c + A(0, .01, -.01), 10).items()) if np.abs(d).max() > 1e-5})
    return c


def brow_curve(H, s, n, inner=0.0, outer=0.0, arch=0.0, shift=0.0, thick=1.0):
    """Middle line of a brow: t = 0 at its inner end. Heights in metres added to the rest shape."""
    t = np.linspace(0, 1, n)
    b, er = H.d["brow"], H.er
    mood = .0045 if s > 0 else 0.0                                 # his left brow always rides a little higher: he is thinking about something
    x = H.E[0] - .56 * er + 1.10 * er * t + shift
    z = H.E[2] + 1.03 * er + b["up"] + .32 * er * np.sin(math.pi * (t * .80 + .10)) + (b["tilt"] - .010) * t + (inner + mood) * (1 - t) ** 1.2 + (outer + mood) * t ** 1.2 + arch * np.sin(math.pi * t)
    P = H.front(x * s, z, lift=0.0)
    N = g.normals_of(H.skin, P)
    r = np.interp(t, [0, .035, .09, .18, .40, .75, 1], [.0040, .0080, .0108, .0126, .0130, .0095, .0035]) * thick * b["size"]
    return P, N, r


def brow_mesh(H, s, m, **kw):
    n, seg = 16 * m, 8 * m
    P, N, r = brow_curve(H, s, n, **kw)
    T = g.unit(np.gradient(P, axis=0))
    B = g.unit(np.cross(N, T))
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    V = [P[0] - T[0] * r[0] * .45 + N[0] * .002] + [P[i] + (np.cos(a)[:, None] * B[i] * r[i] + np.sin(a)[:, None] * N[i] * r[i] * .62) + N[i] * .0022 for i in range(n)] + [P[-1] + T[-1] * r[-1] * .8]
    V = np.vstack([V[0][None]] + V[1:-1] + [V[-1][None]])
    F = []
    for i in range(n - 1):
        o = 1 + i * seg
        F += [(o + j, o + (j + 1) % seg, o + seg + (j + 1) % seg, o + seg + j) for j in range(seg)]
    F += [(0, 1 + (j + 1) % seg, 1 + j) for j in range(seg)]
    e, last = 1 + (n - 1) * seg, len(V) - 1
    F += [(last, e + j, e + (j + 1) % seg) for j in range(seg)]
    return V, F


BROW = {"brow_up": dict(inner=.030, outer=.022, arch=.008), "brow_down": dict(inner=-.036, outer=-.004, arch=-.006, shift=-.010, thick=1.08), "brow_sad": dict(inner=.032, outer=-.026, arch=-.004, shift=-.008),
        "wide": dict(inner=.012, outer=.012), "squint": dict(inner=-.006, outer=-.006), "smile": dict(inner=.002, outer=.002, arch=.004), "blink": dict(inner=-.003, outer=-.003)}
GRIEF = dict(inner=.043, outer=-.030, arch=-.006, shift=-.022)                        # the whole brow when brow_sad and frown come together: inner ends high and close to each other
BROW_BOTH = {"grin": dict(inner=.006, outer=.004, arch=.006), "nose_scrunch": dict(inner=-.020, outer=-.004), "mouth_o": dict(inner=.004, outer=.004)}


def brows(k, H, mat, m, tint):
    for side, s in (("L", 1), ("R", -1)):
        V, F = brow_mesh(H, s, m)
        low = dict(brow_up=.72, wide=.45, grin=.5, mouth_o=.5, smile=.5) if side == "L" else {}                                                 # the hat sits lower on his left: this brow rises less, so that it stays in sight
        under_hat = lambda n, kw: {q: v * (low.get(n, 1) if q != "thick" else 1) for q, v in kw.items()}
        mo = {f"{n}.{side}": brow_mesh(H, s, m, **under_hat(n, kw))[0] for n, kw in BROW.items()}
        mo.update({n: brow_mesh(H, s, m, **under_hat(n, kw))[0] for n, kw in BROW_BOTH.items()})
        mo[f"fix_sad.{side}"] = brow_mesh(H, s, m, **GRIEF)[0] - mo[f"brow_sad.{side}"] + V
        k.add(f"brow.{side}", V, F, mat, "head", mo, tint=tint)


def lash(k, H, S, mat, m):
    """The dark, hairless line of the upper lid. It lies on the lid, a little proud of the fur: fine while the eye is open, 8 mm once it is shut (the lower lid covers some of it), so a wink reads as a wink from across the room.
    Where it lies, how it leans and how thick it is depends on the pose and is worked out for each face shape (and each corrective: for the whole face it makes). Test: test/lash.py."""
    P, K, seg = H.P, H.Ke, 4 * m + 2
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False)

    def line(Q, side):
        r, E, sx = H.rings[side], H.eye(side), 1 if side == "L" else -1
        n = r.shape[1]
        top = np.arange(n // 2 + 1) if sx < 0 else np.arange(n // 2, -1, -1)              # from the nose outwards
        low = (-top) % n
        gap = lambda V: np.linalg.norm(V[r[K, top]] - V[r[K, low]], axis=1)[n // 8:-n // 8].mean()
        shut = float(step(.75, .10, gap(Q) / gap(P)))
        col = Q[r[K - np.arange(7)]][:, top]                                               # up the lid from its edge
        way = np.concatenate([np.zeros((1, len(top))), np.cumsum(np.linalg.norm(np.diff(col, axis=0), axis=2), 0)])
        t = np.linspace(0, 1, len(top))
        form = step(.07 * shut, .34 - .08 * shut, t) ** .8 * (.72 + .28 * t) * (1 - .92 * step(.78, 1.0, t))
        h, o = (.0020 + .0062 * shut) * form + 2e-4, (.0011 + .0023 * shut) * form + 1e-4
        # from the front the raised cheek stands before the edge of a shut lid: the line begins where the lid comes into sight above it. Seen from 5 degrees below, as he is often filmed
        seen = lambda V: V[..., 2] - math.tan(math.radians(5)) * V[..., 1]
        start = np.zeros(len(top))
        if shut > 0:
            over = np.full(len(top), -9.0)
            for j in range(4):
                R_ = Q[r[K - j]][n // 2:] if sx > 0 else np.vstack([Q[r[K - j]][n // 2:], Q[r[K - j]][:1]])                        # the lower half of the ring
                o_ = np.argsort(R_[:, 0])
                over = np.maximum(over, np.interp(col[0][:, 0], R_[o_, 0], seen(R_)[o_]))
            fine = np.linspace(0, .016, 65)
            for i in range(len(top)):
                z_ = np.interp(fine, way[:, i], seen(col[:, i]))
                ok = np.flatnonzero(z_ > over[i] - .0010)
                start[i] = fine[ok[0]] if len(ok) else fine[-1]
            for _ in range(4):
                start[1:-1] = np.maximum(start[1:-1], (start[:-2] + start[1:-1] + start[2:]) / 3)
            start *= shut * step(0, .10, t) * step(1.0, .94, t)
        on_lid = lambda d: np.stack([[np.interp(d[i], way[:, i], col[:, i, c]) for c in range(3)] for i in range(len(top))])
        foot, up = on_lid(start), on_lid(start + h)
        mid, B = (foot + up) / 2, g.unit(up - foot)
        N = g.unit(mid - E)
        N = g.unit(N - (N * B).sum(1, keepdims=True) * B)
        out = np.where(np.sin(a) > 0, np.sin(a), .45 * np.sin(a))[None] * o[:, None]
        body = mid[:, None] + np.cos(a)[None, :, None] * (h / 2)[:, None, None] * B[:, None] + out[:, :, None] * N[:, None]
        return np.vstack([foot[:1], body.reshape(-1, 3), up[-1:] + g.unit(up[-1:] - up[-2:-1]) * .001])

    def whole(name):
        """For a corrective: the face it is there for, and what the other keys have already made of it."""
        from mm_head import full_face
        kind, _, rest = name.partition(".")
        if name.startswith("fix_blink_"):
            key, s = name[10:].split("__")
            return {key: 1.0, f"blink.{s}": 1.0}
        if kind == "mid_blink":
            return {f"blink.{rest}": .5}
        if kind == "fix_happy":
            return {f"blink.{rest}": 1.0}
        if kind == "fix_strain":
            return {n: x for n, x in full_face(dict(brow_down=1, blink=1, nose_scrunch=.8, grin=.7, frown=1)).items() if x and n in S and n != kind}
        if kind in ("fix_sad", "fix_sadeye"):
            return dict({f"brow_sad.{rest}": 1.0, f"frown.{rest}": 1.0}, **({f"fix_sad.{rest}": 1.0} if kind == "fix_sadeye" else {}))
        v = full_face({f"blink.{rest}": .5, f"smile.{rest}": .6})
        return {n: x for n, x in v.items() if n in S and not n.startswith("mid_happy")}
    for side in "LR":
        f0 = line(P, side)
        mo = {n: line(Q, side) for n, Q in S.items() if not n.startswith(("mid_", "fix_"))}
        for n in sorted((n for n in S if n.startswith(("mid_", "fix_"))), key=lambda n: ("mid_happy" in n, n == "fix_strain", n)):
            had = whole(n)
            Q = S[n] + sum(x * (S[q] - P) for q, x in had.items())
            mo[n] = line(Q, side) - sum(x * (mo[q] - f0) for q, x in had.items())
        c = (len(f0) - 2) // seg
        F = [(1 + i * seg + j, 1 + i * seg + (j + 1) % seg, 1 + (i + 1) * seg + (j + 1) % seg, 1 + (i + 1) * seg + j) for i in range(c - 1) for j in range(seg)]
        F += [(0, 1 + (j + 1) % seg, 1 + j) for j in range(seg)] + [(len(f0) - 1, 1 + (c - 1) * seg + j, 1 + (c - 1) * seg + (j + 1) % seg) for j in range(seg)]
        q = np.array([f0[list(f_)[:3]] for f_ in F[:seg * (c - 1)]])                         # wound so that it faces away from its own middle line
        mids = np.repeat(f0[1:-1].reshape(c, seg, 3).mean(1)[:-1], seg, 0)
        if (np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]) * (q.mean(1) - mids)).sum() < 0:
            F = [tuple(reversed(f_)) for f_ in F]
        k.add(f"lash.{side}", f0, F, mat, "head", {n: v for n, v in mo.items() if np.abs(v - f0).max() > 1e-6}, tint=lin(FUR))


def tears(k, H, S, mat, m):
    """The wet line where the lower lid meets the eye: a thread of water, 3 to 4 mm. It is always there and follows the lid, but has no thickness until fix_tear gives it one."""
    P, K, seg = H.P, H.Ke, 3 * m + 2
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    for side in "LR":
        r, E, sx = H.rings[side], H.eye(side), 1 if side == "L" else -1
        n = r.shape[1]
        top = np.arange(n // 2 + 1) if sx < 0 else np.arange(n // 2, -1, -1)              # from the nose outwards
        low = ((-top) % n)[1:-1]
        t = np.linspace(0, 1, len(low))

        def line(Q, thick):
            M = Q[r[K, low]]
            N = g.unit(M - E)
            T = g.unit(np.gradient(M, axis=0))
            up = g.unit(np.cross(N, T))
            up = up * np.where(up[:, 2:] < 0, -1, 1)
            c = E + g.unit(N + up * math.radians(1.1)) * H.er * 1.046
            q = (thick * np.sin(math.pi * np.clip(t, .02, .98)) ** .55 * (1.15 - .30 * t) + 1.5e-5)[:, None, None]
            return (c[:, None] + q * (np.cos(a)[None, :, None] * up[:, None] + .8 * np.sin(a)[None, :, None] * N[:, None])).reshape(-1, 3)
        f0 = line(P, 0)
        go = lambda Q: np.repeat(Q[r[K, low]] - P[r[K, low]], seg, 0)                       # where the edge of the lid goes, the line goes
        mo = {q: f0 + go(Q) for q, Q in S.items()}
        sad = [f"brow_sad.{side}", f"frown.{side}", f"fix_sad.{side}", f"fix_sadeye.{side}"]
        if all(q in S for q in sad):
            G = P + sum(S[q] - P for q in sad)
            mo[f"fix_tear.{side}"] = line(G, .0019) - go(G)
        F = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(len(low) - 1) for j in range(seg)]
        if sad[0] in S:                                                                     # wound outwards, judged where it has a thickness
            X, C = line(G, .0019), line(G, 0)
            q = np.array(F)
            if (np.cross(X[q[:, 1]] - X[q[:, 0]], X[q[:, 2]] - X[q[:, 0]]) * (X[q].mean(1) - C[q].mean(1))).sum() < 0:
                F = [tuple(reversed(f_)) for f_ in F]
        k.add(f"tears.{side}", f0, F, mat, "head", {q: v for q, v in mo.items() if np.abs(v - f0).max() > 1e-6}, tint=lin(FUR))


def whiskers(k, H, R, mat):
    pad = A(H.d["pad"][0])
    rng = np.random.default_rng(4)
    for s in (1, -1):
        for i, (dz, up, ln) in enumerate(((.012, .30, .165), (-.003, .04, .190), (-.017, -.20, .160))):
            root = H.front(s * (pad[0] + .026 + .004 * (i == 1)), pad[2] + dz)[0]
            t = np.linspace(0, 1, 9)
            ln *= rng.uniform(.95, 1.05)
            d = A(s * 1.0, .12, up + rng.uniform(-.03, .03))
            P = root + d * (t * ln)[:, None] + A(0, .055, -.045)[None] * (t ** 2)[:, None] + A(0, -.018, 0) * np.sin(t * math.pi * .6)[:, None]
            v, f, _ = k.tube_geometry(P, np.interp(t, [0, .15, 1], [.0019, .0015, .0004]), 6, 1.0, 1)
            k.add(f"whisker{s}{i}", v, f, mat, "head", R.moved(v, root))


UPPER_BITE = (.44, .93, .53, .64, .56, .88, .48)                             # from his right to his left; second and sixth are the canines
LOWER_BITE = (.42, .68, .58, .52, .62, .66, .44)


def strained(H):
    """The lips of the straining face: put(x, side) = y and z of the upper (1) or lower (-1) lip there, reach = how far the mouth is open sideways, had(V, morphs) = where the other keys bring a part."""
    from mm_head import full_face
    S = getattr(H, "solved", {})
    if "fix_strain" not in S:
        return None
    v = full_face(dict(brow_down=1, blink=1, nose_scrunch=.8, grin=.7, frown=1))
    ring = H.rings["M"][H.Km]
    Q = H.P[ring] + sum(x * (S[n][ring] - H.P[ring]) for n, x in v.items() if x and n in S)

    def put(x, side):
        q = Q[(H.upper > 0) == (side > 0)]
        o = np.argsort(q[:, 0])
        return np.interp(x, q[o, 0], q[o, 1]), np.interp(x, q[o, 0], q[o, 2])
    had = lambda V, mo: V + sum(x * (mo[n] - V) for n, x in v.items() if x and n in mo and n != "fix_strain")
    return put, min(Q[:, 0].max(), -Q[:, 0].min()), had


def mouth_parts(k, H, teeth_m, tongue_m, m):
    w, z0 = H.d["mouth_w"], H.d["mouth_z"]
    y0 = H.front(0, z0)[0][1]
    J = H.J

    def jawed(v, key):
        a = math.radians(H.specs.get(key, {}).get("jaw", 0))
        q = v - J
        return J + np.stack([q[:, 0], math.cos(a) * q[:, 1] - math.sin(a) * q[:, 2], math.sin(a) * q[:, 1] + math.cos(a) * q[:, 2]], 1)
    jaws = [n for n, s in H.specs.items() if s.get("jaw")]
    # upper teeth: seven single rounded teeth on a little arch, the third from the middle a canine. Hidden behind the lip until he opens it
    n = 60 * m
    edges = A(-1.0, -.80, -.48, -.16, .16, .48, .80, 1.0)

    def single(t_, row):
        """Where a point of the row stands in its own tooth (-1..1), and how deep it is in the gap to the next (1 = in the middle of the gap)."""
        i = np.clip(np.searchsorted(row, t_, side="right") - 1, 0, len(row) - 2)
        s_ = (t_ - row[i]) / (row[i + 1] - row[i]) * 2 - 1
        near_ = np.minimum(np.abs(t_[:, None] - row[None, 1:-1]).min(1), 9)
        return s_, np.exp(-(near_ / .026) ** 2)

    def bite(t_, row, tall, notch, fangs=(1, 5)):
        """A cat's teeth: how far each point of the row reaches into the open mouth (0 = its own lip, 1 = the other one). Seven small points of uneven height, the canines sharp and long."""
        i = np.clip(np.searchsorted(row, t_, side="right") - 1, 0, len(row) - 2)
        q = np.abs(single(t_, row)[0])
        return notch + (A(tall)[i] - notch) * np.where(np.isin(i, fangs), 1 - q ** 1.10, 1 - q ** 1.9)
    t = np.linspace(-1, 1, n + 1)
    al = t * .62
    x = np.sin(al) * w * .98
    lip = H.P[H.rings["M"][H.Km]][H.upper > 0]
    o = np.argsort(lip[:, 0])
    y = np.interp(x, lip[o, 0], lip[o, 1]) + .0095                                     # just behind the lip, all the way round
    ztop = H.lip_xz(x / w)[1] + .026
    s_, gap = single(t, edges)
    scallop = np.clip(1 - np.abs(s_) ** 3.2, 0, 1) ** .7
    fang = np.clip(1 - np.abs(np.abs(t) - .64) / .125, 0, 1) ** 1.15
    drop = .009 + (.0125 + .0030 * scallop + .0090 * fang) * np.clip((1 - np.abs(t)) / .26, 0, 1) ** .8              # the row runs out under the lip
    prof = [(.0, 0.0), (-.0030, .10), (-.0036, .45), (-.0030, .80), (-.0008, .97), (.0016, 1.0), (.0034, .85), (.0036, .10)]
    swell = lambda s1, gap1: -.0016 * np.clip(1 - s1 ** 2, 0, 1) + .0034 * gap1                          # each tooth is round in front, the gaps go back
    V = np.vstack([np.stack([x, y + dy + swell(s_, gap) * (dy < .003), ztop - drop * k_], 1) for dy, k_ in prof])
    enamel = lambda gap1, dark=.62: np.vstack([mix(mix(np.tile(lin("#FFF8EA"), (n + 1, 1)), lin("#F0D9B4"), np.full(n + 1, .55 * step(.55, .05, k_))), lin("#8A5442"), dark * gap1 ** .8) for dy, k_ in prof])      # warmer at the root, shade in the gaps
    F = [((j + 1) * (n + 1) + i, (j + 1) * (n + 1) + i + 1, j * (n + 1) + i + 1, j * (n + 1) + i) for j in range(len(prof) - 1) for i in range(n)]

    def wide(X, row, behind, by=1.30):
        """A row of teeth stretched as the lips stretch in a grin, still just behind them."""
        g_ = getattr(H, "solved", {}).get("grin")
        if g_ is None:
            return X
        q = g_[H.rings["M"][H.Km]][row]
        i = np.argsort(q[:, 0])
        old = H.P[H.rings["M"][H.Km]][row]
        j = np.argsort(old[:, 0])
        return np.stack([X[:, 0] * by, X[:, 1] + np.interp(X[:, 0] * by, q[i, 0], q[i, 1]) - np.interp(X[:, 0], old[j, 0], old[j, 1]), X[:, 2]], 1)
    blunt = np.concatenate([.0062 * fang * k_ for dy, k_ in prof])                      # clenched, the canines draw back until the rows meet
    mo1 = {"fix_clench": V + np.outer(blunt, A(0, 0, 1)), "grin": wide(V, H.upper > 0, .0095) + A(0, 0, .001), "mouth_o": V * A(.70, 1, 1) + A(0, .006, .014)}      # an O shows no teeth
    heave = strained(H)                                                     # when he strains both rows run from corner to corner along the lips of that very face: small uneven points that bite into each other, and four real canines
    if heave:
        put, reach, had = heave
        x_ = reach * .97 * np.sin(al) / math.sin(.62)
        root = put(x_, 1)[1] + .020
        end = put(x_, 1)[1] - (put(x_, 1)[1] - put(x_, -1)[1]) * bite(t, edges, UPPER_BITE, .38)
        end = root + (end - root) * np.clip((1 - np.abs(t)) / .06, 0, 1) ** .6
        mo1["fix_strain"] = np.vstack([np.stack([x_, put(x_, 1)[0] + .0095 + dy + swell(s_, gap) * (dy < .003), root + (end - root) * k_], 1) for dy, k_ in prof]) - had(V, mo1) + V
    k.add("teeth", V, F, teeth_m, "head", tint=enamel(gap), morphs=mo1)
    # lower teeth: a low even row on the jaw, behind the lower lip. A frown lifts them, so grin + frown is a face with its teeth clenched
    x2, tl = x * .70, t
    low = H.P[H.rings["M"][H.Km]][H.upper < 0]
    o = np.argsort(low[:, 0])
    y2 = np.interp(x2, low[o, 0], low[o, 1]) + .0300
    zb = H.lip_xz(x2 / w)[1] - .0245
    row2 = A(-1.0, -.72, -.44, -.15, .15, .44, .72, 1.0)
    s2, gap2 = single(tl, row2)
    rise = (.0125 + .0032 * np.clip(1 - np.abs(s2) ** 3.0, 0, 1) ** .7) * np.clip((1.02 - np.abs(tl)) * 9, .15, 1)
    V2 = np.vstack([np.stack([x2, y2 + dy + swell(s2, gap2) * (dy < .003), zb + rise * k_], 1) for dy, k_ in prof])
    crown = np.repeat([k_ > .05 and dy_i not in (0, len(prof) - 1) for dy_i, (dy, k_) in enumerate(prof)], n + 1)[:, None]              # the roots stay in the jaw when a frown lifts the row: nothing floats
    F2 = [tuple(reversed(q)) for q in F]
    mo2 = {q: jawed(V2, q) for q in jaws}
    mo2["grin"] = mo2["grin"] * A(1.12, 1, 1) + A(0, .004, 0)
    mo2["mouth_o"] = mo2["mouth_o"] * A(.7, 1, 1) + A(0, .034, -.004)
    mo2["fix_teeth"] = V2 + A(0, .012, .026)
    mo2["fix_clench"] = V2 * (1 + A(.42, 0, 0) * crown) + A(0, -.0290, .0345) * crown - np.outer(np.concatenate([.0085 * np.clip((np.abs(tl) - .62) / .38, 0, 1) ** 1.5 * k_ for dy, k_ in prof]), A(0, 0, 1))      # the row runs out under the corners of the lips
    if heave:
        now = had(V2, mo2)
        x_ = reach * (.84 * np.sin(al) / math.sin(.62) + .13 * (1 - tl ** 2))                  # half a tooth to the side: point stands against gap
        top = put(x_, -1)[1] + (put(x_, 1)[1] - put(x_, -1)[1]) * bite(tl, row2, LOWER_BITE, .36)
        root = put(x_, -1)[1] - .012 * (1 - .9 * np.abs(tl) ** 4)
        top = root + (top - root) * np.clip((1 - np.abs(tl)) / .06, 0, 1) ** .6
        back = np.maximum(put(x_, 1)[0], put(x_, -1)[0])
        goal = np.vstack([np.stack([x_, back + .0165 + .008 * (1 - k_) + dy + swell(s2, gap2) * (dy < .003), root + (top - root) * k_], 1) for dy, k_ in prof])
        mo2["fix_strain"] = np.where(crown > 0, goal, now * A(.90, 1, 1) + A(0, .016, .005)) - now + V2              # the roots stay behind the chin
    k.add("teeth_low", V2, F2, teeth_m, "jaw", mo2, tint=enamel(gap2, .45))
    # tongue: a plump leaf with a groove, tip forward
    nu, nv = 8 * m, 10 * m
    u, t = np.meshgrid(np.linspace(0, 2 * math.pi, nu, endpoint=False), np.linspace(0, 1, nv + 1))
    u, t = u.ravel(), t.ravel()

    def leaf(length, width, rise, tip, thick=.010):
        """t runs from the root to the tip along an arc."""
        wd = width * np.sqrt(np.clip(1 - ((t - .45) / .56) ** 2, .0004, 1))
        y = y0 + .100 - (length) * t
        z = z0 - .026 + rise * np.sin(math.pi * np.clip(t, 0, 1) * .75) + tip * np.clip(t - .55, 0, 1) ** 1.6
        x = wd * np.cos(u)
        th = thick * np.sqrt(np.clip(1 - ((t - .45) / .57) ** 2, .02, 1))
        z = z + th * np.sin(u) - .0045 * np.exp(-(x / .007) ** 2) * (np.sin(u) > 0)
        return np.stack([x, y, z], 1)
    base = leaf(.080, .030, .004, .0)
    f = [(j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i) for j in range(nv) for i in range(nu)]
    f += [tuple(range(nu)), tuple(reversed(range(nv * nu, (nv + 1) * nu)))]
    f = [tuple(reversed(q)) for q in f]
    up = A(0, -.004, .013)                                            # it lies on the floor of the mouth, which drops less than the chin
    mo = {n: jawed(base, n) + up for n in jaws if n != "tongue_out"}
    mo["mouth_open"] = jawed(leaf(.084, .036, .016, .010, .012), "mouth_open") + up
    mo["tongue_out"] = jawed(leaf(.146, .030, .016, -.075, .009), "tongue_out") + A(0, 0, .012)
    k.add("tongue", base, f, tongue_m, "jaw", mo)


# ------------------------------------------------------------------ ears
def ear_frame(L, HC, side):
    """Foot, tip, up, across (towards the outside of the head) and face (out of the cup) of an ear, in head coordinates."""
    s = 1 if side == "L" else -1
    e0, e2 = A(L[f"ear_01.{side}"][0]) - HC, A(L[f"ear_02.{side}"][1]) - HC
    up = g.unit(e2 - e0)
    across = g.unit(np.cross(g.unit(A(s * .52, -1, .04)), up)) * s
    face = np.cross(across, up)
    return e0, e2, up, across, face if face[1] < 0 else -face


def ear_paint(u, t):
    """The cup of an ear: colour from cream at the edge and the foot to rosy in the middle, and how much of it there is before the orange of the rim begins. The skin and the fuzz on it both read this."""
    a = np.abs(u) + .15 * t
    rose = step(.97, .34, a) * step(1.0, .55, t) * step(-.10, .24, t)
    return mix(lin("#FCE2D4"), lin("#EE8A8C"), rose), step(.99, .70, a) * step(.99, .84, t)


def ear_depth(u, q, half0, cup0):
    """How far the middle of the ear lies behind its edges, in metres."""
    return (cup0 * half0 * (1 - np.clip(q, 0, 1) ** 2.4) + .004) * (1 - u * u)


def ear(k, L, HC, side, outer_m, inner_m, m, nick=False, half0=.095, cup0=.56):
    """A big soft triangle, slightly cupped, thin at the rim."""
    s = 1 if side == "L" else -1
    e0, e1 = (A(q) - HC for q in L[f"ear_01.{side}"])
    e2 = A(L[f"ear_02.{side}"][1]) - HC
    ln = np.linalg.norm(e2 - e0)
    up = (e2 - e0) / ln
    face = g.unit(A(s * .52, -1, .04))
    across = g.unit(np.cross(face, up)) * s                       # towards the outside of the head
    face = np.cross(across, up) * s
    face = face if face[1] < 0 else -face
    nu, nv = 14 * m, 18 * m
    v = -.34 + 1.34 * (1 - (1 - np.linspace(0, 1, nv + 1)) ** 1.30)
    a = np.linspace(0, 2 * math.pi, 2 * nu, endpoint=False)
    V, T = [], []
    for q in v:
        qq = max(q, 0)
        half = half0 * (1 - qq ** 1.42) ** .80 * (1 - .75 * (max(0, .16 - q) / .50) ** 1.6) + .0030
        u = np.cos(a)
        edge = np.where(u > 0, 1.0, 1.0)
        w = half * edge
        if nick:
            w = w * (1 - .13 * np.exp(-((q - .60) / .080) ** 2) * (u > 0) * np.abs(u) ** 2)      # a soft dent; a sharp one looked like torn felt
        lean = .016 * math.sin(math.pi * min(max(q, 0), 1)) + .012 * qq ** 2 - .085 * (max(0, .26 - q) / .60) ** 1.5      # the foot of the ear slips under the fur
        cup = cup0 * half0 * (1 - qq ** 2.4) + .004
        depth = cup * (1 - u * u)
        th = .0085 * (1 - .4 * qq) * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .75
        P = e0 + up * (ln * q) + across * (u * w + lean)[:, None] + face * (-depth + th + .006)[:, None]
        V.append(P)
        T.append(np.stack([u, np.full_like(u, qq), np.sin(a)], 1))
    V, T = np.vstack(V), np.vstack(T)
    n = 2 * nu
    F = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(nv) for i in range(n)]
    F += [tuple(reversed(range(n))), tuple(range(nv * n, (nv + 1) * n))]
    c = V[:n].mean(0)
    test = np.cross(V[F[0][1]] - V[F[0][0]], V[F[0][2]] - V[F[0][0]]) @ (V[F[0][0]] - c)
    if test < 0:
        F = [tuple(reversed(q)) for q in F]
    w2 = step(.34, .62, T[:, 1])
    W = [{f"ear_01.{side}": float(1 - x), f"ear_02.{side}": float(x)} if x > 0 else {f"ear_01.{side}": 1.0} for x in np.round(w2, 3)]
    fur = mix(lin(FUR), lin(STRIPE), .75 * step(.55, .95, T[:, 1] + .05 * wobble(V, 40)) + .32 * step(.40, .02, T[:, 1]) * (T[:, 2] <= 0))      # darker at the tip, and at the foot of the back, where it is round
    rim = mix(fur, lin(FUR_HI), .5 * (np.abs(T[:, 0]) > .8))
    skin, inside = ear_paint(T[:, 0], T[:, 1])
    tint = mix(rim, skin, inside * (T[:, 2] > 0))
    fi = np.array([T[list(q), 2].mean() for q in F])
    mats = np.where(fi > 0, inner_m, outer_m)
    back = np.where(T[:, 2] > 1e-6, 0, .22)                                             # short plush on the back, none in the cup
    k.add(f"ear.{side}", V, F, lambda cc, nn: mats, W, tint=tint, masks={"fur_len": back, "ear_u": T[:, 0], "ear_t": 1 + T[:, 1]})      # ear_t: 1 at the foot, 2 at the tip, 0 elsewhere


# ------------------------------------------------------------------ eyes
GLINTS = ((-15, 20, 6.6, 1.15), (13, -17, 3.0, 1.0))                                     # catchlights: across, up, radius in degrees, how much taller than wide


def glint_driver(IRIS):
    """How far the small catchlight is closed: it stays inside the iris like a drop in a bowl and is gone where the iris ends. x, y, z: turn of the eye bone, k: CTRL_CHR_marmalade["glint2"]."""
    az, el, r, _ = GLINTS[1]
    a, e = math.radians(az), math.radians(el)
    gx, gy, gz = -math.sin(a) , math.cos(a) * math.cos(e), math.cos(a) * math.sin(e)                    # in the eye bone's own axes: x to his right, y forwards, z up
    q = (f"{gx:.4f}*(cos(z)*sin(y)*sin(x)-sin(z)*cos(x))+{gy:.4f}*(sin(z)*sin(y)*sin(x)+cos(z)*cos(x))+{gz:.4f}*cos(y)*sin(x)")
    return f"1-k*min(1,max(0,({IRIS - .5:.1f}-degrees(acos(min(1,{q}))))/{r + .5:.1f}))"


def eye(k, E, er, side, mats, m, IRIS=34.0, pupil=(.46, .62)):
    """Ball, recessed iris, pupil, clear cornea, catchlights. The pupil is the only part with shapes."""
    sclera_m, iris_m, pupil_m, cornea_m, glint_m = mats
    bone = f"eye.{side}"
    s = 1 if side == "L" else -1
    n = 24 * m
    th = np.linspace(0, 2 * math.pi, n, endpoint=False)

    def ball(alpha, rad):
        al = np.radians(alpha)
        return E + er * np.stack([rad * np.sin(al) * np.cos(th), -rad * np.cos(al) * np.ones(n), rad * np.sin(al) * np.sin(th)], 1)

    def strip(name, ringlist, mat, weights, tint=None, morphs=None, cap=False, masks=None):
        V = np.vstack(ringlist)
        F = [(j * n + (i + 1) % n, j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n) for j in range(len(ringlist) - 1) for i in range(n)]
        if cap:
            F.append(tuple(range(n)))
        k.add(name, V, F, mat, weights, morphs, tint=tint, masks=masks)
    al = np.concatenate([[IRIS], np.linspace(IRIS + 2, 130, 9 * m)])
    white, pink, limb = lin("#FBF7EF"), lin("#EBC9BE"), lin("#1E4A3C")
    tint = np.vstack([np.tile(white * (1 - .0) if a > IRIS + 1 else mix(white, limb, A([.75])[0]), (n, 1)) for a in al])
    far = np.repeat(step(38, 62, al), n)
    tint = mix(tint, pink, .55 * far)
    strip(f"sclera.{side}", [ball(a, 1.0) for a in al], sclera_m, bone, tint)
    # iris: a shallow bowl between the edge of the pupil and the limbus
    ri, yi = math.sin(math.radians(IRIS)), math.cos(math.radians(IRIS))
    px = {"rest": pupil, "big": (.76, .84), "small": (.14, .42)}
    q = np.linspace(0, 1, 5 * m + 2)

    def iris_rings(kind):
        a, b = px[kind]
        out = []
        for t in q:
            rx, rz = a + (1 - a) * t, b + (1 - b) * t
            x, z = ri * rx * np.cos(th), ri * rz * np.sin(th)
            r2 = (x * x + z * z) / ri ** 2
            out.append(E + er * np.stack([x, -(yi - .055 * (1 - r2)), z], 1))
        return out
    rest, big, small = iris_rings("rest"), iris_rings("big"), iris_rings("small")
    rng = np.random.default_rng(7 if s > 0 else 8)
    fib = np.interp(th, np.linspace(0, 2 * math.pi, 49), np.append(rng.uniform(-1, 1, 48), 0))
    gold, em, deep, light = lin("#F3C64A"), lin("#27B565"), lin("#0B5A3A"), lin("#8CF08A")
    cols = []
    for t in q:
        c = np.tile(em, (n, 1))
        c = mix(c, light, np.clip(.62 * step(.25, -.9, np.sin(th)) * step(.05, .45, t) * step(1.0, .75, t) + .10 * fib, 0, 1))      # light pools in the lower half
        c = mix(c, deep, np.clip(.60 * step(.0, 1.0, np.sin(th)) * step(.2, .8, t), 0, 1))
        c = mix(c, gold, np.full(n, .92 * step(.36, .06, t)) * (1 - .15 * np.abs(fib)))
        c = mix(c, lin("#06301F"), np.full(n, step(.80, 1.0, t)))
        cols.append(c)
    strip(f"iris.{side}", rest, iris_m, bone, np.vstack(cols), {"pupil_big": np.vstack(big), "pupil_small": np.vstack(small)},
          masks={"ir_x": np.tile(np.cos(th) * s, len(q)), "ir_y": np.tile(np.sin(th), len(q)), "ir_q": np.repeat(q, n)})                # the fibres are drawn in these: they stretch with the pupil
    hole = lambda R: np.vstack([R[0] + A(0, .02 * er, 0), R[0].mean(0) + (R[0] - R[0].mean(0)) * .4 + A(0, .03 * er, 0)])
    strip(f"pupil.{side}", [hole(rest)[n:], hole(rest)[:n]], pupil_m, bone, None,
          {"pupil_big": np.vstack([hole(big)[n:], hole(big)[:n]]), "pupil_small": np.vstack([hole(small)[n:], hole(small)[:n]])}, cap=True)
    ca = np.linspace(2, IRIS + 5, 5 * m + 1)
    strip(f"cornea.{side}", [ball(a, .990 + .0475 * (1 - (a / (IRIS + 5)) ** 2)) for a in ca], cornea_m, bone, cap=True)
    # catchlights belong to the light, not to the eye: they stay when it turns
    for j, (az, el, r, sq) in enumerate(GLINTS):
        ph = np.linspace(0, 2 * math.pi, 28 * m, endpoint=False)

        def disc(k_):
            a_, e_ = np.radians(az + r * k_ * np.cos(ph)), np.radians(el + r * sq * k_ * np.sin(ph))
            lens = np.degrees(np.arccos(np.clip(np.cos(a_) * np.cos(e_), -1, 1)))
            top = 1.0055 + .036 * np.clip(1 - (lens / (IRIS + 5)) ** 2, 0, 1) ** 1.4             # a hair above the cornea, so that a half shut lid covers it
            return E + (top * er)[:, None] * np.stack([np.sin(a_), -np.cos(a_) * np.cos(e_), np.cos(a_) * np.sin(e_)], 1)
        V = np.vstack([disc(.02), disc(.6), disc(1.0)])
        c = len(ph)
        F = [tuple(range(c))] + [(jj * c + i, (jj + 1) * c + i, (jj + 1) * c + (i + 1) % c, jj * c + (i + 1) % c) for jj in range(2) for i in range(c)]
        k.add(f"glint{j}.{side}", V, F, glint_m, "head", {f"fix_glint.{side}": np.tile(V[:c].mean(0), (len(V), 1))} if j else None, tint=np.repeat(A([1.0, .55, 0]) * (j == 0), c)[:, None] * np.ones(3), masks={"glint": np.repeat(A([1.0, .4, 0]), c)})
