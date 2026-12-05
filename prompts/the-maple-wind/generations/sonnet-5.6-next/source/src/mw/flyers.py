"""Leaves on the wind.  Each one has its own shape, path and tumble; they are
laid out and drawn one at a time."""
import math

import numpy as np

from .cel import Cel
from .core import hexc, over
from .leaves import Leaf, draw_leaf, rot3

AUTUMN = ("crimson", "scarlet", "vermilion", "orange", "amber", "gold", "ginkgo")


def make(n, seed, region, vel, size=(10, 34), colors=AUTUMN, birth=(0.0, 0.5), ginkgo=0.18, vel_jit=0.35):
    """n leaves born inside region (x0, y0, x1, y1) with velocity about vel."""
    g = np.random.default_rng(seed)
    x0, y0, x1, y1 = region
    out = []
    for i in range(n):
        gk = g.random() < ginkgo
        col = str(g.choice(["ginkgo", "gold"])) if gk else str(g.choice([c for c in colors if c not in ("ginkgo",)]))
        depth = g.random() ** 1.4
        s = size[0] + (size[1] - size[0]) * depth
        out.append(dict(
            leaf=Leaf(seed * 977 + i, kind="ginkgo" if gk else "maple", color=col),
            p=np.array([g.uniform(x0, x1), g.uniform(y0, y1)]),
            v=np.array(vel, np.float64) * (0.55 + 0.75 * depth) * (1 + g.normal(0, vel_jit, 2)),
            s=s, depth=depth, born=g.uniform(*birth),
            spin=g.normal(0, 5.0), tumble=g.uniform(2.0, 9.0), ph=g.uniform(0, 6.28), ph2=g.uniform(0, 6.28),
            wav=g.uniform(14, 60), wf=g.uniform(1.6, 4.2), curl=g.normal(0, 0.5)))
    out.sort(key=lambda q: q["depth"])
    return out


def draw(rgb, leaves, t, light=1.0, tint=None, tint_amt=0.0, backlit=0.0, alpha=1.0, far_fade=None, smear=0.0,
         grav=0.0, pick=None):
    H, W = rgb.shape[:2]
    cel = Cel(0, 0, W, H, ss=1)
    for q in leaves:
        if pick is not None and not pick(q):
            continue
        a = t - q["born"]
        if a < 0:
            continue
        v = q["v"]
        n = np.array([-v[1], v[0]])
        n = n / (np.linalg.norm(n) + 1e-9)
        pos = q["p"] + v * a + n * (math.sin(q["ph"] + a * q["wf"] * 2) - math.sin(q["ph"])) * q["wav"]
        pos = pos + np.array([0.0, grav * a * a])
        x, y = pos
        s = q["s"]
        if x < -2 * s or x > W + 2 * s or y < -2 * s or y > H + 2 * s:
            continue
        R = rot3(0.5 + 0.9 * math.sin(q["ph2"] + a * q["tumble"]), 0.9 * math.sin(q["ph"] + a * q["tumble"] * 0.7),
                 q["ph"] + a * q["spin"])
        col_tint, amt = tint, tint_amt
        if far_fade is not None:
            amt = far_fade[1] * (1 - q["depth"])
            col_tint = hexc(far_fade[0])
        lt = light * (0.86 + 0.28 * q["depth"])
        if smear > 0 and q["depth"] > 0.45:
            for k in (2, 1):
                prev = pos - v * smear * k * 0.5
                draw_leaf(cel.ctx, q["leaf"], prev[0], prev[1], s * (1 - 0.06 * k), R, light=lt, tint=col_tint,
                          tint_amt=amt, backlit=backlit, line=False, alpha=0.22 * alpha, vein=False)
        draw_leaf(cel.ctx, q["leaf"], x, y, s, R, light=lt, tint=col_tint, tint_amt=amt, backlit=backlit, alpha=alpha)
    over(rgb, cel.rgba())
    return rgb


def wind_lines(rgb, t, seed, n=26, region=(0, 0, 2048, 1152), direction=(1.0, -0.28), speed=2600.0,
               color="#fff8ec", alpha=0.6, length=(180, 520)):
    """The brushed lines an animator draws to show a gust."""
    g = np.random.default_rng(seed)
    H, W = rgb.shape[:2]
    cel = Cel(0, 0, W, H, ss=1)
    d = np.array(direction, np.float64)
    d /= np.linalg.norm(d)
    nrm = np.array([-d[1], d[0]])
    col = hexc(color)
    x0, y0, x1, y1 = region
    for i in range(n):
        born = g.uniform(-0.25, 0.9)
        base = np.array([g.uniform(x0 - 500, x1 - 300), g.uniform(y0, y1)])
        L = g.uniform(*length)
        curl = g.normal(0, 38)
        sp = speed * g.uniform(0.6, 1.3)
        wd = g.uniform(1.4, 4.6)
        a = t - born
        if a < 0 or a > 0.55:
            continue
        head = base + d * sp * a
        s = np.linspace(0, 1, 22)
        pts = head[None] - d[None] * (L * (1 - s))[:, None] + nrm[None] * (np.sin(s * 3.4 + i) * curl)[:, None]
        w = np.sin(np.linspace(0.02, math.pi - 0.2, 22)) * wd
        cel.stroke_var(pts, w, col, alpha * math.sin(min(1.0, a / 0.55) * math.pi) ** 0.6)
    over(rgb, cel.rgba())
    return rgb
