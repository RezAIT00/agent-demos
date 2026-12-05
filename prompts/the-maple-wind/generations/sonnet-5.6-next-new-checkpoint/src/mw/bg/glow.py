"""Morning light on the mist, for the fall: a golden view out past the cliff,
and the sun burning behind a veil of mist that the spread squirrel is cut
against."""
import math

import cv2
import numpy as np

from .. import brush as br
from ..comp import glow
from ..core import blur, fbm, fnoise1, hexc, new_layer, over, over_rgba, smooth
from ..fx import light_shaft
from .ridge import Ridge, crest_line, mist_bank
from .sky import cirrus, cumulus, sky
from .trees import Grade

WARM = Grade(mul=(0.98, 0.84, 0.84), shadow_tint="#2c1a58", shadow_amt=0.38, light_tint="#ffb048", light_amt=0.46,
             sat=1.12)
FOREST = (("cedar", 0.40), ("cedar_blue", 0.08), ("scarlet", 0.16), ("orange", 0.12), ("crimson", 0.12), ("ginkgo", 0.12))


def morning(W=2048, H=1440, seed=3000, sun=(1760.0, 640.0)):
    """The valley seen over the shoulder of the cliff, lit from the right."""
    img = sky(H, W, [(0.0, "#3c5cb4"), (0.20, "#6c8cd4"), (0.38, "#b0b4de"), (0.50, "#f0c8c0"), (0.58, "#ffdca8"),
                     (0.70, "#fff0c8"), (1.0, "#ffe8c4")], seed=seed, strokes=1200, y1=H)
    cirrus(img, seed + 1, 14, hexc("#ffe0c0"), 300, 620, opacity=0.62)
    cirrus(img, seed + 2, 7, hexc("#f4b4b8"), 120, 420, opacity=0.40)
    cirrus(img, seed + 3, 6, hexc("#fff6dc"), 560, 700, opacity=0.7)
    rgb = img[..., :3]
    for i, (cx, cy, wd, ht) in enumerate(((420, 700, 520, 130), (1180, 735, 380, 96), (1980, 690, 420, 150))):
        cl = cumulus(W, H, cx, cy, wd, ht, seed + 20 + i, hexc("#fff4d4"), hexc("#f4c4b8"), hexc("#b89ccc"),
                     rim=hexc("#fffbe8"), light=(0.8, -0.5), soft=1.4, opacity=0.9)
        rgb[:] = cl[..., :3] + rgb * (1 - cl[..., 3:4])
    glow(rgb, sun[0], sun[1], 520, hexc("#ffd890"), 0.62)
    glow(rgb, sun[0], sun[1], 150, hexc("#fff6d8"), 0.90)
    xs = np.arange(W, dtype=np.float64)
    spec = (  # crest, tree height, haze amount, haze colour, rough, depth, mist lit, mist body
        ([(-60, 800), (240, 742), (520, 806), (760, 786), (1040, 832), (1320, 748), (1500, 818), (1800, 846), (2110, 770)],
         8, 0.80, "#e6b4b4", 12, 130, "#ffecd0", "#e8bcc4"),
        ([(-60, 905), (180, 940), (470, 862), (640, 925), (900, 968), (1150, 900), (1420, 962), (1640, 884), (1850, 948),
          (2110, 905)], 14, 0.60, "#c89cbc", 18, 150, "#ffe8c8", "#d0a8c4"),
        ([(-60, 1015), (120, 975), (380, 1070), (700, 1040), (980, 1130), (1300, 1052), (1560, 1112), (1760, 1030),
          (2110, 1090)], 26, 0.34, "#9c7cac", 24, 220, "#fff0d4", "#b8a0cc"),
        ([(-60, 1180), (260, 1262), (520, 1215), (820, 1330), (1180, 1300), (1480, 1215), (1700, 1285), (1900, 1195),
          (2110, 1250)], 52, 0.12, "#7c6498", 30, 320, "#ffe4c4", "#9c8cc0"),
    )
    for i, (pts, th, fog, haze, rough, depth, lit, body) in enumerate(spec):
        c = crest_line(W, pts, seed + 40 + i * 3, rough, 1 / 84.0)
        over_rgba(img, Ridge(W, H, c, grade=WARM, mix_=FOREST, tree_h=th, haze=haze, fog=fog, depth_px=depth,
                             seed=seed + 50 + i * 7, lx=1.0, foot_fog=0.92 - 0.1 * i).paint())
        top = np.array([p[1] for p in pts], np.float64)
        ytop = np.interp(xs, [p[0] for p in pts], top) + 66 + i * 14 + fnoise1(xs, seed + 60 + i, 1 / 280.0) * 28
        over_rgba(img, mist_bank(W, H, ytop, 170 + 20 * i, seed + 70 + i, lit, body, opacity=0.95, lump_h=28 + 10 * i,
                                 x_scale=0.8 + 0.2 * i))
    rgb = img[..., :3]
    # the low sun gilds the whole right half of the air
    glow(rgb, sun[0] + 40, sun[1] + 260, 620, hexc("#ffb878"), 0.24)
    return np.clip(rgb, 0, 1)


def _cloud(layer, cx, cy, w, h, seed, lit, mid, shade, sun, opacity=1.0):
    """A heap of cloud with its crowns turned to the sun and a gilt edge, its
    foot torn into level streaks."""
    H, W = layer.shape[:2]
    to = (sun[0] - cx, sun[1] - cy)
    n = math.hypot(*to) + 1e-9
    light = (to[0] / n, min(-0.35, to[1] / n))
    c = cumulus(W, H, cx, cy, w, h, seed, lit, mid, shade, rim=hexc("#fffbe6"), light=light, soft=2.4,
                opacity=opacity)
    over_rgba(layer, c)
    g = np.random.default_rng(seed + 5)
    d = br.Dabs()
    m = int(w / 7)
    d.add(cx + g.normal(0, w * 0.36, m), cy + g.normal(h * 0.05, h * 0.13, m), g.uniform(0.07, 0.22, m) * w,
          g.uniform(2.0, 8.0, m), np.where(g.random(m)[:, None] < 0.45, mid, shade), angle=g.normal(0, 0.035, m),
          opacity=g.uniform(0.18, 0.5, m) * opacity, shape=br.RAGGED, hard=0.2, bristle=0.7, tooth=0.2, g=g)
    d.paint(layer)


def halo(W=2200, H=1260, seed=3100, sun=(1100.0, 560.0)):
    """Sun behind mist.  Returns (sky RGB, near mist RGBA): the near mist can
    slide on its own."""
    xs, ys = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    r = np.sqrt((xs - sun[0]) ** 2 + ((ys - sun[1]) * 1.22) ** 2)
    r = r + (fbm(H, W, 190, seed, 4, cell_y=120) - 0.5).astype(np.float32) * 120
    stops = (0, 120, 250, 420, 640, 900, 1400)
    cols = ("#fffdf0", "#fff0bc", "#ffd484", "#f4a078", "#b8789c", "#68609c", "#2c3874")
    img = np.dstack([np.interp(r, stops, [hexc(c)[k] for c in cols]) for k in range(3)]).astype(np.float32)
    layer = np.dstack([img, np.ones((H, W), np.float32)]).astype(np.float32)
    g = np.random.default_rng(seed + 1)
    # the brush that laid the sky, circling the light
    n = 1500
    a = g.uniform(0, 2 * math.pi, n)
    rr = g.uniform(60, 1250, n)
    px = sun[0] + np.cos(a) * rr
    py = sun[1] + np.sin(a) * rr / 1.22
    ix = np.clip(px, 0, W - 1).astype(int)
    iy = np.clip(py, 0, H - 1).astype(int)
    col = np.clip(img[iy, ix] + g.normal(0, 0.028, (n, 1)), 0, 1)
    d = br.Dabs()
    d.add(px, py, g.uniform(26, 130, n), g.uniform(4, 15, n), col, angle=a + math.pi / 2 + g.normal(0, 0.06, n),
          opacity=g.uniform(0.25, 0.6, n), shape=br.RAGGED, hard=0.25, bristle=0.7, tooth=0.18, g=g)
    d.paint(layer)
    lit, mid, shade = hexc("#fff2c8"), hexc("#f4b49c"), hexc("#9a74a8")
    for i, (cx, cy, w, h, op) in enumerate(((250, 360, 520, 130, 0.80), (1960, 300, 560, 150, 0.80),
                                            (470, 880, 760, 200, 0.95), (1740, 900, 800, 220, 0.95),
                                            (1130, 990, 640, 130, 0.80), (1420, 170, 300, 66, 0.55),
                                            (760, 225, 260, 56, 0.50))):
        _cloud(layer, cx, cy, w, h, seed + 10 + i, lit, mid, shade, sun, op)
    far = Grade(mul=(0.86, 0.64, 0.78), shadow_tint="#381c5c", shadow_amt=0.42, light_tint="#ffa450", light_amt=0.40)
    xs1 = np.arange(W, dtype=np.float64)
    for i, (pts, th, fog, haze, depth) in enumerate((
            ([(-60, 930), (260, 880), (480, 960), (800, 1070), (1100, 1100), (1420, 1030), (1700, 940), (1950, 985),
              (2260, 900)], 20, 0.52, "#d09098", 150),
            ([(-60, 1010), (180, 1080), (460, 1150), (760, 1215), (1200, 1290), (1600, 1190), (1840, 1085), (2040, 1135),
              (2260, 1040)], 44, 0.16, "#8c5c8c", 260))):
        c = crest_line(W, pts, seed + 30 + i, 22, 1 / 80.0)
        over_rgba(layer, Ridge(W, H, c, grade=far, mix_=FOREST, tree_h=th, haze=haze, fog=fog, depth_px=depth,
                               seed=seed + 40 + i, lx=1.0 if i == 0 else -1.0, foot_fog=0.85).paint())
        ytop = np.interp(xs1, [p[0] for p in pts], [p[1] for p in pts]) + 80 + fnoise1(xs1, seed + 50 + i, 1 / 260.0) * 30
        over_rgba(layer, mist_bank(W, H, ytop, 200, seed + 60 + i, "#ffe0bc", "#b890bc", opacity=0.9, lump_h=36))
    back = np.clip(layer[..., :3], 0, 1)
    glow(back, sun[0], sun[1], 330, hexc("#ffe8b0"), 0.55)
    shaft = np.zeros_like(back)
    for k, (a0, wdt, st) in enumerate(((-2.6, 0.10, 0.20), (-2.05, 0.06, 0.16), (-1.2, 0.12, 0.18), (-0.5, 0.07, 0.15),
                                      (0.45, 0.09, 0.13), (2.45, 0.11, 0.13), (3.05, 0.05, 0.12))):
        far_ = 1600
        poly = [sun, (sun[0] + math.cos(a0 - wdt) * far_, sun[1] + math.sin(a0 - wdt) * far_),
                (sun[0] + math.cos(a0 + wdt) * far_, sun[1] + math.sin(a0 + wdt) * far_)]
        shaft = 1 - (1 - shaft) * (1 - light_shaft(H, W, poly, seed + 70 + k, "#ffe6b4", st, 30.0, math.pi / 2 - a0))
    fade = np.clip((r - 130) / 300.0, 0, 1)[..., None]
    back = 1 - (1 - back) * (1 - shaft * fade)
    near = new_layer(H, W)
    for i, (cx, cy, w, h, op) in enumerate(((90, 1170, 900, 290, 0.97), (2130, 1190, 960, 310, 0.97),
                                            (760, 1300, 640, 170, 0.90), (1520, 1310, 680, 180, 0.90),
                                            (2210, 600, 420, 120, 0.62), (0, 660, 460, 130, 0.62))):
        _cloud(near, cx, cy, w, h, seed + 80 + i, lit, hexc("#eca8a0"), hexc("#7c62a0"), sun, op)
    return np.clip(back, 0, 1), np.clip(near, 0, 1)
