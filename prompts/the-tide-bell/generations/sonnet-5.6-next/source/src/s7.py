"""s7.py - Shot 7, Sunrise (0:39-0:44): the sun clears the horizon. The otter stands on the belfry rail, fur whipping in
the spray, tiny against the sky, mouth slightly open. From the tower outward the sea turns glass-clear in a widening ring."""
import math
import numpy as np
from core import *
import otter as O
import anim
from anim import Track, ease, ear_flick
import fx
import extframe as E
from tower import paint_stone_quad, seaweed

_C = {}
HZ = 560
CAM = Cam((0.0, 6.0, -1.5), (0.0, 6.0, 10.0), 44.0, shift=(0, HZ - H / 2.0))
SUN_X = 1290
SUN_R = 112


def sky_plate():
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    t = np.clip(yy / HZ, 0, 1)
    stops = [(0.0, C('#2b3b6c')), (0.30, C('#6a5486')), (0.55, C('#d98876')), (0.80, C('#ffbc7e')), (1.0, C('#ffe4a8'))]
    ts = np.array([s[0] for s in stops])
    img = np.stack([np.interp(t, ts, [s[1][k] for s in stops]) for k in range(3)], -1).astype(np.float32)
    cv = Cv(W, H); cv.set_rgb(img); ctx = cv.ctx; rs = RS(70)

    def cf(xs, ys):
        ix = np.clip(xs.astype(int), 0, W - 1); iy = np.clip(ys.astype(int), 0, H - 1)
        return img[iy, ix]
    paint_field(ctx, (0, 0, W, HZ + 20), cf, rs, angle=-2, bw=70, blen=320, alpha=0.5, dry=0.1, density=1.1)
    paint_field(ctx, (0, 0, W, HZ + 20), cf, rs, angle=-1, bw=26, blen=170, alpha=0.35, dry=0.25, density=1.0)
    # long torn clouds lit gold underneath, rose on top
    for (cx, cy, L_, a, sc) in ((420, 360, 820, -2, 1.0), (1560, 250, 760, -4, 1.0), (900, 470, 980, 1.5, 0.8), (1750, 470, 600, 2, 0.8), (150, 190, 520, -5, 0.8), (1250, 130, 460, -3, 0.7)):
        for k in range(16):
            x0 = cx - L_ / 2 + rs.randn() * 40
            y0 = cy + rs.randn() * 20 * sc
            pts = straight(x0, y0, x0 + L_ * rs.uniform(0.5, 1.0), y0 + math.tan(math.radians(a)) * L_ * 0.6 + rs.randn() * 8, 0.02, 10)
            c = mix(C('#ff9a8a'), C('#ffd196'), rs.rand())
            bristle(ctx, pts, rs.uniform(12, 52) * sc, c, rs, nb=10, alpha=0.20, dry=0.25, ragged=0.6)
            bristle(ctx, pts + np.array([0, 14 * sc]), rs.uniform(8, 26) * sc, C('#5a4678'), rs, nb=8, alpha=0.12, dry=0.4, ragged=0.6)
    return gouache_finish(cv.rgb(), seed=71)


def sea_plate(dark, seed):
    """sea seen from the belfry: perspective rows of brush strokes."""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    t = np.clip((yy - HZ) / (H - HZ), 0, 1)
    if dark:
        stops = [(0.0, C('#c58a84')), (0.05, C('#4a6a86')), (0.35, C('#1f4a66')), (1.0, C('#0b2a3e'))]
    else:
        stops = [(0.0, C('#ffe0a0')), (0.05, C('#d6d890')), (0.3, C('#6cbc9c')), (1.0, C('#2c9a8c'))]
    ts = np.array([s[0] for s in stops])
    img = np.stack([np.interp(t, ts, [s[1][k] for s in stops]) for k in range(3)], -1).astype(np.float32)
    wcol = 14 + 380 * t ** 1.1
    gl = np.exp(-((xx - SUN_X) / wcol) ** 2) * (0.25 + 0.55 * (1 - t))
    img = img + gl[..., None] * np.array([0.55, 0.40, 0.14], np.float32) * (0.9 if dark else 0.5)
    cv = Cv(W, H); cv.set_rgb(np.clip(img, 0, 1)); ctx = cv.ctx; rs = RS(seed)
    nz = fbm(H, W, seed, cell=120)

    def cs(xs, ys):
        ix = np.clip(xs.astype(int), 0, W - 1); iy = np.clip(ys.astype(int), 0, H - 1)
        return img[iy, ix] * (1 + 0.06 * nz[iy, ix][:, None])
    for (a_, b_, bw, bl) in ((HZ - 3, HZ + 60, 7, 90), (HZ + 40, HZ + 170, 14, 150), (HZ + 150, H, 34, 250)):
        paint_field(ctx, (0, a_, W, b_), cs, rs, angle=0, bw=bw, blen=bl, alpha=0.5, dry=0.1, density=1.2)
    rgb = cv.rgb()
    if not dark:
        # caustic web: Voronoi edges on the sea floor plane, projected, drawn as thin gold lines
        from scipy.spatial import Voronoi
        rr = RS(seed + 4)
        pts = np.stack([rr.uniform(-90, 90, 900), rr.uniform(2, 150, 900)], 1)
        vor = Voronoi(pts)
        cvr = Cv(W, H); rc = cvr.ctx
        for (i, j) in vor.ridge_vertices:
            if i < 0 or j < 0:
                continue
            p0, p1 = vor.vertices[i], vor.vertices[j]
            if not (-95 < p0[0] < 95 and 0 < p0[1] < 160 and -95 < p1[0] < 95 and 0 < p1[1] < 160):
                continue
            a_ = CAM.project(np.array([p0[0], -4.0, p0[1]])); b_ = CAM.project(np.array([p1[0], -4.0, p1[1]]))
            if a_[2] < 1 or b_[2] < 1:
                continue
            w = float(np.clip(CAM.f * 0.22 / a_[2], 0.8, 4.0))
            rc.set_source_rgba(1.0, 0.96, 0.72, 0.30)
            rc.set_line_width(w)
            rc.move_to(a_[0], a_[1]); rc.line_to(b_[0], b_[1]); rc.stroke()
        ra, rl = cvr.arr()
        ra = cv2.GaussianBlur(ra, (0, 0), 0.9); rl = cv2.GaussianBlur(rl, (0, 0), 0.9)
        m = smoothstep(HZ + 10, HZ + 120, np.arange(H))[:, None]
        rgb = rgb + ra * m[..., None] * 1.0
    rgb = gouache_finish(np.clip(rgb, 0, 1), seed=seed + 7)
    return rgb


def glit_layer(k, nk=6):
    cv = Cv(W, H)
    ctx = cv.ctx
    rb = RS(515)
    rs = RS(700 + k)
    for i in range(1000):
        u = rb.rand()
        t = u ** 1.5
        sy = HZ + 4 + (H - HZ - 8) * t
        wcol = 14 + 340 * t ** 1.1
        sx = SUN_X + rb.randn() * wcol * 0.55
        ph = rb.uniform(0, 6.28)
        v = math.sin(2 * math.pi * k / nk + ph)
        if v < 0.1:
            continue
        L = 6 + (rb.rand() ** 2) * (10 + 120 * t)
        th = 1.0 + 3.4 * t
        pts = straight(sx - L / 2, sy, sx + L / 2, sy + rs.randn() * 0.6, bend=0, n=5)
        a = min(1.0, 0.25 + 0.75 * v) * (0.45 + 0.55 * math.exp(-((sx - SUN_X) / wcol) ** 2))
        bristle(ctx, pts, th, C('#fff0b8'), rs, nb=2, alpha=a, ragged=0.5, step=5)
        if rb.rand() < 0.06:
            star4(ctx, sx, sy, 6 + 12 * t, C('#fff6d0'), rs, alpha=0.6 * v)
    return cv.arr()


def rail_plate():
    cv = Cv(W, H)
    ctx = cv.ctx
    rs = RS(72)
    top = 1004
    # parapet body: dressed blocks, shadow side toward us (cool violet-teal), warm gold on the coping
    poly = np.array([(-20, top + 10), (W + 20, top - 6), (W + 20, H + 20), (-20, H + 20)])
    ctx.set_source_rgb(*C('#2a3550'))
    poly_path(ctx, poly, True); ctx.fill()
    y = top + 18
    while y < H + 40:
        h = rs.uniform(56, 72)
        x = -rs.uniform(0, 120)
        while x < W + 60:
            w = rs.uniform(150, 280)
            q = np.array([(x, y), (x + w, y + rs.randn() * 1.2), (x + w, y + h), (x, y + h + rs.randn() * 1.2)])
            warm = smoothstep(top + 200, top, y)
            col = mix(C('#2c3b52'), C('#6a5a64'), warm * 0.7) * rs.uniform(0.85, 1.15)
            if rs.rand() < 0.1:
                col = mix(col, C('#3f5a54'), 0.4)
            paint_stone_quad(ctx, rs, q, np.clip(col, 0, 1), hl=False, strokes=4)
            x += w
        y += h
    # coping slab, lit gold by the rising sun
    cop = np.array([(-20, top - 8), (W + 20, top - 24), (W + 20, top + 20), (-20, top + 34)])
    for k in range(10):
        x0 = k * 220 - 40
        q = np.array([(x0, top - 12 - k * 0.0), (x0 + 224, top - 15), (x0 + 224, top + 30), (x0, top + 32)])
        paint_stone_quad(ctx, rs, q, np.clip(mix(C('#d8a070'), C('#f4c88a'), rs.rand()) * rs.uniform(0.85, 1.05), 0, 1), hl=True, strokes=4)
    ctx.set_source_rgba(*C('#fff0c0'), 0.8); ctx.set_line_width(3)
    ctx.move_to(-10, top - 12); ctx.line_to(W + 10, top - 16); ctx.stroke()
    # left pier with the arch springing
    px0, px1 = -40, 190
    ctx.set_source_rgb(*C('#1d2744'))
    poly_path(ctx, np.array([(px0, 0), (px1 + 30, 0), (px1, H), (px0, H)]), True); ctx.fill()
    yy_ = 0
    while yy_ < H:
        h = rs.uniform(64, 96)
        q = np.array([(px0, yy_), (px1 + 30 - yy_ * 0.03, yy_), (px1 - yy_ * 0.03 - 4, yy_ + h), (px0, yy_ + h)])
        paint_stone_quad(ctx, rs, q, np.clip(mix(C('#262f4c'), C('#5a4a60'), smoothstep(190, 0, 190 + 0 * yy_) * 0.0 + rs.rand() * 0.3) * rs.uniform(0.85, 1.1), 0, 1), hl=False, strokes=3)
        yy_ += h
    # sun-lit edge of the pier
    ctx.set_source_rgba(*C('#ffd8a0'), 0.35); ctx.set_line_width(3)
    ctx.move_to(px1 + 30, 0); ctx.line_to(px1, H); ctx.stroke()
    # weed hanging from the rail
    for k in range(18):
        x = rs.uniform(200, W)
        seaweed(ctx, rs, np.array([x, top + 30]), rs.uniform(50, 180), rs.uniform(7, 14), cols=(C('#2a3a2a'), C('#4a6a3a'), C('#9ab060')))
    a, al = cv.arr()
    return a, al


def build():
    sky = sky_plate()
    np.save(os.path.join(PLATES, 's7_sky.npy'), u8(sky))
    np.save(os.path.join(PLATES, 's7_sea_dark.npy'), u8(sea_plate(True, 81)))
    np.save(os.path.join(PLATES, 's7_sea_clear.npy'), u8(sea_plate(False, 91)))
    for k in range(6):
        a, al = glit_layer(k)
        save_pm(os.path.join(PLATES, f's7_glit{k}.npy'), a, al)
    a, al = rail_plate()
    save_pm(os.path.join(PLATES, 's7_rail.npy'), a, al)
    print('s7 built', flush=True)


def Pl(name):
    if name not in _C:
        _C[name] = np.load(os.path.join(PLATES, name + '.npy')).astype(np.float32) / 255.0
    return _C[name]


def ground_xz():
    if 'gxz' not in _C:
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        g = CAM.ground(xx, np.maximum(yy, HZ + 1.0), 0.0)
        _C['gxz'] = (g[..., 0].astype(np.float32), g[..., 2].astype(np.float32))
    return _C['gxz']


def ring_radius(t):
    return 26.0 + 62.0 * (t / 5.0) ** 0.85


def track():
    if 'track' not in _C:
        b = O.pose(x=700, y=770, s=410, flip=0, vsign=1.0, sp1=92, sp2=96, nk=-92, hd=-90, yaw=84, pitch=6, roll=0,
                   fn_u=40, fn_l=8, ff_u=30, ff_l=2, hn_t=90, hn_s=88, hn_f=3, hf_t=92, hf_s=90, hf_f=5, leg_len=1.7,
                   t1=150, t2=166, t3=176, eye=1.0, smile=0.15, mouth=0.28, wet=1.0, light=(0.75, -0.25), rim=(0.9, -0.2),
                   wcol=None, whisk_droop=-0.1, ear_flat=0.55, hs=1.0, lw=0.9, arm_len=1.15)
        keys = [(0.0, {}, 'lin'),
                (1.4, dict(yaw=86, pitch=10, roll=-2, fn_u=56, ff_u=48), 'io'),
                # the awe: the paws lift out from the chest toward the sun, the body leans into the light
                (3.0, dict(yaw=80, pitch=8, mouth=0.32, hd=-88, fn_u=18, fn_l=-14, ff_u=8, ff_l=-24, sp1=88, sp2=94), 'io'),
                (5.0, dict(yaw=72, pitch=4, mouth=0.18, fn_u=-26, fn_l=-52, ff_u=-34, ff_l=-62, sp1=84, sp2=92), 'io')]
        _C['track'] = Track(b, keys)
    return _C['track']


def render(f, t=None):
    t = f / FPS if t is None else t
    sky = Pl('s7_sky').copy()
    # the sun clears the horizon
    sun_y = HZ + 66 - 150 * float(ease_out(seg(t, 0.0, 3.2), 2.0))
    cv = Cv(W, H)
    ctx = cv.ctx
    g = cairo.RadialGradient(SUN_X, sun_y, SUN_R * 0.9, SUN_X, sun_y, SUN_R * 4.2)
    g.add_color_stop_rgba(0, 1.0, 0.95, 0.75, 0.42)
    g.add_color_stop_rgba(1, 1.0, 0.72, 0.4, 0.0)
    ctx.set_source(g)
    ctx.paint()
    ctx.save()
    ctx.rectangle(0, 0, W, HZ)
    ctx.clip()
    # the disc: a few hand-laid tones, flat and warm
    for (r, c) in ((SUN_R * 1.12, (1.0, 0.70, 0.40, 0.45)), (SUN_R, (1.0, 0.86, 0.55, 1.0)), (SUN_R * 0.82, (1.0, 0.94, 0.72, 1.0)), (SUN_R * 0.5, (1.0, 0.99, 0.9, 0.9))):
        ctx.set_source_rgba(*c)
        ctx.arc(SUN_X, sun_y, r, 0, 2 * math.pi)
        ctx.fill()
    ctx.restore()
    a, al = cv.arr()
    sky = over(sky, a, al)
    # sea: dark outside the ring, glass-clear inside
    dark = Pl('s7_sea_dark')
    clear = Pl('s7_sea_clear')
    gx, gz = ground_xz()
    d = np.hypot(gx, gz + 0.0)
    R = ring_radius(t)
    wpx = 0.012 * d + 0.5
    m = np.clip((R - d) / wpx + 0.5, 0, 1)[..., None]
    sea = dark * (1 - m) + clear * m
    # a bright seam of foam/light at the front of the ring
    seam = np.exp(-(((d - R) / (0.02 * d + 0.7)) ** 2))[..., None]
    sea = sea + seam * np.array([1.0, 0.92, 0.7], np.float32) * 0.55
    hm = smoothstep(HZ - 2, HZ + 3, np.arange(H)).astype(np.float32)[:, None, None]
    img = sky * (1 - hm) + sea * hm
    # shimmering sun path
    gl, ga = layer_pm('s7_glit%d' % ((f // 3) % 6))
    img = over(img, gl, ga)
    # hand-drawn broken ring of light on the plane
    cv = Cv(W, H)
    ctx = cv.ctx
    n = 260
    th = np.linspace(-1.2, 1.2, n)
    wob = 1 + 0.02 * np.sin(th * 7)
    P = np.stack([R * wob * np.sin(th), np.zeros(n), R * wob * np.cos(th)], 1)
    S_ = CAM.project(P)
    rs = RS(11)
    i = 0
    while i < n - 3:
        L = rs.randint(6, 18); gap = rs.randint(2, 6)
        idx = np.arange(i, min(i + L, n)); i += L + gap
        if len(idx) < 3 or np.any(S_[idx, 1] > H + 5) or np.any(S_[idx, 1] < HZ):
            continue
        seg_ = S_[idx, :2]
        w = float(np.clip(1.5 * CAM.f / S_[idx[0], 2] * 0.4, 2, 10)) * rs.uniform(0.7, 1.3)
        ink_poly(ctx, seg_ + np.array([0, w]), w * taper(len(seg_), 0.3, 0.3, 0.1), (0.4, 0.22, 0.12), alpha=0.35)
        ink_poly(ctx, seg_, w * taper(len(seg_), 0.3, 0.3, 0.1), (1.0, 0.95, 0.76), alpha=0.9)
    a, al = cv.arr()
    img = over(img, a, al)
    # rail
    ra, rl = layer_pm('s7_rail')
    img = over(img, ra, rl)
    # ---- the otter on the rail
    th_ = (f // 2) * 2 / FPS
    p = track().at(th_)
    wob_ = math.sin(th_ * 3.1)
    p['y'] += 2.5 * math.sin(th_ * 2.3)
    p['wind'] = (-0.75 + 0.25 * math.sin(th_ * 9.0), -0.10 + 0.2 * math.sin(th_ * 7.0 + 1))
    p['t1'] += 8 * math.sin(th_ * 5.0); p['t2'] += 12 * math.sin(th_ * 5.0 + 0.8); p['t3'] += 16 * math.sin(th_ * 5.0 + 1.6)
    p['ear_n'] += ear_flick(th_, 2.2, 14) + 9 * math.sin(th_ * 13.0)
    p['ear_f'] += 6 * math.sin(th_ * 11) + ear_flick(th_, 3.3, 12)
    p['fn_u'] += 4 * math.sin(th_ * 4.0)
    # leaning into the gusts: the whole body sways on its feet, head lifts toward the sun as it clears the sea
    gust = math.sin(th_ * 1.9) + 0.5 * math.sin(th_ * 4.1 + 1.0)
    p['sp1'] += -2.5 * gust; p['sp2'] += -3.5 * gust; p['nk'] += 2.0 * gust
    p['hd'] += -3.0 * float(smoothstep(0.3, 2.6, th_))
    p['pitch'] += 8.0 * float(smoothstep(0.3, 2.6, th_))
    p['mouth'] = 0.14 + 0.36 * float(smoothstep(0.8, 2.8, th_)) + 0.05 * math.sin(th_ * 3.0)
    p['eye'] = min(p['eye'], 1.0)
    p['whisk_droop'] = -0.25 + 0.15 * math.sin(th_ * 9.0)
    p['x'] += 2.0 * gust
    pal = O.pal_dawn()
    O.render_otter(img, p, pal)
    # spray: golden droplets blown across the rail, backlit
    cv = Cv(W, H)
    ctx = cv.ctx
    sp1 = _C.setdefault('sp1', fx.Spray(21, 70, (900, 930), (-170, -100), (150, 520), (1.6, 5.5), 0.0, life=(0.8, 1.6), spread=5.0, ox_spread=420, g=520))
    sp1.draw(ctx, t % 5.0 if False else t, col=(1.0, 0.95, 0.78), outline=(0.55, 0.38, 0.22))
    a, al = cv.arr()
    img = over(img, a, al)
    # warm bloom from the sun into the lens
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    bl = np.exp(-(np.hypot(xx - SUN_X, yy - sun_y) / 520.0) ** 1.5)[..., None] * np.array([1.0, 0.72, 0.36], np.float32) * 0.08
    img = img + bl
    # fade up out of the white-out
    wo = 1.0 - float(smoothstep(0.0, 0.6, t))
    img = img + wo * (1 - img)
    return img


def layer_pm(name):
    a = Pl(name)
    return a[..., :3], a[..., 3]


if __name__ == '__main__':
    import sys
    if sys.argv[1:] == ['build']:
        build()
    else:
        fr = [int(a) for a in sys.argv[1:]] or [30]
        for f in fr:
            img = render(f)
            out = finish(img, f)
            cv2.imwrite(os.path.join(WORK, f's7_{f}.png'), cv2.cvtColor(u8(out), cv2.COLOR_RGB2BGR))
