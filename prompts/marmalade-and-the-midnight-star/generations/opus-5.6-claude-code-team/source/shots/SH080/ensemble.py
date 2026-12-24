"""10. SH080, The Climb (f1441-1680): small faces far below, all on him. They walk along underneath him, heads back; f1585 one gasp; f1601 he holds; f1626 he is up, and nobody dares to shout."""
import math

import numpy as np

from core import world as W
from lib import ensemble as en, hero_path as hp, motion as mo, stage

A = en.A
SLIP, HOLD, UP = 1585, 1601, 1626
HALT = 1520                                                     # they have followed him as far as they get; from here on they stand (their feet up to 11 frames later)
MOVED = 1535
# With 08's lens of 22:45 the square is out of the picture f1528 to 1541, and only then. Until f1527 everybody is seen on the south side. Thirteen of them are seen there again f1547 to 1574: they stay.
# The other eighteen stand below the candy cane from MOVED on, on the snow beside the tree where the lens looks down f1598 to 1620 (it was empty there at f1602). After a change of the lens: build/10/seen80.py, moved80.py, plan80.py.
# (radius, degrees round the tree, 0 = south, 90 = east). Small ones in front; penguin C faints towards B.
BELOW = {"CRD_07": (17.6, 146.0), "CRD_22": (17.75, 150.6), "CRD_14": (17.5, 155.4), "CRD_21": (17.7, 159.8), "CRD_16": (17.55, 164.6), "CRD_13": (17.7, 169.0),
         "CRD_10": (18.5, 148.1), "CRD_20": (18.6, 153.0), "CHR_penguin_C": (18.4, 157.5), "CHR_penguin_A": (18.55, 162.0), "CRD_09": (18.4, 166.6), "CRD_23": (18.6, 171.3),
         "CRD_24": (19.3, 146.4), "CRD_04": (19.2, 150.7), "CRD_15": (19.35, 154.4), "CHR_penguin_B": (19.2, 158.0), "CRD_05": (19.3, 163.2), "CRD_06": (19.25, 167.6)}

def apply(shot, scene, objs):
    C = en.Cast(shot, scene, objs)
    him = lambda late: (lambda f: hp.head(max(C.first, min(C.last, f - late))))
    who = [k for k in stage.SQUARE_SPOTS if k in C.o]
    turn = follow(C)
    phase = en.apart([{k: stage.SQUARE_SPOTS[k] for k in who}, {k: stage.ring(*BELOW[k]) if k in BELOW else stage.SQUARE_SPOTS[k] for k in who}])      # nobody walks or hops in step with a neighbour
    for i, k in enumerate(who):
        x, y = stage.SQUARE_SPOTS[k]
        a = C.actor(k, (x, y), 0, energy=0.9)
        v = a.v
        v.phase = phase[k]
        late = 2 + 9 * v.phase
        t0, t1 = C.first + 44 + 26 * v.phase, 1568 + 10 * v.phase
        r, a0 = math.hypot(x, y), math.atan2(x, -y)
        gain = 1.0 if k != "CHR_hoot" else 0.0

        def way(f, k=k, r=r, a0=a0, late=late, gain=gain):
            if f >= MOVED and k in BELOW:
                return stage.ring(*BELOW[k])
            q = a0 + gain * turn(f - late)
            return r * math.sin(q), -r * math.cos(q)
        # they look up, so they walk like people who look up: a third of the body to him, small steps
        face = lambda f, w=way, late=late: math.degrees(W.yaw_to(w(f), hp.at(max(C.first, min(C.last, f - late))).pos if math.hypot(*np.subtract(hp.at(max(C.first, min(C.last, f - late))).pos[:2], w(f))) > 2.5 else W.TREE))
        halt = int(HALT + late)                                # his last step; from there on only the head follows
        yaws = mo.gauss(np.unwrap([face(min(f, halt - 14)) for f in a.F], period=360), 5.0)
        yaws[a.i(halt):] = yaws[a.i(halt)]
        if k in BELOW:
            yaws[a.i(MOVED):] = face(SLIP + 5) + 14 * v.phase - 7
        a.base[:, :2] = [way(f) for f in a.F]
        a.yaw = yaws
        if gain:
            cyc = (24 + 6 * v.phase) * max(0.75, a.h ** 0.4) * {"CRD_23": 0.88, "CHR_bramble": 0.70, "CRD_05": 0.72, "CRD_17": 0.80}.get(k, 1)
            en.go(a, a.first, halt, None, gait="walk", cycle=cyc, phase=v.phase, start="moving", end="stand", arms=0.4)
            if k in BELOW:
                for s in "LR":
                    a.step(s, MOVED + 3, (0, 0), move=2, lift=0.01)
        if k == "CHR_hoot":
            a.base[:, 2] = stage.PODIUM
            a.ground = lambda u, w, z=stage.PODIUM: np.full(np.shape(u), z) if np.ndim(u) else z
            podium(C, x, y)
            if k.startswith("CRD") and a.h < 0.75:             # the small ones cannot see and hop
                en.bounces(a, 1546 + int(9 * v.phase), 1578, every=11 + i % 3, height=0.10 * a.h)
        a.look(a.f0, him(late), head=0.72)
        a.pose(a.f0, ("awe", "relaxed", "clasp", "hands_back")[(i * 3) % 4])
        a.tweak(a.f0, {"torso": (-10, 0, 0), "neck": (-8, 0, 0), "head": (-6, 0, 0)}, 1, "float")
        a.mood(a.f0, ("worried", "awe", "worried")[i % 3])
        if i % 3 == 0 and k.startswith("CRD"):                 # hands reach out to help him up the first bough
            a.tweak(1446 + 12 * v.phase, {"arms": (80, 30, 0), "elbows": 24, "grips": 0.0}, 8, "pop")
            a.tweak(1478 + 12 * v.phase, {"arms": (10, -20, 0), "elbows": 50, "grips": 0.3}, 12, "soft")
        slip(C, a, i, k)
    C.cue(1587, "crowd_gasp", (4, -13, 0.8), 0.6)
    C.cue(1624, "crowd_relief", (4, -13, 0.8), 0.4)
    C.finish()


def follow(C):
    """Angle (radians) by which the crowd has walked round the tree: with him, but never faster than 3 cm a frame at 14 m."""
    F = np.arange(C.first - 30, C.last + 40)
    p = np.array([hp.at(max(C.first, min(C.last, f))).pos for f in F])
    a = mo.gauss(np.unwrap(np.arctan2(p[:, 0], -p[:, 1])), 14.0)
    step = np.clip(np.gradient(a) * 0.4, -0.0021, 0.0021)
    q = np.cumsum(mo.gauss(step, 6.0) * (1 - mo.smooth((F - HALT + 18) / 18.0)))
    q -= np.interp(C.first, F, q)
    return lambda f: float(np.interp(f, F, q))


def podium(C, x, y):
    from core import allow, anim
    allow.add("foot_float", C.first, C.last, "stands on his crate", who="CHR_hoot")
    pod = C.prop("PRP_podium")
    if pod is not None:
        anim.keys(pod, "location", [(C.first, (x, y, 0))], "CONSTANT")
        anim.keys(pod, "rotation_euler", [(C.first, (0, 0, math.radians(4)))], "CONSTANT")
        C.used.add("PRP_podium")


def slip(C, a, i, k):
    f = SLIP + 2 + 5 * ((i * 0.618) % 1)
    a.mood(f, "startled", move=3)
    if k == "CHR_bramble":                                     # cannot look
        a.paw("L", f + 2, at=(0.30, 0.95, 0.62), space="head", move=5, style="pop", swivel=20)
        a.paw("R", f + 3, at=(0.30, 0.95, 0.62), space="head", move=5, style="pop", swivel=20)
        a.tweak(f + 3, {"torso": (12, 0, 0), "head": (12, 0, 0), "shoulders": (8, 12, 0)}, 5, "pop")
        a.tweak(1606, {"wrists": (-18, 0, 10), "head": (2, 0, 6)}, 5, "pop")          # between two fingers
        a.paw("LR", 1627, space="free", move=9)
    elif k == "CHR_hazel":
        a.tweak(f + 2, {"ear.L": (0, -34, 0), "ear.R": (0, -30, 0), "torso": (-14, 0, 0), "arms": (60, -26, 0), "elbows": 120}, 4, "snap")
    elif k == "CHR_hoot":
        a.tweak(f + 3, {"neck": (0, 0, 0), "head": (14, 0, 0), "shoulders": (4, 26, 0), "body": (0, 0, -0.03)}, 4, "snap")
    elif k == "CHR_penguin_C":                                 # faints
        a.tweak(1595, {"torso": (-34, 0, 10), "head": (-24, 0, 14), "arms": (-10, 70, 0)}, 8, "soft")
        a.lean(1597, forward=-9, left=4, move=8, style="soft")
        a.mood(1592, dict(blink=1.0, mouth_open=0.4))
        a.keep_blinks = False
        return
    elif i % 2:
        a.tweak(f + 2, {"arm.L": (58, -30, 0), "elbow.L": 124, "arm.R": (54, -32, 0), "elbow.R": 120, "shoulders": (6, 14, 0), "torso": (-6, 0, 0)}, 4, "snap")
    else:
        a.tweak(f + 2, {"arms": (50, 40, 0), "elbows": 60, "grips": 0.0, "torso": (-16, 0, 0)}, 4, "snap")
    g = UP + 2 + 8 * ((i * 0.382) % 1)
    a.mood(g, ("delighted", "awe", "content")[i % 3], move=6)
    a.tweak(g + 1, {"shoulders": 0, "torso": (-8, 0, 0), "ears": (4, 0, 0)}, 8, "soft")
    if i % 2 == 0 and k not in ("CHR_hoot", "CHR_bramble"):     # arms go up, without a sound
        a.tweak(g + 5, {"arm.L": (12, 112, 0), "elbow.L": 20, "arm.R": (20, 96, 0), "elbow.R": 40, "grips": 0.8, "torso": (-15, 0, 0)}, 8, "pop")
    else:
        a.tweak(g + 5, {"arms": (30, -28, 0), "elbows": 88}, 10, "soft")
