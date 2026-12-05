"""The view from the edge: one valley painted twice, before and after the sun
comes, and the long bough that reaches out over it."""
import math

import numpy as np

from .. import brush as br
from ..cel import Cel
from ..core import (blur, catmull, fbm, fnoise1, hexc, mix, new_layer, over, over_rgba, smooth)
from ..leaves import bough_leaves, draw_bough
from . import nature as N
from .ridge import Ridge, crest_line, mist_bank
from .sky import cirrus, sky
from .trees import Grade

DAWN_G = Grade(mul=(0.58, 0.62, 0.82), shadow_tint="#1a2040", shadow_amt=0.34, sat=0.60)
SUN_G = Grade(mul=(1.12, 0.98, 0.88), shadow_tint="#40184a", shadow_amt=0.24, light_tint="#ffc468", light_amt=0.34,
              sat=1.18)

SUN = (1648.0, 420.0)

RIDGES = [  # skyline, tree height, haze, depth, roughness - no two summits alike
    ([(-60, 462), (140, 428), (290, 470), (520, 338), (610, 392), (735, 384), (905, 486), (1090, 458), (1185, 412),
      (1310, 470), (1450, 492), (1640, 484), (1745, 428), (1850, 444), (1985, 372), (2110, 418)], 7, 0.84, 190, 12),
    ([(-60, 496), (110, 524), (250, 506), (385, 566), (505, 572), (700, 646), (870, 712), (1000, 668), (1085, 588),
      (1165, 566), (1245, 604), (1370, 690), (1560, 668), (1790, 602), (1905, 618), (2110, 652)], 13, 0.62, 220, 14),
    ([(-60, 716), (130, 684), (330, 764), (540, 868), (800, 884), (965, 826), (1105, 846), (1300, 792), (1415, 724),
      (1500, 690), (1590, 718), (1690, 698), (1860, 636), (2000, 586), (2110, 552)], 22, 0.40, 260, 18),
    ([(-60, 866), (150, 884), (330, 962), (600, 1052), (900, 996), (1000, 928), (1085, 940), (1200, 1012),
      (1500, 1066), (1800, 1004), (2110, 904)], 38, 0.15, 320, 22),
]
MISTS = [(505, 150, 14), (645, 180, 24), (815, 200, 36), (1010, 190, 44)]
HAZE_D = ["#a49cc4", "#988ebc", "#807cac", "#5c5e90"]
HAZE_S = ["#f2c4b0", "#e0a4a8", "#bc7c9a", "#6a3c6c"]
MIST_D = [("#d2c4dc", "#aaa2c8"), ("#cec2da", "#9e9ac2"), ("#c6bcd8", "#8e8cb6"), ("#b6b0cc", "#807ea6")]
MIST_S = [("#ffe6cc", "#e8b8bc"), ("#ffdcc4", "#d4a0b6"), ("#fbd0bc", "#b888ae"), ("#f0bcae", "#8e6896")]
FIRE = (("crimson", 0.30), ("scarlet", 0.13), ("orange", 0.12), ("amber", 0.07), ("ginkgo", 0.08), ("cedar", 0.22),
        ("olive", 0.08))

BOUGHS = [  # spine, wood width, clusters, spread, leaf size
    ([(-90, 1010), (120, 990), (300, 900), (470, 892)], 40, 52, 74, (20, 44)),
    ([(2150, 1060), (1960, 1000), (1800, 1030), (1640, 990)], 36, 44, 70, (20, 42)),
    ([(40, 1240), (260, 1120), (520, 1130), (720, 1180)], 34, 40, 66, (24, 48)),
    ([(1240, 1230), (1450, 1130), (1700, 1160), (1900, 1130)], 30, 34, 62, (22, 46)),
]


def sky_dawn(W=2048, H=1152):
    img = sky(H, W, [(0.0, "#3c3e80"), (0.3, "#66629c"), (0.55, "#a88ca8"), (0.72, "#e6b2b4"), (0.85, "#f8d6bc"),
                     (1.0, "#f6e4cc")], seed=1400, y1=520)
    cirrus(img, 1401, 10, hexc("#eab8bc"), 250, 430, opacity=0.55)
    cirrus(img, 1402, 5, hexc("#6e64a0"), 60, 220, opacity=0.4)
    return img[..., :3]


def sky_sun(W=2048, H=1152, disk=True):
    img = sky(H, W, [(0.0, "#4878c4"), (0.3, "#80a8da"), (0.55, "#d2c8d6"), (0.72, "#ffd6a8"), (0.85, "#ffe6a4"),
                     (1.0, "#fff2c8")], seed=1400, y1=520)
    cirrus(img, 1401, 10, hexc("#ffd49c"), 250, 430, opacity=0.8)
    cirrus(img, 1402, 5, hexc("#f8a4a0"), 80, 230, opacity=0.55)
    cirrus(img, 1403, 4, hexc("#fff4d8"), 340, 440, opacity=0.6)
    xs, ys = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    d = np.hypot(xs - SUN[0], (ys - SUN[1]) * 1.15)
    for rad, col, amt in ((620, "#ffb870", 0.40), (270, "#ffdc90", 0.70), (110, "#fff4c8", 0.95)):
        g = np.clip(1 - d / rad, 0, 1) ** 2
        img[..., :3] += (hexc(col) - img[..., :3]) * (g * amt)[..., None]
    if disk:
        core = np.clip((46 - d) / 3.0, 0, 1)
        img[..., :3] += (hexc("#fffdf0") - img[..., :3]) * core[..., None]
    return np.clip(img[..., :3], 0, 1)


def sun_disk(rgb, x, y, r=46.0, strength=1.0):
    """The sun itself with its halo, drawn so it can rise."""
    H, W = rgb.shape[:2]
    R = int(r * 5)
    x0, x1 = max(0, int(x) - R), min(W, int(x) + R)
    y0, y1 = max(0, int(y) - R), min(H, int(y) + R)
    if x1 <= x0 or y1 <= y0:
        return rgb
    xs, ys = np.meshgrid(np.arange(x0, x1, dtype=np.float32), np.arange(y0, y1, dtype=np.float32))
    d = np.hypot(xs - x, ys - y)
    sub = rgb[y0:y1, x0:x1]
    halo = np.clip(1 - d / (r * 4.6), 0, 1) ** 2.4 * 0.75 * strength
    sub += (1 - sub) * hexc("#ffdc8c") * halo[..., None]
    core = np.clip((r - d) / 2.5, 0, 1) * strength
    sub += (hexc("#fffdf0") - sub) * core[..., None]
    return rgb


def ridge_pair(i, W=2048, H=1152):
    pts, th, fog, depth, rough = RIDGES[i]
    species = FIRE if i else (("crimson", 0.34), ("scarlet", 0.18), ("orange", 0.18), ("amber", 0.12), ("cedar", 0.10),
                             ("olive", 0.08))
    crest = crest_line(W, pts, 1410 + i * 7, rough, 1 / 74.0)
    out = []
    for grade, haze, light in ((DAWN_G, HAZE_D[i], 0.85), (SUN_G, HAZE_S[i], 1.0)):
        r = Ridge(W, H, crest, grade=grade, mix_=species, tree_h=th, haze=haze, fog=fog if grade is DAWN_G else fog * 0.82,
                  depth_px=depth, seed=1420 + i * 11, lx=1.0, foot_fog=0.9 - i * 0.12, spur_n=int(10 + th / 3),
                  light=light)
        out.append(r.paint())
    # the new sun skims the crest
    sun = out[1]
    g = np.random.default_rng(1500 + i)
    rim = new_layer(H, W)
    x = 0
    while x < W - 20:
        ln = int(g.uniform(14, 70))
        seg = np.stack([np.arange(x, min(W, x + ln), 3), crest[x:min(W, x + ln):3] - th * g.uniform(0.1, 0.45)], 1)
        near = math.exp(-((x - SUN[0]) / 700.0) ** 2)
        if len(seg) > 2:
            br.stroke(rim, seg, min(7.0, th * g.uniform(0.2, 0.45)), hexc("#ffdc8c"),
                      opacity=g.uniform(0.2, 0.55) * (0.5 + near),
                      soft=1.5, bristle=0.6, dry=0.4, seed=1500 + x, taper=(0.3, 0.4))
        x += ln + int(g.uniform(0, 30))
    a = sun[..., 3:4].copy()
    sun[..., :3] = sun[..., :3] * (1 - rim[..., 3:4] * a) + rim[..., :3] * a
    return out[0], out[1], crest.astype(np.float32)


def mist_pair(i, W=2048, H=1152, pad=200):
    top, thick, lh = MISTS[i]
    xs = np.arange(W + 2 * pad, dtype=np.float64)
    ytop = top + fnoise1(xs, 1430 + i, 1 / 330.0, 3) * (14 + 9 * i)
    out = []
    for lit, body in (MIST_D[i], MIST_S[i]):
        out.append(mist_bank(W + 2 * pad, H, ytop, thick, 1440 + i * 5, lit, body, opacity=0.94 - 0.05 * i,
                             lump_h=lh, soft=9, x_scale=0.75 + i * 0.18))
    return out


def fg_boughs():
    """The crowns that lean up from below the cliff: layout only."""
    out = []
    for k, (spine, wd, n, spread, size) in enumerate(BOUGHS):
        twigs, items = bough_leaves(spine, wd, 1450 + k, n_clusters=n, spread=spread, size=size,
                                    colors=("crimson", "scarlet", "vermilion", "orange", "amber") if k % 2 == 0
                                    else ("scarlet", "orange", "amber", "gold", "vermilion"))
        out.append((spine, wd, twigs, items))
    return out


def draw_fg_bough(bough, lit, W=2048, H=1152, sway=None):
    """lit: 0 before the sun, 1 after.  Returns premultiplied RGBA."""
    spine, wd, twigs, items = bough
    cel = Cel(0, 0, W, H, ss=1)
    if lit <= 0.5:
        draw_bough(cel, spine, wd, twigs, items, light=0.70, tint=hexc("#2c3060"), tint_amt=0.46,
                   wood=(0.09, 0.07, 0.13), sway=sway)
    else:
        draw_bough(cel, spine, wd, twigs, items, light=1.08, tint=hexc("#ffb860"), tint_amt=0.10,
                   wood=(0.24, 0.09, 0.10), wood_hi=(0.96, 0.62, 0.34), backlit=0.45, sway=sway)
    return cel.rgba()


# ------------------------------------------------------------------ the bough
BRANCH_SPINE = [(-220, 760), (180, 836), (560, 872), (940, 858), (1300, 874), (1620, 842), (1880, 790), (2060, 740)]
BRANCH_W = [330, 232, 170, 146, 118, 92, 54, 22]
TOP = [(0, 668), (200, 724), (560, 786), (940, 785), (1300, 815), (1620, 796), (1880, 760)]


def top_y(x):
    """Height of the walking surface of the bough at x."""
    xs, ys = zip(*TOP)
    return float(np.interp(x, xs, ys))


def branch(grade="dawn", W=2048, H=1152):
    bark = N.BARK_DAWN if grade == "dawn" else N.BARK_SUNRISE
    leaf = N.CEDAR_DAWN if grade == "dawn" else N.CEDAR_SUNRISE
    lay = new_layer(H, W)
    g = np.random.default_rng(1460)
    # the trunk it grows from, at the left edge
    N.stringy_bark(lay, [(-220, 1500), (-150, 800), (-190, 300), (-170, -300)], [640, 580, 560, 540], bark, seed=1461,
                   lx=1.0, moss=0.5, density=1.0, scale=1.1, twist=0.08, moss_side=1)
    # a few sprays hang beneath and beyond
    d = br.Dabs()
    for (x, y, rx, ry) in ((1930, 724, 120, 36), (2030, 780, 90, 30), (1760, 902, 100, 38), (1090, 960, 92, 36),
                           (520, 990, 130, 52), (1850, 840, 70, 24)):
        N.foliage_pad(d, x, y, rx, ry, leaf, g, lx=1.0, droop=0.45)
    d.paint(lay)
    for spine, wd in (([(520, 880), (500, 940), (520, 990)], [40, 22, 10]), ([(1100, 876), (1070, 930), (1090, 960)], [26, 14, 6]),
                      ([(1650, 850), (1720, 884), (1760, 902)], [28, 14, 6])):
        N.trunk(lay, spine, wd, bark, seed=1462, lx=1.0, moss=0.2)
    N.stringy_bark(lay, BRANCH_SPINE, BRANCH_W, bark, seed=1463, lx=1.0, moss=0.55, density=2.6, scale=0.62,
                   twist=0.10, moss_side=-1)
    # the upper side catches the sky
    S = catmull(TOP, samples=40)
    rim = hexc(bark["rim"])
    for i in range(70):
        k = int(g.integers(0, len(S) - 18))
        seg = S[k:k + int(g.integers(5, 18))] + (0, g.uniform(2, 26))
        br.stroke(lay, seg, g.uniform(2, 7), rim, opacity=g.uniform(0.3, 0.8), soft=1.0, bristle=0.6, dry=0.45,
                  seed=1500 + i, taper=(0.3, 0.4))
    # moss cushions and a few small ferns along the top
    dm = br.Dabs()
    md, mm, ml = [hexc(bark[k]) for k in ("moss_d", "moss", "moss_l")]
    for i in range(34):
        x = g.uniform(40, 1760)
        y = top_y(x) + g.uniform(4, 30)
        rx = g.uniform(14, 52)
        m = int(rx * 3.2)
        t1 = g.normal(0, 0.45, m)
        t2 = g.normal(0, 0.45, m)
        val = np.clip(0.55 - t2 * 0.55 + g.normal(0, 0.15, m), 0, 1)
        o = np.argsort(val)
        cols = np.where(val[:, None] < 0.5, mix(md, mm, (val / 0.5)[:, None]), mix(mm, ml, ((val - 0.5) / 0.5)[:, None]))
        dm.add((x + t1 * rx)[o], (y + t2 * rx * 0.34)[o], g.uniform(2, 6, m), g.uniform(1.6, 4, m), cols[o],
               angle=g.uniform(0, 3.14, m), shape=br.RAGGED, hard=0.8, g=g)
    dm.paint(lay)
    for i in range(14):
        x = g.uniform(60, 1500)
        for j in range(int(g.integers(2, 5))):
            N.fern(lay, x, top_y(x) + 24, g.uniform(-2.7, -0.4), g.uniform(20, 52),
                   [mix(hexc(c), hexc(bark["moss"]), 0.4) for c in leaf], 1600 + i * 9 + j)
    return np.clip(lay, 0, 1)
