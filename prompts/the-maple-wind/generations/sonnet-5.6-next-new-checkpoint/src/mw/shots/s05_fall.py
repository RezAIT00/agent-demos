"""Shot 5, The Fall (0:25-0:32).  Tumbling past the cliff; the eyes open; the
membrane snaps out; the fall turns into the first glide; one beat of stillness."""
import math

import cv2
import numpy as np

from .. import brush as br
from ..bg import cedar as C
from ..bg import nature as N
from ..bg import crag, glow as GL, overhead, sky as skylib
from ..bg import terrain as T
from ..bg import valley as VL
from ..bg.trees import Grade, tree
from ..cel import Cel
from ..comp import cam, ease, glow, keys, rim, smoothstep
from ..config import FPS, H, W, seed_of
from ..core import blur, catmull, fbm, fnoise1, hexc, new_layer, over, over_rgba, smooth
from ..flyers import draw as draw_flyers, make as make_flyers, wind_lines
from ..fx import glint, speed_lines
from ..hero.glide import render_glide, view_matrix
from ..hero.head import Face
from ..hero.palette import BACKLIT, SKY_GLIDE, SUNRISE
from ..hero.parts import Ink
from ..hero.poses import render, sitting, tumbling
from . import s08_valley as S8

# cuts, seconds from the start of the shot
CLOSE1 = 0.70
UPWARD = 1.35
EYES = 2.05
OPEN = 2.15
CROUCH = 2.75
SNAP = 2.95
KITE = 3.40
ASTONISHED = 4.25
BELOW = 4.95
STILL = 5.75

R = math.radians


# ------------------------------------------------------------------ painting
def edge_x(y):
    y = np.asarray(y, np.float64)
    return 1000 + fnoise1(y, 5101, 1 / 520.0) * 190 + fnoise1(y, 5102, 1 / 95.0) * 52 + fnoise1(y, 5103, 1 / 24.0) * 10


def edge_strip(wall):
    """The cliff's outer corner, as an RGBA strip that can pan past the sky."""
    h = wall.shape[0]
    w = 1500
    ys = np.arange(h)
    ex = edge_x(ys).astype(np.float32)
    xs = np.arange(w, dtype=np.float32)[None, :]
    d = ex[:, None] - xs                        # distance inside the edge
    a = np.clip(d + 0.5, 0, 1)
    col = wall[:, :w].copy()
    lit = hexc("#ffcc90")
    band = np.clip((18.0 + fnoise1(ys, 5104, 1 / 40.0)[:, None] * 30 - d) / 5.0, 0, 1).astype(np.float32)
    band *= np.clip(0.55 + fnoise1(ys, 5106, 1 / 130.0)[:, None] * 0.9, 0, 0.74).astype(np.float32)
    wide = np.clip(1.0 - d / 210.0, 0, 1) ** 1.6 * 0.38
    k = np.maximum(band, wide)[..., None]
    col = col + (lit - col) * k
    line = np.clip(4.0 - d, 0, 1) * 0.8
    col = col + (hexc("#3a2048") - col) * line[..., None]
    layer = np.dstack([col * a[..., None], a]).astype(np.float32)
    g = np.random.default_rng(5105)
    grade = Grade(mul=(1.02, 0.86, 0.82), shadow_tint="#2a1850", shadow_amt=0.40, light_tint="#ffc060", light_amt=0.44,
                  sat=1.12)
    y = 40.0
    while y < h - 60:
        x = float(edge_x(y)) - g.uniform(14, 40)
        kind = str(g.choice(["pine", "crimson", "scarlet", "orange", "ginkgo"], p=[0.32, 0.24, 0.2, 0.14, 0.10]))
        jut_pine(layer, x, y, g.uniform(110, 200), g, kind)
        y += g.uniform(190, 480)
    return np.clip(layer, 0, 1)


PADS = dict(pine=("#1c2440", "#33524c", "#9c9444"), crimson=("#5c143c", "#b4242c", "#ff7040"),
            scarlet=("#78202c", "#d84420", "#ffa038"), orange=("#7c3020", "#d46c20", "#ffc040"),
            ginkgo=("#8c5c18", "#e0a820", "#ffe860"))


def jut_pine(layer, x, y, size, g, kind="pine"):
    """A gnarled tree gripping the corner and reaching out over the drop."""
    lh, lw_ = layer.shape[:2]
    cel = Cel(x - size * 0.3, y - size * 1.1, size * 1.7, size * 1.5, ss=2)
    p0 = np.array((x - size * 0.30, y + size * 0.30))          # deep in a crevice
    mid = np.array((x + size * g.uniform(0.18, 0.30), y - size * g.uniform(-0.02, 0.08)))
    tip = np.array((x + size * g.uniform(0.50, 0.74), y - size * g.uniform(0.30, 0.52)))
    trunk = catmull(np.array([p0, mid, (mid + tip) / 2 + (size * g.normal(0, 0.06), -size * 0.10), tip]), False, 16)
    widths = np.linspace(size * 0.19, size * 0.028, len(trunk)) * (1 + 0.14 * np.sin(np.linspace(0, 17, len(trunk))))
    widths *= np.clip(0.04 + np.arange(len(trunk)) / (len(trunk) * 0.30), 0, 1) ** 0.8    # thins into the rock
    # roots clawing into the rock
    for k in range(4):
        q = p0 + np.array((-size * g.uniform(0.06, 0.20), size * g.uniform(-0.16, 0.24)))
        b = trunk[len(trunk) // 5]
        root = catmull(np.array([b, (b + q) / 2 + g.normal(0, size * 0.04, 2), q + (-size * 0.12, 0.0)]), False, 10)
        cel.stroke_var(root, np.linspace(size * 0.075, 1.0, len(root)), hexc("#3a2040"), 0.96)
    cel.stroke_var(trunk, widths + 3.0, hexc("#24123a"))
    cel.stroke_var(trunk, widths, hexc("#563850"))
    cel.stroke_var(trunk + (0.5, -size * 0.036), widths * 0.30, hexc("#b87c68"), 0.9)
    for k in range(9):
        j = int(g.integers(2, len(trunk) - 8))
        seg = trunk[j:j + 7] + (0.0, g.uniform(-0.34, 0.3) * widths[j])
        cel.stroke_var(seg, np.sin(np.linspace(0.2, 2.9, len(seg))) * size * 0.012, hexc("#2c1636"), 0.75)
    pads = []
    for j, side in ((len(trunk) - 1, 0), (int(len(trunk) * 0.52), -1), (int(len(trunk) * 0.74), 1),
                    (int(len(trunk) * 0.88), -1)):
        p = trunk[j]
        q = p + np.array((size * (0.05 + 0.18 * (side == 1)) + g.normal(0, size * 0.05),
                          -size * (0.06 + 0.17 * (side == -1)) + size * 0.10 * (side == 1)))
        cel.stroke_var(catmull(np.array([p, (p + q) / 2 + (0, -size * 0.05), q]), False, 8),
                       np.linspace(size * 0.045, size * 0.014, 17), hexc("#3c2040"))
        pads.append((q, size * g.uniform(0.32, 0.46)))
    y0, x0 = int(cel.y0), int(cel.x0)
    m = cel.rgba()
    ay, ax = max(0, -y0), max(0, -x0)
    by, bx = min(m.shape[0], lh - y0), min(m.shape[1], lw_ - x0)
    if by > ay and bx > ax:
        sub = layer[y0 + ay:y0 + by, x0 + ax:x0 + bx]
        sub[:] = m[ay:by, ax:bx] + sub * (1 - m[ay:by, ax:bx, 3:4])
    d = br.Dabs()
    pine = kind == "pine"
    shape = br.NEEDLE if pine else (br.GINKGO if kind == "ginkgo" else br.MAPLE)
    for (cx, cy), r in sorted(pads, key=lambda it: it[0][1]):
        r = r * (1.0 if pine else 1.06)
        for lvl, (col, dy, sz) in enumerate(zip(PADS[kind], (0.07, -0.02, -0.12), (1.0, 0.84, 0.52))):
            n = int(84 * sz)
            ry = r * (0.11 if pine else 0.22)
            d.add(cx + g.normal(lvl * size * 0.025, r * 0.46 * sz, n), cy + dy * r + g.normal(0, ry, n),
                  g.uniform(0.14, 0.30, n) * r * (1.0 if pine else 0.8),
                  g.uniform(0.05, 0.10, n) * r * (1.0 if pine else 2.0), hexc(col),
                  angle=g.normal(-0.1, 0.5, n) if pine else g.uniform(0, 6.28, n), shape=shape, hard=0.85, g=g)
    d.paint(layer)


def sky_up(seed=5200):
    """Straight up past the cliff: deep morning blue and a few lit clouds."""
    img = skylib.sky(H, W, [(0.0, "#2a4a9c"), (0.40, "#5a80c8"), (0.72, "#a8bce4"), (0.90, "#f0d0c4"),
                            (1.0, "#ffe4bc")], seed=seed, strokes=900)
    skylib.cirrus(img, seed + 1, 16, hexc("#f4e4e8"), 80, 620, opacity=0.5, slant=-0.25)
    rgb = img[..., :3]
    for i, (cx, cy, wd, ht) in enumerate(((1730, 360, 520, 170), (1180, 780, 400, 110), (1900, 960, 600, 190),
                                          (260, 260, 360, 90))):
        cl = skylib.cumulus(W, H, cx, cy, wd, ht, seed + 10 + i, hexc("#fff6e0"), hexc("#e8ccd4"), hexc("#9c94c8"),
                            rim=hexc("#fffcee"), light=(0.8, -0.5), soft=1.3, opacity=0.92)
        rgb[:] = cl[..., :3] + rgb * (1 - cl[..., 3:4])
    glow(rgb, 2060, 120, 620, hexc("#ffe4a8"), 0.55)
    return np.clip(rgb, 0, 1)


# the brink as seen from below: a broken crest of buttresses, never a level line
CREST_X = (-80, 90, 175, 235, 305, 372, 438, 505, 566, 628, 688, 742, 795, 848, 910, 2200)
CREST_Y = (352, 322, 262, 290, 232, 264, 250, 206, 238, 270, 252, 282, 268, 306, 330, 330)


def crest(x):
    x = np.asarray(x, np.float64)
    flat = x.ravel()
    y = np.interp(flat, CREST_X, CREST_Y)
    y = y + fnoise1(flat, 5701, 1 / 30.0) * 8 + fnoise1(flat, 5707, 1 / 8.0) * 3
    return y.reshape(x.shape)


def lip(seed=5300):
    """The brink far above: crags, shrubs, pines and the old cedar leaning out."""
    layer = new_layer(H, W)
    g = np.random.default_rng(seed)
    haze = hexc("#8c8cc8")
    grade = Grade(mul=(0.86, 0.78, 0.86), shadow_tint="#241c54", shadow_amt=0.40, light_tint="#ffc468", light_amt=0.42)
    kinds = ["pine", "crimson", "scarlet", "orange", "olive", "cedar"]
    # the wood standing on the crest, in clumps with sky between them
    d = br.Dabs()
    for cx, n, tall in ((104, 9, 26), (186, 12, 46), (300, 14, 54), (392, 7, 30), (500, 17, 58), (590, 8, 34),
                        (668, 6, 28), (800, 7, 40), (858, 4, 24)):
        for i in range(n):
            x = cx + g.normal(0, 24)
            y = float(crest(x)) + g.uniform(2, 12)
            tree(d, str(g.choice(kinds)), x, y, tall * g.uniform(0.45, 1.12), grade, g, lx=1.0, haze=haze, fog=0.2)
    d.paint(layer)
    # one ragged mass of rock under the whole crest, so the line breaks like stone
    xs_ = np.arange(92.0, 806.0, 11.0)
    upper = np.stack([xs_ + g.normal(0, 2.0, len(xs_)), crest(xs_) + 7 + g.normal(0, 3.0, len(xs_))], 1)
    lower = np.stack([xs_[::-4], crest(xs_[::-4]) + 30 + g.uniform(-6, 46, len(xs_[::-4]))], 1)
    brow = new_layer(H, W)
    N.rocks(brow, np.concatenate([upper, lower]),
            dict(deep="#46356a", mid="#79618a", light="#b08a98", top="#f2c4a0", moss="#4c5c5c", moss_l="#9c9460"),
            seed=seed + 40, facets=90, moss=0.55, lx=1.0, crack=0.8)
    brow *= np.clip(1.0 - (np.arange(H, dtype=np.float32)[:, None, None] - crest(np.arange(W))[None, :, None]
                           - 22.0) / 34.0, 0, 1).astype(np.float32)               # its foot melts into the face
    over_rgba(layer, brow)
    d = br.Dabs()
    for i in range(34):                 # small trees rooted among the stones
        x = g.uniform(110, 790)
        tree(d, str(g.choice(kinds)), x, float(crest(x)) + g.uniform(10, 24), g.uniform(10, 22), grade, g, lx=1.0,
             haze=haze, fog=0.2)
    d.paint(layer)
    # home: the same old cedar, seen from the other side and already far away
    parts = C.paint_cedar(W, H)
    tree_ = new_layer(H, W)
    for part_ in parts:
        over_rgba(tree_, part_)
    tree_ = tree_[:, ::-1].copy()
    s = 0.205
    base = (W - 1 - 1760.0, 1060.0)          # where the roots grip, after mirroring
    hx, hy = 724.0, float(crest(724.0)) + 8.0
    M = np.float32([[s, 0, hx - s * base[0]], [0, s, hy - s * base[1]]])
    small = cv2.warpAffine(cv2.GaussianBlur(tree_, (0, 0), 1.6), M, (W, H), flags=cv2.INTER_LINEAR)
    # the old painting ran off its canvas: break those edges up raggedly
    xs, ys = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    rag = (fbm(H, W, 10, seed + 3, 3) - 0.5).astype(np.float32) * 22.0
    keep = np.clip((hy + 8 - ys + rag) / 6.0, 0, 1)
    trunkish = np.clip((ys - (hy - 70)) / 30.0, 0, 1)
    keep *= 1.0 - trunkish * (1.0 - np.clip((xs - (hx - 46) + rag) / 9.0, 0, 1))
    keep *= np.clip((xs - (hx - 58) + rag * 0.6) / 7.0, 0, 1)
    small = small * keep[..., None]
    a = small[..., 3:4]
    col = small[..., :3] / np.maximum(a, 1e-4)
    col = col * 1.5 + 0.05
    col = col + (haze - col) * 0.24
    rgba = np.dstack([np.clip(col, 0, 1) * a, a]).astype(np.float32)
    rim(rgba, (1.0, -0.4), hexc("#ffcf8c"), width=3.0, strength=0.85, soft=0.5)
    over_rgba(layer, rgba)
    # the crown, rounded off above the trunk
    d = br.Dabs()
    top = hy - 1060.0 * s
    for (cx, cy, rx, ry) in ((704, top + 4, 48, 17), (772, top - 8, 56, 20), (850, top + 6, 52, 16), (906, top + 20, 34, 12),
                             (668, top + 20, 30, 11), (810, top - 18, 34, 13)):
        for lvl, (col, dy, sz) in enumerate((("#26385c", 5, 1.0), ("#3c5c64", -1, 0.84), ("#8c8c58", -6, 0.5))):
            m = int(54 * sz)
            d.add(cx + g.normal(lvl * 4, rx * 0.40 * sz, m), cy + dy + g.normal(0, ry * 0.36, m), g.uniform(6, 13, m),
                  g.uniform(2.4, 5.0, m), hexc(col), angle=g.normal(0.1, 0.4, m), shape=br.NEEDLE, hard=0.85, g=g)
    d.paint(layer)
    # shrubs round its foot and clinging to ledges just under the crest
    d = br.Dabs()
    for i in range(18):
        x = hx + g.uniform(-62, 40)
        tree(d, str(g.choice(["scarlet", "orange", "olive", "amber", "pine"])), x, hy + g.uniform(2, 16),
             g.uniform(14, 30), grade, g, lx=1.0, haze=haze, fog=0.18)
    for cx, dy, n in ((150, 52, 6), (268, 26, 7), (352, 66, 5), (470, 34, 6), (548, 20, 7), (640, 58, 5)):
        for i in range(n):
            x = cx + g.normal(0, 18)
            tree(d, str(g.choice(["pine", "scarlet", "orange", "olive", "amber"])), x,
                 float(crest(cx)) + dy + g.normal(0, 4), g.uniform(11, 27), grade, g, lx=1.0, haze=haze, fog=0.2)
    d.paint(layer)
    return np.clip(layer, 0, 1)


def streaks(seed=5400):
    """A painted pan: everything dragged into upright streaks."""
    xs, ys = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    r = np.sqrt(((xs - W / 2) * 0.72) ** 2 + (ys - H * 0.46) ** 2)
    stops = (0, 260, 520, 760, 1100)
    cols = ("#fff6dc", "#ffd8a0", "#e8988c", "#80689c", "#323c74")
    img = np.dstack([np.interp(r, stops, [hexc(c)[k] for c in cols]) for k in range(3)]).astype(np.float32)
    g = np.random.default_rng(seed)
    n = 2600
    px, py = g.uniform(0, W, n), g.uniform(0, H, n)
    base = img[py.astype(int), px.astype(int)]
    tone = np.where(g.random(n)[:, None] < 0.5, base * 1.16 + 0.03, base * 0.82 + (0.0, 0.0, 0.06))
    d = br.Dabs()
    d.add(px, py, g.uniform(60, 330, n), g.uniform(1.5, 10, n), np.clip(tone, 0, 1), angle=math.pi / 2 + g.normal(0, 0.012, n),
          opacity=g.uniform(0.2, 0.7, n), shape=br.NEEDLE, hard=0.55, bristle=0.5, g=g)
    d.paint(img)
    return np.clip(img, 0, 1)


def stillness(seed=5500):
    """The whole valley open beneath, still brimming with mist."""
    view = T.View(cam_x=-60.0, cam_y=345.0, horizon=250.0, hfov=66.0)
    p = VL.Painter(view=view, seed=2100)
    img = VL.sky_plate()[..., :3].copy()
    nz, nx = p.land.H.shape
    g1 = fbm(nz, nx, 44, 5801, 4, cell_y=26)
    g2 = fbm(nz, nx, 12, 5802, 3, cell_y=7)
    tone = fbm(H, W, 120, 5810, 4, cell_y=34)
    # the dawn has not left the horizon yet
    yy = np.arange(H, dtype=np.float32)[:, None, None]
    warm = np.exp(-((yy - 235.0) / 120.0) ** 2) * 0.62
    img = img + (hexc("#ffd2a8") - img) * warm
    cover = np.zeros((H, W), np.float32)
    for i in range(4):
        layer, zbuf, height, wxz = p.band(i)
        wx, wz = wxz[..., 0], wxz[..., 1]
        n = p.wn(wx, wz, g1) * 0.72 + p.wn(wx + 37, wz - 61, g2) * 0.28
        streak = fbm(H, W, 150, 5803, 4, cell_y=22)
        n = np.clip((n - 0.5) * 1.5 + 0.5 + (streak - 0.5) * 0.55, 0, 1)
        hit = zbuf < 9e4
        height = np.where(hit, height, np.nan).astype(np.float32)
        dist = np.where(hit, zbuf, np.nan).astype(np.float32)
        n = np.where(hit, n, np.nan).astype(np.float32)
        for row in range(H - 2, -1, -1):
            gap = np.isnan(height[row])
            height[row][gap] = height[row + 1][gap]
            dist[row][gap] = dist[row + 1][gap]
            n[row][gap] = n[row + 1][gap]
        n = np.nan_to_num(n, nan=0.5)
        height = np.nan_to_num(height, nan=400.0).astype(np.float32)
        dist = np.nan_to_num(dist, nan=6000.0).astype(np.float32)
        before = layer[..., :3].copy()
        S8.mist(layer, height, dist, n.astype(np.float32), tone.astype(np.float32), 0.22)
        layer = np.clip(layer, 0, 1)
        misted = np.clip(np.abs(layer[..., :3] - before).sum(-1) * 1.4, 0, 1)
        a = layer[..., 3]
        img = layer[..., :3] + img * (1 - a[..., None])
        cover = misted * a + cover * (1 - a)
    # level brush drags over the mist give it a painter's surface
    g = np.random.default_rng(seed)
    m = 2600
    px, py = g.uniform(0, W, m * 3), g.uniform(300, H, m * 3)
    keep = cover[py.astype(int), px.astype(int)] > 0.75
    px, py = px[keep][:m], py[keep][:m]
    m = len(px)
    near = np.clip((py - 300) / 800.0, 0.1, 1)
    base = img[py.astype(int), px.astype(int)]
    lit = g.random(m)[:, None] < 0.55
    cols = np.where(lit, base + (hexc("#fffaf0") - base) * 0.75, base + (hexc("#a8b4e4") - base) * 0.55)
    d = br.Dabs()
    d.add(px, py, g.uniform(20, 110, m) * (0.35 + near), g.uniform(2, 8, m) * (0.3 + near), np.clip(cols, 0, 1),
          angle=g.normal(0, 0.035, m), opacity=g.uniform(0.16, 0.5, m), shape=br.RAGGED, hard=0.2, bristle=0.65,
          tooth=0.2, g=g)
    d.paint(img)
    # and heaps of it stand up where it breaks against the slopes
    edge = cv2.GaussianBlur(cover, (0, 0), 16.0)
    ys_, xs_ = np.nonzero((cover > 0.8) & (edge < 0.78))
    sel = ys_ > 340
    ys_, xs_ = ys_[sel], xs_[sel]
    pick = g.permutation(len(xs_))[:230]
    order = pick[np.argsort(ys_[pick])]
    d = br.Dabs()
    for j in order:
        x, y = float(xs_[j]), float(ys_[j])
        near_ = max(0.12, min(1.0, (y - 300) / 750.0))
        r = (10.0 + 52.0 * near_) * g.uniform(0.6, 1.3)
        base = img[int(y), int(x)]
        shade = base + (hexc("#a4a8e0") - base) * 0.65
        lit = base + (hexc("#fffaf2") - base) * 0.85
        d.add([x], [y + r * 0.20], r * 1.5, r * 0.46, shade, shape=br.BLOB, hard=0.35, opacity=0.62, seed=g.random(),
              extra=int(g.integers(3, 8)))
        for k in range(3):
            d.add([x + g.normal(r * 0.2, r * 0.5)], [y - r * g.uniform(0.0, 0.26)], r * g.uniform(0.5, 0.9),
                  r * g.uniform(0.24, 0.4), np.clip(base + (lit - base) * g.uniform(0.6, 1.0), 0, 1), shape=br.BLOB,
                  hard=0.55, opacity=0.72, seed=g.random(), extra=int(g.integers(3, 8)))
    ys_, xs_ = np.nonzero((cover > 0.92) & (edge > 0.93))
    sel = ys_ > 430
    ys_, xs_ = ys_[sel], xs_[sel]
    pick = g.permutation(len(xs_))[:46]
    for j in pick[np.argsort(ys_[pick])]:
        x, y = float(xs_[j]), float(ys_[j])
        near_ = max(0.12, min(1.0, (y - 300) / 750.0))
        r = (16.0 + 80.0 * near_) * g.uniform(0.5, 1.2)
        base = img[int(y), int(x)]
        d.add([x], [y + r * 0.16], r * 1.6, r * 0.34, base + (hexc("#a8ace4") - base) * 0.55, shape=br.BLOB, hard=0.2,
              opacity=0.5, seed=g.random(), extra=int(g.integers(3, 8)))
        for k in range(3):
            d.add([x + g.normal(r * 0.2, r * 0.6)], [y - r * g.uniform(0.0, 0.18)], r * g.uniform(0.5, 1.0),
                  r * g.uniform(0.18, 0.28), base + (hexc("#fffbf4") - base) * g.uniform(0.6, 0.95), shape=br.BLOB,
                  hard=0.3, opacity=0.62, seed=g.random(), extra=int(g.integers(3, 8)))
    d.paint(img)
    # low gold from the right
    xs = np.linspace(0, 1, W, dtype=np.float32)[None, :, None]
    img = img * (1.0 + (hexc("#fff0e0") - 1.0) * 0.5)
    img = 1 - (1 - img) * (1 - hexc("#ff9c50") * np.clip(xs - 0.30, 0, 1) ** 1.5 * 0.34)
    return np.clip(img, 0, 1)


def paint():
    out = {}
    wall = crag.wall()
    mixed = wall * 0.4 + crag.motion_blur_v(wall, 64) * 0.6
    out["wall"] = mixed
    soft = cv2.GaussianBlur(crag.motion_blur_v(wall, 300), (0, 0), 7)
    out["soft"] = cv2.resize(soft, (1024, wall.shape[0] // 2), interpolation=cv2.INTER_AREA)
    out["edge"] = edge_strip(mixed)
    out["morning"] = GL.morning()
    back, near = GL.halo()
    out["halo"] = back
    out["near"] = near
    img, wisps = overhead.paint()
    out["over"] = img
    out["wisps"] = wisps
    out["skyup"] = sky_up()
    out["lip"] = lip()
    out["streaks"] = streaks()
    out["still"] = stillness()
    return out


# ------------------------------------------------------------------- helpers
def fur_flicks(rgba, wind, n, length, seed, width=3.0, line=hexc("#38221f")):
    """Tufts of fur dragged out along the wind from the trailing silhouette."""
    a = rgba[..., 3]
    h, w = a.shape
    d = np.asarray(wind, np.float64)
    d /= np.linalg.norm(d) + 1e-9
    M = np.float32([[1, 0, -d[0] * 5], [0, 1, -d[1] * 5]])
    ahead = cv2.warpAffine(a, M, (w, h))
    ys, xs = np.nonzero((a[::2, ::2] > 0.7) & (ahead[::2, ::2] < 0.15))
    if len(xs) == 0:
        return rgba
    g = np.random.default_rng(seed)
    pick = g.integers(0, len(xs), n)
    cel = Cel(0, 0, w, h, ss=1)
    perp = np.array((-d[1], d[0]))
    for i in pick:
        p = np.array((xs[i] * 2.0, ys[i] * 2.0))
        q = p - d * (width * 3.5)
        qx, qy = int(min(w - 1, max(0, q[0]))), int(min(h - 1, max(0, q[1])))
        if a[qy, qx] < 0.7:
            continue
        col = rgba[qy, qx, :3] / max(a[qy, qx], 1e-3)
        if col.sum() < 0.9:
            continue
        L = length * g.uniform(0.2, 1.0) ** 1.3
        base = p - d * width * 1.4
        bend = g.normal(0, 0.22) * L
        tip = p + d * L + perp * bend
        wd = width * g.uniform(0.5, 1.0)
        curve_ = catmull(np.array([base, (base + tip) / 2 - perp * bend * 0.28, tip]), False, 6)
        cel.stroke_var(curve_, np.linspace(wd * 1.5, 0.2, len(curve_)), np.clip(col, 0, 1), 1.0)
        cel.stroke_var(curve_ + perp * wd * 0.55, np.linspace(1.15, 0.2, len(curve_)), line, 0.6)
    under = cel.rgba()
    rgba[...] = rgba + under * (1 - rgba[..., 3:4])
    return rgba


PAD = 340


def framed(pose, origin, U, pal, light=(0.65, 0.7), lw=None, seed=0, wind=(0.0, 0.0), **kw):
    """Draw a very large pose on a cel a little bigger than the frame (so it
    can be turned afterwards).  Anchors are in frame coordinates."""
    if lw is None:
        lw = 4.4
    cel = Cel(-PAD, -PAD, W + 2 * PAD, H + 2 * PAD)
    ink = Ink(cel, pal, U, light, lw, seed, wind)
    anchors = pose(ink, origin[0], origin[1], **kw)
    return cel, anchors or {}


def sunlit(rgba, U, key="#ffe2a4", shade="#453278", direction=(0.8, -0.5)):
    rim(rgba, (-direction[0], -direction[1]), hexc(shade), width=U * 0.17, strength=0.42, soft=1.2)
    rim(rgba, direction, hexc(key), width=max(3.0, U * 0.055), strength=0.92, soft=0.8)
    return rgba


def spin(rgba, ang, centre, scale=1.0, shift=(0.0, 0.0)):
    h, w = rgba.shape[:2]
    M = cv2.getRotationMatrix2D((float(centre[0]), float(centre[1])), math.degrees(-ang), scale)
    M[0, 2] += shift[0]
    M[1, 2] += shift[1]
    return cv2.warpAffine(rgba, M, (w, h), flags=cv2.INTER_LINEAR)


def window(plate, x, y, w=W, h=H):
    """A sub-pixel crop; edges are held beyond the plate."""
    M = np.float32([[1, 0, -x], [0, 1, -y]])
    return cv2.warpAffine(plate, M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


class Shot:
    def __init__(self, p):
        self.p = p
        self.up_leaves = make_flyers(22, 5601, (900, 1250, 2000, 3400), (30, -2500), size=(12, 40), birth=(0.0, 0.05),
                                     vel_jit=0.15)
        self._maps = None
        self._soft_full = None

    # ------------------------------------------------------------ A: past the cliff
    def past_cliff(self, t):
        p = self.p
        i = int(t * FPS)
        dr = i // 2
        rgb = window(p["morning"], 0, 70 + 150 * t)
        scroll = t * 2900.0
        strip = crag.scroll(p["edge"], scroll)
        w = strip.shape[1]
        rgb[:, :w] = strip[..., :3] + rgb[:, :w] * (1 - strip[..., 3:4])
        g = np.random.default_rng(seed_of("fall_lines", dr))
        speed_lines(rgb, (1390, 576), (0.0, -1.0), int(g.integers(1 << 30)), n=22, length=(260, 760), width=(1.5, 5.0),
                    color="#fff6e8", alpha=0.62, clear=300.0, spread=900)
        draw_flyers(rgb, self.up_leaves, t + 0.05, light=1.05, smear=0.016)
        # the squirrel, turning over, drifting down the frame and out of reach
        k = t / CLOSE1
        pos = (1420 - 90 * k + 22 * math.sin(dr * 2.1), 360 + 330 * ease(t, -0.1, CLOSE1, 1.2))
        ang = 0.5 + (dr * 2 / FPS) * 8.4
        U = 118.0
        face = Face(open=0.0, shut="squeeze", mouth="wavy", ear_flat=1.0, wind=(0.1, 0.9), brow="worry")
        cel, a = render(tumbling, pos, U, SUNRISE, light=(0.75, 0.62), face=face, ang=ang, limbs=dr, wind=(0.0, 0.85),
                        seed=dr % 3, loose=1.05)
        rgba = cel.rgba()
        sunlit(rgba, U)
        fur_flicks(rgba, (0.0, -1.0), 46, U * 0.42, seed_of("flick", dr), 3.0)
        c = (pos[0] - cel.x0, pos[1] - cel.y0)
        if dr % 3 == 1:
            # a smear drawing: the last position dragged behind
            for kk, al in ((2, 0.22), (1, 0.40)):
                ghost = spin(rgba, -0.34 * kk, c, shift=(0.0, -34.0 * kk))
                over(rgb, ghost, cel.x0, cel.y0, al)
        over(rgb, rgba, cel.x0, cel.y0)
        speed_lines(rgb, (pos[0], pos[1]), (0.0, -1.0), seed_of("fall_near", dr), n=7, length=(160, 420), width=(2.0, 7.0),
                    color="#ffffff", alpha=0.7, clear=190.0, spread=330)
        return rgb

    # ----------------------------------------------------------- B: eyes shut tight
    def soft_bg(self, scroll, x=500):
        if self._soft_full is None:
            self._soft_full = self.p["soft"]
        half = crag.scroll(self._soft_full, scroll / 2.0, height=H // 2)
        return cv2.resize(half[:, x // 2:x // 2 + W // 2], (W, H), interpolation=cv2.INTER_CUBIC)

    def shut_tight(self, t):
        u = t - CLOSE1
        i = int(t * FPS)
        dr = i // 2
        rgb = np.clip(self.soft_bg(u * 4200.0 + 600), 0, 1)
        xs = np.linspace(0, 1, W, dtype=np.float32)[None, :, None]
        rgb = rgb * (1.0 + (hexc("#8c84c4") - 1.0) * (0.45 * np.clip(1 - xs * 1.4, 0, 1)))
        open_sky = np.clip((xs - 0.60) / 0.32, 0, 1) ** 1.2
        rgb = rgb + (hexc("#fff0d0") - rgb) * open_sky * 0.88
        speed_lines(rgb, (1024, 576), (0.0, -1.0), seed_of("shut", dr), n=34, length=(300, 900), width=(2.0, 10.0),
                    color="#fff4e6", alpha=0.6, clear=520.0, spread=1100)
        g = np.random.default_rng(seed_of("shake", dr))
        shake = g.normal(0, 6.0, 2)
        U = 380.0
        origin = (1000 + shake[0], 1470 + shake[1] - 60 * u)
        face = Face(open=0.0, shut="squeeze", mouth="wavy", ear_flat=1.0, wind=(0.12 + 0.06 * (dr % 2), 0.85 + 0.12 * (dr % 3)),
                    brow="worry", puff=0.12, blush=0.5, twitch=(dr % 2) * 0.6)
        cel, a = framed(sitting, origin, U, SUNRISE, face=face, arms="chest", wind=(0.0, 0.75 + 0.1 * (dr % 2)),
                        seed=dr % 3, roll=0.04 * (dr % 2), breathe=-0.3)
        rgba = cel.rgba()
        ang = -0.20 + 0.075 * math.sin(u * 9.0)
        rgba = spin(rgba, ang, (1000 + PAD, 760 + PAD), 1.0)
        sunlit(rgba, U * 0.7)
        fur_flicks(rgba, (0.05, -1.0), 70, 74.0, seed_of("flick2", dr), 3.4)
        over(rgb, rgba, -PAD, -PAD)
        speed_lines(rgb, (1024, 576), (0.0, -1.0), seed_of("shut2", dr), n=9, length=(200, 520), width=(2.0, 6.0),
                    color="#ffffff", alpha=0.65, clear=640.0, spread=980)
        return rgb

    # ----------------------------------------------------- C: looking back up the cliff
    def cliff_maps(self):
        if self._maps is None:
            hh, ww = self.p["wall"].shape[:2]
            quad = np.float32([(150, 262), (800, 230), (1360, 1230), (-760, 1230)])
            tex = np.float32([(0, 0), (ww, 0), (ww, hh), (0, hh)])
            M = cv2.getPerspectiveTransform(quad, tex)
            xs, ys = np.meshgrid(np.arange(W, dtype=np.float64), np.arange(H, dtype=np.float64))
            den = M[2, 0] * xs + M[2, 1] * ys + M[2, 2]
            u = ((M[0, 0] * xs + M[0, 1] * ys + M[0, 2]) / den).astype(np.float32)
            v = ((M[1, 0] * xs + M[1, 1] * ys + M[1, 2]) / den).astype(np.float32)
            self._maps = (u, v, ww, hh)
        return self._maps

    def look_up(self, t):
        p = self.p
        u_ = t - UPWARD
        i = int(t * FPS)
        dr = i // 2
        rgb = p["skyup"].copy()
        u, v, ww, hh = self.cliff_maps()
        # the crest is cut under the same slow pull-back as the wood standing on it
        z = 1.0 - 0.07 * u_
        px = (np.arange(W, dtype=np.float64) - 520.0) / z + 520.0
        py = (np.arange(H, dtype=np.float64) - 250.0) / z + 250.0
        top = np.clip((py[:, None] - crest(px)[None, :] - 6.0) * z + 0.5, 0, 1).astype(np.float32)
        scroll = u_ * 3100.0
        # the rock streams away from us up the face
        vv = np.mod(v + scroll, 2.0 * (hh - 1))
        vv = np.where(vv > hh - 1, 2.0 * (hh - 1) - vv, vv).astype(np.float32)
        uu = np.where(u < 0, np.minimum(-u, ww - 1.0), np.minimum(u, ww - 1.0)).astype(np.float32)
        face_ = cv2.remap(p["wall"], uu, vv, cv2.INTER_LINEAR)
        edge = ww - 40 - (fnoise1((v + scroll).ravel()[::1], 5702, 1 / 260.0).reshape(H, W) * 190 + 130)
        scale = np.clip((np.arange(H, dtype=np.float32)[:, None] - 100) / 900.0, 0.12, 1.3)
        a = np.clip((edge - u) * scale * 1.3 + 0.5, 0, 1).astype(np.float32) * top
        lit = np.clip(1.0 - (edge - u) / 260.0, 0, 1).astype(np.float32)[..., None]
        face_ = face_ + (hexc("#ffd49c") - face_) * lit ** 1.5 * 0.72
        far = np.clip(1.0 - (np.arange(H, dtype=np.float32) - 230) / 650.0, 0, 1)[:, None, None]
        face_ = face_ + (hexc("#a8a4d8") - face_) * far * 0.66
        rgb = rgb * (1 - a[..., None]) + face_ * a[..., None]
        brink = cam(p["lip"], z, 520, 250, border=cv2.BORDER_CONSTANT)
        rgb = brink[..., :3] + rgb * (1 - brink[..., 3:4])
        # focus lines rushing away to the brink
        g = np.random.default_rng(seed_of("up_lines", dr))
        cel = Cel(0, 0, W, H, ss=1)
        vp = np.array((470.0, 40.0))
        for k in range(34):
            ang = g.uniform(0.12, 2.55)
            d = np.array((math.cos(ang), math.sin(ang)))
            r0 = g.uniform(520, 1500)
            L = g.uniform(160, 620)
            p0 = vp + d * r0
            cel.stroke_var(np.linspace(p0, p0 + d * L, 7), np.linspace(0.3, g.uniform(2.0, 9.0), 7), hexc("#fff4e8"),
                           g.uniform(0.25, 0.65))
        over(rgb, cel.rgba())
        # falling toward us
        k = u_ / (EYES - UPWARD)
        U = 62.0 + 112.0 * k ** 1.5
        pos = (1080 + 150 * k + 16 * math.sin(dr * 2.4), 360 + 300 * k)
        ang = -0.9 - (dr * 2 / FPS) * 9.5
        face = Face(open=0.0, shut="squeeze", mouth="o", gape=0.3, ear_flat=1.0, wind=(0.2, 0.9), brow="worry")
        cel, an = render(tumbling, pos, U, SUNRISE, light=(0.8, 0.55), face=face, ang=ang, limbs=dr + 1, flip=-1,
                         wind=(0.1, 0.8), seed=dr % 3)
        rgba = cel.rgba()
        sunlit(rgba, U)
        fur_flicks(rgba, (0.05, -1.0), 40, U * 0.4, seed_of("flick3", dr), max(2.0, U * 0.026))
        c = (pos[0] - cel.x0, pos[1] - cel.y0)
        if dr % 2 == 1:
            for kk, al in ((3, 0.16), (2, 0.30), (1, 0.48)):
                ghost = spin(rgba, 0.27 * kk, c, 1.0 - 0.07 * kk, shift=(-0.10 * U * kk, -0.34 * U * kk))
                over(rgb, ghost, cel.x0, cel.y0, al)
        over(rgb, rgba, cel.x0, cel.y0)
        return rgb

    # ------------------------------------------------------------- D: the eyes open
    def eyes(self, t):
        u = t - EYES
        i = int(t * FPS)
        dr = i // 2
        rgb = self.p["streaks"].copy()
        roll_rows = int(dr * 190) % H
        if t < OPEN + 0.2:
            rgb = np.roll(rgb, -roll_rows, axis=0) * 0.35 + rgb * 0.65
        n_lines = 30 if t < OPEN else 14
        speed_lines(rgb, (1024, 576), (0.0, -1.0), seed_of("eyes", dr), n=n_lines, length=(260, 800), width=(1.5, 8.0),
                    color="#fff6ea", alpha=0.55 if t < OPEN else 0.38, clear=620.0, spread=1100)
        g = np.random.default_rng(seed_of("shake3", dr))
        shake = g.normal(0, 5.0, 2) if t < OPEN else np.zeros(2)
        U = 515.0
        origin = (1024 + shake[0], 1668 + shake[1])
        wind = (0.1, 0.8 + 0.12 * (dr % 3))
        if t < OPEN:
            face = Face(open=0.0, shut="squeeze", mouth="wavy", ear_flat=0.95, wind=wind, brow="worry", blush=0.5)
        elif t < OPEN + 1.0 / 24:
            face = Face(open=0.42, mouth="wavy", ear_flat=0.7, wind=wind, brow="worry", blush=0.5, glint=1.2)
        elif t < OPEN + 0.34:
            face = Face(open=1.0, style="wide", mouth="o", gape=0.08, ear_flat=0.4, wind=wind, blush=0.45, glint=1.5,
                        reflect=0.9, gaze=(0.0, -0.18))
        else:
            face = Face(open=1.0, style="normal", mouth="tiny", brow="firm", ear_flat=0.55, wind=wind, glint=1.4,
                        reflect=0.95, gaze=(0.04, 0.06), blush=0.45)
        cel, a = framed(sitting, origin, U, SUNRISE, face=face, arms="chest", wind=(0.0, 0.7), seed=dr % 3, lw=5.0,
                        roll=0.02)
        rgba = cel.rgba()
        rgba = spin(rgba, -0.07, (1024 + PAD, 620 + PAD), 1.0)
        sunlit(rgba, U * 0.55)
        fur_flicks(rgba, (0.05, -1.0), 54, 76.0, seed_of("flick4", dr), 3.8)
        over(rgb, rgba, -PAD, -PAD)
        if OPEN + 0.05 < t < OPEN + 0.30:
            k = (t - OPEN - 0.05) / 0.25
            gc = Cel(0, 0, W, H, ss=1)
            for key in ("eye_l", "eye_r"):
                if key in a:
                    ex, ey = a[key]
                    rx = 1024 + (ex - 1024) * math.cos(-0.07) - (ey - 620) * math.sin(-0.07)
                    ry = 620 + (ex - 1024) * math.sin(-0.07) + (ey - 620) * math.cos(-0.07)
                    glint(gc, rx - 40, ry - 52, 96 * math.sin(min(1.0, k * 1.1) * math.pi) + 4, ang=k * 0.7,
                          alpha=0.95)
            over(rgb, gc.rgba())
        z = 1.0 + 0.055 * ease(t, OPEN, CROUCH, 1.5)
        return cam(rgb, z, 1024, 560)

    # ------------------------------------------------------------ the glide rig
    def kite(self, centre, U, spread, drawing, pal=SUNRISE, head=(-84.0, -8.0), face=None, roll=9.0, pitch=-18.0,
             billow=None, flutter=0.0, view="below", tail_swing=0.28, persp=7.0, light=(0.7, 0.65), tail_len=0.72,
             arm_up=0.22):
        face = face or Face(mouth="open", gape=0.34, brow="firm", ear_flat=0.35, glint=1.35, wind=(0.1, 0.4))
        V = view_matrix(face=view, pitch=R(pitch), roll=R(roll))
        cel, a = render_glide(centre, U, V, pal, light=light, seed=drawing % 3, spread=spread,
                              billow=0.5 * spread if billow is None else billow, head_pitch=R(head[0]),
                              head_yaw=R(head[1]), face=face, tail_len=tail_len, tail_swing=tail_swing, persp=persp,
                              arm_up=arm_up, drawing=drawing, flutter=flutter)
        return cel, a

    def halo_bg(self, zoom, dy=0.0, near_dy=0.0, cx=1100.0, cy=560.0):
        back = cam(self.p["halo"], zoom, cx, cy, dy=dy)
        near = cam(self.p["near"], zoom * 1.04, cx, cy, dy=dy + near_dy, border=cv2.BORDER_CONSTANT)
        np.clip(near, 0, 1, out=near)
        return near[..., :3] + np.clip(back, 0, 1) * (1 - near[..., 3:4])

    def crouch(self, t):
        u = (t - CROUCH) / (SNAP - CROUCH)
        dr = int(t * FPS) // 2
        rgb = self.halo_bg(1.5, dy=40, near_dy=140 + 700 * (t - CROUCH))
        speed_lines(rgb, (1024, 576), (0.0, -1.0), seed_of("crouch", dr), n=24, length=(240, 700), width=(1.5, 7.0),
                    color="#fff6ea", alpha=0.6, clear=420.0, spread=1100)
        # gathering itself: everything pulled in and held low
        k = smoothstep(0.0, 0.7, u)
        U = 182.0 - 18.0 * k
        face = Face(mouth="tiny", brow="firm", ear_flat=0.85, glint=1.35, wind=(0.1, 0.8), blush=0.5)
        cel, a = render(sitting, (1030.0, 850.0 + 30 * k), U, SUNRISE, light=(0.7, 0.65), face=face, arms="chest",
                        wind=(0.0, 0.7), seed=dr % 3, breathe=-1.6 * k, puff=0.1, roll=0.05, head_dy=-0.12 * k)
        rgba = cel.rgba()
        sunlit(rgba, U)
        fur_flicks(rgba, (0.0, -1.0), 36, 46.0, seed_of("flick5", dr), 2.6)
        over(rgb, rgba, cel.x0, cel.y0)
        return rgb

    def snap(self, t):
        u = t - SNAP
        f = int(round(u * FPS))
        centre = (1024.0, 545.0)
        spread = keys(u, ((0.0, 1.13), (0.083, 1.12), (0.17, 0.95), (0.25, 1.04), (0.33, 1.0), (0.5, 1.0)))
        U = 196.0 * keys(u, ((0.0, 1.10), (0.083, 1.08), (0.17, 0.98), (0.3, 1.0), (0.5, 1.0)))
        if f < 2:
            # impact: the world drops to light and one hard shape
            rgb = np.empty((H, W, 3), np.float32)
            rgb[:] = hexc("#fff6dc" if f == 0 else "#ffe9b8")
            glow(rgb, centre[0], centre[1], 700, hexc("#ffffff"), 0.8, screen=True)
            speed_lines(rgb, centre, None, seed_of("impact", f), n=150, length=(200, 560), width=(4.0, 26.0),
                        color="#f0882c", alpha=0.9, clear=430.0)
            speed_lines(rgb, centre, None, seed_of("impact2", f), n=60, length=(200, 500), width=(3.0, 14.0),
                        color="#7c2c5c", alpha=0.9, clear=520.0)
            cel, a = self.kite(centre, U, spread, f, pal=BACKLIT, billow=0.66)
            rgba = cel.rgba()
            al = rgba[..., 3:4]
            if f == 0:
                rgba[..., :3] = hexc("#2c1440") * al
                rim(rgba, (0.7, -0.7), hexc("#ff9c40"), width=11.0, strength=1.0, soft=0.4)
            else:
                rgba[..., :3] = rgba[..., :3] * 0.62 + hexc("#3c1c50") * al * 0.38
                rim(rgba, (0.7, -0.7), hexc("#fff4c8"), width=14.0, strength=1.0, soft=0.5)
            over(rgb, rgba, cel.x0, cel.y0)
            return cam(rgb, 1.04 - 0.02 * f, 1024, 560)
        rgb = self.halo_bg(1.30 - 0.08 * ease(u, 0.0, 0.45, 1.6), dy=30)
        if u < 0.30:
            speed_lines(rgb, centre, None, seed_of("burst", f // 2), n=int(110 * (1 - u / 0.3)) + 8, length=(180, 520),
                        width=(2.0, 12.0), color="#fffaf0", alpha=0.85 * (1 - u / 0.36), clear=470.0)
        jolt = keys(u, ((0.08, 26.0), (0.17, -18.0), (0.25, 8.0), (0.36, 0.0)))
        face = Face(mouth="open", gape=0.42, brow="firm", ear_flat=0.3, glint=1.4, wind=(0.1, 0.4), blush=0.5)
        cel, a = self.kite((centre[0], centre[1] + jolt), U, spread, f // 2, face=face,
                           billow=keys(u, ((0.08, 0.74), (0.17, 0.34), (0.25, 0.56), (0.36, 0.48))),
                           flutter=1.6 * max(0.0, 1 - u / 0.4))
        rgba = cel.rgba()
        sunlit(rgba, U * 0.8)
        over(rgb, rgba, cel.x0, cel.y0)
        if u < 0.25:
            # the crack of the skin catching the air: short arcs beyond each paw
            lc = Cel(0, 0, W, H, ss=1)
            for key, side in (("wrist_-1", -1), ("wrist_1", 1)):
                wx, wy = a[key]
                out_ = np.array((wx - centre[0], wy - centre[1]))
                out_ /= np.linalg.norm(out_) + 1e-6
                base = math.atan2(out_[1], out_[0])
                for k, rr in enumerate((46.0 + 260 * u, 82.0 + 300 * u)):
                    angs = np.linspace(base - 0.55, base + 0.55, 14)
                    pts = np.stack([wx + np.cos(angs) * rr, wy + np.sin(angs) * rr], 1)
                    lc.stroke_var(pts, np.sin(np.linspace(0.1, math.pi - 0.1, 14)) * (11 - 4 * k), hexc("#ffffff"),
                                  1.0 - u * 3.2)
            over(rgb, lc.rgba())
        return rgb

    # ------------------------------------------------------ F: held against the light
    def silhouette(self, t):
        u = t - KITE
        dr = int(t * FPS) // 4
        z = 1.02 + 0.075 * ease(u, -0.2, 1.05, 1.3)
        rgb = self.halo_bg(z, near_dy=-30 + 80 * u)
        face = Face(mouth="o", gape=0.12, ear_flat=0.2, glint=1.3, wind=(0.05, 0.2))
        U = 150.0
        cel, a = self.kite((1024, 520 - 14 * ease(u, 0.0, 0.85, 1.4)), U, 1.0, dr, pal=BACKLIT, head=(-64, 0), face=face,
                           roll=-4.0, pitch=-6.0, billow=0.52, flutter=0.5, light=(0.0, 1.0), tail_swing=0.12,
                           tail_len=0.8, arm_up=0.1)
        rgba = cel.rgba()
        al = rgba[..., 3:4].copy()
        # in shadow against the sun, the skin still letting light through
        lum = rgba[..., :3] / np.maximum(al, 1e-4)
        skin = np.clip((lum[..., 0] - 0.78) * 5.0, 0, 1)[..., None] * np.clip((lum[..., 0] - lum[..., 2] - 0.15) * 5, 0, 1)[..., None]
        dark = lum * (1 - hexc("#2a1844") * 0 - 0.46) + hexc("#2a1844") * 0.30
        through = lum * 0.94 + hexc("#ff9c4c") * 0.10
        rgba[..., :3] = np.clip(dark + (through - dark) * skin, 0, 1) * al
        for direction in ((1.0, -0.3), (-1.0, -0.3), (0.0, -1.0)):
            rim(rgba, direction, hexc("#ffe8a8"), width=7.0, strength=0.95, soft=0.6)
        rim(rgba, (0.0, 1.0), hexc("#ffb464"), width=4.0, strength=0.65, soft=0.8)
        bloom = cv2.GaussianBlur(rgba[..., 3], (0, 0), 16.0)
        halo_ = np.clip(bloom * (1 - rgba[..., 3]) * 1.1, 0, 1)
        add = np.zeros_like(rgba)
        add[..., :3] = hexc("#ffd890") * halo_[..., None] * 0.62
        sub = rgb[max(0, cel.y0):cel.y0 + rgba.shape[0], max(0, cel.x0):cel.x0 + rgba.shape[1]]
        ay, ax = max(0, -cel.y0), max(0, -cel.x0)
        sub[:] = 1 - (1 - sub) * (1 - add[ay:ay + sub.shape[0], ax:ax + sub.shape[1], :3])
        over(rgb, rgba, cel.x0, cel.y0)
        return rgb

    # ----------------------------------------------------------- G: astonishment
    def astonished(self, t):
        u = t - ASTONISHED
        dr = int(t * FPS) // 3
        bg = self.halo_bg(1.9, dy=-120, near_dy=60 * u, cx=640, cy=640)
        bg = cv2.GaussianBlur(bg, (0, 0), 5.0)
        xs = np.linspace(0, 1, W, dtype=np.float32)[None, :, None]
        bg = bg + (hexc("#9cb8ec") - bg) * (np.clip(1 - xs * 1.5, 0, 1) * 0.62)
        rgb = np.clip(bg, 0, 1)
        wind_lines(rgb, 0.15 + u * 0.55, 5611, n=22, direction=(-1.0, 0.28), speed=2200, alpha=0.5)
        grow = u > 0.46
        face = Face(open=1.0, mouth="o" if not grow else "open", gape=0.34 if not grow else 0.5, ear_flat=0.2,
                    wind=(-0.35 - 0.1 * (dr % 2), 0.25 + 0.1 * (dr % 3)), glint=1.7, reflect=1.0, blush=0.65,
                    brow="up" if not grow else "", gaze=(0.16, -0.24) if not grow else (-0.06, -0.1))
        U = 300.0
        V = view_matrix(face="front", pitch=R(22.0), roll=R(-7.0), yaw=R(-9.0))
        cel, a = render_glide((1010, 420 - 14 * ease(u, 0.0, 0.7, 1.4)), U, V, SUNRISE, light=(0.65, 0.7), seed=dr % 3,
                              head_pitch=R(-9.0), head_yaw=R(8.0 - 6 * smoothstep(0.4, 0.55, u)), face=face, spread=1.0,
                              billow=0.45, flutter=1.0, drawing=dr, tail_len=0.7, persp=9.0, lw=4.6, reach=4.4,
                              tail_lift=0.2)
        rgba = cel.rgba()
        sunlit(rgba, U * 0.55)
        fur_flicks(rgba, (-1.0, -0.15), 60, 62.0, seed_of("flick6", dr), 4.0)
        over(rgb, rgba, cel.x0, cel.y0)
        z = 1.0 + 0.05 * ease(u, -0.1, 0.75, 1.4)
        return cam(rgb, z, 1010, 520)

    # ------------------------------------------------------- H: the ground sliding by
    def far_below(self, t):
        p = self.p
        u = t - BELOW
        dr = int(t * FPS) // 2
        k = u / (STILL - BELOW)
        ground = window(p["over"], 90 + 40 * u, 600 - 215 * u, W + 200, H + 80)
        # a little tilt, so the far side of the picture draws together
        src = np.float32([(0, 0), (W + 200, 0), (W + 200, H + 80), (0, H + 80)])
        dst = np.float32([(60, -30), (W - 60, -30), (W + 150, H + 40), (-150, H + 40)])
        M = cv2.getPerspectiveTransform(src, dst)
        rgb = cv2.warpPerspective(ground, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
        rgb = np.clip(rgb, 0, 1)
        wisps = window(p["wisps"], 190 + 100 * u, 820 - 520 * u)
        np.clip(wisps, 0, 1, out=wisps)
        pos = (1150 - 50 * k, 560 - 36 * k)
        U = 74.0
        # peeking down past its shoulder at the village going by
        look = keys(u, ((0.08, 30.0), (0.34, 104.0), (0.8, 108.0)))          # a clean profile, not further
        nod = keys(u, ((0.08, 11.0), (0.34, -12.0)))
        face = Face(mouth="open", gape=0.26, ear_flat=0.35, glint=1.35, gaze=(0.1, -0.2), wind=(0.3, 0.25))
        cel, a = self.kite(pos, U, 1.0, dr, pal=SKY_GLIDE, head=(nod, look), face=face, roll=-10.0 + 3 * math.sin(u * 4),
                           pitch=52.0, billow=0.45, flutter=0.9, view="behind", tail_swing=0.3 * math.sin(u * 6.0),
                           persp=11.0, light=(0.8, 0.5), tail_len=0.66, arm_up=0.05)
        rgba = cel.rgba()
        # its shadow, crossing the fields far down
        al = cv2.GaussianBlur(rgba[..., 3], (0, 0), 4.0)
        al = cv2.resize(al, None, fx=0.66, fy=0.66, interpolation=cv2.INTER_AREA)
        sh = np.dstack([np.zeros(al.shape + (3,), np.float32) + hexc("#14144c") * (al * 0.56)[..., None], al * 0.56])
        over(rgb, sh.astype(np.float32), int(pos[0] - 250 - al.shape[1] / 2 - 30 * u), int(pos[1] + 210 - al.shape[0] / 2 + 90 * u))
        rgb = wisps[..., :3] * 0.85 + rgb * (1 - wisps[..., 3:4] * 0.85)
        # clear air round the small shape
        halo_ = cv2.GaussianBlur(rgba[..., 3], (0, 0), 20.0)
        lift = np.dstack([np.zeros(halo_.shape + (3,), np.float32) + hexc("#fff2dc") * (halo_ * 0.55)[..., None], halo_ * 0.55])
        over(rgb, lift.astype(np.float32), cel.x0, cel.y0)
        sunlit(rgba, U * 1.1, direction=(0.9, -0.3))
        over(rgb, rgba, cel.x0, cel.y0)
        return rgb

    # ------------------------------------------------------------ I: stillness
    def stillness(self, t):
        rgb = self.p["still"].copy()
        pos = (1030.0, 452.0)
        U = 56.0
        face = Face(mouth="o", gape=0.14, ear_flat=0.15, wind=(0.0, 0.0))
        V = view_matrix(face="behind", pitch=R(54.0), roll=R(-3.0), yaw=R(0.0))
        cel, a = render_glide(pos, U, V, SKY_GLIDE, light=(0.7, 0.6), head_pitch=R(13.0), head_yaw=R(7.0), face=face,
                              tail_len=0.66, billow=0.46, drawing=0, seed=0, spread=1.0)
        rgba = cel.rgba()
        al = rgba[..., 3]
        sh = cv2.GaussianBlur(al, (0, 0), 8.0)
        halo_ = np.dstack([np.zeros(al.shape + (3,), np.float32) + hexc("#32386c") * (sh * 0.30)[..., None], sh * 0.30])
        over(rgb, halo_.astype(np.float32), cel.x0 - 6, cel.y0 + 10)
        rim(rgba, (-0.6, 0.8), hexc("#4a3c78"), width=U * 0.22, strength=0.5, soft=1.0)
        rim(rgba, (0.8, -0.6), hexc("#ffe2a8"), width=max(2.0, U * 0.09), strength=0.95, soft=0.7)
        over(rgb, rgba, cel.x0, cel.y0)
        return rgb

    # ----------------------------------------------------------------- the frame
    def frame(self, t):
        if t < CLOSE1:
            return self.past_cliff(t)
        if t < UPWARD:
            return self.shut_tight(t)
        if t < EYES:
            return self.look_up(t)
        if t < CROUCH:
            return self.eyes(t)
        if t < SNAP - 1e-4:
            return self.crouch(t)
        if t < KITE:
            return self.snap(t)
        if t < ASTONISHED:
            return self.silhouette(t)
        if t < BELOW:
            return self.astonished(t)
        if t < STILL:
            return self.far_below(t)
        return self.stillness(t)
