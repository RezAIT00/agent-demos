"""Akatombo.  Every one is built from its own measurements: body length, red,
wing droop and beat.  Wings are drawn, flashed or smeared a drawing at a time."""
import math

import numpy as np

from .core import catmull, hexc

REDS = (("#e23a1a", "#8c1612", "#ff8a4a"), ("#d4261c", "#7a0e18", "#ff6a40"), ("#f0541c", "#a02812", "#ffa254"),
        ("#c0201e", "#6a0a1c", "#f25a46"), ("#e8661e", "#9c3a14", "#ffb45a"))


class Fly:
    __slots__ = ("cols", "tail", "thick", "span", "sweep", "beat", "phase", "eye", "bend", "lead")

    def __init__(self, seed):
        g = np.random.default_rng(seed)
        self.cols = tuple(hexc(c) for c in REDS[int(g.integers(len(REDS)))])
        self.tail = g.uniform(0.54, 0.68)
        self.thick = g.uniform(0.80, 1.25)
        self.span = g.uniform(0.80, 1.00)
        self.sweep = g.uniform(-0.08, 0.22)
        self.beat = g.uniform(0.7, 1.35)
        self.phase = g.uniform(0, 4)
        self.eye = g.uniform(0.9, 1.2)
        self.bend = g.normal(0, 0.07)
        self.lead = g.uniform(0.15, 0.4)


def draw(cel, fly, x, y, size, heading, drawing, tilt=0.55, haze=None, fog=0.0, flash_bias=0.0, alpha=1.0):
    """size: body length in pixels.  heading: screen angle of the nose.
    drawing: which animation drawing (the wings change on every one).
    tilt: how much of the wing plane we see (0 edge-on .. 1 from above)."""
    c, s = math.cos(heading), math.sin(heading)
    fwd = np.array((c, s))
    side = np.array((-s, c))
    p = np.array((x, y), np.float64)
    ctx_col = lambda col: col if fog <= 0 else col * (1 - fog) + haze * fog
    red, dark, hi = (ctx_col(v) for v in fly.cols)
    ink = ctx_col(hexc("#3c0c14"))
    state = int(drawing * fly.beat + fly.phase) % 4          # up, level, down, smear
    lift = (0.55, 0.05, -0.50, 0.1)[state]
    flash = flash_bias > 0.5

    def wing(s_, rear):
        root = p + fwd * size * (0.10 if not rear else -0.015)
        reach = size * fly.span * (1.0 if not rear else 0.93)
        out = side * s_ * tilt + np.array((0.0, -lift))
        n = np.linalg.norm(out)
        if n < 0.25:
            out = np.array((0.0, -1.0 if lift >= 0 else 1.0))
            n = 1.0
        short = min(1.0, 0.45 + n * 0.7)
        out = out / n
        tip = root + out * reach * short + fwd * reach * (fly.sweep - (0.22 if rear else -0.04))
        mid = root + (tip - root) * 0.55
        chord = np.array((-(tip - root)[1], (tip - root)[0]))
        chord /= np.linalg.norm(chord) + 1e-9
        if np.dot(chord, fwd) < 0:
            chord = -chord
        w = size * (0.115 if not rear else 0.145)
        pts = catmull(np.array([root, mid + chord * w * 0.75, tip + chord * w * 0.35, tip - chord * w * 0.35,
                                mid - chord * w * 0.95, root - chord * w * 0.3]), True, 6)
        return root, tip, mid, chord, w, pts

    def paint_wings(order):
        for s_, rear in order:
            root, tip, mid, chord, w, pts = wing(s_, rear)
            col = ctx_col(hexc("#fffdf0" if flash else "#cfe4fa"))
            a = (0.88 if flash else 0.32) * alpha
            if size < 15:
                cel.stroke_var(np.array([root, mid, tip]), [0.9, max(1.6, size * 0.28), 0.7], ink, 0.30 * alpha)
                cel.stroke_var(np.array([root, mid, tip]), [0.5, max(1.0, size * 0.18), 0.4], col, min(1.0, a + 0.3))
                continue
            cel.fill(pts, col, a)
            if state == 3:
                # a smear drawing: the wing's whole sweep, very faint
                for k in (-1, 1):
                    cel.fill(pts + np.array((0.0, k * size * 0.22)), col, a * 0.45)
            if size > 15:
                cel.stroke_var(np.array([root, mid + chord * w * 0.62, tip + chord * w * 0.2]),
                               max(0.6, size * 0.018), ink, 0.55 * alpha)
                cel.stroke_var(np.array([root, mid - chord * w * 0.2, tip - chord * w * 0.1]), max(0.5, size * 0.01), ink,
                               0.30 * alpha)
                stig = root + (tip - root) * 0.82 + chord * w * 0.38
                cel.dot(stig[0], stig[1], max(0.7, size * 0.04), ctx_col(hexc("#8a1c1c")), alpha=0.85 * alpha,
                        ry=max(0.5, size * 0.018), ang=math.atan2(tip[1] - root[1], tip[0] - root[0]))
            if size > 22:
                cel.ink(pts, max(0.7, size * 0.016), ink, closed=True, alpha=0.5 * alpha, seed=int(fly.phase * 100))
            if flash and size > 12:
                g0 = root + (tip - root) * fly.lead
                cel.stroke_var(np.array([g0, root + (tip - root) * 0.7]), [0.4, max(0.8, size * 0.04)],
                               ctx_col(hexc("#ffffff")), 0.9 * alpha)

    # far pair, body, near pair
    paint_wings(((-1, True), (-1, False)))
    nose = p + fwd * size * 0.30
    waist = p - fwd * size * 0.02
    end = p - fwd * size * fly.tail + side * size * fly.bend + np.array((0.0, size * 0.05))
    th = size * 0.115 * fly.thick
    tail = catmull(np.array([waist, (waist + end) / 2 + side * size * fly.bend * 0.4, end]), False, 8)
    widths = np.linspace(th * 1.15, th * 0.6, len(tail))
    cel.stroke_var(tail, widths + max(0.9, size * 0.03), ink, alpha)
    cel.stroke_var(tail, np.maximum(0.8, widths), red, alpha)
    if size > 14:
        cel.stroke_var(tail + np.array((0.0, -th * 0.22)), widths * 0.30, hi, alpha)
        for k in range(2, len(tail) - 1, 3):
            d = tail[k + 1] - tail[k - 1]
            d /= np.linalg.norm(d) + 1e-9
            nrm = np.array((-d[1], d[0])) * widths[k] * 0.5
            cel.stroke_var(np.array([tail[k] - nrm, tail[k] + nrm]), max(0.5, size * 0.015), dark, alpha)
    cel.dot(waist[0] + fwd[0] * size * 0.09, waist[1] + fwd[1] * size * 0.09, max(0.9, size * 0.15), ink, ry=max(0.8, th * 1.05),
            ang=heading, alpha=alpha)
    cel.dot(waist[0] + fwd[0] * size * 0.09, waist[1] + fwd[1] * size * 0.09, max(0.6, size * 0.125), dark,
            ry=max(0.5, th * 0.82), ang=heading, alpha=alpha)
    cel.dot(nose[0], nose[1], max(0.9, th * 1.0 * fly.eye), ink, alpha=alpha)
    if size > 14:
        for s_ in (-1, 1):
            e = nose + side * s_ * th * 0.52 + fwd * size * 0.01
            cel.dot(e[0], e[1], th * 0.62 * fly.eye, red, alpha=alpha)
            cel.dot(e[0] + size * 0.008, e[1] - size * 0.018, th * 0.2, ctx_col(hexc("#ffe0c8")), alpha=alpha)
    else:
        cel.dot(nose[0], nose[1], max(0.6, th * 0.7), red, alpha=alpha)
    paint_wings(((1, True), (1, False)))
