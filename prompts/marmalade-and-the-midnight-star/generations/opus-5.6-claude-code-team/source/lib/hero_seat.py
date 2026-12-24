"""09. Sitting: the sleigh of SH130 and the ridge of SH140 and SH150. SH150 must go on breathing exactly where SH140 stops, so both use ridge()."""
import math

import numpy as np

from core import anim, world as W
from lib import hero_kit as hk, hero_path as hp, motion as mo, stage

BELOW = 0.135                         # his origin (the soles, when he stands) is this far under the seat when he sits on it
SIT = {"body": (0, 0, 0), "hips": (-6, 0, 0), "torso": (6, 0, 0), "head": (0, 0, 0), "leg.L": (74, 10, 0), "leg.R": (68, 12, 0), "knee.L": 62, "knee.R": 48, "ankle.L": 4, "ankle.R": -8, "arm.L": (20, -18, 0), "elbow.L": 40, "arm.R": (16, -20, 0), "elbow.R": 46, "tail": (10, 24, 6)}


def rotation(yaw, pitch, roll):
    """Radians as in lib/stage.py -> degrees for Actor.euler, exact for steep angles too."""
    cy, sy, cp, sp, cr, sr = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch), np.cos(roll), np.sin(roll)
    o, z = np.ones_like(cy), np.zeros_like(cy)
    M = lambda *v: np.stack(v, -1).reshape(len(cy), 3, 3)
    R = M(cy, -sy, z, sy, cy, z, z, z, o) @ M(o, z, z, z, cp, sp, z, -sp, cp) @ M(cr, z, sr, z, o, z, -sr, z, cr)
    e = np.degrees(mo.mats_to_euler(R))
    return np.degrees(np.unwrap(np.radians(e), axis=0)), R


def in_sleigh(a):
    """Puts the Actor on his seat for all frames."""
    S = [stage.sleigh(f) for f in a.F]
    e, R = rotation(*(np.array([float(getattr(s, k)) for s in S]) for k in ("yaw", "pitch", "roll")))
    seat = np.array([np.asarray(stage.in_sleigh(hp.SEAT, f), float).reshape(3) for f in a.F])
    a.euler = e
    a.yaw = np.degrees(np.unwrap(np.array([float(s.yaw) for s in S])))
    a.base = seat + np.einsum("nij,j->ni", R, np.array((0, 0.02, -BELOW)))
    a.has_ground = False
    a.air("LR", a.f0, a.f1, 1)
    return R


# ------------------------------------------------------------------ the ridge
FREE_PAW = (-0.57, 0.195, 0.20)                                                 # his right paw, from Pip's seat: to his left, forward, up. 16 to 25 mm clear of the lowest button (it poked through the thumb)
LANTERN = (0.40, 0.05, 0.175)                                                   # the lantern in the snow, from his own seat: to his right, back, up (the ring on top; it is out of SH140 from f2900 on)
QUIET = mo.plus(SIT, {"hips": (0, 0, -2), "torso": (3, 0, 4), "head": (-3, 0, 3)})
ARM = {"arm.R": (30, -26, 0), "elbow.R": 26, "wrist.R": (4, 0, 0), "grip.R": 0.3}
REST = dict(smile=0.55, squint=0.16, brow_up=0.10, blink=0.10, pupil_big=0.55)


def ridge(shot, objs, first=2689):
    """The Actor on the ridge, sitting, breathing with Pip (72 frames in and out, 84 from f2925 on). Returns (actor, Pip's seat, function: point beside Pip)."""
    a = hk.actor(shot, objs, sid="SH140")
    s, p, yaw = stage.ridge()
    a.has_ground = False
    a.base[:] = np.asarray(s, float) - (0, 0, BELOW)
    a.air("LR", a.f0, a.f1, 1)
    L = (np.asarray(p, float) - s) / 0.42                                      # unit vector to his left, to Pip
    fwd = np.array((math.sin(yaw), -math.cos(yaw), 0.0))
    at = lambda l, f, u: np.asarray(p, float) + L * l + fwd * f + np.array((0, 0, u))
    hk.hide(shot, objs, "PRP_pole")
    lan = objs.get("PRP_handlantern")
    if lan is not None:                                                         # stands in the snow at his right
        q = np.asarray(s, float) - L * LANTERN[0] - fwd * LANTERN[1] + np.array((0, 0, LANTERN[2]))
        anim.place(lan, tuple(q), yaw=yaw + 0.5, frame=shot.first)
    a.paw("R", a.f0, tuple(at(*FREE_PAW)), "world", move=1, swivel=-10)       # the free paw rests on his knee
    return a, np.asarray(p, float), at


def breath(a, change=2925):
    """One long slow breath, the same clock in SH140 and SH150."""
    F = a.F
    ph = np.where(F < change, (F - 2689) / 72.0, (change - 2689) / 72.0 + (F - change) / 84.0)
    b = 0.5 - 0.5 * np.cos(2 * math.pi * ph)
    a.breathe([(a.f0, 12, 0.0)])
    a.add("chest", np.stack([-2.6 * b, 0 * b, 0 * b], 1))
    a.add("shoulders", np.stack([0 * b, 4.0 * b, 0 * b], 1))
    a.add("head", np.stack([1.3 * np.roll(b, 4), 0 * b, 0 * b], 1))
    a.add("tail_tip", np.stack([0 * b, 10 * np.sin(2 * math.pi * F / 120.0), 0 * b], 1))
    return b


def scarf_round_pip(a, at, f0, f1):
    """The end of the scarf goes over to Pip: along Marmalade's arm, behind Pip's nape, over the far shoulder and down in front, so that we see red wool on both of them. For that it grows (nobody sees it: the paw is carrying it)."""
    pts = [at(-0.235, 0.045, 0.550), at(-0.130, -0.150, 0.470), at(0.030, -0.190, 0.340), at(0.110, 0.040, 0.170)]
    a.stretch("scarf_a", f0, f1, 2.5, blend=22)
    a.pull("scarf_a", f0, f1, lambda f, j: pts[j], blend=10)


def together(a, at, f0=None, closes=2914):
    """The last pose: his arm round Pip. The arm goes behind Pip's nape, not through his head. While Pip sits up and looks at the star the paw waits behind the little hat;
    when his weight comes against the coat (f2893-2915) it goes with him and closes softly round the far shoulder (there on `closes`). Without f0: the closed pose from the first frame on (SH150)."""
    o = at(0, 0, 0)
    way = lambda l, f, u: tuple((at(l, 0, 0) - o) + (at(0, f, 0) - o) + np.array((0, 0, u)))
    if f0 is not None:
        a.paw("L", f0, tuple(at(0.0, -0.17, 0.31)), "world", move=12, style="soft", swivel=20)
        a.open_palm("L", f0 - 4, a.f1 + 20, tuple(at(-0.02, 0.05, 0.15)), up=way(0.75, -0.10, -0.60), blend=9)
    f = a.f0 if f0 is None else closes
    a.paw("L", f, tuple(at(0.015, -0.09, 0.275)), "world", move=1 if f0 is None else 18, style="soft", swivel=20)
    a.open_palm("L", f if f0 is None else f - 17, a.f1 + 20, tuple(at(-0.06, 0.02, 0.10)), up=way(0.25, 0.75, -0.60), blend=1 if f0 is None else 17)
    a.tweak(f, {"grip.L": 0.5}, move=1 if f0 is None else 18, style="soft")
