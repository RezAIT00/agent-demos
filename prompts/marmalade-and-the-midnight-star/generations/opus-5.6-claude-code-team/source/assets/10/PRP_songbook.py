"""10. An open book of carols, 0.25 wide, 0.16 tall. Origin = middle of the lower edge of the spine, where the paws hold it. The covers face -Y (the audience), the pages +Y (the singer).
Cloth covers with a gold frame and a gold star on the front, a rounded spine, a block of pages."""
import math

import numpy as np

import kit10 as k10

SLOPE = math.atan2(0.035, 0.120)                               # each half leans back from the spine by this much


def on_cover(s, u, z, out=0.0):
    """A point on the outside of cover s: u metres from the spine, z up, `out` metres towards the audience."""
    c, n = math.cos(SLOPE), math.sin(SLOPE)
    return s * (0.006 + u * c) + s * out * n, u * n - out * c, z


def slab(k, name, s, u0, u1, z0, z1, y0, y1, mat):
    """A block that lies on cover s, from y0 to y1 metres in front of it (negative = behind)."""
    v = [on_cover(s, u, z, o) for o in (y0, y1) for u, z in ((u0, z0), (u1, z0), (u1, z1), (u0, z1))]
    f = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    k.add(name, v, [q if s < 0 else q[::-1] for q in f], mat)


def build(quality):
    p = k10.Prop("PRP_songbook")
    k = p.kit()
    red, paper, gold, ink = k.mat("cover", k10.RED, rough=0.6, noise=0.06), k.mat("paper", "#F2E8D2", rough=0.9), k.mat("gold", "#D8A648", rough=0.3, metal=1.0), k.mat("ink", "#3A2E2A", rough=0.9)
    for s in (-1, 1):
        k.box(f"cover{s}", on_cover(s, 0.060, 0.080, -0.0025), (0.122, 0.005, 0.160), red, bevel=0.0020, yaw=s * SLOPE)
        slab(k, f"block{s}", s, 0.0, 0.113, 0.006, 0.154, -0.005, -0.013, paper)                     # the edges of the pages, seen from below and from the side
        k.patch(f"pages{s}", lambda u, v, s=s: (s * (0.002 + u * 0.110), 0.035 * u + 0.010 + 0.012 * (1 - (2 * u - 1) ** 2), 0.006 + v * 0.148), 8, 2, paper, flip=s > 0)
        for r in range(5):
            k.patch(f"staff{s}{r}", lambda u, v, s=s, r=r: (s * (0.018 + u * 0.078), 0.035 * (0.15 + 0.7 * u) + 0.0105 + 0.012 * (1 - (2 * (0.15 + 0.7 * u) - 1) ** 2) + 0.0015, 0.026 + r * 0.026 + v * 0.005), 6, 1, ink, flip=s > 0)
        a, b, c, d, w = 0.012, 0.108, 0.012, 0.148, 0.0028                                            # a gold line round each cover
        for i, (u0, u1, z0, z1) in enumerate(((a, b, c, c + w), (a, b, d - w, d), (a, a + w, c + w, d - w), (b - w, b, c + w, d - w))):
            slab(k, f"line{s}{i}", s, u0, u1, z0, z1, 0.0, 0.0008, gold)
    k.tube("spine", [(0, 0.001, 0.002), (0, 0.001, 0.080), (0, 0.001, 0.158)], [0.0095] * 3, red, seg={"proxy": 8, "mid": 14, "hero": 24}[quality], squash=0.55, up=(0, 1, 0), round=0.15)
    for z in (0.030, 0.130):
        k.tube(f"rib{z}", [(0, 0.001, z - 0.0018), (0, 0.001, z + 0.0018)], [0.0102] * 2, gold, seg={"proxy": 8, "mid": 14, "hero": 24}[quality], squash=0.58, up=(0, 1, 0), round=0.2)
    ring = [(0.060 + r * math.sin(t), 0.080 + r * math.cos(t)) for i in range(10) for r, t in [((0.031, 0.0135)[i % 2], math.pi * i / 5)]]      # the star, a little raised in the middle
    v = [on_cover(1, u, z, 0.0004) for u, z in ring] + [on_cover(1, u, z, 0.0016) for u, z in ring] + [on_cover(1, 0.060, 0.080, 0.0055)]
    f = [q for i in range(10) for j in [(i + 1) % 10] for q in ((i, j, j + 10, i + 10), (i + 10, j + 10, 20))]
    k.add("star", v, f, gold)
    p.mesh(k, "body", smooth=False)
    return p.col
