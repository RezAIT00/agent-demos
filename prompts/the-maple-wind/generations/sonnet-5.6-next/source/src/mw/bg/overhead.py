"""The valley floor from far overhead: crowns with long morning shadows, the
river, a patchwork of stubble paddies, thatched roofs.  The sun is low on the
right, so every shadow reaches away to the left."""
import math

import numpy as np

from .. import brush as br
from ..cel import Cel
from ..core import catmull, fbm, hexc, mix, new_layer, over, over_rgba, poly_mask, smooth

W, H = 2400, 2000
SHADOW = hexc("#1c1e56")
SH_DIR = np.array((-0.93, 0.36))          # where shadows fall on the page


def _stamp(img, cel):
    over(img, cel.rgba(), cel.x0, cel.y0)


def river_line():
    pts = [(1980, -80), (1830, 190), (1500, 330), (1330, 540), (1420, 760), (1700, 900), (1720, 1130),
           (1450, 1300), (1130, 1380), (960, 1580), (1030, 1800), (900, 2090)]
    return catmull(np.array(pts, np.float64), False, 24)


def _dist_to(path, x, y):
    out = np.full(len(x), 1e9)
    for i in range(0, len(path), 3):
        out = np.minimum(out, np.hypot(x - path[i, 0], y - path[i, 1]))
    return out


FIELDS = [  # centre, radii, angle of the plots
    ((880, 620), (470, 330), 0.34),
    ((2060, 1400), (330, 420), -0.22),
    ((560, 1640), (330, 220), 0.12),
]
HOUSES = [(905, 640, 74, 46, 0.35), (1030, 575, 62, 40, 0.2), (800, 545, 58, 38, 0.5), (1085, 700, 54, 36, -0.15),
          (2010, 1330, 68, 44, -0.25), (2120, 1440, 56, 38, -0.1)]


def _in_fields(x, y, g_noise=None, grow=1.0):
    inside = np.zeros(len(x), bool)
    for (cx, cy), (rx, ry), a in FIELDS:
        dx, dy = x - cx, y - cy
        c, s = math.cos(a), math.sin(a)
        u = (dx * c + dy * s) / (rx * grow)
        v = (-dx * s + dy * c) / (ry * grow)
        wob = 0.16 * np.sin(np.arctan2(v, u) * 3.0 + cx) + 0.09 * np.sin(np.arctan2(v, u) * 7.0 + cy)
        inside |= np.hypot(u, v) < 1.0 + wob
    return inside


def ground(img, g, seed):
    n1 = fbm(H, W, 330, seed, 4)
    n2 = fbm(H, W, 90, seed + 1, 4)
    base = np.empty((H, W, 3), np.float32)
    base[:] = hexc("#25283e")
    warm = smooth(0.47, 0.66, n1)[..., None]
    base += (hexc("#4a3c34") - base) * warm
    base += ((n2 - 0.5) * 0.16)[..., None]
    img[:] = np.clip(base, 0, 1)
    n = 9000
    px, py = g.uniform(0, W, n), g.uniform(0, H, n)
    col = img[py.astype(int), px.astype(int)] + g.normal(0, 0.035, (n, 1))
    d = br.Dabs()
    d.add(px, py, g.uniform(10, 46, n), g.uniform(3, 10, n), np.clip(col, 0, 1), angle=g.normal(0.2, 0.5, n),
          opacity=g.uniform(0.3, 0.7, n), shape=br.RAGGED, hard=0.35, bristle=0.5, tooth=0.15, g=g)
    d.paint(img)


def meadows(img, g, seed):
    """Pale grass along the river, with pampas heads."""
    path = river_line()
    d = br.Dabs()
    n = 7000
    i = g.integers(0, len(path) - 1, n)
    off = g.normal(0, 78, n)
    tang = np.diff(path, axis=0)
    tang /= np.linalg.norm(tang, axis=1, keepdims=True) + 1e-9
    nr = np.stack([-tang[:, 1], tang[:, 0]], 1)
    p = path[i] + nr[i] * off[:, None] + g.normal(0, 14, (n, 2))
    cols = np.array([hexc(c) for c in ("#93903c", "#b4a448", "#6c7a36", "#c8b45c", "#8c6c34")])
    col = cols[g.integers(0, len(cols), n)]
    d.add(p[:, 0], p[:, 1], g.uniform(9, 30, n), g.uniform(3, 9, n), col, angle=g.normal(0.1, 0.5, n),
          opacity=g.uniform(0.5, 0.95, n), shape=br.RAGGED, hard=0.5, bristle=0.5, g=g)
    m = 1500
    i = g.integers(0, len(path) - 1, m)
    off = g.uniform(46, 105, m) * g.choice((-1.0, 1.0), m)
    p = path[i] + nr[i] * off[:, None] + g.normal(0, 9, (m, 2))
    d.add(p[:, 0] - 10, p[:, 1] + 4, g.uniform(8, 15, m), 2.4, SHADOW, angle=math.atan2(SH_DIR[1], SH_DIR[0]),
          opacity=0.4, shape=br.NEEDLE, hard=0.6, g=g)
    d.add(p[:, 0], p[:, 1], g.uniform(5, 10, m), g.uniform(2.0, 3.6, m),
          np.array([hexc(c) for c in ("#f4e0b0", "#e8cc90", "#fff0cc")])[g.integers(0, 3, m)],
          angle=g.normal(-0.5, 0.3, m), opacity=0.9, shape=br.LEAF, hard=0.7, g=g)
    d.paint(img)


def fields(img, g, seed):
    """Irregular plots: stubble gold, cut ochre, late green, a flooded one."""
    cols = ["#d8a83c", "#e8c05a", "#b8862c", "#c89c4c", "#8c9a40", "#a8a444", "#cc9038", "#e0b44c"]
    # rough grass over the whole clearing, so no bare ground shows between plots
    n = 26000
    px, py = g.uniform(0, W, n), g.uniform(0, H, n)
    keep = _in_fields(px, py, grow=1.12)
    px, py = px[keep], py[keep]
    m = len(px)
    grass = np.array([hexc(c) for c in ("#6c7430", "#8c8436", "#a48c3c", "#5c6434", "#8c6430")])
    d = br.Dabs()
    d.add(px, py, g.uniform(9, 24, m), g.uniform(4, 9, m), grass[g.integers(0, 5, m)], angle=g.normal(0.3, 0.6, m),
          opacity=g.uniform(0.7, 1.0, m), shape=br.RAGGED, hard=0.55, bristle=0.4, g=g)
    d.paint(img)
    for f, ((cx, cy), (rx, ry), a) in enumerate(FIELDS):
        c, s = math.cos(a), math.sin(a)
        R = np.array([[c, -s], [s, c]])
        step_u, step_v = 128.0, 82.0
        nu, nv = int(rx * 2.6 / step_u) + 2, int(ry * 2.6 / step_v) + 2
        grid = np.zeros((nv + 1, nu + 1, 2))
        for j in range(nv + 1):
            for i in range(nu + 1):
                u = (i - nu / 2) * step_u + g.normal(0, 17) + (j % 2) * 40
                v = (j - nv / 2) * step_v + g.normal(0, 10)
                grid[j, i] = np.array((cx, cy)) + R @ np.array((u, v))
        for j in range(nv):
            for i in range(nu):
                quad = np.array([grid[j, i], grid[j, i + 1], grid[j + 1, i + 1], grid[j + 1, i]])
                mid = quad.mean(0)
                if not _in_fields(np.array([mid[0]]), np.array([mid[1]]))[0]:
                    continue
                if g.random() < 0.05:
                    continue
                flooded = g.random() < 0.09
                base = hexc("#8cacd8") if flooded else hexc(cols[int(g.integers(len(cols)))])
                x0, y0 = quad.min(0) - 30
                x1, y1 = quad.max(0) + 30
                cel = Cel(x0, y0, x1 - x0, y1 - y0, ss=2)
                inner = mid + (quad - mid) * 0.94
                loop = []
                for k in range(4):
                    p0, p1 = inner[k], inner[(k + 1) % 4]
                    for t in (0.0, 0.33, 0.66):
                        loop.append(p0 + (p1 - p0) * t + g.normal(0, 2.4, 2))
                loop = np.array(loop)
                cel.fill(mid + (quad - mid) * 1.04 + (-4, 3), mix(hexc("#3c3c34"), SHADOW, 0.4))
                cel.fill(mid + (quad - mid) * 1.01, hexc("#7c7434"))
                cel.fill(loop, base)
                with cel.clip(loop):
                    ang = a + (math.pi / 2 if g.random() < 0.35 else 0.0) + g.normal(0, 0.05)
                    d_ = np.array((math.cos(ang), math.sin(ang)))
                    nr = np.array((-d_[1], d_[0]))
                    gap = g.uniform(8, 13)
                    for k in range(-14, 15):
                        p0 = mid + nr * k * gap - d_ * 120
                        p1 = mid + nr * k * gap + d_ * 120
                        wob = nr * g.normal(0, 3)
                        if flooded:
                            if g.random() < 0.7:
                                continue
                            cel.stroke_var(np.array([p0, (p0 + p1) / 2 + wob, p1]), [0.5, 3.0, 0.5], hexc("#e8f4ff"), 0.6)
                        else:
                            cel.stroke_var(np.array([p0, (p0 + p1) / 2 + wob, p1]), [2.6, 3.2, 2.6],
                                           mix(base, hexc("#5c3c20"), 0.45), 0.55)
                            cel.stroke_var(np.array([p0, (p0 + p1) / 2 + wob, p1]) + nr * 3.2, [1.4, 1.8, 1.4],
                                           mix(base, hexc("#fff0b0"), 0.6), 0.65)
                    # the shade of the bank on its sunny side
                    cel.stroke_var(np.array([loop[3], loop[4], loop[5], loop[6]]), 9.0, SHADOW, 0.28)
                cel.ink(loop, 1.4, hexc("#4c3a20"), closed=True, alpha=0.6, seed=seed + i * 31 + j)
                _stamp(img, cel)
                if not flooded and g.random() < 0.3:
                    for k in range(int(g.integers(2, 7))):
                        straw(img, mid + g.normal(0, (30, 18)), g.uniform(7, 11), g)


def straw(img, p, r, g):
    cel = Cel(p[0] - r * 6, p[1] - r * 4, r * 9, r * 7, ss=3)
    tip = p + SH_DIR * r * 3.6
    nr = np.array((-SH_DIR[1], SH_DIR[0]))
    cel.fill(np.array([p + nr * r * 0.8, tip, p - nr * r * 0.8]), SHADOW, 0.5)
    cel.dot(p[0], p[1], r, hexc("#a87428"))
    cel.dot(p[0] + r * 0.22, p[1] - r * 0.16, r * 0.76, hexc("#f4cc68"))
    for k in range(9):
        a = k * 0.7 + g.uniform(0, 0.4)
        cel.stroke_var(np.array([p, p + np.array((math.cos(a), math.sin(a))) * r]), [1.6, 0.4], hexc("#8c5c24"), 0.7)
    cel.dot(p[0] + r * 0.1, p[1] - r * 0.1, r * 0.2, hexc("#fff0b0"))
    _stamp(img, cel)


def river(img, g, seed):
    path = river_line()
    n = len(path)
    t = np.linspace(0, 1, n)
    wid = 58 + 26 * np.sin(t * 17.0 + 1.0) + 14 * np.sin(t * 43.0)
    tang = np.gradient(path, axis=0)
    tang /= np.linalg.norm(tang, axis=1, keepdims=True) + 1e-9
    nr = np.stack([-tang[:, 1], tang[:, 0]], 1)
    cel = Cel(0, 0, W, H, ss=1)
    cel.stroke_var(path, wid * 1.9, hexc("#a4947c"))
    _stamp(img, cel)
    d = br.Dabs()
    m = 5200
    i = g.integers(0, n, m)
    off = (wid[i] * g.uniform(0.5, 0.99, m)) * g.choice((-1.0, 1.0), m)
    p = path[i] + nr[i] * off[:, None] + g.normal(0, 4, (m, 2))
    cols = np.array([hexc(c) for c in ("#d8ccb4", "#b8ac9c", "#8c8490", "#ece0c8", "#6c6878")])
    d.add(p[:, 0] - 3, p[:, 1] + 1.5, g.uniform(2.5, 7, m), g.uniform(2, 5, m), SHADOW, opacity=0.45, hard=0.7, g=g)
    d.add(p[:, 0], p[:, 1], g.uniform(2.5, 7, m), g.uniform(2, 5, m), cols[g.integers(0, 5, m)], angle=g.uniform(0, 3, m),
          opacity=0.95, shape=br.RAGGED, hard=0.75, g=g)
    d.paint(img)
    cel = Cel(0, 0, W, H, ss=1)
    cel.stroke_var(path, wid * 1.12, hexc("#274a7c"))
    cel.stroke_var(path + nr * (wid * 0.10)[:, None], wid * 0.78, hexc("#3a6ca8"))
    cel.stroke_var(path + nr * (wid * 0.22)[:, None], wid * 0.36, hexc("#6ca0d4"))
    water = cel.rgba()
    over(img, water, cel.x0, cel.y0)
    mask = water[..., 3]
    # the sky lying on the water in long level strokes
    d = br.Dabs()
    m = 2600
    i = g.integers(0, n, m)
    p = path[i] + nr[i] * (wid[i] * g.uniform(-0.48, 0.48, m))[:, None] + g.normal(0, 5, (m, 2))
    keep = (p[:, 0] > 1) & (p[:, 0] < W - 2) & (p[:, 1] > 1) & (p[:, 1] < H - 2)
    p, i = p[keep], i[keep]
    keep = mask[p[:, 1].astype(int), p[:, 0].astype(int)] > 0.9
    p, i = p[keep], i[keep]
    m = len(p)
    ang = np.arctan2(tang[i, 1], tang[i, 0])
    cols = np.array([hexc(c) for c in ("#a8d0f4", "#d8ecff", "#1c3460", "#5890cc", "#ffe8c0")])
    d.add(p[:, 0], p[:, 1], g.uniform(5, 26, m), g.uniform(1.0, 2.6, m),
          cols[g.choice(5, m, p=[0.30, 0.14, 0.26, 0.22, 0.08])], angle=ang, opacity=g.uniform(0.45, 0.95, m),
          shape=br.NEEDLE, hard=0.7, g=g)
    d.paint(img)
    # white water over the shallows
    d = br.Dabs()
    for k in (0.17, 0.43, 0.66, 0.86):
        j = int(k * (n - 1))
        m = 150
        a = g.normal(0, 24, m)
        c = g.uniform(-0.5, 0.5, m) * wid[j]
        p = path[j] + tang[j] * a[:, None] + nr[j] * c[:, None]
        d.add(p[:, 0], p[:, 1], g.uniform(2, 9, m), g.uniform(1.2, 3.4, m), hexc("#f4faff"),
              angle=math.atan2(tang[j, 1], tang[j, 0]) + g.normal(0, 0.2, m),
              opacity=g.uniform(0.3, 0.95, m) * np.exp(-(a / 36.0) ** 2), shape=br.RAGGED, hard=0.6, bristle=0.4, g=g)
    d.paint(img)
    # a plank bridge
    j = int(0.30 * (n - 1))
    c = path[j]
    ax = nr[j]
    cel = Cel(c[0] - 150, c[1] - 120, 300, 240, ss=3)
    half = wid[j] * 0.82
    quad = np.array([c - ax * half - tang[j] * 8, c + ax * half - tang[j] * 8, c + ax * half + tang[j] * 8,
                     c - ax * half + tang[j] * 8])
    cel.fill(quad + SH_DIR * 22, SHADOW, 0.55)
    cel.fill(quad, hexc("#b8906c"))
    for k in range(-9, 10):
        q = c + ax * k * half / 9.5
        cel.stroke_var(np.array([q - tang[j] * 8, q + tang[j] * 8]), 1.4, hexc("#5c3c30"), 0.8)
    cel.ink(quad, 2.0, hexc("#3c2420"), closed=True, seed=seed)
    cel.stroke_var(np.array([quad[0], quad[1]]), 3.0, hexc("#ffd8a8"), 0.9)
    _stamp(img, cel)


def weather_fields(img, g, seed):
    """Break up the plots: mottled ochre, damp patches, tufts along the banks."""
    n = 5200
    px, py = g.uniform(0, W, n), g.uniform(0, H, n)
    keep = _in_fields(px, py, grow=1.0)
    px, py = px[keep], py[keep]
    m = len(px)
    here = img[py.astype(int), px.astype(int)]
    tone = np.where(g.random(m)[:, None] < 0.5, here * 1.14 + 0.03, here * 0.80 + (0.01, 0.0, 0.05))
    d = br.Dabs()
    d.add(px, py, g.uniform(10, 42, m), g.uniform(3, 12, m), np.clip(tone, 0, 1), angle=g.normal(0.3, 0.3, m),
          opacity=g.uniform(0.25, 0.6, m), shape=br.RAGGED, hard=0.35, bristle=0.65, tooth=0.2, g=g)
    m = 900
    px, py = g.uniform(0, W, m * 6), g.uniform(0, H, m * 6)
    keep = _in_fields(px, py, grow=1.08) & ~_in_fields(px, py, grow=0.82)
    px, py = px[keep][:m], py[keep][:m]
    m = len(px)
    r = g.uniform(5, 15, m)
    cols = np.array([hexc(c) for c in ("#344428", "#6c6c2c", "#a4501c", "#b8841c", "#2c3830", "#8c2c24")])
    c = cols[g.integers(0, 6, m)]
    d.add(px + SH_DIR[0] * r, py + SH_DIR[1] * r, r * 1.2, r * 0.7, SHADOW, angle=-0.37, opacity=0.5, hard=0.6, g=g)
    d.add(px, py, r, r * 0.9, c, shape=br.BLOB, hard=0.8, extra=5, g=g)
    d.add(px + r * 0.3, py - r * 0.25, r * 0.55, r * 0.45, np.clip(c * 1.5 + 0.08, 0, 1), shape=br.BLOB, hard=0.75,
          extra=4, g=g)
    d.paint(img)


def paths(img, g, seed):
    cel = Cel(0, 0, W, H, ss=1)
    for pts in ([(-60, 900), (330, 830), (640, 700), (930, 610), (1180, 540), (1270, 470)],
                [(930, 610), (900, 820), (700, 980), (730, 1250), (480, 1480), (520, 1700)],
                [(1720, 1420), (1910, 1380), (2080, 1390), (2260, 1290), (2460, 1260)]):
        line = catmull(np.array(pts, np.float64), False, 20)
        line = line + g.normal(0, 1.4, line.shape)
        cel.stroke_var(line + (-5, 3), 13.0, SHADOW, 0.35)
        cel.stroke_var(line, 10.0, hexc("#dcc498"), 0.95)
        cel.stroke_var(line + (2, -1), 3.5, hexc("#fff0cc"), 0.8)
    _stamp(img, cel)


def house(img, x, y, w, d_, ang, g, seed):
    """A thatched hip roof from above."""
    c, s = math.cos(ang), math.sin(ang)
    R = np.array([[c, -s], [s, c]])
    p = np.array((x, y), np.float64)
    q = lambda u, v: p + R @ np.array((u, v), np.float64)
    corners = np.array([q(-w, -d_), q(w, -d_), q(w, d_), q(-w, d_)])
    r0, r1 = q(-w * 0.52, 0), q(w * 0.52, 0)
    cel = Cel(x - w * 5, y - w * 3, w * 7.5, w * 6, ss=2)
    off = SH_DIR * w * 1.35
    cel.fill(np.array([corners[0], corners[1], corners[2], corners[3] + off, r0 + off * 1.5, corners[0] + off]), SHADOW, 0.55)
    faces = [(np.array([corners[0], corners[1], r1, r0]), "#8c6c54"),      # north
             (np.array([corners[1], corners[2], r1]), "#e8b878"),          # east, in the sun
             (np.array([corners[2], corners[3], r0, r1]), "#b8906c"),      # south
             (np.array([corners[3], corners[0], r0]), "#54405c")]          # west
    for poly, col in faces:
        cel.fill(poly, hexc(col))
        with cel.clip(poly):
            a, b = poly[0], poly[1]
            for k in range(int(w * 0.5)):
                s0 = a + (b - a) * g.random()
                tgt = r0 + (r1 - r0) * g.random()
                f0 = g.uniform(0.0, 0.6)
                p0 = s0 + (tgt - s0) * f0
                p1 = s0 + (tgt - s0) * (f0 + g.uniform(0.2, 0.5))
                cel.stroke_var(np.array([p0, p1]), [2.0, 0.5],
                               mix(hexc(col), hexc("#fff0c0" if g.random() < 0.45 else "#2c1c34"), 0.35), 0.8)
        cel.ink(poly, 1.8, hexc("#2c1a2c"), closed=True, alpha=0.85, seed=seed)
    cel.stroke_var(np.array([r0, r1]), 7.0, hexc("#3c2c3c"))
    cel.stroke_var(np.array([r0, r1]) + (1.5, -2.0), 2.6, hexc("#ffd8a0"))
    for k in range(5):
        m = r0 + (r1 - r0) * (k + 0.5) / 5
        cel.stroke_var(np.array([m + R @ np.array((0, -6.0)), m + R @ np.array((0, 6.0))]), 2.4, hexc("#2c1a2c"))
    _stamp(img, cel)


# ------------------------------------------------------------------- trees
CROWNS = {  # shade, mid, lit, speck
    "cedar": ("#142a3c", "#25483e", "#4c7440", "#a8ac54"),
    "cedar_blue": ("#14283e", "#274650", "#477064", "#9cb474"),
    "crimson": ("#54143c", "#a01c30", "#e0402c", "#ff8c40"),
    "scarlet": ("#6c1c30", "#c02c20", "#f46024", "#ffb040"),
    "orange": ("#74281c", "#c05820", "#f49428", "#ffd050"),
    "ginkgo": ("#805418", "#d09c1c", "#fcd430", "#fff288"),
    "olive": ("#33344c", "#66682c", "#a49c34", "#e0cc58"),
    "rust": ("#44203c", "#80381f", "#bc6428", "#e8a040"),
}


def _clear(x, y, path):
    keep = _dist_to(path, x, y) > 100
    keep &= ~_in_fields(x, y, grow=1.04)
    for pts in ([(-60, 900), (330, 830), (640, 700), (930, 610), (1180, 540), (1270, 470)],
                [(930, 610), (900, 820), (700, 980), (730, 1250), (480, 1480), (520, 1700)],
                [(1720, 1420), (1910, 1380), (2080, 1390), (2260, 1290), (2460, 1260)]):
        keep &= _dist_to(catmull(np.array(pts, np.float64), False, 20), x, y) > 18
    return keep


def forest(img, g, seed):
    path = river_line()
    step = 25.0
    xs, ys = np.meshgrid(np.arange(-40, W + 60, step), np.arange(-40, H + 60, step * 0.86))
    xs = xs + (np.arange(xs.shape[0]) % 2)[:, None] * step * 0.5
    x = (xs + g.normal(0, step * 0.30, xs.shape)).ravel()
    y = (ys + g.normal(0, step * 0.28, ys.shape)).ravel()
    keep = _clear(x, y, path)
    # a few lone trees stand out on the meadows and between the plots
    lone = (~keep) & (g.random(len(x)) < 0.035) & (_dist_to(path, x, y) > 70)
    keep |= lone
    x, y = x[keep], y[keep]
    names = list(CROWNS)
    fields_ = [fbm(H, W, 170, seed + 10 + i, 3) + w for i, w in enumerate((0.13, -0.02, 0.0, 0.03, 0.0, -0.01, 0.0, -0.02))]
    ix = np.clip(x, 0, W - 1).astype(int)
    iy = np.clip(y, 0, H - 1).astype(int)
    scores = np.stack([f[iy, ix] for f in fields_]) + g.normal(0, 0.045, (len(names), len(x)))
    kind = np.argmax(scores, 0)
    big = fbm(H, W, 120, seed + 30, 3)[iy, ix]
    order = np.argsort(y)
    d = br.Dabs()
    sh_ang = math.atan2(SH_DIR[1], SH_DIR[0])
    shadows = br.Dabs()
    for k in order:
        name = names[kind[k]]
        r = (10.0 + 15.0 * big[k]) * g.uniform(0.72, 1.22)
        px, py = x[k], y[k]
        cols = [hexc(c) for c in CROWNS[name]]
        j = g.normal(0, 0.022)
        cols = [np.clip(c + j, 0, 1) for c in cols]
        cedar = name.startswith("cedar")
        ln = r * (3.0 if cedar else 1.9)
        shadows.add([px + SH_DIR[0] * ln * 0.55], [py + SH_DIR[1] * ln * 0.55], ln * 0.62,
                    r * (0.52 if cedar else 0.80), SHADOW, angle=sh_ang + (math.pi if cedar else 0.0), opacity=0.55,
                    shape=br.NEEDLE if cedar else br.ELLIPSE, hard=0.65)
        if cedar:
            # a star of boughs, climbing to a lit tip
            for ring, (rr, col) in enumerate(((1.05, cols[0]), (0.76, cols[1]), (0.46, cols[2]))):
                m = 9 - ring * 2
                a0 = g.uniform(0, 6.28)
                for q in range(m):
                    a = a0 + q * 2 * math.pi / m + g.normal(0, 0.14)
                    L = r * rr * g.uniform(0.8, 1.15)
                    lit = math.cos(a - math.atan2(-SH_DIR[1], -SH_DIR[0]))
                    c = col if lit < 0.2 else mix(col, cols[min(3, ring + 2)], 0.55 * lit)
                    cx_ = px + math.cos(a) * L * 0.46 - ring * SH_DIR[0] * r * 0.09
                    cy_ = py + math.sin(a) * L * 0.46 - ring * r * 0.07
                    d.add([cx_], [cy_], L * 0.56, L * 0.26, c, angle=a, shape=br.NEEDLE, hard=0.85, seed=g.random())
            d.add([px - SH_DIR[0] * r * 0.2], [py - r * 0.16], r * 0.17, r * 0.15, cols[3], hard=0.8)
        else:
            d.add([px], [py], r * 1.04, r * 0.98, cols[0], shape=br.BLOB, hard=0.82, seed=g.random(),
                  extra=int(g.integers(4, 9)))
            d.add([px + r * 0.16], [py - r * 0.12], r * 0.82, r * 0.74, cols[1], shape=br.BLOB, hard=0.8,
                  seed=g.random(), extra=int(g.integers(3, 8)))
            d.add([px + r * 0.34], [py - r * 0.28], r * 0.52, r * 0.46, cols[2], shape=br.BLOB, hard=0.78,
                  seed=g.random(), extra=int(g.integers(3, 7)))
            m = 7
            a = g.uniform(-1.9, 0.9, m)
            rr = r * g.uniform(0.2, 0.95, m)
            speck = br.GINKGO if name == "ginkgo" else (br.MAPLE if name in ("crimson", "scarlet", "orange") else br.RAGGED)
            d.add(px + np.cos(a) * rr, py + np.sin(a) * rr, r * g.uniform(0.10, 0.20, m), r * g.uniform(0.09, 0.17, m),
                  cols[3], angle=g.uniform(0, 6.28, m), opacity=g.uniform(0.6, 1.0, m), shape=speck, hard=0.85, g=g)
    lay = new_layer(H, W)
    shadows.paint(lay)
    over(img, lay * 0.92)
    d.paint(img)


def atmosphere(img, seed):
    yy = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
    haze = hexc("#9db4e8")
    amt = 0.34 - 0.22 * yy + ((fbm(H, W, 520, seed, 3) - 0.5) * 0.14)[..., None]
    img[:] = img * (1 - amt) + haze * amt
    xx = np.linspace(0, 1, W, dtype=np.float32)[None, :, None]
    warm = np.clip(xx - 0.25, 0, 1) ** 1.5 * 0.34
    img[:] = 1 - (1 - img) * (1 - hexc("#ffb468") * warm)


def wisps(seed):
    """Torn rags of mist lying between us and the ground."""
    g = np.random.default_rng(seed)
    layer = new_layer(H, W)
    d = br.Dabs()
    for cx, cy, w, h, op in ((380, 330, 520, 120, 0.9), (1960, 640, 430, 100, 0.7), (150, 1220, 400, 130, 0.85),
                             (1330, 1050, 300, 60, 0.45), (2230, 1850, 420, 140, 0.85), (1200, 1920, 520, 100, 0.7),
                             (1620, 120, 360, 90, 0.7)):
        n = int(w * h / 130)
        u, v = g.normal(0, 0.42, n), g.normal(0, 0.40, n)
        keep = u * u + v * v < 1.2
        u, v = u[keep], v[keep]
        n = len(u)
        x = cx + u * w + v * h * 0.8
        y = cy + v * h - u * w * 0.10
        light = np.clip(0.55 + u * 0.35 - v * 0.55, 0, 1)[:, None]
        col = hexc("#b8c4f0") * (1 - light) + hexc("#fff2e0") * light
        d.add(x, y, g.uniform(24, 90, n), g.uniform(6, 22, n), col, angle=-0.10 + g.normal(0, 0.12, n),
              opacity=g.uniform(0.07, 0.20, n) * op * np.clip(1.2 - np.hypot(u, v), 0, 1), shape=br.RAGGED, hard=0.15,
              bristle=0.45, g=g)
    d.paint(layer)
    return np.clip(layer, 0, 1)


def paint(seed=3300):
    g = np.random.default_rng(seed)
    img = np.zeros((H, W, 3), np.float32)
    ground(img, g, seed)
    meadows(img, g, seed + 1)
    fields(img, g, seed + 2)
    weather_fields(img, g, seed + 8)
    paths(img, g, seed + 3)
    river(img, g, seed + 4)
    forest(img, g, seed + 5)
    for k, (x, y, w, d_, a) in enumerate(HOUSES):
        house(img, x, y, w, d_, a, g, seed + 20 + k)
    atmosphere(img, seed + 6)
    return np.clip(img, 0, 1), wisps(seed + 7)
