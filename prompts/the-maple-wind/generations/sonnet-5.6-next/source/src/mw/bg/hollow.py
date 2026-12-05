"""Inside the hollow: old heartwood, a nest of shredded bark and moss, and the
squirrel's treasures.  Also the doorway as seen from outside."""
import math

import cv2
import numpy as np

from .. import brush as br
from ..cel import Cel, blob, curve, ellipse_pts
from ..core import (blur, catmull, fbm, fill_masked, fnoise1, gradient_stops, hexc, mix, new_layer,
                    over, over_rgba, poly_mask, rough_edge, smooth)
from ..leaves import Leaf, draw_leaf, hawk_feather, rot3
from . import nature as N
from .trees import Grade, tree

DOOR_IN = (356, 318, 176, 238)      # centre x, y, half width, half height of the opening seen from inside


def _jag(cx, cy, rx, ry, n, amp, seed, ang=0.0):
    t = np.linspace(0, 2 * math.pi, n, endpoint=False)
    r = 1.0 + fnoise1(t * 4.0, seed, 1.0, 3) * amp
    x = np.cos(t) * rx * r
    y = np.sin(t) * ry * r
    c, s = math.cos(ang), math.sin(ang)
    return np.stack([cx + x * c - y * s, cy + x * s + y * c], 1)


def interior(W=2048, H=1152, seed=900):
    g = np.random.default_rng(seed)
    img = new_layer(H, W)
    xs, ys = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    # the chamber: warm in the middle, falling away into dark
    d = np.sqrt(((xs - 960) / 1080) ** 2 + ((ys - 640) / 720) ** 2)
    base = gradient_stops(np.clip(d + (fbm(H, W, 180, seed, 4) - 0.5) * 0.35, 0, 1),
                          [(0.0, "#5c3d2e"), (0.35, "#4a2f26"), (0.62, "#311e1c"), (0.85, "#1e1216"), (1.0, "#120a10")])
    img[..., :3] = base
    img[..., 3] = 1
    # heartwood grain: long strokes bending round the chamber
    for i in range(520):
        x0 = g.uniform(-60, W + 60)
        t = np.linspace(0, 1, 34)
        y = g.uniform(-200, 500) + t * g.uniform(280, 900)
        bend = (x0 - 960) / 960.0
        x = x0 + bend * 130 * np.sin(np.clip((y - 40) / 1100, 0, 1) * math.pi) + fnoise1(t * 5 + i, seed + i) * 15
        dd = math.hypot((x0 - 960) / 1080, 0.35)
        light = max(0.0, 1.0 - dd)
        r = g.random()
        if r < 0.5:
            col = mix(hexc("#1a0e10"), hexc("#331d18"), g.random())
            op = g.uniform(0.35, 0.8)
        elif r < 0.9:
            col = mix(hexc("#5a3626"), hexc("#8a5c3c"), g.random() * (0.35 + light))
            op = g.uniform(0.25, 0.65) * (0.4 + light)
        else:
            col = hexc("#b08258")
            op = g.uniform(0.2, 0.5) * light
        br.stroke(img, np.stack([x, y], 1), g.uniform(2.0, 17.0) * (1 if r < 0.9 else 0.4), col, opacity=min(1, op),
                  soft=1.5, bristle=0.75, dry=0.45, seed=seed + i, tooth=0.15, taper=(0.25, 0.4))
    # torn ridges of wood
    for i in range(34):
        x0 = g.uniform(0, W)
        y0 = g.uniform(0, 700)
        L = g.uniform(100, 380)
        t = np.linspace(0, 1, 22)
        x = x0 + fnoise1(t * 4 + i, seed + 77 + i) * 20 + (x0 - 960) / 960 * 60 * t
        y = y0 + L * t
        br.stroke(img, np.stack([x, y], 1), g.uniform(10, 26), hexc("#160c0e"), opacity=0.85, soft=2, bristle=0.5,
                  dry=0.25, seed=seed + 300 + i, taper=(0.3, 0.5))
        br.stroke(img, np.stack([x - 7, y + 3], 1), g.uniform(2, 6), mix(hexc("#7c5236"), hexc("#a87a52"), g.random()),
                  opacity=0.7, soft=1, bristle=0.6, dry=0.4, seed=seed + 400 + i, taper=(0.3, 0.5))
    wood_knot(img, 1420, 340, 34, 62, 0.22, seed + 5)
    wood_knot(img, 815, 150, 20, 34, -0.3, seed + 6)

    # the floor: a shelf of crumbled wood
    floor_top = 850 + fnoise1(np.arange(W), seed + 8, 1 / 180.0) * 40 + ((np.arange(W) - 1000) / 1000.0) ** 2 * -90
    fm = np.clip(ys - floor_top[None, :] + 0.5, 0, 1)
    fcol = gradient_stops(np.clip((ys - floor_top[None, :]) / 300 + (fbm(H, W, 30, seed + 9, 4) - 0.5) * 0.6, 0, 1),
                          [(0.0, "#6a4632"), (0.35, "#52352a"), (1.0, "#241418")])
    fill_masked(img, fm, fcol)
    n = 2600
    px = g.uniform(0, W, n)
    py = floor_top[px.astype(int) % W] + g.beta(1.2, 2.0, n) * 320
    cols = gradient_stops(g.random(n), [(0, "#2a1a1a"), (0.45, "#5e3e2c"), (0.8, "#8c6442"), (1, "#bc9468")])
    fade = np.clip(1 - np.abs(px - 900) / 1300, 0.35, 1)[:, None]
    dabs = br.Dabs()
    order = np.argsort(py)
    dabs.add(px[order], py[order], g.uniform(5, 26, n), g.uniform(2, 7, n), (cols * fade)[order],
             angle=g.normal(0, 0.45, n), shape=br.RAGGED, hard=0.8, bristle=0.35, tooth=0.2, g=g)
    dabs.paint(img)

    doorway(img, seed)
    return img


def wood_knot(img, cx, cy, rx, ry, ang, seed):
    """A knot the grain has to flow around."""
    g = np.random.default_rng(seed)
    c, s = math.cos(ang), math.sin(ang)

    def put(pts):
        p = np.asarray(pts, np.float64)
        return p @ np.array([[c, s], [-s, c]]) + (cx, cy)

    for k in range(30):
        side = -1 if k % 2 else 1
        off = rx * g.uniform(0.9, 3.2)
        L = ry * g.uniform(2.2, 4.6)
        t = np.linspace(-1, 1, 30)
        x = side * (off * 0.35 + off * 0.65 * np.exp(-(t * L / (ry * 1.7)) ** 2)) + fnoise1(t * 4, seed + k) * 5
        y = t * L + g.uniform(-ry, ry) * 0.4
        col = mix(hexc("#1e1012"), hexc("#7a5036"), g.random() ** 1.5)
        br.stroke(img, put(np.stack([x, y], 1)), g.uniform(3, 11), col, opacity=g.uniform(0.45, 0.85), soft=1.5,
                  bristle=0.7, dry=0.35, seed=seed + k, taper=(0.35, 0.4))
    core = put(_jag(0, 0, rx * 0.8, ry * 0.8, 60, 0.18, seed + 3))
    fill_masked(img, rough_edge(poly_mask(*img.shape[:2], [core]), 3, 9, seed), hexc("#150a0e"))
    for f, col, wd in ((1.0, "#2e1a18", 9), (0.62, "#3c241e", 5), (0.34, "#0a0508", 8)):
        a = np.linspace(g.uniform(0, 1), g.uniform(4.6, 5.8), 30)
        br.stroke(img, put(np.stack([np.cos(a) * rx * f * 0.8, np.sin(a) * ry * f * 0.8], 1)), wd, hexc(col),
                  opacity=0.9, bristle=0.6, dry=0.3, seed=seed + int(f * 40), taper=(0.3, 0.4))
    a = np.linspace(0.25, 2.5, 20)
    br.stroke(img, put(np.stack([np.cos(a) * rx * 0.95, np.sin(a) * ry * 0.92], 1)), 4.5, hexc("#a87650"),
              opacity=0.75, bristle=0.5, dry=0.35, seed=seed + 11, taper=(0.35, 0.4))


def doorway(img, seed):
    """The opening seen from within: dawn sky, a far ridge in mist, a thick lip."""
    H, W = img.shape[:2]
    cx, cy, rx, ry = DOOR_IN
    g = np.random.default_rng(seed + 60)
    hole = _jag(cx, cy, rx, ry, 160, 0.10, seed + 61, ang=-0.16)
    m = rough_edge(poly_mask(H, W, [hole]), 6, 18, seed + 62)
    ys = np.arange(H, dtype=np.float32)[:, None] * np.ones((1, W), np.float32)
    view = new_layer(H, W)
    view[..., :3] = gradient_stops(np.clip((ys - (cy - ry)) / (2 * ry), 0, 1),
                                   [(0.0, "#6f74ae"), (0.35, "#a4a2cc"), (0.58, "#e6c4c8"), (0.70, "#f6dcc8"), (1.0, "#b9b6d6")])
    view[..., 3] = 1
    # a far ridge and mist through the door
    for k, (yy, col, amp) in enumerate(((cy + ry * 0.30, "#8e8cb8", 34), (cy + ry * 0.55, "#686898", 44))):
        x = np.arange(cx - rx - 60, cx + rx + 60)
        top = yy + fnoise1(x, seed + 70 + k, 1 / 70.0) * amp
        poly = np.vstack([np.stack([x, top], 1), [[x[-1], cy + ry + 60], [x[0], cy + ry + 60]]])
        fill_masked(view, poly_mask(H, W, [poly]), hexc(col))
        d = br.Dabs()
        for xx in np.arange(x[0], x[-1], 5):
            j = int(xx - x[0])
            h = g.uniform(6, 16)
            d.add([xx + g.uniform(-2, 2)], [top[j] - h * 0.25], h * 0.28, h * 0.62, mix(hexc(col), (0.2, 0.2, 0.35), 0.15),
                  shape=br.CONIFER, hard=0.7, g=g)
        d.paint(view)
        br.stroke(view, np.stack([x, top + amp + 26], 1), 60, hexc("#d6cce4"), opacity=0.72, soft=26, bristle=0.35,
                  dry=0.2, seed=seed + k, taper=(0, 0))
    d = br.Dabs()
    for (x, y, rxx, ryy) in ((cx + rx * 0.62, cy - ry * 0.78, 90, 34), (cx + rx * 0.9, cy - ry * 0.5, 70, 26)):
        N.foliage_pad(d, x, y, rxx, ryy, ("#1c2a44", "#2c4258", "#47607a", "#8ea4c4"), g, lx=-1)
    d.paint(view)
    fill_masked(img, m, view[..., :3])
    # the lip: rolled heartwood catching the cold light
    for f, col, wdt, op in ((1.17, "#140b0e", 40, 0.95), (1.075, "#4a2e26", 28, 1.0), (1.03, "#7a5a54", 12, 0.9),
                            (1.0, "#b9a6c4", 6, 0.85)):
        ring = _jag(cx, cy, rx * f, ry * f, 200, 0.10, seed + 61, ang=-0.16)
        ring = np.vstack([ring, ring[:3]])
        br.stroke(img, ring, wdt, hexc(col), opacity=op, soft=1.5, bristle=0.65, dry=0.3, seed=seed + int(f * 100), taper=(0, 0))
    ring = _jag(cx, cy, rx * 1.01, ry * 1.01, 200, 0.10, seed + 61, ang=-0.16)
    br.stroke(img, ring[2:70], 5, hexc("#e6e2fa"), opacity=0.9, soft=1.2, bristle=0.4, dry=0.35, seed=seed + 5)
    # grain curling round the opening
    for i in range(46):
        a0 = g.uniform(0, 2 * math.pi)
        a = np.linspace(a0, a0 + g.uniform(0.35, 1.3), 24)
        f = g.uniform(1.16, 1.55)
        pts = np.stack([cx + np.cos(a) * rx * f, cy + np.sin(a) * ry * f * 0.96], 1)
        pts += np.stack([fnoise1(a * 5, seed + i), fnoise1(a * 5, seed + i + 50)], 1) * 8
        cold = max(0.0, -math.sin((a[0] + a[-1]) / 2 - 0.9))
        col = mix(hexc("#2a1719"), hexc("#8a6a68"), g.random() * 0.35 + cold * 0.4)
        br.stroke(img, pts, g.uniform(3, 13), col, opacity=g.uniform(0.35, 0.8), soft=1.5, bristle=0.7, dry=0.35,
                  seed=seed + 500 + i, taper=(0.3, 0.45))


def nest(layer, cx, cy, rx, ry, seed, front=False, n=1400):
    """Shredded bark and moss woven into a shallow bowl."""
    g = np.random.default_rng(seed)
    if not front:
        fill_masked(layer, rough_edge(poly_mask(*layer.shape[:2], [ellipse_pts(cx, cy + ry * 0.12, rx * 0.97, ry * 0.9)]),
                                      12, 22, seed), hexc("#3c2620"))
    items = []
    for i in range(n):
        a = g.uniform(0, 2 * math.pi)
        rr = g.uniform(0.45, 1.06) if g.random() < 0.8 else g.uniform(0.0, 0.5)
        x = cx + math.cos(a) * rx * rr
        y = cy + math.sin(a) * ry * rr
        isfront = (math.sin(a) > 0.38 and rr > 0.74)
        if isfront != front:
            continue
        items.append((y, x, a, rr, i))
    items.sort()
    d = br.Dabs()
    for y, x, a, rr, i in items:
        tang = math.atan2(math.cos(a) * ry, -math.sin(a) * rx) + g.normal(0, 0.42)
        L = g.uniform(22, 100)
        bend = g.normal(0, 0.28) * L
        t = np.linspace(-0.5, 0.5, 12)
        c, s = math.cos(tang), math.sin(tang)
        off = bend * (0.25 - t * t) * 2
        pts = np.stack([x + c * L * t - s * off, y + s * L * t + c * off - (1 - rr) * ry * 0.1], 1)
        lit = np.clip(0.5 - (x - cx) / rx * 0.35 - (y - cy) / ry * 0.45 + g.normal(0, 0.2), 0, 1)
        kind = g.random()
        if kind < 0.62:
            col = gradient_stops(lit, [(0, "#3a241e"), (0.45, "#80583c"), (0.8, "#b48a5e"), (1, "#dcc094")])
            w = g.uniform(2.0, 7.5)
        elif kind < 0.82:
            col = gradient_stops(lit, [(0, "#4a3c34"), (0.5, "#8a7868"), (1, "#d2c4b0")])
            w = g.uniform(1.2, 3.5)
        else:
            col = gradient_stops(lit, [(0, "#25301a"), (0.5, "#56662c"), (1, "#a0ac52")])
            m = 10
            d.add(x + g.normal(0, 9, m), y + g.normal(0, 5, m), g.uniform(3, 9, m), g.uniform(2, 6, m),
                  np.array([col * g.uniform(0.8, 1.2) for _ in range(m)]).clip(0, 1), shape=br.BLOB, hard=0.75, g=g)
            if len(d) > 300:
                d.paint(layer)
                d = br.Dabs()
            continue
        br.stroke(layer, pts + (1.5, 3.5), w * 1.15, hexc("#160c0c"), opacity=0.55, soft=2, bristle=0, dry=0, seed=i)
        br.stroke(layer, pts, w, col, soft=1.0, bristle=0.35, dry=0.12, seed=seed + i, taper=(0.12, 0.4))
        if lit > 0.62:
            br.stroke(layer, pts[2:-3] - (0.6, 1.3), max(0.9, w * 0.28), np.clip(col * 1.28, 0, 1), opacity=0.85, soft=0.8,
                      bristle=0, dry=0, seed=i)
    d.paint(layer)
    return layer


def acorn_cap(cel, x, y, r, seed=4):
    g = np.random.default_rng(seed)
    line = hexc("#2c1810")
    cup = blob([(x - r, y - r * 0.12), (x - r * 0.82, y + r * 0.45), (x - r * 0.3, y + r * 0.74), (x + r * 0.35, y + r * 0.72),
                (x + r * 0.85, y + r * 0.42), (x + r, y - r * 0.14), (x + r * 0.45, y - r * 0.36), (x - r * 0.5, y - r * 0.36)])
    cel.dot(x + r * 0.1, y + r * 0.72, r * 1.15, (0.06, 0.03, 0.04), ry=r * 0.24, alpha=0.55)
    cel.fill(cup, hexc("#8a5c30"))
    with cel.clip(cup):
        cel.crescent(cup, -r * 0.28, -r * 0.2, hexc("#573420"))
        for row in range(5):
            yy = y - r * 0.05 + row * r * 0.19
            for k in range(-5, 6):
                xx = x + (k + 0.5 * (row % 2)) * r * 0.24 * math.cos(row * 0.12)
                arc = np.linspace(0.1, math.pi - 0.1, 9)
                pts = np.stack([xx + np.cos(arc) * r * 0.12, yy + np.sin(arc) * r * 0.12 + abs(xx - x) / r * -r * 0.08], 1)
                cel.ink(pts, 1.6, line, taper=(0.3, 0.3), alpha=0.8)
                cel.ink(pts - (0, 2.2), 1.2, hexc("#c4925c"), taper=(0.3, 0.3), alpha=0.8)
    cel.ink(cup, 2.6, line, closed=True)
    mouth = ellipse_pts(x, y - r * 0.15, r * 0.97, r * 0.30, ang=-0.03)
    cel.fill(mouth, hexc("#d2ae78"))
    cel.fill(ellipse_pts(x + r * 0.03, y - r * 0.12, r * 0.76, r * 0.21), hexc("#6a4426"))
    cel.fill(ellipse_pts(x - r * 0.06, y - r * 0.09, r * 0.62, r * 0.15), hexc("#8e6238"))
    cel.ink(mouth, 2.4, line, closed=True)
    cel.line([(x + r * 0.9, y + r * 0.05), (x + r * 1.12, y - r * 0.12), (x + r * 1.26, y - r * 0.32)], 7, hexc("#6a4426"))


def cicada_shell(cel, x, y, s, ang=-0.15):
    """An empty amber shell, still gripping its chip of bark."""
    line = hexc("#5a2e10")
    amber, amber_d, amber_l = hexc("#cf8c36"), hexc("#9a5a1c"), hexc("#f6cc72")
    ca, sa = math.cos(ang), math.sin(ang)

    def T(pts):
        p = np.asarray(pts, np.float64) * s
        return p @ np.array([[ca, sa], [-sa, ca]]) + (x, y)

    cel.dot(x + 4, y + s * 0.42, s * 1.15, (0.05, 0.02, 0.02), ry=s * 0.2, alpha=0.5)
    # legs
    for pts, w in (([(-0.35, 0.05), (-0.62, 0.30), (-0.88, 0.40), (-0.80, 0.52)], 8),
                   ([(-0.12, 0.14), (-0.22, 0.42), (-0.46, 0.52)], 5),
                   ([(0.22, 0.14), (0.30, 0.44), (0.10, 0.56)], 5),
                   ([(-0.52, -0.08), (-0.86, -0.02), (-1.02, 0.16), (-0.92, 0.22)], 9),
                   ([(0.42, 0.10), (0.68, 0.40), (0.88, 0.46)], 4.5)):
        c = T(curve(pts, 8))
        cel.stroke_var(c, np.linspace(w * 1.5, w * 0.5, len(c)) * s / 70, line)
        cel.stroke_var(c, np.linspace(w, w * 0.2, len(c)) * s / 70, amber_d, 0.95)
    body = T(blob([(-0.78, -0.12), (-0.55, -0.36), (-0.15, -0.46), (0.22, -0.36), (0.62, -0.30), (0.98, -0.08),
                   (0.96, 0.12), (0.62, 0.24), (0.15, 0.22), (-0.35, 0.18), (-0.68, 0.10)]))
    cel.fill(body, amber, 0.93)
    with cel.clip(body):
        cel.crescent(body, -s * 0.12, -s * 0.16, amber_d, 0.9)
        for k in range(5):
            xx = 0.18 + k * 0.17
            c = T(curve([(xx, -0.42), (xx + 0.10, -0.08), (xx + 0.02, 0.30)], 10))
            cel.ink(c, 2.0, line, taper=(0.15, 0.3))
            cel.ink(c - (3.0, 0), 1.6, amber_l, taper=(0.2, 0.4), alpha=0.85)
        cel.line(T([(-0.45, -0.30), (-0.18, -0.40), (0.06, -0.30)]), 5 * s / 70, amber_l)
        wingpad = T(blob([(-0.30, -0.08), (0.05, -0.02), (0.26, 0.16), (0.02, 0.18), (-0.24, 0.08)]))
        cel.fill(wingpad, amber_l, 0.6)
        cel.ink(wingpad, 1.8, line, closed=True)
    cel.ink(body, 2.4, line, closed=True)
    split = T(curve([(-0.50, -0.30), (-0.32, -0.40), (-0.22, -0.30), (-0.05, -0.43), (0.10, -0.34)], 8))
    cel.stroke_var(split, np.sin(np.linspace(0.1, 3.0, len(split))) * s * 0.07 + 0.5, hexc("#2a1206"))
    for ex, ey in ((-0.68, -0.20), (-0.58, -0.30)):
        p = T([(ex, ey)])[0]
        cel.dot(p[0], p[1], s * 0.10, amber_d)
        cel.ink(ellipse_pts(p[0], p[1], s * 0.10, s * 0.10), 1.8, line, closed=True)
        cel.dot(p[0] - s * 0.035, p[1] - s * 0.04, s * 0.03, hexc("#fff0c8"))
    for a in ((-0.76, -0.24), (-0.70, -0.34)):
        cel.line(T([a, (a[0] - 0.16, a[1] - 0.14), (a[0] - 0.34, a[1] - 0.10)]), 2.0, line)


def treasures(img, seed=950):
    """Draws the keepsakes.  The feather's soft shadow goes into img; the
    things themselves come back as a premultiplied layer."""
    H, W = img.shape[:2]
    cel = Cel(0, 0, W, H)
    # the hawk feather, propped against the wall like something precious
    br.stroke(img, np.array([[1600, 1000], [1720, 700], [1808, 400]]), 66, hexc("#0e070a"), opacity=0.42, soft=24,
              bristle=0, dry=0, seed=1)
    hawk_feather(cel, 1655, 668, 700, math.atan2(-330, 140), turn=0.25, bend=0.07,
                 tone=dict(cream="#dcc29c", cream_sh="#a88a6c", bar="#53321f", bar_sh="#331d18", tip="#614026"), lw=2.6)
    # a red maple leaf pressed flat
    leaf = Leaf(4417, kind="maple", color="scarlet")
    cel.dot(452, 988, 118, (0.05, 0.02, 0.03), ry=40, alpha=0.45)
    draw_leaf(cel.ctx, leaf, 440, 978, 112, rot3(1.06, -0.1, 0.62), light=0.86)
    acorn_cap(cel, 668, 1052, 62)
    cicada_shell(cel, 1478, 1062, 78, ang=-0.12)
    return cel.rgba()


# ------------------------------------------------------------- from outside
def doorway_outside(W=2048, H=1152, seed=980, bark=None, sky_stops=None, grade=None, mist=("#d4cce6", "#a6a0c6")):
    """Returns (plate, lip, window): the great trunk with the hollow, the lower
    lip that goes in front of the squirrel, and where the squirrel may show."""
    from .ridge import Ridge, crest_line, mist_bank
    from .sky import sky
    bark = bark or N.BARK_DAWN
    grade = grade or Grade(mul=(0.55, 0.60, 0.80), shadow_tint="#161c3c", shadow_amt=0.42, sat=0.62)
    img = sky(H, W, sky_stops or [(0.0, "#46478a"), (0.3, "#7770a2"), (0.55, "#c8a4ba"), (0.7, "#f0ccc0"), (1.0, "#f4dcc8")],
              seed=seed, y1=800)
    for i, (y, th, fog, haze, rough) in enumerate(((640, 7, 0.86, "#a49cc2", 60), (790, 12, 0.66, "#8a86b2", 80))):
        c = crest_line(W, [(-50, y + 30), (600, y - 20), (1300, y + 10), (1600, y - 90), (1850, y), (2100, y - 50)], seed + i, rough * 0.4, 1 / 90)
        over_rgba(img, Ridge(W, H, c, grade=grade, tree_h=th, haze=haze, fog=fog, depth_px=200, seed=seed + 10 + i).paint())
        over_rgba(img, mist_bank(W, H, y + 80, 190, seed + 20 + i, mist[0], mist[1], opacity=0.93, lump_h=34))
    img[..., :3] = blur(img[..., :3], 2.6)
    N.stringy_bark(img, [(760, 1500), (820, 900), (842, 420), (800, -300)], [1780, 1640, 1580, 1500], bark, seed=seed + 30,
                   lx=-1, moss=0.3, density=1.0, scale=1.0, twist=0.10)
    cx, cy = 905, 540
    # the hollow: rolled bark around a warm dark
    hole = _jag(cx, cy, 300, 352, 180, 0.06, seed + 40, ang=-0.07)
    for f, col, wdt, op in ((1.20, bark["deep"], 80, 0.9), (1.11, bark["mid"], 60, 1.0), (1.05, bark["light"], 26, 0.95)):
        ring = _jag(cx, cy, 300 * f, 352 * f, 200, 0.07, seed + 40, ang=-0.07)
        br.stroke(img, np.vstack([ring, ring[:3]]), wdt, hexc(col), opacity=op, soft=2.5, bristle=0.7, dry=0.25,
                  seed=seed + int(f * 90), taper=(0, 0))
    m = rough_edge(poly_mask(H, W, [hole]), 7, 22, seed + 41)
    xs, ys = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    dd = np.sqrt(((xs - cx - 30) / 330) ** 2 + ((ys - cy + 40) / 380) ** 2)
    inside = gradient_stops(np.clip(dd + (fbm(H, W, 60, seed + 42, 3) - 0.5) * 0.3, 0, 1),
                            [(0, "#0b060c"), (0.55, "#140b12"), (0.85, "#2a1a20"), (1.0, "#3c2830")])
    fill_masked(img, m, inside)
    for i in range(70):
        a = g_uniform(seed + i, 0, 2 * math.pi)
        r0 = g_uniform(seed + i + 500, 0.72, 0.97)
        t = np.linspace(0, 1, 12)
        aa = a + t * g_uniform(seed + i + 900, -0.4, 0.4)
        pts = np.stack([cx + np.cos(aa) * 300 * r0, cy + np.sin(aa) * 352 * r0], 1)
        br.stroke(img, pts, g_uniform(seed + i + 100, 3, 10), hexc("#4a3036"), opacity=0.5 * max(0.2, math.sin(a)), soft=1.5,
                  bristle=0.7, dry=0.4, seed=seed + i)
    ring = _jag(cx, cy, 304, 356, 200, 0.062, seed + 40, ang=-0.07)
    br.stroke(img, ring[96:168], 9, hexc(bark["rim"]), opacity=0.85, soft=1.2, bristle=0.5, dry=0.3, seed=seed + 7)

    lip = new_layer(H, W)
    arc = np.linspace(0.10 * math.pi, 0.90 * math.pi, 60)
    inner = np.stack([cx + np.cos(arc) * 312, cy + np.sin(arc) * 336], 1)
    inner += np.stack([fnoise1(arc * 9, seed + 50), fnoise1(arc * 9, seed + 51)], 1) * 10
    N.trunk(lip, list(map(tuple, inner[::6])) + [tuple(inner[-1])], [40, 96, 122, 128, 112, 90, 40], bark, seed=seed + 52,
            lx=-1, twist=0.15, moss=0.55, furrow=1.5, rough=1.2, moss_side=-1)
    d = br.Dabs()
    g = np.random.default_rng(seed + 55)
    dim = [mix(hexc(c), hexc("#1c2844"), 0.25) for c in N.CEDAR_DAWN]
    for (x, y, rx, ry) in ((1940, 90, 230, 90), (1760, -10, 200, 80), (2030, 260, 160, 66), (120, 20, 210, 80)):
        N.foliage_pad(d, x, y, rx, ry, dim, g, lx=-1, droop=0.4)
    d.paint(img)
    N.trunk(img, [(2120, 40), (1900, 90), (1740, 40), (1560, -30)], [96, 60, 38, 18], bark, seed=seed + 58, lx=-1, moss=0.2)
    # what the squirrel can be seen in: the opening, and everything in front above it
    ys2 = np.arange(H, dtype=np.float32)[:, None] * np.ones((1, W), np.float32)
    big = poly_mask(H, W, [_jag(cx, cy, 316, 368, 180, 0.05, seed + 40, ang=-0.07)])
    window = np.maximum(big, np.clip((cy - 40 - ys2) / 8.0, 0, 1))
    return img, lip, window


def g_uniform(seed, a, b):
    return float(np.random.default_rng(seed).uniform(a, b))
