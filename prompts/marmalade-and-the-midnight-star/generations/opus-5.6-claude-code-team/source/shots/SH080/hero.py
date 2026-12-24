"""09. SH080, f1441-1680: up. Fourteen perches in ten seconds, pull and leap in turn, faster and faster, the lantern on his tail never tips. Perch 7 is the garland: he tries it with a foot and grins (that is
how he will come down). f1585 the bough gives, f1601 one paw. The quietest eleven frames of the climb. Then the swing."""
import math

import numpy as np

from core import allow, anim, world as W
from lib import fur_mess, hero_climb as hc, hero_kit as hk, hero_path as hp, hero_weather, motion as mo

FALL = {"body": (0, 0, 0), "hips": (-12, 0, 6), "torso": (-20, 0, -6), "head": (16, 0, 0), "arm.L": (60, 96, 0), "elbow.L": 30, "arm.R": (76, 66, 0), "elbow.R": 20, "grips": 0.0, "leg.L": (60, 20, 0), "knee.L": 40, "leg.R": (30, 26, 0), "knee.R": 70,
        "ankles": 10, "ears": (40, -10, 0), "tail": (36, 0, -6)}
ONE = {"body": (0, 0, 0.0), "hips": (-4, 6, -4), "torso": (-6, 4, -10), "neck": (-4, 0, 0), "head": (-24, 0, -14), "shoulder.L": (0, 62), "arm.R": (10, 62, 0), "elbow.R": 20, "wrist.R": (-20, 0, 0), "grip.R": 0.0, "grip.L": 1.0, "leg.L": (6, 6, 0), "knee.L": 14,
       "leg.R": (24, 12, 0), "knee.R": 44, "ankles": -36, "ears": (-22, 26, 0), "tail": (-6, 18, 4)}
ROUND = dict(reach=(0.6, 0.35), climb=0.22)                                    # the paws go round his jaw on the way up, not through it
SWING_BACK = {"hips": (18, 0, -6), "torso": (10, -8, -16), "head": (-6, 0, -8), "leg.L": (-30, 6, 0), "knee.L": 50, "leg.R": (-44, 8, 0), "knee.R": 40, "arm.R": (-30, 40, 0), "elbow.R": 30, "tail": (40, 0, 4)}
SWING_OUT = {"hips": (-30, 0, -4), "torso": (-18, 0, -12), "head": (-14, 0, -8), "leg.L": (74, 8, 0), "knee.L": 20, "leg.R": (60, 10, 0), "knee.R": 34, "arm.R": (100, 40, 0), "elbow.R": 10, "tail": (-20, 0, 6)}
REACH = {"body": (0, 0, 0.0), "hips": (4, 0, 6), "torso": (6, 0, -12), "neck": (0, 0, 0), "head": (0, 0, 6), "arm.L": (30, 10, 0), "elbow.L": 60, "leg.R": (-16, 6, 0), "knee.R": 40, "ankles": -26, "ears": (-10, 12, 0), "tail": (10, 0, 8)}
PUSH = {"body": (0, 0.01, 0.0), "hips": (22, 0, -6), "torso": (20, 0, 8), "neck": (0, 0, 0), "head": (0, 0, -4), "leg.L": (-10, 8, 0), "knee.L": 40, "leg.R": (70, 10, 0), "knee.R": 90, "ankles": -20, "ears": (-6, 10, 0), "tail": (26, 0, 6)}
CLING = {"body": (0, 0.01, -0.095), "hips": (32, 0, 0), "torso": (30, 0, 0), "neck": (0, 0, 0), "head": (-18, 0, 8), "arm.L": (40, -20, 0), "elbow.L": 80, "arm.R": (44, -16, 0), "elbow.R": 74, "ears": (-34, 30, 0), "tail": (-6, 20, 14)}


def apply(shot, scene, objs):
    a = hk.actor(shot, objs, energy=1.0)
    a.head_yields()                                                            # paws that hold a bough stay where they are, so the head squeezes past the arm
    F = a.F
    hk.hide(shot, objs, "PRP_pole")
    a.walk(a.first, 1450, None, "run", cycle=8, start="moving", end="join", arms=1.0)
    a.pose(a.f0, {"tail": (30, 0, 6), "ears": (-14, 6, 0)})
    a.mood(a.f0, "determined")
    a.look(a.f0, tuple(hp.perch(1) + (0, 0, 0.2)), head=0.6)
    cam = scene.camera
    lens = (lambda f: tuple(anim.object_matrix(cam, f).translation)) if cam is not None else (lambda f: tuple(np.asarray(hp.at(f, "SH080").pos, float) * (1.6, 1.6, 1) + (0, 0, 2.5)))
    pos = lambda f: np.asarray(hp.at(f, "SH080").pos, float).reshape(3) + (0, 0, 0.9)

    # the holds (00): here his face comes to us earlier and further, while he still pulls himself up. (frame, how much lens) or (frame, "aside", degrees past the lens to the right of the picture, degrees up)
    HOLD = {1462: (1457, 1.5), 1490: (1485, "aside", 38, 20), 1520: (1516, 1.3), 1652: (1650, "aside", 36, 22), 1666: (1659, "aside", 28, 0, 32)}

    def between(T, k):
        """Between a place T and the lens: he looks where he goes, and we see both eyes. k: how much lens."""
        T, u = np.asarray(T, float), lambda v: v / max(1e-6, float(np.linalg.norm(v)))
        return lambda f: tuple(pos(f) + 6.0 * u(u(T - pos(f)) + k * u(np.asarray(lens(f), float) - pos(f))))

    def aside(right, up, over=None):
        """Past the lens: `right` degrees to the right of it in the picture (there the tree is) and `up` degrees above the horizon, or `over` degrees above the lens when that looks up at him from below.
        Both eyes are seen, but they rest on something else than us (00)."""
        def at(f):
            P = np.asarray(a._base_at(f)[0], float) + (0, 0, 0.9)
            L = np.asarray(lens(f), float) - P
            el = math.degrees(math.atan2(L[2], np.linalg.norm(L[:2])))
            L = L[:2] / np.linalg.norm(L[:2])
            w, h = math.radians(right), math.radians(up if over is None else el + over)
            d = L * math.cos(w) + np.array((-L[1], L[0])) * math.sin(w)
            return tuple(P + 6.0 * np.array((d[0] * math.cos(h), d[1] * math.cos(h), math.sin(h))))
        return at

    def towards_us(first, k=0.9):
        """The lens flies ahead of him and above (08, gate A). In every hop from frame `first` on he looks between the next bough and the lens: the audience sees his face, and he still looks where he is going."""
        for e in a.looks:
            if e["f"] >= first and not callable(e["t"]):
                at, *kk = HOLD.get(int(e["f"]), (e["f"], k))
                e["t"], e["head"] = aside(*kk[1:]) if kk[0] == "aside" else between(e["t"], kk[0]), 0.75 if kk[0] == k else 0.95
                e["f"] = float(at)
    out = lambda f, k: sum(o * float(hk.pulse(np.array(f), c, b, w)) for c, o, b, w in k)          # the arms go up round the cheek, not through it: (frame, how far out, before, after)
    # the last hop ends turned to the nest and to us, not to the trunk: his back was all we saw (00)
    k = F >= 1667
    a.yaw[k] = np.interp(F[k], [1667, 1674, 1680], [a.yaw[a.i(1667)], 90.0, 80.0])
    # f1525-1540 (00): the lens rises evenly, so his head does too. The body path shoots off and stands still at the top of each hop: 0.88 m in the first frame, his face was a streak.
    # Here he covers the same way at nearly the same speed in every frame, straightens before he leaves and folds only after he has landed: the body works, the head stays.
    for h, ease, top in ((hp.CLIMB[0], 0.0, 0.0), (hp.CLIMB[5], 0.3, 0.03), (hp.CLIMB[6], 0.0, 0.0), (hp.CLIMB[13], 0.0, 0.04), (hp.CLIMB[15], 0.3, 0.03)):
        i, j = a.i(h.leave), a.i(h.catch)
        t = np.linspace(0, 1, j - i + 1)[:, None]
        a.base[i:j + 1] = a.base[i] + (a.base[j] - a.base[i]) * (t - ease * np.sin(2 * np.pi * t) / (2 * np.pi)) + np.array((0, 0, 4 * top)) * t * (1 - t)
    a.add("body", lambda f: (0, 0, out(f, ((1525.5, 0.06, 3, 1.5), (1532, 0.05, 2, 3), (1535.5, 0.06, 1.5, 1.5)))))
    hc.perform(a, hp.CLIMB[:10], **ROUND)
    towards_us(a.f0 + 1)
    # f1547-1557 perch 7, the garland: smooth, springy. Aha
    a.look(1546, lambda f: tuple(pos(f) + 0.45 * (np.asarray(lens(f), float) - pos(f)) + (0, 0, -1.6)), head=0.7, move=4, blink=False)
    a.look(1551, aside(36, -10), head=0.95, move=3, blink=False)                 # along it, down round the tree: what a slide that would be
    for s in "LR":                                                              # the jump to perch 7 starts with the arms opening sideways: they went through his chin
        a.add(f"arm.{s}", lambda f: (0, 45 * float(hk.pulse(np.array(f), 1536, 2.0, 2.5)), 0))
    a.foot_track("R", 1549, 1554, _tap(a), blend=2)                             # f1552 aha: the chin comes up and he grins into the lens until he springs, f1558
    a.pose(1551, {"body": (0.02, 0, -0.03), "hips": (12, 0, 8), "torso": (6, 0, -10), "neck": (-8, 0, 0), "head": (-34, 0, 8), "arm.L": (0, 46, 0), "elbow.L": 30, "arm.R": (0, 60, 0), "elbow.R": 20, "tail": (34, 10, 5), "ears": (12, -4, 0)}, move=4, style="snap")
    a.mood(1549, dict(brow_up=0.6, smile=0.3, wide=0.2), move=3)
    a.mood(1553, "grin", move=3)
    a.mood(1562, "determined", move=4)
    # ------------------------------------------------ f1585 the bough gives
    LOST = tuple(hp.perch(10) + hp.outward(hp.perch(10)) * 0.25 + (0, 0, -0.5))
    a.air("LR", 1586, 1626, 2)
    a.tweak(1581, {"tail": (-16, 0, 8)}, move=7, style="soft")                        # the tail lies back before the bough breaks, or the lantern flies across his face
    a.mood(1586, "startled", move=2)
    a.look(1585, LOST, head=0.5, move=3, blink=False)                          # down, to the bough that he is losing
    a.look(1592, between(hp.perch("C"), 1.6), head=0.95, move=4, lead=1, blink=False)      # anything to hold on to? He searches, and we see it
    a.pose(1592, FALL, move=6, style="snap", overlap=0.3)
    a.add("arm.R", lambda f: (30 * math.sin(f * 1.5), 24 * math.cos(f * 1.5), 0), 1588, 1600, fade=3)
    a.add("leg.R", lambda f: (26 * math.sin(f * 1.3 + 1), 0, 0), 1588, 1600, fade=3)
    a.add("leg.L", lambda f: (-26 * math.sin(f * 1.3 + 1), 0, 0), 1588, 1600, fade=3)
    C = hp.perch("C")
    # the slip belongs to his face (00): the ends of the scarf blow up behind his neck, the tail swings the lantern over his head and out to the side of the picture, not down across his eyes

    def view(f):
        """Right, up and towards us in the picture, as columns: from where the lens stands (the matrix of a keyed camera has no turn in it yet)."""
        n = np.asarray(lens(f), float) - pos(f)
        n = n / np.linalg.norm(n)
        x = np.cross((0.0, 0.0, 1.0), n)
        x = x / np.linalg.norm(x)
        return np.stack([x, np.cross(n, x), n], 1)
    behind = lambda r, u, b: (lambda f, j: pos(f) + view(f) @ np.array((r, u, -b)))                            # metres to the right, up and away in the picture
    a.pull("scarf_a", 1584, 1601, behind(-0.5, 0.9, 0.9), blend=3, firm=0.8)
    a.pull("scarf_b", 1584, 1601, behind(0.3, 1.0, 0.9), blend=3, firm=0.8)
    bend = np.radians((262, 255, 244, 224, 196, 168))                            # 180 = to the left of the picture, 90 = up: a hook, never a stick
    a.pull("tail", 1591, 1618, lambda f, j: pos(f) + view(f) @ (np.array((math.cos(bend[min(j, 5)]), math.sin(bend[min(j, 5)]), -0.35)) * 12.0), blend=7, firm=0.5)
    # in the pull-ups the end of the tail curled over his head and the lantern went through nose, temple and chin (00, 23 Dec): there it stands up beside him, on the left of the picture.
    # f1494, f1535 and f1657 stay as they were, one to three frames each: the tail would brush boughs and garland there
    UP, SLIP = np.radians((135, 130, 115, 100, 92, 88)), np.radians((178, 170, 158, 142, 125, 110))          # one angle for each bone: 90 = up, 180 = to the left
    for f0, f1, b, way in ((1470, 1481, 3, UP), (1505, 1512, 3, UP), (1546, 1560, 3, UP), (1562, 1573, 3, UP), (1581, 1597, 4, SLIP), (1622, 1637, 5, UP)):
        a.pull("tail", f0, f1, lambda f, j, way=way: pos(f) + view(f) @ (np.array((math.cos(way[min(j, 5)]), math.sin(way[min(j, 5)]), -0.2)) * 12.0), blend=b, firm=0.6)
    y0, y1 = a.yaw[a.i(1588)], a.yaw[a.i(1601)]                                 # the path turns him in one frame; in the air he turns all the way down
    a.yaw = np.where((F > 1588) & (F < 1601), y0 + (y1 - y0) * mo.smooth((F - 1588) / 13), a.yaw)
    a.look(1597, tuple(C + (-3.0, -0.1, -0.3)), head=0.5, move=4, blink=False)      # past the cane, towards the lens: at the cane itself the eyes would roll out of sight
    hold = C + (-0.1, 0.11, 0.07)                                      # the wrist beside the shaft, so that the fist closes round it. He hangs in front of the cane: it ran through his head and ended on his eye (00)
    a.paw("L", 1601, tuple(hold), "world", move=5, style="snap")
    a.sway("L", lambda f: (out(f, ((1450.8, 0.7, 2, 1.8), (1536.8, 0.7, 2, 1.8), (1571, 1.2, 2, 2), (1599.7, 1.0, 2.5, 1.6), (1617, 0.8, 2, 2), (1632.8, 0.9, 2, 2.6))), 0, 0))
    a.sway("R", lambda f: (out(f, ((1571, 1.0, 2, 2), (1662.4, 1.0, 2.4, 2.4))), 0, 0))
    a.add("arm.R", lambda f: (0, out(f, ((1593, 30, 2, 2), (1603, 14, 2, 4))), 0))
    a.add("head", lambda f: (0, 0, out(f, ((1571, 8, 2, 2), (1601, -8, 1.5, 1.5)))))              # and the head leans out of their way
    # f1601 caught. Everything stops except what still swings: he hangs under the paw like a pendulum, arm stretched, feet out to his right
    sw = -12 - 10 * np.exp(-np.maximum(F - 1601, 0) / 7.0) * np.cos(np.maximum(F - 1601, 0) / 2.7)
    a.tilt[:, 1] += sw * mo.smooth((F - 1598) / 4) * (1 - mo.smooth((F - 1619) / 5))
    turn = mo.smooth((F - 1597) / 7) * (1 - mo.smooth((F - 1614) / 8))                  # he dangles, so he turns under the paw to the firm bough he will swing to. The lens is above it: his face is with us
    a.yaw = a.yaw + ((-62 - a.yaw + 180) % 360 - 180) * turn
    a.hang("L", 1601, 1615, lambda f: hold, way=(0.2, -0.75, 1), reach=1.16, fade=(3, 5))
    a.stretch("arm.L", 1599, 1619, 1.2, blend=3)                               # his own weight pulls the arm a little long: we see the paw on the cane beside his ear
    a.pose(1603, ONE, move=3, style=dict(mo.STYLES["snap"], over=0.4, settle=11), overlap=0.3)
    a.mood(1602, "straining", move=2)
    a.mood(1605, dict(wide=0.8, brow_up=0.7, brow_sad=0.6, frown=0.4), move=2)
    us = C + np.array((math.sin(math.radians(-88)), -math.cos(math.radians(-88)), 0.0)) * 3.0
    a.look(1603, (us[0], us[1], C[2] - 1.1), head=0.35, move=4, blink=False)      # past us, all the way down to the square: that is a long way
    a.look(1607, lens, head=0.5, move=3, lead=1, blink=False)                  # and up to us, for the gulp
    a.mood(1609, "gulp", move=2)
    a.add("neck", lambda f: (-5 * float(hk.pulse(np.array(f), 1609, 2, 4)), 0, 0))
    way = (hp.perch("R") - C) * (1, 1, 0)
    a.look(1611, tuple(hp.perch("R") + way * 5 + (0, 0, 0.6)), head=0.4, move=4, blink=False)      # the firm bough: a point far behind it, for he will soon be there himself
    a.mood(1612, "determined", move=3)
    a.pose(1614, SWING_BACK, move=4, style="soft", overlap=0.2, keep=("grip.L", "shoulder.L"))
    a.pose(1619, SWING_OUT, move=4, style="snap", overlap=0.2, keep=("grip.L", "shoulder.L"))
    a.paw("L", 1622, (0, 0, 0), "free", move=2)
    a.pose(1623, hc.leap_pose(1), move=3, style="snap", overlap=0.2)
    hc._stand(a, 1626, 3)
    a.pose(1628, CLING, move=3, style="snap", overlap=0.4)
    a.mood(1628, dict(blink=0.9, brow_sad=0.8, cheek_puff=0.5, mouth_o=0.5), move=3)
    a.blink(1630)
    # f1628-1647 one hold (00): relief goes over into determined while he climbs on like a cat, a paw, a foot, a paw, a foot, and the head only rises
    up = hp.CLIMB[12]
    P11 = hp.perch(11)
    i, j = a.i(1632), a.i(1645)
    t = np.linspace(0, 1, j - i + 1)
    q = mo.smooth((t - 0.40) / 0.60)                                             # up first, then in over the edge
    out11 = hp.outward(P11)
    a.base[i:j + 1] = a.base[i] + (P11 - a.base[i]) * np.stack([q, q, t], 1) + out11 * (0.10 * np.sin(math.pi * t))[:, None]
    a.base[j:a.i(up.up + 4) + 1] = P11
    S = np.array((-1.36, 1.72, 17.36))                                           # the tip of a bough half way, there is one (08's points of the tree)
    far, near = "L", "R"                                                         # the far paw goes first and high, the near one stays low: his face is free
    for q in "LR":
        a._rooted(q)
    foot = lambda q, f, p: a._land(q, f, p, a.yaw[a.i(f)] + mo.SIDE[q] * 10, move=4, lift=0.05, peel=30, strike=2)
    foot(near, 1636, S)
    a.air(far, 1631, 1646, 2)
    foot(far, 1646, a.spot(far, 1646))
    a.air(near, 1638, 1647, 2)
    foot(near, 1647, a.spot(near, 1646))
    a.paw(far, up.catch, tuple(hc.on_edge(P11, mo.SIDE[far] * 1.5, up=-0.20)), "world", move=4, style="snap", swivel=10)
    a.paw(near, 1643, tuple(hc.on_edge(P11, mo.SIDE[near], up=0.0)), "world", move=4, style="soft", swivel=10)
    a.tweak(up.catch, {"grip.L": 0.9}, move=1, overlap=0)
    a.tweak(1643, {"grip.R": 0.9}, move=1, overlap=0)
    a.paw(far, 1645, (0, 0, 0), "free", move=3)
    a.paw(near, 1647, (0, 0, 0), "free", move=2)
    a.pose(1636, mo.mirror(REACH), move=5, style="soft", overlap=0.3, keep=("grip.L", "grip.R"))
    a.pose(1641, mo.mirror(PUSH), move=5, style="soft", overlap=0.3, keep=("grip.L", "grip.R"))
    a.look(1622, aside(14, 8), head=0.7, move=3, blink=False)     # the only breath of relief in the climb: the face comes to us and the chin up, there by f1628 (00)
    a.look(1633, aside(36, 24), head=0.9, move=4, blink=False)      # the next bough, and he lets it out of his eyes no more
    a.mood(1633, dict(brow_sad=0.2, smile=0.3, wide=0.2), move=3)
    a.mood(1637, "determined", move=4)
    hc.perform(a, hp.CLIMB[13:], count=1, **ROUND)
    # the chin comes up at f1628: the middle of the head would move 6 cm with it. The body gives way instead, the head stays where the lens expects it (08)
    a.base += np.array((-0.047, -0.032, 0.009)) * (mo.smooth((F - 1624.5) / 3.5) * (1 - mo.smooth((F - 1630) / 12)))[:, None]
    for s, v in (("L", -30.0), ("R", -24.0)):                                          # and the paws make room for the chin
        a.add(f"elbow.{s}", lambda f, v=v: (v * float(hk.pulse(np.array(f), 1629.4, 3, 3)), 0, 0))
    hc.steady(a, 1628, 1647, limit=0.6, bow=tuple(out11 * 0.34))
    hc.steady(a, 1662, 1676, sigma=3, limit=0.35)                                   # the last pull and the last leap: the way up to the star is one line
    towards_us(1648)
    a.pose(1679, {"body": (0, 0.01, 0.0), "hips": (0, 0, 0), "torso": (-4, 0, 6), "head": (-2, 0, 4), "arm.R": (6, 88, 0), "elbow.R": 24, "grip.R": 0.0, "arm.L": (10, 24, 0), "elbow.L": 40, "tail": (4, 0, 8)}, move=5, style="soft")
    for c in ("scarf_a", "scarf_b"):                                            # the ends of the scarf stay under his chin: the last picture is his face
        a.pull(c, 1672, 1690, behind(-0.5, -0.9, 0.3), blend=3, firm=0.7)
    a.pull("tail", 1674, 1690, behind(-1.6, 0.5, 0.3), blend=4, firm=0.8)       # the tail with the lantern stays out to the side, its tip came round in front of his mouth
    a.look(1673, aside(20, 0, 34), head=0.9, move=4, lead=1, blink=False)        # up to it, but not with his back to us (00)
    a.dart[:, 1] += 14.0 * mo.smooth((F - 1672) / 3)                             # and the eyes go on up, further than the head: the star stands right over him
    over = lambda f: float(hk.pulse(np.array(f), 1665, 3, 3))                    # over the last edge his chin was all we saw
    a.add("neck", lambda f: (8 * over(f), 0, 0))
    a.add("head", lambda f: (20 * over(f), 0, 0))
    # one feeling for each hold
    a.mood(1488, dict(cheek_puff=0.6, mouth_o=0.45, brow_sad=0.35, wide=0.15), move=3)            # puh
    a.mood(1494, "determined", move=3)
    a.mood(1525, dict(wide=0.6, smile=0.7, mouth_open=0.35, brow_up=0.5), move=3)                 # it goes well!
    a.mood(1534, "determined", move=3)
    a.mood(1660, dict(wide=0.6, brow_up=0.6, brow_sad=0.2, mouth_open=0.25, smile=0.4), move=4)   # so close
    a.mood(1669, "determined", move=2)
    a.mood(1675, "awe", move=3)
    hk.lantern_tail(a, objs, damp=0.35, swing=0.5)
    a.add("hat", lambda f: tuple(float(mo.smooth((f - 1586) / 5)) * (1 + 0.6 * math.exp(-max(0, f - 1591) / 4.0) * math.cos((f - 1591) * 0.9)) * v for v in (-5, 11, 0)))      # from the slip on it sits crooked: he has no paw free to set it right (03)
    a.breathe([(a.f0, 40, 0.8), (1580, 55, 1.2), (1586, 20, 0.0), (1603, 30, 0.2), (1626, 70, 1.8), (1680, 60, 1.4)])
    a.add("tail_tip", (34.0, 0, 0))                                            # the lantern hangs in a hook: in the leaps the tail streams, but it is never a stick
    a.alive(energy=0.5, blinks=False, shift=0)
    for f in (1455, 1484, 1519, 1544, 1616, 1656):                            # f1616, in the turn away: at f1608 half shut lids in the gulp looked suspicious
        a.blink(f, down=2, up=3)
    hero_weather.soft_ears(a)
    a.finish()
    hero_weather.fur_weather(a)
    fur_mess.tousle(a, ((1588, 0.0), (1598, 1.0), (1650, 1.0), (1672, 0.45)))   # the snow goes over him at f1586; towards SH090 it settles (03)
    for h in hp.CLIMB:
        P = hp.perch(h.to)
        if h is hp.CLIMB[12]:                                                   # f1632-1647 he climbs, he does not jump: two soft paws where they land, the left one f1635, the right one f1643 (00)
            for f, q, dx, u in ((h.catch, "L", 1.5, -0.20), (1643, "R", 1.0, 0.0)):
                hk.cue(f, "paw_on_wood", hc.on_edge(P, mo.SIDE[q] * dx, up=u), 0.35)
            hk.cue(h.up, "bough_rustle", P, 0.4)
        elif h.kind == "pull":
            hk.cue(h.leave, "jump", P - np.array((0, 0, 1.5)), 0.4)
            hk.cue(h.catch, "bough_grab", P, 0.5)
            hk.cue(h.up, "bough_rustle", P, 0.4)
        elif h.kind == "leap":
            hk.cue(h.leave, "jump", P, 0.4)
            hk.cue(h.catch, "ornament_land" if h.to in (3, 12) else "bough_land", P, 0.6)
    hk.cue(1552, "garland_boing", hp.perch(7), 0.4)
    hk.cue(1585, "bough_crack", hp.perch(10), 1.0)
    hk.cue(1587, "cat_gasp", hp.perch(10), 0.7)
    hk.cue(1601, "cane_catch", C, 0.8)
    hk.cue(1604, "cane_creak", C, 0.4)
    hk.cue(1609, "gulp", C, 0.5)
    hk.cue(1614, "cane_creak", C, 0.5)
    hk.cue(1621, "whoosh", C, 0.5)
    hk.breath(a, (1630, 1658), 0.4)


def _tap(a):
    """The right foot tries the garland, twice."""
    def at(f):
        P, y = a._base_at(f)
        r = math.radians(y)
        o = hp.outward(hp.perch(7))
        q = max(0.0, math.sin((f - 1549) / 2.6 * math.pi))
        return P + np.array((math.cos(r), math.sin(r), 0)) * -a.hip_x + np.array((o[0], o[1], 0)) * 0.10 + np.array((0, 0, 0.06 * q)), None, 14 * q
    return at
