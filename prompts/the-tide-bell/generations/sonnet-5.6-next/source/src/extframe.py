"""extframe.py - per-frame composition of the exterior night scene (shots 1, 4-end, 5, 6a)."""
import math
import numpy as np
from core import *
import ext
from tower import Tower

_cache = {}


def P(name):
    if name not in _cache:
        _cache[name] = np.load(os.path.join(PLATES, name + '.npy'))
    return _cache[name]


def Pf(name):
    key = 'f_' + name
    if key not in _cache:
        a = P(name).astype(np.float32) / 255.0
        _cache[key] = a
    return _cache[key]


def layer(name):
    a = Pf(name)
    return a[..., :3], a[..., 3]


CAM = ext.make_cam()
TW = Tower(CAM)
TOWER_C = np.array([ext.TOWER_X, 0.0, 0.0])


def ring_layer(rings, near, w=W, h=H, seed=3):
    """hand-drawn ripple rings on the sea plane. near=True draws the arcs in front of the tower."""
    cv = Cv(w, h)
    ctx = cv.ctx
    for ri, (r, alpha, wid) in enumerate(rings):
        if alpha <= 0.01:
            continue
        rs = RS(seed * 131 + ri * 17 + int(r * 3))
        n = 220
        th = np.linspace(0, 2 * math.pi, n, endpoint=False)
        # slightly irregular radius (hand-drawn, never a perfect circle)
        wob = 1 + 0.018 * np.sin(th * 3 + ri) + 0.012 * np.sin(th * 7 + 2 * ri)
        pts = np.stack([TOWER_C[0] + r * wob * np.cos(th), np.zeros(n), TOWER_C[2] + r * wob * np.sin(th)], 1)
        s = CAM.project(pts)
        sx, sy, sz = s[:, 0], s[:, 1], s[:, 2]
        # z>tower => behind. near arcs: sin(th)<0
        behind = np.sin(th) > -0.02
        keep = (~behind) if near else behind
        # break the ring into hand-flicked segments
        i = 0
        while i < n:
            L = rs.randint(9, 26)
            gap = rs.randint(1, 5)
            idx = np.arange(i, min(i + L, n))
            i += L + gap
            idx = idx[keep[idx % n]]
            if len(idx) < 3 or sy[idx].min() < ext.HORIZON - 2 or np.any(sz[idx] < 1):
                continue
            seg = np.stack([sx[idx], sy[idx]], 1)
            scale = float(np.mean(CAM.f / sz[idx]))
            wpx = max(0.9, wid * scale * (0.7 + 0.6 * rs.rand()))
            wpx = min(wpx, 9.0)
            w_arr = wpx * taper(len(seg), 0.3, 0.3, floor=0.08)
            # light side: silver; trailing dark line just below
            ink_poly(ctx, seg + np.array([0, wpx * 1.1]), w_arr * 1.1, C('#031620'), alpha=alpha * 0.85)
            glade = math.exp(-((np.mean(seg[:, 0]) - ext.MOON[0]) / 420.0) ** 2)
            col = mix(C('#6ab0b8'), C('#e6faf4'), 0.35 + 0.65 * glade)
            ink_poly(ctx, seg, w_arr * 1.2, col, alpha=min(1.0, alpha * (0.85 + 0.3 * glade)))
    return cv


def buoy_layer(t, f, x=905.0, yw=985.0, size=132.0):
    """the old channel buoy: rusted drum float, lattice mast, a dead little bell on top. Bobs slowly."""
    cv = Cv(W, H)
    ctx = cv.ctx
    hold = (int(f) // 3) * 3
    tt = hold / FPS
    tilt = 0.075 * math.sin(2 * math.pi * tt / 5.3 + 0.7) + 0.02 * math.sin(2 * math.pi * tt / 2.1)
    bob = 3.2 * math.sin(2 * math.pi * tt / 3.7 + 1.9)
    ctx.save()
    ctx.translate(x, yw + bob)
    ctx.rotate(tilt)
    s = size
    rs = RS(81)
    # mast (lattice)
    ctx.set_source_rgb(*C('#0b1a22'))
    ctx.set_line_width(3.4)
    ctx.move_to(-s * 0.05, -s * 0.34); ctx.line_to(-s * 0.012, -s * 0.97); ctx.stroke()
    ctx.move_to(s * 0.05, -s * 0.34); ctx.line_to(s * 0.012, -s * 0.97); ctx.stroke()
    ctx.set_line_width(2.0)
    for k in range(5):
        y = -s * (0.40 + 0.11 * k)
        ctx.move_to(-s * (0.05 - 0.007 * k), y); ctx.line_to(s * (0.05 - 0.007 * k), y - s * 0.05); ctx.stroke()
    # little bell cage at top
    ctx.arc(0, -s * 0.98, s * 0.05, math.pi, 2 * math.pi)
    ctx.fill()
    # float: drum with domed top, painted with brush marks
    body = [(-s * 0.30, 0), (-s * 0.33, -s * 0.10), (-s * 0.27, -s * 0.24), (-s * 0.14, -s * 0.33), (s * 0.14, -s * 0.33),
            (s * 0.27, -s * 0.24), (s * 0.33, -s * 0.10), (s * 0.30, 0)]
    pts = catmull(body, 8)
    ctx.set_source_rgb(*C('#2a1f22'))
    poly_path(ctx, pts, True); ctx.fill()
    ctx.save()
    poly_path(ctx, pts, True); ctx.clip()
    # rust bands, moonlit on the left
    for (y0, y1, c) in ((-0.33, -0.22, '#55302a'), (-0.22, -0.12, '#3d2a2a'), (-0.12, 0.0, '#1b1c20')):
        ctx.set_source_rgba(*C(c), 0.95)
        ctx.rectangle(-s * 0.4, s * y0, s * 0.8, s * (y1 - y0)); ctx.fill()
    for k in range(40):
        x0 = rs.uniform(-0.3, 0.3) * s; y0 = rs.uniform(-0.33, 0) * s
        pp = straight(x0, y0, x0 + rs.uniform(-6, 6), y0 + rs.uniform(4, 16), 0.05, 5)
        c = mix(C('#6a3a28'), C('#2b1d1d'), rs.rand())
        bristle(ctx, pp, rs.uniform(3, 8), c, rs, nb=3, alpha=0.6, dry=0.3)
    # moon rim on left
    ctx.set_source_rgba(*C('#9fd2d2'), 0.8)
    ctx.set_line_width(3.0)
    ctx.move_to(-s * 0.30, -s * 0.02)
    for p in pts[:int(len(pts) * 0.5)]:
        ctx.line_to(*p)
    ctx.stroke()
    ctx.restore()
    # waterline weed band + barnacle flecks
    for k in range(14):
        x0 = rs.uniform(-0.3, 0.3) * s
        ctx.set_source_rgba(*C('#365f48'), 0.9)
        ctx.arc(x0, -s * 0.01, rs.uniform(2, 5), 0, 2 * math.pi); ctx.fill()
    ctx.restore()
    # foam ring + soft reflection
    ctx.set_source_rgba(*C('#b8e0dc'), 0.55)
    ctx.set_line_width(1.6)
    for k in range(3):
        ctx.save()
        ctx.translate(x, yw + bob + 2 + k * 3)
        ctx.scale(1.0, 0.16)
        ctx.arc(0, 0, s * (0.37 + 0.07 * k) * (1 + 0.03 * math.sin(tt * 2 + k)), 0.15 * k, math.pi * (1.5 + 0.1 * k))
        ctx.restore()
        ctx.stroke()
    rgb, a = cv.arr()
    # vertical reflection smear (dark) below
    refl = np.zeros_like(rgb); ra = np.zeros_like(a)
    y0 = int(yw + bob)
    for yy in range(y0, min(H, y0 + int(s * 0.8))):
        ys = 2 * y0 - yy
        if ys >= 0:
            refl[yy] = rgb[ys]; ra[yy] = a[ys]
    fade = np.clip(1 - (np.arange(H) - y0) / (s * 0.8), 0, 1)[:, None] ** 1.5
    return rgb, a, refl * fade[..., None] * 0.5, ra * fade * 0.5


def warp_rows(rgb, a, amp, wl, speed, t, y0, y1, fy=0.12):
    """horizontal water-shimmer displacement of a layer between rows y0..y1."""
    h, w = a.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    m = np.clip((yy - y0) / 40.0, 0, 1)
    dx = amp * np.sin(yy * fy + t * speed) * m + 0.5 * amp * np.sin(yy * fy * 2.3 - t * speed * 1.4 + xx * 0.004) * m
    rgb = cv2.remap(rgb, xx + dx, yy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    a = cv2.remap(a, xx + dx, yy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return rgb, a


def bulge_field(amount, cx=1352.0, cy=860.0, sx=560.0, sy=150.0):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    g = np.exp(-(((xx - cx) / sx) ** 2 + ((yy - cy) / sy) ** 2))
    g2 = np.exp(-(((xx - cx) / (sx * 2.2)) ** 2 + ((yy - cy + 40) / (sy * 2.0)) ** 2)) * 0.5
    below = smoothstep(ext.HORIZON, ext.HORIZON + 60, yy)
    return (amount * (g + g2) * below).astype(np.float32)


def _remap_y(a, dy):
    h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    return cv2.remap(a, xx, yy + dy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def glow_rings(t, amount, seed=5, warm=0.0):
    """hundreds of drowned bells ringing beneath the sea: hand-drawn light rings blooming on the water."""
    cv = Cv(W, H)
    ctx = cv.ctx
    rs = RS(seed)
    n = int(40 + 220 * amount)
    for i in range(n):
        x = 1352 + rs.randn() * 560
        y = 770 + abs(rs.randn()) * 150 + rs.uniform(0, 140)
        if y < ext.HORIZON + 8 or y > H - 10:
            continue
        ph = rs.uniform(0, 6.28)
        per = rs.uniform(0.7, 1.5)
        u = ((t * (1.0 / per) + ph) % 1.0)
        r = (6 + 62 * u ** 0.7) * (0.4 + 1.2 * (y - ext.HORIZON) / 300)
        a = amount * (1 - u) ** 1.5 * rs.uniform(0.4, 1.0)
        col = mix(np.array([0.75, 0.97, 0.95]), np.array([1.0, 0.86, 0.55]), warm)
        for k in range(2):
            rr = r * (1 - 0.22 * k)
            pts = []
            th = np.linspace(0, 2 * math.pi, 24)
            xs = x + rr * np.cos(th); ys = y + rr * 0.16 * np.sin(th)
            ink_poly(ctx, np.stack([xs, ys], 1), np.full(24, 1.2 + 1.6 * (1 - u)), col, alpha=a * (0.8 - 0.3 * k), closed=False)
    return cv


def render_ext(f, t, rings=(), twinkle=True, buoy=True, glow=0.0, warm=0.0, crest_amt=1.0, bulge=0.0, glow_amt=0.0, dawn=0.0):
    """returns float32 RGB (pre-finish)."""
    sky = Pf('ext_sky')
    sea = Pf('ext_sea')
    img = sky.copy()
    # twinkle (stars' glints redrawn on fours)
    if twinkle:
        tw, twa = layer('ext_twinkle%d' % ((int(f) // 4) % 3))
        img = over(img, tw * 0.8, twa * 0.8)
    m = smoothstep(ext.HORIZON - 2, ext.HORIZON + 3, np.arange(H)).astype(np.float32)[:, None, None]
    dyf = bulge_field(bulge) if bulge > 0 else None
    if dyf is not None:
        sea = _remap_y(sea, dyf)
    img = img * (1 - m) + sea * m
    # far ring arcs (behind the tower)
    if rings:
        cvf = ring_layer(rings, near=False)
        ra, rl = cvf.arr()
        img = over(img, ra, rl)
    trgb, ta = layer('ext_tower')
    img = over(img, trgb, ta)
    fm = Pf('ext_frontmask')
    fm = fm[..., 0] if fm.ndim == 3 else fm
    if dyf is not None:
        fm = _remap_y(fm, dyf * 1.0)
        # the swell also climbs the tower foot: grow the front mask upward
        fm = np.clip(fm + _remap_y(fm, dyf * 1.6) * 0.0, 0, 1)
    img = img * (1 - fm[..., None]) + sea * fm[..., None]
    # sunken rooftops, faint, wavering
    rr, ra_ = layer('ext_roofs')
    if dyf is not None:
        rr = _remap_y(rr, dyf); ra_ = _remap_y(ra_, dyf)
    rr, ra_ = warp_rows(rr, ra_, 3.0, 0, 1.1, t, ext.HORIZON + 40, H)
    img = over(img, rr * (0.9 + 0.1 * math.sin(t * 0.7)), ra_ * (0.9 + 0.1 * math.sin(t * 0.7)))
    # tower reflection
    fr, fa = layer('ext_refl')
    if dyf is not None:
        fr = _remap_y(fr, dyf); fa = _remap_y(fa, dyf)
    fr, fa = warp_rows(fr, fa, 4.0, 0, 1.6, t, int(P('ext_meta')[0]), H, fy=0.17)
    img = over(img, fr, fa)
    # wave crest loop (on threes) and glade glitter loop
    k = (int(f) // 3) % 8
    cr, ca = layer('ext_crest%d' % k)
    if dyf is not None:
        cr = _remap_y(cr, dyf); ca = _remap_y(ca, dyf)
    img = over(img, cr * crest_amt, ca * crest_amt)
    g = (int(f) // 3 + 1) % 6
    gr, ga = layer('ext_glit%d' % g)
    if dyf is not None:
        gr = _remap_y(gr, dyf); ga = _remap_y(ga, dyf)
    img = over(img, gr, ga)
    if glow_amt > 0:
        # water glowing from below: warm light welling up around the tower + drowned bell rings
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        gl = np.exp(-(((xx - 1352) / 700.0) ** 2 + ((yy - 900) / 190.0) ** 2)) * smoothstep(ext.HORIZON, ext.HORIZON + 40, yy)
        wcol = mix(np.array([0.25, 0.85, 0.85]), np.array([1.0, 0.78, 0.4]), warm)
        img = img + gl[..., None] * wcol[None, None, :].astype(np.float32) * glow_amt * 0.65
        gc = glow_rings(t, glow_amt, warm=warm)
        ga_, gl_ = gc.arr()
        img = over(img, ga_, gl_)
    if rings:
        cvn = ring_layer(rings, near=True)
        ra, rl = cvn.arr()
        img = over(img, ra, rl)
    if buoy:
        brgb, ba, rrgb, rrα = buoy_layer(t, f)
        img = over(img, rrgb, rrα)
        img = over(img, brgb, ba)
    return img
