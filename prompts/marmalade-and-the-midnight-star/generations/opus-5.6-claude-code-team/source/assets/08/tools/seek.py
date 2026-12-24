"""08. Finds a smooth camera path that sees his face: offsets from his smoothed place, one key every `gap` frames. Prints keys to be written by hand into camera.py (nothing is applied by itself).
    from seek import seek;  X, pos = seek("SH080", a, b, near=[(1472, 1500)], up=f -> wanted height angle, dist=f -> wanted metres, clear=f(pos) -> metres of free space, sight=f(pos, head) -> metres between the line of sight and what could cover him)"""
import sys

import numpy as np
from scipy.interpolate import CubicSpline
from scipy.optimize import least_squares

sys.path[:0] = [".", "assets/08/tools"]
from face import facing                                            # noqa: E402
from lib import hero_path as hp                                    # noqa: E402


def seek(sid, a, b, near, up, dist, start, clear=None, sight=None, gap=12, sigma=11, calm=3.0, want=40.0, far=0.35, rounds=60, height=0.3, asked=None, way=None):
    F = np.arange(a, b + 1)
    base = np.asarray(hp.track("head", a, b, sigma, sid))
    v, h = facing(sid, a, b)
    if asked is not None:                                          # frames in which 09 will turn his face: {(first, last): (azimuth, pitch)}, 0 = south, + = east
        v = v.copy()
        for (p, q), (az, pi) in asked.items():
            az, pi = np.radians(az), np.radians(pi)
            v[(F >= p) & (F <= q)] = (np.sin(az) * np.cos(pi), -np.cos(az) * np.cos(pi), np.sin(pi))
    K = np.linspace(a, b, int(round((b - a) / gap)) + 1)
    B = CubicSpline(K, np.eye(len(K)), axis=0, bc_type="natural")(F)
    w = np.full(len(F), far)
    for p, q in near:
        w[(F >= p) & (F <= q)] = 1.0
    U, D = np.array([up(f) for f in F], float), np.array([dist(f) for f in F], float)

    def parts(x):
        off = B @ x.reshape(len(K), 3)
        pos = base + off
        e = pos - h
        d = np.linalg.norm(e, axis=1)
        ang = np.degrees(np.arccos(np.clip((e / d[:, None] * v).sum(1), -0.9999, 0.9999)))
        el = np.degrees(np.arcsin(np.clip(off[:, 2] / np.linalg.norm(off, axis=1), -1, 1)))
        r = [w * np.maximum(0, ang - want) / 12, height * (el - U) / 5, 1.2 * (np.linalg.norm(off, axis=1) - D),
             calm * 10 * np.diff(off, 2, axis=0).ravel()]
        if way is not None:                                        # wanted compass direction of the lens as seen from him: f -> (azimuth, weight)
            for i, f in enumerate(F):
                az, k = way(f)
                if k:
                    az, o = np.radians(az), off[i, :2] / max(0.1, np.linalg.norm(off[i, :2]))
                    r.append(k * (o - (np.sin(az), -np.cos(az))))
        if clear is not None:
            r.append(3.0 * np.maximum(0, 1.0 - np.array([clear(p) for p in pos])))
        if sight is not None:
            r.append(3.0 * np.maximum(0, 0.15 - np.array([sight(p, q) for p, q in zip(pos, h)])))
        return r, pos, ang
    x0 = np.array([start(k) for k in K]).ravel()
    s = least_squares(lambda x: np.concatenate(parts(x)[0]), x0, max_nfev=rounds)
    _, pos, ang = parts(s.x)
    return K, s.x.reshape(len(K), 3), pos, ang, base
