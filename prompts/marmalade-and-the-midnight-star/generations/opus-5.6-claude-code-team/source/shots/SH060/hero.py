"""09. SH060, f1153-1296: the star goes out (f1201). Nothing in him moves any more, and the camera finds him like that on f1252. f1258 he lifts the lantern as if it could help. It cannot; then everything sinks."""
import math

import numpy as np

from core import anim, world as W
from lib import hero_kit as hk, motion as mo

UP2 = {"body": (0.0, -0.034, -0.014), "hips": (-7, -3, -4), "torso": (-16, 2, 4), "neck": (-5, 0, 0), "head": (-4, 0, -3), "arm.L": (20, 20, 0), "elbow.L": 90, "tail": (-14, 2, 3), "ears": (0, 6, 0)}
STILL = {"body": (0.0, -0.030, -0.010), "hips": (-6, 0, 0), "torso": (-12, 0, 0), "neck": (-3, 0, 0), "head": (-1, 0, 0), "arm.L": (20, 20, 0), "elbow.L": 90, "tail": (-26, 0, 0), "ears": (12, -6, 0)}
LIFT = {"body": (-0.012, 0.012, -0.012), "hips": (-3, -5, -4), "torso": (-7, -6, 7), "neck": (-2, 0, 0), "head": (-3, 0, -4), "shoulders": (4, -4, 0), "arm.L": (8, -28, 0), "elbow.L": 16, "grip.L": 0.1, "tail": (-24, 4, 0), "ears": (-8, 18, 0)}
LOW = {"body": (0.010, -0.010, -0.046), "hips": (3, 0, 4), "torso": (10, -4, -5), "neck": (6, 0, 0), "head": (6, -10, 7), "shoulders": (14, -16, 0), "arm.L": (6, -31, 0), "elbow.L": 9, "wrist.L": (2, 0, 0), "grip.L": 0.1, "tail": (-34, 8, -8), "ears": (-34, 42, 0)}


def apply(shot, scene, objs):
    a = hk.actor(shot, objs)
    hk.hide(shot, objs, "PRP_pole")
    star = tuple(W.STAR)
    a.pose(a.f0, UP2)
    a.mood(a.f0, dict(wide=0.6, brow_up=0.75, brow_sad=0.15, smile=0.35, mouth_open=0.15, pupil_big=0.6))
    a.look(a.f0, star, head=0.42)
    a.paw("L", a.f0, (0.50, 0.25, 0.92), "head", move=1, swivel=10)
    # f1201 it cannot be. He does not even breathe
    a.pose(1204, STILL, move=3, style="snap")
    a.mood(1204, dict(wide=0.95, brow_up=0.85, brow_sad=0.35, mouth_open=0.12, pupil_small=0.35), move=3)
    a.breathe([(a.f0, 11, 1.0), (1196, 9, 0.8), (1203, 6, 0.0), (1257, 6, 0.0), (1262, 11, 1.6), (1296, 12, 1.1)])
    # the dark comes down the tree: only the eyes go with it, then it is over him
    a.look(1222, (0, -6, 6.0), head=0.25, move=10, blink=False)
    a.look(1233, (0, -14.0, 0.2), head=0.2, move=5, blink=False)
    a.look(1244, star, head=0.42, move=8, blink=False)
    a.mood(1250, dict(brow_sad=0.9, brow_up=0.7, wide=0.9, frown=0.45, pupil_big=0.25), move=9, style="soft")      # it is not a mistake: the brows give way first
    # the camera finds him on f1252. He is still standing exactly as he stood when it happened, paw at the hat, not a breath, until f1257
    # f1266 then the lantern: here, take this. The other paw forgets the hat on the way
    a.pose(1266, LIFT, move=9, style="soft")
    hk.lantern_paw(a, objs)
    a.paw("R", 1266, (0.10, 0.62, 0.86), "chest", move=9, style="soft", swivel=8)
    a.paw("L", 1271, (0, 0, 0), "free", move=11, style="soft")
    a.tweak(1266, {"hat": (10, 8, 0)}, move=8, style="soft")
    a.mood(1264, dict(brow_sad=0.9, brow_up=0.9, wide=0.8, mouth_open=0.10, frown=0.35, pupil_big=0.45), move=7, style="soft")
    # it lights his own whiskers and nothing else
    a.look(1277, (0.22, -14.18, 0.78), head=0.15, move=5, blink=True)
    a.pose(1288, LOW, move=12, style="soft")
    a.paw("R", 1288, hk.CARRY, "chest", move=13, style="soft", swivel=12)
    a.mood(1286, "heartbroken", move=9, style="soft", pupil_big=0.3)            # wider, and between the half shut lids no green was left (03)
    a.look(1285, (0.30, -14.15, 0.35), head=0.35, move=8, blink=False)
    a.alive(energy=0.35, blinks=False, shift=0.4)
    for f in (1168, 1189, 1293):
        a.blink(f)
    # the paw stays closed round the ring of the lantern: every new pose opened it again
    g = a._value("grip.R")[:, 0]
    a.add("grip.R", np.maximum(0.0, 0.85 - g))
    a.finish()
    # the ring lies in the hollow of the paw, not in the middle of its flesh: so one sees it
    lan = objs.get("PRP_handlantern")
    if lan is not None:
        c = next(c for c in lan.constraints if c.type == "COPY_LOCATION" and c.subtarget == "hand.R")
        c.use_offset = True
        M = a.W["hand.R"][:, :3, :3]
        z, y = (M[:, :, i] / np.linalg.norm(M[:, :, i], axis=1)[:, None] for i in (2, 1))
        o = a.B["hand.R"]["len"] * (0.5 * z + 0.18 * y)
        for i in range(3):
            anim.bake(lan, "location", i, a.first, o[a.i(a.first):, i])
    hk.cue(1202, "breath_held", None, 0.3)
    hk.cue(1259, "breath_shaky", None, 0.4)
    hk.cue(1262, "lantern_creak", None, 0.35)
    hk.cue(1284, "lantern_creak", None, 0.3)
    hk.breath(a, (1183, 1260, 1290), 0.4)
