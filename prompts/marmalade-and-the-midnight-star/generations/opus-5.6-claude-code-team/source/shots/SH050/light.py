"""08. SH050 light. Everything is on: the warmest and fullest the tree will be until the ignition. The great tree is the key: white snow round it, blue-violet shade away from it, as in SH120 (lib/dp_look.py). Levels are brightness on white (lib/dp_light.py)."""
from lib import dp_light as L, dp_look as C, hero_path as hp


def apply(shot, scene, objs):
    a, b = shot.first, shot.last
    r = L.Rig(shot, scene, objs)
    r.base(tree=0.56, star=0.48, reach=30.0)
    C.skylight(r, 0.3)
    C.blue_shade(r, 0.4)
    C.air(r)
    C.great_tree(r, 1.8, 0.09)
    r.dim(("square",), 0.25)
    r.dim(("stall",), 0.4)
    C.him(r, hp.track("head", a, b, 5), 0.6, 1.8, 0.25)
    r.face("CHR_marmalade", hp.track("head", a, b, 8), key=0.0, rim=0.8, eye=0.0, side=1, rim_colour=L.BULB)
