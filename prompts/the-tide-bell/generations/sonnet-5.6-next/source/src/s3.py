"""s3.py - Shot 3, The Otter (0:14-0:18): close-up. dripping whiskers, ear flicks, a real anime blink,
moonlight in the eyes, the look up toward the bell rope."""
import math
import numpy as np
from core import *
import otter as O
import anim
from anim import Track, blink_curve, ear_flick, ease
import fx

_C = {}


def bg():
    if 'bg' not in _C:
        path = os.path.join(PLATES, 's3_bg.npy')
        if not os.path.exists(path):
            wall = np.load(os.path.join(PLATES, 'int_wall.npy')).astype(np.float32) / 255.0
            crop = wall[560:560 + 450, 950:950 + 800]
            crop = cv2.resize(crop, (W, H), interpolation=cv2.INTER_CUBIC)
            crop = cv2.GaussianBlur(crop, (0, 0), 26)
            yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
            glow = np.exp(-(np.hypot(xx - 80, yy - 350) / 900.0) ** 1.6)
            crop = crop * 0.80 + glow[..., None] * np.array([0.05, 0.14, 0.17], np.float32)
            crop += np.array([0.0, 0.02, 0.03], np.float32)
            np.save(path, u8(np.clip(crop, 0, 1)))
        _C['bg'] = np.load(path).astype(np.float32) / 255.0
    return _C['bg']


def bokeh(img, t):
    cv = Cv(W, H)
    ctx = cv.ctx
    rs = RS(44)
    for i in range(18):
        x = rs.uniform(0, W); y0 = rs.uniform(0, H); r = rs.uniform(26, 90)
        sp = rs.uniform(6, 18)
        y = (y0 - sp * t) % (H + 200) - 100
        a = rs.uniform(0.05, 0.16) * (0.7 + 0.3 * math.sin(t * 0.8 + i))
        col = (0.55, 0.85, 0.88)
        g = cairo.RadialGradient(x, y, r * 0.2, x, y, r)
        g.add_color_stop_rgba(0, col[0], col[1], col[2], a * 0.7)
        g.add_color_stop_rgba(0.85, col[0], col[1], col[2], a)
        g.add_color_stop_rgba(1, col[0], col[1], col[2], 0)
        ctx.set_source(g)
        ctx.arc(x, y, r, 0, 2 * math.pi)
        ctx.fill()
    a, al = cv.arr()
    return over(img, a, al)


def build_track():
    base = O.pose(x=640, y=1020, s=2050, flip=0, vsign=1.0, sp1=172, sp2=176, nk=-96, hd=-82, yaw=28, pitch=0, roll=-3, hs=1.0,
                  fn_u=60, fn_l=-60, ff_u=75, ff_l=-30, hn_t=100, hn_s=140, hn_f=170, hf_t=110, hf_s=150, hf_f=175,
                  t1=190, t2=198, t3=190, eye=1.0, smile=0.2, wet=0.55, lw=0.42, whisk_len=1.0, light=(-0.6, -0.5), rim=(-0.85, -0.3),
                  lx=0.35, ly=0.0, far_show=0.0, hind_show=0.0, fore_front=0, drops=((1, 3, 0.05, 0.35),))
    keys = [(0.0, {}, 'lin'),
            (1.5, dict(yaw=24, roll=-2, lx=0.2, ly=-0.05), 'io'),
            (2.0, dict(yaw=18, pitch=2, lx=-0.1, ly=0.15, ear_flat=0.0), 'io'),
            # the look up: head lifts, eyes go first
            (2.45, dict(yaw=16, pitch=12, roll=-6, hd=-86, nk=-98, ly=0.9, lx=0.0, slant=-0.2), 'back'),
            (3.1, dict(yaw=14, pitch=22, roll=-8, hd=-88, nk=-100, ly=1.0, ear_flat=0.35, mouth=0.0, smile=-0.45, slant=-0.4, wet=0.5, whisk_droop=0.0), 'io'),
            (4.0, dict(yaw=13, pitch=23, roll=-8, ly=1.0), 'lin')]
    return Track(base, keys)


def render(f, t=None):
    t = f / FPS if t is None else t
    tr = _C.get('track')
    if tr is None:
        tr = build_track()
        _C['track'] = tr
    img = bg().copy()
    img = bokeh(img, t)
    th = (f // 2) * 2 / FPS
    p = tr.at(th)
    # secondary action: ear flicks, blink, whisker drip, breathing
    p['ear_f'] += ear_flick(th, 0.45, 22)
    p['ear_n'] += ear_flick(th, 1.0, 18) + 3 * math.sin(th * 2.4)
    p['eye'] = min(p['eye'], blink_curve(th, 1.35, dur=0.26, hold=0.11))
    p['y'] += 5.0 * math.sin(th * 2.0 + 0.4)
    # a drop swells on a whisker tip, falls and a new one starts
    cyc = (th % 1.7) / 1.7
    size = 0.015 + 0.045 * min(cyc / 0.7, 1.0)
    fall = 0.18 + 1.7 * max(0, cyc - 0.7) ** 2 * 9.0 if cyc > 0.7 else 0.18
    p['drops'] = ((1, 3, size, fall), (-1, 1, 0.02 + 0.03 * ((th * 0.7) % 1), 0.2 + (1.2 * (((th * 0.7) % 1) ** 4)) if ((th * 0.7) % 1) > 0.8 else 0.2)) if cyc < 0.97 else ()
    # wet whiskers sag, then lift as it looks up
    p['whisk_droop'] = 0.25
    pal = O.pal_night()
    O.render_otter(img, p, pal)
    cv = Cv(W, H)
    # falling droplet streak is drawn by the face code; add a few dust motes in the foreground
    fx.dust_motes(cv.ctx, t, (0, 0, W, H), n=40, seed=3, amp=0.5)
    a, al = cv.arr()
    img = over(img, a, al)
    return img, th, p


if __name__ == '__main__':
    import sys
    fr = [int(a) for a in sys.argv[1:]] or [20]
    import time
    for f in fr:
        t0 = time.time()
        img, th, p = render(f)
        print(f, time.time() - t0)
        out = finish(img, f)
        cv2.imwrite(os.path.join(WORK, f's3_{f}.png'), cv2.cvtColor(u8(out), cv2.COLOR_RGB2BGR))
