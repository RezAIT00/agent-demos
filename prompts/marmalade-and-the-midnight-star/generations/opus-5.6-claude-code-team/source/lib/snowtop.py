"""06. How high the snow lies on the paving of the square and of Main Street, in metres above Z = 0. Pure numpy, runs with and without Blender.

    from lib import snowtop
    snowtop.at(x, y)        numbers or arrays; 0.0 where the stones look out and everywhere outside the square and the street

People stand on W.ground_z as always (their soles sink in by at most 1.8 cm). This is for small things that lie ON the snow: paper, petals, a dropped glove. Written by `python assets/06/square06.py --save`."""
from functools import lru_cache
from pathlib import Path

import numpy as np

DATA = Path(__file__).resolve().parents[1] / "assets" / "06" / "snowtop.npz"


@lru_cache(None)
def _data():
    d = np.load(DATA)
    return [(float(d[f"{k}_x0"]), float(d[f"{k}_y0"]), float(d[f"{k}_step"]), d[f"{k}_z"].astype("f4")) for k in ("street", "square")]


def at(x, y):
    scalar = np.ndim(x) == 0 and np.ndim(y) == 0
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
    out = np.zeros(x.shape)
    for x0, y0, step, z in _data():
        u, v = (x - x0) / step, (y - y0) / step
        k = (u >= 0) & (v >= 0) & (u < z.shape[1] - 1.001) & (v < z.shape[0] - 1.001)
        j, i = u[k].astype(int), v[k].astype(int)
        a, b = u[k] - j, v[k] - i
        out[k] = np.maximum(out[k], (z[i, j] * (1 - a) + z[i, j + 1] * a) * (1 - b) + (z[i + 1, j] * (1 - a) + z[i + 1, j + 1] * a) * b)
    return float(out) if scalar else out
