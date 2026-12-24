"""09. SH150, f2977-3072: the pose at the end of SH140, breathing. We rise away from it; nothing here may ask for attention."""
import math

import numpy as np

from core import anim, world as W
from lib import hero_kit as hk, hero_seat as seat, motion as mo


def apply(shot, scene, objs):
    a, pip, at = seat.ridge(shot, objs)
    a.pose(a.f0, mo.plus(seat.QUIET, {**seat.ARM}))
    a.tweak(a.f0, {"torso": (4, 2, 4), "hips": (0, 1, 1), "head": (-3, 0, 6), "shoulders": (4, -8, 0), "shoulder.L": (6, -6), "grip.L": 0.25}, move=1, overlap=0)
    a.mood(a.f0, dict(seat.REST, smile=0.6, brow_sad=0.25))
    a.look(a.f0, tuple(W.STAR), head=0.40)
    seat.together(a, at)
    seat.scarf_round_pip(a, at, a.f0, a.f1 + 10)
    seat.breath(a)
    # the tail lies round Pip like a second arm: upright it stood like a plank before his back and his hat. In the picture: 180 = left, 90 = up, root first
    cam = scene.camera
    P0 = np.asarray(at(0, 0, 0), float)

    def view(f):
        """Right, up and towards us in the picture, as columns."""
        n = np.asarray(anim.object_matrix(cam, f).translation, float) - (P0 + (0, 0, 0.5)) if cam is not None else np.array((0.0, 1.0, 0.3))
        n = n / np.linalg.norm(n)
        x = np.cross((0.0, 0.0, 1.0), n)
        x = x / np.linalg.norm(x)
        return np.stack([x, np.cross(n, x), n], 1)
    V0 = view(a.f0)
    bend = np.radians((188, 180, 172, 150, 120, 90))
    a.pull("tail", a.f0 - 5, a.f1 + 5, lambda f, j: P0 + V0 @ (np.array((math.cos(bend[min(j, 5)]), math.sin(bend[min(j, 5)]), 0.35)) * 12.0), blend=1, firm=0.85)
    a.keep_blinks = False
    a.blink(3009, hold=2, down=8, up=10)
    a.finish()
    hk.breath(a, (3042,), 0.25)
