"""09. SH050, f1009-1152: he strolls up beside Pip, stops, and the tree makes him small. The further he looks up, the further he bends back, until he has to hold his hat."""
import math

import numpy as np

from core import anim, world as W
from lib import hero_kit as hk, motion as mo

STOP = {"body": (0.02, 0.0, -0.012), "hips": (0, 4, 5), "torso": (-3, -3, -7), "head": (-4, 2, 4), "arm.L": (2, -26, 0), "elbow.L": 24, "tail": (18, 10, 5)}
UP1 = {"body": (0.012, -0.012, -0.010), "hips": (-5, 3, 4), "torso": (-9, -2, -5), "neck": (-3, 0, 0), "head": (-5, 0, 5), "arm.L": (4, -25, 0), "elbow.L": 20, "grip.L": 0.1, "tail": (-4, 10, 6), "ears": (4, 0, 0)}
UP2 = {"body": (0.0, -0.034, -0.014), "hips": (-7, 0, 3), "torso": (-17, 0, -3), "neck": (-5, 0, 0), "head": (-7, 0, 4), "arm.L": (20, 20, 0), "elbow.L": 90, "tail": (-20, 4, 5), "ears": (2, 4, 0)}


def apply(shot, scene, objs):
    a = hk.actor(shot, objs)
    hk.hide(shot, objs, "PRP_pole")
    star = tuple(W.STAR)
    # the last steps he walks turned to Pip, a shoulder to us: otherwise his eyes are never seen in this shot, for the lens stands behind them and climbs over him from f1045 on (00)
    a.yaw = a.yaw - 50 * (1 - mo.smooth((a.F - 1026) / 12))
    a.walk(shot.first, 1024, None, "walk", cycle=13, start="moving", end="stand", arms={"L": 1.0, "R": 0.0})
    a.step("R", 1032, move=5)
    a.step("L", 1037, move=5)
    a.pose(a.f0, {"torso": (-2, 0, 0), "tail": (20, 0, 5)})
    a.mood(a.f0, dict(smile=0.95, wide=0.45, brow_up=0.5, mouth_open=0.12))        # so glad that he is here
    cam = scene.camera

    def greet(f):
        """Pip walks ahead of him on his right, the lens behind them both: he looks to the right past the lens, as far round to Pip as we still see both eyes (00)."""
        P = np.asarray(a._base_at(f)[0], float) + (0, 0, 0.95)
        if cam is None:
            return 0.62, -13.6, 0.62
        L = np.asarray(anim.object_matrix(cam, f).translation, float) - P
        L = L[:2] / np.linalg.norm(L[:2])
        w, h = math.radians(62), math.radians(-6)
        d = L * math.cos(w) + np.array((-L[1], L[0])) * math.sin(w)
        return tuple(P + 3.0 * np.array((d[0] * math.cos(h), d[1] * math.cos(h), math.sin(h))))
    a.look(a.f0, greet, head=1.0)                                               # Pip, on the right
    near = lambda f: float(1 - mo.smooth((f - 1025) / 9))                           # beside Pip: chest and head turn to him, so we have his smile in profile although we walk behind him
    a.add("torso", lambda f: (4 * near(f), -28 * near(f), 0))
    a.add("neck", lambda f: (0, -3 * near(f), 0))
    a.add("head", lambda f: (4 * near(f), -5 * near(f), -8 * near(f)))
    a.add("tail", lambda f: (0, 24 * float(1 - mo.smooth((f - 1040) / 14)), 0))       # to his left, or it stands before his back like a plank
    a.pose(1027, STOP, move=8, style="soft")
    a.look(1028, (0, -4, 6.0), head=0.4, move=8)
    a.look(1036, (0, 0, 15.0), head=0.45, move=9, blink=False)
    a.pose(1042, UP1, move=10, style="soft")
    a.mood(1040, "awe", move=8, style="soft")
    a.look(1052, star, head=0.42, move=10, blink=False)
    a.pose(1066, UP2, move=13, style="soft")
    a.paw("L", 1066, (0.50, 0.25, 0.92), "head", move=8, style="pop", swivel=10)     # the hat!
    a.tweak(1062, {"hat": (-18, 0, 0)}, move=8, style="soft")
    a.tweak(1067, {"hat": (-4, 0, 0)}, move=3, style="snap")
    a.face(1070, smile=0.75, mouth_open=0.42, move=8, style="soft")
    # f1090 a small sigh of happiness, weight on the other foot
    a.tweak(1092, {"hips": (-7, -3, -4), "torso": (-16, 2, 4), "head": (-6, 0, -5)}, move=14, style="soft")
    a.breathe([(a.f0, 22, 1.0), (1030, 14, 0.8), (1044, 9, 1.4), (1084, 11, 2.0), (1100, 11, 1.0), (1137, 8, 0.2)])
    # f1137 the light trembled. Did it?
    F = a.F
    q = np.where(F >= 1138, np.exp(-np.maximum(F - 1138, 0) / 5.0) * np.sin((F - 1138) * 2.1), 0)
    a.add("ear.L", np.stack([14 * q, 12 * q, 0 * q], 1))
    a.add("ear.R", np.stack([-12 * np.roll(q, 2), 14 * np.roll(q, 2), 0 * q], 1))
    a.tweak(1140, {"ears": (-10, 14, 0), "head": (-2, 0, -2), "tail": (-6, 0, 0)}, move=3, style="snap")
    a.mood(1139, dict(wide=0.6, brow_up=0.7, smile=0.3, mouth_open=0.12, pupil_big=0.2), move=3)
    a.blink(1144, down=2, up=3)
    a.tweak(1151, {"ears": (0, 6, 0)}, move=8, style="soft")
    a.mood(1151, dict(wide=0.6, brow_up=0.75, brow_sad=0.15, smile=0.35, mouth_open=0.15, pupil_big=0.6), move=7, style="soft")
    hk.lantern_paw(a, objs)
    a.alive(energy=0.7, blinks=False)
    for f in (1015, 1031, 1058, 1086, 1112):
        a.blink(f)
    a.finish()
    hk.steps(a, strength=0.4)
    hk.cue(1066, "hat_catch", None, 0.35)
    hk.cue(1046, "breath_awe", None, 0.4)
    hk.breath(a, (1021, 1048, 1093, 1126), 0.35)
