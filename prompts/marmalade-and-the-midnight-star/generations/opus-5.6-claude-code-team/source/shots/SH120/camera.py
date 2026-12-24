"""08. SH120, The Great Waltz. 35 mm at 1.1 m, against the dance. It begins, below the brim of his hat, on Marmalade's bow to Pip (f2209-2240), glides past them into the lane between the two rings
(r = 13; 10 keeps it free: stay between 12.4 and 13.6 on f2264-2440), goes round the west side with couples passing on both sides and the band in the distance, and finds the two of them again in the north, at rest from f2468."""
import math

import numpy as np

from lib import dp, stage

F0, F1 = 2209, 2496


def move():
    F = np.arange(F0, F1 + 1)
    # angle round the tree (0 = south, minus = west), radius, height
    ang = dp.curve([(2209, 24.0), (2222, 22.0), (2240, 14.5), (2256, 1.0), (2300, -39), (2350, -83), (2400, -126), (2436, -151), (2460, -159.5), (2496, -162.5)], F0, F1, 9, "spline")[:, 0]
    rad = dp.curve([(2209, 17.3), (2236, 17.1), (2264, 13.6), (2300, 13.0), (2350, 13.25), (2400, 12.9), (2445, 13.2), (2496, 13.0)], F0, F1, 9)[:, 0]
    z = dp.curve([(2209, 0.66), (2240, 0.70), (2268, 1.02), (2300, 1.12), (2360, 1.10), (2420, 0.94), (2450, 0.80), (2496, 0.78)], F0, F1, 9)[:, 0]
    a = np.radians(ang)
    pos = np.stack([rad * np.sin(a), -rad * np.cos(a), z], 1)
    # looks along the lane, a little inwards (tree and star at the right edge), then at the two
    look = np.radians(ang - dp.curve([(2209, 30), (2300, 33), (2400, 33), (2496, 33)], F0, F1, 9)[:, 0])
    low = 0.35 * dp.ramp(F, 2298, 2314) * (1.0 - dp.ramp(F, 2362, 2380))                 # the penguin (f2314-2332) and the old couple (f2350-2362) are small: their faces, not the sky (10)
    lane = np.stack([11.6 * np.sin(look), -11.6 * np.cos(look), 1.55 - low], 1)
    bow = np.array((2.12, -12.75, 0.78))
    hero = np.array([stage.waltz("hero", f).pos for f in F]) + (0, 0, 0.82)
    k0, k1 = dp.ramp(F, 2224, 2262)[:, None], dp.ramp(F, 2412, 2462)[:, None]
    aim = bow * (1 - k0) + (lane * (1 - k1) + hero * k1) * k0
    d = np.linalg.norm(aim - pos, axis=1)
    return dp.Move(F0, F1, pos, aim, lens=[(2209, 35)], fstop=[(2209, 4), (2270, 5.6), (2430, 4), (2496, 2.8)], focus=np.minimum(d, 7.0), smooth=6)


def apply(shot, scene, objs):
    from core import render                                        # here, so that move() works without Blender
    dp.apply(shot, scene, move())
    render.key_shutter(scene, [(2209, 0.2), (2446, 0.2), (2468, 0.5)])          # the swing pulls the village 28 pixels per frame: at 0.5 half the detail is smeared (00)
