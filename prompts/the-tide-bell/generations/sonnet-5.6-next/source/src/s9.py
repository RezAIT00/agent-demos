"""s9.py - Shot 9, The Small Bell (0:52-1:00): quiet returns. Small waves lap at the stone. A tiny brass shop bell
trailing a ribbon of seaweed washes onto the ledge at the otter's paws. It picks it up, gives it one small shake,
then looks at us. Fade to paper. The title is brushed in ink; a red hanko seal; one line of lettering. Fade to black."""
import math
import numpy as np
from core import *
import otter as O
import anim
from anim import Track, ease, blink_curve, ear_flick
import fx
import brushtext as BT
from tower import paint_stone_quad, seaweed

_C = {}
HZ = 472
CAM = Cam((0.0, 0.9, -1.5), (0.0, 0.9 - 0.2, 6.0), 38.0, shift=(0, 0))
Z_FAR = 7.0
SUN = (1500, 430)
T_FADE0, T_FADE1 = 3.55, 4.15
T_TITLE = 4.1
T_SEAL = 5.75
T_SUB = 5.9
T_BLACK0, T_BLACK1 = 7.55, 8.0
BELL_REST = np.array([985.0, 872.0])


def horizon_fix():
    # camera pitch gives the horizon where we want it
    return CAM.cy - CAM.f * math.tan(math.atan2(0.2, 7.5))


def pr(x, y, z):
    return CAM.project(np.array([x, y, z]))


def build():
    rs = RS(909)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    hz = HZ
    t = np.clip(yy / hz, 0, 1)
    stops = [(0.0, C('#3f82b8')), (0.35, C('#7fb4d0')), (0.7, C('#f5d6a4')), (1.0, C('#f6c88a'))]
    ts = np.array([s[0] for s in stops])
    sky = np.stack([np.interp(t, ts, [s[1][k] for s in stops]) for k in range(3)], -1).astype(np.float32)
    d = np.hypot(xx - SUN[0], yy - SUN[1])
    sky += np.exp(-(d / 380.0) ** 1.4)[..., None] * np.array([0.20, 0.12, 0.02], np.float32)
    cv = Cv(W, H); cv.set_rgb(np.clip(sky, 0, 1)); ctx = cv.ctx

    def cf(xs, ys):
        ix = np.clip(xs.astype(int), 0, W - 1); iy = np.clip(ys.astype(int), 0, H - 1)
        return sky[iy, ix]
    paint_field(ctx, (0, 0, W, hz + 10), cf, rs, angle=-2, bw=70, blen=300, alpha=0.5, dry=0.1, density=1.1)
    for (cx, cy, L_, a, sc) in ((380, 200, 700, -3, 1.0), (1150, 110, 620, -2, 0.9), (1750, 250, 520, -4, 0.8), (700, 360, 560, 2, 0.7)):
        for k in range(14):
            x0 = cx - L_ / 2 + rs.randn() * 30
            y0 = cy + rs.randn() * 18 * sc
            pts = straight(x0, y0, x0 + L_ * rs.uniform(0.5, 1.0), y0 + math.tan(math.radians(a)) * L_ * 0.5 + rs.randn() * 6, 0.02, 10)
            bristle(ctx, pts, rs.uniform(12, 44) * sc, mix(C('#ffe6c8'), C('#ffcfb8'), rs.rand()), rs, nb=10, alpha=0.22, dry=0.25, ragged=0.6)
    sky_img = gouache_finish(cv.rgb(), seed=31)
    np.save(os.path.join(PLATES, 's9_sky.npy'), u8(sky_img))
    # sea
    t2 = np.clip((yy - hz) / (H - hz), 0, 1)
    ss = [(0.0, C('#f6d49c')), (0.04, C('#7fc4b8')), (0.3, C('#2f9a98')), (1.0, C('#14707e'))]
    ts2 = np.array([s[0] for s in ss])
    sea = np.stack([np.interp(t2, ts2, [s[1][k] for s in ss]) for k in range(3)], -1).astype(np.float32)
    wc = 14 + 360 * t2 ** 1.1
    sea += (np.exp(-((xx - SUN[0]) / wc) ** 2) * (0.20 + 0.4 * (1 - t2)))[..., None] * np.array([0.45, 0.32, 0.10], np.float32)
    cv = Cv(W, H); cv.set_rgb(np.clip(sea, 0, 1)); ctx = cv.ctx
    nz = fbm(H, W, 12, cell=120)

    def cs(xs, ys):
        ix = np.clip(xs.astype(int), 0, W - 1); iy = np.clip(ys.astype(int), 0, H - 1)
        return sea[iy, ix] * (1 + 0.06 * nz[iy, ix][:, None])
    for (a_, b_, bw, bl) in ((hz - 3, hz + 60, 6, 80), (hz + 40, hz + 200, 12, 130), (hz + 180, H, 24, 200)):
        paint_field(ctx, (0, a_, W, b_), cs, rs, angle=0, bw=bw, blen=bl, alpha=0.7, dry=0.2, density=1.6, cj=0.05)
    sea_img = gouache_finish(cv.rgb(), seed=33)
    np.save(os.path.join(PLATES, 's9_sea.npy'), u8(sea_img))
    # glitter loops under the sun
    for k in range(6):
        cvg = Cv(W, H); cg = cvg.ctx
        rb = RS(77); rr = RS(300 + k)
        for i in range(700):
            u = rb.rand(); tt = u ** 1.5
            sy = hz + 4 + (H - hz - 8) * tt
            wcol = 14 + 330 * tt ** 1.1
            sx = SUN[0] + rb.randn() * wcol * 0.55
            ph = rb.uniform(0, 6.28)
            v = math.sin(2 * math.pi * k / 6 + ph)
            if v < 0.1:
                continue
            L = 6 + (rb.rand() ** 2) * (10 + 110 * tt)
            th_ = 1.0 + 3.0 * tt
            pts = straight(sx - L / 2, sy, sx + L / 2, sy, 0, 5)
            a = min(1.0, 0.25 + 0.75 * v) * (0.45 + 0.55 * math.exp(-((sx - SUN[0]) / wcol) ** 2))
            bristle(cg, pts, th_, C('#fff4c8'), rr, nb=2, alpha=a, ragged=0.5, step=5)
        a_, al_ = cvg.arr()
        save_pm(os.path.join(PLATES, f's9_glit{k}.npy'), a_, al_)
    # the ledge: sun-warmed flagstones in perspective, a worn lip at the sea edge, moss, weed and old barnacles
    cv = Cv(W, H)
    ctx = cv.ctx
    z = 2.0
    rows = []
    while z < Z_FAR:
        dz = rs.uniform(0.75, 1.0)
        x = -9.0 - rs.uniform(0, 0.8)
        while x < 9.0:
            dx = rs.uniform(0.75, 1.15)
            q = np.array([pr(x, 0, z + dz)[:2], pr(x + dx, 0, z + dz)[:2], pr(x + dx, 0, z)[:2], pr(x, 0, z)[:2]])
            far_k = smoothstep(2.0, Z_FAR, z)
            col = mix(C('#d9bf94'), C('#c9a888'), rs.rand()) * (0.98 - 0.2 * far_k)
            if rs.rand() < 0.14:
                col = mix(col, C('#7a9a72'), 0.45)       # moss-stained
            if rs.rand() < 0.12:
                col = mix(col, C('#8a96a0'), 0.35)       # wet, slate
            paint_stone_quad(ctx, rs, q, np.clip(col, 0, 1), hl=True, strokes=4)
            x += dx
        z += dz
    # worn lip along the sea edge
    lip = np.array([pr(-9, 0, Z_FAR)[:2], pr(9, 0, Z_FAR)[:2], pr(9, -0.25, Z_FAR + 0.15)[:2], pr(-9, -0.25, Z_FAR + 0.15)[:2]])
    paint_stone_quad(ctx, rs, lip, C('#e8d3a6'), hl=True, strokes=5)
    for k in range(24):
        xw = rs.uniform(-6, 6)
        p = pr(xw, 0, rs.uniform(2.5, Z_FAR))[:2]
        sc = float(CAM.scale_at(np.array([xw, 0, 4.0])))
        seaweed(ctx, rs, p, sc * rs.uniform(0.06, 0.3), sc * rs.uniform(0.02, 0.04), hang=0.0 + 0.15, cols=(C('#3a5a30'), C('#6a8a3a'), C('#b8c060')))
    a, al = cv.arr()
    a = gouache_finish(a * 1.0, seed=35) * al[..., None]
    save_pm(os.path.join(PLATES, 's9_ledge.npy'), a, al)
    print('s9 built', flush=True)


def Pl(name):
    if name not in _C:
        _C[name] = np.load(os.path.join(PLATES, name + '.npy')).astype(np.float32) / 255.0
    return _C[name]


# ------------------------------------------------------------------ waves
def wave_front(t, t0, t1, depth, x):
    """z of the leading edge of a lap that rises from the lip and slips back (None if inactive)."""
    if t < t0 or t > t1:
        return None
    u = (t - t0) / (t1 - t0)
    bump = math.sin(math.pi * u ** 0.75) ** 0.9
    return Z_FAR - depth * bump + 0.18 * math.sin(x * 1.1 + u * 3.0) + 0.1 * math.sin(x * 2.7 - u * 5)


WAVES = [(0.35, 1.7, 1.5), (1.0, 2.55, 3.2), (3.1, 4.2, 1.2), (4.3, 5.4, 0.9)]


def draw_waves(ctx, t):
    xs = np.linspace(-6.5, 6.5, 70)
    for wi, (t0, t1, depth) in enumerate(WAVES):
        zs = [wave_front(t, t0, t1, depth, x) for x in xs]
        if zs[0] is None:
            continue
        u = (t - t0) / (t1 - t0)
        fade = min(1.0, (1 - u) * 3.0)
        front = np.array([pr(x, 0, z)[:2] for x, z in zip(xs, zs)])
        back = np.array([pr(x, 0, Z_FAR + 0.1)[:2] for x in xs])
        poly = np.concatenate([front, back[::-1]], 0)
        # thin sheet of clear water over the stone: turquoise, translucent
        ctx.set_source_rgba(0.35, 0.78, 0.78, 0.55 * fade)
        poly_path(ctx, poly, True)
        ctx.fill()
        ctx.set_source_rgba(0.9, 1.0, 0.95, 0.12 * fade)
        poly_path(ctx, np.concatenate([front, (front * 0.5 + back * 0.5)[::-1]], 0), True)
        ctx.fill()
        # darker wet stone left behind
        ctx.set_source_rgba(0.28, 0.24, 0.2, 0.18 * (1 - 0.4 * fade))
        wet = np.concatenate([front, (front * 0.0 + back)[::-1]], 0)
        poly_path(ctx, wet, True)
        ctx.fill()
        # the scalloped foam edge: individually flicked dashes
        rs = RS(40 + wi)
        i = 0
        n = len(front)
        while i < n - 2:
            L = rs.randint(2, 6); gap = rs.randint(0, 2)
            idx = np.arange(i, min(i + L, n)); i += L + gap
            if len(idx) < 2:
                continue
            seg_ = front[idx] + np.stack([rs.randn(len(idx)) * 1.2, -rs.uniform(0, 4, len(idx))], 1)
            w = float(CAM.scale_at(np.array([0, 0, 4.0]))) * 0.018 * (0.7 + 0.6 * rs.rand())
            ink_poly(ctx, seg_ + np.array([0, w * 0.8]), w * taper(len(seg_), 0.3, 0.3, 0.1), (0.35, 0.55, 0.55), alpha=0.35 * fade)
            ink_poly(ctx, seg_, w * taper(len(seg_), 0.3, 0.3, 0.1), (1.0, 1.0, 0.96), alpha=0.95 * fade)
        # a few trailing lines of light behind the front
        for k in range(3):
            off = 0.22 * (k + 1)
            zz = [min(Z_FAR, z + off) for z in zs]
            ln = np.array([pr(x, 0, z)[:2] for x, z in zip(xs, zz)])
            for j in range(0, n - 10, 12):
                ink_poly(ctx, ln[j:j + 8], np.full(8, 2.4) * taper(8, 0.3, 0.3, 0.1), (1, 1, 0.95), alpha=0.35 * fade * (1 - k * 0.25))


def wave_z_at(t, x):
    """leading edge z of the wave that carries the bell."""
    return wave_front(t, WAVES[1][0], WAVES[1][1], WAVES[1][2], x)


# ------------------------------------------------------------------ bell
def shop_bell(ctx, x, y, h, tilt, t, ribbon=True, glow=0.0):
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(tilt)
    ink = C('#3a2410')
    # seaweed ribbon trailing from the handle
    if ribbon:
        n = 12
        pts = []
        for k in range(n):
            f = k / (n - 1)
            pts.append((-h * 0.12 - f * h * 1.25 + math.sin(t * 3.1 + f * 4.2) * h * 0.20 * f, -h * 0.60 + f * h * 1.25 + math.sin(t * 2.3 + f * 3.0) * h * 0.10 * f))
        pts = np.array(pts)
        ink_poly(ctx, pts, np.linspace(h * 0.30, h * 0.10, n), C('#1f3a1a'), alpha=0.98)
        ink_poly(ctx, pts + np.array([0, -h * 0.04]), np.linspace(h * 0.13, h * 0.03, n), C('#8ab04a'), alpha=0.9)
    # handle loop
    ctx.set_source_rgb(*ink)
    ctx.set_line_width(h * 0.10)
    ctx.arc(0, -h * 0.64, h * 0.14, math.pi, 2 * math.pi)
    ctx.stroke()
    # body: dome and flared skirt
    prof = [(-0.46, 0.0), (-0.43, -0.30), (-0.30, -0.60), (0.0, -0.74), (0.30, -0.60), (0.43, -0.30), (0.46, 0.0), (0.58, 0.06), (0.58, 0.14), (-0.58, 0.14), (-0.58, 0.06)]
    pts = np.array([(px * h, py * h) for (px, py) in prof])
    pts = catmull(pts, 6, closed=True)
    ctx.set_source_rgb(*C('#d9a436'))
    poly_path(ctx, pts, True); ctx.fill()
    ctx.save(); poly_path(ctx, pts, True); ctx.clip()
    ctx.set_source_rgb(*C('#8a5a20'))
    ctx.arc(h * 0.34, -h * 0.12, h * 0.72, 0, 2 * math.pi); ctx.fill()
    ctx.set_source_rgb(*C('#e0b244'))
    ctx.arc(-h * 0.06, -h * 0.26, h * 0.68, 0, 2 * math.pi); ctx.fill()
    ctx.set_source_rgba(*C('#fff2a8'), 0.95)
    poly_path(ctx, np.array([(-h * 0.36, -h * 0.05), (-h * 0.26, -h * 0.05), (-h * 0.18, -h * 0.55), (-h * 0.27, -h * 0.5)]), True); ctx.fill()
    ctx.set_source_rgb(*C('#7a4a1a'))
    ctx.rectangle(-h, h * 0.02, 2 * h, h * 0.06); ctx.fill()
    ctx.restore()
    ink_poly(ctx, pts, np.full(len(pts), max(1.6, h * 0.045)), ink, closed=True)
    # verdigris spots (it has been in the sea a long time)
    rs = RS(5)
    for k in range(7):
        ctx.set_source_rgba(*C('#4fa08a'), 0.7)
        ctx.arc(rs.uniform(-0.4, 0.3) * h, rs.uniform(-0.55, 0.0) * h, rs.uniform(0.02, 0.05) * h, 0, 2 * math.pi); ctx.fill()
    # clapper
    ctx.set_source_rgb(*ink)
    ctx.arc(0, h * 0.2, h * 0.06, 0, 2 * math.pi); ctx.fill()
    ctx.restore()


def ting_marks(ctx, x, y, h, a, seed=1):
    """tiny hand-drawn sound ticks around the shaken bell"""
    rs = RS(seed)
    for k in range(5):
        ang = -math.pi / 2 + (k - 2) * 0.55 + rs.uniform(-0.1, 0.1)
        r0 = h * (0.95 + 0.15 * rs.rand())
        r1 = r0 + h * rs.uniform(0.25, 0.5)
        p0 = np.array([x + math.cos(ang) * r0, y - h * 0.3 + math.sin(ang) * r0])
        p1 = np.array([x + math.cos(ang) * r1, y - h * 0.3 + math.sin(ang) * r1])
        ink_poly(ctx, np.array([p0, (p0 + p1) / 2, p1]), np.array([h * 0.07, h * 0.06, h * 0.015]), (1.0, 0.96, 0.7), alpha=a)


# ------------------------------------------------------------------ the otter
def track():
    if 'track' not in _C:
        b = O.pose(x=880, y=762, s=600, flip=0, vsign=1.0, sp1=108, sp2=100, nk=-80, hd=-70, yaw=50, pitch=-4, roll=0,
                   fn_u=70, fn_l=40, ff_u=58, ff_l=34, hn_t=22, hn_s=6, hn_f=-8, hf_t=26, hf_s=8, hf_f=-6,
                   t1=150, t2=168, t3=180, eye=1.0, smile=0.3, mouth=0.0, wet=0.2, light=(0.72, -0.35), rim=(0.9, -0.25), lw=0.8,
                   whisk_droop=0.0, ear_flat=0.0)
        keys = [(0.0, {}, 'lin'),
                (1.0, dict(yaw=58, pitch=-2, ly=-0.1, lx=0.2), 'io'),
                # it notices the bell: ears prick, head turns down toward it
                (1.9, dict(yaw=50, pitch=-22, hd=-62, nk=-72, ly=-0.8, lx=0.4, sp1=110, smile=0.2), 'io'),
                # it reaches
                (2.2, dict(sp1=96, sp2=96, nk=-56, hd=-50, y=768, x=900, fn_u=60, fn_l=78, ff_u=66, ff_l=84, yaw=44, pitch=-28, ly=-0.9), 'io'),
                # the paws close on the bell and lift it to the chest
                (2.55, dict(sp1=106, sp2=100, nk=-78, hd=-66, y=762, x=880, fn_u=80, fn_l=-30, ff_u=92, ff_l=-24, yaw=40, pitch=-12, ly=-0.4, smile=0.35), 'io'),
                # looks at us, bell held at its chest
                (3.2, dict(yaw=-4, pitch=2, hd=-70, ly=0.0, lx=0.0, smile=0.5, eye=1.0, fn_u=72, fn_l=-34, ff_u=84, ff_l=-26), 'io'),
                (4.2, dict(), 'lin')]
        _C['track'] = Track(b, keys)
    return _C['track']


def bell_state(t, p_final=None):
    """returns (x,y,h,tilt,ribbon,ting) in screen px for the shop bell at time t, or None if not yet there."""
    h = 82.0
    t_rest = 2.0
    if t < 1.15:
        return None
    # carried by the big lap
    if t < t_rest:
        xw = 0.5
        z = wave_z_at(t, xw)
        if z is None:
            z = 3.6
        z_b = max(z + 0.2, 3.7) if t < 1.8 else 3.7
        # slide from the lip toward its resting place, riding the leading edge
        u = seg(t, 1.15, 1.95)
        zz = Z_FAR - (Z_FAR - 4.55) * float(ease_out(u, 1.6))
        x = 1180 - 180 * float(ease_out(u, 1.4))
        y = 472 + 2974 * 0.9 / (zz + 1.5) * 1.0 * 0.0
        yy = pr(0, 0, zz)[1]
        scale = float(CAM.scale_at(np.array([0, 0, zz]))) / 600.0
        return (x, yy, h * scale * 1.12, 0.12 * math.sin(t * 9) * (1 - u), True, 0.0, 'water')
    return None


def render_scene(f, t):
    sky = Pl('s9_sky').copy()
    sea = Pl('s9_sea')
    m = smoothstep(HZ - 2, HZ + 3, np.arange(H)).astype(np.float32)[:, None, None]
    img = sky * (1 - m) + sea * m
    # sun
    cv = Cv(W, H); ctx = cv.ctx
    g = cairo.RadialGradient(SUN[0], SUN[1], 40, SUN[0], SUN[1], 380)
    g.add_color_stop_rgba(0, 1.0, 0.96, 0.8, 0.5); g.add_color_stop_rgba(1, 1.0, 0.8, 0.5, 0)
    ctx.set_source(g); ctx.paint()
    ctx.save(); ctx.rectangle(0, 0, W, HZ); ctx.clip()
    for (r, c) in ((82, (1.0, 0.82, 0.5, 0.45)), (70, (1.0, 0.9, 0.62, 1.0)), (56, (1.0, 0.96, 0.8, 1.0))):
        ctx.set_source_rgba(*c); ctx.arc(SUN[0], SUN[1], r, 0, 2 * math.pi); ctx.fill()
    ctx.restore()
    a, al = cv.arr()
    img = over(img, a, al)
    gl = Pl('s9_glit%d' % ((f // 3) % 6))
    img = over(img, gl[..., :3], gl[..., 3])
    ledge = Pl('s9_ledge')
    img = over(img, ledge[..., :3], ledge[..., 3])
    # laps of water over the stone
    cv = Cv(W, H); ctx = cv.ctx
    draw_waves(ctx, t)
    a, al = cv.arr()
    img = over(img, a, al)
    # contact shadow of the otter on the stone, and then the otter
    th = (f // 2) * 2 / FPS
    p = track().at(th)
    p['y'] += 2.0 * math.sin(th * 2.1)
    p['ear_n'] += ear_flick(th, 0.8, 16) + ear_flick(th, 2.0, 22) * 0.6
    p['ear_f'] += ear_flick(th, 0.85, 12)
    p['t1'] += 5 * math.sin(th * 1.9); p['t2'] += 8 * math.sin(th * 1.9 + 0.7); p['t3'] += 10 * math.sin(th * 1.9 + 1.4)
    p['eye'] = min(p['eye'], blink_curve(th, 0.55, 0.24, 0.09), blink_curve(th, 3.0, 0.24, 0.1) if th > 2.9 else 1.0)
    # the shake: a quick little double jiggle with the arms
    shake = 0.0
    if 2.7 <= th <= 3.05:
        u = (th - 2.7) / 0.35
        k = int(u * 6)
        shake = (1 if k % 2 == 0 else -1) * (1 - u)
        p['fn_u'] += 10 * shake; p['ff_u'] += 8 * shake; p['fn_l'] += 12 * shake
    cv = Cv(W, H); ctx = cv.ctx
    footy = 1002
    for (cx_, rx_, ry_, al_) in ((p['x'] + 50, 310, 42, 0.30), (p['x'] + 50, 210, 26, 0.22)):
        ctx.save(); ctx.translate(cx_, footy); ctx.scale(rx_, ry_); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore()
        ctx.set_source_rgba(0.34, 0.24, 0.26, al_); ctx.fill()
    a, al = cv.arr()
    img = over(img, a, al)
    pal = O.pal_dawn()
    O.render_otter(img, p, pal)
    # the bell
    cv = Cv(W, H); ctx = cv.ctx
    F = O.fk(p)
    st = bell_state(t)
    if st is not None:
        x, y, h, tilt, rib, ting, kind = st
        shop_bell(ctx, x, y, h, tilt, t, ribbon=True)
    elif t >= 2.0:
        if t < 2.55:
            u = seg(t, 2.1, 2.55)
            wr = F['Wr_n']
            x = BELL_REST[0] * (1 - float(ease_io(u, 2.0))) + (wr[0] + 8) * float(ease_io(u, 2.0))
            y = BELL_REST[1] * (1 - float(ease_io(u, 2.0))) + (wr[1] + 38) * float(ease_io(u, 2.0))
        else:
            wr = (F['Wr_n'] + F['Wr_f']) / 2
            x, y = wr[0] + 6, wr[1] + 40
        tilt = 0.0
        ting_a = 0.0
        if 2.7 <= t <= 3.15:
            u = (t - 2.7) / 0.45
            tilt = 0.45 * math.sin(u * 22.0) * (1 - u)
            ting_a = 0.9 * (1 - u)
        shop_bell(ctx, x, y, 82.0 * 1.0, tilt, t, ribbon=True)
        if ting_a > 0.02:
            ting_marks(ctx, x, y, 82.0, ting_a, seed=int(t * 24))
    a, al = cv.arr()
    img = over(img, a, al)
    # warm sun bloom
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    img = img + np.exp(-(np.hypot(xx - SUN[0], yy - SUN[1]) / 500.0) ** 1.5)[..., None] * np.array([1.0, 0.75, 0.4], np.float32) * 0.03
    return img


def render(f, t=None):
    t = f / FPS if t is None else t
    if t < T_FADE1:
        img = render_scene(f, t)
    else:
        img = None
    # fade to paper: the scene whitens and dissolves into the washi sheet
    if t >= T_FADE0:
        paper = BT.build_paper() if 'paper' not in _C else _C['paper']
        _C['paper'] = paper
        u = float(smoothstep(T_FADE0, T_FADE1, t))
        if img is None:
            img = paper.copy()
        else:
            wash = np.clip(img * (1 - 0.0) + u * 0.45 * (1 - img), 0, 1)
            img = wash * (1 - u) + paper * u
        # ink and seal
        tt = t - T_TITLE
        ts = t - T_SUB
        tseal = t - T_SEAL
        if tt > 0:
            img = BT.render_title(tt, ts if ts > 0 else None, tseal if tseal >= 0 else None)
            fade_in = float(smoothstep(T_FADE0, T_FADE1, t))
            img = img * fade_in + (1 - fade_in) * img
    # fade to black
    if t > T_BLACK0:
        k = float(smoothstep(T_BLACK0, T_BLACK1, t))
        img = img * (1 - k)
    return img


if __name__ == '__main__':
    import sys
    if sys.argv[1:] == ['build']:
        build()
    else:
        import time
        fr = [int(a) for a in sys.argv[1:]] or [30]
        for f in fr:
            t0 = time.time()
            img = render(f)
            print(f, time.time() - t0, flush=True)
            fin = finish(img, f, halation=0.35)
            cv2.imwrite(os.path.join(WORK, f's9_{f}.png'), cv2.cvtColor(u8(fin), cv2.COLOR_RGB2BGR))
