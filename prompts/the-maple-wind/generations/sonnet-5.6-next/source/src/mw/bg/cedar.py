"""The old cedar on the cliff edge, with its sacred rope.  Designed once, in the
frame of the opening shot, and reused wherever the squirrel's home appears."""
import math

import numpy as np

from .. import brush as br
from ..core import hexc, mix, new_layer, over_rgba, poly_mask, catmull
from . import nature as N
from .trees import tree, Grade

TRUNK = [(1815, 1000), (1764, 862), (1702, 702), (1668, 560), (1640, 420), (1586, 270), (1500, 105), (1396, -70)]
TRUNK_W = [450, 316, 258, 238, 220, 196, 168, 140]
HOLLOW = (1650, 392)          # the squirrel's door
ROPE = [(1566, 662), (1614, 700), (1696, 722), (1776, 712), (1838, 680)]
SHIDE_AT = [(1600, 712, 17.5, 0), (1668, 735, 20.0, 1), (1744, 736, 18.5, 2), (1806, 718, 16.0, 3)]

LIMBS = [
    ([(1618, 345), (1486, 250), (1304, 246), (1158, 276), (1026, 258)], [124, 72, 46, 28, 9]),
    ([(1686, 615), (1826, 522), (1944, 508), (2080, 466)], [112, 70, 46, 28]),
    ([(1532, 165), (1376, 92), (1214, 76), (1056, 108)], [94, 52, 31, 11]),
    ([(1582, 240), (1700, 122), (1842, 70), (1990, 58)], [98, 56, 35, 16]),
]
BACK_PADS = [(1300, 40, 150, 62), (1470, -10, 170, 70), (1880, 120, 150, 60), (1120, 40, 110, 40),
             (1990, 150, 130, 55), (1240, 215, 90, 36), (1930, 430, 110, 44), (1700, 30, 130, 52)]
FRONT_PADS = [(1040, 232, 96, 37), (1170, 214, 128, 50), (1315, 196, 116, 46), (1196, 300, 62, 24),
              (1052, 80, 112, 40), (1214, 36, 158, 56), (1390, 18, 128, 52),
              (1768, 34, 168, 66), (1952, 38, 150, 62), (1648, -26, 160, 66),
              (1902, 478, 124, 50), (2030, 436, 120, 56), (1478, -48, 150, 60), (2040, 0, 140, 70)]


def paint_cliff(layer, rock_pal, grade, seed=70, pines=True, haze=None):
    g = np.random.default_rng(seed)
    N.rocks(layer, [(1368, 1180), (1424, 1068), (1496, 1018), (1532, 950), (1636, 912), (1712, 868),
                    (1832, 884), (1906, 818), (2000, 806), (2090, 772), (2090, 1180)],
            rock_pal, seed=seed, facets=34, moss=0.9)
    N.rocks(layer, [(1250, 1180), (1292, 1112), (1370, 1096), (1420, 1050), (1520, 1070), (1566, 1130), (1600, 1180)],
            rock_pal, seed=seed + 3, facets=10, moss=1.0)


def cliff_plants(layer, grade, seed=77, grass=("#27382c", "#3f5434", "#6a7440", "#8d8a52"), maple=True, haze=None):
    g = np.random.default_rng(seed)
    d = br.Dabs()
    if maple:
        for (x, y, hh, kind) in ((1988, 850, 118, "crimson"), (1904, 846, 76, "scarlet"), (2040, 836, 96, "orange"),
                                 (1500, 1040, 56, "rust"), (1290, 1130, 70, "amber"), (1600, 925, 40, "olive")):
            tree(d, kind, x, y, hh, grade, g, lx=-1, haze=haze, light=0.8)
    d.paint(layer)
    for (x, y, L, n) in ((1440, 1062, 46, 18), (1508, 1016, 40, 14), (1556, 946, 34, 12), (1650, 910, 52, 22),
                         (1716, 866, 38, 16), (1880, 842, 44, 18), (1304, 1112, 50, 18), (1420, 1052, 34, 10),
                         (1980, 808, 38, 12), (1840, 1010, 62, 24), (1640, 1090, 58, 20), (1390, 1146, 64, 24),
                         (1760, 1128, 70, 26), (1930, 1050, 66, 22)):
        N.grass_tuft(layer, x, y, L, n, grass, seed + int(x), spread=1.1, bend=g.uniform(-0.3, 0.1), width=2.6)
    for (x, y, a, L) in ((1560, 1000, 2.7, 90), (1590, 1010, 2.2, 74), (1880, 900, 0.5, 70), (1474, 1094, 3.0, 66),
                         (1700, 1060, -2.4, 60)):
        N.fern(layer, x, y, a, L, grass, seed + int(x * 3))


def paint_cedar(w=2048, h=1152, bark=None, foliage=N.CEDAR_DAWN, rope_pal=("#6c6070", "#93879a", "#b9aebc", "#2c2434"),
                paper=("#d3cfe0", "#a29cba"), rock=None, grade=None, seed=5, lx=-1.0, door=True, haze=None):
    """Returns (back_foliage, trunk_and_cliff, front_foliage) RGBA layers."""
    bark = bark or N.BARK_DAWN
    rock = rock or N.ROCK_DAWN
    grade = grade or Grade(mul=(0.55, 0.60, 0.80), shadow_tint="#161c3c", shadow_amt=0.4, sat=0.65)
    g = np.random.default_rng(seed)
    back = new_layer(h, w)
    d = br.Dabs()
    dim = [mix(hexc(c), hexc(foliage[0]), 0.35) for c in foliage]
    for (x, y, rx, ry) in BACK_PADS:
        N.foliage_pad(d, x, y, rx, ry, dim, g, lx=lx, droop=0.35)
    d.paint(back)

    main = new_layer(h, w)
    paint_cliff(main, rock, grade, seed=seed + 60)
    for i, (spine, wid) in enumerate(LIMBS):
        N.trunk(main, spine, wid, bark, seed=seed + 10 + i, lx=lx, twist=0.7, moss=0.35, furrow=1.25)
    # bare, weathered stubs
    jin = dict(bark)
    jin.update(deep=bark["mid"], mid=bark["light"], light=bark["rim"])
    N.trunk(main, [(1650, 500), (1560, 470), (1512, 432), (1496, 388)], [52, 32, 15, 3], jin, seed=seed + 30, lx=lx,
            moss=0.0, twist=0.4, furrow=1.6)
    N.trunk(main, [(1540, 468), (1500, 482), (1452, 470)], [18, 9, 2], jin, seed=seed + 31, lx=lx, moss=0.0)
    # roots gripping the rock
    for i, (spine, wid) in enumerate((
            ([(1790, 900), (1664, 960), (1546, 1004), (1470, 1060), (1428, 1130)], [150, 82, 48, 26, 8]),
            ([(1806, 930), (1744, 1040), (1696, 1112), (1690, 1190)], [180, 92, 56, 34]),
            ([(1850, 930), (1948, 918), (2006, 962), (2086, 972)], [160, 76, 46, 26]),
            ([(1760, 950), (1636, 1030), (1602, 1096), (1540, 1140), (1510, 1180)], [96, 52, 32, 20, 8]),
            ([(1840, 960), (1860, 1060), (1932, 1122), (1946, 1190)], [120, 62, 40, 22]))):
        N.trunk(main, spine, wid, bark, seed=seed + 20 + i, lx=lx, twist=0.5, moss=0.7, furrow=1.1)
    N.trunk(main, TRUNK, TRUNK_W, bark, seed=seed, lx=lx, twist=1.35, moss=0.55, furrow=1.0, rough=1.1)
    N.knot(main, 1736, 566, 8, 17, bark, seed + 40, ang=-0.2)
    N.knot(main, 1560, 232, 6, 11, bark, seed + 42, ang=0.4)
    cliff_plants(main, grade, seed=seed + 70, haze=haze,
                 maple=True)
    if door:
        paint_door(main, HOLLOW[0], HOLLOW[1], 1.0, bark, seed + 50)
    # the sacred rope
    shadow = new_layer(h, w)
    br.stroke(shadow, catmull([(x, y + 22) for x, y in ROPE], samples=20), 40, hexc("#0c0a14"), opacity=0.55, soft=9,
              bristle=0.2, dry=0, seed=1, taper=(0.05, 0.05))
    shadow *= (main[..., 3:4] > 0.5)
    over_rgba(main, shadow)
    N.rope(main, ROPE, 38, seed + 80, pal=rope_pal)
    for (x, y, L, wid) in ((1578, 688, 74, 20), (1826, 706, 66, 18), (1704, 738, 88, 22)):
        N.straw_tassel(main, x, y, L, wid, seed + int(x), pal=rope_pal[:3], sway=0.03)

    front = new_layer(h, w)
    d = br.Dabs()
    for (x, y, rx, ry) in FRONT_PADS:
        N.foliage_pad(d, x, y, rx, ry, foliage, g, lx=lx, droop=0.35)
    d.paint(front)
    return back, main, front


def paint_shide(layer, sway=0.0, paper=("#d3cfe0", "#a29cba"), line="#463a52", phase=0):
    for (x, y, unit, i) in SHIDE_AT:
        N.shide(layer, x, y, unit, sway=sway * (1.0 + 0.3 * math.sin(i * 2.1 + phase)) + 0.03 * math.sin(phase * 1.3 + i * 1.9),
                paper=paper[0], shade=paper[1], line=line, seed=i)
    return layer


def paint_door(layer, x, y, scale, bark, seed):
    """The hollow's mouth: a dark almond rimmed with rolled bark."""
    g = np.random.default_rng(seed)
    deep, mid, light, rim = [hexc(bark[k]) for k in ("deep", "mid", "light", "rim")]
    t = np.linspace(0, 2 * math.pi, 64, endpoint=False)

    def ring(f, dy=0.0):
        r = np.stack([np.cos(t) * 33 * f, np.sin(t) * 51 * f + dy], 1) * scale
        r += np.stack([np.sin(t * 3 + 1) * 2.5, np.cos(t * 5) * 2.0], 1) * scale
        c, s = math.cos(-0.18), math.sin(-0.18)
        return r @ np.array([[c, s], [-s, c]]) + (x, y)

    h, w = layer.shape[:2]
    for f, col in ((1.42, deep * 0.9), (1.28, light), (1.13, mid), (1.0, deep * 0.55), (0.80, deep * 0.32)):
        m = poly_mask(h, w, [ring(f)])
        a = m[..., None]
        layer[..., :3] = layer[..., :3] * (1 - a) + col * a * np.maximum(layer[..., 3:4], a)
        layer[..., 3] = np.maximum(layer[..., 3], m)
    pts = ring(1.34)
    for k in range(5):
        seg = pts[(k * 13) % 64: (k * 13) % 64 + 15]
        if len(seg) > 3:
            br.stroke(layer, seg, 5 * scale, rim if k in (2, 3) else light * 1.05, opacity=0.8, bristle=0.5, dry=0.3,
                      seed=seed + k)
    br.stroke(layer, ring(1.05)[38:60], 4 * scale, deep * 0.4, opacity=0.9, bristle=0.2, dry=0.1, seed=seed)
