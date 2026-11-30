"""ext.py - exterior night plates: huge moon, star-full sky, calm teal sea, the weathered belfry.
Layers are painted once (plates) and composed per frame with hand-drawn water loops, ripples, buoy."""
import math
import numpy as np
from core import *
from bell import draw_bell

HORIZON = 715
CAM_H = 3.2
MOON = (700.0, 322.0)
MOON_R = 232.0
TOWER_X = 2.5
CAMX = -5.0
CAMZ = -58.0
FOV = 44.0


def make_cam():
    return Cam((CAMX, CAM_H, CAMZ), (CAMX, CAM_H, 0.0), FOV, shift=(0, HORIZON - H / 2.0))


# ------------------------------------------------------------------ sky
def sky_underpaint():
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    t = np.clip(yy / HORIZON, 0, 1)
    stops = [(0.0, C('#040b17')), (0.35, C('#08192b')), (0.65, C('#0f3144')), (0.88, C('#1d5666')), (1.0, C('#3f8793'))]
    ts = np.array([s[0] for s in stops])
    img = np.stack([np.interp(t, ts, [s[1][k] for s in stops]) for k in range(3)], -1).astype(np.float32)
    d = np.hypot(xx - MOON[0], yy - MOON[1])
    g1 = np.exp(-(d / (MOON_R * 3.4)) ** 1.25)
    g2 = np.exp(-(d / (MOON_R * 1.45)) ** 2.0)
    glow = (g1 * 0.64 + g2 * 0.80)[..., None]
    img = img + glow * np.array([0.30, 0.50, 0.52], np.float32) * (0.35 + 0.65 * (1 - t[..., None] * 0.4))
    # cool violet tint in upper-right
    img += (np.clip(xx / W, 0, 1) * np.clip(1 - t, 0, 1))[..., None] * np.array([0.02, 0.0, 0.05], np.float32)
    return np.clip(img, 0, 1)


def moon_image():
    R = int(MOON_R)
    n = 2 * R + 8
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    cx = cy = n / 2.0
    d = np.hypot(xx - cx, yy - cy) / MOON_R
    base = np.stack([np.interp(np.clip(d, 0, 1), [0, 0.7, 1.0], [c0, c1, c2]) for c0, c1, c2 in
                     zip(C('#f6f6e8'), C('#e6eddf'), C('#b9cdca'))], -1).astype(np.float32)
    nz = fbm(n, n, 77, cell=90, octaves=4)
    nz2 = fbm(n, n, 78, cell=40, octaves=3)
    maria = smoothstep(0.15, 0.75, nz * 0.8 + 0.15 * (xx - cx) / MOON_R) * smoothstep(1.02, 0.85, d)
    maria *= 0.55 + 0.45 * smoothstep(-0.5, 0.8, nz2)
    mc = np.array(C('#86a2a8'), np.float32)
    img = base * (1 - maria[..., None] * 0.85) + mc * maria[..., None] * 0.85
    shade = 1 - 0.16 * smoothstep(-0.2, 1.1, ((xx - cx) * 0.55 + (yy - cy) * 0.83) / MOON_R)
    img = img * shade[..., None]
    # craters (individual)
    cv = Cv(n, n)
    cv.set_rgb(img)
    ctx = cv.ctx
    rs = RS(78)
    for k in range(38):
        a = rs.uniform(0, 2 * math.pi)
        rr = math.sqrt(rs.uniform(0, 0.8)) * MOON_R
        px, py = cx + rr * math.cos(a), cy + rr * math.sin(a)
        cr = rs.uniform(4, 22) * (1.6 if k < 6 else 1.0)
        ctx.set_source_rgba(0.45, 0.55, 0.57, 0.30)
        ctx.arc(px, py, cr, 0, 2 * math.pi)
        ctx.fill()
        ctx.set_source_rgba(0.96, 0.97, 0.9, 0.55)
        ctx.arc(px - cr * 0.18, py - cr * 0.18, cr * 0.82, 0, 2 * math.pi)
        ctx.fill()
        ctx.set_line_width(1.2)
        ctx.set_source_rgba(0.38, 0.5, 0.52, 0.35)
        ctx.arc(px, py, cr, math.pi * 0.2, math.pi * 1.1)
        ctx.stroke()
    # ray system streaks
    for k in range(7):
        a = rs.uniform(0, 2 * math.pi)
        r0 = rs.uniform(0.1, 0.4) * MOON_R
        p0 = (cx + r0 * math.cos(a), cy + r0 * math.sin(a))
        pts = straight(p0[0], p0[1], p0[0] + math.cos(a) * 140, p0[1] + math.sin(a) * 140, 0.05, 6)
        bristle(ctx, pts, 3, C('#ffffff'), rs, nb=3, alpha=0.14)
    arr = cv.rgb()
    cv2 = Cv(n, n)
    cv2.set_rgb(arr)
    ctx = cv2.ctx
    ctx.arc(cx, cy, MOON_R - 1, 0, 2 * math.pi)
    ctx.clip()
    nzm = fbm(n, n, 79, cell=60, octaves=3)

    def cf(xs, ys):
        ix = np.clip(xs.astype(int), 0, n - 1)
        iy = np.clip(ys.astype(int), 0, n - 1)
        return arr[iy, ix] * (1 + 0.04 * nzm[iy, ix][:, None])
    paint_field(ctx, (0, 0, n, n), cf, rs, angle=-18, bw=16, blen=72, alpha=0.55, dry=0.1, density=1.3)
    paint_field(ctx, (0, 0, n, n), cf, rs, angle=62, bw=9, blen=40, alpha=0.35, dry=0.2, density=1.0)
    out = cv2.rgb()
    mask = np.clip((MOON_R - np.hypot(xx - cx, yy - cy)) / 1.4, 0, 1)
    return out, mask, n


# --------------------------------------------------------------- stars
def draw_stars(ctx, rs, hor=HORIZON, dust=True):
    ctx.set_antialias(cairo.ANTIALIAS_BEST)
    N = 1500
    ang = math.radians(-24)
    # milky-way band direction (upper right -> lower left)
    bx, by = math.cos(ang + math.pi), math.sin(ang + math.pi)
    stars = []
    for i in range(N):
        x = rs.uniform(0, W)
        y = rs.uniform(0, hor * 0.97)
        if rs.rand() < 0.45:
            # cluster along band
            s = rs.uniform(-1300, 1300)
            o = rs.randn() * 120
            x = 1100 + bx * s - by * o
            y = 190 + by * s + bx * o
            if not (0 < x < W and 0 < y < hor * 0.97):
                continue
        d = math.hypot(x - MOON[0], y - MOON[1])
        if d < MOON_R * 1.15:
            continue
        fade = float(np.clip((d - MOON_R * 1.15) / (MOON_R * 2.6), 0.0, 1.0)) ** 0.8
        horizon_fade = float(np.clip((hor - y) / 220.0, 0.0, 1.0)) ** 0.9
        mag = rs.pareto(2.2) * 0.9 + 0.5
        stars.append((x, y, mag, fade * horizon_fade))
    big = []
    for (x, y, mag, f) in stars:
        r = min(0.7 + mag * 0.55, 3.4)
        tint = rs.choice(3, p=[0.55, 0.3, 0.15])
        col = [C('#f4f4ff'), C('#bfe0ff'), C('#ffe9c8')][tint] * rs.uniform(0.82, 1.0)
        a = min(1.0, (0.38 + mag * 0.2) * f * rs.uniform(0.7, 1.0))
        if a < 0.05:
            continue
        ctx.set_source_rgba(col[0], col[1], col[2], a * 0.22)
        ctx.arc(x, y, r * 2.4, 0, 2 * math.pi)
        ctx.fill()
        ctx.set_source_rgba(col[0], col[1], col[2], a)
        ctx.arc(x, y, r * 0.8, 0, 2 * math.pi)
        ctx.fill()
        if mag > 3.1 and f > 0.5:
            big.append((x, y, r, col))
    for (x, y, r, col) in big:
        star4(ctx, x, y, r * rs.uniform(3.2, 6.5), col, rs, alpha=0.5)
    if dust:
        for i in range(3200):
            s = rs.uniform(-1500, 1500)
            o = rs.randn() * 95
            x = 1100 + bx * s - by * o
            y = 190 + by * s + bx * o
            if not (0 < x < W and 0 < y < hor - 120):
                continue
            d = math.hypot(x - MOON[0], y - MOON[1])
            if d < MOON_R * 1.9:
                continue
            ctx.set_source_rgba(0.75, 0.88, 0.95, rs.uniform(0.05, 0.22))
            ctx.arc(x, y, rs.uniform(0.5, 1.1), 0, 2 * math.pi)
            ctx.fill()
    return big


def clouds(ctx, rs):
    """thin cirrus wisps, hand-brushed, moon-lit on their lower-left edges"""
    spec = [(1500, 230, 520, -4), (1320, 150, 380, -6), (1800, 330, 420, -2), (300, 520, 560, 1.5),
            (980, 600, 640, -1), (1650, 560, 500, 2), (120, 180, 360, -5)]
    for (cx, cy, L, ang) in spec:
        for k in range(12):
            oy = rs.randn() * 20
            a = math.radians(ang + rs.randn() * 1.5)
            l = L * rs.uniform(0.5, 1.0)
            x0 = cx - math.cos(a) * l / 2 + rs.randn() * 25
            y0 = cy + oy
            pts = straight(x0, y0, x0 + math.cos(a) * l, y0 + math.sin(a) * l, rs.randn() * 0.05, 9)
            d = math.hypot(cx - MOON[0], cy - MOON[1])
            lit = float(np.clip(1.2 - d / 1100, 0.15, 1.0))
            c = mix(C('#2c5766'), C('#b9d6d6'), lit * rs.uniform(0.5, 1.0))
            bristle(ctx, pts, rs.uniform(14, 44), c, rs, alpha=0.06 + 0.07 * lit, dry=0.25, ragged=0.6, nb=10)


# ----------------------------------------------------------------- sea
def sea_underpaint(cam):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    dy = np.maximum(yy - HORIZON, 0.5)
    zdist = cam.f * CAM_H / dy                      # ground distance to this row (m)
    t = np.clip((yy - HORIZON) / (H - HORIZON), 0, 1)
    far = C('#2a6773')
    mid = C('#0f3b4a')
    near = C('#06202b')
    col = np.where(t[..., None] < 0.35, mix(far, mid, (np.clip(t[..., None], 0, 1) / 0.35) ** 0.8), mix(mid, near, (np.clip(t[..., None] - 0.35, 0, 1) / 0.65) ** 0.9))
    # moon glade: column of silver light widening toward the viewer
    wcol = 14 + 330 * t ** 1.15
    gl = np.exp(-((xx - MOON[0]) / wcol) ** 2) * (0.30 + 0.5 * (1 - t))
    sky_reflect = np.exp(-((yy - HORIZON) / 26.0)) * 0.45
    col = col + gl[..., None] * np.array([0.35, 0.50, 0.50], np.float32) + sky_reflect[..., None] * np.array([0.12, 0.2, 0.22], np.float32)
    return np.clip(col, 0, 1).astype(np.float32)


def crest_layer(cam, seed, phase_k, nk, rs_base, glade=True, count=2600):
    """one drawing of the hand-brushed wave crests (looped on threes)."""
    cv = Cv(W, H)
    ctx = cv.ctx
    rb = RS(rs_base)
    rs = RS(seed * 31 + phase_k)
    items = []
    for i in range(count):
        # sample screen row with density increasing toward horizon (perspective)
        u = rb.rand()
        sy = HORIZON + 3 + (H - HORIZON - 3) * (u ** 1.9)
        sx = rb.uniform(-100, W + 100)
        ph = rb.uniform(0, 2 * math.pi)
        wl = rb.uniform(2.0, 7.0)
        items.append((sx, sy, ph, wl, rb.rand(), rb.rand()))
    for (sx, sy, ph, wl, r1, r2) in items:
        v = math.sin(2 * math.pi * phase_k / nk + ph)
        if v < -0.15:
            continue
        z = cam.f * CAM_H / (sy - HORIZON)
        L = wl * cam.f / z
        L = float(np.clip(L, 6, 340))
        thick = float(np.clip(0.16 * cam.f / z, 0.7, 6.0))
        sx2 = sx + 7 * math.sin(ph + phase_k * 0.8) * (1 + (sy - HORIZON) / 400)
        sy2 = sy + 1.2 * math.cos(ph * 1.7 + phase_k)
        t = (sy - HORIZON) / (H - HORIZON)
        wcol = 14 + 330 * t ** 1.15
        glade_w = math.exp(-((sx2 - MOON[0]) / wcol) ** 2)
        alpha = (0.18 + 0.25 * v) * (0.5 + 0.5 * r1)
        pts = straight(sx2 - L / 2, sy2, sx2 + L / 2, sy2 + rs.randn() * 0.8, bend=rs.randn() * 0.02, n=6)
        # shadow side (dark teal, below)
        bristle(ctx, pts + np.array([0, thick * 1.1]), thick * 1.5, C('#041a24'), rs, nb=3, alpha=alpha * 1.6, ragged=0.35, step=6)
        # light side
        lit = mix(C('#3b8591'), C('#d4f0ea'), glade_w * 0.9)
        a2 = alpha * (0.7 + 2.0 * glade_w)
        bristle(ctx, pts, thick, lit, rs, nb=3, alpha=min(a2, 0.95), ragged=0.45, step=6)
    return cv


def glitter_layer(cam, seed, k, nk):
    """moon-glade glints: hand-flicked dashes that cycle"""
    cv = Cv(W, H)
    ctx = cv.ctx
    rb = RS(2024)
    rs = RS(seed * 17 + k)
    for i in range(900):
        u = rb.rand()
        t = u ** 1.6
        sy = HORIZON + 4 + (H - HORIZON - 6) * t
        wcol = 14 + 300 * t ** 1.15
        sx = MOON[0] + rb.randn() * wcol * 0.55
        ph = rb.uniform(0, 2 * math.pi)
        v = math.sin(2 * math.pi * k / nk + ph)
        if v < 0.15:
            continue
        L = 6 + (rb.rand() ** 2) * (10 + 110 * t)
        th = 1.0 + 3.2 * t
        pts = straight(sx - L / 2, sy, sx + L / 2, sy + rs.randn() * 0.6, bend=0, n=5)
        a = min(1.0, 0.25 + 0.75 * v) * (0.45 + 0.55 * math.exp(-((sx - MOON[0]) / wcol) ** 2))
        bristle(ctx, pts, th, C('#e9fbf4'), rs, nb=2, alpha=a, ragged=0.5, step=5)
        if rb.rand() < 0.08:
            star4(ctx, sx, sy, 5 + 10 * t, C('#f2fffa'), rs, alpha=0.55 * v)
    return cv


