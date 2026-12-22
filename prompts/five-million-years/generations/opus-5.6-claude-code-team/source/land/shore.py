"""The beach of the sinking island, 14.4 to 20.6 s (Lead, 21 Dec).  The key maps, 0.1 s apart, each carry a beach at their own sea level; between two
keys the island sinks faster than they can blend, so the white line drowned and came back ten times a second.  Here the beach is laid along the
waterline of the very moment: same places, same width at all times."""
import os, sys
import numpy as np
_p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lead", "pylib")
if _p not in sys.path: sys.path.insert(0, _p)
T0, T1, T2, T3 = 14.4, 15.0, 20.2, 20.6
_b = {}
_s = {}


def _coast(api):
    """0 rocky headland .. 1 sandy shore: fixed directions as seen from the middle of the island, so nothing changes while the waterline moves inland.
    (How sandy the maps make the shore swings between none and all twice a second.)"""
    if "coast" not in _b:
        x, y = api.axes(2048); a = np.arctan2(y[:, None], x[None]); r = np.random.default_rng(11); n = np.zeros(a.shape, np.float32)
        for k in range(3, 17): n += (np.cos(k * a + r.uniform(0, 2 * np.pi)) / k ** .5).astype(np.float32)
        q = np.quantile(n, .2); _b["coast"] = np.clip((n - q) / (.35 * n.std()) + .5, 0, 1)
    return _b["coast"]


def shore(api, t):
    """(b, sand): b 0..1 = beach strip on land beside the water, sand = how sandy it is there, both 2048 x 2048"""
    import scipy.ndimage as ndi
    key = round(float(t), 5); v = _s.get(key)
    if v is None:
        h = api.raw("height", t); G = ndi.gaussian_filter(np.clip(h / 1.5 + .5, 0, 1), 1.7)
        b = np.clip((.985 - G) / .16, 0, 1); b = b * b * (3 - 2 * b) * (h > 0)
        B = _coast(api).copy()
        x, y = api.axes(2048); B *= np.clip((1850 - np.hypot(x[None], y[:, None])) / 60, 0, 1)            # the islets of the ring keep their own
        w = np.clip(min((t - T0) / (T1 - T0), (T3 - t) / (T3 - T2)), 0, 1); w = np.float32(w * w * (3 - 2 * w))
        for old in list(_s)[:-3]: _s.pop(old, None)
        v = _s[key] = b.astype(np.float32), B.astype(np.float32), w
    return v


def lay(api, name, t, g):
    """g = the plain map of layer `name` at t; returns it with the beach laid in"""
    b, B, w = shore(api, t)
    if name == "sand":
        q = 2048 // g.shape[0]; h = api.raw("height", t)
        if q > 1: b, B, h = (a[q // 2::q, q // 2::q] for a in (b, B, h))
        x, y = api.axes(g.shape[0]); k = np.clip((1850 - np.hypot(x[None], y[:, None])) / 60, 0, 1) * np.clip(h / .3, 0, 1)
        strip = np.clip((b - 1.25 + w) / .35, 0, 1) * B                                                    # it widens from the waterline while w rises
        return (g + k * (np.maximum(g * (1 - w), strip) - g)).astype(np.float32)
    k = np.clip((b - .12) / .3, 0, 1); c = k * k * (3 - 2 * k) * np.clip(B * 1.6, 0, 1) * w; top = .5 + 3.2 * (1 - b)     # low and flat, whatever the slope behind it does
    if name == "height2":
        import scipy.ndimage as ndi
        i = (np.arange(g.shape[0]) + .5) * 2.0 - 2176.0; i = (i + 4096.0) / 4.0 - .5; a = int(i[0]); i = i - a
        j = i.astype(int); f = (i - j).astype(np.float32); m = slice(a, a + g.shape[0] // 2 + 2)
        def fine(q): q = q[m, m]; q = q[j] * (1 - f[:, None]) + q[j + 1] * f[:, None]; return q[:, j] * (1 - f) + q[:, j + 1] * f
        c, top = fine(c), fine(top)
    return np.where(g > top, g + c * (top - g), g).astype(np.float32)
