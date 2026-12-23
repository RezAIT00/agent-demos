"""Distance shapes for the openings (numpy only, system Python and Blender)."""
import numpy as np
from a2np import fbm
def box(x, z, x0, x1, z0, z1): a, b = np.maximum(x0 - x, x - x1), np.maximum(z0 - z, z - z1); return np.where((a < 0) & (b < 0), np.maximum(a, b), np.hypot(np.maximum(a, 0), np.maximum(b, 0)))
def ramp(x, z, xa, za, xb, zb, h):
    """sloping passage of height h standing on the line a-b"""
    t = (zb - za) / (xb - xa); c = 1 / np.hypot(1, t); f = za + t * (x - xa); return np.maximum.reduce([min(xa, xb) - x, x - max(xa, xb), (f - z) * c, (z - f - h) * c])
def vault(x, z, x0, x1, z0, zs, rise): c, w = (x0 + x1) / 2, (x1 - x0) / 2; return np.where(z < zs, box(x, z, x0, x1, z0, zs + 5), (np.hypot((x - c) / w, (z - zs) / rise) - 1) * min(w, rise))
def blob(x, z, cx, cz, w, h, seed, rough=.3, fine=.12): return (np.hypot((x - cx) / w, (z - cz) / h) - 1 + rough * fbm(x / (w * .55) + seed, z / (h * .7), 4, seed) * 1.6 + fine * fbm(x / 3. + seed, z / 2., 4, seed + 7)) * min(w, h) * .8
def crack(x, z, P, w):
    """thin crooked vein through points P, w = half width at the start, dying out at the end"""
    o = np.full(np.shape(x), 1e9); P = np.asarray(P, float); n = len(P) - 1
    for i in range(n): a, b = P[i], P[i + 1]; d = b - a; t = np.clip(((x - a[0]) * d[0] + (z - a[1]) * d[1]) / (d @ d), 0, 1); o = np.minimum(o, np.hypot(x - a[0] - t * d[0], z - a[1] - t * d[1]) - w * (1 - (i + t) / n * .85))
    return o
def rough(d, x, z, amp=.35, s=1.3, seed=3): return d + amp * fbm(x / s + seed, z / s, 4, seed)
def hall(x, z, w, h, floor, seed, flat=.55, bays=2.6):
    """wide natural cavern: uneven floor, ceiling of bays and hanging noses, ragged ends. never an oval"""
    x, z = np.asarray(x, float), np.asarray(z, float); u = np.clip(np.abs(x + 9 * fbm(z / 11., z * 0 + seed, 3, seed + 2)) / w, 0, 1.4); o = x * 0. + seed
    top = floor + h * np.clip(1 - u ** 3.4, 0, 1) ** flat * (.80 + .85 * fbm(x / (w / bays) + seed, o, 3, seed) + .22 * fbm(x / 6. + seed, o, 3, seed + 5)); fl = floor + 1.3 * fbm(x / 14. + seed, o, 3, seed + 9) + 3.2 * np.clip(u - .72, 0, 1) * h / 24.
    return np.maximum.reduce([fl - z, z - top, (u - 1) * w]) * .8 + .5 * fbm(x / 3.1 + seed, z / 2.3, 4, seed + 11)
