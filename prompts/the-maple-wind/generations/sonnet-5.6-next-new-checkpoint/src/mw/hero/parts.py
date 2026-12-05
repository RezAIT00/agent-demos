"""Body parts as an inbetweener would draw them: closed brush-clean shapes in a
local space (head-width units, y up), cel-filled, hard-shadowed and inked."""
import math

import numpy as np

from ..cel import add_tufts, blob, curve, feather_ribbon
from ..core import catmull, noise1, resample


class T:
    """Local (units, y up) -> frame pixels, with mirroring, tilt and squash."""

    def __init__(self, ox, oy, U, ang=0.0, flip=1, sx=1.0, sy=1.0, pivot=(0.0, 0.0)):
        self.ox, self.oy, self.U = ox, oy, U
        self.ang, self.flip, self.sx, self.sy = ang, flip, sx, sy
        self.pivot = np.array(pivot, np.float64)

    def __call__(self, pts):
        P = np.atleast_2d(np.asarray(pts, np.float64)) - self.pivot
        P = P * (self.sx * self.flip, self.sy)
        c, s = math.cos(self.ang), math.sin(self.ang)
        x = P[:, 0] * c - P[:, 1] * s + self.pivot[0] * self.flip
        y = P[:, 0] * s + P[:, 1] * c + self.pivot[1]
        return np.stack([self.ox + x * self.U, self.oy - y * self.U], axis=1)

    def pt(self, x, y):
        return self([(x, y)])[0]

    def shift(self, dx, dy):
        o = self.pt(dx, dy)
        base = self.pt(0, 0)
        return T(self.ox + o[0] - base[0], self.oy + o[1] - base[1], self.U, self.ang,
                 self.flip, self.sx, self.sy, self.pivot)


class Ink:
    """Shared drawing state for one character cel."""

    def __init__(self, cel, pal, U, light=(-0.45, 0.75), lw=3.0, seed=0, wind=(0.0, 0.0)):
        self.cel, self.pal, self.U = cel, pal, U
        self.light, self.lw, self.seed = light, lw, seed
        self.wind = wind

    def shade_off(self, amt):
        l = np.array([self.light[0], -self.light[1]], np.float64)
        l /= np.linalg.norm(l) + 1e-9
        return l * amt * self.U


def tufted(ink, outline, tufts, T_, jit=0.0):
    """tufts: (local anchor, length, base, slant)"""
    lst = []
    for (a, ln, base, sl) in tufts:
        p = T_.pt(*a)
        lst.append((p, ln * ink.U * (1 + jit * noise1(a[0] * 7.1 + a[1] * 3.3 + ink.seed * 0.37, 5)), base * ink.U, sl))
    return add_tufts(outline, lst, step=max(1.0, ink.U / 100.0))


def part(ink, outline, color, shade, patches=(), shade_amt=0.16, line=True, lw=1.0,
         casts=(), details=(), line_open=None):
    """outline: frame polyline.  patches: (polygon, colour, shade colour).
    casts: polygons of cast shadow."""
    cel = ink.cel
    off = ink.shade_off(shade_amt)
    cel.fill(outline, color)
    with cel.clip(outline):
        for poly, col, _ in patches:
            cel.fill(poly, col)
        # form shadow, per colour region
        cel.crescent(outline, off[0], off[1], shade)
        for poly, _, scol in patches:
            with cel.clip(poly):
                cel.crescent(outline, off[0], off[1], scol)
        for c in casts:
            cel.fill(c, shade)
            for poly, _, scol in patches:
                with cel.clip(poly):
                    cel.fill(c, scol)
        for fn in details:
            fn()
    if line:
        if line_open is not None:
            a, b = line_open
            P = resample(outline, 2.0, closed=True)
            n = len(P)
            i0, i1 = int(a * n), int(b * n)
            idx = np.arange(i0, i1 if i1 > i0 else i1 + n) % n
            cel.ink(P[idx], ink.lw * lw, ink.pal.line, light=ink.light, seed=ink.seed, taper=(0.12, 0.12))
        else:
            cel.ink(outline, ink.lw * lw, ink.pal.line, closed=True, light=ink.light, seed=ink.seed)


def smooth_closed(pts, T_, samples=12):
    return T_(blob(pts, samples))


def capsule_outline(spine, radii, samples=24):
    """Rounded limb around a spine (frame coords)."""
    S = catmull(spine, samples=samples)
    n = len(S)
    r = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(radii)), radii)
    d = np.gradient(S, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
    nr = np.stack([-d[:, 1], d[:, 0]], axis=1)
    left = S + nr * r[:, None]
    right = S - nr * r[:, None]

    def cap(center, direction, radius):
        a0 = math.atan2(direction[1], direction[0])
        ang = np.linspace(a0 + math.pi / 2, a0 - math.pi / 2, 12)
        return np.stack([center[0] + np.cos(ang) * radius, center[1] + np.sin(ang) * radius], 1)

    end = cap(S[-1], d[-1], r[-1])
    start = cap(S[0], -d[0], r[0])
    return np.vstack([left, end, right[::-1], start]), S, nr, r


def limb(ink, T_, spine, radii, outer=None, inner=None, inner_side=1, shade_amt=0.1, lw=0.95,
         open_root=0.0):
    """A leg or arm: fur-coloured outside, pale inside."""
    p = ink.pal
    outer = outer if outer is not None else p.fur
    sp = T_(spine)
    ol, S, nr, r = capsule_outline(sp, np.asarray(radii) * ink.U)
    patches = []
    if inner is not None:
        side = inner_side * T_.flip
        m = len(S)
        edge = 0.34 + 0.5 * np.clip((np.linspace(0, 1, m) - 0.75) * -3 + 0.0, 0, 1) * 0.7
        band = np.vstack([S + nr * (r * edge * side)[:, None], (S + nr * (r * 1.5 * side)[:, None])[::-1]])
        patches.append((band, inner, p.belly_sh))
    line_open = None
    part(ink, ol, outer, p.fur_sh, patches=patches, shade_amt=shade_amt, lw=lw, line=open_root <= 0)
    if open_root > 0:
        # leave the line off where the limb grows out of the body
        n = len(S)
        i0 = int(open_root * n)
        left = (S + nr * r[:, None])[i0:]
        right = (S - nr * r[:, None])[i0:]
        end_ang = math.atan2(*(S[-1] - S[-3])[::-1])
        ang = np.linspace(end_ang + math.pi / 2, end_ang - math.pi / 2, 12)
        cap = np.stack([S[-1, 0] + np.cos(ang) * r[-1], S[-1, 1] + np.sin(ang) * r[-1]], 1)
        path = np.vstack([left, cap, right[::-1]])
        ink.cel.ink(path, ink.lw * lw, p.line, light=ink.light, seed=ink.seed, taper=(0.2, 0.2))
    return S


def paw(ink, center, size, angle, spread=0.0, fingers=4, color=None, back=False):
    """A tiny pink hand.  angle: direction the fingers point (frame radians, y down)."""
    p = ink.pal
    cel = ink.cel
    color = color or p.paw
    c = np.asarray(center, np.float64)
    R = size * ink.U
    th = np.linspace(-math.pi, math.pi, 160)
    r = np.full(len(th), 0.62)
    fan = 1.05 + 0.75 * spread
    angs = np.linspace(-fan, fan, fingers) * 0.78
    for i, a in enumerate(angs):
        d = np.angle(np.exp(1j * (th - a)))
        ln = (0.46 + 0.30 * spread) * (1.0 - 0.16 * abs(i - (fingers - 1) / 2) / fingers)
        r = np.maximum(r, 0.62 + ln * np.exp(-(d / (0.17 + 0.02 * (1 - spread))) ** 2 * 1.0))
    pts = np.stack([np.cos(th + angle) * r * R, np.sin(th + angle) * r * R], 1) + c
    cel.fill(pts, color)
    off = ink.shade_off(size * 0.35)
    cel.crescent(pts, off[0], off[1], p.paw_sh)
    cel.ink(pts, ink.lw * 0.72, p.line, closed=True, seed=ink.seed + 7)
    for k in range(fingers - 1):
        a = (angs[k] + angs[k + 1]) / 2 + angle
        a0 = c + np.array([math.cos(a), math.sin(a)]) * R * 0.34
        a1 = c + np.array([math.cos(a), math.sin(a)]) * R * (0.70 + 0.1 * spread)
        cel.stroke_var(np.linspace(a0, a1, 6), np.linspace(0.3, ink.lw * 0.6, 6), p.line)
    # claws
    for i, a in enumerate(angs):
        a2 = a + angle
        ln = (0.46 + 0.30 * spread) * (1.0 - 0.16 * abs(i - (fingers - 1) / 2) / fingers)
        s = c + np.array([math.cos(a2), math.sin(a2)]) * R * (0.60 + ln)
        e = s + np.array([math.cos(a2 + 0.45), math.sin(a2 + 0.45)]) * R * 0.17
        cel.stroke_var(np.linspace(s, e, 5), np.linspace(ink.lw * 0.7, 0.2, 5), p.line)


def tail(ink, T_, spine, widths, seed=11, flat=1.0, underside=False, lag=0.0, streak=True):
    """The flat feathery tail.  spine in local units from root to tip."""
    p = ink.pal
    cel = ink.cel
    sp = np.asarray(spine, np.float64).copy()
    wx, wy = ink.wind
    k = np.linspace(0, 1, len(sp)) ** 1.8
    sp[:, 0] += wx * k * 0.5
    sp[:, 1] += wy * k * 0.5
    S = catmull(T_(sp), samples=24)
    W = np.asarray(widths, np.float64) * ink.U * flat
    ol = feather_ribbon(S, W, seed, tuft_len=0.17 * ink.U, tuft_step=0.20 * ink.U, slant=1.0)
    base = p.memb_under if underside else p.fur
    shade = p.memb_under_sh if underside else p.fur_sh
    off = ink.shade_off(0.17)
    cel.fill(ol, base)
    with cel.clip(ol):
        n = len(S)
        t = np.linspace(0, 1, n)
        wid = np.interp(t, np.linspace(0, 1, len(W)), W)
        d = np.gradient(S, axis=0)
        d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
        nr = np.stack([-d[:, 1], d[:, 0]], 1)
        # darker tip and a pale under-edge
        i0 = int(n * 0.70)
        ks = np.linspace(-1.0, 1.0, 15)
        tg = d[i0]
        saw = np.where(np.arange(15) % 2 == 0, 0.0, 1.0) * (0.55 + 0.45 * np.sin(np.arange(15) * 2.3))
        jag = S[i0] + nr[i0] * (wid[i0] * 0.8 * ks)[:, None] + tg * (wid[i0] * 0.34 * (saw - 0.2 * ks * ks))[:, None]
        tipzone = np.vstack([jag, (S[i0:] - nr[i0:] * wid[i0:, None] * -1.0)[:], (S[i0:] - nr[i0:] * wid[i0:, None])[::-1]])
        tipzone = np.vstack([jag, S[i0:] + nr[i0:] * wid[i0:, None] * 0.9, S[-1:] + d[-1:] * wid[-1] * 1.5,
                             (S[i0:] - nr[i0:] * wid[i0:, None] * 0.9)[::-1]])
        cel.fill(tipzone, p.fur_dk, 0.45 if not underside else 0.18)
        side = -1.0 if (nr[n // 2] @ np.array([off[0], off[1]])) > 0 else 1.0
        edge = np.vstack([S + nr * (wid * 0.20 * side)[:, None], (S + nr * (wid * 0.9 * side)[:, None])[::-1]])
        cel.fill(edge, shade)
        if streak:
            g = np.random.default_rng(seed + 3)
            for i in range(22):
                a = g.uniform(0.06, 0.9)
                v = g.uniform(-0.34, 0.34)
                ln = g.uniform(0.08, 0.17)
                ia, ib = int(a * (n - 1)), int(min(a + ln, 1.0) * (n - 1))
                if ib - ia < 4:
                    continue
                seg = S[ia:ib] + nr[ia:ib] * (wid[ia:ib] * (v * np.linspace(1, 1.25, ib - ia)))[:, None]
                col = p.fur_dk if g.random() < 0.65 else p.fur_hi
                if underside:
                    col = p.memb_under_sh
                cel.ink(seg, ink.lw * 0.8, col, taper=(0.5, 0.5), wobble=0)
        # centre line
        cel.ink(S[int(n * 0.05):int(n * 0.75)], ink.lw * 1.1, p.fur_dk if not underside else p.memb_under_sh,
                taper=(0.2, 0.6), alpha=0.8)
    cel.ink(ol, ink.lw * 0.9, p.line, closed=True, light=ink.light, seed=seed)
    return S


def membrane(ink, T_, pts, edge_from, edge_to, color=None, shade=None, pleats=(), band=True, samples=12,
             shade_amt=0.14):
    """The gliding skin.  pts: closed control polygon in local units; points
    edge_from..edge_to are its free outer edge, which carries a dark fur rim."""
    p = ink.pal
    cel = ink.cel
    color = color or p.memb
    shade = shade or p.memb_sh
    dense = blob(pts, samples)
    ol = T_(dense)
    cel.fill(ol, color)
    off = ink.shade_off(shade_amt)
    cel.crescent(ol, off[0], off[1], shade)
    with cel.clip(ol):
        if band and edge_to > edge_from:
            seg = ol[edge_from * samples: edge_to * samples + 1]
            cel.ink(seg, ink.U * 0.13, p.fur_dk, taper=(0.15, 0.15), wobble=0.1)
        for pl in pleats:
            c = T_(curve(pl, 12))
            cel.ink(c, ink.lw * 0.9, shade, taper=(0.2, 0.7))
    cel.ink(ol, ink.lw * 0.95, p.line, closed=True, light=ink.light, seed=ink.seed + 2)
    return ol


def ruff(T_, cx, cy, rx, ry, teeth=9, depth=0.09):
    """A cast shadow with a locks-of-fur lower edge."""
    th = np.linspace(0, 2 * math.pi, 120, endpoint=False)
    low = np.clip(-np.sin(th), 0, 1)
    # locks of uneven width and length, never a pinked edge
    u = (th / (2 * math.pi)) * teeth
    u = u + 0.16 * np.sin(th * 7.0 + 1.3) + 0.10 * np.sin(th * 13.0)
    saw = np.abs((u * 2) % 1.0 - 0.5) * 2
    uneven = 0.65 + 0.45 * np.abs(np.sin(th * 5.3 + 0.7)) + 0.2 * np.sin(th * 11.0)
    r = 1.0 + depth / max(ry, 1e-3) * low * (saw ** 1.7) * uneven
    return T_(np.stack([cx + np.cos(th) * rx, cy + np.sin(th) * ry * r], 1))


def fur_locks(ink, T_, locks, color=None, w=0.75):
    p = ink.pal
    for pts in locks:
        c = T_(curve(pts, 10))
        ink.cel.ink(c, ink.lw * w, color or p.fur_sh, taper=(0.4, 0.5))
