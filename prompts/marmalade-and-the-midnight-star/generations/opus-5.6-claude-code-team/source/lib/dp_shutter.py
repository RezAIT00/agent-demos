"""08. Exposure time out of the camera move: a pan of 50 pixels per frame at half a frame of exposure wipes out faces, houses and bulbs. Here it is as long as the far background smears `smear` pixels at 1920, never under `low` (below that a pan stutters).
    from lib import dp_shutter
    dp_shutter.key(scene, move())                      in apply() of a camera.py, after dp.apply
    dp_shutter.key(scene, move(), [(1441, 1453)])      named frames get at most 0.25: faces that must be read"""
import numpy as np


def times(m, holds=(), smear=12.0, low=0.22, high=0.5, hold=0.25, ramp=4):
    f = m.fwd
    a = np.arccos(np.clip((f[1:] * f[:-1]).sum(1), -1, 1))
    px = np.tan(np.append(a[:1], a)) * m.lens / 36.0 * 1920
    s = np.clip(smear / np.maximum(px, 1e-3), low, high)
    F = np.arange(m.first, m.last + 1)
    for x, y in holds:
        w = np.clip(np.minimum(F - x + ramp, y - F + ramp) / ramp, 0, 1)
        s = np.minimum(s, high + (hold - high) * w * w * (3 - 2 * w))
    g = np.exp(-0.5 * (np.arange(-12, 13) / 3.0) ** 2)
    return F, np.convolve(np.pad(s, 12, mode="edge"), g / g.sum(), "valid")


def key(scene, m, holds=(), **kw):
    from core import render
    F, s = times(m, holds, **kw)
    render.key_shutter(scene, [(int(f), round(float(v), 4)) for f, v in zip(F, s)])
