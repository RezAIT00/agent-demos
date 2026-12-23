"""Land layer of film frames with the camera under Australia's water (1311-1315), before grading. Used by flight/regrade_wet.py and world/grade.py.
The water of shared/water.py glows with exp(-depth / 12 m) and the render goes on adding that glow beyond the cut face, over the whole way to balloons and mountain: above the
surface it GROWS with height (values up to 287, everything else stays below 6). The colour of those things themselves is not in the layer. tame() holds the glow down, so they read
as pale shapes behind water instead of white lamps; darker pixels stay untouched. line() takes out the airliner's contrail, which the same fault turns into a dark stroke."""
import numpy as np
FRAMES = {*range(1311, 1316)}
LINE = {1314: ((1253.5, 185.4), (1706.2, -2.5)), 1315: ((1307.8, 195.5), (1769.2, 2.7))}      # contrail in pixels of the 1920 frame (measured in the coverage)


def line(c, p, q, half=6., off=13.):
    """Fills a thin straight stroke with what lies beside it. Bright things in front of it (balloons) stay."""
    h, w = c.shape[:2]; s = w / 1920.; p, q = (np.array(v, float) * s for v in (p, q)); u = (q - p) / np.linalg.norm(q - p); n = np.array([-u[1], u[0]]); Y, X = np.mgrid[0:h, 0:w]
    a = (X - p[0]) * u[0] + (Y - p[1]) * u[1]; d = (X - p[0]) * n[0] + (Y - p[1]) * n[1]; k = (abs(d) < half * s) & (a > -14 * s) & (a < np.linalg.norm(q - p) + 60 * s) & (c[..., 1] < .5); y, x = np.where(k); o = d[y, x]; V, W = np.zeros((len(y), 4)), np.zeros((len(y), 1))
    for e in (-1, 1):
        t = e * off * s - o; i = np.clip(np.round(y + n[1] * t).astype(int), 0, h - 1); j = np.clip(np.round(x + n[0] * t).astype(int), 0, w - 1); g = (c[i, j, 1:2] < .5) * (abs(off * s + e * o)[:, None] + 1e-3); V += c[i, j] * g; W += g
    r = c.copy(); ok = W[:, 0] > 0; r[y[ok], x[ok]] = (V / np.maximum(W, 1e-9))[ok]; return r


def tame(c, f=None, knee=.40, rise=.040, pale=.42):
    """c = rgba as rendered (colour multiplied by coverage)."""
    c = np.asarray(c, np.float32); c = line(c, *LINE[f]) if f in LINE else c; a = np.clip(c[..., 3:4], 1e-3, 1.); x = np.maximum(c[..., :3] / a, 0); g = x[..., 1:2]; st = np.log2(1 + np.maximum(g - knee, 0) / knee)      # stops above the knee
    b = x[..., 2:3] / np.maximum(x[..., 1:2], 1e-6); w = np.clip((.30 - x[..., 0:1] / np.maximum(x[..., 1:2], 1e-6)) / .10, 0, 1); b = b + w * (np.where(b > 1.2, 1.2 + .12 * (1 - np.exp(-(b - 1.2) / .12)), b) - b)      # the blue runs away faster than the green: held near the water's own colour (only where red is missing, so nothing lit is touched)
    G = np.where(g > knee, knee + rise * st, g); y = x * (G / np.maximum(g, 1e-6)); m = np.clip(st / 1.5, 0, 1); m = m * m * (3 - 2 * m); y[..., 2:3] = b * y[..., 1:2]
    y[..., 0:1] = np.maximum(y[..., 0:1], pale * G * np.clip(st / 7., 0, 1) * m)               # higher up = paler, so the snow stays the lightest part of the mountain
    return np.concatenate([y * a, c[..., 3:4]], -1).astype(np.float32)
