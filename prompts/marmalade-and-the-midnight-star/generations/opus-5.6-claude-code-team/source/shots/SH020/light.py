"""08. SH020 light, the reference for Marmalade in the whole film: L.Rig.hero() with its own numbers. Behind him cool colours: blue-violet snow with pools of the bulbs, teal and rose edges on the people (the colour round, 22 Dec). Levels are brightness on white (lib/dp_light.py)."""
import numpy as np

from core.meshkit import srgb
from lib import dp, dp_light as L, hero_path as hp


def apply(shot, scene, objs):
    a, b = shot.first, shot.last
    r = L.Rig(shot, scene, objs)
    r.base(reach=30.0, tree=0.25, windows=0.24, lamps=0.3)
    r.sky_fill()
    r.bulbs(0.35, tree=True, square=True, walls=0.25)
    # the pool straight in front of the tree lay as a red stain beside his tail (00): gold, wide and soft
    stain = min((o for o in r.col.objects if o.name.startswith("L8_pool_red")), key=lambda o: abs(o.location.x) + abs(o.location.y + 9.33))
    stain.data.color, stain.data.size, stain.data.spread = srgb(L.HUES["gold"])[:3], 1.8, np.radians(112)
    stain.data["watts"] *= 1.4                                     # wider needs more for the same light; this is about half of what the tight one gave
    r.dim((stain.name[3:],), 1.0)
    head = hp.track("head", a, b, 5)
    r.hero(head, side=1)
    r.people([i for i in objs if i.startswith("CRD_")], head + (0.0, 5.5, 0.0), 0.16)
    r.behind([i for i in objs if i.startswith("CRD_")], head + (0.0, 5.5, 0.0), left=7.0, right=7.0, front=0.35)
    # the flake on his nose until the sneeze: the three small lamps from the end of SH010 (land_*), at the same level, so that nothing happens at the cut f480/481; higher burns the crystal out to flat white (02). Only the flake sees them
    F = np.arange(a, b + 1)
    P = np.array(hp.track("nose", a, b, 0))
    k = np.maximum(0.12, np.einsum("ij,ij->i", r.cam - P, r.back))[:, None]                 # metres to the lens
    at = lambda x, y, z: P + (r.right * x + r.up * y - r.back * z) * k
    w = lambda level, d: level * 9.87 * (d * k[:, 0]) ** 2 * (1.0 - dp.ramp(F, 562, 568))
    r.lamp("land_left", "AREA", "#D8F6FF", w(9.0, 0.62), at=at(-0.42, 0.36, -0.30), to=P, size=0.10, only="PRP_snowflake", shadow=False)
    r.lamp("land_right", "AREA", "#7FF5DC", w(7.2, 0.60), at=at(0.46, 0.18, -0.34), to=P, size=0.10, only="PRP_snowflake", shadow=False)
    r.lamp("land_top", "AREA", "#FFFFFF", w(13.5, 0.58), at=at(0.08, 0.52, -0.20), to=P, size=0.03, only="PRP_snowflake", shadow=False)
