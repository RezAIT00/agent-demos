"""Parts that are built once and placed many times (inst05.py). make(part, quality) -> kit05.B. part = a name, or a tuple (name, sizes ...).

Two kinds of axes:
    on a wall (window, shutter, door, sign ...)     x to the right, y up, z out of the wall; origin in the middle of the pane, at the hinge, at the threshold
    on the ground (bench, stall, snowman ...)       as the film's props: Z up, front to -Y, origin on the ground
Colours "@" and "@2" come from the instance: tint, tint2. Panes and bulbs read glow (colour times level) and lit_at.
q: 0 proxy, 1 mid, 2 hero. In phase B the hero versions of these few shapes get all the detail: they are on screen hundreds of times but in memory once."""
import math

import numpy as np

import goods05
from kit05 import A, B, Wobble, rot, smooth

SNOW, TRIM, PAINT, STONE = ("snow", None), ("paint", "@2"), ("paint", "@"), ("stone", None)
PANE, WOOD, IRON, BRASS, GREEN = ("window", "@"), ("wood", None), ("iron", None), ("brass", None), ("green", None)
LEVEL = {"proxy": 0, "mid": 1, "hero": 2}
MAKERS = {}
TAU = 2 * math.pi


def part(fn):
    MAKERS[fn.__name__] = fn
    return fn


def make(p, quality="proxy"):
    name, args = (p[0], p[1:]) if isinstance(p, tuple) else (p, ())
    b = B()
    MAKERS[name](b, LEVEL[quality], *args)
    return b


def arched(w, h, arch, n=9):
    """Outline of an opening, middle at (0, 0)."""
    a = min(arch * w, h * 0.5)
    o = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2 - a)]
    if a:
        o += [(w / 2 * math.cos(t), h / 2 - a + a * math.sin(t)) for t in np.linspace(0, math.pi, n)[1:-1]]
    return o + [(-w / 2, h / 2 - a)], a


# ================================================================== on walls
@part
def window(b, q, w, h, arch, bx, by, sill):
    o, a = arched(w, h, arch)
    b.fan(o, 0.035, PANE, uv=A(o) / (w, h) + 0.5)
    b.border(o, 0.10, 0.13, TRIM, back=-0.05)
    for i in range(bx):
        k = -w / 2 + w * (i + 1) / (bx + 1)
        b.bar([(k, -h / 2, 0.05), (k, h / 2 - a * abs(k) / w * 1.4, 0.05)], (1, 0, 0), (0, 0, 1), 0.045, 0.05, TRIM, 0.008)
    for i in range(by):
        k = -h / 2 + (h - a) * (i + 1) / (by + 1) + 0.05
        b.bar([(-w / 2, k, 0.05), (w / 2, k, 0.05)], (0, 1, 0), (0, 0, 1), 0.04, 0.045, TRIM, 0.008)
    if sill:
        b.block((0, -h / 2 - 0.13, 0.10), (w + 0.36, 0.09, 0.28), TRIM, 0.02)
        drift(b, q, w + 0.34, 0.035, 0.20, 0.105, 0.125, -h / 2 - 0.085, int(w * 100) + bx)
        drift(b, q, w * (0.55 if a else 1.0) + 0.18, 0.02, 0.11, 0.06, 0.075, h / 2 + 0.105, int(h * 100) + by)


@part
def shutter(b, q, w, h):
    """Hinge at x = 0, the leaf goes to +x. Turn it by 180 degrees about z for the other side."""
    b.block((w / 2, 0, 0), (w, h, 0.05), PAINT, 0.015)
    for k in (-0.32, 0.32):
        b.block((w / 2, k * h, 0.035), (w * 0.9, 0.09, 0.03), PAINT, 0.01)


def paw(b, x, y, z, k):
    """A brass paw on a door: knob or knocker, k: its size."""
    b.ball((x, y - 0.25 * k, z + 0.012), (0.62 * k, 0.50 * k, 0.45 * k), BRASS, 12, 8)
    for i, (u, v) in enumerate(((-0.66, 0.26), (-0.24, 0.62), (0.24, 0.62), (0.66, 0.26))):
        b.ball((x + u * k, y + v * k, z + 0.012), (0.23 * k, 0.27 * k, 0.32 * k), BRASS, 8, 6)


@part
def door(b, q, w, h, wreath):
    """Origin on the threshold. The leaf stands 9 cm in front of the wall, because walls bulge; the frame reaches back into it."""
    with b.at((0, 0, 0.09)):
        door_(b, q, w, h, wreath)


def door_(b, q, w, h, wreath):
    a = w / 2 * 0.95
    o = [(-w / 2, 0), (w / 2, 0), (w / 2, h - a)] + [(w / 2 * math.cos(t), h - a + a * math.sin(t)) for t in np.linspace(0, math.pi, 11)[1:-1]] + [(-w / 2, h - a)]
    with b.at((0, 0, -0.10)):
        b.prism(o, 0.15, PAINT)
    b.border(o, 0.17, 0.14, TRIM, back=-0.24)
    for k in (-0.17, 0.17):
        b.bar([(k * w, 0.05, 0.055), (k * w, h * 0.92, 0.055)], (1, 0, 0), (0, 0, 1), 0.02, 0.02, TRIM, 0.004)
    c = [(0.17 * math.cos(t), h * 0.80 + 0.17 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 12, endpoint=False)]
    b.fan(c, 0.062, PANE, uv=(A(c) - (0, h * 0.80)) / 0.34 + 0.5)
    b.border(c, 0.04, 0.085, TRIM)
    paw(b, w * 0.32, h * 0.46, 0.065, 0.052)
    if not wreath:
        b.tube([(0.055 * math.cos(t), h * 0.60 + 0.055 * math.sin(t), 0.085 + 0.012 * (1 - math.sin(t))) for t in np.linspace(math.pi, TAU, 9)], 0.010, BRASS, 7)
        paw(b, 0, h * 0.60 - 0.055, 0.085, 0.042)
    if wreath:
        with b.frame((0, h * 0.53, 0.095), (1, 0, 0), (0, 0, -1), (0, 1, 0)):
            goods05.wreath(b, max(1, q), 0.225)


@part
def bay(b, q, w, h, d, paper=("#EFC492", "#EFC492")):
    """Shop window: a lit box in front of the wall. Origin: middle of its foot on the wall, z out, d deep. Displays stand on the shelf at y = 0.655, z 0.25 to d - 0.12.
    One small strong lamp hangs in it, so that the bars of the window throw their pattern on the snow of the street."""
    y0, y1, yt = 0.62, 0.62 + h, 0.62 + h - 0.40
    cream = ("plaster", paper[1])
    b.block((0, y0 / 2 - 0.02, d / 2 - 0.02), (w - 0.04, y0 + 0.02, d - 0.04), PAINT, 0.02)                                 # the foot with raised panels
    b.block((0, 0.07, d / 2 + 0.005), (w + 0.02, 0.17, d + 0.01), PAINT, 0.02)
    n = max(2, round(w / 0.95))
    for i in range(n):
        x, pw = -w / 2 + w * (i + 0.5) / n, w / n - 0.14
        b.border([(x - pw / 2 + 0.05, 0.22), (x + pw / 2 - 0.05, 0.22), (x + pw / 2 - 0.05, 0.50), (x - pw / 2 + 0.05, 0.50)], 0.05, d + 0.015, PAINT, back=d - 0.06)
        b.block((x, 0.36, d - 0.03), (pw - 0.20, 0.20, 0.05), PAINT, 0.018)
        if q:
            import goods05
            for j, u in enumerate((-0.5, 0.0, 0.5)):                                                                            # painted: a heart between two stars, or tulips
                with b.at((x + u * (pw - 0.34), 0.36, d - 0.0055)):
                    goods05.ornament(b, ("star", "heart", "star")[j] if i % 2 == 0 else ("tulip", "star", "tulip")[j], 0.062 if j == 1 else 0.048, TRIM, 0.005)
    b.fan([(-w / 2 + 0.05, y0), (w / 2 - 0.05, y0), (w / 2 - 0.05, y1), (-w / 2 + 0.05, y1)], 0.20, cream)                    # the back of the display, 20 cm off the wall, which leans
    for i in range(max(5, round(w / 0.17)) if paper[0] != paper[1] else 0):                                                  # striped paper
        m = max(5, round(w / 0.17))
        x = -w / 2 + 0.05 + (w - 0.10) * (i + 0.5) / m
        b.block((x, (y0 + y1) / 2, 0.20), ((w - 0.10) / m * 0.58, y1 - y0 - 0.02, 0.006), ("plaster", paper[0]), 0.001)
    b.block((0, y1 - 0.02, d / 2 + 0.05), (w - 0.06, 0.03, d - 0.20), cream, 0.005)
    b.block((0, y1 - 0.05, d - 0.17), (w - 0.30, 0.05, 0.07), ("shoplight", "@"), 0.01)                                        # a strip behind the lintel lights the goods from the front
    k = max(9, round(w / 0.26))                                                                                                 # a scalloped pelmet hides that strip
    x = np.linspace(-w / 2 + 0.11, w / 2 - 0.11, 6 * k + 1)
    low = y1 - 0.10 - 0.055 * np.sqrt(np.clip(1 - (2 * ((x - x[0]) / (x[-1] - x[0]) * k % 1) - 1) ** 2, 0, 1))
    P = np.stack([np.stack([x, 0 * x + y1, 0 * x + d - 0.115 + 0.006 * np.sin(x * 40)], 1), np.stack([x, low, 0 * x + d - 0.110 + 0.010 * np.sin(x * 40)], 1)])
    for o in (0, -0.004):
        b.sheet(P + (0, 0, o), ("cloth", "@"), up=(0, 0, 1 if o == 0 else -1))
    m = 1 if w < 3.3 else 2
    for i in range(m):                                                                                                         # lamp at the back: arm, enamel shade turned to the street, bulb
        x, z = w * ((i + 0.5) / m - 0.5), 0.40
        with b.frame((x, y1 - 0.27, z), (1, 0, 0), (0, 0, -1), (0, 1, 0)):
            b.tube([(0, 0.18, 0.12), (0, 0.10, 0.14), (0, 0.045, 0.06)], 0.009, IRON, 5)
            with b.at((0, 0, 0), rot(x=-42)):
                b.lathe([(0.135, -0.035), (0.130, -0.02), (0.075, 0.045), (0.028, 0.075), (0.020, 0.10)], PAINT, seg=16, caps=False)
                b.lathe([(0.128, -0.033), (0.123, -0.022), (0.070, 0.040), (0.02, 0.060)], ("glaze", "#F6E8C8"), seg=16, caps=False)
                b.ball((0, 0, 0.0), 0.034 if m == 1 else 0.026, ("shopbulb", "@"), 10, 7)
    b.block((0, y1 + 0.07, d / 2 + 0.03), (w + 0.12, 0.16, d + 0.10), PAINT, 0.03)
    b.block((0, y1 + 0.165, d / 2 + 0.05), (w + 0.20, 0.05, d + 0.16), TRIM, 0.018)
    b.block((0, y0 + 0.01, d / 2 + 0.03), (w + 0.10, 0.07, d + 0.10), TRIM, 0.02)
    for x in (-w / 2 + 0.05, w / 2 - 0.05):
        b.bar([(x, y0, d - 0.05), (x, y1, d - 0.05)], (1, 0, 0), (0, 0, 1), 0.11, 0.11, TRIM, 0.018)
        for z in (0.16, 0.42):
            b.bar([(x, y0, z), (x, y1, z)], (0, 0, 1), (1, 0, 0), 0.05, 0.06, TRIM, 0.01)
        b.bar([(x, yt, 0.10), (x, yt, d - 0.05)], (0, 1, 0), (1, 0, 0), 0.05, 0.06, TRIM, 0.01)
    n = max(3, round(w / 0.80) // 2 * 2 + 1)                                                                                     # an odd number: no bar in front of the middle
    for i in range(1, n):
        x = -w / 2 + w * i / n
        b.bar([(x, y0, d - 0.04), (x, y1, d - 0.04)], (1, 0, 0), (0, 0, 1), 0.050, 0.07, TRIM, 0.012)
    for i in range(n):                                                                                                          # small panes above the transom
        x = -w / 2 + w * (i + 0.5) / n
        b.bar([(x, yt, d - 0.045), (x, y1, d - 0.045)], (1, 0, 0), (0, 0, 1), 0.028, 0.045, TRIM, 0.008)
    b.bar([(-w / 2 + 0.05, yt, d - 0.04), (w / 2 - 0.05, yt, d - 0.04)], (0, 1, 0), (0, 0, 1), 0.055, 0.075, TRIM, 0.012)
    if q:
        for lo, hi, cells in ((y0 + 0.03, yt, n), (yt, y1, 2 * n)):                                                              # one sheet for every pane, uv: its number + 0..1, 0..1
            for i in range(cells):
                xa, xb = (max(-w / 2 + 0.06, min(w / 2 - 0.06, -w / 2 + w * j / cells)) for j in (i, i + 1))
                e = i if cells == n else 50 + i
                b.put([(xa, lo, d - 0.052), (xb, lo, d - 0.052), (xb, hi, d - 0.052), (xa, hi, d - 0.052)], np.array([[0, 1, 2, 3]]), ("shopglass", "@"), up=(0, 0, 1), uv=[(e, 0), (e + 0.9999, 0), (e + 0.9999, 1), (e, 1)])
    drift(b, q, w - 0.02, 0.045, 0.13, 0.075, d + 0.045, y0 + 0.045, 3)


def drift(b, q, w, over, deep, high, z, y, seed):
    """A pillow of snow along a ledge: uneven, thicker towards one end, hanging a little over the front. Middle at height y, depth z."""
    wb = Wobble(seed)
    n, m = (9, 17, 31)[q], (7, 9, 11)[q]
    t = np.linspace(-1, 1, n)
    k = (0.75 + 0.45 * wb(t * w * 1.3, 0 * t, 0 * t)) * np.clip((1 - np.abs(t) ** 6), 0.02, 1) ** 0.5
    a = np.linspace(-0.25 * math.pi, 1.0 * math.pi, m)
    rows = [np.stack([t * w / 2, y - 0.02 + high * k * (np.sin(c) * 1.05 + 0.02), z - np.cos(c) * -(deep / 2 + over * k * (np.cos(c) > 0))], 1) for c in a]
    b.loft(np.stack(rows, 1), SNOW, caps=True, smooth_=True)


@part
def awning(b, q, w):
    """Striped cloth roof over a shop window. Origin on the front of the lintel, middle of the upper edge; reaches 0.95 m out and 0.42 m down."""
    n = max(5, round(w / 0.42)) | 1
    x = np.linspace(-w / 2, w / 2, n + 1)
    for i in range(n):
        t = np.linspace(0, 1, 4)
        P = [[(xx, -0.42 * k ** 0.9 - 0.02 * math.sin(math.pi * k), 0.95 * k) for k in t] + [(xx, -0.42 - 0.13, 0.965)] for xx in (x[i], (x[i] + x[i + 1]) / 2, x[i + 1])]
        P[1][-1] = (P[1][-1][0], P[1][-1][1] - 0.05, P[1][-1][2])
        m = ("cloth", "@") if i % 2 == 0 else ("cloth", "@2")
        b.sheet(P, m, up=(0, 1, 0.4), smooth_=False)
        b.sheet(A(P) - (0, 0.012, 0.004), m, up=(0, -1, -0.4), smooth_=False)
    import snow05

    def cloth(u, v):                                                                       # v: -0.475 the front edge, 0.475 the wall
        k = 0.5 - v / 0.95
        return np.stack([u, -0.42 * np.where(k > 0, np.abs(k) ** 0.9, k) + 0.006, 0.95 * k], -1)
    snow05.cushion(b, q, cloth, (0, 1, 0), w / 2, 0.475, 0.150, over=(0.075, 0.055, -0.01), droop=0.050, seed=int(w * 10), dents=1 + (w > 2.2), icicles=max(4, round(w * 2.6)), icicle=icicle)


@part
def bracket(b, q):
    """Iron arm for a hanging sign, from the wall 0.62 m out. The sign hangs under its end."""
    b.tube([(0, 0, 0), (0, 0.02, 0.34), (0, 0.0, 0.66)], 0.018, IRON, 6)
    b.tube([(0, -0.34, 0), (0, -0.30, 0.14), (0, -0.14, 0.30), (0, -0.02, 0.44)], 0.012, IRON, 6)
    b.ball((0, 0.0, 0.68), 0.035, BRASS, 8, 6)


# ---- signs shaped like what the shop sells, in a square of about 1 x 1, y up: (kind, numbers .., colour). e: ellipse (x, y, half width, half height), p: polygon, s: stroke (points, half its
# width), h: heart (x, y, size), wreath. Every layer lies round the middle of the board, each a little thicker than the one before, so a sign is the same from both sides.
RED_, CREAM_, GOLD_, TEAL_, PINK_, BLUE_, VIOLET_, LEAF_, NIGHT_, ORANGE_ = "#E8263E", "#FFF3DE", "#FFC03A", "#12A8B0", "#FF5F9E", "#2F78E4", "#6A3CE0", "#17A066", "#262050", "#FF8630"
SHINE = "@"                                                             # cream, lit from inside


def _star(k, n=5, inner=0.46, y=0.0):
    return [(k * r * math.sin(math.pi * i / n), y + k * r * math.cos(math.pi * i / n)) for i, r in enumerate([1, inner] * n)]


def _dots(n, rad, k, c, x=0.0, y=0.0):
    return [("e", x + rad * math.sin(TAU * i / n), y + rad * math.cos(TAU * i / n), k, k, c) for i in range(n)]


EMBLEM = {
    "teapot": [("s", [(-0.28, 0.16), (-0.48, 0.13), (-0.50, -0.12), (-0.28, -0.20)], 0.050, TEAL_), ("p", [(0.22, -0.16), (0.50, 0.20), (0.40, 0.25), (0.20, 0.08)], TEAL_), ("e", 0, -0.05, 0.36, 0.30, TEAL_),
               ("e", 0, 0.22, 0.22, 0.07, CREAM_), ("e", 0, 0.32, 0.065, 0.065, RED_), ("h", 0, -0.06, 0.19, CREAM_), ("h", 0, -0.055, 0.12, RED_)],
    "boot": [("p", [(-0.24, 0.40), (0.14, 0.40), (0.15, -0.06), (0.34, -0.12), (0.46, -0.22), (0.46, -0.38), (-0.26, -0.38)], RED_), ("s", [(-0.27, -0.42), (0.47, -0.42)], 0.050, NIGHT_), ("s", [(-0.24, 0.40), (0.14, 0.40)], 0.105, CREAM_),
             ("s", [(-0.25, 0.02), (0.15, 0.02)], 0.045, NIGHT_), ("e", 0.0, 0.02, 0.075, 0.075, GOLD_)],
    "letter": [("p", [(-0.48, -0.33), (0.48, -0.33), (0.48, 0.33), (-0.48, 0.33)], RED_), ("p", [(-0.43, -0.28), (0.43, -0.28), (0.43, 0.28), (-0.43, 0.28)], CREAM_), ("s", [(-0.42, 0.26), (0, -0.06), (0.42, 0.26)], 0.024, BLUE_), ("h", 0, -0.04, 0.15, RED_)],
    "cheese": [("p", [(-0.48, -0.28), (0.48, -0.28), (0.48, 0.06), (-0.26, 0.34), (-0.48, 0.16)], GOLD_), ("s", [(-0.48, -0.29), (0.48, -0.29)], 0.045, RED_), ("s", [(-0.46, 0.05), (0.47, 0.05)], 0.016, ORANGE_), ("e", -0.22, -0.10, 0.10, 0.09, ORANGE_), ("e", 0.20, -0.08, 0.085, 0.075, ORANGE_),
               ("e", 0.02, -0.19, 0.045, 0.040, ORANGE_), ("e", -0.18, 0.16, 0.060, 0.050, ORANGE_)],
    "book": [("p", [(-0.50, -0.34), (0, -0.40), (0.50, -0.34), (0.50, 0.30), (0, 0.24), (-0.50, 0.30)], BLUE_), ("p", [(-0.44, -0.27), (-0.02, -0.33), (-0.02, 0.29), (-0.44, 0.35)], CREAM_), ("p", [(0.02, -0.33), (0.44, -0.27), (0.44, 0.35), (0.02, 0.29)], CREAM_)]
            + [("s", [(e * 0.09, y), (e * 0.36, y + 0.035)], 0.016, NIGHT_) for e in (-1, 1) for y in (0.14, 0.02, -0.10, -0.22)][:7] + [("s", [(0.25, 0.32), (0.25, 0.06)], 0.040, RED_)],
    "yarn": [("s", [(-0.44, 0.44), (0.30, -0.34)], 0.026, CREAM_), ("s", [(0.44, 0.44), (-0.30, -0.34)], 0.026, CREAM_), ("e", -0.44, 0.44, 0.06, 0.06, GOLD_), ("e", 0.44, 0.44, 0.06, 0.06, GOLD_), ("s", [(0.10, -0.40), (0.34, -0.42), (0.50, -0.36)], 0.026, PINK_), ("e", 0, -0.06, 0.37, 0.37, PINK_),
             ("s", [(-0.31, 0.08), (-0.05, 0.04), (0.20, -0.14), (0.27, -0.27)], 0.026, "#FFC4DC"), ("s", [(-0.20, 0.22), (0.10, 0.14), (0.33, -0.08)], 0.026, "#FFC4DC"), ("s", [(-0.35, -0.10), (-0.14, -0.14), (0.08, -0.36)], 0.026, "#FFC4DC")],
    "clock": [("e", 0, 0, 0.47, 0.47, GOLD_), ("e", 0, 0, 0.385, 0.385, SHINE)] + [("s", [(r0 * math.sin(TAU * i / 12), r0 * math.cos(TAU * i / 12)), (0.345 * math.sin(TAU * i / 12), 0.345 * math.cos(TAU * i / 12))], w, NIGHT_)
              for i in range(12) for r0, w in [(0.245, 0.028) if i % 3 == 0 else (0.300, 0.014)]] + [("s", [(-0.02, -0.04), (0.165, 0.105)], 0.030, NIGHT_), ("s", [(0, -0.07), (0, 0.265)], 0.022, NIGHT_), ("e", 0, 0, 0.055, 0.055, RED_)],
    "horse": [("s", [(-0.46, -0.27), (-0.24, -0.39), (0, -0.43), (0.24, -0.39), (0.46, -0.27)], 0.045, BLUE_), ("s", [(-0.26, 0.0), (-0.28, -0.36)], 0.050, CREAM_), ("s", [(0.14, 0.0), (0.22, -0.36)], 0.050, CREAM_), ("s", [(-0.28, 0.08), (-0.44, 0.0), (-0.46, -0.16)], 0.050, ORANGE_),
              ("e", -0.04, 0.0, 0.30, 0.17, CREAM_), ("p", [(0.02, 0.05), (0.10, 0.38), (0.22, 0.50), (0.30, 0.40), (0.48, 0.26), (0.42, 0.15), (0.28, 0.20), (0.24, -0.04)], CREAM_), ("s", [(0.02, 0.10), (0.07, 0.32), (0.17, 0.44)], 0.055, ORANGE_),
              ("p", [(-0.20, 0.19), (0.02, 0.19), (0.04, -0.08), (-0.22, -0.08)], RED_), ("e", 0.27, 0.31, 0.030, 0.034, NIGHT_)],
    "candy": [("p", [(0.18, 0), (0.50, 0.24), (0.42, 0), (0.50, -0.24)], TEAL_), ("p", [(-0.18, 0), (-0.50, -0.24), (-0.42, 0), (-0.50, 0.24)], TEAL_), ("e", 0, 0, 0.29, 0.29, PINK_)]
             + [("p", [(0.27 * f * math.sin(a + tw), 0.27 * f * math.cos(a + tw)) for f, tw in ((0.10, 0.0), (0.55, 0.16), (1.0, 0.45), (1.0, 0.95), (0.55, 0.62))], CREAM_) for a in np.arange(5) * TAU / 5],
    "bell": [("e", 0, -0.33, 0.10, 0.10, RED_), ("p", [(-0.40, -0.28), (0.40, -0.28), (0.28, -0.10), (0.23, 0.14), (0.12, 0.29), (-0.12, 0.29), (-0.23, 0.14), (-0.28, -0.10)], GOLD_), ("s", [(-0.38, -0.25), (0.38, -0.25)], 0.040, ORANGE_), ("p", [(-0.10, 0.10), (-0.05, 0.20), (-0.10, -0.12), (-0.17, -0.12)], CREAM_),
             ("p", [(0, 0.34), (0.28, 0.50), (0.28, 0.20)], RED_), ("p", [(0, 0.34), (-0.28, 0.20), (-0.28, 0.50)], RED_), ("e", 0, 0.35, 0.07, 0.07, RED_)],
    "candle": [("e", 0, -0.36, 0.40, 0.075, GOLD_), ("s", [(0.32, -0.30), (0.46, -0.24), (0.42, -0.10), (0.30, -0.14)], 0.030, GOLD_), ("p", [(-0.17, -0.34), (0.17, -0.34), (0.17, 0.08), (0.06, 0.12), (-0.17, 0.10)], RED_), ("s", [(-0.15, -0.20), (0.15, -0.08)], 0.034, CREAM_), ("s", [(-0.15, -0.06), (0.15, 0.06)], 0.034, CREAM_),
               ("p", [(0, 0.10), (0.11, 0.18), (0.13, 0.28), (0.07, 0.38), (0, 0.52), (-0.07, 0.38), (-0.13, 0.28), (-0.11, 0.18)], ORANGE_), ("p", [(0, 0.14), (0.06, 0.20), (0.06, 0.27), (0, 0.39), (-0.06, 0.27), (-0.06, 0.20)], SHINE)],
    "fish": [("p", [(-0.20, 0), (-0.50, 0.26), (-0.42, 0), (-0.50, -0.26)], ORANGE_), ("p", [(-0.10, 0.18), (0.06, 0.36), (0.22, 0.18)], ORANGE_), ("e", 0.08, 0, 0.40, 0.24, BLUE_), ("e", 0.10, -0.07, 0.31, 0.13, "#9ED4FF"), ("s", [(0.10, 0.19), (0.05, 0.0), (0.10, -0.19)], 0.022, CREAM_),
             ("s", [(-0.07, 0.17), (-0.12, 0.0), (-0.07, -0.17)], 0.022, CREAM_), ("e", 0.30, 0.06, 0.070, 0.070, CREAM_), ("e", 0.315, 0.06, 0.036, 0.040, NIGHT_)],
    "hat": [("p", [(-0.27, -0.26), (0.27, -0.26), (0.33, 0.40), (-0.33, 0.40)], VIOLET_), ("e", 0, 0.40, 0.33, 0.055, "#9A78FF"), ("e", 0, -0.27, 0.50, 0.095, VIOLET_), ("s", [(-0.285, -0.12), (0.285, -0.12)], 0.075, RED_), ("p", [(-0.09, -0.21), (0.09, -0.21), (0.09, -0.03), (-0.09, -0.03)], GOLD_), ("p", [(-0.045, -0.165), (0.045, -0.165), (0.045, -0.075), (-0.045, -0.075)], RED_)],
    "note": [("e", 0, 0, 0.48, 0.48, VIOLET_), ("e", 0, 0, 0.42, 0.42, CREAM_), ("e", -0.15, -0.19, 0.105, 0.080, VIOLET_), ("e", 0.17, -0.14, 0.105, 0.080, VIOLET_), ("s", [(-0.07, -0.18), (-0.07, 0.24)], 0.026, VIOLET_), ("s", [(0.25, -0.13), (0.25, 0.29)], 0.026, VIOLET_), ("s", [(-0.09, 0.21), (0.27, 0.27)], 0.055, VIOLET_)],
    "pie": [("s", [(-0.16, 0.30), (-0.11, 0.38), (-0.17, 0.47)], 0.024, CREAM_), ("s", [(0.14, 0.30), (0.19, 0.38), (0.13, 0.47)], 0.024, CREAM_), ("e", 0, 0.0, 0.43, 0.25, GOLD_), ("p", [(-0.42, -0.02), (0.42, -0.02), (0.31, -0.32), (-0.31, -0.32)], TEAL_), ("s", [(-0.26, 0.17), (-0.06, 0.03)], 0.026, RED_), ("s", [(0.26, 0.17), (0.06, 0.03)], 0.026, RED_),
            ("s", [(-0.20, -0.06), (-0.16, -0.30)], 0.020, CREAM_), ("s", [(0.0, -0.06), (0.0, -0.30)], 0.020, CREAM_), ("s", [(0.20, -0.06), (0.16, -0.30)], 0.020, CREAM_)] + [("e", x, -0.02, 0.066, 0.055, ORANGE_) for x in np.linspace(-0.40, 0.40, 8)] + [("e", 0, 0.24, 0.085, 0.085, RED_)],
    "star": [("p", _star(0.52), RED_), ("p", _star(0.44, inner=0.45), GOLD_), ("p", _star(0.30), SHINE)],
    "skate": [("s", [(-0.36, -0.40), (0.36, -0.40), (0.47, -0.34), (0.50, -0.24)], 0.038, "#A8CCFF"), ("s", [(-0.18, -0.22), (-0.18, -0.38)], 0.034, "#A8CCFF"), ("s", [(0.26, -0.22), (0.26, -0.38)], 0.034, "#A8CCFF"), ("p", [(-0.26, 0.36), (0.08, 0.36), (0.10, 0.0), (0.32, -0.06), (0.42, -0.14), (0.42, -0.25), (-0.28, -0.25)], RED_),
              ("s", [(-0.26, 0.38), (0.08, 0.38)], 0.090, CREAM_), ("s", [(-0.04, 0.20), (0.11, 0.22)], 0.020, CREAM_), ("s", [(-0.04, 0.10), (0.11, 0.12)], 0.020, CREAM_), ("s", [(-0.03, 0.0), (0.12, 0.02)], 0.020, CREAM_)],
    "wreath": [("wreath",)],
    "mug": [("s", [(0.18, 0.12), (0.42, 0.10), (0.44, -0.18), (0.18, -0.22)], 0.055, RED_), ("p", [(-0.30, -0.38), (0.20, -0.38), (0.25, 0.20), (-0.35, 0.20)], RED_), ("e", -0.20, 0.25, 0.16, 0.12, CREAM_), ("e", 0.10, 0.25, 0.16, 0.12, CREAM_), ("e", -0.05, 0.31, 0.17, 0.13, CREAM_), ("s", [(-0.32, 0.16), (0.22, 0.16)], 0.045, CREAM_), ("h", -0.05, -0.12, 0.17, CREAM_),
            ("s", [(0.10, 0.28), (0.20, 0.50)], 0.034, PINK_)],
}


def _side(p):
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    return np.c_[t[:, 1], -t[:, 0], np.zeros(len(p))]


@part
def sign(b, q, emblem):
    """Hangs from (0, 0, 0) down, seen from both sides along x: the picture lies in the y-z plane, 0.80 m across."""
    size, shapes = 0.80, EMBLEM[emblem]
    high = max(0.47 if s[0] == "wreath" else s[2] + s[4] if s[0] == "e" else s[2] + 0.8 * s[3] if s[0] == "h" else max(y for _, y in s[1]) + (s[2] if s[0] == "s" else 0) for s in shapes)
    drop = 0.155 + size * high                                               # its highest point touches the hanger, whatever the shape
    for z in (-0.16, 0.16):
        b.tube([(0, 0, z), (0, -0.16, z)], 0.007, IRON, 5)
    b.bar([(0, -0.15, -0.20), (0, -0.15, 0.20)], (0, 1, 0), (1, 0, 0), 0.035, 0.035, IRON, 0.005)
    with b.frame((0, -drop, 0), (0, 0, size), (0, size, 0), (1, 0, 0)):      # x of the picture = z, so that it reads from the street
        for i, s in enumerate(shapes):
            k, dp = s[0], 0.044 + 0.0075 * min(i, 14)                         # (in metres along the street, the picture is not scaled that way)
            if k == "wreath":
                t = np.linspace(0, TAU, 25)
                goods05.garland(b, max(q, 1), np.stack([0.31 * np.sin(t), 0.31 * np.cos(t), 0 * t], 1), 0.088, seed=8, dense=5.0, balls=False, c=("#1FA565", "#3CC47E", "#17884F"))
                for j in range(9):
                    a = TAU * (j + 0.5) / 9
                    for e in (-1, 1):
                        b.ball((0.33 * math.sin(a), 0.33 * math.cos(a), e * 0.095), (0.058, 0.058, 0.050), ("enamel", (RED_, GOLD_, CREAM_)[j % 3]), 10, 7)
                for e in (-1, 1):                                            # a red bow on both sides
                    for m in (-1, 1):
                        b.prism([(0, -0.31), (m * 0.25, -0.17), (m * 0.27, -0.42)][::m], e * 0.135, ("enamel", RED_), 0.0)
                        b.prism([(m * 0.02, -0.33), (m * 0.17, -0.56), (m * 0.06, -0.55)][::m], e * 0.120, ("enamel", RED_), 0.0)
                    b.ball((0, -0.31, e * 0.125), (0.066, 0.066, 0.05), ("enamel", RED_), 9, 7)
                continue
            mat = ("dial", "@") if s[-1] == SHINE else ("enamel", s[-1])
            with b.at((0, 0, -dp / 2)):
                if k == "e":
                    t = np.linspace(0, TAU, 32 if s[3] > 0.2 else 14, endpoint=False)
                    b.prism(np.c_[s[1] + s[3] * np.cos(t), s[2] + s[4] * np.sin(t)], dp, mat, 0.0)
                elif k == "p":
                    b.prism(s[1], dp, mat, 0.0)
                elif k == "h":
                    with b.at((s[1], s[2], 0)):
                        goods05.ornament(b, "heart", s[3], mat, dp)
                else:
                    p = A(s[1])
                    b.bar(np.c_[p, np.full(len(p), dp / 2)], _side(p), (0, 0, 1), 2 * s[2], dp, mat, 0.004)


@part
def icicle(b, q, v):
    """1 m long, hangs from (0, 0, 0): the instance scales it to 10 to 60 cm."""
    w = Wobble(60 + v)
    t = np.linspace(0, 1, 9 + 4 * q)
    r = 0.034 * (1 - t) ** 0.75 * (1 + 0.16 * w(t * 5, 0 * t, 0 * t)) + 0.0012
    r[0], r[1] = 0.062, 0.044
    b.tube(np.stack([0.012 * w(t * 2, 0 * t + 3, 0 * t), 0.012 * w(t * 2, 0 * t, 0 * t + 5), -t], 1), r, ("ice", None), 7 + 2 * q)


ONWALL = A([[1.0, 0, 0], [0, 0, 1.0], [0, -1.0, 0]])                     # what looks to -Y with Z up, hung on a wall


@part
def swag(b, q, w, v):
    """A length of fir garland between two hooks, w apart: red and gold balls, a few small lights. Origin in the middle between the hooks."""
    r = np.random.default_rng(40 + v)
    x = np.linspace(-w / 2, w / 2, 9)
    sag = 0.19 * w * (1, 1.12, 0.9)[v]
    with b.at(R=ONWALL):
        C = goods05.garland(b, q, [(u, -0.02 * math.sin(3 * u + v), -sag * (1 - (2 * u / w) ** 2)) for u in x], 0.085, seed=50 + v, dense=0.9)
        for i in range(6):
            c = C[int((i + 0.5 + r.uniform(-0.2, 0.2)) / 6 * (len(C) - 1))]
            b.ball(c + (0, -0.085, r.uniform(-0.055, 0.045)), 0.027, ("bulb", "@"), 8, 6)
        for i in range(5):                                                  # berries in threes
            c = C[int((i + 0.9) / 6 * (len(C) - 1))]
            for j in range(3):
                t = j * TAU / 3 + i
                b.ball(c + (0.026 * math.cos(t), -0.088, 0.026 * math.sin(t) - 0.02), 0.017, ("glaze", "#E0202E"), 6, 5)


@part
def bow(b, q):
    """A wide velvet bow, 0.42 m, with a brass bell. Origin at the knot."""
    c = ("cloth", "@")
    n = 7 + 2 * q
    for e in (-1, 1):
        P = [(0, 0, 0.02), (e * 0.09, 0.055, 0.055), (e * 0.19, 0.075, 0.05), (e * 0.215, 0.0, 0.035), (e * 0.17, -0.055, 0.03), (e * 0.08, -0.03, 0.045), (0, 0, 0.02)]
        b.tube(P, [0.014, 0.034, 0.045, 0.048, 0.043, 0.032, 0.014], c, n)
        b.bar([(e * 0.01, -0.01, 0.02), (e * 0.055, -0.16, 0.045), (e * 0.10, -0.33, 0.02)], (1, 0.25 * e, 0), (0, 0, 1), 0.085, 0.014, c, 0.004)
    b.ball((0, 0, 0.05), (0.04, 0.036, 0.034), c, 10, 8)
    with b.at((0, -0.075, 0.075), ONWALL):
        b.lathe([(0.046, -0.045), (0.036, -0.035), (0.031, 0.0), (0.020, 0.024), (0.004, 0.032)], ("brass", None), seg=12, caps=False)
        b.ball((0, 0, -0.042), 0.013, ("brass", None), 7, 5)


# ================================================================== light
@part
def bulb(b, q):
    """A big old-fashioned bulb on a string, hanging from (0, 0, 0), Z up."""
    b.lathe([(0.022, -0.075), (0.026, -0.03), (0.02, 0.012)], ("iron", None), seg=8)
    b.lathe([(0.001, -0.235), (0.030, -0.222), (0.056, -0.180), (0.060, -0.145), (0.042, -0.10), (0.022, -0.072)], ("bulb", "@"), seg=10, caps=False)


@part
def scale(b, q, v):
    """A round shingle, 0.40 wide and 0.47 long, lower end at the origin, y up the slope, z out of the roof. tip: 0 at the lower end, 1 at the upper."""
    y = A([0.0, 0.010, 0.040, 0.095, 0.180, 0.320, 0.470])
    w = 0.196 * np.sqrt(np.clip(1 - np.clip((0.18 - y) / 0.18, 0, 1) ** 2, 0.02, 1)) * (1, 0.985, 1.01)[v]
    x = np.stack([-w, -0.55 * w, 0 * w, 0.55 * w, w], 1)
    z = 0.040 - 0.012 * (x / w[:, None]) ** 2 - 0.010 * np.exp(-y / 0.010)[:, None] + 0.002 * np.sin(y * (11, 14, 9)[v] + v)[:, None]
    P = np.stack([x, np.repeat(y[:, None], 5, 1), z], 2)
    b.sheet(P, ("scale", "@"), smooth_=True, tip=np.repeat(y / 0.47, 5))
    E = np.concatenate([P[::-1, 0], P[1:, 4]])                                              # down on the left, round the end, up on the right
    n = len(E)
    b.sheet(np.stack([E, E * (1, 1, 0) - (0, 0, 0.004)]), ("scale", "@"), up=(0, -1, 0), smooth_=False, tip=np.tile(E[:, 1] / 0.47, 2))


@part
def ridgebulb(b, q):
    """A fat bulb that sits in the snow of a roof, socket down, 0.24 m high: big enough to be a dot of colour from the other side of the lake."""
    b.lathe([(0.050, -0.03), (0.056, 0.02), (0.044, 0.055)], ("brass", None), seg=8)
    b.lathe([(0.044, 0.050), (0.090, 0.095), (0.100, 0.140), (0.078, 0.190), (0.036, 0.228), (0.002, 0.240)], ("ridgebulb", "@"), seg=10, caps=False)


@part
def skybulb(b, q):
    """The same bulb for the canopy over the square: fades out when the lens is far away."""
    b.lathe([(0.022, -0.075), (0.026, -0.03), (0.02, 0.012)], ("iron", None), seg=8)
    b.lathe([(0.001, -0.235), (0.030, -0.222), (0.056, -0.180), (0.060, -0.145), (0.042, -0.10), (0.022, -0.072)], ("skybulb", "@"), seg=10, caps=False)


@part
def lantern(b, q):
    """Paper-star sized lantern for strings, gates and stalls, hanging from (0, 0, 0): 0.5 m high."""
    b.tube([(0, 0, 0.0), (0, 0, -0.10)], 0.008, IRON, 5)
    b.lathe([(0.17, -0.20), (0.15, -0.16), (0.05, -0.10), (0.01, -0.08)], IRON, seg=6, smooth_=False)
    b.lathe([(0.11, -0.46), (0.14, -0.20)], ("lantern", "@"), seg=6, smooth_=False)
    b.lathe([(0.13, -0.50), (0.13, -0.46)], IRON, seg=6, smooth_=False)
    for i in range(6):
        t = math.pi * i / 3
        b.bar([(0.115 * math.cos(t), 0.115 * math.sin(t), -0.47), (0.145 * math.cos(t), 0.145 * math.sin(t), -0.19)], (-math.sin(t), math.cos(t), 0), (math.cos(t), math.sin(t), 0), 0.018, 0.018, IRON, 0.003)
    b.lathe([(0.17, -0.185), (0.15, -0.115), (0.05, -0.065), (0.005, -0.055)], SNOW, seg=8)


# ================================================================== on the ground
@part
def bench(b, q):
    """1.6 m, seat 0.45 m high, looks to -Y."""
    for x in (-0.62, 0.62):
        b.block((x, 0.02, 0.20), (0.10, 0.40, 0.42), STONE, 0.02, taper=0.85)
        b.bar([(x, 0.20, 0.42), (x, 0.27, 0.70), (x, 0.31, 0.95)], (1, 0, 0), (0, 1, 0.2), 0.08, 0.06, WOOD, 0.012)
    for y in (-0.15, 0.0, 0.15):
        b.block((0, y, 0.425), (1.6, 0.135, 0.05), WOOD, 0.012)
    for z, y in ((0.66, 0.235), (0.86, 0.275)):
        b.block((0, y, z), (1.6, 0.045, 0.14), WOOD, 0.012)
    from yardparts05 import pillow
    pillow(b, q, 1.60, 0.14, 0.10, (0, 0.315, 0.925), 21)
    pillow(b, q, 0.62, 0.40, 0.09, (-0.47, 0.0, 0.448), 22)                                 # half of the seat has been wiped clean
    pillow(b, q, 1.9, 0.9, 0.09, (0, 0.05, -0.02), 23)


@part
def stall(b, q, name="toys"):
    """Market stall, 2.6 m wide, counter to -Y, somebody stands behind it at y = 0.75. tint: awning, tint2: its other stripe. Clear height under the awning 2.1 m."""
    b.block((0, -0.34, 0.47), (2.40, 0.54, 0.92), ("dark", None), 0.01)
    for i in range(11):                                                                    # upright boards, none quite as long as the next
        x = -1.14 + 0.228 * i
        b.bar([(x, -0.635, -0.08), (x + 0.004 * (i % 3 - 1), -0.635, 0.925)], (1, 0, 0), (0, 1, 0), 0.216, 0.035, (PAINT, ("paint", "@2"))[i % 2], 0.007)
    for s in (-1, 1):
        for j in range(3):
            b.bar([(s * 1.225, -0.53 + 0.19 * j, -0.08), (s * 1.225, -0.53 + 0.19 * j, 0.925)], (0, 1, 0), (1, 0, 0), 0.18, 0.035, (PAINT, ("paint", "@2"))[j % 2], 0.007)
    goods05.garland(b, q, [(-1.22, -0.70, 0.90), (-0.82, -0.72, 0.74), (-0.42, -0.70, 0.90), (0.0, -0.72, 0.72), (0.42, -0.70, 0.90), (0.82, -0.72, 0.74), (1.22, -0.70, 0.90)], 0.070, seed=9, dense=3.0)
    b.block((0, -0.35, 0.96), (2.66, 0.76, 0.06), ("paint", "@2"), 0.02)
    for x in (-1.24, 1.24):
        for y, h in ((-0.72, 2.15), (0.95, 2.62)):
            b.bar([(x, y, 0), (x * 1.01, y, h)], (1, 0, 0), (0, 1, 0), 0.09, 0.09, ("paint", "@2"), 0.015)
    n = 9
    x = np.linspace(-1.5, 1.5, n + 1)
    top = lambda u, v: (u, -1.02 + 2.25 * v, 2.12 + 0.68 * v ** 0.8 - 0.05 * math.sin(math.pi * v) * (1 - (u / 1.5) ** 2))
    for i in range(n):
        m = ("cloth", "@") if i % 2 == 0 else ("cloth", "@2")
        P = [[top(u, v) for v in np.linspace(0, 1, 6)] for u in (x[i], (x[i] + x[i + 1]) / 2, x[i + 1])]
        b.sheet(P, m, smooth_=False)
        b.sheet(A(P) - (0, 0, 0.015), m, up=(0, 0, -1), smooth_=False)
        f = [[top(u, 0), (u, -1.04, 1.98 - (0.05 if k == 1 else 0))] for k, u in enumerate((x[i], (x[i] + x[i + 1]) / 2, x[i + 1]))]
        b.sheet(f, m, up=(0, -1, 0), smooth_=False)
        b.sheet(A(f) + (0, 0.012, 0), m, up=(0, 1, 0), smooth_=False)
    import snow05

    def cloth(u, v):                                                                       # as top(), but it goes on past the edges
        k = 0.5 + v / 2.25
        rise = np.where(k > 0, 0.68 * np.abs(k) ** 0.8, 0.9 * k) - 0.05 * np.sin(math.pi * np.clip(k, 0, 1)) * np.clip(1 - (u / 1.5) ** 2, 0, 1)
        return np.stack([u, -1.02 + 2.25 * k, 2.12 + rise + 0.006], -1)
    snow05.cushion(b, q, cloth, (0, 0, 1), 1.5, 1.125, 0.215, over=(0.085, 0.075, 0.06), droop=0.040, seed={"toys": 3, "sweets": 5}.get(name, 8 + len(name)), dents=3, icicles=5, icicle=icicle)
    import streetparts05
    from yardparts05 import pillow
    streetparts05.goods(b, q, name)
    for x in (-0.62, 0.62):                                                                # two enamel lamps under the awning light the goods and the snow in front
        with b.at((x, -0.10, 2.10)):
            b.tube([(0, 0.35, 0.30), (0, 0.10, 0.26), (0, 0, 0.10)], 0.009, IRON, 5)
            with b.at(R=rot(x=-20)):
                b.lathe([(0.135, -0.035), (0.130, -0.02), (0.075, 0.045), (0.028, 0.075), (0.020, 0.10)], PAINT, seg=16, caps=False)
                b.lathe([(0.128, -0.033), (0.123, -0.022), (0.070, 0.040), (0.02, 0.060)], ("glaze", "#F6E8C8"), seg=16, caps=False)
                b.ball((0, 0, 0.0), 0.028, ("shopbulb", "@"), 10, 7)
    pillow(b, q, 3.3, 1.1, 0.13, (0, -0.55, -0.03), 24)
    for s in (-1, 1):
        for i in range(min(5, 3 + 2 * q)):                                                # a sixth would hang beyond the end of the cloth
            x = s * (0.35 + 0.23 * i)
            low = 1.98 - 0.05 * (1 - abs(2 * (((x + 1.5) * 3) % 1) - 1))                      # the cloth hangs in points: every icicle starts at its edge
            with b.at((x, -1.036, low + 0.014), scale=(0.7, 0.7, 0.07 + 0.05 * ((i * 7) % 4))):
                icicle(b, 0, i % 3)


@part
def chestnuts(b, q):
    """The chestnut seller of SH010: a brazier with a counter, 1.15 m wide, 0.42 deep, 0.9 high. The seller stands behind it at y = 0.75."""
    b.block((0, 0, 0.42), (1.10, 0.38, 0.84), ("paint", "#0E9490"), 0.03)
    for i in range(5):                                                                     # white stripes, a red counter
        b.block((-0.44 + 0.22 * i, 0, 0.42), (0.10, 0.392, 0.80), ("paint", "#E8F1FF"), 0.004)
    b.block((0, 0, 0.87), (1.18, 0.44, 0.06), ("paint", "#E01F4E"), 0.02)
    import streetparts05
    from yardparts05 import pillow
    streetparts05.brazier(b, q, 0.327, (-0.28, 0, 0.90))
    for i in range(6):
        with b.at((0.12 + 0.13 * (i % 3), -0.08 + 0.15 * (i // 3), 0.905)):
            b.lathe([(0.035, 0), (0.035, 0.012), (0.030, 0.03)], WOOD, seg=10)
            streetparts05.cone(b, q, ("#D9B77E", "#C8544A")[i % 2])
    with b.at((0.47, 0.05, 0.90)):
        streetparts05.sack(b, q, k=0.45)
    for i in range(5):
        b.bar([(-0.44 + 0.22 * i, -0.200, 0.06), (-0.44 + 0.22 * i, -0.200, 0.80)], (1, 0, 0), (0, 1, 0), 0.205, 0.020, WOOD, 0.006)
    pillow(b, q, 1.5, 0.7, 0.08, (0, -0.02, -0.02), 25)
    for x in (-0.56, 0.56):
        b.bar([(x, 0.17, 0), (x, 0.17, 1.62)], (1, 0, 0), (0, 1, 0), 0.05, 0.05, WOOD, 0.01)
    b.block((0, 0.17, 1.66), (1.24, 0.05, 0.22), ("paint", "#A6302E"), 0.015)
    import letters05
    with b.frame((0, 0.143, 1.655), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
        letters05.word(b, "HOT NUTS", 0.125, ("paint", "#EADFC6"), 0.012, width=0.98)
    pillow(b, q, 1.30, 0.13, 0.10, (0, 0.17, 1.765), 26)


@part
def snowman(b, q):
    """Half finished: 0.95 m, two balls, a hat pushed on crooked, no nose yet. The place of the nose: ATT_street_snowman_nose."""
    w = Wobble(3)
    lump = lambda a, z: 1 + 0.03 * w(np.cos(a) * 2, np.sin(a) * 2, np.full(np.shape(a), z * 5))
    ball = lambda r, z, k: [(max(0.002, r * math.sin(t)), z - k * r * math.cos(t)) for t in np.linspace(0, math.pi, 11)]
    b.lathe(ball(0.34, 0.27, 0.95), SNOW, seg=22, wob=lump, caps=False)
    b.lathe(ball(0.225, 0.68, 0.95), SNOW, (0, 0.01, 0), 20, lump, caps=False)
    for x in (-0.075, 0.075):
        b.ball((x, -0.20, 0.735), 0.022, ("dark", None), 8, 6)
    with b.at((0.02, 0.02, 0.86), rot(x=-6, y=10)):
        b.lathe([(0.17, 0.0), (0.175, 0.015), (0.12, 0.02), (0.115, 0.10), (0.09, 0.115)], ("dark", "#2A2622"), seg=16)
    b.tube([(0.31, -0.02, 0.44), (0.46, -0.05, 0.56), (0.60, -0.04, 0.60)], [0.014, 0.011, 0.007], ("timber", None), 6)
    b.lathe([(0.60, -0.02), (0.44, 0.05), (0.20, 0.10), (0.02, 0.11)], SNOW, seg=22, wob=lump, caps=False)


@part
def barrel(b, q):
    b.lathe([(0.20, 0.0), (0.245, 0.18), (0.255, 0.34), (0.245, 0.50), (0.20, 0.68)], WOOD, seg=16)
    for z, r in ((0.12, 0.240), (0.56, 0.240)):
        b.lathe([(r - 0.01, z - 0.02), (r + 0.004, z - 0.018), (r + 0.004, z + 0.018), (r - 0.01, z + 0.02)], IRON, seg=16, caps=False)
    b.lathe([(0.20, 0.68), (0.19, 0.74), (0.11, 0.79), (0.005, 0.80)], SNOW, seg=16)


@part
def wall_piece(b, q, length):
    """Low wall round the square, straight, along x, 0.5 m high: field stones, thick snow on top."""
    from yardparts05 import pillow
    r, z = np.random.default_rng(14), -0.14
    for k, (h, n) in enumerate(((0.24, 6), (0.20, 7), (0.17, 5))):
        x, ws = -length / 2, r.uniform(0.7, 1.35, n)
        for w_ in ws / ws.sum() * length:
            b.block((x + w_ / 2, r.uniform(-0.02, 0.02), z + h / 2), (w_ - 0.012, 0.42 - 0.03 * k, h - 0.008), STONE, 0.05, R=rot(r.uniform(-3, 3), r.uniform(-2, 2), r.uniform(-4, 4)))
            x += w_
        z += h
    pillow(b, q, length + 0.10, 0.52, 0.22, (0, 0, z - 0.03), 15)
    pillow(b, q, length + 0.05, 1.15, 0.15, (0, 0, -0.03), 16)
