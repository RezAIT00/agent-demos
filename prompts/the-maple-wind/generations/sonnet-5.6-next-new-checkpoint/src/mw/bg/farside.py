"""The far side of the valley, for the last shot: looking back across the
morning at the cliff it jumped from, its cedar now very small, and the maple
bough it arrives on."""
import math

import cv2
import numpy as np

from .. import brush as br
from ..cel import Cel
from ..comp import glow
from ..core import catmull, fbm, fnoise1, hexc, mix, new_layer, over_rgba
from ..leaves import Leaf, draw_leaf, rot3
from . import cedar as C
from . import nature as N
from .ridge import Ridge, crest_line, mist_bank
from .sky import cirrus, cumulus, sky
from .trees import Grade, tree

W, H = 2048, 1152
PAD = 80
PW, PH = W + 2 * PAD, H + 2 * PAD

MORNING = Grade(mul=(1.04, 1.0, 0.96), shadow_tint="#2c3478", shadow_amt=0.30, light_tint="#ffe49c", light_amt=0.32,
                sat=1.08)
AUTUMN = (("cedar", 0.30), ("cedar_blue", 0.10), ("scarlet", 0.16), ("orange", 0.15), ("crimson", 0.11),
          ("ginkgo", 0.12), ("amber", 0.06))
HAZE = "#a8c2ec"
# where the home cedar stands in this view (screen coords of the crag's crown)
HOME = (486.0, 486.0)


def _sky():
    img = sky(PH, PW, [(0.0, "#2a62c0"), (0.20, "#5290da"), (0.38, "#8cbcea"), (0.50, "#c4e0f2"), (0.58, "#f2f0e4"),
                       (1.0, "#eaf0f6")], seed=9100, strokes=1100, y1=PH)
    cirrus(img, 9101, 11, hexc("#ffffff"), 60, 380, opacity=0.50)
    cirrus(img, 9102, 7, hexc("#eef6ff"), 250, 520, opacity=0.55)
    rgb = img[..., :3]
    for i, (cx, cy, wd, ht) in enumerate(((1150, 520, 520, 150), (1520, 565, 360, 100), (170, 545, 300, 84),
                                          (2050, 500, 420, 130))):
        cl = cumulus(PW, PH, cx, cy, wd, ht, 9110 + i, hexc("#fffdf4"), hexc("#d8e4f6"), hexc("#a6bce4"),
                     rim=hexc("#ffffff"), light=(0.7, -0.7), soft=1.4, opacity=0.95)
        rgb[:] = cl[..., :3] + rgb * (1 - cl[..., 3:4])
    glow(rgb, 2100, 160, 640, hexc("#ffeeb8"), 0.34)
    return np.clip(rgb, 0, 1)


def _ridge(pts, seed, tree_h, haze, fog, depth, rough=14.0, mix_=AUTUMN, foot=0.7, lx=1.0):
    c = crest_line(PW, pts, seed, rough, 1 / 80.0)
    return Ridge(PW, PH, c, grade=MORNING, mix_=mix_, tree_h=tree_h, haze=haze, fog=fog, depth_px=depth,
                 seed=seed + 5, lx=lx, foot_fog=foot).paint()


def _mist(img, pts, seed, thick, lit="#ffffff", body="#c4d4f0", opacity=0.95, lump=30, scale=1.0):
    xs = np.arange(PW, dtype=np.float64)
    top = np.interp(xs, [p[0] for p in pts], [p[1] for p in pts]) + fnoise1(xs, seed, 1 / 260.0) * 22
    over_rgba(img, mist_bank(PW, PH, top, thick, seed + 1, lit, body, opacity=opacity, lump_h=lump, x_scale=scale))


def crag(seed=9200):
    """The cliff across the valley: a wooded shoulder of the mountain that ends
    in a sheer face, small and blue with distance."""
    layer = new_layer(PH, PW)
    cx, cy = HOME[0] + PAD, HOME[1] + PAD
    rock = dict(deep="#3a3a68", mid="#68628c", light="#a08ca0", top="#f0d2ba", moss="#56765a", moss_l="#b0aa68")
    # the long wall running in from the left, and its last buttress
    N.rocks(layer, [(-20, cy + 400), (-20, cy + 70), (90, cy + 44), (cx - 290, cy + 56), (cx - 214, cy + 30),
                    (cx - 150, cy + 44), (cx - 108, cy + 120), (cx - 118, cy + 230), (cx - 90, cy + 400)],
            rock, seed=seed + 1, facets=26, moss=0.8, lx=1.0, crack=0.7)
    N.rocks(layer, [(cx - 190, cy + 400), (cx - 168, cy + 190), (cx - 128, cy + 72), (cx - 74, cy + 16),
                    (cx - 8, cy - 2), (cx + 46, cy + 4), (cx + 68, cy + 18), (cx + 56, cy + 60), (cx + 70, cy + 104),
                    (cx + 62, cy + 176), (cx + 96, cy + 232), (cx + 104, cy + 320), (cx + 132, cy + 400)],
            rock, seed=seed, facets=34, moss=0.45, lx=1.0, crack=0.8)
    g = np.random.default_rng(seed + 3)
    haze = hexc(HAZE)
    d = br.Dabs()
    # the forest along the top of the wall
    top = [(-20, cy + 72), (90, cy + 46), (cx - 290, cy + 58), (cx - 214, cy + 32), (cx - 150, cy + 46),
           (cx - 100, cy + 34), (cx - 74, cy + 18)]
    xs_ = np.array([p[0] for p in top], np.float64)
    ys_ = np.array([p[1] for p in top], np.float64)
    items = []
    for i in range(360):
        x = g.uniform(-20, cx - 62)
        y = np.interp(x, xs_, ys_) + g.random() ** 1.7 * 46
        items.append((y, x, g.uniform(13, 27), str(g.choice(["cedar", "cedar_blue", "scarlet", "orange", "crimson",
                                                              "ginkgo"], p=[0.34, 0.1, 0.2, 0.16, 0.1, 0.1]))))
    # and what holds on to ledges of the face
    for dx, dy, h, kind in ((-70, 62, 13, "scarlet"), (-40, 22, 12, "orange"), (46, 14, 11, "crimson"),
                            (58, 70, 13, "cedar"), (-104, 140, 17, "cedar"), (56, 118, 9, "ginkgo"),
                            (-20, 150, 9, "olive"), (20, 214, 12, "orange"), (-62, 226, 11, "crimson"),
                            (84, 240, 18, "scarlet"), (-150, 214, 17, "ginkgo"), (-168, 262, 22, "cedar"),
                            (110, 288, 20, "orange"), (2, 96, 7, "cedar")):
        for k in range(4):
            items.append((cy + dy + g.uniform(0, 8), cx + dx + g.normal(0, 7), h * g.uniform(0.7, 1.15), kind))
    for y, x, h, kind in sorted(items):
        tree(d, kind, x, y, h, MORNING, g, lx=1.0, haze=haze, fog=0.26)
    d.paint(layer)
    # distance: the whole crag drinks a little of the sky
    a = layer[..., 3:4]
    k = 0.22 + 0.36 * np.clip((np.arange(PH, dtype=np.float32) - (cy + 80)) / 240.0, 0, 1)[:, None, None]
    layer[..., :3] = layer[..., :3] * (1 - k) + haze * a * k
    return np.clip(layer, 0, 1)


def home_cedar(scale=0.150, seed=5):
    """The same old cedar as in the first shot, in morning light, mirrored and
    set on the crag's crown: unmistakably home, and very far away."""
    foliage = ("#16322a", "#2c5436", "#5c7e34", "#c4b850")
    grade = Grade(mul=(0.98, 0.94, 0.90), shadow_tint="#242c64", shadow_amt=0.32, light_tint="#ffdc98", light_amt=0.32)
    rock = dict(deep="#3a3a68", mid="#68628c", light="#a08ca0", top="#f0d2ba", moss="#56765a", moss_l="#b0aa68")
    back, main, front = C.paint_cedar(2048, 1152, bark=N.BARK_DAY, foliage=foliage, rock=rock, grade=grade, seed=seed,
                                      lx=-1.0, haze=None,
                                      rope_pal=("#9a8458", "#cdb883", "#ece0b4", "#4a3a28"), paper=("#ffffff", "#d0d4e8"))
    C.paint_shide(main, paper=("#ffffff", "#d0d4e8"))
    comp = back.copy()
    over_rgba(comp, main)
    over_rgba(comp, front)
    comp = comp[:, ::-1]                                       # lit from the right, like the morning
    small = cv2.resize(comp, (int(2048 * scale), int(1152 * scale)), interpolation=cv2.INTER_AREA)
    h, w = small.shape[:2]
    # only the tree and the ledge it stands on; soften every edge the painting was cut by
    fx, fy = (2048 - 1760) * scale, 935 * scale
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    rag = (fbm(h, w, 9, 9150, 3) - 0.5) * 14.0
    keep = np.clip((fy + 14 - yy + rag) / 7.0, 0, 1) * np.clip((xx - 3 + rag) / 6.0, 0, 1)
    keep *= np.clip((yy - 2 + rag) / 5.0, 0, 1)
    keep *= np.clip((fx + 330 * scale - xx + rag) / 8.0 + (fy - 330 * scale - yy) / 14.0, 0, 1)
    small = small * keep[..., None]
    layer = new_layer(PH, PW)
    x0, y0 = int(round(HOME[0] + PAD - fx)), int(round(HOME[1] + PAD - fy)) + 5
    ax, ay = max(0, x0), max(0, y0)
    bx, by = min(PW, x0 + w), min(PH, y0 + h)
    part = small[ay - y0:by - y0, ax - x0:bx - x0].copy()
    haze = hexc(HAZE)
    part[..., :3] = part[..., :3] * 0.86 + haze * part[..., 3:4] * 0.14
    layer[ay:by, ax:bx] = part
    # a crown over the top of it, and boughs where the old painting ended
    g = np.random.default_rng(seed + 9)
    d = br.Dabs()
    pal = [mix(hexc(c), haze, 0.16) for c in foliage]
    s = scale / 0.215
    for px, py, rx, ry in ((134, 4, 52, 17), (112, 14, 40, 13), (166, 12, 44, 14), (140, -12, 30, 12),
                           (22, 6, 38, 14), (60, -2, 34, 11), (8, 22, 24, 9), (196, 20, 30, 10), (86, 2, 30, 10),
                           (14, 98, 22, 8), (226, 14, 24, 8)):
        N.foliage_pad(d, x0 + px * s, y0 + py * s + 3, rx * s, ry * s, pal, g, lx=1.0, droop=0.35)
    d.paint(layer)
    return np.clip(layer, 0, 1)


def valley_layers():
    """Returns (far RGBA, crag RGBA, near RGBA) to be laid over the sky."""
    far = new_layer(PH, PW)
    over_rgba(far, _ridge([(-40, 700), (300, 640), (560, 690), (860, 622), (1100, 672), (1330, 600), (1620, 668),
                           (1900, 610), (2250, 660)], 9300, 6, "#b4ccf0", 0.80, 190, rough=10, lx=1.0))
    _mist(far, [(-40, 750), (700, 728), (1500, 752), (2250, 734)], 9302, 150, body="#c8daf4", lump=22, scale=0.8)
    over_rgba(far, _ridge([(-40, 760), (250, 806), (640, 742), (900, 800), (1210, 716), (1480, 740), (1760, 668),
                           (2000, 712), (2250, 650)], 9310, 12, "#a4bce8", 0.58, 220, rough=16))
    _mist(far, [(-40, 846), (800, 834), (1500, 850), (2250, 800)], 9312, 190, body="#bccef0", lump=34)

    rock = crag()
    cedar = home_cedar()
    mid = rock
    over_rgba(mid, cedar)
    _mist(mid, [(-40, 766), (260, 750), (480, 734), (720, 770), (880, 900), (1100, 1300), (2250, 1300)], 9320, 170,
          body="#c0d0f2", opacity=0.97, lump=40)

    near = new_layer(PH, PW)
    over_rgba(near, _ridge([(-40, 852), (200, 826), (420, 902), (700, 940), (1000, 900), (1300, 938), (1600, 846),
                            (1860, 800), (2250, 730)], 9330, 26, "#93a8da", 0.30, 330, rough=22))
    _mist(near, [(-40, 1000), (600, 1034), (1100, 996), (1700, 1010), (2250, 960)], 9332, 170, body="#b4c4ec",
          opacity=0.85, lump=40, scale=1.2)
    over_rgba(near, _ridge([(-40, 1050), (260, 1096), (560, 1150), (900, 1122), (1250, 1180), (1560, 1086),
                            (1800, 1040), (2250, 960)], 9340, 54, "#7c90c8", 0.10, 360, rough=26))
    # a shallow lens: the country behind the bough goes a little soft
    far = cv2.GaussianBlur(far, (0, 0), 0.9)
    mid = cv2.GaussianBlur(mid, (0, 0), 0.6)
    near = cv2.GaussianBlur(near, (0, 0), 2.6)
    return np.clip(far, 0, 1), np.clip(mid, 0, 1), np.clip(near, 0, 1)


# ------------------------------------------------------------------- the bough
# top edge of the branch it lands on, from the trunk at the right out to the tip
SPINE = np.array([(2260, 1010), (2000, 925), (1790, 884), (1560, 862), (1330, 846), (1130, 862), (990, 900),
                  (900, 940)], np.float64)
GIRTH = np.array((190.0, 148.0, 116.0, 92.0, 74.0, 52.0, 30.0, 8.0))
PIVOT = (2240.0, 1010.0)
SEAT = (1368.0, 850.0)          # where it comes to rest


def centre_line():
    P = catmull(SPINE, False, 24)
    t = np.linspace(0, 1, len(P))
    w = np.interp(t, np.linspace(0, 1, len(GIRTH)), GIRTH)
    d = np.gradient(P, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
    nrm = np.stack([d[:, 1], -d[:, 0]], 1)            # points downward for a leftward run
    nrm *= np.sign(nrm[:, 1:2] + 1e-9)
    return P + nrm * (w * 0.46)[:, None], w


def top_of(x):
    P = catmull(SPINE, False, 24)
    o = np.argsort(P[:, 0])
    return float(np.interp(x, P[o, 0], P[o, 1]))


def branch(seed=9400):
    """The bough itself, mossy and cracked, lit from the upper right."""
    C_, w = centre_line()
    pick = np.linspace(0, len(C_) - 1, 9).astype(int)
    layer = new_layer(H, W + 320)
    N.trunk(layer, [tuple(p) for p in C_[pick]], [float(v) for v in w[pick]], N.BARK_DAY, seed=seed, lx=1.0,
            twist=0.5, moss=0.5, furrow=1.15, rough=0.8)
    # side shoots
    for i, (spine, wid) in enumerate((
            ([(1720, 910), (1800, 1010), (1850, 1120), (1846, 1190)], [60, 42, 26, 14]),
            ([(1220, 880), (1140, 950), (1050, 982), (990, 1050)], [30, 20, 12, 5]),
            ([(1900, 905), (1962, 780), (1988, 650), (1978, 520), (1996, 404)], [62, 40, 27, 17, 7]),
            ([(1968, 760), (2040, 706), (2100, 640), (2170, 606)], [28, 19, 12, 7]),
            ([(1986, 628), (1930, 584), (1880, 566), (1838, 524)], [18, 11, 7, 3]),
            ([(1984, 560), (2044, 500), (2090, 486), (2150, 440)], [16, 11, 7, 3]),
            ([(1010, 925), (930, 905), (870, 870), (820, 872)], [14, 10, 7, 3]))):
        N.trunk(layer, spine, wid, N.BARK_DAY, seed=seed + 10 + i, lx=1.0, moss=0.35, twist=0.4)
    N.knot(layer, 1795, 935, 17, 9, N.BARK_DAY, seed + 30, ang=0.1)
    # cushions of moss along the top, each tuft its own
    g = np.random.default_rng(seed + 1)
    d = br.Dabs()
    cols = np.array([hexc(c) for c in ("#2c3c16", "#4c6420", "#7c8c2c", "#c2c24c", "#e8dc78")], np.float32)
    for x0, x1, depth in ((1560, 1730, 24), (1040, 1170, 14), (1850, 2020, 30), (1440, 1500, 12)):
        n = int((x1 - x0) * depth / 30)
        x = g.uniform(x0, x1, n)
        env = np.sin(np.clip((x - x0) / (x1 - x0), 0, 1) * math.pi) ** 0.6
        dy = g.random(n) ** 1.3 * depth * env
        y = np.array([top_of(v) for v in x]) + dy - 3 - 5 * env
        tone = np.clip(3.4 - dy / depth * 3.6 + g.normal(0, 0.6, n), 0, 4).astype(int)
        order = np.argsort(tone)
        d.add(x[order], y[order], g.uniform(3.2, 8.0, n), g.uniform(2.2, 4.6, n), cols[tone[order]],
              angle=g.normal(0, 0.45, n), opacity=0.94, shape=br.RAGGED, hard=0.75, bristle=0.4, g=g)
    d.paint(layer)
    # pale lichen
    cel = Cel(0, 0, W + 320, H, ss=1)
    hubs = [(g.uniform(1050, 2150), g.uniform(26, 80)) for _ in range(7)]
    for i in range(54):
        hx, hy = hubs[i % len(hubs)]
        x = hx + g.normal(0, 26)
        y = top_of(x) + (hy + g.normal(0, 9)) * min(1.0, (x - 850) / 700)
        r = g.uniform(1.6, 6.0)
        a = np.linspace(0, 2 * math.pi, 14)
        wob = 1 + 0.34 * np.sin(a * g.integers(3, 6) + i)
        pts = np.stack([x + np.cos(a) * r * 1.5 * wob, y + np.sin(a) * r * 0.62 * wob], 1)
        cel.fill(pts, hexc("#8e9070"), 0.50)
        cel.fill(pts * 0.5 + np.array((x + 1, y - 1)) * 0.5, hexc("#bcba8c"), 0.45)
    spot = cel.rgba()
    spot *= (layer[..., 3:4] > 0.9)
    over_rgba(layer, spot)
    return np.clip(layer, 0, 1)


def close_branch(seed=9450):
    """The same bough seen from near by, for the close drawing at the end."""
    layer = new_layer(H, W)
    spine = [(2200, 1190), (1780, 1096), (1360, 1070), (980, 1084), (640, 1110), (300, 1086), (60, 1102)]
    wid = [250.0, 190.0, 150.0, 122.0, 96.0, 52.0, 14.0]
    C_ = catmull(np.array(spine, np.float64), False, 16)
    w = np.interp(np.linspace(0, 1, len(C_)), np.linspace(0, 1, len(wid)), wid)
    C_ = C_ + np.stack([np.zeros(len(C_)), w * 0.44], 1)
    pick = np.linspace(0, len(C_) - 1, 9).astype(int)
    N.trunk(layer, [tuple(p) for p in C_[pick]], [float(v) for v in w[pick]], N.BARK_DAY, seed=seed, lx=1.0,
            twist=0.5, moss=0.55, furrow=1.2, rough=0.8)
    g = np.random.default_rng(seed + 1)
    d = br.Dabs()
    cols = np.array([hexc(c) for c in ("#2c3c16", "#4c6420", "#7c8c2c", "#c2c24c", "#e8dc78")], np.float32)
    o = np.argsort([p[0] for p in spine])
    xs_ = np.array([p[0] for p in spine], np.float64)[o]
    ys_ = np.array([p[1] for p in spine], np.float64)[o]
    for x0, x1, depth in ((1500, 1900, 52), (560, 800, 36), (940, 1010, 22)):
        n = int((x1 - x0) * depth / 52)
        x = g.uniform(x0, x1, n)
        env = np.sin(np.clip((x - x0) / (x1 - x0), 0, 1) * math.pi) ** 0.6
        dy = g.random(n) ** 1.3 * depth * env
        y = np.interp(x, xs_, ys_) + dy - 2 - 9 * env
        tone = np.clip(3.4 - dy / depth * 3.6 + g.normal(0, 0.6, n), 0, 4).astype(int)
        order = np.argsort(tone)
        d.add(x[order], y[order], g.uniform(6.0, 15.0, n), g.uniform(4.0, 8.0, n), cols[tone[order]],
              angle=g.normal(0, 0.45, n), opacity=0.94, shape=br.RAGGED, hard=0.75, bristle=0.4, g=g)
    d.paint(layer)
    return np.clip(layer, 0, 1)


def leaf_clusters(seed, centres, size, colors, per=(9, 17)):
    """Maple leaves gathered at twig ends.  centres: (x, y, radius, anchor)."""
    g = np.random.default_rng(seed)
    out = []
    p = np.arange(1, len(colors) + 1)[::-1].astype(np.float64)
    p /= p.sum()
    for c, (x, y, r, anchor) in enumerate(centres):
        col = str(g.choice(colors, p=p))
        n = int(g.integers(per[0], per[1]))
        items = []
        for k in range(n):
            off = g.normal(0, 0.52, 2) * (r, r * 0.66)
            own = col if g.random() < 0.72 else str(g.choice(colors))
            items.append(dict(leaf=Leaf(seed * 977 + c * 71 + k, kind="maple", color=own), pos=(x + off[0], y + off[1]),
                              size=float(g.uniform(*size)), rx=float(g.normal(0.5, 0.4)), ry=float(g.normal(0, 0.5)),
                              rz=float(g.normal(math.pi, 0.8)), depth=float(g.random()), ph=float(g.uniform(0, 6.28))))
        items.sort(key=lambda q: q["depth"])
        out.append(dict(items=items, anchor=anchor, centre=(x, y), r=r, depth=float(g.random()), ph=float(g.uniform(0, 6.28))))
    out.sort(key=lambda q: q["depth"])
    return out


# clusters behind the squirrel, and the few that hang in front of the bough
BACK_CLUSTERS = [(1896, 556, 104, (1912, 576)), (2078, 628, 118, (2074, 664)), (1992, 392, 112, (1996, 420)),
                 (2112, 466, 120, (2096, 484)), (2096, 806, 130, (2030, 880)), (1818, 506, 74, (1844, 530)),
                 (2160, 600, 100, (2150, 608)), (1930, 470, 70, (1980, 500)),
                 (820, 868, 70, (880, 870)), (900, 835, 56, (930, 905))]
FRONT_CLUSTERS = [(1975, 1070, 150, (1900, 930)), (2090, 985, 130, (2060, 930)), (1830, 1125, 110, (1850, 1010)),
                  (985, 1070, 100, (1000, 1030)), (1065, 1010, 66, (1070, 975))]


def back_leaves():
    return leaf_clusters(9500, BACK_CLUSTERS, (30, 56), ("crimson", "scarlet", "vermilion", "orange", "amber"))


def front_leaves():
    return leaf_clusters(9600, FRONT_CLUSTERS, (38, 68), ("scarlet", "crimson", "vermilion", "orange"), per=(7, 13))


def draw_clusters(cel, clusters, t, gust, sway_fn=None):
    """gust(t) -> strength of the disturbance; each cluster rocks for itself."""
    for cl in clusters:
        ax, ay = cl["anchor"]
        k = gust(t - cl["depth"] * 0.08)
        ang = 0.022 * math.sin(t * 1.7 + cl["ph"]) + 0.008 * math.sin(t * 4.3 + cl["ph"] * 2) + k * 0.14 * math.sin(t * 17.0 + cl["ph"])
        dx, dy = (sway_fn(t, ax) if sway_fn else (0.0, 0.0))
        ca, sa = math.cos(ang), math.sin(ang)

        def move(p):
            x, y = p[0] - ax, p[1] - ay
            return (ax + x * ca - y * sa + dx, ay + x * sa + y * ca + dy)

        stem_end = move(cl["centre"])
        mid = ((ax + dx + stem_end[0]) / 2, (ay + dy + stem_end[1]) / 2 - 12)
        stem = catmull(np.array([(ax + dx, ay + dy), mid, stem_end]), False, 10)
        cel.stroke_var(stem, np.linspace(6.0, 2.0, len(stem)), hexc("#4a2418"))
        for it in cl["items"]:
            p = move(it["pos"])
            flutter = 0.06 * math.sin(t * 3.4 + it["ph"]) + k * 0.4 * math.sin(t * 21.0 + it["ph"])
            R = rot3(it["rx"] + flutter, it["ry"] + flutter * 0.7, it["rz"] + ang + flutter * 0.5)
            twig = np.array([stem_end, ((stem_end[0] + p[0]) / 2, (stem_end[1] + p[1]) / 2 - 5), p])
            cel.stroke_var(twig, [2.6, 1.6, 0.8], hexc("#6a2a20"), 0.9)
            draw_leaf(cel.ctx, it["leaf"], p[0], p[1], it["size"], R, light=0.74 + 0.42 * it["depth"],
                      backlit=0.18 + 0.42 * it["depth"])
