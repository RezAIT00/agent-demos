"""06: pictures of lib/drift.py without Blender, in a second: python assets/06/drift06.py -> build/tmp06_drift.png (before | after, from the south at 4.4 m as in SH110, and from above)"""
import os
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import sys                                                                          # noqa: E402
from pathlib import Path                                                            # noqa: E402

import cv2                                                                          # noqa: E402
import numpy as np                                                                  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from lib import drift                                                               # noqa: E402


def shade(h, st, sun=(-0.62, -0.25, 0.42)):
    gy, gx = np.gradient(h, st)
    n = np.stack([-gx, -gy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    s = np.array(sun) / np.linalg.norm(sun)
    return np.clip(0.18 + 0.82 * np.clip(n @ s, 0, 1), 0, 1)


def view(cam, hit, w=900, hpx=420, f=700.0, k=2, sun=(-0.62, -0.25, 0.42)):
    """Ray march over the height field, camera (dx, dy, z) looking at the drift."""
    w, hpx, f = w // k, hpx // k, f / k
    c = np.array(cam, float)
    d = np.array([0, 0, 0.42]) - c
    d /= np.linalg.norm(d)
    r = np.cross(d, (0, 0, 1)); r /= np.linalg.norm(r)
    u = np.cross(r, d)
    X, Y = np.meshgrid(np.arange(w) - w / 2, hpx / 2 - np.arange(hpx))
    D = d * f + X[..., None] * r + Y[..., None] * u
    D /= np.linalg.norm(D, axis=-1, keepdims=True)
    st = 0.016
    g = np.arange(-3.2, 3.2, st)
    GX, GY = np.meshgrid(g, g)
    H = np.maximum(drift._all(GX, GY, hit, hit), 0)
    S = shade(H, st, sun) * np.where(H > 0, 1.0, 0.45)
    t = np.full((hpx, w), max(0.2, np.linalg.norm(c[:2]) - 3.0))
    img = np.full((hpx, w), 0.10)
    live = np.ones((hpx, w), bool)
    for _ in range(150):
        p = c + D * t[..., None]
        i, j = np.clip(((p[..., 1] + 3.2) / st).astype(int), 0, len(g) - 1), np.clip(((p[..., 0] + 3.2) / st).astype(int), 0, len(g) - 1)
        under = live & (p[..., 2] < H[i, j])
        img[under] = S[i, j][under]
        live &= ~under
        t = t + np.where(live, np.maximum(0.012, (p[..., 2] - H[i, j]) * 0.6), 0)
        if not live.any():
            break
    return cv2.resize(img, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC).clip(0, 1)


def main():
    rows = []
    for cam in ((-0.8, -4.3, 0.95), (3.2, -3.4, 1.7), (-3.4, 2.4, 1.7)):
        rows.append(np.hstack([view(cam, q) for q in (0.0, 1.0)]))
    st = 0.0125
    g = np.arange(-2.8, 2.8, st)
    X, Y = np.meshgrid(g, g)
    top = [np.flipud(shade(np.maximum(drift._all(X, Y, q, q), 0), st) * np.where(drift._all(X, Y, q, q) > 0, 1, 0.45)) for q in (0.0, 1.0)]
    img = np.vstack(rows + [np.hstack([cv2.copyMakeBorder(t, 0, 0, (900 - len(g)) // 2, 900 - len(g) - (900 - len(g)) // 2, cv2.BORDER_CONSTANT, value=0.1) for t in top])])
    out = ROOT / "build" / "tmp06_drift.png"
    cv2.imwrite(str(out), (img ** (1 / 1.6) * 255).astype("u1"))
    print(out, img.shape)


if __name__ == "__main__":
    main()
