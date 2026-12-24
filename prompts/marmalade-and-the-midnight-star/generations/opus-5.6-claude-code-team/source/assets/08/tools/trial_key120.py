"""08. Trial lamps for SH120 after the manager's review (washed out, no clear key, no contact shadows). The great tree is the key: one lamp in its axis, 14 m up, the boughs do not shade it. So the light always comes from the
same place, every dancer has a light side towards the tree and a blue side away from it, and the shadows lie still on the ground. All white with level 1.0 at 17 m; mix.py gives level and colour.
    t_all_a / t_all_b     the whole square (people and ground / houses)
    t_spot_a / t_spot_b   the same place, straight down with a soft edge: full on the ring of the dancers (10 m from the axis), half at 12 m, a quarter at 14 m, where the lens goes. It never moves (00: nothing may swim)
    t_pkey, t_prim        front pairs: key from the side of the tree, blue rim from the other side;  t_mkey, t_mrim: Marmalade;  t_ikey, t_irim: Pip
    t_pfill, t_mfill, t_ifill   a small warm lamp from the lens on their faces only; it is also the light in their eyes (00)"""
import math

import numpy as np

from lib import dp_light as L, hero_path as hp, stage

HOUSES = ("ENV_village", "ENV_clocktower")
TREE = (0.0, 0.0, 14.0)
D = 17.2
UP = np.array((0, 0, 1.0))


def lamps(r, P, F, off=()):
    a, b = r.shot.first, r.shot.last
    fwd = -r.back * (1, 1, 0)
    fwd /= np.linalg.norm(fwd, axis=1)[:, None]
    trees = r.all_but("PRP_greattree")
    rest = r.all_but(("PRP_greattree", *HOUSES))
    for tag, col in (("a", rest), ("b", None)):
        for n, kind in (("all", "POINT"), ("spot", "SPOT")):
            o = r.lamp(f"t_{n}_{tag}", kind, "#FFFFFF", 4 * math.pi ** 2 * D * D, at=TREE, to=(0, 0, 0) if kind == "SPOT" else None, size=1.3, only=None if col else [i for i in HOUSES if i in r.objs], glossy=False)
            if kind == "SPOT":
                o.data.spot_size, o.data.spot_blend = math.radians(116), 1.0
            if col:
                o.light_linking.receiver_collection = col
            o.light_linking.blocker_collection = trees
    s = np.stack([fwd[:, 1], -fwd[:, 0], 0 * fwd[:, 0]], 1)         # to the right of the picture: the side of the tree in the whole shot
    b_ = -fwd
    head = hp.track("head", a, b, 4)
    todo = [("m", "CHR_marmalade", head), ("i", "CHR_pip", head * (1, 1, 0) + (0, 0, 0.45))]
    todo += [("p", ids, np.array([stage.waltz(n, int(f)).pos for f in F]) + (0, 0, 0.7)) for ids, n in ((("CRD_01", "CRD_08"), "cat_rabbit"), (("CHR_hazel", "CHR_penguin_B"), "hazel_B"))]
    for t, ids, at in todo:
        for n, p, d, size in (("key", at + b_ * 1.2 + s * 2.2 + UP * 1.4, 2.87, 1.0), ("rim", at - b_ * 1.7 - s * 1.5 + UP * 1.1, 2.52, 0.6)):
            r.lamp(f"t_{t}{n}", "AREA", "#FFFFFF", math.pi ** 2 * d * d, at=p, to=at, size=size, only=ids, glossy=False)
        r.lamp(f"t_{t}fill", "AREA", "#FFFFFF", math.pi ** 2 * 1.9 ** 2, at=at + b_ * 1.8 + s * 0.35 + UP * 0.5, to=at + UP * 0.1, size=0.45, only=ids, glossy=True)
