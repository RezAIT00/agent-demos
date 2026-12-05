"""Shot 4 - the edge: creeping out over the drop, losing nerve, the sun coming
down the valley ridge by ridge, the gust, the feather, the leap."""
import math

import cv2
import numpy as np

from .. import flyers, fx
from ..bg import edge as E
from ..cel import Cel
from ..comp import cam, ease, keys, smoothstep
from ..config import EV, FPS, H, W
from ..core import blur, fbm, hexc, over, smooth
from ..hero import poses as P
from ..hero.head import Face
from ..hero.palette import DAWN, SUNRISE
from ..leaves import hawk_feather

START = 18.0
U = 118
SCRAMBLE = EV["scramble"] - START
SUNUP = EV["sunrise"] - START
GUST = EV["gust"] - START
SNATCH = EV["feather_snatch"] - START
LEAP = EV["leap"] - START
PAD = 200
IGNITE = (SUNUP + 0.04, SUNUP + 0.24, SUNUP + 0.45, SUNUP + 0.64)
WAKE = SUNUP + 1.2                   # back to the face
LIT_DAWN = (0.75, 0.55)
LIT_SUN = (0.82, 0.45)


def paint():
    out = {}
    out["sky_d"] = E.sky_dawn()
    out["sky_s"] = E.sky_sun(disk=False)
    for i in range(4):
        d, s, crest = E.ridge_pair(i)
        out["r%d_d" % i], out["r%d_s" % i], out["crest%d" % i] = d, s, crest
        md, ms = E.mist_pair(i, pad=PAD)
        out["m%d_d" % i], out["m%d_s" % i] = md, ms
    boughs = E.fg_boughs()
    for lit, key in ((0, "fg_d"), (1, "fg_s")):
        from ..core import new_layer, over_rgba
        lay = new_layer(H, W)
        for b in boughs:
            over_rgba(lay, E.draw_fg_bough(b, lit))
        out[key] = lay
    out["branch_d"] = E.branch("dawn")
    out["branch_s"] = E.branch("sun")
    for lit, key in ((0, "bg_d"), (1, "bg_s")):
        sk = (out["sky_s"] if lit else out["sky_d"]).copy()
        if lit:
            E.sun_disk(sk, E.SUN[0], E.SUN[1])
        for i in range(4):
            over(sk, out["r%d_%s" % (i, "s" if lit else "d")])
            over(sk, out["m%d_%s" % (i, "s" if lit else "d")][:, PAD:PAD + W])
        out[key] = cam(blur(sk, 2.6), zoom=1.2, cx=1024, cy=700, dy=-30)
    return out


class Shot:
    def __init__(self, p):
        self.p = p
        self.boughs = None
        self.cache = {}
        rows = np.arange(H, dtype=np.float32)[:, None]
        noise = fbm(H, W, 90, 1700, 4)
        xs = np.arange(W, dtype=np.float32)[None, :]
        # how far below its crest each pixel is, ragged like a wet edge
        self.below = [(rows - p["crest%d" % i][None, :]) + (noise - 0.5) * 150 + (E.SUN[0] - xs) * 0.05
                      for i in range(4)]
        self.gust_leaves = flyers.make(240, 1710, (-300, 760, 1800, 1250), (820.0, -620.0), size=(9, 40),
                                       birth=(0.0, 0.75))
        self.branch_leaves = flyers.make(90, 1720, (-500, 300, 700, 1250), (1500.0, -430.0), size=(12, 48),
                                         birth=(0.0, 0.9))
        self.motes = fx.Motes(44, (0, 100, 2048, 1000), 1730, color="#ffe6b8", size=(1.5, 3.8), drift=(14.0, -9.0))

    # --------------------------------------------------------- the squirrel
    def hero(self, rgb, fn, origin, pal, light, key, **kw):
        k = (key, int(round(origin[0])), int(round(origin[1])), pal is SUNRISE)
        if k not in self.cache:
            if len(self.cache) > 20:
                self.cache.clear()
            cel, a = P.render(fn, origin, U if "U" not in kw else kw.pop("U"), pal, light=light, **kw)
            self.cache[k] = (cel.rgba(), cel.x0, cel.y0, a)
        rg, x0, y0, a = self.cache[k]
        over(rgb, rg, x0, y0)
        return a

    def contact(self, rgb, x, w=190, amt=0.42):
        y = E.top_y(x) + 30
        cel = Cel(x - w * 1.4, y - 60, w * 2.8, 120, ss=1)
        cel.dot(x, y, w, (0.07, 0.03, 0.09), ry=17, alpha=amt)
        over(rgb, blur(cel.rgba(), 7), cel.x0, cel.y0)

    # ------------------------------------------------------------ A: creep
    def creep(self, t):
        i = int(t * FPS)
        d = min(i, int(1.46 * FPS)) // 4       # cautious: a drawing every 4 frames
        x = 600 + 25 * d
        phase = d % 4
        face = Face(brow="worry", mouth="tiny", ear_flat=0.35, gaze=(0.35, -0.2))
        kw = dict(flip=1, phase=phase, head_pitch=-0.06 if phase % 2 else 0.0, face=face)
        key = ("walk", d)
        look = 1.46
        if t >= look and t < EV["wiggle"] - START:
            face = Face(style="wide", brow="worry", mouth="tiny", ear_flat=0.55, gaze=(0.3, -0.75))
            x, kw = 825, dict(flip=1, phase=0, head_pitch=-0.46, head_dy=-0.1, face=face)
            key = ("look",)
        wig = EV["wiggle"] - START
        if t >= wig:
            k = t - wig
            cr = keys(k, [(0.0, 0.35), (0.16, 1.05, 1.3), (0.24, 1.0)])
            j = int(max(0.0, k - 0.2) * FPS) // 3 % 2
            wv = 0.0 if k < 0.2 or k > 0.72 else (1.0 if j else -0.7)
            face = Face(brow="firm", mouth="tiny", ear_flat=0.2, gaze=(0.5, 0.1))
            x = 828
            kw = dict(flip=1, phase=0, crouch=round(cr, 2), wiggle=wv, face=face, tail_up=0.4 + 0.2 * wv,
                      head_pitch=0.04)
            key = ("wig", round(cr, 2), wv)
            if k > 0.74:
                face = Face(style="wide", brow="worry", mouth="wavy", ear_flat=0.9, gaze=(0.35, -0.8))
                kw = dict(flip=1, phase=0, crouch=0.55, face=face, tail_up=0.15, head_pitch=-0.38)
                key = ("doubt",)
        rgb = self.p["bg_d"].copy()
        over(rgb, self.p["branch_d"])
        self.contact(rgb, x)
        self.hero(rgb, P.creeping, (x, E.top_y(x) + 20), DAWN, LIT_DAWN, key, **kw)
        return rgb, x

    # --------------------------------------------------------- scramble back
    def scramble(self, t):
        k = t - SCRAMBLE
        rgb = self.p["bg_d"].copy()
        over(rgb, self.p["branch_d"])
        i2 = int(k * FPS) // 2
        if k < 0.26:
            # smears: the whole body drawn long, paws a blur
            x = [790, 700, 590][min(2, i2)]
            face = Face(open=0.0, shut="squeeze", mouth="open", gape=0.6, ear_flat=1.2)
            cel, _ = P.render(P.creeping, (x, E.top_y(x) + 14), U, DAWN, light=LIT_DAWN, flip=1, phase=1 + 2 * (i2 % 2),
                              press=0.4, face=face, tail_up=0.9, reach=6.0)
            rg = cel.rgba()
            stretch = [1.35, 1.55, 1.3][min(2, i2)]
            M = np.float32([[stretch, 0, (1 - stretch) * (x - cel.x0)], [0, 0.9, 0.1 * (E.top_y(x) - cel.y0)]])
            rg2 = cv2.warpAffine(rg, M, (rg.shape[1], rg.shape[0]), flags=cv2.INTER_LINEAR)
            ker = np.zeros((1, 35), np.float32)
            ker[0, 17:] = 1.0 / 18
            trail = cv2.filter2D(rg2, -1, ker)
            over(rgb, trail * 0.65, cel.x0 + 40, cel.y0)
            over(rgb, rg2, cel.x0, cel.y0)
            fx.speed_lines(rgb, (x + 330, E.top_y(x) - 90), (-1.0, 0.05), 1740 + i2, n=26, length=(160, 420),
                           width=(2, 6), color="#e8e4fa", alpha=0.8, clear=30, spread=190)
            # chips of moss kicked up
            cel = Cel(x - 100, 600, 700, 360, ss=1)
            g = np.random.default_rng(1750 + i2)
            for _ in range(18):
                cel.dot(g.uniform(x + 80, x + 420), E.top_y(x + 200) - g.uniform(-10, 110), g.uniform(3, 8),
                        DAWN.line if g.random() < 0.4 else hexc("#587a6c"), ry=g.uniform(2, 5), ang=g.uniform(0, 3))
            over(rgb, cel.rgba(), cel.x0, cel.y0)
            return rgb, x
        x = 520
        trem = 1 if (int(k * FPS) // 2) % 2 else -1
        self.contact(rgb, x, 210, 0.5)
        face = Face(open=0.0, shut="squeeze", mouth="wavy", ear_flat=1.25)
        self.hero(rgb, P.hugging, (x + 3 * trem, E.top_y(x) + 22), DAWN, LIT_DAWN, ("hug", trem), flip=1,
                  tremble=trem * 0.6, face=face)
        cel = Cel(x - 100, 520, 560, 340)
        if k < 0.6:
            fx.surprise_marks(cel, x + 90, E.top_y(x) - 150, 70, hexc("#efeaff"))
        fx.sweat_drop(cel, x + 255, E.top_y(x) - 130 + 22 * smoothstep(0.3, 0.8, k), 24, DAWN.line)
        over(rgb, cel.rgba(), cel.x0, cel.y0)
        return rgb, x

    # ------------------------------------------------------- B: the sunrise
    def wide(self, t, gust=0.0, tg=0.0):
        p = self.p
        i2 = int(t * FPS) // 2
        t2 = i2 * 2 / FPS
        lit = [ease(t, IGNITE[i], IGNITE[i] + 0.5, 1.5) for i in range(4)]
        sk = ease(t, SUNUP - 0.05, SUNUP + 0.9, 1.4)
        rgb = p["sky_d"] * (1 - sk) + p["sky_s"] * sk
        rise = ease(t, SUNUP - 0.05, SUNUP + 1.15, 1.35)
        E.sun_disk(rgb, E.SUN[0], E.SUN[1] + 96 * (1 - rise), strength=min(1.0, rise * 2.2))
        for i in range(4):
            d, s = p["r%d_d" % i], p["r%d_s" % i]
            if lit[i] <= 0:
                lay = d
            elif lit[i] >= 1:
                lay = s
            else:
                front = lit[i] * 560.0 - 90.0
                m = np.clip((front - self.below[i]) / 36.0, 0, 1)[..., None]
                lay = d + (s - d) * m
                # the leading edge of the light burns bright
                edge = np.clip(1 - np.abs(front - self.below[i]) / 46.0, 0, 1)[..., None]
                glow = edge * lay[..., 3:4] * 0.36
                lay[..., :3] = np.minimum(lay[..., 3:4], lay[..., :3] + glow * hexc("#ffc858"))
            if gust > 0:
                lay = self.sway(lay, i, t2, gust)
            over(rgb, lay)
            md, ms = p["m%d_d" % i], p["m%d_s" % i]
            ml = md if lit[i] <= 0 else (ms if lit[i] >= 1 else md + (ms - md) * lit[i])
            shift = int((t - SUNUP) * (4 + 3 * i) + gust * (60 + 40 * i) * tg)
            shift = min(PAD, max(-PAD, shift))
            over(rgb, ml[:, PAD - shift:PAD - shift + W])
        fgl = ease(t, IGNITE[3] + 0.04, IGNITE[3] + 0.46, 1.4)
        if gust <= 0:
            if fgl <= 0:
                over(rgb, p["fg_d"])
            elif fgl >= 1:
                over(rgb, p["fg_s"])
            else:
                over(rgb, p["fg_d"] * (1 - fgl) + p["fg_s"] * fgl)
        return rgb

    def sway(self, lay, i, t2, gust):
        """The forest bows: crowns shoved downwind in travelling waves."""
        xs = np.arange(W, dtype=np.float32)[None, :]
        ys = np.arange(H, dtype=np.float32)[:, None]
        crest = self.p["crest%d" % i][None, :]
        amp = (5.0, 9.0, 16.0, 28.0)[i] * gust
        h = np.clip(1.0 - (ys - crest) / (60.0 + 30 * i), 0.0, 1.4)
        wave = 0.62 + 0.38 * np.sin(xs / (90.0 + 30 * i) - t2 * 15.0 + i)
        dx = (amp * h * wave).astype(np.float32)
        mx = (np.broadcast_to(xs, (H, W)) - dx).astype(np.float32)
        my = (np.broadcast_to(ys, (H, W)) - dx * 0.34).astype(np.float32)
        return cv2.remap(lay, mx, my, cv2.INTER_LINEAR)

    def fg_blown(self, rgb, t2, gust):
        if self.boughs is None:
            self.boughs = E.fg_boughs()
        for k, b in enumerate(self.boughs):
            def sway(it, k=k):
                w = gust * (0.7 + 0.3 * math.sin(t2 * 21 + it["phase"] + k))
                h = 0.4 + it["height"]
                return (52 * w * h + 5 * math.sin(it["phase"] * 7 + t2 * 33), -20 * w * h, 0.9 * w
                        + 0.3 * gust * math.sin(it["phase"] * 3 + t2 * 27))
            over(rgb, E.draw_fg_bough(b, 1, sway=sway))

    def sunrise_wide(self, t):
        rgb = self.wide(t)
        self.motes.draw(rgb, t, alpha=0.55 * smoothstep(SUNUP + 0.3, SUNUP + 1.0, t))
        k = ease(t, SUNUP - 0.2, WAKE + 0.1, 1.3)
        return cam(rgb, zoom=1.12 - 0.09 * k, cx=1100, cy=520, dy=26 * (1 - k))

    # ------------------------------------------------- B2: light on the face
    def waking_light(self, t):
        k = t - WAKE
        wipe = ease(k, 0.02, 0.24, 1.5)
        x = 520
        up = ease(k, 0.16, 0.42, 1.6)
        up = round(up * 4) / 4.0
        if k < 0.17:
            face = Face(open=0.0, shut="squeeze", mouth="wavy", ear_flat=1.0)
        elif k < 0.25:
            face = Face(open=0.0, shut="sleep", mouth="tiny", ear_flat=0.6)
        else:
            face = Face(style="normal", mouth="o", gape=0.15, ear_flat=0.1 if k > 0.33 else 0.4, gaze=(0.55, 0.4),
                        reflect=1.0)

        def pic(pal, light, bg, br):
            rgb = self.p[bg].copy()
            over(rgb, self.p[br])
            self.contact(rgb, x, 210, 0.45)
            self.hero(rgb, P.hugging, (x, E.top_y(x) + 22), pal, light, ("wake", up, face.open), flip=1, head_up=up,
                      face=face, head_yaw=0.58)
            return rgb

        if wipe < 1:
            a = pic(DAWN, LIT_DAWN, "bg_d", "branch_d")
            b = pic(SUNRISE, LIT_SUN, "bg_s", "branch_s")
            xs = np.arange(W, dtype=np.float32)[None, :]
            ys = np.arange(H, dtype=np.float32)[:, None]
            m = np.clip(((xs - ys * 0.35) - (W - wipe * (W + 700))) / 60.0, 0, 1)[..., None]
            rgb = a + (b - a) * m
        else:
            rgb = pic(SUNRISE, LIT_SUN, "bg_s", "branch_s")
        self.motes.draw(rgb, t, alpha=0.7 * wipe)
        z = 1.9 + 0.13 * smoothstep(0, 0.6, k)
        return cam(rgb, zoom=z, cx=650, cy=690, dx=-120, dy=-60)

    # -------------------------------------------------------------- C: gust
    def gust_wide(self, t):
        k = t - GUST
        i2 = int(t * FPS) // 2
        t2 = i2 * 2 / FPS
        g = keys(k, [(0.0, 0.15), (0.16, 1.0, 1.4), (0.4, 0.82)])
        rgb = self.wide(t, gust=g, tg=k)
        self.fg_blown(rgb, t2, g)
        flyers.draw(rgb, self.gust_leaves, k, light=1.05, smear=0.018, backlit=0.4)
        flyers.wind_lines(rgb, k, 1760, n=34, direction=(1.0, -0.34), alpha=0.55)
        sh = 7.0 * g
        dx = sh * math.sin(i2 * 7.3)
        dy = sh * 0.6 * math.cos(i2 * 11.1)
        return cam(rgb, zoom=1.06, cx=1000, cy=640, dx=dx, dy=dy)

    def snatch(self, t):
        k = t - SNATCH
        i2 = int(t * FPS) // 2
        t2 = i2 * 2 / FPS
        rgb = self.p["bg_s"].copy()
        flyers.draw(rgb, self.branch_leaves, k + 0.45, light=0.98, far_fade=("#ffd8c0", 0.5), pick=lambda q: q["depth"] < 0.4)
        over(rgb, self.p["branch_s"])
        x = 620
        self.contact(rgb, x, 210, 0.45)
        flap = 1 if i2 % 2 else -1
        wind = (1.0 + 0.12 * flap, 0.28)
        # where the feather is: out of the hollow on the left, over the valley
        fx_ = keys(k, [(0.0, -240.0), (0.14, 470.0, 1.0), (0.30, 1190.0, 1.1), (0.46, 1500.0), (0.65, 1830.0)])
        fy_ = keys(k, [(0.0, 640.0), (0.14, 400.0, 1.0), (0.30, 330.0), (0.46, 250.0), (0.65, 200.0)])
        seen = fx_ > x + 190
        if not seen:
            face = Face(open=0.0 if k < 0.04 else 0.5, shut="squeeze", mouth="tiny", ear_flat=1.1, wind=wind)
            yaw, up = 0.5, 0.25
        else:
            face = Face(style="wide", mouth="o", gape=0.45, ear_flat=0.35, brow="up", gaze=(0.7, 0.45), wind=wind)
            yaw, up = 0.78, 0.85 if k > 0.34 else 0.6
        self.hero(rgb, P.hugging, (x, E.top_y(x) + 22), SUNRISE, LIT_SUN, ("sn", seen, up, flap, face.open),
                  flip=1, head_yaw=yaw, head_up=up, face=face, tail_up=0.75 + 0.1 * flap, tremble=0.4 * flap)
        ang = math.atan2(-0.35, 1.0) + keys(k, [(0.0, 0.1), (0.14, 1.3), (0.30, 2.9), (0.46, 4.3), (0.65, 5.2)])
        length = keys(k, [(0.0, 560.0), (0.30, 430.0), (0.65, 260.0)])
        cel = Cel(fx_ - length, fy_ - length, 2 * length, 2 * length)
        tone = dict(cream="#ffe8c0", cream_sh="#d49c78", bar="#6a3820", bar_sh="#47201c", tip="#7a4424")
        hawk_feather(cel, fx_, fy_, length, ang, turn=0.35 + 0.5 * math.sin(k * 17), bend=0.12, tone=tone, lw=2.6)
        flyers.draw(rgb, self.branch_leaves, k + 0.45, light=1.05, smear=0.02, backlit=0.35,
                    pick=lambda q: q["depth"] >= 0.4)
        rg = cel.rgba()
        if k < 0.2:
            ker = np.zeros((1, 61), np.float32)
            ker[0, :31] = 1.0 / 31
            over(rgb, cv2.filter2D(rg, -1, ker) * 0.8, cel.x0 - 20, cel.y0)
        over(rgb, rg, cel.x0, cel.y0)
        flyers.wind_lines(rgb, k + 0.2, 1770, n=30, direction=(1.0, -0.2), alpha=0.5)
        sh = 6.0
        z = 1.34 - 0.1 * ease(k, 0.1, 0.55, 1.5)
        cx = keys(k, [(0.0, 700.0), (0.12, 700.0), (0.4, 1020.0, 1.5)])
        return cam(rgb, zoom=z, cx=cx, cy=640, dx=sh * math.sin(i2 * 7.3), dy=sh * 0.5 * math.cos(i2 * 11.1))

    # -------------------------------------------------------------- D: leap
    def leap(self, t):
        k = t - LEAP
        i2 = int(t * FPS) // 2
        rgb = self.p["bg_s"].copy()
        over(rgb, self.p["branch_s"])
        flyers.draw(rgb, self.branch_leaves, k + 1.0, light=1.02, far_fade=("#ffd8c0", 0.5),
                    pick=lambda q: q["depth"] < 0.5)
        wind = (0.8, 0.2)
        zoom, cx, cy = 1.24, 900.0, 620.0
        if k < 0.13:
            # one beat to gather: no thought in it, only the feather
            x = 700
            face = Face(brow="firm", mouth="o", gape=0.2, ear_flat=0.5, gaze=(0.7, 0.35), wind=wind)
            self.contact(rgb, x)
            self.hero(rgb, P.creeping, (x, E.top_y(x) + 22), SUNRISE, LIT_SUN, ("gather",), flip=1, phase=0,
                      crouch=1.15, face=face, tail_up=0.2, head_pitch=0.2)
        elif k < 0.30:
            # the smear off the bark
            j = 0 if k < 0.21 else 1
            x, y = (880, 690) if j == 0 else (1090, 580)
            face = Face(brow="firm", mouth="open", gape=0.7, ear_flat=0.9, gaze=(0.7, 0.2))
            cel, _ = P.render(P.leaping, (x, y), U * 0.98, SUNRISE, light=LIT_SUN, flip=1, ang=0.42 - 0.12 * j,
                              stretch_=1.28 - 0.14 * j, open_=0.3, face=face, reach=7.0)
            rg = cel.rgba()
            a = -(0.42 - 0.12 * j)
            L = 91
            ker = np.zeros((L, L), np.float32)
            c = L // 2
            cv2.line(ker, (c, c), (int(c - math.cos(a) * c), int(c - math.sin(a) * c)), 1.0, 1)
            ker /= ker.sum()
            trail = cv2.filter2D(rg, -1, ker)
            over(rgb, np.minimum(trail * 1.5, 1.0) * 0.7, cel.x0, cel.y0)
            over(rgb, rg, cel.x0, cel.y0)
            fx.speed_lines(rgb, (x, y), (1.0, -0.4), 1780 + j, n=44, length=(220, 640), width=(2, 8), alpha=0.8,
                           clear=170, spread=560)
        else:
            # hung in the air, arms out for the feather, the world beneath
            q = k - 0.30
            x = 1190 + 330 * q
            y = keys(q, [(0.0, 505.0), (0.26, 440.0, 1.6), (0.5, 520.0, 1.3), (0.7, 800.0, 1.2)])
            j = i2 % 2
            face = Face(style="normal", mouth="open", gape=0.45, ear_flat=0.5 + 0.1 * j, gaze=(0.75, 0.15),
                        wind=wind, reflect=0.9)
            if q > 0.4:
                face = Face(style="wide", mouth="o", gape=0.8, ear_flat=0.2, brow="up", gaze=(0.2, -0.8), wind=wind)
            ang = round(keys(q, [(0.0, 0.26), (0.3, 0.02), (0.7, -0.55)]), 2)
            self.hero(rgb, P.leaping, (int(x), int(y)), SUNRISE, LIT_SUN, ("air", j, ang, face.style), flip=1,
                      ang=ang, stretch_=0.9, open_=0.35 + 0.05 * j, face=face, U=U * 0.98, reach=6.5)
            # the feather, just out of reach
            fxx, fyy = x + 520 - 60 * q, y - 120 - 190 * q
            cel = Cel(fxx - 190, fyy - 190, 380, 380)
            tone = dict(cream="#ffe8c0", cream_sh="#d49c78", bar="#6a3820", bar_sh="#47201c", tip="#7a4424")
            hawk_feather(cel, fxx, fyy, 220, -0.9 + q * 3.1, turn=0.3 + 0.5 * math.sin(q * 11), bend=0.12, tone=tone)
            over(rgb, cel.rgba(), cel.x0, cel.y0)
            zoom = 1.24 - 0.1 * smoothstep(0, 0.6, q)
            cx = keys(q, [(0.0, 1080.0), (0.5, 1330.0, 1.4)])
            cy = keys(q, [(0.0, 560.0), (0.4, 540.0), (0.7, 690.0, 1.2)])
        flyers.draw(rgb, self.branch_leaves, k + 1.0, light=1.08, smear=0.012, backlit=0.35,
                    pick=lambda q_: q_["depth"] >= 0.5)
        self.motes.draw(rgb, t, alpha=0.5)
        return cam(rgb, zoom=zoom, cx=cx, cy=cy)

    def frame(self, t):
        if t < SCRAMBLE:
            rgb, x = self.creep(t)
            wig = EV["wiggle"] - START
            if t < wig:
                k = ease(t, -0.5, wig, 1.3)
                return cam(rgb, zoom=1.06 + 0.12 * k, cx=700 + 200 * k, cy=690, dx=-40 * k)
            k = ease(t, wig - 0.05, wig + 0.3, 1.6)
            return cam(rgb, zoom=1.18 + 0.48 * k, cx=900 + 40 * k, cy=690 - 20 * k, dx=-40 - 60 * k)
        if t < SUNUP:
            rgb, x = self.scramble(t)
            k = t - SCRAMBLE
            if k < 0.26:
                return cam(rgb, zoom=1.3, cx=760, cy=700)
            return cam(rgb, zoom=1.42 + 0.12 * smoothstep(0.26, 0.8, k), cx=660, cy=700, dx=-80)
        if t < WAKE:
            return self.sunrise_wide(t)
        if t < GUST:
            return self.waking_light(t)
        if t < SNATCH:
            return self.gust_wide(t)
        if t < LEAP:
            return self.snatch(t)
        return self.leap(t)
