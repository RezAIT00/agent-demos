"""07. SH150, The Globe, in the valley (f2977-3072): ordinary snow turns into the swirl of a snow globe as we rise; a gleam on the glass hides the cut on f3073."""
import numpy as np

from core import world as W
from lib import fx_far
from lib import fx_make as M


def apply(shot, scene, objs):
    fx = M.Fx(shot, scene, objs)
    fx.states()
    # from above the tree was dark and violet (00, f3050). It is the warmest and brightest thing in the valley and turns into the tree of the snow globe before the cut: the same large lights, gold twice as often
    # Under the rising glare (f3064-3070) all of it goes back: on the other side of the cut f3073 the tree in the globe is the plain one, and at f3070 the large lights still stood 14 levels out of the white, there 2
    fx_far.tree(fx, objs, (3022, 3038, 3064, 3070), glow=((3020, 1.2), (3036, 2.0), (3064, 2.0), (3070, 1.2)), n=140, px=4.0, band=2.2, bulbs=fx_far.GLOBE, seed=3050)
    fx_far.lit(fx, objs, "#FFB35C", 0.7, (0, -45, 38), (3020, 3038, 3064, 3070))
    fx.snow(clear=0.08, layers=("near", "mid", "far", "deep"), show=[(2977, 1), (3015, 1), (3050, 0.25), (3066, 0)])
    M.globe_snow(fx, 1.0, None, show=[(3005, 0), (3050, 1), *M.JOIN])
    M.glare(fx, 4.0, W.STAR)
    fx.chimneys(most=40)
    fx.train_steam()
    fx.breaths({"CHR_marmalade": [(2990, 0.4)], "CHR_pip": [(2994, 0.3)]})
    fx.finish()
    fx.cue(3030, "globe_swirl", (0, -60, 60), 0.7, until=3110)
    fx.cue(3073, "glass_gleam", (0, -60, 185), 0.6)
