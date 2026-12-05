"""Trees painted dab by dab, at any size.  Every tree draws its own proportions,
clumps and colour mix from the generator, so no two are alike."""
import math

import numpy as np

from .. import brush as br
from ..core import hexc, mix

# (shadow, mid, light, highlight)
SPECIES = {
    "cedar": ("#18312f", "#27483c", "#3f6545", "#7f9455"),
    "cedar_blue": ("#1a303a", "#2a4a50", "#43665e", "#7c9a7a"),
    "pine": ("#1c2f28", "#2f4a34", "#4f6b3c", "#93a052"),
    "crimson": ("#661a30", "#a3222f", "#d63a2c", "#f4703a"),
    "scarlet": ("#7a2224", "#c13224", "#ea5526", "#fb9038"),
    "orange": ("#833420", "#c05422", "#e98428", "#fbb444"),
    "amber": ("#86501c", "#c28222", "#e9ae2e", "#fbd660"),
    "ginkgo": ("#957018", "#d2a21c", "#f4cc2e", "#fdea7c"),
    "olive": ("#40431f", "#68662a", "#988a34", "#c8ac4c"),
    "rust": ("#582a22", "#864026", "#ae5c2a", "#d6883c"),
    "green": ("#2a4630", "#47682f", "#6c8a38", "#a4b054"),
}
KINDS = {k: i for i, k in enumerate(SPECIES)}


def palette(name):
    return np.array([hexc(c) for c in SPECIES[name]], np.float32)


class Grade:
    """Lighting and atmosphere applied to local colour."""

    def __init__(self, mul=(1, 1, 1), shadow_tint=None, shadow_amt=0.0, light_tint=None, light_amt=0.0,
                 sat=1.0, lift=(0, 0, 0)):
        self.mul = np.array(mul, np.float32)
        self.shadow_tint = None if shadow_tint is None else np.asarray(hexc(shadow_tint), np.float32)
        self.shadow_amt = shadow_amt
        self.light_tint = None if light_tint is None else np.asarray(hexc(light_tint), np.float32)
        self.light_amt = light_amt
        self.sat = sat
        self.lift = np.array(lift, np.float32)

    def __call__(self, pal, haze=None, fog=0.0, light=1.0):
        """pal (4,3) -> graded (4,3).  `light` 0..1: how much direct light reaches it."""
        c = np.array(pal, np.float32)
        if self.sat != 1.0:
            l = (c @ np.array([0.299, 0.587, 0.114], np.float32))[:, None]
            c = l + (c - l) * self.sat
        c = c * self.mul + self.lift
        if self.shadow_tint is not None:
            w = np.array([1.0, 0.7, 0.3, 0.1], np.float32) + (1 - light) * np.array([0.0, 0.25, 0.6, 0.7], np.float32)
            a = np.clip(w * self.shadow_amt, 0, 1)[:, None]
            c = c * (1 - a) + self.shadow_tint * a
        if self.light_tint is not None:
            a = np.array([0.0, 0.25, 0.8, 1.0], np.float32)[:, None] * self.light_amt * light
            c = c * (1 - a) + self.light_tint * a
        if haze is not None and fog > 0:
            # haze lifts the darks first: contrast goes before colour does
            f = np.clip(np.array([1.0, 0.96, 0.9, 0.84], np.float32) * fog, 0, 1)[:, None]
            c = c * (1 - f) + np.asarray(haze, np.float32) * f
        return np.clip(c, 0, 1)


def _jit(c, g, v=0.05, h=0.02):
    k = 1.0 + g.normal(0, v)
    w = g.normal(0, h)
    return np.clip(np.array([c[0] * k + w, c[1] * k, c[2] * k - w], np.float64), 0, 1)


def conifer(d, x, y, h, col, lx, g, depth=0.0, width=None):
    """Japanese cedar: a dense, pointed spire of drooping tiers."""
    w = (width or g.uniform(0.30, 0.46)) * h
    sh, mid, lit, hi = col
    d.add([x], [y - h * 0.50], w * 0.50, h * 0.52, _jit(sh, g), shape=br.CONIFER, hard=0.8,
          seed=g.random(), depth=depth, extra=g.uniform(0, 4))
    if h < 7:
        d.add([x + lx * w * 0.12], [y - h * 0.62], w * 0.26, h * 0.34, _jit(mid, g), shape=br.CONIFER,
              hard=0.7, seed=g.random(), depth=depth)
        return
    if h < 20:
        d.add([x + lx * w * 0.12], [y - h * 0.58], w * 0.30, h * 0.38, _jit(mid, g), shape=br.CONIFER,
              hard=0.7, seed=g.random(), depth=depth)
        for k in range(int(h / 4)):
            t = g.uniform(0.2, 0.92)
            half = w * 0.5 * (1 - t) + 0.6
            d.add([x + lx * half * g.uniform(0.2, 0.8)], [y - h * t], max(1.0, half * 0.6), max(0.8, h * 0.035),
                  _jit(lit, g), angle=lx * 0.45, shape=br.NEEDLE, hard=0.6, seed=g.random(), depth=depth)
        return
    n = int(min(34, max(6, h / 5.5)))
    for i in range(n):
        t = (i + g.uniform(0, 0.8)) / n
        yy = y - h * (0.07 + 0.88 * t)
        half = w * 0.56 * (1 - t) ** 0.85 + w * 0.045
        for side in (-1, 1):
            litside = side * lx > 0
            base = mid if litside else mix(sh, mid, 0.35)
            L = half * g.uniform(0.75, 1.12)
            d.add([x + side * L * 0.48], [yy + g.normal(0, h * 0.008)], L * 0.58, max(1.0, h * 0.030 * (1.3 - t)),
                  _jit(base, g), angle=side * g.uniform(0.18, 0.55), shape=br.RAGGED, hard=0.75,
                  seed=g.random(), bristle=0.3, depth=depth)
            if litside and g.random() < 0.8:
                d.add([x + side * L * 0.66], [yy + g.uniform(-1, 1) - h * 0.008], L * 0.34, max(0.8, h * 0.014),
                      _jit(lit, g), angle=side * 0.4, shape=br.NEEDLE, hard=0.7, seed=g.random(), depth=depth)
            if litside and h > 45 and g.random() < 0.45:
                d.add([x + side * L * 0.86], [yy + L * 0.13], max(1.0, h * 0.022), max(0.7, h * 0.008),
                      _jit(hi, g), angle=side * 0.7, shape=br.LEAF, hard=0.8, seed=g.random(), depth=depth)
    d.add([x], [y - h * 0.985], max(0.8, h * 0.012), max(1.5, h * 0.05), _jit(mid, g), shape=br.LEAF,
          hard=0.8, seed=g.random(), depth=depth)


def broadleaf(d, x, y, h, col, lx, g, depth=0.0, speck=br.MAPLE, aspect=None, trunk=True):
    """Maples and their neighbours: a crown built of overlapping leaf clumps."""
    sh, mid, lit, hi = col
    a = aspect or g.uniform(0.75, 1.15)
    R = h * g.uniform(0.34, 0.45)
    cx, cy = x + g.normal(0, h * 0.04), y - h * 0.60
    if h < 7:
        d.add([cx], [cy], R * a * 1.15, R * 1.15, _jit(mid, g), shape=br.BLOB, hard=0.75, seed=g.random(), depth=depth)
        d.add([cx + lx * R * 0.3], [cy - R * 0.3], R * 0.65, R * 0.55, _jit(lit, g), shape=br.RAGGED, hard=0.6,
              seed=g.random(), depth=depth)
        return
    if trunk and h > 26:
        d.add([x], [y - h * 0.24], h * 0.30, max(1.0, h * 0.028), _jit(mix(sh, (0.12, 0.08, 0.09), 0.6), g),
              angle=-math.pi / 2 + g.normal(0, 0.12), shape=br.NEEDLE, hard=0.8, seed=g.random(), depth=depth)
    k = int(min(7, 2 + h / 22))
    lobes = []
    for i in range(k):
        ang = g.uniform(0, 2 * math.pi)
        rr = g.uniform(0.15, 0.62) * R
        lobes.append((cx + math.cos(ang) * rr * a * 1.15, cy + math.sin(ang) * rr * 0.8, R * g.uniform(0.48, 0.72)))
    lobes.append((cx, cy + R * 0.1, R * 0.8))
    lobes.sort(key=lambda p: p[1])
    for (px, py, r) in lobes:
        d.add([px], [py], r * a, r * 0.88, _jit(sh, g), shape=br.BLOB, hard=0.85, seed=g.random(), depth=depth,
              extra=g.uniform(0, 4))
    for (px, py, r) in lobes:
        m = int(min(26, 2 + r / 2.6))
        # mid tone sits up and toward the light
        d.add([px + lx * r * 0.16], [py - r * 0.18], r * a * 0.74, r * 0.62, _jit(mid, g), shape=br.BLOB,
              hard=0.7, seed=g.random(), depth=depth, extra=g.uniform(0, 5))
        if h >= 14:
            ang = g.uniform(-math.pi, 0.1, m)
            rr = g.uniform(0.2, 0.92, m)
            xs = px + np.cos(ang) * rr * r * a + lx * r * 0.2
            ys = py + np.sin(ang) * rr * r * 0.8
            litness = np.clip(-(ys - py) / r * 0.7 + lx * (xs - px) / r * 0.6 + g.normal(0, 0.25, m), 0, 1)
            cols = np.array([_jit(mix(mid, lit, min(1.0, v * 1.5)), g) for v in litness])
            sz = max(1.1, r * 0.17)
            d.add(xs, ys, g.uniform(0.7, 1.3, m) * sz * 1.15, g.uniform(0.6, 1.1, m) * sz * 0.8, cols,
                  angle=g.uniform(-0.9, 0.9, m), shape=speck if h > 34 else br.RAGGED, hard=0.75, depth=depth, g=g)
        m2 = int(max(1, r / 7))
        ang = g.uniform(-math.pi * 0.95, -math.pi * 0.2, m2) + (0.35 if lx > 0 else -0.35)
        rr = g.uniform(0.45, 0.95, m2)
        sz = max(0.9, r * 0.11)
        cols = np.array([_jit(mix(lit, hi, g.random()), g) for _ in range(m2)])
        d.add(px + np.cos(ang) * rr * r * a, py + np.sin(ang) * rr * r * 0.82, g.uniform(0.7, 1.4, m2) * sz,
              g.uniform(0.6, 1.0, m2) * sz * 0.75, cols, angle=g.uniform(-0.8, 0.8, m2),
              shape=speck if h > 34 else br.RAGGED, hard=0.8, depth=depth, g=g)
    # loose leaves around the silhouette
    if h > 30:
        m = int(min(90, h / 2.2))
        ang = g.uniform(0, 2 * math.pi, m)
        rr = g.uniform(0.80, 1.10, m)
        sz = max(1.0, h * 0.024)
        xs = cx + np.cos(ang) * rr * R * a * 1.12
        ys = cy + np.sin(ang) * rr * R * 0.9
        cols = np.array([_jit(mix(sh, mid, g.random() * 1.3), g) for _ in range(m)])
        d.add(xs, ys, g.uniform(0.7, 1.4, m) * sz, g.uniform(0.6, 1.1, m) * sz, cols,
              angle=g.uniform(0, 6.28, m), shape=speck, hard=0.85, depth=depth, g=g)


def ginkgo(d, x, y, h, col, lx, g, depth=0.0):
    sh, mid, lit, hi = col
    w = h * g.uniform(0.24, 0.34)
    if h < 9:
        d.add([x], [y - h * 0.55], w * 0.9, h * 0.5, _jit(mid, g), shape=br.RAGGED, hard=0.75, seed=g.random(), depth=depth)
        d.add([x + lx * w * 0.2], [y - h * 0.66], w * 0.55, h * 0.3, _jit(lit, g), shape=br.RAGGED, hard=0.6,
              seed=g.random(), depth=depth)
        return
    if h > 24:
        d.add([x], [y - h * 0.26], h * 0.30, max(1.0, h * 0.025), _jit(mix(sh, (0.14, 0.09, 0.07), 0.6), g),
              angle=-math.pi / 2, shape=br.NEEDLE, hard=0.8, seed=g.random(), depth=depth)
    d.add([x], [y - h * 0.56], w * 0.95, h * 0.45, _jit(sh, g), shape=br.BLOB, hard=0.85, seed=g.random(),
          depth=depth, extra=3)
    n = int(min(60, 5 + h / 3))
    for i in range(n):
        t = g.uniform(0.05, 1.0)
        half = w * math.sin(math.pi * (0.12 + 0.82 * t)) ** 0.8
        u = g.uniform(-1, 1)
        px = x + u * half
        py = y - h * (0.18 + 0.78 * t)
        v = np.clip(0.45 + lx * u * 0.5 + (t - 0.5) * 0.7 + g.normal(0, 0.2), 0, 1.25)
        c = mix(sh, mid, min(1, v * 1.8)) if v < 0.55 else mix(mid, lit, min(1, (v - 0.55) * 2.0))
        if v > 1.0:
            c = hi
        sz = max(1.1, h * 0.050)
        d.add([px], [py], sz * g.uniform(0.7, 1.3), sz * g.uniform(0.5, 0.9), _jit(c, g),
              angle=g.uniform(1.0, 2.1) if h > 40 else g.uniform(-0.5, 0.5),
              shape=br.GINKGO if h > 44 else br.RAGGED, hard=0.8, seed=g.random(), depth=depth)


def pine(d, x, y, h, col, lx, g, depth=0.0, lean=None):
    """A flat-padded pine clinging to rock."""
    sh, mid, lit, hi = col
    lean = g.normal(0, 0.25) if lean is None else lean
    trunk_col = mix(sh, (0.2, 0.12, 0.1), 0.65)
    n = int(max(3, h / 9))
    for i in range(n):
        t = i / max(1, n - 1)
        px = x + lean * h * t ** 1.4
        py = y - h * 0.9 * t
        d.add([px], [py], h * 0.9 / n, max(0.9, h * 0.03 * (1.2 - t)), _jit(trunk_col, g),
              angle=-math.pi / 2 + lean * 0.8, shape=br.FLAT, hard=0.8, seed=g.random(), depth=depth)
    pads = int(g.integers(3, 6))
    for i in range(pads):
        t = (i + 1) / pads
        side = -1 if i % 2 else 1
        px = x + lean * h * t ** 1.4 + side * h * g.uniform(0.05, 0.28) * (1.15 - t)
        py = y - h * (0.30 + 0.68 * t)
        rx = h * g.uniform(0.18, 0.34) * (1.2 - t * 0.6)
        ry = rx * g.uniform(0.28, 0.4)
        d.add([px], [py + ry * 0.25], rx, ry, _jit(sh, g), shape=br.BLOB, hard=0.85, seed=g.random(), depth=depth, extra=5)
        d.add([px + lx * rx * 0.15], [py - ry * 0.2], rx * 0.82, ry * 0.65, _jit(mid, g), shape=br.RAGGED,
              hard=0.8, seed=g.random(), depth=depth)
        m = int(max(2, rx / 3))
        d.add(px + g.uniform(-0.85, 0.85, m) * rx, py - g.uniform(0.1, 0.8, m) * ry, max(1.0, rx * 0.14),
              max(0.7, ry * 0.18), np.array([_jit(mix(lit, hi, g.random() ** 3), g) for _ in range(m)]),
              angle=g.normal(0, 0.4, m), shape=br.NEEDLE, hard=0.7, depth=depth, g=g)


def tree(d, kind, x, y, h, grade, g, lx=-1.0, haze=None, fog=0.0, light=1.0, depth=0.0):
    col = grade(palette(kind), haze=haze, fog=fog, light=light)
    # each tree is mixed a little differently on the palette
    col = np.clip(col * (1 + g.normal(0, 0.045)) + np.array([1, 0.2, -1]) * g.normal(0, 0.016 * (1 - fog)), 0, 1)
    if kind.startswith("cedar"):
        conifer(d, x, y, h, col, lx, g, depth)
    elif kind == "ginkgo":
        ginkgo(d, x, y, h, col, lx, g, depth)
    elif kind == "pine":
        pine(d, x, y, h, col, lx, g, depth)
    else:
        broadleaf(d, x, y, h, col, lx, g, depth,
                  speck=br.MAPLE if kind in ("crimson", "scarlet", "orange", "amber") else br.RAGGED)
