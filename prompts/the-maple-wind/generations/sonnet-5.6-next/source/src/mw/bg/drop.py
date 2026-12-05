"""The view from the hollow: soft dawn behind a close-up, and, all in one tall
painting, the dizzying fall of trunk and crag into the mist below."""
import math

import numpy as np

from .. import brush as br
from ..cel import ellipse_pts
from ..core import (blur, catmull, fbm, fill_masked, fnoise1, gradient_stops, hexc, mix, new_layer,
                    over, over_rgba, poly_mask, rough_edge)
from . import nature as N
from .hollow import _jag
from .ridge import Ridge, crest_line, mist_bank
from .sky import cirrus, sky
from .trees import Grade, tree

GRADE = Grade(mul=(0.60, 0.64, 0.84), shadow_tint="#161c3c", shadow_amt=0.36, sat=0.70)
HOLE = (780, 560, 500, 590)          # centre and radii of the hollow mouth in the close-up


def far_view(W=2048, H=1152, seed=1200):
    """Pre-dawn valley, kept soft: the lens is on the face."""
    img = sky(H, W, [(0.0, "#44478c"), (0.28, "#6c6aa4"), (0.50, "#b098b4"), (0.66, "#eebfbc"), (0.76, "#fadcc4"),
                     (1.0, "#ece0d4")], seed=seed, y1=760)
    cirrus(img, seed + 1, 9, hexc("#f0c4c4"), 380, 600, opacity=0.6)
    cirrus(img, seed + 2, 4, hexc("#7c70a4"), 80, 300, opacity=0.35)
    spec = ((620, 9, 0.88, "#aca0c6", 50, 150), (718, 14, 0.74, "#9690bc", 80, 170), (846, 22, 0.55, "#7c7cac", 90, 200))
    for i, (y, th, fog, haze, rough, depth) in enumerate(spec):
        pts = [(-60, y + 40), (500, y - 10), (950, y + 30), (1350, y - 20), (1560, y - 90 + 20 * i), (1760, y - 10),
               (1900, y + 34), (2110, y - 40)]
        c = crest_line(W, pts, seed + i * 3, rough * 0.4, 1 / 90)
        over_rgba(img, Ridge(W, H, c, grade=GRADE, tree_h=th, haze=haze, fog=fog, depth_px=depth, seed=seed + 10 + i,
                             foot_fog=0.9).paint())
        xs = np.arange(W, dtype=np.float64)
        over_rgba(img, mist_bank(W, H, y + 74 + fnoise1(xs, seed + 40 + i, 1 / 300.0) * 22, 190, seed + 20 + i,
                                 "#d6cce4", "#a29cc4", opacity=0.94, lump_h=30 + 8 * i))
    img[..., :3] = blur(img[..., :3], 3.2)
    return img


def rim_and_lip(W=2048, H=1152, seed=1230, bark=None, hole=HOLE):
    """The trunk round the hollow (RGBA), the lip the paws rest on (RGBA), and
    the window the squirrel may be seen in."""
    bark = bark or N.BARK_DAWN
    cx, cy, rx, ry = hole
    layer = new_layer(H, W)
    N.stringy_bark(layer, [(610, 1560), (650, 800), (690, 300), (660, -420)], [1640, 1500, 1440, 1380], bark,
                   seed=seed, lx=1.0, moss=0.22, density=0.9, scale=1.7, twist=0.08, moss_side=-1)
    hp = _jag(cx, cy, rx, ry, 200, 0.055, seed + 40, ang=-0.07)
    for f, col, wdt, op in ((1.17, bark["deep"], 110, 0.92), (1.085, bark["mid"], 86, 1.0), (1.035, bark["light"], 36, 0.95)):
        ring = _jag(cx, cy, rx * f, ry * f, 220, 0.065, seed + 40, ang=-0.07)
        br.stroke(layer, np.vstack([ring, ring[:4]]), wdt, hexc(col), opacity=op, soft=3, bristle=0.7, dry=0.25,
                  seed=seed + int(f * 90), taper=(0, 0))
    m = rough_edge(poly_mask(H, W, [hp]), 10, 30, seed + 41)
    xs, ys = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    dd = np.sqrt(((xs - cx + 60) / (rx * 1.1)) ** 2 + ((ys - cy + 70) / (ry * 1.1)) ** 2)
    inside = gradient_stops(np.clip(dd + (fbm(H, W, 90, seed + 42, 3) - 0.5) * 0.3, 0, 1),
                            [(0, "#0c070e"), (0.5, "#160d15"), (0.85, "#2c1c24"), (1.0, "#43303a")])
    fill_masked(layer, m, inside)
    g = np.random.default_rng(seed + 43)
    for i in range(80):
        r0 = g.uniform(0.66, 0.97)
        a0 = g.uniform(0, 2 * math.pi)
        aa = np.linspace(a0, a0 + g.uniform(-0.55, 0.55), 16)
        pts = np.stack([cx + np.cos(aa) * rx * r0, cy + np.sin(aa) * ry * r0], 1)
        br.stroke(layer, pts, g.uniform(4, 16), hexc("#4c343c"), opacity=0.5 * max(0.2, math.sin(a0)), soft=2,
                  bristle=0.7, dry=0.4, seed=seed + i, taper=(0.3, 0.4))
    ring = _jag(cx, cy, rx * 1.012, ry * 1.012, 220, 0.056, seed + 40, ang=-0.07)
    # the cold sky catches the right-hand edge of the opening
    br.stroke(layer, ring[-52:], 12, hexc(bark["rim"]), opacity=0.9, soft=1.4, bristle=0.5, dry=0.3, seed=seed + 7)
    br.stroke(layer, ring[:50], 11, hexc(bark["rim"]), opacity=0.8, soft=1.4, bristle=0.5, dry=0.3, seed=seed + 8)

    lip = new_layer(H, W)
    arc = np.linspace(-0.04 * math.pi, 1.04 * math.pi, 64)
    inner = np.stack([cx + np.cos(arc) * rx * 1.05, cy + np.sin(arc) * ry * 0.90], 1)
    inner += np.stack([fnoise1(arc * 9, seed + 50), fnoise1(arc * 9, seed + 51)], 1) * 16
    N.stringy_bark(lip, list(map(tuple, inner[::7])) + [tuple(inner[-1])], [14, 96, 206, 232, 238, 220, 190, 90, 12],
                   bark, seed=seed + 52, lx=1.0, moss=0.7, density=2.4, scale=0.75, twist=0.5, moss_side=1)
    ys2 = ys
    big = poly_mask(H, W, [_jag(cx, cy, rx * 1.055, ry * 1.055, 200, 0.04, seed + 40, ang=-0.07)])
    window = np.maximum(big, np.clip((cy - 60 - ys2) / 8.0, 0, 1))
    return layer, lip, window.astype(np.float32)


# ------------------------------------------------------------------ the drop
TALL = 3400


def tall_drop(W=2048, seed=1300):
    """One painting from the face down to the valley floor, seen from above."""
    H = TALL
    img = new_layer(H, W)
    top = far_view(W, 1152, 1200)
    ys = np.arange(H, dtype=np.float32)[:, None]
    base = gradient_stops(np.clip((ys - 1000) / 2200, 0, 1) * np.ones((1, W), np.float32),
                          [(0.0, "#c8c4da"), (0.25, "#a6a4c8"), (0.55, "#6e7098"), (0.8, "#43496e"), (1.0, "#252c4a")])
    img[..., :3] = base
    img[..., 3] = 1
    a = np.clip((1152 - ys) / 220.0, 0, 1)
    img[:1152, :, :3] = top[..., :3] * a[:1152, :, None] + img[:1152, :, :3] * (1 - a[:1152, :, None])
    xs = np.arange(W, dtype=np.float64)
    g = np.random.default_rng(seed)

    # slopes seen from above: forest that grows nearer and clearer going down
    def forest(y0, y1, n, h_lo, h_hi, fog_hi, fog_lo, s, haze="#9a9ac2", x0=-60, x1=2110, species=None, mask=None,
               avoid=None):
        gg = np.random.default_rng(s)
        sp = species or ("cedar", "cedar", "cedar_blue", "cedar", "rust", "crimson", "olive")
        cx = gg.uniform(x0, x1, 14)
        cy = gg.uniform(y0, y1, 14)
        kinds = [sp[gg.integers(len(sp))] for _ in range(14)]
        items = []
        for _ in range(n):
            x = gg.uniform(x0, x1)
            y = gg.uniform(y0, y1)
            if mask is not None and mask[int(min(H - 1, max(0, y - 4))), int(min(W - 1, max(0, x)))] < 0.5:
                continue
            if avoid is not None and avoid(x, y):
                continue
            k = int(np.argmin((cx - x) ** 2 + ((cy - y) * 2.2) ** 2))
            items.append((y, x, kinds[k]))
        items.sort()
        d = br.Dabs()
        for y, x, kind in items:
            f = (y - y0) / (y1 - y0)
            hh = (h_lo + (h_hi - h_lo) * f) * gg.uniform(0.65, 1.3)
            tree(d, kind, x, y, hh * (0.95 if kind.startswith("cedar") else 0.8), GRADE, gg, lx=1.0,
                 haze=hexc(haze), fog=fog_hi + (fog_lo - fog_hi) * f, light=0.8)
        d.paint(img)

    def spur(pts, s, col):
        m = rough_edge(poly_mask(H, W, [np.asarray(pts)]), 14, 40, s)
        fill_masked(img, m, hexc(col))
        return m

    m1 = spur([(-60, 1320), (500, 1240), (900, 1420), (1350, 1560), (2110, 1380), (2110, 1900), (-60, 1900)], seed + 1,
              "#7c7ca6")
    forest(1260, 1750, 2600, 20, 40, 0.80, 0.62, seed + 2, x0=-60, mask=m1)
    # thin veils first, so the forest dissolves into the mist and is not cut out by it
    over_rgba(img, mist_bank(W, H, 1530 + fnoise1(xs, seed + 90, 1 / 340.0) * 60, 240, seed + 91, "#cfcae0", "#aeaace",
                             opacity=0.46, lump_h=48, soft=70, x_scale=2.2, bottom_fade=0.4))
    over_rgba(img, mist_bank(W, H, 1650 + fnoise1(xs, seed + 3, 1 / 300.0) * 80, 370, seed + 4, "#dad2e8", "#a8a4ca",
                             opacity=0.94, lump_h=46, soft=48, x_scale=1.5))
    m2 = spur([(700, 2230), (1180, 1950), (1500, 2070), (1840, 1900), (2110, 1980), (2110, 2600), (900, 2600)], seed + 5,
              "#565c86")
    forest(1920, 2500, 1300, 34, 66, 0.60, 0.40, seed + 6, x0=700, haze="#8c8cb8", mask=m2)
    over_rgba(img, mist_bank(W, H, 2235 + fnoise1(xs, seed + 92, 1 / 280.0) * 80, 230, seed + 93, "#bcb9d6", "#9496bc",
                             opacity=0.52, lump_h=54, soft=80, x_scale=2.0, bottom_fade=0.4))
    over_rgba(img, mist_bank(W, H, 2345 + fnoise1(xs, seed + 7, 1 / 260.0) * 100, 320, seed + 8, "#cec8e0", "#9496bc",
                             opacity=0.9, lump_h=52, soft=56, x_scale=1.8))
    # far down: the creek between dark trees
    spur([(480, 2900), (900, 2660), (1300, 2760), (1750, 2600), (2110, 2700), (2110, 3400), (480, 3400)], seed + 9,
         "#2c3454")
    creek = catmull([(1640, 2680), (1556, 2760), (1668, 2860), (1500, 2960), (1580, 3060), (1380, 3150), (1470, 3260),
                     (1330, 3420)], samples=24)
    creek = creek + np.stack([fnoise1(np.arange(len(creek)), seed + 14, 1 / 9.0) * 14, np.zeros(len(creek))], 1)
    wd = np.linspace(8, 46, len(creek)) * (1 + 0.3 * fnoise1(np.arange(len(creek)), seed + 15, 1 / 14.0))
    forest(2660, 3000, 260, 46, 70, 0.34, 0.22, seed + 16, x0=620, haze="#767aa8")
    br.stroke(img, creek, wd * 2.1, hexc("#3c4268"), opacity=0.92, soft=3, bristle=0.5, dry=0.2, seed=seed + 11)
    br.stroke(img, creek, wd, hexc("#6a7aa8"), opacity=1.0, soft=1.5, bristle=0.45, dry=0.2, seed=seed + 12)
    for i in range(44):
        k = int(g.integers(4, len(creek) - 4))
        off = g.normal(0, wd[k] * 0.24)
        p = creek[k - 2:k + int(g.integers(2, 5))] + (off, 0)
        br.stroke(img, p, g.uniform(2, 7), hexc("#d6e0f8" if i % 3 == 0 else "#9aaad2"), opacity=g.uniform(0.45, 0.95),
                  seed=seed + i, bristle=0.4)
    d = br.Dabs()
    for _ in range(90):
        k = int(g.integers(len(creek)))
        side = 1 if g.random() < 0.5 else -1
        x, y = creek[k][0] + side * (wd[k] * g.uniform(0.55, 1.0)), creek[k][1]
        r = wd[k] * g.uniform(0.12, 0.34)
        d.add([x], [y], r, r * 0.65, mix(hexc("#2e3050"), hexc("#7a7c9c"), g.random() * 0.6), shape=br.RAGGED,
              hard=0.9, seed=g.random())
        d.add([x - r * 0.15], [y - r * 0.25], r * 0.6, r * 0.28, hexc("#8e90b4"), shape=br.RAGGED, hard=0.8,
              opacity=0.7, seed=g.random())
    d.paint(img)

    def on_creek(x, y):
        # trees may lean over the banks but not stand in the water
        k = int(np.argmin(np.abs(creek[:, 1] - (y - 10))))
        return abs(x - creek[k, 0]) < wd[k] * 0.9 + 16

    forest(2760, 3440, 900, 52, 104, 0.28, 0.06, seed + 10, x0=620, haze="#767aa8", avoid=on_creek)
    forest(3050, 3430, 150, 90, 150, 0.12, 0.02, seed + 13, x0=1700, haze="#767aa8")

    # the crag the old cedar grips
    N.rocks(img, [(-40, 1980), (260, 2120), (420, 2080), (760, 2400), (700, 2620), (960, 2850), (780, 3060),
                  (860, 3420), (-40, 3420)], N.ROCK_DAWN, seed=seed + 20, facets=44, moss=0.7, lx=1.0)
    for (px, py, rx, ry, s) in ((300, 2200, 120, 46, 1), (690, 2480, 130, 50, 2), (860, 2900, 150, 60, 3),
                                (240, 2760, 170, 70, 4)):
        dd = br.Dabs()
        gg = np.random.default_rng(seed + 30 + s)
        for k in range(6):
            N.foliage_pad(dd, px + gg.uniform(-rx, rx), py + gg.uniform(-ry, ry), rx * gg.uniform(0.35, 0.7),
                          ry * gg.uniform(0.35, 0.7), [mix(hexc(c), hexc("#1c2844"), 0.35) for c in N.CEDAR_DAWN], gg,
                          lx=1.0)
        dd.paint(img)

    # boughs reaching out over the drop (their roots hidden by the trunk)
    for k, (spine, w, pads) in enumerate((
            ([(980, 1330), (1220, 1420), (1430, 1400), (1600, 1470)], [110, 66, 40, 16],
             ((1340, 1385, 150, 46), (1560, 1440, 130, 42), (1180, 1450, 90, 30))),
            ([(520, 1960), (200, 2030), (-40, 1980)], [100, 56, 30], ((60, 1990, 190, 70), (210, 2050, 110, 40))),
            ([(620, 2150), (960, 2300), (1060, 2290)], [80, 36, 14], ((1000, 2280, 120, 44), (1090, 2330, 80, 30))))):
        N.trunk(img, spine, w, N.BARK_DAWN, seed=seed + 60 + k, lx=1.0, moss=0.4, twist=0.4)
        dd = br.Dabs()
        gg = np.random.default_rng(seed + 70 + k)
        for (x, y, rx, ry) in pads:
            N.foliage_pad(dd, x, y, rx, ry, [mix(hexc(c), hexc("#1c2844"), 0.22) for c in N.CEDAR_DAWN], gg, lx=1.0,
                          droop=0.35)
        dd.paint(img)

    # the trunk plunging away beneath, narrowing with distance
    trunk = new_layer(H, W)
    # (above row 1152 it has the close-up trunk's width, so the tilt has no step)
    N.stringy_bark(trunk, [(470, 3000), (500, 2480), (600, 1940), (622, 1500), (628, 1150), (650, 800), (690, 300),
                           (660, -420)],
                   [250, 390, 660, 1150, 1565, 1500, 1440, 1380], N.BARK_DAWN, seed=seed + 40, lx=1.0, moss=0.35,
                   density=0.9, scale=1.1, twist=0.07, moss_side=-1)
    # haze swallows its lower reaches a little
    f = np.clip((ys - 1700) / 1500, 0, 1) * 0.35
    trunk[..., :3] = trunk[..., :3] * (1 - f[..., None]) + hexc("#767aa8") * f[..., None] * trunk[..., 3:4]
    over_rgba(img, trunk)
    # roots feeling their way over the rock, then rock and moss closing over them
    for k, (spine, w) in enumerate((([(500, 2760), (380, 3000), (210, 3080), (120, 3260), (150, 3420)], [250, 130, 84, 54, 30]),
                                    ([(520, 2800), (640, 2960), (610, 3140), (690, 3300), (660, 3420)], [220, 120, 70, 40, 16]),
                                    ([(480, 2640), (330, 2740), (150, 2760), (-40, 2900)], [140, 76, 48, 20]))):
        N.stringy_bark(img, spine, w, N.BARK_DAWN, seed=seed + 50 + k, lx=1.0, moss=0.9, density=2.6, scale=0.6,
                       twist=0.4, moss_side=-1)
    for k, outline in enumerate(([(-40, 3180), (150, 3120), (270, 3220), (240, 3440), (-40, 3440)],
                                 [(560, 3260), (700, 3200), (880, 3300), (900, 3440), (520, 3440)],
                                 [(60, 2800), (200, 2760), (260, 2850), (190, 2940), (40, 2920)])):
        N.rocks(img, outline, N.ROCK_DAWN, seed=seed + 55 + k, facets=9, moss=0.9, lx=1.0)
    gg = np.random.default_rng(seed + 58)
    fern_pal = [mix(hexc(c), hexc("#1c2844"), 0.18) for c in N.CEDAR_DAWN]
    for k in range(22):
        x, y = gg.uniform(0, 760), gg.uniform(2640, 3400)
        for j in range(int(gg.integers(2, 5))):
            N.fern(img, x, y, gg.uniform(-math.pi, 0.0), gg.uniform(44, 110), fern_pal, seed + 600 + k * 7 + j)
    # moss and fern break up the knot where the roots leave the bole
    mg = br.Dabs()
    n = 260
    mx, my = gg.normal(490, 58, n), gg.normal(2712, 52, n)
    lit = np.clip((mx - 430) / 160 + gg.normal(0, 0.3, n), 0, 1)[:, None]
    mg.add(mx, my, gg.uniform(5, 17, n), gg.uniform(2.5, 6, n), hexc("#1c2834") * (1 - lit) + hexc("#486458") * lit,
           angle=gg.normal(-0.2, 0.5, n), opacity=gg.uniform(0.35, 0.85, n), shape=br.RAGGED, hard=0.7, tooth=0.2, g=gg)
    mg.paint(img)
    for k in range(9):
        x, y = gg.uniform(400, 600), gg.uniform(2660, 2790)
        N.fern(img, x, y, gg.uniform(-math.pi, 0.0), gg.uniform(36, 84), fern_pal, seed + 900 + k)
    # a last veil of mist across the middle depth
    over_rgba(img, mist_bank(W + 0, H, 2060 + fnoise1(xs, seed + 80, 1 / 400.0) * 60, 180, seed + 81, "#d4cee6", "#aaa8cc",
                             opacity=0.42, lump_h=40, soft=40, x_scale=2.0))
    return img[..., :3]
