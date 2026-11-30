"""s5.py - Shot 5, The Answer (0:25-0:32): the ripples return; deep beneath the water a faint bell answers,
then another, deeper; lines of bubbles; the moon's reflection breaks apart; the otter clings to the rope with
its ears flat; the bell still humming; the water starts to bulge; one beat of total stillness."""
import math
import numpy as np
from scipy.spatial import Voronoi
from core import *
import otter as O
import anim
from anim import ease, ear_flick
import fx
import ext
import extframe as E
import under as U
import s4

_C = {}
T0 = 25.0
# local-time map of the cuts
# retimed: the held beat is now 0.75 s (G) on the otter's frozen close-up instead of two seconds of the wide sea
CUTS = [(0.0, 1.2, 'A'), (1.2, 2.3, 'B'), (2.3, 3.3, 'C'), (3.3, 4.3, 'D'), (4.3, 5.4, 'E'), (5.4, 6.25, 'F'), (6.25, 7.0, 'G')]
T_BELL1 = 1.45
T_BELL2 = 1.90
T_HOLD = 6.25


def which(t):
    for (a, b, k) in CUTS:
        if a <= t < b:
            return k, a, b
    return 'G', 6.05, 7.0


# ------------------------------------------------------------- D: the reflection shatters
def water_close():
    if 'wc' in _C:
        return _C['wc']
    path = os.path.join(PLATES, 's5_water_close.npy')
    if not os.path.exists(path):
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        t = yy / H
        und = (C('#0c3a48')[None, None] * (1 - t[..., None] * 0.6) + C('#041620')[None, None] * (t[..., None] * 0.6)).astype(np.float32)
        glow = np.exp(-(((xx - 1024) / 620.0) ** 2 + ((yy - 560) / 330.0) ** 2))
        und += glow[..., None] * np.array([0.10, 0.24, 0.26], np.float32)
        cv = Cv(W, H); cv.set_rgb(np.clip(und, 0, 1)); ctx = cv.ctx
        rs = RS(88)

        def cf(xs, ys):
            ix = np.clip(xs.astype(int), 0, W - 1); iy = np.clip(ys.astype(int), 0, H - 1)
            return und[iy, ix]
        paint_field(ctx, (0, 0, W, H), cf, rs, angle=0, bw=40, blen=300, alpha=0.5, dry=0.1, density=1.1)
        for i in range(900):
            y = rs.uniform(0, H); x = rs.uniform(-60, W)
            L = rs.uniform(60, 280)
            lit = math.exp(-(((x - 1024) / 520) ** 2 + ((y - 560) / 280) ** 2))
            pts = straight(x, y, x + L, y + rs.randn() * 1.5, rs.randn() * 0.02, 6)
            th_ = 2.0 + 5 * (y / H)
            bristle(ctx, pts + np.array([0, th_]), th_ * 1.5, C('#03121b'), rs, nb=3, alpha=0.3, ragged=0.4, step=8)
            bristle(ctx, pts, th_, mix(C('#2f7580'), C('#cdeee9'), lit * 0.8), rs, nb=3, alpha=0.18 + 0.4 * lit, ragged=0.4, step=8)
        img = gouache_finish(cv.rgb(), seed=13)
        np.save(path, u8(img))
    _C['wc'] = np.load(path).astype(np.float32) / 255.0
    return _C['wc']


def shard_dashes():
    if 'sd' in _C:
        return _C['sd']
    from scipy.spatial import cKDTree
    rs = RS(404)
    seeds = []
    while len(seeds) < 30:
        x, y = rs.uniform(-1, 1), rs.uniform(-1, 1)
        if x * x + y * y < 1.0:
            seeds.append((x, y))
    seeds = np.array(seeds)
    tree = cKDTree(seeds)
    dashes = []
    for i in range(1300):
        r = math.sqrt(rs.uniform(0, 1))
        a = rs.uniform(0, 2 * math.pi)
        x, y = r * math.cos(a), r * math.sin(a)
        cell = int(tree.query([x, y])[1])
        dashes.append(dict(x=x, y=y, L=rs.uniform(30, 170) * (1.2 - 0.6 * r), w=rs.uniform(3.5, 10), cell=cell, a=rs.uniform(0.5, 1.0),
                           ph=rs.uniform(0, 6.28), sd=rs.randint(1 << 20)))
    cells = [dict(c=seeds[i], spin=rs.uniform(-1, 1), spd=rs.uniform(0.6, 1.5)) for i in range(len(seeds))]
    _C['sd'] = (dashes, cells)
    return _C['sd']


def render_D(f, t):
    t = t - 3.3
    img = water_close().copy()
    cv = Cv(W, H)
    ctx = cv.ctx
    cx, cy = 1024.0, 600.0
    rx, ry = 300.0, 430.0
    u = float(ease_io(seg(t, 0.30, 1.0), 2.2))
    quiver = 1.0 - u
    dashes, cells = shard_dashes()
    g = cairo.RadialGradient(cx, cy, 10, cx, cy, ry * 1.1)
    g.add_color_stop_rgba(0, 0.85, 1.0, 0.98, 0.28 * quiver)
    g.add_color_stop_rgba(1, 0.5, 0.9, 0.95, 0.0)
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(rx / ry, 1.0)
    ctx.translate(-cx, -cy)
    ctx.set_source(g)
    ctx.arc(cx, cy, ry * 1.1, 0, 2 * math.pi)
    ctx.fill()
    ctx.restore()
    for d in dashes:
        c = cells[d['cell']]
        off = np.array([c['c'][0] * rx, c['c'][1] * ry]) * (0.55 * u * c['spd'])
        off += np.array([math.sin(t * 36 + d['ph']) * 2.6, math.cos(t * 29 + d['ph']) * 1.4]) * (quiver + 0.15)
        off += np.array([0.0, 60 * u * u * (c['c'][1] + 0.4)])
        px = cx + d['x'] * rx + off[0]
        py = cy + d['y'] * ry + off[1]
        ang = c['spin'] * 0.3 * u
        L = d['L'] * (1 - 0.35 * u)
        pts = straight(px - L / 2, py, px + L / 2, py + math.sin(ang) * L * 0.5 + 1.2 * math.sin(d['ph'] + t * 3), 0.01, 6)
        a = d['a'] * (1 - 0.55 * u ** 1.5) * (0.75 + 0.25 * math.sin(t * 7 + d['ph']))
        col = mix(C('#cfe8e6'), C('#fbfff4'), d['a'])
        w = d['w'] * (1 - 0.3 * u)
        bristle(ctx, pts + np.array([0, w * 1.0]), w * 1.2, C('#04161e'), RS(d['sd']), nb=3, alpha=0.30 * a, ragged=0.4, step=7)
        bristle(ctx, pts, w, col, RS(d['sd'] + 1), nb=3, alpha=min(0.95, a), ragged=0.45, step=7)
    fx.plane_rings(ctx, cx, 650, [120 + 700 * u ** 0.8, 220 + 640 * u ** 0.8, 330 + 500 * u], [0.45 * (1 - u * 0.6)] * 3, aspect=0.3, wid=4.0, seed=9)
    a, al = cv.arr()
    return over(img, a, al)


# --------------------------------------------------------------------- the cuts
def ring_set_A(t):
    r1 = 52 - 30 * (t / 1.2) * 1.0
    r2 = 36 - 26 * (t / 1.2) * 1.0 + 8
    return [(r1, 0.95, 0.24), (r2, 0.7, 0.18), (r1 + 9, 0.5, 0.13)]


def render_B(f, t):
    cy = 1152 - 22 * (t - 1.2)
    ev = [(T0 + T_BELL1, 0.9, lambda b: b['layer'] == 3 and 1380 < b['x'] < 1700 and not b['extra']),
          (T0 + T_BELL2, 1.0, lambda b: b['layer'] == 1 and b['x'] < 800 and not b['extra'])]
    return U.u_frame(f, T0 + t, cy, ev)


_BUB = {}


def bubble_streams():
    if not _BUB:
        specs = [(430, 2060), (1540, 2070), (700, 2100), (1130, 2090), (1860, 2090), (260, 2090), (1300, 2110), (940, 2060)]
        for k, (x, y) in enumerate(specs):
            _BUB[k] = U.fx.BubbleStream(500 + k, x, y, n=22, rise=480, spread=9, size=(3, 12), t0=0.0, dur=3.5, sway=10, y_top=None)
    return list(_BUB.values())


def render_C(f, t):
    u = seg(t, 2.3, 3.3)
    cy = 1152 - 520 * float(ease_io(u, 1.8))
    ev = [(T0 + T_BELL1, 0.9, lambda b: False)]
    bs = bubble_streams()
    # bubbles rise only after the answer; time base shifts so the streams are already in flight at the cut
    return U.u_frame(f, 4.0 + (t - 2.3), cy, ev, bubbles=bs)


def render_E(f, t, Z=1.75, C0=(905.0, 470.0), frozen=False):
    th_ = (f // 2) * 2 / FPS
    if frozen:
        th_ = 4.0
        t = 6.25

    def T(p):
        return np.array([(p[0] - C0[0]) * Z + 1024, (p[1] - C0[1]) * Z + 576])
    pl = s4.plate()
    M = np.array([[Z, 0, 1024 - Z * C0[0]], [0, Z, 576 - Z * C0[1]]], np.float32)
    img = cv2.warpAffine(pl, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    if frozen:
        img = cv2.GaussianBlur(img, (0, 0), 7.0) * 0.82
    cv = Cv(W, H)
    ctx = cv.ctx
    hum = 0.9 * math.cos(t * 41.0) * (0.6 + 0.4 * math.sin(t * 5.0))
    s4.draw_set(ctx, 0.5, hum_override=hum, tilt_override=0.004 * math.sin(t * 40), zoom=(Z, C0[0], C0[1]))
    nodes = np.array([T(q) for q in s4.rope_at(4.45)])
    s4.draw_rope(ctx, nodes, 4.45, thick=15.0 * Z)
    a, al = cv.arr()
    if frozen:
        a = cv2.GaussianBlur(a, (0, 0), 3.0)
        al = cv2.GaussianBlur(al, (0, 0), 3.0)
    img = over(img, a, al)
    p = s4.pose_at(4.45)
    p['rot'] = 0.0
    p['ear_flat'] = 1.0
    p['ear_n'] = 6 * math.sin(th_ * 31)
    p['ear_f'] = -5 * math.sin(th_ * 29)
    p['eye'] = 1.0
    p['squint'] = 0.0
    p['slant'] = -0.45
    p['smile'] = -0.4
    p['mouth'] = 0.0
    p['lx'] = 0.0
    p['ly'] = 0.6
    p['x'] += 1.8 * math.sin(th_ * 37)
    p['y'] += 1.5 * math.sin(th_ * 33 + 1)
    p['hn_t'] = 92 + 5 * math.sin(th_ * 21)
    p['hf_t'] = 84 + 5 * math.sin(th_ * 23)
    p['wind'] = (0.0, 0.0)
    p['whisk_droop'] = 0.35
    tp = T((p['x'], p['y']))
    p['x'], p['y'] = float(tp[0]), float(tp[1])
    p['s'] = p['s'] * Z
    p['lw'] = 0.75 if not frozen else 0.5
    pal = O.pal_night()
    pal = O.pal_mix(pal, (0.5, 0.75, 0.85), 0.18)
    if frozen:
        # the first light of the dawn welling up from beneath the sea: warm underlight and a gold rim along the chin
        p['light'] = (0.15, 0.78)
        p['lightz'] = 0.5
        p['mouth'] = 0.0
        p['smile'] = -0.9
        p['slant'] = -0.55
        p['whisk_droop'] = 0.5
        p['ear_n'] = 0.0
        p['ear_f'] = 0.0
        p['x'] -= 0.0
    O.render_otter(img, p, pal)
    if frozen:
        return img
    cv = Cv(W, H)
    k = 0.45 + 0.35 * math.sin(t * 6.0)
    rs = RS(int(t * 12) + 5)
    bc = T((1234.0, 560.0))
    for j in range(3):
        r = (460 + 70 * j + 18 * math.sin(t * 4 + j)) * Z
        for side in (-1, 1):
            for q in range(3):
                th0 = (math.pi if side < 0 else 0) + rs.uniform(-0.5, 0.5)
                span = rs.uniform(0.07, 0.14)
                ang = np.linspace(th0 - span, th0 + span, 8)
                pts = np.stack([bc[0] + r * np.cos(ang), bc[1] + r * 0.62 * np.sin(ang)], 1)
                ink_poly(cv.ctx, pts, 5 * taper(8, 0.3, 0.3, 0.05), (0.86, 0.98, 0.95), alpha=0.28 * k)
    a, al = cv.arr()
    return over(img, a, al)


def render_F(f, t, hold=False):
    u = seg(t, 5.4, 6.25)
    amt = 0.18 + 0.82 * float(ease_in(u, 1.3))
    return E.render_ext(f, T0 + t, rings=[(9 + 18 * ((t * 0.7) % 1.0), 0.45 * (1 - ((t * 0.7) % 1.0)), 0.14)], bulge=130 * amt, glow_amt=0.75 * amt, warm=0.25,
                        crest_amt=1.0)


def render(f, t=None):
    t = f / FPS if t is None else t
    k, a, b = which(t)
    if k == 'A':
        img = E.render_ext(f, T0 + t, rings=[(r, al, w) for (r, al, w) in ring_set_A(t)], bulge=0.0)
        # slow push-in toward the tower
        zoom = 1.0 + 0.025 * (t / 1.25)
        M = np.array([[zoom, 0, (1 - zoom) * 1350], [0, zoom, (1 - zoom) * 760]], np.float32)
        img = cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        return img
    if k == 'B':
        return render_B(f, t)
    if k == 'C':
        return render_C(f, t)
    if k == 'D':
        return render_D(f, t)
    if k == 'E':
        return render_E(f, t)
    if k == 'F':
        return render_F(f, t)
    # G: the held beat of total stillness: a frozen extreme close-up of the otter, ears flat, eyes wide.
    # Only the camera creeps in (2.5%), everything drawn is perfectly still; the sound is a held breath.
    tc = t - T_HOLD
    Zg = 3.7 * (1.0 + 0.025 * tc / 0.75)
    return render_E(int(T_HOLD * FPS), t, Z=Zg, C0=(906.0, 437.0), frozen=True)


if __name__ == '__main__':
    import sys
    fr = [int(a) for a in sys.argv[1:]] or [10]
    import time
    for f in fr:
        t0 = time.time()
        img = render(f)
        print(f, time.time() - t0, flush=True)
        out = finish(img, f)
        cv2.imwrite(os.path.join(WORK, f's5_{f}.png'), cv2.cvtColor(u8(out), cv2.COLOR_RGB2BGR))
