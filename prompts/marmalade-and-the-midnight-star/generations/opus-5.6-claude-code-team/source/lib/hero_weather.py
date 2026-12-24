"""03, 09. Wind in Marmalade's long fur. Its own file, because every shot of the film depends on hero_kit.py. Used by SH080, SH100 and SH110: hero_weather.fur_weather(a) after a.finish().
And ears that stop at the wool of the hat, SH080 and SH130: hero_weather.soft_ears(a) BEFORE a.finish()."""
import numpy as np

from core import anim
from lib import motion as mo


def fur_weather(a, own=1.0, top=8.0):
    """Marmalade's long fur in the air (03): call it after a.finish(). The wind is what a.wind() has set, minus his own speed, smoothed over 3 frames so that no hair jumps
    when he starts or lands. At rest not one hair moves."""
    if "fur_wind" not in a.rig:                                                 # a stand-in, or a build before 22 Dec 21:16
        return
    w = air(a.obj_loc, a.obj_rot, a.wind_v, own, top)[mo.PRE - 1:]
    for i in range(3):
        anim.bake(a.rig, '["fur_wind"]', i, a.first - 1, w[:, i])


def air(loc, rot, wind, own=1.0, top=8.0):
    """Metres a second in the frame of the rig: loc (n, 3), rot (n, 3) in degrees X Y Z, wind (n, 3) in the axes of loc."""
    w = np.asarray(wind, float) - own * mo.gauss(np.gradient(np.asarray(loc, float), axis=0) * 24, 1.5)
    w = w * np.minimum(1, top / np.maximum(np.linalg.norm(w, axis=1, keepdims=True), 1e-6))
    (cx, cy, cz), (sx, sy, sz) = np.cos(np.radians(rot)).T, np.sin(np.radians(rot)).T
    R = np.stack([cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx, sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx, -sy, cy * sx, cy * cx], 1).reshape(-1, 3, 3)
    return np.einsum("nji,nj->ni", R, w)


def soft_ears(a, start=4.0, most=10.0):
    """His ears end softly at the wool of the hat (03): both bones of an ear turn at most `most` degrees inwards. Call it BEFORE a.finish(). All other directions swing as before."""
    springs, ears = a._springs, [(f"ear_{i:02d}.{s}", k) for s, k in (("L", 1), ("R", -1)) for i in (1, 2)]

    def held():
        springs()
        for b, k in ears:
            z = k * a.rot[b][:, 2]
            a.rot[b][:, 2] = k * np.where(z > start, start + (most - start) * np.tanh((z - start) / (most - start)), z)
        a._fk([b for b, _ in ears])
    a._springs = held
