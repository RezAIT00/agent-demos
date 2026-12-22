"""One description of the sky for everyone in lead/: how bright the sky texture is at each t, its settings, its horizon colours."""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "shared"))
import numpy as np
import timeline as T

ALT, AIR, AER, OZO = 150.0, 1.0, 0.35, 2.3
# log of the multiplier on Blender's physical sky (iris of the camera included)
_ls = T.Track([(0, math.log(2.4)), (1.5, math.log(1.6)), (2.5, math.log(0.85)), (4.0, math.log(0.22)), (5.0, math.log(0.085)),
               (6.5, math.log(0.056)), (9, math.log(0.044)), (11.5, math.log(0.036)), (17, math.log(0.034)), (20, math.log(0.038)), (21, math.log(0.040)), (22, math.log(0.046)),
               (22.7, math.log(0.066)), (23.2, math.log(0.115)), (23.6, math.log(0.30)), (24, math.log(0.74))], 0.35)


def scale(t):
    return math.exp(_ls(t))


def setup(node, t):
    S = T.sun(t)
    node.sun_elevation = math.radians(S["elevation"])
    node.sun_rotation = math.radians(90 - S["azimuth"])


LUT = os.path.join(HERE, "cache", "horizon_el.npz")
_lut = None


def _at(t):
    global _lut
    if _lut is None:
        z = np.load(LUT); _lut = (z["el"], np.log(z["h"] + 1e-7), np.log(z["irr"] + 1e-7))
    E, h, ir = _lut
    S = T.sun(t); e = S["elevation"]
    i = int(np.clip(np.searchsorted(E, e) - 1, 0, len(E) - 2))
    f = float(np.clip((e - E[i]) / (E[i + 1] - E[i]), 0, 1))
    return S["azimuth"], np.exp(h[i] * (1 - f) + h[i + 1] * f), np.exp(ir[i] * (1 - f) + ir[i + 1] * f)


def horizon(t):
    """(360, 3): radiance of the sky just above the horizon for maths azimuth 0..359, as rendered"""
    az, h, _ = _at(t)
    k = int(az); f = az - k
    return (np.roll(h, k, 0) * (1 - f) + np.roll(h, k + 1, 0) * f) * scale(t)


def irradiance(t):
    return _at(t)[2] * scale(t)
