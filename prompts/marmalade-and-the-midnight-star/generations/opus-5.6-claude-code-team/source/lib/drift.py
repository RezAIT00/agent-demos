"""06. The snowdrift he lands in (SH110; it also stands in SH010 and SH060): how high the snow lies at every place. Pure numpy, runs with and without Blender.

    from lib import drift
    drift.height(dx, dy)            metres of snow above the ground, dx to the east and dy to the north of W.snowdrift(), before the landing. Numbers or arrays
    drift.height(dx, dy, hit=1.0)   the same after the landing (f2161): the lip is gone, the top is broken up, loose snow has fallen back over him, more lies thrown up beyond
    drift.at(x, y, hit=0.0)         the same for a place in the world
    drift.strike(scene, 2161)       Blender: the landing on ENV_terrain_drift (shape key "hit" in 2 frames under the burst, "slide" until 16 frames later)

The middle stays 0.85 m high, before and after. The snow runs out between 1.5 and 2.3 m from the middle; 0.0 there means the paving shows.
"""
import math
import sys
from pathlib import Path

import numpy as np

if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from core import world as W                                                        # noqa: E402

TOP, REACH = 0.85, 2.45
LAYER = 0.105                                                                      # thickness of one layer of old snow
LEE = math.radians(-38.0)                                                          # the wind blows from the north-west; its lip looks to the south-east (0 = east, 90 = north)
_G = np.random.default_rng(606).normal(size=(64, 64))
_r = np.random.default_rng(2161)
# lumps at the foot, where people walked past: dx, dy, height, radius, stretch, turn
_a = _r.uniform(0, 2 * math.pi, 34)
_d = _r.uniform(1.18, 2.12, 34)
LUMPS = np.stack([_d * np.cos(_a), _d * np.sin(_a), _r.uniform(0.018, 0.062, 34) * (1.35 - 0.4 * _d), _r.uniform(0.06, 0.15, 34), _r.uniform(0.6, 1.0, 34), _r.uniform(0, math.pi, 34)], 1)
# somebody cut the corner: a line of prints over the south-western foot (dx, dy, direction)
PRINTS = np.array([(-1.95 + 0.17 * i + _r.uniform(-.03, .03), -0.95 - 0.13 * i + (0.085 if i % 2 else -0.085), -0.65 + _r.uniform(-.25, .25)) for i in range(6)])
# three small slides after the landing: direction, start, length, width
SLIDES = ((math.radians(-104), 0.62, 1.00, 0.17), (math.radians(-28), 0.70, 0.85, 0.15), (math.radians(196), 0.72, 0.80, 0.14))


def _step(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def _noise(x, y, size, shift=0.0):
    """Smooth random field, about -1..1."""
    u, v = x / size + 31.3 + shift, y / size + 17.7 + shift * 1.7
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    f, g = u - i, v - j
    f, g = f * f * f * (f * (6 * f - 15) + 10), g * g * g * (g * (6 * g - 15) + 10)
    q = lambda a, b: _G[(i + a) % 64, (j + b) % 64]
    return ((q(0, 0) * (1 - f) + q(1, 0) * f) * (1 - g) + (q(0, 1) * (1 - f) + q(1, 1) * f) * g) * 0.85


def _bell(r, wide, p):
    """1 in the middle, a round top, a slope that gets flatter and flatter towards the foot."""
    return 1.0 / (1.0 + (r / wide) ** p)


def parts(dx, dy):
    """(height before the landing, how far the lip leans out, direction)."""
    x, y = np.asarray(dx, float), np.asarray(dy, float)
    r, a = np.hypot(x, y), np.arctan2(y, x)
    lee = np.cos(a - LEE)                                                          # 1 on the lee side, -1 where the wind comes from
    # 1. the hump: long and gentle to windward, short and steep under the lip
    wide = 0.80 - 0.10 * lee + 0.045 * np.sin(2 * a + 0.9) + 0.03 * np.sin(3 * a + 4.0)
    h = TOP * _bell(r, wide, 2.6 + 0.4 * lee)
    # 2. one soft shoulder to the west and a little north, where the wind has carried it on
    s = np.hypot((x + 0.98) * 0.86, (y - 0.42) * 1.10)
    k = 0.44 * _bell(s, 0.52, 3.2)
    h = np.maximum(h, k) + 0.050 * np.log1p(np.exp(-np.abs(h - k) / 0.050)) * _step(0.02, 0.25, np.minimum(h, k))      # rounded, where the two meet
    # 3. the lip of the wind: a crest that curls round the lee side, a hollow under it
    turn = np.exp(-(np.arctan2(np.sin(a - LEE), np.cos(a - LEE)) / 0.95) ** 2)
    line = 0.52 + 0.05 * np.sin(a * 3 + 1.0) + 0.02 * np.sin(a * 7 + 2.0)
    crest = turn * _step(line - 0.34, line - 0.02, r) * _step(line + 0.085, line - 0.005, r)
    h = h + 0.085 * crest - 0.120 * turn * np.exp(-((r - line - 0.17) / 0.11) ** 2)
    # 4. ripples of the wind across the windward side, lumps and prints at the foot, clods everywhere
    q = x * math.cos(LEE) + y * math.sin(LEE)
    body = _step(0.05, 0.30, h)
    h = h + 0.007 * body * np.sin(q * 30 + 2.2 * _noise(x, y, 0.5)) * _step(0.2, -0.5, lee) + 0.030 * body * _step(0.10, 0.45, r) * _noise(x, y, 0.46) + 0.010 * _noise(x, y, 0.15, 5.0) * _step(0.03, 0.12, h)
    # the wind has carved the crust: low sharp ridges that run with it, steep towards the wind, none on the top where he comes out
    w = -x * math.sin(LEE) + y * math.cos(LEE)
    s = w / 0.26 + 1.35 * _noise(x, y, 0.75, 11.0) + 0.35 * q
    f = s - np.floor(s)
    h = h + 0.022 * (np.where(f < 0.78, f / 0.78, (1 - f) / 0.22) - 0.5) * _step(-0.35, 0.35, _noise(x, y, 0.62, 12.0)) * _step(0.42, 0.75, r) * _step(0.07, 0.20, h)
    for lx, ly, lh, lr, ls, lt in LUMPS:
        u, v = (x - lx) * math.cos(lt) + (y - ly) * math.sin(lt), (-(x - lx) * math.sin(lt) + (y - ly) * math.cos(lt)) / ls
        h = h + lh * np.exp(-((u * u + v * v) / lr ** 2) ** 1.4)
    for px, py, pt in PRINTS:
        u, v = (x - px) * math.cos(pt) + (y - py) * math.sin(pt), -(x - px) * math.sin(pt) + (y - py) * math.cos(pt)
        d = np.hypot(u / 0.105, v / 0.070) * (1 + 0.22 * _noise(x, y, 0.07, 9.0))
        h = h - np.minimum(np.maximum(h, 0) * 0.7, 0.045) * _step(1.25, 0.45, d) + 0.010 * np.exp(-((d - 1.5) / 0.35) ** 2) * (u < 0.02) * (h > 0.02)
    # 5. the foot: a thin layer that breaks up into tongues and patches on the trodden paving
    edge = REACH - 0.42 + 0.28 * _noise(x, y, 0.75, 2.0) + 0.13 * _noise(x, y, 0.24, 3.0)
    h = h + 0.013 * _noise(x, y, 0.095, 3.5) * _step(edge - 0.9, edge - 0.1, r)
    h = h - 0.075 * _step(edge - 0.85, edge, r) - 0.10 * _step(edge - 0.05, edge + 0.35, r)
    return h, crest, a


def _slides(x, y, r):
    d = 0.0 * r
    for t, r0, ln, w in SLIDES:
        u, v = (x * math.cos(t) + y * math.sin(t) - r0) / ln, (-x * math.sin(t) + y * math.cos(t)) / w
        v = v + 0.35 * _noise(x, y, 0.22, 7.0)
        d = d - 0.050 * _step(0.0, 0.12, u) * _step(0.62, 0.42, u) * np.exp(-v ** 4) + 0.070 * np.exp(-((u - 0.84) / 0.20) ** 2 - (v / 1.55) ** 4)
    return d * (1 + 0.5 * _noise(x, y, 0.09, 8.0))


def height(dx, dy, hit=0.0, slide=None):
    """Snow above the ground. hit 0..1: before .. after the landing; slide 0..1 the small slides on its flanks (as hit when left out). 0 where the paving is bare."""
    x, y = np.asarray(dx, float), np.asarray(dy, float)
    h = _all(x, y, hit, hit if slide is None else slide)
    h = np.maximum(h, 0.0)
    return float(h) if h.ndim == 0 else h


def _all(x, y, hit, slide):
    """height() before it is cut off at the ground: below 0 where nothing lies."""
    h, crest, a = parts(x, y)
    if hit or slide:
        r = np.hypot(x, y)
        far = 0.5 - 0.5 * np.sin(a)                                                # 1 to the south: he came from the north and threw the snow ahead of him
        rough = 0.7 * _noise(x, y, 0.21, 6.0) + 0.3 * _noise(x, y, 0.085, 6.5)
        ring = r * (1 + 0.12 * np.sin(3 * a + 0.5) + 0.08 * np.sin(5 * a + 2) + 0.12 * _noise(x, y, 0.35, 4.0))
        c = -0.060 * np.exp(-((ring - 0.52) / 0.18) ** 2) * (0.6 + 0.4 * far) - 0.075 * crest
        c = c + (0.020 + 0.045 * far) * np.exp(-((ring - 0.88) / 0.22) ** 2) * (1 + 0.6 * rough)
        c = c + 0.034 * rough * _step(1.25, 0.55, r) * _step(0.05, 0.30, r)
        h = h + hit * c + slide * _slides(x, y, r)
        # the blow broke the crust on the side of the lens: it slipped in steps, and the layers of many snowfalls look out between flat treads
        s = h / LAYER + 0.9 * _noise(x, y, 0.95, 13.0) + 0.16 * _noise(x, y, 0.20, 14.0)
        f = s - np.floor(s)
        where = _step(0.55, 0.95, far + 0.55 * _noise(x, y, 0.70, 15.0)) * _step(0.40, 0.62, r) * _step(0.05, 0.13, h) * _step(1.95, 1.55, r)
        h = h + hit * where * LAYER * 0.62 * (_step(0.62, 0.97, f) - f)
    return h


def at(x, y, hit=0.0):
    c = W.snowdrift()
    return height(np.asarray(x, float) - c[0], np.asarray(y, float) - c[1], hit)


def strike(scene, frame=2161):
    """The landing, on the snow itself. The burst (07) hides the two frames in which the hollow appears."""
    o = next((o for o in scene.objects if o.name.startswith("ENV_terrain_drift") and o.type == "MESH" and o.data.shape_keys), None)
    if o is None:
        return None
    for name, a, b in (("hit", frame - 1, frame + 2), ("slide", frame, frame + 16)):
        k = o.data.shape_keys.key_blocks[name]
        n = b - a
        for i in range(n + 1):
            k.value = 1 - (1 - i / n) ** 2                                            # fast at first, then it comes to rest
            k.keyframe_insert("value", frame=a + i)
    return o


if __name__ == "__main__":
    g = np.linspace(-0.3, 0.3, 61)
    X, Y = np.meshgrid(g, g)
    m = np.hypot(X, Y) < 0.30
    for q in (0.0, 1.0):
        print("hit", q, "middle", round(height(0, 0, q), 3), "highest within 0.30 m", round(float(height(X, Y, q)[m].max()), 3),
              "places in the pile", {k: round(height(*v, q), 2) for k, v in dict(A=(-.54, .05), B=(.50, -.46), C=(-.62, -.62), hazel=(.66, .22), bramble=(0, 1.02)).items()})
