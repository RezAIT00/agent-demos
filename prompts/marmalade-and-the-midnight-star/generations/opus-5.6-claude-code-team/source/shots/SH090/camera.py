"""08. SH090, The Top. 135 mm from 46 m: he comes up over the edge of the nest, tiny in front of a moon that fills the picture, a cut-out until f1725. Then the lens comes near and 33 degrees round to the
star's side: the moon slides away behind the dead star, and his face turns to us three-quarter behind his flame (Gate A). f1777 the flame is in and we see him hope; f1801 the lens sinks and looks up into the
bowed face with the eyes shut; f1824 the gasp, close. The star lies in the plane he stands in, so it never covers him."""
import math

import numpy as np

from core import world as W
from lib import dp, hero_path as hp

MOON = np.array((260.0, 820.0, 330.0))              # core.standin_world.MOON
N = np.array(W.nest()) + (0.0, 0.0, 0.62)


F0, F1 = 1681, 1824


def _dir(az, el):
    a, e = math.radians(az), math.radians(el)
    return np.array([math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)])


def move():
    F = np.arange(F0, F1 + 1)
    c = lambda k, s=9: dp.curve(k, F0, F1, s)[:, 0]
    d = MOON - N
    az, el = math.degrees(math.atan2(d[0], d[1])), math.degrees(math.asin(d[2] / np.linalg.norm(d)))
    # as long as he is a cut-out the lens stays on the line to the moon. Then it comes round to the star's side while it comes near: the moon slides behind the star and his face turns to us
    # 00: the swing begins softly at f1706 and runs out by f1768, so that the moon needs 35 frames to slide out; f1802-1813 a little back and low, or the star's lower point covers his nose
    turn = c([(1706, 0), (1720, 2.0), (1732, 7.5), (1744, 16.0), (1755, 23.5), (1768, 28.0), (1784, 27.0), (1800, 15.5), (1814, 15.0), (1826, 25.0)], 5)
    k = dp.ramp(F, 1716, 1762)
    r = np.exp(c([(1681, math.log(46.0)), (1712, math.log(45.0)), (1748, math.log(9.0)), (1772, math.log(5.4)), (1800, math.log(4.5)), (1824, math.log(4.1))]))
    low = c([(1681, 0.0), (1716, 0.0), (1760, -5.0), (1784, -4.0), (1800, 6.5), (1814, 6.5), (1826, -3.0)], 5)        # + is a lower lens: for the forehead on the star he bows, we look up into his face
    tgt = N + np.stack([c([(1681, 0.0), (1716, 0.0), (1755, -0.66), (1790, -0.70), (1804, -0.92), (1814, -0.90), (1824, -0.68)]), 0 * k,
                        c([(1681, 0.42), (1716, 0.42), (1755, 0.30), (1788, 0.28), (1800, 0.08), (1813, 0.10), (1824, 0.28)])], 1)
    pos = np.array([t - _dir(az + q, el + e) * s for t, q, e, s in zip(tgt, turn, low, r)])
    lens = np.exp(c([(1681, math.log(135)), (1716, math.log(135)), (1756, math.log(72)), (1774, math.log(62)), (1824, math.log(62))]))
    head = np.asarray(hp.track("head", F0, F1, 6, "SH090"))
    return dp.Move(F0, F1, pos, tgt, lens=lens, fstop=[(1681, 8), (1725, 8), (1772, 4), (1824, 4)], focus=head, smooth=5)


def apply(shot, scene, objs):
    dp.apply(shot, scene, move(), clip=(0.1, 3000.0))
