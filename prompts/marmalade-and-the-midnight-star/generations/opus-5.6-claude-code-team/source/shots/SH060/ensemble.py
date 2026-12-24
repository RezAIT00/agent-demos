"""10. SH060, The Star Goes Out (f1153-1296). Same marks as SH050. The dark reaches them on f1234-1239 and the village loses its breath (f1244-1296): ears and shoulders sink, first in front, then further back;
five groups lean on each other (stage.SAD_GROUPS). Until f1266 every face hangs on the dead star; from f1270 on nobody takes a step any more, and one group after the other turns to the one small light, Marmalade's lantern (LAST_LOOK),
so that at f1292 the whole square looks at it (order of 00). Never two groups at once, nothing fast."""
import math

import numpy as np

from core import world as W
from lib import ensemble as en, hero_path as hp, motion as mo, stage
from lib.fx_front import DARK

A = en.A
STAR = tuple(W.STAR)
# the lens of 08 comes down where some of these stand in SH050. For this shot the families stand where the picture f1254-1296 sees them: Hazel left of Pip, the old couple and the dancer with the bunny behind, fox, kitten and penguins on the right;
# Bramble, whose head the upper edge would cut, waits outside on the east side
MOVED = {"CHR_bramble": (8.30, -12.70), "CHR_penguin_A": (-1.95, -18.45), "CHR_penguin_B": (-2.45, -18.75), "CHR_penguin_C": (-2.05, -17.75), **stage.SAD_GROUPS}
LAST_LOOK = {"CHR_hazel": 1265, "CHR_pip": 1268, "CRD_08": 1269, "CRD_01": 1270, "CRD_21": 1271, "CRD_04": 1272, "CHR_penguin_C": 1274, "CHR_penguin_A": 1275, "CHR_penguin_B": 1276, "CRD_13": 1274, "CRD_02": 1275, "CRD_15": 1276, "CRD_24": 1277,
             "CRD_14": 1277, "CRD_05": 1278, "CRD_03": 1278, "CRD_17": 1279, "CRD_19": 1277, "CRD_07": 1278, "CRD_18": 1279, "CRD_11": 1280, "CRD_12": 1280, "CRD_23": 1281, "CRD_10": 1281, "CRD_06": 1280, "CRD_22": 1281, "CRD_09": 1281, "CRD_20": 1282, "CRD_16": 1282}
# 00, 23 Dec: everybody blinked with the last look, three frames after it, so Hazel and Pip hung half shut on f1270 (bored, in the saddest moment) and whole groups shut their eyes at once. Here the frame on which somebody's lids are shut;
# None: no more blink (near the lens, or he has blinked on f1249 to 1265 already). Of those near the lens nobody is shut on f1270 to 1277 nor on f1290; Marmalade blinks on f1280 and f1293 (09)
BLINK = {"CHR_pip": 1258, "CRD_21": 1261, "CRD_13": 1263, "CHR_hazel": 1266, "CRD_08": 1285, "CHR_penguin_C": 1286,
         **dict.fromkeys(("CRD_01", "CRD_04", "CHR_penguin_A", "CHR_penguin_B", "CRD_15", "CRD_19", "CRD_02", "CRD_07", "CRD_24", "CRD_03", "CRD_05", "CRD_14", "CRD_17", "CRD_11", "CRD_22", "CRD_23"))}
LIGHT = np.array((0.26, -14.28, 0.30))                          # the flame at f1284-1296 (hero_path.lantern)
LENS = np.array((-1.53, -10.25, 1.26))                          # the lens at f1292
SPOT = lambda who: MOVED.get(who, stage.SQUARE_SPOTS[who])
EYES = lambda who, h=0.7: (*SPOT(who), h)


def to_light(a, least=17.0):
    """Where he looks when he looks at the lantern. Whoever stands behind it would look nearly into the lens, and the eye reads that as "nowhere": he turns at least `least` degrees away from the lens, to the side of the light, and a little down."""
    p = a.base[0]
    way = lambda q: math.degrees(math.atan2(q[1] - p[1], q[0] - p[0]))
    lens = way(LENS)
    d = (way(LIGHT) - lens + 180) % 360 - 180
    if abs(d) < least:
        d = math.copysign(least, d)
    r = float(np.linalg.norm(LIGHT[:2] - p[:2]))
    b = math.radians(lens + d)
    return (p[0] + r * math.cos(b), p[1] + r * math.sin(b), min(LIGHT[2], 0.62 * a.h - 0.10 * r + 0.2))


def apply(shot, scene, objs):
    C = en.Cast(shot, scene, objs)
    who = [k for k in stage.SQUARE_SPOTS if k in C.o]
    a = {}
    for i, k in enumerate(who):
        a[k] = everybody(C, k, i)
    little_things(C, a)
    C.cue(1236, "crowd_gasp", (0, -14, 0.8), 0.7)
    C.finish()


def everybody(C, k, i):
    a = en.on_the_square(C, k, energy=0.55, at=SPOT(k))
    v = a.v
    if k == "CHR_hoot":
        a.base[:, 2] = stage.PODIUM
        a.ground = lambda u, w, z=stage.PODIUM: np.full(np.shape(u), z) if np.ndim(u) else z
        a.yaw[:] = 4
        from core import allow, anim
        allow.add("foot_float", C.first, C.last, "stands on his crate", who=k)
        pod = C.prop("PRP_podium")
        if pod is not None:
            anim.keys(pod, "location", [(C.first, (*stage.SQUARE_SPOTS[k], 0))], "CONSTANT")
            anim.keys(pod, "rotation_euler", [(C.first, (0, 0, math.radians(4)))], "CONSTANT")
            C.used.add("PRP_podium")
    a.pose(a.f0, ("awe", "relaxed", "clasp", "hands_back", "stand")[(i * 3) % 5])
    a.tweak(a.f0, {"torso": (-10, 0, 0), "neck": (-6, 0, 0)}, 1, "float")
    a.look(a.f0, STAR, head=0.62)
    a.mood(a.f0, dict(wide=0.5, brow_up=0.7, smile=0.25, mouth_open=0.15))
    f = 1201 + 2 + 12 * ((i * 0.618) % 1) ** 1.5                # the star dies: nobody breathes
    a.mood(f, dict(wide=0.9, brow_up=0.8, brow_sad=0.3, mouth_open=0.3, pupil_small=0.3), move=3)
    a.tweak(f, {"ears": (10, -4, 0), "shoulders": (0, 8, 0)}, 3, "snap", overlap=0)
    g = float(DARK.passes((a.base[0, 0], a.base[0, 1], 0.6 * a.h))) + 3 + 3 * ((i * 0.382) % 1)
    a.tweak(g + 1, {"ears": (-14, 12, 0), "shoulders": (3, 13, 0), "torso": (-6, 0, 0)}, 5, "soft", overlap=0)          # the last breath goes in ...
    a.mood(g + 1, dict(wide=0.6, brow_sad=0.6, brow_up=0.6, mouth_o=0.25), move=5)
    near = float(np.linalg.norm(a.base[0, :2] - (0, -14.5)))
    h = max(g + 8, 1246) + min(1.1 * near, 14) + 3 * v.phase     # ... and out, in front first, further back later
    a.tweak(h + 20, {"shoulders": (12, -15, 0), "torso": (9, 0, (3 if i % 2 else -3)), "neck": 0, "head": (7, 0, (4 if i % 3 else -4)), "arms": (6, -16, 0), "elbows": 14, "body": (0, 0, -0.022), "tail": (-26, 4, 0)}, 20, "float", overlap=0.6)
    a.tweak(h + 25, {"ears": (-34, 34, 0)}, 22, "float", overlap=0)
    a.mood(h + 14, (dict(brow_sad=0.95, brow_up=0.35, wide=0.4, frown=0.45, pupil_big=0.6), dict(brow_sad=1.0, brow_up=0.4, wide=0.5, frown=0.55, pupil_big=0.8), dict(brow_sad=0.85, brow_up=0.3, wide=0.4, frown=0.35, pupil_big=0.5))[i % 3], move=14, style="soft")
    t = LAST_LOOK.get(k, 1280)
    a.look(t, to_light(a), head=0.66, move=9)                   # the eyes jump first, the head follows
    a.face(t + 3, {"brow_up": 0.4, "blink": 0.0}, move=8)
    a.hand("LR", h + 18, "rest", 14)
    a.breathe([(a.f0, 15, 0.9), (1199, 12, 0.6), (1203, 7, 0.45), (g, 7, 0.45), (h, 6, 0.1), (h + 14, 9, 1.6), (C.last, 9, 1.1)])
    if k in BLINK:
        if BLINK[k]:
            a.blink(BLINK[k])
        a.eyes_open(1274, C.last)                               # from f1270 on no other blink, neither with a look nor by chance
    return a


def reach(C, a, me, you, f, side="R", up=0.42):
    """me takes the hand of you."""
    p, q = a[me].base[0], a[you].base[0]
    m = 0.5 * (p + q) + (0, 0, up * min(a[me].h, a[you].h))
    a[me].look(f - 6, EYES(you, 0.6 * a[you].h), head=0.6, move=9)
    d = q - p
    left = d[0] * math.cos(math.radians(a[me].yaw[0])) + d[1] * math.sin(math.radians(a[me].yaw[0])) > 0
    a[me].paw("L" if left else "R", f, at=tuple(m), space="world", move=11, style="soft")
    a[you].paw("R" if left else "L", f + 7, at=tuple(m), space="world", move=8, style="soft")


def together(a, one, two, f, k1=5, k2=5):
    """Two who lean on each other: bodies and heads tip towards the other one."""
    for me, you, k in ((one, two, k1), (two, one, k2)):
        p = a[me]
        q = 1 if np.dot(en.turned(p.yaw[0], 0, 1), a[you].base[0] - p.base[0]) > 0 else -1
        p.lean(f, left=k * q, move=16)
        p.tweak(f + 4, {"head": (4, 0, 2.2 * k * q)}, 14, "float")


def little_things(C, a):
    has = lambda *k: all(x in a for x in k)
    if has("CHR_hazel"):                                       # one paw finds the apron, the other one the chest
        h = a["CHR_hazel"]
        h.yaw[:] = 226                                          # three quarters towards the lens and towards the two with the lantern
        for s, f, at in (("L", 1255, (-0.26, 0.27, -0.64)), ("R", 1259, (-0.34, 0.40, -0.12))):
            h.paw(s, f, at=at, space="chest", move=13, style="soft")
            h.hand(s, f - 5, "open", 7)
            h.hand(s, f + 5, "fist" if s == "L" else "rest", 9)
        h.palm("L", 1255, h.f1, face=(0, -1, 0), fingers=(-0.8, 0.1, -0.5), blend=12)
        q = np.sin(2 * math.pi * (h.F - 1268) / 15.0) * h.window(1266, None, 8)      # the thumb goes on rubbing the cloth
        h.add("thumb_01.L", np.stack([9 * q * en.SIDE["L"], 0 * q, 0 * q], 1))
    if has("CRD_13", "CRD_02"):                                # hides in the skirt of the big one; a hand comes down on the small head
        c, big = a["CRD_13"], a["CRD_02"]
        p, q = c.base[0].copy(), big.base[0]
        d = (q - p) / np.linalg.norm(q - p)
        to = q - d * 0.33
        c.base[:, :2] = to[:2]                                  # it has been there since the dark came
        c.paw("LR", 1256, at=tuple(q - d * 0.17 + (0, 0, 0.45 * c.h)), space="world", move=8)
        c.hand("LR", 1256, "wrap", 6)
        c.tweak(1258, {"head": (12, 0, 12), "torso": (10, 0, 0)}, 10, "soft")
        big.look(1250, EYES("CRD_13", 0.5), head=0.6, move=12)
        s = "L" if np.dot(en.turned(big.yaw[0], 0, 1), to - q) > 0 else "R"
        big.paw(s, 1264, at=tuple(to + d * 0.06 + en.turned(big.yaw[0], 0.05, 0, 0.88 * c.h)), space="world", move=14)
        big.palm(s, 1264, big.f1, face=(0, 0.2, -1), fingers=(1, 0.2, -0.2), blend=10)
        big.hand(s, 1262, "hold", 8)
    if has("CRD_21", "CRD_04"):                                # the kitten backs up against the fox and takes hold of the coat; the fox puts an arm round it
        c, big = a["CRD_21"], a["CRD_04"]
        p, q = c.base[0].copy(), big.base[0]
        d = (q - p) / np.linalg.norm(q - p)
        to = q - d * 0.31
        c.base[:, :2] = to[:2]
        s = "L" if np.dot(en.turned(c.yaw[0], 0, 1), d) > 0 else "R"
        c.paw(s, 1250, at=tuple(q - d * 0.14 + (0, 0, 0.62 * c.h)), space="world", move=8)
        c.hand(s, 1250, "wrap", 6)
        c.tweak(1252, {"head": (4, 0, 14 if s == "L" else -14), "torso": (4, 0, 8 if s == "L" else -8)}, 10, "soft")
        o = "R" if s == "L" else "L"
        big.paw(o, 1258, at=tuple(to - d * 0.13 + en.turned(big.yaw[0], -0.05, 0, 0.50 * c.h)), space="world", move=15)
        big.hand(o, 1256, "hold", 8)
        big.tweak(1258, {"torso": (12, 0, 5 if o == "L" else -5)}, 16, "float")
    if has("CRD_01", "CRD_08"):
        reach(C, a, "CRD_08", "CRD_01", 1254)
        together(a, "CRD_08", "CRD_01", 1252)
    if has("CRD_24", "CRD_15"):                                # the friend leans on the father
        reach(C, a, "CRD_24", "CRD_15", 1258, up=0.6)
        together(a, "CRD_24", "CRD_15", 1257, 6, 2)
    if has("CHR_hoot"):                                        # the baton hangs
        en.equip(C, "PRP_baton", "CHR_hoot")
        h = a["CHR_hoot"]
        h.pose(h.f0, {"arm.L": (20, 60, 0), "elbow.L": 60, "arm.R": (40, 40, 0), "elbow.R": 70, "grip.R": 1.0, "torso": (-12, 0, 0)})
        h.tweak(1262, {"arm.L": (4, -24, 0), "elbow.L": 16, "arm.R": (8, -20, 0), "elbow.R": 14, "torso": (8, 0, 0), "head": (12, 0, 0)}, 16, "soft")
    for big, small, f, deep in (("CRD_05", "CRD_14", 1250, 1.0), ("CRD_17", "CRD_03", 1256, 0.6)):      # the bear bends down to the small one and lays a paw round it
        if has(big, small):
            b, m = a[big], a[small]
            d = m.base[0] - b.base[0]
            side = "L" if np.dot(en.turned(b.yaw[0], 0, 1), d) > 0 else "R"
            q = 1 if side == "L" else -1
            b.look(f, EYES(small, 0.8 * m.h), head=0.6, move=10)
            b.tweak(f + 1, {"body": (0, 0.02, -0.085 * deep), "hips": (18 * deep, 0, 4 * q), "torso": (30 * deep, 0, 12 * q * deep), "neck": (-6, 0, 0), "head": (-8, 0, 8 * q), f"arm.{'R' if side == 'L' else 'L'}": (36, -16, 0), f"elbow.{'R' if side == 'L' else 'L'}": 46}, 15, "soft")
            b.paw(side, f + 12, at=tuple(m.base[0] + 0.10 * d / np.linalg.norm(d) + en.turned(b.yaw[0], -0.06, 0, 0.62 * m.h)), space="world", move=13, style="soft")
            b.hand(side, f + 10, "hold", 8)
            m.look(f + 6, lambda t, b=b: b.base[0] + (0, 0, 0.7 * b.h), head=0.6, move=9)
            m.lean(f + 12, left=5 * (1 if np.dot(en.turned(m.yaw[0], 0, 1), d) < 0 else -1), move=12)
    for big, small, f in (("CRD_18", "CRD_11", 1252), ("CRD_12", "CRD_23", 1255), ("CRD_19", "CRD_07", 1258), ("CRD_06", "CRD_22", 1261)):      # further back, paw finds paw, one pair after the other
        if has(big, small):
            reach(C, a, small, big, f, up=0.62)
            together(a, small, big, f, 5, 2)
    if has("CHR_penguin_A", "CHR_penguin_C"):                   # C leans on A, and A allows it
        A_, B_, C_ = (a[f"CHR_penguin_{k}"] for k in "ABC")
        m = A_.base[0].copy()
        for q, f, off in ((C_, 1238, 0.40), (B_, 1245, 0.42)):
            p = q.base[0].copy()
            d = (p - m) / np.linalg.norm(p - m)
            to = m + d * off
            en.hop_along(q, f, f + 24, lambda t, p=p, to=to, f=f: tuple((p + (to - p) * float(mo.smooth((t - f) / 24)))[:2]), every=8.0, face=q.yaw[0], height=0.6)
        C_.lean(1266, left=9 if np.dot(en.turned(C_.yaw[0], 0, 1), m - C_.base[0]) > 0 else -9, move=9)
    if has("CHR_pip"):                                          # half a pace nearer to Marmalade
        p = a["CHR_pip"]
        x, y = stage.SQUARE_SPOTS["CHR_pip"]
        p.yaw[:] = 180
        p.base[:, 0] = x + 0.16
        en.hop_along(p, 1252, 1268, lambda f: (x + 0.16 * (1 - float(mo.smooth((f - 1252) / 16))), y), every=8.0, face=180.0, height=0.5)
        p.look(1276, lambda f: hp.lantern(min(max(f, C.first), C.last), "SH060"), head=0.7, move=9)      # the lantern
        p.pose(1290, "clasp", 10, "soft")
