"""s6.py - Shot 6, The Town Rings (0:32-0:39): hundreds of drowned bells ring beneath the sea; the water glows
from below with the first light of dawn; a vast swell lifts around the tower; straight down the flooded
stairwell the light floods up like a column and bursts out of the belfry."""
import math
import numpy as np
from core import *
import ext
import extframe as E
import under as U
import tower
from tower import Tower, paint_tower, arch_outline
import fx

_C = {}
T0 = 32.0
CUTS = [(0.0, 1.7, 'A'), (1.7, 3.35, 'B'), (3.35, 5.15, 'C'), (5.15, 7.0, 'D')]


def which(t):
    for (a, b, k) in CUTS:
        if a <= t < b:
            return k, a, b
    return 'D', 5.15, 7.0


# ---------------------------------------------------------- A: the bells ring beneath the sea
def render_A(f, t):
    u = seg(t, 0.0, 1.7)
    cy = 1152 - 230 * float(ease_io(u, 1.6))
    dawn = 0.55 * float(ease_in(seg(t, 0.2, 1.7), 1.4))

    def te(b):
        # a cascade that sweeps from the big towers outward, every bell with its own small delay
        r = RS(b['seed']).rand()
        if b['layer'] == 1 and b['x'] < 800 and not b['extra']:
            return T0 + 0.0                      # the first drowned bell: lands exactly on the cut
        return T0 + 0.30 + 1.0 * (abs(b['x'] - 520) / 1500.0) ** 0.9 + 0.25 * r
    ev = [(lambda b, k=k: te(b) + k * 0.78, 1.0 if k == 0 else 0.8, (lambda b: True)) for k in range(3)]
    extras = float(smoothstep(0.05, 0.9, t))
    ring_col = tuple(mix(np.array([0.82, 0.97, 0.98]), np.array([1.0, 0.9, 0.62]), min(1.0, dawn * 1.4)))
    img = U.u_frame(f, T0 + t, cy, ev, dawn=dawn, extras=extras, ring_col=ring_col)
    # the first bell lands on the cut with a flash of light through the whole water
    img = img + 0.30 * math.exp(-t * 12.0) * np.array([0.9, 1.0, 0.9], np.float32)
    return img


# ------------------------------------------------------------------ B: the swell lifts the tower
def apply_dawn(img, d, warm_sea=0.0):
    if d <= 0:
        return img
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    hz = ext.HORIZON
    band = np.exp(-((yy - hz) / (170.0 + 120 * d)) ** 2) * np.exp(-(((xx - 1000) / 1300.0) ** 2))
    col = np.array([1.0, 0.62, 0.34], np.float32)
    img = img + band[..., None] * col * 0.75 * d
    sky = (yy < hz).astype(np.float32)
    img = img * (1 - 0.16 * d * sky[..., None]) + sky[..., None] * np.array([0.35, 0.12, 0.22], np.float32) * 0.18 * d
    return img


def render_B(f, t):
    tb = t - 1.7
    u = seg(t, 1.7, 3.35)
    amt = float(ease_io(u, 1.5))
    rings = []
    for k in range(3):
        ph = (tb * 0.7 + k / 3.0) % 1.0
        rings.append((6 + 48 * ph ** 0.8, 0.95 * (1 - ph), 0.24))
    img = E.render_ext(f, T0 + t, rings=rings, bulge=40 + 120 * amt, glow_amt=0.55 + 0.45 * amt, warm=0.3 + 0.6 * amt, crest_amt=0.8)
    img = apply_dawn(img, 0.55 + 0.35 * amt)
    # slow push-in with a little upward tilt as the swell rises
    zoom = 1.0 + 0.10 * float(ease_io(u, 1.4))
    M = np.array([[zoom, 0, (1 - zoom) * 1352], [0, zoom, (1 - zoom) * 740 - 30 * float(ease_io(u, 1.4))]], np.float32)
    return cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


# ----------------------------------------------------------------- C: straight down the flooded stairwell
SA = 1.9           # inner half-width
RIM = 3.2


def shaft_cam(t):
    roll = -5.0 + 9.0 * float(ease_io(seg(t, 0.0, 1.8), 1.5))
    return Cam((0.0, 5.3 - 0.45 * seg(t, 0, 1.8), -0.05), (0.0, 0.0, 0.0), 90.0, roll=roll)


def shaft_plate_stones():
    """list of quads (world) for the shaft walls, built once."""
    if 'shaft' in _C:
        return _C['shaft']
    rs = RS(66)
    quads = []
    hc = 0.34
    for w in range(4):
        y = 0.0
        while y < RIM - 1e-3:
            h = min(rs.uniform(0.28, 0.40), RIM - y)
            u = -rs.uniform(0, 0.4)
            while u < 2 * SA:
                wu = rs.uniform(0.5, 0.95)
                u0, u1 = max(u, 0), min(u + wu, 2 * SA)
                if u1 - u0 > 0.05:
                    quads.append((w, u0 - SA, u1 - SA, y, y + h, rs.randn(), rs.rand()))
                u += wu
            y += h
    _C['shaft'] = quads
    return quads


def wall_pt(w, u, y):
    if w == 0:
        return np.array([u, y, -SA])
    if w == 1:
        return np.array([SA, y, u])
    if w == 2:
        return np.array([-u, y, SA])
    return np.array([-SA, y, -u])


def render_C(f, t):
    tc = t - 3.35
    cam = shaft_cam(tc)
    L = 0.12 + 0.88 * float(ease_in(seg(tc, 0.0, 1.7), 1.7))
    flash = float(smoothstep(1.45, 1.78, tc))
    cv = Cv(W, H, fill=tuple(C('#05121a')))
    ctx = cv.ctx
    rs = RS(7)
    # the belfry floor around the opening (big dark stones, seen from above)
    pts_rim = [cam.project(np.array([x, RIM, z]))[:2] for (x, z) in ((-SA, -SA), (SA, -SA), (SA, SA), (-SA, SA))]
    # outer stones
    for k in range(70):
        a = rs.uniform(0, 2 * math.pi)
        r = rs.uniform(1.0, 3.5)
        c = cam.project(np.array([math.cos(a) * r * 1.2, RIM, math.sin(a) * r * 1.2]))[:2]
        sz = float(cam.scale_at(np.array([0, RIM, 0]))) * rs.uniform(0.4, 0.8)
        col = C('#122a36') * rs.uniform(0.7, 1.3)
        ctx.set_source_rgb(*col)
        ctx.rectangle(c[0] - sz / 2, c[1] - sz / 3, sz, sz * 0.66); ctx.fill()
    quads = shaft_plate_stones()
    # walls from the water up to the rim (far to near)
    order = sorted(quads, key=lambda q: q[3])
    for (w, u0, u1, y0, y1, nzs, rr) in order:
        p = [cam.project(wall_pt(w, u0, y1))[:2], cam.project(wall_pt(w, u1, y1))[:2],
             cam.project(wall_pt(w, u1, y0))[:2], cam.project(wall_pt(w, u0, y0))[:2]]
        ym = (y0 + y1) / 2
        glowk = (1 - ym / RIM) ** 1.6 * L
        base = C('#1b3d4a') * (0.55 + 0.2 * nzs * 0.3) * (0.8 + 0.5 * rr * 0.2)
        warm = mix(C('#3f8f8f'), C('#ffd78a'), 0.5 + 0.5 * L) * (0.9 + 0.2 * rr)
        col = mix(base, warm, min(1.0, glowk * 1.15))
        # moss/wet near the water
        col = np.clip(col, 0, 1)
        tower.paint_stone_quad(ctx, rs, np.array(p), col, hl=False, strokes=2)
    # the stair along the +x wall
    nsteps = 8
    for i in range(nsteps):
        z0 = -SA + i * (2 * SA / nsteps); z1 = z0 + 2 * SA / nsteps
        yt = (i + 1) * (RIM / nsteps)
        x0 = SA - 0.75
        tread = [cam.project(np.array([x0, yt, z0]))[:2], cam.project(np.array([SA, yt, z0]))[:2], cam.project(np.array([SA, yt, z1]))[:2], cam.project(np.array([x0, yt, z1]))[:2]]
        riser = [cam.project(np.array([x0, yt - RIM / nsteps, z0]))[:2], cam.project(np.array([SA, yt - RIM / nsteps, z0]))[:2], cam.project(np.array([SA, yt, z0]))[:2], cam.project(np.array([x0, yt, z0]))[:2]]
        gk = (1 - yt / RIM) ** 1.2 * L
        tower.paint_stone_quad(ctx, rs, np.array(riser), np.clip(mix(C('#0b1c26'), C('#8a7a50'), gk * 0.8), 0, 1), hl=False, strokes=2)
        tower.paint_stone_quad(ctx, rs, np.array(tread), np.clip(mix(C('#143240'), C('#cdb97e'), gk), 0, 1), hl=False, strokes=2)
    # the water: a square of luminous, rippling light
    wq = np.array([cam.project(np.array([x, 0.0, z]))[:2] for (x, z) in ((-SA, -SA), (SA, -SA), (SA, SA), (-SA, SA))])
    c0 = cam.project(np.array([0.0, 0.0, 0.0]))[:2]
    rad = float(np.max(np.hypot(wq[:, 0] - c0[0], wq[:, 1] - c0[1])))
    ctx.save()
    poly_path(ctx, wq, True)
    ctx.clip()
    g = cairo.RadialGradient(c0[0], c0[1], 0, c0[0], c0[1], rad * 1.05)
    g.add_color_stop_rgb(0, 1.0, 0.97, 0.82 + 0.0)
    g.add_color_stop_rgb(0.28, mix(C('#58c0bc'), C('#ffe6a0'), L)[0], mix(C('#58c0bc'), C('#ffe6a0'), L)[1], mix(C('#58c0bc'), C('#ffe6a0'), L)[2])
    g.add_color_stop_rgb(1.0, mix(C('#0f4c5c'), C('#8a6a3a'), L * 0.6)[0], mix(C('#0f4c5c'), C('#8a6a3a'), L * 0.6)[1], mix(C('#0f4c5c'), C('#8a6a3a'), L * 0.6)[2])
    ctx.set_source(g)
    ctx.paint()
    # concentric ripples (rounded squares) pulsing outward on the surface
    for k in range(7):
        ph = (tc * 0.9 + k / 7.0) % 1.0
        r = 0.12 + 1.0 * ph
        a = (1 - ph) ** 1.2 * (0.45 + 0.4 * L)
        sq = np.array([cam.project(np.array([x * r * SA, 0.0, z * r * SA]))[:2] for (x, z) in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        for e in range(4):
            seg_ = np.array([sq[e], sq[(e + 1) % 4]])
            pts_ = straight(seg_[0][0], seg_[0][1], seg_[1][0], seg_[1][1], rs.randn() * 0.02, 8)
            bristle(ctx, pts_, 7 + 8 * ph, mix(C('#c8f4ee'), C('#fff2c0'), L), rs, nb=4, alpha=a, dry=0.3)
    ctx.restore()
    # rising rings of light up the shaft: nested squares that grow as they come toward the camera
    for k in range(6):
        ph = (tc * 0.62 + k / 6.0) % 1.0
        y = ph * RIM
        a = math.sin(math.pi * min(1.0, ph * 1.05)) * (0.10 + 0.42 * L)
        sq = np.array([cam.project(np.array([x * SA * 0.985, y, z * SA * 0.985]))[:2] for (x, z) in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        wd = float(cam.scale_at(np.array([0, y, 0]))) * 0.06
        for e in range(4):
            p0, p1 = sq[e], sq[(e + 1) % 4]
            pts_ = straight(p0[0], p0[1], p1[0], p1[1], rs.randn() * 0.015, 9)
            bristle(ctx, pts_, wd, mix(C('#e8fff4'), C('#fff0b8'), L), rs, nb=5, alpha=min(0.9, a), dry=0.25)
    a_, al_ = cv.arr()
    img = a_ + 0 * al_[..., None]
    # light column: radial streaks of golden light rising toward the camera, then bloom
    cv2_ = Cv(W, H)
    c2 = cv2_.ctx
    rs2 = RS(99)
    cc = c0
    for i in range(110):
        ang = rs2.uniform(0, 2 * math.pi)
        r0 = rs2.uniform(30, 260)
        ln = rs2.uniform(500, 2400)
        wd = rs2.uniform(3, 22)
        flick = 0.5 + 0.5 * math.sin(tc * rs2.uniform(2, 7) + i)
        a = (0.03 + 0.10 * flick) * (0.2 + 1.2 * L)
        p0 = cc + np.array([math.cos(ang), math.sin(ang)]) * r0
        p1 = cc + np.array([math.cos(ang), math.sin(ang)]) * (r0 + ln)
        pts_ = straight(p0[0], p0[1], p1[0], p1[1], 0.0, 8)
        ink_poly(c2, pts_, wd * np.linspace(0.4, 1.4, 8), (1.0, 0.93, 0.7), alpha=min(a, 0.5))
    g2 = cairo.RadialGradient(cc[0], cc[1], 0, cc[0], cc[1], 520 + 260 * L)
    g2.add_color_stop_rgba(0, 1.0, 0.96, 0.82, 0.8 * L ** 1.5)
    g2.add_color_stop_rgba(0.35, 1.0, 0.85, 0.5, 0.28 * L)
    g2.add_color_stop_rgba(1, 1.0, 0.8, 0.4, 0)
    c2.set_source(g2)
    c2.paint()
    # floating golden sparks
    for i in range(90):
        a_s = rs2.uniform(0, 2 * math.pi)
        rr = rs2.uniform(40, 520)
        ph = (tc * rs2.uniform(0.3, 0.8) + rs2.rand()) % 1.0
        pos = cc + np.array([math.cos(a_s), math.sin(a_s)]) * rr * (0.4 + 1.8 * ph)
        c2.set_source_rgba(1.0, 0.92, 0.62, (1 - ph) * 0.8 * L)
        c2.arc(pos[0], pos[1], rs2.uniform(1.2, 4.0), 0, 2 * math.pi)
        c2.fill()
    a_, al_ = cv2_.arr()
    img = img + a_ * 1.0
    # final flash as the light bursts up and out
    if flash > 0:
        img = img + flash * (1.0 - img) * 0.98
    return img


# ------------------------------------------------------------------ D: the light bursts out of the belfry
def burst_plate():
    if 'bp' in _C:
        return _C['bp']
    path = os.path.join(PLATES, 's6_burst.npy')
    cam = Cam((-2.2, 1.1, -15.5), (0.3, 6.2, 0.0), 46.0)
    if not os.path.exists(path):
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        t = yy / H
        stops = [(0.0, C('#2a3a62')), (0.35, C('#8a5a7a')), (0.62, C('#f0a070')), (0.82, C('#ffd89a')), (1.0, C('#8ab8b0'))]
        ts = np.array([s_[0] for s_ in stops])
        sky = np.stack([np.interp(t, ts, [s_[1][k] for s_ in stops]) for k in range(3)], -1).astype(np.float32)
        cv = Cv(W, H); cv.set_rgb(sky); ctx = cv.ctx
        rs = RS(12)

        def cf(xs, ys):
            ix = np.clip(xs.astype(int), 0, W - 1); iy = np.clip(ys.astype(int), 0, H - 1)
            return sky[iy, ix]
        paint_field(ctx, (0, 0, W, H), cf, rs, angle=-3, bw=70, blen=320, alpha=0.5, dry=0.1, density=1.1)
        # a few torn dawn clouds lit from below
        for (cx, cy, L_, a) in ((500, 300, 600, -3), (1500, 220, 520, -5), (900, 520, 700, 2), (1700, 560, 520, 3)):
            for k in range(12):
                x0 = cx - L_ / 2 + rs.randn() * 30
                pts = straight(x0, cy + rs.randn() * 22, x0 + L_ * rs.uniform(0.5, 1), cy + rs.randn() * 22 + math.tan(math.radians(a)) * L_, 0.02, 9)
                bristle(ctx, pts, rs.uniform(14, 46), mix(C('#ffc08a'), C('#ff9aa0'), rs.rand()), rs, nb=9, alpha=0.18, dry=0.3, ragged=0.6)
        sea = (yy > 1010).astype(np.float32)
        img = cv.rgb()
        img = gouache_finish(img, seed=17)
        np.save(path + '.sky.npy', u8(img))
        tcv, T, vis = paint_tower(cam, cx=0.0, rot=26.0)
        ra, ral = tcv.arr()
        # arch opening polygons (for the light to pour out of)
        polys = []
        for f_ in vis:
            polys.append(arch_outline(T, f_, 0.0, 18))
        np.save(path + '.tower.npy', np.concatenate([ra, ral[..., None]], -1).astype(np.float16))
        np.save(path + '.polys.npy', np.array([p_ for p_ in polys], dtype=object), allow_pickle=True)
        open(path, 'wb').write(b'1')
    sky = np.load(path + '.sky.npy').astype(np.float32) / 255.0
    tw = np.load(path + '.tower.npy').astype(np.float32)
    polys = list(np.load(path + '.polys.npy', allow_pickle=True))
    _C['bp'] = (sky, tw[..., :3], tw[..., 3], polys, cam)
    return _C['bp']


def render_D(f, t):
    td = t - 5.15
    sky, trgb, ta, polys, cam = burst_plate()
    img = sky.copy()
    # sea at the bottom: dark teal turning gold as the light pours over it
    yy = np.arange(H, dtype=np.float32)[:, None, None]
    sea_m = smoothstep(1000, 1040, yy)
    ints = float(ease_out(seg(td, 0.0, 1.2), 1.8))
    sea_c = mix(np.array([0.06, 0.2, 0.26]), np.array([0.9, 0.7, 0.35]), 0.25 + 0.5 * ints)
    img = img * (1 - sea_m) + sea_c[None, None, :].astype(np.float32) * sea_m
    img = over(img, trgb, ta)
    cv = Cv(W, H)
    ctx = cv.ctx
    # light pouring out of every arch and the open top: opaque gold-white that overpowers the interior
    for pg in polys:
        ctx.save()
        poly_path(ctx, pg, True)
        ctx.clip()
        ctx.set_source_rgba(1.0, 0.93, 0.72, 0.55 + 0.45 * ints)
        ctx.paint()
        ctx.restore()
    c = np.mean([np.mean(p_, 0) for p_ in polys], 0)
    rs = RS(3)
    # god-rays fanning out from the belfry across the whole picture
    for i in range(70):
        ang = -math.pi / 2 + rs.uniform(-1.9, 1.9)
        rot = 0.12 * math.sin(td * 0.7 + i)
        ang += rot * 0.2
        ln = rs.uniform(900, 2600) * (0.4 + 0.8 * ints)
        wd = rs.uniform(10, 70)
        p0 = c + np.array([math.cos(ang), math.sin(ang)]) * 40
        p1 = c + np.array([math.cos(ang), math.sin(ang)]) * ln
        a = rs.uniform(0.04, 0.12) * (0.4 + 1.4 * ints) * (0.7 + 0.3 * math.sin(td * 5 + i))
        ink_poly(ctx, straight(p0[0], p0[1], p1[0], p1[1], 0, 6), wd * np.linspace(0.3, 2.2, 6), (1.0, 0.92, 0.66), alpha=a)
    g = cairo.RadialGradient(c[0], c[1], 0, c[0], c[1], 1100)
    g.add_color_stop_rgba(0, 1.0, 0.97, 0.88, 0.95)
    g.add_color_stop_rgba(0.3, 1.0, 0.86, 0.55, 0.55 * ints)
    g.add_color_stop_rgba(1, 1.0, 0.8, 0.45, 0.0)
    ctx.set_source(g)
    ctx.paint()
    # spray flung up around the tower foot
    sp = fx.Spray(77, 90, (float(c[0]), 1010.0), (-160, -20), (300, 1000), (2.5, 8.0), 5.2, life=(0.6, 1.4), spread=1.2, ox_spread=300, g=900)
    sp.draw(ctx, 5.15 + td, col=(1.0, 0.96, 0.82), outline=(0.5, 0.35, 0.2))
    a_, al_ = cv.arr()
    img = over(img, a_, al_)
    # the long white-out into sunrise
    wo = float(smoothstep(1.35, 1.85, td))
    wi = 1.0 - float(smoothstep(0.0, 0.42, td))      # the flash from the stairwell is still on screen as the tower appears
    img = img + max(wo, wi) * (1.0 - img)
    return img


def render(f, t=None):
    t = f / FPS if t is None else t
    k, a, b = which(t)
    if k == 'A':
        return render_A(f, t)
    if k == 'B':
        return render_B(f, t)
    if k == 'C':
        return render_C(f, t)
    return render_D(f, t)


if __name__ == '__main__':
    import sys
    fr = [int(a) for a in sys.argv[1:]] or [10]
    import time
    for f in fr:
        t0 = time.time()
        img = render(f)
        print(f, time.time() - t0, flush=True)
        out = finish(img, f)
        cv2.imwrite(os.path.join(WORK, f's6_{f}.png'), cv2.cvtColor(u8(out), cv2.COLOR_RGB2BGR))
