"""08. Camera paths and marks: smooth curves in plain numpy, so that a move can be plotted and previewed without Blender, then baked into it.

    from lib import dp
    m = dp.Move(625, 816, pos=[(625, (x, y, z)), ...], aim=[...], lens=[(625, 32)], fstop=5.6, focus=[(625, (x, y, z)), ...], roll=[...], smooth=8)
    m.pos[i], m.aim[i], m.lens[i] ...                 one row per frame, i = frame - first
    dp.apply(shot, scene, m)                          in camera.py: makes CAM_<shot>, bakes everything

Keys are joined by a monotone curve (never overshoots) and rounded with a Gaussian of `smooth` frames, so speed and acceleration are continuous everywhere.
smooth may be [(frame, sigma), ...] to be crisp in one place and soft in another.

Places of the characters: lib/stage.py (10) and lib/hero_path.py (Marmalade, 08 and 09).
"""
import math

import numpy as np

SENSOR = 36.0
WIDE, HIGH = 1920, 804
SENSOR_H = SENSOR * HIGH / WIDE                # 15.075 mm


# ------------------------------------------------------------------ curves
def _pchip(x, y, q):
    """Monotone cubic through (x, y), y of shape (n, d); constant outside."""
    x, y, q = np.asarray(x, float), np.asarray(y, float), np.asarray(q, float)
    n = len(x)
    if n == 1:
        return np.repeat(y, len(q), 0)
    h = np.diff(x)[:, None]
    s = np.diff(y, axis=0) / h
    m = np.zeros_like(y)
    if n > 2:
        w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]
        ok = s[:-1] * s[1:] > 0
        with np.errstate(divide="ignore", invalid="ignore"):
            m[1:-1] = np.where(ok, (w1 + w2) / (w1 / s[:-1] + w2 / s[1:]), 0.0)
    m[0], m[-1] = (s[0], s[-1])
    i = np.clip(np.searchsorted(x, q, side="right") - 1, 0, n - 2)
    t = np.clip((q - x[i]) / h[i, 0], 0, 1)[:, None]
    hh = h[i]
    return ((1 + 2 * t) * (1 - t) ** 2 * y[i] + t * (1 - t) ** 2 * hh * m[i] + t * t * (3 - 2 * t) * y[i + 1] + t * t * (t - 1) * hh * m[i + 1])


def _spline(x, y, q):
    """C2 cubic spline through the keys (natural ends): for flight paths, where a monotone curve would flatten at every turning point."""
    x, y, q = np.asarray(x, float), np.asarray(y, float), np.asarray(q, float)
    n = len(x)
    if n < 3:
        return _pchip(x, y, q)
    h = np.diff(x)
    M = np.zeros((n, n))
    r = np.zeros_like(y)
    M[0, 0] = M[-1, -1] = 1
    for i in range(1, n - 1):
        M[i, i - 1], M[i, i], M[i, i + 1] = h[i - 1], 2 * (h[i - 1] + h[i]), h[i]
        r[i] = 6 * ((y[i + 1] - y[i]) / h[i] - (y[i] - y[i - 1]) / h[i - 1])
    k = np.linalg.solve(M, r)
    qc = np.clip(q, x[0], x[-1])
    i = np.clip(np.searchsorted(x, qc, side="right") - 1, 0, n - 2)
    a, b = (x[i + 1] - qc)[:, None], (qc - x[i])[:, None]
    hh = h[i][:, None]
    return (k[i] * a ** 3 + k[i + 1] * b ** 3) / (6 * hh) + (y[i] / hh - k[i] * hh / 6) * a + (y[i + 1] / hh - k[i + 1] * hh / 6) * b


def curve(keys, first, last, smooth=6.0, how="mono", ends=("ease", "ease")):
    """keys [(frame, number or tuple)] -> array (frames, d). ends: "ease" comes to rest, "fly" is cut in full movement."""
    if not isinstance(keys, (list, tuple)):
        keys = [(first, keys)]
    keys = sorted(keys, key=lambda k: k[0])
    x = np.array([k[0] for k in keys], float)
    y = np.array([np.atleast_1d(np.asarray(k[1], float)) for k in keys])
    big = max([s for _, s in smooth] if isinstance(smooth, (list, tuple)) else [smooth])
    pad = int(math.ceil(4 * big)) + 1
    q = np.arange(first - pad, last + pad + 1, dtype=float)
    v = (_spline if how == "spline" else _pchip)(x, y, q)
    v[q < x[0]], v[q > x[-1]] = y[0], y[-1]
    if len(x) > 1:
        for side, k in ((0, ends[0]), (1, ends[1])):
            if k == "fly":
                f = _spline if how == "spline" else _pchip
                e = x[0] if side == 0 else x[-1]
                d = (f(x, y, np.array([e + 0.5 if side == 0 else e])) - f(x, y, np.array([e if side == 0 else e - 0.5]))) / 0.5
                o = q < e if side == 0 else q > e
                v[o] = (y[0] if side == 0 else y[-1]) + d * (q[o] - e)[:, None]
    return _gauss(v, q, smooth)[pad:-pad]


def _gauss(v, q, smooth):
    if not isinstance(smooth, (list, tuple)):
        if smooth <= 0:
            return v
        r = int(math.ceil(4 * smooth))
        w = np.exp(-0.5 * (np.arange(-r, r + 1) / smooth) ** 2)
        w /= w.sum()
        p = np.pad(v, ((r, r), (0, 0)), mode="edge")
        return np.stack([np.convolve(p[:, i], w, "valid") for i in range(v.shape[1])], 1)
    s = _pchip([a for a, _ in smooth], [[b] for _, b in smooth], q)[:, 0]
    d = (q[:, None] - q[None, :]) / np.maximum(s, 0.05)[:, None]
    w = np.exp(-0.5 * d * d)
    return (w / w.sum(1, keepdims=True)) @ v


def ease(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * t * (t * (6 * t - 15) + 10)


def ramp(f, a, b):
    """0 before a, 1 after b, smooth in speed and acceleration."""
    return ease((np.asarray(f, float) - a) / (b - a))


# ------------------------------------------------------------------ a camera move
class Move:
    def __init__(self, first, last, pos, aim, lens=35.0, fstop=5.6, focus=None, roll=0.0, smooth=8.0, aim_smooth=None, how="spline", ends=("ease", "ease"), breathe=0.0, seed=1, dof=True):
        """pos, aim, lens, fstop, roll (degrees, + = clockwise lean into a right turn), focus: a value or keys. focus: distance in metres, or a point in the world.
        pos and aim may also be arrays with one row per frame. breathe: metres of slow drift on the aim, for held shots."""
        self.first, self.last, self.dof = first, last, dof
        n = last - first + 1
        c = lambda k, s=smooth, h="mono", e=("ease", "ease"): np.asarray(k, float).reshape(n, -1) if isinstance(k, np.ndarray) else curve(k, first, last, s, h, e)
        self.pos = c(pos, smooth, how, ends)
        self.aim = c(aim, aim_smooth or smooth, how, ends)
        if breathe:
            t = np.arange(first, last + 1) / 24.0
            for i, (a, b, g) in enumerate(((0.23, 0.41, 1.0), (0.19, 0.37, 0.5), (0.27, 0.46, 0.8))):
                p = seed * 1.7 + i * 2.1
                self.aim[:, i] += breathe * g * (0.7 * np.sin(2 * math.pi * a * t + p) + 0.3 * np.sin(2 * math.pi * b * t + 2.3 * p))
        self.lens, self.fstop, self.roll = c(lens)[:, 0], c(fstop)[:, 0], c(roll)[:, 0]
        fwd = self.aim - self.pos
        ln = np.linalg.norm(fwd, axis=1)
        fwd = fwd / ln[:, None]
        if focus is None:
            self.focus = ln
        else:
            k = c(focus)
            self.focus = np.maximum(0.02, ((k - self.pos) * fwd).sum(1)) if k.shape[1] == 3 else k[:, 0]
        self.fwd = fwd

    @property
    def frames(self):
        return range(self.first, self.last + 1)

    def basis(self, i):
        """Rows: right, up, back of the camera (roll included)."""
        f = self.fwd[i]
        r = np.cross(f, (0, 0, 1.0))
        r /= np.linalg.norm(r)
        u = np.cross(r, f)
        a = math.radians(self.roll[i])
        return np.stack([r * math.cos(a) - u * math.sin(a), u * math.cos(a) + r * math.sin(a), -f])

    def project(self, f, p):
        """(x, y, depth) of a world point: x, y from 0 to 1, origin bottom left, like Blender's camera view."""
        i = int(round(f)) - self.first
        q = self.basis(i) @ (np.asarray(p, float) - self.pos[i])
        z = -q[2]
        s = self.lens[i] / max(z, 1e-6)
        return 0.5 + s * q[0] / SENSOR, 0.5 + s * q[1] / SENSOR_H, z

    def size(self, f, metres, p):
        """How much of the frame height something `metres` tall takes up at point p."""
        return metres * self.lens[int(round(f)) - self.first] / SENSOR_H / max(1e-6, self.project(f, p)[2])

    def motion(self):
        """Speed in m/s, acceleration in m/s2, turn rate in degrees/s: one value per frame."""
        d = np.gradient(self.pos, axis=0) * 24
        a = np.gradient(d, axis=0) * 24
        t = np.degrees(np.arccos(np.clip((self.fwd[1:] * self.fwd[:-1]).sum(1), -1, 1))) * 24
        return np.linalg.norm(d, axis=1), np.linalg.norm(a, axis=1), np.append(t, t[-1])


def apply(shot, scene, move, clip=(0.02, 3000.0)):
    """Make the camera of the shot and bake the move into it, one key per frame."""
    import bpy
    from mathutils import Matrix

    from core import anim
    cam, _ = anim.camera(shot, scene, float(move.lens[0]), aim=False)
    cam.data.clip_start, cam.data.clip_end = clip
    aim = bpy.data.objects.new(f"AIM_{shot.id}", None)                   # only for looking at: the rotation is baked
    scene.collection.objects.link(aim)
    cam.rotation_mode = "QUATERNION"
    quats, last = [], None
    for i in range(len(move.pos)):
        q = Matrix(move.basis(i).T.tolist()).to_quaternion()
        if last is not None and q.dot(last) < 0:
            q.negate()
        quats.append(tuple(q))
        last = q
    quats = np.array(quats)
    a = shot.first
    for i in range(3):
        anim.bake(cam, "location", i, a, move.pos[:, i])
        anim.bake(aim, "location", i, a, move.aim[:, i])
    for i in range(4):
        anim.bake(cam, "rotation_quaternion", i, a, quats[:, i])
    anim.bake(cam.data, "lens", 0, a, move.lens)
    d = cam.data.dof
    d.use_dof = move.dof
    anim.bake(d, "focus_distance", 0, a, move.focus)
    anim.bake(d, "aperture_fstop", 0, a, move.fstop)
    return cam
