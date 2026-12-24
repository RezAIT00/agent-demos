"""07. SH160, Merry Christmas: gold stardust writes the words f3217-3264, they hold to f3336 and sink into the black of the fade. Hand-drawn strokes (lib/fx_script.py), no font."""
import numpy as np

from core import world as W
from lib import fx_far
from lib import fx_make as M
from lib import fx_script


def apply(shot, scene, objs):
    fx = M.Fx(shot, scene, objs)
    fx.states()
    # the tree is the heart of the last picture (00): the round lights of the snow globe's tree, soft discs behind the words, half as strong where the C and the h stand; the garland is a chain of single lights, as a band it read as one more stroke of the pen (00, `07r`)
    fx_far.tree(fx, objs, (3216, 3217), glow=((3216, 2.0), (3217, 2.0)), n=110, px=5.5, band=3.8, beads=6, bulbs=fx_far.GLOBE, seed=3217, gain=4.0, quiet=(12.0, 21.5, 0.45))
    fx_script.L["C"] = (fx_script.L["C"][0], 1.64)                                    # room after the C: the stem of the h stood in its mouth and closed it to an a (00, f3245)
    M.title(fx)
    fx.snow(clear=0.0, layers=("mid", "far"), amount={"mid": 0.35, "far": 0.7}, speed=0.6)
    fx.finish()
