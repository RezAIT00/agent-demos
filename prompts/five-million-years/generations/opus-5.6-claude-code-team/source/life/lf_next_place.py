"""where and how the next eruption stands (shared by its simulation and lf_next.py)"""
import math
import numpy as np
SC, TURN = 4.4, math.radians(-38)      # size of the column against frame 0; turned a little so that it is not the same picture again
def turn(v):
    """film directions -> directions as the turned volume sees them"""
    c, s = math.cos(-TURN), math.sin(-TURN); v = np.asarray(v, float); return np.stack([v[..., 0] * c - v[..., 1] * s, v[..., 0] * s + v[..., 1] * c, v[..., 2]], -1)
