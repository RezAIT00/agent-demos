"""Hand-drawn effects: dust in a light shaft, breath in cold air, speed lines,
glints, little marks of surprise.  Every shape is drawn, none are simulated."""
import math

import cv2
import numpy as np

from . import brush as br
from .cel import Cel, blob, ellipse_pts
from .core import blur, catmull, fbm, hexc, new_layer, over, smooth
from .config import H, W


class Motes:
    """Dust and pollen turning in the air: each mote has its own size, shape,
    path and glimmer."""

    def __init__(self, n, region, seed, color="#f4ecff", size=(1.2, 3.4), drift=(6.0, -3.0), wobble=7.0):
        g = np.random.default_rng(seed)
        x0, y0, x1, y1 = region
        self.p = np.stack([g.uniform(x0, x1, n), g.uniform(y0, y1, n)], 1)
        self.r = g.uniform(size[0], size[1], n) * (1 + (g.random(n) > 0.92) * 1.2)
        self.v = np.stack([drift[0] * g.uniform(0.2, 1.4, n), drift[1] * g.uniform(0.2, 1.5, n)], 1)
        self.phase = g.uniform(0, 6.28, n)
        self.freq = g.uniform(0.35, 1.2, n)
        self.sq = g.uniform(0.45, 1.0, n)
        self.ang = g.uniform(0, 3.14, n)
        self.wobble = wobble
        self.color = hexc(color)
        self.region = region

    def draw(self, rgb, t, alpha=1.0, mask=None):
        x0, y0, x1, y1 = self.region
        layer = np.zeros(rgb.shape[:2], np.float32)
        pos = self.p + self.v * t
        pos[:, 0] += np.sin(self.phase + t * self.freq * 2.1) * self.wobble
        pos[:, 1] += np.cos(self.phase * 1.7 + t * self.freq * 1.6) * self.wobble * 0.7
        pos[:, 0] = x0 + (pos[:, 0] - x0) % (x1 - x0)
        pos[:, 1] = y0 + (pos[:, 1] - y0) % (y1 - y0)
        glim = 0.55 + 0.45 * np.sin(self.phase * 3 + t * self.freq * 3.1)
        for (x, y), r, sq, a, gl in zip(pos, self.r, self.sq, self.ang, glim):
            cv2.ellipse(layer, (int(x * 16), int(y * 16)), (int(r * 16), int(r * sq * 16)), math.degrees(a), 0, 360,
                        float(gl), -1, cv2.LINE_AA, 4)
        soft = blur(layer, 2.6)
        a = np.clip(layer * 0.75 + soft * 1.1, 0, 1) * alpha
        if mask is not None:
            a = a * mask
        rgb += (self.color - rgb) * a[..., None] * 0.9
        return rgb


def breath(rgb, x, y, age, direction=(1.0, 0.15), size=1.0, seed=3, color="#dcd8f4"):
    """A puff of breath, six or seven drawings from the nose to nothing.
    age: 0..1."""
    if age <= 0 or age >= 1:
        return rgb
    g = np.random.default_rng(seed)
    d = np.asarray(direction, np.float64)
    d /= np.linalg.norm(d)
    n = np.array([-d[1], d[0]])
    reach = (26 + 150 * (1 - (1 - age) ** 2)) * size
    layer = new_layer(*rgb.shape[:2])
    dabs = br.Dabs()
    for i in range(11):
        f = (i / 10.0) ** 0.8
        off = g.normal(0, 0.16)
        c = np.array([x, y]) + d * reach * (0.25 + 0.75 * f) * (0.55 + 0.45 * age) + n * off * reach * (0.35 + f)
        r = (7 + 30 * f * (0.35 + age) * g.uniform(0.6, 1.25)) * size
        op = 0.34 * (1 - age) ** 1.2 * (1 - 0.45 * abs(f - 0.55))
        dabs.add([c[0]], [c[1] - age * 20 * f], r, r * g.uniform(0.62, 0.85), hexc(color), angle=g.uniform(-0.3, 0.3),
                 opacity=op, shape=br.BLOB, hard=0.45, seed=g.random(), extra=5)
    dabs.paint(layer)
    over(rgb, layer)
    return rgb


def speed_lines(rgb, center, direction, seed, n=60, length=(120, 620), width=(2.0, 9.0), color="#ffffff",
                alpha=0.75, clear=260.0, spread=None):
    """Drawn speed lines.  direction None = focus lines converging on center."""
    g = np.random.default_rng(seed)
    cel = Cel(0, 0, rgb.shape[1], rgb.shape[0], ss=1)
    col = hexc(color)
    h, w = rgb.shape[:2]
    cx, cy = center
    for i in range(n):
        L = g.uniform(*length)
        wd = g.uniform(*width)
        if direction is None:
            a = g.uniform(0, 2 * math.pi)
            r0 = clear * g.uniform(1.0, 2.1)
            d = np.array([math.cos(a), math.sin(a)])
            p0 = np.array([cx, cy]) + d * r0 * np.array([1.25, 0.85])
            p1 = p0 + d * L * 1.4
            cel.stroke_var(np.linspace(p0, p1, 7), np.linspace(0.2, wd, 7), col, alpha * g.uniform(0.45, 1.0))
        else:
            d = np.asarray(direction, np.float64)
            d /= np.linalg.norm(d)
            nrm = np.array([-d[1], d[0]])
            span = spread or max(w, h) * 0.75
            side = g.uniform(-span, span)
            if abs(side) < clear:
                side = math.copysign(clear + g.uniform(0, clear * 0.6), side)
            along = g.uniform(-span * 1.1, span * 1.1)
            p0 = np.array([cx, cy]) + nrm * side + d * along
            p1 = p0 + d * L
            ws = np.sin(np.linspace(0.04, math.pi - 0.25, 9)) ** 0.8 * wd
            cel.stroke_var(np.linspace(p0, p1, 9), ws, col, alpha * g.uniform(0.35, 1.0))
    over(rgb, cel.rgba())
    return rgb


def glint(cel, x, y, r, ang=0.0, color=(1, 1, 1), alpha=1.0):
    """A four-pointed twinkle."""
    pts = []
    for k in range(8):
        a = ang + k * math.pi / 4
        rr = r if k % 2 == 0 else r * 0.13
        pts.append((x + math.cos(a) * rr, y + math.sin(a) * rr))
    cel.fill(np.array(pts), color, alpha)


def surprise_marks(cel, x, y, s, line, alpha=1.0, flip=1):
    """The three short strokes that spring from a startled head."""
    for a, l in ((-2.35, 0.9), (-1.85, 1.15), (-1.35, 0.85)):
        a = a if flip > 0 else math.pi - a
        d = np.array([math.cos(a), math.sin(a)])
        p0 = np.array([x, y]) + d * s * 0.5
        p1 = p0 + d * s * 0.55 * l
        cel.stroke_var(np.linspace(p0, p1, 8), np.linspace(s * 0.03, s * 0.12, 8), line, alpha)


def sweat_drop(cel, x, y, s, line):
    pts = blob([(x, y - s), (x + s * 0.34, y - s * 0.2), (x + s * 0.55, y + s * 0.4), (x, y + s * 0.78),
                (x - s * 0.55, y + s * 0.4), (x - s * 0.34, y - s * 0.2)])
    cel.fill(pts, hexc("#cfe4ff"), 0.95)
    cel.dot(x - s * 0.18, y + s * 0.22, s * 0.15, (1, 1, 1))
    cel.ink(pts, max(1.4, s * 0.09), line, closed=True)


def light_shaft(h, w, poly, seed, color="#b9b2ea", strength=0.22, sigma=38.0, streak_angle=0.8):
    """A soft beam, brushed along its own direction.  Returns premultiplied
    colour to be screened over the picture."""
    m = np.zeros((h, w), np.float32)
    cv2.fillPoly(m, [np.asarray(poly, np.int32)], 1.0)
    m = blur(m, sigma)
    big = int(math.hypot(h, w)) + 4
    streak = fbm(big, big, 46, seed, 3, cell_y=620).astype(np.float32)
    M = cv2.getRotationMatrix2D((big / 2, big / 2), math.degrees(streak_angle), 1.0)
    M[0, 2] -= (big - w) / 2
    M[1, 2] -= (big - h) / 2
    streak = cv2.warpAffine(streak, M, (w, h), borderMode=cv2.BORDER_REFLECT)
    a = m * np.clip(0.35 + 1.4 * (streak - 0.28), 0, 1.3) * strength
    return (a[..., None] * hexc(color)).astype(np.float32)


def screen_add(rgb, light, amount=1.0):
    rgb[...] = 1.0 - (1.0 - rgb) * (1.0 - light * amount)
    return rgb
