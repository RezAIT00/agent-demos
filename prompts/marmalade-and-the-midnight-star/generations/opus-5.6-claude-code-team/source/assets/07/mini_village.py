"""The village as a snow globe shows it: few houses, large roofs, a tall tree. It takes the place of the true village (1:1000) in SH150B once the lens is outside the glass (shots/SH150B/fx.py):
from there the true one is a blue band, because forest and roofs are smaller than the blur. Metres, origin = foot of the globe. All parts are called PRP_snowglobe_mini_*."""
import math

import numpy as np

from core import world as W
from p7 import A, principled, rz

C = np.array(W.GLOBE_CENTRE, float)
TREE = (0.0, 0.030)                                                 # x, y of its foot
TREE_H = 0.056
ROOF, WINDOW = "#EAF1FC", "#FFB44E"


def ground(x, y):
    """Height of the snow: a flat hill that falls to the glass."""
    r = np.hypot(x, y)
    return C[2] - 0.031 + 0.0035 * math.cos(min(1.0, r / 0.09) * math.pi / 2) - 0.011 * max(0.0, (r - 0.085) / 0.062) ** 2 + 0.0008 * math.sin(x * 95 + 1) * math.sin(y * 80)


STAR = (TREE[0], TREE[1], ground(*TREE) + TREE_H + 0.0045)           # middle of the star

# x, y, width, depth, wall height, roof height, turn (degrees), wall colour. The street to the tree stays open; the houses at the sides turn towards the lens.
HOUSES = ((-0.027, -0.012, 0.019, 0.018, 0.0125, 0.0120, 10, "#D81F55"), (0.028, -0.014, 0.018, 0.019, 0.0135, 0.0115, -12, "#F2A81E"),
          (-0.053, 0.006, 0.021, 0.018, 0.0115, 0.0130, 22, "#3F9BEE"), (0.055, 0.004, 0.020, 0.018, 0.0120, 0.0125, -24, "#12908A"),
          (-0.031, 0.050, 0.020, 0.018, 0.0150, 0.0125, 8, "#7446C4"), (0.034, 0.052, 0.021, 0.018, 0.0145, 0.0130, -8, "#F25F48"),
          (-0.083, 0.030, 0.021, 0.019, 0.0120, 0.0130, 36, "#3CC795"), (0.086, 0.028, 0.021, 0.019, 0.0115, 0.0130, -36, "#D81F55"),
          (-0.066, 0.066, 0.020, 0.018, 0.0140, 0.0120, 20, "#F2A81E"), (0.069, 0.068, 0.020, 0.018, 0.0140, 0.0120, -20, "#3F9BEE"),
          (-0.080, -0.022, 0.019, 0.018, 0.0110, 0.0120, 48, "#12908A"), (0.082, -0.026, 0.019, 0.018, 0.0110, 0.0120, -50, "#7446C4"))
FIRS = ((-0.108, 0.004, 0.019), (0.110, -0.002, 0.018), (-0.103, 0.058, 0.021), (0.106, 0.056, 0.020), (-0.047, 0.092, 0.019), (0.050, 0.094, 0.020), (0.0, 0.092, 0.018), (-0.056, -0.052, 0.011), (0.060, -0.056, 0.011), (-0.118, 0.030, 0.015), (0.120, 0.026, 0.015))


def build(P, snow):
    """snow: a snow material that costs little."""
    k = P.kit()
    s = k.mats.append(snow) or 0
    wood, trim = k.mat("mini_wood", "#4A2A1A", rough=0.7), k.mat("mini_trim", "#FFF3E2", rough=0.7)            # painted houses, white trim, coloured bulbs: the look of the film since 22 Dec, 18:00
    eaves = [k.mat(f"mini_eaves_{q}", c, emit=e) for q, (c, e) in enumerate((("#FFC259", 12.0), ("#FF3E62", 9.0), ("#2CE0D0", 8.0), ("#FF5CC0", 8.0), ("#5AA0FF", 9.0)))]
    win = k.mat("mini_window", WINDOW, emit=7.0)
    ice = k.mat("mini_ice", "#2C5F86", rough=0.12, coat=0.5)
    lamp = k.mat("mini_lamp", "#FFC873", emit=16.0)
    # the ground: a lens of snow, open towards the bottom of the globe (a foot down to the base looked like a cake stand and hid his eye, 22 Dec)
    n, m = P.seg(40), 14
    V, F = [], []
    for side in (0, 1):
        for i in range(m + 1):
            r = 0.1475 * i / m
            for j in range(n):
                a = 2 * math.pi * j / n
                x, y = r * math.cos(a), r * math.sin(a)
                rim = ground(0.1475 * math.cos(a), 0.1475 * math.sin(a))
                V.append((x, y, ground(x, y) if side == 0 else rim - 0.0060 * (1 - (r / 0.1475) ** 2)))
    q = (m + 1) * n
    for side in (0, 1):
        for i in range(m):
            for j in range(n):
                a, b = side * q + i * n + j, side * q + i * n + (j + 1) % n
                f = (a, a + n, b + n, b)
                F.append(f if side == 0 else f[::-1])
    k.add("ground", V, F, s)
    # the pond in front, with its ring of lamps
    px, py, rx_, ry_ = 0.0, -0.066, 0.036, 0.021
    an = np.linspace(0, 2 * math.pi, 40, endpoint=False)
    z = max(ground(px + rx_ * math.cos(t), py + ry_ * math.sin(t)) for t in an) + 0.0004
    k.add("pond", [(px, py, z)] + [(px + rx_ * math.cos(t), py + ry_ * math.sin(t), z) for t in an], [(0, i + 1, (i + 1) % 40 + 1) for i in range(40)], ice)
    k.torus("bank", (px, py, z - 0.0004), rx_ + 0.002, 0.0022, s, seg=40, sub=8, scale=(1, ry_ / rx_ * 1.05, 0.9))
    for i in range(12):
        t = 2 * math.pi * (i + 0.5) / 12
        x, y = px + (rx_ + 0.006) * math.cos(t), py + (ry_ + 0.006) * math.sin(t)
        k.rod("post", [(x, y, ground(x, y)), (x, y, ground(x, y) + 0.0055)], 0.00035, wood, seg=5)
        k.ball("lamp", (x, y, ground(x, y) + 0.0062), 0.0010, lamp, seg=8, rings=6)
    # houses
    for i, (x, y, w, d, h, rh, turn, col) in enumerate(HOUSES):
        R, o = rz(turn), A(x, y, ground(x, y) - 0.0008)
        wall = k.mat(f"mini_wall_{col[1:]}", col, rough=0.8)
        put = lambda V: np.asarray(V, float) @ R.T + o
        front, half = -d / 2, w / 2
        k.add("walls", put([(-half, front, 0), (half, front, 0), (half, -front, 0), (-half, -front, 0), (-half, front, h), (half, front, h), (half, -front, h), (-half, -front, h), (0, front, h + rh), (0, -front, h + rh)]),
              [(0, 1, 5, 8, 4), (2, 3, 7, 9, 6), (1, 2, 6, 5), (3, 0, 4, 7), (0, 3, 2, 1)], wall)
        # the roof: a thick white blanket with round edges, further out than the walls
        e, th = 0.0028, 0.0034
        for sg in (-1, 1):
            a = math.atan2(rh, half)
            ln = math.hypot(rh, half) + e + 0.001
            Rr = R @ np.array([[math.cos(a), 0, -sg * math.sin(a)], [0, 1, 0], [sg * math.sin(a), 0, math.cos(a)]]).T
            mid = A(sg * (half + e * math.cos(a)) / 2, 0, h + rh / 2 - e * math.sin(a) / 2 + th * 0.35)
            k.rbox("roof", o + R @ mid, (ln, d + 2 * e, th), th * 0.48, s, rot=Rr, n=2)
        k.rod("ridge", [o + R @ A(0, front - e * 0.9, h + rh + th * 0.4), o + R @ A(0, -front + e * 0.9, h + rh + th * 0.4)], th * 0.55, s, seg=8, caps=2)
        cx = half * 0.45 * (1 if i % 2 else -1)
        k.rbox("chimney", o + R @ A(cx, d * 0.18, h + rh * 0.95), (0.0032, 0.0032, 0.0085), 0.0004, k.mat("mini_brick", "#7A3527", rough=0.9), rot=R, n=1)
        k.ball("chimney_snow", o + R @ A(cx, d * 0.18, h + rh * 0.95 + 0.0046), (0.0023, 0.0023, 0.0012), s, seg=8, rings=6)
        # windows: large, so that they are lights and not dots
        for q_, ww, zz, wh in ((-0.27, 0.30, 0.50, 0.46), (0.27, 0.30, 0.50, 0.46)):
            for yy, tw in ((front - 0.0002, 0), (-front + 0.0002, 0)):
                k.box("window", o + R @ A(q_ * w, yy, zz * h + 0.001), (ww * w, 0.0006, wh * h), win, yaw=turn)
        k.box("gable", o + R @ A(0, front - 0.0002, h + rh * 0.30), (0.20 * w, 0.0006, 0.36 * rh), win, yaw=turn)
        for sg in (-1, 1):
            k.box("side", o + R @ A(sg * (half + 0.0001), 0, 0.52 * h), (0.0006, 0.42 * d, 0.44 * h), win, yaw=turn)
        for zc in (0.02, 0.98):
            k.box("beam", o + R @ A(0, front - 0.0003, zc * h + 0.0004), (w * 1.02, 0.0008, 0.0009), trim, yaw=turn)
        for xc in (-0.5, 0, 0.5):
            k.box("beam", o + R @ A(xc * w * 0.98, front - 0.0003, h / 2), (0.0009, 0.0008, h), trim, yaw=turn)
        for sg in (-1, 1):                                                          # bulbs along the gable
            for q_ in range(6):
                u = (q_ + 0.5) / 6
                k.ball("eaves", o + R @ A(sg * (half + e) * (1 - u), front - e - 0.0006, h + rh * u - 0.0006), 0.00075, eaves[(q_ + 2 * i + (sg > 0)) % 5], seg=8, rings=6)
    P.put(k, "mini_houses", angle=30)
    # the tree: tiers of green, each with a white rim, balls of light in a spiral
    t = P.kit()
    green, white, trunk = t.mat("mini_green", "#1F5A3A", rough=0.75), t.mats.append(snow) or len(t.mats) - 1, t.mat("mini_trunk", "#4A2A1A", rough=0.8)
    r = np.random.default_rng(77)

    def fir(x, y, h, tiers, seg, bottom):
        z0 = ground(x, y)
        t.rod("trunk", [(x, y, z0 - 0.001), (x, y, z0 + h * 0.2)], h * 0.035, trunk, seg=8)
        for i in range(tiers):
            u = i / tiers
            zz, hh = z0 + h * (0.10 + 0.80 * u), h * (1.15 / tiers) * (1.15 - 0.2 * u)
            R0 = h * bottom * (1 - u) ** 0.85 + h * 0.03
            ph = r.uniform(0, 6)
            wob = lambda p, z, ph=ph, zz=zz, hh=hh: 1 + 0.09 * math.cos(p * 9 + ph) * max(0.0, 1 - (z - zz) / hh)
            t.lathe("tier", [(0, zz + hh * 0.18), (R0 * 0.72, zz + hh * 0.10), (R0, zz), (R0 * 0.97, zz + hh * 0.07), (R0 * 0.52, zz + hh * 0.55), (R0 * 0.16, zz + hh), (0, zz + hh * 1.04)], green, seg=seg, at=(x, y, 0), wobble=wob)
            t.lathe("snow", [(0, zz + hh * 1.09), (R0 * 0.20, zz + hh * 1.03), (R0 * 0.56, zz + hh * 0.62), (R0 * 0.70, zz + hh * 0.43), (R0 * 0.66, zz + hh * 0.40), (0, zz + hh * 0.9)], white, seg=seg, at=(x, y, 0), wobble=wob)
        return z0
    z0 = fir(*TREE, TREE_H, 7, P.seg(26), 0.34)
    for x, y, h in FIRS:
        fir(x, y, h, 4, P.seg(14), 0.32)
    glow = [t.mat(f"mini_bulb_{i}", c, emit=e) for i, (c, e) in enumerate((("#FFC259", 14.0), ("#FF4A36", 9.0), ("#4FB6FF", 9.0), ("#5BE08A", 7.0), ("#FFC259", 14.0)))]
    for i in range(110):
        u = (i + 0.5) / 110
        a = 2 * math.pi * 8.0 * u
        rr = TREE_H * 0.34 * (1 - u) ** 0.85 + 0.0016
        zz = z0 + TREE_H * (0.115 + 0.80 * u)
        t.ball("bulb", (TREE[0] + rr * math.cos(a), TREE[1] + rr * math.sin(a), zz), 0.00095, glow[i % 5], seg=8, rings=6)
    from p7 import star2d
    t.slab("star", star2d(5, 0.0062, 0.0030), 0.0022, t.mat("mini_star", "#FFE2A0", emit=14.0), bevel=0.0006, at=STAR)
    P.put(t, "mini_tree", angle=50)
    # the light of the star and the tree on roofs and snow
    for nm, at, watt, col, size in (("mini_starlight", A(STAR) + A(0, -0.004, 0.004), 0.544, "#FFEFD4", 0.004), ("mini_moon", A(-0.05, -0.09, C[2] + 0.085), 0.6875, "#F3F7FF", 0.03)):
        P.light(nm, at, watt, col, size)                                                # white snow in the light of the star (05, approved by 00: LOOK12_SH150B_f3120_pond)
    for i in range(6):                                                                  # a warm shine round the pond, on its ring of lanterns, 16 mm over the snow (P.light hides the lamps from lens and glass)
        q = 2 * math.pi * (i + 0.5) / 6
        P.light(f"mini_pondlight_{i}", A(STAR) + A(0.042 * math.cos(q), -0.096 + 0.027 * math.sin(q), -0.0461), 0.045, "#FFBC6F", 0.003)
