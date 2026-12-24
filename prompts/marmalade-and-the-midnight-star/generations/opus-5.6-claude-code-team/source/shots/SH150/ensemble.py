"""10. SH150, The Globe, in the valley (f2977-3072). Pip sleeps on the ridge as at the end of SH140; the slow dance goes on, those who do not dance stand arm in arm; Juniper dozes beside the sleigh; the train crosses the picture."""
import math

import numpy as np

from core import allow, anim, world as W
from lib import guests, ensemble as en, motion as mo, stage

SLEIGH = (-13.2, -14.6, 58.0)                                     # x, y, yaw: parked at the south-west edge of the square
# who stands together: (middle, radius, who)
GROUPS = [((-3.2, -18.0), 0.42, ("CHR_penguin_A", "CHR_penguin_B", "CHR_penguin_C")), ((2.6, -18.3), 0.74, ("CRD_17", "CRD_23", "CRD_14")), ((7.6, -17.2), 0.45, ("CRD_19", "CRD_24")),
          ((12.6, -13.4), 0.50, ("CRD_13", "CRD_21", "CRD_22")), ((-8.6, -16.2), 0.38, ("CRD_20", "CRD_16")), ((17.4, -4.8), 0.45, ("CHR_hoot", "CRD_09"))]


def apply(shot, scene, objs):
    C = en.Cast(shot, scene, objs)
    en.train(C)
    en.ridge_pip(C)
    en.slow_couples(C)
    together(C)
    bramble(C)
    juniper(C)
    if guests.ready():                                          # the rest of the village (instances)
        guests.valley(C)
    C.finish()


def together(C):
    busy = {a.aid for a in C.actors}
    for g, (m, r, who) in enumerate(GROUPS):
        who = [k for k in who if k in C.o and k not in busy]
        look = math.degrees(W.yaw_to(m, W.TREE))
        for i, k in enumerate(who):
            side = (i - (len(who) - 1) / 2) * 2 * r / max(1, len(who) - 1) * 0.9
            p = np.array((*m, 0.0)) + en.turned(look, -0.10 * (i % 2), side)
            a = C.actor(k, tuple(p[:2]), look + 8 * (1 if side < 0 else -1), energy=0.5)
            a.pose(a.f0, ("relaxed", "clasp", "hug_self")[(i + g) % 3])
            a.look(a.f0, tuple(W.STAR), head=0.5)
            a.mood(a.f0, "content")
            a.tweak(a.f0, {"torso": (-4, 0, -7 if side > 0 else 7), "head": (0, 0, -9 if side > 0 else 9)}, 1, "float")
            en.sway(a, None, None, every=192, size=0.25 if "penguin" in k else 0.9, phase=0.02 * i + 0.13 * g)
            j = i + 1 if i + 1 < len(who) else i - 1
            if j >= 0 and len(who) > 1:                              # an arm round the neighbour
                a.look(a.first + 20 + 17 * i + 9 * g, tuple(np.array((*m, 0.6))), head=0.4)


def bramble(C):
    """Sits this one out, on the edge of the bandstand side, a child asleep on the shoulder."""
    if "CHR_bramble" not in C.o:
        return
    x, y = -5.9, -17.6
    a = C.actor("CHR_bramble", (x, y), math.degrees(W.yaw_to((x, y), W.TREE)), energy=0.5)
    a.pose(a.f0, "hands_back")
    a.look(a.f0, tuple(W.STAR), head=0.5)
    a.mood(a.f0, "content")
    en.sway(a, None, None, every=192, size=1.3)


def juniper(C):
    x, y, yaw = SLEIGH
    sl, rig = C.prop("PRP_sleigh"), C.prop("CHR_juniper")
    if sl is not None:
        anim.place(sl, (x, y, float(W.ground_z(x, y))), yaw=math.radians(yaw), frame=C.first)
        C.used.add("PRP_sleigh")
    if rig is None:
        return
    p = np.array((x, y, 0.0)) + en.turned(yaw, stage.HITCH)
    j = en.Juniper(rig, C.first, C.last)
    j.M[:] = en.frame_matrix(stage.Frame(np.array((p[0], p[1], float(W.ground_z(p[0], p[1])))), math.radians(yaw), 0, 0))
    j.add("neck_01", 20 + 3 * np.sin(2 * math.pi * j.F / 84.0))    # half asleep, one hind hoof on its tip
    j.add("neck_02", 8)
    j.hoof("b.L", fwd=0.06, up=0.03, pitch=30)
    j.alive(9, energy=0.6)
    j.bake()
    if en.fx_lib is not None and hasattr(en.fx_lib, "harness") and sl is not None:
        en.fx_lib.harness(C.o, C.first)
    C.used.add("CHR_juniper")
