"""08. Places to try for Marmalade's light. Every lamp white, level 1.0 on white; mix.py finds colours and levels."""
import math

import numpy as np


def lamps(r, P, F):
    b = r.back * (1, 1, 0)
    b /= np.linalg.norm(b, axis=1)[:, None]
    s = np.stack([-b[:, 1], b[:, 0], 0 * b[:, 0]], 1)                       # right of the picture
    up = np.array((0, 0, 1.0))

    def add(name, front, side, high, size, who="CHR_marmalade", to=(0, 0, 0)):
        off = b * front + s * side + up * high
        d = math.sqrt(front ** 2 + side ** 2 + high ** 2)
        r.lamp("t_" + name, "AREA", "#FFFFFF", math.pi ** 2 * d * d, at=P + off, to=P + np.array(to), size=size, only=who, glossy=False)
    add("key_r42", 1.9, 1.7, 1.2, 2.0)
    add("key_l42", 1.9, -1.7, 1.2, 2.0)
    add("key_r65", 1.1, 2.3, 1.0, 1.8)
    add("key_l65", 1.1, -2.3, 1.0, 1.8)
    add("front", 2.6, 0.0, 0.5, 2.6)
    add("sky", 0.6, 0.0, 2.6, 3.0)
    add("snow", 1.4, 0.0, -0.95, 2.0)
    add("rim_l", -1.5, -1.5, 0.9, 0.45)
    add("rim_r", -1.5, 1.5, 0.9, 0.45)
    add("rim_top", -1.4, 0.0, 1.9, 0.7)
    people = [i for i in r.objs if i.startswith(("CRD_", "CHR_")) and i != "CHR_marmalade"]
    if people:
        o = r.lamp("t_people", "AREA", "#FFFFFF", math.pi ** 2 * 9.0 ** 2, at=P + b * 3.5 + s * 2.0 + up * 3.5, to=P - b * 5.5, size=3.0, only=people, glossy=False)
