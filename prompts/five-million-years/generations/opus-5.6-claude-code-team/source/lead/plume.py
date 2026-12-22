"""Muddy fresh water that the valleys send out to sea after the rain shower (7 to 11 s). numpy only.
Source: Land's flow map (how much water runs through each cell) where it meets the waterline; the plume spreads, drifts with the shore current and thins out."""
import numpy as np, scipy.ndimage as ndi

DRIFT = np.array([0.55, -0.83])                    # shore current, x and y (down-swell, away from the wind)


def strength(t):
    s = lambda a, b: float(np.clip((t - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((t - a) / (b - a), 0, 1)))
    return s(7.3, 9.0) * (1 - s(10.4, 13.2))


def field(h2, flow, ext):
    """h2, flow: 1024 x 1024, metres and 0..1 -> 1024 x 1024 plume strength 0..1"""
    c = 2 * ext / 512
    pool = lambda a: a.reshape(512, 2, 512, 2)
    coast = (h2 > -1.0) & (h2 < 14.0)
    src = pool(np.where(coast, np.clip(flow - 0.215, 0, 0.12) ** 2, 0)).sum((1, 3)).astype(np.float32)
    out = np.zeros_like(src)
    for sig, shift, w in ((26, 12, 5.0), (60, 60, 9.0), (125, 170, 15.0), (230, 380, 17.0)):
        g = ndi.gaussian_filter(src, sig / c)
        out += w * (sig / c) * ndi.shift(g, (DRIFT[1] * shift / c, DRIFT[0] * shift / c), order=1)
    out = 1 - np.exp(-out * 9.0)
    return ndi.zoom(out, 2, order=1, grid_mode=True, mode="nearest").astype(np.float32)
