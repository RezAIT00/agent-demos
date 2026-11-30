"""s2.py - Shot 2, The Belfry (0:07-0:14): the nest on the sill, tilt down to the flooded stairwell,
the otter floats on its back cracking a shell, rolls over, climbs out and shakes off."""
import math
import numpy as np
from core import *
import otter as O
import anim
from anim import Track, ease, blink_curve, ear_flick
import fx
import interior as I

_C = {}


def plate():
    if 'p' not in _C:
        wall = np.load(os.path.join(PLATES, 'int_wall.npy')).astype(np.float32) / 255.0
        pool = np.load(os.path.join(PLATES, 'int_pool.npy')).astype(np.float32) / 255.0
        y0 = I.WATER_Y - 40
        wall[y0:y0 + pool.shape[0]] = pool
        _C['p'] = wall
    return _C['p']


def cam_y(t):
    return 748.0 * float(ease_io(seg(t, 1.25, 2.75), 2.4))


# water level (plate coords) in the pool for the floating otter
WL = 1708.0
S = 450.0


def base_pose():
    return O.pose(x=760, y=WL - 24, s=S, flip=0, vsign=-1.0, sp1=182, sp2=180, nk=-4, hd=-22, yaw=52, pitch=2, roll=-34,
                  t1=178, t2=182, t3=186, fn_u=-110, fn_l=-60, ff_u=-100, ff_l=-52,
                  hn_t=-146, hn_s=-118, hn_f=-102, hf_t=-160, hf_s=-134, hf_f=-122, eye=1.0, smile=0.25,
                  wet=0.35, light=(-0.5, -0.65), rim=(-0.6, -0.5), lx=0.0, ly=0.1)


def build_track():
    b = base_pose()
    keys = [(0.0, {}, 'lin')]

    def tap(t0):
        return [(t0, dict(fn_u=-116, fn_l=-34, ff_u=-108, ff_l=-28, hd=-26), 'out'),
                (t0 + 0.13, dict(fn_u=-96, fn_l=-96, ff_u=-90, ff_l=-92, hd=-18), 'snap'),
                (t0 + 0.26, dict(fn_u=-104, fn_l=-66, ff_u=-98, ff_l=-62), 'out')]
    for t0 in (2.7, 3.15):
        keys += tap(t0)
    keys += [(3.62, dict(fn_u=-122, fn_l=-20, ff_u=-114, ff_l=-14, hd=-32, ear_n=8), 'out'),
             (3.76, dict(fn_u=-94, fn_l=-100, ff_u=-90, ff_l=-98, hd=-14, eye=0.7), 'snap'),
             (4.05, dict(fn_u=-100, fn_l=-72, ff_u=-96, ff_l=-70, hd=-22, eye=1.0, mouth=0.3, smile=0.4), 'out'),
             (4.22, dict(sp1=186, sp2=190, hn_t=-150, hf_t=-165, fn_u=-120, fn_l=-90, ff_u=-110, ff_l=-96, mouth=0.0), 'io'),
             (4.42, dict(vsign=1.0, sp1=170, sp2=172, nk=-20, hd=-14, yaw=70, roll=-4, fn_u=40, fn_l=64, ff_u=26, ff_l=56,
                         hn_t=-120, hn_s=-70, hn_f=-40, hf_t=-130, hf_s=-90, hf_f=-60, t1=200, t2=210, t3=200, wet=1.0, st=0.9), 'snap'),
             (4.62, dict(vsign=1.0, sp1=176, sp2=178, nk=-24, hd=-8, yaw=68, pitch=-3, roll=2, fn_u=70, fn_l=96, ff_u=84, ff_l=108,
                         hn_t=130, hn_s=165, hn_f=178, hf_t=138, hf_s=172, hf_f=182, t1=186, t2=192, t3=188, st=1.0), 'out'),
             (5.00, dict(x=840, y=WL - 40, s=430, fn_u=62, fn_l=100, ff_u=92, ff_l=118, hn_t=140, hn_s=172, hn_f=186, hf_t=128, hf_s=160, hf_f=176, hd=-16), 'io'),
             (5.20, dict(x=900, y=WL - 66, s=415, fn_u=-10, fn_l=10, ff_u=-30, ff_l=-6, hn_t=128, hn_s=160, hn_f=176, hf_t=142, hf_s=174, hf_f=188, nk=-34, hd=-22, yaw=60), 'lin'),
             (5.50, dict(x=1005, y=1372, s=405, sp1=162, sp2=166, nk=-30, hd=-22, fn_u=-20, fn_l=18, ff_u=-6, ff_l=30, hn_t=120, hn_s=140, hn_f=170, hf_t=128, hf_s=150, hf_f=178,
                         yaw=62), 'io'),
             (5.85, dict(x=1185, y=1186, s=405, sp1=150, sp2=152, nk=-34, hd=-22, fn_u=84, fn_l=102, ff_u=98, ff_l=112,
                         hn_t=108, hn_s=62, hn_f=4, hf_t=116, hf_s=70, hf_f=8, t1=168, t2=176, t3=184, yaw=64, wet=1.0), 'back'),
             ]
    return Track(b, keys)


def shake_mod(p, th, t0=6.0, dur=0.95):
    """the shake: alternating drawings every other frame with decaying amplitude (hand-timed 'ones' hits)."""
    if th < t0 or th > t0 + dur:
        return p
    u = (th - t0) / dur
    A = (1 - u) ** 1.2 * (1.0 if u > 0.06 else u / 0.06)
    k = int((th - t0) * FPS / 2.0)
    d = 1.0 if k % 2 == 0 else -1.0
    p = dict(p)
    p['sp1'] += d * 12 * A
    p['sp2'] += -d * 14 * A
    p['nk'] += d * 8 * A
    p['hd'] += d * 18 * A
    p['yaw'] += d * 12 * A
    p['roll'] += -d * 10 * A
    p['ear_n'] += d * 34 * A
    p['ear_f'] += -d * 30 * A
    p['t1'] += d * 22 * A
    p['t2'] += d * 34 * A
    p['t3'] += d * 40 * A
    p['x'] += d * 16 * A
    p['st'] = 1.0 - 0.07 * A * d
    p['wind'] = (d * 0.9 * A, -0.2 * A)
    p['whisk_droop'] = 0.4 * A
    p['eye'] = min(p['eye'], 0.35 if A > 0.5 else 0.8)
    p['squint'] = 0.5 * A
    p['mouth'] = 0.0
    return p


def wall_caustics(img, t, cy, f):
    """hand-drawn rippling reflections of the pool, wavering on the wall above the waterline."""
    cv = Cv(W, H)
    ctx = cv.ctx
    rs = RS(300 + (f // 3) % 8)
    y0 = I.WATER_Y - cy
    for k in range(34):
        yb = y0 - 30 - k * 9.5
        x = rs.uniform(-80, 1700) + 38 * math.sin(((f // 3) % 8) * 0.8 + k)
        L = rs.uniform(110, 520)
        xs = np.linspace(x, x + L, 22)
        ph = rs.uniform(0, 6.28)
        pts = np.stack([xs, yb + 5.5 * np.sin(xs * 0.025 + ph + ((f // 3) % 8) * 0.7) + 2.0 * np.sin(xs * 0.07 + ph)], 1)
        a = 0.10 + 0.14 * math.exp(-k / 16.0)
        ink_poly(ctx, pts, 3.0 * taper(22, 0.3, 0.3, 0.1), (0.62, 0.9, 0.92), alpha=a)
    a, al = cv.arr()
    return over(img, a, al)


def light_shafts(img, t, cy):
    """soft translucent beams from the window falling toward the pool (additive, drifting)."""
    h, w = img.shape[:2]
    cv = Cv(w, h)
    ctx = cv.ctx
    rs = RS(14)
    for i in range(7):
        x0 = I.WIN_CX - 200 + i * 62
        top = (I.WIN_SPRING - 120) - cy
        ln = 1500
        dx = 0.42 + 0.03 * math.sin(t * 0.4 + i)
        w0, w1 = 22 + rs.uniform(0, 16), 70 + rs.uniform(0, 40)
        poly = np.array([(x0 - w0, top), (x0 + w0, top), (x0 + ln * dx + w1, top + ln), (x0 + ln * dx - w1, top + ln)])
        ctx.set_source_rgba(0.45, 0.8, 0.85, 0.035 + 0.02 * math.sin(t * 0.7 + i * 1.7))
        poly_path(ctx, poly, True)
        ctx.fill()
    r, a = cv.arr()
    return over(img, r, a)


def draw_props(oc, p, F, parts, pal, t, state):
    ctx = oc.ctx
    s = p['s']
    # the stone on the chest
    ven = F['ven']
    C0 = F['C']
    if p['flip']:
        pass
    stone_c = C0 + ven * 0.19 * s + np.array([0.03 * s, 0.0])
    if state.get('stone', True):
        ctx.save()
        ctx.translate(*stone_c)
        ctx.rotate(-0.15)
        pts = [(0.065 * s * math.cos(a), 0.033 * s * math.sin(a) * (1 + 0.15 * math.cos(a * 2))) for a in np.linspace(0, 2 * math.pi, 22)]
        ctx.set_source_rgb(*C('#5b6670')); poly_path(ctx, np.array(pts), True); ctx.fill()
        ctx.save(); poly_path(ctx, np.array(pts), True); ctx.clip()
        ctx.set_source_rgb(*C('#3a4450')); ctx.arc(0.02 * s, 0.025 * s, 0.07 * s, 0, 2 * math.pi); ctx.fill()
        ctx.set_source_rgba(*C('#9fb2b8'), 0.9); ctx.arc(-0.03 * s, -0.02 * s, 0.03 * s, 0, 2 * math.pi); ctx.fill()
        ctx.restore()
        ink_poly(ctx, np.array(pts), np.full(22, max(1.4, 0.006 * s)), C('#1a1f26'), closed=True)
        ctx.restore()
    # the shell held between the paws
    if state.get('shell', True):
        wn = F['Wr_n']; wf = F['Wr_f']
        c = (wn + wf) / 2 + np.array([0.0, -0.02 * s])
        c = c + np.array([0.02 * s, 0.0])
        cracked = state.get('cracked', 0.0)
        r = 0.052 * s
        for half in ((0, 1) if cracked > 0.5 else (0,)):
            ctx.save()
            ctx.translate(c[0], c[1] - half * 0.0)
            if cracked > 0.5:
                ctx.translate((-1 if half == 0 else 1) * r * 0.55, (0.1 if half else -0.05) * r)
                ctx.rotate((-0.5 if half == 0 else 0.55))
            sh = [(r * math.cos(a) * (1.0 if cracked < 0.5 else 0.82), r * 0.86 * math.sin(a) * (1 if cracked < 0.5 else 0.7)) for a in np.linspace(0, 2 * math.pi, 26)]
            if cracked > 0.5:
                sh = [(x, y) for (x, y) in sh if y < 0.14 * r] if half == 0 else [(x, y) for (x, y) in sh if y > -0.14 * r]
                if len(sh) < 5:
                    ctx.restore(); continue
            ctx.set_source_rgb(*C('#8c7e6a')); poly_path(ctx, np.array(sh), True); ctx.fill()
            ctx.save(); poly_path(ctx, np.array(sh), True); ctx.clip()
            ctx.set_source_rgb(*C('#5d5348')); ctx.arc(r * 0.35, r * 0.4, r * 1.2, 0, 2 * math.pi); ctx.fill()
            ctx.set_source_rgb(*C('#b3a58a')); ctx.arc(-r * 0.1, -r * 0.12, r * 1.0, 0, 2 * math.pi); ctx.fill()
            ctx.set_source_rgba(*C('#403628'), 0.7); ctx.set_line_width(max(1, r * 0.06))
            for k in range(-4, 5):
                ctx.move_to(k * r * 0.2, r * 0.9); ctx.line_to(k * r * 0.05, -r * 0.9); ctx.stroke()
            if cracked > 0.5:
                ctx.set_source_rgb(*C('#e9c9b5'))
                ctx.rectangle(-r * 1.2, (-0.05 if half == 0 else -0.3) * r, r * 2.4, r * 0.35); ctx.fill()
            ctx.restore()
            ink_poly(ctx, np.array(sh), np.full(len(sh), max(1.3, 0.006 * s)), C('#241a1a'), closed=True)
            ctx.restore()


def pool_loops():
    if 'loops' in _C:
        return _C['loops']
    loops = []
    for k in range(8):
        cv = Cv(PW_, PH_)
        loops.append(None)
    return loops


PW_, PH_ = I.PW, I.PH


def pool_crest_layers():
    if 'cr' in _C:
        return _C['cr']
    wh = I.PH - I.WATER_Y
    layers = []
    for k in range(8):
        cv = Cv(I.PW, wh)
        ctx = cv.ctx
        rb = RS(77)
        rs = RS(900 + k)
        for i in range(520):
            u = rb.rand()
            sy = 20 + (wh - 30) * (u ** 1.35)
            sx = rb.uniform(-60, I.PW + 60)
            ph = rb.uniform(0, 6.28)
            v = math.sin(2 * math.pi * k / 8 + ph)
            if v < -0.1:
                continue
            L = float(np.clip(40 + 220 * (sy / wh) ** 1.3, 20, 320)) * rb.uniform(0.6, 1.3)
            th = 1.2 + 4.0 * (sy / wh)
            sx += 6 * math.sin(ph + k * 0.8)
            lit = math.exp(-(((sx - 600) / 520.0) ** 2 + ((sy - 150) / 150.0) ** 2))
            pts = straight(sx - L / 2, sy, sx + L / 2, sy + rs.randn() * 0.8, bend=rs.randn() * 0.02, n=6)
            bristle(ctx, pts + np.array([0, th * 1.1]), th * 1.4, C('#03141c'), rs, nb=3, alpha=0.25 + 0.15 * v, ragged=0.4, step=6)
            col = mix(C('#2f7580'), C('#d6f2ee'), lit * 0.9)
            bristle(ctx, pts, th, col, rs, nb=3, alpha=min(0.9, (0.14 + 0.2 * v) * (0.6 + 2.2 * lit)), ragged=0.45, step=6)
        a, al = cv.arr()
        layers.append((a, al))
    _C['cr'] = layers
    return layers


_SPR = {}


def sprays():
    if not _SPR:
        _SPR['roll'] = fx.Spray(31, 46, (700, 880), (-140, -40), (260, 760), (2.0, 6.5), 4.40, life=(0.35, 0.8), spread=0.12, ox_spread=40)
        _SPR['haul'] = fx.Spray(32, 26, (1020, 700), (-160, -20), (160, 480), (2.0, 5.0), 5.55, life=(0.3, 0.7), spread=0.25, ox_spread=30)
        _SPR['shake'] = fx.Spray(33, 150, (1185, 470), (-170, -10), (420, 1250), (2.5, 9.0), 6.02, life=(0.45, 1.05), spread=0.75, ox_spread=75, g=1500)
        _SPR['drip'] = fx.Spray(34, 14, (1170, 560), (70, 110), (20, 120), (2.0, 4.0), 6.8, life=(0.4, 0.9), spread=1.4, ox_spread=60, g=1200)
    return _SPR


def render(f, t=None):
    t = f / FPS if t is None else t
    tr = _C.get('track')
    if tr is None:
        tr = build_track()
        _C['track'] = tr
    cy = int(round(cam_y(t)))
    P = plate()
    img = P[cy:cy + H].copy()
    layers = pool_crest_layers()
    wy0 = I.WATER_Y - cy
    a, al = layers[(f // 3) % 8]
    h_ = a.shape[0]
    ys0, ys1 = max(0, wy0), min(H, wy0 + h_)
    if ys1 > ys0:
        sa = a[ys0 - wy0:ys1 - wy0]; sl = al[ys0 - wy0:ys1 - wy0]
        img[ys0:ys1] = sa + img[ys0:ys1] * (1 - sl[..., None])
    img = light_shafts(img, t, cy)
    img = wall_caustics(img, t, cy, f)
    th = (f // 2) * 2 / FPS
    p = tr.at(th)
    p['ear_n'] += ear_flick(th, 3.3, 20) + 2.0 * math.sin(th * 3.0)
    p['ear_f'] += ear_flick(th, 3.35, 14)
    if th < 3.0:
        p['eye'] = min(p['eye'], blink_curve(th, 2.85))
    elif 5.1 < th < 5.6:
        p['eye'] = min(p['eye'], blink_curve(th, 5.2))
    p['y'] += 3.2 * math.sin(th * 2.2) * (1 if th < 4.3 else 0.0)
    p = shake_mod(p, th)
    p['y'] = p['y'] - cy
    pal = O.pal_night()
    pal = O.pal_mix(pal, (0.55, 0.75, 0.85), 0.20)
    state = dict(stone=th < 4.4, shell=th < 4.45, cracked=1.0 if th > 3.78 else 0.0)
    F0 = img.copy()
    O.render_otter(img, p, pal, prop_fn=lambda oc, pp, F, parts: draw_props(oc, pp, F, parts, pal, th, state) if (state['stone'] or state['shell']) else None)
    # ---- water overlay over the submerged part of the body
    if th < 5.75:
        wl_plate = WL if th < 5.0 else WL - (WL - (I.WATER_Y + 24)) * float(ease_io(seg(th, 5.0, 5.55), 2.0))
        wl = wl_plate - cy
        yy = np.arange(H)[:, None]
        xs = np.arange(W)[None, :]
        wob = 2.4 * np.sin(xs * 0.045 + th * 3.1) + 1.4 * np.sin(xs * 0.11 - th * 2.2)
        edge = wl + wob
        m = np.clip((yy - edge) / 2.0, 0, 1)
        xm = np.exp(-((xs - p['x']) / (p['s'] * 1.2)) ** 2)
        m = m * np.clip(xm * 1.6, 0, 1)
        a_ = (0.74 * m)[..., None]
        tint = np.array([0.55, 0.80, 0.90], np.float32)
        img = F0 * a_ + img * (1 - a_) * (1 - 0.30 * m[..., None]) * (tint * 0.55 + 0.45)
    cv = Cv(W, H)
    ctx = cv.ctx
    if th < 5.75:
        cx_o = p['x']
        for (tr0, kk) in ((2.7, 0), (3.15, 1), (3.78, 2), (4.42, 3), (5.05, 4), (5.5, 5)):
            dt = th - tr0
            if 0 < dt < 1.8:
                r = 40 + 210 * (dt / 1.8) ** 0.75
                fx.plane_rings(ctx, cx_o - 10, wl + 10, [r, r * 0.7], [0.55 * (1 - dt / 1.8), 0.35 * (1 - dt / 1.8)], aspect=0.16, wid=2.6, seed=kk * 13 + int(tr0 * 10))
        fx.plane_rings(ctx, cx_o - 10, wl + 8, [p['s'] * 0.58, p['s'] * 0.7], [0.35, 0.2], aspect=0.15, wid=2.2, seed=3)
    S_ = sprays()
    # splash origins follow the otter
    S_['roll'].draw(ctx, th)
    S_['haul'].draw(ctx, th)
    S_['shake'].draw(ctx, th)
    S_['drip'].draw(ctx, th)
    ra, rl = cv.arr()
    img = over(img, ra, rl)
    return img, th, p


if __name__ == '__main__':
    import sys
    fr = [int(a) for a in sys.argv[1:]] or [72]
    for f in fr:
        img, th, p = render(f)
        out = finish(img, f)
        cv2.imwrite(os.path.join(WORK, f's2_{f}.png'), cv2.cvtColor(u8(out), cv2.COLOR_RGB2BGR))
