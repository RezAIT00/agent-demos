"""One module per shot.  Each has paint() -> dict of plates, and a Shot class
whose frame(t) composes a picture from them (t = seconds from the film start)."""
import importlib
import os

import numpy as np

from ..config import PLATES, SHOTS

MODULES = {name: "mw.shots." + name for name, _, _ in SHOTS}


def plate_path(name):
    return os.path.join(PLATES, name + ".npz")


def paint_plates(name):
    mod = importlib.import_module(MODULES[name])
    data = mod.paint()
    os.makedirs(PLATES, exist_ok=True)
    out = {}
    for k, v in data.items():
        v = np.asarray(v)
        if v.dtype in (np.float32, np.float64) and v.ndim == 3:
            v = v.astype(np.float16)
        out[k] = v
    np.savez(plate_path(name), **out)


_cache = {}


def load(name):
    """The shot object with its plates in memory (one shot kept at a time)."""
    if name not in _cache:
        _cache.clear()
        if not os.path.exists(plate_path(name)):
            paint_plates(name)
        z = np.load(plate_path(name))
        plates = {}
        for k in z.files:
            v = z[k]
            plates[k] = v.astype(np.float32) if v.dtype == np.float16 else v
        mod = importlib.import_module(MODULES[name])
        _cache[name] = mod.Shot(plates)
    return _cache[name]
