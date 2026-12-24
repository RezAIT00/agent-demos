"""How loud each passage is meant to be: the long line of the film. Used by the scratch and by the final music.

PLAN: (first bar, last bar, LUFS as the mean over the passage). There is ONE top, f1825. f97 stays 5 to 6 dB under it, the slide 5, the waltz climbs from two players to a full
orchestra, the sleigh ride is the second, smaller crest. The dark act is truly quiet. master.py brings the whole to -14 LUFS."""
import numpy as np

import measure
from tempo import t

PLAN = [(1, 2, -21), (3, 4, -14.6), (5, 8, -16), (9, 10, -22.5), (11, 13, -21), (14, 17, -17.5), (18, 21, -18), (22, 24, -16), (25, 25, -17), (28, 29, -27.5), (30, 30, -25.5), (31, 33, -20), (34, 35, -18),
        (36, 37, -28), (38, 38, -27), (39, 40, -7.5), (41, 42, -8.3), (43, 45, -14.5), (46, 46, -21), (47, 48, -20), (49, 50, -16.2), (51, 52, -12.4), (53, 54, -13), (55, 56, -13.2), (57, 62, -20.5), (63, 66, -24.5), (67, 67, -23.5), (68, 70, -19)]


def passage(time):
    for k, (a, b, _) in enumerate(PLAN):
        if time < t(b + 1) - .02:
            return k
    return len(PLAN) - 1


def measured(x, use=None):
    """Mean loudness of x in every passage."""
    tt, p = measure.blocks(x, .4, .05)
    out = []
    for i, (a, b, _) in enumerate(PLAN):
        if use is not None and i not in use:
            out.append(0.); continue
        k = (tt >= t(a) + .1) & (tt <= t(b + 1) - .1)
        out.append(float(measure.db(p[k].mean())))
    return np.array(out)


def correct(gains, x, amount=.9, limit=24):
    """Next set of gains (dB per passage)."""
    want = np.array([p[2] for p in PLAN], float)
    err = want - measured(x)
    return np.clip(np.asarray(gains) + amount * err, -limit, limit), err
