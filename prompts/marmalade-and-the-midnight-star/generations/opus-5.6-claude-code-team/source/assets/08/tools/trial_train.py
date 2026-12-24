"""08. SH010 f192-210: two more suns for the train (level 1.0 in white) next to train_moon and train_brass of the shot: from our side low, and flat from behind along the lake."""
import math

import numpy as np

UP = np.array((0, 0, 1.0))


def lamps(r, P, F):
    b = r.back[192 - r.shot.first]
    b = b * (1, 1, 0) / np.linalg.norm(b[:2])
    s = np.array((-b[1], b[0], 0.0))
    for n, d, angle in (("t_train_left", b * 0.6 + UP * 0.35 - s * 0.9, 12.0), ("t_train_flat", -b * 0.9 + UP * 0.30 + s * 0.45, 4.0)):
        r.lamp(n, "SUN", "#FFFFFF", math.pi, at=d * 10.0, to=(0, 0, 0), angle=angle, only="PRP_train")
