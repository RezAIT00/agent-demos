"""Paints the card on Marmalade's windowsill (SH150B): a crayon drawing by Pip, he and Marmalade hand in hand under the star.   python assets/05/tools/pipcard.py  -> assets/05/tex/pipcard_v1.png"""
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter

W, H, S = 760, 1080, 2                                             # finished size, supersampling of the strokes
r = np.random.default_rng(12)
grain = gaussian_filter(r.random((H, W)), 0.8) + 0.6 * gaussian_filter(r.random((H, W)), 2.2)
grain = (grain - grain.min()) / np.ptp(grain)
lo, hi = np.quantile(grain, (0.04, 0.96))
grain = np.clip((grain - lo) / (hi - lo), 0, 1)
img = np.ones((H, W, 3)) * (1.0, 0.965, 0.90)
rgb = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def lay(mask, c, press):
    """Wax on paper: it sticks to the high places of the grain first."""
    global img
    a = np.clip((mask * press * 1.55 - grain * 0.85) * 3.2, 0, 1) * np.clip(mask * 1.5, 0, 1) * 0.94
    img = img * (1 - a[..., None]) + rgb(c) * a[..., None]


def strokes(lines, wide, c, press=0.85, clip=None):
    m = Image.new("L", (W * S, H * S), 0)
    d = ImageDraw.Draw(m)
    for P in lines:
        P = np.asarray(P, float)
        u = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
        t = np.linspace(0, u[-1], max(3, int(u[-1] / 6)))
        Q = np.stack([np.interp(t, u, P[:, 0]), np.interp(t, u, P[:, 1])], 1)
        Q += np.stack([gaussian_filter(r.normal(size=len(t)), 5, mode="nearest") * 5.5 for _ in (0, 1)], 1)       # a small paw
        Q *= S
        w = int(wide * S)
        d.line([tuple(q) for q in Q], fill=255, width=w, joint="curve")
        for q in Q[:: max(1, len(Q) // 200)]:
            d.ellipse([q[0] - w / 2, q[1] - w / 2, q[0] + w / 2, q[1] + w / 2], fill=255)
    a = np.asarray(m.resize((W, H), Image.LANCZOS), float) / 255
    if clip is not None:
        a = a * clip
    lay(gaussian_filter(a, 0.6), c, press)


def area(poly, soft=5):
    m = Image.new("L", (W, H), 0)
    ImageDraw.Draw(m).polygon([tuple(p) for p in poly], fill=255)
    return np.clip(gaussian_filter(np.asarray(m, float) / 255, soft) * 1.6 - 0.25, 0, 1)


def scribble(poly, c, angle, gap, wide, press=0.72):
    """Fills a shape with one long zigzag."""
    P, t = np.asarray(poly, float), math.radians(angle)
    n, u = np.array((-math.sin(t), math.cos(t))), np.array((math.cos(t), math.sin(t)))
    a0, a1, b0, b1 = (P @ n).min(), (P @ n).max(), (P @ u).min(), (P @ u).max()
    Z = [n * a + u * ((b0 if i % 2 else b1) + r.normal() * 6) for i, a in enumerate(np.arange(a0, a1, gap))]
    if len(Z) > 1:
        strokes([Z], wide, c, press, area(P))


ring = lambda x, y, a, b=None, k=26: [(x + a * math.cos(q), y + (b or a) * math.sin(q)) for q in np.linspace(0, 2 * math.pi, k)]
star = lambda x, y, R, q=0.45: [(x + (R if i % 2 == 0 else R * q) * math.sin(i * math.pi / 5), y - (R if i % 2 == 0 else R * q) * math.cos(i * math.pi / 5)) for i in range(11)]

# sky: two blues, laid across each other
sky = [(0, 0), (W, 0), (W, 760), (W * 0.62, 712), (W * 0.3, 742), (0, 700)]
scribble(sky, "#2E6FE0", 62, 17, 19, 0.80)
scribble(sky, "#1F3FB4", 118, 34, 16, 0.62)
scribble([(0, 0), (W, 0), (W, 210), (0, 260)], "#5A3BC0", 20, 30, 16, 0.55)
# snow: the paper, with a line and a little blue
strokes([[(0, 706), (W * 0.3, 744), (W * 0.62, 716), (W, 764)]], 10, "#7FB4F0")
scribble([(0, 960), (W, 900), (W, H), (0, H)], "#BFD8F8", 8, 40, 14, 0.5)
# the tree
T = 585
for y0, y1, w in ((395, 545, 95), (490, 660, 130), (595, 800, 165)):
    p = [(T, y0), (T + w, y1), (T - w, y1)]
    img = img * (1 - 0.85 * area(p, 3)[..., None]) + np.array((0.98, 0.95, 0.88)) * 0.85 * area(p, 3)[..., None]
    scribble(p, "#0FA05A", 4, 14, 17, 0.88)
    strokes([p + p[:1]], 8, "#0B6E45")
strokes([[(T - 4, 800), (T - 4, 860)], [(T + 14, 800), (T + 14, 860)]], 18, "#8A4B2A")
for i, (x, y) in enumerate(((T - 30, 520), (T + 34, 500), (T - 70, 635), (T + 6, 612), (T + 76, 630), (T - 105, 765), (T - 40, 730), (T + 30, 755), (T + 108, 765))):
    strokes([ring(x, y, 7, k=9)], 14, ("#F02A3C", "#FFD21E", "#FF5FB4", "#22C6D8")[i % 4], 1.0)
# the star
p = star(385, 175, 118)
img = img * (1 - area(p, 3)[..., None]) + np.array((1.0, 0.95, 0.70)) * area(p, 3)[..., None]
scribble(p, "#FFC81E", 40, 13, 16, 1.0)
strokes([p], 10, "#F59A12", 0.95)
strokes([[(385 + math.cos(a) * 142, 175 + math.sin(a) * 142), (385 + math.cos(a) * (180 + 26 * (i % 2)), 175 + math.sin(a) * (180 + 26 * (i % 2)))] for i, a in enumerate(np.linspace(0, 2 * math.pi, 14, endpoint=False) + 0.2)], 10, "#FFD84A", 1.0)
for x, y in ((90, 120), (190, 330), (640, 110), (690, 290), (70, 420), (500, 360)):
    strokes([ring(x, y, 5, k=8)], 11, "#FFFFFF", 1.1)


def body(poly, c, line, angle, gap=13, wide=16):
    global img
    a = area(poly, 3)[..., None]
    img = img * (1 - a) + np.array((1.0, 0.965, 0.90)) * a
    scribble(poly, c, angle, gap, wide, 0.95)
    strokes([list(poly) + [poly[0]]], 9, line, 0.95)


# Marmalade: big, coat green, hat red
M = 235
strokes([[(M - 88, 900), (M - 150, 880), (M - 175, 800), (M - 140, 750)]], 26, "#FF8A1E", 1.0)                      # tail
body([(M - 62, 690), (M + 62, 690), (M + 98, 945), (M - 98, 945)], "#12905A", "#0B5C3E", 78)
strokes([[(M - 45, 950), (M - 48, 1000)], [(M + 45, 950), (M + 48, 1000)]], 34, "#FF8A1E", 1.0)
strokes([[(M - 70, 740), (M - 128, 700)], [(M + 66, 742), (M + 150, 822)]], 28, "#12905A", 1.0)
strokes([ring(M - 136, 692, 9, k=9), ring(M + 158, 830, 9, k=9)], 18, "#FFF2DC", 1.1)
for s in (-1, 1):
    body([(M + s * 118, 490), (M + s * 112, 385), (M + s * 40, 440)], "#FF8A1E", "#C9560C", 60 * s)
body(ring(M, 580, 132, 118), "#FF8A1E", "#C9560C", 25)
a = area(ring(M, 632, 62, 44), 4)[..., None]
img = img * (1 - a) + np.array((1.0, 0.97, 0.90)) * a
body([(M - 105, 500), (M - 70, 408), (M, 385), (M + 70, 408), (M + 105, 500)], "#F0263A", "#B0122A", 86)
strokes([[(M - 112, 506), (M, 488), (M + 112, 506)]], 26, "#FFF4E2", 1.15)
strokes([ring(M, 376, 12, k=10)], 24, "#FFF4E2", 1.15)
for s in (-1, 1):
    img = img * (1 - area(ring(M + s * 48, 572, 25, 30), 3)[..., None]) + np.array((1.0, 1.0, 0.97)) * area(ring(M + s * 48, 572, 25, 30), 3)[..., None]
    strokes([ring(M + s * 48, 572, 15, 19, 12)], 13, "#1FA05A", 1.1)
    strokes([ring(M + s * 48, 573, 6, k=8)], 13, "#20120C", 1.2)
    strokes([[(M + s * 70, 628), (M + s * 158, 612)], [(M + s * 70, 645), (M + s * 155, 652)]], 5, "#5A2A12", 1.0)
strokes([[(M - 10, 618), (M + 10, 618), (M, 630), (M - 10, 618)]], 9, "#F0508C", 1.2)
strokes([[(M + e * 23 + 23 * math.cos(q), 634 + 25 * math.sin(q)) for q in np.linspace(math.pi, 0, 12)] for e in (-1, 1)], 8, "#5A2A12", 1.1)
# Pip: small, great ears, hat blue with a bobble
Q = 440
strokes([[(Q + 38, 960), (Q + 90, 975), (Q + 120, 930)]], 8, "#F08AA8", 1.0)
body([(Q - 34, 870), (Q + 34, 870), (Q + 48, 985), (Q - 48, 985)], "#7E8CC8", "#4C5890", 84, 11, 14)
strokes([[(Q - 34, 890), (Q - 72, 842)], [(Q + 34, 890), (Q + 78, 850)]], 16, "#F2B21E", 1.1)
for s in (-1, 1):
    body(ring(Q + s * 60, 775, 40, k=16), "#A9ADBC", "#6A6E82", 40, 12, 14)
    strokes([ring(Q + s * 60, 777, 14, k=10)], 18, "#FFB0C8", 1.0)
body(ring(Q, 820, 58, 52, 20), "#B4B8C8", "#6A6E82", 15, 12, 14)
body([(Q - 46, 790), (Q - 26, 738), (Q + 26, 738), (Q + 46, 790)], "#2A62E8", "#173A9C", 86, 11, 14)
strokes([ring(Q, 724, 9, k=9)], 18, "#FFFFFF", 1.2)
for s in (-1, 1):
    strokes([ring(Q + s * 20, 815, 4, k=7)], 10, "#20120C", 1.2)
strokes([ring(Q, 834, 4, k=7)], 11, "#F0508C", 1.2)
strokes([[(Q + 19 * math.cos(q), 842 + 17 * math.sin(q)) for q in np.linspace(math.pi, 0, 12)]], 6, "#5A2A12", 1.1)
# a heart between them, and his name: a paw as small as a pea
hx, hy = 372, 700
strokes([[(hx + 1.5 * 16 * math.sin(t) ** 3, hy - 1.5 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))) for t in np.linspace(0, 2 * math.pi, 30)]], 17, "#F0263A", 1.15)
for dx, dy, k in ((0, 0, 7), (-13, -14, 3), (-4, -20, 3), (6, -20, 3), (14, -13, 3)):
    strokes([ring(690 + dx, 1040 + dy, k, k=8)], 7, "#4C5890", 1.1)

out = Path(__file__).resolve().parents[1] / "tex" / "pipcard_v1.png"
Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(out)
print(out)
