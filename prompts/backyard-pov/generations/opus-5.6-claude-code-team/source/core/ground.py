"""Ground height, the single source of truth. z(x, y) in metres. LAWN owns it. Pure python + optional numpy arrays.
v1, FROZEN: gentle bumps, a low root mound under each tree, and a 1 cm dip along the worn walking line.
z is the SOIL surface. Grass stands 4-8 cm above it. A shoe sole presses the turf to z + SOLE. Hard things (posts, legs, stones) go into the soil, so start them a little below z."""
import math
SOLE = 0.012
_PATH = [(-0.1, 3.3), (-0.35, 3.9), (-0.95, 5.6), (-1.35, 7.45)]                # worn line patio -> low branch
_TREES = [(-4.2, 10.5, 0.055, 0.85), (2.6, 14.7, 0.035, 0.55)]                  # x, y, height, radius of the root mound
def z(x, y):
    try:
        import numpy as np
        if isinstance(x, np.ndarray) or isinstance(y, np.ndarray): s, w, e, mn = np.sin, lambda a: np.clip(a, 0, 1), np.exp, np.minimum
        else: raise ImportError
    except ImportError:
        s, w, e, mn = math.sin, lambda a: max(0.0, min(1.0, a)), math.exp, min
    b = 0.030 * s(0.55 * x + 0.8) * s(0.42 * y + 0.3) + 0.014 * s(1.7 * x - 0.9 * y) + 0.007 * s(3.3 * x + 2.1 * y + 1.0)
    h = -0.19 + b * w((y - 3.6) / 1.2)
    for tx, ty, a, r in _TREES: h = h + a * e(-((x - tx) ** 2 + (y - ty) ** 2) / (r * r))
    d2 = 1e9
    for (ax, ay), (bx, by) in zip(_PATH, _PATH[1:]):
        dx, dy = bx - ax, by - ay; k = w(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))
        d2 = mn(d2, (x - ax - k * dx) ** 2 + (y - ay - k * dy) ** 2)
    return h - 0.010 * e(-d2 / 0.09) * w((y - 3.3) / 0.5)
