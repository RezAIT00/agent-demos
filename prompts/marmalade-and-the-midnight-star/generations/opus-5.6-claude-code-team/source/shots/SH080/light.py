"""02 (08 until 22 Dec, 20:06). SH080 light. Moon from the north-north-east on boughs and ornaments, his flame on his own face, a violet-blue village deep below. The lamp on his face is one step up at each stop (f1536, f1590 to 1609, f1680) and
only half way down between them; it moves over at least 24 frames, always while he climbs, never at a standstill (00). Levels are brightness on white (lib/dp_light.py)."""
import math

import bpy
import numpy as np

from lib import dark_act as D, dp_light as L, hero_path as hp


def apply(shot, scene, objs):
    a, b = shot.first, shot.last
    F = np.arange(a, b + 1)
    r = L.Rig(shot, scene, objs)
    r.base(star=0, tree=0, windows=0, lamps=0, moon=1.15, moon_from=(75, 38))
    D.night(r, 1.5)
    # Two lanterns (00, 22 Dec, 22:40). The one at the flame lights snow, boughs and ornaments, always the same; every lamp without shadow gives all its watts now (core/lamps.py), so it needs no curve.
    # He has his own from the same side, 0.9 m further out: at the flame the tip of his tail got 35 to 130 times the light of his face and looked as if it burnt (f1594); this way it is 2 to 6 times
    D.lantern(r, 22.5 * 0.35, sigma=4, at=(0, 0, 0), size=0.06, shadow=False, colour="#FFD23C", but=["CHR_marmalade"])          # yellower than the flame itself: orange on blue snow turns salmon pink, this turns white and then gold
    D.his_lantern(r, HIS(F))
    # the sleeping aurora of SH090 is already there when we look up past him at the end (f1640 to 1680)
    r.aurora_from(math.degrees(math.atan2(-r.back[-1][0], -r.back[-1][1])))
    D.aurora(r, (a, 0.35))
    up = D.keys(F, (1441, 0.95), (1508, 0.95), (1534, 1.40), (1544, 1.40), (1566, 1.12), (1590, 1.40), (1610, 1.40), (1636, 1.12), (1648, 1.12), (1666, 1.20), (1682, 0.85))
    D.person(r, "CHR_marmalade", hp.track("head", a, b, 6), flame=1.0 * up, low=0.40 * up, left=D.keys(F, (1640, 1.0), (1670, 2.4)), right=2.8, top=D.keys(F, (1640, 1.2), (1670, 2.6)), front=0.18)          # under the star he stands against the night: an edge round ear, cap and shoulder
    # 03: his pupil is a flat disc and mirrors as a whole. f1660 to 1667 the moon stood in it, one eye was a grey coin (f1665). Matt, like the pupils of all the others; the catchlights are other materials and stay
    next(n for n in bpy.data.materials["CHR_marmalade_pupil"].node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Roughness"].default_value = 0.9


def HIS(F):
    """Brightness of the lantern on his head: one quiet curve, set by measure on nine frames of the build of 22:51 (review/lookdev/dev/curve.py, curveset.py): his fur 144 to 158 in red in the mix of the layers, no step above 7 % between two frames.
    Lower where the flame on his face already stands close (f1548-1570, f1660 on)."""
    return D.keys(F, (1441, 0.56), (1478, 0.56), (1520, 0.48), (1548, 0.20), (1570, 0.20), (1592, 0.50), (1640, 0.46), (1660, 0.22), (1680, 0.22))
