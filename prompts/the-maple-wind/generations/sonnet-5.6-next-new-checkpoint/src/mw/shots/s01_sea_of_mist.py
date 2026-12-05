"""Shot 1 - the sea of mist before dawn, and the old cedar leaning over it."""
import numpy as np

from ..bg import cedar as C
from ..bg.ridge import Ridge, crest_line, mist_bank
from ..bg.sky import cirrus, draw_stars, sky, stars
from ..bg.trees import Grade
from ..comp import Warp, cam, ease, smoothstep
from ..config import EV, FPS, H, W
from ..core import fnoise1, hexc, new_layer, over

PAD = 220  # extra mist width for its slow creep

GRADE = Grade(mul=(0.55, 0.60, 0.80), shadow_tint="#161c3c", shadow_amt=0.42, sat=0.62)

RIDGES = [  # skyline, tree height, haze amount, haze colour, depth, roughness
    ([(-50, 500), (150, 468), (300, 506), (520, 440), (610, 478), (700, 504), (880, 466), (1000, 500), (1130, 522),
      (1330, 462), (1420, 490), (1600, 520), (1850, 470), (2100, 505)], 5, 0.93, "#a9a0c6", 150, 9),
    ([(-50, 606), (180, 540), (260, 556), (390, 602), (600, 578), (770, 524), (830, 552), (960, 604), (1200, 588),
      (1500, 540), (1750, 594), (2100, 560)], 8, 0.80, "#9c94be", 160, 12),
    ([(-50, 650), (130, 566), (205, 590), (320, 604), (470, 694), (640, 724), (800, 686), (930, 668), (1050, 636),
      (1240, 592), (1330, 628), (1420, 662), (1700, 702), (2100, 640)], 13, 0.62, "#8985b4", 200, 15),
    ([(-50, 842), (130, 772), (240, 790), (420, 806), (620, 866), (800, 790), (905, 712), (960, 676), (1010, 722),
      (1080, 744), (1240, 836), (1500, 790), (1760, 846), (2100, 780)], 23, 0.40, "#70709f", 240, 20),
    ([(-50, 880), (110, 868), (190, 908), (330, 978), (520, 1070), (800, 1096), (1000, 1012), (1120, 940),
      (1190, 962), (1300, 1004), (1500, 1085), (2100, 1100)], 46, 0.16, "#4f5382", 330, 24),
]
MISTS = [  # top, thickness, lit, body, opacity, lump height, softness
    (524, 130, "#cbbfda", "#a8a0c6", 0.86, 14, 10),
    (604, 160, "#cdc1dc", "#9d98c2", 0.93, 22, 9),
    (700, 185, "#c9bfdb", "#928fbc", 0.95, 32, 8),
    (850, 215, "#c3bbd9", "#88869f", 0.96, 44, 8),
    (1072, 230, "#aeaacb", "#7e7da8", 0.90, 48, 12),
]
FOREST = (("cedar", 0.52), ("cedar_blue", 0.10), ("rust", 0.12), ("olive", 0.12), ("crimson", 0.14))


def paint():
    out = {}
    img = sky(H, W, [(0.0, "#30326a"), (0.28, "#514f8c"), (0.52, "#85789f"), (0.72, "#c4a0b6"),
                     (0.86, "#ecc3ba"), (1.0, "#f6e0c8")], seed=3, y1=545)
    cirrus(img, 7, 10, hexc("#e8b8c0"), 290, 450, opacity=0.55)
    cirrus(img, 8, 6, hexc("#766ca2"), 60, 250, opacity=0.38)
    cirrus(img, 9, 3, hexc("#f6d4c2"), 400, 470, opacity=0.5)
    out["sky"] = img[..., :3]
    out["stars"] = stars(img, 46, 12, 330)
    for i, (pts, th, fog, haze, depth, rough) in enumerate(RIDGES):
        crest = crest_line(W, pts, 100 + i * 7, rough, 1 / 74.0)
        sp = FOREST if i < 4 else (("cedar", 0.46), ("crimson", 0.26), ("rust", 0.14), ("olive", 0.14))
        r = Ridge(W, H, crest, grade=GRADE, mix_=sp, tree_h=th, haze=haze, fog=fog, depth_px=depth,
                  seed=200 + i * 11, lx=-1, foot_fog=0.9 - i * 0.1, spur_n=int(10 + th / 3))
        out["ridge%d" % i] = r.paint()
    xs = np.arange(W + 2 * PAD, dtype=np.float64)
    for i, (top, thick, lit, body, op, lh, soft) in enumerate(MISTS):
        ytop = top + fnoise1(xs, 300 + i, 1 / 330.0, 3) * (14 + 9 * i)
        out["mist%d" % i] = mist_bank(W + 2 * PAD, H, ytop, thick, 320 + i * 5, lit, body, opacity=op, lump_h=lh,
                                      soft=soft, x_scale=0.7 + i * 0.16)
    # thin tongues of mist that lie in front of the near ridges
    wisp = mist_bank(W + 2 * PAD, H, 925 + fnoise1(xs, 333, 1 / 260.0, 3) * 70, 110, 340, "#d2cbe2", "#a6a2c6",
                     opacity=0.55, lump_h=30, soft=22, x_scale=1.4)
    out["wisp"] = wisp
    back, main, front = C.paint_cedar(W, H)
    out["cedar_back"], out["cedar_main"], out["cedar_front"] = back, main, front
    return out


class Shot:
    def __init__(self, p):
        self.p = p
        self.warps = [Warp(W + 2 * PAD, H, 90, 5.0 + i * 2.5, 40 + i, cell_y=40) for i in range(5)]
        self.wisp_warp = Warp(W + 2 * PAD, H, 70, 15.0, 61, cell_y=34)
        self.leaf_warp = Warp(W, H, 46, 1.5, 63)
        yy = np.arange(H, dtype=np.float32)[:, None]
        self.shade_w = np.clip(1.0 - (yy - 520) / 200.0, 0, 1)

    def frame(self, t):
        p = self.p
        i2 = int(t * FPS) // 2
        t2 = i2 * 2 / FPS
        k = ease(t, -1.0, 8.5, 1.35)
        push = 0.055 * k
        fx, fy = 1180.0, 610.0

        def view(layer, depth, margin=0, drift=0.0):
            return cam(layer, zoom=1.0 + push * depth, cx=fx + margin, cy=fy, dx=-drift)

        rgb = view(p["sky"], 0.22).copy()
        sl = p["stars"].copy()
        draw_stars(rgb, sl, float(1.0 - 0.72 * smoothstep(0.8, 7.0, t)), phase=i2 // 3)
        over(rgb, view(p["ridge0"], 0.35))
        speeds = (3.5, 5.0, 7.0, 9.5, 13.0)
        for i in range(5):
            if i > 0:
                over(rgb, view(p["ridge%d" % i], 0.35 + i * 0.16))
            m = self.warps[i].apply(p["mist%d" % i], t2, drift=speeds[i] * (t2 - 3.5), speed=3.0 + i)
            over(rgb, view(m, 0.40 + i * 0.16, margin=PAD))
        w = self.wisp_warp.apply(p["wisp"], t2, drift=-17.0 * (t2 - 3.5), speed=8.0)
        over(rgb, view(w, 1.1, margin=PAD))
        over(rgb, view(p["cedar_back"], 1.45))
        over(rgb, view(p["cedar_main"], 1.5))
        shide = new_layer(H, W)
        C.paint_shide(shide, sway=0.035 + 0.03 * np.sin(t2 * 1.7) * (1.0 if t2 > 2 else 0.4), phase=t2 * 2.2)
        over(rgb, view(shide, 1.5))
        front = self.leaf_warp.apply(p["cedar_front"], t2, speed=11.0)
        over(rgb, view(front, 1.56))
        fade = smoothstep(0.25, EV["fade_in_end"] + 0.3, t)
        if fade < 1:
            rgb = rgb * fade ** 1.4
        return rgb
