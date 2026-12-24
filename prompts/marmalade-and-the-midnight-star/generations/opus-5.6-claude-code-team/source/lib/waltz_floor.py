"""10. SH120: the couples who fill the floor between the two lanes of stage.COUPLES. Plain numpy, no Blender.

08's lens glides round the tree in its own lane (r = 13) and looks along it and inwards. So what stands in the middle of the picture is the lane itself, 6 to 14 m ahead. These couples dance there and drift
outwards before the lens arrives: the floor opens in front of us. Their way is worked out from move() in shots/SH120/camera.py, so it follows when 08 changes the path.

    stage.COUPLES["n05"]        lane = metres from the tree, deg = angle on f2209
    stage.waltz("n05", 2300)    asks way(deg, r) here
Look at it without Blender: python assets/10/tools/floor120.py"""
import importlib.util
import math
from functools import lru_cache
from pathlib import Path

import numpy as np

from lib import stage

ROOT = Path(__file__).resolve().parents[1]
F0, F1 = stage.WALTZ_FIRST, stage.WALTZ_LAST
F = np.arange(F0 - 12, F1 + 13)
CLEAR = 1.75                       # metres between the lens and the middle of a pair when it goes past
PACE = 1.5                         # metres a bar at most, sideways


@lru_cache(None)
def lens():
    """(angle round the tree in degrees, radius, positions) of the lens for every frame of F."""
    sp = importlib.util.spec_from_file_location("cam120", ROOT / "shots/SH120/camera.py")
    m = importlib.util.module_from_spec(sp)
    sp.loader.exec_module(m)
    P = np.asarray(m.move().pos, float)
    P = P[np.clip(F - F0, 0, len(P) - 1)]
    return np.degrees(np.unwrap(np.arctan2(P[:, 0], -P[:, 1]))), np.hypot(P[:, 0], P[:, 1]), P


@lru_cache(None)
def way(deg, r, hold=None, inside=0.0, dash=None):
    """(x, y) on every frame of F: round the tree with the others, and out of the lens' lane in time: to the houses, or, with inside = metres to the lens (stage.INSIDE), to the tree. dash (stage.DASH): they run
    somewhere else on their own feet: (first frame, last frame, metres from the tree, degrees on the way)."""
    ang, rad, _ = lens()
    b = (F - F0) / 48.0
    if hold:                                                                                # they stand still from hold[0] to hold[1] (stage.HOLD)
        b = (np.cumsum(1 - np.clip((F - hold[0]) / 8.0, 0, 1) + np.clip((F - hold[1]) / 10.0, 0, 1)) - 13.0) / 48.0
    b = b - 0.16 * np.sin(2 * math.pi * (b - 0.02)) / (2 * math.pi)                        # the small surge on beat 1, as in stage.waltz
    lane_in = r < 11.0
    th = deg + (stage.TURN_IN if lane_in else stage.TURN_OUT) * b * 48 / (F1 - F0)
    R = r + 0.15 * np.sin(2 * math.pi * b / 3 + math.radians(deg * 7))
    if dash:
        q = np.clip((F - dash[0]) / (dash[1] - dash[0]), 0, 1)
        q = q * q * (3 - 2 * q)
        R, th = R + (dash[2] - R) * q, th + dash[3] * q
    elif not lane_in:
        ahead = ((ang - th + 180) % 360) - 180                                              # degrees until the lens is beside them
        k = int(np.argmin(np.abs(ahead)))
        if abs(ahead[k]) < 9 and rad[k] < 14.5:                                             # it comes past
            out = min(0.0, rad[k] - inside - r) if inside else max(0.0, rad[k] + CLEAR - r)
            T = max(30.0, abs(out) / PACE * 48 * 1.5)                                            # smooth() is 1.5 times faster in the middle than on average
            end = k + F[0] - 6
            if hold:
                T = min(T, end - hold[1] - 2.0)                                             # the way out has to wait until they are up again
            q = np.clip((F - (end - T)) / T, 0, 1)
            R = R + out * q * q * (3 - 2 * q)
    a = np.radians(th)
    return np.stack([R * np.sin(a), -R * np.cos(a)], 1)

