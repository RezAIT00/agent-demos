"""PRP_present_01 to _20: wrapped boxes, 0.22 to 0.42 m, all different. Origin in the middle of the underside. The box is exactly fx_sizes.present(i); the bow stands on top."""
import math

import numpy as np

from core import meshkit as mk
from lib import fx_sizes as Z
from lib import mat_lib
from p7 import A, Prop

# clean candy colours (the colour round of 22 Dec); no beige, no mustard
PAPER = [("#D81F3A", "#FFF4E0", "stars"), ("#12915F", "#FFF4E0", "trees"), ("#2F63D6", "#F2F7FF", "flakes"), ("#FFF8F0", "#E8305A", "stripes"), ("#14A9A6", "#FFF0B8", "dots"), ("#7A45C8", "#FFD772", "stars"),
         ("#F4689E", "#FFF6FA", "trees"), ("#C41E4E", "#FFF4E0", "flakes"), ("#1C86C8", "#FFE08A", "dots"), ("#F2F8FF", "#2A9BD8", "stripes")]
RIBBON = ("#FFC83A", "#E8203C", "#FFF6EA", "#1FA873", "#FF5E9A", "#29C4BE", "#8E5BE8")


def strip(k, name, pts, side, width, mat, cut=0.0, pucker=0.0, thick=0.0012, n=6):
    """A band of satin along pts. side: direction of its width; width: one number per point; cut: length of the swallow tail at its end; pucker: folds near the knot."""
    pts, width = A(pts), np.broadcast_to(np.asarray(width, float), (len(pts),))
    m = len(pts)
    T = np.gradient(pts, axis=0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    N = np.cross(T, side)
    N /= np.linalg.norm(N, axis=1)[:, None]
    j = np.linspace(-1, 1, n)
    V = pts[:, None] + side[None, None] * (width[:, None] * j[None] / 2)[..., None]
    fold = pucker * np.sin(j * 7.0)[None] * np.exp(-np.minimum(np.arange(m), np.arange(m)[::-1] if not cut else 99) / (m * 0.16))[:, None]
    V = V + N[:, None] * (fold - 0.10 * width[:, None] * j[None] ** 2)[..., None]                    # hollow across, as satin is
    if cut:
        V[-1] += T[-1] * (np.abs(j) - 0.55)[:, None] * cut
    V = np.concatenate([(V + N[:, None] * thick / 2).reshape(-1, 3), (V - N[:, None] * thick / 2).reshape(-1, 3)])
    q = m * n
    F = []
    for a in range(m - 1):
        for b in range(n - 1):
            c = a * n + b
            F += [(c, c + 1, c + n + 1, c + n), (q + c, q + c + n, q + c + n + 1, q + c + 1)]
        for b, t in ((0, 1), (n - 1, 0)):
            c = a * n + b
            F.append((c, c + n, q + c + n, q + c) if t else (c, q + c, q + c + n, c + n))
    for a, t in ((0, 0), (m - 1, 1)):
        for b in range(n - 1):
            c = a * n + b
            F.append((c, c + 1, q + c + 1, q + c) if t else (c, q + c, q + c + 1, c + 1))
    k.add(name, V, F, mat)


def bow(k, at, size, rw, mat, r, turn, full, seg=17):
    """Two or four round loops, two tails with a swallow cut that lie on the lid and lift at their ends, a knot with folds."""
    up = A((0, 0, 1))
    for layer in range(2 if full else 1):
        for s in (-1, 1):
            an = turn + (1.15 if layer else 0.0) + r.uniform(-0.12, 0.12)
            u = A((math.cos(an) * s, math.sin(an) * s, 0))
            side = np.cross(u, up)
            L, H, rise = size * (0.78 if layer else 1.0), size * (0.42 if layer else 0.50), 0.62 if layer else 0.34
            th = np.linspace(-math.pi, math.pi, seg)
            x = (1 + np.cos(th)) / 2
            z = H * np.sin(th) * x ** 0.6
            d, e = u * math.cos(rise) + up * math.sin(rise), up * math.cos(rise) - u * math.sin(rise)
            strip(k, "loop", at + d * (L * x)[:, None] + e * z[:, None] + up * 0.004, side, rw * (0.45 + 0.75 * x ** 0.7), mat, pucker=0.0022)
    for s in (-1, 1):
        an = turn + 0.62 * s + (math.pi if s < 0 else 0)
        u = A((math.cos(an), math.sin(an), 0))
        q = np.linspace(0, 1, 11)
        ln = size * r.uniform(1.0, 1.25)
        strip(k, "tail", at + u * (ln * q)[:, None] + up * (0.006 * (1 - q) + 0.0035 + 0.013 * np.sin(q * 5.5) ** 2 * q)[:, None], np.cross(u, up), rw * (0.5 + 0.5 * np.minimum(1, q * 2.5)), mat, cut=rw * 0.9, pucker=0.0018)
    k.rbox("knot", tuple(at + up * 0.010), (rw * 0.62, rw * 0.80, 0.019), 0.006, mat, n=3)


def build(quality, asset_id="PRP_present_01"):
    i = int(asset_id[-2:])
    P = Prop(asset_id, quality)
    w, d, h = Z.present(i)
    r = np.random.default_rng(300 + i)
    c1, c2, pat = PAPER[i % len(PAPER)]
    rib = RIBBON[i % len(RIBBON)]
    if rib in (c1, c2):
        rib = "#FFF6EA"
    k = P.kit()
    k.mats += [mat_lib.get("paper_gift", color=c1, color2=c2, pattern=pat, cell=0.045 + 0.02 * (i % 3), foil=1.0 if i % 4 == 0 else 0.0), mat_lib.get("ribbon_satin", color=rib)]
    soft = lambda V: V * (1 + 0.005 * (np.sin(V[:, [1, 2, 0]] * 21 + i) - 1))                 # hand-wrapped: not quite flat; only inwards, or a big box swallows its ribbon
    k.rbox("box", (0, 0, h / 2), (w, d, h), 0.012, 0, n=2, shape=soft)
    rw, e = 0.028 + 0.004 * (i % 3), 0.0022
    a = r.uniform(-0.12, 0.12) if i % 3 else 0.22                                            # sometimes the cross is off centre
    cx = a * w
    k.rbox("band", (cx, 0, h / 2), (rw, d + 2 * e, h + 2 * e), 0.004, 1)
    k.rbox("band", (0, 0, h / 2), (w + 2 * e, rw, h + 2 * e), 0.004, 1)
    bow(k, A((cx, 0, h + e)), min(0.105, 0.42 * min(w, d)), rw * 1.15, 1, r, r.uniform(-0.3, 0.3) + (0.5 if i % 2 else 0.0), True)
    P.put(k, "box", angle=45)
    return P.col
