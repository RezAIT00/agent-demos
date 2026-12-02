"""Pre-impact shots built on the 3D rig."""
from scene import *

SHOT_FN = {}


def shot(name):
    def deco(fn):
        SHOT_FN[name] = fn
        return fn
    return deco


REN_X0, VAEL_X0 = -8.0, 8.0


def wind_c(v):
    return lambda t: v


def birds(c, cam, t, seed=3, n=9, origin=(30, 14, 20), vel=(-9, 0.6, -2)):
    rng = np.random.default_rng(seed)
    for i in range(n):
        off = np.array([rng.normal(0, 3), rng.normal(0, 1.2), rng.normal(0, 3)])
        p = np.asarray(origin) + off + np.asarray(vel) * t
        q = cam.proj(p)
        if q[2] < 1:
            continue
        s = 0.55 * cam.f / q[2]
        flap = math.sin(t * 14 + i * 1.7)
        y1 = -s * 0.5 * flap
        pth = skia.Path()
        pth.moveTo(q[0] - s, q[1] + y1)
        pth.quadTo(q[0] - s * 0.4, q[1] - s * 0.15, q[0], q[1] + s * 0.12)
        pth.quadTo(q[0] + s * 0.4, q[1] - s * 0.15, q[0] + s, q[1] + y1)
        c.drawPath(pth, strokep('#2a1a33', max(1.0, s * 0.18)))


# =========================================================== S01 vista
@shot('s01_vista')
def s01(i, n):
    t = i / 24
    u = ease_out(i / (n - 1), 2)
    k = ease_out(i / (n - 1), 1.8)
    p0, p1 = np.array([170.0, -27.0, 222.0]), np.array([34.0, 4.2, 44.0])
    pos = p0 + (p1 - p0) * k
    pos[1] = lerp(-27.0, 4.2, ease_io(clamp(i / (n - 1) * 1.15), 1.8))
    tgt = pos + np.array([-0.6, lerp(0.06, -0.05, k), -0.8]) * 100
    cam = Cam(pos, tgt, lerp(44, 36, k), roll=math.radians(lerp(-7, 0, k)))
    L = env_layer(cam, t, clouds_kw=dict(drift=(0.6, 0.3)))
    light = sun_light(rim=1.2, line_mul=0.6)
    ents = []
    for ch, x, yaw in ((REN, REN_X0, YAW_REN), (VAEL, VAEL_X0, YAW_VAEL)):
        p = with_root(IDLE, (x, 0, 0), yaw)
        cl = cloth_at(('s01', ch['name']), ch, lambda tt, p=p: p, 0, n / 24 + 0.1, wind_c((-1.5, 0.3, 4.5)), t)
        ents.append((ch, p, cl, (0, 0, 4)))
    CL, _ = char_layer(cam, light, ents, t)
    birds(L.c, cam, t, origin=(70, -6, 80), vel=(-9, 2.0, -8), n=11)
    img = comp(L.f()[..., :3], CL)
    # wind streaks
    S = Layer()
    fx.speed_streaks(S.c, W, H, math.radians(178), n=26, seed=1, col=(1, 0.95, 0.9), alpha=0.18, length=(250, 700), width=(0.6, 1.8), t=t, speed=900)
    img = comp(img, S)
    img = finish(img, i, cam, rays=0.55, glow_amt=0.55)
    fade = ease_io(i / 20)
    return img * fade


# =========================================================== S02 over the shoulder
@shot('s02_ots')
def s02(i, n):
    t = i / 24
    u = ease_io(i / (n - 1))
    cam = Cam((lerp(-10.4, -10.0, u), 1.62, lerp(1.1, 0.95, u)), (4, lerp(1.2, 1.3, u), -0.4), lerp(34, 31, u))
    pr = with_root(IDLE, (REN_X0, 0, 0), YAW_REN, neck=(-0.05, -0.12 + 0.1 * u, 0.0))
    pv = with_root(IDLE, (VAEL_X0, 0, 0), YAW_VAEL)
    # Ren: subtle breath + fist clench
    def ren_pose(tt):
        b = math.sin(tt * 2.2) * 0.012
        return with_root(IDLE, (REN_X0, 0, 0), YAW_REN, hip=(0, 0.96 + b, 0), neck=(-0.05, -0.12 + 0.1 * clamp(tt / 2), 0.0))
    wind = (-3.0, 1.2, -11.0)
    clr = cloth_at(('s02', 'ren'), REN, ren_pose, 0, n / 24 + 0.1, wind_c(wind), t)
    clv = cloth_at(('s02', 'vael'), VAEL, lambda tt: pv, 0, n / 24 + 0.1, wind_c(wind), t)
    light = sun_light(rim=1.3)
    E = env_layer(cam, t, clouds_kw=dict(drift=(0.6, 0.3)))
    bg = blur(E.f()[..., :3], 2.2)
    VL, _ = char_layer(cam, sun_light(rim=1.1), [(VAEL, pv, clv, wind)], t)
    RL, _ = char_layer(cam, light, [(REN, ren_pose(t), clr, wind)], t)
    rl = RL.f()
    rl = blur(rl, 1.6)
    img = comp(bg, VL)
    img = over(img, rl)
    # foreground drifting dust
    D = Layer()
    rng = np.random.default_rng(4)
    for k in range(40):
        x = (rng.uniform(0, W) - t * rng.uniform(40, 120)) % W
        y = rng.uniform(0, H) + math.sin(t * 2 + k) * 10
        D.c.drawCircle(x, y, rng.uniform(1, 3.5), fillp((1, 0.9, 0.75), 0.5, blur=1.5))
    img = comp(img, D)
    return finish(img, i, cam, rays=0.4)


# =========================================================== S05 power up
def ren_power_pose(tt):
    u = ease_io(clamp(tt / 0.85))
    p = pose_mix(STANCE, CROUCH, u)
    tremble = 0.006 * clamp((tt - 0.8) / 0.3) * math.sin(tt * 61)
    p = dict(p)
    p['hip'] = (p['hip'][0] + tremble, p['hip'][1] + tremble, p['hip'][2])
    p['glow'] = clamp((tt - 0.55) / 0.3)
    p['mouth'] = 0.3 * clamp((tt - 0.8) / 0.4)
    return with_root(p, (REN_X0, 0, 0), YAW_REN)


@shot('s05_power')
def s05(i, n):
    t = i / 24
    u = ease_io(i / (n - 1))
    shake = shake_off(t, 4.0 * clamp((t - 0.85) / 0.2) * (1 - 0.5 * u), seed=5)
    cam = Cam((lerp(-5.75, -6.05, u), lerp(0.42, 0.3, u), lerp(1.45, 1.2, u)), (REN_X0, lerp(1.0, 1.22, u), 0.05), lerp(48, 44, u),
              roll=math.radians(4 - 3 * u))
    pose = ren_power_pose(t)
    burst = clamp((t - 0.85) / 0.25)
    wind = (-6 - 6 * burst, 2 + 8 * burst, -4)
    cl = cloth_at(('s05', 'ren'), REN, ren_power_pose, 0, n / 24 + 0.1, lambda tt: (-6 - 6 * clamp((tt - 0.85) / 0.25), 2 + 8 * clamp((tt - 0.85) / 0.25), -4), t)
    J = joints(REN, pose)
    gold = hexc('#ffb02e')
    aura_a = clamp((t - 0.7) / 0.25)
    light = sun_light(rim=1.0, points=[(J['chest'] + np.array([0, 0.2, 0.3]), gold, 3.0, 1.2 * aura_a, 2.5)])
    # pebbles rising
    peb = fx.Debris(46, (REN_X0, 0.03, 0), seed=11, speed=(0.05, 0.4), up=(2, 6), size=(0.02, 0.07), spread=1.2, gravity=-0.6)
    tp = max(0, t - 0.6)
    stone = (hexc('#e7b993'), hexc('#8a5f62'))
    extra = peb.items(cam, tp, stone, hexc('#2e2238'), glowcol=gold) if tp > 0 else []
    E = env_layer(cam, t, clouds_kw=dict(drift=(0.6, 0.3)))
    c = E.c
    # cracks under feet
    fx.draw_cracks_ground(c, cam, (REN_X0, 0, 0), 2.6, clamp((t - 0.8) / 0.5), 21, hexc('#2e2238'), gold, glow_amt=aura_a, width=2.5)
    CL, _ = char_layer(cam, light, [(REN, pose, cl, wind)], t, extra=extra)
    img = E.f()[..., :3]
    # aura flames around body (behind the figure, glow in front)
    A = Layer()
    if aura_a > 0:
        anchors = []
        for k, wgt in (('head', 0.8), ('shr', 1.0), ('shl', 1.0), ('elr', 0.8), ('ell', 0.8), ('fistr', 1.1), ('fistl', 1.1),
                       ('hip', 1.0), ('knr', 0.8), ('knl', 0.8), ('chest', 1.2), ('anr', 0.6), ('anl', 0.6)):
            q = cam.proj(J[k])
            anchors.append((q[0], q[1], wgt))
        sc = cam.f / cam.proj(J['chest'])[2] * 0.0035
        fx.flame_tongues(A.c, anchors, t, scale=sc * (0.5 + 0.5 * aura_a), seed=3, alpha=0.9 * aura_a, n_per=3,
                         length=(50, 150), width=(12, 26), wind=(0.15, 0))
    ab = A.f()
    img = over(img, ab * 0.9)
    img = img + fast_blur(ab[..., :3], 30) * 0.45 * aura_a
    img = comp(img, CL)
    img = img + fast_blur(ab[..., :3], 12) * 0.35 * aura_a
    # dust ring burst
    if burst > 0:
        D = Layer()
        for k in range(28):
            a = k / 28 * 2 * np.pi
            r = 0.4 + 3.2 * ease_out(burst, 3)
            p = (REN_X0 + math.cos(a) * r, 0.15 + 0.3 * burst, math.sin(a) * r)
            q = cam.proj(p)
            if q[2] > 0.3:
                rr = 0.35 * cam.f / q[2] * (0.6 + burst)
                D.c.drawCircle(q[0], q[1], rr, fillp(mix('#c48469', '#f7d0a8', 0.5), 0.55 * (1 - burst)))
        img = over(img, D.f())
    flash = math.exp(-max(0, t - 0.85) * 14) * (t > 0.85)
    img = img + flash * 0.6 * np.array(gold, np.float32)
    img = shake_img(img, shake[0], shake[1], shake[2], 1.02)
    return finish(img, i, cam, rays=0.3, glow_amt=0.75)


# =========================================================== S06 launch
@shot('s06_launch')
def s06(i, n):
    t = i / 24
    go = clamp((i - 3) / 14)
    cam = Cam((-11.6 + 0.6 * ease_out(go), 0.55, 1.5), (2.0, 1.0, -0.2), 46, roll=math.radians(-4))
    run = ease_in(go, 1.6)
    xr = lerp(REN_X0, -3.2, run)
    xv = lerp(VAEL_X0, 3.2, run)
    def pr(tt, x):
        k = clamp((tt * 24 - 3) / 3)
        return pose_mix(CROUCH, DASH_A, ease_out(k))
    poser = with_root(pr(t, xr), (xr, 0, 0), YAW_REN)
    posev = with_root(pr(t, xv), (xv, 0, 0), YAW_VAEL)
    wind_r = (-10 * go - 1, 1, 0)
    wind_v = (10 * go + 1, 1, 0)
    clr = cloth_at(('s06', 'ren'), REN, lambda tt: with_root(pr(tt, lerp(REN_X0, -3.2, ease_in(clamp((tt * 24 - 3) / 14), 1.6))), (lerp(REN_X0, -3.2, ease_in(clamp((tt * 24 - 3) / 14), 1.6)), 0, 0), YAW_REN),
                   0, n / 24 + 0.1, lambda tt: (-10 * clamp((tt * 24 - 3) / 14) - 1, 1, 0), t)
    clv = cloth_at(('s06', 'vael'), VAEL, lambda tt: with_root(pr(tt, lerp(VAEL_X0, 3.2, ease_in(clamp((tt * 24 - 3) / 14), 1.6))), (lerp(VAEL_X0, 3.2, ease_in(clamp((tt * 24 - 3) / 14), 1.6)), 0, 0), YAW_VAEL),
                   0, n / 24 + 0.1, lambda tt: (10 * clamp((tt * 24 - 3) / 14) + 1, 1, 0), t)
    # launch debris from both feet positions
    extra = []
    tb = max(0, t - 3 / 24)
    if tb > 0:
        for x0, sd in ((REN_X0, 31), (VAEL_X0, 32)):
            d = fx.Debris(30, (x0, 0.1, 0), seed=sd, speed=(3, 9), up=(0.6, 1.6), size=(0.05, 0.25), spread=0.6)
            extra += d.items(cam, tb, (hexc('#e7b993'), hexc('#8a5f62')), hexc('#2e2238'))
    E = env_layer(cam, t, extra=extra)
    c = E.c
    for x0, col in ((REN_X0, '#ffb02e'), (VAEL_X0, '#5ff3ff')):
        fx.draw_cracks_ground(c, cam, (x0, 0, 0), 2.2, clamp(go * 3), 40 + int(x0), hexc('#2e2238'), hexc(col), glow_amt=0.8, width=2.0)
    light = sun_light(rim=1.2)
    CL, Js = char_layer(cam, light, [(REN, poser, clr, wind_r), (VAEL, posev, clv, wind_v)], t)
    img = comp(E.f()[..., :3], CL)
    # energy trails
    T_ = Layer()
    for J, col, x0 in ((Js[0], '#ffb02e', REN_X0), (Js[1], '#5ff3ff', VAEL_X0)):
        a = cam.proj((x0, 0.9, 0))
        b = cam.proj(J['chest'])
        if go > 0:
            T_.c.drawLine(a[0], a[1], b[0], b[1], strokep(col, 18, 0.3, blend=ADD, blur=10))
            T_.c.drawLine(a[0], a[1], b[0], b[1], strokep((1, 1, 1), 3, 0.5, blend=ADD))
    img = img + T_.f()[..., :3]
    # dust plumes
    if tb > 0:
        D = Layer()
        for x0 in (REN_X0, VAEL_X0):
            for k in range(14):
                rng = np.random.default_rng(k + int(abs(x0) * 10) + (0 if x0 < 0 else 500))
                p = (x0 + rng.normal(0, 0.8) + tb * rng.normal(0, 2), 0.2 + tb * rng.uniform(0.5, 2.0), rng.normal(0, 0.8))
                q = cam.proj(p)
                rr = (0.3 + tb * 2.2) * cam.f / q[2] * rng.uniform(0.5, 1)
                rr *= 0.55
                D.c.drawCircle(q[0], q[1], rr, fillp('#b98a7a', 0.35 * (1 - clamp(tb / 0.6))))
                D.c.drawCircle(q[0] - rr * 0.2, q[1] - rr * 0.25, rr * 0.7, fillp('#f0c8a8', 0.3 * (1 - clamp(tb / 0.6))))
        img = over(img, D.f())
    sh = shake_off(t, 10 * math.exp(-max(0, t - 0.13) * 6) * (t > 0.12), seed=9)
    img = shake_img(img, sh[0], sh[1], sh[2], 1.02)
    return finish(img, i, cam, rays=0.35, glow_amt=0.7)


# =========================================================== S07a Ren dash tracking
def dash_pose(tt, base_yaw, phase=0.0):
    k = 0.5 + 0.5 * math.sin((tt * 24 / 6.0 + phase) * math.pi)
    return pose_mix(DASH_A, DASH_B, k)


@shot('s07a_dash')
def s07a(i, n):
    t = i / 24
    x = lerp(-5.4, -2.4, i / (n - 1))
    bob = math.sin(t * 22) * 0.03
    cam = Cam((x + 0.55, 1.0 + bob, 3.0), (x + 0.4, 0.95, 0), 42, roll=math.radians(-3))
    def pf(tt):
        xx = lerp(-5.4, -2.4, tt * 24 / (n - 1))
        p = dash_pose(tt, YAW_REN)
        return with_root(p, (xx, 0.05 + 0.04 * math.sin(tt * 22), 0), YAW_REN)
    pose = pf(t)
    wind = (-16, 1.5, 0.5)
    cl = cloth_at(('s07a', 'ren'), REN, pf, 0, n / 24 + 0.1, wind_c(wind), t)
    J = joints(REN, pose)
    gold = hexc('#ffb02e')
    light = sun_light(rim=1.3, points=[(J['chest'] + np.array([-0.4, 0.3, 0.4]), gold, 2.4, 0.9, 2.0)])
    E = env_layer(cam, t)
    bg = motion_blur(E.f()[..., :3], 150, 0, 10)
    CL, _ = char_layer(cam, light, [(REN, pose, cl, wind)], t)
    S = Layer()
    fx.speed_streaks(S.c, W, H, math.radians(180), n=70, seed=2, col=(1, 0.97, 0.9), alpha=0.5, length=(300, 1100), width=(1, 4), t=t, speed=5200)
    img = comp(bg, S, CL)
    # flame trail behind
    A = Layer()
    anchors = []
    for k, wgt in (('head', 0.7), ('shr', 0.9), ('shl', 0.9), ('fistr', 1.2), ('hip', 0.9), ('chest', 1.1), ('knl', 0.7), ('anr', 0.6)):
        q = cam.proj(J[k])
        anchors.append((q[0], q[1], wgt))
    sc = cam.f / cam.proj(J['chest'])[2] * 0.0035
    fx.flame_tongues(A.c, anchors, t, scale=sc, up=(-0.95, -0.3), seed=8, alpha=0.85, n_per=3, length=(90, 260), width=(14, 30))
    ab = A.f()
    img = over(img, ab * 0.8)
    img = img + fast_blur(ab[..., :3], 26) * 0.7
    S2 = Layer()
    fx.speed_streaks(S2.c, W, H, math.radians(180), n=14, seed=5, col=(1, 1, 1), alpha=0.7, length=(500, 1400), width=(2, 6), t=t, speed=7000, band=(-520, 520))
    img = comp(img, S2)
    return finish(img, i, cam, rays=0.0, glow_amt=0.7)


# =========================================================== S07b Vael head-on
@shot('s07b_vael')
def s07b(i, n):
    t = i / 24
    u = i / (n - 1)
    xv = lerp(5.6, 2.6, u)
    cam = Cam((xv - lerp(2.4, 1.45, u), 1.05, 0.35), (xv, 1.15, 0), 46, roll=math.radians(5 * math.sin(t * 9)))
    def pf(tt):
        uu = tt * 24 / (n - 1)
        xx = lerp(5.6, 2.6, uu)
        p = dash_pose(tt, YAW_VAEL, 0.5)
        return with_root(p, (xx, 0.05, 0), YAW_VAEL, mouth=0.4)
    pose = pf(t)
    wind = (14, 1.5, 0.0)
    cl = cloth_at(('s07b', 'vael'), VAEL, pf, 0, n / 24 + 0.1, wind_c(wind), t)
    J = joints(VAEL, pose)
    cyan = hexc('#5ff3ff')
    light = sun_light(rim=1.0, points=[(J['fistr'] + np.array([0, 0.1, 0]), cyan, 2.6, 1.1, 1.6)])
    E = env_layer(cam, t)
    q = cam.proj(J['chest'])
    bg = zoom_blur(E.f()[..., :3], (q[0], q[1]), 0.12, 8)
    CL, _ = char_layer(cam, light, [(VAEL, pose, cl, wind)], t)
    F = Layer()
    fx.focus_lines(F.c, (q[0], q[1]), W, H, n=110, inner=330, seed=int(t * 12), col=(1, 1, 1), alpha=0.55, width=(1, 7))
    img = comp(bg, F, CL)
    Lg = Layer()
    rng = np.random.default_rng(int(t * 12) + 5)
    fp = cam.proj(J['fistr'])
    for k in range(6):
        a = fp[:2] + rng.normal(0, 30, 2)
        b = fp[:2] + rng.normal(0, 1, 2) * 260 + np.array([rng.uniform(-200, 200), rng.uniform(-200, 200)])
        fx.lightning(Lg.c, a, b, seed=int(t * 12) * 10 + k, width=2.5, col=cyan, alpha=0.95, branches=2)
    for k in range(3):
        a = cam.proj(J[['shl', 'knl', 'head'][k]])[:2]
        b = a + rng.normal(0, 1, 2) * 200
        fx.lightning(Lg.c, a, b, seed=int(t * 12) * 7 + k + 100, width=2.0, col=hexc('#b06bff'), alpha=0.85, branches=1)
    img = img + Lg.f()[..., :3] * 1.0
    return finish(img, i, cam, rays=0.0, glow_amt=0.8)


# =========================================================== S08 windup (slow-mo, world drains)
def air_pose(tt, side, n):
    u = clamp(tt * 24 / (n - 1))
    x = (lerp(-2.55, -1.62, ease_out(u, 1.5))) * side
    swing = ease_in(clamp((u - 0.7) / 0.3), 2)
    p = pose_mix(AIR_WIND, PUNCH, swing * 0.55)
    p = dict(p)
    p['hip'] = (0, 1.05 + 0.1 * swing, 0)
    yaw = YAW_REN if side < 0 else YAW_VAEL
    return with_root(p, (x, 0.55 - 0.15 * u, 0), yaw, mouth=0.55)


@shot('s08_windup')
def s08(i, n):
    t = i / 24
    u = i / (n - 1)
    cam = Cam((0, lerp(1.7, 1.6, u), lerp(5.6, 4.7, ease_io(u))), (0, 1.5, 0), 34)
    pr = air_pose(t, -1, n)
    pv = air_pose(t, 1, n)
    clr = cloth_at(('s08', 'ren'), REN, lambda tt: air_pose(tt, -1, n), 0, n / 24 + 0.1, wind_c((-4, 1.2, 0.4)), t)
    clv = cloth_at(('s08', 'vael'), VAEL, lambda tt: air_pose(tt, 1, n), 0, n / 24 + 0.1, wind_c((4, 1.2, 0.4)), t)
    Jr = joints(REN, pr)
    Jv = joints(VAEL, pv)
    light = sun_light(rim=1.4, points=[(Jr['fistr'], hexc('#ffb02e'), 2.0, 1.0, 1.4), (Jv['fistr'], hexc('#5ff3ff'), 2.0, 1.0, 1.4)])
    E = env_layer(cam, t)
    bg = E.f()[..., :3]
    CL, _ = char_layer(cam, light, [(REN, pr, clr, (-4, 1, 0)), (VAEL, pv, clv, (4, 1, 0))], t)
    img = comp(bg, CL)
    # hanging motes
    D = Layer()
    rng = np.random.default_rng(8)
    for k in range(60):
        x = rng.uniform(0, W) + t * 6
        y = rng.uniform(0, H) - t * 4
        D.c.drawCircle(x, y, rng.uniform(1, 3), fillp((1, 0.95, 0.85), 0.6))
    img = comp(img, D)
    # fist glows
    G = Layer()
    for J, col in ((Jr, '#ffb02e'), (Jv, '#5ff3ff')):
        q = cam.proj(J['fistr'])
        r = 0.04 * cam.f / q[2]
        G.c.drawCircle(q[0], q[1], r * (1.4 + 0.6 * u), fillp(col, 0.45, blend=ADD, blur=r * 0.9))
        G.c.drawCircle(q[0], q[1], r * 0.35, fillp((1, 1, 1), 0.6, blend=ADD, blur=r * 0.2))
    img = img + G.f()[..., :3]
    # world drains of colour, darkens toward the hit
    drain = ease_in(u, 1.5)
    img = saturate(img, 1 - 0.8 * drain)
    img = img * (1 - 0.35 * drain)
    img = vignette(img, 0.3 + 0.4 * drain)
    return finish(img, i, cam, rays=0.25 * (1 - drain), glow_amt=0.7, vig=0.0)
