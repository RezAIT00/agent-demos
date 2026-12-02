"""Impact sequence (rig + environment shots)."""
from scene import *
import env

SHOT_FN = {}


def shot(name):
    def deco(fn):
        SHOT_FN[name] = fn
        return fn
    return deco


CLASH = np.array([0.0, 1.42, 0.0])
GOLD = hexc('#ffb02e')
CYAN = hexc('#5ff3ff')
HOT = (1.0, 0.97, 0.92)

LOCK = P(hip=(0, 0.8, 0.05), pel=(0.3, -0.45, 0.0), spine=(0.28, -0.35, 0.0), neck=(-0.42, 0.3, 0),
         hr=(0.02, 1.42, 0.82), er=(0.5, -0.5, -0.4), hl=(-0.22, 1.08, 0.05), el=(-0.7, -0.4, -0.4),
         fl=(-0.16, 0.075, 0.5), fr=(0.28, 0.075, -0.82), tl=(0.0, -0.3, 1), tr=(0.6, -0.3, 0.8),
         kl=(-0.3, 0, 1), kr=(0.35, -0.2, 1), brow=1.0, glow=1.0, mouth=0.75)

PUNCH_THRU = P(hip=(0, 0.82, 0.32), pel=(0.32, -0.7, 0.0), spine=(0.3, -0.5, 0.0), neck=(-0.42, 0.45, 0),
               hr=(-0.05, 1.42, 1.05), er=(0.4, -0.6, -0.2), hl=(-0.3, 1.05, -0.2), el=(-0.7, -0.4, -0.4),
               fl=(-0.14, 0.075, 0.85), fr=(0.3, 0.075, -0.7), tl=(0.0, -0.3, 1), tr=(0.6, -0.3, 0.8),
               kl=(-0.3, 0, 1), kr=(0.35, -0.2, 1), brow=1.0, glow=1.0, mouth=0.95)


def lock_pose(ch, t, strain=1.0, slide=0.0, fist=CLASH):
    """pose with the punching fist pinned to the clash point"""
    side = -1 if ch is REN else 1
    yaw = YAW_REN if ch is REN else YAW_VAEL
    tr = 0.012 * strain * math.sin(t * 57 + (0 if ch is REN else 1.3))
    root = (side * (0.86 + slide), 0, 0)
    p = with_root(LOCK, root, yaw)
    p = dict(p)
    p['hip'] = (tr, 0.8 + tr * 0.5, 0.05)
    loc = to_local(p, ch, fist + np.array([0, tr * 0.5, 0]))
    p['hr'] = loc
    return p


def ren_wind(k=18.0):
    return lambda t: (-k, 3.5 + 1.5 * math.sin(t * 7), 2.5 * math.sin(t * 3))


def vael_wind(k=18.0):
    return lambda t: (k, 3.5 + 1.5 * math.sin(t * 6), -2.5 * math.sin(t * 3.4))


def push_fn(R, center=(0, 0), band=0.1, lift=10.0, heat_w=0.25):
    def f(xyz, size):
        dx = xyz[:, 0] - center[0]
        dz = xyz[:, 2] - center[1]
        d = np.sqrt(dx * dx + dz * dz) + 1e-6
        inside = d < R
        newd = np.where(inside, R * (1 - band) + (d / max(R, 1e-6)) * R * band, d)
        k = newd / d
        ox = dx * (k - 1)
        oz = dz * (k - 1)
        front = np.exp(-((newd - R) / (R * heat_w + 30)) ** 2)
        heat = np.where(inside | (d < R * 1.08), front, 0.0)
        dy = np.where(inside, lift * front * (0.5 + 0.5 * np.minimum(size / 30, 2)), 0.0)
        keep = np.where(inside & (d < R * 0.04), 0.0, 1.0)
        return ox, oz, dy, heat, keep
    return f


# =========================================================== S11 shockwave wide
def smoke_ring_items(cam, t, r, y=0.0, n=70, seed=5, col=((0.75, 0.3, 0.3), (0.35, 0.08, 0.12), (1, 0.7, 0.55)), size=12.0):
    rng = np.random.default_rng(seed)
    items = []
    for k in range(n):
        a = k / n * 2 * np.pi + rng.normal(0, 0.05)
        rr = r * rng.uniform(0.9, 1.05)
        p = np.array([math.cos(a) * rr, y + rng.uniform(0, 1) * size * 0.6, math.sin(a) * rr])
        q = cam.proj(p)
        if q[2] < 1:
            continue
        rad = size * rng.uniform(0.6, 1.2) * cam.f / q[2]
        shape = env._PUFFS[k % 64]
        items.append((q[2], env._puff_fn(q[0], q[1], rad, 0.0, shape, np.array([0.3, -1.0]) / 1.044, col[1], col[0], col[2])))
    return items


@shot('s11_wave')
def s11(i, n):
    t = i / 24
    u = i / (n - 1)
    sh = shake_off(t, 42 * math.exp(-t * 1.6) + 4, freq=22, seed=31)
    cam = Cam((lerp(330, 290, ease_out(u)), lerp(150, 120, u), lerp(560, 490, ease_out(u))), (0, lerp(-28, -18, u), -60), 36,
              roll=math.radians(sh[2] * 3 - 2))
    R = 25 + 760 * ease_out(clamp(t / 2.7), 2.4)
    rd = 96 * ease_out(clamp(t / 0.9), 3)
    debris = fx.Debris(130, (0, 0.5, 0), seed=77, speed=(15, 70), up=(0.25, 1.2), size=(1.2, 6.0), spread=6)
    extra = debris.items(cam, t + 0.15, (hexc('#e7b993'), hexc('#6a4a5e')), hexc('#2e2238'), glowcol=(1, 0.7, 0.5))
    sr = 8 + 260 * ease_out(clamp(t / 2.6), 2.2)
    extra += smoke_ring_items(cam, t, sr, y=-2.0, n=90, size=10 + 14 * u)
    E = env_layer(cam, t, clouds_kw=dict(push=push_fn(R, lift=18, band=0.12), hole_r=R * 0.86, min_px=0.8, heat_col=(1.0, 0.45, 0.3)),
                  extra=extra, ocean=True, sun_boost=0.6)
    img = graded(E.f()[..., :3], CRIMSON, gamma=1.8)
    F = Layer()
    c = F.c
    o = cam.proj(CLASH)
    if rd > 1:
        dome_r = rd * cam.f / o[2]
        a = clamp(1.3 - t * 0.55)
        c.drawCircle(o[0], o[1], dome_r, fillp((1, 1, 1), a, blend=ADD, shader=radgrad((o[0], o[1]), dome_r, [(0.35, 0.03, 0.05), (0.6, 0.1, 0.1), (1, 0.55, 0.45)], [0.0, 0.72, 1.0])))
        c.drawCircle(o[0], o[1], dome_r * 0.985, strokep((1, 0.8, 0.7), dome_r * 0.07, 0.9 * a, blend=ADD, blur=dome_r * 0.03))
        c.drawCircle(o[0], o[1], dome_r * 0.97, strokep((1, 1, 1), max(2.0, dome_r * 0.012), a))
        c.drawCircle(o[0], o[1], dome_r * 1.25, fillp((1, 0.3, 0.25), 0.25 * a, blend=ADD, blur=dome_r * 0.3))
    for k, (spd, delay) in enumerate(((95, 0.0), (60, 0.25), (40, 0.5))):
        tr_ = t - delay
        if tr_ > 0:
            rr = spd * ease_out(clamp(tr_ / 2.5), 2) * 14
            fx.shock_ring(c, cam, (0, 0.5 + k * 4, 0), rr, 0.6 + k * 0.15, (1, 0.8, 0.7), alpha=clamp(1.2 - tr_ * 0.45), n=200)
    core = 1 + 0.3 * math.sin(t * 40)
    rr = (1.4 + 2.0 * math.exp(-t * 2)) * cam.f / o[2] * core
    c.drawCircle(o[0], o[1], rr * 7, fillp((1, 0.45, 0.35), 0.9, blend=ADD, blur=rr * 3))
    c.drawCircle(o[0], o[1], rr * 2.2, fillp((1, 0.8, 0.7), 1.0, blend=ADD, blur=rr * 0.8))
    c.drawCircle(o[0], o[1], rr, fillp(HOT))
    colw = max(2.0, rr * 0.3)
    c.drawRect(skia.Rect(o[0] - colw, -50, o[0] + colw, o[1]), fillp((1, 0.92, 0.88), 0.9 * math.exp(-t * 0.7), blend=ADD, blur=colw * 0.6))
    # light column reflected on the exposed ocean far below
    sea = cam.proj((0, -420, 0))
    if sea[2] > 1 and R > 120:
        rw = max(3.0, rr * 0.8)
        c.drawRect(skia.Rect(sea[0] - rw, sea[1] - 4, sea[0] + rw, sea[1] + 260), fillp((1, 0.45, 0.35), 0.5 * clamp((R - 120) / 300), blend=ADD, blur=rw))
        rng = np.random.default_rng(int(t * 12))
        for k in range(40):
            dx = rng.normal(0, 60)
            dy = abs(rng.normal(0, 90))
            c.drawLine(sea[0] + dx - 6, sea[1] + dy, sea[0] + dx + 6, sea[1] + dy, strokep((1, 0.6, 0.45), 1.5, 0.5 * clamp((R - 120) / 300), blend=ADD))
    img = img + F.f()[..., :3]
    if rd > 2:
        img = fx.displace_ring(img, (o[0], o[1]), rd * cam.f / o[2], 26, 14 * clamp(1.3 - t * 0.55))
    img = shake_img(img, sh[0], sh[1], sh[2], 1.05)
    return finish(img, i, None, glow_amt=0.6, glow_th=0.88, chroma_amt=0.003, vig=0.45, grain_amt=0.03)


# =========================================================== S13 orbit around the lock-up
def lock_entries(t, strain=1.0, slide=0.0, keyb='s13', t0=0.0, t1=3.2, kw=18.0):
    pr = lock_pose(REN, t, strain, slide)
    pv = lock_pose(VAEL, t, strain, slide)
    clr = cloth_at((keyb, 'ren'), REN, lambda tt: lock_pose(REN, tt, strain, slide), t0, t1, ren_wind(kw), t)
    clv = cloth_at((keyb, 'vael'), VAEL, lambda tt: lock_pose(VAEL, tt, strain, slide), t0, t1, vael_wind(kw), t)
    return [(REN, pr, clr, ren_wind(kw)(t)), (VAEL, pv, clv, vael_wind(kw)(t))]


def orb_fx(c, cam, t, scale=1.0, bolts=6, seed=0):
    o = cam.proj(CLASH)
    r = 0.075 * cam.f / o[2] * scale * (1 + 0.12 * math.sin(t * 50))
    fx.energy_orb(c, (o[0], o[1]), r, t, seed=seed)
    rng = np.random.default_rng(int(t * 12) + seed)
    for k in range(bolts):
        a = rng.uniform(0, 2 * np.pi)
        L = r * rng.uniform(3, 9)
        b = (o[0] + math.cos(a) * L, o[1] + math.sin(a) * L)
        col = CYAN if k % 2 else GOLD
        fx.lightning(c, (o[0], o[1]), b, seed=int(t * 12) * 31 + k + seed, width=max(1.0, r * 0.025), col=col, alpha=0.9, branches=2, disp=0.38)
    return o, r


@shot('s13_orbit')
def s13(i, n):
    t = i / 24
    u = i / (n - 1)
    th = math.radians(lerp(-62, 58, ease_io(u, 1.6)))
    R = lerp(3.5, 3.0, u)
    sh = shake_off(t, 5, freq=20, seed=41)
    h = lerp(0.65, 1.15, u)
    cam = Cam((R * math.sin(th), h, R * math.cos(th)), (0, 1.2, 0), 44, roll=math.radians(-6 * math.cos(th) + sh[2]))
    # deck chunks hovering / lifting
    chunks = fx.Debris(60, (0, 0.05, 0), seed=91, speed=(0.3, 2.5), up=(0.6, 2.5), size=(0.06, 0.35), spread=2.6, gravity=-0.25)
    stone = (hexc('#e7b993'), hexc('#6a4a5e'))
    extra = chunks.items(cam, t + 0.4, stone, hexc('#2e2238'), glowcol=(1, 0.8, 0.6))
    E = env_layer(cam, t, clouds_kw=dict(push=push_fn(2600, lift=14), hole_r=2300, min_px=1.0), ocean=True, extra=extra, sun_boost=0.5)
    c = E.c
    fx.draw_cracks_ground(c, cam, (0, 0, 0), 8.5, 0.7 + 0.3 * u, 5, hexc('#1a0a12'), (1, 0.9, 0.8), glow_amt=1.0, width=3.0)
    env_img = graded(E.f()[..., :3], CRIMSON, gamma=1.9)
    o = cam.proj(CLASH)
    light = sun_light(rim=0.6, points=[(CLASH, (1, 0.95, 0.85), 4.0, 1.6, 2.4)], shadow_mul=(1.0, 0.9, 0.95),
                      key=np.array([0, 0.6, 0]) + norm(cam.pos - CLASH) * 0.4)
    CL, Js = char_layer(cam, light, lock_entries(t), t)
    cl = CL.f()
    cl_rgb = graded(cl[..., :3] / np.maximum(cl[..., 3:4], 1e-3), CRIMSON, 0.35) * cl[..., 3:4]
    img = over(env_img, np.concatenate([cl_rgb, cl[..., 3:4]], -1))
    F = Layer()
    o, r = orb_fx(F.c, cam, t, scale=1.5, bolts=10)
    # pressure bubble around the clash
    br = 1.35 * cam.f / o[2] * (1 + 0.04 * math.sin(t * 31))
    F.c.drawCircle(o[0], o[1], br, fillp((1, 1, 1), 0.55, blend=ADD, shader=radgrad((o[0], o[1]), br, [(0.0, 0.0, 0.0), (0.12, 0.02, 0.03), (0.9, 0.35, 0.3)], [0.0, 0.8, 1.0])))
    F.c.drawCircle(o[0], o[1], br * 0.99, strokep((1, 0.85, 0.75), max(1.5, br * 0.012), 0.8, blend=ADD))
    fx.sparks(F.c, (o[0], o[1]), t % 0.7, seed=int(t / 0.7), n=160, speed=(500, 1800), life=(0.15, 0.5), col=(1, 0.85, 0.55), width=2.4, grav=600, emit=0.7)
    S = Layer()
    fx.focus_lines(S.c, (o[0], o[1]), W, H, n=90, inner=420, seed=int(t * 12), col=(0.1, 0, 0.02), alpha=0.35, width=(2, 10))
    img = comp(img, S)
    img = img + F.f()[..., :3]
    img = fx.heat_haze(img, t, amp=2.0, scale=40)
    img = shake_img(img, sh[0], sh[1], 0, 1.03)
    return finish(img, i, None, glow_amt=0.55, glow_th=0.9, chroma_amt=0.0025, vig=0.45, grain_amt=0.03)


# =========================================================== S15 the break-through
def break_poses(t):
    """t in seconds within shot (1.0 s)."""
    stomp = ease_out(clamp(t / 0.22), 3)
    thru = ease_in_out_back(clamp((t - 0.3) / 0.2))
    pr = lock_pose(REN, t, 1.0, 0.0)
    if t > 0.3:
        tgt = with_root(PUNCH_THRU, (-0.86 + 0.5 * ease_out(clamp((t - 0.3) / 0.5)), 0, 0), YAW_REN)
        pr = pose_mix(pr, tgt, thru)
    pr = dict(pr)
    pr['fl'] = (pr['fl'][0], 0.075 + 0.25 * math.sin(math.pi * clamp(t / 0.22)) * (t < 0.22), pr['fl'][2] + 0.15 * stomp)
    pv = lock_pose(VAEL, t, 1.0, 0.0)
    if t > 0.32:
        k = ease_out(clamp((t - 0.32) / 0.6), 2)
        b = with_root(pose_mix(LOCK, BLOWN, k), (0.86 + 3.5 * ease_in(clamp((t - 0.32) / 0.68), 1.4), 0.25 * k, 0), YAW_VAEL)
        b['rpitch'] = -0.5 * k
        pv = pose_mix(pv, b, min(1, k * 2.2))
    return pr, pv


def ease_in_out_back(x):
    return ease_io(x, 3)


@shot('s15_break')
def s15(i, n):
    t = i / 24
    hit = t >= 0.42
    sh = shake_off(t, (4 if t < 0.42 else 26 * math.exp(-(t - 0.42) * 4)), freq=24, seed=51)
    cam = Cam((lerp(-1.6, -1.9, t), lerp(0.45, 0.55, t), 3.3), (lerp(-0.3, 0.5, t), 1.15, 0), 48, roll=math.radians(8 + sh[2]))
    pr, pv = break_poses(t)
    clr = cloth_at(('s15', 'ren'), REN, lambda tt: break_poses(tt)[0], 0, 1.1, ren_wind(16), t)
    clv = cloth_at(('s15', 'vael'), VAEL, lambda tt: break_poses(tt)[1], 0, 1.1, lambda tt: (-14 if tt > 0.4 else 16, 3, 0), t)
    # gauntlet shards
    extra = []
    if hit:
        sh_ = fx.Debris(55, CLASH + np.array([0.15, 0, 0]), seed=61, speed=(2, 9), up=(-0.2, 0.6), size=(0.02, 0.09), spread=0.1, gravity=2,
                        cone=(0.0, 0.9))
        extra = sh_.items(cam, t - 0.42, (hexc('#c7d2ee'), hexc('#3a4060')), hexc('#120f1e'), glowcol=CYAN)
    stone = fx.Debris(40, (-0.6, 0.05, 0), seed=62, speed=(1, 5), up=(0.6, 1.8), size=(0.04, 0.2), spread=0.4)
    if t > 0.18:
        extra += stone.items(cam, t - 0.18, (hexc('#e7b993'), hexc('#6a4a5e')), hexc('#2e2238'))
    E = env_layer(cam, t, clouds_kw=dict(push=push_fn(2600, lift=14), hole_r=2300), ocean=True, sun_boost=0.5)
    fx.draw_cracks_ground(E.c, cam, (-0.7, 0, 0.1), 3.0, clamp(t / 0.25), 71, hexc('#1a0a12'), (1, 0.9, 0.8), glow_amt=1.0, width=3)
    env_img = graded(E.f()[..., :3], CRIMSON, gamma=1.9)
    light = sun_light(rim=0.6, points=[(CLASH + np.array([0.2 * hit, 0, 0]), (1, 0.95, 0.85), 4.0, 1.5, 2.4)], shadow_mul=(1.0, 0.9, 0.95), key=(0.3, 0.7, 0.6))
    CL, Js = char_layer(cam, light, [(REN, pr, clr, ren_wind(16)(t)), (VAEL, pv, clv, (-14, 3, 0))], t, extra=extra)
    cl = CL.f()
    cl_rgb = graded(cl[..., :3] / np.maximum(cl[..., 3:4], 1e-3), CRIMSON, 0.35) * cl[..., 3:4]
    img = over(env_img, np.concatenate([cl_rgb, cl[..., 3:4]], -1))
    F = Layer()
    fp = cam.proj(Js[0]['fistr'])
    if not hit:
        orb_fx(F.c, cam, t, 0.8, 6)
    else:
        k = t - 0.42
        fx.energy_orb(F.c, (fp[0], fp[1]), 14 + 60 * math.exp(-k * 7), t)
        fx.sparks(F.c, (fp[0], fp[1]), k, seed=63, n=150, speed=(700, 2400), life=(0.15, 0.6), col=(1, 0.85, 0.5), width=3, grav=500, dir_=0.0, spread=2.2)
        fx.focus_lines(F.c, (fp[0], fp[1]), W, H, n=120, inner=200, seed=int(t * 24), col=(1, 0.95, 0.9), alpha=0.45 * math.exp(-k * 3), width=(2, 12))
    img = img + F.f()[..., :3]
    if hit and t < 0.42 + 1 / 24:
        img = graded(img, NEG_RED)
    img = shake_img(img, sh[0], sh[1], 0, 1.04)
    return finish(img, i, None, glow_amt=0.55, glow_th=0.9, chroma_amt=0.003, vig=0.4, grain_amt=0.03)


# =========================================================== S17 pillar of light (ultra wide)
@shot('s17_pillar')
def s17(i, n):
    t = i / 24
    u = i / (n - 1)
    sh = shake_off(t, 16 * math.exp(-t * 1.4) + 2, freq=16, seed=71)
    cam = Cam((lerp(2900, 2600, u), lerp(1050, 900, u), lerp(4700, 4250, u)), (0, lerp(-60, 120, ease_io(u)), -300), 40,
              roll=math.radians(sh[2] * 2 - 3))
    R = 260 + 3600 * ease_out(clamp(t / 2.8), 2.0)
    P = PAL_AFTER
    E = env_layer(cam, t, P=P, clouds_kw=dict(push=push_fn(R, lift=40, band=0.07, heat_w=0.15), hole_r=R * 0.9, min_px=0.7,
                                              heat_col=(1.0, 0.7, 0.35)), ocean=True, sun_boost=0.7, world=False)
    img = graded(E.f()[..., :3], VIOLET_GOLD, 0.9, gamma=1.6)
    F = Layer()
    c = F.c
    base = cam.proj((0, 0, 0))
    a = clamp(1.25 - t * 0.2)
    bw = (5 + 4 * ease_out(clamp(t / 0.4))) * (1 + 0.08 * math.sin(t * 37))
    top = -80
    def beam(wd, col, al, bl):
        p = poly([(base[0] - wd, base[1]), (base[0] - wd * 0.55, top), (base[0] + wd * 0.55, top), (base[0] + wd, base[1])])
        c.drawPath(p, fillp(col, al, blend=ADD, blur=bl))
    beam(bw * 7, (1, 0.45, 0.2), 0.35 * a, bw * 4)
    beam(bw * 2.0, (1, 0.75, 0.45), 0.8 * a, bw * 1.0)
    beam(bw * 0.45, (1, 1, 0.96), 1.0 * a, bw * 0.12)
    sea = cam.proj((0, -420, 0))
    rng = np.random.default_rng(int(t * 12))
    for k_ in range(140):
        ang = rng.uniform(0, 2 * np.pi)
        rr_ = R * 0.85 * math.sqrt(rng.uniform(0, 1))
        q = cam.proj((math.cos(ang) * rr_, -420, math.sin(ang) * rr_))
        if q[2] > 1:
            c.drawLine(q[0] - 5, q[1], q[0] + 5, q[1], strokep((1, 0.8, 0.5), 1.2, 0.35, blend=ADD))
    for k in range(5):
        ph = (t * 0.55 + k * 0.2) % 1.0
        y = lerp(0, 2600, ph)
        rr = 50 + 380 * ph
        fx.shock_ring(c, cam, (0, y, 0), rr, 2.5, (1, 0.85, 0.6), alpha=0.55 * (1 - ph) * a, n=120)
    c.drawCircle(base[0], base[1], bw * 6, fillp((1, 0.75, 0.45), 0.9 * a, blend=ADD, blur=bw * 3))
    c.drawCircle(base[0], base[1], bw * 16, fillp((1, 0.5, 0.3), 0.35 * a, blend=ADD, blur=bw * 8))
    fx.shock_ring(c, cam, (0, env.CLOUD_Y + 30, 0), R * 1.01, 7, (1, 0.8, 0.5), alpha=0.45, n=360, glow=True)
    img = img + F.f()[..., :3]
    img = shake_img(img, sh[0], sh[1], 0, 1.03)
    return finish(img, i, None, glow_amt=0.55, glow_th=0.9, chroma_amt=0.002, vig=0.35)
