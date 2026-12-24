"""10. A snowball, 9 cm, squeezed by hand. Origin in its middle."""
import numpy as np

import kit10 as k10


def build(quality):
    p = k10.Prop("PRP_snowball")
    k = p.kit()

    def lumpy(v):
        return v * (1 + 0.06 * np.sin(5 * v[:, :1] + 1) * np.cos(4 * v[:, 1:2]) + 0.05 * np.sin(6 * v[:, 2:3] + 2 * v[:, :1]))
    k.ellipsoid("ball", (0, 0, 0), (0.045, 0.043, 0.044), k.mat("snow", k10.SNOW, rough=0.9), seg=k10.seg(quality, 14), rings=k10.seg(quality, 10), shape=lumpy)
    p.mesh(k, "body")
    return p.col
