"""08. SH110, The Slide. 24 mm. We ride AHEAD of him round the tree from the first frame (Gate A): he comes at us head first, whooping, the garland pouring down behind him. Then wider, and we let go of the tree
before he does: backwards in front of him through the whole flight, to rest 4.4 m behind the snowdrift. Then slowly in, for the ear, the thumb and the pile."""
import numpy as np

from core import world as W
from lib import dp, hero_path as hp, stage

F0, F1 = 2017, 2208
Q = lambda k, s=8: dp.curve(k, F0, F1, s)[:, 0]


def move():
    F = np.arange(F0, F1 + 1)
    p = hp.track("pos", F0, F1, sigma=3)
    a = np.unwrap(np.arctan2(p[:, 0], -p[:, 1]))
    i = 2112 - F0                                                                      # after that the ride goes on evenly by itself: he turns off into the flight, we glide out of the circle
    step = a[i] - a[i - 1]
    a[i:] = a[i] + step * (F[i:] - 2112)
    r = np.hypot(p[:, 0], p[:, 1])
    r[i:], z = r[i], p[:, 2].copy()
    z[2125 - F0:] = z[2125 - F0]
    ahead = Q([(2017, -0.52), (2050, -0.56), (2085, -0.60), (2110, -0.62), (2208, -0.62)], 9)  # radians round the tree; he goes towards smaller angles, so - is ahead of him
    out = Q([(2017, 1.25), (2056, 1.7), (2078, 2.6), (2100, 4.2), (2208, 4.8)])
    ride = np.stack([(r + out) * np.sin(a + ahead), -(r + out) * np.cos(a + ahead), z + Q([(2017, 0.55), (2050, 0.75), (2066, 1.35), (2100, 1.0), (2208, 0.9)])], 1)
    x, y = stage.at_drift(4.5, -0.55)
    x1, y1 = stage.at_drift(3.55, -0.50)                                               # a soft push from the landing on, a fifth closer at f2183: ear and thumb are the gag (00, 20:47)
    x2, y2 = stage.at_drift(3.15, -0.35)
    # backwards in front of him, 6 m ahead, over Bramble's head (he stands under the flight at y -15.5), and down to our place behind the drift
    stand = dp.curve([(2104, (10.6, 4.0, 3.0)), (2116, (9.8, -3.0, 2.8)), (2129, (8.7, -9.9, 2.75)), (2140, (8.1, -15.0, 3.05)), (2149, (x + 0.1, -19.3, 2.35)), (2158, (x, y + 0.7, 1.25)), (2164, (x, y + 0.1, 1.02)), (2184, (x1, y1, 0.98)), (2208, (x2, y2, 1.00))], F0, F1, 4.5, "mono")
    k = dp.ramp(F, 2098, 2128)[:, None]
    pos = ride * (1 - k) + stand * k
    h = hp.track("pos", F0, F1, sigma=4) + (0, 0, 0.42)
    drift = np.array(W.snowdrift())
    land = dp.curve([(2150, tuple(drift + (0, 0, 1.0))), (2166, tuple(drift + (0, 0, 1.00))), (2184, tuple(drift + (0, 0, 1.16))), (2208, tuple(drift + (0, 0, 1.22)))], F0, F1, 6)
    k = dp.ramp(F, 2148, 2166)[:, None]
    aim = h * (1 - k) + land * k
    return dp.Move(F0, F1, pos, aim, lens=[(2017, 24), (2150, 24), (2208, 26)], fstop=[(2017, 5.6), (2208, 4.0)], roll=[(2017, 5), (2080, 6), (2110, 3), (2135, 0), (2208, 0)], smooth=5)


def apply(shot, scene, objs):
    from lib import dp_shutter
    dp.apply(shot, scene, move())
    dp_shutter.key(scene, move())                                  # as long as the background smears 12 pixels: he and the houses stay readable in the pan
