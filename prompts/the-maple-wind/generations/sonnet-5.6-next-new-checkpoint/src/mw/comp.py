"""Camera and compositing helpers: multiplane moves, creeping mist, cel light."""
import math

import cv2
import numpy as np

from .config import W, H
from .core import blur, fbm, over, smooth


def smoothstep(a, b, t):
    x = min(1.0, max(0.0, (t - a) / (b - a)))
    return x * x * (3 - 2 * x)


def ease(t, a, b, p=2.0):
    """Slow-in / slow-out spacing between times a and b."""
    x = min(1.0, max(0.0, (t - a) / (b - a)))
    return x ** p / (x ** p + (1 - x) ** p)


def keys(t, table):
    """Piecewise interpolation: table of (time, value[, power])."""
    if t <= table[0][0]:
        return table[0][1]
    for i in range(len(table) - 1):
        a, b = table[i], table[i + 1]
        if a[0] <= t <= b[0]:
            p = b[2] if len(b) > 2 else 1.6
            x = (t - a[0]) / max(1e-6, b[0] - a[0])
            s = x ** p / (x ** p + (1 - x) ** p)
            return a[1] + (b[1] - a[1]) * s
    return table[-1][1]


def cam(layer, zoom=1.0, cx=None, cy=None, dx=0.0, dy=0.0, angle=0.0, out=(W, H), border=cv2.BORDER_REPLICATE):
    """View a painted plate: scale about (cx,cy) in plate space, then pan so
    that the plate centre offset (dx,dy) is applied.  Plates may be larger than
    the screen; their middle maps to the screen middle."""
    h, w = layer.shape[:2]
    ow, oh = out
    pcx, pcy = w / 2.0, h / 2.0
    cx = pcx if cx is None else cx
    cy = pcy if cy is None else cy
    c, s = math.cos(angle) * zoom, math.sin(angle) * zoom
    # plate -> screen
    tx = (cx - pcx + ow / 2.0) - dx
    ty = (cy - pcy + oh / 2.0) - dy
    M = np.array([[c, -s, tx - c * cx + s * cy], [s, c, ty - s * cx - c * cy]], np.float32)
    if abs(zoom - 1) < 1e-6 and abs(angle) < 1e-9:
        ox, oy = M[0, 2], M[1, 2]
        if abs(ox - round(ox)) < 1e-4 and abs(oy - round(oy)) < 1e-4:
            ox, oy = int(round(ox)), int(round(oy))
            if ox <= 0 and oy <= 0 and w + ox >= ow and h + oy >= oh:
                return layer[-oy:-oy + oh, -ox:-ox + ow].copy()
    interp = cv2.INTER_CUBIC if zoom != 1 else cv2.INTER_LINEAR
    return cv2.warpAffine(layer, M, (ow, oh), flags=interp, borderMode=border)


class Warp:
    """A slowly evolving displacement, for mist, foliage and water."""

    def __init__(self, w, h, cell, amp, seed, cell_y=None):
        self.w, self.h, self.amp = w, h, amp
        self.nx = fbm(h + 256, w + 512, cell, seed, 3, cell_y=cell_y) - 0.5
        self.ny = fbm(h + 256, w + 512, cell, seed + 99, 3, cell_y=cell_y) - 0.5
        xs, ys = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
        self.xs, self.ys = xs, ys

    def apply(self, layer, t, drift=0.0, speed=18.0, weight=None, border=cv2.BORDER_REPLICATE, lift=0.0):
        ox = (t * speed) % 500
        oy = (t * speed * 0.37) % 250
        ix, iy = int(ox), int(oy)
        fx, fy = ox - ix, oy - iy

        def win(n):
            a = n[iy:iy + self.h, ix:ix + self.w]
            b = n[iy:iy + self.h, ix + 1:ix + 1 + self.w]
            c = n[iy + 1:iy + 1 + self.h, ix:ix + self.w]
            return a + (b - a) * fx + (c - a) * fy

        dx = win(self.nx) * 2 * self.amp
        dy = win(self.ny) * 1.2 * self.amp
        if weight is not None:
            dx = dx * weight
            dy = dy * weight
        mx = self.xs + (dx - drift).astype(np.float32)
        my = self.ys + (dy + lift).astype(np.float32)
        return cv2.remap(layer, mx, my, cv2.INTER_LINEAR, borderMode=border)


def put_cel(rgb, cel, light=None, opacity=1.0):
    """Composite a character cel, optionally shaded to its surroundings."""
    rgba = cel.rgba()
    if light is not None:
        rgba = light(rgba)
    over(rgb, rgba, cel.x0, cel.y0, opacity)
    return rgb


def tint(rgba, mul=(1, 1, 1), add=(0, 0, 0)):
    a = rgba[..., 3:4]
    rgba[..., :3] = np.clip(rgba[..., :3] * np.asarray(mul, np.float32) + np.asarray(add, np.float32) * a, 0, 1)
    return rgba


def rim(rgba, direction, color, width=6.0, strength=0.8, soft=0.8):
    """Hard rim light along the silhouette facing `direction` (screen vector)."""
    a = rgba[..., 3]
    dx, dy = direction
    n = math.hypot(dx, dy) + 1e-9
    M = np.float32([[1, 0, -dx / n * width], [0, 1, -dy / n * width]])
    sh = cv2.warpAffine(a, M, (a.shape[1], a.shape[0]))
    edge = np.clip(a - sh, 0, 1)
    if soft:
        edge = cv2.GaussianBlur(edge, (0, 0), soft)
    k = (np.clip(edge * strength, 0, 1) * a)[..., None]
    rgba[..., :3] = rgba[..., :3] * (1 - k) + np.asarray(color, np.float32) * k
    return rgba


def wrap(rgba, bg_patch, amount=0.35, sigma=14.0):
    """Background light bleeding over the character's edges."""
    a = rgba[..., 3]
    inner = cv2.GaussianBlur(a, (0, 0), sigma)
    edge = np.clip((1.0 - inner) * 2.0, 0, 1) * a
    soft = blur(bg_patch, sigma)
    k = (edge * amount)[..., None]
    col = rgba[..., :3]
    screen = col + soft * a[..., None] - col * soft
    rgba[..., :3] = col * (1 - k) + screen * k
    return rgba


def patch(rgb, x0, y0, w, h):
    """Background pixels under a cel (edges clamped)."""
    ys = np.clip(np.arange(y0, y0 + h), 0, rgb.shape[0] - 1)
    xs = np.clip(np.arange(x0, x0 + w), 0, rgb.shape[1] - 1)
    return rgb[ys[:, None], xs[None, :]]


def glow(rgb, x, y, radius, color, strength, screen=True):
    h, w = rgb.shape[:2]
    x0, x1 = max(0, int(x - radius * 2)), min(w, int(x + radius * 2))
    y0, y1 = max(0, int(y - radius * 2)), min(h, int(y + radius * 2))
    if x1 <= x0 or y1 <= y0:
        return rgb
    xs, ys = np.meshgrid(np.arange(x0, x1) - x, np.arange(y0, y1) - y)
    g = (np.exp(-(xs * xs + ys * ys) / (radius * radius * 0.7)) * strength).astype(np.float32)[..., None]
    c = np.asarray(color, np.float32) * g
    sub = rgb[y0:y1, x0:x1]
    if screen:
        sub[:] = 1 - (1 - sub) * (1 - np.clip(c, 0, 1))
    else:
        sub += c
    return rgb


def screen(rgb, add):
    return 1 - (1 - rgb) * (1 - np.clip(add, 0, 1))


def mask_by(rgba, x0, y0, mask):
    """Keep only the parts of a positioned cel that lie inside a frame-size mask."""
    H, W = mask.shape[:2]
    h, w = rgba.shape[:2]
    x0, y0 = int(x0), int(y0)
    ax, ay = max(x0, 0), max(y0, 0)
    bx, by = min(x0 + w, W), min(y0 + h, H)
    out = np.zeros_like(rgba)
    if bx > ax and by > ay:
        out[ay - y0:by - y0, ax - x0:bx - x0] = (rgba[ay - y0:by - y0, ax - x0:bx - x0]
                                                 * mask[ay:by, ax:bx][..., None])
    return out
