"""The gouache brush: numba rasterisers for dabs and long strokes with bristle
streaks, ragged edges and paper tooth.  Canvases are premultiplied RGBA float32."""
import math

import numpy as np
from numba import njit

from .core import fbm

# dab columns
CX, CY, RX, RY, ANG, R, G, B, OP, SHAPE, HARD, SEED, BRIS, TOOTH, DEPTH, EXTRA = range(16)
NCOL = 16

# shapes
ELLIPSE, RAGGED, LEAF, MAPLE, GINKGO, NEEDLE, FLAT, CONIFER, BLOB = range(9)


def make_tooth(size=1024, seed=4242):
    """Cold-press paper height field in [0,1]."""
    a = fbm(size, size, 3.0, seed, 3, 0.6)
    b = fbm(size, size, 11.0, seed + 9, 3, 0.6)
    c = np.random.default_rng(seed + 3).random((size, size)).astype(np.float32)
    t = 0.55 * a + 0.3 * b + 0.15 * c
    t -= t.min()
    t /= t.max()
    # equalise so thresholds behave predictably
    order = np.argsort(t.ravel(), kind="stable")
    r = np.empty(t.size, np.float32)
    r[order] = np.linspace(0, 1, t.size, dtype=np.float32)
    return r.reshape(size, size)


TOOTHMAP = make_tooth()


@njit(cache=True)
def _hash(ix, iy, seed):
    n = (ix * 374761393 + iy * 668265263 + seed * 1442695040888963407) & 0x7FFFFFFFFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0x7FFFFFFFFFFFFFFF
    n = n ^ (n >> 16)
    return (n & 0xFFFFFF) / 16777215.0


@njit(cache=True)
def vnoise1(x, seed):
    i = math.floor(x)
    f = x - i
    a = _hash(int(i), 17, seed)
    b = _hash(int(i) + 1, 17, seed)
    t = f * f * (3.0 - 2.0 * f)
    return a + (b - a) * t


@njit(cache=True)
def vnoise2(x, y, seed):
    ix = math.floor(x)
    iy = math.floor(y)
    fx = x - ix
    fy = y - iy
    ix = int(ix)
    iy = int(iy)
    a = _hash(ix, iy, seed)
    b = _hash(ix + 1, iy, seed)
    c = _hash(ix, iy + 1, seed)
    d = _hash(ix + 1, iy + 1, seed)
    tx = fx * fx * (3.0 - 2.0 * fx)
    ty = fy * fy * (3.0 - 2.0 * fy)
    return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty


@njit(cache=True)
def _shape(u, v, shp, seed, extra):
    """Normalised distance: <1 inside, >1 outside."""
    if shp == 0:
        return math.sqrt(u * u + v * v)
    if shp == 1:  # ragged ellipse
        th = math.atan2(v, u)
        n = vnoise1(th * 3.1 + seed * 7.0, 11) - 0.5
        n2 = vnoise1(th * 9.0 + seed * 3.0, 12) - 0.5
        return math.sqrt(u * u + v * v) / (1.0 + 0.45 * n + 0.22 * n2)
    if shp == 2:  # pointed leaf / petal
        if u <= -1.0 or u >= 1.0:
            return 2.0
        w = (1.0 - u * u) ** 0.9
        return abs(v) / (w + 1e-3)
    if shp == 3:  # maple star
        r = math.sqrt(u * u + v * v)
        th = math.atan2(v, u)
        c = abs(math.cos(th * 2.5))
        rm = 0.38 + 0.72 * c * c * c * c
        if abs(th) > 2.5:
            rm *= 0.7
        rm *= 0.85 + 0.3 * vnoise1(th * 4.0 + seed * 11.0, 13)
        return r / rm
    if shp == 4:  # ginkgo fan, stem at -u
        uu = u + 1.0
        r = math.sqrt(uu * uu + v * v) * 0.5
        th = math.atan2(v, uu)
        if uu <= 0.0:
            return 2.0
        notch = 0.16 * math.exp(-th * th * 70.0)
        rm = 1.0 - notch + 0.05 * math.sin(th * 17.0 + seed * 5.0)
        d = r / rm
        if abs(th) > 0.85:
            d += (abs(th) - 0.85) * 4.0
        return d
    if shp == 5:  # tapered needle
        if u <= -1.0 or u >= 1.0:
            return 2.0
        w = 1.0 - max(u, 0.0) * 0.92 - max(-u - 0.7, 0.0)
        return abs(v) / (w + 1e-3)
    if shp == 6:  # flat brush
        a = u * u
        b = v * v
        d = (a * a * a + b * b * b) ** (1.0 / 6.0)
        return d / (1.0 + 0.12 * (vnoise2(u * 3.0 + seed, v * 3.0, 5) - 0.5))
    if shp == 7:  # conifer silhouette, apex at v=-1
        if v <= -1.0 or v >= 1.0:
            return 2.0
        t = (v + 1.0) * 0.5
        tier = (t * (3.0 + extra) + seed) % 1.0
        w = (0.12 + 0.88 * t) * (0.72 + 0.42 * tier)
        w *= 0.8 + 0.4 * vnoise2(v * 9.0 + seed * 13.0, 0.5 if u > 0 else 7.5, 6)
        if t > 0.9:
            w *= max(0.0, (1.0 - t) / 0.1) * 0.6 + 0.4
        return abs(u) / (w + 1e-3)
    if shp == 8:  # leafy blob with a cauliflower edge
        r = math.sqrt(u * u + v * v)
        th = math.atan2(v, u)
        k = 4.0 + extra
        scal = abs(math.sin(th * k * 0.5 + seed * 9.0))
        n = vnoise1(th * 6.0 + seed * 19.0, 21) - 0.5
        return r / (0.82 + 0.22 * scal + 0.3 * n)
    return math.sqrt(u * u + v * v)


@njit(cache=True)
def _dabs(img, P, tooth, zb, use_z):
    H = img.shape[0]
    W = img.shape[1]
    th_ = tooth.shape[0]
    tw_ = tooth.shape[1]
    for i in range(P.shape[0]):
        cx = P[i, 0]
        cy = P[i, 1]
        rx = P[i, 2]
        ry = P[i, 3]
        op = P[i, 8]
        if op <= 0.003 or rx <= 0.05 or ry <= 0.05:
            continue
        shp = int(P[i, 9])
        ext = 1.35
        if shp == 3 or shp == 8:
            ext = 1.3
        elif shp == 4:
            ext = 1.4
        Rm = max(rx, ry) * ext + 1.5
        if cx + Rm < 0 or cx - Rm > W or cy + Rm < 0 or cy - Rm > H:
            continue
        x0 = max(0, int(cx - Rm))
        x1 = min(W - 1, int(cx + Rm) + 1)
        y0 = max(0, int(cy - Rm))
        y1 = min(H - 1, int(cy + Rm) + 1)
        ang = P[i, 4]
        ca = math.cos(ang)
        sa = math.sin(ang)
        cr = P[i, 5]
        cg = P[i, 6]
        cb = P[i, 7]
        hard = P[i, 10]
        seed = P[i, 11]
        bris = P[i, 12]
        tth = P[i, 13]
        depth = P[i, 14]
        extra = P[i, 15]
        minr = min(rx, ry)
        soft = max(1.2 / max(minr, 0.6), 1.0 - hard)
        iseed = int(seed * 100003) & 0xFFFFF
        ox = (iseed * 31) % tw_
        oy = (iseed * 57) % th_
        for y in range(y0, y1 + 1):
            dy = y + 0.5 - cy
            for x in range(x0, x1 + 1):
                dx = x + 0.5 - cx
                u = (dx * ca + dy * sa) / rx
                v = (-dx * sa + dy * ca) / ry
                if u > 1.6 + soft or u < -1.6 - soft or v > 1.6 + soft or v < -1.6 - soft:
                    continue
                d = _shape(u, v, shp, seed, extra)
                cov = (1.0 + soft * 0.5 - d) / soft
                if cov <= 0.0:
                    continue
                if cov > 1.0:
                    cov = 1.0
                if bris > 0.0:
                    s = vnoise2(v * ry * 0.42 + seed * 17.3, u * rx * 0.035, 3)
                    s = (s - 0.32) * 2.6
                    if s < 0.0:
                        s = 0.0
                    if s > 1.0:
                        s = 1.0
                    cov *= 1.0 - bris * (1.0 - s) * (0.45 + 0.55 * u * u)
                if tth > 0.0:
                    t = tooth[(y + oy) % th_, (x + ox) % tw_]
                    k = (cov * 1.5 - t) * 2.5
                    if k < 0.0:
                        k = 0.0
                    if k > 1.0:
                        k = 1.0
                    cov = cov * (1.0 - tth) + k * tth
                a = cov * op
                if a <= 0.002:
                    continue
                if use_z and zb[y, x] < depth:
                    continue
                inv = 1.0 - a
                img[y, x, 0] = cr * a + img[y, x, 0] * inv
                img[y, x, 1] = cg * a + img[y, x, 1] * inv
                img[y, x, 2] = cb * a + img[y, x, 2] * inv
                img[y, x, 3] = a + img[y, x, 3] * inv


@njit(cache=True)
def _stroke(img, pts, hw, col, opacity, softpx, bris, dry, seed, tooth, tooth_k):
    H = img.shape[0]
    W = img.shape[1]
    n = pts.shape[0]
    maxw = 0.0
    xmin = 1e9
    xmax = -1e9
    ymin = 1e9
    ymax = -1e9
    for i in range(n):
        if hw[i] > maxw:
            maxw = hw[i]
        xmin = min(xmin, pts[i, 0])
        xmax = max(xmax, pts[i, 0])
        ymin = min(ymin, pts[i, 1])
        ymax = max(ymax, pts[i, 1])
    pad = maxw * 1.3 + softpx + 2
    x0 = max(0, int(xmin - pad))
    x1 = min(W, int(xmax + pad) + 1)
    y0 = max(0, int(ymin - pad))
    y1 = min(H, int(ymax + pad) + 1)
    if x1 <= x0 or y1 <= y0:
        return
    bw = x1 - x0
    bh = y1 - y0
    cov = np.zeros((bh, bw), np.float32)
    arc = np.zeros((bh, bw), np.float32)
    lat = np.zeros((bh, bw), np.float32)
    best = np.full((bh, bw), 1e9, np.float32)
    acc = 0.0
    for i in range(n - 1):
        ax = pts[i, 0]
        ay = pts[i, 1]
        bx = pts[i + 1, 0]
        by = pts[i + 1, 1]
        ex = bx - ax
        ey = by - ay
        L2 = ex * ex + ey * ey
        L = math.sqrt(L2)
        if L2 < 1e-8:
            continue
        w = max(hw[i], hw[i + 1]) * 1.3 + softpx + 1
        sx0 = max(x0, int(min(ax, bx) - w))
        sx1 = min(x1, int(max(ax, bx) + w) + 1)
        sy0 = max(y0, int(min(ay, by) - w))
        sy1 = min(y1, int(max(ay, by) + w) + 1)
        for y in range(sy0, sy1):
            py = y + 0.5 - ay
            for x in range(sx0, sx1):
                px = x + 0.5 - ax
                t = (px * ex + py * ey) / L2
                if t < 0.0:
                    t = 0.0
                elif t > 1.0:
                    t = 1.0
                qx = px - t * ex
                qy = py - t * ey
                dist = math.sqrt(qx * qx + qy * qy)
                r = hw[i] + (hw[i + 1] - hw[i]) * t
                if bris > 0.0:
                    r *= 0.88 + 0.24 * vnoise1((acc + t * L) * 0.09 + seed * 3.7, 31)
                c = (r - dist) / softpx + 0.5
                if c > 1.0:
                    c = 1.0
                if c > cov[y - y0, x - x0]:
                    cov[y - y0, x - x0] = c
                if dist < best[y - y0, x - x0]:
                    best[y - y0, x - x0] = dist
                    arc[y - y0, x - x0] = acc + t * L
                    side = 1.0 if (ex * py - ey * px) >= 0 else -1.0
                    lat[y - y0, x - x0] = side * dist
        acc += L
    total = acc + 1e-6
    th_ = tooth.shape[0]
    tw_ = tooth.shape[1]
    cr = col[0]
    cg = col[1]
    cb = col[2]
    for y in range(bh):
        for x in range(bw):
            c = cov[y, x]
            if c <= 0.0:
                continue
            if bris > 0.0:
                s = vnoise2(lat[y, x] * 0.55 + seed * 5.1, arc[y, x] * 0.012, 7)
                s2 = vnoise2(lat[y, x] * 0.19 + seed * 9.3, arc[y, x] * 0.03, 8)
                s = 0.65 * s + 0.35 * s2
                fr = arc[y, x] / total
                thr = 0.22 + dry * fr * 0.5
                k = (s - thr) * 4.0 + 0.5
                if k < 0.0:
                    k = 0.0
                if k > 1.0:
                    k = 1.0
                c *= 1.0 - bris + bris * k
            if tooth_k > 0.0:
                t = tooth[(y + y0) % th_, (x + x0) % tw_]
                k = (c * 1.5 - t) * 2.5
                if k < 0.0:
                    k = 0.0
                if k > 1.0:
                    k = 1.0
                c = c * (1.0 - tooth_k) + k * tooth_k
            a = c * opacity
            if a <= 0.002:
                continue
            inv = 1.0 - a
            yy = y + y0
            xx = x + x0
            img[yy, xx, 0] = cr * a + img[yy, xx, 0] * inv
            img[yy, xx, 1] = cg * a + img[yy, xx, 1] * inv
            img[yy, xx, 2] = cb * a + img[yy, xx, 2] * inv
            img[yy, xx, 3] = a + img[yy, xx, 3] * inv


class Dabs:
    """Collects dabs in bulk, then stamps them in order."""

    def __init__(self):
        self.chunks = []

    def add(self, cx, cy, rx, ry, color, angle=0.0, opacity=1.0, shape=ELLIPSE,
            hard=0.7, seed=None, bristle=0.0, tooth=0.0, depth=0.0, extra=0.0, g=None):
        cx = np.atleast_1d(np.asarray(cx, np.float64))
        n = len(cx)
        if n == 0:
            return
        P = np.zeros((n, NCOL), np.float64)
        P[:, CX] = cx
        P[:, CY] = cy
        P[:, RX] = rx
        P[:, RY] = ry
        P[:, ANG] = angle
        col = np.asarray(color, np.float64)
        P[:, R:B + 1] = col if col.ndim == 2 else col[None, :]
        P[:, OP] = opacity
        P[:, SHAPE] = shape
        P[:, HARD] = hard
        if seed is None:
            if g is not None:
                P[:, SEED] = g.random(n)
            else:
                P[:, SEED] = (np.abs(np.sin(cx * 12.9898 + np.asarray(P[:, CY]) * 78.233)) * 43758.5453) % 1.0
        else:
            P[:, SEED] = seed
        P[:, BRIS] = bristle
        P[:, TOOTH] = tooth
        P[:, DEPTH] = depth
        P[:, EXTRA] = extra
        self.chunks.append(P)

    def array(self):
        if not self.chunks:
            return np.zeros((0, NCOL))
        return np.concatenate(self.chunks, axis=0)

    def __len__(self):
        return sum(len(c) for c in self.chunks)

    def paint(self, img, zbuf=None, order=None):
        P = self.array()
        if len(P) == 0:
            return img
        if order is not None:
            P = P[order]
        stamp(img, P, zbuf)
        return img


def stamp(img, P, zbuf=None):
    P = np.ascontiguousarray(P, np.float64)
    if zbuf is None:
        _dabs(img, P, TOOTHMAP, np.zeros((1, 1), np.float32), False)
    else:
        _dabs(img, P, TOOTHMAP, np.ascontiguousarray(zbuf, np.float32), True)
    return img


def stroke(img, pts, width, color, opacity=1.0, soft=1.2, bristle=0.5, dry=0.3,
           seed=0, tooth=0.0, taper=(0.15, 0.5), min_w=0.15):
    """A single brush stroke along a polyline.  width: scalar (max) or per point.
    taper: fraction of length used to swell in and to trail off."""
    pts = np.ascontiguousarray(pts, np.float64)
    if len(pts) < 2:
        return img
    if np.isscalar(width):
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
        t = s / max(s[-1], 1e-6)
        a, b = taper
        w = np.ones(len(pts))
        if a > 0:
            w *= min_w + (1 - min_w) * np.clip(t / a, 0, 1) ** 0.6
        if b > 0:
            w *= min_w + (1 - min_w) * np.clip((1 - t) / b, 0, 1) ** 0.8
        hw = w * width * 0.5
    else:
        hw = np.asarray(width, np.float64) * 0.5
    _stroke(img, pts, np.ascontiguousarray(hw, np.float64), np.asarray(color, np.float64),
            float(opacity), float(soft), float(bristle), float(dry), float(seed % 997),
            TOOTHMAP, float(tooth))
    return img
