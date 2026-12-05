"""Shot 9, The Far Branch (0:52 on).  A clumsy arrival, breath, the feather
given back to the wind, a red leaf for a hat, one look at us, and the title.

All times below are seconds from the start of the shot."""
import math

import cv2
import numpy as np

from .. import dragonfly as DF
from .. import title as TT
from ..bg import farside as F
from ..cel import Cel, ellipse_pts
from ..comp import cam, ease, keys, rim, smoothstep
from ..config import EV, FPS, H, W, rng
from ..core import hexc, over
from ..fx import Motes, breath, speed_lines
from ..hero import bite
from ..hero.glide import render_glide, view_matrix
from ..hero.head import Face
from ..hero.palette import SKY_WARM
from ..hero.parts import Ink, paw
from ..hero.poses import hugging, render, sitting, tumbling
from ..leaves import Leaf, draw_leaf, rot3

T0 = 52.0
LAND = EV["land"] - T0            # 0.35
SIT = 1.083
TAKE = 1.75
HOLD = 1.917
RELEASE = EV["release"] - T0      # 2.65
ON_HEAD = EV["leaf_head"] - T0    # 3.90
UP = EV["look_up"] - T0           # 4.35
US = EV["look_us"] - T0           # 4.85
PAPER = EV["paper"] - T0          # 5.55
INK_AT = EV["ink"] - T0           # 6.05
SEAL_AT = EV["seal"] - T0         # 7.85
TAG_AT = EV["tagline"] - T0       # 8.15
FADE = EV["fade_out"] - T0        # 10.0

U = 124.0
SX, SY = F.SEAT
LIGHT = (0.6, 0.7)


def d2r(v):
    return math.radians(v)


def paint():
    sky = F._sky()
    far, mid, near = F.valley_layers()
    # the same country seen past a long lens, for the close drawing
    country = sky.copy()
    for layer in (far, mid, near):
        country = layer[..., :3] + country * (1 - layer[..., 3:4])
    return dict(sky=sky, far=far, mid=mid, near=near, branch=F.branch(), soft=cv2.GaussianBlur(country, (0, 0), 4.6),
                close=F.close_branch())


def dip(t):
    """How far the bough is bent under the newcomer, at its seat."""
    tau = t - LAND
    if tau < 0:
        return 1.2 * math.sin(t * 1.9)
    bounce = 40.0 * math.exp(-2.7 * tau) * math.sin(2 * math.pi * 2.1 * tau)
    return bounce + 7.0 * min(1.0, tau * 5) + 1.2 * math.sin(t * 1.9)


def dip_at(x, t):
    return dip(t) * min(1.5, max(0.0, (F.PIVOT[0] - x) / (F.PIVOT[0] - SX)))


def shake(t):
    """The leaves' share of the blow."""
    tau = t - LAND
    return 0.0 if tau < 0 else math.exp(-3.0 * tau)


class Shot:
    def __init__(self, pl):
        self.p = pl
        self.back = F.back_leaves()
        self.front = F.front_leaves()
        self.paper = TT.paper()
        self.tex = TT.textures()
        self.title = TT.Lettering("The Maple Wind", 112, W / 2, 540, weight=0.19, seed=8101)
        self.tag = TT.Lettering("Let go, and the wind will hold you.", 41, W / 2, 898, weight=0.15, seed=8102)
        self.seal = TT.seal(134)
        self.motes = Motes(34, (620, 180, 2048, 900), 9700, color="#fff2c0", size=(1.2, 2.8), drift=(-12.0, -2.0))
        g = rng("s09", "leaves")
        cols = ("crimson", "scarlet", "vermilion", "orange", "amber")
        self.shaken = []
        spots = [(1905, 560), (2000, 640), (1840, 520), (1990, 420), (2040, 800), (1900, 600), (1980, 500),
                 (860, 880), (900, 850), (1850, 560), (1930, 680), (1780, 520), (840, 900)]
        for i in range(24):
            x, y = spots[i % len(spots)]
            self.shaken.append(dict(leaf=Leaf(97100 + i, kind="maple", color=str(g.choice(cols))),
                                    p=(x + g.normal(0, 55), y + g.normal(0, 40)), born=LAND + g.random() ** 2 * 0.5,
                                    v=(g.normal(-90, 190), g.normal(-170, 120)), fall=g.uniform(70, 150),
                                    size=g.uniform(24, 46), spin=g.normal(0, 3.0), tum=g.uniform(2.0, 5.5),
                                    ph=g.uniform(0, 6.28), sway=g.uniform(14, 46)))
        self.drift = []
        for i in range(11):
            self.drift.append(dict(leaf=Leaf(98200 + i, kind="ginkgo" if i % 4 == 0 else "maple",
                                             color="ginkgo" if i % 4 == 0 else str(g.choice(cols))),
                                   x=g.uniform(100, 2300), y=g.uniform(-300, 900), vx=g.uniform(-66, -24),
                                   vy=g.uniform(34, 74), size=g.uniform(9, 22), tum=g.uniform(1.4, 3.6),
                                   ph=g.uniform(0, 6.28)))
        self.bits = [(g.uniform(-1, 1), g.uniform(0.3, 1.0), g.uniform(2.0, 6.0), g.random()) for _ in range(30)]
        self.fly = DF.Fly(9800)

    # ------------------------------------------------------------ background
    def country(self, t):
        p = self.p
        k = ease(t, 0.2, 6.0, 1.3)
        hx, hy = F.HOME[0] + F.PAD, F.HOME[1] + F.PAD
        rgb = cam(p["sky"], 1.0 + 0.006 * k, hx, hy)[..., :3].copy()
        for name, z, drift in (("far", 0.012, -1.0), ("mid", 0.020, 0.0), ("near", 0.034, 1.6)):
            layer = cam(p[name], 1.0 + z * k, hx, hy, dx=drift * t)
            np.clip(layer, 0, 1, out=layer)
            rgb *= 1 - layer[..., 3:4]
            rgb += layer[..., :3]
        return rgb

    def bough(self, rgb, t):
        layer = self.p["branch"]
        deg = math.degrees(dip(t) / (F.PIVOT[0] - SX))
        M = cv2.getRotationMatrix2D(F.PIVOT, deg, 1.0)
        out = cv2.warpAffine(layer, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        rgb *= 1 - out[..., 3:4]
        rgb += out[..., :3]
        return out[..., 3]

    def clusters(self, rgb, which, t):
        cel = Cel(0, 0, W, H, ss=2)
        td = int(t * FPS) // 2 * 2 / FPS
        F.draw_clusters(cel, which, td, shake, sway_fn=lambda tt, x: (0.0, dip_at(x, tt)))
        over(rgb, cel.rgba())

    # --------------------------------------------------------------- leaves
    def loose_leaves(self, rgb, t):
        cel = Cel(0, 0, W, H, ss=2)
        td = int(t * FPS) // 2 * 2 / FPS
        for q in self.drift:
            x = q["x"] + q["vx"] * td + 26 * math.sin(q["ph"] + td * 1.7)
            y = q["y"] + q["vy"] * td + 14 * math.cos(q["ph"] + td * 2.3)
            if -40 < x < W + 40 and -40 < y < H + 40:
                R = rot3(0.5 + math.sin(q["ph"] + td * q["tum"]), 0.8 * math.sin(td * q["tum"] * 0.7), q["ph"] + td)
                draw_leaf(cel.ctx, q["leaf"], x, y, q["size"], R, light=1.08, tint=hexc("#a8c0ec"), tint_amt=0.22,
                          backlit=0.4)
        for q in self.shaken:
            a = td - q["born"]
            if a <= 0:
                continue
            drag = (1 - math.exp(-3.0 * a)) / 3.0
            x = q["p"][0] + q["v"][0] * drag + q["sway"] * math.sin(q["ph"] + a * 3.4) * min(1.0, a * 2)
            y = q["p"][1] + q["v"][1] * drag + q["fall"] * max(0.0, a - 0.22) + 9 * math.cos(q["ph"] + a * 6.8)
            if y > H + 60:
                continue
            R = rot3(0.6 + 0.9 * math.sin(q["ph"] * 2 + a * q["tum"]), 0.9 * math.sin(q["ph"] + a * q["tum"] * 0.8),
                     q["ph"] + a * q["spin"])
            draw_leaf(cel.ctx, q["leaf"], x, y, q["size"], R, light=1.04, backlit=0.35)
        over(rgb, cel.rgba())

    # ------------------------------------------------------------- squirrel
    def lit(self, cel, u):
        rgba = cel.rgba()
        rim(rgba, (-0.6, 0.8), hexc("#4c4490"), width=u * 0.17, strength=0.40, soft=1.0)
        rim(rgba, (0.72, -0.68), hexc("#ffe6a8"), width=max(2.0, u * 0.065), strength=0.92, soft=0.6)
        return rgba

    def cast_shadow(self, rgb, branch_a, x, y, rx, strength=0.46):
        m = np.zeros((H, W), np.float32)
        cv2.ellipse(m, (int(x - rx * 0.20), int(y + 20)), (int(rx), int(rx * 0.17)), 2, 0, 360, 1.0, -1, cv2.LINE_AA)
        m = cv2.GaussianBlur(m, (0, 0), 7.0) * (branch_a > 0.6)
        k = (m * strength)[..., None]
        rgb *= 1 - k * (1 - hexc("#2a1c58"))

    def glide_in(self, rgb, t, d):
        """Four drawings of arrival: falling out of the sky, braking too late."""
        i = min(3, d)
        pos = ((486.0, 150.0), (734.0, 292.0), (990.0, 488.0), (1214.0, 694.0))[i]
        u = (56.0, 74.0, 96.0, 120.0)[i]
        pitch = (30.0, 34.0, 46.0, 64.0)[i]
        yaw = (34.0, 32.0, 22.0, 8.0)[i]
        roll = (16.0, 18.0, 10.0, -6.0)[i]
        face = Face(style="wide" if i >= 2 else "normal", brow="firm" if i < 2 else "worry", mouth="none",
                    ear_flat=0.7, wind=(-0.8, 0.5), glint=1.2)
        V = view_matrix(face="front", pitch=d2r(pitch), yaw=d2r(yaw), roll=d2r(roll))
        cel, a = render_glide(pos, u, V, SKY_WARM, light=LIGHT, seed=d % 3, head_pitch=d2r(22), head_yaw=d2r(10),
                              head_roll=d2r(6), face=face, spread=1.0, billow=(0.4, 0.45, 0.7, 0.9)[i],
                              flutter=1.0, drawing=d, tail_len=0.8, tail_lift=(0.0, 0.1, 0.35, 0.7)[i],
                              arm_up=(0.0, 0.0, 0.2, 0.45)[i])
        speed_lines(rgb, (pos[0] - u * 1.6, pos[1] - u * 1.2), (1.0, 0.72), 9500 + d, n=22, length=(u * 1.2, u * 3.6),
                    width=(1.4, 4.0), color="#ffffff", alpha=0.62, clear=u * 0.9, spread=u * 2.4)
        over(rgb, self.lit(cel, u), cel.x0, cel.y0)
        if "mouth" in a:
            bite.held(rgb, a["mouth"], u, angle=d2r(24), length=u * 2.0, detail=u > 90)

    def impact(self, rgb, t, d):
        """One smeared drawing at the moment of contact."""
        oy = SY + dip(t) + 8
        face = Face(open=0.0, shut="squeeze", mouth="none", ear_flat=1.1)
        cel, a = render(hugging, (SX - 60, oy), U, SKY_WARM, light=LIGHT, seed=d, face=face, flip=1, head_yaw=0.5,
                        tail_up=0.9)
        rgba = self.lit(cel, U)
        h, w = rgba.shape[:2]
        # stretched along its flight, squashed against the wood
        cx, cy = SX - 60 - cel.x0, oy - cel.y0
        M = np.float32([[1.20, -0.24, cx * (1 - 1.20) + cy * 0.24], [0.0, 0.84, cy * (1 - 0.84)]])
        rgba = cv2.warpAffine(rgba, M, (w, h), flags=cv2.INTER_LINEAR)
        ghost = cv2.warpAffine(rgba, np.float32([[1, 0, -58], [0, 1, -40]]), (w, h))
        over(rgb, ghost * 0.30, cel.x0, cel.y0)
        over(rgb, rgba, cel.x0, cel.y0)
        if "mouth" in a:
            m = M @ np.array((a["mouth"][0] - cel.x0, a["mouth"][1] - cel.y0, 1.0)) + (cel.x0, cel.y0)
            bite.held(rgb, m, U, angle=d2r(8), length=U * 2.0, detail=True)

    def blow(self, rgb, t):
        """Strokes of the knock, and moss thrown off the bark."""
        tau = t - LAND
        if tau < 0 or tau > 0.55:
            return
        cel = Cel(SX - 460, SY - 320, 920, 460, ss=2)
        if tau < 0.17:
            g = rng("s09", "blow", int(tau * 12))
            for k in range(13):
                a = math.pi + k / 12 * math.pi + g.normal(0, 0.06)
                r0, r1 = g.uniform(190, 240), g.uniform(270, 390)
                p0 = (SX - 40 + math.cos(a) * r0 * 1.25, SY + math.sin(a) * r0 * 0.72)
                p1 = (SX - 40 + math.cos(a) * r1 * 1.25, SY + math.sin(a) * r1 * 0.72)
                cel.stroke_var(np.array([p0, ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2), p1]), [7.0, 3.6, 0.4],
                               hexc("#fffdf2"), 0.95 - tau * 3)
        for vx, vy, r, k in self.bits:
            x = SX - 30 + vx * 420 * tau + vx * 90
            y = SY - 6 - vy * 330 * tau + 900 * tau * tau
            col = hexc("#93a438") if k > 0.4 else hexc("#5e3a2a")
            ang = k * 6.0 + tau * 14
            pts = ellipse_pts(0, 0, r * 1.5, r * 0.8, n=7)
            R = np.array([[math.cos(ang), -math.sin(ang)], [math.sin(ang), math.cos(ang)]])
            pts = pts @ R.T + (x, y)
            cel.fill(pts, col, max(0.0, 1.0 - tau / 0.55))
        over(rgb, cel.rgba(), cel.x0, cel.y0)

    def tumble(self, rgb, t, d):
        k = max(0, min(3, d - 5))
        x = (1276.0, 1346.0, 1410.0, 1420.0)[k]
        lift = (30.0, 92.0, 56.0, 0.0)[k]
        ang = (-1.1, -2.7, -4.3, -5.8)[k]
        y = SY + dip_at(x, t) - U * 0.92 - lift
        face = Face(open=0.0, shut="squeeze", mouth="none", ear_flat=1.0)
        cel, a = render(tumbling, (x, y), U * 0.94, SKY_WARM, light=LIGHT, seed=d, face=face, ang=ang, limbs=k,
                        head_yaw=0.2, loose=(1.0, 1.08, 0.95, 0.8)[k])
        if k < 3:
            speed_lines(rgb, (x - 190, y - 40 + 30 * k), (1.0, 0.1 * k), 9510 + d, n=9, length=(90, 230),
                        width=(1.5, 3.4), color="#ffffff", alpha=0.5, clear=130, spread=150)
        over(rgb, self.lit(cel, U), cel.x0, cel.y0)
        if "mouth" in a and "nose" in a:
            up = a["mouth"] - a["nose"]
            tilt = math.atan2(up[1], up[0]) - math.pi / 2
            bite.held(rgb, a["mouth"], U * 0.94, angle=tilt + 0.15, length=U * 1.9, detail=True)

    def sprawl(self, rgb, branch_a, t, d):
        oy = SY + dip(t) + 10
        woke = t >= 0.917
        if woke:
            face = Face(open=1.0, style="wide", brow="up", mouth="none", ear_flat=0.5, gaze=(-0.4, -0.2), glint=1.3)
        else:
            face = Face(open=0.0, shut="squeeze", mouth="none", ear_flat=1.2)
        self.cast_shadow(rgb, branch_a, SX, SY + dip(t), U * 1.7)
        cel, a = render(hugging, (SX + 4, oy), U, SKY_WARM, light=LIGHT, seed=d % 3, face=face, flip=-1,
                        head_yaw=0.45, head_up=0.12 if woke else 0.0, tail_up=max(0.1, 0.9 - (t - 0.75) * 2.4),
                        tremble=1.0 if (not woke and d % 2) else 0.0)
        over(rgb, self.lit(cel, U), cel.x0, cel.y0)
        if "mouth" in a:
            bite.held(rgb, a["mouth"], U, angle=d2r(-6), length=U * 2.05, detail=True)

    def pose(self, t, d):
        """Everything about the seated drawing at time t."""
        td = d / 12.0
        k = dict(arms="chest", yaw=-0.12, pitch=0.0, roll=0.0, puff=0.0, breathe=0.0, head_dy=0.0, head_dx=0.0,
                 tail_sway=0.5 * math.sin(td * 2.1))
        f = dict(mouth="none", ear_flat=0.15, wind=(-0.25, 0.1), glint=1.15, blush=0.45)
        feather = "mouth"
        if td < SIT + 0.16:                       # heaving itself up, all fluffed
            k.update(puff=1.0, head_dy=-0.34 if td < SIT + 0.08 else -0.14, yaw=-0.2)
            f.update(open=0.0, shut="sleep", ear_flat=0.7)
        elif td < 1.667:                          # catching its breath
            ph = (td - SIT) * 2.6
            beat = max(0.0, math.sin(ph * 2 * math.pi))
            k.update(puff=0.92 - 0.2 * (td - SIT), breathe=beat * 1.7, head_dy=0.05 * beat - 0.07, yaw=-0.1,
                     pitch=0.04 * beat)
            f.update(open=0.0, shut="happy", ear_flat=0.55)
        elif td < TAKE:
            k.update(puff=0.6, yaw=-0.1)
            f.update(open=0.55, gaze=(0.0, -0.5))
        elif td < HOLD:                           # the paws come up for it
            k.update(arms="hold", puff=0.45, head_dy=-0.12, pitch=-0.16, yaw=-0.1)
            f.update(open=0.75, gaze=(0.0, -0.8))
            feather = "taking"
        elif td < RELEASE:                        # looking at what it brought
            blink = 2.25 <= td < 2.34
            soft = ease(td, HOLD, 2.25)
            k.update(arms="hold", puff=0.45 - 0.35 * soft, head_dy=-0.06, pitch=-0.30, yaw=-0.08,
                     roll=0.07 * ease(td, 2.0, 2.4), breathe=0.35 * math.sin(td * 5.0))
            f.update(open=0.0 if blink else 0.86, shut="sleep", gaze=(-0.1, -0.85), mouth="smile", blush=0.6,
                     glint=1.3)
            feather = "paws"
        elif td < RELEASE + 0.09:
            k.update(arms="hold", head_dy=0.0, pitch=-0.12)
            f.update(gaze=(-0.2, -0.2), mouth="tiny")
            feather = "gone"
        elif td < 3.25:                           # it opens its paws
            go = ease(td, RELEASE, 3.2)
            k.update(arms="open", yaw=-0.12 - 0.48 * go, pitch=-0.08 + 0.24 * go, roll=0.07 - 0.1 * go)
            f.update(style="normal", gaze=(-0.9, 0.35), mouth="o" if td < 3.0 else "smile", gape=0.18,
                     wind=(-0.22, 0.12), glint=1.4)
            feather = "gone"
        elif td < ON_HEAD:                        # watching it away
            blink = 3.58 <= td < 3.66
            k.update(arms="chest", yaw=-0.60, pitch=0.14, roll=-0.03, breathe=0.3 * math.sin(td * 4.0))
            f.update(open=0.0 if blink else 1.0, shut="sleep", gaze=(-0.95, 0.25), mouth="smile", wind=(-0.2, 0.1),
                     glint=1.3)
            feather = "gone"
        elif td < UP:                             # something lands
            bump = td < ON_HEAD + 0.17
            k.update(yaw=-0.45 + 0.35 * ease(td, ON_HEAD, ON_HEAD + 0.4), pitch=0.02 if not bump else -0.08,
                     head_dy=-0.10 if bump else -0.01)
            f.update(open=0.0 if bump else 1.0, shut="sleep" if bump else "sleep", mouth="tiny", ear_flat=0.4 if bump else 0.1,
                     ear_l=0.35 if bump else 0.0, ear_r=-0.25 if bump else 0.0, gaze=(-0.2, 0.2))
            feather = "gone"
        elif td < US:                             # what is that?
            up = td >= UP + 0.12
            k.update(yaw=-0.06, pitch=0.34 if up else 0.12, head_dy=0.05 if up else 0.0, roll=-0.03)
            f.update(gaze=(0.05, 1.0 if up else 0.35), brow="up", mouth="o", gape=0.16, glint=1.35, wind=(-0.1, 0.05))
            feather = "gone"
        else:                                     # and then, us
            blink = 5.17 <= td < 5.26
            tilt = ease(td, US, US + 0.35)
            k.update(yaw=0.0, pitch=-0.02, roll=-0.13 * tilt, breathe=0.35 * math.sin((td - US) * 4.2))
            f.update(open=0.0 if blink else 1.0, shut="happy", gaze=(0.0, 0.0), mouth="smile" if td < 5.3 else "open",
                     gape=0.35, blush=0.8, glint=1.55, wind=(-0.12, 0.05), ear_r=0.25 if 5.05 < td < 5.15 else 0.0)
            feather = "gone"
        return k, f, feather

    def seated(self, rgb, branch_a, t, d):
        k, f, feather = self.pose(t, d)
        oy = SY + dip(t) + 12
        self.cast_shadow(rgb, branch_a, SX + 20, SY + dip(t), U * 1.45)
        cel, a = render(sitting, (SX, oy), U, SKY_WARM, light=LIGHT, seed=d % 3, face=Face(**f), **k)
        over(rgb, self.lit(cel, U), cel.x0, cel.y0)
        mouth = a.get("mouth")
        if feather == "mouth" and mouth is not None:
            bite.held(rgb, mouth, U, angle=d2r(14), length=U * 2.15, detail=True)
        elif feather in ("taking", "paws") and "paw_l" in a:
            mid = (a["paw_l"] + a["paw_r"]) / 2 + (U * 0.06, -U * 0.03)
            if feather == "taking" and mouth is not None:
                mid = mid * 0.45 + bite.centre_of(mouth, U, d2r(10), U * 2.15) * 0.55
            fr, x0, y0 = bite.feather_cel(mid, U * 2.15, d2r(-11), turn=0.18, bend=0.12)
            over(rgb, fr, x0, y0)
            if feather == "paws":
                self.fingers(rgb, a, d)
        return a

    def fingers(self, rgb, a, d):
        """The little hands closed over the quill and vane."""
        lw = 2.4 + 1.5 * min(1.0, U / 320.0)
        for s, key, ang in ((-1, "paw_l", -2.9), (1, "paw_r", math.pi + 2.9)):
            c = a[key]
            cel = Cel(c[0] - U * 0.5, c[1] - U * 0.5, U, U)
            ink = Ink(cel, SKY_WARM, U, LIGHT, lw, d % 3, (0.0, 0.0))
            paw(ink, c + np.array((0.0, U * 0.01)), 0.15, ang, spread=0.12)
            over(rgb, self.lit(cel, U * 0.5), cel.x0, cel.y0)

    # ------------------------------------------------------- the two gifts
    def flying_feather(self, rgb, t):
        a = int((t - RELEASE) * 12) / 12.0
        if a < 0 or t < RELEASE + 0.083:
            return
        tt = RELEASE + a
        table = ((RELEASE, 1368, 728, 1.00), (2.95, 1262, 628, 0.90), (3.35, 1102, 506, 0.68), (3.8, 918, 446, 0.46),
                 (4.4, 744, 404, 0.29), (5.0, 622, 396, 0.18), (5.7, 548, 372, 0.10))
        x = float(np.interp(tt, [r[0] for r in table], [r[1] for r in table]))
        y = float(np.interp(tt, [r[0] for r in table], [r[2] for r in table]))
        s = float(np.interp(tt, [r[0] for r in table], [r[3] for r in table]))
        y += math.sin(a * 5.6) * 38 * s * min(1.0, a * 2)
        x += math.sin(a * 3.1 + 1.0) * 18 * s
        ang = d2r(-11) + math.sin(a * 3.4) * 0.8 + a * 0.5
        length = U * 2.15 * s
        fr, x0, y0 = bite.feather_cel((x, y), length, ang, turn=0.18 + math.sin(a * 4.4) * 0.78,
                                      bend=0.12 + 0.05 * math.sin(a * 7))
        over(rgb, fr, x0, y0)
        # the wind that takes it
        cel = Cel(x - 220, y - 160, 560, 320, ss=2)
        for j, (dy, ph, ln) in enumerate(((-34, 0.0, 1.0), (22, 2.1, 0.75), (48, 4.0, 0.55))):
            u = np.linspace(0, 1, 26)
            px = x + 70 * s + u * 230 * ln * (0.4 + s)
            py = y + dy * s + np.sin(u * 5.0 + ph - a * 9) * 15 * s + u * u * 46 * s
            fade = max(0.0, 1.0 - a / 1.8) * min(1.0, max(0.0, a - 0.38) * 5)
            cel.stroke_var(np.stack([px, py], 1), np.sin(u * math.pi) * 3.6 * (0.4 + s), hexc("#ffffff"), 0.80 * fade)
        over(rgb, cel.rgba(), cel.x0, cel.y0)

    def red_leaf(self, rgb, t, anchors, U=U):
        """The single leaf: swinging down out of the sky, then at rest on its head."""
        leaf = getattr(self, "_hat", None)
        if leaf is None:
            leaf = self._hat = Leaf(99001, kind="maple", color="crimson")
        start = 2.95
        if t < start:
            return
        d = int(t * 12)
        top = anchors.get("top")
        if top is None:
            return
        rest = (top[0] - U * 0.10, top[1] + U * 0.05)
        size = U * 0.80
        if t < ON_HEAD:
            td = d / 12.0
            u = min(1.0, max(0.0, (td - start) / (ON_HEAD - start)))
            e = u ** 1.15
            sway = math.sin(u * math.pi * 3.0)
            x = rest[0] + 170 * (1 - u) + sway * 105 * (1 - u * u)
            y = -90 + (rest[1] + 90) * e - abs(math.cos(u * math.pi * 3.0)) * 22 * (1 - u)
            R = rot3(0.55 + 0.6 * (1 - u) * math.cos(u * 9) + 0.45 * u, -0.55 * math.cos(u * math.pi * 3.0) * (1 - u) + 0.1,
                     math.pi * 0.9 + sway * 0.7 * (1 - u) + 0.35 * u)
        else:
            a = t - ON_HEAD
            wob = math.exp(-6 * a) * math.sin(a * 30)
            x, y = rest[0], rest[1] + wob * 5
            roll = -0.13 * ease(t, US, US + 0.35)
            R = rot3(1.0 + wob * 0.2, 0.1 + 0.03 * math.sin(t * 2.6), math.pi * 0.9 + 0.35 + roll + wob * 0.16)
        # its shadow on the fur, once it has settled
        if t >= ON_HEAD:
            sh = Cel(x - size * 1.4, y - size, size * 2.8, size * 2.2, ss=2)
            draw_leaf(sh.ctx, leaf, x - 6, y + 13, size, R, light=0.0, line=False, vein=False)
            s = sh.rgba()
            under = s[..., 3:4] * 0.20
            patchy = np.zeros_like(s)
            patchy[..., :3] = hexc("#241448") * under
            patchy[..., 3:4] = under
            over(rgb, patchy, sh.x0, sh.y0)
        cel = Cel(x - size * 1.6, y - size * 1.4, size * 3.2, size * 2.8, ss=3)
        draw_leaf(cel.ctx, leaf, x, y, size, R, light=1.08, backlit=0.35)
        over(rgb, self.lit(cel, U * 0.5), cel.x0, cel.y0)

    def dragonfly(self, rgb, t):
        if not 1.25 <= t < 3.4:
            return
        d = int(t * FPS)
        x = float(np.interp(t, (1.25, 1.55, 2.3, 2.45, 3.0, 3.4), (480, 888, 922, 836, 800, -90)))
        y = float(np.interp(t, (1.25, 1.55, 2.3, 2.45, 3.0, 3.4), (700, 640, 662, 576, 590, 300)))
        step = d // 4
        x += math.sin(step * 2.3) * 7
        y += math.cos(step * 1.9) * 6
        cel = Cel(x - 90, y - 90, 180, 180, ss=3)
        heading = -0.18 if t < 3.0 else -2.7
        DF.draw(cel, self.fly, x, y, 46.0, heading, d, tilt=0.55, haze=hexc("#a8c0ec"), fog=0.0,
                flash_bias=1.0 if d % 5 == 0 else 0.0, alpha=1.0)
        over(rgb, cel.rgba(), cel.x0, cel.y0)

    # -------------------------------------------------------- close drawing
    def close(self, t, d):
        """Near by: the leaf, and then its eyes on ours."""
        cu, cx = 252.0, 1090.0
        cy = 566.0 + 2.12 * cu
        k = ease(t, UP, PAPER + 0.5, 1.2)
        rgb = cam(self.p["soft"], 1.52 + 0.05 * k, F.HOME[0] + F.PAD, F.HOME[1] + F.PAD + 30)[..., :3].copy()
        td = d / 12.0
        # leaves close to the lens, thrown far out of focus
        lens = Cel(0, 0, W, H, ss=1)
        for i, (x, y, s, col) in enumerate(((1900, 130, 190, "vermilion"), (2030, 330, 150, "amber"),
                                            (1760, 20, 150, "scarlet"), (1985, 640, 120, "crimson"),
                                            (80, 1040, 150, "scarlet"), (250, 1130, 120, "orange"))):
            sway = math.sin(td * 1.6 + i * 2.2) * 0.07
            draw_leaf(lens.ctx, Leaf(99100 + i, kind="maple", color=col), x + sway * 90, y, s,
                      rot3(0.5 + 0.2 * math.sin(i * 3.1), 0.3 * math.cos(i * 1.7), math.pi + 0.7 * math.sin(i * 5.0) + sway),
                      light=1.05, line=False, backlit=0.5)
        over(rgb, cv2.GaussianBlur(lens.rgba(), (0, 0), 9.0))
        wood = self.p["close"]
        rgb *= 1 - wood[..., 3:4]
        rgb += wood[..., :3]
        self.cast_shadow(rgb, wood[..., 3], cx + 30, cy - 14, cu * 1.5, strength=0.42)
        kw, f, _ = self.pose(t, d)
        cel, a = render(sitting, (cx, cy), cu, SKY_WARM, light=LIGHT, seed=d % 3, face=Face(**f), **kw)
        over(rgb, self.lit(cel, cu), cel.x0, cel.y0)
        self.red_leaf(rgb, t, a, U=cu)
        air = Cel(0, 0, W, H, ss=2)
        for i, q in enumerate(self.drift[:7]):
            x = (q["x"] * 1.3 + q["vx"] * 2.2 * td) % (W + 200) - 100
            y = (q["y"] + q["vy"] * 1.8 * td) % (H + 200) - 100
            if abs(x - cx) < 420 and 300 < y < 950:
                continue                                   # nothing crosses its face
            R = rot3(0.5 + math.sin(q["ph"] + td * q["tum"]), 0.8 * math.sin(td * q["tum"] * 0.7), q["ph"] + td)
            draw_leaf(air.ctx, q["leaf"], x, y, q["size"] * 1.6, R, light=1.1, backlit=0.45)
        over(rgb, air.rgba())
        self.motes.draw(rgb, t, alpha=0.6)
        return self.sunlight(rgb)

    def sunlight(self, rgb):
        # morning sun from over the right shoulder
        xs = (np.arange(W, dtype=np.float32) - 2200.0) / 1100.0
        ys = (np.arange(H, dtype=np.float32) + 120.0) / 820.0
        glow = np.exp(-(xs[None, :] ** 2 + ys[:, None] ** 2) * 1.3)[..., None] * 0.26
        return 1 - (1 - np.clip(rgb, 0, 1)) * (1 - glow * hexc("#ffdc98"))

    # ----------------------------------------------------------- the frame
    def picture(self, t):
        d = int(t * 12 + 1e-6)
        if d / 12.0 >= UP:
            return self.close(t, d)
        rgb = self.country(t)
        self.dragonfly(rgb, t)
        self.clusters(rgb, self.back, t)
        branch_a = self.bough(rgb, t)
        if t < LAND - 0.02:
            self.glide_in(rgb, t, d)
        elif t < 0.417:
            self.impact(rgb, t, d)
        elif t < 0.75:
            self.tumble(rgb, t, d)
        elif t < SIT:
            self.sprawl(rgb, branch_a, t, d)
        else:
            anchors = self.seated(rgb, branch_a, t, d)
            self.flying_feather(rgb, t)
            self.red_leaf(rgb, t, anchors)
        self.blow(rgb, t)
        self.clusters(rgb, self.front, t)
        self.loose_leaves(rgb, t)
        self.motes.draw(rgb, t, alpha=0.55)
        if SIT + 0.1 <= t < 1.75:
            for i, born in enumerate((1.22, 1.52)):
                breath(rgb, SX - 34, SY - U * 1.78, (t - born) / 0.5, direction=(-1.0, 0.18), size=1.15, seed=9600 + i,
                       color="#ffffff")
        return self.sunlight(rgb)

    def card(self, t):
        rgb = self.paper.copy()
        first = self.title.strokes[0]["p"][0]
        TT.bloom(rgb, first[0], first[1], (t - INK_AT) / 0.62, self.tex)
        prog = keys(t, ((INK_AT + 0.12, 0.0), (INK_AT + 0.52, 0.22, 1.4), (INK_AT + 0.60, 0.245),
                        (INK_AT + 1.05, 0.57, 1.3), (INK_AT + 1.12, 0.60), (INK_AT + 1.66, 1.0, 1.5)))
        self.title.draw(rgb, prog, self.tex, bloom=prog < 0.999)
        TT.stamp_seal(rgb, self.seal, 1604, 726, t - SEAL_AT)
        tag = keys(t, ((TAG_AT, 0.0), (TAG_AT + 1.1, 1.0, 1.15)))
        self.tag.draw(rgb, tag, self.tex, bloom=tag < 0.999)
        return rgb

    def frame(self, t):
        k = smoothstep(PAPER, PAPER + 0.5, t)
        if k >= 1.0:
            rgb = self.card(t)
        else:
            rgb = self.picture(t)
            if k > 0:
                rgb = rgb * (1 - k) + self.card(t) * k
        fade = smoothstep(FADE, FADE + 0.46, t)
        if fade > 0:
            rgb = rgb * (1 - fade)
        return rgb

    def finish_args(self, t):
        k = float(smoothstep(PAPER, PAPER + 0.5, t))
        fade = float(smoothstep(FADE, FADE + 0.46, t))
        return dict(halation=0.24 * (1 - k), vignette=1.0 - 0.6 * k, grain=(0.011 - 0.005 * k) * (1 - fade))
