"""s4.py - Shot 4, The Rope (0:18-0:25): the otter climbs the post, works the old knot loose with its teeth,
the rope falls, it hangs its whole weight on it, nothing happens; it swings, kicks off the post and the
great bell tilts and sounds one deep note.  Cut to the moonlit sea: a single ring of ripples."""
import math
import numpy as np
from core import *
import otter as O
import anim
from anim import Track, ease, blink_curve, ear_flick
import fx
import bellroom as B
from bell import draw_bell, clapper

_C = {}
WHEEL_C = np.array([985.0, 268.0])
WHEEL_R = 104.0
ROPE_TOP = np.array([WHEEL_C[0] - WHEEL_R, WHEEL_C[1] + 4.0])
KNOT = np.array([826.0, 213.0])
BELL_TOP3 = np.array([B.BELL_X, B.BELL_TOP, 0.0])
S = 410.0
T_DROP = 3.0
T_GRAB = 3.35
T_STRIKE = 5.58
T_CUT = 5.86


def plate():
    if 'p' not in _C:
        _C['p'] = np.load(os.path.join(PLATES, 'bellroom.npy')).astype(np.float32) / 255.0
    return _C['p']


# ------------------------------------------------------------- the otter
def base_pose():
    return O.pose(x=846, y=980, s=S, flip=0, vsign=-1.0, sp1=90, sp2=92, nk=-92, hd=-88, yaw=-48, pitch=18, roll=0,
                  fn_u=-140, fn_l=-160, ff_u=-128, ff_l=-152, hn_t=100, hn_s=118, hn_f=170, hf_t=94, hf_s=110, hf_f=165,
                  t1=96, t2=84, t3=96, eye=1.0, smile=0.1, wet=0.8, light=(0.55, -0.35), rim=(0.8, -0.2),
                  ear_flat=0.0, whisk_droop=0.2, lw=0.9, fore_front=1, arm_len=1.0, sh_up=0.0)


def build_track():
    b = base_pose()
    keys = [(0.0, dict(y=1010), 'lin'),
            (1.35, dict(y=313), 'out'),
            # at the knot: head up, paws on the post
            (1.6, dict(y=296, yaw=-30, pitch=34, hd=-86, mouth=0.0, fn_u=-128, fn_l=-150), 'io'),
            (2.9, dict(y=300, yaw=-24, pitch=32), 'lin'),
            # the knot gives: it recoils, eyes wide
            (3.04, dict(y=326, yaw=-10, pitch=8, eye=1.0, hd=-82, nk=-86, fn_u=-120, fn_l=-110, fore_front=0), 'snap'),
            # it lets go with the hind legs and reaches across for the falling rope
            (3.22, dict(x=900, y=420, sp1=94, sp2=98, nk=-94, hd=-92, yaw=-8, pitch=16, fn_u=-80, fn_l=-90, ff_u=-86, ff_l=-92,
                        hn_t=80, hn_s=98, hn_f=128, hf_t=70, hf_s=96, hf_f=118, st=1.06, arm_len=1.6, sh_up=0.07, fore_front=0), 'out'),
            # grabs the rope with both paws: the whole weight comes down
            (3.40, dict(x=912, y=470, sp1=91, sp2=93, nk=-92, hd=-90, yaw=-12, pitch=14, fn_u=-86, fn_l=-92, ff_u=-88, ff_l=-94,
                        hn_t=84, hn_s=100, hn_f=130, hf_t=78, hf_s=96, hf_f=124, st=0.94, eye=0.9, arm_len=1.9, sh_up=0.09), 'back'),
            (3.62, dict(x=912, y=492, st=1.0, ear_flat=0.4, eye=0.8), 'io'),
            # straining; nothing happens
            (4.0, dict(y=502, hn_t=104, hn_s=112, hf_t=70, hf_s=84, eye=0.45, squint=0.5, ear_flat=0.7, mouth=0.0, smile=-0.3), 'io'),
            (4.25, dict(y=486, hn_t=76, hn_s=90, hf_t=106, hf_s=116, eye=0.4), 'io'),
            (4.45, dict(y=494, hn_t=100, hn_s=108, hf_t=84, hf_s=98, eye=0.9, squint=0.0, ear_flat=0.3), 'io'),
            ]
    tr = Track(b, keys)
    return tr


def pose_at(th):
    tr = _C.get('track')
    if tr is None:
        tr = build_track()
        _C['track'] = tr
    p = tr.at(th)
    # climbing cycle on the post (arms/legs alternate)
    if th < 1.5:
        ph = (th * 2.4) % 1.0
        w = math.sin(2 * math.pi * ph)
        amp = 1.0 - ease('io', seg(th, 1.0, 1.5))
        p['fn_u'] += -14 * w * amp; p['fn_l'] += 8 * w * amp
        p['ff_u'] += 14 * w * amp + 28; p['ff_l'] += -8 * w * amp
        p['hn_t'] += 12 * w * amp; p['hn_s'] += -8 * w * amp
        p['hf_t'] += -12 * w * amp - 6; p['hf_s'] += 8 * w * amp
        p['x'] += 3 * math.sin(2 * math.pi * ph * 2) * amp
    # gnawing the knot: head works at it, paws pull, body shudders
    if 1.6 <= th < T_DROP:
        u = th - 1.6
        g = math.sin(u * 11.0)
        env = ease('out', seg(u, 0.0, 0.25))
        p['yaw'] += 14 * g * env
        p['hd'] += 5 * math.sin(u * 11.0 + 1.2) * env
        p['pitch'] += 5 * g * env
        p['mouth'] = 0.35 * (0.5 + 0.5 * math.sin(u * 11.0 + 0.6)) * env
        p['y'] += 2.5 * math.sin(u * 5.3) * env
        p['fn_u'] += 4 * math.sin(u * 7.0) * env
        p['wind'] = (0.0, 0.0)
    # swinging: pendulum about the grip, with a pumping of the legs
    p['rot'] = 0.0
    if th >= 4.45:
        pass
    return p


def swing_angle(th):
    """pendulum angle (deg, + = clockwise = to the right) of the hanging otter about its paws."""
    if th < 3.5:
        return 0.0
    if th < 4.45:
        return 1.5 * math.sin((th - 3.5) * 9.0) * math.exp(-(th - 3.5) * 0.6) * (1.0 if th > 3.8 else 0.3) + 3.0 * math.sin((th - 4.0) * 5.0) * seg(th, 3.9, 4.2) * 0.4
    # wind up to the left (toward the post), kick, then the long swing right
    pts = [(4.45, 0.0), (4.7, -9.0), (4.95, -19.5), (5.05, -20.0), (5.12, -8.0), (5.30, 12.0), (5.55, 27.0), (5.75, 27.5)]
    ts = [q[0] for q in pts]; vs = [q[1] for q in pts]
    # smooth through the keys (cubic hermite-ish via ease between)
    i = int(np.searchsorted(ts, th, side='right') - 1)
    i = max(0, min(i, len(ts) - 2))
    u = (th - ts[i]) / (ts[i + 1] - ts[i])
    e = float(ease_io(u, 2.0)) if i in (0, 1, 3, 4, 5) else float(ease_out(u, 1.6))
    return vs[i] + (vs[i + 1] - vs[i]) * e


def bell_tilt(th):
    """bell angle in the picture plane (rad)."""
    if th < 4.5:
        return 0.0
    if th < 5.0:
        return -0.03 * math.sin((th - 4.5) / 0.5 * math.pi * 0.5)       # the rope pulls a hair
    if th < T_STRIKE:
        u = (th - 5.0) / (T_STRIKE - 5.0)
        return -0.015 + 0.30 * ease('io3', u)
    # after the strike it hangs, swinging back and humming
    dt = th - T_STRIKE
    return 0.30 * math.exp(-dt * 3.2) * math.cos(dt * 5.6) + 0.0


def hum_amount(th):
    dt = th - T_STRIKE
    if dt < 0 or dt > 1.5:
        return 0.0
    return math.exp(-dt * 2.6) * math.cos(dt * 38.0)


# ------------------------------------------------------------------ rope
N_ROPE = 32
L_ROPE = 770.0


def paw_point(th):
    """where the otter's paws grip the rope (frame px) -- same pose function the picture uses."""
    p = pose_at(th)
    if th >= 4.45:
        p['rot'] = swing_angle(th)
    else:
        p['rot'] = swing_angle(th)
    F = O.fk(p)
    pv = np.array([F['Wr_n'][0], F['Wr_n'][1]])
    return pv, p


def rope_sim():
    if 'rope' in _C:
        return _C['rope']
    dt = 1.0 / 240.0
    n = N_ROPE
    seglen = L_ROPE / (n - 1)
    pos = np.zeros((n, 2))
    # pre-drop layout: node0 at the wheel rim; nodes 1..6 along the strap to the knot; the rest a hanging tail from the knot
    for i in range(n):
        if i < 7:
            t = i / 6.0
            pos[i] = ROPE_TOP * (1 - t) + KNOT * t + np.array([0, 14 * math.sin(math.pi * t)])
        else:
            pos[i] = KNOT + np.array([4 * math.sin(i * 1.3), 10.0 + (i - 7) * 9.5])
    prev = pos.copy()
    frames = {}
    total = int(7.0 * 240)
    pinned_pre = np.arange(7, n)
    kg = 17
    for step in range(total + 1):
        t = step * dt
        if t < T_DROP:
            pos[7:] = np.array([KNOT + np.array([4 * math.sin(i * 1.3), 10.0 + (i - 7) * 9.5]) for i in range(7, n)])
            prev[7:] = pos[7:]
        else:
            vel = (pos - prev) * 0.996
            prev = pos.copy()
            nxt = pos + vel + np.array([0, 2900.0]) * dt * dt
            nxt[0] = ROPE_TOP
            pos = nxt
            # grab: pin node kg to the otter's paw
            grabbed = t >= T_GRAB
            if grabbed:
                pw, _ = paw_point(t)
                a = float(ease_io(seg(t, T_GRAB, T_GRAB + 0.18), 2.0))
                target = pos[kg] * (1 - a) + (pw + np.array([0, 6])) * a
            for it in range(14):
                for i in range(n - 1):
                    d = pos[i + 1] - pos[i]
                    l = math.hypot(d[0], d[1]) + 1e-9
                    if l > seglen:
                        corr = d * (l - seglen) / l
                        if i == 0:
                            pos[i + 1] -= corr
                        else:
                            pos[i] += corr * 0.5
                            pos[i + 1] -= corr * 0.5
                pos[0] = ROPE_TOP
                if grabbed:
                    pos[kg] = target
        if step % 10 == 0:
            frames[step // 10] = pos.copy()
    _C['rope'] = frames
    return frames


def rope_at(t):
    fr = rope_sim()
    k = t * 24.0
    k0 = int(math.floor(k))
    k1 = min(k0 + 1, max(fr.keys()))
    a = k - k0
    return fr[min(k0, max(fr.keys()))] * (1 - a) + fr[k1] * a


def draw_rope(ctx, nodes, th, frayed=True, thick=15.0):
    path = catmull(nodes, 5)
    n = len(path)
    ink_poly(ctx, path, np.full(n, thick + 5), C('#1a1410'))
    ink_poly(ctx, path, np.full(n, thick), C('#8c7448'))
    ink_poly(ctx, path + np.array([-thick * 0.18, 0]), np.full(n, thick * 0.28), C('#c9b07a'), alpha=0.7)
    # strand twist marks
    L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(path, axis=0).T))])
    nrm, tg = normals_open(path)
    for s_ in np.arange(6, L[-1] - 6, 11.0):
        i = int(np.searchsorted(L, s_))
        if i >= n - 1:
            break
        c = path[i]
        d = tg[i] * 4 + nrm[i] * thick * 0.5
        e = -tg[i] * 4 - nrm[i] * thick * 0.5
        ctx.set_source_rgba(*C('#3a2c1a'), 0.9)
        ctx.set_line_width(2.4)
        ctx.move_to(*(c + d * 1.0)); ctx.line_to(*(c + e * 1.0)); ctx.stroke()
    if frayed:
        rs = RS(81)
        tip = path[-1]
        for k in range(9):
            e = tip + np.array([rs.uniform(-12, 12), rs.uniform(2, 34)])
            ink_poly(ctx, np.array([tip, (tip + e) / 2 + np.array([rs.randn() * 3, 0]), e]), np.array([4, 3, 1.2]), mix(C('#8c7448'), C('#c9b78a'), rs.rand()))


# ------------------------------------------------------------ the bell set
def draw_set(ctx, th, strike_flash=0.0, hum_override=None, tilt_override=None, zoom=None):
    tilt = bell_tilt(th) if tilt_override is None else tilt_override
    hum = hum_amount(th) if hum_override is None else hum_override
    pal = dict(hi=C('#b8ecd6'), mid=C('#4f9d88'), lo=C('#1f5256'), deep=C('#0e2830'), lip=C('#8a6a38'), rim=C('#d8f3e4'))
    # vibration double image on the strike
    if 0 <= th - T_STRIKE < 0.2:
        ctx.push_group()
        draw_bell(ctx, B.CAM, BELL_TOP3 + np.array([0.04, 0, 0]), B.BELL_H, tilt + 0.02, 0.0, light=(0.35, 0.35, 0.9), pal=pal, seed=5, amb=0.32, nseg=64, nh=30, strokes=False)
        g = ctx.pop_group()
        ctx.set_source(g)
        ctx.paint_with_alpha(0.35)
    cam = B.CAM
    if zoom is not None:
        Z, cx0, cy0 = zoom
        cam = Cam(B.CAM.pos, B.CAM.pos + B.CAM.fwd, 52.0)
        cam.f = B.CAM.f * Z
        cam.cx = 1024 + Z * (1024 - cx0)
        cam.cy = 576 + Z * (576 - cy0)
    draw_bell(ctx, cam, BELL_TOP3, B.BELL_H, tilt, 0.0, light=(0.35, 0.35, 0.9), pal=pal, seed=5, amb=0.32, hum=hum * 0.8, nseg=100, nh=40)
    if zoom is not None:
        ctx.save()
        ctx.translate(1024, 576); ctx.scale(Z, Z); ctx.translate(-cx0, -cy0)
    # yoke / headstock below the beam, iron straps
    ctx.set_source_rgb(*C('#1c1614'))
    poly_path(ctx, np.array([(1070, 208), (1420, 205), (1415, 266), (1075, 268)]), True)
    ctx.fill()
    ctx.set_source_rgba(*C('#79a8b4'), 0.35); ctx.set_line_width(2.5)
    ctx.move_to(1072, 210); ctx.line_to(1420, 207); ctx.stroke()
    ctx.set_source_rgb(*C('#0c0f12'))
    for x in (1130, 1250, 1370):
        ctx.rectangle(x - 9, 205, 18, 66); ctx.fill()
    # wheel (turns with the bell)
    ctx.save()
    ctx.translate(*WHEEL_C)
    ctx.rotate(-tilt * 1.1)
    ctx.set_source_rgb(*C('#120e0d'))
    ctx.arc(0, 0, WHEEL_R + 8, 0, 2 * math.pi); ctx.fill()
    ctx.set_source_rgb(*C('#3a2c24'))
    ctx.arc(0, 0, WHEEL_R, 0, 2 * math.pi); ctx.arc_negative(0, 0, WHEEL_R - 18, 2 * math.pi, 0); ctx.fill()
    rs = RS(6)
    for k in range(6):
        a = k * math.pi / 3 + 0.2
        ctx.set_source_rgb(*C('#2a1f1b'))
        ctx.set_line_width(14)
        ctx.move_to(0, 0); ctx.line_to(math.cos(a) * (WHEEL_R - 8), math.sin(a) * (WHEEL_R - 8)); ctx.stroke()
        ctx.set_source_rgba(*C('#6a5a4a'), 0.5); ctx.set_line_width(3)
        ctx.move_to(-3, -3); ctx.line_to(math.cos(a) * (WHEEL_R - 14) - 3, math.sin(a) * (WHEEL_R - 14) - 3); ctx.stroke()
    ctx.set_source_rgb(*C('#14100e')); ctx.arc(0, 0, 20, 0, 2 * math.pi); ctx.fill()
    ctx.set_source_rgba(*C('#8ab6bc'), 0.4); ctx.set_line_width(3)
    ctx.arc(0, 0, WHEEL_R - 3, math.pi * 0.95, math.pi * 1.45); ctx.stroke()
    ctx.restore()
    if zoom is not None:
        ctx.restore()


def hum_arcs(ctx, th):
    """hand-drawn 'sound' arcs radiating from the struck bell (cream-teal brushed ticks)."""
    dt = th - T_STRIKE
    if dt < 0 or dt > 1.3:
        return
    cx, cy = 1234.0, 560.0
    for k in range(4):
        d0 = dt - k * 0.12
        if d0 < 0:
            continue
        r = 440 + 520 * (d0 / 1.2) ** 0.7
        a = max(0.0, 0.75 * (1 - d0 / 1.2)) * (1 - 0.2 * k)
        rs = RS(300 + k)
        for side in (-1, 1):
            n = 5 + rs.randint(0, 3)
            for j in range(n):
                th0 = side * math.pi / 2 + rs.uniform(-0.7, 0.7)
                if side == 1:
                    th0 = rs.uniform(-0.8, 0.8)
                else:
                    th0 = math.pi + rs.uniform(-0.8, 0.8)
                span = rs.uniform(0.07, 0.17)
                ang = np.linspace(th0 - span, th0 + span, 10)
                pts = np.stack([cx + r * np.cos(ang) * 1.0, cy + r * 0.62 * np.sin(ang)], 1)
                ink_poly(ctx, pts, 5.0 * taper(10, 0.35, 0.35, 0.05), (0.86, 0.98, 0.95), alpha=a)


# ------------------------------------------------------------------ frame
def render_inside(f, t=None):
    t = f / FPS if t is None else t
    img = plate().copy()
    th = (f // 2) * 2 / FPS
    # slow push-in
    cv = Cv(W, H)
    ctx = cv.ctx
    draw_set(ctx, th if th > 0 else 0.0)
    # rope (before the grab it is part of the set; after it hangs from the wheel)
    nodes = rope_at(th)
    draw_rope(ctx, nodes, th, frayed=True)
    # knot coil around the beam, loosening
    if th < T_DROP + 0.12:
        k = 1.0 - ease('io', seg(th, 2.0, T_DROP + 0.1))
        ctx.set_source_rgb(*C('#8c7448'))
        ctx.save(); ctx.translate(KNOT[0], KNOT[1] - 12); ctx.scale(1.0 + 0.2 * k, 1.0)
        ctx.arc(0, 0, 26 * (0.45 + 0.55 * k), 0, 2 * math.pi); ctx.restore(); ctx.fill()
        ctx.set_source_rgba(*C('#1a1410'), 0.9); ctx.set_line_width(3)
        ctx.save(); ctx.translate(KNOT[0], KNOT[1] - 12); ctx.scale(1.0 + 0.2 * k, 1.0)
        ctx.arc(0, 0, 26 * (0.45 + 0.55 * k), 0, 2 * math.pi); ctx.restore(); ctx.stroke()
    a, al = cv.arr()
    img = over(img, a, al)
    # ---- the otter
    p = pose_at(th)
    p['rot'] = swing_angle(th) if th >= 3.5 else 0.0
    if th >= 3.5:
        pw, _ = paw_point(th)
        # pivot about the (unrotated) grip so the figure swings from the paws
        F = O.fk(dict(p, rot=0.0))
        p['pivot'] = (float(F['Wr_n'][0]), float(F['Wr_n'][1]))
        p['x'] += 0.0
    # blink / ear life
    if th < 1.5:
        pass
    p['ear_n'] += 3.0 * math.sin(th * 3.1)
    if 3.04 < th < 3.5:
        p['ear_n'] += ear_flick(th, 3.05, -14)
    pal = O.pal_night()
    pal = O.pal_mix(pal, (0.5, 0.75, 0.85), 0.18)
    O.render_otter(img, p, pal)
    cv = Cv(W, H)
    hum_arcs(cv.ctx, th)
    a, al = cv.arr()
    img = over(img, a, al)
    # moonlight bloom on the strike
    if 0 <= th - T_STRIKE < 0.35:
        g = math.exp(-(th - T_STRIKE) * 7.0)
        img = img + g * 0.10 * np.array([0.55, 0.9, 0.9], np.float32)
    return img


if __name__ == '__main__':
    import sys
    fr = [int(a) for a in sys.argv[1:]] or [40]
    import time
    for f in fr:
        t0 = time.time()
        img = render_inside(f)
        print(f, time.time() - t0, flush=True)
        out = finish(img, f)
        cv2.imwrite(os.path.join(WORK, f's4_{f}.png'), cv2.cvtColor(u8(out), cv2.COLOR_RGB2BGR))
