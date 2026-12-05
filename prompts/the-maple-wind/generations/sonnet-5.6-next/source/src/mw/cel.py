"""Inked cels: supersampled pycairo painting with pressure-varied hand lines."""
import math
from contextlib import contextmanager

import cairo
import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d

from .config import SS
from .core import catmull, normals_of, resample, noise1

LINE = (0.215, 0.13, 0.12)


class Cel:
    """A transparent sheet covering the rectangle (x0, y0, w, h) of the frame.
    Everything is drawn in frame coordinates."""

    def __init__(self, x0, y0, w, h, ss=SS):
        self.x0, self.y0 = int(math.floor(x0)), int(math.floor(y0))
        self.w, self.h = max(1, int(math.ceil(w))), max(1, int(math.ceil(h)))
        self.ss = ss
        self.surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, self.w * ss, self.h * ss)
        self.ctx = cairo.Context(self.surf)
        self.ctx.scale(ss, ss)
        self.ctx.translate(-self.x0, -self.y0)
        self.ctx.set_line_cap(cairo.LINE_CAP_ROUND)
        self.ctx.set_line_join(cairo.LINE_JOIN_ROUND)

    # -------------------------------------------------------------- paths
    def path(self, pts, closed=True, new=True):
        c = self.ctx
        if new:
            c.new_path()
        P = np.asarray(pts, np.float64)
        if len(P) < 2:
            return
        c.move_to(P[0, 0], P[0, 1])
        for x, y in P[1:]:
            c.line_to(x, y)
        if closed:
            c.close_path()

    def fill(self, pts, color, alpha=1.0):
        self.path(pts)
        self.ctx.set_source_rgba(color[0], color[1], color[2], alpha)
        self.ctx.fill()

    def fill_many(self, polys, color, alpha=1.0):
        self.ctx.new_path()
        for p in polys:
            self.path(p, new=False)
        self.ctx.set_source_rgba(color[0], color[1], color[2], alpha)
        self.ctx.fill()

    def fill_grad(self, pts, p0, p1, stops):
        g = cairo.LinearGradient(p0[0], p0[1], p1[0], p1[1])
        for t, col, a in stops:
            g.add_color_stop_rgba(t, col[0], col[1], col[2], a)
        self.path(pts)
        self.ctx.set_source(g)
        self.ctx.fill()

    def radial(self, cx, cy, r, color, alpha, inner=0.0):
        g = cairo.RadialGradient(cx, cy, r * inner, cx, cy, r)
        g.add_color_stop_rgba(0, color[0], color[1], color[2], alpha)
        g.add_color_stop_rgba(1, color[0], color[1], color[2], 0.0)
        self.ctx.new_path()
        self.ctx.arc(cx, cy, r, 0, 2 * math.pi)
        self.ctx.set_source(g)
        self.ctx.fill()

    def dot(self, x, y, rx, color, ry=None, ang=0.0, alpha=1.0):
        c = self.ctx
        c.save()
        c.new_path()
        c.translate(x, y)
        c.rotate(ang)
        c.scale(max(rx, 1e-3), max(ry if ry is not None else rx, 1e-3))
        c.arc(0, 0, 1, 0, 2 * math.pi)
        c.restore()
        c.set_source_rgba(color[0], color[1], color[2], alpha)
        c.fill()

    @contextmanager
    def clip(self, *polys):
        self.ctx.save()
        self.ctx.new_path()
        for p in polys:
            self.path(p, new=False)
        self.ctx.clip()
        try:
            yield
        finally:
            self.ctx.restore()

    def crescent(self, pts, dx, dy, color, alpha=1.0):
        """Hard-edged cel shadow: the part of the shape not covered by itself
        shifted toward the light.  (dx,dy) points toward the light."""
        P = np.asarray(pts, np.float64)
        lo = P.min(0) - 50 - abs(dx) - abs(dy)
        hi = P.max(0) + 50 + abs(dx) + abs(dy)
        c = self.ctx
        with self.clip(P):
            c.new_path()
            c.rectangle(lo[0], lo[1], hi[0] - lo[0], hi[1] - lo[1])
            self.path(P + (dx, dy), new=False)
            c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
            c.set_source_rgba(color[0], color[1], color[2], alpha)
            c.fill()
            c.set_fill_rule(cairo.FILL_RULE_WINDING)

    # -------------------------------------------------------------- lines
    def stroke_var(self, pts, widths, color=LINE, alpha=1.0):
        """A line whose width follows `widths` point by point."""
        P = np.asarray(pts, np.float64)
        if len(P) < 2:
            return
        W = np.broadcast_to(np.asarray(widths, np.float64), (len(P),))
        nrm = normals_of(P)
        hw = np.maximum(W, 0.02)[:, None] * 0.5
        left = P + nrm * hw
        right = P - nrm * hw
        c = self.ctx
        c.new_path()
        c.set_source_rgba(color[0], color[1], color[2], alpha)
        c.set_fill_rule(cairo.FILL_RULE_WINDING)
        # a ribbon of small quads (robust at tight curvature)
        for i in range(len(P) - 1):
            a, b, cc, d = left[i], left[i + 1], right[i + 1], right[i]
            area = ((b[0] - a[0]) * (cc[1] - a[1]) - (b[1] - a[1]) * (cc[0] - a[0]) +
                    (cc[0] - a[0]) * (d[1] - a[1]) - (cc[1] - a[1]) * (d[0] - a[0]))
            quad = (a, b, cc, d) if area >= 0 else (d, cc, b, a)
            c.move_to(quad[0][0], quad[0][1])
            for q in quad[1:]:
                c.line_to(q[0], q[1])
            c.close_path()
        # round joints
        for i in range(len(P)):
            r = hw[i, 0]
            if r > 0.35 and (i % 2 == 0 or i == len(P) - 1):
                c.new_sub_path()
                c.arc(P[i, 0], P[i, 1], r, 0, 2 * math.pi)
        c.fill()

    def ink(self, pts, w=3.0, color=LINE, closed=False, taper=(0.18, 0.25), light=None,
            seed=0, alpha=1.0, min_w=0.18, step=2.2, wobble=0.22):
        """Hand-inked line.  light=(lx,ly) thins the lit side and weighs the shaded side."""
        P = np.asarray(pts, np.float64)
        if len(P) < 2:
            return
        P = resample(P, step, closed=closed)
        if closed:
            P = np.vstack([P, P[:1]])
        n = len(P)
        if n < 2:
            return
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        L = max(s[-1], 1e-6)
        t = s / L
        W = np.full(n, float(w))
        if not closed:
            a, b = taper
            if a > 0:
                W *= min_w + (1 - min_w) * np.clip(t / a, 0, 1) ** 0.65
            if b > 0:
                W *= min_w + (1 - min_w) * np.clip((1 - t) / b, 0, 1) ** 0.65
        if wobble:
            W *= 1 + wobble * noise1(s, seed + 5, 1.0 / 38.0)
        if light is not None:
            nr = normals_of(P, closed=False)
            cen = P.mean(0)
            sign = np.sign(np.sum(nr * (P - cen)))
            nr = nr * (sign if sign != 0 else 1)
            l = np.asarray(light, np.float64)
            l = l / (np.linalg.norm(l) + 1e-9)
            lit = nr @ l
            lit = gaussian_filter1d(lit, 4)
            W *= np.clip(1.02 - 0.42 * lit, 0.52, 1.45)
        self.stroke_var(P, W, color, alpha)

    def line(self, points, w=2.0, color=LINE, taper=(0.3, 0.4), seed=0, alpha=1.0, samples=14):
        """A line through a few control points."""
        P = catmull(points, closed=False, samples=samples)
        self.ink(P, w, color, taper=taper, seed=seed, alpha=alpha, step=1.8)

    # -------------------------------------------------------------- output
    def rgba(self):
        """Premultiplied float RGBA at frame resolution."""
        self.surf.flush()
        h2, w2 = self.h * self.ss, self.w * self.ss
        stride = self.surf.get_stride()
        a = np.frombuffer(self.surf.get_data(), np.uint8).reshape(h2, stride // 4, 4)[:, :w2]
        if self.ss > 1:
            a = cv2.resize(a, (self.w, self.h), interpolation=cv2.INTER_AREA)
        return a[..., [2, 1, 0, 3]].astype(np.float32) / 255.0


# ------------------------------------------------------------------ shapes
def blob(points, samples=14):
    """Smooth closed outline through control points."""
    return catmull(points, closed=True, samples=samples)


def curve(points, samples=14):
    return catmull(points, closed=False, samples=samples)


def ellipse_pts(cx, cy, rx, ry, ang=0.0, n=64):
    t = np.linspace(0, 2 * math.pi, n, endpoint=False)
    c, s = math.cos(ang), math.sin(ang)
    x = np.cos(t) * rx
    y = np.sin(t) * ry
    return np.stack([cx + x * c - y * s, cy + x * s + y * c], axis=1)


def add_tufts(poly, tufts, closed=True, step=2.0):
    """Push little pointed locks of fur out of an outline.
    tufts: list of (anchor_xy, length_px, base_px, slant)  - length along the outward
    normal, slant sweeps the tip along the outline."""
    P = resample(poly, step, closed=closed)
    n = len(P)
    if n < 8:
        return P
    nr = normals_of(P, closed=closed)
    # outward = away from the interior (signed area)
    x, y = P[:, 0], P[:, 1]
    area = np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y)
    nr = nr if area > 0 else -nr
    tang = np.roll(P, -1, axis=0) - np.roll(P, 1, axis=0)
    tang /= np.linalg.norm(tang, axis=1, keepdims=True) + 1e-9
    off = np.zeros_like(P)
    for (ax, ay), length, base, slant in tufts:
        d = np.hypot(P[:, 0] - ax, P[:, 1] - ay)
        i = int(np.argmin(d))
        if d[i] > max(base, length) * 1.6 + 6:
            continue
        half = max(2, int(base / step / 2))
        for k in range(-half, half + 1):
            j = (i + k) % n if closed else min(max(i + k, 0), n - 1)
            u = 1 - abs(k) / (half + 1e-6)
            prof = u ** 1.7
            off[j] += nr[j] * length * prof + tang[j] * slant * length * prof ** 2
    return P + off


def mask_polys(mask, offset=(0, 0), scale=1.0, sigma=2.0, min_area=12):
    """Outline(s) of a boolean raster, smoothed, mapped to frame coordinates."""
    m = (mask > 0).astype(np.uint8)
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in cs:
        if cv2.contourArea(c) < min_area:
            continue
        p = c[:, 0, :].astype(np.float64) + 0.5
        if sigma > 0 and len(p) > 8:
            p = gaussian_filter1d(p, sigma, axis=0, mode="wrap")
        out.append(p * scale + offset)
    out.sort(key=lambda q: -len(q))
    return out


def mask_rings(mask, offset=(0, 0), scale=1.0, sigma=1.6, min_area=10):
    """All rings of a raster region including holes (fill with even-odd)."""
    m = (mask > 0).astype(np.uint8)
    m = cv2.copyMakeBorder(m, 2, 2, 2, 2, cv2.BORDER_CONSTANT)
    cs, _ = cv2.findContours(m, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in cs:
        if cv2.contourArea(c) < min_area:
            continue
        p = c[:, 0, :].astype(np.float64) - 2 + 0.5
        if sigma > 0 and len(p) > 8:
            p = gaussian_filter1d(p, sigma, axis=0, mode="wrap")
        out.append(p * scale + offset)
    return out


def fill_rings(cel, rings, color, alpha=1.0):
    if not rings:
        return
    c = cel.ctx
    c.save()
    c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
    c.new_path()
    for p in rings:
        cel.path(p, new=False)
    c.set_source_rgba(color[0], color[1], color[2], alpha)
    c.fill()
    c.restore()


def feather_ribbon(spine, widths, seed, tuft_len=14.0, tuft_step=16.0, slant=1.1, g=None):
    """Outline of a flat feathery tail: a ribbon around `spine` whose edges break
    into locks of fur swept toward the tip."""
    P = resample(spine, 2.0)
    n = len(P)
    t = np.linspace(0, 1, n)
    w = np.interp(t, np.linspace(0, 1, len(widths)), widths)
    nr = normals_of(P)
    tang = np.gradient(P, axis=0)
    tang /= np.linalg.norm(tang, axis=1, keepdims=True) + 1e-9
    g = g or np.random.default_rng(seed)
    s = arclen_(P)
    sides = []
    for side in (1, -1):
        edge = P + nr * (w * 0.5 * side)[:, None]
        off = np.zeros_like(edge)
        pos = g.uniform(0, tuft_step)
        while pos < s[-1]:
            i = int(np.searchsorted(s, pos))
            i = min(i, n - 1)
            ln = tuft_len * g.uniform(0.5, 1.25) * (0.35 + 0.65 * min(1.0, w[i] / (max(widths) * 0.6 + 1e-6)))
            wid = int(max(3, tuft_step * g.uniform(0.7, 1.2) / 2.0))
            for k in range(-wid, 1):
                j = i + k
                if 0 <= j < n:
                    u = (k + wid) / wid
                    off[j] += nr[j] * side * ln * 0.55 * u ** 1.8 + tang[j] * ln * slant * u ** 2.2
            pos += tuft_step * g.uniform(0.75, 1.35)
        sides.append(edge + off)
    # a rounded end fanned into locks
    d = tang[-1]
    side_dir = nr[-1]
    r = w[-1] * 0.5
    fan = []
    m = 11
    for i in range(m):
        a = (i + 0.5) / m * math.pi
        base = P[-1] + side_dir * math.cos(a) * r + d * math.sin(a) * r * 1.25
        out = (base - P[-1]) / (np.linalg.norm(base - P[-1]) + 1e-9)
        ln = tuft_len * g.uniform(0.35, 1.0) * (1.0 if i % 2 == 0 else 0.15)
        fan.append(base + out * ln * 0.55 + d * ln * 0.55)
    return np.vstack([sides[0], np.array(fan), sides[1][::-1]])


def arclen_(P):
    return np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
