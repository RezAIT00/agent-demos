"""Painted maps: the white of the eye with its blood vessels"""
import numpy as np
from ey_util import *


def sclera(N=2048, seed=5):
    """rgb map over (x, y) in -125..125"""
    r = np.random.default_rng(seed); ax = (np.arange(N) + .5) / N * 250 - 125; X, Y = np.meshgrid(ax, ax); R = np.hypot(X, Y); V = np.zeros((N, N), np.float32); s = N / 250.
    def stroke(p, w, a):
        for (x, y), ww in zip(p, w):
            cx, cy = (x + 125) * s, (y + 125) * s; k = int(2.5 * ww * s) + 2; i0, i1, j0, j1 = int(cy) - k, int(cy) + k + 1, int(cx) - k, int(cx) + k + 1
            if i0 < 0 or j0 < 0 or i1 > N or j1 > N: continue
            yy, xx = np.mgrid[i0:i1, j0:j1]; d = np.hypot(xx + .5 - cx, yy + .5 - cy) / (ww * s); V[i0:i1, j0:j1] = np.maximum(V[i0:i1, j0:j1], a * np.exp(-d ** 2 * 1.2))
    def grow(p, ang, w, L, a, depth):
        pts, ws = [], []; n = int(L / .22); wob = r.normal(0, 1)
        for i in range(n):
            wob = wob * .93 + r.normal(0, .16); tgt = np.arctan2(-p[1], -p[0]); ang += np.clip(wob * .10, -.25, .25) + .02 * np.sin(tgt - ang); p = p + .22 * np.array([np.cos(ang), np.sin(ang)]); rr = np.hypot(*p)
            if rr < 60 + r.uniform(0, 1): break
            pts.append(p.copy()); ws.append(w * (1 - .55 * i / n))
            if depth < 4 and r.random() < .013: grow(p.copy(), ang + r.choice([-1, 1]) * r.uniform(.3, .9), w * r.uniform(.45, .75), L * r.uniform(.25, .6), a * r.uniform(.6, .95), depth + 1)
        stroke(pts, ws, a)
    for k in range(40):
        side = r.choice([0, np.pi], p=[.5, .5]) if r.random() < .75 else r.uniform(0, 2 * np.pi); t = side + r.normal(0, .55); ra = r.uniform(92, 122); grow(np.array([ra * np.cos(t), ra * np.sin(t)]), t + np.pi + r.normal(0, .35), r.uniform(.10, .34), r.uniform(30, 70), r.uniform(.25, .75), 0)
    for k in range(260):                                            # fine loops at the edge of the iris
        t = r.uniform(0, 2 * np.pi); ra = r.uniform(62, 70); grow(np.array([ra * np.cos(t), ra * np.sin(t)]), t + r.choice([-1, 1]) * r.uniform(.6, 2.2), r.uniform(.07, .13), r.uniform(4, 14), r.uniform(.25, .6), 3)
    cloud = noise2((N, N), (10, 10), 3, 4) * .5 + .5; far = sstep(66, 118, R)[..., None]; base = np.array([.84, .80, .75]) * (1 - far) + np.array([.68, .42, .36]) * far; base = base * (.86 + .22 * cloud[..., None]); base = base * (1 - .22 * (1 - sstep(60, 68, R))[..., None] * np.array([1., .75, .60]))
    red = np.array([.42, .035, .025]); V = .55 * V + .45 * blur(V, 1.6); a = np.clip(V, 0, 1)[..., None] * .62; halo = blur(V, 7)[..., None] * .55; c = base * (1 - halo) + base * np.array([1.05, .55, .5]) * halo; c = c * (1 - a) + red * a; return np.clip(c, 0, 1).astype(np.float32)


if __name__ == "__main__":
    from PIL import Image; import time; t = time.time(); c = sclera(); Image.fromarray((c[::-1] ** (1 / 2.2) * 255).astype(np.uint8)).save("tests/sclera_prev.png"); print("%.0fs" % (time.time() - t))
