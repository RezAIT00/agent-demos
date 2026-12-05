"""Colour helpers, noise fields, image utilities and a metric pinhole camera."""
import math
import os

import cv2
import numpy as np

from .config import rng, seed_of

cv2.setNumThreads(2)


# ------------------------------------------------------------------ colour
def hexc(s):
    s = s.lstrip("#")
    return np.array([int(s[i:i + 2], 16) / 255.0 for i in (0, 2, 4)], np.float32)


def mix(a, b, t):
    a = np.asarray(a, np.float32)
    b = np.asarray(b, np.float32)
    return a + (b - a) * np.asarray(t, np.float32)


def clamp01(x):
    return np.clip(x, 0.0, 1.0)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a + 1e-9), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def lum(c):
    return c[..., 0] * 0.299 + c[..., 1] * 0.587 + c[..., 2] * 0.114


def gradient_stops(t, stops):
    """t: array in [0,1]; stops: list of (pos, '#hex' or rgb). Returns t.shape+(3,)."""
    pos = np.array([p for p, _ in stops], np.float32)
    cols = np.array([hexc(c) if isinstance(c, str) else c for _, c in stops], np.float32)
    t = np.asarray(t, np.float32)
    out = np.empty(t.shape + (3,), np.float32)
    for k in range(3):
        out[..., k] = np.interp(t, pos, cols[:, k])
    return out


def jitter_colors(base, n, g, hue=0.02, val=0.06, sat=0.06):
    """n slightly different versions of an RGB colour (gouache never mixes twice alike)."""
    base = np.asarray(base, np.float32)
    if base.ndim == 1:
        base = np.tile(base, (n, 1))
    v = 1.0 + g.normal(0, val, (n, 1)).astype(np.float32)
    warm = g.normal(0, hue, n).astype(np.float32)
    s = 1.0 + g.normal(0, sat, (n, 1)).astype(np.float32)
    l = lum(base)[:, None]
    c = l + (base - l) * s
    c = c * v
    c[:, 0] += warm
    c[:, 2] -= warm
    return np.clip(c, 0, 1).astype(np.float32)


# ------------------------------------------------------------------ noise
def value_noise(h, w, cell, seed, cell_y=None):
    """Smooth value noise in [0,1] with the given feature size in pixels."""
    cy = cell_y if cell_y is not None else cell
    cell = max(float(cell), 1.0)
    cy = max(float(cy), 1.0)
    gw = int(w / cell) + 4
    gh = int(h / cy) + 4
    g = np.random.default_rng(seed & 0x7FFFFFFF).random((gh, gw)).astype(np.float32)
    big_w = int(math.ceil(gw * cell))
    big_h = int(math.ceil(gh * cy))
    big = cv2.resize(g, (big_w, big_h), interpolation=cv2.INTER_CUBIC)
    ox = int(cell)
    oy = int(cy)
    out = big[oy:oy + h, ox:ox + w]
    return np.clip(out, 0, 1)


def fbm(h, w, cell, seed, octaves=4, gain=0.5, cell_y=None):
    out = np.zeros((h, w), np.float32)
    amp = 1.0
    tot = 0.0
    c = float(cell)
    cy = float(cell_y) if cell_y is not None else None
    for o in range(octaves):
        out += amp * value_noise(h, w, c, seed + o * 1013, cell_y=cy)
        tot += amp
        amp *= gain
        c *= 0.5
        if cy is not None:
            cy *= 0.5
        if c < 1.0:
            break
    return out / tot


def noise1(x, seed, scale=1.0):
    """1-D value noise evaluated at array x, in [-1,1]."""
    x = np.asarray(x, np.float64) * scale
    i = np.floor(x).astype(np.int64)
    f = x - i
    tab = np.random.default_rng(seed & 0x7FFFFFFF).random(4096) * 2 - 1
    a = tab[i % 4096]
    b = tab[(i + 1) % 4096]
    t = f * f * (3 - 2 * f)
    return a + (b - a) * t


def fnoise1(x, seed, scale=1.0, octaves=3):
    out = 0.0
    amp = 1.0
    tot = 0.0
    for o in range(octaves):
        out = out + amp * noise1(x, seed + o * 77, scale * (2 ** o))
        tot += amp
        amp *= 0.5
    return out / tot


# ------------------------------------------------------------------ curves
def catmull(points, closed=False, samples=16, tension=0.5):
    """Centripetal-ish Catmull-Rom through points; returns dense polyline (N,2)."""
    P = np.asarray(points, np.float64)
    n = len(P)
    if n < 3:
        t = np.linspace(0, 1, samples * max(1, n - 1) + 1)[:, None]
        return P[0] * (1 - t) + P[-1] * t
    if closed:
        idx = [(i - 1, i, i + 1, i + 2) for i in range(n)]
        idx = [tuple(j % n for j in q) for q in idx]
    else:
        idx = [(max(i - 1, 0), i, i + 1, min(i + 2, n - 1)) for i in range(n - 1)]
    out = []
    t = np.linspace(0, 1, samples, endpoint=False)[:, None]
    t2 = t * t
    t3 = t2 * t
    h00 = 2 * t3 - 3 * t2 + 1
    h10 = t3 - 2 * t2 + t
    h01 = -2 * t3 + 3 * t2
    h11 = t3 - t2
    for a, b, c, d in idx:
        m1 = (P[c] - P[a]) * tension
        m2 = (P[d] - P[b]) * tension
        out.append(h00 * P[b] + h10 * m1 + h01 * P[c] + h11 * m2)
    if not closed:
        out.append(P[-1:])
    return np.concatenate(out, axis=0)


def resample(poly, step=2.0, closed=False):
    P = np.asarray(poly, np.float64)
    if closed:
        P = np.vstack([P, P[:1]])
    seg = np.linalg.norm(np.diff(P, axis=0), axis=1)
    s = np.concatenate([[0], np.cumsum(seg)])
    L = s[-1]
    if L < 1e-6:
        return P[:1].copy()
    n = max(int(L / step), 2)
    si = np.linspace(0, L, n + 1)
    if closed:
        si = si[:-1]
    return np.stack([np.interp(si, s, P[:, 0]), np.interp(si, s, P[:, 1])], axis=1)


def arclen(poly):
    seg = np.linalg.norm(np.diff(poly, axis=0), axis=1)
    return np.concatenate([[0], np.cumsum(seg)])


def normals_of(poly, closed=False):
    P = np.asarray(poly, np.float64)
    if closed:
        d = np.roll(P, -1, axis=0) - np.roll(P, 1, axis=0)
    else:
        d = np.gradient(P, axis=0)
    d /= (np.linalg.norm(d, axis=1, keepdims=True) + 1e-9)
    return np.stack([d[:, 1], -d[:, 0]], axis=1)


def rot2(points, ang, center=(0, 0)):
    P = np.asarray(points, np.float64) - center
    c, s = math.cos(ang), math.sin(ang)
    return P @ np.array([[c, s], [-s, c]]) + center


# ------------------------------------------------------------------ images
def new_layer(h, w, color=None):
    img = np.zeros((h, w, 4), np.float32)
    if color is not None:
        img[..., :3] = color
        img[..., 3] = 1.0
    return img


def over(dst_rgb, src_rgba, x=0, y=0, opacity=1.0):
    """Composite premultiplied RGBA src onto RGB dst (in place) at offset."""
    H, W = dst_rgb.shape[:2]
    h, w = src_rgba.shape[:2]
    x0, y0 = max(x, 0), max(y, 0)
    x1, y1 = min(x + w, W), min(y + h, H)
    if x1 <= x0 or y1 <= y0:
        return dst_rgb
    s = src_rgba[y0 - y:y1 - y, x0 - x:x1 - x]
    d = dst_rgb[y0:y1, x0:x1, :3]
    if opacity != 1.0:
        s = s * opacity
    d *= (1.0 - s[..., 3:4])
    d += s[..., :3]
    return dst_rgb


def over_rgba(dst, src, opacity=1.0):
    """Premultiplied over on two RGBA layers of the same size (in place)."""
    if opacity != 1.0:
        src = src * opacity
    inv = 1.0 - src[..., 3:4]
    dst *= inv
    dst += src
    return dst


def fill_masked(layer, mask, color, opacity=1.0):
    """Paint an RGB colour (or image) through a [0,1] mask onto an RGBA layer."""
    a = np.clip(mask * opacity, 0, 1)[..., None].astype(np.float32)
    layer[..., :3] = layer[..., :3] * (1 - a) + np.asarray(color, np.float32) * a
    layer[..., 3:4] = layer[..., 3:4] * (1 - a) + a
    return layer


def poly_mask(h, w, polys, aa=4):
    """Anti-aliased mask for one or more polygons (list of (N,2))."""
    if isinstance(polys, np.ndarray) and polys.ndim == 2:
        polys = [polys]
    m = np.zeros((h, w), np.uint8)
    shift = aa
    pts = [np.round(np.asarray(p) * (1 << shift)).astype(np.int32) for p in polys]
    cv2.fillPoly(m, pts, 255, lineType=cv2.LINE_AA, shift=shift)
    return m.astype(np.float32) / 255.0


def displace(img, dx, dy, border=cv2.BORDER_REFLECT):
    h, w = img.shape[:2]
    xs, ys = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    return cv2.remap(img, xs + dx.astype(np.float32), ys + dy.astype(np.float32),
                     cv2.INTER_LINEAR, borderMode=border)


def rough_edge(mask, amp, cell, seed):
    """Give a vector-clean mask the ragged edge of a loaded brush."""
    h, w = mask.shape
    dx = (fbm(h, w, cell, seed, 3) - 0.5) * 2 * amp
    dy = (fbm(h, w, cell, seed + 5, 3) - 0.5) * 2 * amp
    return displace(mask, dx, dy)


def blur(img, sigma):
    if sigma <= 0:
        return img
    if sigma > 6:
        f = int(sigma // 3)
        h, w = img.shape[:2]
        small = cv2.resize(img, (max(1, w // f), max(1, h // f)), interpolation=cv2.INTER_AREA)
        small = cv2.GaussianBlur(small, (0, 0), sigma / f)
        return cv2.resize(small, (w, h), interpolation=cv2.INTER_LINEAR)
    return cv2.GaussianBlur(img, (0, 0), sigma)


def to8(img):
    return (np.clip(img[..., :3], 0, 1) * 255.0 + 0.5).astype(np.uint8)


def save_png(path, img, level=3):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    arr = img if img.dtype == np.uint8 else to8(img)
    cv2.imwrite(path, cv2.cvtColor(arr[..., :3], cv2.COLOR_RGB2BGR),
                [cv2.IMWRITE_PNG_COMPRESSION, level])


def affine(src, M, size, border=cv2.BORDER_CONSTANT, interp=cv2.INTER_LINEAR):
    return cv2.warpAffine(src, np.asarray(M, np.float32)[:2], size, flags=interp, borderMode=border)


def view_transform(src, cx, cy, zoom, out_w, out_h, angle=0.0, border=cv2.BORDER_REFLECT):
    """Photograph a painted plate: the camera looks at (cx,cy) of the plate with a zoom."""
    c, s = math.cos(angle) / zoom, math.sin(angle) / zoom
    # inverse map: output pixel -> plate pixel
    M = np.array([[c, -s, cx - c * out_w / 2 + s * out_h / 2],
                  [s, c, cy - s * out_w / 2 - c * out_h / 2]], np.float32)
    return cv2.warpAffine(src, M, (out_w, out_h), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP,
                          borderMode=border)


# ------------------------------------------------------------------ camera
class Camera:
    """Metric pinhole camera.  World: x right, y up, z forward.  `horizon` is the
    screen row of the optical axis (a lens shift, so verticals stay vertical the
    way background painters draw them)."""

    def __init__(self, pos, yaw=0.0, hfov=60.0, W=2048, H=1152, horizon=None, pitch=0.0, roll=0.0):
        self.pos = np.asarray(pos, np.float64)
        self.yaw = yaw
        self.pitch = pitch
        self.roll = roll
        self.W, self.H = W, H
        self.f = (W / 2) / math.tan(math.radians(hfov) / 2)
        self.cx = W / 2
        self.cy = H / 2 if horizon is None else horizon

    def basis(self):
        cy, sy = math.cos(self.yaw), math.sin(self.yaw)
        cp, sp = math.cos(self.pitch), math.sin(self.pitch)
        fwd = np.array([sy * cp, sp, cy * cp])
        right = np.array([cy, 0.0, -sy])
        up = np.cross(fwd, right)
        if self.roll:
            cr, sr = math.cos(self.roll), math.sin(self.roll)
            right, up = right * cr + up * sr, up * cr - right * sr
        return right, up, fwd

    def project(self, pts):
        """pts (...,3) -> (u, v, depth)."""
        right, up, fwd = self.basis()
        d = np.asarray(pts, np.float64) - self.pos
        x = d @ right
        y = d @ up
        z = d @ fwd
        zz = np.where(z > 0.01, z, 0.01)
        u = self.cx + self.f * x / zz
        v = self.cy - self.f * y / zz
        return u, v, z

    def ray(self, u, v):
        right, up, fwd = self.basis()
        x = (u - self.cx) / self.f
        y = -(v - self.cy) / self.f
        d = fwd + x * right + y * up
        return d / np.linalg.norm(d)
