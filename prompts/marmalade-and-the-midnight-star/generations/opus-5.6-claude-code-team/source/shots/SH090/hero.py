"""09. SH090, f1681-1824: the top. He pulls himself over the last bough, he is out of breath, he shows the star his lantern. Then he sees what he is doing: it is the only light left. He gives it anyway (f1761).
It goes in (f1777). Nothing. He rests his forehead on the cold glass."""
import math

import numpy as np

from core import allow, anim, world as W
from lib import hero_climb as hc, hero_kit as hk, hero_path as hp, motion as mo

PANT = {"body": (0, -0.04, -0.06), "hips": (34, 0, 2), "torso": (34, 0, -4), "neck": (-6, 0, 0), "head": (-14, 0, 4), "shoulders": (6, 8, 0), "arm.L": (34, -14, 0), "elbow.L": 22, "wrist.L": (-20, 0, 0), "grip.L": 0.2, "arm.R": (40, -10, 0), "elbow.R": 26, "tail": (-8, 10, 0), "ears": (-20, 26, 0)}
SHOW = {"body": (0.0, 0.022, 0.0), "hips": (-2, 0, -4), "torso": (-6, 6, 5), "head": (0, 0, -4), "arm.L": (14, -24, 0), "elbow.L": 40, "tail": (12, 8, 4), "ears": (6, 2, 0)}
LOOK = {"body": (0.006, -0.055, -0.014), "hips": (3, 0, 2), "torso": (4, -4, -3), "neck": (4, 0, 0), "head": (0, 0, 5), "arm.L": (40, -20, 0), "elbow.L": 78, "tail": (-4, 6, 0), "ears": (-10, 18, 0)}
BREATHE = {"body": (0.0, -0.045, -0.006), "hips": (4, 0, 0), "torso": (8, 0, 0), "neck": (6, 0, 0), "head": (-2, 0, 0), "arm.L": (44, -18, 0), "elbow.L": 82, "tail": (4, 0, 4), "ears": (-4, 10, 0)}
GIVE = {"body": (0.0, 0.03, 0.010), "hips": (-4, 0, 0), "torso": (-6, 0, 0), "neck": (0, 0, 0), "head": (0, 0, 0), "arm.L": (50, 4, 0), "elbow.L": 50, "grip.L": 0.0, "tail": (20, 0, 6), "ears": (10, -4, 0)}
FORE = {"body": (0.0, 0.10, -0.09), "hips": (14, 0, 0), "torso": (16, 0, 0), "neck": (4, 0, 0), "head": (2, 0, 0), "shoulders": (14, -16, 0), "arm.L": (22, -26, 0), "elbow.L": 16, "wrist.L": (4, 0, 0), "grip.L": 0.1, "tail": (-34, 4, -6), "ears": (-34, 44, 0)}

# a point on the edge of the star's lower right arm (07: five points, radius 0.80, notches 0.37), a good third of the way down from the notch
_E = [np.array(W.STAR, float) + r * np.array((math.sin(math.pi * i / 5), 0, math.cos(math.pi * i / 5))) for i, r in ((3, 0.37), (4, 0.80))]
TOUCH = _E[0] + 0.42 * (_E[1] - _E[0])


def apply(shot, scene, objs):
    a = hk.actor(shot, objs)
    a.has_ground = False
    a.head_yields([(1681, 1693)])
    hk.hide(shot, objs, "PRP_pole")
    N = np.array(W.nest(), float)
    S = np.array(W.STAR, float)
    face = tuple(S + (0.55, 0, 0.0))                                            # the star's skin, in front of him
    inside = tuple(S)
    # ------------------------------------------------ over the edge
    a.air("LR", a.f0, 1694, 3)
    for s, y in (("L", 0.29), ("R", -0.29)):                                    # he faces -X: his left is -Y
        a.paw(s, a.f0, (N[0] + 0.20, -y, N[2] + 0.05), "world", move=1, swivel=14)
        a.paw(s, 1693, (0, 0, 0), "free", move=5)
    a.pose(a.f0, hc.HANG, keep=())
    a.tweak(a.f0, {"grips": 0.8}, move=1)
    a.pose(1686, mo.plus(hc.HANG, {"torso": (-4, 0, 0)}), move=3)
    a.pose(1691, hc.OVER, move=5, style="soft", overlap=0)
    a.mood(a.f0, "straining")
    a.look(a.f0, tuple(N + (0, 0, 0.5)), head=0.5)
    hc._stand(a, 1695, 4)
    a.pose(1699, PANT, move=5, style="heavy")
    a.mood(1698, dict(mouth_open=0.7, squint=0.3, brow_sad=0.4, tongue_out=0.25), move=4)
    a.look(1696, (0.7, 0, 24.7), head=0.3, move=5)
    # ------------------------------------------------ hello, star
    a.look(1706, face, head=0.45, move=7, blink=True)
    a.mood(1711, dict(brow_up=0.6, wide=0.25, mouth_open=0.25, smile=0.2, pupil_big=0.5), move=6)
    a.pose(1714, SHOW, move=8, style="soft")
    hk.lantern_paw(a, objs, frame=a.f0, first=1706)
    a.paw("R", 1693, (0, 0, 0), "free", move=5)
    a.paw("R", 1706, (0.30, 0.45, -0.45), "chest", move=6, swivel=12)
    a.paw("R", 1714, (0.10, 0.90, 0.02), "chest", move=8, style="pop", swivel=8)
    # f1716-1736 the little door opens, the left paw helps
    a.paw("L", 1718, (-0.20, 0.86, -0.28), "chest", move=6, swivel=16)
    a.paw("L", 1734, (0.20, 0.66, -0.30), "chest", move=14, style="float", swivel=16)
    a.look(1716, _flame(a), head=0.3, move=6, blink=False)
    # f1736 it is his only light
    a.pose(1738, LOOK, move=9, style="soft")
    a.paw("R", 1739, (0.10, 0.74, -0.18), "chest", move=10, style="soft", swivel=16)     # and draws it back a little, towards himself
    a.paw("L", 1739, (-0.24, 0.84, -0.66), "chest", move=10, style="soft", swivel=18)
    a.tweak(1740, {"grip.L": 0.12}, move=7, style="soft")
    a.open_palm("L", 1740, 1761, _flame(a), up=(-0.35, 0.0, 1.0), blend=6)       # he cups the flame: the open paw stands beside it like a wall against the wind
    a.mood(1738, dict(brow_sad=0.75, brow_up=0.55, pupil_big=0.9, wide=0.55, frown=0.2, smile=0.12), move=7, style="soft")       # tender, a little afraid
    turn = mo.smooth((a.F - 1732) / 10) * (1 - mo.smooth((a.F - 1762) / 12))
    a.add("head", np.stack([0 * a.F, 14.0 * turn, 0 * a.F], 1))                  # his face comes round to the lens, the eyes stay with the flame
    # f1754 all right. Go
    a.look(1749, face, head=0.25, move=4, blink=False)
    a.look(1753, _flame(a), head=0.3, move=4, blink=False)
    a.pose(1755, BREATHE, move=6, style="soft")
    a.mood(1755, dict(mouth_o=0.6, brow_up=0.45, brow_sad=0.6, wide=0.25, cheek_puff=0.2, pupil_big=0.9), move=5, style="soft")
    a.paw("R", 1757, (0.10, 0.82, -0.06), "chest", move=6, style="soft", swivel=12)
    # f1761 gone. The paw stays where it let go
    fl = hk.keyed([(1760, _where(1761), 1), (1777, inside, 17)], "float")
    a.look(1761, fl, head=0.35, move=6, blink=False)
    a.pose(1763, GIVE, move=6, style="soft")
    a.paw("R", 1764, (0.12, 0.88, -0.02), "chest", move=7, style="soft", swivel=8)
    a.paw("L", 1764, (0.16, 0.60, -0.50), "chest", move=8, style="soft", swivel=8)
    a.mood(1765, dict(brow_up=0.85, wide=0.8, brow_sad=0.35, pupil_big=0.85, smile=0.08), move=6, style="soft")        # breath held. No blink from here to f1789
    # f1777 in! Every muscle hopes
    a.tweak(1779, {"body": (0, 0.026, 0.012), "ears": (16, -8, 0), "tail": (30, 0, 6), "shoulders": (0, 8, 0)}, move=5, style="snap")
    a.mood(1779, dict(wide=1.0, brow_up=1.0, brow_sad=0.35, smile=0.24, pupil_big=0.9), move=4)                # eyes, not teeth
    # f1789 nothing. The face does not fall at once: first a slow blink (is it on now?), then the ears, then brows and mouth
    a.face(1788, smile=0.06, brow_sad=0.6, move=4, style="soft")                 # the smile goes before the lids do, or the half shut eyes look sly
    a.blink(1790, hold=1, down=2, up=3)
    a.tweak(1796, {"hat": (-12, 0, 0)}, move=8, style="soft", overlap=0)
    a.tweak(1795, {"ear.L": (-20, 34, 0)}, move=5, style="soft", overlap=0)
    a.tweak(1797, {"ear.R": (-22, 36, 0)}, move=5, style="soft", overlap=0)
    a.face(1796, brow_sad=1.0, brow_up=0.3, move=5, style="soft")                    # the brows first: was it all for nothing?
    a.mood(1799, dict(brow_sad=1.0, brow_up=0.3, frown=0.75, pupil_big=0.7, wide=0.65), move=5, style="soft")
    a.paw("R", 1802, (0.34, 0.44, -0.44), "chest", move=10, style="soft", swivel=12)
    a.paw("L", 1801, (0, 0, 0), "free", move=7, style="soft")
    a.paw("L", 1806, tuple(_E[0] + 0.92 * (_E[1] - _E[0]) + (0.05, -0.12, -0.02)), "world", move=8, style="soft", swivel=10)                 # and one paw holds on to it
    a.paw("L", 1819, (0, 0, 0), "free", move=6, style="soft")
    # f1800 the forehead on the cold glass
    a.pose(1801, FORE, move=8, style="soft")
    a.step("R", 1798, to=(-0.07, 0.12), move=6)                                # out of the picture: his feet come with him
    a.step("L", 1801, to=(0.07, 0.12), move=6)
    a.look(1797, (0.4, 0, 24.9), head=0.0, move=6, blink=False)
    a.mood(1804, dict(blink=1.0, brow_sad=1.0, frown=0.55), move=5, style="soft")
    # f1812 a light on his eyelids
    a.tweak(1815, {"ears": (-6, 14, 0)}, move=4, style="snap")
    a.face(1815, brow_up=0.45, frown=0.25, move=4)                              # the lids stay shut to f1815, only the brows feel it
    a.look(1812, inside, head=0.15, move=5, blink=False)
    a.mood(1819, dict(wide=0.8, brow_up=0.85, brow_sad=0.45, pupil_small=0.35, mouth_o=0.12), move=3, style="soft")
    a.pose(1823, {"body": (0, 0.0, -0.01), "hips": (-2, 0, 0), "torso": (-10, 0, 0), "neck": (-2, 0, 0), "head": (-2, 0, 0), "shoulders": (4, 8, 0), "arm.L": (30, 30, 0), "elbow.L": 60, "grip.L": 0.0, "tail": (30, 0, 0), "ears": (12, -6, 0)}, move=8, style="soft")
    a.mood(1824, dict(wide=0.9, brow_up=1.0, brow_sad=0.25, mouth_o=0.6, pupil_small=0.5), move=5, style="soft")       # wonder, not a fright
    hk.lantern_tail(a, objs, first=shot.first, last=1705, damp=0.35, swing=0.5)
    a.breathe([(a.f0, 70, 1.2), (1698, 78, 2.6), (1712, 40, 1.4), (1736, 14, 0.8), (1754, 12, 1.6), (1763, 10, 0.0), (1792, 8, 0.0), (1801, 10, 1.8), (1812, 8, 0.1)])
    a.alive(energy=0.35, blinks=False, shift=0.3)
    for f in (1708, 1737):
        a.blink(f)
    # the brow meets the glass: the star's upper arm is a roof over him, the edge of the lower one stands almost upright in front of him
    F = a.F
    k = mo.smooth((F - 1793) / 8) * (1 - mo.smooth((F - 1815.5) / 7))
    for _ in range(3):
        a.solve()
        at = hk.on_head(a, hk.BROW)
        p = np.array([at(int(min(max(f, 1801), 1815))) for f in F], float)      # on every frame of the touch: he breathes, the brow stays on the glass
        a.rot, a.done = {}, False
        a.add("body", np.stack([(p[:, 1] - TOUCH[1]) * k / a.h, (p[:, 0] - TOUCH[0]) * k / a.h, (TOUCH[2] - p[:, 2]) * k / a.h], 1))
    # the paw stays closed round the ring as long as it carries the lantern: every new pose opened it again, and the lantern hung in the air under an open paw (00, 23 Dec 08:42)
    g = a._value("grip.R")[:, 0]
    a.add("grip.R", np.maximum(0.0, 0.85 - g) * mo.smooth((a.F - 1702) / 5))
    a.finish()
    # and the ring lies in the hollow of the paw, not in the middle of its flesh: so one sees it
    lan = objs.get("PRP_handlantern")
    if lan is not None:
        c = next(c for c in lan.constraints if c.type == "COPY_LOCATION" and c.subtarget == "hand.R")
        c.use_offset = True
        M = a.W["hand.R"][:, :3, :3]
        z, y = (M[:, :, i] / np.linalg.norm(M[:, :, i], axis=1)[:, None] for i in (2, 1))
        o = a.B["hand.R"]["len"] * (0.5 * z + 0.18 * y)
        for i in range(3):
            anim.bake(lan, "location", i, a.first, o[a.i(a.first):, i])
    for f in (1801, 1804, 1810, 1814):
        p = np.array(hk.on_head(a, hk.BROW)(f), float)
        q = np.array(hk.on_head(a, (0, -0.462, 1.030))(f), float) - p
        print(f"[hero] f{f}: brow to glass {1000 * float(np.linalg.norm(p - TOUCH)):.0f} mm, head bows {math.degrees(math.asin(-q[2] / np.linalg.norm(q))):.0f} degrees")
    hk.cue(1694, "bough_rustle", N, 0.5)
    hk.cue(1699, "pant", N, 0.6, until=1712)
    hk.cue(1716, "lantern_door", N, 0.5)
    hk.cue(1745, "breath_shaky", N, 0.3)
    hk.cue(1757, "breath_blow", N, 0.5)
    hk.cue(1801, "forehead_glass", N, 0.4)
    hk.cue(1803, "sigh_sad", N, 0.5)
    hk.breath(a, (1700, 1705, 1710, 1747, 1758, 1804), 0.45)


def _where(f):
    return (0.78, 0.06, 25.02)


def _flame(a):
    """The flame while he holds it up; good to a hand's breadth, the eyes only need the direction."""
    return lambda f: (0.80, 0.05, 25.0) if f < 1734 else (0.92, 0.06, 24.98)
