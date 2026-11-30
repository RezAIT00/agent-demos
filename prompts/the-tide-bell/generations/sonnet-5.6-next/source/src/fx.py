"""fx.py - hand-drawn effects: droplets / spray with smear, ripples on a plane, bubbles.
Every droplet and bubble is an individually drawn, individually seeded mark (never a particle blob)."""
import math
import numpy as np
from core import *


class Spray:
    """a burst of droplets thrown from an origin. positions are analytic so any frame renders alone."""

    def __init__(self, seed, n, origin, ang_range, speed, size, t0, life=(0.5, 1.1), g=1400.0, spread=0.0, ox_spread=0.0):
        rs = RS(seed)
        self.t0 = t0
        self.g = g
        self.items = []
        for i in range(n):
            a = math.radians(rs.uniform(*ang_range))
            sp = rs.uniform(*speed) * (0.55 + 0.45 * rs.rand())
            o = np.array([origin[0] + rs.randn() * ox_spread, origin[1] + rs.randn() * ox_spread * 0.5])
            self.items.append(dict(o=o, v=np.array([math.cos(a) * sp, math.sin(a) * sp]), r=rs.uniform(*size) * (0.4 + rs.rand() ** 2 * 1.4),
                                   life=rs.uniform(*life), delay=rs.uniform(0, spread), shape=rs.randint(3), tilt=rs.uniform(-0.4, 0.4)))

    def pos(self, it, t):
        tau = t - self.t0 - it['delay']
        if tau < 0 or tau > it['life']:
            return None
        p = it['o'] + it['v'] * tau + np.array([0, 0.5 * self.g * tau * tau])
        v = it['v'] + np.array([0, self.g * tau])
        return p, v, tau / it['life']

    def draw(self, ctx, t, col=(0.86, 0.97, 0.97), outline=(0.12, 0.25, 0.3), smear=0.018):
        for it in self.items:
            r = self.pos(it, t)
            if r is None:
                continue
            p, v, u = r
            sp = float(np.hypot(*v))
            ang = math.atan2(v[1], v[0])
            rad = it['r'] * (1 - 0.35 * u)
            L = rad * (1.0 + min(sp * smear, 6.0) * (0.7 if it['shape'] else 1.0))
            a = (1.0 - u ** 3)
            ctx.save()
            ctx.translate(p[0], p[1])
            ctx.rotate(ang)
            # teardrop pointing backwards (smear), round head forward
            n = 14
            pts = []
            for k in range(n):
                th = 2 * math.pi * k / n
                x = math.cos(th) * (L if math.cos(th) < 0 else rad)
                y = math.sin(th) * rad * (0.8 if it['shape'] == 2 else 1.0)
                if math.cos(th) < 0:
                    y *= (1 + math.cos(th)) ** 0.6 * 0.9 + 0.1
                pts.append((x, y))
            ctx.set_source_rgba(col[0], col[1], col[2], 0.92 * a)
            poly_path(ctx, np.array(pts), True)
            ctx.fill()
            if rad > 2.6:
                ctx.set_source_rgba(outline[0], outline[1], outline[2], 0.55 * a)
                ctx.set_line_width(max(0.8, rad * 0.18))
                poly_path(ctx, np.array(pts), True)
                ctx.stroke()
                ctx.set_source_rgba(1, 1, 1, 0.95 * a)
                ctx.arc(rad * 0.25, -rad * 0.32, rad * 0.27, 0, 2 * math.pi)
                ctx.fill()
            ctx.restore()


def plane_rings(ctx, cx, cy, radii, alphas, aspect=0.22, wid=3.0, col_hi=(0.82, 0.96, 0.95), col_lo=(0.03, 0.12, 0.16), seed=1, widths=None):
    """hand-flicked ripple rings on a horizontal plane seen at a low angle (ellipses)."""
    for ri, (r, a) in enumerate(zip(radii, alphas)):
        if a <= 0.01 or r < 2:
            continue
        rs = RS(seed * 97 + ri * 31)
        n = 160
        th = np.linspace(0, 2 * math.pi, n, endpoint=False)
        wob = 1 + 0.03 * np.sin(th * 3 + ri) + 0.02 * np.sin(th * 5 + 2 * ri)
        xs = cx + r * wob * np.cos(th)
        ys = cy + r * aspect * wob * np.sin(th)
        i = 0
        while i < n:
            L = rs.randint(8, 22)
            gap = rs.randint(2, 6)
            idx = np.arange(i, min(i + L, n))
            i += L + gap
            if len(idx) < 3:
                continue
            seg = np.stack([xs[idx], ys[idx]], 1)
            front = float(np.mean(np.sin(th[idx])))
            w = (widths[ri] if widths else wid) * (0.6 + 0.6 * (front * 0.5 + 0.5)) * (0.7 + 0.5 * rs.rand())
            wt = w * taper(len(seg), 0.3, 0.3, 0.08)
            ink_poly(ctx, seg + np.array([0, w * 0.9]), wt * 0.9, col_lo, alpha=a * 0.7)
            ink_poly(ctx, seg, wt, col_hi, alpha=a * (0.55 + 0.45 * (front * 0.5 + 0.5)))


def bubble(ctx, x, y, r, rs, alpha=1.0, tint=(0.75, 0.95, 0.98), dark=(0.04, 0.16, 0.22)):
    """one hand-drawn bubble: thin broken outline, soft inner tint, crescent glint, tiny sparkle."""
    ctx.set_source_rgba(tint[0], tint[1], tint[2], 0.10 * alpha)
    ctx.arc(x, y, r, 0, 2 * math.pi)
    ctx.fill()
    n = 20
    th = np.linspace(0, 2 * math.pi, n + 1) + rs.uniform(0, 6.28)
    rr = r * (1 + 0.04 * rs.randn(n + 1))
    pts = np.stack([x + rr * np.cos(th), y + rr * 0.96 * np.sin(th)], 1)
    # outline in two arcs with a gap (line broken by the highlight)
    cut = rs.randint(2, 5)
    w = max(0.9, r * 0.10)
    ink_poly(ctx, pts[:n - cut], w * taper(n - cut, 0.15, 0.15, 0.3), dark, alpha=0.55 * alpha)
    ink_poly(ctx, pts[1:n - cut] + np.array([0.5, 0.5]), w * 0.7 * taper(n - cut - 1, 0.2, 0.2, 0.2), tint, alpha=0.85 * alpha)
    # crescent glint
    gl = np.array([(x + r * 0.62 * math.cos(t), y + r * 0.62 * math.sin(t)) for t in np.linspace(math.pi * 1.05, math.pi * 1.55, 8)])
    ink_poly(ctx, gl, r * 0.16 * taper(8, 0.3, 0.3, 0.2), (1, 1, 1), alpha=0.95 * alpha)
    ctx.set_source_rgba(1, 1, 1, 0.9 * alpha)
    ctx.arc(x + r * 0.35, y + r * 0.38, max(0.6, r * 0.09), 0, 2 * math.pi)
    ctx.fill()


class BubbleStream:
    def __init__(self, seed, x0, y0, n, rise=170.0, spread=26.0, size=(3, 11), t0=0.0, dur=4.0, sway=14.0, y_top=None):
        rs = RS(seed)
        self.items = []
        for i in range(n):
            self.items.append(dict(x=x0 + rs.randn() * spread, y=y0 + rs.uniform(0, 30), r=rs.uniform(*size) * (0.5 + rs.rand() ** 2),
                                   delay=rs.uniform(0, dur), sp=rise * rs.uniform(0.7, 1.3), ph=rs.uniform(0, 6.28), sw=sway * rs.uniform(0.4, 1.2), sd=rs.randint(1 << 20)))
        self.t0, self.y_top, self.dur = t0, y_top, dur

    def draw(self, ctx, t, alpha=1.0, **kw):
        for it in self.items:
            tau = t - self.t0 - it['delay']
            if tau < 0:
                continue
            tau = tau % (self.dur + 2.0) if self.dur > 0 else tau
            y = it['y'] - it['sp'] * tau
            if self.y_top is not None and y < self.y_top:
                continue
            x = it['x'] + it['sw'] * math.sin(tau * 2.4 + it['ph'])
            r = it['r'] * (1 + 0.04 * tau)
            bubble(ctx, x, y, r, RS(it['sd']), alpha=alpha, **kw)


def dust_motes(ctx, t, box, n=60, seed=5, col=(0.8, 0.95, 0.95), amp=0.6):
    """slow hand-drawn specks drifting in the light shafts."""
    rs = RS(seed)
    x0, y0, x1, y1 = box
    for i in range(n):
        bx, by = rs.uniform(x0, x1), rs.uniform(y0, y1)
        sp = rs.uniform(4, 12)
        ph = rs.uniform(0, 6.28)
        x = bx + 12 * math.sin(t * 0.5 + ph)
        y = (by + sp * t * 0.6) % (y1 - y0) + y0
        r = rs.uniform(0.8, 2.4)
        tw = 0.5 + 0.5 * math.sin(t * 1.3 + ph * 2)
        ctx.set_source_rgba(col[0], col[1], col[2], amp * tw * rs.uniform(0.3, 0.9))
        ctx.arc(x, y, r, 0, 2 * math.pi)
        ctx.fill()
