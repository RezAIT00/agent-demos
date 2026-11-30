"""under.py - the drowned town seen from beneath the surface (shots 5b/5c and 6a): layered gouache plate of
sunken towers, roofs and seabed, with every bell drawn per-frame so each can ring on its own."""
import math
import numpy as np
from core import *
import fx

PW, PH = 2048, 2304
SURF_Y = 90.0
_C = {}

# ---------------------------------------------------------------- water colour by depth
def water_col(y):
    t = np.clip((y - SURF_Y) / (PH - SURF_Y), 0, 1)
    stops = [(0.0, C('#3b9aa6')), (0.18, C('#1f7a8a')), (0.45, C('#0f4d62')), (0.78, C('#08293d')), (1.0, C('#051823'))]
    ts = np.array([s[0] for s in stops])
    return np.array([np.interp(t, ts, [s[1][k] for s in stops]) for k in range(3)])


def tower_u(ctx, rs, x, yb, w, h, fog, fogc, detail=1.0, lit=0.0, nop=None, ow_frac=0.5, stage=0.30):
    """a drowned bell tower: stone shaft, cornice, belfry stage with open arches, spire. returns belfry openings."""
    base = mix(C('#2b5a66'), fogc, fog)
    dark = mix(C('#0f2a35'), fogc, fog * 0.9)
    lite = mix(C('#5a98a4'), fogc, fog)
    top = yb - h
    # shaft (slight taper)
    shaft = np.array([(x - w / 2, yb), (x + w / 2, yb), (x + w * 0.46, top + h * 0.28), (x - w * 0.46, top + h * 0.28)])
    ctx.set_source_rgb(*base)
    poly_path(ctx, shaft, True); ctx.fill()
    ctx.save(); poly_path(ctx, shaft, True); ctx.clip()
    # light from above-left: vertical brush bands, courses
    n = max(3, int(w / 18 * detail))
    for k in range(n):
        xx = x - w / 2 + w * (k + 0.5) / n
        c = mix(dark, lite, 0.65 * (1 - (k + 0.5) / n) + 0.1 * rs.rand())
        bristle(ctx, straight(xx, yb, xx + rs.randn() * 2, top + h * 0.28, 0.005, 10), w / n * 1.5, c, rs, nb=4, alpha=0.7, dry=0.2, ragged=0.1)
    if detail > 0.5:
        ys = yb
        while ys > top + h * 0.3:
            ch = rs.uniform(18, 30) * (w / 120)
            ctx.set_source_rgba(*dark, 0.55); ctx.set_line_width(max(1.0, 1.6 * (1 - fog)))
            ctx.move_to(x - w / 2, ys); ctx.line_to(x + w / 2, ys + rs.randn() * 1.5); ctx.stroke()
            ys -= ch
    ctx.restore()
    # belfry stage
    bt, bb = top + h * 0.06, top + h * stage
    bw = w * 0.92
    ctx.set_source_rgb(*mix(base, lite, 0.25))
    poly_path(ctx, np.array([(x - bw / 2, bb), (x + bw / 2, bb), (x + bw / 2, bt + (bb - bt) * 0.12), (x - bw / 2, bt + (bb - bt) * 0.12)]), True)
    ctx.fill()
    openings = []
    nop = nop if nop else (3 if w > 70 else 1)
    for k in range(nop):
        ox = x + (k - (nop - 1) / 2) * bw / nop
        ow = bw / nop * ow_frac
        oh = (bb - bt) * 0.78
        oy1 = bb - (bb - bt) * 0.06
        pts = [(ox - ow / 2, oy1), (ox - ow / 2, oy1 - oh + ow / 2)]
        for a in np.linspace(math.pi, 0, 12):
            pts.append((ox + ow / 2 * math.cos(a), oy1 - oh + ow / 2 - ow / 2 * math.sin(a)))
        pts.append((ox + ow / 2, oy1))
        ctx.set_source_rgb(*mix(C('#04121a'), fogc, fog * 0.7))
        poly_path(ctx, np.array(pts), True); ctx.fill()
        openings.append((ox, oy1 - oh + 0.14 * ow, min(oh * 0.70, ow / 1.28 * 0.96)))
    # cornice
    ctx.set_source_rgb(*mix(lite, dark, 0.2))
    ctx.rectangle(x - bw / 2 - 4, bt, bw + 8, max(3, (bb - bt) * 0.12)); ctx.fill()
    # spire
    sp = np.array([(x - bw / 2 - 3, bt), (x + bw / 2 + 3, bt), (x, top - h * 0.18)])
    ctx.set_source_rgb(*mix(C('#244a58'), fogc, fog))
    poly_path(ctx, sp, True); ctx.fill()
    ctx.save(); poly_path(ctx, sp, True); ctx.clip()
    for k in range(6):
        t = k / 6
        ctx.set_source_rgba(*dark, 0.5); ctx.set_line_width(max(1, 2 * (1 - fog)))
        ctx.move_to(x - bw / 2 * (1 - t), bt - (bt - (top - h * 0.18)) * t); ctx.line_to(x + bw / 2 * (1 - t), bt - (bt - (top - h * 0.18)) * t); ctx.stroke()
    ctx.set_source_rgba(*lite, 0.45)
    poly_path(ctx, np.array([(x - bw / 2, bt), (x, top - h * 0.18), (x - bw * 0.05, bt)]), True); ctx.fill()
    ctx.restore()
    # weed streaming from the cornice
    for k in range(int(3 + 4 * detail)):
        xx = x + rs.uniform(-bw / 2, bw / 2)
        L = h * rs.uniform(0.06, 0.2)
        pts = [(xx + math.sin(j * 0.7 + k) * w * 0.05 + j * 2.0, bb + j * L / 8) for j in range(9)]
        ink_poly(ctx, np.array(pts), np.linspace(w * 0.05, 1.2, 9) * (0.5 + 0.5 * (1 - fog)), mix(C('#1d4a3a'), fogc, fog), alpha=0.8)
    return openings


def houses(ctx, rs, x0, x1, yb, fog, fogc, scale):
    x = x0
    while x < x1:
        w = rs.uniform(60, 130) * scale
        h = rs.uniform(50, 110) * scale
        base = mix(mix(C('#2a5864'), C('#3a4c5c'), rs.rand()), fogc, fog)
        ctx.set_source_rgb(*base)
        ctx.rectangle(x, yb - h, w, h); ctx.fill()
        roof = mix(mix(C('#2f4a60'), C('#4a3a4a'), rs.rand()), fogc, fog)
        ctx.set_source_rgb(*roof)
        poly_path(ctx, np.array([(x - w * 0.08, yb - h), (x + w * 1.08, yb - h), (x + w * 0.5, yb - h - w * rs.uniform(0.28, 0.5))]), True); ctx.fill()
        ctx.set_source_rgba(*mix(C('#d5b57a'), fogc, fog), 0.55 * (1 - fog) + 0.1)
        for k in range(rs.randint(1, 4)):
            ctx.rectangle(x + rs.uniform(0.1, 0.7) * w, yb - h + rs.uniform(0.2, 0.7) * h, w * 0.1, h * 0.14); ctx.fill()
        x += w * rs.uniform(0.7, 1.2)


def build(seed=555):
    import time
    t0 = time.time()
    rs = RS(seed)
    yy, xx = np.mgrid[0:PH, 0:PW].astype(np.float32)
    und = np.zeros((PH, PW, 3), np.float32)
    ys = np.arange(PH, dtype=np.float32)
    colr = np.stack([water_col(y) for y in ys[::8]], 0)
    for k in range(3):
        und[..., k] = np.interp(ys, ys[::8], colr[:, k])[:, None]
    # moonlight bloom under the surface (top-left) and soft vignette
    mglow = np.exp(-(np.hypot(xx - 560, yy - 60) / 700.0) ** 1.4)
    und += mglow[..., None] * np.array([0.10, 0.24, 0.26], np.float32) * 0.9
    cv = Cv(PW, PH)
    cv.set_rgb(np.clip(und, 0, 1))
    ctx = cv.ctx
    nz = fbm(PH, PW, seed, cell=220, octaves=3)

    def cf(xs, ys_):
        ix = np.clip(xs.astype(int), 0, PW - 1); iy = np.clip(ys_.astype(int), 0, PH - 1)
        return und[iy, ix] * (1 + 0.05 * nz[iy, ix][:, None])
    paint_field(ctx, (0, 0, PW, PH), cf, rs, angle=-1, bw=70, blen=300, alpha=0.5, dry=0.1, density=1.0)
    # god rays through the water column (broad translucent wedges, brush-edged)
    for k in range(11):
        x0 = rs.uniform(-100, PW)
        wtop = rs.uniform(20, 60)
        wbot = wtop + rs.uniform(110, 260)
        dx = rs.uniform(180, 420)
        poly = np.array([(x0 - wtop, 80), (x0 + wtop, 80), (x0 + dx + wbot, PH - 120), (x0 + dx - wbot, PH - 120)])
        ctx.set_source_rgba(0.60, 0.92, 0.95, rs.uniform(0.035, 0.07))
        poly_path(ctx, poly, True); ctx.fill()
    # far layer
    fogc3 = water_col(1800) * 1.15
    rs3 = RS(seed + 3)
    far_towers = []
    for k in range(13):
        x = rs3.uniform(40, PW - 40)
        h = rs3.uniform(260, 420)
        far_towers.append((x, 2010, rs3.uniform(40, 62), h))
    houses(ctx, rs3, -50, PW + 50, 2020, 0.82, fogc3, 0.8)
    houses(ctx, rs3, -50, PW + 50, 2050, 0.76, fogc3, 0.95)
    ops = []
    for (x, yb, w, h) in far_towers:
        for (ox, oy, bh) in tower_u(ctx, rs3, x, yb, w, h, 0.80, fogc3, 0.3, nop=1, ow_frac=0.62, stage=0.26):
            ops.append(dict(x=ox, y=oy, s=bh, layer=3, tw=rs3.randint(1 << 20)))
    ctx.set_source_rgba(*fogc3, 0.0)
    veil = cairo.LinearGradient(0, 1400, 0, 2150)
    veil.add_color_stop_rgba(0, fogc3[0], fogc3[1], fogc3[2], 0.0)
    veil.add_color_stop_rgba(1, fogc3[0], fogc3[1], fogc3[2], 0.32)
    ctx.set_source(veil); ctx.rectangle(0, 1400, PW, 760); ctx.fill()
    # mid layer
    fogc2 = water_col(2000) * 1.05
    rs2 = RS(seed + 2)
    mid = [(260, 2120, 92, 560), (700, 2110, 104, 640), (1130, 2125, 84, 520), (1500, 2115, 110, 680), (1860, 2120, 90, 540)]
    houses(ctx, rs2, -50, PW + 50, 2130, 0.52, fogc2, 1.2)
    for (x, yb, w, h) in mid:
        for (ox, oy, bh) in tower_u(ctx, rs2, x, yb, w, h, 0.50, fogc2, 0.7, nop=2, ow_frac=0.58, stage=0.27):
            ops.append(dict(x=ox, y=oy, s=bh, layer=2, tw=rs2.randint(1 << 20)))
    veil = cairo.LinearGradient(0, 1500, 0, 2250)
    veil.add_color_stop_rgba(0, fogc2[0], fogc2[1], fogc2[2], 0.0)
    veil.add_color_stop_rgba(1, fogc2[0], fogc2[1], fogc2[2], 0.22)
    ctx.set_source(veil); ctx.rectangle(0, 1500, PW, 760); ctx.fill()
    # near layer (big towers framing the shot)
    fogc1 = water_col(2200)
    rs1 = RS(seed + 1)
    near = [(430, 2290, 190, 1150), (1540, 2300, 170, 1000)]
    houses(ctx, rs1, -50, PW + 50, 2250, 0.28, fogc1, 1.8)
    for (x, yb, w, h) in near:
        for (ox, oy, bh) in tower_u(ctx, rs1, x, yb, w, h, 0.20, fogc1, 1.0, nop=1, ow_frac=0.74, stage=0.30):
            ops.append(dict(x=ox, y=oy, s=bh, layer=1, tw=rs1.randint(1 << 20)))
    # seabed with kelp, coral
    ctx.set_source_rgb(*mix(C('#0b2a34'), C('#06222b'), 0.5))
    ctx.rectangle(0, 2255, PW, PH - 2255); ctx.fill()
    for k in range(70):
        x = rs.uniform(0, PW); y = rs.uniform(2230, PH)
        L = rs.uniform(120, 360) * (0.6 + (y - 2230) / 200)
        pts = [(x + math.sin(j * 0.6 + k) * 14 + j * 1.5, y - j * L / 11) for j in range(12)]
        ink_poly(ctx, np.array(pts), np.linspace(10, 2, 12), mix(C('#134a3a'), C('#0a2a2e'), rs.rand()), alpha=0.9)
    for k in range(30):
        x = rs.uniform(0, PW); y = rs.uniform(2250, PH)
        for j in range(rs.randint(4, 9)):
            a = rs.uniform(-0.9, 0.9)
            ln = rs.uniform(20, 56)
            ink_poly(ctx, np.array([(x, y), (x + math.sin(a) * ln * 0.5, y - ln * 0.5), (x + math.sin(a) * ln, y - ln)]),
                     np.array([9, 6, 2]), mix(C('#b86a5a'), C('#3a6a8a'), rs.rand()) * 0.6, alpha=0.85)
    for k in range(260):    # shells / pebbles on the seabed
        x = rs.uniform(0, PW); y = rs.uniform(2260, PH)
        ctx.set_source_rgba(*mix(C('#2c5a64'), C('#6a9aa0'), rs.rand()), 0.6)
        ctx.arc(x, y, rs.uniform(2, 8), 0, 2 * math.pi); ctx.fill()
    img = cv.rgb()
    img = gouache_finish(img, seed=11)
    np.save(os.path.join(PLATES, 'under_plate.npy'), u8(img))
    np.save(os.path.join(PLATES, 'under_ops.npy'), np.array([(o['x'], o['y'], o['s'], o['layer'], o['tw']) for o in ops], np.float64))
    print('under', time.time() - t0, len(ops), flush=True)


def plate():
    if 'p' not in _C:
        _C['p'] = np.load(os.path.join(PLATES, 'under_plate.npy')).astype(np.float32) / 255.0
        _C['ops'] = np.load(os.path.join(PLATES, 'under_ops.npy'))
    return _C['p'], _C['ops']


# ---------------------------------------------------------------- bells (cheap 2D cels)
def bell2d(ctx, x, y, h, tilt, pal, glow=0.0, rs=None):
    """a hanging bell as a cel (screen coords, y down): silhouette, lit left side, shaded right side, lip band. (x,y)=crown."""
    prof = [(0.0, 0.64), (0.025, 0.605), (0.07, 0.535), (0.14, 0.46), (0.24, 0.395), (0.38, 0.335), (0.54, 0.285),
            (0.70, 0.245), (0.83, 0.215), (0.92, 0.17), (0.97, 0.10), (1.0, 0.05)]
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(tilt)
    left = [(-r * h, (1.0 - hh) * h) for hh, r in prof][::-1]
    right = [(r * h, (1.0 - hh) * h) for hh, r in prof]
    pts = np.array(left + right)
    ctx.set_source_rgb(*pal['mid'])
    poly_path(ctx, pts, True); ctx.fill()
    ctx.save(); poly_path(ctx, pts, True); ctx.clip()
    ctx.set_source_rgb(*pal['lo'])
    poly_path(ctx, np.array([(0.10 * h, -0.05 * h), (0.75 * h, -0.05 * h), (0.75 * h, 1.1 * h), (0.10 * h, 1.1 * h)]), True); ctx.fill()
    ctx.set_source_rgba(*pal['hi'], 0.85)
    poly_path(ctx, np.array([(-0.60 * h, 0.95 * h), (-0.44 * h, 0.95 * h), (-0.22 * h, 0.06 * h), (-0.27 * h, 0.06 * h)]), True); ctx.fill()
    ctx.set_source_rgb(*pal['lip'])
    ctx.rectangle(-h, 0.935 * h, 2 * h, 0.12 * h); ctx.fill()
    ctx.set_source_rgba(*pal['deep'], 0.8); ctx.set_line_width(max(1.0, h * 0.012))
    for hb in (0.925, 0.88, 0.18):
        ctx.move_to(-h, hb * h); ctx.line_to(h, hb * h); ctx.stroke()
    if glow > 0:
        g = cairo.RadialGradient(0, 0.62 * h, 0, 0, 0.62 * h, 0.8 * h)
        g.add_color_stop_rgba(0, 1, 0.95, 0.8, 0.6 * glow)
        g.add_color_stop_rgba(1, 1, 0.95, 0.8, 0)
        ctx.set_source(g)
        ctx.rectangle(-h, -0.1 * h, 2 * h, 1.3 * h); ctx.fill()
    ctx.restore()
    ctx.set_source_rgba(*(pal['deep'] * 0.4), 0.85)
    ctx.set_line_width(max(0.9, h * 0.02))
    poly_path(ctx, pts, True); ctx.stroke()
    ctx.set_source_rgb(*pal['deep'])
    ctx.arc(0, 1.0 * h, max(1.2, 0.05 * h), 0, 2 * math.pi); ctx.fill()
    ctx.restore()


def ring_arcs(ctx, x, y, r, a, rs, col=(0.80, 0.96, 0.98), aspect=1.0, wid=3.0, n=7):
    """hand-flicked sound rings around a bell: broken, tapered arcs, each unique."""
    if a <= 0.01 or r < 3:
        return
    th0 = rs.uniform(0, 6.28)
    for j in range(n):
        span = rs.uniform(0.35, 0.9)
        c = th0 + j * (2 * math.pi / n) + rs.uniform(-0.2, 0.2)
        ang = np.linspace(c - span / 2, c + span / 2, 12)
        rr = r * (1 + 0.04 * rs.randn())
        pts = np.stack([x + rr * np.cos(ang), y + rr * aspect * np.sin(ang)], 1)
        ink_poly(ctx, pts, wid * taper(12, 0.35, 0.35, 0.05) * (0.7 + 0.6 * rs.rand()), col, alpha=a)


def marine_snow(ctx, t, cy, n=160, seed=9, amp=0.5):
    rs = RS(seed)
    for i in range(n):
        x = rs.uniform(0, W)
        y0 = rs.uniform(0, H)
        sp = rs.uniform(8, 26)
        y = (y0 - sp * t + 20 * math.sin(t * 0.4 + i)) % H
        x += 14 * math.sin(t * 0.3 + i * 1.7)
        r = rs.uniform(0.8, 2.6)
        a = amp * rs.uniform(0.2, 0.8) * (0.6 + 0.4 * math.sin(t * 1.4 + i))
        ctx.set_source_rgba(0.8, 0.95, 0.97, a)
        ctx.arc(x, y, r, 0, 2 * math.pi)
        ctx.fill()


if __name__ == '__main__':
    build()


# ------------------------------------------------------------------ per-frame composition
def _bells():
    if 'bells' in _C:
        return _C['bells']
    p, ops = plate()
    rs = RS(1234)
    bells = []
    for (x, y, s, layer, tw) in ops:
        bells.append(dict(x=x, y=y, h=s, layer=int(layer), seed=int(tw), extra=False))
    # hundreds more: shop bells, lantern bells and eave bells all over the drowned streets
    for k in range(230):
        layer = [3, 3, 3, 2, 2, 2, 2, 1][rs.randint(8)]
        x = rs.uniform(20, PW - 20)
        if layer == 3:
            y = rs.uniform(1760, 2020); h = rs.uniform(12, 22)
        elif layer == 2:
            y = rs.uniform(1850, 2110); h = rs.uniform(20, 38)
        else:
            y = rs.uniform(2010, 2230); h = rs.uniform(38, 70)
        bells.append(dict(x=x, y=y, h=h, layer=layer, seed=int(rs.randint(1 << 20)), extra=True))
    _C['bells'] = bells
    return bells


def bell_palette(layer, dawn=0.0):
    fog = {1: 0.12, 2: 0.4, 3: 0.68}[layer]
    fogc = water_col(1900)
    base = dict(hi=C('#9fdcc8'), mid=C('#3f8f86'), lo=C('#1c5a62'), deep=C('#0a2a34'), lip=C('#8a7442'))
    out = {}
    for k, v in base.items():
        v = mix(v, C('#ffe0a0') * 0.9, dawn * 0.35 if k in ('hi', 'mid') else 0)
        out[k] = mix(v, fogc, fog)
    return out


def bell_state(b, t, events):
    """returns (tilt, glow, [(dt, strength)...]) for a bell given the ring events that concern it."""
    tilt = 0.012 * math.sin(t * 1.3 + b['seed'] % 7)
    glow = 0.0
    rings = []
    for (te, strength, sel) in events:
        if not sel(b):
            continue
        t_b = te(b) if callable(te) else te
        dt = t - t_b
        if dt < 0 or dt > 1.6:
            continue
        a = strength * (0.35 if b['layer'] == 3 else 0.28 if b['layer'] == 2 else 0.12)
        tilt += a * math.exp(-dt * 2.4) * math.sin(dt * 17.0 + (b['seed'] % 5))
        glow = max(glow, strength * math.exp(-dt * 3.0))
        rings.append((dt, strength))
    return tilt, glow, rings


def u_frame(f, t, cy, events, dawn=0.0, bubbles=None, extra_glow=0.0, ring_col=(0.82, 0.97, 0.98), extras=0.0):
    p, ops = plate()
    img = p[int(cy):int(cy) + H].copy()
    # slow breathing rays (additive)
    cv = Cv(W, H)
    ctx = cv.ctx
    ctx.translate(0, -cy)
    rs = RS(31)
    for i in range(9):
        x0 = rs.uniform(-100, PW)
        wtop = rs.uniform(20, 50); wbot = wtop + rs.uniform(110, 240); dx = rs.uniform(180, 380)
        a = 0.03 + 0.025 * math.sin(t * 0.55 + i * 1.9)
        poly = np.array([(x0 - wtop, 80), (x0 + wtop, 80), (x0 + dx + wbot, PH - 120), (x0 + dx - wbot, PH - 120)])
        ctx.set_source_rgba(0.62, 0.95, 0.97, max(0.0, a) * (1 + 1.5 * dawn))
        poly_path(ctx, poly, True); ctx.fill()
    # surface (underside of the sea): bright rippled ceiling with the moon smeared across it
    if cy < 260:
        ctx.set_source_rgba(0.82, 0.98, 0.98, 0.35)
        g = cairo.LinearGradient(0, 0, 0, 220)
        g.add_color_stop_rgba(0, 0.9, 1.0, 1.0, 0.75)
        g.add_color_stop_rgba(1, 0.5, 0.9, 0.95, 0.0)
        ctx.set_source(g); ctx.rectangle(0, 0, PW, 240); ctx.fill()
        rsw = RS(77)
        for k in range(150):
            x = rsw.uniform(-40, PW) ; y = rsw.uniform(10, 200)
            ph = rsw.uniform(0, 6.28)
            L = rsw.uniform(40, 200)
            x += 18 * math.sin(t * 0.7 + ph)
            pts = straight(x, y, x + L, y + math.sin(ph) * 3, 0.01, 6)
            ink_poly(ctx, pts, 3.0 * taper(6, 0.3, 0.3, 0.1), (0.95, 1.0, 1.0), alpha=0.25 + 0.2 * math.sin(t * 1.6 + ph))
        moon = cairo.RadialGradient(560 + 20 * math.sin(t * 0.8), 40, 10, 560, 40, 340)
        moon.add_color_stop_rgba(0, 1, 1, 0.95, 0.85)
        moon.add_color_stop_rgba(1, 0.8, 1, 1, 0)
        ctx.set_source(moon); ctx.rectangle(0, 0, PW, 400); ctx.fill()
    a, al = cv.arr()
    img = over(img, a, al)
    # bells
    bl = _bells()
    cv = Cv(W, H)
    ctx = cv.ctx
    ctx.translate(0, -cy)
    ring_draws = []
    for b in sorted(bl, key=lambda b: -b['layer']):
        y_ = b['y']
        if y_ + b['h'] < cy - 50 or y_ - b['h'] > cy + H + 50:
            continue
        tilt, glow, rings = bell_state(b, t, events)
        pal = bell_palette(b['layer'], dawn)
        if b['extra'] and extras <= 0.0:
            continue
        if b['extra']:
            ctx.set_source_rgba(*pal['deep'], 0.9); ctx.set_line_width(max(1.0, b['h'] * 0.06))
            ctx.move_to(b['x'] - b['h'] * 0.9, y_ - b['h'] * 0.08); ctx.line_to(b['x'], y_ - b['h'] * 0.06); ctx.stroke()
        else:
            ctx.set_source_rgba(*pal['deep'], 0.95); ctx.set_line_width(max(1.5, b['h'] * 0.06))
            ctx.move_to(b['x'] - b['h'] * 0.8, y_ - b['h'] * 0.05); ctx.line_to(b['x'] + b['h'] * 0.8, y_ - b['h'] * 0.05); ctx.stroke()
        if b['extra']:
            ctx.push_group()
        bell2d(ctx, b['x'], y_, b['h'], tilt, pal, glow=min(1.0, glow + extra_glow))
        if b['extra']:
            ctx.pop_group_to_source()
            ctx.paint_with_alpha(min(1.0, extras * (0.30 + 0.9 * glow)))
        for (dt, st) in rings:
            ring_draws.append((b, dt, st))
    # sound rings on top of everything
    for (b, dt, st) in ring_draws:
        rsr = RS(b['seed'] + int(dt * 20))
        for k in range(1 if b['extra'] else 3):
            d0 = dt - k * 0.14
            if d0 < 0:
                continue
            r = b['h'] * (0.9 + 5.2 * d0 ** 0.8) * (0.8 + 0.4 * st)
            al_ = st * max(0.0, 1 - d0 / 1.3) * (0.9 - 0.2 * k)
            ring_arcs(ctx, b['x'], b['y'] + b['h'] * 0.6, r * (0.55 if b['extra'] else 1.0), al_ * (0.55 if b['extra'] else 1.0), rsr, col=ring_col, aspect=0.95, wid=max(1.1, b['h'] * (0.04 if b['extra'] else 0.07)), n=(3 if b['extra'] else 7))
    if bubbles:
        for bs in bubbles:
            bs.draw(ctx, t)
    a, al = cv.arr()
    img = over(img, a, al)
    # marine snow in screen space
    cv = Cv(W, H)
    marine_snow(cv.ctx, t, cy)
    a, al = cv.arr()
    img = over(img, a, al)
    # dawn glow from below (warm), strongest at the seabed
    if dawn > 0:
        yy = (np.arange(H) + cy) / PH
        g = (smoothstep(0.35, 1.0, yy) ** 1.2)[:, None, None] * np.array([1.0, 0.72, 0.38], np.float32) * 0.55 * dawn
        img = img + g * (1 - img) * 0.9
    return img
