"""10. SH150B, The Globe, on the windowsill (f3073-3216). The village is in the globe at 1:1000; everything here is animated at village size, core/assets.py shrinks it. The train goes on without a jump, the slow dance goes on turning."""
from core import allow
from lib import ensemble as en


def apply(shot, scene, objs):
    C = en.Cast(shot, scene, objs)
    en.train(C)
    for a in en.slow_couples(C):
        for what in ("frozen", "foot_float", "foot_below", "foot_slide", "overlap"):
            allow.add(what, C.first, C.last, "one millimetre tall", who=a.aid)
    C.finish()
